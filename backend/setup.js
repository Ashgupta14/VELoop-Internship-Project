import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const token = () => randomBytes(32).toString("hex");
writeFileSync(
  ".env",
  `MEMBER_TOKEN=${token()}
ADMIN_TOKEN=${token()}
CLAIM_KEY=${token()}
CLIENT_URL=http://localhost:5173
PORT=4000
`,
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Created local .env with separate demo credentials. Keep this file private.",
);
