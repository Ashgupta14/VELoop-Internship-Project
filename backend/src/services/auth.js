import {
  randomBytes,
  randomUUID,
  createHmac,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { ApiError } from "./giveaways.js";
const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const credentials = z.strictObject({
  username: z.string().regex(/^[a-z0-9_-]{2,48}$/),
  password: z.string().min(1).max(128),
});
export async function provision(db, id, password, role) {
  if (!password || password.length < 16)
    throw Error("Configure a local demo password");
  if (await db.User.exists({ _id: id, passwordHash: { $exists: true } }))
    return;
  const salt = randomBytes(16).toString("hex");
  const hash = await derive(password, salt, 32, options);
  await db.User.updateOne(
    { _id: id },
    {
      $set: { role, passwordHash: salt + ":" + hash.toString("hex") },
      $setOnInsert: { createdAt: Date.now(), blocked: false },
    },
    { upsert: true },
  );
}
export function authentication(db, secret, signalKey) {
  if (
    ![secret, signalKey].every((k) => /^[a-f0-9]{64}$/.test(k || "")) ||
    secret === signalKey
  )
    throw Error("Missing or invalid local keys");
  const key = Buffer.from(secret, "hex"),
    issuer = "veloop-local",
    audience = "veloop-api";
  const hash = (label, v) =>
    createHmac("sha256", signalKey)
      .update(label + ":" + v)
      .digest("hex");
  async function login(body) {
    const parsed = credentials.safeParse(body);
    if (!parsed.success) throw new ApiError(400, "INVALID_LOGIN");
    const { username, password } = parsed.data;
    const user = await db.User.findById(username)
      .select("+passwordHash")
      .lean();
    const [salt, expected] = user?.passwordHash?.split(":") || [
      "dummy",
      "00".repeat(32),
    ];
    const candidate = await derive(password, salt, 32, options);
    const valid =
      timingSafeEqual(candidate, Buffer.from(expected, "hex")) &&
      user?.passwordHash &&
      !user.blocked;
    await db.Audit.create({
      action: "LOGIN",
      requestId: randomUUID(),
      userId: user?._id,
      at: Date.now(),
      result: valid ? "SUCCESS" : "DENIED",
    });
    if (!valid) throw new ApiError(401, "INVALID_CREDENTIALS");
    const id = randomUUID();
    const accessToken = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(username)
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setJti(id)
      .setExpirationTime("15m")
      .sign(key);
    await db.Session.create({
      _id: id,
      userId: username,
      expiresAt: new Date(Date.now() + 900000),
    });
    return { accessToken, expiresIn: 900, role: user.role };
  }
  async function get(token, req) {
    if (!token) return null;
    let payload;
    try {
      ({ payload } = await jwtVerify(token, key, {
        issuer,
        audience,
        algorithms: ["HS256"],
        requiredClaims: ["exp", "iat", "jti", "sub"],
        typ: "JWT",
      }));
    } catch {
      return null;
    }
    const session = await db.Session.exists({
      _id: payload.jti,
      userId: payload.sub,
      expiresAt: { $gt: new Date() },
    });
    if (!session) return null;
    const u = await db.User.findById(payload.sub).lean();
    if (!u || u.blocked) return null;
    const device = req.get("X-Device-ID") || payload.jti;
    if (!/^[a-zA-Z0-9_-]{16,128}$/.test(device))
      throw new ApiError(400, "INVALID_DEVICE");
    return {
      id: u._id,
      role: u.role,
      sessionId: payload.jti,
      signals: {
        deviceHash: hash("device", device),
        networkHash: hash("network", req.ip),
      },
    };
  }
  async function logout(user) {
    await db.Session.deleteOne({ _id: user.sessionId });
    return { signedOut: true };
  }
  return { get, login, logout };
}
