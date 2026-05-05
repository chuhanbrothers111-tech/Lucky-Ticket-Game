import { useState, useRef } from "react";

export type AdState = "idle" | "watching";

export interface AdSystemOptions {
  /** Called after the ad completes successfully. Make the points API call here. */
  onAdComplete: () => void;
  /** Duration in seconds to simulate the ad. Default: 5 */
  duration?: number;
}

export interface AdSystem {
  adState: AdState;
  countdown: number;
  progress: number; // 0–100, useful for a progress bar
  startAd: () => void;
  isWatching: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// REAL AD INTEGRATION POINT
//
// To connect a real ad provider (Google AdMob, IronSource, Unity Ads, etc.),
// replace the body of `playAd()` below with your SDK call, e.g.:
//
//   async function playAd(): Promise<void> {
//     await AdMob.showRewardedAd({ adUnitId: "ca-app-pub-xxx/yyy" });
//   }
//
// The rest of the hook (state management, button disabling, countdown UI)
// stays the same — just swap the implementation of `playAd()`.
// ─────────────────────────────────────────────────────────────────────────────

async function playAd(
  duration: number,
  onTick: (secondsLeft: number) => void
): Promise<void> {
  return new Promise((resolve) => {
    let remaining = duration;
    onTick(remaining);

    const interval = setInterval(() => {
      remaining -= 1;
      onTick(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        resolve();
      }
    }, 1000);
  });
}

export function useAdSystem({
  onAdComplete,
  duration = 5,
}: AdSystemOptions): AdSystem {
  const [adState, setAdState] = useState<AdState>("idle");
  const [countdown, setCountdown] = useState(duration);
  const isRunning = useRef(false);

  async function startAd() {
    if (isRunning.current) return;
    isRunning.current = true;
    setAdState("watching");
    setCountdown(duration);

    await playAd(duration, (remaining) => setCountdown(remaining));

    setAdState("idle");
    isRunning.current = false;
    onAdComplete();
  }

  const progress = adState === "watching"
    ? Math.round(((duration - countdown) / duration) * 100)
    : 0;

  return {
    adState,
    countdown,
    progress,
    startAd,
    isWatching: adState === "watching",
  };
}
