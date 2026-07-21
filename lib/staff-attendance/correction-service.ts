import { derivePunchState } from "@/lib/staff-attendance/punch-state";
import { reconcileStaffAttendanceDay } from "@/lib/staff-attendance/reconcile-day";
import { completeMinutes, getTokyoBusinessDate } from "@/lib/staff-attendance/time";
import type {
  StaffAttendanceAnomalyCode,
  StaffPunchAction,
  StaffPunchEvent,
  StaffScheduleShift,
  StaffTimeSegment
} from "@/types/staff-attendance";

export type CorrectionRawPunch = StaffPunchEvent & {
  id: string;
  workDate: string;
};

export type CorrectionAdjustment = {
  id: string;
  originalPunchEventId: string | null;
  supersedesAdjustmentId: string | null;
  eventType: StaffPunchAction;
  effectiveAt: string;
  createdAt: string;
};

export type EffectivePunchEvent = StaffPunchEvent & {
  id: string;
  source: "raw" | "adjustment";
  originalPunchEventId: string | null;
};

export type CorrectionRequestForReview = {
  id: string;
  status: "pending" | "approved" | "rejected";
  workDate: string;
  requestedEventType: StaffPunchAction;
  requestedAt: string;
  targetPunchEventId: string | null;
  reason: string;
};

export type CorrectionSnapshot = {
  workDate: string;
  calculationStatus: "not_started" | "in_progress" | "ready" | "needs_review";
  anomalies: StaffAttendanceAnomalyCode[];
  actualBreakMinutes: number;
  actualWorkMinutes: number | null;
  workSegments: StaffTimeSegment[];
};

function activeAdjustments(adjustments: CorrectionAdjustment[]) {
  const superseded = new Set(
    adjustments
      .map((adjustment) => adjustment.supersedesAdjustmentId)
      .filter((id): id is string => Boolean(id))
  );
  return adjustments.filter((adjustment) => !superseded.has(adjustment.id));
}

function latestAdjustment(adjustments: CorrectionAdjustment[]) {
  return [...adjustments].sort(
    (left, right) =>
      Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
      right.id.localeCompare(left.id)
  )[0];
}

export function buildEffectivePunchEvents(
  rawPunches: CorrectionRawPunch[],
  adjustments: CorrectionAdjustment[]
): EffectivePunchEvent[] {
  const active = activeAdjustments(adjustments);
  const replacementsByOriginal = new Map<string, CorrectionAdjustment[]>();
  for (const adjustment of active) {
    if (!adjustment.originalPunchEventId) continue;
    const values = replacementsByOriginal.get(adjustment.originalPunchEventId) ?? [];
    values.push(adjustment);
    replacementsByOriginal.set(adjustment.originalPunchEventId, values);
  }

  const events: EffectivePunchEvent[] = rawPunches.map((punch) => {
    const replacement = latestAdjustment(replacementsByOriginal.get(punch.id) ?? []);
    return replacement
      ? {
          id: `adjustment:${replacement.id}`,
          type: replacement.eventType,
          occurredAt: replacement.effectiveAt,
          source: "adjustment",
          originalPunchEventId: punch.id
        }
      : {
          id: punch.id,
          type: punch.type,
          occurredAt: punch.occurredAt,
          source: "raw",
          originalPunchEventId: punch.id
        };
  });

  for (const adjustment of active) {
    if (adjustment.originalPunchEventId) continue;
    events.push({
      id: `adjustment:${adjustment.id}`,
      type: adjustment.eventType,
      occurredAt: adjustment.effectiveAt,
      source: "adjustment",
      originalPunchEventId: null
    });
  }

  return events.sort(
    (left, right) => Date.parse(left.occurredAt) - Date.parse(right.occurredAt)
  );
}

function currentReplacementId(
  targetPunchEventId: string | null,
  adjustments: CorrectionAdjustment[]
) {
  if (!targetPunchEventId) return null;
  const candidates = activeAdjustments(adjustments).filter(
    (adjustment) => adjustment.originalPunchEventId === targetPunchEventId
  );
  return latestAdjustment(candidates)?.id ?? null;
}

export function planCorrectionReview(input: {
  request: CorrectionRequestForReview;
  decision: "approved" | "rejected";
  ownerEffectiveAt: string | null;
  rawPunches: CorrectionRawPunch[];
  adjustments: CorrectionAdjustment[];
  shift: StaffScheduleShift | null;
  settings: { lateToleranceMinutes: number; earlyToleranceMinutes: number };
  now: string | Date;
}) {
  if (input.request.status !== "pending") {
    throw new Error("Correction request is not pending");
  }
  if (input.decision === "rejected") {
    return { decision: "rejected" as const, snapshot: null, supersedesAdjustmentId: null };
  }
  if (!input.ownerEffectiveAt) {
    throw new Error("Approved corrections require an effective time");
  }
  if (getTokyoBusinessDate(input.ownerEffectiveAt) !== input.request.workDate) {
    throw new Error("Correction time must be on the requested work date");
  }

  const target = input.request.targetPunchEventId
    ? input.rawPunches.find((punch) => punch.id === input.request.targetPunchEventId)
    : null;
  if (input.request.targetPunchEventId && !target) {
    throw new Error("Target punch event not found");
  }
  if (target && target.type !== input.request.requestedEventType) {
    throw new Error("Correction event type does not match the target punch");
  }

  const prospective: CorrectionAdjustment = {
    id: `prospective:${input.request.id}`,
    originalPunchEventId: input.request.targetPunchEventId,
    supersedesAdjustmentId: currentReplacementId(
      input.request.targetPunchEventId,
      input.adjustments
    ),
    eventType: input.request.requestedEventType,
    effectiveAt: input.ownerEffectiveAt,
    createdAt: new Date(input.now).toISOString()
  };
  const effectiveEvents = buildEffectivePunchEvents(input.rawPunches, [
    ...input.adjustments,
    prospective
  ]);
  derivePunchState(effectiveEvents);
  const reconciled = reconcileStaffAttendanceDay({
    workDate: input.request.workDate,
    shift: input.shift,
    events: effectiveEvents,
    now: input.now,
    lateToleranceMinutes: input.settings.lateToleranceMinutes,
    earlyToleranceMinutes: input.settings.earlyToleranceMinutes
  });
  const snapshot: CorrectionSnapshot = {
    workDate: input.request.workDate,
    calculationStatus: reconciled.calculationStatus,
    anomalies: reconciled.anomalies,
    actualBreakMinutes: completeMinutes(reconciled.actualBreakSeconds),
    actualWorkMinutes: reconciled.actualWorkMinutes,
    workSegments: reconciled.workSegments
  };

  return {
    decision: "approved" as const,
    snapshot,
    supersedesAdjustmentId: prospective.supersedesAdjustmentId,
    effectiveEvents
  };
}
