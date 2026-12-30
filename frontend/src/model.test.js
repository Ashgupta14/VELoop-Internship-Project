import test from "node:test";
import assert from "node:assert/strict";
import { mapEvents, prize, timeLeft, label } from "./model.js";
import { snapshot, api } from "./api.js";
const g = {
  id: "live",
  prizeId: "iphone",
  amount: 12500,
  currency: "Tokens",
  status: "ACTIVE",
  startsAt: 150,
  endsAt: 250,
  participants: 3,
};
test("price and count follow the server", () => {
  assert.equal(prize(g).fee, "12,500 Tokens");
  assert.equal(prize(g).users, 3);
  assert.equal(prize({ ...g, amount: 5, currency: "VEs" }).fee, "5 VEs");
});
test("countdown uses opening or closing time", () => {
  assert.equal(timeLeft(g, 160), 90);
  assert.equal(timeLeft({ ...g, status: "UPCOMING" }, 120), 30);
  assert.equal(label({ status: "ENDED" }), "Closed");
});
test("repeated prizes keep their own entries and winner records", () => {
  const old = { ...g, id: "old", status: "ARCHIVED" };
  const data = mapEvents({
    current: [g],
    past: [old],
    entries: [{ giveawayId: "old", joined: true }],
    draws: [
      {
        giveawayId: "old",
        winners: [{ displayName: "M***", selectedAt: 123 }],
      },
    ],
  });
  assert.equal(data.prizes[0].mine, undefined);
  assert.equal(data.past[0].mine.joined, true);
  assert.equal(data.history[0].p.id, "old");
  assert.equal(data.history[0].mask, "M***");
});
test("empty public feed needs no private requests", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path) => {
    calls.push(path);
    return Response.json({
      data: {
        session: { role: null },
        serverTime: Date.now(),
        current: [],
        past: [],
        draws: [],
        entries: [],
        ledger: [],
        wallet: null,
      },
    });
  });
  const result = await snapshot();
  assert.equal(result.wallet, null);
  assert.deepEqual(calls, ["/api/dashboard"]);
  assert.equal(mapEvents(result).events.size, 0);
});
test("duplicate requests and lost connections produce actionable errors", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "ALREADY_PARTICIPATING" }, { status: 409 }),
  );
  await assert.rejects(api("join", {}), /No additional fee/);
  f.mock.mockImplementation(() => {
    throw Error("offline");
  });
  await assert.rejects(api("join", {}), /Refresh/);
  await assert.rejects(snapshot(), /retry/);
});
test("one member refresh makes one request with no browser cache", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: {
        session: { role: "member" },
        serverTime: Date.now(),
        current: [g],
        past: [],
        draws: [],
        entries: [],
        ledger: [],
        wallet: { VEs: 600 },
      },
    }),
  );
  assert.equal((await snapshot()).wallet.VEs, 600);
  assert.equal(f.mock.calls.length, 1);
  const [url, opts] = f.mock.calls[0].arguments;
  assert.equal(url, "/api/dashboard");
  assert.equal(opts.cache, "no-store");
  assert.equal(opts.credentials, "same-origin");
});
test("incomplete dashboard prompts retry instead of showing a false balance", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: {
        session: { role: "member" },
        serverTime: 0,
        current: [],
        past: [],
        draws: [],
        ledger: [],
        entries: [],
        wallet: null,
      },
    }),
  );
  await assert.rejects(snapshot(), /retry/);
});
test("changed price gives a clear message", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "FEE_CHANGED" }, { status: 409 }),
  );
  await assert.rejects(api("giveaways/iphone/join", {}), /No charge/);
});
