"use client";

import { useState } from "react";
import { History, Loader2, X } from "lucide-react";

import { formatDuration } from "@/lib/attendance/time";
import {
  fetchPayableAdjustmentHistory,
  type PayableAdjustmentHistoryItem
} from "@/lib/repositories/payable-adjustments";

export function PayableAdjustmentHistory({ attendanceDayId }: { attendanceDayId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<PayableAdjustmentHistoryItem[] | null>(null);
  const [error, setError] = useState("");

  async function show() {
    setOpen(true);
    if (items) return;
    setLoading(true);
    setError("");
    try {
      setItems(await fetchPayableAdjustmentHistory(attendanceDayId));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "历史读取失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative inline-block">
      <button type="button" onClick={() => void show()} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-slate-500 hover:text-brand-forest">
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        历史
      </button>
      {open && (
        <div className="absolute right-0 top-7 z-40 w-80 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl">
          <div className="flex items-center justify-between">
            <strong className="text-sm text-slate-900">计薪调整历史 / 変更履歴</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="关闭历史" className="text-slate-400 hover:text-slate-700"><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
          {loading ? <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />读取中…</div> : error ? <div role="alert" className="mt-3 text-xs text-rose-600">{error}</div> : items?.length ? (
            <ol className="mt-3 max-h-60 space-y-3 overflow-auto">
              {items.map((item) => (
                <li key={item.id} className="border-l-2 border-orange-200 pl-3 text-xs">
                  <span className="block font-mono font-bold text-slate-800">{formatDuration(item.previousMinutes)} → {formatDuration(item.newMinutes)}</span>
                  <span className="mt-1 block leading-5 text-slate-500">{item.reason}</span>
                  <time className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString("ja-JP")}</time>
                </li>
              ))}
            </ol>
          ) : <div className="mt-3 text-xs text-slate-400">还没有调整记录</div>}
        </div>
      )}
    </div>
  );
}
