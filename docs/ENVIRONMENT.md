# 运行环境与复现

## 1. 已验证环境

| 项 | 值 |
| --- | --- |
| 操作系统 | Windows 11 家庭版 中文版 |
| Node.js | v24.14.0 |
| npm | 11.9.0 |
| 浏览器 | Google Chrome 159.0.8154.113（无头模式，SwiftShader/Canvas 回退） |
| Phaser | 3.90.0（`reference/`、`starter/` 依赖） |
| Vite | 8.4.6 |
| playwright-core | 1.66.1（根依赖，仅 E2E） |
| 验收运行器 | Node 内置 `node:test` |

最低 Node：Vite 8 要求 Node ≥ 20.19（或 ≥ 22.12）。推荐 Node 22/24 LTS。

## 2. 安装

仓库有两个需要安装依赖的 npm 工程（外加根目录的验收依赖）：

```bash
npm ci                    # 根：playwright-core
npm --prefix reference ci # 参考成品：phaser + vite
npm --prefix starter ci   # 起始工程：phaser + vite（做题时在 starter 内运行）
```

- 三个工程各有 `package-lock.json`，版本被锁定；`npm ci` 需要访问 npm registry。安装完成后，运行构建、测试与试玩不需要网络。
- `npm run verify` 会自动检查并补齐根与 `reference/` 的依赖（首次仍需网络）。
- 不需要全局安装 Phaser、Playwright 浏览器或任何 CLI 工具。E2E 使用**本机已安装的 Chrome/Edge**（`playwright-core` 不下载浏览器）。

## 3. 运行参考成品

```bash
npm --prefix reference run dev       # 开发服务器，默认 http://localhost:5173
npm --prefix reference run build     # 生成 reference/dist
npm --prefix reference run preview   # 预览构建产物
```

或者只做构建，然后用任意静态服务器托管 `reference/dist/`（如 `npx serve`）。不要用 `file://` 直接打开 `dist/index.html`（ES module 与绝对路径资源会被浏览器限制）。E2E 自带零依赖静态服务器，不占用固定端口。

## 4. 验收

```bash
npm ci
npm run verify
```

`verify` 依次执行：

1. 依赖检查/安装（根 + `reference/`）；
2. `node --test acceptance/tests/core.test.mjs`（34 项，约 0.2s）；
3. `node --test starter/tests/contract.test.mjs`（3 项，约 0.05s）；
4. `node acceptance/tools/full-run-smoke.mjs`（整关，约 55ms 模拟 + Node 启动）；
5. `npm --prefix reference run build`（约 0.5s）；
6. `node --test acceptance/tests/e2e.test.mjs`（2 项，约 21s，含等待自然 GAME OVER）。

只跑某一步：

```bash
npm test                 # 根脚本：核心 + starter 契约
npm run smoke            # 整关冒烟
npm run build            # 构建 reference
npm run test:e2e         # 浏览器验收（需先 build）
node acceptance/runner.mjs --target starter   # 验收补全后的 starter
```

截图默认不写入；需要重生成 `docs/screenshots/` 时设置 `SHUMUP_SHOTS=1` 再跑 E2E（POSIX：`SHUMUP_SHOTS=1 npm run test:e2e`；PowerShell：`$env:SHUMUP_SHOTS="1"; npm run test:e2e`）。

验收补全后的 starter：

```bash
node acceptance/runner.mjs --target starter
# 或（POSIX）：SHUMUP_TARGET="$PWD/starter" npm run verify
# 或（PowerShell）：$env:SHUMUP_TARGET="$PWD\starter"; npm run verify
```

`--target` 目录需有 `package.json`、`build` 脚本、`src/core/{constants,rng,patterns,game-core}.js`、`index.html`。

## 5. 浏览器

- E2E 按以下顺序找浏览器：`CHROME_PATH` 环境变量 → Windows 常见 Chrome/Edge 路径 → `/usr/bin/chromium(-browser)` / `google-chrome` → macOS Chrome 默认路径。都找不到会明确报错并提示设置 `CHROME_PATH`。
- 无头 Chrome 使用 `--disable-gpu --enable-unsafe-swiftshader`；Phaser 会按需回退到 Canvas 渲染。
- 已验证 Chrome 159 无头；Firefox/Safari 未验证。其他桌面 Chromium（Edge/Chromium）应可用，但请以实际为准。

## 6. 常见问题

| 现象 | 处理 |
| --- | --- |
| `npm run test:e2e` 报错找不到 `dist/index.html` | 先执行 `npm --prefix reference run build` |
| 找不到 Chrome/Edge | 安装浏览器或设置 `CHROME_PATH` 指向可执行文件 |
| `npm run verify` 安装依赖失败 | 首次运行需要网络；检查 npm registry/代理后重试。锁文件与版本见各 `package-lock.json` |
| Node 报语法/引擎不兼容 | 升级到 Node ≥ 20.19（推荐 22/24） |
| 无头环境无 WebGL | 已加 SwiftShader 参数；仍失败时 Phaser 会回退到 Canvas，不影响逻辑验收 |
| 端口冲突 | E2E 使用随机端口的临时服务器；`npm run dev` 可用 `-- --port <n>` 指定 |

## 7. 性能与确定性说明

- 核心模拟固定 1/60 步长；状态无时钟/无 `Math.random`；同种子 + 同输入逐字节可复现。
- 本机实测：整关 9727 tick 约 53ms（约 0.0055ms/tick）；300s 静置 + 无敌（Boss 未击杀，18000 tick）约 55ms，峰值敌弹 172；浏览器端到端 2 项约 21s（大部分是等待自然 GAME OVER 与浏览器启动）。
- 60fps 是目标，不是所有硬件的保证；测试环境未出现卡顿，未在低端设备上测量。
