import type { Metadata } from "next";
// The fonts are files in the repo (app/_fonts, written by tools/fonts.mjs): a build asks Google nothing.
import geistSans from "./_fonts/geist-300-400-500-600-700.module.css";
import geistMono from "./_fonts/geist-mono-400-500-600.module.css";
import "./globals.css";
import { ORIGIN_BOUNCE_JS } from "@/lib/originBounce";

export const metadata: Metadata = {
  title: "funnnnels — Dashboard",
  description:
    "Your own funnel builder: landing pages, checkout, contacts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: ORIGIN_BOUNCE_JS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
