import * as T from "three";

// Deterministic PRNG so procedural micro-textures are identical across reloads.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function heightToNormal(
  height: Float32Array,
  size: number,
  strength: number,
): T.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      data[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function heightToRoughness(
  height: Float32Array,
  size: number,
  minVal: number,
  maxVal: number,
): T.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(
      T.MathUtils.clamp(minVal + height[i] * (maxVal - minVal), 0, 1) * 255,
    );
    const o = i * 4;
    data[o] = v;
    data[o + 1] = v;
    data[o + 2] = v;
    data[o + 3] = 255;
  }
  const tex = new T.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Smooth tileable value noise summed across octaves for micro-pitting / EDM grain.
function makeGrainField(size: number, seed: number) {
  const rand = mulberry32(seed);
  const raw = new Float32Array(size * size);
  for (let i = 0; i < raw.length; i++) raw[i] = rand();

  // Box-blur a copy for a subtle lower-frequency undulation, then blend with fine grain.
  const out = new Float32Array(size * size);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          sum += raw[((y + oy) & mask) * size + ((x + ox) & mask)];
        }
      }
      const smooth = sum / 9;
      out[y * size + x] = raw[y * size + x] * 0.55 + smooth * 0.45;
    }
  }
  return out;
}

// Circumferential lathe / brushed metal streaks along U (horizontal in UV space).
function makeBrushedField(size: number, seed: number) {
  const rand = mulberry32(seed);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const rowBase = rand();
    const rowFreq = 1 + Math.floor(rand() * 3);
    const rowPhase = rand() * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const streak =
        rowBase * 0.72 +
        (0.5 + 0.5 * Math.sin(u * rowFreq + rowPhase)) * 0.18 +
        rand() * 0.1;
      out[y * size + x] = streak;
    }
  }
  return out;
}

export type MicroSurfacePack = {
  beadNormal: T.DataTexture;
  beadRough: T.DataTexture;
  polymerNormal: T.DataTexture;
  polymerRough: T.DataTexture;
  brushedNormal: T.DataTexture;
  brushedRough: T.DataTexture;
  dispose: () => void;
};

export function createMicroSurfaces(): MicroSurfacePack {
  const size = 256;

  const beadField = makeGrainField(size, 104729);
  const beadNormal = heightToNormal(beadField, size, 1.35);
  beadNormal.repeat.set(16, 16);
  const beadRough = heightToRoughness(beadField, size, 0.86, 1.0);
  beadRough.repeat.set(16, 16);

  const polyField = makeGrainField(size, 224737);
  const polymerNormal = heightToNormal(polyField, size, 0.9);
  polymerNormal.repeat.set(10, 10);
  const polymerRough = heightToRoughness(polyField, size, 0.88, 1.0);
  polymerRough.repeat.set(10, 10);

  const brushField = makeBrushedField(size, 350377);
  const brushedNormal = heightToNormal(brushField, size, 1.1);
  brushedNormal.repeat.set(4, 12);
  const brushedRough = heightToRoughness(brushField, size, 0.78, 1.0);
  brushedRough.repeat.set(4, 12);

  return {
    beadNormal,
    beadRough,
    polymerNormal,
    polymerRough,
    brushedNormal,
    brushedRough,
    dispose() {
      beadNormal.dispose();
      beadRough.dispose();
      polymerNormal.dispose();
      polymerRough.dispose();
      brushedNormal.dispose();
      brushedRough.dispose();
    },
  };
}

function hash2(ix: number, iy: number) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const fx = x - ix,
    fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number) {
  let v = 0,
    amp = 0.5;
  for (let i = 0; i < 4; i++) {
    v += amp * noise2(x, y);
    x *= 2.03;
    y *= 2.01;
    amp *= 0.5;
  }
  return v;
}

export function createProceduralWoodTexture(params: {
  resolution: string | number;
  baseColor: string;
  grainColor: string;
  variance: number;
  grainFreq: number;
  uvScale: number;
}) {
  const size =
    typeof params.resolution === "number"
      ? params.resolution
      : parseInt(params.resolution, 10) || 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const img = c.createImageData(size, size);
  const data = img.data;

  const base = new T.Color(params.baseColor);
  const grain = new T.Color(params.grainColor);
  const br = base.r * 255,
    bg = base.g * 255,
    bb = base.b * 255;
  const gr = grain.r * 255,
    gg = grain.g * 255,
    gb = grain.b * 255;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const warp = fbm(nx * 2.5, ny * 6.0) * params.variance * 1.4;
      const rings = fbm(nx * 1.6, (ny + warp * 0.25) * params.grainFreq * 9.0);
      const fine = noise2(nx * 14.0, ny * 110.0) * 0.16;
      const macro = fbm(nx * 1.2 + 7.1, ny * 1.8 + 3.4) * params.variance * 0.35;

      const t = Math.min(1, Math.max(0, rings * 0.85 + fine + macro - 0.15));
      const idx = (y * size + x) * 4;
      data[idx] = Math.min(255, Math.max(0, br + (gr - br) * t));
      data[idx + 1] = Math.min(255, Math.max(0, bg + (gg - bg) * t));
      data[idx + 2] = Math.min(255, Math.max(0, bb + (gb - bb) * t));
      data[idx + 3] = 255;
    }
  }

  c.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.repeat.setScalar(params.uvScale);
  tex.anisotropy = 8;
  return tex;
}
