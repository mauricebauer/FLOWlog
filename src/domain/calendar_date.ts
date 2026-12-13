import { ValidationError } from "./errors.ts";

export type CalendarDate = string & { readonly __brand: "CalendarDate" };

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseCalendarDate(value: string): CalendarDate {
  const match = CALENDAR_DATE_PATTERN.exec(value);
  if (!match) {
    throw new ValidationError("Date must use the YYYY-MM-DD format");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(0);
  probe.setUTCFullYear(year, month - 1, day);
  if (
    probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new ValidationError("Date does not exist");
  }
  return value as CalendarDate;
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  const [year, month, day] = date.split("-").map(Number);
  const probe = new Date(0);
  probe.setUTCFullYear(year, month - 1, day + days);
  return format(
    probe.getUTCFullYear(),
    probe.getUTCMonth() + 1,
    probe.getUTCDate(),
  );
}

export function calendarDateOf(instant: Date): CalendarDate {
  return format(
    instant.getFullYear(),
    instant.getMonth() + 1,
    instant.getDate(),
  );
}

export function localDayBounds(date: CalendarDate): { start: Date; end: Date } {
  const [year, month, day] = date.split("-").map(Number);
  return {
    start: new Date(year, month - 1, day),
    end: new Date(year, month - 1, day + 1),
  };
}

function format(year: number, month: number, day: number): CalendarDate {
  const yyyy = String(year).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}` as CalendarDate;
}
