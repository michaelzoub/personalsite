import * as T from "three/webgpu";
import {
  uv,
  float,
  min,
  sin,
  fwidth,
  smoothstep,
  pass,
  mrt,
  output,
  normalView,
  vec4,
} from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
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

// Custom TSL vinyl micro-grooves + track-gap bands + clearcoat sheen
function setVinylGrooves(mat, { bands, diameter }) {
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

export { renderContactAO } from "./gtvbao.js";

export async function render(canvas, frame, report, signal) {
  report("Vinyl Studio · initializing WebGPU…");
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
  renderer.toneMappingExposure = 1.12;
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

  // Studio PMREM reflections for dynamic vinyl & brushed metal highlights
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
  const env = pmrem.fromScene(studio, 0.024);
  resources.push(pmrem, env);
  scene.environment = env.texture;
  scene.environmentIntensity = Math.max(frame.scene.environmentIntensity, 0.8);

  // Clone the full player-lab scene (turntable, tonearm, sleeve, desk, lights)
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

    if (old.userData.grooves) setVinylGrooves(mat, old.userData.grooves);
    o.material = mat;
    resources.push(mat);
  });

  // RenderPipeline: GTAO + Denoise + SMAA + AgX
  const pipeline = new T.RenderPipeline(renderer);
  const main = pass(scene, camera);
  main.setMRT(mrt({ output, normal: normalView }));

  const beauty = main.getTextureNode("output");
  const depth = main.getTextureNode("depth");
  const normal = main.getTextureNode("normal");

  const gtao = ao(depth, normal, camera);
  gtao.resolutionScale = 0.75;
  gtao.radius.value = 0.45;
  gtao.distanceExponent.value = 1.5;
  gtao.thickness.value = 1.2;
  gtao.samples.value = 16;

  const smoothAo = denoise(gtao.getTextureNode(), depth, normal, camera);
  const composited = vec4(
    beauty.rgb.mul(smoothAo.r.mul(0.55).add(0.45)),
    beauty.a,
  );
  const antialiased = smaa(composited);

  pipeline.outputNode = antialiased;
  resources.push(main, gtao, smoothAo, antialiased, pipeline);

  function draw() {
    if (signal.aborted) return;
    try {
      pipeline.render();
      report(`Vinyl Studio · ${backend} · GTAO + SMAA + AgX`, true);
    } catch (e) {
      console.error(e);
      report("Showing WebGL · " + e.message);
    }
  }

  draw();
}
