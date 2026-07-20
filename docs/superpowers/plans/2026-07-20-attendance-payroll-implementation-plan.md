# 天天鲜果考勤与工资管理实施计划

- 日期：2026-07-20
- 依据：[考勤与工资管理完善设计](../specs/2026-07-20-attendance-payroll-design.md)
- 目标：在现有 Next.js + Supabase 项目中加入员工管理、逐人月度考勤、工资确认锁定和年度 Excel 导出
- 原则：先保护数据与计算正确性，再开发录入界面，最后接入报表；每个阶段均保持项目可构建

## 1. 当前项目基线

现有系统已经包含：

- Next.js 15 App Router、React 19、TypeScript 和 Tailwind CSS
- Supabase Auth、PostgreSQL 和 RLS
- `employees` 与 `attendance_records` 表
- `/employees` 员工聚合列表，但“追加”按钮尚未启用
- `/attendance` 导入考勤查看页
- CSV/Excel 上传、考勤异常判断和本地演示数据回退
- `xlsx` 依赖，可以直接用于年度工资 Excel

实施过程中保留现有 CSV/Excel 导入和异常查看功能。新的手工月度考勤使用独立的规范化数据表，避免直接扩张当前“一天只有一组打卡”的 `attendance_records` 结构。

## 2. 目标架构

### 2.1 页面

- `/employees`：员工新增、停用、工资标准与调薪历史
- `/attendance`：改为主要的逐人月度考勤录入页
- `/attendance/imported`：承接现有导入考勤与异常查看组件
- `/payroll`：月度工资草稿、缺勤扣款、确认、解锁
- `/reports/annual`：年度工时与应发工资页面、Excel 导出
- `/dashboard`：补充本月录入进度与工资确认状态

### 2.2 代码边界

- `types/`：领域类型和手写 Supabase 数据库类型
- `lib/attendance/`：日期、时段、工时校验与计算纯函数
- `lib/payroll/`：工资计算、金额舍入和快照纯函数
- `lib/repositories/`：Supabase 查询与写入，不包含 UI 状态
- `hooks/`：页面数据加载、保存状态和刷新
- `components/employees/`：员工和工资标准管理
- `components/attendance-entry/`：月度录入布局和每日行
- `components/payroll/`：月度工资确认
- `components/reports/`：年度汇总与导出

## 3. 数据库设计与迁移

新建 `supabase/migrations/20260720_attendance_payroll.sql`，并同步更新 `supabase/schema.sql`，保证已有项目可增量升级、新项目可从零创建。

### 3.1 扩展 `employees`

新增字段：

- `is_active boolean not null default true`
- `updated_at timestamptz not null default now()`

保留现有 `employee_id`、`name` 和 `role`，不删除已有数据。唯一约束继续使用 `(user_id, employee_id)`。

### 3.2 新建 `employee_compensation_rates`

字段：

- `id uuid primary key`
- `user_id uuid not null`
- `employee_id uuid not null references employees(id)`
- `employment_type text check in ('hourly', 'salaried')`
- `hourly_rate_yen integer`
- `monthly_salary_yen integer`
- `required_monthly_minutes integer`
- `overtime_hourly_rate_yen integer`
- `effective_month date not null`，强制为当月 1 日
- `created_at`、`updated_at`

约束：

- 同一员工和生效月份唯一。
- 小时工必须有非负时薪，正式员工必须有非负月薪、规定分钟和加班时薪。
- 不物理覆盖历史记录；调薪插入新的生效月份记录。

### 3.3 新建 `attendance_days`

字段：

- `id uuid primary key`
- `user_id uuid not null`
- `employee_id uuid not null references employees(id)`
- `work_date date not null`
- `day_status text check in ('pending', 'worked', 'rest', 'absent')`
- `break_minutes integer not null default 0`
- `actual_work_minutes integer not null default 0`
- `payable_work_minutes integer not null default 0`
- `manual_adjusted boolean not null default false`
- `handwritten_correction boolean not null default false`
- `memo text`
- `created_at`、`updated_at`

约束：同一用户、员工和日期唯一；所有分钟字段非负。

### 3.4 新建 `attendance_segments`

字段：

- `id uuid primary key`
- `user_id uuid not null`
- `attendance_day_id uuid not null references attendance_days(id) on delete cascade`
- `position integer not null`
- `clock_in time not null`
- `clock_out time not null`
- `created_at`、`updated_at`

约束：`clock_out > clock_in`；同一天 `position` 唯一。时段重叠继续由应用层给出易懂错误，数据库约束作为最后防线。

### 3.5 新建 `payroll_periods`

字段：

