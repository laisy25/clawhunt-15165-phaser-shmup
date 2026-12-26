# PRISM BARRAGE

专家级纵向弹幕射击游戏原型，基于 **Phaser 3.90.0 + Vite 8**，使用固定 60Hz 步进与可种子化随机数，核心模拟完全脱离渲染层，可在 Node 下无头回放。本仓库当前是订单 **#15165** 投标阶段的垂直切片（本轮制作，非最终交付）；中标后将在此仓库补齐「原始需求 / 起始工程与素材 / 参考成品 / 验收测试 / Agent 试玩 rubric / 来源与授权说明」的完整题包。

![标题界面](docs/screenshots/01-title.png)
![游戏画面](docs/screenshots/02-gameplay.png)

## 玩法与专家级设计

- 操作：`WASD` / 方向键移动；`Z` / 空格射击；`Shift` 低速并显示判定点；`X` 炸弹（清屏 + 约 2.2s 无敌）；`P` 暂停；`Enter` 开始；`R` 结算后重开。
- 专家级要素：真实判定半径 3.5px、擦弹半径 22px；3 残机 / 3 炸弹；命中后清附近弹幕并给予 2.2s 无敌；擦弹累计 60 / 160 次将火力升级到 2 / 3 级。
- 敌人：`dart`（自机狙 3 向扇形弹）、`turret`（14 向旋转环弹，驻场 9s）、`weaver`（正弦移动 + 双旋臂弹）。
- Boss：3 阶段（2/3、1/3 血量转阶段并清屏），依次为三旋臂 + 5 向自机狙、双旋臂 + 32 发带缺口墙弹 + 3 向长枪、24 向环弹 + 四旋臂 + 7 向扇形。
- 关卡脚本共 15 条时间线，Boss 于 112s 入场；完整通关约 2 分 42 秒（无头脚本实测，见下）。
- 画面全部由 Phaser Graphics 程序化绘制：无位图素材、无外部字体、无音频文件；HUD 使用系统等宽字体。因此不存在第三方美术/音频/字体授权问题。

## 可复现运行

环境（本机实测）：Windows 11、Node v24.14.0、npm 11.9.0、Google Chrome 159.0.8154.113。Vite 8 要求 Node ≥ 20.19 或 ≥ 22.12。

```bash
npm ci          # 按 package-lock.json 安装：phaser 3.90.0 / vite 8.4.6 / playwright-core 1.66.1
npm run dev     # 本地开发，默认 http://localhost:5173
npm run build   # 生成 dist/
npm run preview # 预览构建产物
npm test        # 15 个 Node 无头核心测试（node --test，无需浏览器）
npm run test:e2e# 需先 build；用本机 Chrome/Edge 无头加载 dist，走真实键盘输入
npm run verify  # test + build + test:e2e 一次跑完
node tools/full-run-smoke.mjs   # 整关无头冒烟（机器人无敌，仅验证时间线/Boss/clear 可达性）
```

`test:e2e` 默认查找 Windows 上的 Chrome / Edge；其他环境可用 `CHROME_PATH=/path/to/chrome npm run test:e2e` 指定浏览器。无浏览器环境只需 `npm test` 即可完成核心验收。

## 本轮实测结果（2026-12-26）

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 核心单测 | `npm test` | 15/15 通过；覆盖 RNG 参考值、弹型几何、移动/斜向/低速/边界、射击节奏、击杀计分、擦弹一次性与命中清弹、无敌帧、炸弹边沿触发、火力升级、时间线刷怪、Boss 三阶段与 clear、弹幕上限、900 tick 同种子逐字节一致 |
| 构建 | `npm run build` | 成功，单 JS 产物约 1.21 MB（gzip 325 KB） |
| 浏览器验收 | `npm run test:e2e` | 1/1 通过；无头 Chrome 加载 dist、Enter 开局、按住 Z + 方向键后玩家右移且已发射、时间线刷出 3 个 dart、P 暂停后 tick 冻结 / 再按恢复、X 炸弹消耗 1 枚并清弹；无 console / page error |
| 完整关卡冒烟 | `node tools/full-run-smoke.mjs` | `result=clear`，162.117s，9727 tick，51 kills，Boss 三阶段均到达，弹幕峰值 206 发，模拟耗时 53.2 ms |
| 逐字节确定性 | `npm test` 内用例 | 同种子 + 同 900 tick 输入脚本，两次运行 `JSON.stringify(state)` 完全一致 |

