import type { StaffPunchAction } from "@/types/staff-attendance";

export type StaffCorrectionPunch = {
  id: string;
  workDate: string;
  type: StaffPunchAction;
  occurredAt: string;
};

export type StaffCorrectionRequest = {
  id: string;
  workDate: string;
  requestedEventType: StaffPunchAction;
  requestedAt: string;
  targetPunchEventId: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected";
  ownerEffectiveAt: string | null;
  reviewNote: string;
  reviewedAt: string | null;
  createdAt: string;
};

export type StaffCorrectionsData = {
  employeeName: string;
  today: string;
  punches: StaffCorrectionPunch[];
  requests: StaffCorrectionRequest[];
};

export type OwnerCorrectionEvent = {
  id: string;
  type: StaffPunchAction;
  occurredAt: string;
  source: "raw" | "adjustment";
};

export type OwnerCorrectionRow = StaffCorrectionRequest & {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  rawPunches: OwnerCorrectionEvent[];
  effectiveEvents: OwnerCorrectionEvent[];
};

export type OwnerCorrectionsData = {
  month: string;
  rows: OwnerCorrectionRow[];
};
