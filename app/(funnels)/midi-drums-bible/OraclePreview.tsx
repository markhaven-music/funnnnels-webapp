"use client";

import {useMemo, useState} from "react";
import beats from "./oracle/beats.json";
import {FEELINGS, type Feeling} from "./oracle/feelings";
import {find} from "./oracle/search";
import {useBeatPreview} from "./useBeatPreview";
import p from "./premium.module.css";

// Share ORACLE's matching rules, never its private MIDI paths or order access.
export function OraclePreview() {
  const [tempo,setTempo] = useState("154");
  const [feel,setFeel] = useState<Feeling>("hard");
  const player = useBeatPreview();
  const valid = Number(tempo) >= 50 && Number(tempo) <= 250;
  const rows = useMemo(() => valid ? find(Number(tempo),feel,null).slice(0,3) : [], [tempo,feel,valid]);
  return <div className={p.finder}>
    <div className={p.filters}>
      <label>BPM<input value={tempo} type="number" inputMode="numeric" min="50" max="250"
        onChange={e=>{player.stop(); setTempo(e.target.value)}} /></label>
      <label>Feel<select value={feel} onChange={e=>{player.stop(); setFeel(e.target.value as Feeling)}}>
        {FEELINGS.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
      </select></label>
    </div>
    {!rows.length && <p role="status">Enter a tempo from 50 to 250 BPM.</p>}
    {rows.map(r=>{
      const id = r.style + "-" + r.n;
      const name = beats.styles[r.style].name;
      const label = name + " " + String(r.n).padStart(2,"0");
      const playing = player.playing === id;
      return <button type="button" data-oracle-play="" key={id} onClick={()=>void player.toggle(r.style,name,r.n,r.bpm)}
        aria-pressed={playing}>
        <span className={p.srOnly}>{playing ? "Stop " : "Play "}</span>
        <span className={p.disc} aria-hidden><span className={playing ? p.square : p.triangle} /></span>
        <b>{label}</b>
        <small>{r.bpm} BPM</small>
        {playing && <i className={p.progress} style={{transform:"scaleX("+player.pos+")"}} aria-hidden />}
      </button>
    })}
    <small role="status">{player.error || "Previews play at their original tempo. Matches can include half or double time."}</small>
  </div>;
}