说明：完整关卡冒烟中的机器人每 tick 重置无敌，仅用于验证时间线、Boss 三阶段与 clear 可达性，不代表真人可通关性；真人难度标定与 Agent 试玩反馈在最终题包中给出。

## 目录

```
index.html                  Vite 入口
src/main.js                 Phaser.Game 配置（960x720，Scale.FIT）
src/core/constants.js       场地、自机、开始资源、弹幕上限等常量
src/core/rng.js             mulberry32 纯函数步进（状态可序列化）
src/core/patterns.js        ring / fan / wall / spiral / aimedAngle 纯函数
src/core/game-core.js       固定步进模拟：自机、射击、炸弹、敌人、Boss、碰撞、计分
src/scenes/GameScene.js     Phaser 场景：输入映射、事件反馈、全部程序化绘制、HUD/覆盖层
tests/core.test.mjs         15 个无头测试
tests/e2e.test.mjs          无头 Chrome 浏览器验收
tests/helpers/static-server.mjs 零依赖静态服务器
tools/full-run-smoke.mjs    整关无头冒烟
docs/                      验证记录与截图
```

## 设计要点

- **模拟与渲染分离**：`src/core` 不引用 Phaser / DOM，验收测试直接以 1/60 步长驱动；Phaser 场景只负责把状态画出来、把键位传进去。
- **确定性**：唯一随机源是状态内的 `rngState`（mulberry32）；不使用 `Math.random`、时钟或网络。同一输入脚本可逐字节复现相同状态，方便自动验收与回放。
- **可验收钩子**：`window.__SHMUP__.getState()` 返回实时状态；`window.__GAME_READY__` 标记 Phaser 场景就绪；`?seed=` 可指定种子。这些钩子使 Agent 试玩与自动测试无需解析画面。
- **渲染**：每帧用单个 `Phaser.GameObjects.Graphics` 清空重绘背景星野、自机、敌人、敌弹（带外发光与高光）、玩家子弹、击杀粒子、Boss 血条；性能在 206 发弹幕峰值下无压力。

## 来源与授权

- 全部代码、文档与截图为本订单本次制作（2026-12-26），未使用任何历史项目、客户资料或第三方素材。
- 本仓库采用 MIT 许可证（见 `LICENSE`）：允许使用、复制、修改、合并、发布、分发、再许可与销售，并允许用于 AI 模型训练与评测，仅需保留版权与许可声明。作者保留署名权。
- 直接依赖：`phaser@3.90.0`（MIT）、`vite@8.4.6`（MIT）、`playwright-core@1.66.1`（Apache-2.0）；测试使用 Node 内置 `node:test`。依赖版本由 `package-lock.json` 锁定，源码未拷贝进本仓库。
- 未包含真实生产数据、凭证、个人隐私或无权对外交付的第三方内容。仓库内的种子与分数均为测试用虚构值。

## 本轮范围与中标后补全

本轮只交付本原型与验证证据，用于证明技术路线可运行；以下为中标后的交付计划，不在当前仓库中：

1. `task/` 原始需求与任务说明（含验收标准、专家级量化门槛、边界与禁止事项）。
2. `starter/` 起始工程：Vite + Phaser 骨架、素材包（自绘 SVG 可选）、空实现桩与初始测试，保证「不是直接给成品」。
3. `reference/` 参考成品：在本原型基础上补全标题/结算流程、难度曲线标定、至少 3 个 Boss 阶段与完整 HUD；保留无第三方素材。
4. `acceptance/` 可执行测试（核心回归 + 无头浏览器脚本）、Agent 试玩方案与 100 分 rubric（操作、生存、得分、阶段目标与可复现性）。
5. `docs/` 环境、运行、来源与授权、设计改版记录、AI 开发轨迹与试玩反馈。
