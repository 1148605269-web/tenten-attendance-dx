# 员工手机打卡与每周排班实施计划

- 日期：2026-07-21
- 依据：[员工手机打卡与每周排班设计](../specs/2026-07-21-employee-punch-scheduling-design.md)
- 项目：Next.js 15、React 19、TypeScript、Supabase、Tailwind CSS、Vitest
- 目标分支：`codex/attendance-payroll`

## 实施原则

1. 保留现有纸卡手工录入、工资计算、月度锁定和年度报表。
2. 手机打卡保存为不可变原始事件，再生成现有 `attendance_days` 与 `attendance_segments`。
3. 员工端不直接拥有敏感表的任意写权限；涉及 IP、服务器时间和审核的写入必须经过服务器端受控入口。
4. 每个任务先写失败测试，再实现最小功能，运行针对性测试后提交。
5. 数据库变更先在本地或隔离环境验证，再应用到线上 Supabase；线上迁移前确认备份。
6. 第一版不依赖高频定时任务，不要求升级 Vercel 套餐。

## 完成标准

- 老板可拖拉排班、复制上一周并发布。
- 员工可通过邀请启用账号并安全登录。
- 员工只有在店内网络匹配时才能按服务器时间打卡。
- 实际工时、异常、补卡、计薪工时调整和工资形成完整闭环。
- RLS、月份锁定、幂等和审计要求通过测试。
- `pnpm test`、`pnpm lint`、`pnpm exec tsc --noEmit` 和 `pnpm build` 全部通过。
- Vercel 预览环境完成老板端与员工端全流程检查。

## 任务 1：建立纯业务类型、时间与状态机

### 文件

- 新建 `types/staff-attendance.ts`
- 新建 `lib/staff-attendance/time.ts`
- 新建 `lib/staff-attendance/punch-state.ts`
- 新建 `lib/staff-attendance/anomalies.ts`
- 新建 `lib/staff-attendance/reconcile-day.ts`
- 新建 `lib/staff-attendance/__tests__/punch-state.test.ts`
- 新建 `lib/staff-attendance/__tests__/anomalies.test.ts`
- 新建 `lib/staff-attendance/__tests__/reconcile-day.test.ts`

### 步骤

1. 定义排班、原始打卡、有效事件、休息配对、异常代码、计算状态和审核状态类型。
2. 写失败测试覆盖：
   - 上班、多个休息、下班的标准顺序。
   - 重复上班、无上班休息、无休息开始结束休息等拒绝情况。
   - 休息中直接下班允许保存，并返回 `missing_break_end`。
   - 无排班出勤允许保存，并返回 `unscheduled_work`。
   - 缺少上班、下班或休息结束时返回 `needs_review`，不猜测工时。
   - 精确等于迟到或早退容许边界不报警，超过一秒才报警。
   - 休息不足只报警，不额外扣除计划休息。
3. 实现日本时区业务日期、次日 04:00 漏卡判断和精确秒数到完整分钟的统一转换。
4. 实现无数据库依赖的日考勤重建函数，输出有效工作时段、实际休息、实际工时和异常。
5. 运行：

   ```powershell
   pnpm vitest run lib/staff-attendance/__tests__
   pnpm exec tsc --noEmit
   ```

6. 提交：`feat: add staff attendance domain rules`

## 任务 2：新增数据库结构、RLS 与月份锁定

### 文件

- 新建 `supabase/migrations/20260721_staff_punch_scheduling.sql`
- 修改 `types/database.ts`
- 修改 `supabase/schema.sql`
- 新建 `supabase/tests/staff_punch_scheduling_rls.sql`

### 数据结构

迁移增加：

- `attendance_settings`
- `staff_accounts`
- `staff_invites`
- `schedule_weeks`
- `schedule_shifts`
- `employee_schedule_reads`
- `punch_events`
- `correction_requests`
- `punch_event_adjustments`
- `payable_work_adjustments`

扩展 `attendance_days`：

- `attendance_source`
- `calculation_status`
- `review_status`
- `schedule_shift_id`
- `anomaly_codes`
- `actual_break_minutes`

