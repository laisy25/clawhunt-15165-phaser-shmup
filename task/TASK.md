# 原始需求：PRISM BARRAGE — 专家级纵向弹幕射击（Phaser 3.90 + Vite）

> 这是本题的原始需求（自撰题面）。请从 `starter/` 的空实现出发，完成一款可玩、可自动验收的专家级纵向弹幕射击游戏。题面中的数值是验收口径，不是建议值。

## 1. 目标与交付范围

- 用 **Phaser 3.90.0 + Vite 8** 在浏览器（桌面 Chromium）实现一款竖版弹幕射击游戏 **PRISM BARRAGE**：自机移动/射击/低速/炸弹、擦弹与火力升级、三类杂兵、15 条刷怪时间线、三阶段 Boss、计分与连击、暂停/重开、通关与失败结算。
- 只做 **一个关卡**（Boss 战包含 3 个阶段），不要求多关卡、多难度、存档、联机、移动端、音频。
- 模拟核心必须与渲染分离、可在 Node 下无头运行、固定步长、可种子复现；浏览器画面用 Phaser Graphics 程序化绘制即可（不要求位图素材）。
- 交付：补全后的 `starter/` 工程源码；`npm run build` 通过；全部验收测试通过；可选的设计说明/AI 开发轨迹。

## 2. 环境与工程

- 已验证环境：Windows 11、Node v24.14.0、npm 11.9.0、Google Chrome 159（无头）。其他平台用 Chrome/Edge 或 `CHROME_PATH`；Node 需 ≥ 20.19（Vite 8 要求）。
- 起始工程：`starter/`，依赖 `phaser@3.90.0`、`vite@8.4.6`。`npm ci` 安装依赖；`npm run dev` 本地预览；`npm run build` 构建到 `dist/`；`npm test` 跑 starter 自带契约检查。
- 已给内容（不要修改其数值/导出名）：`src/core/constants.js`、`src/core/rng.js`、`game-core.js` 中的 `ENEMY_KINDS` 与 `STAGE_TIMELINE`、`index.html`、`src/main.js`、占位 `GameScene`。
- 需要你实现：`src/core/patterns.js`、`src/core/game-core.js` 的其余逻辑、`src/scenes/GameScene.js` 的完整画面/输入/钩子。

## 3. 模块与状态契约（验收测试直接依赖）

### 3.1 导出名

- `src/core/patterns.js`：`ring`, `fan`, `wall`, `spiral`, `aimedAngle`（纯函数，返回 `{x,y,vx,vy,r,kind}` 数组/角度，不触碰状态）。
- `src/core/game-core.js`：`ENEMY_KINDS`, `STAGE_TIMELINE`, `createState(seed)`, `startGame(state)`, `spawnEnemy(state, kind, x)`, `step(state, input, dt = 1/60)`。
- `src/core/constants.js`、`src/core/rng.js`：保持已给实现。
- 验收测试通过 `import` 直接加载这些模块；`starter` 与 `reference` 使用同一契约，`acceptance` 可以用 `SHUMUP_TARGET` 指向任一完成品。

### 3.2 状态字段

`createState(seed)` 返回的状态必须保留 starter 中已有的全部字段与初值（可增加字段），其中至少包括：

```
seed, rngState, tick, time, started, result,         // result: null | 'clear' | 'gameover'
player: { x, y, invuln, fireTimer, bombs, lives, power, focus, prevBomb },
bullets[], pBullets[], enemies[], boss,              // boss 为当前 Boss 对象或 null
score, graze, kills, combo, comboTimer,
nextEnemyId, timelineIndex, events[], stats
```

