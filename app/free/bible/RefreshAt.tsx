"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Re-read the server phase even if the visitor kept a video or the signup form open.
// Use the server's remaining time so a wrong device clock cannot trigger a refresh loop.
export default function RefreshAt({ delay }: { delay: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setTimeout(() => router.refresh(), delay + 250);
    return () => clearTimeout(timer);
  }, [delay, router]);
  return null;
}
