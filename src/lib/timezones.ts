// Time-zone helpers. Self-contained on purpose (no imports) so they are easy to unit test.

function intlAccepts(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// True only for real IANA-style names ("Asia/Kolkata", "UTC", "America/Argentina/Buenos_Aires").
// Rejects offsets like "+05:30", empty text, odd characters and anything very long.
export function isStorableTimezone(tz: unknown): tz is string {
  return (
    typeof tz === "string" &&
    tz.length > 0 &&
    tz.length <= 64 &&
    /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(tz) &&
    intlAccepts(tz)
  );
}

// Value from a form field -> a safe zone to store, or null.
export function cleanTimezone(v: FormDataEntryValue | null | undefined): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return isStorableTimezone(s) ? s : null;
}

// Some runtimes list an old name (Asia/Calcutta) where others list the modern one (Asia/Kolkata).
// Offer both so people can always find their city.
const RENAMED: [string, string][] = [
  ["Asia/Calcutta", "Asia/Kolkata"],
  ["Asia/Katmandu", "Asia/Kathmandu"],
  ["Asia/Rangoon", "Asia/Yangon"],
  ["Asia/Saigon", "Asia/Ho_Chi_Minh"],
  ["Europe/Kiev", "Europe/Kyiv"],
  ["America/Buenos_Aires", "America/Argentina/Buenos_Aires"],
];

// The zones offered in Settings.
export function listTimezones(): string[] {
  let zones: string[] = [];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    zones = [];
  }
  const set = new Set(zones);
  set.add("UTC");
  for (const [oldName, newName] of RENAMED) {
    if (set.has(oldName) || set.has(newName)) {
      if (isStorableTimezone(oldName)) set.add(oldName);
      if (isStorableTimezone(newName)) set.add(newName);
    }
  }
  return [...set].sort();
}
