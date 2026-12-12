# 验收充气玩具版

先确定要验证的行为。改出题规则时检查数字和答案，改视角时还要点到画面里的菜。仅修改文档时核对路径、命令和版本归属即可。

## 本地检查

使用 Node.js 22 安装锁定版本的依赖。`npm run check` 依次运行 Vitest、TypeScript 检查和 Vite 生产构建。

```sh
npm ci
npm run check
```

需要浏览器验证时，让第一个终端持续提供刚构建的 `dist/`。

```sh
python -m http.server --bind 127.0.0.1 --directory dist 4175
```

在另一个终端的 Python 虚拟环境中安装 Playwright。已有可用的 Chrome 或 Chromium 时，可以跳过浏览器安装。

```sh
python -m pip install playwright==1.57.0
python -m playwright install chromium
python tests/practice-browser.py
python tests/three-browser.py
python tests/arithmetic-browser-evidence.py
```

[浏览器测试配置](../tests/browser_support.py)默认连接 `http://127.0.0.1:4175`。`ARITHMETIC_URL` 可指定其他本地预览地址，`ARITHMETIC_BROWSER` 可指定浏览器可执行文件，`ARITHMETIC_EVIDENCE` 可指定截图目录。包含重置操作的测试用隔离的浏览器环境运行。

| 检查 | 主要验证内容 |
| --- | --- |
| [口算](../tests/practice-browser.py) | 混合四则、提示与重练、两步运算、键盘和触屏输入，练习前后菜园进度不变 |
| [三维与回退](../tests/three-browser.py) | WebGL 2 启动，答题和浇水，人为触发上下文丢失，切到 Canvas 后继续操作，刷新后核对存档 |
| [五关实玩](../tests/arithmetic-browser-evidence.py) | 兼容画面中的桌面和触屏操作、照料、收菜、看表、分篮、通关和重置 |

[GitHub Verify](../.github/workflows/verify.yml) 在 PR 和主分支上执行构建与浏览器检查。以对应提交的结果为准。三维脚本使用 SwiftShader 验证绘制路径，真实设备的流畅程度需要另测。

## 看画面，也要点到菜

- **开场与生长**。在同一关比较收成预览、播种、浇水、虫害和成熟。开场菜篮应为空。果蔬的高光应随视角变化，菜地保留柔和的起伏和压痕。湿土、干土与空地要能区分。
- **手势与可读性**。在桌面和竖屏手机上转动、缩放后，分别点最远和最近的菜。划过一排菜苗，确认只有经过的地块得到浇灌。拖动草地时，画面应转动，邻近的菜不应被误浇。检查角落里的操作是否被按钮挡住。打开两步题，确认数字、运算符、说明和输入区在小屏仍清楚。
- **存档与资源**。按[旧存档检查](../UPGRADE_NOTES.md#旧存档)核对跨版本续玩。改渲染调度时再检查隐藏、恢复、退出和重新进入，避免同一页面存在两套绘制循环。
- **证据范围**。记录提交、浏览器、视口与实际渲染路径。画面比较固定关卡、播种阶段、相机和天气。性能比较另记设备、像素比、帧耗时与绘制次数。注明未能测试的条件。

## 发布后抽查

仅在实际部署后，核对发布版本和正式网址。在正式页面检查本次改动的入口、画面、输入和返回路径，确认实际启用的渲染方式，查看页面异常与资源加载错误。使用现有玩家的浏览器时，避免为验证而重置进度、收菜或提交练习成绩。
