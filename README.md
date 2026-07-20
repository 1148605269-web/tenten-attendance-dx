# 天天鲜果 勤怠チェックDX

面向约 10 人小型门店的纸质打卡录入、工时计算和工资汇总系统。老板逐人照纸卡录入，系统保留真实分钟数，并允许手动调整计薪工时。

小規模店舗向けの、紙タイムカード入力・勤務時間計算・給与集計システムです。実働時間を分単位で保存し、給与計算時間だけを手動調整できます。

## 主要功能 / 主な機能

- 老板单账号使用，Supabase Auth 登录与 RLS 数据隔离
- 添加、停用员工，并选择小时工或正式员工
- 按生效月份保存每位员工的工资标准历史
- 每日状态：未填写、出勤、休息日、缺勤
- 支持一天多个工作时段、每日休息分钟、手写补录标记和备注
- 同时保存真实工时与手动调整后的计薪工时
- 小时工：计薪工时 × 个人时薪
- 正式员工：固定月薪 + 超过规定月工时的固定加班时薪
- 预留手工缺勤扣款与扣款备注
- 月度确认后锁定考勤和工资，可由老板解除确认
- 年度工时、应发工资汇总及中日双语 Excel 下载

## 页面 / 画面

- `/attendance`：纸质打卡逐日录入 / 勤怠入力
- `/employees`：员工与工资标准 / 従業員・給与条件
- `/payroll`：月度工资计算、扣款、确认 / 月次給与
- `/reports/annual`：年度汇总与 Excel / 年間レポート
- `/attendance/imported`：原有 CSV、Excel 导入记录 / 取込記録

## 本地运行 / ローカル起動

```bash
pnpm install
pnpm dev
```

`.env.local`：

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

只使用公开的 anon/publishable key，不要把 `service_role` key 放进浏览器环境变量。

## 数据库 / データベース

数据库变更位于：

```text
supabase/migrations/20260720013844_attendance_payroll.sql
supabase/migrations/20260720013958_harden_attendance_payroll.sql
```

应用迁移：

```bash
supabase db push
```

核心表：`employees`、`employee_compensation_rates`、`attendance_days`、`attendance_segments`、`payroll_periods`、`payroll_entries`。

## 验证 / 検証

```bash
pnpm test
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

## 注意

系统统计的是内部确认用的“应发工资”，不代替日本劳动法、税务、社会保险或正式工资单计算。正式投入使用前，请让社劳士或税理士确认具体规则。
