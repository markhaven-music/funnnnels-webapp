#!/usr/bin/env python3
"""The MIDI DRUMS BIBLE sales page's pictures and sounds, made from the pack's own files (2026-12-13, owner: "10x più
premium", Drum Kit structure with Cymatics' minimalism, no 3D boxes). Every roll on the page is a real file of the pack.

Run with the pack tools' venv (it has mido):
  ~/Desktop/"MIDI Drum Kit 2 Tools"/.venv/bin/python tools/bible_page_art.py

Writes public/funnels/midi-drums-bible/v2/: rolls/*.svg (full song, every part, each style's hook) + audio/*.mp3 (the
pack's own 45-second previews: a tour of the whole song) + app/(funnels)/midi-drums-bible/art.json (what the page lists).
"""
import json, os, shutil, sys
import mido

PACK = "/Volumes/T7/Dropbox/FFUNK/Tripwires Companies/Grind Studio/02. All products/18. MIDI Drum Kit Vol.2/MIDI DRUMS BIBLE"
EXODUS = "/Volumes/T7/Dropbox/FFUNK/Tripwires Companies/Grind Studio/02. All products/20. EXODUS (MIDI DRUMS BIBLE bonus)/EXODUS"
REVELATION = "/Volumes/T7/Dropbox/FFUNK/Tripwires Companies/Grind Studio/02. All products/21. REVELATION (MIDI DRUMS BIBLE bonus)/REVELATION"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public/funnels/midi-drums-bible/v2")
DATA = os.path.join(ROOT, "app/(funnels)/midi-drums-bible/art.json")

ROWS = ["Kick", "808", "Snare", "Clap", "Closed Hat", "Open Hat", "Perc"]
YELLOW, WHITE = "#d9b56c", "#ffffff"


def notes(path):
    """Every note of a multi-track file: (row, start step, length in steps, velocity), 16 steps a bar."""
    mf = mido.MidiFile(path)
    step = mf.ticks_per_beat / 4
    out, total = [], 0
    for tr in mf.tracks:
        name = (tr.name or "").strip()
        row = next((r for r in ROWS if name.lower() == r.lower() or name.lower().endswith(r.lower())), None)
        t, on = 0, {}
        for m in tr:
            t += m.time
            total = max(total, t)
            if row is None:
                continue
            if m.type == "note_on" and m.velocity > 0:
                on[m.note] = (t, m.velocity)
            elif m.type in ("note_off", "note_on") and m.note in on:
                s, v = on.pop(m.note)
                out.append((row, s / step, max(0.5, (t - s) / step), v))
    return out, round(total / step / 16)


