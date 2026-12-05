import assert from "node:assert/strict";
import test from "node:test";
import { isEventCalendarDate, isValidRegistrationDeadline } from "../utils/events/registration-deadline.ts";
import { getEventLocalDate } from "../utils/timezones.ts";

test("registration deadline is optional and may fall on or before the event date", () => {
    for (const deadline of ["", "2026-12-21", "2026-12-23"]) {
        assert.equal(isValidRegistrationDeadline(deadline, "2026-12-23"), true);
    }
    for (const deadline of ["2026-12-24", "2026-02-30", "12/21/2026"]) {
        assert.equal(isValidRegistrationDeadline(deadline, "2026-12-23"), false);
    }
    assert.equal(isEventCalendarDate("2028-02-29"), true);
    assert.equal(isEventCalendarDate("2027-02-29"), false);
});

test("deadline stays open until local midnight in winter, summer, and across timezones", () => {
    for (const [zone, before, after, date, next] of [
        ["America/Denver", "2026-12-22T06:59:59Z", "2026-12-22T07:00:00Z", "2026-12-21", "2026-12-22"],
        ["America/Denver", "2026-07-22T05:59:59Z", "2026-07-22T06:00:00Z", "2026-07-21", "2026-07-22"],
        ["America/New_York", "2026-12-22T04:59:59Z", "2026-12-22T05:00:00Z", "2026-12-21", "2026-12-22"],
        ["Pacific/Honolulu", "2026-12-22T09:59:59Z", "2026-12-22T10:00:00Z", "2026-12-21", "2026-12-22"],
    ]) {
        assert.equal(getEventLocalDate(zone, new Date(before)), date);
        assert.equal(getEventLocalDate(zone, new Date(after)), next);
    }
});
