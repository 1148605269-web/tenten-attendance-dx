"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Clipboard,
  KeyRound,
  Loader2,
  QrCode,
  Smartphone,
  UserRoundCheck,
  UserRoundX,
  X
} from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Employee } from "@/types/employee";

type StaffAccountStatus = {
  id: string;
  employeeId: string;
  isActive: boolean;
  isActivated: boolean;
  activatedAt: string | null;
};

type InvitationResult = {
  employeeName: string;
  storeCode: string;
  activationUrl: string;
  qrDataUrl: string;
  expiresAt: string;
};

export function StaffAccessPanel({ employees }: { employees: Employee[] }) {
  const [accounts, setAccounts] = useState<StaffAccountStatus[]>([]);
  const [storeCode, setStoreCode] = useState<string | null>(null);
  const [invitation, setInvitation] = useState<InvitationResult | null>(null);
  const [busyEmployeeId, setBusyEmployeeId] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const accountByEmployee = useMemo(
    () => new Map(accounts.map((account) => [account.employeeId, account])),
    [accounts]
  );

  const loadAccounts = useCallback(async () => {
    try {
      const response = await fetch("/api/owner/staff-invites", {
        cache: "no-store"
      });
      const body = (await response.json()) as {
        accounts?: StaffAccountStatus[];
        error?: string;
        storeCode?: string | null;
      };
      if (!response.ok) throw new Error(body.error || "员工端状态读取失败");
      setAccounts(body.accounts ?? []);
      setStoreCode(body.storeCode ?? null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "员工端状态读取失败");
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  async function createInvitation(employee: Employee) {
    setBusyEmployeeId(employee.id);
    setMessage("");
    setCopied(false);

    try {
      const response = await fetch("/api/owner/staff-invites", {
        body: JSON.stringify({ employeeId: employee.id }),
        headers: { "content-type": "application/json" },
        method: "POST"
      });
      const body = (await response.json()) as InvitationResult & { error?: string };
      if (!response.ok) throw new Error(body.error || "二维码生成失败");

      setInvitation(body);
      setStoreCode(body.storeCode);
      setMessage(`已为 ${employee.name} 生成一次性启用二维码。`);
      await loadAccounts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "二维码生成失败");
    } finally {
      setBusyEmployeeId("");
    }
  }

  async function toggleStaffAccess(employee: Employee, isActive: boolean) {
    setBusyEmployeeId(employee.id);
    setMessage("");

    try {
      const response = await fetch("/api/owner/staff-invites", {
        body: JSON.stringify({ employeeId: employee.id, isActive }),
        headers: { "content-type": "application/json" },
        method: "PATCH"
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "员工端状态修改失败");
      setMessage(isActive ? "员工端已重新启用。" : "员工端已停用，原会话也不能继续读取数据。");
      await loadAccounts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "员工端状态修改失败");
    } finally {
      setBusyEmployeeId("");
    }
  }

  async function copyActivationUrl() {
    if (!invitation) return;
    try {
      await navigator.clipboard.writeText(invitation.activationUrl);
      setCopied(true);
    } catch {
      setMessage("自动复制失败，请长按链接手动复制。 ");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          员工手机端 / スタッフ用スマホ
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-emerald-950">店铺登录码 / 店舗コード</p>
            <p className="mt-1 text-xs text-emerald-700">
              员工登录时填写店铺码、员工编号和 6 位 PIN。
            </p>
          </div>
          <code className="rounded-lg bg-white px-3 py-2 font-mono text-sm font-bold text-emerald-900 shadow-sm">
            {storeCode ?? "生成首个二维码后自动创建"}
          </code>
        </div>

        {message ? (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            {message}
          </p>
        ) : null}

        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {employees.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              请先添加员工，再生成员工端二维码。
            </p>
          ) : (
            employees.map((employee) => {
              const account = accountByEmployee.get(employee.id);
              const isBusy = busyEmployeeId === employee.id;
              const status = !account?.isActivated
                ? "未启用 / 未設定"
                : account.isActive
                  ? "已启用 / 利用中"
                  : "已停用 / 停止中";

              return (
                <div
                  key={employee.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3"
                >
                  <div className="min-w-[180px]">
                    <p className="font-medium text-slate-950">{employee.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">
                      {employee.employeeId} · {status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void createInvitation(employee)}
                      disabled={isBusy || !employee.isActive}
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : account?.isActivated ? (
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                      )}
                      {account?.isActivated
                        ? "重置 PIN / PIN再設定"
                        : "生成二维码 / QR発行"}
                    </Button>
                    {account?.isActivated ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void toggleStaffAccess(employee, !account.isActive)
                        }
                        disabled={isBusy}
                      >
                        {account.isActive ? (
                          <UserRoundX className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <UserRoundCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        {account.isActive ? "停用 / 利用停止" : "启用 / 利用再開"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {invitation ? (
          <div className="relative grid gap-5 rounded-2xl border-2 border-emerald-200 bg-[#fffaf0] p-5 md:grid-cols-[220px_1fr]">
            <button
              type="button"
              onClick={() => setInvitation(null)}
              className="absolute right-3 top-3 rounded-full p-1 text-slate-500 hover:bg-white hover:text-slate-900"
              aria-label="关闭二维码"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <Image
              src={invitation.qrDataUrl}
              alt={`${invitation.employeeName} 的员工端启用二维码`}
              height={220}
              width={220}
              unoptimized
              className="mx-auto h-[220px] w-[220px] rounded-xl border border-emerald-100 bg-white p-2"
            />
            <div className="min-w-0 self-center">
              <p className="text-lg font-bold text-emerald-950">
                {invitation.employeeName} 的启用二维码
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                让员工用手机扫码并设置自己的 6 位 PIN。二维码只能使用一次，
                {new Date(invitation.expiresAt).toLocaleString("zh-CN", {
                  timeZone: "Asia/Tokyo"
                })}
                前有效。
              </p>
              <p className="mt-3 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-slate-600">
                {invitation.activationUrl}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => void copyActivationUrl()}
              >
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Clipboard className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "已复制 / コピー済み" : "复制链接 / リンクコピー"}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
