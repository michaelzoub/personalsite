"use client";
import { useEffect, useRef, useState } from "react";
import { createPlayer } from "./scene";
import { createStyleController } from "../player-lab/styles";
import { getLocalHour } from "./timeOfDay";
import styles from "./player.module.css";

const INITIAL_PLAY_TIME_SEC = 19 * 60 + 45; // 19:45 — Skee Mask, Waldmeister (+2s)

export default function Player({ covers }: { covers: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let introSpin = false;
    try {
      const fromStorage = window.sessionStorage.getItem("player-egg-intro") === "1";
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("intro") === "1";
      if (fromStorage) window.sessionStorage.removeItem("player-egg-intro");
      if (fromQuery) {
        params.delete("intro");
        const nextUrl =
          window.location.pathname +
          (params.toString() ? `?${params.toString()}` : "") +
          window.location.hash;
        window.history.replaceState(null, "", nextUrl);
      }
      introSpin = fromStorage || fromQuery;
    } catch {
      // Ignore storage access errors
    }

    let styleCtrl: ReturnType<typeof createStyleController> | null = null;
    const disposePlayer = createPlayer(
      canvas.current!,
      covers,
      audio.current!,
      (frame) => {
        if (!styleCtrl) {
          styleCtrl = createStyleController(frame);
          styleCtrl.apply("alien");
          styleCtrl.setTimeOfDay(getLocalHour());
          frame.redraw?.();
          setReady(true);
          window.dispatchEvent(new Event("player-ready"));
        }
      },
      {
        initialTime: INITIAL_PLAY_TIME_SEC,
        autoplay: true,
        introSpin,
        immediateReveal: true,
      },
    );
    const timer = setInterval(() => {
      styleCtrl?.setTimeOfDay(getLocalHour());
    }, 60_000);
    return () => {
      clearInterval(timer);
      styleCtrl?.dispose();
      disposePlayer();
    };
  }, [covers]);

  return (
    <main className={styles.room}>
      <canvas
        ref={canvas}
        style={{
          opacity: ready ? 1 : 0,
        }}
        role="button"
        tabIndex={0}
        aria-pressed="false"
        aria-label="Turntable. Enter toggles overhead view. S inspects the albums. In album view, click the rear sleeve or press Enter to change records. Space plays or pauses. Left and right skip tracks. Drag the vinyl or needle to seek."
      />
      <audio ref={audio} preload="auto" />
    </main>
  );
}
