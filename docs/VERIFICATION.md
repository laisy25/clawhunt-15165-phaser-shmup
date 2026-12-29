# 验证记录（Verification）

- 验证日期：2026-12-29（北京时间）
- 测试对象：本仓库 `main` 分支最终提交（HEAD）；**提交号见仓库外的平台交付说明**。验证在该提交的工作树上执行，工作树无未提交改动。
- 本文件记录的是实际运行结果；未执行或未验证的内容在“限制”中明确标注。耗时类数字（`simulatedMs`、E2E 时长、构建毫秒数）随机器负载浮动，同一版本的通过/失败与断言结果不变。

## 1. 环境

| 项 | 值 |
| --- | --- |
| OS | Windows 11 家庭版 中文版 |
| Node.js | v24.14.0 |
| npm | 11.9.0 |
| 浏览器 | Google Chrome 159.0.8154.113（无头） |
| Phaser | 3.90.0 |
| Vite | 8.4.6 |
| playwright-core | 1.66.1 |

## 2. 干净安装（lockfile 校验）

```bash
npm ci                                # 根：added 1 package
npm ci --prefix reference             # added 18 packages
npm ci --prefix starter               # added 18 packages
```

三次 `npm ci` 均成功，说明三个 `package-lock.json` 与各自的 `package.json` 一致。首次安装由 npm registry 提供依赖；之后可离线运行。

## 3. 核心与 starter 测试

```bash
npm test
```

```
ℹ tests 37
ℹ pass 37
ℹ fail 0
```

- `acceptance/tests/core.test.mjs`：**34/34 通过**（约 0.21s）。
- `starter/tests/contract.test.mjs`：**3/3 通过**（约 0.14s，含 Node 启动）。

覆盖范围（逐条断言见 `acceptance/README.md` 与测试源码）：常量/敌机数据/时间线契约；mulberry32 参考值；ring/fan/wall/spiral/aimedAngle 与边界；开始前冻结、步长、移动/斜向/低速/边界；射击节奏与 2/3 级火力；玩家子弹出界；dart 自机狙与离场；turret 环弹/驻场/离场；weaver 正弦与双旋臂；击杀计分；连击倍率与 2.5s 衰减；擦弹只计一次、受击清 170px、组合重置；无敌与 gameover 冻结；炸弹边沿触发与零炸弹；火光升级阈值；时间线首波；Boss 入场/阶段 1、阈值切换清弹、阶段 2 墙弹缺口与种子差异、阶段 3 三组弹幕、击败后的 clear/20000 分/冻结；弹幕 1800 上限；出界清理；JSON 往返；900 tick 同种子逐字节一致；整关无敌跟踪机器人到达 clear。

## 4. 整关冒烟与长时稳定

```bash
node acceptance/tools/full-run-smoke.mjs
```

```json
{
  "seed": 12648430,
  "result": "clear",
  "time": 162.117,
  "ticks": 9727,
  "score": 60365,
  "kills": 51,
  "graze": 58,
  "observedPeakBullets": 206,
  "corePeakBullets": 206,
  "bulletsSpawned": 2315,
  "bulletsAtEnd": 0,
  "maxEnemies": 7,
  "bossPhasesReached": [1, 2, 3],
  "bossDefeated": true,
  "simulatedMs": 52.8,
  "timelineEntries": 15
}
```

```bash
node acceptance/tools/soak.mjs
```

```json
{
  "seed": 12648430,
  "requestedSeconds": 300,
  "time": 300,
  "result": null,
  "bossPhase": 1,
  "peakBullets": 172,
  "corePeakBullets": 172,
  "bulletsSpawned": 6379,
  "bulletsAtEnd": 55,
  "ticks": 18000,
  "simulatedMs": 50.1
}
```

说明：冒烟机器人每 tick 重置无敌，只验证时间线、三阶段与 clear 可达；soak 不射击、Boss 不死亡，验证 300s 长时运行与清理逻辑（结果保持进行中属预期）。

## 5. 构建

```bash
npm --prefix reference run build
```

