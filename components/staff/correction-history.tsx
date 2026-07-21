import { CheckCircle2, Clock3, XCircle } from "lucide-react";

import type { StaffCorrectionRequest } from "@/types/correction";
import type { StaffPunchAction } from "@/types/staff-attendance";

const EVENT_LABELS: Record<StaffPunchAction, string> = {
  clock_in: "上班",
  break_start: "休息开始",
  break_end: "休息结束",
  clock_out: "下班"
};

function time(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

export function CorrectionHistory({ requests }: { requests: StaffCorrectionRequest[] }) {
  return (
    <section className="mt-5 rounded-[26px] border border-lime-100 bg-white p-5 shadow-[0_14px_35px_rgba(120,72,20,0.07)]">
      <div>
        <h2 className="font-black text-stone-900">申请记录 / 申請履歴</h2>
        <p className="mt-1 text-xs text-stone-400">老板处理后，状态会在这里更新。</p>
      </div>
      {requests.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-lime-50 px-4 py-6 text-center text-sm font-bold text-lime-700">还没有补卡申请</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {requests.map((request) => {
            const status = request.status === "pending"
              ? { label: "等待老板审核 / 審査待ち", tone: "bg-amber-50 text-amber-700", Icon: Clock3 }
              : request.status === "approved"
                ? { label: "已批准 / 承認済み", tone: "bg-emerald-50 text-emerald-700", Icon: CheckCircle2 }
                : { label: "未批准 / 却下", tone: "bg-rose-50 text-rose-700", Icon: XCircle };
            return (
              <li key={request.id} className="rounded-2xl border border-stone-100 bg-[#fffdf7] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-stone-800">{request.workDate.slice(5).replace("-", "/")} · {EVENT_LABELS[request.requestedEventType]} {time(request.requestedAt)}</p>
                    <p className="mt-1 text-xs leading-5 text-stone-500">{request.reason}</p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black ${status.tone}`}>
                    <status.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {status.label}
                  </span>
                </div>
                {request.status !== "pending" && (
                  <div className="mt-3 border-t border-stone-100 pt-3 text-xs text-stone-500">
                    {request.status === "approved" && <p>老板采用时间：<strong className="font-mono text-stone-700">{time(request.ownerEffectiveAt)}</strong></p>}
                    {request.reviewNote && <p className="mt-1">老板备注：{request.reviewNote}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
