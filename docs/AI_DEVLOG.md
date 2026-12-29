# AI 开发轨迹（AI Devlog）

本文件记录本题包从原型到最终交付的真实过程：关键决定、失败与修复、验证证据。未包含凭据、令牌或客户内部信息。所有命令在本机执行，日期为北京时间。

## 2026-12-26（投标阶段：垂直切片）

1. **需求判断**：客户要一道完整的 Phaser 弹幕射击题（专家难度），含原始需求、起始工程/素材、运行环境、参考成品，以及优先同时给可执行测试与 Agent 试玩方案。判断与既有团队作品库无直接可复用游戏题；按“本次制作”给可验证样例。决定构建一个可运行原型来证明技术路线，而非只写方案。
2. **环境核实**：Node v24.14.0、npm 11.9.0、Chrome 159.0.8154.113 可用；npm registry 可访问；Phaser 3.90.0、Vite 8.4.6、playwright-core 1.66.1 可安装。使用 `npm install` 生成 lockfile。
3. **架构**：核心与场景分离；固定 1/60 步进；mulberry32 状态化 RNG；纯函数弹型；状态 JSON 可序列化；全部画面用 Graphics 绘制。
4. **实现**：`constants.js`、`rng.js`、`patterns.js`、`game-core.js`、`GameScene.js`、`main.js`；自机/射击/擦弹/受击/炸弹/三类敌机/三阶段 Boss/时间线/连击/结算层。
5. **测试**：15 项核心测试 + 1 项无头 Chrome E2E + 整关冒烟。
6. **失败与修复**：
   - wall 测试最初期望 16 发，实际 18 发：手算漏掉了间距中心点（spacing 48，只有 456/504 落在 100px 缺口内）；修正期望为 18，并保留“缺口外”断言。
   - 首波在 120 步（应为 2.0s）未刷出：浮点累加 `119/60` 附近略小于 2；在时间线判定加 `1e-9` 容差，并加“119 步无敌人、第 120 步刷出”的测试。
   - E2E 报 `time is not defined`：`draw(delta)` 里用了未定义的 `time`；改为 `this.time.now`（Phaser 时钟）。
   - 击杀后敌人列表残留一帧：`updateEnemies` 先清理、`updatePlayerBullets` 后击杀；在玩家子弹阶段后再过滤一次 `enemies`，保证击杀帧即移除。
   - 3 级火力测试误写 6 发：实现为 2 基础 + 1 中心 + 2 侧 = 5 发，修正测试期望并明确规格。
   - Boss 测试弹幕数不是 8：Boss 初始 `spiralTimer/fanTimer` 未到点；测试显式置 0 后触发 3 发旋臂 + 5 发扇形。
   - 首次 E2E：favicon 404 与上一项 `time` 异常同时存在；加 `<link rel="icon" href="data:,">` 消除 404，再重跑 E2E 通过。
   - 标题截图发现副标题与主标题重叠：把主标题上移、操作说明整体下移并调整底部提示。
   - 截图发现敌弹与玩家子弹区分度不足：敌弹加外发光并增大**显示**半径 1.2px（判定半径不变），重新截图确认。
7. **冒烟**：整关 `clear` 162.117s、9727 tick、峰值 206 发、核心 53ms；发布原型仓库（公共）。

## 2026-12-29（中标后：题包化与交付）

1. **仓库整理**：将原型拆到 `reference/`；新建 `starter/`（给定 constants/rng/数据/初始状态，patterns 与核心留 TODO）；`acceptance/` 作为可执行验收；新增 `task/`、`playtest/`、`docs/`。
2. **验收改为可指目标**：`acceptance/tests/target.mjs` 通过 `SHUMUP_TARGET` 加载目标核心；`acceptance/runner.mjs` 支持 `--target starter`，一键跑核心、starter 契约、冒烟、构建、E2E；`acceptance/tools/bootstrap.mjs` 为工具复用解析。
3. **测试扩容**：核心 15 → 34 项。新增常量/数据契约、弹型边界、2/3 级火力、敌机行为与离场、连击与衰减、受击清弹范围、零炸弹、Boss 阈值边界、阶段弹幕、缺口与种子差异、出界清理、JSON 往返、整关 clear。
4. **浏览器钩子**：新增 `window.__SHMUP__.getOverlay()`，避免 E2E 直接读场景内部字段；新增 `?debug=1` 的 `window.__SHMUP_DEBUG__.runFor(seconds)`（真实核心 + 跟踪机器人，每步无敌），用于在浏览器中验证 Boss/通关/覆盖层与重开；非 debug 页面不暴露。
5. **E2E 扩展为 2 项**：
   - 正常模式：初始状态 → Enter → Z 射击 + 右移 → 2s 刷怪 → P 暂停冻结/恢复 → X 炸弹 → 停止操作等待自然 GAME OVER → R 重开。断言全部通过。
   - debug 模式：`runFor(116)` 到达 Boss 阶段 1 并截图 → `runFor(80)` 到 `STAGE CLEAR`、断言覆盖层标题 → R 重开。
6. **失败与修复**：
   - 连击测试断言 `comboTimer === 2.5`，实际为 2.4833（击杀当步末尾会减一次 dt）；改为 `2.5 - 1/60`，并保留 151 步后归零的验证。
   - Boss 击杀测试的玩家子弹放在 Boss 旧坐标，Boss 当步移动后未命中；按 Boss 移动公式预测下一步坐标后命中，测试通过。
   - starter `patterns.js` 误留未使用的 `FIELD` 导入/再导出；清理。
   - 曾计划让 E2E 读取场景对象文本；改为新增公开 `getOverlay()` 契约，减少候选实现与测试的内部耦合。
   - 300s 静置 + 无敌（不击杀 Boss）用于长时稳定检查：18,000 tick 无异常，峰值 172，耗时 55.4ms；未出现弹幕无限增长或崩溃。
7. **文档**：README、TASK、acceptance README、PLAYTEST、ENVIRONMENT、VERIFICATION、PROVENANCE、THIRD_PARTY、RIGHTS、DESIGN_LOG、本文件；明确限制（无音频、单关、未做真人专家试玩、未测 Firefox/Safari/低端机）。
8. **安全与合规**：未在仓库写入任何令牌/密钥/内部路径/客户原文；仅使用本机已配置的 Git 身份提交与推送；`gh` 仅用于创建/改名/查看仓库与推送，不输出凭据。

## 最终验证（详见 `VERIFICATION.md`）

- 核心 34/34；starter 契约 3/3；E2E 2/2；整关冒烟 clear；`npm run verify` 退出码 0。
- 截图 5 张：标题、游戏、失败、Boss、通关。
- 所有提交保留历史，不强推。

## 已知未完成/未验证

- 真人专家难度试玩；Firefox/Safari；移动端；低端硬件帧率；音频（明确不做）。
