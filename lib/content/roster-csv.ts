export interface RosterMembership {
  readonly tagName: string;
  readonly membershipRole: 'member' | 'teacher' | 'manager';
}

export interface RosterRow {
  readonly email: string;
  readonly systemRole: 'student' | 'teacher';
  readonly memberships: readonly RosterMembership[];
}

export const MAX_ROSTER_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROSTER_ROWS = 5_000;

/** Splits a line and takes off the quotes some spreadsheet programs put around every cell. */
function cellsOf(line: string): string[] {
  return line.split(',').map((cell) =>
    cell
      .trim()
      .replace(/^"(.*)"$/, '$1')
      .trim(),
  );
}

/**
 * Parses a roster CSV with header `email,systemRole,tags`, where `tags` is
 * a semicolon-separated list of `TAGNAME` or `TAGNAME:role` pairs (role
 * defaults to `member`). No commas inside quotes - email addresses
 * and this project's tag_name format ([A-Z0-9][A-Z0-9_-]{1,31}) can never
 * contain a comma, so a plain split is sufficient and a full CSV parser
 * would be solving a problem this format doesn't have. Pure and
 * client-safe - this runs in the browser against an uploaded File before
 * the parsed rows are ever sent to the server.
 */
export function parseRosterCsv(text: string): {
  readonly rows: readonly RosterRow[];
  readonly parseErrors: readonly string[];
} {
  if (new TextEncoder().encode(text).byteLength > MAX_ROSTER_FILE_BYTES)
    return {
      rows: [],
      parseErrors: ['The roster CSV must be 5 MB or smaller.'],
    };

  const lines = text
    .split(/\r\n|\r|\n/)
    .map((line, index) => ({ text: line.trim(), number: index + 1 }))
    .filter((line) => line.text.length > 0);
  if (lines.length === 0)
    return { rows: [], parseErrors: ['The file is empty.'] };
  if (lines.length - 1 > MAX_ROSTER_ROWS)
    return {
      rows: [],
      parseErrors: [
        `The roster cannot contain more than ${MAX_ROSTER_ROWS} rows.`,
      ],
    };

  const header = cellsOf(lines[0]!.text).map((cell) => cell.toLowerCase());
  const emailIdx = header.indexOf('email');
  const roleIdx = header.indexOf('systemrole');
  const tagsIdx = header.indexOf('tags');
  if (emailIdx === -1 || roleIdx === -1 || tagsIdx === -1) {
    return {
      rows: [],
      parseErrors: [
        'Header row must contain email, systemRole, and tags columns.',
      ],
    };
  }

  const rows: RosterRow[] = [];
  const parseErrors: string[] = [];
  const firstLine = new Map<string, number>();
  for (let i = 1; i < lines.length; i++) {
    const cells = cellsOf(lines[i]!.text);
    const lineNumber = lines[i]!.number;
    const email = (cells[emailIdx] ?? '').toLowerCase();
    const systemRole = cells[roleIdx] ?? '';
    if (!email) {
      parseErrors.push(`Line ${lineNumber}: missing email.`);
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      parseErrors.push(`Line ${lineNumber}: "${email}" is not an email.`);
      continue;
    }
    // The later row would undo the tags of the earlier one.
    const earlier = firstLine.get(email);
    if (earlier !== undefined) {
      parseErrors.push(
        `Line ${lineNumber}: ${email} is already on line ${earlier}. Put all their tags on one line.`,
      );
      continue;
    }
    firstLine.set(email, lineNumber);
    if (systemRole !== 'student' && systemRole !== 'teacher') {
      parseErrors.push(
        `Line ${lineNumber}: systemRole must be "student" or "teacher".`,
      );
      continue;
    }
    const tagsCell = cells[tagsIdx] ?? '';
    const memberships: RosterMembership[] = [];
    let complete = true;
    for (const part of tagsCell
      .split(';')
      .map((p) => p.trim())
      .filter((p) => p.length > 0)) {
      const [tagName, roleRaw] = part.split(':').map((p) => p.trim());
      const membershipRole = roleRaw || 'member';
      if (!tagName) continue;
      if (
        membershipRole !== 'member' &&
        membershipRole !== 'teacher' &&
        membershipRole !== 'manager'
      ) {
        parseErrors.push(
          `Line ${lineNumber}: invalid role "${membershipRole}" for tag ${tagName}.`,
        );
        complete = false;
        continue;
      }
      memberships.push({ tagName: tagName.toUpperCase(), membershipRole });
    }
    // Half a row would read as "remove the rest of this person's tags".
    if (complete) rows.push({ email, systemRole, memberships });
  }
  return { rows, parseErrors };
}
