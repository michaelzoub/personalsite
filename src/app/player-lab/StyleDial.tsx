"use client";
import { useEffect } from "react";
import { useDialKit } from "dialkit";
import {
  DEFAULT_STYLE_PARAMS,
  type StyleId,
  type StyleParams,
} from "./styles";

type ApplyFn = (id: StyleId, overrides?: Partial<StyleParams>) => void;

function AlienDial({ onApply }: { onApply: ApplyFn }) {
  const d = DEFAULT_STYLE_PARAMS.alien;
  const v = useDialKit("Alien: Isolation", {
    exposure: [d.exposure!, 0.7, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.2, 1.4, 0.02],
    keyLight: [d.keyLight!, 0.4, 1.8, 0.02],
    ambientLight: [d.ambientLight!, 0.3, 2.0, 0.02],
    scanlines: [d.scanlines!, 0.0, 0.1, 0.002],
    chromatic: [d.chromatic!, 0.0, 0.004, 0.0001],
    curvature: [d.curvature!, 0.0, 0.08, 0.002],
    grain: [d.grain!, 0.0, 0.08, 0.002],
    vignette: [d.vignette!, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onApply("alien", v);
  }, [onApply, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.scanlines, v.chromatic, v.curvature, v.grain, v.vignette]);
  return null;
}

function ManifoldDial({ onApply }: { onApply: ApplyFn }) {
  const d = DEFAULT_STYLE_PARAMS.manifold;
  const v = useDialKit("Manifold Garden", {
    exposure: [d.exposure!, 0.8, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.2, 1.4, 0.02],
    keyLight: [d.keyLight!, 0.4, 1.8, 0.02],
    ambientLight: [d.ambientLight!, 0.5, 2.5, 0.02],
    edgeStrength: [d.edgeStrength!, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onApply("manifold", v);
  }, [onApply, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.edgeStrength]);
  return null;
}

function SableDial({ onApply }: { onApply: ApplyFn }) {
  const d = DEFAULT_STYLE_PARAMS.sable;
  const v = useDialKit("Sable", {
    exposure: [d.exposure!, 0.8, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.1, 1.2, 0.02],
    keyLight: [d.keyLight!, 0.5, 2.0, 0.02],
    ambientLight: [d.ambientLight!, 0.4, 2.2, 0.02],
    celBands: [d.celBands!, 2, 10, 1],
    celMix: [d.celMix!, 0.0, 1.0, 0.02],
    edgeStrength: [d.edgeStrength!, 0.0, 1.0, 0.02],
    grain: [d.grain!, 0.0, 0.08, 0.002],
  });
  useEffect(() => {
    onApply("sable", v);
  }, [onApply, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.celBands, v.celMix, v.edgeStrength, v.grain]);
  return null;
}

function ControlDial({ onApply }: { onApply: ApplyFn }) {
  const d = DEFAULT_STYLE_PARAMS.control;
  const v = useDialKit("Control", {
    exposure: [d.exposure!, 0.7, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.1, 1.2, 0.02],
    keyLight: [d.keyLight!, 0.6, 2.2, 0.02],
    ambientLight: [d.ambientLight!, 0.1, 1.5, 0.02],
    contrast: [d.contrast!, 0.0, 1.0, 0.02],
    grain: [d.grain!, 0.0, 0.08, 0.002],
    vignette: [d.vignette!, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onApply("control", v);
  }, [onApply, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.contrast, v.grain, v.vignette]);
  return null;
}

function ViewfinderDial({ onApply }: { onApply: ApplyFn }) {
  const d = DEFAULT_STYLE_PARAMS.viewfinder;
  const v = useDialKit("Viewfinder", {
    exposure: [d.exposure!, 0.8, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.3, 1.5, 0.02],
    keyLight: [d.keyLight!, 0.4, 1.8, 0.02],
    ambientLight: [d.ambientLight!, 0.5, 2.4, 0.02],
    bloomStrength: [d.bloomStrength!, 0.0, 1.2, 0.02],
    tiltShift: [d.tiltShift!, 0.0, 1.0, 0.02],
    grain: [d.grain!, 0.0, 0.08, 0.002],
    vignette: [d.vignette!, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onApply("viewfinder", v);
  }, [onApply, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.bloomStrength, v.tiltShift, v.grain, v.vignette]);
  return null;
}

function LastNightDial({ onApply }: { onApply: ApplyFn }) {
  const d = DEFAULT_STYLE_PARAMS.lastnight;
  const v = useDialKit("The Last Night", {
    pixelDensity: [d.pixelScale!, 0.4, 2.2, 0.1],
    ditherStrength: [d.ditherStrength!, 0.0, 0.18, 0.005],
    bloomStrength: [d.bloomStrength!, 0.0, 1.2, 0.02],
    exposure: [d.exposure!, 0.7, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.2, 1.4, 0.02],
    keyLight: [d.keyLight!, 0.5, 2.0, 0.02],
    ambientLight: [d.ambientLight!, 0.2, 1.8, 0.02],
    vignette: [d.vignette!, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onApply("lastnight", { ...v, pixelScale: v.pixelDensity });
  }, [onApply, v.pixelDensity, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.ditherStrength, v.bloomStrength, v.vignette]);
  return null;
}

function VolumetricDial({
  onVolumetric,
}: {
  onVolumetric: (density: number, intensity: number) => void;
}) {
  const v = useDialKit("Volumetric Light", {
    density: [0.38, 0.0, 1.0, 0.02],
    scattering: [0.32, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onVolumetric(v.density, v.scattering);
  }, [onVolumetric, v.density, v.scattering]);
  return null;
}

export default function StyleDial({
  style,
  onApply,
  onVolumetric,
}: {
  style: StyleId;
  onApply: ApplyFn;
  onVolumetric: (density: number, intensity: number) => void;
}) {
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <>
      <VolumetricDial onVolumetric={onVolumetric} />
      {style === "alien" && <AlienDial onApply={onApply} />}
      {style === "manifold" && <ManifoldDial onApply={onApply} />}
      {style === "sable" && <SableDial onApply={onApply} />}
      {style === "control" && <ControlDial onApply={onApply} />}
      {style === "viewfinder" && <ViewfinderDial onApply={onApply} />}
      {style === "lastnight" && <LastNightDial onApply={onApply} />}
    </>
  );
}