- `id uuid primary key`
- `user_id uuid not null`
- `payroll_month date not null`，强制为当月 1 日
- `status text check in ('draft', 'confirmed')`
- `confirmed_at timestamptz`
- `unlocked_at timestamptz`
- `created_at`、`updated_at`

约束：同一用户和月份唯一。

### 3.6 新建 `payroll_entries`

每名员工每月一条，包含：

- `payroll_period_id`、`user_id`、`employee_id`
- `employment_type_snapshot`
- `hourly_rate_yen_snapshot`
- `monthly_salary_yen_snapshot`
- `required_monthly_minutes_snapshot`
- `overtime_hourly_rate_yen_snapshot`
- `actual_work_minutes`
- `payable_work_minutes`
- `overtime_minutes`
- `base_pay_yen`
- `overtime_pay_yen`
- `absence_deduction_yen`
- `absence_deduction_memo`
- `gross_pay_yen`
- `calculated_at`

约束：同一工资期间和员工唯一；金额及分钟字段非负；`gross_pay_yen` 不得小于 0。

### 3.7 RLS、索引与锁定

- 所有新表启用 RLS，并以 `user_id = auth.uid()` 隔离数据。
- 子表同时校验父记录属于当前用户，不能只依赖客户端传入 `user_id`。
- 为员工、生效月份、工作日期、工资月份建立组合索引。
- 新增数据库函数 `confirm_payroll_period(period_id)`：验证无 `pending` 日期、工资标准完整、工资条齐全后确认。
- 新增 `unlock_payroll_period(period_id)`：仅当前数据所有者可调用，记录 `unlocked_at`。
- 新增触发器：工资期间为 `confirmed` 时，拒绝修改该月的 `attendance_days`、`attendance_segments` 和 `payroll_entries`。

### 3.8 迁移验证

执行 SQL 后检查：

- 旧 `employees` 与 `attendance_records` 数据仍存在。
- 新表为空但可由当前登录用户写入。
- 其他用户无法读取或修改当前用户数据。
- 已确认月份在数据库层无法直接修改。

## 4. 分任务实施

### 任务 1：建立测试基础和领域类型

修改文件：

- `package.json`
- `pnpm-lock.yaml`
- 新建 `vitest.config.ts`
- 新建 `types/employee.ts`
- 新建 `types/monthly-attendance.ts`
- 新建 `types/payroll.ts`
- 更新 `types/database.ts`

步骤：

1. 添加 Vitest、jsdom、Testing Library 和 user-event 开发依赖。
2. 增加 `test` 与 `test:watch` 脚本。
3. 定义工资类型、每日状态、工作时段、月度考勤、工资快照和工资条类型。
4. 按迁移后的数据库结构更新 `types/database.ts`。
5. 运行 `pnpm test`、`pnpm build`，确认基线通过。

完成条件：类型能够描述全部设计规则，且未在 UI 组件中重复声明领域类型。

### 任务 2：实现工时与工资纯函数

新建文件：

- `lib/attendance/time.ts`
- `lib/attendance/calculate-day.ts`
- `lib/attendance/validate-day.ts`
- `lib/attendance/month.ts`
- `lib/payroll/calculate-payroll.ts`
- `lib/payroll/round-yen.ts`
- `lib/attendance/__tests__/calculate-day.test.ts`
- `lib/attendance/__tests__/validate-day.test.ts`
- `lib/payroll/__tests__/calculate-payroll.test.ts`

先写失败测试，再实现：

- 单时段、多时段和 0 分钟休息。
- 结束早于开始、时段重叠、缺少时间和休息超额。
- 实际 8:08、计薪 8:00 或 8:15 的独立保存与汇总。
- 休息日、缺勤和未填写均不产生工时。
- 小时工按月计薪分钟与时薪计算。
- 正式员工未超过和超过规定工时的计算。
- 缺勤扣款和应发工资不得为负。
- 月度金额在最终汇总时四舍五入到 1 日元。

完成条件：所有工资计算均由纯函数完成，页面不自行拼接公式。

### 任务 3：数据库迁移、RLS 与数据访问层

新建或修改文件：

- 新建 `supabase/migrations/20260720_attendance_payroll.sql`
- 更新 `supabase/schema.sql`
- 新建 `lib/repositories/employees.ts`
- 新建 `lib/repositories/compensation-rates.ts`
- 新建 `lib/repositories/monthly-attendance.ts`
- 新建 `lib/repositories/payroll.ts`

步骤：

1. 实现第 3 节所有表、约束、索引、RLS、确认函数和锁定触发器。
2. 仓储函数统一先验证当前用户，返回明确的成功或错误结果。
3. 员工仓储支持新增、列表、停用和重新启用，不提供物理删除入口。
4. 工资标准仓储支持按月份读取当月有效记录和插入新生效记录。
5. 月度考勤仓储一次读取员工整月日记录与工作时段，并在保存时使用 upsert，避免“先删后写”造成数据丢失。
6. 工资仓储支持草稿生成、缺勤扣款保存、确认和解锁。

