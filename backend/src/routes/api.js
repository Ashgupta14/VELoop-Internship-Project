import { browserRoutes } from "./browser.js";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authorize } from "../middleware/http.js";
import { controllers } from "../controllers/giveaways.js";
export function routes(service, sessions, trial) {
  const api = Router(),
    c = controllers(service);
  const member = authorize(sessions, "member"),
    admin = authorize(sessions, "admin");
  const limit = rateLimit({
    windowMs: 60000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "RATE_LIMITED" },
  });
  const send =
    (fn, status = 200) =>
    async (req, res) =>
      res.status(status).json({ data: await fn(req) });
  if (sessions.login) {
    const loginLimit = rateLimit({
      windowMs: 60000,
      limit: 8,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "RATE_LIMITED" },
    });
    api.use(browserRoutes(service, sessions, loginLimit, trial));
    api.post(
      "/auth/login",
      loginLimit,
      (req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
      },
      send((req) => sessions.login(req.body)),
    );
    api.post(
      "/auth/logout",
      authorize(sessions),
      send((req) => sessions.logout(req.user)),
    );
  }
  api.get(
    "/health",
    send(() => ({ status: "ok", storage: service.storage ?? "memory" })),
  );
  api.get("/wallet", member, send(c.wallet));
  api.get("/wallet/transactions", member, send(c.transactions));
  const events = Router();
  events.get("/current", send(c.current));
  events.get("/previous", send(c.previous));
  events.get("/previous/winners", send(c.history));
  events.get("/:id", send(c.details));
  events.get("/:id/winners", send(c.winners));
  events.get("/:id/my-status", member, send(c.status));
  events.get("/:id/my-claim", member, send(c.myClaim));
  events.post("/:id/join", limit, member, send(c.join, 201));
  events.post("/:id/claim", limit, member, send(c.claim, 201));
  api.use("/giveaways", events);
  api.post("/admin/giveaways/:id/draw", limit, admin, send(c.draw, 201));
  return api;
}
