// Isolated review environment. No persistent credentials or external database.
import express from "express";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createApp } from "./src/app.js";
import { openDatabase } from "./src/db/connect.js";
import { mongoService } from "./src/db/service.js";
import { authentication, provision } from "./src/services/auth.js";
if (process.env.NODE_ENV === "production")
  throw Error("Use only for local reviews");
const origin = "http://127.0.0.1:4100";
const store = await openDatabase();
const secret = () => randomBytes(32).toString("hex");
const trial = { username: "member", password: secret() };
await provision(store.db, trial.username, trial.password, "member");
const sessions = authentication(store.db, secret(), secret());
const service = mongoService(store.db, randomBytes(32));
const app = express();
app.use((req, res, next) => {
  if (req.headers.host !== "127.0.0.1:4100") return res.sendStatus(403);
  next();
});
app.use(
  express.static(fileURLToPath(new URL("../frontend/dist/", import.meta.url))),
);
app.use(createApp({ service, sessions, origin, trial }));
const server = app.listen(4100, "127.0.0.1", () =>
  console.log("Open " + origin + " and choose Log in, then Try demo account."),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => store.close()));
