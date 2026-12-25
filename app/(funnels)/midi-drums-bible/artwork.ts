// Delivery sizes of the original gold artwork. Use native selection so the browser
// can preload one appropriate size without waiting for hydration or a CDN resize.
const root = "/funnels/midi-drums-bible/v3";
const fit = (name: string, widths: number[]) =>
  widths.map(w => `${root}/fit/${name}-${w}.webp ${w}w`).join(", ");
const master = (name: string, widths: number[], original: number) =>
  `${fit(name, widths)}, ${root}/${name}-${original}.webp ${original}w`;

export const wordmarkSet = master("logo", [176, 304, 352, 440, 528, 640], 1000);
export const glassSet = master("box-glass", [136, 208, 288, 368, 456, 528, 736, 840], 1000);
export const bonusSet = (name: string) => master(`box-${name}`, [80, 112, 144, 176, 224, 288], 480);
export const cardSet = (name: string) => master(name, [128, 192, 232, 288, 344, 416], 480);
export const badgeSet = (name: string, full: string) => `${fit(name, [96, 144])}, ${full} 172w`;
