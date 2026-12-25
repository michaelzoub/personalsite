import * as T from "three/webgpu";
import {
  uv,
  float,
  min,
  fwidth,
  smoothstep,
  pass,
  mrt,
  output,
  normalView,
  diffuseColor,
  velocity,
  vec4,
} from "three/tsl";
import { ssgi } from "three/addons/tsl/display/SSGINode.js";
import { traa } from "three/addons/tsl/display/TRAANode.js";
import { RectAreaLightTexturesLib } from "three/addons/lights/RectAreaLightTexturesLib.js";

// The node renderer dispatches lights by constructor, so recreate them in its
// own Three revision. Keep targets and shadow bounds in world coordinates.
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
    light.shadow.mapSize.copy(source.shadow.mapSize);
    for (const key of ["bias", "normalBias", "radius", "intensity"])
      light.shadow[key] = source.shadow[key];
    for (const key of ["left", "right", "top", "bottom", "near", "far"])
      light.shadow.camera[key] = source.shadow.camera[key];
    light.shadow.camera.updateProjectionMatrix();
  }
  return light;
}

// Mirror vinyl.ts in TSL since WebGPU cannot run onBeforeCompile GLSL.
function setGrooves(mat, { bands, diameter }) {
  const r = uv().sub(0.5).length().mul(diameter);
  const footprint = fwidth(r).max(0.00001);
  const resolved = smoothstep(0.0008, 0.00205, footprint).oneMinus();
  const fine = r
    .mul((2 * Math.PI) / 0.0041)
    .sin()
    .mul(0.017)
    .mul(resolved)
    .mul(smoothstep(0.62, 0.63, r));
  const gap = bands.reduce((d, b) => min(d, r.sub(b).abs()), float(2));
  const band = smoothstep(0, footprint.add(0.005), gap)
    .oneMinus()
    .mul(min(1, float(0.005).div(footprint)));
  mat.roughnessNode = float(mat.roughness).add(fine).sub(band.mul(0.046));
  mat.colorNode = vec4(mat.color.r, mat.color.g, mat.color.b, 1).rgb.mul(
    band.mul(0.2).oneMinus(),
  );
}

export async function render(canvas, frame, report, signal) {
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
      for (const resource of resources.reverse()) resource.dispose();
    },
    { once: true },
  );
  renderer.setSize(frame.width, frame.height, false);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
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
  const env = pmrem.fromScene(studio, 0.035);
  resources.push(pmrem, env);
  scene.environment = env.texture;
  scene.environmentIntensity = frame.scene.environmentIntensity;
  for (const child of frame.scene.children)
    scene.add(child.isLight ? copyLight(child) : child.clone());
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
      "ior",
    ]) {
      if (key in old) mat[key] = old[key];
    }
    if (old.userData.grooves) setGrooves(mat, old.userData.grooves);
    o.material = mat;
    resources.push(mat);
  });
  const pipeline = new T.RenderPipeline(renderer);
  const main = pass(scene, camera);
  main.setMRT(
    mrt({ output, normal: normalView, diffuse: diffuseColor, velocity }),
  );
  const beauty = main.getTextureNode("output"),
    depth = main.getTextureNode("depth");
  const gi = ssgi(beauty, depth, main.getTextureNode("normal"), camera);
  gi.radius.value = 0.65;
  gi.giIntensity.value = 2;
  gi.sliceCount.value = 2;
  gi.stepCount.value = 8;
  const composite = vec4(
    beauty.rgb.mul(gi.a).add(main.getTextureNode("diffuse").rgb.mul(gi.rgb)),
    1,
  );
  const temporal = traa(
    composite,
    depth,
    main.getTextureNode("velocity"),
    camera,
  );
  pipeline.outputNode = temporal;
  resources.push(main, gi, temporal, pipeline);
  let count = 0;
  function draw() {
    try {
      pipeline.render();
      report(backend + " · SSGI + TRAA · " + ++count + " / 32 frames", true);
      if (count < 32) raf = requestAnimationFrame(draw);
    } catch (e) {
      console.error(e);
      report("Showing WebGL · " + e.message);
    }
  }
  draw();
}