### 步骤

1. 为每张新表加入所有者 `user_id`、必要外键、唯一约束、索引、时间戳和 `updated_at` 触发器。
2. 对邀请令牌、店铺入口识别码和打卡请求 ID 建立唯一约束。
3. 对 `punch_events` 禁止普通更新和删除，只允许受控追加。
4. 增加 RLS：
   - 老板仅管理 `user_id = auth.uid()` 的店铺数据。
   - 员工只读取绑定到自己的已发布排班、打卡、异常和补卡。
   - 员工不能读取工资、其他员工、店铺安全设置和未发布排班。
5. 增加事务函数：
   - 发布整周排班并校验预期修订号。
   - 服务器受控写入幂等打卡事件。
   - 批准或拒绝补卡并记录最终采用时间。
6. 扩展现有月份锁定触发器，使已确认月份同时锁住原始打卡、修正和计薪工时调整。
7. 编写 SQL 权限测试，分别模拟老板、员工 A、员工 B 和匿名用户。
8. 本地验证迁移、回滚和重新应用；不得直接在生产数据库试错。
9. 重新生成或手工同步 `types/database.ts`。
10. 运行：

   ```powershell
   pnpm exec tsc --noEmit
   pnpm test
   ```

11. 提交：`feat: add staff scheduling and punch schema`

## 任务 3：实现员工邀请、启用和 PIN 登录

### 文件

- 修改 `.env.example`
- 修改 `package.json`
- 修改 `pnpm-lock.yaml`
- 新建 `lib/supabase/admin.ts`
- 新建 `lib/staff-auth/config.ts`
- 新建 `lib/staff-auth/identity.ts`
- 新建 `lib/staff-auth/invites.ts`
- 新建 `lib/staff-auth/login-lock.ts`
- 新建 `lib/staff-auth/__tests__/identity.test.ts`
- 新建 `lib/staff-auth/__tests__/invites.test.ts`
- 新建 `lib/staff-auth/__tests__/login-lock.test.ts`
- 新建 `app/api/owner/staff-invites/route.ts`
- 新建 `app/api/staff/activate/route.ts`
- 新建 `app/api/staff/login/route.ts`
- 新建 `app/api/staff/logout/route.ts`
- 新建 `components/employees/staff-access-panel.tsx`
- 修改 `components/employees/employees-panel.tsx`
- 修改 `middleware.ts`

### 环境变量

- `SUPABASE_SERVICE_ROLE_KEY`：仅服务器使用。
- `STAFF_LOGIN_PEPPER`：至少 32 字节随机值，用于生成不可猜测的内部登录别名。
- `NEXT_PUBLIC_APP_URL`：生成员工邀请链接。

### 步骤

1. 增加 QR 生成依赖；QR 只编码一次性启用链接，不包含 PIN。
2. 建立服务器专用 Supabase Admin 客户端，模块加载时拒绝错误的 `NEXT_PUBLIC_` 配置。
3. 写失败测试覆盖：随机邀请令牌、数据库只存哈希、24 小时过期、一次使用、内部登录别名不可由员工编号直接猜出。
4. 写登录锁测试：第 5 次失败锁定 15 分钟、锁定期间拒绝、成功后清零。
5. 老板邀请接口必须验证老板身份和员工归属，再生成邀请。
6. 启用接口验证令牌后创建或更新员工 Supabase Auth 用户，设置 6 位数字 PIN，并原子标记邀请已使用。
7. 登录接口根据店铺入口识别码与员工编号查找内部别名，通过 Supabase Auth 登录并设置安全 Cookie；响应和日志不返回内部别名、PIN 或服务密钥。
8. 员工停用时同步阻断员工端访问，并使重新邀请可重设 PIN。
9. 在员工管理页增加“生成二维码、重设 PIN、停用员工端”的入口和状态。
10. `middleware.ts` 增加 `/schedule`、`/payroll`、`/reports` 的老板保护，并区分老板端和员工端路由。
11. 运行针对性测试、类型检查和登录组件测试。
12. 提交：`feat: add secure staff invitation and login`

