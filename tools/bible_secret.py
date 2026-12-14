#!/usr/bin/env python3
"""MIDI DRUMS BIBLE Collector Box: the SECRET folder that is only on the USB stick (owner 2026-11-22, "USB fisica
piena di Hooks e MIDI Drums Segrete"; made 2026-12-14 after "Prepare it").

  1. Secret MIDI Drums: 8 styles that are not among the pack's 48, 5 beats each (40 beats). Each beat as the pack has it:
     FULL SONG, its 5 sections, More Sections, Parts (one instrument a file, the 808 in the key of its hook).
  2. Secret Hooks: one hook written for each secret beat, same key and tempo, 8 bars: Melody, Chords, Melody and Chords.
  3. MP3 Previews: every beat with its hook on top (synth sounds, only to hear the groove and the notes).

No dependencies (own MIDI writer, numpy for the previews, ffmpeg for mp3). Same seed, same files.

  python3 -I tools/bible_secret.py <out dir> [--no-audio]
"""
import os, random, struct, subprocess, sys, wave

TPB = 480
S16 = TPB // 4
OUT = sys.argv[1] if len(sys.argv) > 1 else "SECRET"
AUDIO = "--no-audio" not in sys.argv

# ---------------------------------------------------------------- MIDI writer
def vlq(n):
    b = [n & 0x7F]
    n >>= 7
    while n:
        b.append(0x80 | (n & 0x7F))
        n >>= 7
    return bytes(reversed(b))


def track(events, name, tempo=None):
    """events: (tick, kind, a, b, ch) with kind 'on'/'off'."""
    body = b"\x00\xff\x03" + vlq(len(name.encode())) + name.encode()
    if tempo:
        body += b"\x00\xff\x51\x03" + struct.pack(">I", round(60e6 / tempo))[1:]
        body += b"\x00\xff\x58\x04\x04\x02\x18\x08"
    now = 0
    for t, kind, a, b, ch in sorted(events, key=lambda e: (e[0], 0 if e[1] == "off" else 1, e[2])):
        st = (0x80 if kind == "off" else 0x90) | ch
        body += vlq(t - now) + bytes([st, a, b if kind == "on" else 0])
        now = t
    body += b"\x00\xff\x2f\x00"
    return b"MTrk" + struct.pack(">I", len(body)) + body


