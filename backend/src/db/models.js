import { Schema } from "mongoose";
const amount = {
  type: Number,
  required: true,
  min: 1,
  validate: Number.isSafeInteger,
};
const currency = {
  type: String,
  required: true,
  enum: ["VEs", "SVEs", "Tokens"],
};
const key = { giveawayId: String, userId: String };
export function models(connection) {
  function model(name, fields, unique, extra) {
    const schema = new Schema(fields, {
      versionKey: false,
      strict: "throw",
      id: false,
    });
    if (unique) schema.index(unique, { unique: true });
    if (extra) extra(schema);
    return connection.model(name, schema);
  }
  const pair = { giveawayId: 1, userId: 1 };
  const User = model("User", {
    _id: String,
    alias: String,
    role: { type: String, enum: ["member", "admin"] },
    passwordHash: { type: String, select: false },
    blocked: Boolean,
    createdAt: Number,
  });
  const Wallet = model("Wallet", {
    _id: String,
    ...Object.fromEntries(
      currency.enum.map((k) => [
        k,
        {
          type: Number,
          min: 0,
          required: true,
          validate: Number.isSafeInteger,
        },
      ]),
    ),
  });
  const Prize = model("GiveawayPrize", {
    _id: String,
    title: String,
    type: { type: String, enum: ["DIGITAL", "PHYSICAL"] },
  });
  const Event = model(
    "Giveaway",
    {
      _id: String,
      prizeId: String,
      currency,
      amount,
      winnerCount: amount,
      startsAt: Number,
      endsAt: Number,
      finalized: Boolean,
      participants: Number,
    },
    null,
    (s) => s.index({ endsAt: 1 }),
  );
  const Entry = model(
    "GiveawayParticipation",
    {
      ...key,
      prizeId: String,
      transactionId: String,
      createdAt: Number,
      eligible: Boolean,
      deviceHash: String,
      networkHash: String,
      entryAmount: Number,
      entryCurrency: String,
    },
    pair,
  );
  const Tx = model(
    "GiveawayEntryTransaction",
    {
      ...key,
      transactionId: { type: String, unique: true },
      prizeId: String,
      amount,
      currency,
      balanceBefore: Number,
      balanceAfter: Number,
      type: String,
      status: String,
      createdAt: Number,
    },
    pair,
    (s) => s.index({ userId: 1, createdAt: -1 }),
  );
  const Winner = model(
    "GiveawayWinner",
    { ...key, prizeId: String, selectionMethod: String, selectedAt: Number },
    pair,
  );
  const Claim = model(
    "PrizeClaim",
    {
      ...key,
      claimId: { type: String, unique: true },
      status: String,
      createdAt: Number,
      details: { type: String, select: false },
    },
    pair,
  );
  const Audit = model(
    "AuditLog",
    {
      ...key,
      requestId: String,
      action: String,
      result: String,
      amount: Number,
      currency: String,
      at: Number,
    },
    null,
    (s) => s.index({ userId: 1, at: -1 }),
  );
  const Fraud = model("FraudEvent", {
    ...key,
    riskScore: Number,
    deviceHash: String,
    networkHash: String,
    requestId: String,
    signals: [String],
    action: String,
    createdAt: Number,
  });
  const Session = model("LoginSession", {
    _id: String,
    userId: String,
    expiresAt: { type: Date, expires: 0 },
  });
  return {
    Session,
    User,
    Wallet,
    Prize,
    Event,
    Entry,
    Tx,
    Winner,
    Claim,
    Audit,
    Fraud,
  };
}
