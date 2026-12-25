import * as T from "three";
import type { PlayerFrame } from "../player/scene";
import { sampleTimeLighting } from "../player/timeOfDay";

export type StyleId =
  | "studio"
  | "alien"
  | "manifold"
  | "sable"
  | "control"
  | "viewfinder"
  | "lastnight";

export const STYLE_PRESETS: {
  id: StyleId;
  name: string;
  subtitle: string;
}[] = [
  {
    id: "studio",
    name: "Studio",
    subtitle: "Original PBR · warm daylight & walnut",
  },
  {
    id: "alien",
    name: "Alien: Isolation",
    subtitle: "Analog cinema · CRT scanlines, grain & subdued speculars",
  },
  {
    id: "manifold",
    name: "Manifold Garden",
    subtitle: "Architectural diffuse · crisp geometric edge rendering",
  },
  {
    id: "sable",
    name: "Sable",
    subtitle: "Illustrated cel-shading · stepped lighting, ink outlines & paper",
  },
  {
    id: "control",
    name: "Control",
    subtitle: "Brutalist cinema · dramatic shadows, high-contrast filmic grade",
  },
  {
    id: "viewfinder",
    name: "Viewfinder",
    subtitle: "Analog photography · soft halation, tilt-shift & film curve",
  },
  {
    id: "lastnight",
    name: "The Last Night",
    subtitle: "Cinematic pixel-art · Bayer dithering, pixel grid & selective bloom",
  },
];

export type StyleParams = {
  exposure: number;
  envIntensity: number;
  keyLight: number;
  ambientLight: number;
  vignette: number;
  grain: number;
  scanlines: number;
  chromatic: number;
  curvature: number;
  edgeStrength: number;
  celBands: number;
  celMix: number;
  contrast: number;
  bloomStrength: number;
  tiltShift: number;
  pixelScale: number;
  ditherStrength: number;
  volumetricDensity: number;
  volumetricIntensity: number;
};

export const DEFAULT_STYLE_PARAMS: Record<Exclude<StyleId, "studio">, Partial<StyleParams>> = {
  alien: {
    exposure: 1.12,
    envIntensity: 0.96,
    keyLight: 0.92,
    ambientLight: 1.45,
    scanlines: 0.1,
    chromatic: 0.0004,
    curvature: 0.048,
    grain: 0.08,
    vignette: 0,
  },
  manifold: {
    exposure: 1.1,
    envIntensity: 0.72,
    keyLight: 0.88,
    ambientLight: 1.65,
    edgeStrength: 0.55,
  },
  sable: {
    exposure: 1.08,
    envIntensity: 0.52,
    keyLight: 1.18,
    ambientLight: 1.35,
    celBands: 5.0,
    celMix: 0.52,
    edgeStrength: 0.65,
    grain: 0.022,
  },
  control: {
    exposure: 1.06,
    envIntensity: 0.46,
    keyLight: 1.38,
    ambientLight: 0.52,
    contrast: 0.45,
    grain: 0.026,
    vignette: 0.55,
  },
  viewfinder: {
    exposure: 1.12,
    envIntensity: 0.96,
    keyLight: 0.92,
    ambientLight: 1.45,
    bloomStrength: 0.38,
    tiltShift: 0.38,
    grain: 0.022,
    vignette: 0.38,
  },
  lastnight: {
    exposure: 1.05,
    envIntensity: 0.78,
    keyLight: 1.18,
    ambientLight: 0.72,
    pixelScale: 1.0,
    ditherStrength: 0.065,
    bloomStrength: 0.55,
    vignette: 0.42,
  },
};

type LightSnapshot = {
  light: T.Light;
  color: T.Color;
  groundColor?: T.Color;
  position: T.Vector3;
  intensity: number;
  visible: boolean;
};

