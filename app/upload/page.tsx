import { CsvUploadPanel } from "@/components/upload/csv-upload-panel";
import { AppShell } from "@/components/layout/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { csvFields, sampleCsvText } from "@/lib/mock-data";

export default function UploadPage() {
  return (
    <AppShell
      title="CSV / Excelアップロード"
      description="勤怠CSVまたはExcelを取り込み、プレビューで内容を確認 / 上传考勤CSV或Excel并预览内容"
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader>
            <CardTitle>アップロード / 上传</CardTitle>
            <CardDescription>
              CSVはPapa Parse、ExcelはSheetJSで解析し、勤怠異常を判定します。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CsvUploadPanel />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>CSV / Excelフィールド / 字段</CardTitle>
              <CardDescription>1行目に必要な標準フィールド名</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <thead>
                  <tr>
                    <Th>field</Th>
                    <Th>説明</Th>
                  </tr>
                </thead>
                <tbody>
                  {csvFields.map((field) => (
                    <tr key={field.field}>
                      <Td className="font-mono text-xs text-slate-900">
                        {field.field}
                      </Td>
                      <Td>
                        <span className="block font-medium text-slate-900">
                          {field.labelJa}
                        </span>
                        <span className="text-xs text-slate-400">
                          {field.labelZh}
                        </span>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>サンプルCSV / CSV样本</CardTitle>
              <CardDescription>
                Excelの場合も1行目に同じ英字フィールド名を使用します。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="max-h-72 overflow-auto rounded-md bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                {sampleCsvText}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
