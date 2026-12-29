# 第三方依赖与许可证（Third-Party）

本仓库不随附第三方源码或素材。以下依赖由 npm 按 `package-lock.json` 安装；版本与本机实测一致。

| 依赖 | 版本 | 许可证 | 用途 | 获取位置 | 是否随仓库分发 |
| --- | --- | --- | --- | --- | --- |
| [phaser](https://github.com/phaserjs/phaser) | 3.90.0 | MIT | 浏览器游戏引擎（渲染、输入、场景） | npm registry；`reference/package-lock.json`、`starter/package-lock.json` | 否（安装时获取） |
| [vite](https://github.com/vitejs/vite) | 8.4.6 | MIT | 开发服务器与生产构建 | npm registry；同上 | 否 |
| [playwright-core](https://github.com/microsoft/playwright) | 1.66.1 | Apache-2.0 | 无头浏览器 E2E 驱动（使用本机 Chrome/Edge，不下载浏览器） | npm registry；根 `package-lock.json` | 否 |

## 运行环境（非分发组件）

| 组件 | 说明 |
| --- | --- |
| Node.js ≥ 20.19 | 运行测试、构建与 runner；不随仓库分发 |
| Google Chrome / Microsoft Edge / Chromium | E2E 与试玩浏览器；不随仓库分发 |
| Windows 11 / Linux / macOS | 验证环境为 Windows 11；其他系统未实机验证 |

## 说明

- 三个依赖的许可证均允许使用、复制、修改、再分发与商业使用；Apache-2.0 的 playwright-core 仅用于验收测试，不进入最终游戏运行时。
- 各依赖的完整许可证文本随 npm 包分发（`node_modules/<pkg>/LICENSE*`）；本仓库不复制其源码或许可证正文，仅作清单与链接。
- `package-lock.json` 锁定上述版本，含 integrity 哈希；`npm ci` 会按锁文件安装。
- 无第三方图片、音频、字体、图标、地图或代码片段；无 CDN/在线服务。
- 本仓库的所有原创代码与文档以 MIT 发布，见根 `LICENSE`；对客户的额外授权见 `RIGHTS.md`。
