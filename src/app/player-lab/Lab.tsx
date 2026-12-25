"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { createPlayer, type PlayerFrame } from "../player/scene";
import {
  STYLE_PRESETS,
  createStyleController,
  type StyleId,
  type StyleParams,
} from "./styles";
import {
  formatHour,
  getLocalHour,
  sampleTimeLighting,
} from "../player/timeOfDay";
import WoodDial from "./WoodDial";
import StyleDial from "./StyleDial";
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
  const [style, setStyle] = useState<StyleId>("alien");
  const [hour, setHour] = useState<number>(() => getLocalHour());
  const styleController = useRef<ReturnType<typeof createStyleController> | null>(
    null,
  );
  const applyStyle = useCallback(
    (id: StyleId, overrides?: Partial<StyleParams>) => {
      styleController.current?.apply(id, overrides);
    },
    [],
  );
  const applyVolumetric = useCallback((density: number, intensity: number) => {
    styleController.current?.setVolumetric(density, intensity);
  }, []);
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
  useEffect(() => {
    if (!frame) return;
    const ctrl = createStyleController(frame);
    styleController.current = ctrl;
    return () => {
      ctrl.dispose();
      styleController.current = null;
    };
  }, [frame?.scene]);
  useEffect(() => {
    styleController.current?.apply(style);
  }, [style, frame?.scene]);
  useEffect(() => {
    styleController.current?.setTimeOfDay(hour);
  }, [hour, frame?.scene]);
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
        <div role="group" aria-label="Art direction">
          {STYLE_PRESETS.map((preset) => (
            <button
              disabled={!frame}
              key={preset.id}
              aria-pressed={style === preset.id}
              onClick={() => {
                setStyle(preset.id);
                if (mode !== 0) setMode(0);
              }}
            >
              {preset.name}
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
      <StyleDial
        style={style}
        onApply={applyStyle}
        onVolumetric={applyVolumetric}
      />
      <footer>
        <span role="status">
          {!frame
            ? "Loading scene…"
            : mode
              ? status
              : (STYLE_PRESETS.find((p) => p.id === style)?.subtitle ??
                "WebGL 2 · MSAA · variance shadows")}
        </span>
        <label>
          Time
          <input
            type="range"
            min="0"
            max="23.95"
            step="0.05"
            value={hour}
            onChange={(e) => setHour(Number(e.target.value))}
          />
          {formatHour(hour)} · {sampleTimeLighting(hour).label}
        </label>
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