- `bullets[]`：`{x, y, vx, vy, r, kind, grazed}`，`kind ∈ 'orb' | 'needle' | 'wall' | 'lance'`。
- `pBullets[]`：`{x, y, vx, vy, r, dmg, dead}`。
- 非 Boss 敌人：`{id, kind, x, baseX, y, hp, maxHp, r, age, fireTimer, targetY, hold, dead}`（`targetY/hold` 仅 turret 使用，但字段要在）。
- Boss：在非 Boss 字段基础上加 `{phase, transition, spiralTimer, fanTimer, wallTimer, ringTimer}`；同时 `state.boss` 指向同一对象。
- `stats` 至少包含：`shotsFired, bulletsSpawned, bulletsCleared, bombsUsed, hitsTaken, damageDealt, peakBullets, enemiesSpawned`。
- 状态必须是可 `JSON.stringify` 的纯数据：不能用函数、循环引用、`Math.random` 或墙上时钟；随机数只用 `state.rngState`（见 `rng.js`）。

### 3.3 浏览器钩子

- 页面加载并创建场景后：`window.__GAME_READY__ === true`。
- `window.__SHMUP__ = { getState(), isReady(), isPaused(), getOverlay() }`：
  - `getState()` 返回实时状态对象；
  - `isPaused()` 返回是否暂停；
  - `getOverlay()` 返回 `{ visible, title }`：标题/暂停/结算覆盖层可见时 `visible === true`；`title` 文本在通关时为 `STAGE CLEAR`，失败时为 `GAME OVER`。
- `?seed=N`（无符号整数）指定初始种子，缺省 `0xc0ffee`。
- 仅当 URL 带 `?debug=1` 时提供 `window.__SHMUP_DEBUG__ = { runFor(seconds) }`：同步推进真实模拟至多 `seconds` 秒，期间每步把自机 `invuln` 设为 999，并用“持续射击 + 横向对准最近的敌人/Boss”的跟踪策略作为输入；返回 `{time, result, boss, phase}`。未带 `?debug=1` 时此对象必须不存在。
- 键盘：`Enter` 开始；`WASD`/方向键移动；`Shift` 低速（显示判定点）；`Z`/空格按住射击；`X` 炸弹；`P` 暂停/继续；`R` 在结算后重开（重置为初始状态）。暂停时模拟不推进（`tick` 冻结）。

## 4. 功能需求

### R1 启动与标题

- 构建产物加载后显示 960×720 游戏画布、无 console/page error。
- 未开始时显示标题/操作说明，`started === false`、`tick === 0`，模拟不推进。
- `Enter` 后 `started === true`；`getOverlay().visible` 在游戏进行中为 `false`。

### R2 自机移动

- 速度：常态 320 px/s，`Shift` 时 140 px/s；斜向输入归一化（不出现 √2 倍速）。
- 位置限制在 `ARENA = {xMin:20, xMax:940, yMin:30, yMax:704}`；`player.focus = !!input.focus`。

### R3 射击与火力

- 按住射击时每 0.085s 一轮；首轮在按下后的第一帧立即发射；输出长度随 `player.power`：
  - 1 级：2 发（`x±9, y-22`）；
  - 2 级：3 发（加中心 `x, y-26`）；
  - 3 级：5 发（再加两侧 `x±18, y-18`）。
- 玩家子弹 `vy = -820`，`vx = 0`，`r = 5`，`dmg = 1`；`stats.shotsFired` 按实际发射发数累计。

### R4 擦弹、受击与炸弹

