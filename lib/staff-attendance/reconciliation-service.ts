import { buildStaffPunchSnapshot, type StaffPunchContext } from "@/lib/staff-attendance/punch-service";
import { reconcileStaffAttendanceDay } from "@/lib/staff-attendance/reconcile-day";
import type { StaffAttendanceAnomalyCode } from "@/types/staff-attendance";

export type AttendanceReconciliationContext = StaffPunchContext & {
  authUserId: string;
  employeeId: string;
};

export type AttendanceReconciliationWrite =
  | ({
      kind: "punch";
      authUserId: string;
      employeeId: string;
    } & ReturnType<typeof buildStaffPunchSnapshot>)
  | {
      kind: "missing";
      authUserId: string;
      employeeId: string;
      workDate: string;
      scheduleShiftId: string;
      calculationStatus: "needs_review";
      anomalies: StaffAttendanceAnomalyCode[];
    };

export function planAttendanceReconciliation({
  contexts,
  lockedMonths
}: {
  contexts: AttendanceReconciliationContext[];
  lockedMonths: Set<string>;
}) {
  const writes: AttendanceReconciliationWrite[] = [];
  const skippedLocked: string[] = [];

  for (const context of contexts) {
    const key = `${context.employeeId}:${context.workDate}`;
    if (lockedMonths.has(context.workDate.slice(0, 7))) {
      skippedLocked.push(key);
      continue;
    }

    if (context.events.length > 0) {
      writes.push({
        kind: "punch",
        authUserId: context.authUserId,
        employeeId: context.employeeId,
        ...buildStaffPunchSnapshot(context)
      });
      continue;
    }

    const reconciled = reconcileStaffAttendanceDay({
      workDate: context.workDate,
      shift: context.shift,
      events: [],
      now: context.now,
      lateToleranceMinutes: context.settings.lateToleranceMinutes,
      earlyToleranceMinutes: context.settings.earlyToleranceMinutes
    });
    if (
      reconciled.calculationStatus === "needs_review" &&
      context.shift?.id
    ) {
      writes.push({
        kind: "missing",
        authUserId: context.authUserId,
        employeeId: context.employeeId,
        workDate: context.workDate,
        scheduleShiftId: context.shift.id,
        calculationStatus: "needs_review",
        anomalies: reconciled.anomalies
      });
    }
  }

  return { writes, skippedLocked };
}
