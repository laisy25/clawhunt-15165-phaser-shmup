# 验证记录 — 2026-12-26

本文件记录本轮（投标阶段）实际执行过的验证，命令均在 `project/` 目录下运行。所有结果均为本机实测，未做推断性表述。

## 环境

| 项 | 版本 |
| --- | --- |
| OS | Windows 11 家庭版 中文版 |
| Node.js | v24.14.0 |
| npm | 11.9.0 |
| Google Chrome | 159.0.8154.113（无头模式，`--enable-unsafe-swiftshader`） |
| Phaser | 3.90.0 |
| Vite | 8.4.6 |
| playwright-core | 1.66.1 |
| 测试运行器 | Node 内置 `node:test` |

## 1. 核心测试：`npm test`

输出摘要：`tests 15 / pass 15 / fail 0`，耗时约 0.17s。用例与断言要点：

1. **mulberry32 参考值**：seed=1 的前 3 个输出与公开参考值一致（0.6270739405881613 / 0.002735721180215478 / 0.5274470399599522，1e-15 容差）；同状态两次调用输出一致。
2. **弹型几何**：ring 4 发角度/速度；fan 3 发对称；wall(20, gap 100) 剩 18 发且都在缺口外；spiral 3 臂向量和为 0；aimedAngle 指向正下方。
3. **开始前不推进**：未调用 `startGame` 时即使传射击输入，`tick=0`；开始后 60 步 `time≈1`。
4. **移动**：右移 1s 后 x=800；斜向位移为 320/√2；Shift 低速 1s 后 x=620；长按右+下被夹到场地边界 (940, 704)。
5. **射击节奏**：按住射击 1s 产生 24 发玩家子弹（12 次齐射 × 2）。
6. **敌人瞄准弹**：dart 在自机正上方发射 3 发 needle，速度均为 210、横向速度和为 0。
7. **击杀**：1 HP dart 被玩家子弹击中后从敌人列表移除，击杀 +1、连击 +1、得分 500，产生 kill 事件。
8. **擦弹与受击**：同一发弹只擦弹一次（得分 +10）；移到自机判定点后残机 3→2、无敌 2.2s、170px 内弹幕清空、产生 hit 事件。
9. **无敌帧与结束**：受击后 0.5s 内再贴脸不扣血；无敌结束后再命中，残机 1→0，`result=gameover`，之后继续传输入 `time` 不再变化。
10. **炸弹**：5 发远处弹幕被清空，炸弹 3→2、得分 +50、`bulletsCleared=5`、无敌恢复；按住不放不重复消耗；松开再按才消耗第二枚。
11. **火力升级**：擦弹 59→60 升到 2 级，159→160 升到 3 级；3 级一轮齐射为 5 发（基础 2 + 中央 1 + 两侧 2）。
12. **时间线**：119 步（约 1.983s）无敌人；第 120 步（2.000s）刷出 3 个 dart。
13. **Boss**：spawn 后 phase=1，强制计时器后一轮产生 3 发旋臂 + 5 发扇形共 8 发；HP=440（2/3）转 phase 2 且清弹；HP=220（1/3）转 phase 3；HP=1 被玩家子弹击破后 `result=clear`、`boss=null`、得分 ≥ 20000、产生 clear 事件。
14. **弹幕上限**：场上已有 1800 发时 Boss 开火不再新增（`bulletsSpawned=0`），数量保持 1800。
15. **逐字节确定性**：同种子 0xbadc0de + 900 tick 相同输入脚本（含移动、射击、低速、两次炸弹）运行两次，`JSON.stringify(state)` 完全相等。

## 2. 生产构建：`npm run build`

```
✓ 11 modules transformed.
dist/index.html                    0.55 kB │ gzip:   0.41 kB
dist/assets/index-DSKA2L8S.js  1,213.11 kB │ gzip: 325.40 kB
✓ built in 448ms
```

Vite 提示单 chunk > 500 kB（Phaser 整包），不影响运行；最终题包若需要可按需拆分。

## 3. 浏览器验收：`npm run test:e2e`

无头 Chrome 加载 `dist`（`?seed=12648430`），实测流程与断言：

1. `__GAME_READY__` 就绪，初始 `tick=0`、未开始、x=480、残机 3、炸弹 3；截图 `docs/screenshots/01-title.png`。
2. 按住 Enter ≥1 帧后 `started=true`。
3. 按住 Z + 右方向键 1.1s：`time>0.8`、x>650、`shotsFired≥16`、屏幕上有玩家子弹。
4. 再等 1.5s 并左移 0.7s：`time>2.0`、`enemies≥3`（时间线首个 dart 波次）；截图 `docs/screenshots/02-gameplay.png`。
5. 按 P：`paused=true`，300ms 后 tick 不变；再按 P：`paused=false`，tick 继续增长。
6. 按 X：炸弹 3→2；若此前场上有敌弹，数量下降。
7. 全程无 console error、无 pageerror。

结果：`tests 1 / pass 1 / fail 0`，耗时约 8.1s。

## 4. 整关无头冒烟：`node tools/full-run-smoke.mjs`

机器人每 tick 重置无敌，按最近敌人/Boss 横向对齐、持续射击；用于验证整条时间线、Boss 三阶段和 clear 可达性，不用于评价真人难度。实测输出：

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
  "simulatedMs": 53.2,
  "timelineEntries": 15
}
```

即：Boss 于 112s 入场，整关 162.117s 结算；峰值 206 发在场；模拟 9727 tick 耗时 53.2ms（约 0.0055ms/tick），说明核心无头验收成本极低。

## 5. 截图

- `docs/screenshots/01-title.png`：标题/操作说明覆盖层。
- `docs/screenshots/02-gameplay.png`：开局约 3s，3 个 dart、敌弹、玩家子弹与 HUD。

## 未覆盖 / 边界

- 未做音频；本原型无任何音频资源。
- 未做真人完整通关与平衡性标定；熟练度门槛、专家级弹幕密度目标与评分 rubric 在最终交付中给出。
- 未在 Firefox/Safari 验证；Phaser 使用 WebGL/Canvas 自动回退，Chrome 159 无头已验证。
- `test:e2e` 依赖本机安装的 Chrome/Edge；纯 Node 环境用 `npm test` 与整关冒烟即可。
- 原型仅一个关卡；标题即操作说明层，无独立标题场景。
