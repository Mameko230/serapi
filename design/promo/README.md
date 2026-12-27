# Serapi 宣传图

> 当前 README 顶部链接的是 `assets/serapi-preview-2.5.7.mp4`（80 秒、1080p、30fps、lo-fi 配乐、无旁白），封面为 `assets/serapi-preview-2.5.7-cover.png`。成片使用隔离 profile 中的合成演示数据。本页下方保留的是上一版 98 秒带旁白视频及原有截图的生产说明。

`assets/serapi-demo-2.5.7.png`、`assets/serapi-editor-2.5.7.png`、`assets/serapi-rail-2.5.7.png` 来自 Serapi 2.5.7 工作区的真实截图（纸白主题、无背景图），演示状态由 `state.js` 在页面里临时生成。

- 画面是应用自己渲染的 UI；没有手绘、拼贴或修图。
- 段文本取自 memoQ 测试文档的句子，去掉测试编号和测试残留后拼成 10 段演示数据。
- 项目名、文件名、审校人、日期、进度、翻译记忆条目都是合成的演示信息（`Project Aurora`、`chapter_03.xlsx`、`审校 A` 等）。
- 不包含真实项目名、文件名、账号、GUID、服务器地址或客户正文。

## 重新生成

1. 用一次性 profile 启动 Serapi，打开测试文档，并带远程调试参数：

   ```powershell
   Serapi.exe --remote-debugging-port=9228 --remote-allow-origins=http://127.0.0.1:9228
   ```

   需要工作区已显示测试文档的前 20 段：`state.js` 会从第 11、17 段取 `<color>`、`<sprite>` 两种 Tag 样式。不要用日常 profile。

2. 另开一个终端，截图：

   ```powershell
   node design/promo/capture.js
   ```

   脚本会刷新工作区页、套用演示状态，截两张原图到 `design/promo/raw/`：
   `hero-raw.png`（参考页签）和 `qa-raw.png`（检查页签）。
   它只改页面内存，不写 memoQ；截完刷新一下工作区（`Ctrl+R`）即可离开演示状态。

3. 生成最终图片：

   ```powershell
   python design/promo/compose.py
   ```

   `compose.py` 只加纸色渐变背景、圆角和阴影，再按固定比例裁出首图、编辑器细节和 QA 细节三张。

## 上一版功能预览视频（98 秒，保留）

`assets/serapi-preview.mp4`（1 分 38 秒，1920×1080，带旁白）和封面 `assets/serapi-preview-cover.png` 用同一套演示状态生成：拍下参考 / QA / QA 定位 / 雾青 / 石墨五个界面状态，加上编辑器和词典裁切图，用 Pillow 逐帧渲染成 30fps，再由 ffmpeg 编码为 H.264 + AAC。旁白由 Windows 中文 TTS 合成，配乐和点击音也是程序合成的。

视频的生成脚本和时间轴在 [`video/`](video/README.md)。

## 注意

- 参考截图是 1600×912 工作区、1.5 倍缩放（2400×1368）。换窗口大小或缩放后要同步修改 `compose.py` 的裁切框。
- 演示状态会清掉页面的定时器来避免同步把数据改回去（`state.js`）。只用于截图，不要把这套脚本接到日常使用流程里。
- 改演示文案就编辑 `state.js` 里的 `rows`、`qa`、`demoHits`，重新跑第 2、3 步。
- README 里的三张截图用带版本号的文件名。重新生成截图或发版时，另存为新文件名并更新 README 引用；GitHub raw 对同一路径缓存 300 秒，换文件名才能让读者立即拿到新图（文档链接守卫不接受 `?v=` 参数）。
