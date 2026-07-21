import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Save,
  Send
} from "lucide-react";

export function PublishControls({
  weekLabel,
  status,
  dirty,
  busy,
  onPrevious,
  onToday,
  onNext,
  onCopyPrevious,
  onSave,
  onPublish
}: {
  weekLabel: string;
  status: "none" | "draft" | "published" | "superseded";
  dirty: boolean;
  busy: boolean;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  onCopyPrevious: () => void;
  onSave: () => void;
  onPublish: () => void;
}) {
  return (
    <div className="sticky top-16 z-20 flex min-w-[1372px] items-center justify-between gap-5 border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={busy}
          className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          aria-label="上一周"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onToday}
          disabled={busy}
          className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          本周 / 今週
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={busy}
          className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          aria-label="下一周"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <div className="ml-2 whitespace-nowrap">
          <p className="text-base font-semibold text-slate-950">{weekLabel}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {status === "draft"
              ? "草稿 / 下書き"
              : status === "published"
                ? "已发布 / 公開済み"
                : "尚未建立排班"}
            {dirty && <span className="font-medium text-amber-600">· 有未保存修改</span>}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCopyPrevious}
          disabled={busy}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          复制上周 / 前週コピー
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={busy}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-brand-forest hover:bg-emerald-100 disabled:opacity-50"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          保存草稿 / 下書き保存
        </button>
        <button
          type="button"
          onClick={onPublish}
          disabled={busy}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-brand-forest px-5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-900 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          发布 / 公開
        </button>
      </div>
    </div>
  );
}
