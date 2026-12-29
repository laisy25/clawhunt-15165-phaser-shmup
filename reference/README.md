# PRISM BARRAGE — 参考成品（reference）

本题的参考实现：Phaser 3.90.0 + Vite 8 的专家级纵向弹幕射击。需求与验收口径见 `../task/TASK.md`，验收程序见 `../acceptance/`，试玩 rubric 见 `../playtest/PLAYTEST.md`。

## 运行

```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # dist/
npm run preview    # 预览构建产物
npm test           # 核心契约测试（34 项；从本目录调用 acceptance）
npm run smoke      # 整关无头冒烟（每 tick 无敌的跟踪机器人）
```

根目录另有 `npm run verify`，会跑完核心、starter 契约、冒烟、构建与浏览器 E2E；推荐在根目录执行。

## 操作

- `WASD` / 方向键：移动（Shift 低速，显示 3.5px 判定点与 16px 提示圈）
- `Z` / 空格：按住射击；3 级火力一轮 5 发
- `X`：炸弹（清屏 + 2.2s 无敌，3 枚，边沿触发）
- `P`：暂停；`Enter`：开始；`R`：结算后重开
- URL：`?seed=N` 指定种子（默认 `0xc0ffee`）；`?debug=1` 开放 `window.__SHMUP_DEBUG__.runFor(seconds)`（验收用）

## 结构

```
src/core/constants.js      场地、自机、资源、上限常量（与 starter 一致）
src/core/rng.js            mulberry32 纯函数步进
src/core/patterns.js       ring / fan / wall / spiral / aimedAngle
src/core/game-core.js      固定步进模拟：时间线、自机、敌机、Boss、碰撞、计分、事件
src/core/bot.js            验收用跟踪机器人（仅 ?debug=1 与冒烟工具使用）
src/scenes/GameScene.js    Phaser 场景：输入、渲染、HUD、覆盖层、浏览器钩子
src/main.js                Phaser.Game 配置（960×720，Scale.FIT）
index.html
```

## 已验证行为（2026-12-29，本机）

- 34/34 核心测试；2/2 无头 Chrome E2E；整关冒烟 `clear`（162.117s，Boss 1→2→3，峰值 206 发）；`npm run verify` 退出码 0。详见 `../docs/VERIFICATION.md`。
- 玩法：3 残机 / 3 炸弹 / 3.5px 判定 / 22px 擦弹（60、160 次升级火力）；dart（自机狙 3 向）、turret（14 发环弹、驻场 9s）、weaver（正弦 + 2 臂螺旋）；Boss 660 HP、三阶段、转阶段清屏；15 条时间线，Boss 112s 入场；整关约 2 分 42 秒。
- HUD：SCORE / LIVES / BOMBS / GRAZE / POWER / COMBO / 计时 / Boss 血条与阶段；标题、暂停、`STAGE CLEAR`、`GAME OVER` 覆盖层。
- 画面全部由 Phaser Graphics 程序化绘制；无位图、音频、字体文件；无运行时联网。

## 浏览器钩子

- `window.__GAME_READY__ === true`（场景创建完成）
- `window.__SHMUP__ = { getState(), isReady(), isPaused(), getOverlay() }`；`getOverlay()` 返回 `{visible, title}`，通关标题为 `STAGE CLEAR`、失败为 `GAME OVER`
- 仅 `?debug=1`：`window.__SHMUP_DEBUG__.runFor(seconds)`，同步推进真实模拟（每步 `player.invuln=999`，跟踪机器人持续射击与横向对准），返回 `{time, result, boss, phase}`

## 已知限制

- 只含一个关卡（三阶段 Boss）；无音频、无多难度、无存档、无移动端。
- 仅在 Windows 11 + Node 24.14 + Chrome 159（无头）验证；Firefox/Safari 与低端硬件帧率未测。
- 难度由规则参数与自动化可达性支撑，未做真人专家通关评测；`?debug=1` 的无敌快进不代表难度。
- 视觉为程序化简约风格；HUD 字体取自操作系统。

## 来源与许可

- 全部代码、文档与截图为本单原创；无第三方素材；依赖（phaser、vite）以 MIT 许可经 npm 获取，详见 `../docs/THIRD_PARTY.md`、`../docs/PROVENANCE.md`、`../docs/RIGHTS.md`。
- 根 `LICENSE` 为 MIT；客户及 AI 训练/评测用途的显式授权见 `../docs/RIGHTS.md`。
