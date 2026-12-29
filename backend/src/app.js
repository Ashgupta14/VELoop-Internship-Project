import express from "express";
import helmet from "helmet";
import { routes } from "./routes/api.js";
import { errors, allowOrigin } from "./middleware/http.js";
import { ApiError } from "./services/giveaways.js";
export function createApp({ service, sessions, origin, trial }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet(), allowOrigin(origin));
  app.use((req, res, next) => {
    if (
      req.method === "POST" &&
      !req.is("application/json") &&
      (req.headers["transfer-encoding"] ||
        Number(req.headers["content-length"]) > 0)
    )
      throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE");
    next();
  });
  app.use((req, res, next) => {
    if (
      req.method === "POST" &&
      (req.headers.cookie || req.path.startsWith("/api/session")) &&
      !req.headers.authorization &&
      req.headers.origin !== origin
    )
      return res.status(403).json({ error: "ORIGIN_DENIED" });
    next();
  });
  app.use(express.json({ limit: "8kb", inflate: false }));
  app.use("/api", routes(service, sessions, trial));
  app.use((req, res) => res.status(404).json({ error: "ROUTE_NOT_FOUND" }));
  app.use(errors);
  return app;
}
