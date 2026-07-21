import { StaffScheduleScreen } from "@/components/staff/staff-schedule-screen";

export default async function StaffSchedulePage({
  params
}: {
  params: Promise<{ storeCode: string }>;
}) {
  const { storeCode } = await params;
  return <StaffScheduleScreen storeCode={storeCode.trim().toLowerCase()} />;
}
