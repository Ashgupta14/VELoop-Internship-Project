import { randomUUID, createCipheriv, randomBytes } from "node:crypto";
import { ApiError, schemas } from "../services/giveaways.js";
import { assess } from "../services/risk.js";
import { day } from "../store.js";
function seal(data, key) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(data)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}
export function mongoService(db, key, clock = Date.now) {
  const { User, Wallet, Prize, Event, Entry, Tx, Winner, Claim, Audit } = db;
  const write = async (M, data, session) => new M(data).save({ session });
  const tx = (fn) =>
    User.db.transaction(fn, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    });
  const one = async (id, session) => {
    const g = await Event.findById(id).session(session).lean();
    if (!g) throw new ApiError(404, "GIVEAWAY_NOT_FOUND");
    return g;
  };
  async function member(uid, session) {
    const u = await User.findById(uid).session(session).lean();
    if (!u || u.blocked) throw new ApiError(403, "PARTICIPATION_BLOCKED");
    return u;
  }
  function status(g, now) {
    return now < g.startsAt
      ? "UPCOMING"
      : now < g.endsAt
        ? "ACTIVE"
        : g.finalized
          ? "ARCHIVED"
          : "ENDED";
  }
  async function details(g) {
    return describe(g, await Prize.findById(g.prizeId).lean(), clock());
  }
  function describe({ _id, finalized, ...g }, { title, type }, now) {
    return {
      id: _id,
      ...g,
      title,
      type,
      status: status({ ...g, finalized }, now),
      serverTime: now,
    };
  }
  async function list(past) {
    const rows = await Event.find({
      endsAt: past ? { $lte: clock() } : { $gt: clock() },
    })
      .sort(past ? { endsAt: -1, _id: 1 } : { startsAt: 1 })
      .lean();
    return Promise.all(rows.map(details));
  }
  async function personal(id, uid) {
    const filter = { giveawayId: id, userId: uid };
    const [g, e, w, c] = await Promise.all([
      one(id),
      Entry.findOne(filter).lean(),
      Winner.findOne(filter).lean(),
      Claim.findOne(filter).lean(),
    ]);
    return participation(g, e, w, c, clock());
  }
  function participation(g, e, w, c, now) {
    const deadline = w ? w.selectedAt + 7 * day : null;
    return {
      giveawayId: g._id,
      status: status(g, now),
      joined: !!e,
      joinedAt: e?.createdAt ?? null,
      won: !!w,
      claimDeadline: deadline,
      claimStatus:
        c?.status ?? (w ? (now >= deadline ? "EXPIRED" : "AVAILABLE") : null),
    };
  }
  async function winners(id) {
    const g = await one(id);
    const { title } = await Prize.findById(g.prizeId).lean();
    const rows = g.finalized
      ? await Winner.find({ giveawayId: id }).lean()
      : [];
    const users = await User.find(
      { _id: { $in: rows.map((w) => w.userId) } },
      "alias",
    ).lean();
    const aliases = new Map(users.map((u) => [u._id, u.alias]));
    return {
      giveawayId: id,
      title,
      finalized: g.finalized,
      winners: rows.map((w) => ({
        displayName: aliases.get(w.userId) || "VE••",
        prizeId: g.prizeId,
        selectedAt: w.selectedAt,
      })),
    };
  }
  async function action(action, giveawayId, userId, body) {
    const meta = { action, giveawayId, userId, requestId: randomUUID() };
    try {
      return await tx(async (session) => {
        const result = await body(session);
        await write(
          Audit,
          {
            ...meta,
            amount: result.amount,
            currency: result.currency,
            at: clock(),
            result: "SUCCESS",
          },
          session,
        );
        return result;
      });
    } catch (err) {
      if (err.code === 11000)
        err = new ApiError(
          409,
          action === "JOIN"
            ? "ALREADY_PARTICIPATING"
            : action === "CLAIM"
              ? "CLAIM_NOT_ALLOWED"
              : "DRAW_FINALIZED",
        );
      if (err.risk || err.code === "ALREADY_PARTICIPATING") {
        const risk = err.risk || {
          riskScore: 30,
          signals: ["DUPLICATE_ENTRY"],
          action: "BLOCKED",
          createdAt: clock(),
        };
        await db.Fraud.create({
          ...risk,
          giveawayId,
          userId,
          requestId: meta.requestId,
        });
      }
      if (err instanceof ApiError)
        await Audit.create({ ...meta, at: clock(), result: err.code });
      throw err;
    }
  }
  function join(id, uid, signals, expectedFee) {
    return action("JOIN", id, uid, async (session) => {
      const g = await one(id, session);
      const account = await member(uid, session);
      const now = clock(),
        filter = { giveawayId: id, userId: uid };
      if (now >= g.endsAt || g.finalized)
        throw new ApiError(409, "GIVEAWAY_ENDED");
      if (now < g.startsAt) throw new ApiError(409, "GIVEAWAY_NOT_ACTIVE");
      if (await Entry.exists(filter).session(session))
        throw new ApiError(409, "ALREADY_PARTICIPATING");
      if (
        expectedFee &&
        (g.amount !== expectedFee.amount || g.currency !== expectedFee.currency)
      )
        throw new ApiError(409, "FEE_CHANGED");
      const risk = await assess(db, session, account, id, signals, now);
      if (risk) {
        if (risk.action !== "OBSERVED") {
          const err = new ApiError(403, "SUSPICIOUS_ACTIVITY");
          err.risk = risk;
          throw err;
        }
        await write(db.Fraud, { ...filter, ...risk }, session);
      }
      const { amount, currency, prizeId } = g;
      const before = await Wallet.findOneAndUpdate(
        { _id: uid, [currency]: { $gte: amount } },
        { $inc: { [currency]: -amount } },
        { session, returnDocument: "before" },
      ).lean();
      if (!before)
        throw new ApiError(
          409,
          "INSUFFICIENT_" +
            { VEs: "VE", SVEs: "SVE", Tokens: "TOKEN" }[currency] +
            "_BALANCE",
        );
      const transactionId = randomUUID(),
        balanceAfter = before[currency] - amount;
      const row = { ...filter, prizeId, transactionId, createdAt: now };
      await write(
        Entry,
        {
          ...row,
          eligible: true,
          ...signals,
          entryAmount: amount,
          entryCurrency: currency,
        },
        session,
      );
      await write(
        Tx,
        {
          ...row,
          amount,
          currency,
          balanceBefore: before[currency],
          balanceAfter,
          status: "SUCCESS",
          type: "ENTRY",
        },
        session,
      );
      const locked = await Event.updateOne(
        { _id: id, endsAt: { $gt: clock() }, finalized: false },
        { $inc: { participants: 1 } },
        { session },
      );
      if (!locked.modifiedCount) throw new ApiError(409, "GIVEAWAY_ENDED");
      return { transactionId, giveawayId: id, currency, amount, balanceAfter };
    });
  }
  async function draw(id, uid) {
    await action("DRAW", id, uid, async (session) => {
      const g = await one(id, session);
      if (clock() < g.endsAt) throw new ApiError(409, "DRAW_TOO_EARLY");
      if (g.finalized) throw new ApiError(409, "DRAW_FINALIZED");
      await Event.updateOne(
        { _id: id },
        { $set: { finalized: true } },
        { session },
      );
      const pool = await Entry.aggregate([
        { $match: { giveawayId: id, eligible: true } },
        {
          $lookup: {
            from: User.collection.name,
            localField: "userId",
            foreignField: "_id",
            as: "member",
          },
        },
        { $match: { "member.blocked": false } },
        { $sample: { size: g.prizeId === "iphone" ? 1 : g.winnerCount } },
      ]).session(session);
      for (const row of pool)
        await write(
          Winner,
          {
            giveawayId: id,
            userId: row.userId,
            prizeId: g.prizeId,
            selectedAt: clock(),
            selectionMethod: "RANDOM",
          },
          session,
        );
      return {};
    });
    return winners(id);
  }
  function claim(id, uid, body) {
    return action("CLAIM", id, uid, async (session) => {
      const g = await one(id, session);
      await member(uid, session);
      const filter = { giveawayId: id, userId: uid };
      const win = await Winner.findOne(filter).session(session);
      if (
        !win ||
        clock() >= win.selectedAt + 7 * day ||
        (await Claim.exists(filter).session(session))
      )
        throw new ApiError(403, "CLAIM_NOT_ALLOWED");
      const prize = await Prize.findById(g.prizeId).session(session);
      const parsed = schemas[prize.type].safeParse(body);
      if (!parsed.success) throw new ApiError(400, "INVALID_CLAIM_DETAILS");
      const receipt = {
        giveawayId: id,
        status: "SUBMITTED",
        createdAt: clock(),
        claimId: randomUUID(),
      };
      await write(
        Claim,
        { ...receipt, userId: uid, details: seal(parsed.data, key) },
        session,
      );
      return receipt;
    });
  }
  // One transaction keeps entries, debits and event boundaries consistent.
  // Read collections sequentially because the session cannot run parallel queries.
  function dashboard(uid) {
    return tx(async (session) => {
      const events = await Event.find().session(session).lean();
      const serverTime = clock();
      const byId = new Map(events.map((g) => [g._id, g]));
      const catalog = new Map(
        (await Prize.find().session(session).lean()).map((p) => [p._id, p]),
      );
      const current = [],
        past = [];
      for (const g of events) {
        const list = g.endsAt > serverTime ? current : past;
        list.push(describe(g, catalog.get(g.prizeId), serverTime));
      }
      current.sort((a, b) => a.startsAt - b.startsAt);
      past.sort(
        (a, b) =>
          b.endsAt - a.endsAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      );
      const draws = past
        .filter((g) => g.status === "ARCHIVED")
        .map((g) => ({
          giveawayId: g.id,
          title: g.title,
          finalized: true,
          winners: [],
        }));
      const groups = new Map(draws.map((d) => [d.giveawayId, d.winners]));
      const wins = await Winner.find(
        { giveawayId: { $in: [...groups.keys()] } },
        "giveawayId userId selectedAt prizeId",
      )
        .session(session)
        .lean();
      const users = await User.find(
        { _id: { $in: [...new Set(wins.map((w) => w.userId))] } },
        "alias",
      )
        .session(session)
        .lean();
      const aliases = new Map(users.map((u) => [u._id, u.alias]));
      const mine = new Map();
      for (const w of wins) {
        groups.get(w.giveawayId).push({
          displayName: aliases.get(w.userId) || "VE••",
          prizeId: w.prizeId,
          selectedAt: w.selectedAt,
        });
        if (uid && w.userId === uid) mine.set(w.giveawayId, w);
      }
      const feed = {
        serverTime,
        current,
        past,
        draws,
        wallet: null,
        ledger: [],
        entries: [],
      };
      if (!uid) return feed;
      const filter = { userId: uid };
      feed.wallet = await Wallet.findById(uid, "-_id").session(session).lean();
      if (!feed.wallet) throw new ApiError(404, "WALLET_NOT_FOUND");
      feed.ledger = await Tx.find(filter, "-_id -userId")
        .sort({ createdAt: -1 })
        .session(session)
        .lean();
      const entries = await Entry.find(filter, "giveawayId createdAt")
        .session(session)
        .lean();
      const claims = new Map(
        (
          await Claim.find(filter, "giveawayId status").session(session).lean()
        ).map((c) => [c.giveawayId, c]),
      );
      feed.entries = entries.map((e) =>
        participation(
          byId.get(e.giveawayId),
          e,
          mine.get(e.giveawayId),
          claims.get(e.giveawayId),
          serverTime,
        ),
      );
      return feed;
    });
  }
  return {
    dashboard,
    storage: "mongodb",
    entries: async (uid) => {
      const ids = await Entry.distinct("giveawayId", { userId: uid });
      return Promise.all(ids.map((id) => personal(id, uid)));
    },
    list,
    get: async (id) => details(await one(id)),
    personal,
    winners,
    join,
    claim,
    draw,
    wallet: async (uid) => {
      await member(uid);
      return Wallet.findById(uid, "-_id").lean();
    },
    transactions: (uid) =>
      Tx.find({ userId: uid }, "-_id -userId").sort({ createdAt: -1 }).lean(),
    myClaim: async (id, uid) => {
      const { claimDeadline, claimStatus } = await personal(id, uid);
      return { giveawayId: id, claimDeadline, claimStatus };
    },
    history: async () =>
      Promise.all(
        (
          await Event.find({ finalized: true }).sort({ endsAt: -1, _id: 1 })
        ).map((g) => winners(g._id)),
      ),
  };
}
