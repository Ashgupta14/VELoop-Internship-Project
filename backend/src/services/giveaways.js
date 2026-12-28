import { randomInt, randomUUID } from "node:crypto";
import { day } from "../store.js";
import { z } from "zod";
export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const text = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[^<>\p{Cc}]+$/u);
export const schemas = {
  PHYSICAL: z.strictObject({
    name: text,
    phone: z.string().regex(/^[6-9]\d{9}$/),
    address: text,
    city: text,
    state: text,
    pin: z.string().regex(/^[1-9]\d{5}$/),
  }),
  DIGITAL: z.strictObject({ email: z.email().max(254) }),
};
const codes = { VEs: "VE", SVEs: "SVE", Tokens: "TOKEN" };
export function createService(db, clock = Date.now) {
  function event(id) {
    const g = db.events.get(id);
    if (!g) throw new ApiError(404, "GIVEAWAY_NOT_FOUND");
    return g;
  }
  function account(uid) {
    const a = db.accounts.get(uid);
    if (!a || a.blocked) throw new ApiError(403, "PARTICIPATION_BLOCKED");
    return a;
  }
  function status(g, now) {
    if (now < g.startsAt) return "UPCOMING";
    if (now < g.endsAt) return "ACTIVE";
    return db.draws.has(g.id) ? "ARCHIVED" : "ENDED";
  }
  function details(g, now) {
    return {
      ...g,
      status: status(g, now),
      participants: db.entries.get(g.id)?.size || 0,
      serverTime: now,
    };
  }
  function list(past) {
    const now = clock();
    return [...db.events.values()]
      .filter((g) => now >= g.endsAt === past)
      .sort((a, b) => (past ? b.endsAt - a.endsAt : a.startsAt - b.startsAt))
      .map((g) => details(g, now));
  }
  function winners(id) {
    const g = event(id);
    return {
      giveawayId: id,
      title: g.title,
      finalized: db.draws.has(id),
      winners: (db.draws.get(id) || []).map((w) => ({
        displayName: db.accounts.get(w.userId).alias,
        prizeId: g.prizeId,
        selectedAt: w.selectedAt,
      })),
    };
  }
  function personal(id, uid) {
    const g = event(id),
      now = clock();
    const entry = db.entries.get(id)?.get(uid);
    const win = db.draws.get(id)?.find((w) => w.userId === uid);
    const claim = db.claims.get(id)?.get(uid);
    return {
      giveawayId: id,
      status: status(g, now),
      joined: !!entry,
      joinedAt: entry?.createdAt ?? null,
      won: !!win,
      claimDeadline: win ? win.selectedAt + 7 * day : null,
      claimStatus:
        claim?.status ??
        (win
          ? now >= win.selectedAt + 7 * day
            ? "EXPIRED"
            : "AVAILABLE"
          : null),
    };
  }
  function join(id, uid) {
    const g = event(id),
      now = clock(),
      a = account(uid);
    if (now >= g.endsAt) throw new ApiError(409, "GIVEAWAY_ENDED");
    if (now < g.startsAt) throw new ApiError(409, "GIVEAWAY_NOT_ACTIVE");
    const entries = db.entries.get(id) || new Map();
    if (entries.has(uid)) throw new ApiError(409, "ALREADY_PARTICIPATING");
    const before = a.wallet[g.currency];
    if (!Number.isSafeInteger(before) || before < g.amount)
      throw new ApiError(409, "INSUFFICIENT_" + codes[g.currency] + "_BALANCE");
    const tx = {
      transactionId: randomUUID(),
      userId: uid,
      giveawayId: id,
      prizeId: g.prizeId,
      currency: g.currency,
      amount: g.amount,
      type: "ENTRY",
      status: "SUCCESS",
      balanceBefore: before,
      balanceAfter: before - g.amount,
      createdAt: now,
    };
    // Synchronous, single-process demo only. Replace the entire write set with a MongoDB transaction.
    entries.set(uid, {
      transactionId: tx.transactionId,
      createdAt: now,
      eligible: true,
    });
    db.entries.set(id, entries);
    a.wallet[g.currency] = tx.balanceAfter;
    db.transactions.push(tx);
    db.audit.push({ action: "JOIN", id, uid, at: now });
    return {
      giveawayId: id,
      transactionId: tx.transactionId,
      amount: g.amount,
      currency: g.currency,
      balanceAfter: tx.balanceAfter,
    };
  }
  function draw(id, actor) {
    const g = event(id),
      now = clock();
    if (now < g.endsAt) throw new ApiError(409, "DRAW_TOO_EARLY");
    if (db.draws.has(id)) throw new ApiError(409, "DRAW_FINALIZED");
    const pool = [...(db.entries.get(id) || [])]
      .filter(
        ([uid, e]) =>
          e.eligible && db.accounts.has(uid) && !db.accounts.get(uid).blocked,
      )
      .map(([uid]) => uid);
    const chosen = [];
    const limit = g.prizeId === "iphone" ? 1 : g.winnerCount;
    while (pool.length && chosen.length < limit) {
      const index = randomInt(pool.length);
      const userId = pool[index];
      pool[index] = pool.at(-1);
      pool.pop();
      chosen.push({
        userId,
        giveawayId: id,
        prizeId: g.prizeId,
        selectedAt: now,
        selectionMethod: "RANDOM",
      });
    }
    db.draws.set(id, chosen);
    db.audit.push({
      action: "DRAW",
      id,
      uid: actor,
      at: now,
      count: chosen.length,
    });
    return winners(id);
  }
  function claim(id, uid, body) {
    const g = event(id);
    account(uid);
    const { claimStatus } = personal(id, uid);
    if (claimStatus !== "AVAILABLE")
      throw new ApiError(403, "CLAIM_NOT_ALLOWED");
    const parsed = schemas[g.type].safeParse(body);
    if (!parsed.success) throw new ApiError(400, "INVALID_CLAIM_DETAILS");
    const claims = db.claims.get(id) || new Map();
    const receipt = {
      giveawayId: id,
      status: "SUBMITTED",
      createdAt: clock(),
      claimId: randomUUID(),
    };
    claims.set(uid, { ...receipt, details: parsed.data });
    db.claims.set(id, claims);
    db.audit.push({ action: "CLAIM", id, uid, at: receipt.createdAt });
    return receipt;
  }
  return {
    list,
    get: (id) => details(event(id), clock()),
    personal,
    join,
    draw,
    winners,
    claim,
    history: () =>
      list(true)
        .filter((g) => g.status === "ARCHIVED")
        .map((g) => winners(g.id)),
    wallet: (uid) => ({ ...account(uid).wallet }),
    transactions: (uid) =>
      db.transactions
        .filter((tx) => tx.userId === uid)
        .map(({ userId, ...tx }) => tx),
    myClaim: (id, uid) => {
      const { claimStatus, claimDeadline } = personal(id, uid);
      return { giveawayId: id, claimStatus, claimDeadline };
    },
  };
}
