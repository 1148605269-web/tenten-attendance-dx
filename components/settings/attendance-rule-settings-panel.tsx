"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClockArrowDown, ClockArrowUp, Loader2, Save } from "lucide-react";

import {
  fetchAttendanceRuleSettings,
  reconcileAttendanceRange,
  saveAttendanceRuleSettings
} from "@/lib/repositories/attendance-settings";

function currentMonthRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
  return {
    from: `${year}-${month}-01`,
    to: `${year}-${month}-${String(lastDay).padStart(2, "0")}`
  };
}

function normalizedMinutes(value: string) {
  if (!/^\d+$/.test(value.trim())) return null;
  const minutes = Number(value);
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= 120
    ? minutes
    : null;
}

export function AttendanceRuleSettingsPanel() {
  const [late, setLate] = useState("5");
  const [early, setEarly] = useState("5");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rules = await fetchAttendanceRuleSettings();
      setLate(String(rules.lateToleranceMinutes));
      setEarly(String(rules.earlyToleranceMinutes));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "考勤规则读取失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    const lateMinutes = normalizedMinutes(late);
    const earlyMinutes = normalizedMinutes(early);
    setMessage("");
    setError("");
    if (lateMinutes === null || earlyMinutes === null) {
      setError("请输入 0～120 的整数分钟。/ 0～120分の整数を入力してください");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAttendanceRuleSettings({
        lateToleranceMinutes: lateMinutes,
        earlyToleranceMinutes: earlyMinutes
      });
      setLate(String(saved.lateToleranceMinutes));
      setEarly(String(saved.earlyToleranceMinutes));
      const range = currentMonthRange();
      const recalculated = await reconcileAttendanceRange(range.from, range.to);
      setMessage(
        `规则已保存，本月已重新计算 ${recalculated.applied} 天。/ 保存しました`
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "考勤规则保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-orange-200 bg-white shadow-panel">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-orange-100 bg-gradient-to-r from-orange-50 to-amber-50 px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">
            迟到与早退标准 / 遅刻・早退ルール
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            超过设定分钟才标记异常；刚好等于设定值不算异常。
          </p>
        </div>
        <button
          type="button"
          onClick={() => void save()}
          disabled={loading || saving}
          className="flex h-11 items-center gap-2 rounded-lg bg-brand-citrus px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {saving ? "保存并重算中…" : "保存规则 / 保存"}
        </button>
      </div>

      <div className="p-6">
        {loading ? (
          <div className="flex h-28 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            正在读取规则…
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ClockArrowDown className="h-4 w-4 text-rose-500" aria-hidden="true" />
                迟到容许时间 / 遅刻許容時間
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                实际上班晚于排班时间
              </span>
              <span className="mt-4 flex items-center gap-3">
                <input
                  value={late}
                  onChange={(event) => setLate(event.target.value)}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  step={1}
                  className="h-12 w-28 rounded-lg border border-slate-300 bg-white px-4 text-center text-xl font-bold text-slate-950 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                />
                <span className="text-sm font-medium text-slate-600">分钟 / 分</span>
              </span>
            </label>

            <label className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ClockArrowUp className="h-4 w-4 text-amber-500" aria-hidden="true" />
                早退容许时间 / 早退許容時間
              </span>
              <span className="mt-1 block text-xs text-slate-500">
                实际下班早于排班时间
              </span>
              <span className="mt-4 flex items-center gap-3">
                <input
                  value={early}
                  onChange={(event) => setEarly(event.target.value)}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  step={1}
                  className="h-12 w-28 rounded-lg border border-slate-300 bg-white px-4 text-center text-xl font-bold text-slate-950 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                />
                <span className="text-sm font-medium text-slate-600">分钟 / 分</span>
              </span>
            </label>
          </div>
        )}

        {(message || error) && (
          <p
            role={error ? "alert" : "status"}
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
              error
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {!error && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            {error || message}
          </p>
        )}

        <p className="mt-4 text-xs leading-5 text-slate-500">
          保存后会自动重新计算本月未锁定的员工打卡记录；已经确认工资的月份不会改变。
        </p>
      </div>
    </section>
  );
}
