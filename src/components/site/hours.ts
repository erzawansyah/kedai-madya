/** Opening-hours logic shared by the status chip, the WA order tray and the home JSON-LD (server and client safe). */

export type Hours = { open: string; close: string; timezone: string; closedDays?: number[] };

/** Index 0 = Minggu ... 6 = Sabtu, same as settings.hours.closedDays and Date#getDay. */
export const DAY_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAY_SCHEMA = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const fromMin = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, "0") + "." + String(m % 60).padStart(2, "0");
};

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Weekday (0-6) and minutes since midnight in the shop's timezone. */
export function shopNow(tz: string, at = new Date()): { day: number; min: number } {
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
    const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
    return { day: WD[get("weekday")] ?? at.getDay(), min: (Number(get("hour")) % 24) * 60 + Number(get("minute")) };
  } catch {
    return { day: at.getDay(), min: at.getHours() * 60 + at.getMinutes() };
  }
}

export type OpenState = {
  open: boolean;
  /** Today is one of the regular closing days. */
  closedToday: boolean;
  /** Days until the next opening (0 = later today), null when every day is a closing day. */
  nextIn: number | null;
  nextDay: number | null;
};

export function openState(h: Hours, now = shopNow(h.timezone)): OpenState {
  const closed = new Set(h.closedDays ?? []);
  const o = toMin(h.open);
  const c = toMin(h.close);
  const { day, min: t } = now;
  const overnight = c <= o; // closes after midnight
  const open = overnight
    ? (t >= o && !closed.has(day)) || (t < c && !closed.has((day + 6) % 7))
    : !closed.has(day) && t >= o && t < c;
  let nextIn: number | null = null;
  for (let k = 0; k < 8; k++) {
    const d = (day + k) % 7;
    if (closed.has(d) || (k === 0 && t >= o)) continue;
    nextIn = k;
    break;
  }
  return { open, closedToday: closed.has(day), nextIn, nextDay: nextIn === null ? null : (day + nextIn) % 7 };
}

export const isOpenNow = (h: Hours) => openState(h).open;

/** "08.00", "besok 08.00" or "Senin 08.00". */
export function nextOpenLabel(h: Hours, s: OpenState) {
  const time = fromMin(toMin(h.open));
  if (s.nextIn === null || s.nextDay === null) return null;
  if (s.nextIn === 0) return time;
  if (s.nextIn === 1) return `besok ${time}`;
  return `${DAY_ID[s.nextDay]} ${time}`;
}

/** schema.org day names for the days the shop opens. */
export const openSchemaDays = (closedDays: number[] = []) => DAY_SCHEMA.filter((_, i) => !closedDays.includes(i));