- 擦弹判定：子弹未被标记 `grazed`，且与自机距离 ≤ `b.r + 22`；每发只计一次，`graze++`、`score += 10`。擦弹累计到 60 / 160 次时 `power` 升到 2 / 3 级（上限 3），并产生 `{type:'power', power}` 事件。无敌期间仍可擦弹。
- 受击：仅当 `player.invuln <= 0` 且距离 ≤ `b.r + 3.5`。受击后：`lives--`、`invuln = 2.2`、`combo = 0`、`comboTimer = 0`、`stats.hitsTaken++`；清除以自机为圆心 170px 内的全部敌弹，每发 `score += 5` 并计入 `stats.bulletsCleared`；产生 `{type:'hit', lives, cleared}` 事件。`lives <= 0` 时 `result = 'gameover'` 并产生 `{type:'gameover', score}` 事件。
- 炸弹：按 `input.bomb` 的上升沿触发（用 `player.prevBomb` 去重，按住不重复消耗）。`bombs > 0` 时：`bombs--`、清空全部敌弹、每发 `score += 10`、`invuln = max(invuln, 2.2)`、`stats.bombsUsed++`、产生 `{type:'bomb', x, y, cleared}` 事件。没有炸弹时按 X 无效果。炸弹不要求处于非无敌状态。
- 判定优先级：同一发弹同时满足受击与擦弹时，先判受击；触发受击后本帧停止对其余子弹做命中/擦弹判定。

### R5 敌机与时间线

- 使用给定的 `STAGE_TIMELINE`（15 条，按 `t` 升序）；每帧按 `t <= time + 1e-9` 触发（同一帧可触发多条），按 `xs` 顺序生成；Boss 条目仅一个（t=112，x=480）。`spawnEnemy` 由时间线或测试直接调用。
- 生成初值：非 Boss 从 `y=-30` 出现，`age=0`，`fireTimer = 0.35 + (id % 7) * 0.05`，`targetY=150`，`hold=0`，`maxHp=hp=ENEMY_KINDS[kind].hp`，`r=ENEMY_KINDS[kind].radius`，`baseX=x`，`id=nextEnemyId++`；Boss 见 R6。`stats.enemiesSpawned++`。
- **dart**：`y += 95*dt`；当 `age>0.5`、`0<y<540` 且 `fireTimer<=0` 时，`fireTimer += 1.15`，向自机方向发射 3 向扇形弹（总张角 0.35 rad，速度 210，`r=4`，`kind='needle'`）；`y > 760` 时移除。
- **turret**：`y<150` 时以 120 px/s 进场；到达后 `hold += dt`，`hold>9` 后以 140 px/s 离场；当 `hold<9`、`y>=149.5`、`fireTimer<=0` 时，`fireTimer += 1.25`，发射 14 发环弹（速度 145，起始角 `(id % 2) * 0.2 + age * 0.22`，`r=4`，`kind='orb'`）；`y>770` 时移除。
- **weaver**：`y += 58*dt`，`x = baseX + sin(age*1.7 + id) * 120`；当 `age>0.6`、`y>0`、`fireTimer<=0` 时，`fireTimer += 0.3`，发射 2 臂螺旋（相位 `age*1.1 + id`，速度 165，`r=4`，`kind='orb'`）；`y>770` 时移除。
- 伤害：玩家子弹与敌机圆碰撞（半径相加）；命中后玩家子弹移除、`e.hp -= 1`、`stats.damageDealt++`；`hp<=0` 立即结算击杀并标记 `dead`；死敌在本帧更新结束前从 `enemies` 移除。

### R6 Boss

- 生成：`hp = maxHp = 660`、`r=46`、`x=480`、`y=-70`、`age=0`、`phase=1`、`transition=0`、`dead=false`、`fireTimer=1.2`、`spiralTimer=0.4`、`fanTimer=1.4`、`wallTimer=0.6`、`ringTimer=0.5`；`state.boss` 指向它；压入 `{type:'boss', phase:1}` 事件。
- 移动：`y<140` 时以 120 px/s 下降；否则 `x = 480 + sin(age*0.55)*220`、`y = 140 + sin(age*1.2)*18`。
- 仅当 `y>=139`、`transition<=0`、`age>1` 时开火：
  - **阶段 1**：每 0.1s 3 臂螺旋（相位 `age*1.15`，速度 135，`r=4`，`kind='orb'`）；每 1.5s 5 向自机狙（张角 0.55，速度 240，`r=4`，`kind='needle'`）。
  - **阶段 2**：每 0.13s 2 臂螺旋（相位 `-age*1.05`，速度 150，`kind='orb'`）；每 0.8s 从 `y=-10` 发射 32 发“墙弹”（缺口中心 `clamp(player.x + (rand-0.5)*160, 80, 880)`，缺口宽 96，速度 175，`r=4.5`，`kind='wall'`；`rand` 用 `state.rngState`）；每 1.0s 3 向自机狙（张角 0.16，速度 310，`r=4`，`kind='lance'`）。
  - **阶段 3**：每 0.55s 24 发环弹（起始角 `age*0.7`，速度 160，`kind='orb'`）；每 0.14s 4 臂螺旋（相位 `age*1.35`，速度 145，`kind='orb'`）；每 1.0s 7 向自机狙（张角 0.75，速度 250，`kind='needle'`）。
