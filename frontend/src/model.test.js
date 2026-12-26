import { test } from "node:test";
import assert from "node:assert/strict";
import { enter, fresh, prizes, results, me } from "./model.js";
for (const p of prizes)
  test(p.id + ": debit once, reject invalid entries", () => {
    const s = fresh(),
      now = Date.now();
    s.wallet = { ...s.wallet, Tokens: 2500 };
    const updated = enter(s, p, now);
    assert.deepEqual(updated.wallet, {
      ...s.wallet,
      [p.currency]: s.wallet[p.currency] - p.cost,
    });
    assert.deepEqual(updated.entries, [p.id]);
    assert.equal(enter(updated, p, now), updated);
    for (const invalid of [
      fresh("Visitor"),
      fresh("Low balance"),
      fresh("Upcoming"),
      fresh("Non-winner"),
    ])
      assert.equal(enter(invalid, p, now), invalid);
    assert.equal(enter(s, p, s.end), s);
  });
test("Winner fixtures respect distribution and identity", () => {
  const rows = results("watch", 0);
  assert.equal(rows.filter((w) => w.id === me).length, 1);
  assert.equal(rows.find((w) => w.id === me).p.id, "watch");
  for (const p of prizes)
    assert.equal(rows.filter((w) => w.p === p).length, p.count);
});
