"use client";

import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createMicroSurfaces } from "../player/materials";
import {
  buildPartGroup,
  createStudioEnvironment,
  PART_SPECS,
  PartId,
} from "./parts";
import WoodDial from "../player-lab/WoodDial";
import styles from "./inspect.module.css";

type Review = {
  rating: number | null;
  notes: string;
};

type ReviewMap = Record<PartId, Review>;

const STORAGE_KEY = "player-inspect-reviews-v1";

function emptyReviews(): ReviewMap {
  return {
    vinyl: { rating: null, notes: "" },
    platter: { rating: null, notes: "" },
    tonearm: { rating: null, notes: "" },
    knob: { rating: null, notes: "" },
    buttons: { rating: null, notes: "" },
    chassis: { rating: null, notes: "" },
    cabinet: { rating: null, notes: "" },
    dustcover: { rating: null, notes: "" },
    sleeve: { rating: null, notes: "" },
    lamp: { rating: null, notes: "" },
    "test-arm": { rating: null, notes: "" },
  };
}

export default function Inspector({ covers }: { covers: string[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<T.PerspectiveCamera | null>(null);

  const [activeId, setActiveId] = useState<PartId>("vinyl");
  const [woodMat, setWoodMat] = useState<T.MeshStandardMaterial | undefined>();
  const [autoRotate, setAutoRotate] = useState(false);
  const [darkStage, setDarkStage] = useState(false);
  const [copied, setCopied] = useState<"all" | "current" | null>(null);
  const [reviews, setReviews] = useState<ReviewMap>(emptyReviews);

  // Load saved reviews from localStorage on mount.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setReviews((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore storage read errors.
    }
  }, []);

  // Persist reviews to localStorage.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
    } catch {
      // Ignore storage write errors.
    }
  }, [reviews]);

  const activeSpec =
    PART_SPECS.find((p) => p.id === activeId) ?? PART_SPECS[0];
  const activeReview = reviews[activeId];

  // Keep OrbitControls autoRotate in sync.
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Mount Three.js scene for the selected part.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const container = canvas.parentElement!;

    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    const scene = new T.Scene();
    const env = createStudioEnvironment(renderer);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.88;

    const key = new T.DirectionalLight(0xfff4e6, 1.35);
    key.position.set(-4.5, 7.5, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.00015;
    key.shadow.normalBias = 0.004;
    Object.assign(key.shadow.camera, {
      left: -3.5,
      right: 3.5,
      top: 3.5,
      bottom: -3.5,
      near: 0.5,
      far: 20,
    });

    const rim = new T.DirectionalLight(0xe8f0ff, 0.55);
    rim.position.set(4.5, 4.0, -4.0);

    const hemi = new T.HemisphereLight(0xffffff, 0xd8d3cc, 0.45);
    scene.add(key, rim, hemi);

    // Subtle shadow-catching studio floor.
    const floor = new T.Mesh(
      new T.PlaneGeometry(24, 24),
      new T.ShadowMaterial({ opacity: 0.18 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    floor.receiveShadow = true;
    scene.add(floor);

    const micro = createMicroSurfaces();
    const partGroup = buildPartGroup(activeId, micro, covers[0]);
    scene.add(partGroup);

    const camera = new T.PerspectiveCamera(28, 1, 0.02, 100);
    camera.position.set(...activeSpec.cameraPos);
    cameraRef.current = camera;

    if (activeId === "cabinet") {
      let found: T.MeshStandardMaterial | undefined;
      partGroup.traverse((obj) => {
        if (!found && obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial && obj.material.normalMap) {
          found = obj.material;
        }
      });
      setWoodMat(found);
    } else {
      setWoodMat(undefined);
    }

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.18;
    controls.maxDistance = 40;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.2;
    controls.target.set(...activeSpec.target);
    controls.update();
    controlsRef.current = controls;

    function resize() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (typeof partGroup.userData.update === "function") {
        partGroup.userData.update(now / 1000);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      setWoodMat(undefined);
      controlsRef.current = null;
      cameraRef.current = null;
      partGroup.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          const mat = obj.material as T.MeshStandardMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
      floor.geometry.dispose();
      (floor.material as T.Material).dispose();
      micro.dispose();
      env.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, covers]);

  function resetCamera() {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(...activeSpec.cameraPos);
    controlsRef.current.target.set(...activeSpec.target);
    controlsRef.current.update();
  }

  function setRating(value: number) {
    setReviews((prev) => ({
      ...prev,
      [activeId]: {
        ...prev[activeId],
        rating: prev[activeId].rating === value ? null : value,
      },
    }));
  }

  function setNotes(notes: string) {
    setReviews((prev) => ({
      ...prev,
      [activeId]: { ...prev[activeId], notes },
    }));
  }

  function buildSummary(onlyCurrent: boolean) {
    const list = onlyCurrent
      ? [activeSpec]
      : PART_SPECS.filter(
          (p) =>
            reviews[p.id].rating !== null ||
            reviews[p.id].notes.trim().length > 0,
        );
    const items = list.length > 0 ? list : [activeSpec];

    const lines: string[] = [
      `# Record Player 3D Element Review`,
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      "",
    ];

    for (const spec of items) {
      const rev = reviews[spec.id];
      const ratingStr = rev.rating ? `${rev.rating}/5` : "Unrated";
      lines.push(`## ${spec.name} (${spec.category}) — ${ratingStr}`);
      lines.push(`Materials: ${spec.materials.join("; ")}`);
      lines.push(
        `Notes: ${rev.notes.trim() ? rev.notes.trim() : "(no comments)"}`,
      );
      lines.push("");
    }
    return lines.join("\n").trim();
  }

  async function copySummary(onlyCurrent: boolean) {
    const text = buildSummary(onlyCurrent);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(onlyCurrent ? "current" : "all");
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Fallback if clipboard API is unavailable.
      window.prompt("Copy review summary:", text);
    }
  }

  const reviewedCount = PART_SPECS.filter(
    (p) =>
      reviews[p.id].rating !== null || reviews[p.id].notes.trim().length > 0,
  ).length;

  return (
    <main className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.brandTitle}>Turntable Inspector</div>
          <div className={styles.brandSub}>
            Isolated 3D parts · drag to orbit, scroll to zoom
          </div>
        </div>

        <nav className={styles.partList} aria-label="3D Parts">
          {PART_SPECS.map((part) => {
            const rev = reviews[part.id];
            const isActive = part.id === activeId;
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => setActiveId(part.id)}
                className={`${styles.partBtn} ${
                  isActive ? styles.partBtnActive : ""
                }`}
              >
                <span className={styles.partMeta}>
                  <span className={styles.partName}>{part.name}</span>
                  <span className={styles.partCat}>{part.category}</span>
                </span>
                <span className={styles.partBadges}>
                  {rev.notes.trim().length > 0 && (
                    <span className={styles.noteDot} title="Has notes" />
                  )}
                  {rev.rating !== null && (
                    <span className={styles.ratingPill}>{rev.rating}/5</span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <section
        className={`${styles.stage} ${darkStage ? styles.stageDark : ""}`}
      >
        <canvas ref={canvasRef} className={styles.canvas} />
        <div className={styles.stageHud}>
          <button type="button" className={styles.hudBtn} onClick={resetCamera}>
            Reset View
          </button>
          <button
            type="button"
            className={`${styles.hudBtn} ${
              autoRotate ? styles.hudBtnActive : ""
            }`}
            onClick={() => setAutoRotate((v) => !v)}
          >
            Auto-Rotate
          </button>
          <button
            type="button"
            className={`${styles.hudBtn} ${
              darkStage ? styles.hudBtnActive : ""
            }`}
            onClick={() => setDarkStage((v) => !v)}
          >
            {darkStage ? "Dark Studio" : "Light Studio"}
          </button>
        </div>
      </section>

      <aside className={styles.panel}>
        <WoodDial wood={woodMat} />
        <div>
          <div className={styles.sectionTitle}>{activeSpec.category}</div>
          <div className={styles.partHeading}>{activeSpec.name}</div>
          <p className={styles.partDesc}>{activeSpec.description}</p>
        </div>

        <div>
          <div className={styles.sectionTitle}>Material Spec</div>
          <ul className={styles.specList}>
            {activeSpec.materials.map((m) => (
              <li key={m} className={styles.specItem}>
                {m}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className={styles.sectionTitle}>Rating (1–5)</div>
          <div className={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`${styles.ratingBtn} ${
                  activeReview.rating === n ? styles.ratingBtnActive : ""
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className={styles.sectionTitle}>Refinement Notes</div>
          <textarea
            className={styles.textarea}
            placeholder="Note edge bevels, roughness, reflections, tolerances, or lighting tweaks..."
            value={activeReview.notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => copySummary(false)}
            className={`${styles.copyBtn} ${
              copied === "all" ? styles.copyBtnSuccess : ""
            }`}
          >
            {copied === "all"
              ? "Copied Summary to Clipboard"
              : `Copy Review Summary (${reviewedCount || 1} ${
                  (reviewedCount || 1) === 1 ? "part" : "parts"
                })`}
          </button>
          <button
            type="button"
            onClick={() => copySummary(true)}
            className={styles.secondaryBtn}
          >
            {copied === "current"
              ? "Copied Current Part"
              : "Copy Current Part Only"}
          </button>
        </div>
      </aside>
    </main>
  );
}
