import { attachMeters } from "./meters";
import { vinylMaterial, vinylRadius } from "./vinyl";
import { createMicroSurfaces, createProceduralWoodTexture } from "./materials";
import {
  sleevePrint,
  keyPrint,
  screenPrint,
  portLabelPrint,
  knobScalePrint,
} from "./printing";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { createAlbum, radiusAt, records, supportsAudioMeters } from "./album";
import {
  buildFirstPersonRig,
  type HandPoseId,
  type HandPoseWeights,
} from "./testArm";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

function surface(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export type PlayerFrame = {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  renderer: T.WebGLRenderer;
  studio: T.Scene;
  width: number;
  height: number;
  view: (stop: 0 | 1 | 2) => void;
  wood?: T.MeshStandardMaterial;
  redraw?: () => void;
  setRenderOverride?: (
    fn:
      | ((
          renderer: T.WebGLRenderer,
          scene: T.Scene,
          camera: T.PerspectiveCamera,
        ) => void)
      | null,
  ) => void;
  setViewmodelFov?: (fov: number) => void;
};

export type PlayerOptions = {
  /** Initial album playback position in seconds (e.g. 1185 = 19:45, Waldmeister). */
  initialTime?: number;
  /** Start immediately in playing state with tonearm on groove & vinyl spinning. */
  autoplay?: boolean;
  /** Run the MineReconstruct-inspired cinematic orbit spin on initial reveal. */
  introSpin?: boolean;
  /** Invoke lab/style hook and start intro immediately on first frame without waiting for all 20 cover textures. */
  immediateReveal?: boolean;
};

export function createPlayer(
  canvas: HTMLCanvasElement,
  covers: string[],
  audio: HTMLAudioElement,
  lab?: (frame: PlayerFrame) => void,
  options?: PlayerOptions,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.VSMShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(20, 1, 1, 240);
  const pmrem = new T.PMREMGenerator(renderer);
  // Prefilter a broad window and a dim warm bounce for specular reflections.
  const studio = new T.Scene();
  studio.background = new T.Color(0.25, 0.245, 0.235);
  const panel = new T.PlaneGeometry();
  const softboxGrad = surface(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 18, 128, 128, 128);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.62, "#f0f0f0");
    g.addColorStop(0.88, "#8a8a8a");
    g.addColorStop(1, "#000000");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  function card(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: T.Color,
    soft = false,
  ) {
    const source = new T.Mesh(
      panel,
      new T.MeshBasicMaterial({
        color,
        map: soft ? softboxGrad : null,
      }),
    );
    source.position.set(x, y, z);
    source.scale.set(w, h, 1);
    source.lookAt(0, 0, 0);
    studio.add(source);
    return source.material;
  }
  const windowLight = card(-6, 5.2, 1.2, 5.6, 7.6, new T.Color(7.6, 7.7, 7.9), true);
  const overheadFill = card(0.5, 8.5, -1.5, 6.5, 4.2, new T.Color(2.4, 2.45, 2.55), true);
  const reflection = card(5.2, 2.2, -3, 1.8, 6.5, new T.Color(3.5, 2.95, 2.45), true);
  const rimStrip = card(4.5, 4.6, 4.2, 1.1, 5.8, new T.Color(3.1, 3.25, 3.55), true);
  const floorBounce = card(0, -5, 0, 12, 12, new T.Color(0.22, 0.17, 0.13));
  const env = pmrem.fromScene(studio, 0.02);
  panel.dispose();
  softboxGrad.dispose();
  windowLight.dispose();
  overheadFill.dispose();
  reflection.dispose();
  rimStrip.dispose();
  floorBounce.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.84;
  RectAreaLightUniformsLib.init();
  const softbox = new T.RectAreaLight(0xfff4e6, 1.9, 5.5, 3.5);
  softbox.position.set(-2.4, 9, 1.2);
  softbox.lookAt(1.64, 4, 0);
  scene.add(softbox);
  const sun = new T.DirectionalLight(0xfff3e2, 1.18);
  sun.position.set(-6.5, 11.5, 2.8);
  sun.target.position.set(1.64, 4, 0);
  scene.add(sun.target);
  sun.castShadow = true;
  const shadowSize = window.matchMedia("(pointer: coarse)").matches
    ? 1024
    : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, {
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 0.1,
    far: 30,
  });
  sun.shadow.normalBias = 0.0016;
  sun.shadow.radius = shadowSize / 460;
  sun.shadow.blurSamples = 10;
  sun.shadow.intensity = 0.84;
  sun.shadow.bias = -0.00006;
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xe5e3e2, 0.44));
  const micro = createMicroSurfaces();
  const material = (
    color: number,
    metalness = 0,
    roughness = 0.52,
    map: T.Texture | null = null,
  ) => new T.MeshStandardMaterial({ color, metalness, roughness, map });
  const physical = (params: T.MeshPhysicalMaterialParameters) =>
    new T.MeshPhysicalMaterial(params);

  const manager = new T.LoadingManager();
  const loader = new T.TextureLoader(manager);
  function scanned(id: string, color: number, repeat: number, relief: number) {
    function texture(channel: string) {
      const tex = loader.load(
        "/player-materials/" + id + "_" + channel + "_1k.jpg",
      );
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.setScalar(repeat);
      tex.anisotropy = 8;
      return tex;
    }
    const albedo = texture("diff");
    albedo.colorSpace = T.SRGBColorSpace;
    const finish = material(color, 0, 0.83, albedo);
    finish.normalMap = texture("nor_gl");
    finish.normalScale.setScalar(relief);
    finish.roughnessMap = texture("rough");
    return finish;
  }
  const wood = scanned("wood_table_001", 0xffffff, 2.4, 0.18);
  wood.map?.dispose();
  wood.map = createProceduralWoodTexture({
    resolution: 1024,
    baseColor: "#b58b63",
    grainColor: "#755132",
    variance: 0.75,
    grainFreq: 2.2,
    uvScale: 2.4,
  });
  wood.roughnessMap = null;
  wood.roughness = 0.76;
  const chrome = physical({
      color: 0xc8c9c8,
      metalness: 0.92,
      roughness: 0.24,
      normalMap: micro.brushedNormal,
      normalScale: new T.Vector2(0.035, 0.035),
      roughnessMap: micro.brushedRough,
      clearcoat: 0.12,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.25,
    }),
    ivory = physical({
      color: 0xe6e4df,
      metalness: 0.02,
      roughness: 0.38,
      ior: 1.5,
      normalMap: micro.polymerNormal,
      normalScale: new T.Vector2(0.035, 0.035),
      roughnessMap: micro.polymerRough,
      clearcoat: 0.06,
      clearcoatRoughness: 0.36,
    }),
    ink = physical({
      color: 0x1e1f22,
      metalness: 0.06,
      roughness: 0.46,
      ior: 1.5,
      normalMap: micro.polymerNormal,
      normalScale: new T.Vector2(0.04, 0.04),
      roughnessMap: micro.polymerRough,
    }),
    orange = physical({
      color: 0xfd4008,
      metalness: 0.0,
      roughness: 0.56,
      ior: 1.5,
      normalMap: micro.polymerNormal,
      normalScale: new T.Vector2(0.025, 0.025),
      roughnessMap: micro.polymerRough,
    });
  if (wood.normalMap) {
    wood.normalMap.wrapS = wood.normalMap.wrapT = T.MirroredRepeatWrapping;
    wood.normalMap.repeat.setScalar(1.4);
  }
  function mesh(
    geometry: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const obj = new T.Mesh(geometry, mat);
    obj.position.set(x, y, z);
    // Variance shadows include receivers. Keep transparent decals out of the depth pass.
    obj.receiveShadow = obj.castShadow = !(
      mat instanceof T.MeshBasicMaterial || mat.transparent
    );
    scene.add(obj);
    return obj;
  }
  function box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.025,
  ) {
    return mesh(new RoundedBoxGeometry(w, h, d, 8, r), mat, x, y, z);
  }
  function disc(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    bevel = Math.min(0.004, r * 0.08, h * 0.22),
  ) {
    if (bevel > 0.0004 && h > bevel * 2.2) {
      const half = h / 2;
      const pts = [
        new T.Vector2(0, -half),
        new T.Vector2(Math.max(0.0005, r - bevel), -half),
        new T.Vector2(r, -half + bevel),
        new T.Vector2(r, half - bevel),
        new T.Vector2(Math.max(0.0005, r - bevel), half),
        new T.Vector2(0, half),
      ];
      return mesh(
        new T.LatheGeometry(pts, r > 1 ? 256 : 96),
        mat,
        x,
        y,
        z,
      );
    }
    return mesh(
      new T.CylinderGeometry(r, r, h, r > 1 ? 512 : 256),
      mat,
      x,
      y,
      z,
    );
  }
  function face(
    map: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    return mesh(
      new T.PlaneGeometry(w, h),
      material(0xffffff, 0, 0.65, map),
      x,
      y,
      z,
    );
  }

  const center = 1.64;
  const trim = physical({
    color: 0x252629,
    metalness: 0.22,
    roughness: 0.58,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.025, 0.025),
    roughnessMap: micro.beadRough,
  });
  const lining = material(
    0xb5b0a7,
    0.12,
    0.58,
    surface(512, 512, (c) => {
      const gradient = c.createLinearGradient(0, 0, 474, 512);
      gradient.addColorStop(0, "#eeeae4");
      gradient.addColorStop(0.6, "#fff");
      gradient.addColorStop(1, "#d0c6b9");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 512, 512);
    }),
  );
  const plaster = surface(1024, 1024, (c) => {
    const pixels = c.createImageData(1024, 1024);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const value =
        235 + Math.random() * 20 + 6 * Math.sin((i / 4194304) * Math.PI * 2);
      pixels.data.fill(value, i, i + 3);
      pixels.data[i + 3] = 255;
    }
    c.putImageData(pixels, 0, 0);
  });
  plaster.wrapS = plaster.wrapT = T.RepeatWrapping;
  plaster.repeat.set(10, 5);
  const wall = mesh(
    new T.PlaneGeometry(180, 90),
    material(0xd4cdc0, 0, 1, plaster),
    0,
    32,
    -3.7,
  );
  wall.castShadow = false;
  const parquet = scanned("herringbone_parquet", 0xe1ba91, 8, 0.16);
  parquet.roughness = 1.5;
  const floor = mesh(new T.PlaneGeometry(180, 180), parquet, 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  const enamel = material(0xeee6d8, 0, 0.48);
  box(enamel, 0, 0.42, -3.62, 64, 0.84, 0.15);
  box(enamel, 0, 0.86, -3.59, 64, 0.068, 0.19);
  box(enamel, 0, 0.065, -3.53, 64, 0.13, 0.105);

  // Project the off-camera window through a softened mullion mask.
  const daylight = new T.SpotLight(0xffebcc, 235, 0, 0.51, 0.18);
  daylight.position.set(-9, 12, 5);
  daylight.target.position.set(2, 1.8, 1);
  daylight.map = surface(1024, 1024, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = "#fff";
    c.filter = "blur(10px)";
    c.translate(512, 512);
    c.rotate(0.16);
    for (const x of [-380, -120, 140])
      for (const y of [-373, 4]) c.fillRect(x, y, 235, 349);
  });
  scene.add(daylight, daylight.target);

  // A pleated paper floor lamp sits just beyond the right end of the cabinet.
  const lx = 8.96,
    lz = -1.03;
  const bulb = new T.PointLight(0xffae56, 16, 8);
  bulb.position.set(lx, 3.22, lz);
  scene.add(bulb);
  disc(trim, lx, 0.07, lz, 0.79, 0.14);
  disc(trim, lx, 1.77, lz, 0.049, 3.42);
  const paper = surface(1024, 256, (c) => {
    for (let x = 0; x < 1024; x++) {
      const tone = 0.5 + 0.5 * Math.cos((x * Math.PI) / 8);
      c.fillStyle =
        "rgb(255," + (208 + tone * 33) + "," + (152 + tone * 45) + ")";
      c.fillRect(x, 0, 1, 256);
    }
    const falloff = c.createLinearGradient(0, 0, 0, 256);
    falloff.addColorStop(0, "#fff6df99");
    falloff.addColorStop(0.4, "#ffefc817");
    falloff.addColorStop(0.95, "#97562443");
    falloff.addColorStop(1, "#79401e88");
    c.fillStyle = falloff;
    c.fillRect(0, 0, 1024, 256);
  });
  const shadeGeo = new T.CylinderGeometry(0.39, 1.43, 1.14, 192, 1, true);
  const sPos = shadeGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const z = sPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const a = Math.atan2(z, x);
      const pleat = 1 + 0.022 * Math.cos(a * 48);
      sPos.setX(i, x * pleat);
      sPos.setZ(i, z * pleat);
    }
  }
  shadeGeo.computeVertexNormals();
  const shadeFabric = new T.MeshStandardMaterial({
    map: paper,
    emissiveMap: paper,
    emissive: new T.Color(0xffdfa8),
    emissiveIntensity: 0.72,
    roughness: 0.88,
    metalness: 0.0,
    side: T.DoubleSide,
  });
  const lampshade = mesh(shadeGeo, shadeFabric, lx, 3.81, lz);
  lampshade.castShadow = false;

  // High-craft lamp top: turned upper binding collar, E26 brass socket, curved 3-arm spider, and finial.
  const brass = physical({
    color: 0xc8a464,
    metalness: 0.86,
    roughness: 0.28,
    normalMap: micro.brushedNormal,
    normalScale: new T.Vector2(0.025, 0.025),
    envMapIntensity: 1.15,
  });
  const collarPts = [
    [0.372, 0],
    [0.415, 0],
    [0.418, 0.022],
    [0.41, 0.042],
    [0.376, 0.042],
    [0.372, 0.016],
  ].map(([r, y]) => new T.Vector2(r, y));
  mesh(new T.LatheGeometry(collarPts, 128), trim, lx, 4.345, lz);
  const botRim = mesh(
    new T.TorusGeometry(1.43, 0.012, 12, 128),
    trim,
    lx,
    3.24,
    lz,
  );
  botRim.rotation.x = Math.PI / 2;
  const socketPts = [
    [0.052, 0],
    [0.072, 0.025],
    [0.072, 0.135],
    [0.064, 0.155],
    [0.056, 0.155],
  ].map(([r, y]) => new T.Vector2(r, y));
  mesh(new T.LatheGeometry(socketPts, 64), brass, lx, 3.42, lz);
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI * 2) / 3;
    const c = Math.cos(ang),
      s = Math.sin(ang);
    const armCurve = new T.CatmullRomCurve3([
      new T.Vector3(lx + c * 0.382, 4.365, lz + s * 0.382),
      new T.Vector3(lx + c * 0.24, 4.35, lz + s * 0.24),
      new T.Vector3(lx + c * 0.08, 4.385, lz + s * 0.08),
      new T.Vector3(lx, 4.395, lz),
    ]);
    mesh(new T.TubeGeometry(armCurve, 20, 0.0085, 10, false), brass, 0, 0, 0);
  }
  const finialPts = [
    [0.048, 0],
    [0.048, 0.026],
    [0.032, 0.038],
    [0.036, 0.055],
    [0.024, 0.078],
    [0, 0.085],
  ].map(([r, y]) => new T.Vector2(r, y));
  mesh(new T.LatheGeometry(finialPts, 64), brass, lx, 4.37, lz);
  mesh(
    new T.SphereGeometry(0.155, 36, 28),
    new T.MeshStandardMaterial({
      color: 0xfff6e5,
      emissive: new T.Color(0xffd28a),
      emissiveIntensity: 1.4,
      roughness: 0.32,
    }),
    lx,
    3.7,
    lz,
  ).castShadow = false;
  const flex = new T.CatmullRomCurve3([
    new T.Vector3(lx, 0.05, lz),
    new T.Vector3(8.2, 0.04, -1.9),
    new T.Vector3(8.37, 0.04, -2.84),
    new T.Vector3(7.1, 0.04, -3.28),
    new T.Vector3(5, 0.04, -3.1),
    new T.Vector3(4.6, 0.04, -1.4),
  ]);
  mesh(new T.TubeGeometry(flex, 48, 0.022, 8, false), trim, 0, 0, 0);

  // Cloth-bound art books at the edge of the light.
  const pages = material(0xe1d6b9);
  let stackHeight = 0;
  for (const [color, width, depth, height, angle] of [
    [0x4d221a, 2.23, 2.84, 0.34, 0.14],
    [0xcfaa74, 2.13, 2.67, 0.21, 0.08],
    [0x33332c, 1.92, 2.47, 0.28, -0.07],
  ]) {
    const cover = material(color);
    const book = new T.Group();
    for (const part of [
      box(pages, 0, height / 2, 0, width - 0.055, height - 0.046, depth - 0.09),
      box(cover, 0, 0.012, 0, width, 0.024, depth, 0.006),
      box(cover, 0, height - 0.012, 0, width, 0.024, depth, 0.006),
      box(cover, -width / 2 + 0.02, height / 2, 0, 0.05, height, depth),
    ])
      book.add(part);
    if (color === 0x33332c) {
      const coverPrint = surface(384, 494, (c) => {
        c.fillStyle = "#e6d9b7";
        c.font = "42px Georgia";
        c.fillText("Form", 32, 77);
        c.fillText("& Space", 32, 122);
        c.fillRect(32, 146, 316, 2);
        c.strokeStyle = "#bc7a49";
        c.lineWidth = 4;
        for (let j = 0; j < 12; j++)
          c.strokeRect(32 + j * 8, 196 + j * 7, 314 - j * 8, 260 - j * 7);
      });
      const title = mesh(
        new T.PlaneGeometry(width, depth),
        new T.MeshBasicMaterial({ map: coverPrint, transparent: true }),
        0,
        height + 0.003,
        0,
      );
      title.rotation.x = -Math.PI / 2;
      title.castShadow = false;
      book.add(title);
    }
    book.position.set(7.48, stackHeight, 3.98);
    book.rotation.y = angle;
    scene.add(book);
    stackHeight += height;
  }
  const bookShadow = surface(256, 256, (c) => {
    c.filter = "blur(11px)";
    c.fillStyle = "#160a05";
    c.fillRect(27, 25, 202, 206);
  });
  const grounding = mesh(
    new T.PlaneGeometry(3.24, 3.82),
    new T.MeshBasicMaterial({
      map: bookShadow,
      transparent: true,
      opacity: 0.87,
      depthWrite: false,
    }),
    7.57,
    0.009,
    4.03,
  );
  grounding.rotation.set(-Math.PI / 2, 0.14, 0, "YXZ");
  grounding.castShadow = false;

  // Indirect shade along the cabinet and a strip of late sun across the boards.
  const spill = surface(1024, 1024, (c) => {
    c.fillStyle = "#28130655";
    c.fillRect(0, 0, 1024, 1024);
    c.save();
    c.translate(512, 520);
    c.transform(1, -0.34, 0.24, 1, 0, 0);
    c.filter = "blur(8px)";
    c.globalCompositeOperation = "destination-out";
    for (const x of [-460, -198, 64]) c.fillRect(x, 0, 243, 172);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#ffb95d4d";
    for (const x of [-460, -198, 64]) c.fillRect(x, 0, 243, 172);
    c.restore();
    c.filter = "blur(42px)";
    c.fillStyle = "#200d05b0";
    c.fillRect(40, 72, 680, 306);
  });
  const pool = mesh(
    new T.PlaneGeometry(20, 20),
    new T.MeshBasicMaterial({
      map: spill,
      transparent: true,
      depthWrite: false,
    }),
    4,
    0.003,
    5,
  );
  pool.rotation.x = -Math.PI / 2;
  pool.castShadow = false;
  // Three bays on a black steel sled base
  for (const x of [-3.16, 6.44]) {
    for (const z of [-1.72, 1.72]) box(trim, x, 0.44, z, 0.16, 0.86, 0.16);
    box(trim, x, 0.066, 0, 0.16, 0.13, 3.6);
  }
  box(trim, center, 0.84, 0, 11.32, 0.14, 4.44);
  box(wood, center, 2.36, 0, 5.28, 2.94, 4.54, 0.014);
  box(lining, center, 3.84, 0, 5.22, 0.052, 4.51);
  box(wood, 5.83, 3.1, 0, 3.18, 4.43, 4.54, 0.02);
  const weave = surface(512, 768, (c) => {
    c.fillStyle = "#242220";
    c.fillRect(0, 0, 512, 768);
    c.fillStyle = "#413e39";
    for (let y = 0; y < 768; y += 3)
      for (let x = y % 2; x < 512; x += 3) c.fillRect(x, y, 1.6, 2);
  });
  box(ink, 5.85, 3.1, 2.27, 2.82, 4.11, 0.025);
  face(weave, 5.85, 3.1, 2.29, 2.78, 4.06);
  // Recess the collection into the left compartment (non-overlapping flush joints)
  box(wood, -2.55, 2.36, 0, 3.22, 2.94, 4.54, 0.014);
  box(wood, -2.55, 4.575, -2.19, 3.0, 1.49, 0.16, 0.014);
  for (const x of [-4.105, -0.995]) box(wood, x, 4.575, 0, 0.11, 1.49, 4.54, 0.014);
  box(wood, -2.55, 5.27, -1.475, 3.0, 0.1, 1.27, 0.014);
  // Upright walnut lid and pale inner panel
  box(wood, center, 6.32, -2.19, 5.25, 4.98, 0.17);
  box(lining, center, 6.32, -2.094, 5.21, 4.91, 0.04);
  box(wood, center, 8.68, -2.48, 5.29, 0.43, 1.03);
  const glass = new T.MeshPhysicalMaterial({
    color: 0xeaf4f3,
    transparent: true,
    opacity: 0.14,
    roughness: 0.05,
    metalness: 0.02,
    ior: 1.49,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
    depthWrite: false,
  });
  // Single frameless, open-bottom cast-acrylic shell with thin, slightly rounded edges.
  // Realistic clearance around the 4.39 x 3.92 chassis, platter, and tonearm.
  const lidW = 4.44;
  const lidH = 3.98;
  const lidD = 0.68;
  const lidT = 0.028;
  const lidY = 4.46 + lidH / 2;
  const lidBackZ = -1.82;
  const lidMidZ = lidBackZ + lidD / 2;

  // Main pane + left, right, and top/front return walls (open bottom, no frame rails).
  box(glass, center, lidY, lidBackZ, lidW, lidH, lidT, 0.012).castShadow = false;
  box(glass, center - lidW / 2 + lidT / 2, lidY, lidMidZ, lidT, lidH, lidD, 0.012).castShadow = false;
  box(glass, center + lidW / 2 - lidT / 2, lidY, lidMidZ, lidT, lidH, lidD, 0.012).castShadow = false;
  box(glass, center, lidY + lidH / 2 - lidT / 2, lidMidZ, lidW, lidT, lidD, 0.012).castShadow = false;

  // Two compact rear friction hinges mounted directly to the rear of the chassis.
  for (const x of [0.16, 3.12]) {
    box(trim, x, 4.42, lidBackZ - 0.02, 0.24, 0.16, 0.12, 0.008);
    box(trim, x, 4.5, lidBackZ + 0.02, 0.2, 0.16, 0.07, 0.006);
    const pin = disc(chrome, x, 4.44, lidBackZ - 0.01, 0.018, 0.28, 0.002);
    pin.rotation.z = Math.PI / 2;
  }

  let disposed = false;
  let pendingDraw = 0;
  let renderOverride:
    | ((
        renderer: T.WebGLRenderer,
        scene: T.Scene,
        camera: T.PerspectiveCamera,
      ) => void)
    | null = null;
  // The camera, transport and pointer can all invalidate the same frame.
  function draw() {
    if (disposed || pendingDraw) return;
    pendingDraw = requestAnimationFrame(() => {
      pendingDraw = 0;
      if (lab && (loaded || options?.immediateReveal))
        lab({
          scene,
          camera,
          renderer,
          studio,
          width: canvas.width,
          height: canvas.height,
          view(stop) {
            progress = focused = stop;
            pose();
          },
          wood,
          redraw: draw,
          setRenderOverride(fn) {
            renderOverride = fn;
            draw();
          },
          setViewmodelFov() {
            // Unified world-space first-person rig renders directly in main camera space.
            scheduleArmTick();
          },
        });
      if (renderOverride) renderOverride(renderer, scene, camera);
      else renderer.render(scene, camera);
    });
  }
  let loaded = false;
  manager.onProgress = () => {
    if (options?.immediateReveal) draw();
  };
  manager.onLoad = () => {
    loaded = true;
    startIntroIfNeeded();
    draw();
  };
  const jackets = covers.map((url, i) => {
    const map = loader.load(url);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const z = 0.96 - (i * 2.22) / Math.max(1, covers.length - 1),
      x = -2.57 + 0.015 * Math.sin(i * 5),
      y = 3.18 + 0.025 * Math.sin(i * 3);
    const sleeve = box(
      material([0x302f32, 0xe6ddcd, 0xb76138, 0x485462][i % 4]),
      x,
      y,
      z,
      2.91,
      2.91,
      0.076,
      0.009,
    );
    sleeve.rotation.x = -0.16;
    face(map, x, y + 0.006, z + 0.039, 2.9, 2.9).rotation.x = -0.16;
    return map;
  });

  const comproCover = loader.load("/compro.webp");
  comproCover.colorSpace = T.SRGBColorSpace;
  comproCover.anisotropy = 8;
  const front = new T.Vector3(5.57, 5.47, 0.14);
  const rear = new T.Vector3(6.23, 5.38, -0.23);

  function jacket(map: T.Texture, edge: number, position: T.Vector3, yaw: number) {
    const group = new T.Group();
    // Separate cardboard layers leave room for the record between them.
    const bottom = box(material(edge), 0, -0.05, 0, 3.18, 0.018, 3.18, 0.004);
    const face = mesh(new T.PlaneGeometry(3.18, 3.18), material(0xffffff, 0, 0.84, map), 0, 0, 0);
    face.rotation.x = -Math.PI / 2;
    group.add(bottom, face);
    group.position.copy(position);
    group.rotation.y = yaw;
    scene.add(group);
    return group;
  }
  const sleeves = {
    resort: jacket(surface(2048, 2048, sleevePrint), 0x90451e, front, -0.047),
    compro: jacket(comproCover, 0x43494b, rear, 0.068),
  };
  let current: keyof typeof records = "resort";
  const alternate = () => current === "resort" ? "compro" : "resort";

  // A single depth-tested overlay keeps the rear highlight behind the front sleeve.
  const highlightMap = surface(512, 512, (c) => {
    c.fillStyle = "rgba(107, 228, 255, 0.15)";
    c.fillRect(0, 0, 512, 512);
    c.shadowColor = "#6be4ff";
    c.shadowBlur = 14;
    c.strokeStyle = "#9ef0ff";
    c.lineWidth = 3;
    c.strokeRect(1.5, 1.5, 509, 509);
  });
  const highlight = mesh(
    new T.PlaneGeometry(3.18, 3.18),
    new T.MeshBasicMaterial({
      map: highlightMap, transparent: true, depthWrite: false, toneMapped: false,
    }),
    0, 0, 0,
  );
  highlight.visible = false;
  let lastPointer: PointerEvent | null = null;
  let highlighted: T.Group | null = null;
  function highlightSleeve(group: T.Group | null) {
    if (group === highlighted) return;
    highlighted = group;
    highlight.visible = !!group;
    if (group) {
      highlight.position.copy(group.position);
      highlight.position.y += 0.002;
      highlight.rotation.set(-Math.PI / 2, group.rotation.y, 0, "YXZ");
    }
    draw();
  }
  function leaveSleeves() {
    lastPointer = null;
    highlightSleeve(null);
    canvas.style.cursor = "";
  }

  const paperShade = surface(512, 512, (c) => {
    c.filter = "blur(6px)";
    c.fillStyle = "#1a0a02";
    c.fillRect(17, 17, 478, 478);
  });
  const shadowUnderSleeve = mesh(
    new T.PlaneGeometry(3.13, 3.13),
    new T.MeshBasicMaterial({
      map: paperShade,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
    5.825,
    5.318,
    0.06,
  );
  shadowUnderSleeve.rotation.x = -Math.PI / 2;
  shadowUnderSleeve.castShadow = false;
  const deckStart = scene.children.length;
  // Low-profile damped hi-fi isolation feet with machined collars.
  for (const x of [-0.24, 3.52]) {
    for (const z of [-1.48, 1.76]) {
      disc(ink, x, 1.50, z, 0.185, 0.16, 0.008);
      disc(chrome, x, 1.62, z, 0.162, 0.052, 0.004);
      disc(ink, x, 1.69, z, 0.17, 0.09, 0.004);
    }
  }
  // Compact, low-profile standalone hi-fi plinth with recessed shadow-gap sub-chassis.
  box(ink, 1.64, 1.775, 0.14, 4.12, 0.07, 3.66, 0.012);
  const satin = surface(1024, 1024, (c) => {
    const g = c.createLinearGradient(0, 1024, 1024, 0);
    g.addColorStop(0, "#b9b9bb");
    g.addColorStop(0.72, "#ececed");
    g.addColorStop(1, "#d7d7d7");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 1024);
    const pixels = c.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = Math.random() * 4 - 2;
      for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
    }
    c.putImageData(pixels, 0, 0);
  });
  // Project the finish continuously across the bevel, instead of restarting
  // the gradient on each face of the chassis.
  const chassis = new RoundedBoxGeometry(4.39, 0.19, 3.92, 16, 0.014);
  const { position, uv } = chassis.attributes;
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i);
    uv.setXY(
      i,
      0.5 + (position.getX(i) + height * 0.6) / 4.56,
      0.5 + (height * 0.8 - position.getZ(i)) / 3.92,
    );
  }
  const chassisMat = physical({
    color: 0xe2e2e4,
    metalness: 0.34,
    roughness: 0.46,
    map: satin,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.045, 0.045),
    roughnessMap: micro.beadRough,
    clearcoat: 0.08,
    clearcoatRoughness: 0.32,
    envMapIntensity: 1.08,
  });
  mesh(chassis, chassisMat, 1.64, 1.905, 0.14);
  // Bottom-left Teenage Engineering-style POWER & OUTPUT front-edge jacks (both facing forward)
  // with flush-to-edge physically embossed wrap-around label blocks and orange jack collars.
  const portHoleMat = physical({ color: 0x050507, roughness: 0.9, metalness: 0 });
  const frontPorts: { x: number; label: string; bg: string; fg: string; powerPin?: boolean }[] = [
    { x: -0.18, label: "POWER", bg: "#16171a", fg: "#f4f3ee", powerPin: true },
    { x: 0.16, label: "OUTPUT", bg: "#16171a", fg: "#ff4f00" },
  ];
  const tabW = 0.25;
  const tabD = 0.114;
  const tabRaise = 0.015;
  const tabFrontZ = 2.104; // flush over chassis front edge (z = 2.100), slightly proud to wrap cleanly down the side
  const tabBottomY = 1.812; // wraps all the way down the front vertical side of the chassis (1.810..2.000)
  const tabTopY = 2.0 + tabRaise;
  const tabTopH = tabTopY - 1.983;
  const tabTopCenterY = (tabTopY + 1.983) / 2;
  const tabZ = tabFrontZ - tabD / 2;
  const tabSideD = 0.022;
  const tabSideH = tabTopY - tabBottomY;
  const tabSideY = (tabTopY + tabBottomY) / 2;
  const tabSideZ = tabFrontZ - tabSideD / 2;
  const tabAoMap = surface(128, 128, (c) => {
    c.filter = "blur(9px)";
    c.fillStyle = "#0a0a0c";
    c.fillRect(14, 14, 100, 100);
  });
  for (const p of frontPorts) {
    // Orange round jack collar & recessed dark jack bore on the front face of the wrap-around tab.
    const collar = disc(orange, p.x, 1.905, tabFrontZ + 0.004, 0.054, 0.018, 0.003);
    collar.rotation.x = Math.PI / 2;
    const bore = disc(portHoleMat, p.x, 1.905, tabFrontZ + 0.011, 0.032, 0.012, 0.001);
    bore.rotation.x = Math.PI / 2;
    if (p.powerPin) {
      const pin = disc(chrome, p.x, 1.905, tabFrontZ + 0.01, 0.01, 0.014, 0.001);
      pin.rotation.x = Math.PI / 2;
    }
    // Subtle grounded contact-shadow rim around the embossed block on the flat deck.
    const tabShadow = mesh(
      new T.PlaneGeometry(tabW + 0.034, tabD - 0.008),
      new T.MeshBasicMaterial({
        map: tabAoMap,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
      p.x,
      2.0006,
      tabZ - 0.016,
    );
    tabShadow.rotation.x = -Math.PI / 2;
    tabShadow.castShadow = false;
    // Physically embossed molded tab flush with the front edge and wrapping down the front side.
    const tabMat = physical({
      color: p.bg,
      metalness: 0.04,
      roughness: 0.44,
      ior: 1.5,
      normalMap: micro.polymerNormal,
      normalScale: new T.Vector2(0.025, 0.025),
      roughnessMap: micro.polymerRough,
      clearcoat: 0.06,
      clearcoatRoughness: 0.34,
    });
    box(tabMat, p.x, tabTopCenterY, tabZ, tabW, tabTopH, tabD, 0.004);
    box(tabMat, p.x, tabSideY, tabSideZ, tabW, tabSideH, tabSideD, 0.004);
    const tabTex = surface(512, 214, portLabelPrint(p.label, null, p.fg));
    const tabPrint = mesh(
      new T.PlaneGeometry(tabW - 0.008, tabD - 0.008),
      new T.MeshStandardMaterial({
        map: tabTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.42,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      p.x,
      tabTopY + 0.0004,
      tabZ,
    );
    tabPrint.rotation.x = -Math.PI / 2;
    tabPrint.castShadow = false;
  }
  // Matte black plugs & curving cables seated in both POWER and OUTPUT jacks.
  const plugMat = physical({
    color: 0x16171a,
    roughness: 0.52,
    metalness: 0.04,
    normalMap: micro.polymerNormal,
    normalScale: new T.Vector2(0.025, 0.025),
  });
  for (const [px, drift] of [
    [-0.18, -0.18],
    [0.16, 0.14],
  ]) {
    const plugBody = disc(plugMat, px, 1.905, 2.186, 0.04, 0.15, 0.004);
    plugBody.rotation.x = Math.PI / 2;
    const plugBoot = disc(plugMat, px, 1.905, 2.286, 0.028, 0.068, 0.003);
    plugBoot.rotation.x = Math.PI / 2;
    const cord = new T.CatmullRomCurve3([
      new T.Vector3(px, 1.905, 2.305),
      new T.Vector3(px, 1.87, 2.41),
      new T.Vector3(px + drift * 0.12, 1.64, 2.44),
      new T.Vector3(px + drift * 0.35, 0.4, 2.38),
      new T.Vector3(px + drift * 0.55, -1.68, 2.34),
      new T.Vector3(px + drift * 0.8, -1.86, 2.1),
      new T.Vector3(px + drift, -1.9, 1.55),
    ]);
    mesh(new T.TubeGeometry(cord, 48, 0.018, 12, false), plugMat, 0, 0, 0);
  }
  // Subtle recessed platter well bezel for realistic manufacturing tolerance.
  turned(
    physical({ color: 0x111114, metalness: 0.2, roughness: 0.55 }),
    1.22,
    0,
    [
      [1.56, 0.0],
      [1.612, 0.0],
      [1.615, 0.004],
      [1.608, 0.007],
      [1.584, 0.007],
      [1.58, 0.002],
    ],
  );
  turned(ink, 1.22, 0, [
    [1.55, 0],
    [1.571, 0.004],
    [1.579, 0.012],
    [1.58, 0.026],
    [1.58, 0.069],
  ]);
  // A turned lip catches a narrow window reflection at the platter edge.
  turned(chrome, 1.22, 0, [
    [1.565, 0.061],
    [1.583, 0.065],
    [1.59, 0.074],
    [1.59, 0.161],
    [1.586, 0.173],
    [1.575, 0.179],
    [0, 0.179],
  ]);
  disc(ink, 1.22, 2.2, 0, 1.532, 0.044, 0.006);
  const recordStart = scene.children.length;
  // 180g vinyl outer smoothly-rounded rim beneath the grooved top surface.
  turned(
    physical({
      color: 0x08090c,
      roughness: 0.24,
      metalness: 0.0,
      ior: 1.54,
      clearcoat: 0.32,
      clearcoatRoughness: 0.14,
    }),
    1.22,
    0,
    [
      [1.522, 0.212],
      [1.538, 0.2125],
      [1.543, 0.214],
      [1.546, 0.2165],
      [1.547, 0.219],
      [1.546, 0.2215],
      [1.543, 0.2232],
      [1.539, 0.2241],
      [1.522, 0.2241],
    ],
  );
  const grooves = mesh(
    new T.CircleGeometry(vinylRadius - 0.004, 512),
    vinylMaterial(),
    1.22,
    2.2242,
    0,
  );
  grooves.rotation.x = -Math.PI / 2;
  const label = mesh(
    new T.CircleGeometry(0.49, 256),
    jackets.length
      ? physical({
          color: 0xe3e3e3,
          metalness: 0,
          roughness: 0.78,
          map: jackets[0],
          normalMap: micro.polymerNormal,
          normalScale: new T.Vector2(0.02, 0.02),
        })
      : orange,
    1.22,
    2.228,
    0,
  );
  label.rotation.x = -Math.PI / 2;
  const recordParts = scene.children.slice(recordStart);
  const surfaces = { resort: grooves.material, compro: vinylMaterial(records.compro) };
  const labelMaterial = label.material as T.MeshPhysicalMaterial;
  turned(chrome, 1.22, 0, [
    [0.034, 0.226],
    [0.034, 0.308],
    [0.032, 0.318],
    [0.025, 0.324],
    [0, 0.324],
  ]);
  // The fixed bearing carries the rotating yoke and the arm's lift axle.
  const black = physical({
    color: 0x242427,
    metalness: 0.18,
    roughness: 0.62,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.025, 0.025),
    roughnessMap: micro.beadRough,
  });
  const alloy = physical({
    color: 0x97989b,
    metalness: 0.58,
    roughness: 0.48,
    normalMap: micro.brushedNormal,
    normalScale: new T.Vector2(0.03, 0.03),
    roughnessMap: micro.brushedRough,
    envMapIntensity: 0.95,
  });
  // Technics-style metallic grey S-shaped tonearm with larger knurled VTA base.
  const armMetal = physical({
    color: 0xb4b6ba,
    metalness: 0.78,
    roughness: 0.28,
    normalMap: micro.brushedNormal,
    normalScale: new T.Vector2(0.03, 0.03),
    roughnessMap: micro.brushedRough,
    clearcoat: 0.1,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.15,
  });
  const armDarkMetal = physical({
    color: 0x62656b,
    metalness: 0.68,
    roughness: 0.36,
    normalMap: micro.brushedNormal,
    normalScale: new T.Vector2(0.035, 0.035),
    roughnessMap: micro.brushedRough,
    envMapIntensity: 1.0,
  });
  const parked = 0.14;
  turned(armMetal, 3.3, -1.08, [
    [0.39, 0],
    [0.39, 0.015],
    [0.386, 0.02],
    [0.386, 0.075],
    [0.378, 0.085],
    [0.335, 0.085],
    [0.328, 0.098],
    [0.328, 0.145],
    [0.318, 0.155],
    [0, 0.155],
  ]);
  for (let k = 0; k < 48; k++) {
    const a = (k * Math.PI * 2) / 48;
    const ridge = mesh(
      new T.BoxGeometry(0.008, 0.056, 0.012),
      armDarkMetal,
      3.3 + Math.cos(a) * 0.389,
      2.048,
      -1.08 + Math.sin(a) * 0.389,
    );
    ridge.rotation.y = -a;
  }
  disc(armDarkMetal, 3.3, 2.162, -1.08, 0.275, 0.014, 0.002);
  disc(armMetal, 3.3, 2.206, -1.08, 0.245, 0.074, 0.004);
  disc(armDarkMetal, 3.54, 2.175, -0.92, 0.072, 0.048, 0.003);
  disc(armMetal, 3.54, 2.205, -0.92, 0.062, 0.022, 0.002);
  disc(armDarkMetal, 3.08, 2.185, -0.94, 0.032, 0.068, 0.002);
  box(armMetal, 3.02, 2.225, -0.86, 0.018, 0.018, 0.18, 0.004).rotation.y = 0.45;
  const axis = new T.Vector3(-0.32, 0, 1).normalize();
  const stylus = { x: 2.66, z: 0.87 };
  const sCurve = new T.CatmullRomCurve3([
    new T.Vector3(3.3 + 0.08 * axis.x, 2.36, -1.08 + 0.08 * axis.z),
    new T.Vector3(3.3 + 0.62 * axis.x + 0.04, 2.36, -1.08 + 0.62 * axis.z + 0.02),
    new T.Vector3(3.3 + 1.08 * axis.x + 0.15, 2.36, -1.08 + 1.08 * axis.z + 0.05),
    new T.Vector3(3.3 + 1.44 * axis.x + 0.11, 2.36, -1.08 + 1.44 * axis.z + 0.03),
    new T.Vector3(stylus.x + 0.12, 2.36, stylus.z - 0.22),
  ]);
  // Compute the exact parked position of the S-tube so it sits snugly in the cradle when paused.
  const pivotOrigin = new T.Vector3(3.3, 2.36, -1.08);
  const parkedEuler = new T.Euler(-0.044, parked, 0, "YXZ");
  const parkedPt = sCurve
    .getPoint(0.56)
    .clone()
    .sub(pivotOrigin)
    .applyEuler(parkedEuler)
    .add(pivotOrigin);
  const restX = parkedPt.x;
  const restZ = parkedPt.z;
  const saddleY = parkedPt.y - 0.054;
  const stemH = Math.max(0.1, saddleY - 2.02);
  disc(armDarkMetal, restX, 2.021, restZ, 0.113, 0.042);
  disc(armMetal, restX, 2.02 + stemH / 2, restZ, 0.053, stemH);
  box(black, restX, saddleY, restZ, 0.173, 0.038, 0.109, 0.016);
  box(black, restX + 0.078, saddleY + 0.05, restZ, 0.024, 0.113, 0.108, 0.012);
  const armStart = scene.children.length;
  function arm(mat: T.Material, t: number, r: number, h: number) {
    const part = disc(
      mat,
      3.3 + t * axis.x,
      2.36,
      -1.08 + t * axis.z,
      r,
      h,
      Math.min(0.0015, r * 0.05, h * 0.15),
    );
    part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
  }
  mesh(new T.TubeGeometry(sCurve, 72, 0.036, 24, false), armMetal, 0, 0, 0);
  arm(armMetal, -0.18, 0.036, 0.36);
  arm(armMetal, -0.38, 0.138, 0.24);
  arm(armDarkMetal, -0.46, 0.141, 0.022);
  arm(black, -0.258, 0.145, 0.044);
  arm(armMetal, 0.14, 0.054, 0.09);
  const axle = disc(chrome, 3.3, 2.36, -1.08, 0.046, 0.43, 0.0018);
  axle.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    new T.Vector3(axis.z, 0, -axis.x),
  );
  for (const sign of [-1, 1]) {
    const x = 3.3 + sign * 0.165 * axis.z,
      z = -1.08 - sign * 0.165 * axis.x;
    box(armMetal, x, 2.33, z, 0.066, 0.24, 0.195, 0.008).rotation.y =
      -Math.atan(0.32);
  }
  box(armDarkMetal, 3.3, 2.36, -1.08, 0.22, 0.155, 0.235, 0.009).rotation.y =
    -Math.atan(0.32);
  disc(armMetal, 3.3, 2.442, -1.08, 0.068, 0.018, 0.002);
  disc(chrome, 3.3, 2.453, -1.08, 0.032, 0.008, 0.001);
  // Bayonet locking collar, headshell, cartridge & finger lift.
  const collarPos = sCurve.getPoint(0.96);
  const collarTan = sCurve.getTangent(0.96);
  const collar = disc(chrome, collarPos.x, 2.36, collarPos.z, 0.052, 0.095, 0.002);
  collar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), collarTan);
  const rake = -0.49;
  function shellPoint(x: number, z: number) {
    return [
      stylus.x + x * Math.cos(rake) + z * Math.sin(rake),
      stylus.z - x * Math.sin(rake) + z * Math.cos(rake),
    ];
  }
  function shell(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    const [px, pz] = shellPoint(x, z);
    box(mat, px, y, pz, w, h, d, r).rotation.y = rake;
  }
  shell(black, 0, 2.36, -0.074, 0.158, 0.058, 0.33, 0.005);
  shell(armDarkMetal, 0, 2.299, -0.045, 0.123, 0.067, 0.18, 0.004);
  shell(orange, 0, 2.271, -0.014, 0.126, 0.029, 0.119, 0.003);
  shell(armMetal, 0.122, 2.368, -0.11, 0.135, 0.014, 0.036, 0.003);
  shell(armMetal, 0.192, 2.386, -0.11, 0.036, 0.046, 0.038, 0.004);
  for (const x of [-0.044, 0.044]) {
    const [px, pz] = shellPoint(x, -0.082);
    disc(chrome, px, 2.391, pz, 0.014, 0.006);
    shell(black, x, 2.395, -0.082, 0.02, 0.003, 0.004, 0.001);
  }
  disc(chrome, stylus.x, 2.247, stylus.z, 0.008, 0.022);
  const [gripX, gripZ] = shellPoint(0.185, -0.11);
  const headshellGrip = new T.Object3D();
  headshellGrip.position.set(gripX, 2.415, gripZ);
  scene.add(headshellGrip);
  const armParts = scene.children.slice(armStart);
  const pivot = new T.Group();
  pivot.position.set(3.3, 2.36, -1.08);
  for (const part of armParts) {
    part.position.sub(pivot.position);
    pivot.add(part);
  }
  scene.add(pivot);

  // Printed glyphs sit directly on the low-profile machined button caps.
  const buttonZ = 1.775;
  function glyph(symbol: string, x: number) {
    const map = surface(1024, 1024, keyPrint(symbol));
    map.anisotropy = 16;
    const mark = mesh(
      new T.PlaneGeometry(0.114, 0.114),
      new T.MeshStandardMaterial({
        map,
        transparent: true,
        depthWrite: false,
        roughness: 0.45,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      x,
      2.0285,
      buttonZ,
    );
    mark.rotation.x = -Math.PI / 2;
    mark.castShadow = false;
    return mark;
  }
  // Turned controls share a radiused shoulder and a dark recessed seat.
  function turned(mat: T.Material, x: number, z: number, profile: number[][]) {
    const points = profile.map(([r, y]) => new T.Vector2(r, y));
    return mesh(
      new T.LatheGeometry(points, profile[0][0] > 1 ? 512 : 256),
      mat,
      x,
      2,
      z,
    );
  }
  const soft = surface(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#120f0de0");
    g.addColorStop(0.48, "#120f0d98");
    g.addColorStop(0.76, "#120f0d2e");
    g.addColorStop(1, "#120f0d00");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  function contact(
    x: number,
    z: number,
    size: number,
    opacity: number,
    y = 2.002,
  ) {
    const shade = mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({
        map: soft,
        transparent: true,
        opacity: opacity * 0.82,
        depthWrite: false,
      }),
      x,
      y,
      z,
    );
    shade.rotation.x = -Math.PI / 2;
    shade.castShadow = false;
    shade.renderOrder = -1;
  }
  contact(1.22, 0.025, 3.62, 0.72);
  contact(3.28, -1.06, 0.84, 0.48);
  contact(restX, restZ, 0.36, 0.62);
  // --- UNIFIED RIGHT-HAND ELECTRONIC CONTROL MODULE ---
  // Deliberately engineered front-right control bay, mechanically & visually separated
  // from the rear/mid-right tonearm assembly (z <= 1.05) and platter bezel (x <= 2.18).
  // Houses: [ Left: Horizontal OLED display + 3 aligned low-profile transport buttons ] | [ Right: Machined rotary level encoder ]
  const bayInset = 0.17;
  const bayWidth = 1.24;
  const bayDepth = 0.55;
  const bayCenterX = 3.835 - bayInset - bayWidth / 2;
  const bayCenterZ = 2.1 - bayInset - bayDepth / 2;
  const displayCenterX = bayCenterX - 0.215;
  const displayZ = 1.545;
  const buttons = [displayCenterX - 0.24, displayCenterX, displayCenterX + 0.24];
  const knobX = bayCenterX + 0.395;
  const knobZ = 1.630;

  const charcoal = physical({
    color: 0x1e1f22,
    metalness: 0.18,
    roughness: 0.44,
    ior: 1.5,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.022, 0.022),
    roughnessMap: micro.beadRough,
    clearcoat: 0.08,
    clearcoatRoughness: 0.34,
  });
  const controlDeckMat = physical({
    color: 0xcecfd3,
    metalness: 0.40,
    roughness: 0.40,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.032, 0.032),
    roughnessMap: micro.beadRough,
    clearcoat: 0.10,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.12,
  });
  const socket = physical({
    color: 0x0a090b,
    metalness: 0.16,
    roughness: 0.56,
  });

  box(controlDeckMat, bayCenterX, 2.004, bayCenterZ, bayWidth, 0.010, bayDepth, 0.014);

  // Horizontal smoked-glass OLED status display (left-top of control bay)
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 1024;
  screenCanvas.height = 192;
  const screenCtx = screenCanvas.getContext("2d")!;
  // Cross-origin Web Audio needs CORS. Keep native playback on plain media hosts.
  const useMeters = supportsAudioMeters();
  if (useMeters) audio.crossOrigin = "anonymous";
  else audio.removeAttribute("crossorigin");
  const meters = useMeters ? attachMeters(audio) : undefined;
  const screenTex = new T.CanvasTexture(screenCanvas);
  screenTex.colorSpace = T.SRGBColorSpace;
  screenTex.anisotropy = 16;

  box(socket, displayCenterX, 2.010, displayZ, 0.696, 0.008, 0.156, 0.005);
  const screenFace = mesh(
    new T.PlaneGeometry(0.674, 0.136),
    new T.MeshPhysicalMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: new T.Color(0xffffff),
      emissiveIntensity: 0.86,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.96,
      clearcoatRoughness: 0.05,
      ior: 1.5,
    }),
    displayCenterX,
    2.0146,
    displayZ,
  );
  screenFace.rotation.x = -Math.PI / 2;
  screenFace.castShadow = false;
  let lastScreenKey = "";
  // Keep listening time independent of the stylus position and media source.
  let accumulatedMs = 0;
  let runningSince: number | null = null;
  function updateScreen(active: boolean, seconds: number) {
    const starts = records[current].starts;
    const index = Math.max(0, starts.findLastIndex(start => start <= seconds));
    const now = performance.now();
    if (active) {
      runningSince ??= now;
    } else if (runningSince !== null) {
      accumulatedMs += now - runningSince;
      runningSince = null;
    }
    const elapsed = Math.floor((accumulatedMs + now - (runningSince ?? now)) / 1000);
    const frame = active && !audio.paused ? Math.floor(now / 50) : -1;
    const key = `${current}-${index}-${elapsed}-${frame}`;
    if (key === lastScreenKey) return;
    lastScreenKey = key;
    screenPrint(screenCtx, {
      track: index + 1,
      time: [Math.floor(elapsed / 60), elapsed % 60].map(n => String(n).padStart(2, "0")).join(":"),
      ...(active && meters?.read()),
    });
    screenTex.needsUpdate = true;
  }

  // Three low-profile machined playback buttons aligned cleanly beneath the horizontal display
  const buttonCaps: T.Mesh[] = [];
  buttons.forEach((x) => {
    contact(x - 0.003, buttonZ + 0.012, 0.215, 0.30, 2.010);
    // Precision recessed bezel collar + low-profile beveled dark anodized cap
    disc(socket, x, 2.010, buttonZ, 0.088, 0.008, 0.0015);
    buttonCaps.push(disc(charcoal, x, 2.0175, buttonZ, 0.080, 0.020, 0.003));
  });

  // Silkscreened 270° radial graduation scale + LEVEL legend inside the right section of the bay
  const scaleTex = surface(1024, 1024, knobScalePrint);
  const scaleDecal = mesh(
    new T.PlaneGeometry(0.46, 0.46),
    new T.MeshStandardMaterial({
      map: scaleTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.48,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    knobX,
    2.0102,
    knobZ + 0.026,
  );
  scaleDecal.rotation.x = -Math.PI / 2;
  scaleDecal.castShadow = false;

  // Precision machined rotary volume encoder seated beside the display & transport block
  contact(knobX + 0.010, knobZ + 0.022, 0.38, 0.42, 2.010);
  disc(socket, knobX, 2.0105, knobZ, 0.150, 0.008, 0.0012);
  disc(armDarkMetal, knobX, 2.012, knobZ, 0.144, 0.007, 0.001);

  const knobPivot = new T.Group();
  knobPivot.position.set(knobX, 2.009, knobZ);
  scene.add(knobPivot);

  const knobProfile = [
    [0.132, 0.0],
    [0.138, 0.006],
    [0.138, 0.104],
    [0.131, 0.112],
    [0.124, 0.112],
    [0.060, 0.110],
    [0.0, 0.1095],
  ].map(([r, y]) => new T.Vector2(r, y));
  const knobBody = new T.Mesh(new T.LatheGeometry(knobProfile, 128), armMetal);
  knobBody.castShadow = knobBody.receiveShadow = true;
  knobPivot.add(knobBody);

  // Fine machined barrel fluting (36 ridges) echoing the tonearm VTA collar language
  const fluteGeo = new T.BoxGeometry(0.0055, 0.088, 0.007);
  for (let k = 0; k < 36; k++) {
    const a = (k * Math.PI * 2) / 36;
    const ridge = new T.Mesh(fluteGeo, armDarkMetal);
    ridge.position.set(Math.cos(a) * 0.1375, 0.055, Math.sin(a) * 0.1375);
    ridge.rotation.y = -a;
    ridge.castShadow = ridge.receiveShadow = true;
    knobPivot.add(ridge);
  }

  // Crisp milled indicator slot + orange-accented pointer pip on the rotating crown
  const dot = new T.Mesh(
    new RoundedBoxGeometry(0.011, 0.005, 0.044, 3, 0.002),
    orange,
  );
  dot.position.set(0, 0.1125, -0.088);
  dot.castShadow = false;
  knobPivot.add(dot);

  function volume(value: number) {
    audio.volume = T.MathUtils.clamp(value, 0, 1);
    const angle = (audio.volume - 0.5) * Math.PI * 1.5;
    knobPivot.rotation.y = -angle;
  }
  volume(0.8);

  const buttonGlyphs = [
    glyph("previous", buttons[0]),
    glyph("play", buttons[1]),
    glyph("next", buttons[2]),
  ];
  for (const part of scene.children.slice(deckStart)) part.position.y += 2.45;

  const record = new T.Group();
  const spindle = new T.Vector3(1.22, 4.675, 0);
  record.position.copy(spindle);
  scene.add(record);
  for (const part of recordParts) record.attach(part);
  let swapping = false;
  let swapFrame = 0;
  const grip = new T.Vector3();
  let gripOpen = 0;

  // Unified world-space first-person humanoid rig (single continuous skeleton, real 3D depth occlusion,
  // world-space analytic 2-bone IK + object-specific grip poses & contact anchors).
  const playerRig = buildFirstPersonRig(() => {
    scheduleArmTick();
    draw();
  });
  scene.add(playerRig.group);
  let thirdPerson = false;
  let currentCamPitch = 0.79;
  let currentSleeveZoom = 0;

  const buttonCapBaseY = buttonCaps[0].position.y;
  const buttonGlyphBaseY = buttonGlyphs[0].position.y;
  const buttonCapTopY = buttonCapBaseY + 0.010; // 4.4775 exact low-profile cap top surface
  const knobGripY = 4.558; // Upper machined barrel of the 4.459..4.571 rotary volume encoder
  const vinylTopY = 4.675; // Exact vinyl playing surface

  const gripWorld = new T.Vector3();
  const targetAnchor = new T.Vector3();
  const curAnchor = new T.Vector3();
  const velAnchor = new T.Vector3();
  const targetHandQuat = new T.Quaternion();
  const curHandQuat = new T.Quaternion();
  const dirFwd = new T.Vector3();
  const dirPalm = new T.Vector3();
  const shoulderRef = new T.Vector3();
  const vinylContactTarget = new T.Vector3(2.15, vinylTopY, 0.55);
  const lastReleaseAnchor = new T.Vector3();

  let armInitialized = false;
  let armPressIdx = -1;
  let armPressStart = 0;
  let cueingTonearm = false;
  let tonearmReleaseUntil = 0;
  let vinylReleaseUntil = 0;
  let knobReleaseUntil = 0;
  let knobGripBaseVol = 0.8;
  let knobSmoothYaw = 0;

  // Critically-damped spring states for smooth acceleration, deceleration & pose transitions
  let posePress = 0, posePressVel = 0;
  let poseKnob = 0, poseKnobVel = 0;
  let poseTonearm = 0, poseTonearmVel = 0;
  let poseRecord = 0, poseRecordVel = 0;
  let poseContact = 0;
  let poseGripOpen = 0;
  let armInteractWeight = 0, armInteractVel = 0;
  let activeAnchorMode: HandPoseId = "idle";
  let armFrame = 0;
  let armLast = 0;
  let pointerLookX = 0;
  let pointerLookY = 0;

  function smoothDampScalar(
    current: number,
    targetVal: number,
    velocity: number,
    smoothTime: number,
    dt: number,
  ): [number, number] {
    const st = Math.max(0.0001, smoothTime);
    const omega = 2 / st;
    const x = omega * dt;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = current - targetVal;
    const temp = (velocity + omega * change) * dt;
    const nextVel = (velocity - omega * temp) * exp;
    const nextVal = targetVal + (change + temp) * exp;
    return [nextVal, nextVel];
  }

  function smoothDampVec3(
    cur: T.Vector3,
    tgt: T.Vector3,
    vel: T.Vector3,
    smoothTime: number,
    dt: number,
  ) {
    let v: number;
    [cur.x, v] = smoothDampScalar(cur.x, tgt.x, vel.x, smoothTime, dt);
    vel.x = v;
    [cur.y, v] = smoothDampScalar(cur.y, tgt.y, vel.y, smoothTime, dt);
    vel.y = v;
    [cur.z, v] = smoothDampScalar(cur.z, tgt.z, vel.z, smoothTime, dt);
    vel.z = v;
  }

  function clampVinylContact(pt: T.Vector3) {
    // Keep fingertips cleanly on the grooved vinyl surface (outside center label/spindle, inside outer rim)
    const rx = pt.x - 1.22;
    const rz = pt.z;
    let r = Math.hypot(rx, rz);
    if (r < 0.001) {
      pt.set(2.15, vinylTopY, 0.45);
    } else {
      const clampedR = T.MathUtils.clamp(r, 0.58, 1.46);
      pt.set(1.22 + (rx / r) * clampedR, vinylTopY, (rz / r) * clampedR);
    }
    // Maintain safe horizontal clearance from the headshell/cartridge so fingers never clip tonearm hardware
    pivot.updateMatrixWorld(true);
    headshellGrip.getWorldPosition(gripWorld);
    const hx = pt.x - (gripWorld.x - 0.14);
    const hz = pt.z - gripWorld.z;
    const hDist = Math.hypot(hx, hz);
    const minClear = 0.44;
    if (hDist < minClear && hDist > 0.0001) {
      pt.x = gripWorld.x - 0.14 + (hx / hDist) * minClear;
      pt.z = gripWorld.z + (hz / hDist) * minClear;
    }
    pt.y = vinylTopY;
  }

  function triggerButtonPress(idx: number) {
    if (idx < 0 || idx > 2) return;
    armPressIdx = idx;
    armPressStart = performance.now();
    cueingTonearm = false;
    scheduleArmTick();
  }

  function updateTestArm(now: number): boolean {
    const dt = armLast ? Math.min(0.045, (now - armLast) / 1000) : 0.016;
    armLast = now;

    // Reset button cap heights before computing live fingertip contact depression.
    for (let i = 0; i < buttonCaps.length; i++) {
      buttonCaps[i].position.y = buttonCapBaseY;
      buttonGlyphs[i].position.y = buttonGlyphBaseY;
    }

    let wantPress = 0;
    let wantKnob = 0;
    let wantTonearm = 0;
    let wantRecord = 0;
    let wantContact = 0;
    let wantGripOpen = 0;
    let pressingNow = false;
    let smoothTime = 0.11;
    let nextAnchorMode: HandPoseId = "idle";

    // 1. BUTTON PRESS — 4-phase ballistic choreography:
    //    Approach over button (0..160ms) -> Vertical downstroke & contact (160..270ms)
    //    -> Tactile bottom hold (270..380ms) -> Straight vertical release (380..580ms)
    if (armPressIdx >= 0) {
      const elapsed = now - armPressStart;
      const duration = 580;
      if (elapsed < duration) {
        pressingNow = true;
        wantPress = 1;
        nextAnchorMode = "press";
        const bx = buttons[armPressIdx];
        const hoverY = buttonCapTopY + 0.20;
        const pressedY = buttonCapTopY - 0.011;

        if (elapsed < 160) {
          // Phase 1: Arc cleanly over the target button cap
          const p = T.MathUtils.smoothstep(elapsed, 0, 160);
          targetAnchor.set(
            bx,
            T.MathUtils.lerp(hoverY + 0.07, hoverY, p),
            buttonZ + (1 - p) * 0.04,
          );
          smoothTime = 0.048;
        } else if (elapsed < 270) {
          // Phase 2: Crisp vertical downstroke onto cap top and through travel
          const p = T.MathUtils.smoothstep(elapsed, 160, 270);
          targetAnchor.set(bx, T.MathUtils.lerp(hoverY, pressedY, p), buttonZ);
          wantContact = T.MathUtils.smoothstep(p, 0.72, 1.0);
          smoothTime = 0.028;
        } else if (elapsed < 380) {
          // Phase 3: Tactile hold at bottom of button travel
          targetAnchor.set(bx, pressedY, buttonZ);
          wantContact = 1;
          smoothTime = 0.022;
        } else {
          // Phase 4: Clean vertical lift off button cap before returning to idle
          const p = T.MathUtils.smoothstep(elapsed, 380, duration);
          targetAnchor.set(bx, T.MathUtils.lerp(pressedY, hoverY + 0.05, p), buttonZ);
          wantContact = 1 - T.MathUtils.smoothstep(p, 0, 0.28);
          smoothTime = 0.045;
        }

        // Pronated approach angled gently downward so index pad strikes flush & centered on cap
        dirFwd.set(-0.26, -0.46, -0.85).normalize();
        dirPalm.set(-0.14, -0.98, 0.12).normalize();
        playerRig.buildHandQuat(dirFwd, dirPalm, targetHandQuat);
      } else {
        armPressIdx = -1;
      }
    }

    // Determine active non-button hardware interactions
    const isPlaying = album.playing;
    const turningVolume = !pressingNow && dialDrag !== null;
    const draggingVinyl = !pressingNow && !turningVolume && drag?.mode === "vinyl" && album.dragging;
    const draggingTonearm =
      !pressingNow &&
      !turningVolume &&
      !draggingVinyl &&
      ((drag?.mode === "tonearm" && album.dragging) || (cueingTonearm && moving && isPlaying));
    if (cueingTonearm && (!moving || !isPlaying)) {
      cueingTonearm = false;
    }

    const knobReleasing = !pressingNow && !turningVolume && now < knobReleaseUntil;
    const tonearmReleasing =
      !pressingNow && !turningVolume && !draggingTonearm && !draggingVinyl && now < tonearmReleaseUntil;
    const vinylReleasing =
      !pressingNow && !turningVolume && !draggingVinyl && !draggingTonearm && now < vinylReleaseUntil;

    const interacting =
      swapping ||
      pressingNow ||
      turningVolume ||
      draggingVinyl ||
      draggingTonearm ||
      knobReleasing ||
      tonearmReleasing ||
      vinylReleasing;

    // 2. VOLUME KNOB ADJUSTMENT — Thumb-index C-pinch straddling cylinder wall, rotating around knob Y axis
    if (pressingNow) {
      // Button press targetAnchor & targetHandQuat already configured in Phase 1..4 above
    } else if (turningVolume || knobReleasing) {
      wantKnob = 1;
      nextAnchorMode = "knob";
      const grabElapsed = dialDrag ? now - dialDrag.startTime : 999;
      // Approach cleanly from above the knob before settling onto the cylinder wall
      const approachLift =
        turningVolume
          ? (1 - T.MathUtils.smoothstep(grabElapsed, 0, 140)) * 0.16
          : T.MathUtils.smoothstep(now - (knobReleaseUntil - 180), 0, 180) * 0.18;
      wantGripOpen =
        turningVolume
          ? 1 - T.MathUtils.smoothstep(grabElapsed, 40, 150)
          : T.MathUtils.smoothstep(now - (knobReleaseUntil - 180), 0, 140);

      targetAnchor.set(knobX, knobGripY + approachLift, knobZ);

      // Synchronize hand rotation with knob indicator angle while keeping the ulnar/right side of
      // the hand & wrist strictly left of the tall walnut speaker cabinet wall (x = 4.24)!
      // Approach from straight-front with steeper downward pitch (-0.58) so the wrist stays elevated
      // and centered over the turntable, combining bounded horizontal yaw with axial forearm pronation/supination.
      const deltaVol = audio.volume - knobGripBaseVol;
      const desiredDeltaYaw = T.MathUtils.clamp(-deltaVol * Math.PI * 1.5, -1.25, 1.25);
      const yawFollow = reduced.matches ? 1 : 1 - Math.exp(-18 * dt);
      knobSmoothYaw = T.MathUtils.lerp(knobSmoothYaw, desiredDeltaYaw, yawFollow);

      const baseYaw = -0.14;
      // Keep totalYaw <= +0.16 so wristX stays <= 3.55 and right palm edge stays < 4.00 (strictly clear of x = 4.24 wood wall!)
      const totalYaw = T.MathUtils.clamp(baseYaw + knobSmoothYaw * 0.48, -0.68, 0.16);
      const sy = Math.sin(totalYaw);
      const cy = Math.cos(totalYaw);
      const horiz = 0.81;
      dirFwd.set(-sy * horiz, -0.585, -cy * horiz).normalize();
      // Coupled forearm pronation/supination roll rotates the thumb-index pinch smoothly with the dial
      const rollTilt = T.MathUtils.clamp(-knobSmoothYaw * 0.46, -0.62, 0.62);
      const cr = Math.cos(rollTilt);
      const sr = Math.sin(rollTilt);
      // Local right vector perpendicular to dirFwd in XZ: (cy, 0, -sy)
      dirPalm.set(
        -cy * (0.12 + sr * 0.52),
        -cr,
        sy * (0.12 + sr * 0.52),
      ).normalize();
      playerRig.buildHandQuat(dirFwd, dirPalm, targetHandQuat);
      smoothTime = turningVolume ? 0.042 : 0.085;
    }
    // 3. RECORD HANDLING — Dual-fingertip pad contact on vinyl surface with natural arched wrist
    else if (swapping || draggingVinyl || vinylReleasing) {
      wantRecord = 1;
      nextAnchorMode = "record";
      const dragElapsed = drag ? now - drag.startTime : 999;
      const lift =
        draggingVinyl
          ? (1 - T.MathUtils.smoothstep(dragElapsed, 0, 130)) * 0.18
          : T.MathUtils.smoothstep(now - (vinylReleaseUntil - 180), 0, 180) * 0.22;
      wantGripOpen = draggingVinyl
        ? (1 - T.MathUtils.smoothstep(dragElapsed, 0, 120)) * 0.5
        : 0.6;

      if (draggingVinyl) {
        clampVinylContact(vinylContactTarget);
        lastReleaseAnchor.copy(vinylContactTarget);
      }
      targetAnchor.copy(draggingVinyl ? vinylContactTarget : lastReleaseAnchor);
      targetAnchor.y = vinylTopY + lift;
      if (swapping) {
        targetAnchor.copy(grip);
        wantGripOpen = gripOpen;
      }

      // Align forearm & fingers naturally along shoulder -> vinyl contact direction
      playerRig.getShoulderWorld(shoulderRef);
      dirFwd.set(
        targetAnchor.x - shoulderRef.x,
        0,
        targetAnchor.z - shoulderRef.z,
      );
      if (dirFwd.lengthSq() < 1e-4) dirFwd.set(-0.4, 0, -0.9);
      dirFwd.normalize();
      // Gentle downward finger angle (-0.34) with wrist comfortably elevated above vinyl & spindle
      dirFwd.y = -0.34;
      dirFwd.normalize();
      dirPalm.set(-0.12, -0.98, 0.10).normalize();
      playerRig.buildHandQuat(dirFwd, dirPalm, targetHandQuat);
      smoothTime = swapping ? 0.025 : draggingVinyl ? 0.045 : 0.09;
    }
    // 4. TONEARM MANIPULATION — Delicate precision pinch on outer headshell finger-lift tab
    else if (draggingTonearm || tonearmReleasing) {
      wantTonearm = 1;
      nextAnchorMode = "tonearm";
      pivot.updateMatrixWorld(true);
      headshellGrip.getWorldPosition(gripWorld);

      // Compute outer-right normal of headshell in world XZ so fingers stay strictly on the
      // outer metallic finger-lift side and NEVER intersect the black headshell, cartridge, or vinyl!
      const armYaw = pivot.rotation.y + rake;
      const outerX = Math.cos(armYaw);
      const outerZ = -Math.sin(armYaw);

      const grabElapsed = drag ? now - drag.startTime : 999;
      const lift =
        draggingTonearm
          ? (1 - T.MathUtils.smoothstep(grabElapsed, 0, 130)) * 0.15
          : T.MathUtils.smoothstep(now - (tonearmReleaseUntil - 190), 0, 190) * 0.20;
      wantGripOpen =
        draggingTonearm
          ? (1 - T.MathUtils.smoothstep(grabElapsed, 30, 130)) * 0.7
          : T.MathUtils.smoothstep(now - (tonearmReleaseUntil - 190), 0, 140) * 0.85;

      targetAnchor.set(
        gripWorld.x + outerX * 0.095,
        gripWorld.y + 0.036 + lift,
        gripWorld.z + outerZ * 0.095,
      );
      if (draggingTonearm) {
        lastReleaseAnchor.copy(targetAnchor);
        lastReleaseAnchor.y = gripWorld.y + 0.036;
      } else {
        targetAnchor.copy(lastReleaseAnchor);
        targetAnchor.y += lift;
      }

      // Approach cleanly from right-front, rotated smoothly with tonearm yaw, palm gently angled
      // upward/outward so curled middle/ring/pinky fingers float clear of the platter & rest cradle
      const handYaw = 0.58 + (pivot.rotation.y - parked) * 0.55;
      dirFwd.set(-Math.sin(handYaw) * 0.92, -0.34, -Math.cos(handYaw) * 0.92).normalize();
      dirPalm.set(-0.34, -0.91, 0.22).normalize();
      playerRig.buildHandQuat(dirFwd, dirPalm, targetHandQuat);
      smoothTime = draggingTonearm ? 0.042 : 0.095;
    }
    // 5. IDLE POSE — Calm, anatomically grounded resting hand strictly CLEAR of the tall right speaker
    //    cabinet (x in [4.24, 7.42], y <= 5.32, z <= 2.27), turntable buttons, and sleeve text.
    else {
      nextAnchorMode = "idle";
      const tView = T.MathUtils.smoothstep(progress, 0, 1);
      const zoom = T.MathUtils.smoothstep(progress, 1, 2);
      const breathY = reduced.matches ? 0 : Math.sin(now * 0.0014) * 0.022;
      const swayX = reduced.matches ? 0 : -pointerLookX * 0.045;
      const swayZ = reduced.matches ? 0 : pointerLookY * 0.038;

      // Keep idle hand strictly in front of the speaker front wall (z >= 2.55) or above the speaker top (y >= 5.75)
      const idleX = T.MathUtils.lerp(3.78, T.MathUtils.lerp(3.86, 6.20, zoom), tView);
      const idleY = T.MathUtils.lerp(4.86, T.MathUtils.lerp(4.92, 5.78, zoom), tView);
      const idleZ = T.MathUtils.lerp(2.58, T.MathUtils.lerp(2.68, 2.52, zoom), tView);
      targetAnchor.set(idleX + swayX, idleY + breathY, idleZ + swayZ);

      const idleYaw = T.MathUtils.lerp(0.32, 0.22, tView);
      dirFwd.set(-Math.sin(idleYaw) * 0.96, -0.20, -Math.cos(idleYaw) * 0.96).normalize();
      dirPalm.set(-0.22, -0.96, 0.14).normalize();
      playerRig.buildHandQuat(dirFwd, dirPalm, targetHandQuat);
      smoothTime = 0.14;
    }

    activeAnchorMode = nextAnchorMode;
    const wantInteractWeight = interacting ? 1 : 0;

    if (!armInitialized) {
      armInitialized = true;
      curAnchor.copy(targetAnchor);
      velAnchor.set(0, 0, 0);
      curHandQuat.copy(targetHandQuat);
      posePress = wantPress;
      poseKnob = wantKnob;
      poseTonearm = wantTonearm;
      poseRecord = wantRecord;
      poseContact = wantContact;
      poseGripOpen = wantGripOpen;
      armInteractWeight = wantInteractWeight;
    } else if (reduced.matches) {
      curAnchor.copy(targetAnchor);
      velAnchor.set(0, 0, 0);
      curHandQuat.copy(targetHandQuat);
      posePress = wantPress;
      poseKnob = wantKnob;
      poseTonearm = wantTonearm;
      poseRecord = wantRecord;
      poseContact = wantContact;
      poseGripOpen = wantGripOpen;
      armInteractWeight = wantInteractWeight;
    } else {
      if (swapping) {
        curAnchor.copy(targetAnchor);
        velAnchor.set(0, 0, 0);
      } else {
        smoothDampVec3(curAnchor, targetAnchor, velAnchor, smoothTime, dt);
      }
      const quatFollow = 1 - Math.exp(-(interacting ? 15 : 8.5) * dt);
      curHandQuat.slerp(targetHandQuat, quatFollow);
      const poseSmooth = interacting ? 0.055 : 0.11;
      [posePress, posePressVel] = smoothDampScalar(posePress, wantPress, posePressVel, poseSmooth, dt);
      [poseKnob, poseKnobVel] = smoothDampScalar(poseKnob, wantKnob, poseKnobVel, poseSmooth, dt);
      [poseTonearm, poseTonearmVel] = smoothDampScalar(poseTonearm, wantTonearm, poseTonearmVel, poseSmooth, dt);
      [poseRecord, poseRecordVel] = smoothDampScalar(poseRecord, wantRecord, poseRecordVel, poseSmooth, dt);
      [armInteractWeight, armInteractVel] = smoothDampScalar(
        armInteractWeight,
        wantInteractWeight,
        armInteractVel,
        0.09,
        dt,
      );
      const fineFollow = 1 - Math.exp(-22 * dt);
      poseContact = T.MathUtils.lerp(poseContact, wantContact, fineFollow);
      poseGripOpen = T.MathUtils.lerp(poseGripOpen, wantGripOpen, fineFollow);
    }

    // Smooth hardware collision clearance around the tall right speaker cabinet
    // (box: x in [4.24, 7.42], y <= 5.32, z <= 2.27) so transitioning hands never clip walnut geometry
    if (!swapping && curAnchor.x > 4.02 && curAnchor.z < 2.48 && curAnchor.y < 5.56) {
      const penX = curAnchor.x - 4.02;
      const penZ = 2.48 - curAnchor.z;
      const penY = 5.56 - curAnchor.y;
      if (penY <= penX && penY <= penZ) curAnchor.y = 5.56;
      else if (penZ <= penX) curAnchor.z = 2.48;
      else curAnchor.x = 4.02;
    }

    const poses: HandPoseWeights = {
      press: posePress,
      knob: poseKnob,
      tonearm: poseTonearm,
      record: poseRecord,
      pressContact: poseContact,
      gripOpen: poseGripOpen,
    };

    playerRig.solve(
      {
        anchorWorld: curAnchor,
        handWorldQuat: curHandQuat,
        poses,
        anchorMode: activeAnchorMode,
        interactionWeight: armInteractWeight,
        cameraProgress: progress,
        cameraPitch: currentCamPitch,
        sleeveZoom: currentSleeveZoom,
        lookX: pointerLookX,
        lookY: pointerLookY,
        reducedMotion: reduced.matches,
      },
      now / 1000,
      dt,
    );

    // EXACT 1:1 PHYSICAL CONTACT SYNC for button caps:
    // Depress the target button cap ONLY when the actual solved anchor/fingertip descends into the cap surface!
    if (armPressIdx >= 0) {
      const bx = buttons[armPressIdx];
      const horizDist = Math.hypot(curAnchor.x - bx, curAnchor.z - buttonZ);
      if (horizDist < 0.085 && curAnchor.y < buttonCapTopY) {
        const travel = T.MathUtils.clamp(buttonCapTopY - curAnchor.y, 0, 0.011);
        buttonCaps[armPressIdx].position.y = buttonCapBaseY - travel;
        buttonGlyphs[armPressIdx].position.y = buttonGlyphBaseY - travel;
      }
    }

    const dist = curAnchor.distanceTo(targetAnchor);
    const angleDiff = curHandQuat.angleTo(targetHandQuat);
    const active =
      interacting ||
      !reduced.matches ||
      dist > 0.002 ||
      velAnchor.lengthSq() > 0.0001 ||
      angleDiff > 0.002;
    if (!active) armLast = 0;
    return active;
  }

  function armTick() {
    armFrame = 0;
    if (disposed) return;
    const stillMoving = updateTestArm(performance.now());
    draw();
    if (stillMoving && !reduced.matches) {
      armFrame = requestAnimationFrame(armTick);
    }
  }

  function scheduleArmTick() {
    if (reduced.matches) {
      updateTestArm(performance.now());
      draw();
      return;
    }
    if (!armFrame) {
      armFrame = requestAnimationFrame(armTick);
    }
  }

  // Solve the triangle between spindle, pivot and stylus at each groove.
  const dx = 3.3 - stylus.x,
    dz = stylus.z + 1.08;
  const length = Math.hypot(dx, dz);
  const distance = Math.hypot(2.08, 1.08);
  function angleFor(radius: number) {
    return (
      Math.atan2(dx, dz) -
      Math.atan2(2.08, 1.08) +
      Math.acos(
        (length ** 2 + distance ** 2 - radius ** 2) / (2 * length * distance),
      )
    );
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const initialTimeSec = options?.initialTime ?? 0;
  const startPlaying = Boolean(options?.autoplay);
  const initialGrooveAngle = startPlaying
    ? angleFor(radiusAt(initialTimeSec))
    : parked;
  let spinFrame = 0,
    last = 0,
    start = 0,
    from = 0,
    lift = 0,
    target = initialGrooveAngle,
    moving = false;
  let album = createAlbum(audio, spin, {
    initialTime: initialTimeSec,
    autoplay: startPlaying,
  });
  pivot.rotation.order = "YXZ";
  pivot.rotation.y = initialGrooveAngle;
  pivot.rotation.x = startPlaying ? 0 : -0.044;
  updateScreen(startPlaying, album.time);
  function spin() {
    cancelAnimationFrame(spinFrame);
    if (disposed) return;
    const now = performance.now();
    const active = album.playing;
    updateScreen(active, album.time);
    const next =
      album.dragging || active ? angleFor(records[current].radiusAt(album.time)) : parked;
    if (album.dragging || reduced.matches) {
      moving = false;
      pivot.rotation.y = next;
      pivot.rotation.x = album.dragging || !active ? -0.044 : 0;
    } else {
      if (Math.abs(target - next) > 0.001 || (lifted && !album.dragging)) {
        start = now;
        from = pivot.rotation.y;
        lift = pivot.rotation.x;
        moving = true;
      }
      const t = Math.min(1, (now - start) / 640);
      if (t === 1) moving = false;
      const sweep = T.MathUtils.smoothstep(t, 0.16, 0.76);
      pivot.rotation.y = moving ? T.MathUtils.lerp(from, next, sweep) : next;
      pivot.rotation.x = moving
        ? T.MathUtils.lerp(lift, -0.055, T.MathUtils.smoothstep(t, 0, 0.18)) +
          (active ? 0.055 : 0.011) * T.MathUtils.smoothstep(t, 0.76, 1)
        : active
          ? 0
          : -0.044;
      if (active && last) {
        const boost = moving ? 1 + 4 * Math.sin(Math.PI * t) : 1;
        label.rotation.z -=
          ((Math.min(100, now - last) * Math.PI * 2) / 1800) * boost;
      }
    }
    lifted = album.dragging;
    target = next;
    last = active ? now : 0;
    if (updateTestArm(now) && !armFrame && !reduced.matches) {
      armFrame = requestAnimationFrame(armTick);
    }
    if (
      moving ||
      album.dragging ||
      reduced.matches ||
      Math.abs(shadowAngle - pivot.rotation.y) > 0.002 ||
      shadowLift !== pivot.rotation.x
    ) {
      renderer.shadowMap.needsUpdate = true;
      shadowAngle = pivot.rotation.y;
      shadowLift = pivot.rotation.x;
    }
    draw();
    if (!reduced.matches && (moving || active))
      spinFrame = requestAnimationFrame(spin);
  }
  if (startPlaying) {
    last = performance.now();
  }
  let lifted = false,
    shadowAngle = 0,
    shadowLift = 0;
  reduced.addEventListener("change", spin);
  const refreshTime = () => { if (reduced.matches) spin(); };
  audio.addEventListener("timeupdate", refreshTime);
  const baseShadow = surface(512, 512, (c) => {
    c.filter = "blur(16px)";
    c.fillStyle = "#100d0a";
    c.fillRect(39, 50, 426, 410);
  });
  const under = mesh(
    new T.PlaneGeometry(5.18, 4.45),
    new T.MeshBasicMaterial({
      map: baseShadow,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
    center,
    3.869,
    0,
  );
  under.rotation.x = -Math.PI / 2;
  under.castShadow = false;
  // Soft contact shadow beneath the cabinet
  const shade = surface(512, 256, (c) => {
    c.filter = "blur(23px)";
    c.fillStyle = "#291a10";
    c.fillRect(74, 64, 364, 128);
  });
  for (const [w, d, a] of [
    [16, 8, 0.68],
    [19, 10, 0.22],
  ]) {
    const shadow = mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: shade,
        transparent: true,
        opacity: a,
        depthWrite: false,
      }),
      center,
      0.005,
      -0.14,
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.castShadow = false;
  }

  // Camera stops: angled deck, overhead, then a square-on sleeve view.
  // Plus optional MineReconstruct-inspired cinematic left-to-right architectural orbit intro.
  let progress = 0,
    focused: 0 | 1 | 2 = 0,
    frame = 0;
  const wantIntroSpin = Boolean(options?.introSpin) && !reduced.matches;
  let introActive = wantIntroSpin;
  let introStarted = false;
  let introStartTime = 0;
  let introProgress = wantIntroSpin ? 0 : 1;
  let introFrame = 0;
  const INTRO_DURATION_MS = 3400;
  const introLookAt = new T.Vector3();

  if (wantIntroSpin) {
    playerRig.setOpacity(0);
  }

  function applyIntroCamera(u: number) {
    // Cinematic architectural glide: already smoothly in motion on reveal, silky deceleration into hero pose.
    const clamped = T.MathUtils.clamp(u, 0, 1);
    const smooth = T.MathUtils.smoothstep(clamped, 0, 1);
    const decel = 1 - Math.pow(1 - clamped, 2.75);
    const e = 0.28 * smooth + 0.72 * decel;

    const heroHeight = Math.max(4.65, 6.32 / camera.aspect);
    const fov = T.MathUtils.lerp(28, 20, e);
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const heroDistance =
      heroHeight / (2 * Math.tan(T.MathUtils.degToRad(20 / 2)));
    const distance = T.MathUtils.lerp(heroDistance * 0.78, heroDistance, e);
    const pitch = T.MathUtils.lerp(0.43, thirdPerson ? 1.22 : 0.79, e);
    // Sweep ~93deg smoothly from far left-front (-71deg) across the spinning record to hero right-front (+22.3deg)
    const yaw = T.MathUtils.lerp(-1.24, thirdPerson ? 0.12 : 0.39, e);
    const tx = T.MathUtils.lerp(1.28, center, e);
    const ty = T.MathUtils.lerp(4.60, 4.46, e);
    const tz = T.MathUtils.lerp(0.06, thirdPerson ? 1.35 : 0, e);

    currentCamPitch = pitch;
    currentSleeveZoom = 0;
    camera.position.set(
      tx + Math.sin(yaw) * Math.cos(pitch) * distance,
      ty + Math.sin(pitch) * distance,
      tz + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    introLookAt.set(tx, ty, tz);
    camera.lookAt(introLookAt);

    // Keep first-person holographic rig cleanly invisible during the wide exterior orbit,
    // then materialize it smoothly as the camera arrives at the seated hero perspective.
    const rigAlpha = T.MathUtils.smoothstep(clamped, 0.76, 1.0);
    playerRig.setOpacity(rigAlpha);
    if (rigAlpha > 0.01) {
      updateTestArm(performance.now());
    }
    draw();
  }

  function finishIntro() {
    if (!introActive) return;
    introActive = false;
    introProgress = 1;
    cancelAnimationFrame(introFrame);
    introFrame = 0;
    if (camera.fov !== 20) {
      camera.fov = 20;
      camera.updateProjectionMatrix();
    }
    playerRig.setOpacity(1);
    pose();
  }

  function startIntroIfNeeded() {
    if (!introActive || introStarted || disposed) return;
    introStarted = true;
    introStartTime = 0;
    const tickIntro = (now: number) => {
      introFrame = 0;
      if (disposed || !introActive) return;
      if (!introStartTime) introStartTime = now;
      introProgress = T.MathUtils.clamp((now - introStartTime) / INTRO_DURATION_MS, 0, 1);
      if (introProgress >= 1) {
        finishIntro();
        return;
      }
      applyIntroCamera(introProgress);
      introFrame = requestAnimationFrame(tickIntro);
    };
    applyIntroCamera(0);
    introFrame = requestAnimationFrame(tickIntro);
  }

  function pose() {
    if (introActive) {
      applyIntroCamera(introProgress);
      return;
    }
    if (camera.fov !== 20) {
      camera.fov = 20;
      camera.updateProjectionMatrix();
    }
    const t = T.MathUtils.smoothstep(progress, 0, 1);
    const zoom = T.MathUtils.smoothstep(progress, 1, 2);
    const height = T.MathUtils.lerp(
      Math.max(4.65, 6.32 / camera.aspect),
      T.MathUtils.lerp(
        Math.max(5.55, 8.95 / camera.aspect),
        4.38 / Math.min(1, camera.aspect),
        zoom,
      ),
      t,
    );
    const distance =
      height / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    const pitch = T.MathUtils.lerp(thirdPerson ? 1.22 : 0.79, Math.PI / 2, t);
    const yaw = (thirdPerson ? 0.12 : 0.39) * (1 - t);
    currentCamPitch = pitch;
    currentSleeveZoom = zoom;
    camera.position.set(
      center +
        1.82 * t +
        2.39 * zoom +
        Math.sin(yaw) * Math.cos(pitch) * distance,
      4.46 + 0.912 * zoom + Math.sin(pitch) * distance,
      (thirdPerson ? 1.35 * (1 - t) : 0) + 0.22 * t * (1 - zoom) + 0.035 * zoom + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    camera.rotation.set(-pitch, yaw, -0.047 * zoom, "YXZ");
    if (progress === 2 && lastPointer) {
      camera.updateMatrixWorld();
      hover(lastPointer);
    }
    if (updateTestArm(performance.now()) && !armFrame && !reduced.matches) {
      armFrame = requestAnimationFrame(armTick);
    }
    draw();
  }
  function focus(next: 0 | 1 | 2) {
    if (introActive) finishIntro();
    if (next === focused) return;
    focused = next;
    highlightSleeve(null);
    canvas.setAttribute("aria-pressed", String(next > 0));
    cancelAnimationFrame(frame);
    let last = performance.now();
    function tick(now: number) {
      const step =
        Math.max(0, now - last) / (progress > 1 || focused === 2 ? 680 : 1150);
      last = now;
      progress += T.MathUtils.clamp(focused - progress, -step, step);
      pose();
      if (progress !== focused) frame = requestAnimationFrame(tick);
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      progress = next;
      pose();
    } else frame = requestAnimationFrame(tick);
  }
  function changeRecord() {
    if (swapping || drag || dialDrag) return;
    swapping = true;
    const next = alternate();
    const outgoing = sleeves[current];
    const incoming = sleeves[next];
    const started = performance.now();
    const reachFrom = curAnchor.clone();
    const rim = new T.Vector3();
    const corner = new T.Vector3();
    const pocketY = front.y - 0.013;
    const finish = 6150;
    album.dispose();
    spin();
    focus(1);

    function exchange(now: number) {
      if (disposed) return;
      const t = reduced.matches ? finish : Math.min(finish, now - started);
      const ease = (a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
      const arc = (u: number) => Math.sin(Math.PI * u);

      // Clear the spindle first. Square the rim with the opening, then
      // feed it in with a short final push from the trailing edge.
      const lift = ease(805, 1260);
      const carry = ease(965, 1560);
      const feed = 0.88 * ease(1530, 2190) + 0.12 * ease(2180, 2440);
      const pull = 0.13 * ease(4230, 4470) + 0.87 * ease(4490, 5170);
      const returnArc = ease(5120, 5670);
      const lower = ease(5650, 5980);
      const inPocket = feed - pull;
      const across = carry - returnArc;
      record.position.set(
        spindle.x + 1.03 * across + (front.x - spindle.x - 1.03) * inPocket,
        spindle.y + (pocketY - spindle.y) * (lift - lower)
          + 0.26 * arc(carry) + 0.18 * arc(returnArc),
        front.z * across + 0.22 * arc(carry) - 0.12 * arc(returnArc),
      );
      record.rotation.z = 0.075 * arc(carry) - 0.058 * arc(returnArc);
      record.rotation.y = -0.17 * across + 0.12 * inPocket;
      record.visible = t < 2440 || t >= 4230;

      // Draw the filled jacket to the left by its near corner. Slip it
      // beneath the other jacket, then pull the new one into reach.
      const drawOut = ease(2740, 3230);
      const tuck = ease(3390, 3900);
      const restack = ease(3990, 4210);
      const drop = ease(3220, 3400);
      outgoing.position.lerpVectors(front, rear, drop);
      outgoing.position.x -= 3.62 * (drawOut - tuck) + (rear.x - front.x) * (drop - tuck);
      outgoing.position.z += 0.25 * arc(drawOut) + 0.11 * arc(tuck);
      outgoing.rotation.y = -0.047 + 0.115 * drop - 0.085 * arc(drawOut);
      incoming.position.lerpVectors(rear, front, restack);
      incoming.position.y = rear.y + (front.y - rear.y) * ease(3390, 3550);
      incoming.rotation.y = 0.068 - 0.115 * restack;

      // Move the fingertips between physical contact points with a small
      // wrist lift on release. Keep the grip attached throughout each pull.
      rim.set(-1.36 - 0.15 * inPocket, 0, 0.24).applyEuler(record.rotation).add(record.position);
      const reach = ease(260, 770);
      grip.lerpVectors(reachFrom, rim, reach);
      grip.y += 0.65 * arc(reach);
      const takeCorner = ease(2420, 2730);
      const releaseCorner = ease(3860, 4020);
      corner.set(-1.46, 0.012, 1.15).applyEuler(outgoing.rotation).add(outgoing.position);
      grip.lerp(corner, takeCorner - releaseCorner);
      if (t >= 3860 && t < 4230) {
        rim.set(-1.51, 0.01, 0.24).applyEuler(incoming.rotation).add(incoming.position);
        grip.lerpVectors(corner, rim, releaseCorner);
      }
      gripOpen = 1 - ease(600, 810) + arc(takeCorner) + arc(releaseCorner) + ease(5960, finish);
      grip.y += 0.16 * arc(takeCorner) + 0.21 * arc(releaseCorner) + 0.16 * ease(5980, finish);
      if (t >= 3320 && current !== next) {
        current = next;
        grooves.material = surfaces[current];
        labelMaterial.map = current === "compro" ? comproCover : jackets[0];
        labelMaterial.needsUpdate = true;
        label.rotation.z = 0;
        album = createAlbum(audio, spin, { record: current });
        updateScreen(false, 0);
      }
      renderer.shadowMap.needsUpdate = true;
      if (t < finish) {
        swapFrame = requestAnimationFrame(exchange);
      } else {
        swapping = false;
        record.position.copy(spindle);
        album.start();
      }
      updateTestArm(now);
      draw();
    }
    exchange(started);
  }

  const ray = new T.Raycaster();
  const bay = new T.Box3(
    new T.Vector3(-0.98, 0.85, -2.3),
    new T.Vector3(4.26, 8.86, 2.27),
  );
  const deck = new T.Box3(
    new T.Vector3(-0.56, 3.86, -1.83),
    new T.Vector3(3.84, 4.99, 2.12),
  );
  function hitsPlayer(event: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (event.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (event.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    return ray.ray.intersectsBox(focused ? deck : bay);
  }

  const vinylPlane = new T.Plane(new T.Vector3(0, 1, 0), -4.675);
  const vinylHitPt = new T.Vector3();
  function groove() {
    const point = ray.ray.intersectPlane(vinylPlane, vinylHitPt);
    return point ? Math.hypot(point.x - 1.22, point.z) : 1.49;
  }
  function action(event: MouseEvent) {
    if (swapping) return "busy";
    const hit = hitsPlayer(event);
    const [picked] = ray.intersectObjects(Object.values(sleeves), true);
    if (focused === 2)
      return !picked ? "return" : picked.object.parent === sleeves[alternate()] ? "change" : "current";
    if (picked) return "sleeve";
    if (!hit) return "outside";

    const knobHit = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -4.53),
      new T.Vector3(),
    );
    if (knobHit && Math.hypot(knobHit.x - knobX, knobHit.z - knobZ) < 0.21)
      return "volume";
    const button = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -buttonCapTopY),
      new T.Vector3(),
    );
    if (button && Math.abs(button.z - buttonZ) < 0.105) {
      const i = buttons.findIndex((x) => Math.abs(x - button.x) < 0.098);
      if (i >= 0) return i - 1;
    }
    if (!focused) return "focus";
    // Distinguish direct tonearm manipulation from vinyl record handling
    pivot.updateMatrixWorld(true);
    headshellGrip.getWorldPosition(gripWorld);
    const armHit =
      ray.intersectObject(pivot, true).length > 0 ||
      (button && Math.hypot(button.x - gripWorld.x, button.z - gripWorld.z) < 0.32);
    if (armHit) return "tonearm";
    if (groove() <= 1.55) return "vinyl";
    return "deck";
  }
  let dialDrag: { id: number; y: number; value: number; startTime: number } | null = null;
  let ignoreClick = false;
  let drag: {
    id: number;
    x: number;
    y: number;
    mode: "vinyl" | "tonearm";
    startTime: number;
  } | null = null;
  let buttonPressedOnDown = false;
  function down(event: PointerEvent) {
    ignoreClick = false;
    buttonPressedOnDown = false;
    const act = action(event);
    if (event.isPrimary && event.button === 0 && typeof act === "number") {
      buttonPressedOnDown = true;
      triggerButtonPress(act + 1);
      return;
    }
    if (event.isPrimary && event.button === 0 && act === "volume") {
      const now = performance.now();
      dialDrag = { id: event.pointerId, y: event.clientY, value: audio.volume, startTime: now };
      knobGripBaseVol = audio.volume;
      knobSmoothYaw = 0;
      knobReleaseUntil = 0;
      canvas.setPointerCapture(event.pointerId);
      scheduleArmTick();
      return;
    }
    if (event.button !== 0 || !event.isPrimary || (act !== "vinyl" && act !== "tonearm"))
      return;
    const now = performance.now();
    if (act === "vinyl") {
      const pt = ray.ray.intersectPlane(vinylPlane, new T.Vector3());
      if (pt) {
        vinylContactTarget.copy(pt);
        clampVinylContact(vinylContactTarget);
      }
      vinylReleaseUntil = 0;
    } else {
      tonearmReleaseUntil = 0;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, mode: act, startTime: now };
    canvas.setPointerCapture(event.pointerId);
  }
  function release(event: PointerEvent) {
    if (dialDrag?.id === event.pointerId) {
      dialDrag = null;
      knobReleaseUntil = performance.now() + 180;
      ignoreClick = true;
      scheduleArmTick();
      return;
    }
    if (!drag || drag.id !== event.pointerId) return;
    const mode = drag.mode;
    ignoreClick = true;
    drag = null;
    if (album.dragging) {
      if (mode === "vinyl") vinylReleaseUntil = performance.now() + 180;
      else tonearmReleaseUntil = performance.now() + 190;
      album.release(event.type !== "pointerup");
      scheduleArmTick();
    } else if (event.type === "pointerup") {
      if (mode === "tonearm") cueingTonearm = true;
      album.transport();
      scheduleArmTick();
    }
    canvas.style.cursor = "";
  }
  function click(event: MouseEvent) {
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    const target = action(event);
    if (target === "busy") return;
    if (target === "change") return changeRecord();
    if (typeof target === "number") {
      if (!buttonPressedOnDown) {
        triggerButtonPress(target + 1);
      }
      buttonPressedOnDown = false;
      album.transport(target);
    } else focus(target === "sleeve" ? 2 : target === "outside" ? 0 : 1);
    canvas.style.cursor = "";
  }
  function hover(event: PointerEvent) {
    lastPointer = event.pointerType === "touch" ? null : event;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerLookX = T.MathUtils.clamp(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -1,
        1,
      );
      pointerLookY = T.MathUtils.clamp(
        1 - ((event.clientY - rect.top) / rect.height) * 2,
        -1,
        1,
      );
    }
    const target = action(event);
    if (lastPointer) {
      highlightSleeve(target === "change" ? sleeves[alternate()] : target === "current" ? sleeves[current] : null);
    }
    if (dialDrag?.id === event.pointerId) {
      volume(dialDrag.value + (dialDrag.y - event.clientY) / 150);
      scheduleArmTick();
      draw();
      return;
    }
    if (target === "volume") {
      canvas.style.cursor = "ns-resize";
      return;
    }
    if (drag && drag.id === event.pointerId) {
      if (
        album.dragging ||
        Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4
      ) {
        canvas.style.cursor = "grabbing";
        if (drag.mode === "vinyl") {
          const pt = ray.ray.intersectPlane(vinylPlane, new T.Vector3());
          if (pt) {
            vinylContactTarget.copy(pt);
            clampVinylContact(vinylContactTarget);
          }
        }
        album.scrub(records[current].timeAt(groove()));
        scheduleArmTick();
      }
      return;
    }
    canvas.style.cursor =
      typeof target === "number" || target === "change"
        ? "pointer"
        : target === "vinyl" || target === "tonearm"
          ? "grab"
          : target === "focus" || target === "sleeve"
            ? "zoom-in"
            : target === "current" || target === "return" || (target === "outside" && focused)
              ? "zoom-out"
              : "default";
  }
  function key(event: KeyboardEvent) {
    if (event.repeat || swapping) return;
    if (focused === 2 && event.key === "Enter") return changeRecord();
    if (event.key === "Escape") focus(focused === 2 ? 1 : 0);
    if (event.key === "Enter") focus(focused === 1 ? 0 : 1);
    if (event.key.toLowerCase() === "s") focus(focused === 2 ? 1 : 2);
    if (event.key === " ") {
      event.preventDefault();
      triggerButtonPress(1);
      album.transport();
    }
    if (event.key === "ArrowRight") {
      triggerButtonPress(2);
      album.transport(1);
    }
    if (event.key === "ArrowLeft") {
      triggerButtonPress(0);
      album.transport(-1);
    }
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("click", click);
  canvas.addEventListener("pointermove", hover);
  canvas.addEventListener("pointerleave", leaveSleeves);
  canvas.addEventListener("keydown", key);
  // Pinch zoom normally magnifies the canvas bitmap. Render just the visible
  // camera sub-frustum instead, keeping pixel cost independent of magnification.
  const viewport = lab ? null : window.visualViewport;
  const container = canvas.parentElement!;
  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    const zoomed = viewport && viewport.scale > 1.001;
    const x = zoomed ? viewport.offsetLeft : 0;
    const y = zoomed ? viewport.offsetTop : 0;
    const width = zoomed ? viewport.width : w;
    const height = zoomed ? viewport.height : h;
    if (!width || !height) return;
    canvas.style.transform = zoomed
      ? `translate(${x}px,${y}px) scale(${width / w},${height / h})`
      : "";
    if (zoomed) {
      camera.setViewOffset(w, h, x, y, width, height);
    } else {
      camera.clearViewOffset();
    }
    thirdPerson = w < h || (h <= 540 && window.matchMedia("(pointer: coarse)").matches);
    playerRig.setFirstPerson(!thirdPerson);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const ratio = lab
      ? Math.min(Math.max(2, window.devicePixelRatio), 2, Math.sqrt(6000000 / (w * h)))
      : Math.min(
          Math.max(2, window.devicePixelRatio),
          Math.sqrt(8500000 / (w * h)),
          renderer.capabilities.maxTextureSize / Math.max(w, h),
        );
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    ) {
      renderer.setDrawingBufferSize(w, h, ratio);
    }
    pose();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  viewport?.addEventListener("resize", resize);
  viewport?.addEventListener("scroll", resize);
  resize();
  if (options?.immediateReveal) {
    startIntroIfNeeded();
  }
  if (startPlaying) {
    album.start();
  }

  if (process.env.NODE_ENV !== "production") {
    let customCam = false;
    (window as unknown as Record<string, unknown>).__playerDebug = {
      isReady: () => playerRig.isReady(),
      getState: () => ({
        playing: album.playing,
        time: album.time,
        introActive,
        introProgress,
        audioPaused: audio.paused,
        audioSrc: audio.src,
      }),
      setIntroProgress: (u: number) => {
        customCam = false;
        playerRig.setFirstPerson(!thirdPerson);
        cancelAnimationFrame(introFrame);
        introFrame = 0;
        introActive = u < 1;
        introProgress = T.MathUtils.clamp(u, 0, 1);
        if (introActive) applyIntroCamera(introProgress);
        else finishIntro();
      },
      setProgress: (p: number) => {
        customCam = false;
        playerRig.setFirstPerson(!thirdPerson);
        if (introActive) finishIntro();
        progress = T.MathUtils.clamp(p, 0, 2);
        focused = p >= 1.5 ? 2 : p >= 0.5 ? 1 : 0;
        pose();
        updateTestArm(performance.now());
        draw();
      },
      setCamera: (
        pos: [number, number, number],
        lookAt: [number, number, number],
        fov = 28,
      ) => {
        customCam = true;
        playerRig.setFirstPerson(false);
        camera.fov = fov;
        camera.position.set(...pos);
        camera.lookAt(...lookAt);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        draw();
      },
      resetCamera: () => {
        customCam = false;
        playerRig.setFirstPerson(!thirdPerson);
        camera.fov = 20;
        camera.updateProjectionMatrix();
        pose();
      },
      projectWorld: (x: number, y: number, z: number) => {
        camera.updateMatrixWorld(true);
        const v = new T.Vector3(x, y, z).project(camera);
        const rect = canvas.getBoundingClientRect();
        return {
          x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
          y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
        };
      },
      getTargets: () => {
        pivot.updateMatrixWorld(true);
        headshellGrip.getWorldPosition(gripWorld);
        const tip = playerRig.getIndexTipWorld(new T.Vector3());
        const pinch = playerRig.getPinchCenterWorld(new T.Vector3());
        const sh = playerRig.getShoulderWorld(new T.Vector3());
        knobPivot.updateMatrixWorld(true);
        const dotWorld = dot.getWorldPosition(new T.Vector3());
        return {
          buttons: buttons.map((bx) => [bx, buttonCapTopY, buttonZ]),
          buttonCapYs: buttonCaps.map((c) => c.position.y),
          knob: [knobX, knobGripY, knobZ],
          knobDot: [dotWorld.x, dotWorld.y, dotWorld.z],
          volume: audio.volume,
          headshellGrip: [gripWorld.x, gripWorld.y, gripWorld.z],
          vinylCenter: [1.22, vinylTopY, 0],
          indexTip: [tip.x, tip.y, tip.z],
          pinchCenter: [pinch.x, pinch.y, pinch.z],
          shoulder: [sh.x, sh.y, sh.z],
          curAnchor: [curAnchor.x, curAnchor.y, curAnchor.z],
          anchorMode: activeAnchorMode,
          customCam,
        };
      },
    };
  }

  return () => {
    disposed = true;
    if (process.env.NODE_ENV !== "production") {
      delete (window as unknown as Record<string, unknown>).__playerDebug;
    }
    cancelAnimationFrame(pendingDraw);
    cancelAnimationFrame(spinFrame);
    cancelAnimationFrame(armFrame);
    cancelAnimationFrame(introFrame);
    scene.remove(playerRig.group);
    cancelAnimationFrame(swapFrame);
    surfaces[alternate()].dispose();
    audio.removeEventListener("timeupdate", refreshTime);
    meters?.dispose();
    playerRig.dispose();
    album.dispose();
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointerup", release);
    canvas.removeEventListener("pointercancel", release);
    canvas.removeEventListener("lostpointercapture", release);
    reduced.removeEventListener("change", spin);
    cancelAnimationFrame(frame);
    canvas.removeEventListener("click", click);
    canvas.removeEventListener("pointermove", hover);
    canvas.removeEventListener("pointerleave", leaveSleeves);
    canvas.removeEventListener("keydown", key);
    observer.disconnect();
    viewport?.removeEventListener("resize", resize);
    viewport?.removeEventListener("scroll", resize);
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.map?.dispose();
        obj.material.anisotropyMap?.dispose();
        obj.material.normalMap?.dispose();
        obj.material.roughnessMap?.dispose();
        obj.material.dispose();
      }
    });
    daylight.map?.dispose();
    micro.dispose();
    env.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  };
}
