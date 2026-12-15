#!/usr/bin/env python3
"""More sounds for the MIDI DRUMS BIBLE sales page, on top of tools/bible_page_art.py (run that one first: it writes
art.json and the pack's own previews). Owner, 2026-12-15:
  - "la maggior parte delle persone fa beat trap": three more trap beats (2, 3, 4), so the page opens on trap;
  - "togli il basso da drum and bass demo": the Drum and Bass preview is rendered again without its bass row
    (the page's demo only: the pack's own preview and MIDI are not touched);
  - "la demo delle varie parti del beat non è interattiva": every part of Trap beat 1 as its own short mp3.

Needs the T7 (the pack and the kits' sounds) and the pack tools:
  cd ~/Desktop/"MIDI Drum Kit 2 Tools" && .venv/bin/python "<repo>/tools/bible_page_demos.py"
"""
import json, os, shutil, sys

TOOLS = os.path.expanduser("~/Desktop/MIDI Drum Kit 2 Tools")
sys.path.insert(0, TOOLS)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mdk2, render                      # noqa: E402
import bible_page_art as art             # noqa: E402

AUDIO = os.path.join(art.OUT, "audio")
ROLLS = os.path.join(art.OUT, "rolls")


def kit(style, n):
    k = mdk2.make_kit(style, n - 1, mdk2.plan(style, 40)[n - 1])
    _, base = art.beat_dir(style, n)
    assert k["base"] == base, (k["base"], base)       # the same beat as the pack's file
    return k


def main():
    data = json.load(open(art.DATA))

    # 1. trap beats 2-4: the pack's own preview and the hook's roll, like the ten styles
    data["trap"] = []
    for n in (2, 3, 4):
        d, base = art.beat_dir("Trap", n)
        hook = next(x for x in os.listdir(d) if " - 3 " in x and x.endswith(".mid"))
        ns, bars = art.notes(os.path.join(d, hook))
        s, _ = art.svg(ns, min(bars, 4), w=6.0, h=10, gap=4)
        open(os.path.join(ROLLS, f"style-trap-{n}.svg"), "w").write(s)
        shutil.copy(os.path.join(art.PACK, "4. MP3 Previews", "Trap", base + ".mp3"), os.path.join(AUDIO, f"style-trap-{n}.mp3"))
        data["trap"].append({"name": f"Trap, beat {n}", "slug": f"trap-{n}", "bpm": int(base.split("_")[-1][:-3]), "beat": base})

    # 2. Drum and Bass without its bass row
    k = kit("Drum and Bass", 1)
    tour = dict(k["tour"], tracks={i: ev for i, ev in k["tour"]["tracks"].items() if i != "808"})
    render.mp3(tour, k["bpm"], os.path.join(AUDIO, "style-drum-and-bass.mp3"), "Drum and Bass")

    # 3. every part of Trap beat 1, as the page lists them (art.json "parts")
    k = kit("Trap", 1)
    where = {"Intro": k["secs"]["Intro"], "Verse": k["secs"]["Verse"], "Pre-Hook": k["more"]["Pre-Hook"], "Hook": k["secs"]["Hook"],
             "Hook lift": k["more"]["Hook - Lift after 4"], "Switch-Up": k["more"]["Switch-Up"], "Breakdown": k["more"]["Breakdown"],
             "Bridge": k["secs"]["Bridge"], "Outro": k["secs"]["Outro"]}
    for part in data["parts"]:
        sec = where[part["name"]]
        assert sec["bars"] == part["bars"], (part["name"], sec["bars"], part["bars"])
        render.mp3(sec, k["bpm"], os.path.join(AUDIO, f"part-{part['slug']}.mp3"), "Trap")
        part["audio"] = f"part-{part['slug']}.mp3"

    json.dump(data, open(art.DATA, "w"), indent=1)
    print("trap", [t["beat"] for t in data["trap"]], "| parts", [p["slug"] for p in data["parts"]])


if __name__ == "__main__":
    sys.exit(main())