const POST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  uniform int uStyle;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uScanlines;
  uniform float uChromatic;
  uniform float uCurvature;
  uniform float uEdgeStrength;
  uniform float uCelBands;
  uniform float uCelMix;
  uniform float uContrast;
  uniform float uBloomStrength;
  uniform float uTiltShift;
  uniform float uPixelScale;
  uniform vec2 uPixelRes;
  uniform float uDitherStrength;
  uniform vec2 uSunScreen;
  uniform vec2 uLampScreen;
  uniform vec3 uScatterColor;
  uniform vec3 uLampColor;
  uniform float uLampStrength;
  uniform float uVolDensity;
  uniform float uVolIntensity;
  varying vec2 vUv;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float bayer4(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int idx = y * 4 + x;
    if (idx == 0) return 0.0 / 16.0;
    if (idx == 1) return 8.0 / 16.0;
    if (idx == 2) return 2.0 / 16.0;
    if (idx == 3) return 10.0 / 16.0;
    if (idx == 4) return 12.0 / 16.0;
    if (idx == 5) return 4.0 / 16.0;
    if (idx == 6) return 14.0 / 16.0;
    if (idx == 7) return 6.0 / 16.0;
    if (idx == 8) return 3.0 / 16.0;
    if (idx == 9) return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  float sobelEdge(vec2 uv, vec2 px) {
    vec3 tl = texture2D(tDiffuse, uv + vec2(-px.x, -px.y)).rgb;
    vec3 tc = texture2D(tDiffuse, uv + vec2( 0.0,  -px.y)).rgb;
    vec3 tr = texture2D(tDiffuse, uv + vec2( px.x, -px.y)).rgb;
    vec3 ml = texture2D(tDiffuse, uv + vec2(-px.x,  0.0 )).rgb;
    vec3 mr = texture2D(tDiffuse, uv + vec2( px.x,  0.0 )).rgb;
    vec3 bl = texture2D(tDiffuse, uv + vec2(-px.x,  px.y)).rgb;
    vec3 bc = texture2D(tDiffuse, uv + vec2( 0.0,   px.y)).rgb;
    vec3 br = texture2D(tDiffuse, uv + vec2( px.x,  px.y)).rgb;
    vec3 gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
    vec3 gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
    return length(gx) + length(gy);
  }

  void main() {
    vec2 px = 1.0 / max(uResolution, vec2(1.0));
    vec2 centered = vUv - 0.5;
    float dist = length(centered);
    vec4 src = texture2D(tDiffuse, vUv);
    vec3 col = src.rgb;

    if (uStyle == 1) {
      // ALIEN: ISOLATION — analog CRT lens micro-curvature, subtle chromatic aberration, scanlines & film grain
      vec2 crtUv = vUv + centered * (dist * dist * uCurvature);
      float ca = uChromatic * (0.35 + dist * 1.2);
      float r = texture2D(tDiffuse, crtUv + vec2(ca, 0.0)).r;
      float g = texture2D(tDiffuse, crtUv).g;
      float b = texture2D(tDiffuse, crtUv - vec2(ca, 0.0)).b;
      col = vec3(r, g, b);

      // Fine CRT horizontal scanlines
      float scan = (1.0 - uScanlines) + uScanlines * sin(crtUv.y * uResolution.y * 1.5);
      col *= scan;

      // Subtle analog film grain & gentle lens vignette (no color wash)
      float grain = (hash12(gl_FragCoord.xy) - 0.5) * uGrain;
      col += grain;
      col *= mix(1.0, smoothstep(1.22, 0.42, dist), uVignette);
    } else if (uStyle == 2) {
      // MANIFOLD GARDEN — clean architectural edge rendering & bright diffuse lift
      float edge = sobelEdge(vUv, px * 1.0);
      float ink = smoothstep(0.24, 0.52, edge);
      vec3 edgeColor = vec3(0.14, 0.16, 0.2);
      col = mix(col, edgeColor, ink * uEdgeStrength);
      // Slight shadow lift for clean architectural clarity
      col = pow(max(col, vec3(0.0)), vec3(0.94));
    } else if (uStyle == 3) {
      // SABLE — cel-shaded luminance quantization + delicate illustrated ink outlines + paper texture
      float lum = max(luma(col), 0.0001);
      float bands = max(2.0, uCelBands);
      float stepped = floor(lum * bands + 0.35) / bands;
      float celLum = mix(lum, stepped, uCelMix);
      col *= celLum / lum;

      // Delicate illustrated ink outlines
      float edge = sobelEdge(vUv, px * 1.05);
      float ink = smoothstep(0.22, 0.48, edge);
      vec3 inkCol = vec3(0.15, 0.13, 0.12);
      col = mix(col, inkCol, ink * uEdgeStrength);

      // Subtle warm paper-fiber grain
      float fiber = (hash12(floor(gl_FragCoord.xy * 0.5)) - 0.5) * uGrain;
      col += vec3(fiber);
    } else if (uStyle == 4) {
      // CONTROL — dramatic brutalist cinema: crisp high-contrast filmic curve, deep shadows & 35mm grain
      vec3 contrast = smoothstep(vec3(0.015), vec3(0.985), col);
      col = mix(col, contrast, uContrast);
      // Fine 35mm film grain & dramatic architectural vignette
      col += (hash12(gl_FragCoord.xy) - 0.5) * uGrain;
      col *= mix(1.0, smoothstep(1.06, 0.34, dist), uVignette);
    } else if (uStyle == 5) {
      // VIEWFINDER — surreal analog photography: soft optical halation, tilt-shift & creamy film curve
      vec3 blur = (
        texture2D(tDiffuse, vUv + vec2(-px.x * 2.5, -px.y * 2.5)).rgb +
        texture2D(tDiffuse, vUv + vec2( px.x * 2.5, -px.y * 2.5)).rgb +
        texture2D(tDiffuse, vUv + vec2(-px.x * 2.5,  px.y * 2.5)).rgb +
        texture2D(tDiffuse, vUv + vec2( px.x * 2.5,  px.y * 2.5)).rgb
      ) * 0.25;
      float tilt = smoothstep(0.22, 0.52, abs(vUv.y - 0.5));
      col = mix(col, blur, tilt * uTiltShift);

      // Soft optical halation around bright highlights
      vec3 bright = max(blur - vec3(0.72), vec3(0.0));
      col += bright * vec3(1.08, 0.96, 0.88) * uBloomStrength;

      // Gentle lifted-black photographic film curve + fine grain
      col = mix(vec3(0.025, 0.028, 0.035), vec3(1.01, 0.99, 0.96), col);
      col += (hash12(gl_FragCoord.xy) - 0.5) * uGrain;
      col *= mix(1.0, smoothstep(1.16, 0.42, dist), uVignette);
    } else if (uStyle == 6) {
      // THE LAST NIGHT — genuine low-res framebuffer rendered with NearestFilter upscaling:
      // crisp pixelated silhouettes + 4x4 Bayer ordered dithering + quantized shading + selective highlight bloom
      vec2 cell = floor(vUv * uPixelRes);
      vec3 pCol = texture2D(tDiffuse, vUv).rgb;

      // Subtle 4x4 Bayer ordered dithering + quantized tonal shading (preserving original colors)
      float d = (bayer4(cell) - 0.5) * uDitherStrength;
      float levels = 18.0;
      pCol = floor(clamp(pCol + d, 0.0, 1.0) * levels + 0.5) / levels;

      // Selective subtle bloom on specular/lamp highlights
      vec2 texel = 1.0 / max(uPixelRes, vec2(1.0));
      vec3 bloom = (
        texture2D(tDiffuse, vUv + vec2(-texel.x, -texel.y)).rgb +
        texture2D(tDiffuse, vUv + vec2( texel.x, -texel.y)).rgb +
        texture2D(tDiffuse, vUv + vec2(-texel.x,  texel.y)).rgb +
        texture2D(tDiffuse, vUv + vec2( texel.x,  texel.y)).rgb
      ) * 0.25;
      bloom = max(bloom - vec3(0.76), vec3(0.0));
      col = pCol + bloom * uBloomStrength;

      // Gentle cinematic vignette
      col *= mix(1.0, smoothstep(1.18, 0.4, dist), uVignette);
    }

    // Subtle localized volumetric light scattering (crepuscular shafts + warm lamp halo)
    if (uVolIntensity > 0.001 && uVolDensity > 0.001) {
      vec2 delta = (vUv - uSunScreen) * (uVolDensity * 0.42 / 14.0);
      vec2 sampleUv = vUv;
      float illumDecay = 1.0;
      vec3 shaft = vec3(0.0);
      for (int i = 0; i < 14; i++) {
        sampleUv -= delta;
        vec3 s = texture2D(tDiffuse, clamp(sampleUv, vec2(0.001), vec2(0.999))).rgb;
        float bright = smoothstep(0.45, 0.98, luma(s));
        shaft += s * bright * illumDecay;
        illumDecay *= 0.89;
      }
      shaft /= 14.0;
      // Localize scattering near the incoming light direction (no uniform screen wash)
      float sunDist = length((vUv - uSunScreen) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0));
      float sunFalloff = smoothstep(1.45, 0.05, sunDist);
      col += shaft * uScatterColor * sunFalloff * uVolIntensity * 0.65;

      // Delicate localized atmospheric halo around the interior floor lamp
      float lampDist = length((vUv - uLampScreen) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0));
      float lampHalo = exp(-lampDist * lampDist * 14.0) * uLampStrength;
      col += uLampColor * lampHalo * uVolIntensity * uVolDensity * 0.28;
    }

    gl_FragColor = vec4(col, src.a);
  }
