import { addCalendarDays } from "../scheduling/rules";

/**
 * Explains the eligible dates returned by /api/public/eligibility.
 * It never decides eligibility itself; the server validates every order.
 */
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekOrder = [1, 2, 3, 4, 5, 6, 0];

export function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "Asia/Manila" })
    .format(new Date(`${date}T12:00:00+08:00`));
}

/** Open dates on which every given item can be fulfilled. */
export function commonDates(openDates: string[], itemDates: string[][]) {
  return openDates.filter(date => itemDates.every(dates => dates.includes(date)));
}

/** "Fri–Sun" for a run of days (including one across Sunday), otherwise "Mon, Wed". Empty when every day is included. */
export function weekdayLabel(weekdays: number[]) {
  const days = new Set(weekdays);
  if (!days.size || days.size === 7) return "";
  const starts = weekOrder.filter(day => days.has(day) && !days.has((day + 6) % 7));
  if (starts.length === 1 && days.size > 2) return `${dayNames[starts[0]]}–${dayNames[(starts[0] + days.size - 1) % 7]}`;
  return weekOrder.filter(day => days.has(day)).map(day => dayNames[day]).join(", ");
}

/** "Fri, Dec 25 – Sun, Dec 27", with separate runs joined by commas. */
export function datesLabel(dates: string[]) {
  const runs: string[][] = [];
  for (const date of dates) {
    const run = runs.at(-1);
    if (run && addCalendarDays(run.at(-1)!, 1) === date) run.push(date);
    else runs.push([date]);
  }
  return runs.map(run => run.length === 1 ? shortDate(run[0]) : `${shortDate(run[0])} – ${shortDate(run.at(-1)!)}`).join("; ");
}

/** A short restriction to show before a date is chosen. Undefined when the item is available on every open date. */
export function availabilityNote({ dates, openDates, mode, weekdays, leadDays }: {
  dates: string[]; openDates: string[]; mode: "regular" | "preorder"; weekdays: number[]; leadDays: number;
}) {
  if (!dates.length) return undefined;
  const startsLater = dates[0] !== openDates[0];
  if (mode === "preorder") {
    const lead = leadDays > 0 ? `Needs ${leadDays} ${leadDays === 1 ? "day" : "days"}` : "";
    return [lead, startsLater ? `from ${shortDate(dates[0])}` : ""].filter(Boolean).join(" · ") || undefined;
  }
  const days = weekdayLabel(weekdays);
  if (days) return [`${days} only`, startsLater ? `next ${shortDate(dates[0])}` : ""].filter(Boolean).join(" · ");
  return startsLater ? `Next available ${shortDate(dates[0])}` : undefined;
}
