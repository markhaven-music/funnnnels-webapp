#!/usr/bin/env python3
"""MIDI DRUMS BIBLE Collector Box artwork for TrepStar (USB on demand, Amaray case), made 2026-12-14.

TrepStar's specs (their templates page, read 2026-12-14): RGB, 300 dpi, JPG or BMP for the case (trimmed about 2 mm an
edge, keep text 5 mm in), PNG or JPG for the stick logo ("start with a 450x150 image", stretched to fit, white prints
as clear). The case sizes below are the standard Amaray DVD wrap (10.75 x 7.25 in with a 0.55 in spine): check them
against TrepStar's own template when the project is set up, and move the panels if theirs differ.

  python3 -I tools/bible_box_art.py <out dir>
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1] if len(sys.argv) > 1 else "box-art"
os.makedirs(OUT, exist_ok=True)
DPI = 300
W, H = int(10.75 * DPI), int(7.25 * DPI)  # 3225 x 2175
SPINE = int(0.55 * DPI)
BACK = (W - SPINE) // 2
FRONT_X = BACK + SPINE
F = "/usr/share/fonts/opentype/inter/"
BLACK = F + "InterDisplay-Black.otf"
BOLD = F + "Inter-Bold.otf"
SEMI = F + "Inter-SemiBold.otf"
REG = F + "Inter-Regular.otf"
GOLD = [(255, 225, 77), (245, 184, 0), (185, 137, 0)]
font = lambda path, size: ImageFont.truetype(path, size)


def gold_text(img, xy, text, f, anchor="mm", spacing=0):
    """Text filled with the box's gold gradient (top light, bottom dark)."""
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).text(xy, text, font=f, fill=255, anchor=anchor)
    box = mask.getbbox()
    if not box:
        return
    grad = Image.new("RGB", img.size)
    gd = ImageDraw.Draw(grad)
    top, bot = box[1], box[3]
    for y in range(top, bot + 1):
        t = (y - top) / max(1, bot - top)
        a, b = (GOLD[0], GOLD[1]) if t < .5 else (GOLD[1], GOLD[2])
        u = t * 2 if t < .5 else (t - .5) * 2
        gd.line([(box[0], y), (box[2], y)], fill=tuple(int(a[i] + (b[i] - a[i]) * u) for i in range(3)))
    img.paste(grad, (0, 0), mask)


def background(w, h):
    img = Image.new("RGB", (w, h), (10, 10, 10))
    d = ImageDraw.Draw(img)
    for y in range(h):  # the box's front: #1b1b1b at the top to #0a0a0a at the bottom
        c = int(27 - 17 * y / h)
        d.line([(0, y), (w, y)], fill=(c, c, c))
    return img


def center_text(d, cx, y, text, f, fill):
    d.text((cx, y), text, font=f, fill=fill, anchor="mm")


