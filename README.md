# 天天鲜果 勤怠チェックDX

## 概要 / Overview

天天鲜果 勤怠チェックDX は、小規模飲食店・フルーツ販売店向けの勤怠CSV / Excelチェックツールです。

勤怠データをアップロードすると、遅刻・早退・欠勤・休憩不足・長時間勤務・打刻漏れを自動判定し、Dashboardや勤怠一覧で確認できます。Supabase Auth / PostgreSQL / RLS を利用し、ユーザーごとにデータを分離して管理します。

中文说明：这是一个面向小型餐饮店・水果店的考勤CSV / Excel检查工具，用于上传考勤数据、自动判定异常，并按登录用户隔离保存数据。

## Demo

- Repository: https://github.com/1148605269-web/tenten-attendance-dx
- Live Demo: https://tenten-attendance-dx.vercel.app
- Test Account: 面接時に共有します

※ デモ環境では個人情報や実データを入力しないでください。

## 制作背景 / Background

小規模店舗では、勤怠確認をExcelや手作業で行うケースが多くあります。日々の確認では、遅刻、欠勤、休憩不足、長時間勤務、打刻漏れなどの確認漏れが発生しやすく、管理者にとって負担になりがちです。

このプロジェクトは、CSV / Excel取込と自動判定によって確認作業を効率化するDXツールとして制作しました。実店舗の業務改善を想定していますが、商用運用ではなく、個人学習・ポートフォリオ用途の作品です。

## 制作で意識した点 / Design Points

- 小規模店舗の手作業による勤怠確認を、CSV / Excel取込と自動判定で効率化することを意識しました。
- 認証、DB保存、RLSによるユーザー別データ分離まで実装し、単なる画面デモではなく、SaaS型の業務システムに近い構成にしました。
- 異常判定ロジックは、遅刻・早退・欠勤・休憩不足・長時間勤務・打刻漏れに分け、Dashboardと一覧画面で確認しやすいようにしました。
- CSVだけでなくExcelにも対応し、実際の店舗業務で使いやすい形を意識しました。

## 主な機能 / Features

- メール・パスワード認証
- CSV / Excel アップロード
- 勤怠データ自動解析
- 異常判定
  - 遅刻 / 迟到
  - 早退 / 早退
  - 欠勤 / 缺勤
  - 長時間勤務 / 长时间劳动
  - 休憩不足 / 休息不足
  - 打刻漏れ / 打卡缺失
- Dashboard KPI可視化
- 勤怠一覧表示
- 従業員自動集計
- 異常結果CSV出力
- Supabase DB保存
- RLSによるユーザー別データ分離

## 技術スタック / Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase Auth
- Supabase PostgreSQL
- Supabase RLS
- @supabase/ssr
- Papa Parse
- SheetJS / xlsx
- Recharts

## 画面構成 / Pages

- Login
- Dashboard
- CSV / Excel Upload
- Attendance List
- Employees
- Rule Settings

## Screenshots

| Login | Dashboard |
| --- | --- |
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) |

| CSV / Excel Upload | Attendance List |
| --- | --- |
| ![Upload](docs/screenshots/upload.png) | ![Attendance](docs/screenshots/attendance.png) |

| Employees |
| --- |
| ![Employees](docs/screenshots/employees.png) |

## CSV / Excel Format

対応形式：

- `.csv`
- `.xlsx`
- `.xls`

必須フィールド：

```csv
employee_id,name,date,shift_start,shift_end,clock_in,clock_out,break_minutes,status
```

`status` は以下を使用します。

- `present`
- `absent`

注意：

- 1行目をヘッダーとして読み込みます
- Excel上部にタイトル行を置かないでください
- 結合セルは使用しないでください
- フィールド名は英語のまま使用してください
- Excelはデフォルトで1つ目のシートを読み込みます

## 異常判定ルール / Anomaly Rules

- 遅刻：出勤時刻が予定開始より5分以上遅い
- 早退：退勤時刻が予定終了より5分以上早い
- 欠勤：`status = absent`
- 長時間勤務：実勤務時間が10時間以上
- 休憩不足：6時間以上勤務かつ休憩45分未満
- 打刻漏れ：出勤または退勤時刻が空欄

判定後、各レコードに `work_minutes`、`work_hours`、`anomaly_types`、`anomaly_label`、`severity`、`memo` を付与します。

## Database / RLS

Supabase PostgreSQL を使用しています。

主なテーブル：

- `profiles`
- `employees`
- `attendance_records`

RLSにより、ログインユーザーは自分のデータのみ閲覧・登録・更新・削除できます。別ユーザーでログインした場合、他ユーザーの勤怠データは表示されません。

SQLは以下に配置しています。

```txt
supabase/schema.sql
```

## Setup

1. 依存関係をインストール

```bash
npm install
```

2. Supabaseプロジェクトを作成

Supabase Dashboard から Project URL と anon public key を取得します。

3. `.env.local` を設定

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

4. Supabase SQL EditorでSQLを実行

```txt
supabase/schema.sql
```

5. 開発サーバーを起動

```bash
npm run dev
```

## Environment Variables

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

`NEXT_PUBLIC_SUPABASE_ANON_KEY` には Supabase の Publishable key を設定します。  
`service_role` key や Secret key は使用しません。

## Local Development

```bash
npm install
npm run dev
```

Windows PowerShellで `npm.ps1` がブロックされる場合：

```bash
npm.cmd run dev
```

## Test Data

以下のようなsample CSV / Excelを用意すると、主な判定パターンを確認できます。

- 8件の勤怠データ
- 6件の異常
- 2件の高リスク
- 複合異常の判定

```csv
employee_id,name,date,shift_start,shift_end,clock_in,clock_out,break_minutes,status
E001,王 美玲,2026-07-01,09:00,18:00,09:00,18:00,60,present
E002,佐藤 健,2026-07-01,09:00,18:00,09:12,18:15,60,present
E003,李 佳怡,2026-07-02,10:00,19:00,10:00,18:30,30,present
E004,田中 彩,2026-07-03,08:30,18:00,08:30,20:05,75,present
E005,田中 彩,2026-07-04,09:00,18:00,,17:55,60,present
E006,李 佳怡,2026-07-05,09:00,18:00,,,0,absent
E007,山田 太郎,2026-07-06,12:00,21:00,12:00,21:00,60,present
E008,鈴木 花,2026-07-07,09:00,18:00,09:07,17:50,30,present
```

同じ内容をExcelに貼り付ける場合も、1行目は上記の英字フィールド名を使用してください。

## Future Improvements

- 店舗ごとの管理
- 権限ロール追加
- 勤怠ルールのDB保存
- インポート履歴
- Excelテンプレートダウンロード
- AI月次レポート生成
- テストコード追加
- Vercel本番デプロイ

## Note

このプロジェクトは個人学習・ポートフォリオ用途で制作したものです。  
実際の給与計算や法的な労務判定を目的としたものではありません。

給与計算、労務監査、法令判断などに利用する場合は、専門家による確認と実運用向けの追加設計が必要です。