## 任务 4：实现老板每周时间轴排班

### 文件

- 新建 `types/schedule.ts`
- 新建 `lib/scheduling/time-axis.ts`
- 新建 `lib/scheduling/__tests__/time-axis.test.ts`
- 新建 `lib/repositories/schedules.ts`
- 新建 `app/schedule/page.tsx`
- 新建 `components/schedule/weekly-schedule-panel.tsx`
- 新建 `components/schedule/day-tabs.tsx`
- 新建 `components/schedule/time-axis.tsx`
- 新建 `components/schedule/shift-bar.tsx`
- 新建 `components/schedule/publish-controls.tsx`
- 新建 `components/schedule/__tests__/shift-bar.test.tsx`
- 修改 `components/layout/sidebar.tsx`

### 步骤

1. 写时间轴纯函数测试：像素与分钟互转、15 分钟吸附、拖动边界、拉伸最小班次长度和同日结束校验。
2. 实现周一至周日日期工具、复制上一周和草稿数据映射。
3. 建立排班 repository，区分草稿与最新已发布修订。
4. 实现固定宽度老板页面：
   - 左侧员工姓名 `sticky`、横向、不换行。
   - 右侧时间刻度和彩色班次长方形。
   - 指针拖动整段、左右把手拉伸、键盘可调整。
   - 计划休息、复制班次和休息日。
5. 页面变窄或浏览器缩放时保持最小画布宽度并允许横向滚动。
6. 发布时传入预期修订号；发生并发修改时提示刷新，不覆盖他人修改。
7. 发布整周必须一次成功或全部回滚。
8. 运行组件测试、类型检查，并在桌面浏览器实际拖动验证。
9. 提交：`feat: add draggable weekly schedule editor`

## 任务 5：实现水果主题员工端与排班查看

### 文件

- 新建 `app/staff/layout.tsx`
- 新建 `app/staff/[storeCode]/page.tsx`
- 新建 `app/staff/[storeCode]/activate/page.tsx`
- 新建 `app/staff/[storeCode]/schedule/page.tsx`
- 新建 `components/staff/staff-shell.tsx`
- 新建 `components/staff/staff-login-form.tsx`
- 新建 `components/staff/staff-bottom-nav.tsx`
- 新建 `components/staff/today-shift-card.tsx`
- 新建 `components/staff/fruit-illustrations.tsx`
- 新建 `components/staff/__tests__/staff-login-form.test.tsx`
- 新建 `components/staff/__tests__/staff-schedule.test.tsx`
- 新建 `lib/repositories/staff-schedule.ts`
- 修改 `app/globals.css`
- 修改 `tailwind.config.ts`

### 步骤

1. 实现已确认的 B 风格：奶油白背景、橙色主要按钮、橙子/梨/葡萄/草莓 SVG 装饰。
2. 装饰 SVG 标记为无障碍隐藏；状态同时使用文字、图标和颜色。
3. 实现中文主标签与较小日文辅助标签。
4. 登录后只加载当前员工的当前周已发布排班；未发布或其他员工排班不可见。
5. 保存员工最后阅读的排班修订号，未读时显示红点，查看后清除。
6. 适配 360、390、430 像素宽度；首屏展示网络状态、当前时间、今日排班和主要操作区。
7. 运行组件测试、无障碍查询测试和手机尺寸浏览器检查。
8. 提交：`feat: add fruit themed staff portal`

## 任务 6：实现店内网络校验和手机打卡

### 文件

- 新建 `lib/network/client-ip.ts`
- 新建 `lib/network/__tests__/client-ip.test.ts`
- 新建 `lib/staff-attendance/punch-service.ts`
- 新建 `lib/staff-attendance/__tests__/punch-service.test.ts`
- 新建 `app/api/owner/attendance-network/route.ts`
- 新建 `app/api/staff/punch/route.ts`
- 新建 `lib/repositories/staff-punch.ts`
- 新建 `components/staff/punch-panel.tsx`
- 新建 `components/staff/__tests__/punch-panel.test.tsx`
- 修改 `app/settings/page.tsx`
- 新建 `components/settings/attendance-settings-panel.tsx`

