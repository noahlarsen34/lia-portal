export const rosterColumns = ["First Name", "Last Name", "Student Email", "Grade"];
export const rosterLimit = 200;

export type RosterReview = {
    outcome: string;
    elsewhere: boolean;
    savedName: string | null;
};

export type RosterRow = {
    first_name: string;
    last_name: string;
    email: string;
    grade_level: string;
    line: number;
};

export function validateRoster(input: unknown) {
    if (!Array.isArray(input) || !input.length || input.length > rosterLimit) {
        return { rows: [], errors: [`Include 1–${rosterLimit} student rows.`] };
    }

    const rows: RosterRow[] = [];
    const errors: string[] = [];
    for (const [index, item] of input.entries()) {
        const line = Number.isSafeInteger(item?.line) && item.line >= 2 ? Number(item.line) : index + 2;
        const field = (name: string) => typeof item?.[name] === "string" ? item[name].trim() as string : "";
        const row = {
            first_name: field("first_name"), last_name: field("last_name"),
            email: field("email").toLowerCase(), grade_level: field("grade_level"), line,
        };
        if (!row.first_name || !row.last_name) errors.push(`Row ${line}: enter a first and last name.`);
        if (row.first_name.length > 100 || row.last_name.length > 100 || row.grade_level.length > 30) {
            errors.push(`Row ${line}: a name or grade is too long.`);
        }
        if (row.email && (row.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email))) {
            errors.push(`Row ${line}: enter a valid student email or leave it blank.`);
        }
        const nameKey = (student: RosterRow) => JSON.stringify([student.first_name.toLowerCase(), student.last_name.toLowerCase()]);
        if (rows.some((prior) => (row.email && prior.email === row.email) ||
            ((!row.email || !prior.email) && nameKey(prior) === nameKey(row)))) {
            errors.push(`Row ${line}: duplicate email or ambiguous name in this file.`);
        }
        rows.push(row);
    }
    return { rows, errors };
}

export function readRosterColumns(cells: unknown[][]) {
    const text = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
    const header = (cells[0] ?? []).map((value) => text(value).toLowerCase().replace(/[^a-z]/g, ""));
    const aliases = [["firstname"], ["lastname"], ["studentemail", "email", "emailaddress"], ["grade", "gradelevel"]];
    const positions = aliases.map((names) => header.map((value, index) => names.includes(value) ? index : -1).filter((index) => index >= 0));
    if (!positions[0].length || !positions[1].length || positions.some((columns) => columns.length > 1)) {
        return { rows: [], errors: ["Use one First Name and Last Name column. Student Email and Grade are optional."] };
    }
    return validateRoster(cells.slice(1).flatMap((row, index) => {
        const [first_name, last_name, email, grade_level] = positions.map(([column]) => text(row[column]));
        return row.every((cell) => cell == null || cell === "") ? [] : [{ first_name, last_name, email, grade_level, line: index + 2 }];
    }));
}

export function parseRosterField(value: FormDataEntryValue | null) {
    if (value === null || value === "") return { rows: [], errors: [] };
    if (typeof value !== "string" || value.length > 130_000) return { rows: [], errors: ["Invalid roster."] };
    try {
        return validateRoster(JSON.parse(value));
    } catch {
        return { rows: [], errors: ["Invalid roster."] };
    }
}
