"use client";
import { useEffect, useState, useRef } from "react";
import { createPlayer, type PlayerFrame } from "../player/scene";
import WoodDial from "./WoodDial";
import styles from "./lab.module.css";

const modes = [
  "WebGL",
  "WebGPU",
  "Path tracing",
  "Vinyl Studio",
  "Baked Lightmap",
  "Hybrid Bake",
  "Contact AO",
  "Braun Studio",
];
const views = ["Angled", "Overhead", "Sleeve"];
export default function Lab({ covers }: { covers: string[] }) {
  const base = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const [snapshot, setSnapshot] = useState<{
    frame: PlayerFrame;
    id: number;
  }>();
  const frame = snapshot?.frame;
  const updateTrace = useRef<(() => void) | undefined>(undefined);
  const [split, setSplit] = useState(0);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState(0);
  const [view, setView] = useState(0);
  const [status, setStatus] = useState("");
  const [interacting, setInteracting] = useState(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () =>
      createPlayer(base.current!, covers, new Audio(), (frame) =>
        setSnapshot((prev) => ({ frame, id: (prev?.id ?? 0) + 1 })),
      ),
    [covers],
  );
  // Pose changes mutate the existing camera. Keep the tracer and BVH alive.
  const revision =
    mode === 2 ? frame?.width + "x" + frame?.height : snapshot?.id;
  useEffect(() => {
    if (mode === 2) updateTrace.current?.();
  }, [frame, mode]);
  useEffect(() => {
    if (!frame || !mode) return;
    const canvas = layer.current!;
    const abort = new AbortController();
    const report = (text: string, ready = false) => {
      if (abort.signal.aborted) return;
      setReady(ready);
      setStatus(text);
      canvas.style.visibility = ready ? "visible" : "hidden";
    };
    report("WebGL preview · preparing renderer…");
    async function run() {
      if (mode === 2) {
        const { render } = await import("./trace");
        if (!abort.signal.aborted)
          updateTrace.current = render(canvas, frame!, report, abort.signal);
      } else if (mode === 3) {
        const { render } = await import("vinyl-studio");
        if (!abort.signal.aborted)
          await render(canvas, frame!, report, abort.signal);
      } else if (mode === 4) {
        const { render } = await import("./bakedLightmap");
        if (!abort.signal.aborted)
          render(canvas, frame!, report, abort.signal);
      } else if (mode === 5) {
        const { render } = await import("./hybridBake");
        if (!abort.signal.aborted)
          render(canvas, frame!, report, abort.signal);
      } else if (mode === 6) {
        const { renderContactAO } = await import("vinyl-studio");
        if (!abort.signal.aborted)
          await renderContactAO(canvas, frame!, report, abort.signal);
      } else if (mode === 7) {
        const { render } = await import("./braunStudio");
        if (!abort.signal.aborted)
          await render(canvas, frame!, report, abort.signal);
      } else {
        const { render } = await import("player-gpu");
        if (!abort.signal.aborted)
          await render(canvas, frame!, report, abort.signal);
      }
    }
    const timer = setTimeout(
      () => run().catch((error) => report("Showing WebGL · " + error.message)),
      mode === 2 ? 0 : 120,
    );
    return () => {
      clearTimeout(timer);
      updateTrace.current = undefined;
      abort.abort();
      canvas.style.visibility = "hidden";
    };
  }, [mode, revision, frame?.scene]);
  return (
    <main className={styles.lab}>
      <header>
        <h1>Player lab</h1>
        <div role="group" aria-label="Renderer">
          {modes.map((name, i) => (
            <button
              key={name}
              aria-pressed={mode === i}
              onClick={() => setMode(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Camera">
          {views.map((name, i) => (
            <button
              disabled={!frame}
              key={name}
              aria-pressed={view === i}
              onClick={() => {
                if (view !== i) {
                  setView(i);
                  frame?.view(i as 0 | 1 | 2);
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {ready && (mode === 2 || mode === 5) && (
          <button
            onClick={() => {
              const canvas = layer.current;
              if (!canvas) return;
              const a = document.createElement("a");
              a.download = `player-${views[view].toLowerCase()}.webp`;
              a.href = canvas.toDataURL("image/webp", 0.92);
              a.click();
            }}
          >
            Save frame
          </button>
        )}
      </header>
      <section
        aria-label="Turntable comparison"
        onPointerDown={() => {
          clearTimeout(settleTimer.current);
          setInteracting(true);
        }}
        onPointerUp={() => {
          clearTimeout(settleTimer.current);
          settleTimer.current = setTimeout(() => {
            setInteracting(false);
            if (mode === 2) updateTrace.current?.();
          }, 800);
        }}
      >
        <canvas ref={base} />
        {mode !== 0 && (
          <canvas
            key={mode + "-" + revision}
            ref={layer}
            style={{
              visibility: "hidden",
              opacity: interacting ? 0 : 1,
              transition: "opacity 160ms ease",
              clipPath: "inset(0 0 0 " + split + "%)",
            }}
          />
        )}
        {mode !== 0 && ready && split > 0 && split < 100 && (
          <div className={styles.line} style={{ left: split + "%" }} />
        )}
      </section>
      <WoodDial wood={frame?.wood} redraw={frame?.redraw} />
      <footer>
        <span role="status">
          {!frame
            ? "Loading scene…"
            : mode
              ? status
              : "WebGL 2 · MSAA · variance shadows"}
        </span>
        <label style={{ visibility: mode && ready ? "visible" : "hidden" }}>
          WebGL split
          <input
            type="range"
            min="0"
            max="100"
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
          />
          {split}%
        </label>
        <span>{frame && frame.width + " × " + frame.height}</span>
        <a href="/player">Play record ↗</a>
      </footer>
    </main>
  );
}