def write_mid(path, tracks, bpm):
    """tracks: [(name, notes)] with notes (start_tick, length_ticks, pitch, vel, ch)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    chunks = []
    for i, (name, notes) in enumerate(tracks):
        ev = []
        for s, l, p, v, ch in notes:
            ev.append((s, "on", p, max(1, min(127, v)), ch))
            ev.append((s + max(1, l), "off", p, 0, ch))
        chunks.append(track(ev, name, bpm if i == 0 else None))
    with open(path, "wb") as f:
        f.write(b"MThd" + struct.pack(">IHHH", 6, 1 if len(chunks) > 1 else 0, len(chunks), TPB) + b"".join(chunks))


# ---------------------------------------------------------------- the drums
# GM notes (Ableton's Drum Rack kits sit on the same notes: C1 kick, D1 snare, D#1 clap, F#1 closed hat, A#1 open hat)
KICK, RIM, SNARE, CLAP, CH, OH, CRASH, TAMB, COW, CONGA_H, CONGA_L, SHAKER, TOM = 36, 37, 38, 39, 42, 46, 49, 54, 56, 63, 64, 70, 45
NAMES = {KICK: "Kick", SNARE: "Snare", CLAP: "Clap", RIM: "Rim", CH: "Closed Hat", OH: "Open Hat", CRASH: "Crash",
         TAMB: "Perc", COW: "Perc", CONGA_H: "Perc", CONGA_L: "Perc", SHAKER: "Perc", TOM: "Perc"}


def P(s):
    """'x..x' etc. one char a 16th: x = hit, o = soft hit, . = rest."""
    return [(i, 1.0 if c == "x" else 0.6) for i, c in enumerate(s.replace(" ", "")) if c in "xo"]


# A style: tempo range, keys, hook mood, and pattern banks (16 steps a bar, 1 or 2 bars) for verse and hook.
STYLES = {
    "Jerk": dict(
        bpm=(150, 162), keys=["C#m", "F#m", "Am", "D#m", "Fm"], prog="minor", hats="roll8",
        kick=["x.....x...x..x..", "x.....x.x.....x.", "x..x..x...x.....", "x.....x...x.x..."],
        snare={CLAP: "........x.......", SNARE: "........x......."},
        hat="x.x.x.x.x.x.x.x.", perc={RIM: "...x......x....x"}, oh="..............x.", bass=True),
    "Sexy Drill": dict(
        bpm=(138, 144), keys=["Gm", "Bbm", "Cm", "Ebm", "Fm"], prog="rnb", hats="drill",
        kick=["x.........x.....|..x.......x.....", "x......x..x.....|...x..x.........", "x.........x..x..|.......x..x....."],
        snare={SNARE: "........x.......|........x..x...."},
        hat="x..x..x...x..x..|x..x..x...x.x...", perc={RIM: "......x.........|..............x."}, oh="", bass=True),
    "Brazilian Phonk": dict(
        bpm=(126, 134), keys=["Am", "Dm", "Em", "F#m", "Gm"], prog="phonk", hats="straight",
        kick=["x..x..x...x..x..", "x..x..x...x.x...", "x.x...x...x..x.."],
        snare={CLAP: "....x.......x...", SNARE: "....x.......x..o"},
        hat="o.o.o.o.o.o.o.o.", perc={COW: "x..x..x...x...x.|x..x..x..x..x..."}, oh="", bass=True),
    "Pluggnb": dict(
        bpm=(140, 152), keys=["C", "Eb", "F", "Ab", "Db"], prog="pluggnb", hats="roll8",
        kick=["x.........x.....|x.....x.........", "x.......x.x.....|x...........x...", "x.........x..x..|x.....x...x....."],
        snare={SNARE: "........x.......", CLAP: "........o......."},
        hat="x.x.x.x.x.x.x.x.", perc={RIM: "..x.........x..."}, oh="......x.......x.", bass=True),
    "Afro Drill": dict(
        bpm=(140, 146), keys=["Am", "Cm", "Dm", "Em", "Gm"], prog="minor", hats="drill",
        kick=["x.........x.....|..x.......x.....", "x......x..x.....|..x....x........"],
        snare={SNARE: "........x.......|........x..x...."},
        hat="x..x..x...x..x..", perc={SHAKER: "oxooxooxoxooxoox", CONGA_H: "...x.x.....x.x..", CONGA_L: "x.......x.....x."}, oh="", bass=True),
    "Shatta": dict(
        bpm=(96, 104), keys=["Am", "Bm", "Dm", "Em", "F#m"], prog="shatta", hats="straight",
        kick=["x..x..x...x.....", "x..x....x.x..x..", "x......x..x....."],
        snare={SNARE: "....x.......x...", RIM: "...x..x....x..x."},
        hat="..x...x...x...x.", perc={TAMB: "o.x.o.x.o.x.o.x."}, oh="", bass=True),
    "Bouyon": dict(
        bpm=(156, 166), keys=["C", "D", "F", "G", "A"], prog="major", hats="straight",
        kick=["x...x...x...x...", "x...x...x...x.x.", "x...x..xx...x..."],
        snare={CLAP: "....x.......x...", SNARE: "....x..o....x..o"},
        hat="xoxoxoxoxoxoxoxo", perc={COW: "..x...x...x...x.", CONGA_H: ".x..x.x..x..x.x."}, oh="..x...x...x...x.", bass=True),
    "Hardstyle": dict(
        bpm=(148, 152), keys=["Am", "Cm", "Dm", "Fm", "Gm"], prog="euphoric", hats="straight",
        kick=["x...x...x...x..."], snare={CLAP: "....x.......x..."},
        hat="..x...x...x...x.", perc={}, oh="..x...x...x...x.", bass=False, dance=True),
}
FAMILY_ORDER = list(STYLES)


def bars_of(pat):
    """'aaaa|bbbb' -> list of bars of hits."""
    return [P(b) for b in pat.split("|")]


def humanize(rng, v, accent):
    return int(max(30, min(127, (accent * 112 + 8) * rng.uniform(0.9, 1.04))))


class Beat:
    def __init__(self, style, n, rng):
        st = STYLES[style]
        self.style, self.n, self.st, self.rng = style, n, st, rng
        self.bpm = rng.randint(*st["bpm"])
        self.key = st["keys"][(n - 1) % len(st["keys"])]
        self.kick = bars_of(rng.choice(st["kick"]))
        self.kick2 = bars_of(rng.choice(st["kick"]))  # the hook's kick
        self.hat = bars_of(st["hat"])
        self.roll_at = rng.choice([[3], [1, 3], [3, 7], [1, 3, 5, 7]])  # bars (of 8) that end with a roll
        self.roll_kind = rng.choice(["32", "trip", "both"])
        self.hook = Hook(self, rng)

    # one bar of one section
    def bar(self, sec, b):
        st, rng = self.st, self.rng
        hits = []  # (step16 float, pitch, vel, len16)
        def add(pat_bars, pitch, scale=1.0, l=1):
            for s, a in pat_bars[b % len(pat_bars)]:
                hits.append((s, pitch, humanize(rng, 0, a) * scale, l))
        full = sec in ("hook", "drop", "lift")
        if sec == "intro":
            add(self.hat, CH, 0.75)
            for p, pat in st["perc"].items():
                add(bars_of(pat), p, 0.8)
            if b % 4 == 3:
                for p, pat in st["snare"].items():
                    add(bars_of(pat), p, 0.9)
            return hits
        if sec == "outro":
            add(self.kick, KICK)
            add(self.hat, CH, 0.7)
            return hits
        if sec == "break":
            for p, pat in st["perc"].items():
                add(bars_of(pat), p)
            add(self.hat, CH, 0.8)
            for p, pat in st["snare"].items():
                add(bars_of(pat), p)
            if st.get("dance") and b >= 4:  # the build: snare 8ths, then 16ths
                for s in range(0, 16, 2 if b < 6 else 1):
                    hits.append((s, SNARE, int(60 + 8 * b + s * 2), 1))
            return hits
        add(self.kick2 if full else self.kick, KICK)
        for p, pat in st["snare"].items():
            add(bars_of(pat), p)
        if st["hats"] == "drill":
            add(self.hat, CH)
        else:
            add(self.hat, CH, 0.9)
        if full or st.get("dance"):
            for p, pat in st["perc"].items():
                add(bars_of(pat), p)
            if st["oh"]:
                add(bars_of(st["oh"]), OH, 0.85, 2)
        elif st["perc"]:
            p, pat = next(iter(st["perc"].items()))
            add(bars_of(pat), p, 0.85)
        if b == 0 and full:
            hits.append((0, CRASH, 100, 4))
        # rolls at the end of some bars (trap family), a fill otherwise
        if (b % 8) in self.roll_at and st["hats"] in ("roll8", "drill"):
            hits = [h for h in hits if not (h[1] == CH and h[0] >= 12)]
            kind = self.roll_kind if self.roll_kind != "both" else ("32" if b % 2 else "trip")
            if kind == "32":
                for i in range(8):
                    hits.append((12 + i * 0.5, CH, 62 + i * 6, 0.5))
            else:
                for i in range(6):
                    hits.append((12 + i * 2 / 3, CH, 60 + i * 8, 0.6))
        elif (b % 8) == 7 and st["hats"] == "straight" and not st.get("dance"):
            hits = [h for h in hits if not (h[1] == KICK and h[0] >= 8)]
            for s in (12, 13, 14, 15):
                hits.append((s, SNARE if st["snare"].get(SNARE) else CLAP, 70 + (s - 12) * 12, 1))
        if sec == "lift" and b % 4 == 3:  # Lift: the kick drops out for the last 2 beats before the lift
            hits = [h for h in hits if not (h[1] == KICK and h[0] >= 8)]
        return hits

    def section(self, sec, bars):
        notes = []
        for b in range(bars):
            for s, p, v, l in self.bar(sec, b):
                swing = 0.08 if (int(s) % 2 == 1 and s == int(s) and self.style in ("Shatta", "Brazilian Phonk")) else 0
                notes.append((round((b * 16 + s + swing) * S16), round(l * S16 * 0.9), p, int(v), 9))
        return notes

    def bass(self, sec, bars):
        """The 808, on the kicks, in the key of the hook: the hook's chord root a bar."""
        if not self.st["bass"]:
            return []
        out, roots = [], self.hook.roots
        for b in range(bars):
            pat = self.kick2 if sec in ("hook", "lift", "drop") else self.kick
            kicks = sorted(s for s, _ in pat[b % len(pat)])
            root = 24 + 12 + roots[b % 8]  # around C2
            while root > 43:
                root -= 12
            for i, s in enumerate(kicks):
                nxt = kicks[i + 1] if i + 1 < len(kicks) else 16
                p = root + (12 if self.rng.random() < 0.12 and i else 0)
                out.append((round((b * 16 + s) * S16), round((nxt - s) * S16 * 0.95), p, 100, 0))
        return out

    def form(self):
        d = self.st.get("dance")
        V, H, B = ("groove", "drop", "break") if d else ("verse", "hook", "break")
        names = {"intro": "Intro", "verse": "Verse", "hook": "Hook", "groove": "Groove", "drop": "Drop", "break": "Break and Build" if d else "Bridge", "outro": "Outro"}
        song = [("intro", 4), (V, 8), (H, 8), (V, 8), (H, 8), (B, 8), (H, 8), ("outro", 4)]
        ext = [("intro", 8), (V, 8), (H, 8), (V, 8), (H, 16), (B, 8), (H, 8), ("lift", 16), ("outro", 8)]
        return song, ext, names, (V, H, B)


