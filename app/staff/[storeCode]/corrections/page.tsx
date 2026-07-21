import { StaffCorrectionsScreen } from "@/components/staff/staff-corrections-screen";

export default async function StaffCorrectionsPage({
  params
}: {
  params: Promise<{ storeCode: string }>;
}) {
  const { storeCode } = await params;
  return <StaffCorrectionsScreen storeCode={storeCode.trim().toLowerCase()} />;
}
