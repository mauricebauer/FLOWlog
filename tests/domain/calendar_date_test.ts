import assert from "node:assert/strict";
import {
  addDays,
  calendarDateOf,
  parseCalendarDate,
} from "../../src/domain/calendar_date.ts";
import { ValidationError } from "../../src/domain/errors.ts";

Deno.test("CalendarDate accepts YYYY-MM-DD", () => {
  assert.equal(parseCalendarDate("2026-12-14"), "2026-12-14");
  assert.equal(parseCalendarDate("2024-02-29"), "2024-02-29");
});

Deno.test("CalendarDate rejects malformed and impossible dates", () => {
  for (
    const value of [
      "",
      "2026-12-1",
      "14.12.2026",
      "2026/12/14",
      "2026-13-01",
      "2026-12-32",
      "2026-02-29",
    ]
  ) {
    assert.throws(() => parseCalendarDate(value), ValidationError);
  }
});

Deno.test("addDays moves a date across month and year boundaries", () => {
  assert.equal(addDays(parseCalendarDate("2026-12-31"), 1), "2027-01-01");
  assert.equal(addDays(parseCalendarDate("2026-03-01"), -1), "2026-02-28");
});

Deno.test("calendarDateOf uses the local calendar date of an instant", () => {
  assert.equal(calendarDateOf(new Date(2026, 11, 13, 23, 59)), "2026-12-13");
  assert.equal(calendarDateOf(new Date(2026, 11, 14, 0, 0)), "2026-12-14");
});
