import assert from "node:assert/strict";
import test from "node:test";
import { parseRosterField, readRosterColumns, validateRoster } from "../utils/roster-import.ts";

test("roster columns can be reordered and additional columns are ignored", () => {
    const result = readRosterColumns([
        ["Grade", "Last Name", "Email Address", "First Name", "Notes"],
        [8, " Rivera ", " Student@School.org ", " Ana ", "ignored"],
        [],
        [null, "Lopez", null, "Luis"],
    ]);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.rows, [
        { first_name: "Ana", last_name: "Rivera", email: "student@school.org", grade_level: "8", line: 2 },
        { first_name: "Luis", last_name: "Lopez", email: "", grade_level: "", line: 4 },
    ]);
});

test("invalid headers, rows and duplicates are flagged before saving", () => {
    assert.ok(readRosterColumns([["Full Name"], ["Ana Rivera"]]).errors.length);
    const result = readRosterColumns([
        ["First Name", "Last Name", "Student Email"],
        ["Ana", "Rivera", "student@school.org"],
        ["Luis", "Lopez", "STUDENT@school.org"],
        ["Ana", "Rivera", ""],
        ["", "Student", "invalid"],
    ]);
    assert.equal(result.errors.length, 4);
    assert.ok(result.errors.some((error) => error.startsWith("Row 5:")));
    assert.ok(validateRoster(Array.from({ length: 201 }, () => ({}))).errors.length);
});

test("an absent optional upload differs from a broken upload payload", () => {
    assert.deepEqual(parseRosterField(null), { rows: [], errors: [] });
    assert.ok(parseRosterField("invalid").errors.length);
    assert.ok(parseRosterField("[]").errors.length);
});
