const CLOCK_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const TOKYO_OFFSET = "+09:00";
const SECOND_MS = 1_000;
const HOUR_MS = 60 * 60 * SECOND_MS;

export function parseInstant(value: string | Date) {
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    throw new Error(`Invalid instant: ${String(value)}`);
  }

  return timestamp;
}

export function tokyoScheduleInstant(workDate: string, clockTime: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate) || !CLOCK_PATTERN.test(clockTime)) {
    throw new Error(`Invalid Tokyo local date/time: ${workDate} ${clockTime}`);
  }

  return parseInstant(`${workDate}T${clockTime}:00${TOKYO_OFFSET}`);
}

export function getTokyoBusinessDate(value: string | Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(parseInstant(value)));
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${byType.year}-${byType.month}-${byType.day}`;
}

export function hasReachedNextDayMissingCutoff(
  workDate: string,
  now: string | Date
) {
  const startOfWorkDate = parseInstant(`${workDate}T00:00:00${TOKYO_OFFSET}`);
  const nextDayAtFour = startOfWorkDate + 28 * HOUR_MS;
  return parseInstant(now) >= nextDayAtFour;
}

export function segmentSeconds(start: string, end: string) {
  return Math.max(0, Math.floor((parseInstant(end) - parseInstant(start)) / SECOND_MS));
}

export function completeMinutes(seconds: number) {
  return Math.max(0, Math.floor(seconds / 60));
}
