"use client";

import { useEffect, useState } from "react";
import { LAUNCH } from "@/app/free/bible/launch";
import { VslFacade } from "../VslFacade";
import s from "./video.module.css";

const film = { wistiaId: "x8a674qu8h", title: "MIDI DRUMS BIBLE · Last day and all six bonuses" };
const close = Date.parse(LAUNCH.close);

export function LastDayVideo({ now }: { now: number | null }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("preview") === "open") return;
    function update() {
      setVisible((now ?? Date.now()) < close);
    }
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [now]);
  if (!visible) return null;
  return <VslFacade initial={film} release={film} early={LAUNCH.early} testNow={now} className={s.video} />;
}
