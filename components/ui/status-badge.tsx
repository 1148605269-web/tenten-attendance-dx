import type { AttendanceStatus } from "@/types";
import type { AttendanceSeverity } from "@/types/attendance";

import { cn } from "@/lib/utils";

type StatusMeta = {
  label: string;
  className: string;
};

export const statusMap: Record<AttendanceStatus, StatusMeta> = {
  normal: {
    label: "正常",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200"
  },
  late: {
    label: "遅刻 / 迟到",
    className: "bg-amber-50 text-amber-700 ring-amber-200"
  },
  early_leave: {
    label: "早退 / 早退",
    className: "bg-yellow-50 text-yellow-700 ring-yellow-200"
  },
  absent: {
    label: "欠勤 / 缺勤",
    className: "bg-rose-50 text-rose-700 ring-rose-200"
  },
  short_break: {
    label: "休憩不足 / 休息不足",
    className: "bg-orange-50 text-orange-700 ring-orange-200"
  },
  long_work: {
    label: "長時間勤務 / 长时间劳动",
    className: "bg-sky-50 text-sky-700 ring-sky-200"
  },
  missing_clock: {
    label: "打刻漏れ / 打卡缺失",
    className: "bg-slate-100 text-slate-700 ring-slate-200"
  }
};

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const meta = statusMap[status];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

const severityMap: Record<AttendanceSeverity, string> = {
  normal: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  low: "bg-amber-50 text-amber-700 ring-amber-200",
  medium: "bg-orange-50 text-orange-700 ring-orange-200",
  high: "bg-rose-50 text-rose-700 ring-rose-200"
};

export function SeverityBadge({
  severity,
  label
}: {
  severity: AttendanceSeverity;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-80 items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        severityMap[severity]
      )}
    >
      <span className="truncate">{label}</span>
    </span>
  );
}
