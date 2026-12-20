"use client";

import { useEffect, useState } from "react";
import { stopClip } from "../webAudioClip";
import p from "./premium.module.css";

// The hero video: its own frame (Wistia's still, as webp in v2/) with the yellow play disc, and Wistia's player only
// after the tap (docs/page-speed.md rule 3: the player cost ~1 s of a phone's processor and kept the page at 85).
type Video = { wistiaId: string; title: string };

export function VslFacade({ initial, release, early, testNow, className }: {
  initial: Video;
  release: Video;
  early: string;
  testNow: number | null;
  className: string;
}) {
  const [on, setOn] = useState(false);
  const [video, setVideo] = useState(initial);
  const { wistiaId, title } = video;
  useEffect(() => {
    if (on || initial.wistiaId === release.wistiaId) return;
    const left = Date.parse(early) - (testNow ?? Date.now());
    if (testNow !== null && left > 0) return;
    const timer = setTimeout(() => setVideo(release), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [early, initial, release, testNow, on]);
  return (
    <div className={className}>
      {on ? (
        <iframe
          src={`https://fast.wistia.net/embed/iframe/${wistiaId}?playerColor=f5b800&videoFoam=false&autoPlay=true`}
          title={title}
          allow="autoplay; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" className={p.vslBtn} onClick={() => { stopClip(); setOn(true); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/funnels/midi-drums-bible/v2/vsl-${wistiaId}-960.webp`}
            srcSet={`/funnels/midi-drums-bible/v2/vsl-${wistiaId}-640.webp 640w, /funnels/midi-drums-bible/v2/vsl-${wistiaId}-960.webp 960w`}
            sizes="(max-width: 960px) 100vw, 920px"
            alt=""
            width={960}
            height={540}
            fetchPriority="high"
          />
          <span className={`${p.disc} ${p.discBig} ${p.vslDisc}`} aria-hidden>
            <span className={p.triangle} />
          </span>
          <span className={p.srOnly}>Play the video: {title}</span>
        </button>
      )}
    </div>
  );
}
