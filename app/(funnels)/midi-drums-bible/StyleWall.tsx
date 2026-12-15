"use client";

import { useEffect, useRef, useState } from "react";
import { stopClip } from "../webAudioClip";
import p from "./premium.module.css";

// The wall of the 48 style boxes. A box opens its 40 beats, each one to play (owner 2026-12-15: "se clicco sui vari
// stili boxes non succede niente forse dovrei poter vedere i vari beat inclusi e poterli ascoltare"). The sound is
// the pack's own MP3 preview of that beat, a tour of the whole song, handed out by ./listen (nothing loads before a
// tap, docs/page-speed.md).

const V3 = "/funnels/midi-drums-bible/v3";

/** A style: its place in oracle/beats.json and the tempo of its beats 1 to 40. */
export type WallStyle = { name: string; slug: string; i: number; bpm: number[] };

export function StyleWall({
  families,
  words,
}: {
  families: (readonly [string, WallStyle[]])[];
  words: { hint: string; count: string; beat: string; cta: string; close: string };
}) {
  const [open, setOpen] = useState<WallStyle | null>(null);
  const [on, setOn] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const dlg = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audio.current?.pause();
    setOn(null);
    setPos(0);
  };
  useEffect(() => () => audio.current?.pause(), []);

  const show = (x: WallStyle) => {
    setOpen(x);
    dlg.current?.showModal();
  };
  const close = () => dlg.current?.close();

  const toggle = (n: number) => {
    if (!open) return;
    if (on === n) return stop();
    stopClip(); // the page's other players
    const a = (audio.current ??= new Audio());
    a.src = `/midi-drums-bible/listen?b=${open.i}-${n}`;
    a.ontimeupdate = () => setPos(a.duration ? a.currentTime / a.duration : 0);
    a.onended = stop;
    a.onerror = stop;
    setOn(n);
    setPos(0);
    void a.play().catch(stop);
  };

  return (
    <>
      <p className={p.wallHint}>{words.hint}</p>
      {families.map(([family, list]) => (
        <div key={family} className={p.wall}>
          <h3>{family}</h3>
          <ul className={p.shelf}>
            {list.map((x) => (
              <li key={x.slug}>
                <button type="button" className={p.boxBtn} onClick={() => show(x)} aria-label={`${x.name}: ${words.count}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${V3}/styles/${x.slug}-180.webp`}
                    srcSet={`${V3}/styles/${x.slug}-180.webp 180w, ${V3}/styles/${x.slug}-360.webp 360w`}
                    sizes="(max-width: 759px) 30vw, 170px"
                    alt=""
                    width={360}
                    height={484}
                    loading="lazy"
                    decoding="async"
                  />
                  <span>{x.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <dialog ref={dlg} className={p.sheet} onClose={stop} onClick={(e) => e.target === dlg.current && close()}>
        {open && (
          <div className={p.sheetIn}>
            <button type="button" className={p.sheetClose} onClick={close} aria-label={words.close}>
              ×
            </button>
            <div className={p.sheetHead}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${V3}/styles/${open.slug}-360.webp`} alt="" width={360} height={484} />
              <div>
                <h3>{open.name}</h3>
                <p>{words.count}</p>
                <p className={p.sheetBpm}>
                  {Math.min(...open.bpm)} to {Math.max(...open.bpm)} bpm
                </p>
              </div>
            </div>
            <ol className={p.sheetList}>
              {open.bpm.map((bpm, k) => {
                const n = k + 1;
                const playing = on === n;
                return (
                  <li key={n}>
                    <button type="button" onClick={() => toggle(n)} aria-pressed={playing} className={playing ? p.sheetOn : undefined}>
                      <span className={p.disc} aria-hidden>
                        {playing ? <span className={p.square} /> : <span className={p.triangle} />}
                      </span>
                      <span className={p.sheetName}>
                        {words.beat} {String(n).padStart(2, "0")}
                      </span>
                      <span className={p.sheetTempo}>{bpm} bpm</span>
                      {playing && <span className={p.sheetBar} style={{ scale: `${pos} 1` }} aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ol>
            <a className={p.sheetCta} href="#get" onClick={close}>
              {words.cta}
            </a>
          </div>
        )}
      </dialog>
    </>
  );
}