class Hook:
    PROGS = {  # scale degrees (0-6) a bar, 8 bars
        "minor": [[0, 5, 2, 6, 0, 5, 2, 6], [0, 3, 5, 4, 0, 3, 5, 4], [0, 6, 5, 6, 0, 6, 5, 4], [0, 4, 5, 3, 0, 4, 5, 3]],
        "rnb": [[0, 3, 6, 5, 0, 3, 6, 5], [5, 6, 0, 0, 5, 6, 0, 4], [0, 5, 3, 4, 0, 5, 3, 4]],
        "phonk": [[0, 0, 5, 6, 0, 0, 5, 4], [0, 3, 0, 4, 0, 3, 5, 4], [0, 5, 3, 4, 0, 5, 3, 4], [0, 6, 5, 4, 0, 6, 5, 4]],
        "pluggnb": [[3, 2, 1, 4, 3, 2, 5, 4], [0, 5, 3, 4, 0, 5, 3, 4], [3, 4, 2, 5, 3, 4, 2, 5]],
        "shatta": [[0, 6, 5, 6, 0, 6, 5, 6], [0, 3, 6, 2, 0, 3, 6, 4], [0, 5, 6, 0, 0, 5, 6, 4], [5, 6, 0, 0, 5, 6, 0, 4]],
        "major": [[0, 4, 5, 3, 0, 4, 5, 3], [0, 3, 4, 3, 0, 3, 4, 4], [5, 3, 0, 4, 5, 3, 0, 4], [0, 5, 3, 4, 0, 5, 3, 4], [3, 4, 2, 5, 3, 4, 0, 0]],
        "euphoric": [[5, 6, 0, 4, 5, 6, 0, 0], [0, 5, 2, 6, 0, 5, 2, 6], [0, 6, 5, 6, 0, 6, 5, 4], [0, 5, 3, 6, 0, 5, 3, 4], [5, 3, 0, 6, 5, 3, 0, 0]],
    }
    NOTES = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}

    def __init__(self, beat, rng):
        self.beat, self.rng = beat, rng
        k = beat.key
        self.minor = k.endswith("m")
        self.tonic = self.NOTES[k[:-1] if self.minor else k]
        self.scale = [0, 2, 3, 5, 7, 8, 10] if self.minor else [0, 2, 4, 5, 7, 9, 11]
        prog = beat.st["prog"]
        if prog in ("pluggnb", "major") and self.minor:
            prog = "minor"
        bank = self.PROGS[prog]
        self.degrees = bank[(beat.n - 1) % len(bank)]
        self.sevenths = prog in ("rnb", "pluggnb")
        self.roots = [(self.tonic + self.scale[d]) % 12 for d in self.degrees]
        self.melody = self.write_melody()

    def deg_pitch(self, d, octave):
        return 12 * octave + self.tonic + self.scale[d % 7] + 12 * (d // 7)

    def chord(self, deg):
        tones = [deg, deg + 2, deg + 4] + ([deg + 6] if self.sevenths else [])
        notes = sorted(self.deg_pitch(t, 4) for t in tones)
        while notes[0] > 60:  # close voicing around middle C
            notes = [n - 12 for n in notes]
        while notes[0] < 52:
            notes = [n + 12 if n < 52 else n for n in notes]
        return sorted(notes)

    def write_melody(self):
        """8 bars, call (bars 1-2), answer (3-4), call again (5-6), new ending that lands on the tonic (7-8)."""
        rng = self.rng
        fast = self.beat.bpm >= 120
        cells = ([[1, 1, 1, 1], [.5, .5, 1, 2], [1, .5, .5, 2], [1.5, 1.5, 1], [.5, 1, .5, 2], [-1, 1, 1, 1], [-.5, .5, .5, .5, 2]]
                 if fast else
                 [[.5, .5, .5, .5, 1, 1], [.75, .75, .5, 2], [-.5, .5, .5, .5, 2], [1, .5, .5, 1, 1], [.25, .25, .5, 1, 2]])
        motif = [rng.choice(cells), rng.choice(cells)]
        ending = [rng.choice(cells), [2, -2] if fast else [3, -1]]
        rhythm = [motif[0], motif[1], motif[0], rng.choice(cells), motif[0], motif[1], ending[0], ending[1]]
        # pitches as scale steps from the tonic in octave 5, kept within a 9th
        notes, cur = [], rng.choice([0, 2, 4])
        first_phrase = []
        for bar, cell in enumerate(rhythm):
            chord_tones = {(self.degrees[bar] + i) % 7 for i in (0, 2, 4)}
            t = 0.0
            for j, dur in enumerate(cell):
                if dur < 0:
                    t += -dur
                    continue
                strong = (t % 1 == 0)
                if bar in (4, 5) and first_phrase:  # the call again, fitted to this bar's chord
                    src = first_phrase[(bar - 4) * 16 + j] if (bar - 4) * 16 + j < len(first_phrase) else cur
                    cur = src
                    if strong and cur % 7 not in chord_tones:
                        cur += 1 if (cur + 1) % 7 in chord_tones else -1
                else:
                    step = rng.choices([-2, -1, 0, 1, 2, 3, -3], [2, 5, 1.5, 5, 2, 0.6, 0.6])[0]
                    cand = cur + step
                    if strong:
                        opts = [c for c in range(cur - 3, cur + 4) if c % 7 in chord_tones]
                        cand = min(opts, key=lambda c: (abs(c - (cur + step)), rng.random()))
                    cur = max(-2, min(7, cand))
                if bar == 7 and j == 0:
                    cur = 7 if cur > 3 else 0  # land on the tonic
                notes.append((bar * 4 + t, dur, cur))
                if bar < 2:
                    while len(first_phrase) < bar * 16 + j:
                        first_phrase.append(cur)
                    first_phrase.append(cur)
                t += dur
        return notes

    def midi(self):
        mel = [(round(s * TPB), round(d * TPB * 0.92), self.deg_pitch(p, 6), int(96 if (s % 1 == 0) else 84) + self.rng.randint(-6, 4), 0) for s, d, p in self.melody]
        ch = []
        for bar, d in enumerate(self.degrees):
            for n in self.chord(d):
                ch.append((bar * 4 * TPB, 4 * TPB - 10, n, 78, 1))
        return mel, ch


# ---------------------------------------------------------------- audio previews (synth, 44.1 kHz)
SR = 44100


def synth_bank():
    import numpy as np
    r = np.random.default_rng(7)
    def env(n, d):
        return np.exp(-np.arange(n) / (SR * d))
    def noise(n):
        return r.standard_normal(n)
    def hp(x, a=0.95):
        y = np.empty_like(x); p = 0.0; px = 0.0
        for i, v in enumerate(x):
            p = a * (p + v - px); px = v; y[i] = p
        return y
    def kick(dur=0.45, hard=False):
        n = int(SR * dur); t = np.arange(n) / SR
        f = 48 + 110 * np.exp(-t * 28)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.18 if not hard else 0.25)
        if hard:
            x = np.tanh(x * 6) * 0.8
        return x
    bank = {
        KICK: kick(), "hardkick": kick(0.5, True),
        SNARE: (hp(noise(int(SR * .25))) * env(int(SR * .25), .06) * .7 + np.sin(2 * np.pi * 190 * np.arange(int(SR * .25)) / SR) * env(int(SR * .25), .04) * .5),
        CH: hp(hp(noise(int(SR * .06)))) * env(int(SR * .06), .012) * .45,
        OH: hp(hp(noise(int(SR * .3)))) * env(int(SR * .3), .08) * .35,
        RIM: np.sin(2 * np.pi * 1700 * np.arange(int(SR * .05)) / SR) * env(int(SR * .05), .008) * .5,
        CRASH: hp(hp(noise(int(SR * 1.2)))) * env(int(SR * 1.2), .35) * .25,
        SHAKER: hp(hp(noise(int(SR * .07)))) * env(int(SR * .07), .02) * .25,
        TAMB: hp(hp(noise(int(SR * .12)))) * env(int(SR * .12), .03) * .3,
    }
    c = np.zeros(int(SR * .3))
    for off in (0, int(SR * .011), int(SR * .022)):
        seg = hp(noise(int(SR * .2))) * env(int(SR * .2), .03 if off < SR * .02 else .09)
        c[off:off + len(seg)] += seg * .45
    bank[CLAP] = c
    t = np.arange(int(SR * .2)) / SR
    bank[COW] = (np.sign(np.sin(2 * np.pi * 540 * t)) + np.sign(np.sin(2 * np.pi * 800 * t))) * env(len(t), .05) * .12
    for p, f in ((CONGA_H, 330), (CONGA_L, 220), (TOM, 150)):
        tt = np.arange(int(SR * .25)) / SR
        bank[p] = np.sin(2 * np.pi * f * tt) * env(len(tt), .07) * .5
    return bank


