import * as T from "three";
import { DenoiseMaterial, WebGLPathTracer } from "three-gpu-pathtracer";
import type { PlayerFrame } from "../player/scene";

export function render(
  canvas: HTMLCanvasElement,
  frame: PlayerFrame,
  report: (s: string, ready?: boolean) => void,
  signal: AbortSignal,
) {
  const renderer = new T.WebGLRenderer({ canvas });
  renderer.setSize(frame.width, frame.height, false);
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.12;
  const tracer = new WebGLPathTracer(renderer);
  const scene = frame.scene.clone();
  const camera = frame.camera.clone();
  const cube = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType });
  const denoise = new DenoiseMaterial({ sigma: 3.5, kSigma: 1.5, threshold: 0.2 });
  const temporary: T.Material[] = [denoise];
  // Filter only complete samples, not each partially rendered tile.
  tracer.renderToCanvasCallback = (target, gl, quad) => {
    if (Math.abs(tracer.samples - Math.round(tracer.samples)) > 0.00001) return;
    const original = quad.material;
    denoise.map = target.texture;
    denoise.threshold = Math.max(0.05, 0.42 / Math.sqrt(tracer.samples));
    quad.material = denoise;
    quad.render(gl);
    quad.material = original;
  };
  let raf = 0;
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(raf);
      // 0.0.23 constructs _quad but dispose() looks for _renderQuad.
      const internal = tracer as WebGLPathTracer & {
        _quad?: unknown;
        _renderQuad?: unknown;
        _lowResPathTracer?: { dispose(): void };
      };
      internal._renderQuad ??= internal._quad;
      internal._lowResPathTracer?.dispose();
      tracer.dispose();
      cube.dispose();
      temporary.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  new T.CubeCamera(0.1, 40, cube).update(renderer, frame.studio);
  scene.environment = cube.texture;
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const mat = obj.material;
    if (mat.isMeshBasicMaterial) {
      // Transparent contact and room-shadow overlays are replaced by traced occlusion.
      if (mat.transparent && !obj.castShadow && mat.opacity < 1) {
        obj.visible = false;
        return;
      }
      const paper = new T.MeshStandardMaterial({
        color: mat.color,
        map: mat.map,
        transparent: mat.transparent,
        opacity: mat.opacity,
        side: mat.side,
        roughness: 0.8,
      });
      obj.material = paper;
      temporary.push(paper);
    }
  });
  tracer.textureSize.set(1024, 1024);
  tracer.bounces = 5;

  tracer.renderDelay = 0;
  tracer.minSamples = 1;
  tracer.fadeDuration = 0;
  tracer.rasterizeScene = false;
  tracer.setScene(scene, camera);
  const targetSamples = 128;
  // Supersample so Monte Carlo noise grains are finer at the exact same object scale
  const hiResScale = frame.width * frame.height > 1800000 ? 1.25 : 1.5;
  let preview = true;
  function syncTransforms(src: T.Object3D, dst: T.Object3D) {
    dst.position.copy(src.position);
    dst.quaternion.copy(src.quaternion);
    dst.scale.copy(src.scale);
    dst.visible = src.visible;
    const n = Math.min(src.children.length, dst.children.length);
    for (let i = 0; i < n; i++) syncTransforms(src.children[i], dst.children[i]);
  }

  function restart() {
    cancelAnimationFrame(raf);
    report("WebGL preview · tracing first sample…");
    syncTransforms(frame.scene, scene);
    scene.updateMatrixWorld(true);
    camera.copy(frame.camera);
    tracer.setScene(scene, camera);
    preview = true;
    tracer.renderScale = 0.5;
    tracer.tiles.set(1, 1);
    sample();
  }
  function sample() {
    try {
      tracer.renderSample();
      const count = Math.floor(tracer.samples + 1e-5);
      if (preview && count >= 2) {
        report("Path tracing · preview · refining…", true);
        preview = false;
        tracer.renderScale = hiResScale;
        const tiles = frame.width * frame.height > 1000000 ? 4 : 3;
        tracer.tiles.set(tiles, tiles);
        tracer.reset();
      } else if (!preview && count > 0)
        report(
          `Path tracing · ${count} / ${targetSamples} samples · ${hiResScale}x supersampled · AgX`,
          true,
        );
      if (count < targetSamples) raf = requestAnimationFrame(sample);
    } catch (error) {
      report("Showing WebGL · " + String(error));
    }
  }
  restart();
  return restart;
}