`;

export function createStyleController(frame: PlayerFrame) {
  const { scene, renderer } = frame;

  // Snapshot original lighting & renderer settings only (materials & geometry are immutable)
  const lights: LightSnapshot[] = [];
  scene.traverse((obj) => {
    if (obj instanceof T.Light) {
      lights.push({
        light: obj,
        color: obj.color.clone(),
        groundColor:
          obj instanceof T.HemisphereLight ? obj.groundColor.clone() : undefined,
        position: obj.position.clone(),
        intensity: obj.intensity,
        visible: obj.visible,
      });
    }
  });

  // Subtle distant starfield visible only at night (does not alter turntable geometry)
  const starCount = 120;
  const starPos = new Float32Array(starCount * 3);
  let seed = 7331;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (rand() - 0.5) * 32;
    starPos[i * 3 + 1] = 8.5 + rand() * 14;
    starPos[i * 3 + 2] = -3.65;
  }
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute("position", new T.BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({
    color: 0xdce8ff,
    size: 0.08,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new T.Points(starGeo, starMat);
  stars.visible = false;
  scene.add(stars);

  const origEnvIntensity = scene.environmentIntensity;
  const origToneMapping = renderer.toneMapping;
  const origExposure = renderer.toneMappingExposure;

  // Offscreen post-processing pipeline
  const postScene = new T.Scene();
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new T.ShaderMaterial({
    vertexShader: POST_VERT,
    fragmentShader: POST_FRAG,
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new T.Vector2(1, 1) },
      uStyle: { value: 0 },
      uVignette: { value: 0.35 },
      uGrain: { value: 0.024 },
      uScanlines: { value: 0.022 },
      uChromatic: { value: 0.0009 },
      uCurvature: { value: 0.022 },
      uEdgeStrength: { value: 0.55 },
      uCelBands: { value: 5.0 },
      uCelMix: { value: 0.52 },
      uContrast: { value: 0.45 },
      uBloomStrength: { value: 0.38 },
      uTiltShift: { value: 0.38 },
      uPixelScale: { value: 1.0 },
      uPixelRes: { value: new T.Vector2(480, 270) },
      uDitherStrength: { value: 0.065 },
      uSunScreen: { value: new T.Vector2(0.15, 0.88) },
      uLampScreen: { value: new T.Vector2(0.88, 0.65) },
      uScatterColor: { value: new T.Color(0xfff0d8) },
      uLampColor: { value: new T.Color(0xffae56) },
      uLampStrength: { value: 0.5 },
      uVolDensity: { value: 0.38 },
      uVolIntensity: { value: 0.32 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const postQuad = new T.Mesh(new T.PlaneGeometry(2, 2), postMat);
  postScene.add(postQuad);
  let rt: T.WebGLRenderTarget | null = null;

  const tmpVec = new T.Vector3();
  const lampWorldPos = new T.Vector3(8.96, 3.62, -1.03);
  let volDensity = 0.38;
  let volIntensity = 0.32;

  function updateVolumetricUniforms(c: T.Camera) {
    const u = postMat.uniforms;
    u.uVolDensity.value = volDensity;
    u.uVolIntensity.value = volIntensity;

    // Project incoming window/sun light direction into screen space
    const sunLight = lights.find((l) => l.light instanceof T.DirectionalLight)?.light;
    if (sunLight) {
      tmpVec.copy(sunLight.position).project(c);
      u.uSunScreen.value.set(
        T.MathUtils.clamp(tmpVec.x * 0.5 + 0.5, -0.35, 1.35),
        T.MathUtils.clamp(tmpVec.y * 0.5 + 0.5, -0.35, 1.35),
      );
      u.uScatterColor.value.copy(sunLight.color);
    }

    // Project interior floor lamp into screen space
    tmpVec.copy(lampWorldPos).project(c);
    u.uLampScreen.value.set(tmpVec.x * 0.5 + 0.5, tmpVec.y * 0.5 + 0.5);
    const lampLight = lights.find((l) => l.light instanceof T.PointLight)?.light;
    if (lampLight) {
      u.uLampColor.value.copy(lampLight.color);
      u.uLampStrength.value = T.MathUtils.clamp(lampLight.intensity / 24, 0, 1.2);
    }
  }

  let rtNearest = false;

  function renderWithPost(styleIndex: number) {
    postMat.uniforms.uStyle.value = styleIndex;
    frame.setRenderOverride?.((r, s, c) => {
      const size = new T.Vector2();
      r.getDrawingBufferSize(size);
      const fullW = Math.max(1, Math.floor(size.x));
      const fullH = Math.max(1, Math.floor(size.y));

      const isPixelArt = styleIndex === 6;
      let targetW = fullW;
      let targetH = fullH;
      if (isPixelArt) {
        const density = Math.max(0.35, postMat.uniforms.uPixelScale.value);
        targetH = Math.max(108, Math.min(fullH, Math.round(270 * density)));
        targetW = Math.max(108, Math.round(targetH * (fullW / fullH)));
      }

      if (
        !rt ||
        rt.width !== targetW ||
        rt.height !== targetH ||
        rtNearest !== isPixelArt
      ) {
        rt?.dispose();
        const filter = isPixelArt ? T.NearestFilter : T.LinearFilter;
        rt = new T.WebGLRenderTarget(targetW, targetH, {
          minFilter: filter,
          magFilter: filter,
          format: T.RGBAFormat,
        });
        rtNearest = isPixelArt;
      }
      updateVolumetricUniforms(c);
      postMat.uniforms.tDiffuse.value = rt.texture;
      postMat.uniforms.uResolution.value.set(fullW, fullH);
      postMat.uniforms.uPixelRes.value.set(targetW, targetH);
      r.setRenderTarget(rt);
      r.render(s, c);
      r.setRenderTarget(null);
      r.render(postScene, postCam);
    });
  }

  let currentId: StyleId = "studio";
  let currentOverrides: Partial<StyleParams> | undefined;
  let currentHour: number | null = null;

  function restoreStudio() {
    for (const l of lights) {
      l.light.color.copy(l.color);
      if (l.light instanceof T.HemisphereLight && l.groundColor) {
        l.light.groundColor.copy(l.groundColor);
      }
      l.light.position.copy(l.position);
      l.light.intensity = l.intensity;
      l.light.visible = l.visible;
    }
    stars.visible = false;
    starMat.opacity = 0;
    scene.environmentIntensity = origEnvIntensity;
    renderer.toneMapping = origToneMapping;
    renderer.toneMappingExposure = origExposure;
    renderer.shadowMap.needsUpdate = true;
    frame.setRenderOverride?.(null);
  }

  function applyLightingForTime(
    keyMult: number,
    ambMult: number,
    baseEnv: number,
  ) {
    if (currentHour === null) return false;
    const tod = sampleTimeLighting(currentHour);
    scene.environmentIntensity = baseEnv * tod.envMultiplier;
    for (const l of lights) {
      if (l.light instanceof T.DirectionalLight) {
        l.light.position.set(...tod.sunPos);
        l.light.color.copy(tod.sunColor);
        l.light.intensity = tod.sunIntensity * keyMult;
      } else if (l.light instanceof T.HemisphereLight) {
        l.light.color.copy(tod.hemiSky);
        l.light.groundColor.copy(tod.hemiGround);
        l.light.intensity = tod.hemiIntensity * ambMult;
      } else if (l.light instanceof T.PointLight) {
        l.light.color.copy(tod.lampColor);
        l.light.intensity = tod.lampIntensity;
      } else if (l.light instanceof T.SpotLight) {
        l.light.color.copy(tod.sunColor);
        l.light.intensity = tod.daylightIntensity;
      } else if (l.light instanceof T.RectAreaLight) {
        l.light.color.copy(tod.sunColor);
        l.light.intensity = tod.softboxIntensity;
      }
    }
    const showStars = tod.nightFactor > 0.25;
    stars.visible = showStars;
    starMat.opacity = showStars ? (tod.nightFactor - 0.25) * 0.55 : 0;
    return true;
  }

  function apply(id: StyleId, overrides?: Partial<StyleParams>) {
    currentId = id;
    currentOverrides = overrides;
    restoreStudio();
    if (id === "studio") {
      applyLightingForTime(1.0, 1.0, origEnvIntensity);
      renderer.shadowMap.needsUpdate = true;
      if (volIntensity > 0.001 && volDensity > 0.001) renderWithPost(0);
      else frame.redraw?.();
      return;
    }

    const p: Partial<StyleParams> = {
      ...DEFAULT_STYLE_PARAMS[id],
      ...overrides,
    };
    const u = postMat.uniforms;
    u.uVignette.value = p.vignette ?? 0.35;
    u.uGrain.value = p.grain ?? 0.024;
    u.uScanlines.value = p.scanlines ?? 0.022;
    u.uChromatic.value = p.chromatic ?? 0.0009;
    u.uCurvature.value = p.curvature ?? 0.022;
    u.uEdgeStrength.value = p.edgeStrength ?? 0.55;
    u.uCelBands.value = p.celBands ?? 5.0;
    u.uCelMix.value = p.celMix ?? 0.52;
    u.uContrast.value = p.contrast ?? 0.45;
    u.uBloomStrength.value = p.bloomStrength ?? 0.38;
    u.uTiltShift.value = p.tiltShift ?? 0.38;
    u.uPixelScale.value = p.pixelScale ?? 1.0;
    u.uDitherStrength.value = p.ditherStrength ?? 0.065;

    scene.environmentIntensity = p.envIntensity ?? origEnvIntensity;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = p.exposure ?? origExposure;

    const keyMult = p.keyLight ?? 1.0;
    const ambMult = p.ambientLight ?? 1.0;
    const baseEnv = p.envIntensity ?? origEnvIntensity;

    const hasTod = applyLightingForTime(keyMult, ambMult, baseEnv);

    if (id === "alien") {
      if (!hasTod) {
        for (const l of lights) {
          if (l.light instanceof T.DirectionalLight) {
            l.light.color.setHex(0xf2f7f3);
            l.light.intensity = l.intensity * keyMult;
          } else if (l.light instanceof T.HemisphereLight) {
            l.light.color.setHex(0xe2ebe8);
            l.light.intensity = l.intensity * ambMult;
          }
        }
      }
      renderer.shadowMap.needsUpdate = true;
      renderWithPost(1);
    } else if (id === "manifold") {
      if (!hasTod) {
        for (const l of lights) {
          if (l.light instanceof T.HemisphereLight) {
            l.light.color.setHex(0xffffff);
            l.light.intensity = l.intensity * ambMult;
          } else if (l.light instanceof T.DirectionalLight) {
            l.light.color.setHex(0xffffff);
            l.light.intensity = l.intensity * keyMult;
          }
        }
      }
      renderer.shadowMap.needsUpdate = true;
      renderWithPost(2);
    } else if (id === "sable") {
      if (!hasTod) {
        for (const l of lights) {
          if (l.light instanceof T.DirectionalLight) {
            l.light.color.setHex(0xfff6e5);
            l.light.intensity = l.intensity * keyMult;
          } else if (l.light instanceof T.HemisphereLight) {
            l.light.intensity = l.intensity * ambMult;
          }
        }
      }
      renderer.shadowMap.needsUpdate = true;
      renderWithPost(3);
    } else if (id === "control") {
      if (!hasTod) {
        for (const l of lights) {
          if (l.light instanceof T.DirectionalLight) {
            l.light.color.setHex(0xf2f4f8);
            l.light.intensity = l.intensity * keyMult;
          } else if (l.light instanceof T.HemisphereLight) {
            l.light.intensity = l.intensity * ambMult;
          } else if (l.light instanceof T.PointLight) {
            l.light.intensity = l.intensity * 0.85;
          }
        }
      }
      renderer.shadowMap.needsUpdate = true;
      renderWithPost(4);
    } else if (id === "viewfinder") {
      if (!hasTod) {
        for (const l of lights) {
          if (l.light instanceof T.HemisphereLight) {
            l.light.intensity = l.intensity * ambMult;
          } else if (l.light instanceof T.DirectionalLight) {
            l.light.color.setHex(0xfff0dc);
            l.light.intensity = l.intensity * keyMult;
          }
        }
      }
      renderer.shadowMap.needsUpdate = true;
      renderWithPost(5);
    } else if (id === "lastnight") {
      if (!hasTod) {
        for (const l of lights) {
          if (l.light instanceof T.DirectionalLight) {
            l.light.intensity = l.intensity * keyMult;
          } else if (l.light instanceof T.HemisphereLight) {
            l.light.intensity = l.intensity * ambMult;
          } else if (l.light instanceof T.PointLight) {
            l.light.intensity = l.intensity * 1.25;
          }
        }
      }
      renderer.shadowMap.needsUpdate = true;
      renderWithPost(6);
    }
  }

  return {
    apply,
    setTimeOfDay(hour: number | null) {
      currentHour = hour;
      apply(currentId, currentOverrides);
    },
    setVolumetric(density: number, intensity: number) {
      volDensity = density;
      volIntensity = intensity;
      apply(currentId, currentOverrides);
    },
    dispose() {
      restoreStudio();
      scene.remove(stars);
      starGeo.dispose();
      starMat.dispose();
      rt?.dispose();
      postMat.dispose();
      postQuad.geometry.dispose();
    },
  };
}
