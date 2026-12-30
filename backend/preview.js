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
const trial = {
  member: { username: "member", password: secret() },
  admin: { username: "admin", password: secret() },
};
for (const [role, credentials] of Object.entries(trial))
  await provision(store.db, credentials.username, credentials.password, role);
// A separate, closed fixture lets reviewers draw without changing the live rounds.
const now = Date.now();
const giveawayId = "trial-iphone";
const sample = await store.db.Event.findById("iphone").lean();
await store.db.Event.create({
  ...sample,
  _id: giveawayId,
  endsAt: now - 60000,
  participants: 1,
});
await store.db.Entry.create({
  giveawayId,
  userId: "member",
  prizeId: "iphone",
  createdAt: now - 120000,
  eligible: true,
});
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
