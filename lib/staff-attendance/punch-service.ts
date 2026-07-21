import { reconcileStaffAttendanceDay } from "@/lib/staff-attendance/reconcile-day";
import { completeMinutes, parseInstant } from "@/lib/staff-attendance/time";
import type {
  StaffAttendanceAnomalyCode,
  StaffPunchAction,
  StaffPunchEvent,
  StaffScheduleShift,
  StaffTimeSegment
} from "@/types/staff-attendance";

export type RecordedStaffPunch = StaffPunchEvent & {
  id: string;
  workDate: string;
};

export type StaffPunchContext = {
  workDate: string;
  now: string | Date;
  settings: {
    lateToleranceMinutes: number;
    earlyToleranceMinutes: number;
  };
  shift: StaffScheduleShift | null;
  events: Array<StaffPunchEvent & { id: string }>;
};

export type StaffPunchSnapshot = {
  workDate: string;
  latestPunchEventId: string;
  calculationStatus: "not_started" | "in_progress" | "ready" | "needs_review";
  anomalies: StaffAttendanceAnomalyCode[];
  actualBreakMinutes: number;
  actualWorkMinutes: number | null;
  workSegments: StaffTimeSegment[];
};

export type StaffPunchCommand = {
  authUserId: string;
  action: StaffPunchAction;
  requestId: string;
  sourceIp: string;
};

export type StaffPunchPersistence = {
  record: (command: StaffPunchCommand) => Promise<RecordedStaffPunch>;
  loadContext: (event: RecordedStaffPunch) => Promise<StaffPunchContext>;
  saveSnapshot: (snapshot: StaffPunchSnapshot) => Promise<void>;
};

export function buildStaffPunchSnapshot(
  context: StaffPunchContext
): StaffPunchSnapshot {
  if (context.events.length === 0) {
    throw new Error("Cannot build a punch snapshot without events.");
  }

  const latestEvent = [...context.events].sort(
    (left, right) => parseInstant(right.occurredAt) - parseInstant(left.occurredAt)
  )[0];
  const reconciled = reconcileStaffAttendanceDay({
    workDate: context.workDate,
    shift: context.shift,
    events: context.events,
    now: context.now,
    lateToleranceMinutes: context.settings.lateToleranceMinutes,
    earlyToleranceMinutes: context.settings.earlyToleranceMinutes
  });

  return {
    workDate: context.workDate,
    latestPunchEventId: latestEvent.id,
    calculationStatus: reconciled.calculationStatus,
    anomalies: reconciled.anomalies,
    actualBreakMinutes: completeMinutes(reconciled.actualBreakSeconds),
    actualWorkMinutes: reconciled.actualWorkMinutes,
    workSegments: reconciled.workSegments
  };
}

export async function executeStaffPunch(
  command: StaffPunchCommand,
  persistence: StaffPunchPersistence
) {
  const event = await persistence.record(command);
  const context = await persistence.loadContext(event);
  const snapshot = buildStaffPunchSnapshot(context);
  await persistence.saveSnapshot(snapshot);
  return { event, snapshot };
}
