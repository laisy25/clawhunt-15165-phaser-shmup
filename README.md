# PRISM BARRAGE — 专家级弹幕射击题包（Phaser 3.90 + Vite）

一件完整的「游戏开发题」交付：**原始需求 + 起始工程 + 参考成品 + 可复现环境 + 可执行验收 + Agent 试玩 rubric + 来源与授权说明**。题目要求用 Phaser 3.90.0 + Vite 8 实现一款专家级纵向弹幕射击游戏，只含一个关卡（含三阶段 Boss）。

题面 `task/TASK.md` 为本题自撰的原始需求，未复制客户或平台内部原文；仓库内所有代码、画面与文档均为本单原创，无第三方素材、真实数据或凭证。许可证见 `LICENSE`，对客户及 AI 训练/评测用途的显式授权见 `docs/RIGHTS.md`。

![标题界面](docs/screenshots/01-title.png)
![游戏画面](docs/screenshots/02-gameplay.png)
![Boss 阶段](docs/screenshots/04-boss.png)
![通关结算](docs/screenshots/05-clear.png)

## 快速开始

环境（本机实测）：Windows 11、Node v24.14.0、npm 11.9.0、Google Chrome 159.0.8154.113（无头）；Node 需 ≥ 20.19，Vite 8 要求。Linux/macOS 需自备 Chromium 并用 `CHROME_PATH` 指定。

```bash
git clone https://github.com/laisy25/clawhunt-15165.git
cd clawhunt-15165

npm ci                 # 根依赖：playwright-core（仅验收用）
npm run verify         # 核心测试 → starter 契约 → 整关冒烟 → 构建 → 浏览器 E2E
```

> 首次运行需访问 npm registry（`npm ci`，以及 `verify` 自动为 `reference/` 执行 `npm ci`）；装好后可离线运行。浏览器验收需要本机有 Chrome 或 Edge，也可 `CHROME_PATH=/path/to/chrome npm run verify`。

只试玩参考成品：

```bash
npm --prefix reference ci
npm --prefix reference run dev        # http://localhost:5173
# 或：npm --prefix reference run build && npm --prefix reference run preview
```

操作：`WASD`/方向键移动；`Shift` 低速（显示判定点）；`Z`/空格射击；`X` 炸弹；`P` 暂停；`Enter` 开始；`R` 结算后重开。`?seed=N` 指定种子；`?debug=1` 才开放验收用快进钩子 `window.__SHMUP_DEBUG__.runFor(seconds)`（默认不存在）。

## 内容

| 路径 | 内容 |
| --- | --- |
| `task/TASK.md` | 原始需求与验收口径：环境、模块/状态契约、R1–R12 功能需求、数值、事件、固定步进顺序、边界与禁止项 |
| `starter/` | 起始工程：给定 `constants.js`、`rng.js`、`ENEMY_KINDS`、`STAGE_TIMELINE`、初始状态与占位场景；`patterns.js`/核心/场景为 TODO；含 3 项契约自检 |
| `reference/` | 参考成品：完整核心 + Phaser 场景 + 钩子；`npm run dev/build/preview`；约 1050 行核心与场景 |
| `acceptance/` | 可执行验收：34 项无头核心测试、2 项无头浏览器 E2E、整关冒烟、一键 runner；`README.md` 给出逐条需求对照 |
| `playtest/PLAYTEST.md` | Agent 试玩方案、操作步骤、记录格式、100 分 rubric（通过线 70） |
| `docs/` | 环境、验证记录、来源与授权、依赖许可、设计改版记录、AI 开发轨迹、试玩反馈、权利声明 |
| `docs/screenshots/` | 标题、游戏、失败、Boss、通关 5 张实测截图 |
| `package.json` | 根编排：`npm test`、`npm run build`、`npm run smoke`、`npm run verify` |

## 验收结果（参考成品，2026-12-29 实测）

| 检查 | 结果 |
| --- | --- |
| `acceptance/tests/core.test.mjs` | **34/34 通过**（约 0.2s）：常量/数据契约、mulberry32 参考值、ring/fan/wall/spiral 及边界、移动/低速/边界、射击节奏与 2/3 级火力、三类敌机行为、Boss 三阶段与清弹、三阶段弹幕数量/速度/缺口、连击与计分、擦弹/受击/炸弹/无敌、时间线、1800 弹幕上限、状态 JSON 往返、同种子 900 tick 逐字节一致、整关 clear |
| `starter/tests/contract.test.mjs` | **3/3 通过**（starter 只给契约，不作为成品验收） |
| 整关冒烟 `acceptance/tools/full-run-smoke.mjs` | `result=clear`，162.117s、9727 tick、51 kills、Boss 阶段 1/2/3 均到达、峰值敌弹 206、核心耗时约 53ms |
| 构建 `npm --prefix reference run build` | 成功（Vite 8.4.6；Phaser 整包约 1.21MB JS，gzip 约 325KB） |
| 浏览器 E2E `acceptance/tests/e2e.test.mjs` | **2/2 通过**（无头 Chrome 159，约 21s）：① 正常模式：Enter 开局、Z 射击、方向键移动、0.85s 后位移与子弹断言、2s 时间线刷怪、P 暂停冻结/恢复、X 炸弹、不操作自然 GAME OVER、R 重开；② `?debug=1`：`runFor(116)` 到 Boss 阶段 1、`runFor(80)` 到 `STAGE CLEAR` 覆盖层、R 重开。全程无 console/page error |
| 一键 `npm run verify` | 以上全部通过，退出码 0 |

