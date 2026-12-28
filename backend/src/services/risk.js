// Local review thresholds. A shared network alone never blocks a member.
export async function assess(db, session, account, giveawayId, signals, now) {
  if (!signals) return null;
  const { deviceHash, networkHash } = signals;
  const other = { giveawayId, userId: { $ne: account._id } };
  const shared = await db.Entry.exists({ ...other, deviceHash }).session(
    session,
  );
  const network = await db.Entry.exists({ ...other, networkHash }).session(
    session,
  );
  const failed = await db.Audit.countDocuments({
    userId: account._id,
    action: "JOIN",
    result: { $ne: "SUCCESS" },
    at: { $gt: now - 60000 },
  }).session(session);
  const factors = [];
  let score = 0;
  function add(signal, points) {
    factors.push(signal);
    score += points;
  }
  if (shared) add("SHARED_DEVICE", 45);
  if (network) add("SHARED_NETWORK", 10);
  if (now - account.createdAt < 86400000) add("NEW_ACCOUNT", 15);
  if (failed >= 4) add("REPEATED_FAILURES", 35);
  if (score < 30) return null;
  return {
    riskScore: Math.min(score, 100),
    signals: factors,
    deviceHash,
    networkHash,
    createdAt: now,
    action: score >= 80 ? "BLOCKED" : score >= 45 ? "HELD" : "OBSERVED",
  };
}
