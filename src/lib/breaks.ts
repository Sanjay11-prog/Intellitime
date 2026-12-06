export const DEFAULT_BREAK = 5;
export const MIN_BREAK = 0;
export const MAX_BREAK = 15;

// Returns a whole number from 0 to 15, or null if the value is not valid.
// Accepts a number or text such as "7". Rejects 2.5, -1, 16, "", "abc" and anything else.
export function cleanBreakMinutes(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < MIN_BREAK || value > MAX_BREAK) return null;
    return value === 0 ? 0 : value;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^\d{1,2}$/.test(text)) return null;
  const n = Number(text);
  return n <= MAX_BREAK ? n : null;
}