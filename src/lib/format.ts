const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** "$120", "$12.50", or "Free". */
export function formatPrice(price: number): string {
  if (price === 0) return "Free";
  return Number.isInteger(price) ? whole.format(price) : cents.format(price);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function plural(n: number, unit: string) {
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago", "on Mar 4, 2026". */
export function formatListedAgo(timestamp: string, now: number): string {
  const elapsed = Math.max(0, now - Date.parse(timestamp));
  if (elapsed < MINUTE) return "just now";
  if (elapsed < HOUR) return plural(Math.floor(elapsed / MINUTE), "minute");
  if (elapsed < DAY) return plural(Math.floor(elapsed / HOUR), "hour");
  if (elapsed < 7 * DAY) return plural(Math.floor(elapsed / DAY), "day");
  if (elapsed < 30 * DAY) return plural(Math.floor(elapsed / (7 * DAY)), "week");
  return `on ${shortDate.format(new Date(timestamp))}`;
}

/** Counts characters the way Postgres does (code points), so an emoji counts as one. */
export function charCount(text: string): number {
  return [...text].length;
}
