# 天天鲜果 勤怠チェックDX

面向约 10 人小型门店的排班、手机打卡、异常审核、工时确认和工资汇总系统。老板使用管理账号；员工连接店内 WiFi 后，用手机完成上班、休息开始、休息结束和下班打卡。

系统保存精确到分钟的实际工时。最终计薪工时仍由老板确认，例如实际 `8:08` 可确认成 `8:00` 或 `8:15`，每次调整都会保存前值、后值、原因和时间。

## 主要功能 / 主な機能

- 老板按周排班，使用带颜色和时间刻度的长方形班次块拖动、拉伸和复制
- 员工端使用水果主题手机界面，支持查看已发布排班与打卡
- 店内 WiFi 公网 IP 限制，可由老板启用或关闭
- 自动识别迟到、早退、漏打卡、休息不足、无排班上班和排班未出勤
- 员工提交补卡申请，老板批准或拒绝；原始打卡永不覆盖
- 实际工时只读，老板单独确认计薪工时，并可查看调整历史
- 添加、停用员工，并选择小时工或正式员工
- 小时工：计薪工时 × 个人时薪
- 正式员工：固定月薪 + 超过规定月工时的固定加班时薪
- 预留手工缺勤扣款与扣款备注
- 月度确认后锁定考勤和工资，可由老板解除确认
- 年度工时、应发工资汇总及中日双语 Excel 下载
- 老板注册时检查密码是否出现在已知泄露数据库中

## 页面 / 画面

- `/login`：老板登录与注册 / オーナーログイン
- `/schedule`：每周排班 / 週間シフト
- `/attendance`：每日实际与计薪工时确认 / 勤怠入力
- `/attendance/anomalies`：异常审核 / 異常確認
- `/attendance/corrections`：补卡申请审核 / 修正申請
- `/employees`：员工、工资标准和员工端启用二维码 / 従業員・給与条件
- `/payroll`：月度工资计算、扣款、确认 / 月次給与
- `/reports/annual`：年度汇总与 Excel / 年間レポート
- `/staff`：员工入口 / 従業員入口
- `/staff/[storeCode]`：员工打卡 / 従業員打刻

## 本地运行 / ローカル起動

```bash
pnpm install
pnpm dev
```

复制 `.env.example` 为 `.env.local`，填写：

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STAFF_LOGIN_PEPPER=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

- `NEXT_PUBLIC_*` 会进入浏览器，只能放公开配置。
- `SUPABASE_SERVICE_ROLE_KEY` 和 `STAFF_LOGIN_PEPPER` 只能配置在服务器环境，绝不能提交 Git 或发到聊天中。
- `STAFF_LOGIN_PEPPER` 至少 32 字节，生产环境使用密码学安全随机值。
- `NEXT_PUBLIC_APP_URL` 应填写实际站点 origin，用于生成员工启用二维码。

## 数据库 / データベース

数据库变更按文件名顺序位于 `supabase/migrations/`。应用迁移：

```bash
supabase db push
```

核心表包括 `employees`、`schedule_weeks`、`schedule_shifts`、`staff_accounts`、`punch_events`、`correction_requests`、`attendance_days`、`attendance_segments`、`payable_work_adjustments`、`payroll_periods` 和 `payroll_entries`。所有业务表均启用 RLS；跨表原子操作通过校验所属老板账号的数据库函数完成。

## Vercel 发布 / デプロイ

发布前把上述 5 个环境变量分别配置到 Vercel 的 Production 和 Preview 环境。数据库迁移应先于应用发布，避免新代码访问尚未创建的表或字段。

```bash
pnpm test
pnpm exec tsc --noEmit
pnpm build
vercel deploy
```

预览验收通过后再提升到生产环境。完整检查项见 `docs/release-checklist.md`。

## 数据容量与保存时间

当前 Supabase 项目使用 Free Plan，数据库配额为 500 MB；系统当前数据库约 12 MB。对约 10 名员工的纯文本排班、打卡和工资数据而言，容量足够长期使用。Free Plan 若一周内活动过少可能被暂停，暂停后 90 天内可在 Supabase 控制台恢复。建议每月下载工资 Excel，并定期做独立数据库备份。

## 验证 / 検証

```bash
pnpm test
pnpm exec tsc --noEmit
pnpm build
```

## 注意

系统统计的是内部确认用的“应发工资”，不代替日本劳动法、税务、社会保险或正式工资单计算。正式投入使用前，请让社劳士或税理士确认具体规则。
