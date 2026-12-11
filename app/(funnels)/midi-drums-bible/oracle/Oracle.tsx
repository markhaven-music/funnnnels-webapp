"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import data from "./beats.json";
import { FEELINGS, fit, type Feeling } from "./feelings";
import s from "./oracle.module.css";

// ORACLE, the page a buyer uses (README.md): the speed of the song first (which styles live there, half and double
// speed too), then its feeling, then a short list of the pack's beats to hear, drag onto a track or download.
// Every file comes through ./file with the pass the server gave this visit.

type Row = { style: number; n: number; bpm: number; bars: number; mode: "same" | "half" | "double"; d: number; w: number };
type Words = (typeof import("./words").ORACLE)["app"];

const STYLES = data.styles;
const BEATS = data.beats as [number, number, number, number, number][];
const FIRST = 12;
const QUICK = [70, 90, 100, 120, 130, 140, 150, 160];

const pad = (n: number) => String(n).padStart(2, "0");
const baseOf = (style: number, n: number, bpm: number) => `MDK2_${STYLES[style].name.replace(/ /g, "")}_Beat${pad(n)}_${bpm}bpm`;

/** The styles that live at this speed: in their range (±3), or at half or double of it. Trap styles also have
 *  beats written full-time at 70-90 (slo-shi), which count as the same speed. */
function stylesAt(bpm: number) {
  const out: { style: number; mode: Row["mode"] }[] = [];
  STYLES.forEach((st: { lo: number; hi: number; slo?: number; shi?: number }, i) => {
    const near = (x: number) => (x >= st.lo - 3 && x <= st.hi + 3) || (st.slo !== undefined && st.shi !== undefined && x >= st.slo - 3 && x <= st.shi + 3);
    if (near(bpm)) out.push({ style: i, mode: "same" });
    else if (near(bpm / 2)) out.push({ style: i, mode: "half" });
    else if (near(bpm * 2)) out.push({ style: i, mode: "double" });
  });
  return out;
}

/** The beats for this speed and feeling, best first: the feeling's own styles first, then the nearest speed. */
function find(bpm: number, feeling: Feeling | null, only: number | null): Row[] {
  const rows: Row[] = [];
  for (const [style, n, b, bars] of BEATS) {
    if (only !== null && style !== only) continue;
    const w = feeling ? fit(STYLES[style].name, feeling) : 1;
    if (!w) continue;
    const opts: [number, Row["mode"]][] = [
      [Math.abs(b - bpm), "same"],
      [Math.abs(b - bpm / 2) + 1, "half"],
      [Math.abs(b - bpm * 2) + 1, "double"],
    ];
    const [d, mode] = opts.reduce((a, c) => (c[0] < a[0] ? c : a));
    rows.push({ style, n, bpm: b, bars, mode, d, w });
  }
  // The tightest speed window that still gives a real choice.
  let pick: Row[] = [];
  for (const tol of [3, 6, 10, 20, 400]) {
    pick = rows.filter((r) => r.d <= tol);
    if (pick.length >= 8) break;
  }
  pick.sort((a, b) => b.w - a.w || a.d - b.d || a.style - b.style || a.n - b.n);
  // At most 3 beats of one style in the first ones, so the list shows the choice; the rest follow.
  const seen = new Map<number, number>();
  const first: Row[] = [];
  const rest: Row[] = [];
  for (const r of pick) {
    const k = seen.get(r.style) ?? 0;
    seen.set(r.style, k + 1);
    (k < 3 ? first : rest).push(r);
  }
  return [...first, ...rest];
}

