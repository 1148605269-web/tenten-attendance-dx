import type { AttendanceCheckResult } from "@/types/attendance";

const STORAGE_KEY = "tiantian-attendance-results-v1";
export const ATTENDANCE_STORAGE_EVENT = "attendance-results-updated";

export function loadAttendanceResults() {
  if (typeof window === "undefined") {
    return [];
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttendanceCheckResult[]) : [];
  } catch {
    return [];
  }
}

export function saveAttendanceResults(records: AttendanceCheckResult[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  window.dispatchEvent(new Event(ATTENDANCE_STORAGE_EVENT));
}

export function clearAttendanceResults() {
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(ATTENDANCE_STORAGE_EVENT));
}