更细的测试清单、每一步的预期与实测见 `docs/VERIFICATION.md`；逐条需求↔检查对照见 `acceptance/README.md`；`task/TASK.md` 是契约来源。

## 专家级设计

- **小判定**：真实命中半径 3.5px，擦弹半径 22px；显式擦弹奖励（+10/发，60/160 次升火力），迫使玩家在高压弹幕中选择贴近而非只求安全。
- **资源**：3 残机、3 炸弹；受击后 2.2s 无敌并清除 170px 内弹幕；炸弹上升沿触发、清全场并获得 2.2s 无敌。
- **弹幕层次**：dart 自机狙 3 向扇形；turret 14 发旋转环弹、驻场 9s；weaver 正弦移动 + 2 臂螺旋（0.3s 间隔）。Boss 三阶段：3 臂螺旋 + 5 向扇形 → 2 臂螺旋 + 32 发带缺口墙弹 + 3 向长枪 → 24 发环弹 + 4 臂螺旋 + 7 向扇形；转阶段清屏。
- **节奏**：15 条时间线、Boss 112s 入场，整关约 2 分 42 秒（冒烟实测）；峰值 200+ 敌弹、上限 1800。
- **可判定**：固定 60Hz、可种子复现、状态 JSON 可序列化、核心与渲染分离；因此难度与行为可被自动测试固定下来，而不是只有肉眼可感。

## 作为题目使用

- **让 Agent 做题**：把 `starter/` 作为工作目录，`task/TASK.md` 作为任务说明；完成后在仓库根运行 `node acceptance/runner.mjs --target <你的 starter 路径>`，再按 `playtest/PLAYTEST.md` 评分。
- **验收参考**：`npm ci && npm run verify` 即复现参考成品的全部自动验收。
- **约束**：必须保留 Phaser 3.90.0 + Vite 8、给定常量/数据与导出契约；不得改验收测试来绕过；不要求音频/移动端/多关卡。
- **跳过`?debug=1`** 时没有测试快进钩子；它只用于 E2E 到达 Boss/通关，不能作为难度证明。

## 范围、假设与限制

- 只交付 **1 道题 / 1 个关卡**（三阶段 Boss）；不含多关卡、多难度、题库批量、多引擎移植。
- **无音频**：不被题目要求，未实现（原型阶段与最终交付一致）；画面为程序化绘制，无位图/字体/音频素材。
- **平台已验证**：Windows 11 + Node 24.14 + Chrome 159（无头）；未验证 Firefox/Safari、移动端、Linux/macOS 实机；Linux/macOS 需可用 Chromium 与 `CHROME_PATH`。
- **难度标定**来自自动化：整关冒烟（无敌跟踪机器人）显示 clear 可达、三阶段约 2 分 42 秒；没有真人专家通关记录，后者属于主观难度验收，已写入 `docs/PLAYTEST.md` 的待验证项。
- **60fps** 是目标而非跨机保证；本机 206 发峰值未观察到卡顿，未在低端机/其他浏览器测量。
- 没有任何外部服务、后端、账号系统或运行时联网。

## 来源与许可

- 代码、文档、截图均为本单原创（2026-12-26 起，2026-12-29 完成题包），未复制第三方代码/素材或客户内部原文。`task/TASK.md` 为自撰题面。
- 根 `LICENSE`：MIT（使用、复制、修改、合并、发布、分发、再许可、销售均可，保留版权与许可声明）。
- `docs/RIGHTS.md`：对委托客户的永久、全球、免费、可再许可授权，覆盖使用、修改、再分发，以及 AI 模型训练、微调、评测与基准测试。
- 直接依赖：`phaser@3.90.0`（MIT）、`vite@8.4.6`（MIT）、`playwright-core@1.66.1`（Apache-2.0，仅验收）；版本锁定在各自的 `package-lock.json`。详见 `docs/THIRD_PARTY.md`。
- 无真实生产数据、凭证、个人隐私或未授权第三方内容；种子、分数、截图均为合成/自身产出。

## 文档索引

- `docs/ENVIRONMENT.md` — 版本、安装、运行、验收、浏览器与跨平台说明
- `docs/VERIFICATION.md` — 最终版本的命令输出、测试结果与限制
- `docs/PROVENANCE.md` — 文件/素材/依赖来源与制作过程
- `docs/THIRD_PARTY.md` — 第三方依赖与许可证
- `docs/RIGHTS.md` — 权利与授权声明（含 AI 训练/评测）
- `docs/DESIGN_LOG.md` — 设计改版记录
- `docs/AI_DEVLOG.md` — AI 开发轨迹（含失败与修复）
- `docs/PLAYTEST.md` — 自动化试玩记录与反馈
- `acceptance/README.md` — 验收运行方法与需求对照
- `playtest/PLAYTEST.md` — Agent 试玩方案与 rubric
- `task/TASK.md` — 原始需求
