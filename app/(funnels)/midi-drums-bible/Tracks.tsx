"use client";

import { useEffect, useRef, useState } from "react";
import { playClip, stopClip } from "../webAudioClip";
import p from "./premium.module.css";

// The BIBLE page's players: the pack's own MP3 previews (each one a tour of a whole song, intro to outro), next to
// a piano roll drawn from the same beat's MIDI (tools/bible_page_art.py). Nothing loads before a tap
// (docs/page-speed.md); one clip at a time across the page (../webAudioClip.ts, iPhone-safe).

const BASE = "/funnels/midi-drums-bible/v2";

export type Track = { slug: string; name: string; bpm: number; audio: string; roll: string; meta?: string };

function Disc({ on, big }: { on: boolean; big?: boolean }) {
  return (
    <span className={`${p.disc} ${big ? p.discBig : ""}`} aria-hidden>
      {on ? <span className={p.square} /> : <span className={p.triangle} />}
    </span>
  );
}

/** Rows of beats: play, name, tempo, the hook's roll, how far the preview is. */
export function Tracks({ items, play = "Play" }: { items: Track[]; play?: string }) {
  const [on, setOn] = useState<string | null>(null);
  const [pos, setPos] = useState(0);
  const turn = useRef<object | null>(null);
  const raf = useRef(0);

  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    if (turn.current) stopClip();
  }, []);

  async function toggle(t: Track) {
    cancelAnimationFrame(raf.current);
    if (on === t.slug) {
      turn.current = null;
      stopClip();
      setOn(null);
      return;
    }
    const mine = {};
    turn.current = mine;
    setOn(t.slug);
    setPos(0);
    const h = await playClip(`${BASE}/audio/${t.audio}`, {
      onEnd: () => {
        if (turn.current !== mine) return;
        cancelAnimationFrame(raf.current);
        setOn(null);
        setPos(0);
      },
    });
    if (!h || turn.current !== mine) return;
    const tick = () => {
      setPos(h.position() / h.duration);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  return (
    <ul className={p.tracks}>
      {items.map((t) => {
        const playing = on === t.slug;
        return (
          <li key={t.slug} className={playing ? p.trackOn : undefined}>
            <button type="button" className={p.trackBtn} aria-pressed={playing} onClick={() => void toggle(t)}>
              <Disc on={playing} />
              <span className={p.trackName}>
                <b>{t.name}</b>
                <small>{t.meta ?? `${t.bpm} bpm`}</small>
              </span>
              <span className={p.trackRoll}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${BASE}/rolls/${t.roll}`} alt="" loading="lazy" decoding="async" width={600} height={80} />
              </span>
              <span className={p.srOnly}>{playing ? "Stop" : `${play} ${t.name}`}</span>
            </button>
            {/* how far the preview is (it tours the whole song, so it is not a playhead on the hook's roll) */}
            <i className={p.progress} style={{ transform: `scaleX(${playing ? pos : 0})` }} aria-hidden />
          </li>
        );
      })}
    </ul>
  );
}

/** One big player: the full song's roll with its parts named above it. */
export function SongPlayer({
  audio,
  roll,
  form,
  bars,
  label,
}: {
  audio: string;
  roll: string;
  form: [string, number][];
  bars: number;
  label: string;
}) {
  const [on, setOn] = useState(false);
  const [pos, setPos] = useState(0);
  const turn = useRef<object | null>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  async function toggle() {
    cancelAnimationFrame(raf.current);
    if (on) {
      turn.current = null;
      stopClip();
      setOn(false);
      return;
    }
    const mine = {};
    turn.current = mine;
    setOn(true);
    const h = await playClip(`${BASE}/audio/${audio}`, {
      onEnd: () => {
        if (turn.current !== mine) return;
        cancelAnimationFrame(raf.current);
        setOn(false);
        setPos(0);
      },
    });
    if (!h || turn.current !== mine) return;
    const tick = () => {
      setPos(h.position() / h.duration);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  return (
    <div className={p.song}>
      <div className={p.songHead}>
        <button type="button" className={p.songBtn} aria-pressed={on} onClick={() => void toggle()}>
          <Disc on={on} big />
          <span className={p.srOnly}>{on ? "Stop" : "Play"}</span>
        </button>
        <span className={p.songLabel}>{label}</span>
        <i className={p.progress} style={{ transform: `scaleX(${on ? pos : 0})` }} aria-hidden />
      </div>
      <div className={p.songScroll}>
        <div className={p.songInner}>
          <div className={p.form} aria-hidden>
            {form.map(([name, b], i) => (
              <span key={i} style={{ flex: b }} className={name === "Hook" ? p.formHook : undefined} data-short={name[0]}>
                <span>{name}</span>
              </span>
            ))}
          </div>
          <div className={p.songRoll}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BASE}/rolls/${roll}`} alt={`The full song, ${bars} bars, part by part`} loading="lazy" decoding="async" width={1200} height={170} />
          </div>
          <div className={p.songBars} aria-hidden>
            <span>Bar 1</span>
            <span>Bar {bars}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