/** "More Sections/06 Intro Long (8 bars)" → "Intro Long (8 bars)", "Parts/Hook - 808" → "Hook: 808". */
const nice = (p: string, w: Words) => {
  const last = p.slice(p.lastIndexOf("/") + 1).replace(/^\d+ /, "");
  if (/^FULL SONG EXTENDED/.test(last)) return last.replace("FULL SONG EXTENDED", w.extended);
  if (/^FULL SONG/.test(last)) return last.replace("FULL SONG", w.fullSong.replace(/ \(.*$/, ""));
  return p.startsWith("Parts/") ? last.replace(" - ", ": ") : last;
};
const GROUPS: [string, (p: string) => boolean][] = [
  ["song", (p) => !p.includes("/")],
  ["more", (p) => p.startsWith("More Sections/")],
  ["parts", (p) => p.startsWith("Parts/")],
  ["gm", (p) => p.startsWith("Drum Rack (GM)/")],
];

// Chrome (and Edge) take DownloadURL: the file itself lands where it is dropped (a DAW, the desktop, a folder).
// Elsewhere the link is dragged, and the Download button is the way.
function drag(e: DragEvent<HTMLAnchorElement>, url: string, name: string) {
  const abs = new URL(url, location.href).toString();
  e.dataTransfer.effectAllowed = "copy";
  e.dataTransfer.setData("DownloadURL", `audio/midi:${name}:${abs}`);
  e.dataTransfer.setData("text/uri-list", abs);
  e.dataTransfer.setData("text/plain", abs);
}

function FileRow({ url, name, label, big, w }: { url: string; name: string; label: string; big?: boolean; w: Words }) {
  return (
    <div className={big ? s.fileBig : s.file}>
      <a className={s.drag} href={url} download={name} draggable onDragStart={(e) => drag(e, url, name)} title={w.dragTitle} data-oracle-drag>
        <span className={s.grip} aria-hidden>
          ⠿
        </span>
        <span>{label}</span>
      </a>
      <a className={s.dl} href={url} download={name}>
        {w.download}
      </a>
    </div>
  );
}

function Disc({ playing }: { playing: boolean }) {
  return <span className={s.disc} aria-hidden>{playing ? <span className={s.square} /> : <span className={s.triangle} />}</span>;
}

export function Oracle({ pass, words: w }: { pass: string; words: Words }) {
  const [bpmText, setBpmText] = useState("");
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [only, setOnly] = useState<number | null>(null);
  const [shown, setShown] = useState(FIRST);
  const [open, setOpen] = useState<string | null>(null);
  const [lists, setLists] = useState<Record<string, string[] | "loading" | "error">>({});
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const taps = useRef<number[]>([]);

  const bpm = Number(bpmText);
  const valid = Number.isFinite(bpm) && bpm >= 50 && bpm <= 250;
  const here = useMemo(() => (valid ? stylesAt(bpm) : []), [bpm, valid]);
  const rows = useMemo(() => (valid ? find(bpm, feeling, only) : []), [bpm, valid, feeling, only]);

  // A new question starts the list from the top.
  useEffect(() => setShown(FIRST), [bpm, feeling, only]);
  useEffect(() => () => audio.current?.pause(), []);

  const href = (id: string, f: number | "mp3") => `/midi-drums-bible/oracle/file?t=${encodeURIComponent(pass)}&b=${id}&f=${f}`;

  function tap() {
    const now = performance.now();
    const t = taps.current.filter((x) => now - x < 2500).concat(now).slice(-6);
    taps.current = t;
    if (t.length >= 3) setBpmText(String(Math.round((60000 * (t.length - 1)) / (t[t.length - 1] - t[0]))));
  }

  function play(id: string) {
    const a = (audio.current ??= new Audio());
    if (playing === id) {
      a.pause();
      return setPlaying(null);
    }
    a.pause();
    a.src = href(id, "mp3");
    a.onended = () => setPlaying((p) => (p === id ? null : p));
    a.onerror = () => setPlaying((p) => (p === id ? null : p));
    setPlaying(id);
    a.play().catch(() => setPlaying((p) => (p === id ? null : p)));
  }

  async function toggle(id: string) {
    if (open === id) return setOpen(null);
    setOpen(id);
    if (Array.isArray(lists[id])) return;
    setLists((l) => ({ ...l, [id]: "loading" }));
    try {
      const r = await fetch(`/midi-drums-bible/oracle/beat?t=${encodeURIComponent(pass)}&b=${id}`);
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { files: string[] };
      setLists((l) => ({ ...l, [id]: j.files }));
    } catch {
      setLists((l) => ({ ...l, [id]: "error" }));
    }
  }

  return (
    <div className={s.app}>
      <section className={s.step}>
        <h2 className={s.h2}>{w.speedTitle}</h2>
        <div className={s.speedRow}>
          <label className={s.bpmBox}>
            <input
              className={s.bpm}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={3}
              placeholder="140"
              value={bpmText}
              onChange={(e) => {
                setBpmText(e.target.value.replace(/\D/g, ""));
                setOnly(null);
              }}
              aria-label={w.bpmLabel}
            />
            <span className={s.bpmUnit}>BPM</span>
          </label>
          <button type="button" className={s.tap} onClick={tap}>
            {w.tap}
          </button>
        </div>
        <div className={s.quick}>
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              className={bpm === q ? s.chipOn : s.chip}
              onClick={() => {
                setBpmText(String(q));
                setOnly(null);
              }}
            >
              {q}
            </button>
          ))}
        </div>
        {bpmText && !valid && <p className={s.note}>{w.bpmRange}</p>}
        {valid && here.length > 0 && (
          <div className={s.here}>
            <p className={s.hereTitle}>{w.here.replace("{bpm}", String(bpm))}</p>
            <div className={s.styles}>
              {here.map(({ style, mode }) => (
                <button
                  key={style}
                  type="button"
                  className={only === style ? s.styleOn : feeling && fit(STYLES[style].name, feeling) ? s.styleFit : s.style}
                  onClick={() => setOnly(only === style ? null : style)}
                >
                  {STYLES[style].name}
                  {mode !== "same" && <small>{mode === "half" ? w.halfShort : w.doubleShort}</small>}
                </button>
              ))}
            </div>
            <p className={s.note}>{only === null ? w.hereHint : w.hereOnly.replace("{style}", STYLES[only].name)}</p>
          </div>
        )}
      </section>

      <section className={s.step}>
        <h2 className={s.h2}>{w.feelTitle}</h2>
        <div className={s.feelings}>
          {FEELINGS.map((f) => (
            <button key={f.id} type="button" className={feeling === f.id ? s.feelOn : s.feel} onClick={() => setFeeling(feeling === f.id ? null : f.id)}>
              <b>{f.label}</b>
              <small>{f.hint}</small>
            </button>
          ))}
        </div>
      </section>

      <section className={s.step} aria-live="polite">
        <h2 className={s.h2}>{w.resultsTitle}</h2>
        {!valid ? (
          <p className={s.empty}>{w.start}</p>
        ) : rows.length === 0 ? (
          <p className={s.empty}>{w.none}</p>
        ) : (
          <>
            <p className={s.note}>{w.count.replace("{n}", String(rows.length))}</p>
            <p className={s.dragHint}>{w.dragHint}</p>
            <ol className={s.list}>
              {rows.slice(0, shown).map((r) => {
                const id = `${r.style}-${r.n}`;
                const base = baseOf(r.style, r.n, r.bpm);
                const list = lists[id];
                return (
                  <li key={id} className={s.beat}>
                    <div className={s.beatTop}>
                      <button type="button" className={s.play} onClick={() => play(id)}>
                        <Disc playing={playing === id} />
                        <span className={s.srOnly}>{playing === id ? "Stop" : "Play"}</span>
                      </button>
                      <div className={s.beatName}>
                        <b>
                          {STYLES[r.style].name} <span>· {w.beat} {pad(r.n)}</span>
                        </b>
                        <small>
                          {r.bpm} BPM{r.mode === "half" && <em> · {w.half}</em>}
                          {r.mode === "double" && <em> · {w.double}</em>}
                        </small>
                      </div>
                    </div>
                    <FileRow w={w} url={href(id, 0)} name={`${base} - FULL SONG (${r.bars} bars).mid`} label={w.fullSong.replace("{bars}", String(r.bars))} big />
                    <button type="button" className={s.more} onClick={() => toggle(id)} aria-expanded={open === id}>
                      {open === id ? w.lessParts : w.allParts}
                    </button>
                    {open === id && (
                      <div className={s.parts}>
                        {list === "loading" && <p className={s.note}>{w.loading}</p>}
                        {list === "error" && <p className={s.note}>{w.error}</p>}
                        {Array.isArray(list) &&
                          GROUPS.map(([g, test]) => (
                            <div key={g} className={s.group}>
                              <p className={s.groupTitle}>{w.groups[g as keyof Words["groups"]]}</p>
                              {list.map((p, f) =>
                                test(p) && f > 0 ? <FileRow key={p} w={w} url={href(id, f)} name={`${base} - ${p.slice(p.lastIndexOf("/") + 1)}.mid`} label={nice(p, w)} /> : null,
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {rows.length > shown && (
              <button type="button" className={s.showMore} onClick={() => setShown(shown + FIRST)}>
                {w.showMore}
              </button>
            )}
          </>
        )}
      </section>

      <section className={s.how}>
        <h2 className={s.h2}>{w.howTitle}</h2>
        <ul>
          {w.how.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
