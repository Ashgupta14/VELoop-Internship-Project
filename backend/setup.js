import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const existing = existsSync(".env") ? readFileSync(".env", "utf8") : "";
const values = { CLIENT_URL: "http://localhost:5173", PORT: "4000" };
for (const k of [
  "MEMBER_PASSWORD",
  "ADMIN_PASSWORD",
  "JWT_SECRET",
  "SIGNAL_KEY",
  "CLAIM_KEY",
])
  values[k] = randomBytes(32).toString("hex");
const lines = Object.entries(values)
  .filter(([k]) => !new RegExp("^" + k + "=", "m").test(existing))
  .map(([k, v]) => k + "=" + v);
if (lines.length)
  appendFileSync(".env", "\n" + lines.join("\n") + "\n", { mode: 0o600 });
console.log("Local configuration ready. Keep .env private.");
