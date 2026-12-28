import { createApp } from "./src/app.js";
import { openDatabase } from "./src/db/connect.js";
import { mongoService } from "./src/db/service.js";
import { authentication, provision } from "./src/services/auth.js";
const { CLIENT_URL, PORT = "4000" } = process.env;
if (process.env.NODE_ENV === "production")
  throw new Error("Local demo cannot run in production");
if (!/^[a-f0-9]{64}$/.test(process.env.CLAIM_KEY || ""))
  throw Error("Missing CLAIM_KEY");
const store = await openDatabase({
  folder: ".mongo",
  uri: process.env.MONGO_URI,
  seed: !process.env.MONGO_URI,
});
if (!process.env.MONGO_URI) {
  await provision(store.db, "member", process.env.MEMBER_PASSWORD, "member");
  await provision(store.db, "admin", process.env.ADMIN_PASSWORD, "admin");
}
const sessions = authentication(
  store.db,
  process.env.JWT_SECRET,
  process.env.SIGNAL_KEY,
);
const service = mongoService(
  store.db,
  Buffer.from(process.env.CLAIM_KEY, "hex"),
);
const app = createApp({
  service,
  sessions,
  origin: new URL(CLIENT_URL).origin,
});
const server = app.listen(Number(PORT), "127.0.0.1", () =>
  console.log(
    "Local VELOOP API listening on http://127.0.0.1:" + server.address().port,
  ),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => store.close()));