def svg(ns, bars, rows=None, hot=None, w=8.0, h=12, gap=5):
    """A piano roll: one row per drum that plays, a bar line every bar. `hot` = bar ranges drawn yellow."""
    rows = rows or [r for r in ROWS if any(n[0] == r for n in ns)]
    W, H = bars * 16 * w, len(rows) * (h + gap) - gap
    p = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:g} {H}" preserveAspectRatio="none">']
    for b in range(1, bars):
        p.append(f'<rect x="{b * 16 * w:g}" y="0" width="1" height="{H}" fill="#fff" fill-opacity=".07"/>')
    for row, s, ln, v in ns:
        if row not in rows:
            continue
        y = rows.index(row) * (h + gap)
        bar = int(s // 16)
        c = YELLOW if hot and any(a <= bar < b for a, b in hot) else WHITE
        op = 0.35 + 0.65 * min(1, v / 120)
        width = max(w * 0.7, min(ln, 8) * w - 1.5)
        p.append(f'<rect x="{s * w:.1f}" y="{y}" width="{width:.1f}" height="{h}" rx="1.5" fill="{c}" fill-opacity="{op:.2f}"/>')
    p.append("</svg>")
    return "".join(p), rows


def beat_dir(style, n=1):
    d = os.path.join(PACK, "1. Full Song Beats", style)
    name = sorted(x for x in os.listdir(d) if f"_Beat{n:02d}_" in x)[0]
    return os.path.join(d, name), name


def main():
    os.makedirs(os.path.join(OUT, "rolls"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "audio"), exist_ok=True)
    data = {}

    # 1. Trap beat 1, the full song (72 bars), the hooks in yellow
    d, base = beat_dir("Trap")
    ns, bars = notes(os.path.join(d, f"{base} - FULL SONG (72 bars).mid"))
    form = [["Intro", 4], ["Verse", 8], ["Verse", 8], ["Hook", 8], ["Verse", 8], ["Verse", 8], ["Hook", 8], ["Bridge", 8], ["Hook", 8], ["Outro", 4]]
    hot, at = [], 0
    for name, b in form:
        if name == "Hook":
            hot.append((at, at + b))
        at += b
    s, rows = svg(ns, bars, hot=hot, w=2.2, h=14, gap=6)
    open(os.path.join(OUT, "rolls/full-song.svg"), "w").write(s)
    data["full"] = {"file": f"{base} - FULL SONG (72 bars).mid", "bars": bars, "rows": rows, "form": form, "bpm": int(base.split("_")[-1][:-3])}
    shutil.copy(os.path.join(PACK, "4. MP3 Previews", "Trap", base + ".mp3"), os.path.join(OUT, "audio/trap-1.mp3"))

    # 2. every part of the same beat, as its own file
    parts = [
        ("Intro", f"{base} - 1 Intro (4 bars).mid"),
        ("Verse", f"{base} - 2 Verse (8 bars).mid"),
        ("Pre-Hook", f"More Sections/{base} - 07 Pre-Hook (4 bars).mid"),
        ("Hook", f"{base} - 3 Hook (8 bars).mid"),
        ("Hook lift", f"More Sections/{base} - 08 Hook - Lift after 4 (8 bars).mid"),
        ("Switch-Up", f"More Sections/{base} - 10 Switch-Up (8 bars).mid"),
        ("Breakdown", f"More Sections/{base} - 11 Breakdown (8 bars).mid"),
        ("Bridge", f"{base} - 4 Bridge (8 bars).mid"),
        ("Outro", f"{base} - 5 Outro (4 bars).mid"),
    ]
    data["parts"] = []
    for name, f in parts:
        ns, bars = notes(os.path.join(d, f))
        s, _ = svg(ns, bars, rows=ROWS, w=4.0, h=9, gap=4)
        slug = name.lower().replace(" ", "-")
        open(os.path.join(OUT, f"rolls/part-{slug}.svg"), "w").write(s)
        data["parts"].append({"name": name, "slug": slug, "bars": bars, "file": os.path.basename(f)})

    # 3. ten styles: beat 1's hook as a strip + the pack's own preview of the whole song
    styles = ["Trap", "Drill", "Boom Bap", "Jersey Club", "Afrobeats", "Amapiano", "Reggaeton", "UK Garage", "House", "Drum and Bass"]
    data["styles"] = []
    for st in styles:
        d2, b2 = beat_dir(st)
        hook = next(x for x in os.listdir(d2) if " - 3 " in x and x.endswith(".mid"))
        ns, bars = notes(os.path.join(d2, hook))
        s, _ = svg(ns, min(bars, 4), w=6.0, h=10, gap=4)
        slug = st.lower().replace(" ", "-")
        open(os.path.join(OUT, f"rolls/style-{slug}.svg"), "w").write(s)
        shutil.copy(os.path.join(PACK, "4. MP3 Previews", st, b2 + ".mp3"), os.path.join(OUT, f"audio/style-{slug}.mp3"))
        data["styles"].append({"name": st, "slug": slug, "bpm": int(b2.split("_")[-1][:-3]), "beat": b2})

    # 4. the bonuses: three styles each, beat 1 of the bonus, the hook + the bonus's own preview
    data["bonus"] = {}
    for key, root, sts in (("exodus", EXODUS, ["Trap", "Drill", "Phonk"]), ("revelation", REVELATION, ["Afrobeats", "Amapiano", "UK Garage"])):
        data["bonus"][key] = []
        full = next(x for x in os.listdir(root) if "Full Song" in x)
        prev = next(x for x in os.listdir(root) if "MP3" in x or "Preview" in x)
        for st in sts:
            sd = os.path.join(root, full, st)
            bd = sorted(os.listdir(sd))[0]
            hook = next(x for x in os.listdir(os.path.join(sd, bd)) if " - 3 " in x and x.endswith(".mid"))
            ns, bars = notes(os.path.join(sd, bd, hook))
            s, _ = svg(ns, min(bars, 4), w=6.0, h=10, gap=4)
            slug = f"{key}-{st.lower().replace(' ', '-')}"
            open(os.path.join(OUT, f"rolls/{slug}.svg"), "w").write(s)
            mp3 = os.path.join(root, prev, st, bd + ".mp3")
            shutil.copy(mp3, os.path.join(OUT, f"audio/{slug}.mp3"))
            data["bonus"][key].append({"name": st, "slug": slug, "bpm": int(bd.split("_")[-1][:-3]), "beat": bd})

    json.dump(data, open(DATA, "w"), indent=1)
    print(json.dumps({k: (len(v) if isinstance(v, list) else v if k != "full" else v["bars"]) for k, v in data.items()}, default=str))


if __name__ == "__main__":
    sys.exit(main())