完成条件：数据访问逻辑不依赖 React，失败时不会删除已存在数据。

### 任务 4：员工新增、停用与工资标准页面

修改或新建文件：

- 重构 `components/employees/employees-panel.tsx`
- 新建 `components/employees/employee-form.tsx`
- 新建 `components/employees/compensation-form.tsx`
- 新建 `components/employees/compensation-history.tsx`
- 新建 `hooks/use-employees.ts`
- 新建 `hooks/use-compensation-rates.ts`
- 按需要补充 `components/ui/` 中的对话框、标签和错误提示组件

功能步骤：

1. 员工列表改为读取 `employees` 表，不再从考勤记录反向聚合员工。
2. 启用“新增员工”按钮。
3. 新增表单填写员工编号、姓名、工资类型和首个工资标准。
4. 小时工只显示时薪；正式员工显示固定月薪、月度规定工时和加班时薪。
5. 员工详情显示工资标准历史，并允许添加新的生效月份记录。
6. 停用员工前显示说明：未来月份不再进入录入名单，历史数据保留。
7. 页面所有标签采用中文主文字、日文辅助文字。

组件测试：

- 切换工资类型时正确显示字段。
- 缺少必填字段或金额为负时阻止保存。
- 新增成功后列表刷新。
- 停用后历史工资标准仍可查看。

完成条件：老板无需上传 CSV 即可建立员工和工资标准。

### 任务 5：逐人月度考勤录入

修改或新建文件：

- 将现有 `app/attendance/page.tsx` 移至 `app/attendance/imported/page.tsx`
- 新建主要 `app/attendance/page.tsx`
- 新建 `components/attendance-entry/monthly-attendance-panel.tsx`
- 新建 `components/attendance-entry/employee-progress-list.tsx`
- 新建 `components/attendance-entry/monthly-grid.tsx`
- 新建 `components/attendance-entry/day-row.tsx`
- 新建 `components/attendance-entry/time-segment-fields.tsx`
- 新建 `hooks/use-monthly-attendance.ts`

功能步骤：

1. 实现已确认的布局：左侧员工进度、右侧整月表格。
2. 月份默认当前月，可切换历史月份。
3. 每天支持未填写、出勤、休息日和缺勤。
4. 出勤默认一组上下班，可增加或删除额外时段。
5. 每天填写实际休息分钟、手写补录和备注。
6. 实时显示自动实际净工时。
7. 计薪工时默认跟随实际值；老板手改后标记为人工调整，不再被普通时间编辑静默覆盖。
8. 保存前显示日期级错误，禁止重叠、反向时间和休息超额。
9. 左侧显示未开始、录入中、已完成和已确认。
10. 切换员工或月份前处理未保存修改，不能静默丢失。
11. 已确认月份以只读方式显示，并提供进入工资页面的解锁入口。

完成条件：老板可以完整录入一个员工一个自然月，并顺畅切换约 10 名员工。

### 任务 6：月度工资计算、确认与锁定

新建文件：

- `app/payroll/page.tsx`
- `components/payroll/monthly-payroll-panel.tsx`
- `components/payroll/payroll-table.tsx`
- `components/payroll/confirm-payroll-dialog.tsx`
- `hooks/use-payroll-period.ts`

步骤：

1. 根据所选月份读取启用员工、考勤和当月工资标准。
2. 使用纯函数生成工资草稿和工资标准快照。
3. 小时工显示计薪工时、时薪和应发工资。
4. 正式员工显示固定月薪、规定工时、加班工时、加班时薪、加班费和应发工资。
5. 正式员工提供缺勤扣款金额与备注输入；未明确填写时不能确认。
6. 页面列出阻止确认的问题：未填写日期、无工资标准、无效考勤或工资草稿缺失。
7. 确认操作调用数据库函数并锁定整月。
8. 解锁操作要求二次确认，成功后返回草稿状态并记录时间。
9. 确认后重新读取数据库快照，避免只依赖客户端状态显示成功。

测试：

- 调薪后的未来月份使用新标准，历史确认月份保持旧快照。
- 确认月份不能修改考勤、时段和工资条。
- 解锁后可修改并重新确认。
- 10 名员工工资合计等于各工资条之和。

完成条件：月度工资可以安全地从草稿进入已确认状态，并且数据库层真正锁定。

### 任务 7：年度报表与 Excel 导出

新建文件：

