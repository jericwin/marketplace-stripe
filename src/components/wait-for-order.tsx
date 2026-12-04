"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-renders the page every 2 s (for up to a minute) until the webhook has saved the order. */
export function WaitForOrder() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 30) clearInterval(timer);
      else router.refresh();
    }, 2000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
