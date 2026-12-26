export const day = 86400000;
export const prizes = [
  [
    "iphone",
    "iPhone 15 Pro",
    "128 GB · Titanium",
    250,
    "VEs",
    1,
    2348,
    "1st Prize",
    "#a467ff",
  ],
  [
    "watch",
    "Apple Watch Series 9",
    "GPS · Midnight sport band",
    200,
    "VEs",
    3,
    1812,
    "2nd Prize",
    "#4ca1ff",
  ],
  [
    "airpods",
    "AirPods Pro 2",
    "Active noise cancellation",
    500,
    "SVEs",
    5,
    3124,
    "3rd Prize",
    "#2bdbbd",
  ],
  ...[
    [2000, 500, "VEs", 10, 1368],
    [500, 300, "VEs", 15, 960],
    [20, 2000, "Tokens", 20, 1140],
  ].map(([amount, cost, currency, count, users]) => [
    "amazon-" + amount,
    "Amazon Gift Card",
    "₹" + fmt(amount) + " digital voucher",
    cost,
    currency,
    count,
    users,
    "Lucky Draw",
    "#ff9d43",
  ]),
].map(([id, name, description, cost, currency, count, users, rank, color]) => ({
  id,
  name,
  description,
  cost,
  currency,
  count,
  users,
  rank,
  color,
  digital: id.startsWith("amazon"),
  fee: fmt(cost) + " " + currency,
  title: id.startsWith("amazon")
    ? description.split(" ")[0] + " " + name
    : name,
}));
export function fmt(n) {
  return n.toLocaleString("en-IN");
}
export const date = (t) =>
  new Date(t).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }) + " IST";
export const initial = {
  signed: true,
  entries: [],
  remind: false,
  claims: {},
  wallet: { VEs: 850, SVEs: 1200, Tokens: 1500 },
};
export const scenarios = [
  "Live",
  "Visitor",
  "Low balance",
  "Ends in 10 seconds",
  "Selecting winners",
  "Physical winner",
  "Voucher winner",
  "Non-winner",
  "Upcoming",
  "Claim expired",
  "Loading",
  "Error",
];
export function fresh(s = "Live") {
  const end =
    Date.now() +
    ({
      "Ends in 10 seconds": 10000,
      "Selecting winners": -1000,
      "Physical winner": -60000,
      "Voucher winner": -60000,
      "Non-winner": -60000,
      Upcoming: -day,
      "Claim expired": -8 * day,
    }[s] ?? 12 * day + 8 * 3600000 + 45 * 60000 + 34000);
  const win = {
    "Physical winner": "iphone",
    "Voucher winner": "amazon-2000",
    "Claim expired": "watch",
  }[s];
  return {
    ...initial,
    s,
    end,
    win,
    entries: win ? [win] : s === "Non-winner" ? ["watch"] : [],
    signed: s !== "Visitor",
    wallet:
      s === "Low balance" ? { VEs: 20, SVEs: 50, Tokens: 100 } : initial.wallet,
  };
}
export const me = "VE-72";
export function results(win, round) {
  let i = 0;
  return prizes.flatMap((p) =>
    Array.from({ length: p.count }, (_, j) => ({
      p,
      id: j === 0 && win === p.id ? me : "demo-" + round + "-" + i++,
      mask: "VE••••" + (10 + ((i * 17 + round * 3 + 90) % 90)),
    })),
  );
}
export function enter(state, p, now) {
  const { signed, entries, wallet, end } = state;
  if (
    !signed ||
    now >= end ||
    now < end - 14 * day ||
    entries.includes(p.id) ||
    wallet[p.currency] < p.cost
  )
    return state;
  return {
    ...state,
    entries: [...entries, p.id],
    wallet: { ...wallet, [p.currency]: wallet[p.currency] - p.cost },
  };
}
