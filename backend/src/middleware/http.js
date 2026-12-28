import { ApiError } from "../services/giveaways.js";
export const allowOrigin = (origin) => (req, res, next) => {
  res.vary("Origin");
  if (req.headers.origin) {
    if (req.headers.origin !== origin) throw new ApiError(403, "ORIGIN_DENIED");
    res.set({
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers":
        "Authorization, Content-Type, X-Device-ID",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
};
export const authorize = (sessions, role) => async (req, res, next) => {
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1];
  const user = await sessions.get(token, req);
  if (!user) throw new ApiError(401, "LOGIN_REQUIRED");
  if (role && user.role !== role) throw new ApiError(403, "FORBIDDEN");
  req.user = user;
  res.set("Cache-Control", "no-store");
  next();
};
export function errors(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ApiError)
    return res.status(err.status).json({ error: err.code });
  if (err.type === "entity.too.large")
    return res.status(413).json({ error: "PAYLOAD_TOO_LARGE" });
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "INVALID_JSON" });
  if (err.status === 415)
    return res.status(415).json({ error: "UNSUPPORTED_MEDIA_TYPE" });
  res.status(500).json({ error: "INTERNAL_ERROR" });
}