def render(beat, sections, path):
    import numpy as np
    bank = synth_bank()
    spb = 60 / beat.bpm
    total_beats = sum(b for _, b in sections) * 4
    buf = np.zeros(int(SR * (total_beats * spb + 2)))
    def put(x, t, gain):
        i = int(t * SR)
        x = x[: len(buf) - i]
        buf[i:i + len(x)] += x * gain
    start = 0
    mel, ch = beat.hook.midi()
    for sec, bars in sections:
        for s, l, p, v, _ in beat.section(sec, bars):
            snd = bank["hardkick"] if (p == KICK and beat.style == "Hardstyle") else bank.get(p)
            if snd is not None:
                put(snd, (start * TPB + s) / TPB * spb, (v / 127) ** 1.5)
        for s, l, p, v, _ in beat.bass(sec, bars):
            n = int(l / TPB * spb * SR); t = np.arange(n) / SR
            f = 440 * 2 ** ((p - 69) / 12)
            x = np.tanh(np.sin(2 * np.pi * f * t) * 2.2) * np.minimum(1, (n - np.arange(n)) / 400) * .55
            put(x, (start * TPB + s) / TPB * spb, 1)
        if sec in ("hook", "drop", "lift"):
            for b0 in range(0, bars, 8):
                for s, l, p, v, _ in mel:
                    n = int(l / TPB * spb * SR); t = np.arange(n) / SR
                    f = 440 * 2 ** ((p - 69) / 12)
                    x = (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 3) * .22
                    put(x, (start * TPB + b0 * 4 * TPB + s) / TPB * spb, 1)
                for s, l, p, v, _ in ch:
                    n = int(l / TPB * spb * SR); t = np.arange(n) / SR
                    f = 440 * 2 ** ((p - 69) / 12)
                    x = np.sin(2 * np.pi * f * t) * np.minimum(1, t * 8) * np.minimum(1, (n - np.arange(n)) / 2000) * .05
                    put(x, (start * TPB + b0 * 4 * TPB + s) / TPB * spb, 1)
        start += bars * 4
    buf = np.tanh(buf / max(1e-9, np.abs(buf).max()) * 1.4) * .9
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wav = path[:-4] + ".wav"
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((buf * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-b:a", "192k", path], check=True)
    os.remove(wav)


# ---------------------------------------------------------------- write it all
def main():
    drums = os.path.join(OUT, "1. Secret MIDI Drums")
    hooks = os.path.join(OUT, "2. Secret Hooks")
    previews = os.path.join(OUT, "3. MP3 Previews")
    count = 0
    for style in FAMILY_ORDER:
        tag = style.replace(" ", "")
        for n in range(1, 6):
            rng = random.Random(f"bible-secret-{style}-{n}")
            beat = Beat(style, n, rng)
            base = f"SECRET_{tag}_Beat{n:02d}_{beat.bpm}bpm"
            folder = os.path.join(drums, style, base)
            song, ext, names, (V, H, B) = beat.form()
            def join(form):
                notes, at = [], 0
                for sec, bars in form:
                    notes += [(s + at, l, p, v, c) for s, l, p, v, c in beat.section(sec, bars)]
                    at += bars * 16 * S16
                return notes
            def join_bass(form):
                notes, at = [], 0
                for sec, bars in form:
                    notes += [(s + at, l, p, v, c) for s, l, p, v, c in beat.bass(sec, bars)]
                    at += bars * 16 * S16
                return notes
            bars = sum(b for _, b in song)
            ebars = sum(b for _, b in ext)
            write_mid(os.path.join(folder, f"{base} - FULL SONG ({bars} bars).mid"), [(base, join(song))], beat.bpm)
            write_mid(os.path.join(folder, f"{base} - FULL SONG EXTENDED ({ebars} bars).mid"), [(base, join(ext))], beat.bpm)
            for i, (sec, b) in enumerate([("intro", 4), (V, 8), (H, 8), (B, 8), ("outro", 4)], 1):
                write_mid(os.path.join(folder, f"{base} - {i} {names[sec]} ({b} bars).mid"), [(names[sec], beat.section(sec, b))], beat.bpm)
            more = [("intro", 8, f"Intro Long"), ("lift", 16, f"{names[H]} - Lift after 4"), (B, 16, f"{names[B]} Long"), ("outro", 8, "Outro Long")]
            for i, (sec, b, label) in enumerate(more, 6):
                write_mid(os.path.join(folder, "More Sections", f"{base} - {i:02d} {label} ({b} bars).mid"), [(label, beat.section(sec, b))], beat.bpm)
            for sec in (V, H):
                by = {}
                for note in beat.section(sec, 8):
                    by.setdefault(NAMES[note[2]], []).append(note)
                for part, notes in by.items():
                    write_mid(os.path.join(folder, "Parts", f"{base} - {names[sec]} - {part}.mid"), [(part, notes)], beat.bpm)
            if beat.st["bass"]:
                write_mid(os.path.join(folder, "Parts", f"{base} - {names[V]} and {names[H]} - 808 ({beat.key}).mid"), [("808", beat.bass(H, 8))], beat.bpm)
            # the hook written for this beat
            mel, ch = beat.hook.midi()
            hb = f"SECRET_{tag}_Hook{n:02d}_{beat.key}_{beat.bpm}bpm"
            hf = os.path.join(hooks, style, hb)
            write_mid(os.path.join(hf, f"{hb} - Melody.mid"), [("Melody", mel)], beat.bpm)
            write_mid(os.path.join(hf, f"{hb} - Chords.mid"), [("Chords", [(s, l, p, v, 0) for s, l, p, v, _ in ch])], beat.bpm)
            write_mid(os.path.join(hf, f"{hb} - Melody and Chords.mid"), [("Melody", mel), ("Chords", ch)], beat.bpm)
            if AUDIO:
                render(beat, [("intro", 4), (V, 8), (H, 8)], os.path.join(previews, style, base + ".mp3"))
            count += 1
            print(f"{count:2d} {base}  key {beat.key}  prog {beat.hook.degrees}", flush=True)


if __name__ == "__main__":
    main()
