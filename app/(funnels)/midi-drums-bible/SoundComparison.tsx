"use client";

import {useCallback, useEffect, useRef, useState} from "react";
import {audioContext, claimPlayback, loadClip} from "../webAudioClip";
import p from "./premium.module.css";
import s from "./comparison.module.css";

const ROOT = "/funnels/midi-drums-bible/v2";
const audio = (id: string) => ROOT + "/audio/paired-" + id + ".mp3?v=20261223";
type State = "idle" | "loading" | "playing";
type Session = {
  nodes: {source: AudioBufferSourceNode; gain: GainNode}[];
  enabled: boolean[];
  release: () => void;
  frame: number;
};

/** One audio clock for stems and A/B takes. Nothing is requested before a gesture. */
function useMixer() {
  const active = useRef<Session | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState(false);
  const stop = useCallback((mounted = true) => {
    const current = active.current;
    if (!current) return;
    active.current = null;
    current.release();
    cancelAnimationFrame(current.frame);
    for (const {source, gain} of current.nodes) {
      source.onended = null;
      const t = gain.context.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.003);
      try { source.stop(t + 0.02) } catch { /* already stopped */ }
    }
    if (mounted) setState("idle");
  }, []);

  useEffect(() => {
    const leave = () => stop();
    const hide = () => { if (document.hidden) leave() };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      stop(false);
    };
  }, [stop]);

  // A repeated A/B comparison must not follow the listener down the whole page.
  useEffect(() => {
    const target = surface.current;
    if (state === "idle" || !target || !("IntersectionObserver" in window)) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }, {rootMargin: "96px 0px"});
    watch.observe(target);
    return () => watch.disconnect();
  }, [state, stop]);

  function mix(mask: boolean[]) {
    const current = active.current;
    if (!current) return;
    current.enabled = mask;
    current.nodes.forEach(({gain}, i) => {
      const t = gain.context.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(mask[i] ? 1 : 0, t, 0.006);
    });
  }

  async function start(ids: string[], mask: boolean[], at: number, loop: boolean, update: (fraction: number, mask: boolean[], seconds: number) => void) {
    stop();
    const current: Session = {nodes: [], enabled: mask, release: () => {}, frame: 0};
    current.release = claimPlayback(() => { if (active.current === current) stop() });
    active.current = current;
    setError(false);
    setState("loading");
    try {
      const ctx = audioContext();
      if (!ctx) throw Error("No audio context");
      const buffers = await Promise.all(ids.map(id => loadClip(audio(id))));
      if (active.current !== current) return;
      const duration = Math.min(...buffers.map(b => b.duration));
      const startAt = ctx.currentTime + 0.035;
      const offset = Math.min(at, Math.max(0, duration - 0.01));
      for (const [i, buffer] of buffers.entries()) {
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        current.nodes.push({source, gain});
        source.buffer = buffer;
        source.loop = loop;
        source.loopEnd = duration;
        source.connect(gain).connect(ctx.destination);
        gain.gain.value = current.enabled[i] ? 1 : 0;
        source.start(startAt, offset);
      }
      if (!loop) current.nodes[0].source.onended = () => {
        if (active.current === current) {
          stop();
          update(0, current.enabled, 0);
        }
      };
      const tick = () => {
        if (active.current !== current) return;
        const passed = Math.max(0, ctx.currentTime - startAt) + offset;
        const position = loop ? passed % duration : Math.min(passed, duration);
        update(position / duration, current.enabled, position);
        if (active.current === current) current.frame = requestAnimationFrame(tick);
      };
      tick();
      setState("playing");
    } catch {
      if (active.current !== current) return;
      stop();
      setError(true);
    }
  }
  return {state, error, start, stop, mix, surface};
}

function Play({state, title, toggle}: {state: State; title: string; toggle: () => void}) {
  const on = state !== "idle";
  return (
    <button type="button" className={s.transport} aria-label={(on ? "Stop " : "Play ") + title}
      aria-pressed={on} aria-busy={state === "loading"} onClick={toggle}>
      <span className={p.disc} aria-hidden>
        <span className={on ? p.square : p.triangle} />
      </span>
    </button>
  );
}

function Message({state,error}: {state: State;error: boolean}) {
  return <span role="status" className={s.feedback}>
    {error ? "The audio couldn’t load. Tap again to retry." : state === "loading" ? "Loading audio…" : ""}
  </span>;
}

const comparisons = {
  trap: {title:"Trap 01", info:"154 BPM · C minor", labels:["Drums only","With PSALMS"], tip:"Switch as the beat plays. Same drums, with or without the piano and hook melody."},
  swing: {title:"Neo Soul 05", info:"80 BPM · Heavy Drunk", labels:["Straight hats","Groove MIDI"], tip:"Switch as it plays. Only the hats move. The sounds, kick and snare stay the same."},
} as const;
export function SoundComparison({kind}: {kind: keyof typeof comparisons}) {
  const m = useMixer();
  const row = comparisons[kind];
  const [select,setSelect] = useState(1);
  const progress = useRef<HTMLDivElement>(null);
  const names = [kind + "-in", kind + "-out"];
  function listen(i: number) {
    const mask = [i === 0, i === 1];
    setSelect(i);
    if (m.state !== "idle") { m.mix(mask); return }
    void m.start(names,mask,kind === "trap" ? 6 * 240 / 154 : 0,true,fraction => {
      if (progress.current) progress.current.style.transform = "scaleX(" + fraction + ")";
    });
  }
  return (
    <div ref={m.surface} className={s.comparison} data-compare={kind} role="group" aria-label={row.title+" comparison"}>
      <div className={s.head}>
        <Play state={m.state} title={row.title+" comparison"} toggle={() => m.state !== "idle" ? m.stop() : listen(select)} />
        <div className={s.artist}><strong>{row.title}</strong><small>{row.info}</small></div>
        <div className={s.switches} role="group" aria-label={row.title + " versions"}>
          {row.labels.map((label,i)=><button type="button" key={label} aria-pressed={select===i}
            onClick={()=>listen(i)}>{label}</button>)}
        </div>
      </div>
      <div className={s.sweep} aria-hidden><div ref={progress} /></div>
      <Message state={m.state} error={m.error} />
      <p className={s.tip}>{row.tip}</p>
    </div>
  );
}
