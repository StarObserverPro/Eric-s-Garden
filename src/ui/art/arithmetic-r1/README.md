# 口算图形素材

这里保留项目原有的四张 SVG 图稿及其衍生图形。[来源记录](provenance.json)标明原稿与产物的校验值。原稿由项目提供，不含第三方图片或字体。

[当前界面](../../arithmetic-art.ts)使用 [arithmetic-toys.svg](../../arithmetic-toys.svg) 中重绘的十二种充气果蔬、数字底板、运算符和答题反馈图案。数字本身由文字显示，算式同时提供完整的可读标签。菜地中的三维果蔬由[玩具模型](../../../render/toys.ts)绘制。

[旧版图形](runtime.svg)与原稿一并保留，供对照和复查，新版运行时不加载。在仓库根目录运行 `python3 scripts/prepare-arithmetic-art.py`，可从 [source/](source/) 中的原稿重新生成 `runtime.svg` 和 `provenance.json`。脚本离线运行，不会改动充气图标。原始除号图稿有两条横线，衍生图形修正为一横和上下两点。[测试](../../../../tests/arithmetic-learning.test.ts)检查原稿、产物校验值及除号形状。