- 阶段切换：`target = hp <= maxHp/3 ? 3 : hp <= 2*maxHp/3 ? 2 : 1`；当 `target > phase` 时立即切换：`phase=target`、清空全部敌弹（每发 `score += 5`、计入 `bulletsCleared`）、`transition=1.3`、`fireTimer=max(fireTimer,0.9)`、`spiralTimer=0.5`、`fanTimer=1.1`、`wallTimer=0.6`、`ringTimer=0.5`、`bossPhaseSeen=target`，产生 `{type:'phase', phase, cleared}` 事件。阶段切换可在 Boss 更新末尾或玩家子弹命中后触发。
- 击败：`hp<=0` 时标记 `dead`，按 R7 结算 20000×连击系数，清空全部敌弹（每发 +5），`result='clear'`、`state.boss=null`，产生 `{type:'clear', score, cleared}` 事件；`clear` 后模拟冻结。

### R7 计分、连击与事件

- 击杀分：`round(ENEMY_KINDS[kind].score * (1 + min(combo, 50) * 0.02))`，其中 `combo` 是击杀前的值；随后 `kills++`、`combo++`、`comboTimer=2.5`，产生 `{type:'kill', kind, x, y, gain}` 事件。
- 每步末尾若 `combo>0`，`comboTimer -= dt`，`<=0` 时 `combo=0`。
- 其他加分：擦弹 +10/发；炸弹清弹 +10/发；受击近身清弹 +5/发；阶段切换/击败 Boss 清弹 +5/发。
- 事件类型至少：`start`、`kill`、`hit`、`bomb`、`power`、`phase`、`clear`、`gameover`、`boss`（可增加）。事件数组超过 400 条时截断最旧的（保留最近 400 条）。
- 每步结束更新 `stats.peakBullets = max(peakBullets, 当前敌弹数)`。

### R8 弹型生成器

- `ring({x,y,count,speed,startAngle=0,radius=4,kind='orb'})`：均分整圆。
- `fan({x,y,count,spread,aimAngle,speed,radius=4,kind='needle'})`：在 `[aimAngle-spread/2, aimAngle+spread/2]` 上均分；`count=1` 时直接取 `aimAngle`。
- `wall({y,count,gapX,gapWidth,speed=160,x0=0,x1=960,radius=4,kind='wall'})`：中心点 `x0 + (i+0.5)*(x1-x0)/count`；`|x-gapX| < gapWidth/2` 的跳过；`vx=0, vy=speed`。
- `spiral({x,y,arms,phase,speed,radius=4,kind='orb'})`：`phase + i*2π/arms`。
- `aimedAngle(fromX,fromY,toX,toY)`：`atan2(toY-fromY, toX-fromX)`。

### R9 固定步进与更新顺序

- 默认 `dt = 1/60`；`step` 在 `!started || result` 时直接返回、不推进；否则先 `tick++`、`time += dt`，然后依次：
  1. 时间线生成；
  2. 自机（移动、射击、炸弹、无敌计时）；
  3. 敌机（移动、开火、Boss 移动/开火/阶段检查/离场清理）；
  4. 玩家子弹（移动、碰撞、击杀、Boss 阶段检查、清理）；
  5. 敌弹（移动、受击/擦弹、移出场地清理、更新 `peakBullets`）；
  6. 连击计时。
