import * as T from "three";
import { DenoiseMaterial, WebGLPathTracer } from "three-gpu-pathtracer";
import type { PlayerFrame } from "../player/scene";

// In-memory cache of converged path-traced frames keyed by camera pose + size
const frameCache = new Map<string, ImageBitmap>();

function poseKey(frame: PlayerFrame) {
  const p = frame.camera.position;
  return `${frame.width}x${frame.height}:${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
}

/**
 * Technique 2: Hybrid Bake (Cached Path-Traced Backdrop + Instant Reload)
 *
 * Traces the static scene once to 48 denoised samples and caches the result
 * as an ImageBitmap per camera view. Switching back to any cached view loads
 * instantaneously at 60 FPS with zero GPU tracing overhead.
 */
export function render(
  canvas: HTMLCanvasElement,
  frame: PlayerFrame,
  report: (s: string, ready?: boolean) => void,
  signal: AbortSignal,
) {
  const key = poseKey(frame);
  const cached = frameCache.get(key);

  if (cached) {
    canvas.width = frame.width;
    canvas.height = frame.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(cached, 0, 0, frame.width, frame.height);
      report("Hybrid Bake · loaded from cache (instant · 0% GPU)", true);
      return;
    }
  }

  const renderer = new T.WebGLRenderer({
    canvas,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(frame.width, frame.height, false);
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.12;

  const tracer = new WebGLPathTracer(renderer);
  const scene = frame.scene.clone();
  const camera = frame.camera.clone();
  const cube = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType });
  const denoise = new DenoiseMaterial({ sigma: 3.2, kSigma: 1.5, threshold: 0.2 });
  const temporary: T.Material[] = [denoise];

  tracer.renderToCanvasCallback = (target, gl, quad) => {
    if (Math.abs(tracer.samples - Math.round(tracer.samples)) > 0.00001) return;
    const original = quad.material;
    denoise.map = target.texture;
    denoise.threshold = Math.max(0.06, 0.4 / Math.sqrt(tracer.samples));
    quad.material = denoise;
    quad.render(gl);
    quad.material = original;
  };

  let raf = 0;
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(raf);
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
  tracer.bounces = 4;
  tracer.renderDelay = 0;
  tracer.minSamples = 1;
  tracer.fadeDuration = 0;
  tracer.rasterizeScene = false;
  tracer.renderScale = 1.25;
  tracer.tiles.set(3, 3);
  tracer.setScene(scene, camera);

  const targetSamples = 48;
  report("Hybrid Bake · baking view once for instant cache…");

  function sample() {
    if (signal.aborted) return;
    try {
      tracer.renderSample();
      const count = Math.floor(tracer.samples + 1e-5);
      if (count > 0) {
        report(
          `Hybrid Bake · baking ${count} / ${targetSamples} (will cache for instant load)`,
          true,
        );
      }
      if (count < targetSamples) {
        raf = requestAnimationFrame(sample);
      } else {
        createImageBitmap(canvas)
          .then((bmp) => {
            frameCache.set(key, bmp);
            if (!signal.aborted) {
              report("Hybrid Bake · cached (instant on revisit · 0% GPU)", true);
            }
          })
          .catch(() => {});
      }
    } catch (error) {
      report("Showing WebGL · " + String(error));
    }
  }

  raf = requestAnimationFrame(sample);
}
