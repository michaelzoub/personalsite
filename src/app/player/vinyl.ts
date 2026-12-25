import * as T from "three";
import { records } from "./album";

export const vinylRadius = 1.545;

// The groove walls scatter light across the groove, along the local radius.
// Three reads the tangent-space direction from RG and strength from B.
export function vinylMaterial({ starts, radiusAt } = records.resort) {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - size / 2,
        dy = y + 0.5 - size / 2;
      const r = Math.hypot(dx, dy);
      const i = (y * size + x) * 4;
      data[i] = Math.round(127.5 * (1 + dx / r));
      data[i + 1] = Math.round(127.5 * (1 + dy / r));
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  }
  const direction = new T.DataTexture(data, size, size);
  direction.magFilter = direction.minFilter = T.LinearFilter;
  direction.anisotropy = 8;
  direction.needsUpdate = true;

  const material = new T.MeshPhysicalMaterial({
    color: 0x08090c,
    roughness: 0.27,
    metalness: 0.0,
    anisotropy: 0.92,
    anisotropyMap: direction,
    clearcoat: 0.28,
    clearcoatRoughness: 0.14,
    ior: 1.54,
    reflectivity: 0.72,
    envMapIntensity: 1.15,
  });
  // Compute rings from the exact radius and fade the fine modulation out
  // before one groove occupies fewer than two pixels.
  const bands = [0.58, 0.617, ...starts.map(radiusAt), 1.531];
  material.userData.grooves = { bands, diameter: 2 * vinylRadius };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bands = { value: bands };
    shader.fragmentShader =
      `uniform float bands[${bands.length}];\n` +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
      vec2 grooveCentered = vAnisotropyMapUv - 0.5;
      float grooveR = length(grooveCentered) * ${2 * vinylRadius};
      float grooveFootprint = max(fwidth(grooveR), 0.00001);
      float grooveResolved = 1.0 - smoothstep(0.0012, 0.0038, grooveFootprint);
      float fineResolved = 1.0 - smoothstep(0.0005, 0.0018, grooveFootprint);
      float midResolved = 1.0 - smoothstep(0.003, 0.009, grooveFootprint);
      float bandResolved = 1.0 - smoothstep(0.006, 0.018, grooveFootprint);
      float grooveGap = 2.0;
      for(int i=0;i<${bands.length};i++) grooveGap=min(grooveGap,abs(grooveR-bands[i]));
      float grooveBand = 1.0 - smoothstep(0.0, 0.0052 + grooveFootprint, grooveGap);
      float inGrooveArea = smoothstep(0.622, 0.632, grooveR) * (1.0 - smoothstep(1.515, 1.526, grooveR)) * (1.0 - grooveBand);
      // Multi-frequency V-groove slope perturbation along the local radial direction.
      float angle = atan(grooveCentered.y, grooveCentered.x);
      float modPhase = grooveR * 6.2831853 / 0.0042 + 0.35 * sin(angle * 6.0 + grooveR * 36.0);
      float midLines = (0.6 * cos(grooveR * 6.2831853 / 0.0086) + 0.4 * cos(grooveR * 6.2831853 / 0.0135)) * midResolved;
      float macroLines = (0.55 * cos(grooveR * 6.2831853 / 0.021) + 0.45 * cos(grooveR * 6.2831853 / 0.034)) * bandResolved;
      float grooveSlope = cos(modPhase) * grooveResolved + 0.55 * cos(grooveR * 6.2831853 / 0.0021) * fineResolved + 0.65 * midLines + 0.45 * macroLines;
      vec2 radialDir = grooveCentered / max(length(grooveCentered), 0.0001);
      vec3 viewRadial = normalize(
        dFdx(vViewPosition) * radialDir.x + dFdy(vViewPosition) * radialDir.y + vec3(0.00001)
      );
      float slopeAmp = 0.21 * grooveSlope * inGrooveArea;
      normal = normalize(normal - viewRadial * slopeAmp);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
      float r = length(vAnisotropyMapUv - 0.5) * ${2 * vinylRadius};
      float footprint = max(fwidth(r), 0.00001);
      float resolved = 1.0 - smoothstep(0.0012, 0.0038, footprint);
      float fineRes = 1.0 - smoothstep(0.0005, 0.0018, footprint);
      float midRes = 1.0 - smoothstep(0.003, 0.009, footprint);
      float bandRes = 1.0 - smoothstep(0.006, 0.018, footprint);
      float midVar = (0.6 * sin(r * 6.2831853 / 0.0086) + 0.4 * sin(r * 6.2831853 / 0.0135)) * midRes;
      float macroVar = (0.55 * sin(r * 6.2831853 / 0.021) + 0.45 * sin(r * 6.2831853 / 0.034)) * bandRes;
      float grooves = sin(r * 6.2831853 / 0.0042) * resolved + 0.5 * sin(r * 6.2831853 / 0.0021) * fineRes + 0.65 * midVar + 0.55 * macroVar;
      float gap = 2.0;
      for(int i=0;i<${bands.length};i++) gap=min(gap,abs(r-bands[i]));
      float band = 1.0 - smoothstep(0.0, 0.0052 + footprint, gap);
      band *= min(1.0, 0.0052 / footprint);
      float playZone = smoothstep(0.622, 0.632, r) * (1.0 - smoothstep(1.515, 1.526, r));
      roughnessFactor += 0.115 * grooves * playZone * (1.0 - band);
      roughnessFactor -= 0.11 * band;
      // Dead wax near the center label is glossy pressed PVC.
      float deadWax = 1.0 - smoothstep(0.57, 0.62, r);
      roughnessFactor -= 0.075 * deadWax;
      diffuseColor.rgb *= 1.0 + 0.16 * grooves * playZone * (1.0 - band);
      diffuseColor.rgb *= 1.0 - 0.28 * band;
      `,
        );
  };
  return material;
}
