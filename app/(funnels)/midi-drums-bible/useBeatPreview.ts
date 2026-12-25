"use client";

import {useCallback, useEffect, useRef, useState} from "react";
import {audioContext, claimPlayback, loadClip} from "../webAudioClip";
import art from "./art.json";

/** The three opening ORACLE results and the other short demos are bundled locally.
 * Other beats use their existing streaming URL. No MIDI or private keys in the browser. */
export function localBeat(style: string, n: number, bpm: number) {
  // Exact public previews from the same Studio 1.3 library. These match the
  // 154 BPM Hard results, including the two takes beyond the first one.
  if (style === "EDM Trap" && (n === 18 || n === 38) && bpm === 154)
    return "/funnels/midi-drums-bible/v2/audio/style-edm-trap-" + n + ".mp3?v=20261222";
  const match = n === 1 ? art.styles.find(s => s.name === style && s.bpm === bpm)
    : style === "Trap" ? art.trap.find(s => s.slug === "trap-" + n && s.bpm === bpm) : null;
  return match ? "/funnels/midi-drums-bible/v2/audio/style-" + match.slug + ".mp3?v=20261220" : null;
}
type Entry = { release: () => void; pause: () => void; raf: number };
export function useBeatPreview() {
  const ref = useRef<Entry | null>(null);
  const [playing,setPlaying] = useState("");
  const [error,setError] = useState("");
  const [pos,setPos] = useState(0);
  const stop = useCallback((mounted = true) => {
    const current = ref.current;
    ref.current = null;
    if (current) {
      cancelAnimationFrame(current.raf);
      current.release();
      current.pause();
    }
    if (mounted) { setPlaying(""); setError(""); setPos(0) }
  }, []);
  useEffect(() => {
    const leave = () => stop();
    const hide = () => { if (document.hidden) leave() };
    window.addEventListener("pagehide",leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      stop(false);
    };
  },[stop]);

  async function toggle(style: number, name: string, n: number, bpm: number) {
    const id = style + "-" + n;
    stop();
    if (id === playing) return;
    const current: Entry = {release: () => {}, pause: () => {}, raf:0};
    const done = () => { if (ref.current === current) stop() };
    current.release = claimPlayback(done);
    ref.current = current;
    setPlaying(id);
    const local = localBeat(name,n,bpm);
    try {
      if (local) {
        const c = audioContext();
        if (!c) throw Error("No audio support");
        const buffer = await loadClip(local);
        if (ref.current !== current) return;
        const node = c.createBufferSource();
        node.buffer = buffer;
        node.connect(c.destination);
        const t = c.currentTime;
        node.onended = done;
        current.pause = () => {
          node.onended = null;
          try { node.stop() } catch { /* already stopped */ }
        };
        node.start();
        // Keep state updates infrequent while the long list is open.
        let previous = -1;
        const track = () => {
          if (ref.current !== current) return;
          const p = Math.min(1, (c.currentTime - t) / buffer.duration);
          if (p - previous > .004) { previous = p; setPos(p) }
          current.raf = requestAnimationFrame(track);
        };
        track();
      } else {
        const a = new Audio("/midi-drums-bible/listen?b=" + id);
        a.ontimeupdate = () => {
          if (ref.current === current) setPos(a.duration ? a.currentTime / a.duration : 0);
        };
        a.onended = done;
        a.onerror = () => {
          if (ref.current !== current) return;
          stop();
          setError("Preview unavailable. Try another beat.");
        };
        current.pause = () => { a.onerror = null; a.onended = null; a.ontimeupdate = null; a.pause() };
        await a.play();
      }
    } catch {
      if (ref.current !== current) return;
      stop();
      setError("Preview unavailable. Try another beat.");
    }
  }
  return {stop: () => stop(), playing, error, pos, toggle};
}
