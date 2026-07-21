export const AXIS_START_MINUTES = 6 * 60;
export const AXIS_END_MINUTES = 24 * 60;
export const PIXELS_PER_HOUR = 64;
export const SNAP_MINUTES = 15;
export const MIN_SHIFT_MINUTES = 30;
export const AXIS_WIDTH =
  ((AXIS_END_MINUTES - AXIS_START_MINUTES) / 60) * PIXELS_PER_HOUR;

type ShiftRange = { startMinutes: number; endMinutes: number };

function snap(value: number) {
  return Math.round(value / SNAP_MINUTES) * SNAP_MINUTES;
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

export function minutesToPixels(minutes: number) {
  return ((minutes - AXIS_START_MINUTES) / 60) * PIXELS_PER_HOUR;
}

export function pixelsToSnappedMinutes(pixels: number) {
  const minutes = AXIS_START_MINUTES + (pixels / PIXELS_PER_HOUR) * 60;
  return clamp(snap(minutes), AXIS_START_MINUTES, AXIS_END_MINUTES);
}

export function pixelsDeltaToMinutes(pixels: number) {
  return snap((pixels / PIXELS_PER_HOUR) * 60);
}

export function moveShift(shift: ShiftRange, pixelDelta: number): ShiftRange {
  const requestedDelta = pixelsDeltaToMinutes(pixelDelta);
  const minimumDelta = AXIS_START_MINUTES - shift.startMinutes;
  const maximumDelta = AXIS_END_MINUTES - shift.endMinutes;
  const delta = clamp(requestedDelta, minimumDelta, maximumDelta);

  return {
    startMinutes: shift.startMinutes + delta,
    endMinutes: shift.endMinutes + delta
  };
}

export function resizeShiftStart(
  shift: ShiftRange,
  pixelDelta: number
): ShiftRange {
  const requested = shift.startMinutes + pixelsDeltaToMinutes(pixelDelta);
  const startMinutes = clamp(
    requested,
    AXIS_START_MINUTES,
    shift.endMinutes - MIN_SHIFT_MINUTES
  );

  return { startMinutes, endMinutes: shift.endMinutes };
}

export function resizeShiftEnd(
  shift: ShiftRange,
  pixelDelta: number
): ShiftRange {
  const requested = shift.endMinutes + pixelsDeltaToMinutes(pixelDelta);
  const endMinutes = clamp(
    requested,
    shift.startMinutes + MIN_SHIFT_MINUTES,
    AXIS_END_MINUTES
  );

  return { startMinutes: shift.startMinutes, endMinutes };
}

export function minutesToTime(minutes: number) {
  const safeMinutes = clamp(minutes, 0, AXIS_END_MINUTES);
  const hours = Math.floor(safeMinutes / 60);
  const minute = safeMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function timeToMinutes(value: string | null) {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function mondayOfWeek(dateValue: string | Date) {
  const date =
    typeof dateValue === "string"
      ? new Date(`${dateValue.slice(0, 10)}T12:00:00.000Z`)
      : new Date(dateValue);
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() - day + 1);
  return isoDate(date);
}

export function addDays(dateValue: string, days: number) {
  const date = new Date(`${dateValue}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

export function weekDates(dateValue: string | Date) {
  const monday = mondayOfWeek(dateValue);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}