- `app/reports/annual/page.tsx`
- `components/reports/annual-report-panel.tsx`
- `components/reports/annual-summary-table.tsx`
- `lib/payroll/annual-report.ts`
- `lib/payroll/export-annual-xlsx.ts`
- `lib/payroll/__tests__/annual-report.test.ts`
- `lib/payroll/__tests__/export-annual-xlsx.test.ts`

步骤：

1. 按年份查询全部员工，包括当年已停用员工。
2. 年度正式合计只纳入已确认月份。
3. 草稿或缺失月份在页面明确标记，不伪装为 0 元已完成工资。
4. 年度汇总表显示每人各月计薪工时、应发工资和全年合计。
5. Excel 生成“年度汇总”和“月度明细”两个工作表。
6. Excel 表头使用中日双语，时间显示为“小时:分钟”，金额显示整数日元。
7. 文件名包含年份，例如 `天天鲜果-2026年度工资汇总.xlsx`。
8. 导出测试读取生成的工作簿，核对工作表名称、行数和关键合计，不只测试 Blob 是否存在。

完成条件：页面、数据库查询和 Excel 三处的工时与工资合计一致。

### 任务 8：首页、导航与现有导入功能衔接

修改文件：

- `components/layout/sidebar.tsx`
- `components/dashboard/dashboard-content.tsx`
- `components/upload/csv-upload-panel.tsx`
- `lib/attendance-db.ts`
- `README.md`

步骤：

1. 导航加入考勤录入、导入记录、月度工资和年度报表。
2. 首页显示当月员工录入进度、未完成数量和工资确认状态。
3. 现有 CSV/Excel 上传继续保存原始导入记录。
4. 导入成功时按员工编号安全 upsert 员工主记录，不能覆盖已有工资标准或把停用员工自动启用。
5. 如把导入数据转换为新月度考勤，只转换单时段的 `clock_in`/`clock_out`，遇到缺失或冲突时保留为待处理，不自动确认。
6. 更新 README 的数据库迁移、员工添加、月度录入、工资确认和年度导出说明。

完成条件：新旧功能在导航和数据层边界清楚，原有导入流程不破坏手工录入工资数据。

### 任务 9：端到端验收与发布准备

测试数据至少包含：

- 约 10 名员工
- 小时工和正式员工
- 一整个月
- 休息为 0、休息日、缺勤、手写补录
- 一天多段工作
- 实际 8:08、计薪手改为 8:00 或 8:15
- 月中录入、月底确认
- 次月调薪
- 正式员工有加班和手填缺勤扣款

执行：

1. `pnpm test`
2. `pnpm lint`
3. `pnpm build`
4. 启动开发服务器，用真实浏览器完成新增员工到 Excel 导出的完整流程。
5. 在桌面宽度和手机宽度检查左侧员工列表、月度表格和中日双语标签。
6. 对比页面工资、数据库工资条和 Excel 合计。
7. 使用第二个测试账号验证 RLS 隔离。
8. 备份当前 Supabase 数据后再执行生产迁移。

发布门槛：

- 所有自动化测试、lint 和 build 通过。
- 无未处理的工资计算或锁定错误。
- 已确认月份不能通过页面或直接 Supabase 客户端修改。
- 年度 Excel 合计与已确认工资条完全一致。
- 老板确认“最终月度金额四舍五入到 1 日元”的规则可用于实际运营。

## 5. 推荐提交顺序

每个阶段独立提交，方便回退和审阅：

1. `test: add payroll calculation harness`
2. `feat: add attendance payroll schema`
3. `feat: add employee compensation management`
4. `feat: add monthly attendance entry`
5. `feat: add payroll confirmation and locking`
6. `feat: add annual payroll export`
7. `feat: integrate dashboard and imported attendance`
8. `docs: document payroll operations and verification`

## 6. 风险控制

- 数据迁移先备份，迁移只新增结构和字段，不删除旧表或旧记录。
- 草稿保存使用 upsert，不采用当前导入流程中的范围删除后重插方式。
- 工资公式集中在纯函数并通过固定样例测试，UI 不重复计算。
- 月度确认同时依赖应用校验和数据库锁定，避免只读按钮被绕过。
- 工资标准使用生效月份和确认快照，避免调薪后历史金额漂移。
- 年度报表只汇总已确认月份，避免草稿金额被误当作正式工资。

## 7. 实施完成定义

只有同时满足以下条件，才视为本轮功能完成：

- 设计文档中的全部验收标准通过。
- 数据库迁移可在备份后的测试项目重复执行。
- 自动化测试、lint 和生产构建通过。
- 老板可独立完成新增员工、整月录入、工资确认和年度 Excel 导出。
- 历史工资在调薪、停用员工和重新登录后仍保持一致。
- README 包含实际操作步骤、迁移方法和已知范围限制。
