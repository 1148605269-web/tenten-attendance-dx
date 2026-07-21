"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Wifi } from "lucide-react";

import { PunchPanel } from "@/components/staff/punch-panel";
import { StaffScheduleView } from "@/components/staff/staff-schedule-view";
import { StaffShell } from "@/components/staff/staff-shell";
import {
  fetchStaffSchedule,
  markStaffScheduleRead,
  type StaffScheduleData
} from "@/lib/repositories/staff-schedule";
import { getTokyoBusinessDate } from "@/lib/staff-attendance/time";

function tokyoClock(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(value);
}

export function StaffScheduleScreen({ storeCode }: { storeCode: string }) {
  const [schedule, setSchedule] = useState<StaffScheduleData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchStaffSchedule()
      .then(async (data) => {
        if (cancelled) return;
        setSchedule(data);
        setError("");
        if (data.week && data.unread) {
          try {
            await markStaffScheduleRead(data);
            if (!cancelled) setSchedule({ ...data, unread: false });
          } catch {
            // Reading the schedule still succeeds if the read marker cannot update.
          }
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "排班读取失败");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <StaffShell employeeName="员工端" storeCode={storeCode} showNavigation={false}>
        <div className="flex min-h-[65vh] flex-col items-center justify-center text-orange-600">
          <Loader2 className="h-9 w-9 animate-spin" aria-hidden="true" />
          <p className="mt-4 text-sm font-bold">正在读取你的排班…</p>
        </div>
      </StaffShell>
    );
  }

  if (!schedule || error) {
    return (
      <StaffShell employeeName="员工端" storeCode={storeCode} showNavigation={false}>
        <div className="mt-12 rounded-[24px] border border-rose-200 bg-white p-6 text-center shadow-sm">
          <p role="alert" className="text-sm font-bold text-rose-700">{error || "排班读取失败"}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-black text-white"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            重试 / 再読込
          </button>
        </div>
      </StaffShell>
    );
  }

  const today = getTokyoBusinessDate(now);
  return (
    <StaffShell
      employeeName={schedule.employeeName}
      storeCode={storeCode}
      scheduleUnread={schedule.unread}
    >
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-lime-100 bg-lime-50/90 px-4 py-3">
        <div>
          <p className="text-[11px] font-bold text-lime-700">日本时间 / 日本時間</p>
          <p className="mt-0.5 font-mono text-xl font-black text-lime-950">{tokyoClock(now)}</p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-[11px] font-bold text-stone-500 shadow-sm">
          <Wifi className="h-4 w-4 text-lime-600" aria-hidden="true" />
          打卡时检查店内 WiFi
        </div>
      </div>

      <div id="today" className="mb-5 scroll-mt-4">
        <PunchPanel />
      </div>

      {schedule.week ? (
        <StaffScheduleView
          employeeName={schedule.employeeName}
          weekStart={schedule.week.weekStart}
          today={today}
          shifts={schedule.shifts}
        />
      ) : (
        <div className="rounded-[26px] border border-orange-100 bg-white p-7 text-center shadow-[0_14px_35px_rgba(120,72,20,0.08)]">
          <p className="text-lg font-black text-stone-800">老板还没有发布本周排班</p>
          <p className="mt-2 text-sm leading-6 text-stone-500">今週のシフトはまだ公開されていません。发布后这里会自动显示。</p>
        </div>
      )}
    </StaffShell>
  );
}
