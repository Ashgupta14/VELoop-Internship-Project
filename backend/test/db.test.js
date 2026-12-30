import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "../src/db/connect.js";
import { mongoService } from "../src/db/service.js";
import { day } from "../src/store.js";
test(
  "MongoDB integration and durable restart",
  { timeout: 90000 },
  async (t) => {
    const folder = await mkdtemp(join(tmpdir(), "veloop-"));
    const options = { folder, port: 27149 };
    let store = await openDatabase(options);
    t.after(async () => {
      await store.close();
      await rm(folder, { recursive: true, force: true });
    });
    const { db } = store,
      key = randomBytes(32);
    let now = Date.now();
    const svc = mongoService(db, key, () => now);
    await t.test(
      "one clock boundary partitions events and expires old claims",
      async () => {
        const original = now;
        try {
          const g = await svc.get("iphone");
          now = g.endsAt - 1;
          assert.ok((await svc.dashboard()).current.some((e) => e.id === g.id));
          now++;
          const d = await svc.dashboard("member");
          assert.ok(!d.current.some((e) => e.id === g.id));
          assert.equal(d.past.find((e) => e.id === g.id).status, "ENDED");
          assert.ok(d.entries.every((e) => e.claimStatus === "EXPIRED"));
          assert.ok(
            [...d.current, ...d.past].every((e) => e.serverTime === now),
          );
        } finally {
          now = original;
        }
      },
    );
    await t.test("two connections compete for one entry", async () => {
      const other = await openDatabase({
        uri: store.conn.client.s.url,
        seed: false,
      });
      try {
        const alt = mongoService(other.db, key);
        const attempts = await Promise.allSettled(
          Array.from({ length: 6 }, (_, i) =>
            (i % 2 ? svc : alt).join("iphone", "member"),
          ),
        );
        assert.equal(
          attempts.filter((a) => a.status === "fulfilled").length,
          1,
        );
        for (const a of attempts)
          if (a.reason) assert.equal(a.reason.code, "ALREADY_PARTICIPATING");
        assert.equal((await svc.wallet("member")).VEs, 600);
        assert.equal((await svc.transactions("member")).length, 1);
      } finally {
        await other.close();
      }
    });
    await t.test("ledger failure rolls back wallet and entry", async () => {
      const original = db.Tx.prototype.save;
      db.Tx.prototype.save = async () => {
        throw Error("test write failure");
      };
      try {
        await assert.rejects(svc.join("watch", "member"), /test write failure/);
      } finally {
        db.Tx.prototype.save = original;
      }
      assert.equal((await svc.wallet("member")).VEs, 600);
      assert.equal(await db.Entry.countDocuments({ giveawayId: "watch" }), 0);
    });
    await t.test(
      "encrypted claim, no duplicate and no public data",
      async () => {
        const email = "demo@example.com";
        await svc.claim("past-amazon-500", "member", { email });
        await assert.rejects(
          svc.claim("past-amazon-500", "member", { email }),
          { code: "CLAIM_NOT_ALLOWED" },
        );
        const row = await db.Claim.findOne().select("+details").lean();
        assert.ok(row.details && !row.details.includes(email));
        assert.ok(!JSON.stringify(await svc.history()).includes(email));
      },
    );
    await t.test("draw can finalize only once", async () => {
      now += 13 * day;
      const attempts = await Promise.allSettled([
        svc.draw("iphone", "admin"),
        svc.draw("iphone", "admin"),
      ]);
      assert.equal(attempts.filter((x) => x.status === "fulfilled").length, 1);
      assert.equal((await svc.winners("iphone")).winners.length, 1);
    });
    await t.test(
      "restart retains the debit, claim, winner and audit records",
      async () => {
        await store.close();
        store = await openDatabase(options);
        const persisted = mongoService(store.db, key);
        assert.equal((await persisted.wallet("member")).VEs, 600);
        assert.equal(
          (await persisted.myClaim("past-amazon-500", "member")).claimStatus,
          "SUBMITTED",
        );
        assert.equal((await persisted.winners("iphone")).winners.length, 1);
        assert.equal(
          await store.db.Audit.countDocuments({
            action: "JOIN",
            result: "SUCCESS",
          }),
          1,
        );
      },
    );
  },
);
