"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";

import { CorrectionHistory } from "@/components/staff/correction-history";
import { CorrectionRequestForm } from "@/components/staff/correction-request-form";
import { StaffShell } from "@/components/staff/staff-shell";
import {
  fetchStaffCorrections,
  submitStaffCorrection
} from "@/lib/repositories/staff-corrections";
import type { StaffCorrectionsData } from "@/types/correction";

export function StaffCorrectionsScreen({ storeCode }: { storeCode: string }) {
  const [data, setData] = useState<StaffCorrectionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchStaffCorrections()
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "补卡记录读取失败");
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
          <p className="mt-4 text-sm font-bold">正在读取补卡记录…</p>
        </div>
      </StaffShell>
    );
  }

  if (!data || error) {
    return (
      <StaffShell employeeName="员工端" storeCode={storeCode} showNavigation={false}>
        <div className="mt-12 rounded-[24px] border border-rose-200 bg-white p-6 text-center shadow-sm">
          <p role="alert" className="text-sm font-bold text-rose-700">{error || "补卡记录读取失败"}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-black text-white">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            重试 / 再読込
          </button>
        </div>
      </StaffShell>
    );
  }

  return (
    <StaffShell employeeName={data.employeeName} storeCode={storeCode}>
      {message && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700">{message}</p>}
      <CorrectionRequestForm
        today={data.today}
        punches={data.punches}
        onSubmit={async (input) => {
          const result = await submitStaffCorrection(input);
          setData((current) => current ? { ...current, requests: [result.request, ...current.requests] } : current);
          setMessage("申请已提交，请等待老板审核。/ 申請しました");
        }}
      />
      <CorrectionHistory requests={data.requests} />
    </StaffShell>
  );
}
