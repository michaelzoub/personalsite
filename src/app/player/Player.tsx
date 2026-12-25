"use client";
import { useEffect, useRef, useState } from "react";
import { createPlayer } from "./scene";
import { createStyleController } from "../player-lab/styles";
import { getLocalHour } from "./timeOfDay";
import styles from "./player.module.css";

export default function Player({ covers }: { covers: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let styleCtrl: ReturnType<typeof createStyleController> | null = null;
    let revealFrame = 0;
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
          revealFrame = requestAnimationFrame(() => setReady(true));
        }
      },
    );
    const timer = setInterval(() => {
      styleCtrl?.setTimeOfDay(getLocalHour());
    }, 60_000);
    return () => {
      cancelAnimationFrame(revealFrame);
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
          transition: "opacity 240ms ease",
        }}
        role="button"
        tabIndex={0}
        aria-pressed="false"
        aria-label="Turntable. Enter toggles overhead view. S inspects the sleeve. Space plays or pauses. Left and right skip tracks. Drag the vinyl or needle to seek."
      />
      <audio ref={audio} preload="none" />
    </main>
  );
}
