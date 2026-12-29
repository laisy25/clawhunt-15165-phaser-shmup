# 来源与制作过程（Provenance）

## 1. 概览

| 项 | 说明 |
| --- | --- |
| 制作时间 | 2026-12-26（投标阶段原型）→ 2026-12-29（完整题包与最终验证） |
| 制作人 | Lai Siyu（Git 身份见仓库提交记录；AI 编程助手参与起草与验证，见 `AI_DEVLOG.md`） |
| 场景性质 | 公开的 AI 编码能力评测题（虚构/合成题目），不是真实客户生产项目、不是真实委托案例 |
| 外部素材 | 无。无图片、音频、字体、关卡数据、地图、第三方代码文件 |
| 真实数据 | 无。种子、分数与截图均为合成 |
| 客户原文 | 未复制。`task/TASK.md` 为自撰题面，只对应“弹幕射击；Phaser；专家级；完整题包”的交付目标 |

## 2. 文件来源

| 路径 | 来源 | 说明 |
| --- | --- | --- |
| `task/TASK.md` | 本单原创 | 自撰原始需求与验收口径 |
| `reference/src/core/constants.js`、`rng.js`、`patterns.js`、`game-core.js`、`bot.js` | 本单原创 | 模拟核心；`rng.js` 为公开 mulberry32 算法的独立实现（见下） |
| `reference/src/scenes/GameScene.js`、`main.js`、`index.html` | 本单原创 | Phaser 3 场景与程序化绘制 |
| `starter/**` | 本单原创 | 常量、RNG、初始状态与占位场景；`patterns.js`、核心与场景为待实现桩 |
| `acceptance/**` | 本单原创 | 34 项核心测试、2 项 E2E、整关冒烟、runner；测试中的期望值由题面规格推导并经参考实现验证 |
| `playtest/PLAYTEST.md` | 本单原创 | Agent 试玩方案与 rubric |
| `docs/**` | 本单原创 | 环境、验证、来源、许可、设计/开发/试玩记录 |
| `docs/screenshots/*.png` | 本机生成 | 由 `acceptance/tests/e2e.test.mjs` 对参考成品实际运行后由 Playwright 截图；未后期合成画面内容 |
| `LICENSE` | 标准 MIT 文本 | 版权人 Lai Siyu，2026 |
| `package-lock.json`（根、reference、starter） | npm 生成 | 锁定版本；含 integrity 哈希 |

## 3. 关于 mulberry32

`rng.js` 实现的是公开文档中常见的 mulberry32 伪随机数算法（33 位整数运算、乘加混合），代码由本项目从算法描述独立编写；测试中的 3 个参考值（seed=1）与公开实现一致，仅用于验证实现正确性。没有拷贝任何第三方源文件。该算法本身是数学算法，不构成受版权保护的作品；本实现以 MIT 许可发布。

## 4. 依赖与外部代码

- `phaser@3.90.0`、`vite@8.4.6`、`playwright-core@1.66.1` 由 npm 按 `package-lock.json` 安装，**源码未复制进本仓库**，运行时/构建时/验收时引用。
- 许可证与链接见 `THIRD_PARTY.md`。
- 除上述依赖外，未使用任何 CDN、在线素材、外部 API、字体文件或代码片段。

## 5. 制作过程

1. **2026-12-26**：完成可运行垂直切片（核心 + 场景 + 15 项测试 + 1 项 E2E + 整关冒烟），并修复浮点时间线、`draw()` 中时钟引用、死亡敌人清理、标题布局、弹丸可读性等缺陷（记录见 `AI_DEVLOG.md`）。
2. **2026-12-29**：把原型拆分为 `starter/`（待实现）与 `reference/`（成品）；新增目标可切换的验收加载器、34 项核心测试、2 项 E2E、`?debug=1` 验收快进、`getOverlay()` 钩子、runner、文档与授权；完成最终验证（`VERIFICATION.md`）。
3. 本仓库的 Git 历史保留上述两个阶段的提交；不重写历史、不强推。

## 6. 声明

- 仓库内容不含真实生产数据、有效凭证、个人隐私或无权对外交付的第三方内容。
- 画面素材均为程序化绘制；截图是运行结果，不含外部图片。
- 作者保证有权以 MIT 许可发布上述原创内容，并按 `RIGHTS.md` 向客户授予 AI 训练/评测等使用权。
