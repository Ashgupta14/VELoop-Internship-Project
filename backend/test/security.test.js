import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { openDatabase } from "../src/db/connect.js";
import { mongoService } from "../src/db/service.js";
import { authentication, provision } from "../src/services/auth.js";
import { createApp } from "../src/app.js";
const random = () => randomBytes(32).toString("hex");
test("authenticated MongoDB HTTP operations", async (t) => {
  const { db, close } = await openDatabase();
  t.after(close);
  const passwords = {
    member: random(),
    admin: random(),
    second: random(),
    third: random(),
  };
  for (const [id, pass] of Object.entries(passwords)) {
    await provision(db, id, pass, id === "admin" ? "admin" : "member");
    if (["second", "third"].includes(id))
      await db.Wallet.create({ _id: id, VEs: 850, Tokens: 0, SVEs: 0 });
  }
  const sessions = authentication(db, random(), random());
  const server = createApp({
    sessions,
    service: mongoService(db, randomBytes(32)),
    origin: "http://localhost:5173",
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const device = random();
  async function call(path, expected, token, body, dev = device) {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
        headers: {
          "X-Device-ID": dev,
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
      },
    );
    const j = await r.json();
    assert.equal(r.status, expected, path + " " + (j.error || ""));
    return j.data || j.error;
  }
  const login = async (username) =>
    (
      await call("auth/login", 200, null, {
        username,
        password: passwords[username],
      })
    ).accessToken;
  const user = await login("member"),
    other = await login("second"),
    third = await login("third"),
    admin = await login("admin");
  await t.test(
    "login rejects invalid credentials and malformed sessions",
    async () => {
      await call("auth/login", 401, null, {
        username: "member",
        password: "incorrect",
      });
      await call("wallet", 401, "invalid");
      assert.equal((await call("wallet", 200, user)).VEs, 850);
    },
  );
  await t.test(
    "member cannot draw and admin cannot use member wallet",
    async () => {
      await call("admin/giveaways/iphone/draw", 403, user, {});
      await call("admin/giveaways/iphone/draw", 409, admin, {});
      await call("wallet", 403, admin);
    },
  );
  await t.test(
    "shared device with correlated signals is held without a debit",
    async () => {
      await call("giveaways/iphone/join", 201, user, {});
      assert.equal(
        await call("giveaways/iphone/join", 403, other, {}),
        "SUSPICIOUS_ACTIVITY",
      );
      assert.equal((await call("wallet", 200, other)).VEs, 850);
      assert.equal(await db.Entry.countDocuments({ userId: "second" }), 0);
      const event = await db.Fraud.findOne({ userId: "second" }).lean();
      assert.equal(event.action, "HELD");
      assert.ok(!JSON.stringify(event).includes(device));
    },
  );
  await t.test(
    "shared network alone does not block participation",
    async () => {
      await call("giveaways/iphone/join", 201, third, {}, random());
    },
  );
  await t.test("logout and account block revoke access", async () => {
    await call("auth/logout", 200, user, {});
    await call("wallet", 401, user);
    await db.User.updateOne({ _id: "third" }, { $set: { blocked: true } });
    await call("wallet", 401, third);
  });
  await t.test("login rate limit", async () => {
    for (let i = 0; i < 3; i++) await call("auth/login", 400, null, {});
    await call("auth/login", 429, null, {});
  });
});