```
✓ 12 modules transformed.
dist/index.html                    0.58 kB │ gzip:   0.43 kB
dist/assets/index-C9IJj8zF.js  1,213.93 kB │ gzip: 325.69 kB
✓ built in 622ms
```

Vite 提示单 chunk > 500 kB（Phaser 整包），不影响运行；本仓库对 `dist/` 不入库，验收时构建。Starter 占位场景也可构建成功（`npm --prefix starter run build`）。

## 6. 浏览器 E2E

```bash
node --test acceptance/tests/e2e.test.mjs
```

```
✔ normal mode: title, keyboard play, timeline, pause, bomb, game over and restart
✔ debug mode: fast-forward reaches the boss and clear; overlay text and restart verified
ℹ tests 2
ℹ pass 2
ℹ fail 0
ℹ duration_ms ~21000
```

- **正常模式**验证：初始 `tick=0/未开始/3 残机/3 炸弹/x=480`；无 `?debug=1` 时 `__SHMUP_DEBUG__` 不存在；Enter 后开始；按住 Z + 右方向键 1.1s 后 `time>0.8`、`x>650`、`shotsFired≥16`、玩家子弹在场；约 2.2s 时 3 个 dart 刷出；P 暂停后 300ms 内 tick 冻结、再按 P 恢复；X 消耗 1 炸弹并清弹；停止操作后到达 `gameover`（约 11s 画面时间）；R 重开后恢复初始状态；全程无 console/page error。
- **debug 模式**验证：`?debug=1` 存在 `__SHMUP_DEBUG__`；`runFor(116)` 后 `time>112`、Boss 存在且阶段 1；`runFor(80)` 后 `result='clear'`；`getOverlay()` 为 `{visible:true, title:'STAGE CLEAR'}`；R 重开回到初始状态；全程无 console/page error。
- 截图（由 E2E 以 `SHUMUP_SHOTS=1` 实际运行生成；默认验收不写文件）：`docs/screenshots/01-title.png`、`02-gameplay.png`、`03-gameover.png`、`04-boss.png`、`05-clear.png`。

## 7. 一键验收

```bash
node acceptance/runner.mjs
```

```
=== Core contract tests (Node, no browser) ===  34/34 pass
=== Starter contract checks ===                3/3 pass (ℹ tests 3 / pass 3)
=== Full-stage smoke ... ===                    result=clear
=== Build reference ===                         ✓ built in ~0.4–0.6s
=== Headless-browser E2E tests ===              2/2 pass
ALL ACCEPTANCE CHECKS PASSED
Target: reference
```

退出码 0。`npm run verify` 与 `node acceptance/runner.mjs` 等价；`--target starter` 可对补全后的 starter 执行同一套验收（starter 未补全时核心测试会按预期失败）。

## 8. 试玩/静态检查（自动化，非真人）

- 静置不操作：约 10.00s（不射击）/ 10.63s（持续射击）后 `gameover`，共 3 次受击。
- 300s 长时：见上；峰值 172 发，无崩溃/无限增长。
- 本仓库 `docs/PLAYTEST.md` 记录了试玩结果与 rubric 自评；无真人专家试玩。

## 9. 限制与未验证项

- **无音频**：题目未要求，未实现；无外部二进制素材。
- **只含一个关卡**（三阶段 Boss）；无多难度、存档、移动端、联机。
- 仅在 Windows 11 + Node 24.14 + Chrome 159（无头）验证；Firefox/Safari、Linux/macOS 实机、移动端未验证。Linux/macOS 需要可用的 Chromium 并设置 `CHROME_PATH`。
- 未测低端硬件帧率；60fps 是目标，未声称跨机保证。
- 未做真人专家通关/难度标定；`?debug=1` 快进与无敌机器人只证明可达，不代表难度。主观难度与画面评分由 `playtest/PLAYTEST.md` 记录。
- 验收测试依赖 TASK.md §3 的模块/状态契约；只改实现不改契约才可通过。
- 测试与参考实现的环境由本机提供；`npm ci` 首次需要网络访问 npm registry。
- 未在仓库内保留 `dist/` 构建产物；验收命令会重新构建（可离线）。
