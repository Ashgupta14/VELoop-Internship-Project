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

const styles = {
  iphone: ["1st Prize", "128 GB · Titanium", "#a467ff"],
  watch: ["2nd Prize", "GPS · Midnight sport band", "#4ca1ff"],
  airpods: ["3rd Prize", "Active noise cancellation", "#2bdbbd"],
};
export function prize(g) {
  const digital = g.type === "DIGITAL";
  const [rank, description, color] =
    styles[g.prizeId] ??
    (digital
      ? ["Lucky Draw", "Digital voucher", "#ff9d43"]
      : ["Giveaway", "Physical reward", "#a467ff"]);
  return {
    ...g,
    digital,
    rank,
    description,
    color,
    cost: g.amount,
    count: g.winnerCount,
    users: g.participants,
    fee: fmt(g.amount) + " " + g.currency,
  };
}
export const timeLeft = (g, now) =>
  (g.status === "UPCOMING" ? g.startsAt : g.endsAt) - now;
export const label = (g) =>
  ({
    ACTIVE: "Live",
    UPCOMING: "Upcoming",
    ENDED: "Closed",
    ARCHIVED: "Results",
  })[g.status];
export function mapEvents(data) {
  const entries = new Map(data.entries.map((x) => [x.giveawayId, x]));
  const events = new Map(
    [...data.past, ...data.current].map((x) => [
      x.id,
      { ...prize(x), mine: entries.get(x.id) },
    ]),
  );
  const history = data.draws.flatMap((d) =>
    events.has(d.giveawayId)
      ? d.winners.map((w) => ({
          p: events.get(d.giveawayId),
          mask: w.displayName,
          when: w.selectedAt,
        }))
      : [],
  );
  return {
    events,
    history,
    prizes: data.current.map((x) => events.get(x.id)),
    past: data.past.map((x) => events.get(x.id)),
  };
}
