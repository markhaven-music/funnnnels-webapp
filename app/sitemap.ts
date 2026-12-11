import type { MetadataRoute } from "next";
import { livePosts, SITE } from "./blog/posts";

// m.thegrind.studio/sitemap.xml (the brand domain forwards it here: rewrites in
// grind-studio-landing-pages/vercel.json): the pages meant to be found by
// search. The store, every pack's sales page (all of them since 2026-12-11,
// "applica 1-4": the MIDI Drum Kit in English and Italian, the languages in
// use) and the blog. Order pages, upsells, downloads and the ad-only pages
// (articles, /top-hits-chords) stay out.
// Rebuilt every hour: a scheduled post is listed from its day on (blog/schedule.ts).
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = livePosts();
  const newest = posts.map((p) => p.date).sort().at(-1)!;
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/shop`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE}/jazz-midi-pack`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/en/midi-drum-kit`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/it/midi-drum-kit`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/famous-beats-bundle`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/top-hits-midi-bundle`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/drunk-swing-grooves`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/midi-drums-bible`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/blog`, lastModified: newest, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: p.date, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
