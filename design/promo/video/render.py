# -*- coding: utf-8 -*-
"""Render the Serapi feature-preview video (1920x1080, 30 fps).

Frames are painted with Pillow and piped as raw RGB into ffmpeg.
Usage:
    python render.py --at 12.5          # write one preview frame
    python render.py --contact 2,8,...  # contact sheet preview
    python render.py --video           # render the whole video
"""
import os
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

from timeline import DURS, STARTS, SCENES, TOTAL, FPS, W, H

V = Path(os.environ.get("SERAPI_VIDEO_WORK") or (Path(os.environ.get("TEMP", ".")) / "serapi-video"))
REPO = Path(__file__).resolve().parents[3]
OUT = V / "out"
OUT.mkdir(parents=True, exist_ok=True)

REG = r"C:\Windows\Fonts\msyh.ttc"
BOLD = r"C:\Windows\Fonts\msyhbd.ttc"

INK = (31, 45, 39)
MUTED = (108, 122, 113)
JADE = (44, 99, 83)
JADE_SOFT = (222, 236, 227)
ACCENT = (201, 106, 52)
PAPER = (247, 242, 233)
PAPER2 = (226, 238, 230)
DARK = (22, 38, 33)
DARK2 = (30, 50, 43)


def F(size, bold=False):
    return ImageFont.truetype(BOLD if bold else REG, int(size))


_fonts = {}


def font(size, bold=False):
    key = (int(size), bold)
    if key not in _fonts:
        _fonts[key] = F(size, bold)
    return _fonts[key]


def ease(p):
    p = max(0.0, min(1.0, p))
    return p * p * (3 - 2 * p)


