# 验收材料（acceptance）

本目录是这道题的**可执行验收程序**。它默认为 `../reference`（参考成品）跑验收；把 `SHUMUP_TARGET` 指向一个补全后的 `starter`，同一套测试即可验收解题者的完成品。

## 一条命令

```bash
# 在仓库根目录；首次需要网络安装依赖
npm ci
npm run verify
```

`npm run verify` 依次执行：

1. 若缺少依赖，按 lockfile 安装根目录（`playwright-core`）与 `reference/`（`phaser`、`vite`）依赖；
2. `acceptance/tests/core.test.mjs`：Node 无头契约测试；
3. `starter/tests/contract.test.mjs`：starter 给定常量/RNG/初始状态检查；
4. `acceptance/tools/full-run-smoke.mjs`：整关无头冒烟；
5. `reference` 生产构建；
6. `acceptance/tests/e2e.test.mjs`：无头 Chrome/Edge 真实页面测试。

验收其它完成品：

```bash
node acceptance/runner.mjs --target starter
# 或（POSIX）SHUMUP_TARGET=/abs/path/to/project npm run verify
```

`--target` 目录必须包含 `package.json`、可用的 `build` 脚本、`src/core/{constants,rng,patterns,game-core}.js` 与 `index.html`。

也可以单独运行：

```bash
node --test acceptance/tests/core.test.mjs
node acceptance/tools/full-run-smoke.mjs
npm --prefix reference run build
node --test acceptance/tests/e2e.test.mjs
```

- `test:e2e` 需要先构建目标；需要本机 Chrome/Edge，可用 `CHROME_PATH` 指定；首次运行需要 `playwright-core`（在根 `node_modules`）。
- 截图默认不写入，避免普通验收弄脏工作树；需要重生成时设置 `SHUMUP_SHOTS=1`（POSIX：`SHUMUP_SHOTS=1 npm run test:e2e`；PowerShell：`$env:SHUMUP_SHOTS="1"; npm run test:e2e`），输出到 `docs/screenshots/`。
- 核心测试与构建需要 `reference/node_modules`（或 `--target` 指向的工程自己的 `node_modules`）。

## 测试清单与需求对应

需求编号见 `../task/TASK.md`。

| 需求 | 验收方式 | 通过条件（摘要） |
| --- | --- | --- |
| R1 启动/标题 | `e2e.test.mjs` 正常模式、核心 `game does not advance before start` | 画布就绪，初始 `tick=0/started=false/lives=3/bombs=3`，Enter 后开始，无 console/page error |
| R2 移动 | `player movement: speed, diagonal normalisation, focus, clamp` | 1s 右移 x=800；斜向位移 320/√2；Shift 1s 位移 140；边界夹取 940/704 |
| R3 射击 | `shooting cadence…`、`firepower 2 and 3…`、`player bullets are culled…` | 首帧立发 2 发；1s 共 24 发（12 轮）；2 级 3 发；3 级 5 发；出界清理 |
| R4 擦弹/受击/炸弹 | `graze awards once…`、`a hit only clears bullets within 170px…`、`bomb is edge-triggered…`、`bomb with no bombs left…`、`invulnerability…` | 单发只擦一次 +10；60/160 升火力；受击 -1 命、2.2s 无敌、170px 清弹 +5/发；炸弹上升沿、清全场 +10/发、无弹不生效；3 命耗尽 gameover 且冻结 |
| R5 敌人/时间线 | `contract: constants and given tuning data…`、`aimed fan from a dart…`、`a dart leaves…`、`a turret fires…`、`a turret holds…`、`a weaver…`、`stage timeline spawns the first dart wave at t=2s` | 给定数据一致；3 种敌机按数值移动/开火/离场；首波 2.0s 生成 3 个 dart |
| R6 Boss | `boss enters and phase 1…`、`boss phases change at 2/3 and 1/3…`、`boss phase 2 fires a wall…`、`different seeds change the phase-2 wall gap`、`boss phase 3 fires…`、`defeating the boss…` | 入场/移动公式；P1 8 发（3 旋臂 + 5 扇）；2/3、1/3 转阶段清弹 +5/发；P2 墙弹 28–29 发且最大缺口 ≥100px；P3 35 发；clear、20000 分、冻结 |
| R7 计分/连击/事件 | `player bullet kills a 1-HP enemy…`、`kill score uses the combo multiplier…`、`hit…resets combo…`、各事件断言 | 击杀 500、连击 1；连击 0..10 总分 6050（末发 600）；combo 2.5s 衰减；事件类型/字段齐全 |
| R8 弹型 | `pattern geometry…`、`pattern edge cases…` | ring/fan/wall/spiral 角度、速度、默认 kind/r、缺口过滤、单发 fan、单臂 spiral、aimedAngle 四象限 |
| R9 步进与确定性 | `same seed + same 900-tick…`、`state remains JSON-serializable…`、`bullets that leave the field…`、`enemy bullet population is capped…` | 同种子同输入状态逐字节一致；状态可序列化/反序列化；出界清理；1800 上限 |
| R10 画面/HUD/结算层 | `e2e.test.mjs` 正常模式 + `debug mode`、`docs/screenshots/*`、playtest rubric | 标题/开始、暂停冻结与恢复、炸弹、STAGE CLEAR 覆盖层文本、Game Over、R 重开；截图留档 |
| R11 复现性 | 确定性测试、`?seed=`、`e2e` 重复运行 | 同种子同输入一致；E2E 无随机失败（两次本机实测通过） |
| R12 来源/许可 | `docs/PROVENANCE.md`、`docs/THIRD_PARTY.md`、`LICENSE` | 原创说明、依赖/许可证、无真实数据/第三方未授权素材 |

## 整关冒烟（`tools/full-run-smoke.mjs`）

机器人每 tick 重置无敌、横向对准最近敌人/Boss 并持续射击，循环到 `result` 或 240s。它验证：

- 时间线能跑完，Boss 在 112s 生成；
- Boss 三阶段都到达；
- `clear` 能触发；
- 弹幕上限与清理逻辑在高负载下正常；
- 核心性能（本机约 53ms 跑完 9727 tick）。

**不用于**证明真人难度或平衡；它故意不躲弹。

## 不支持/边界

- E2E 只验证本机 Chrome/Edge（已验证 Windows 11 + Chrome 159）；Firefox/Safari 未验证。
- 跨平台：Linux/macOS 需要可用 Chromium 与 `CHROME_PATH`；Node 版本需 ≥ 20.19。
- 不校验主观美术质量；画面与 HUD 的视觉评分在 `playtest/PLAYTEST.md` 的 rubric 中。
- 验收测试对状态字段名有约定（见 TASK.md §3）；只改实现不改契约即可通过。
