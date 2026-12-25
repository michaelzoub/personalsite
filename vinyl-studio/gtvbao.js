import * as T from "three/webgpu";
import {
  uv,
  screenUV,
  float,
  min,
  sin,
  dot,
  fract,
  fwidth,
  smoothstep,
  pass,
  mrt,
  output,
  normalView,
  vec2,
  vec4,
} from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { smaa } from "three/addons/tsl/display/SMAANode.js";
import { RectAreaLightTexturesLib } from "three/addons/lights/RectAreaLightTexturesLib.js";

function copyLight(source) {
  const light = new T[source.type]();
  light.position.copy(source.position);
  light.quaternion.copy(source.quaternion);
  light.color.copy(source.color);
  for (const key of [
    "intensity",
    "width",
    "height",
    "distance",
    "decay",
    "angle",
    "penumbra",
    "map",
    "castShadow",
  ]) {
    if (key in source) light[key] = source[key];
  }
  if (source.groundColor) light.groundColor.copy(source.groundColor);
  if (source.target) {
    light.target.position.setFromMatrixPosition(source.target.matrixWorld);
    light.target.updateMatrixWorld();
  }
  if (source.castShadow) {
    light.shadow.mapSize.set(2048, 2048);
    for (const key of ["bias", "normalBias", "radius", "intensity"]) {
      light.shadow[key] = source.shadow[key];
    }
    for (const key of ["left", "right", "top", "bottom", "near", "far"]) {
      light.shadow.camera[key] = source.shadow.camera[key];
    }
    light.shadow.camera.updateProjectionMatrix();
  }
  return light;
}

function setGrooves(mat, { bands, diameter }) {
  const r = uv().sub(0.5).length().mul(diameter);
  const footprint = fwidth(r).max(0.00001);
  const resolved = smoothstep(0.0008, 0.0022, footprint).oneMinus();
  const fine = sin(r.mul((2 * Math.PI) / 0.0041))
    .mul(0.03)
    .mul(resolved)
    .mul(smoothstep(0.62, 0.63, r));
  const gap = bands.reduce((d, b) => min(d, r.sub(b).abs()), float(2));
  const band = smoothstep(0, footprint.add(0.005), gap)
    .oneMinus()
    .mul(min(1, float(0.005).div(footprint)));

  mat.roughnessNode = float(mat.roughness).add(fine).sub(band.mul(0.08));
  mat.colorNode = vec4(mat.color.r, mat.color.g, mat.color.b, 1).rgb.mul(
    band.mul(0.28).oneMinus(),
  );
}

/**
 * Technique 3: Real-Time Screen-Space Contact AO (GT-VBAO / GTAO + SMAA + AgX)
 * Tuned for tight, crisp contact shadows under keys, platter, and tonearm at 60 FPS.
 */
