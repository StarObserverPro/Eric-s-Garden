# 两版菜园怎样对照

| 对象 | 位置 | 用途 |
| --- | --- | --- |
| 充气玩具版 | 当前检出的这份代码 | Three.js、WebGL 2、充气果蔬、彩泥地面和圆体界面 |
| 第 10 版归档 | [archive/v10-vgpu](https://github.com/StarObserverPro/Eric-s-Garden/tree/archive/v10-vgpu) | 固定保存旧版代码、依赖、操作说明与测试 |
| 正式站点 | [Eric 的秘密菜园](https://erics-garden.starobserverpro.chatgpt.site) | 继续使用同一网址，正式入口为 Three.js 版 |

第 10 版的 GitHub 基线为 [`fb5677e14a607d3ccdc99673b7f565779d2bb3f6`](https://github.com/StarObserverPro/Eric-s-Garden/commit/fb5677e14a607d3ccdc99673b7f565779d2bb3f6)。旧版的 vgpu、WebGPU、着色器校验、设备诊断和界面规范都随这个提交保存。当前分支只维护 Three.js 主画面和 Canvas 2D 兼容画面，当前[验收方法](docs/VERIFICATION.md)适用于这两条路径。

## 这次改了什么

以前的设备调试项退出了主界面。新版的三维果蔬用曲面塑形，共享同种作物在相同生长阶段的模型。光滑的外皮反射亮光，彩泥地保留压痕和颗粒，浇过水的地块颜色更深。镜头转动时，根据每块地的投影重新定位触摸区域。

一块地上显示什么与能否收菜分开处理。播种前，用半透明轮廓标出每块地的种植目标。播种后，各种苗的叶形、宽度和朝向各有不同。浇水和赶虫完成时「长大」亮起，成熟后果蔬旁出现星光。预览不会给菜篮加数，与菜园进度相关的题目按本关目标和实际记录出题。切换到兼容画面时，玩家接着照料原来的菜地。

## 同一页切换两个版本

在当前仓库执行下面的命令。脚本核对旧版提交，分别构建两版，再把两份可以离线玩的网页放进 `dist-compare/`。如果已经建好旧版工作目录，略过前两条命令。

```sh
git fetch origin archive/v10-vgpu
git worktree add --detach ../eric-garden-v10 fb5677e14a607d3ccdc99673b7f565779d2bb3f6
npm ci
npm --prefix ../eric-garden-v10 ci
npm run compare -- ../eric-garden-v10
```

- `Eric-Garden-Compare.html` 顶部可以切换「新版」和「旧版」。在同一页，只有选中的版本会运行。切换会重新打开游戏，保留浏览器已保存的种菜进度和口算记录。未提交的输入不会保留。重置会同时影响这两版的试玩进度。建议在本地打开，别放到正式站点的同一来源。
- `Eric-Garden-Three.html` 只有新版，不显示切换栏。只需要这份文件时，在新版目录装好依赖，执行 `npm run compare` 即可。
- 离线打包会将字体、图片和原版的 SVG 图标嵌入网页。归档工作目录和正式部署产物都不受影响。在禁止本地存储的浏览器里，建议改用下面的本地服务。

“第 10 版”指归档时的站点发布版本。归档代码里的 npm 版本是 `2.1.0`，本次 Three.js 重写的 npm 版本是 `3.0.0`。

## 并排试玩

在充气玩具版的仓库根目录执行。如已按上一节检出旧版，略过前两条命令。第二份工作目录从归档基线检出，使用自己的依赖和端口。两边都用 Node.js 22。

```sh
git fetch origin archive/v10-vgpu
git worktree add --detach ../eric-garden-v10 fb5677e14a607d3ccdc99673b7f565779d2bb3f6
npm ci
npm run dev -- --strictPort
```

另开一个终端，从同一仓库根目录运行下面的命令。

```sh
cd ../eric-garden-v10
npm ci
npx vite --host 127.0.0.1 --port 4174 --strictPort
```

分别打开[充气玩具版](http://127.0.0.1:4173/)和[第 10 版](http://127.0.0.1:4174/)。新版开场展示虚线目标，成熟后再看果蔬造型。两边都播种后，再比较同一块地的干湿、生长、收菜和口算题。新版地址加 `?canvas=1` 只能切到新版兼容画面。

## 旧存档

沿用 `eric-secret-garden-r2` 保存关卡、照料、收获和分篮，沿用 `eric-garden-practice-v1` 保存练习设置、统计、待练算式和已计分的固定题目编号。旧版的 `flowers` 对应答对题数，升级后接着累计。每到下一个整十题才弹出奖励提醒。相同浏览器配置、相同来源下可继续原有进度。端口不同，浏览器会分别保存，两边试玩互不影响。

要检查升级能否续玩，可以用独立测试配置在同一协议、主机和端口先运行旧版，完成几次操作后关闭旧页面并停掉旧服务，再从同一地址启动新版。核对关卡、菜篮、待练题目和进行中的分篮。不要在真实玩家的存档上测试重置。
