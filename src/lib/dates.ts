/* Dates as the record writes them ("2026-10-30"), read in UTC so a day never shifts with the viewer's time zone.
   "Today" is always the record's as_of, never the viewer's calendar (case.json, field_notes.as_of). */
import type { IsoDay } from '../data/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 86_400_000;
/** A space that never breaks a line, so "Tue 3 Nov" always stays together. */
const NBSP = '\u00a0';

export const toDate = (day: IsoDay) => new Date(`${day}T00:00:00Z`);

/** "30 Oct" */
export function dayMonth(day: IsoDay): string {
  const d = toDate(day);
  return `${d.getUTCDate()}${NBSP}${MONTHS[d.getUTCMonth()]}`;
}
/** "Fri 30 Oct" */
export const weekdayDate = (day: IsoDay) => `${WEEKDAYS[toDate(day).getUTCDay()]}${NBSP}${dayMonth(day)}`;
/** "30 Oct 2026" */
export const fullDate = (day: IsoDay) => `${dayMonth(day)}${NBSP}${toDate(day).getUTCFullYear()}`;
/** "Thursday" */
export const weekdayName = (day: IsoDay) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][toDate(day).getUTCDay()];
/** "Thursday 5 November" */
export const longDate = (day: IsoDay) => `${weekdayName(day)}${NBSP}${toDate(day).getUTCDate()}${NBSP}${MONTHS_LONG[toDate(day).getUTCMonth()]}`;
/** "October" */
export const monthName = (day: IsoDay) => MONTHS_LONG[toDate(day).getUTCMonth()];
/** "Oct" */
export const shortMonth = (day: IsoDay) => MONTHS[toDate(day).getUTCMonth()];

export const daysBetween = (from: IsoDay, to: IsoDay) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);
export const addDays = (day: IsoDay, n: number): IsoDay => new Date(toDate(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);

/** "in 4 days", "tomorrow", "today", "2 days ago", seen from `today`. */
export function relativeDay(today: IsoDay, day: IsoDay): string {
  const n = daysBetween(today, day);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 1 ? `in ${n} days` : `${-n} days ago`;
}

/** "October 27, 2026" or "27 October 2026" to "2026-10-27"; null for anything else. */
export function parseWrittenDate(text: string): IsoDay | null {
  const monthOf = (name: string) => MONTHS_LONG.findIndex((m) => m.toLowerCase().startsWith(name.toLowerCase().slice(0, 3)));
  const us = text.match(/([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})/);
  const uk = text.match(/(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})/);
  const parts = us ? { m: us[1], d: us[2], y: us[3] } : uk ? { m: uk[2], d: uk[1], y: uk[3] } : null;
  if (!parts) return null;
  const month = monthOf(parts.m);
  if (month < 0) return null;
  return `${parts.y}-${String(month + 1).padStart(2, '0')}-${parts.d.padStart(2, '0')}`;
}

/** "10:42", on the viewer's clock: when they pressed send. */
export const clockTime = (now: Date) => `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

export function greeting(now: Date): string {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
