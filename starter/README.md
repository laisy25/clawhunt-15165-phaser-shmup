# PRISM BARRAGE — 起始工程（starter）

这是这道题的起点，不是成品。请阅读 `../task/TASK.md`，补全模拟核心与 Phaser 场景，并用 `../acceptance/` 验收。

## 已给（不要改数值/导出名）

- `src/core/constants.js`：场地、自机、资源、上限、擦弹阈值。
- `src/core/rng.js`：mulberry32 纯函数步进（测试参考值已固定）。
- `src/core/game-core.js`：`ENEMY_KINDS`、`STAGE_TIMELINE`、`createState` 的初始状态与 `startGame`；`spawnEnemy`、`step` 为 TODO。
- `src/core/patterns.js`：五个弹型函数的空桩（调用会抛出 TODO）。
- `index.html`、`src/main.js`、`src/scenes/GameScene.js`：可启动的占位场景，只显示 STARTER 提示与基础 `__SHMUP__` 钩子。
- `tests/contract.test.mjs`：3 项 starter 契约自检（初始应全部通过）。

## 你要实现

1. `patterns.js`：`ring`、`fan`、`wall`、`spiral`、`aimedAngle`（纯函数；数值见 TASK §R8）。
2. `game-core.js`：`spawnEnemy` 与 `step`，以及 `TASK.md` R2–R9 规定的全部模拟逻辑、事件与统计。
3. `GameScene.js`：输入（WASD/方向键、Shift、Z/空格、X、P、Enter、R）、固定步进累加器、程序化渲染、HUD、标题/暂停/结算层，以及 TASK §3.3 的浏览器钩子（含仅 `?debug=1` 的 `runFor(seconds)`）。

## 运行

```bash
npm ci
npm test               # 3 项 starter 契约检查（应通过）
npm run dev            # 占位场景；补全后为游戏
npm run build
```

## 验收

在仓库根目录（需要先安装根与 reference 依赖）：

```bash
node acceptance/runner.mjs --target starter
```

它会跑 34 项核心契约测试、starter 契约、整关冒烟、构建和 2 项浏览器 E2E；全部通过即完成。也可以单独运行：

```bash
node --test acceptance/tests/core.test.mjs
node acceptance/tools/full-run-smoke.mjs
npm --prefix reference run build   # 仅用于对照；验收 starter 时请构建 starter
node --test acceptance/tests/e2e.test.mjs
```

> 提示：`acceptance/tests/target.mjs` 与 `acceptance/tools/bootstrap.mjs` 通过 `SHUMUP_TARGET`（或 runner 的 `--target`）加载目标；默认是 `reference/`。把 `SHUMUP_TARGET` 设为 `starter/` 后，同一套测试验收你的完成品。

## 不要做

- 不要修改验收测试、`ENEMY_KINDS`、`STAGE_TIMELINE` 或 `constants.js` 的数值来绕过验收。
- 不要引入未授权素材、真实数据、凭证或运行时联网。
- 不要求音频/移动端/多关卡。

## 来源与许可

与本仓库其它目录一致：原创内容，MIT（见根 `LICENSE`）；依赖与授权见根 `docs/`。