- 敌弹移出场地条件：`x < -50 || x > 1010 || y < -50 || y > 770`；玩家子弹 `y < -30` 移除。敌弹总数上限 `MAX_BULLETS = 1800`，超出的新弹直接丢弃（不计入 `bulletsSpawned`）。

### R10 画面与 HUD（浏览器）

- 960×720 画布、深色太空背景与星野；自机、三类敌人、Boss、敌弹（按弹种配色）、玩家子弹；受击/炸弹/阶段切换有可见反馈。
- HUD 至少显示：SCORE、LIVES、BOMBS、GRAZE、POWER、COMBO、时间，以及 Boss 出现时的血条与阶段。
- 标题/开始提示、暂停提示、`STAGE CLEAR` / `GAME OVER` 结算层含分数与重开提示。
- 用 `Phaser.GameObjects.Graphics` 或自绘纹理实现即可；不要求任何外部图片/音频/字体文件。帧率目标 60fps。

### R11 复现性

- 固定种子 + 固定输入序列 → 状态逐字节一致（`JSON.stringify` 相等）。
- 页面 `?seed=N` 生效；核心不含 `Math.random`、`Date`、`performance.now` 等非确定来源。

### R12 来源与许可

- 代码与素材须为本作品原创，或来源/许可证清晰可查、允许修改与再分发并允许用于 AI 训练与评测。
- 不得包含真实生产数据、凭证、个人隐私或未获授权第三方内容；运行时不得联网。
- 依赖版本锁定在 `package-lock.json`；文档注明直接依赖与许可证。

## 5. 验收与评分

在仓库根目录：

```bash
npm ci                      # 首次运行需要网络；之后可离线
npm run verify              # 核心契约测试 → starter 契约 → 整关冒烟 → 构建 → 浏览器 E2E
node acceptance/runner.mjs --target starter   # 在自己补全的 starter 上跑同一套验收
```

- `acceptance/tests/core.test.mjs`：无头 Node 契约测试（34 项，覆盖 R1–R9 的可判定部分与整关可达性）。
- `acceptance/tests/e2e.test.mjs`：无头 Chrome/Edge 真实页面测试（2 项：正常模式操作链路；`?debug=1` 快进到 Boss/通关）。
- `acceptance/tools/full-run-smoke.mjs`：整关无头冒烟（机器人无敌，仅验证时间线、Boss 三阶段与 `clear` 可达）。
- `playtest/PLAYTEST.md`：Agent 试玩方案与 100 分 rubric（通过线 70 分）；`docs/VERIFICATION.md` 记录参考实现的实测结果。
- 完成定义：上述检查全部通过；`npm run verify` 退出码 0；没有遗留 console/page error。

## 6. 约束

- 必须保留 Phaser 3.90.0 与 Vite 8，不得替换为其他引擎/构建器。
- 不得修改验收测试、`ENEMY_KINDS`、`STAGE_TIMELINE`、`constants.js` 的数值与上述导出名来“绕过”验收。
- 不要求音频、移动端、触摸、多语言、存档、排行榜；不得为此引入需要联网的外部服务。
- 不得复制或搬运未授权素材；画面与代码不要求第三方素材。
- 本题面是本题的原始需求；验收口径以 `acceptance/` 与 `playtest/` 为准。

## 7. 建议实现顺序

1. `patterns.js`（纯函数，先用无头测试跑通几何）。
2. `game-core.js`：`spawnEnemy` → 时间线 → 自机 → 敌机 → 子弹碰撞 → 计分/事件。
3. 核心测试（`node --test acceptance/tests/core.test.mjs`）逐条通过。
4. `GameScene`：绘制、输入、HUD、结算层与钩子；跑 E2E。
5. 整关冒烟与试玩 rubric 自评；补文档。
