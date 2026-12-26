export const day = 86400000;
// A separate event ID per prize and round keeps the participation key unambiguous.
const catalog = [
  ["iphone", "iPhone 15 Pro", 250, "VEs", 1],
  ["watch", "Apple Watch Series 9", 200, "VEs", 3],
  ["airpods", "AirPods Pro 2", 500, "SVEs", 5],
  ["amazon-2000", "₹2,000 Amazon Gift Card", 500, "VEs", 10],
  ["amazon-500", "₹500 Amazon Gift Card", 300, "VEs", 15],
  ["amazon-20", "₹20 Amazon Gift Card", 2000, "Tokens", 20],
];
export function makeStore(now = Date.now()) {
  const events = new Map();
  for (const [prizeId, title, amount, currency, winnerCount] of catalog) {
    const prize = {
      prizeId,
      title,
      amount,
      currency,
      winnerCount,
      type: prizeId.startsWith("amazon") ? "DIGITAL" : "PHYSICAL",
    };
    events.set(prizeId, {
      ...prize,
      id: prizeId,
      startsAt: now - day,
      endsAt: now + 12 * day,
    });
    if (prizeId === "iphone")
      events.set("next-iphone", {
        ...prize,
        id: "next-iphone",
        startsAt: now + 15 * day,
        endsAt: now + 29 * day,
      });
    if (["watch", "amazon-500"].includes(prizeId))
      events.set("past-" + prizeId, {
        ...prize,
        id: "past-" + prizeId,
        startsAt: now - 15 * day,
        endsAt: now - 2 * day,
      });
  }
  const accounts = new Map([
    [
      "member",
      { alias: "VE••72", wallet: { VEs: 850, SVEs: 1200, Tokens: 1500 } },
    ],
  ]);
  const draws = new Map(),
    entries = new Map();
  for (const id of ["past-watch", "past-amazon-500"]) {
    const event = events.get(id);
    entries.set(
      id,
      new Map([["member", { createdAt: now - 5 * day, eligible: true }]]),
    );
    draws.set(id, [
      {
        userId: "member",
        giveawayId: id,
        prizeId: event.prizeId,
        selectedAt: now - 2 * day,
        selectionMethod: "FIXTURE",
      },
    ]);
  }
  return {
    events,
    accounts,
    entries,
    draws,
    claims: new Map(),
    transactions: [],
    audit: [],
  };
}
