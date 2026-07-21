import { ShieldAlert, Wifi, WifiOff } from "lucide-react";

import type { StaffPunchStatusResponse } from "@/lib/repositories/staff-punch";

export function NetworkBadge({
  network
}: {
  network: StaffPunchStatusResponse["network"];
}) {
  if (!network.configured) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-black">老板尚未设置店内网络</p>
          <p className="mt-0.5 text-[11px]">请老板先在规则设置中保存店内 WiFi。</p>
        </div>
      </div>
    );
  }

  if (!network.matches) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-black">当前不在店内 WiFi</p>
          <p className="mt-0.5 text-[11px]">连接店内 WiFi 后刷新即可打卡。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
      <Wifi className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-sm font-black">已连接店内网络</p>
        <p className="mt-0.5 text-[11px]">网络确认完成 / 店内ネットワーク確認済み</p>
      </div>
    </div>
  );
}
