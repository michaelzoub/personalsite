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
    exposure: [d.exposure!, 0.7, 1.5, 0.01],
    envIntensity: [d.envIntensity!, 0.2, 1.4, 0.02],
    keyLight: [d.keyLight!, 0.5, 2.0, 0.02],
    ambientLight: [d.ambientLight!, 0.2, 1.8, 0.02],
    pixelScale: [d.pixelScale!, 0.5, 2.5, 0.1],
    ditherStrength: [d.ditherStrength!, 0.0, 0.2, 0.005],
    bloomStrength: [d.bloomStrength!, 0.0, 1.5, 0.02],
    vignette: [d.vignette!, 0.0, 1.0, 0.02],
  });
  useEffect(() => {
    onApply("lastnight", v);
  }, [onApply, v.exposure, v.envIntensity, v.keyLight, v.ambientLight, v.pixelScale, v.ditherStrength, v.bloomStrength, v.vignette]);
  return null;
}

export default function StyleDial({
  style,
  onApply,
}: {
  style: StyleId;
  onApply: ApplyFn;
}) {
  if (process.env.NODE_ENV !== "development") return null;
  if (style === "alien") return <AlienDial onApply={onApply} />;
  if (style === "manifold") return <ManifoldDial onApply={onApply} />;
  if (style === "sable") return <SableDial onApply={onApply} />;
  if (style === "control") return <ControlDial onApply={onApply} />;
  if (style === "viewfinder") return <ViewfinderDial onApply={onApply} />;
  if (style === "lastnight") return <LastNightDial onApply={onApply} />;
  return null;
}
