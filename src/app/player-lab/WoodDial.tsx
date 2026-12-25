"use client";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { DialRoot, useDialKit } from "dialkit";
import "dialkit/styles.css";

// Fast deterministic 2D value noise + fBm for organic wood grain variance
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

function buildPhotoWood(
  img: HTMLImageElement,
  params: {
    brightness: number;
    saturation: number;
    contrast: number;
    hueShift: number;
    variance: number;
    uvScale: number;
  },
) {
  const size = Math.min(img.naturalWidth || 1024, 1024);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;

  c.filter = `brightness(${params.brightness}) saturate(${params.saturation}) contrast(${params.contrast}) hue-rotate(${params.hueShift}deg)`;
  c.drawImage(img, 0, 0, size, size);
  c.filter = "none";

  // Add subtle organic plank/fiber tonal variance over the real photo scan
  if (params.variance > 0.01) {
    const grad = c.createLinearGradient(0, 0, 0, size);
    const v = params.variance * 0.22;
    grad.addColorStop(0, `rgba(255, 232, 200, ${v * 0.6})`);
    grad.addColorStop(0.32, `rgba(40, 24, 12, ${v * 0.5})`);
    grad.addColorStop(0.68, `rgba(245, 220, 185, ${v * 0.5})`);
    grad.addColorStop(1, `rgba(35, 20, 10, ${v * 0.6})`);
    c.globalCompositeOperation = "soft-light";
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
    c.globalCompositeOperation = "source-over";
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.repeat.setScalar(params.uvScale);
  tex.anisotropy = 8;
  return tex;
}

function buildFbmWood(params: {
  resolution: string;
  baseColor: string;
  grainColor: string;
  variance: number;
  grainFreq: number;
  uvScale: number;
}) {
  const size = parseInt(params.resolution, 10) || 512;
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
      // Anisotropically stretched fBm for natural organic wood fibers (no zebra stripes)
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

function WoodDialControls({
  wood,
  redraw,
}: {
  wood?: T.MeshStandardMaterial;
  redraw?: () => void;
}) {
  const ownedTex = useRef<T.Texture | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = "/player-materials/ref_walnut_diff_1k.jpg?v=3";
    img.onload = () => setPhoto(img);
  }, []);

  const values = useDialKit("Wood Lab", {
    source: {
      type: "select",
      options: ["photo", "procedural"],
      default: "procedural",
      label: "Wood Source",
    },
    tintColor: { type: "color", default: "#ffffff", label: "Tint" },
    brightness: [1.72, 0.5, 2.6, 0.02],
    saturation: [0.68, 0.1, 1.5, 0.02],
    contrast: [0.92, 0.5, 1.6, 0.02],
    hueShift: [2, -40, 40, 1],
    variance: [0.75, 0.0, 1.5, 0.05],
    roughness: [0.76, 0.15, 1.0, 0.01],
    normalRelief: [0.18, 0.0, 0.6, 0.01],
    uvScale: [2.4, 0.4, 3.5, 0.05],
    baseColor: { type: "color", default: "#b58b63", label: "Proc Base" },
    grainColor: { type: "color", default: "#755132", label: "Proc Grain" },
    grainFreq: [2.2, 0.5, 6.0, 0.1],
    resolution: {
      type: "select",
      options: ["256", "512", "1024"],
      default: "1024",
      label: "Proc Quality",
    },
  });

  useEffect(() => {
    if (!wood) return;
    if (values.source === "photo" && !photo) return;

    ownedTex.current?.dispose();
    const tex =
      values.source === "photo" && photo
        ? buildPhotoWood(photo, values)
        : buildFbmWood(values);
    ownedTex.current = tex;

    wood.map = tex;
    wood.color.set(values.source === "photo" ? values.tintColor : "#ffffff");
    wood.roughness = values.roughness;
    wood.normalScale.setScalar(values.normalRelief);
    if (wood.normalMap) {
      wood.normalMap.wrapS = wood.normalMap.wrapT = T.MirroredRepeatWrapping;
      wood.normalMap.repeat.setScalar(values.uvScale);
    }
    wood.needsUpdate = true;
    redraw?.();
  }, [
    wood,
    redraw,
    photo,
    values.source,
    values.tintColor,
    values.brightness,
    values.saturation,
    values.contrast,
    values.hueShift,
    values.variance,
    values.roughness,
    values.normalRelief,
    values.uvScale,
    values.baseColor,
    values.grainColor,
    values.grainFreq,
    values.resolution,
  ]);

  return null;
}

export default function WoodDial({
  wood,
  redraw,
}: {
  wood?: T.MeshStandardMaterial;
  redraw?: () => void;
}) {
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <>
      <DialRoot position="top-right" defaultOpen={true} />
      <WoodDialControls wood={wood} redraw={redraw} />
    </>
  );
}
