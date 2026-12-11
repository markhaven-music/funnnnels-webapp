#!/usr/bin/env python3
"""ORACLE's index of the MIDI DRUMS BIBLE (app/(funnels)/midi-drums-bible/oracle/README.md).

Reads the built pack ("1. Full Song Beats" and "4. MP3 Previews") and the generator's style table
(~/Desktop/MIDI Drum Kit 2 Tools/mdk2.py: STYLES bpm ranges, FAMILIES) and writes:
  oracle/beats.json  for the page: every style (name, family, tempo range) and every beat (style, number, bpm,
                     bars of its full song and extended song)
  oracle/files.json  for the server only: every beat's MIDI files, as "<folder>/<what>" after "<beat> - "
Run it again after a pack rebuild, then upload the pack folders to R2 (README.md).

  /usr/bin/python3 tools/oracle_index.py ["<pack folder>"]
"""
import json, os, re, subprocess, sys

PACK = sys.argv[1] if len(sys.argv) > 1 else "/Volumes/T7/Dropbox/FFUNK/Tripwires Companies/Grind Studio/02. All products/18. MIDI Drum Kit Vol.2/MIDI DRUMS BIBLE"
TOOLS = os.path.expanduser("~/Desktop/MIDI Drum Kit 2 Tools")
OUT = os.path.join(os.path.dirname(__file__), "..", "app", "(funnels)", "midi-drums-bible", "oracle")

# The generator's own tempo ranges and families (its .venv has its imports).
table = json.loads(subprocess.check_output(
    [os.path.join(TOOLS, ".venv/bin/python"), "-c",
     "import json, mdk2; print(json.dumps({'styles': {k: v['bpm'] for k, v in mdk2.STYLES.items()}, 'families': mdk2.FAMILIES}))"],
    cwd=TOOLS, stderr=subprocess.DEVNULL))
family = {n: f for f, names in table["families"] for n in names}

songs = os.path.join(PACK, "1. Full Song Beats")
previews = os.path.join(PACK, "4. MP3 Previews")
styles, beats, files = [], [], {}
names = sorted(table["styles"], key=lambda n: ([f for f, _ in table["families"]].index(family[n]), [x for _, xs in table["families"] for x in xs].index(n)))
for si, style in enumerate(names):
    lo, hi = table["styles"][style]
    folder = os.path.join(songs, style)
    assert os.path.isdir(folder), folder
    styles.append({"name": style, "family": family[style], "lo": lo, "hi": hi})
    for base in sorted(d for d in os.listdir(folder) if not d.startswith(".")):
        m = re.fullmatch(r"MDK2_([\w-]+?)_Beat(\d+)_(\d+)bpm", base)
        assert m, base
        assert os.path.isfile(os.path.join(previews, style, base + ".mp3")), base + ".mp3"
        mine = []
        for root, _, fs in os.walk(os.path.join(folder, base)):
            sub = os.path.relpath(root, os.path.join(folder, base))
            for f in fs:
                if not f.endswith(".mid"): continue
                assert f.startswith(base + " - "), f
                mine.append(("" if sub == "." else sub + "/") + f[len(base) + 3:-4])
        order = {"": 0, "More Sections/": 1, "Parts/": 2, "Drum Rack (GM)/": 3}
        num = lambda s: int(re.match(r"\d+", s).group()) if re.match(r"\d+", s) else 0
        mine.sort(key=lambda p: (order[p[: p.find("/") + 1]], 0 if "FULL SONG" in p else 1, "EXTENDED" in p, num(p.split("/")[-1]), p))
        song = next(p for p in mine if re.fullmatch(r"FULL SONG \(\d+ bars\)", p))
        ext = next(p for p in mine if re.fullmatch(r"FULL SONG EXTENDED \(\d+ bars\)", p))
        bars = lambda p: int(re.search(r"\((\d+) bars\)", p).group(1))
        beats.append([si, int(m.group(2)), int(m.group(3)), bars(song), bars(ext)])
        files[base] = mine

# Trap styles also have beats written full-time at 70-90 bpm (mdk2.py SLOW): their slow range, from the beats themselves.
for si, st in enumerate(styles):
    slow = [b[2] for b in beats if b[0] == si and b[2] < st["lo"]]
    if slow: st["slo"], st["shi"] = min(slow), max(slow)

json.dump({"styles": styles, "beats": beats}, open(os.path.join(OUT, "beats.json"), "w"), separators=(",", ":"))
json.dump(files, open(os.path.join(OUT, "files.json"), "w"), separators=(",", ":"))
print(len(styles), "styles,", len(beats), "beats,", sum(map(len, files.values())), "MIDI files")