def ease_out(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3


def span(t, start, length):
    """0..1 progress of a fade window."""
    return ease((t - start) / max(1e-6, length))


def grad(top, bottom, glow=None):
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rows = np.array(top, dtype=np.float32)[None, :] * (1 - y) + np.array(bottom, dtype=np.float32)[None, :] * y
    img = np.repeat(rows[:, None, :], W, axis=1)
    if glow:
        cx, cy, radius, strength = glow
        xs = np.arange(W, dtype=np.float32)[None, :]
        ys = np.arange(H, dtype=np.float32)[:, None]
        d = np.sqrt((xs - cx * W) ** 2 + (ys - cy * H) ** 2)
        fall = np.clip(1 - d / (radius * max(W, H)), 0, 1) ** 2
        img = img + (255 - img) * (fall * strength)[:, :, None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


# --- precomputed assets -----------------------------------------------------
raw = {k: Image.open(V / f"{k}.png").convert("RGB") for k in ("ref", "qa", "qa-focus", "theme-mist", "theme-graphite")}

CARD = (210, 112, 1500, 855)  # x, y, w, h
_s = CARD[2] / 2400.0
shots = {k: im.resize((CARD[2], CARD[3]), Image.LANCZOS) for k, im in raw.items()}

card_mask = Image.new("L", (CARD[2], CARD[3]), 0)
ImageDraw.Draw(card_mask).rounded_rectangle([0, 0, CARD[2] - 1, CARD[3] - 1], radius=18, fill=255)

shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle(
    [CARD[0] + 6, CARD[1] + 14, CARD[0] + CARD[2] + 6, CARD[1] + CARD[3] + 14],
    radius=30, fill=(18, 32, 26, 90),
)
shadow = shadow.filter(ImageFilter.GaussianBlur(22))

bg_paper = grad((247, 242, 233), (226, 238, 230), (0.42, 0.25, 0.75, 0.45))
bg_dark = grad((33, 53, 45), (18, 31, 27), (0.7, 0.15, 0.6, 0.08))

icon = Image.open(REPO / "electron" / "assets" / "icon-256.png").convert("RGBA")


def icon_at(size):
    return icon.resize((size, size), Image.LANCZOS)


def cc(cs_box):
    """CSS pixel box (1600x912 screenshot) -> frame box on the standard card."""
    x, y, w, h = cs_box
    kx = CARD[2] / 1600.0
    ky = CARD[3] / 912.0
    return (CARD[0] + x * kx, CARD[1] + y * ky, w * kx, h * ky)


# CSS coords (1600x912) of regions in the workspace screenshot.
CSS_SEG = (14, 104, 306, 799)
CSS_EDITOR = (330, 104, 822, 799)
CSS_RAIL = (1162, 104, 424, 799)
CSS_QA_TAB = (1219, 115, 46, 30)
CSS_QA_GROUP = (1177, 205, 395, 102)
CSS_QA_ITEM = (1179, 244, 391, 30)
CSS_HITS = (1163, 155, 423, 645)
CSS_COMMAND = (590, 56, 420, 32)
CSS_LINE4 = (340, 414, 772, 34)


def label(d, xy, text, size=25, fg=JADE, bg=(252, 248, 240, 242), border=(44, 99, 83, 70), pad=(14, 6), alpha=255):
    f = font(size, True)
    tw = d.textlength(text, font=f)
    x, y = xy
    w = int(tw + pad[0] * 2)
    h = int(size + pad[1] * 2 + 4)
    d.rounded_rectangle([x, y, x + w, y + h], radius=h // 2,
                        fill=(bg[0], bg[1], bg[2], min(alpha, bg[3])),
                        outline=(border[0], border[1], border[2], min(alpha, border[3])), width=1)
    d.text((x + pad[0], y + pad[1] - 1), text, font=f, fill=(fg[0], fg[1], fg[2], alpha))
    return (x, y, w, h)


def glow_box(d, box, alpha=255, color=JADE, width=4, radius=14):
    x, y, w, h = box
    d.rounded_rectangle([x, y, x + w, y + h], radius=radius,
                        outline=(color[0], color[1], color[2], alpha), width=width)


def caption(d, text, alpha=255, y=1008):
    f = font(30)
    tw = int(d.textlength(text, font=f))
    x = (W - tw) // 2
    pad = 26
    d.rounded_rectangle([x - pad, y - 8, x + tw + pad, y + 44], radius=18,
                        fill=(22, 34, 29, int(215 * alpha / 255)))
    d.text((x, y - 2), text, font=f, fill=(250, 246, 238, alpha))
    return


def chapter(d, num, title, alpha=255):
    f = font(30, True)
    d.text((70, 42), f"{num}", font=f, fill=(44, 99, 83, alpha))
    d.text((116, 42), title, font=f, fill=(31, 45, 39, alpha))
    d.line([(70, 88), (116 + d.textlength(title, font=f), 88)], fill=(44, 99, 83, int(alpha * 0.45)), width=2)
    sf = font(22)
    d.text((W - 72, 50), "Serapi · 功能预览", font=sf,
           fill=(108, 122, 113, min(alpha, 200)), anchor="ra")


def brand(d, alpha=255, x=70, y=42, size=42):
    ic = icon_at(int(size * 1.05))
    a = ic.split()[3].point(lambda v: int(v * alpha / 255))
    ic.putalpha(a)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cv.alpha_composite(ic, (x, y))
    d._image.alpha_composite(cv)
    d.text((x + size * 1.25, y + size * 0.1), "Serapi", font=font(size, True),
           fill=(31, 45, 39, alpha))


def card_frame(base_key="ref", blend_to=None, blend=0.0):
    img = shots[base_key]
    if blend_to is not None and blend > 0:
        img = Image.blend(img, shots[blend_to], max(0.0, min(1.0, blend)))
    return img


def put_card(frame, key="ref", blend_to=None, blend=0.0, alpha=255, dy=0, mask_alpha=1.0):
    img = card_frame(key, blend_to, blend)
    mask = card_mask if mask_alpha >= 1 else card_mask.point(lambda v: int(v * mask_alpha))
    frame.alpha_composite(shadow)
    frame.paste(img, (CARD[0], CARD[1] + int(dy)), mask)


def cursor_at(d, x, y, alpha=255, pressed=0.0):
    # classic white arrow pointer
    pts = [(0, 0), (0, 38), (10, 29), (17, 49), (25, 46), (18, 27), (30, 27)]
    sc = 1.12
    poly = [(x + px * sc, y + py * sc) for px, py in pts]
    d.polygon(poly, fill=(252, 250, 245, alpha), outline=(24, 34, 29, alpha))
    # click ripple
    if pressed and 0 < pressed < 1:
        r = 10 + 55 * pressed
        d.ellipse([x - r, y - r, x + r, y + r], outline=(204, 105, 60, int(alpha * (1 - pressed) * 0.9)), width=5)
        d.ellipse([x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6],
                  outline=(204, 105, 60, int(alpha * (1 - pressed) * 0.45)), width=3)


def move_pt(p0, p1, p):
    p = ease_out(p)
    return (p0[0] + (p1[0] - p0[0]) * p, p0[1] + (p1[1] - p0[1]) * p)


# --- scenes -----------------------------------------------------------------
def scene_hook(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    brand(d, 255, 76, 58, 40)
    sf = font(24)
    d.text((W - 80, 70), "功能预览 · v2.5.7", font=sf, fill=(108, 122, 113, 210), anchor="ra")
    a1 = span(t, 0.35, 0.6)
    p1 = ease_out((t - 0.35) / 0.6)
    d.text((132, 335 + int(26 * (1 - p1))), "翻译的时候，", font=font(104, True),
           fill=(31, 45, 39, int(255 * a1)))
    a2 = span(t, 1.05, 0.6)
    p2 = ease_out((t - 1.05) / 0.6)
    y2 = 480 + int(22 * (1 - p2))
    f2 = font(64, True)
    d.text((136, y2), "最累的，往往", font=f2, fill=(31, 45, 39, int(255 * a2)))
    x2 = 136 + d.textlength("最累的，往往", font=f2)
    d.text((x2, y2), "不是文字本身。", font=f2, fill=(44, 99, 83, int(255 * a2)))
    # growing underline
    p3 = ease_out((t - 1.5) / 0.7)
    if p3 > 0:
        d.rounded_rectangle([136, y2 + 84, 136 + int(760 * p3), y2 + 92], radius=4, fill=(201, 106, 52, 170))
    a3 = span(t, 2.2, 0.6)
    d.text((136, 780), "给 memoQ WebTrans 用的桌面翻译工作台", font=font(30), fill=(108, 122, 113, int(230 * a3)))
    return fr


def scene_pain(t, dur):
    fr = bg_dark.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    d.text((70, 44), "为什么做 Serapi", font=font(30, True), fill=(170, 196, 180, 240))
    d.text((W - 72, 50), "Serapi · 功能预览", font=font(22), fill=(140, 166, 151, 190), anchor="ra")
    rows = [
        ("01", "看一眼原文，再去找译文和术语。"),
        ("02", "数一数这一段有几个 Tag，有没有漏？"),
        ("03", "翻完才发现：字数超了，术语没用上。"),
    ]
    starts = [0.7, 3.2, 5.4]
    for i, (num, txt) in enumerate(rows):
        a = span(t, starts[i], 0.5)
        if a <= 0:
            continue
        y = 250 + i * 128
        d.rounded_rectangle([118, y, 204, y + 78], radius=16,
                            fill=(44, 99, 83, int(180 * a)), outline=(134, 190, 160, int(120 * a)), width=2)
        d.text((161, y + 39), num, font=font(30, True), fill=(236, 246, 236, int(255 * a)), anchor="mm")
        d.text((238, y + 15), txt, font=font(44, True), fill=(244, 242, 231, int(255 * a)))
    a = span(t, 8.0, 0.7)
    if a > 0:
        d.line([(118, 668), (1780, 668)], fill=(210, 200, 170, int(80 * a)), width=2)
        d.text((118, 720), "每件都不难。一天下来，", font=font(44, True), fill=(235, 232, 220, int(255 * a)))
        x = 118 + d.textlength("每件都不难。一天下来，", font=font(44, True))
        d.text((x, 720), "注意力被切得很碎。", font=font(44, True), fill=(235, 180, 90, int(255 * a)))
    caption(d, "切原文、切译文、查术语……一件都不难，一天下来却很耗神。", 255, y=1008)
    return fr


def scene_reveal(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    chapter(d, "01", "一个窗口，翻完一段")
    card_a = span(t, 0.0, 0.5)
    dy = int(30 * (1 - ease_out(t / 0.5)))
    put_card(fr, "ref", alpha=255, dy=dy, mask_alpha=max(0.01, card_a))
    d = ImageDraw.Draw(fr, "RGBA")
    # highlight three regions as the voice names them
    regions = [
        (cc(CSS_SEG), "段列表", 1.1, (38, 116, 92)),
        (cc(CSS_EDITOR), "原文 · 译文", 3.2, (38, 116, 92)),
        (cc(CSS_RAIL), "翻译记忆 · 术语 · QA", 5.3, (38, 116, 92)),
    ]
    ends = [3.15, 5.25, 999.0]
    for (box, text, at, col), end_at in zip(regions, ends):
        a = span(t, at, 0.45) * (1 - span(t, end_at, 0.35)) if end_at < 900 else span(t, at, 0.45)
        if a <= 0:
            continue
        glow_box(d, box, int(235 * a), col, width=4)
        label(d, (box[0], box[1] - 42), text, size=25, alpha=int(255 * a))
    caption(d, "左边段列表，中间原文和译文，右边是翻译记忆、术语和检查。")
    return fr


def keycap(d, x, y, text, alpha=255, size=24):
    f = font(size, True)
    tw = d.textlength(text, font=f)
    w, h = int(tw + 30), size + 22
    d.rounded_rectangle([x, y, x + w, y + h], radius=12,
                        fill=(252, 248, 240, int(238 * alpha / 255)),
                        outline=(44, 99, 83, int(120 * alpha / 255)), width=2)
    d.text((x + 15, y + 7), text, font=f, fill=(31, 45, 39, alpha))


def scene_confirm(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    chapter(d, "02", "确认之后，会再核验一次")
    put_card(fr, "ref")
    d = ImageDraw.Draw(fr, "RGBA")
    # place the shortcut chips in the empty lower half of the editor card
    a = span(t, 0.6, 0.4)
    if a > 0:
        chips = ["Ctrl+S 保存", "Ctrl+Enter 确认", "Shift+Enter 拒绝"]
        fk = font(22, True)
        widths = [d.textlength(c, font=fk) + 30 for c in chips]
        gap = 26
        total = sum(widths) + gap * (len(chips) - 1)
        xk = int(905 - total / 2)
        for i, c in enumerate(chips):
            keycap(d, xk, 640, c, int(255 * a), size=22)
            xk += widths[i] + gap
    a = span(t, 3.6, 0.5)
    if a > 0:
        steps = ["「待核验」", "读回状态", "确认成功"]
        f = font(26, True)
        widths = [d.textlength(s, font=f) + 30 for s in steps]
        gap = 46
        total = sum(widths) + gap * (len(steps) - 1)
        x = int(905 - total / 2)
        for i, step in enumerate(steps):
            d.rounded_rectangle([x, 730, x + widths[i], 780], radius=14,
                                fill=(44, 99, 83, int((120 + 40 * i) * a)),
                                outline=(44, 99, 83, int(180 * a)), width=1)
            d.text((x + 15, 740), step, font=f, fill=(250, 248, 240, int(255 * a)))
            x += widths[i]
            if i < len(steps) - 1:
                d.text((x + 8, 731), "→", font=f, fill=(44, 99, 83, int(220 * a)))
                x += gap
    caption(d, "Ctrl+Enter 保存并确认；受理后先显示「待核验」，读回状态后才算确认。")
    return fr


def scene_qa(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    chapter(d, "03", "边翻边查")
    # states: 0..1.7 ref, cursor moves; 1.7..7.1 qa; 7.1..dur qa-focus
    click1 = 1.72
    click2 = 7.15
    if t < click1:
        put_card(fr, "ref")
    elif t < click2:
        bl = ease((t - click1) / 0.28)
        put_card(fr, "ref", "qa", bl)
    else:
        bl = ease((t - click2) / 0.26)
        put_card(fr, "qa", "qa-focus", bl)
    d = ImageDraw.Draw(fr, "RGBA")
    # cursor move to QA tab, click, then move to first issue
    qa_tab = cc(CSS_QA_TAB)
    qa_center = (qa_tab[0] + qa_tab[2] / 2, qa_tab[1] + qa_tab[3] / 2)
    qa_item = cc(CSS_QA_ITEM)
    item_center = (qa_item[0] + qa_item[2] / 2 + 40, qa_item[1] + qa_item[3] / 2)
    if t < 0.4:
        pos = (1480, 830)
    elif t < 1.45:
        pos = move_pt((1480, 830), qa_center, (t - 0.4) / 1.05)
    elif t < 5.8:
        pos = qa_center
    elif t < 7.0:
        pos = move_pt(qa_center, item_center, (t - 5.8) / 1.2)
    else:
        pos = item_center
    pressed1 = (t - click1) / 0.45 if 0 <= t - click1 < 0.45 else 0
    pressed2 = (t - click2) / 0.45 if 0 <= t - click2 < 0.45 else 0
    a_cur = span(t, 0.25, 0.3)
    cursor_at(d, pos[0], pos[1], alpha=int(255 * a_cur), pressed=max(pressed1, pressed2))
    # highlight QA group after the tab click
    a = span(t, 2.1, 0.4)
    if a > 0 and 2.1 < t < click2 + 0.2:
        box = cc(CSS_QA_GROUP)
        glow_box(d, box, int(235 * a), (201, 106, 52), width=4)
        label(d, (box[0], box[1] - 44), "2 个数字问题", size=25, fg=(160, 70, 34), alpha=int(255 * a))
    # highlight the jumped editor line
    a = span(t, click2 + 0.5, 0.4)
    if a > 0:
        box = cc(CSS_LINE4)
        glow_box(d, box, int(235 * a), (201, 106, 52), width=4)
        label(d, (box[0] + box[2] - 200, box[1] - 42), "点一下，跳到这一行", size=24,
              fg=(160, 70, 34), alpha=int(255 * a))
    caption(d, "数字、Tag、术语、字数，写完就查；点一下，直接跳到那一行。只提醒，不替你改。")
    return fr


def scene_tags(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    chapter(d, "04", "Tag 和词典")
    # editor crop, scaled
    ed = Image.open(V / "editor-crop.png").convert("RGB")
    ew = 1180
    eh = int(ed.height * ew / ed.width)
    ed = ed.resize((ew, eh), Image.LANCZOS)
    emask = Image.new("L", ed.size, 0)
    ImageDraw.Draw(emask).rounded_rectangle([0, 0, ew - 1, eh - 1], radius=16, fill=255)
    # shadow under crop
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([76, 212, 76 + ew + 8, 176 + eh + 14], radius=24, fill=(18, 32, 26, 80))
    sh = sh.filter(ImageFilter.GaussianBlur(18))

    a_ed = 1.0 if t < 6.9 else max(0.0, 1 - (t - 6.9) / 0.3)
    if a_ed > 0:
        sh.putalpha(sh.getchannel("A").point(lambda v: int(v * a_ed)))
        fr.alpha_composite(sh)
        mask = emask.point(lambda v: int(v * a_ed)) if a_ed < 1 else emask
        fr.paste(ed, (60, 180), mask)
    d = ImageDraw.Draw(fr, "RGBA")
    if t < 7.5:
        a = span(t, 0.5, 0.4)
        # arrow labels to the right of the editor crop
        label(d, (1280, 226), "颜色 / 粗体 / 占位符", size=24, alpha=int(255 * a))
        d.text((1280, 278), "都是看得懂的小标签", font=font(34, True), fill=(31, 45, 39, int(255 * a)))
        d.text((1280, 340), "换行直接换行；", font=font(28), fill=(70, 86, 78, int(255 * a)))
        d.text((1280, 386), "按 F9，插入还缺的 Tag。", font=font(28), fill=(70, 86, 78, int(255 * a)))
        a2 = span(t, 1.8, 0.4)
        if a2 > 0:
            # outline around the Tag line (line 2 of the editor crop)
            x0 = 60 + int(0.03 * ew)
            y0 = 180 + int(0.30 * eh)
            glow_box(d, (x0, y0, int(ew * 0.78), int(eh * 0.105)), int(210 * a2), (201, 106, 52), width=4)
    # dictionary card pops up
    a_dict = span(t, 6.9, 0.45)
    if a_dict > 0:
        dc = Image.open(V / "dict-crop.png").convert("RGB")
        dw = 1000
        dh = int(dc.height * dw / dc.width)
        dc = dc.resize((dw, dh), Image.LANCZOS)
        dm = Image.new("L", dc.size, 0)
        ImageDraw.Draw(dm).rounded_rectangle([0, 0, dw - 1, dh - 1], radius=18, fill=255)
        y = 515
        sh2 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh2).rounded_rectangle([440, y + 12, 440 + dw + 8, y + dh + 22], radius=26, fill=(18, 32, 26, 80))
        fr.alpha_composite(sh2.filter(ImageFilter.GaussianBlur(20)))
        fr.paste(dc, (440, y), dm if a_dict >= 1 else dm.point(lambda v: int(v * a_dict)))
        d = ImageDraw.Draw(fr, "RGBA")
        label(d, (440, y - 50), "选中日语词 → 右边直接出释义", size=26, alpha=int(255 * a_dict))
    caption(d, "Tag 变成看得懂的小标签；选中日语词，右边就有词典释义。")
    return fr


def scene_lookup(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    chapter(d, "05", "翻译记忆和术语")
    put_card(fr, "ref")
    d = ImageDraw.Draw(fr, "RGBA")
    a = span(t, 0.5, 0.4)
    if a > 0:
        box = cc(CSS_RAIL)
        glow_box(d, box, int(210 * a), (38, 116, 92), width=4)
        label(d, (box[0] + 46, box[1] + 580), "双击插入 / Ctrl+1…9", size=23, alpha=int(255 * a))
    a = span(t, 5.8, 0.4)
    if a > 0:
        box = cc(CSS_COMMAND)
        glow_box(d, box, int(235 * a), (201, 106, 52), width=4)
        label(d, (box[0] + 30, box[1] - 48), "Ctrl+K · 查这个词以前在哪些句子里出现过", size=24,
              fg=(160, 70, 34), alpha=int(255 * a))
    caption(d, "翻译记忆和术语就在右边，双击插入；Ctrl+K 查这个词出现过哪些句子。")
    return fr


def scene_themes(t, dur):
    fr = bg_paper.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    chapter(d, "06", "按你的习惯来")
    change1 = 1.6
    change2 = 3.5
    if t < change1:
        put_card(fr, "ref")
        name, fg, bg = "纸白", (31, 45, 39), (250, 246, 238)
    elif t < change2:
        bl = ease((t - change1) / 0.35)
        put_card(fr, "ref", "theme-mist", bl)
        name, fg, bg = "雾青", (31, 45, 39), (232, 240, 240)
    else:
        bl = ease((t - change2) / 0.35)
        put_card(fr, "theme-mist", "theme-graphite", bl)
        name, fg, bg = "石墨", (240, 244, 238), (32, 45, 40)
    d = ImageDraw.Draw(fr, "RGBA")
    name_w = d.textlength(name, font=font(26, True)) + 28
    label(d, (int(W / 2 - name_w / 2), 34), name, size=26, fg=fg, bg=(*bg, 245), border=(44, 99, 83, 100))
    caption(d, "纸白、雾青、石墨，三套配色，按你的习惯来。")
    return fr


def scene_outro(t, dur):
    fr = bg_dark.copy()
    d = ImageDraw.Draw(fr, "RGBA")
    a = span(t, 0.25, 0.6)
    ic = icon_at(190)
    ic.putalpha(ic.split()[3].point(lambda v: int(v * a)))
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cv.alpha_composite(ic, ((W - 190) // 2, 200))
    fr.alpha_composite(cv)
    d = ImageDraw.Draw(fr, "RGBA")
    d.text((W // 2, 470), "Serapi", font=font(120, True), fill=(246, 242, 230, int(255 * a)), anchor="ma")
    a2 = span(t, 0.9, 0.5)
    d.text((W // 2, 610), "少切几次窗口，多翻一句。", font=font(44, True), fill=(190, 212, 197, int(255 * a2)), anchor="ma")
    a3 = span(t, 1.7, 0.5)
    d.text((W // 2, 706), "免费 · 开源（MIT） · Windows 10/11", font=font(32), fill=(230, 224, 200, int(255 * a3)), anchor="ma")
    d.text((W // 2, 766), "github.com/Mameko230/serapi", font=font(38, True), fill=(240, 228, 194, int(255 * a3)), anchor="ma")
    a4 = span(t, 2.5, 0.6)
    d.text((W // 2, 988), "功能预览 · 演示数据", font=font(22), fill=(130, 158, 142, int(255 * a4)), anchor="ma")
    return fr


SCENE_FUNCS = [scene_hook, scene_pain, scene_reveal, scene_confirm, scene_qa, scene_tags, scene_lookup, scene_themes, scene_outro]


def frame_at(t):
    # local time + scene index
    idx = 0
    for i, (s, e) in enumerate(SCENES):
        if s <= t < e:
            idx = i
            break
    else:
        idx = len(SCENES) - 1 if t >= SCENES[-1][0] else 0
    s, e = SCENES[idx]
    fr = SCENE_FUNCS[idx](t - s, e - s)
    # short fade-in from the scene's own background at the boundary (avoid hard cut)
    lt = t - s
    if lt < 0.22 and idx > 0:
        bg = bg_paper if idx not in (1, 8) else bg_dark
        fr = Image.blend(bg, fr, 0.55 + 0.45 * ease(lt / 0.22))
    return fr.convert("RGB")


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--at", type=float)
    ap.add_argument("--contact")
    ap.add_argument("--video", action="store_true")
    args = ap.parse_args()

    if args.at is not None:
        fr = frame_at(args.at)
        p = OUT / f"frame-{args.at:.1f}.png"
        fr.save(p)
        print("wrote", p)
        return

    if args.contact:
        times = [float(x) for x in args.contact.split(",")]
        cols = 3
        rows = math.ceil(len(times) / cols)
        tw, th = 640, 360
        sheet = Image.new("RGB", (cols * tw, rows * th), (30, 30, 30))
        for i, tt in enumerate(times):
            im = frame_at(tt).resize((tw, th), Image.LANCZOS)
            sheet.paste(im, ((i % cols) * tw, (i // cols) * th))
        p = OUT / "contact.png"
        sheet.save(p)
        print("wrote", p)
        return

    if args.video:
        import subprocess
        ff = os.environ.get("FFMPEG") or r"C:\软件\downkyi\ffmpeg.exe"
        audio = V / "mix.wav"
        out = OUT / "serapi-preview.mp4"
        cmd = [ff, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
               "-i", str(audio), "-c:v", "libx264", "-preset", "medium", "-crf", "19",
               "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest",
               "-movflags", "+faststart", str(out)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        n = int(round(TOTAL * FPS))
        for i in range(n):
            t = i / FPS
            fr = frame_at(t)
            proc.stdin.write(fr.tobytes())
            if i % 300 == 0:
                print(f"frame {i}/{n} t={t:.1f}s", flush=True)
        proc.stdin.close()
        code = proc.wait()
        print("ffmpeg exit", code, "->", out)


if __name__ == "__main__":
    main()
