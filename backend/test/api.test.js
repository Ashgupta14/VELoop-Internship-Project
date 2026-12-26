import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";
import { makeStore, day } from "../src/store.js";
import { createService } from "../src/services/giveaways.js";
async function fixture(t) {
  let now = Date.now();
  const db = makeStore(now);
  const sessions = new Map([
    ["user", { id: "member", role: "member" }],
    ["staff", { id: "admin", role: "admin" }],
  ]);
  const service = createService(db, () => now);
  const server = createApp({
    service,
    sessions,
    origin: "http://localhost:5173",
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const call = async (
    path,
    status = 200,
    body,
    token = "user",
    headers = {},
  ) => {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method: body === undefined ? "GET" : "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          ...headers,
        },
        body: typeof body === "string" ? body : JSON.stringify(body),
      },
    );
    const json = await res.json();
    assert.ok(
      [status].flat().includes(res.status),
      path + " " + JSON.stringify(json),
    );
    return json.data ?? json.error;
  };
  const g = (path, ...args) => call("giveaways/" + path, ...args);
  return { db, g, call, advance: (days) => (now += days * day) };
}
test("public catalog, event boundaries and private history", async (t) => {
  const { g } = await fixture(t);
  const list = await g("current", 200, undefined, "");
  assert.deepEqual(
    list.map((x) => x.amount),
    [250, 200, 500, 500, 300, 2000, 250],
  );
  assert.equal((await g("previous")).length, 2);
  assert.equal(
    (await g("previous/winners"))[0].winners[0].displayName,
    "VE••72",
  );
  assert.equal((await g("iphone/winners")).finalized, false);
  await g("bad", 404);
  await g("iphone/my-status", 401, undefined, "");
  await g("iphone/join", 401, {}, "");
  await g("next-iphone/join", 409, {});
  await g("past-watch/join", 409, {});
});
test("simultaneous requests debit just once", async (t) => {
  const { call, g, db } = await fixture(t);
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      return g("iphone/join", [201, 409], {});
    }),
  );
  assert.equal((await call("wallet")).VEs, 600);
  assert.equal((await call("wallet/transactions")).length, 1);
  assert.equal(db.transactions[0].balanceBefore, 850);
  assert.equal((await g("iphone/my-status")).joined, true);
  assert.equal(await g("iphone/join", 409, {}), "ALREADY_PARTICIPATING");
});
test("fee is server-controlled and currencies are isolated", async (t) => {
  const { g, call } = await fixture(t);
  for (const body of [
    { amount: 0 },
    { userId: "other" },
    { currency: "Tokens" },
    { giveawayId: "watch" },
  ])
    await g("iphone/join", 400, body);
  await g("airpods/join", 201, { giveawayId: "airpods" });
  assert.equal(
    await g("amazon-20/join", 409, {}),
    "INSUFFICIENT_TOKEN_BALANCE",
  );
  assert.deepEqual(await call("wallet"), { VEs: 850, SVEs: 700, Tokens: 1500 });
});
test("only admins can finalize ended events and draws cannot repeat", async (t) => {
  const { call, g, db, advance } = await fixture(t);
  const path = "admin/giveaways/iphone/draw";
  await call(path, 403, {});
  await call(path, 409, {}, "staff");
  await g("iphone/join", 201, {});
  for (const [uid, eligible] of [
    ["second", true],
    ["review", false],
  ]) {
    db.accounts.set(uid, { alias: "VE••10" });
    db.entries.get("iphone").set(uid, { eligible });
  }
  advance(12);
  assert.equal((await g("iphone")).status, "ENDED");
  await g("iphone/join", 409, {});
  const draw = await call(path, 201, {}, "staff");
  assert.equal(draw.winners.length, 1);
  assert.ok(!JSON.stringify(draw).includes("userId"));
  assert.notEqual(db.draws.get("iphone")[0].userId, "review");
  await call(path, 409, {}, "staff");
  advance(3);
  await g("next-iphone/join", 201, {});
});
test("claim ownership, correct fields, privacy, single submission and expiry", async (t) => {
  const { g, advance } = await fixture(t);
  const digital = { email: "demo@example.com" };
  await g("iphone/claim", 403, digital);
  await g("past-watch/claim", 400, digital);
  await g("past-amazon-500/claim", 400, { ...digital, winnerId: "member" });
  const receipt = await g("past-amazon-500/claim", 201, digital);
  assert.ok(!JSON.stringify(receipt).includes("@"));
  await g("past-amazon-500/claim", 403, digital);
  const status = await g("past-amazon-500/my-claim");
  assert.equal(status.claimStatus, "SUBMITTED");
  assert.ok(!JSON.stringify(status).includes("@"));
  advance(5);
  await g("past-watch/claim", 403, {});
});
test("physical delivery validation", async (t) => {
  const { g } = await fixture(t);
  const fields = {
    name: "Demo Member",
    phone: "9000000000",
    address: "Demo road",
    state: "Demo",
    city: "Demo",
    pin: "490001",
  };
  await g("past-watch/claim", 400, { ...fields, pin: "012" });
  await g("past-watch/claim", 201, fields);
});
test("request boundaries and throttling", async (t) => {
  const { g } = await fixture(t);
  await g("current", 403, undefined, "user", { Origin: "https://example.org" });
  await g("watch/join", 413, { s: "a".repeat(9000) });
  await g("watch/join", 400, "{");
  for (let i = 0; i < 30; i++) await g("watch/join", 401, {}, "");
  await g("watch/join", 429, {}, "");
});
test("draw fills up to three watch slots without selecting a blocked member", async (t) => {
  const { db, g, advance, call } = await fixture(t);
  await g("watch/join", 201, {});
  for (let i = 0; i < 3; i++) {
    const id = "member" + i;
    db.accounts.set(id, { alias: "VE••0" + i, blocked: i === 0 });
    db.entries.get("watch").set(id, { eligible: true });
  }
  advance(12);
  const draw = await call("admin/giveaways/watch/draw", 201, {}, "staff");
  assert.equal(new Set(draw.winners.map((w) => w.displayName)).size, 3);
  assert.ok(!draw.winners.some((w) => w.displayName === "VE••00"));
  assert.equal((await g("watch/my-status")).won, true);
});