### 步骤

1. 写 IP 工具测试：可信 Vercel 转发头、IPv4、IPv6、端口剥离、非法值和不得信任请求正文中的 IP。
2. 老板设置接口从服务器请求捕获当前 IP；客户端只能请求“保存服务器看到的当前网络”。
3. 员工打卡接口执行：
   - 验证员工 Auth 与启用状态。
   - 验证月份未锁定。
   - 验证店铺已配置 IP 且当前来源匹配。
   - 从数据库读取当日有效状态并检查动作顺序。
   - 使用服务器 `now()` 和唯一请求 ID 写入原始事件。
   - 调用任务 1 的重建逻辑更新当日有效考勤。
4. 服务端写入使用明确的员工绑定和店铺所有者，不采用浏览器传来的员工 ID、店铺 ID、IP 或时间。
5. 重复请求 ID 返回原成功结果，不新增记录。
6. 前端只突出当前允许的下一步；休息中仍允许下班。
7. 成功后显示服务器记录时间；失败时不做乐观成功展示，并允许安全重试。
8. 运行单元、接口服务和组件测试，再用店内/非店内 IP 测试夹具验证。
9. 提交：`feat: add wifi restricted staff punching`

## 任务 7：实现异常重算、老板异常页和规则设置

### 文件

- 新建 `lib/staff-attendance/reconciliation-service.ts`
- 新建 `lib/staff-attendance/__tests__/reconciliation-service.test.ts`
- 新建 `lib/repositories/attendance-settings.ts`
- 新建 `lib/repositories/attendance-anomalies.ts`
- 新建 `app/attendance/anomalies/page.tsx`
- 新建 `components/attendance-anomalies/anomalies-panel.tsx`
- 修改 `components/settings/attendance-settings-panel.tsx`
- 修改 `types/monthly-attendance.ts`

### 步骤

1. 保存并读取独立的迟到容许分钟与早退容许分钟，默认各 5，可设为 0。
2. 重算服务使用最新已发布排班、有效打卡与当前未确认规则生成异常。
3. 对已确认月份不重算；老板主动解除确认后才可按当前规则重新评估。
4. 次日 04:00 后惰性标记漏卡：打开异常页、读取员工当天状态、计算工资或确认月份时触发。
5. 异常页按员工、日期和类型筛选，清楚显示排班、原始打卡、实际休息、实际工时和待处理原因。
6. 正常记录支持批量标记已审核；异常和不可计算记录必须逐条处理。
7. 运行边界测试、月份锁定测试和异常列表组件测试。
8. 提交：`feat: add attendance anomaly review`

## 任务 8：实现员工补卡与老板审核

### 文件

- 新建 `lib/staff-attendance/correction-service.ts`
- 新建 `lib/staff-attendance/__tests__/correction-service.test.ts`
- 新建 `app/staff/[storeCode]/corrections/page.tsx`
- 新建 `components/staff/correction-request-form.tsx`
- 新建 `components/staff/correction-history.tsx`
- 新建 `app/api/staff/corrections/route.ts`
- 新建 `app/attendance/corrections/page.tsx`
- 新建 `components/attendance-corrections/correction-review-panel.tsx`
- 新建 `app/api/owner/corrections/[requestId]/route.ts`
- 新建 `lib/repositories/corrections.ts`

### 步骤

1. 写服务测试：新增漏卡、修正已有事件、拒绝、老板修改申请时间后批准、月份锁定拒绝。
2. 员工提交日期、事件类型、申请时间、原因和可选目标事件；员工只能读取自己的申请。
3. 老板审核页同时显示排班、不可变原始事件、员工申请时间和当前有效时间线。
4. 老板可填写最终采用时间和审核备注。
5. 批准接口在单个事务中写入 `punch_event_adjustments`、更新申请、重建有效考勤和异常。
6. 拒绝只更新申请状态和理由，不改变有效考勤。
7. 老板直接手工修正使用同一调整结构并强制填写原因。
8. 验证审计记录完整保留原始时间、申请时间、最终采用时间、审核人和审核时间。
9. 提交：`feat: add staff correction approval flow`

