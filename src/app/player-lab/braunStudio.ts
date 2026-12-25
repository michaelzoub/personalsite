import * as T from "three";
import type { PlayerFrame } from "../player/scene";

/**
 * Braun Studio (60 FPS)
 *
 * Clones the full player-lab scene (cabinet, record crate, sleeve, dust cover,
 * turntable) at exact 1:1 camera framing, and re-grades it for warm Japanese
 * listening-room / Dieter Rams analog product photography at 60 FPS.
 */
export async function render(
  canvas: HTMLCanvasElement,
  frame: PlayerFrame,
  report: (s: string, ready?: boolean) => void,
  signal: AbortSignal,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(frame.width, frame.height, false);
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = frame.scene.clone();
  const camera = frame.camera.clone();
  const disposables: { dispose(): void }[] = [renderer];

  // Warm north-window + walnut-bounce PMREM environment
  const studio = new T.Scene();
  studio.background = new T.Color(0.1, 0.095, 0.088);
  const panelGeo = new T.PlaneGeometry(1, 1);
  const cards: [number, number, number, number, number, [number, number, number]][] = [
    [-6.0, 5.2, 1.2, 4.5, 6.5, [7.8, 7.2, 6.5]],
    [5.0, 2.5, -3.2, 1.4, 6.5, [3.2, 3.35, 3.7]],
    [0.0, 8.0, 0.5, 5.5, 4.0, [1.5, 1.44, 1.36]],
    [0.0, -5.0, 0.0, 12, 12, [0.3, 0.21, 0.14]],
  ];
  const cardMats: T.Material[] = [];
  for (const [x, y, z, w, h, rgb] of cards) {
    const m = new T.MeshBasicMaterial({ color: new T.Color(...rgb) });
    cardMats.push(m);
    const card = new T.Mesh(panelGeo, m);
    card.position.set(x, y, z);
    card.scale.set(w, h, 1);
    card.lookAt(0, 0, 0);
    studio.add(card);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio, 0.02);
  pmrem.dispose();
  panelGeo.dispose();
  cardMats.forEach((m) => m.dispose());
  disposables.push(env);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.82;

  // Replace flat ambient fill with moody directional key + warm walnut bounce
  scene.traverse((obj) => {
    if (obj instanceof T.HemisphereLight) {
      obj.color.setHex(0xfff4e4);
      obj.groundColor.setHex(0x6e5a47);
      obj.intensity = 0.22;
    } else if (obj instanceof T.DirectionalLight) {
      obj.color.setHex(0xfff1dc);
      obj.intensity = 1.35;
      obj.shadow.mapSize.set(2048, 2048);
      obj.shadow.radius = 3.5;
    }
  });

  let raf = 0;
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(raf);
      for (const d of disposables.reverse()) d.dispose();
    },
    { once: true },
  );

  report("Braun Studio · Full Scene · 60 FPS · AgX", true);

  function loop() {
    if (signal.aborted) return;
    camera.copy(frame.camera);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
}
