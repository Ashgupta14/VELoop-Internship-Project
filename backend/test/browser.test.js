import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { openDatabase } from "../src/db/connect.js";
import { mongoService } from "../src/db/service.js";
import { authentication, provision } from "../src/services/auth.js";
import { createApp } from "../src/app.js";
const random = () => randomBytes(32).toString("hex");
test("browser session, entry and sign out against MongoDB", async (t) => {
  const { db, close } = await openDatabase();
  t.after(close);
  const password = random(),
    username = "member",
    origin = "http://localhost:5173";
  await provision(db, username, password, "member");
  const server = createApp({
    origin,
    sessions: authentication(db, random(), random()),
    service: mongoService(db, randomBytes(32)),
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  let cookie = "";
  const device = random();
  async function call(path, status, body, from = origin) {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method: body ? "POST" : "GET",
        headers: {
          Origin: from,
          "Content-Type": "application/json",
          "X-Device-ID": device,
          Cookie: cookie,
        },
        body: JSON.stringify(body),
      },
    );
    const j = await r.json();
    assert.equal(r.status, status, path + " " + (j.error || ""));
    if (path === "session" && body && status === 200) {
      const header = r.headers.get("set-cookie");
      assert.match(header, /HttpOnly/);
      assert.match(header, /SameSite=Strict/);
      cookie = header.split(";")[0];
      assert.deepEqual(Object.keys(j.data).sort(), ["expiresIn", "role"]);
    }
    return j.data;
  }
  assert.deepEqual(await call("session", 200), { role: null, trial: false });
  await call("session/trial", 404, {});
  await call("session", 401, { username, password: random() });
  await call("session", 200, { username, password });
  assert.equal((await call("session", 200)).role, "member");
  await call("giveaways/iphone/join", 403, {}, "https://other.example");
  assert.equal((await call("wallet", 200)).VEs, 850);
  await call("giveaways/iphone/join", 201, {});
  await call("giveaways/iphone/join", 409, {});
  assert.equal((await call("wallet", 200)).VEs, 600);
  assert.ok(
    (await call("me/entries", 200)).some(
      (e) => e.giveawayId === "iphone" && e.joined,
    ),
  );
  await call("session/logout", 200, {});
  await call("me/entries", 401);
});