## 任务 9：接入计薪工时审核和现有工资流程

### 文件

- 修改 `types/monthly-attendance.ts`
- 修改 `types/database.ts`
- 修改 `lib/repositories/monthly-attendance.ts`
- 修改 `components/attendance-entry/monthly-attendance-panel.tsx`
- 新建 `components/attendance-entry/payable-adjustment-history.tsx`
- 新建 `lib/repositories/payable-adjustments.ts`
- 修改 `lib/repositories/payroll.ts`
- 修改 `lib/payroll/calculate-payroll.ts`
- 修改 `lib/payroll/__tests__/calculate-payroll.test.ts`
- 新建 `lib/staff-attendance/__tests__/payable-review.test.ts`

### 步骤

1. 让现有月度考勤页显示来源、排班、异常、计算状态和审核状态，但保留现有手工编辑能力。
2. 手机打卡生成的实际工时只读；老板修改的是独立计薪工时。
3. 保存每次计薪工时修改前后分钟、备注、老板和时间，并提供历史查看。
4. 提供相邻 15 分钟的向下/向上快捷建议，但不自动修改。
5. 正常且可计算日期允许批量“按实际确认”；异常或待处理日期只能逐条确认。
6. 月工资确认前检查：不存在 `needs_review`、异常均已处理、计薪工时均已确认。
7. 保持现有小时工、正式员工、固定加班时薪、缺勤扣款和日元舍入公式不变。
8. 增加回归测试，证明旧手工录入和已有工资测试结果不变。
9. 提交：`feat: integrate staff punches with payroll review`

## 任务 10：全流程验证、文档和 Vercel 预览发布

### 文件

- 修改 `package.json`
- 修改 `README.md`
- 修改 `docs/user-guides/天天鲜果勤怠系统_简明使用说明.docx`
- 新建 `docs/testing/staff-punch-acceptance-checklist.md`
- 按需要新增 `e2e/staff-punch-flow.spec.ts`

### 步骤

1. 增加浏览器全流程测试或可重复自动化脚本：
   - 老板生成邀请。
   - 员工设置 PIN 并登录。
   - 老板发布排班。
   - 员工正常打卡和多次休息。
   - 无排班替班。
   - 漏卡申请与老板修改时间后批准。
   - 老板调整计薪工时并生成工资。
2. 运行完整验证：

   ```powershell
   pnpm test
   pnpm lint
   pnpm exec tsc --noEmit
   pnpm build
   ```

3. 进行数据库安全检查：匿名访问、跨员工读取、跨店铺读取、原始事件修改、确认月份写入全部必须失败。
4. 用 360、390、430 像素手机视口检查员工端；用固定桌面宽度检查排班拖拉、姓名横向固定和横向滚动。
5. 更新中文为主、保留日文按钮名称的图文使用说明，加入员工启用、打卡、补卡、排班和网络更新步骤。
6. 确认线上 Supabase 已备份，再应用迁移和 RLS。
7. 在 Vercel 配置服务器密钥；确认 `service_role` 没有 `NEXT_PUBLIC_` 前缀且不会出现在构建产物。
8. 部署 Vercel 预览版本并完成真实浏览器冒烟测试，再把预览链接交给老板查看。
9. 先启用少量员工，与纸卡并行核对；稳定后启用全部员工。
10. 提交：`docs: add staff attendance rollout guide`

## 实施时的提交顺序

1. `feat: add staff attendance domain rules`
2. `feat: add staff scheduling and punch schema`
3. `feat: add secure staff invitation and login`
4. `feat: add draggable weekly schedule editor`
5. `feat: add fruit themed staff portal`
6. `feat: add wifi restricted staff punching`
7. `feat: add attendance anomaly review`
8. `feat: add staff correction approval flow`
9. `feat: integrate staff punches with payroll review`
10. `docs: add staff attendance rollout guide`

每个提交完成后都必须保持测试、类型检查和构建处于可恢复状态。若数据库迁移或认证基础未通过，不继续开发依赖它的页面。