def wrap():
    img = background(W, H)
    d = ImageDraw.Draw(img)
    fx, fw = FRONT_X, W - FRONT_X
    cx = fx + fw // 2
    # front
    d.rectangle([fx, 0, W, 10], fill=GOLD[1])
    center_text(d, cx, 300, "GRIND STUDIO", font(SEMI, 46), (150, 150, 150))
    center_text(d, cx, 640, "MIDI DRUMS", font(BLACK, 190), (255, 255, 255))
    gold_text(img, (cx, 930), "BIBLE", font(BLACK, 420))
    d.rectangle([cx - 520, 1185, cx + 520, 1191], fill=GOLD[1])
    center_text(d, cx, 1290, "COLLECTOR BOX", font(BOLD, 92), (205, 205, 205))
    center_text(d, cx, 1420, "ONLY 10 EXIST", font(SEMI, 60), (150, 150, 150))
    center_text(d, cx, 1820, "THE WHOLE PACK  +  SECRET HOOKS  +  SECRET MIDI DRUMS", font(SEMI, 40), (190, 190, 190))
    center_text(d, cx, 1890, "ONLY ON THIS STICK", font(BOLD, 40), GOLD[1])
    # spine (reads top to bottom)
    sp = Image.new("RGB", (H, SPINE), (8, 8, 8))
    sd = ImageDraw.Draw(sp)
    sd.text((140, SPINE // 2), "MIDI DRUMS", font=font(BLACK, 82), fill=(255, 255, 255), anchor="lm")
    gold_text(sp, (700, SPINE // 2), "BIBLE", font(BLACK, 82), anchor="lm")
    sd.text((H - 140, SPINE // 2), "COLLECTOR BOX  ·  GRIND STUDIO", font=font(BOLD, 52), fill=(170, 170, 170), anchor="rm")
    img.paste(sp.rotate(-90, expand=True), (BACK, 0))
    # back
    x0, bx = 160, BACK // 2
    center_text(d, bx, 230, "WHAT'S ON THE STICK", font(BOLD, 60), GOLD[1])
    rows = [
        ("THE WHOLE PACK", "30,720 beats in 48 styles. Every beat a full song, part by part, in MIDI. 1,206,210 MIDI files and 1,920 MP3 previews."),
        ("BONUS #1  EXODUS", "210 hip-hop beats that never came out. 21 styles."),
        ("BONUS #2  REVELATION", "270 beats that never came out. 27 more styles."),
        ("SECRET MIDI DRUMS", "40 beats in 8 styles that are not in the pack. Not in any download."),
        ("SECRET HOOKS", "40 hooks, one written for each secret beat. Melody, chords, both."),
    ]
    y = 400
    for title, body in rows:
        gold = title.startswith("SECRET")
        d.text((x0, y), title, font=font(BLACK, 54), fill=GOLD[1] if gold else (255, 255, 255))
        y += 80
        words, line = body.split(), ""
        for w in words:  # wrap to the panel
            t = (line + " " + w).strip()
            if d.textlength(t, font=font(REG, 40)) > BACK - 2 * x0:
                d.text((x0, y), line, font=font(REG, 40), fill=(175, 175, 175)); y += 56; line = w
            else:
                line = t
        d.text((x0, y), line, font=font(REG, 40), fill=(175, 175, 175)); y += 110
    d.line([(x0, H - 330), (BACK - x0, H - 330)], fill=(60, 60, 60), width=3)
    d.text((x0, H - 260), "Any DAW. Royalty-free.", font=font(SEMI, 42), fill=(200, 200, 200))
    d.text((x0, H - 195), "thegrind.studio", font=font(SEMI, 42), fill=(130, 130, 130))
    d.text((BACK - x0, H - 228), "1 OF 10", font=font(BLACK, 80), fill=GOLD[1], anchor="rm")
    return img


def inside():
    img = background(W, H)
    d = ImageDraw.Draw(img)
    half = W // 2
    # left: how to start
    lx = 220
    d.text((lx, 260), "START HERE", font=font(BLACK, 96), fill=(255, 255, 255))
    steps = [
        "Copy everything on the stick to your computer.",
        "Unzip the pack where your DAW finds it.",
        "Open 1. Full Song Beats, pick a style, and drag the FULL SONG file onto a drum rack.",
        "Want only the hook? Every section and every part is its own file.",
        "Don't know where to start? The MP3 previews let you hear every beat first.",
    ]
    y = 470
    for i, s in enumerate(steps, 1):
        d.text((lx, y), f"{i}", font=font(BLACK, 64), fill=GOLD[1])
        words, line, yy = s.split(), "", y + 8
        for w in words:
            t = (line + " " + w).strip()
            if d.textlength(t, font=font(REG, 44)) > half - lx - 330:
                d.text((lx + 110, yy), line, font=font(REG, 44), fill=(200, 200, 200)); yy += 62; line = w
            else:
                line = t
        d.text((lx + 110, yy), line, font=font(REG, 44), fill=(200, 200, 200))
        y = yy + 120
    # right: the secret folder
    rx = half + 220
    gold_text(img, (rx, 260), "THE SECRET FOLDER", font(BLACK, 96), anchor="la")
    lines = [
        "You are one of 10 people who have it.",
        "",
        "Open SECRET on the stick. Inside:",
        "40 beats in 8 styles that are not in the pack:",
        "Jerk, Sexy Drill, Brazilian Phonk, Pluggnb,",
        "Afro Drill, Shatta, Bouyon, Hardstyle.",
        "",
        "And 40 hooks, one for each of those beats,",
        "in the same key and tempo. Drop the hook on",
        "a synth, the beat on a drum rack, and you",
        "have a song started in a minute.",
        "",
        "They are not in any download. When the 10",
        "boxes are gone, nobody gets them again.",
    ]
    y = 500
    for l in lines:
        d.text((rx, y), l, font=font(REG, 48), fill=(200, 200, 200)); y += 72
    d.text((W - 220, H - 200), "GRIND STUDIO", font=font(BOLD, 48), fill=(130, 130, 130), anchor="ra")
    return img


def usb_logo():
    w, h = 1350, 450  # TrepStar's 450x150, at 3x
    img = Image.new("RGB", (w, h), (12, 12, 12))
    d = ImageDraw.Draw(img)
    d.text((w // 2, 125), "MIDI DRUMS", font=font(BLACK, 130), fill=(255, 255, 255), anchor="mm")
    gold_text(img, (w // 2, 310), "BIBLE", font(BLACK, 230), anchor="mm")
    return img


def mock(wrap_img):
    """A small picture of the front and back side by side, to look at, not to print."""
    m = wrap_img.resize((W // 3, H // 3))
    return m


wrap_img = wrap()
wrap_img.save(os.path.join(OUT, "Amaray case wrap (back, spine, front) 3225x2175.jpg"), quality=97, dpi=(DPI, DPI))
inside().save(os.path.join(OUT, "Amaray inside panel 3225x2175.jpg"), quality=97, dpi=(DPI, DPI))
usb_logo().save(os.path.join(OUT, "USB stick logo 1350x450.png"), dpi=(DPI, DPI))
mock(wrap_img).save(os.path.join(OUT, "preview - case wrap.jpg"), quality=88)
print("written to", OUT)
