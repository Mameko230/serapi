# Serapi 功能预览视频

成片：`assets/serapi-preview.mp4`（1 分 38 秒，1920×1080，30fps，H.264 + AAC，带中文旁白）
封面：`assets/serapi-preview-cover.png`

画面是 Serapi 2.5.7 工作区的真实截图（`design/promo/state.js` 的合成演示状态），用 Pillow 逐帧加旁白字幕、光标点击、高亮框和切换，再交给 ffmpeg 编码。旁白是 Windows 自带的中文 TTS（Microsoft Huihui Desktop），配乐和点击音由 `make_audio.py` 合成。

## 需要的工作目录

默认 `%TEMP%\serapi-video`，可用 `SERAPI_VIDEO_WORK` 覆盖。脚本从该目录读取：

- `ref.png`：纸白主题 + 参考页签（演示状态）
- `qa.png`：切到 QA 页签
- `qa-focus.png`：点 QA 问题后的聚焦状态
- `theme-mist.png`、`theme-graphite.png`：雾青 / 石墨主题
- `editor-crop.png`：`ref.png` 的 `(495,156)-(1728,840)` 裁切
- `dict-crop.png`：`ref.png` 的 `(1745,1198)-(2379,1362)` 裁切
- `voice/line01.wav` … `voice/line09.wav`：9 句中文旁白（22050 Hz 单声道；用 Microsoft Huihui Desktop 生成）

截图按 `../README.md` 的流程从一次性 profile 截取；`../capture.js` 目前只保留主流程，以上五个界面状态是这次 2.5.7 截图时补抓的重点状态。

## 生成步骤

```powershell
python make_audio.py       # TTS + 合成配乐/点击音 -> mix.wav
python render.py --video   # Pillow 逐帧 + ffmpeg -> out/serapi-preview.mp4
ffmpeg -i out/serapi-preview.mp4 -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=7 -c:a aac -b:a 192k out/serapi-preview-final.mp4
python cover.py            # 封面
```

`FFMPEG` 环境变量可以指定 ffmpeg 路径（默认回退到 `C:\软件\downkyi\ffmpeg.exe`）。

## 时间轴

`timeline.py` 由 9 段旁白的时长算出各场景起止：开场 → 痛点 → 三栏工作区 → 确认核验 → QA → Tag 和词典 → 翻译记忆/术语 → 主题 → 结尾。改旁白或文案时，要重新量 WAV 时长并更新 `DURS`，再重跑 `make_audio.py` 和 `render.py`。

`render.py --at <秒>` 输出单帧检查画面；`--contact 3,10,22,...` 输出缩略联系表。
