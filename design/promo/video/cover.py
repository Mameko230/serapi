# -*- coding: utf-8 -*-
"""Bilibili-style cover for the Serapi feature-preview video."""
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

import render as R

V = Path(os.environ.get("SERAPI_VIDEO_WORK") or (Path(os.environ.get("TEMP", ".")) / "serapi-video"))
OUT = V / "out" / "serapi-preview-cover.png"

fr = R.bg_paper.copy()
d = ImageDraw.Draw(fr, "RGBA")

# brand row
ic = R.icon_at(64)
fr.alpha_composite(ic, (72, 54))
d.text((154, 60), "Serapi", font=R.font(48, True), fill=(31, 45, 39, 255))

# big copy
d.text((84, 190), "少切几次窗口，", font=R.font(92, True), fill=(31, 45, 39, 255))
d.text((84, 312), "多翻一句。", font=R.font(92, True), fill=(44, 99, 83, 255))
d.rounded_rectangle([88, 452, 330, 512], radius=30, fill=(201, 106, 52, 235))
d.text((116, 464), "功能预览", font=R.font(32, True), fill=(255, 249, 240, 255))
d.text((88, 540), "给 memoQ WebTrans 用的", font=R.font(32), fill=(70, 86, 78, 255))
d.text((88, 584), "桌面翻译工作台", font=R.font(32), fill=(70, 86, 78, 255))
d.text((88, 900), "免费 · 开源（MIT） · Windows 10/11", font=R.font(30), fill=(70, 86, 78, 255))
d.text((88, 952), "github.com/Mameko230/serapi", font=R.font(34, True), fill=(44, 99, 83, 255))

# app screenshot
shot = R.shots["ref"].resize((1220, 695), Image.LANCZOS)
mask = Image.new("L", shot.size, 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, 1219, 694], radius=20, fill=255)
shadow = Image.new("RGBA", (R.W, R.H), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle([650, 250, 650 + 1220, 250 + 695], radius=30, fill=(18, 32, 26, 110))
fr.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(24)))
fr.paste(shot, (640, 230), mask)
d = ImageDraw.Draw(fr, "RGBA")
d.rounded_rectangle([640, 230, 1860, 925], radius=20, outline=(44, 99, 83, 90), width=2)

OUT.parent.mkdir(parents=True, exist_ok=True)
fr.convert("RGB").save(OUT, optimize=True)
print("wrote", OUT, OUT.stat().st_size)
