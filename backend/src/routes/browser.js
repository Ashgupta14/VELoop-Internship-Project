import { Router } from "express";
import { authorize } from "../middleware/http.js";
export const cookieName = "veloopSession";
export function browserRoutes(service, sessions, limit, trial) {
  const router = Router();
  const options = {
    httpOnly: true,
    sameSite: "strict",
    path: "/api",
    secure: process.env.NODE_ENV === "production",
  };
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!req.headers.authorization) {
      const token = req.headers.cookie
        ?.split(/;\s*/)
        .find((c) => c.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1);
      if (token) req.headers.authorization = "Bearer " + token;
    }
    next();
  });
  router.get("/session", async (req, res) => {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    const user = token ? await sessions.get(token, req) : null;
    res.json({ data: { role: user?.role ?? null, trial: Boolean(trial) } });
  });
  const signIn = async (body, res) => {
    const { accessToken, expiresIn, role } = await sessions.login(body);
    res.cookie(cookieName, accessToken, {
      ...options,
      maxAge: expiresIn * 1000,
    });
    res.json({ data: { role, expiresIn } });
  };
  router.post("/session", limit, (req, res) => signIn(req.body, res));
  if (trial)
    router.post("/session/trial", limit, (req, res) => signIn(trial, res));
  router.post("/session/logout", authorize(sessions), async (req, res) => {
    await sessions.logout(req.user);
    res.clearCookie(cookieName, options).json({ data: { signedOut: true } });
  });
  router.get("/me/entries", authorize(sessions, "member"), async (req, res) =>
    res.json({ data: await service.entries(req.user.id) }),
  );
  return router;
}
