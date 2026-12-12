# Eric 的秘密菜园 · 充气玩具版

把蔬菜种进彩泥地里，数一数还差几块没浇水，等收齐一篮，再试试怎么分才一样多。五关里会陆续见到胡萝卜、番茄、玉米、南瓜、生菜和草莓。

这个分支用 Three.js 和 WebGL 2 绘制菜园。没有 WebGL 2 的设备可以用 Canvas 2D 继续玩。[第 10 版源码和文档](https://github.com/StarObserverPro/Eric-s-Garden/tree/archive/v10-vgpu)保存在同一仓库。[新旧版对照](UPGRADE_NOTES.md)介绍了如何在同一页切换两版，或并排试玩同一关。

## 从第一篮开始

1. 播种前能预览这一关的收成，菜篮仍是空的。点「播种」让小苗钻出地面。
2. 选「浇水」，点一块地或连续划过几块地。浇够水就让小苗长大。有虫时选「赶虫」，再点有虫的菜。中途停下也不会枯萎。
3. 菜熟后选「收菜」摘下蔬菜。点右上角的小本子，看看每种还差几棵。装满时可以分篮、练口算或继续过关。

也可以直接点主按钮「浇一排」或「摘一排」。每次只处理当前这一排里还需要照料或采摘的菜。

拖动草地可以转动菜园，双指或滚轮控制远近。找不到刚才那块地时，点「回到正面」。齿轮里能看菜园日记、开关音效、选择兼容画面。

## 练口算

第一关要种 3 棵胡萝卜和 4 棵番茄。点「菜园口算」，默认就从 `3 + 4` 开始。播种后，可以数种满的两排，每排 4 棵。收齐 10 棵菜，还可以试试平均分给两个篮子。

- **每组 5 题**，可以用菜园里的数，也可以练 20 以内或 100 以内的题。既有四则混合、单项和两步题，也能专练加减或乘除。减法不会出现负数，除法都能整除。
- **点选或填数**都可以。电脑上也能用数字键、退格和回车。听题依赖设备上的中文语音。看过提示可以再试，答对后自己翻到下一题。
- **口算小本本**分别记录独立答对和做完的题数。答错或看过提示的算式会留下，最多保留 24 道。下次独立答对，就从待练列表移出。

口算随时能关，不计时，不影响收菜和过关。进度和练习记录保存在当前浏览器。**确认重新开始会同时清空这两份记录。**

## 本地运行

使用 Node.js 22。在仓库根目录运行以下命令，然后打开 Vite 打印的地址，默认是 [localhost:4173](http://localhost:4173/)。

```sh
npm ci
npm run dev
```

在地址末尾加上 [`?canvas=1`](http://localhost:4173/?canvas=1) 可单独检查兼容画面。`npm run check` 会运行单元测试、类型检查和生产构建。单独构建可用 `npm run build`。`npm run compare` 可以另存一份新版离线网页。网站只需托管 `dist/` 中的静态文件。

## 开发入口

| 要改什么 | 从哪里看 |
| --- | --- |
| 关卡、照料、收获、分篮 | [菜园模型](src/game/model.ts)、[数量与分配](src/game/arithmetic.ts) |
| 出题、错题与统计 | [题目生成](src/game/practice.ts)、[口算记录](src/game/practice-book.ts)、[练习界面](src/ui/practice.ts) |
| 操作和弹窗 | [应用入口](src/main.ts)、[界面组件](src/ui/) |
| 画面、镜头和点击位置 | [视图接口](src/render/view.ts)、[调度与回退](src/render/runtime.ts)、[三维菜园](src/render/three.ts)、[兼容画面](src/render/flat.ts) |
| 果蔬和地面造型 | [充气果蔬](src/render/toys.ts)、[彩泥菜地](src/render/clay.ts) |

[开发约定](AGENTS.md) · [验收方法](docs/VERIFICATION.md) · [合并与发布](docs/RELEASE_WORKFLOW.md)

## 字体

圆体字使用 [资源圆体 CN Heavy 0.990](https://github.com/CyanoHao/Resource-Han-Rounded/releases) 的本地 WOFF2 子集，子集名为 GardenRound，附[字体版权及 SIL OFL 许可](public/fonts/OFL.txt)。未包含的字使用设备字体。