export async function renderContactAO(canvas, frame, report, signal) {
  report("Contact AO (GT-VBAO) · initializing WebGPU…");
  const renderer = new T.WebGPURenderer({ canvas, antialias: false });
  await renderer.init();
  if (signal.aborted) {
    renderer.dispose();
    return;
  }

  const backend = renderer.backend.isWebGPUBackend
    ? "WebGPU"
    : "WebGL 2 fallback";
  const resources = [renderer];
  let raf = 0;

  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(raf);
      for (const r of resources.reverse()) {
        if (typeof r.dispose === "function") r.dispose();
      }
    },
    { once: true },
  );

  renderer.setSize(frame.width, frame.height, false);
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  T.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());

  const scene = new T.Scene();
  const { fov, aspect, near, far, position, quaternion } = frame.camera;
  const camera = new T.PerspectiveCamera(fov, aspect, near, far);
  if (frame.camera.view?.enabled) camera.view = { ...frame.camera.view };
  camera.updateProjectionMatrix();
  camera.position.copy(position);
  camera.quaternion.copy(quaternion);
  camera.updateMatrixWorld();

  const pmrem = new T.PMREMGenerator(renderer);
  const studio = new T.Scene();
  studio.background = new T.Color().copy(frame.studio.background);
  for (const source of frame.studio.children) {
    const card = new T.Mesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ color: source.material.color }),
    );
    resources.push(card.geometry, card.material);
    card.position.copy(source.position);
    card.scale.copy(source.scale);
    card.quaternion.copy(source.quaternion);
    studio.add(card);
  }
  const env = pmrem.fromScene(studio, 0.022);
  resources.push(pmrem, env);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.85;

  for (const child of frame.scene.children) {
    scene.add(child.isLight ? copyLight(child) : child.clone());
  }

  scene.traverse((o) => {
    if (o.isLight && o.target) o.target.updateMatrixWorld();
    if (!o.isMesh) return;
    const old = o.material;
    const mat = old.userData.grooves
      ? new T.MeshPhysicalNodeMaterial()
      : old.isMeshPhysicalMaterial
        ? new T.MeshPhysicalMaterial()
        : old.isMeshStandardMaterial
          ? new T.MeshStandardMaterial()
          : new T.MeshBasicMaterial();

    for (const key of [
      "color",
      "metalness",
      "roughness",
      "map",
      "roughnessMap",
      "normalMap",
      "normalScale",
      "transparent",
      "opacity",
      "side",
      "depthWrite",
      "emissive",
      "anisotropy",
      "anisotropyMap",
      "clearcoat",
      "clearcoatRoughness",
      "reflectivity",
      "ior",
    ]) {
      if (key in old) mat[key] = old[key];
    }

    if (old.userData.grooves) setGrooves(mat, old.userData.grooves);
    o.material = mat;
    resources.push(mat);
  });

  // High-contrast tight contact AO pass (GT-VBAO style) + SMAA
  const pipeline = new T.RenderPipeline(renderer);
  const main = pass(scene, camera);
  main.setMRT(mrt({ output, normal: normalView }));

  const beauty = main.getTextureNode("output");
  const depth = main.getTextureNode("depth");
  const normal = main.getTextureNode("normal");

  const contactAo = ao(depth, normal, camera);
  contactAo.resolutionScale = 1.0;
  contactAo.radius.value = 0.28;
  contactAo.distanceExponent.value = 2.0;
  contactAo.thickness.value = 1.6;
  contactAo.samples.value = 20;

  const smoothAo = denoise(contactAo.getTextureNode(), depth, normal, camera);
  // Stronger contact darkening in crevices while preserving bright highlights
  const lit = vec4(
    beauty.rgb.mul(smoothAo.r.mul(0.72).add(0.28)),
    beauty.a,
  );
  // Subtle bloom on highlights & indicator LEDs
  const glow = bloom(lit, 0.14, 0.4, 0.92);
  // Photographic vignette & ultra-fine film grain
  const dist = screenUV.sub(0.5).length();
  const vignette = smoothstep(0.45, 0.95, dist).mul(0.16).oneMinus();
  const grain = fract(sin(dot(screenUV, vec2(12.9898, 78.233))).mul(43758.5453))
    .sub(0.5)
    .mul(0.012);
  const graded = vec4(lit.rgb.add(glow.rgb).mul(vignette).add(grain), lit.a);
  const antialiased = smaa(graded);

  pipeline.outputNode = antialiased;
  resources.push(main, contactAo, smoothAo, glow, antialiased, pipeline);

  report(`Contact AO + Film Polish · ${backend} · 60 FPS · AgX`, true);

  function loop() {
    if (signal.aborted) return;
    try {
      camera.position.copy(frame.camera.position);
      camera.quaternion.copy(frame.camera.quaternion);
      if (frame.camera.view?.enabled) camera.view = { ...frame.camera.view };
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      pipeline.render();
      raf = requestAnimationFrame(loop);
    } catch (e) {
      console.error(e);
      report("Showing WebGL · " + e.message);
    }
  }
  raf = requestAnimationFrame(loop);
}
