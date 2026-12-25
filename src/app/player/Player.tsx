"use client";
import { useEffect, useRef } from "react";
import { createPlayer } from "./scene";
import { createStyleController } from "../player-lab/styles";
import styles from "./player.module.css";

export default function Player({ covers }: { covers: string[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    let styleCtrl: ReturnType<typeof createStyleController> | null = null;
    const disposePlayer = createPlayer(
      canvas.current!,
      covers,
      audio.current!,
      (frame) => {
        if (!styleCtrl) {
          styleCtrl = createStyleController(frame);
          styleCtrl.apply("alien");
        }
      },
    );
    return () => {
      styleCtrl?.dispose();
      disposePlayer();
    };
  }, [covers]);
  return (
    <main className={styles.room}>
      <canvas
        ref={canvas}
        role="button"
        tabIndex={0}
        aria-pressed="false"
        aria-label="Turntable. Enter toggles overhead view. S inspects the sleeve. Space plays or pauses. Left and right skip tracks. Drag the vinyl or needle to seek."
      />
      <audio ref={audio} preload="none" />
    </main>
  );
}
