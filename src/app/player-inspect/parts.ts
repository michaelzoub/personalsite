import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createMicroSurfaces, MicroSurfacePack } from "../player/materials";
import { vinylMaterial, vinylRadius } from "../player/vinyl";
import { buildTestArm } from "../player/testArm";
import {
  keyPrint,
  screenPrint,
  sleevePrint,
  portLabelPrint,
  speakerGridPrint,
} from "../player/printing";

export type PartId =
  | "vinyl"
  | "platter"
  | "tonearm"
  | "knob"
  | "buttons"
  | "chassis"
  | "cabinet"
  | "dustcover"
  | "sleeve"
  | "lamp"
  | "test-arm";

export type PartSpec = {
  id: PartId;
  name: string;
  category: string;
  description: string;
  cameraPos: [number, number, number];
  target: [number, number, number];
  materials: string[];
};

export const PART_SPECS: PartSpec[] = [
  {
    id: "vinyl",
    name: "Vinyl Record & Spindle",
    category: "Platter Assembly",
    description:
      "180g beveled rim, 512px radial anisotropy map, screen-space anti-aliased V-groove normal & roughness modulation, paper label, and turned chrome spindle.",
    cameraPos: [2.1, 1.5, 2.4],
    target: [0, 0.05, 0],
    materials: [
      "PVC Vinyl (IOR 1.54, anisotropy 0.92, clearcoat 0.28)",
      "Brushed Chrome Spindle (metalness 0.92, roughness 0.24)",
      "Uncoated Paper Label (roughness 0.78)",
    ],
  },
  {
    id: "platter",
    name: "Turned Platter & Well",
    category: "Platter Assembly",
    description:
      "Recessed dark platter-well bezel, matte black sub-platter skirt, and lathe-turned brushed aluminum/chrome outer lip.",
    cameraPos: [2.4, 1.2, 2.2],
    target: [0, 0.08, 0],
    materials: [
      "Brushed Chrome Lip (metalness 0.92, roughness 0.24, clearcoat 0.12)",
      "Matte Ink Sub-platter (roughness 0.46, EDM micro-normal)",
      "Recessed Well Bezel (metalness 0.20, roughness 0.55)",
    ],
  },
  {
    id: "tonearm",
    name: "Tonearm & Cartridge",
    category: "Pickup Assembly",
    description:
      "Gimbal bearing yoke, stepped counterweight with brushed alloy rings, tonearm tube, angled headshell, orange cartridge body, screws, and stylus.",
    cameraPos: [1.9, 1.25, 2.1],
    target: [0, 0.12, 0.2],
    materials: [
      "Matte Anodized Black Bearing (metalness 0.18, roughness 0.62)",
      "Matte Brushed Alloy Rings (metalness 0.58, roughness 0.48)",
      "Matte Orange Cartridge Polymer (roughness 0.56)",
    ],
  },
  {
    id: "knob",
    name: "Volume Knob",
    category: "Controls",
    description:
      "Recessed dark socket, two-tier lathe-turned matte ivory dial with micro-chamfered shoulders, and flush indicator dot.",
    cameraPos: [0.42, 0.36, 0.48],
    target: [0, 0.1, 0],
    materials: [
      "Matte Ivory Polymer (IOR 1.5, roughness 0.38, EDM micro-normal)",
      "Recessed Socket (metalness 0.15, roughness 0.60)",
    ],
  },
  {
    id: "buttons",
    name: "Transport Keys & OLED",
    category: "Controls",
    description:
      "Three chamfered key sockets, micro-beveled charcoal & TE-orange PBT keycaps with 1024px silkscreen glyphs, and a recessed glass OLED vinyl status screen.",
    cameraPos: [0.65, 0.62, 0.88],
    target: [0, 0.04, -0.05],
    materials: [
      "Charcoal PBT Keycaps (roughness 0.50, clearcoat 0.06)",
      "TE Orange Play Key (roughness 0.36, clearcoat 0.10)",
      "Recessed OLED Display (clearcoat 0.95, roughness 0.10, IOR 1.5)",
    ],
  },
  {
    id: "chassis",
    name: "Satin Anodized Chassis",
    category: "Enclosure",
    description:
      "Micro-beveled satin aluminum top plate with continuous UV gradient across the bevel, bead-blasted micro-normal, and lit silkscreen typography.",
    cameraPos: [3.2, 2.4, 3.8],
    target: [0, 0.05, 0],
    materials: [
      "Satin Anodized Aluminum (metalness 0.34, roughness 0.46, bead-blasted)",
      "Silkscreen Ink (MeshStandardMaterial, roughness 0.48)",
    ],
  },
  {
    id: "cabinet",
    name: "Walnut Cabinet & Speaker",
    category: "Furniture",
    description:
      "Three-bay walnut console on a matte black steel sled base, woven acoustic speaker grille, and recessed vinyl storage bay.",
    cameraPos: [9.5, 6.5, 13.5],
    target: [0, 2.2, 0],
    materials: [
      "Walnut Wood (wood_table_001 diff/normal/rough, roughness 0.74)",
      "Black Steel Sled Base (metalness 0.22, roughness 0.58)",
      "Woven Speaker Grille (procedural fabric texture, roughness 0.65)",
    ],
  },
  {
    id: "dustcover",
    name: "Acrylic Lid & Hinges",
    category: "Enclosure",
    description:
      "Upright walnut back lid with pale inner lining, hinged clear acrylic dust cover, metallic edge trim, and articulated hinge stays.",
    cameraPos: [4.2, 3.2, 5.8],
    target: [0, 1.8, 0],
    materials: [
      "Clear Acrylic Glass (opacity 0.13, roughness 0.10, metalness 0.25)",
      "Brushed Trim Edge (metalness 0.55)",
      "Matte Hinge Hardware (metalness 0.22, roughness 0.58)",
    ],
  },
  {
    id: "sleeve",
    name: "Album Back Sleeve",
    category: "Print & Media",
    description:
      "Printed 12-inch cardboard jacket with 2048px procedural paper fiber texture and typeset tracklist from resort.json.",
    cameraPos: [0, 3.6, 2.4],
    target: [0, 0, 0],
    materials: [
      "Printed Cardboard Jacket (2048px canvas texture, roughness 0.84)",
      "Spine / Edge Stock (warm terracotta matte)",
    ],
  },
  {
    id: "lamp",
    name: "Floor Lamp & Art Books",
    category: "Environment Props",
    description:
      "Pleated warm paper floor lamp with slim stem and base, paired with stacked cloth-bound art books.",
    cameraPos: [4.2, 3.2, 5.2],
    target: [0.4, 1.8, 0.4],
    materials: [
      "Pleated Paper Shade (emissive gradient procedural canvas)",
      "Cloth-Bound Book Covers (matte dyed linen, roughness 0.52)",
    ],
  },
  {
    id: "test-arm",
    name: "First-Person Viewmodel Rig",
    category: "Prototype / Rig",
    description:
      "CS2-inspired first-person upper-body and right-arm rig with rounded minimal geometry, 2-bone analytic IK, articulated 3-phalanx fingers, and holographic wireframe shader.",
    cameraPos: [0.65, 0.25, 0.72],
    target: [0.18, -0.22, -0.35],
    materials: [
      "Hologram Shader (Fresnel rim glow, 3D object-space gridlines, animated scanlines)",
      "Wireframe Contour Overlay (cyan edge lines)",
    ],
  },
];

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

export function createStudioEnvironment(renderer: T.WebGLRenderer) {
  const pmrem = new T.PMREMGenerator(renderer);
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
      new T.MeshBasicMaterial({ color, map: soft ? softboxGrad : null }),
    );
    source.position.set(x, y, z);
    source.scale.set(w, h, 1);
    source.lookAt(0, 0, 0);
    studio.add(source);
    return source.material;
  }
  const mats = [
    card(-6, 5.2, 1.2, 5.6, 7.6, new T.Color(7.6, 7.7, 7.9), true),
    card(0.5, 8.5, -1.5, 6.5, 4.2, new T.Color(2.4, 2.45, 2.55), true),
    card(5.2, 2.2, -3, 1.8, 6.5, new T.Color(3.5, 2.95, 2.45), true),
    card(4.5, 4.6, 4.2, 1.1, 5.8, new T.Color(3.1, 3.25, 3.55), true),
    card(0, -5, 0, 12, 12, new T.Color(0.22, 0.17, 0.13)),
  ];
  const env = pmrem.fromScene(studio, 0.02);
  panel.dispose();
  softboxGrad.dispose();
  mats.forEach((m) => m.dispose());
  pmrem.dispose();
  return env;
}

export function buildPartGroup(
  partId: PartId,
  micro: MicroSurfacePack,
  coverUrl?: string,
): T.Group {
  const group = new T.Group();

  const physical = (params: T.MeshPhysicalMaterialParameters) =>
    new T.MeshPhysicalMaterial(params);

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
  const ivory = physical({
    color: 0xe6e4df,
    metalness: 0.02,
    roughness: 0.38,
    ior: 1.5,
    normalMap: micro.polymerNormal,
    normalScale: new T.Vector2(0.035, 0.035),
    roughnessMap: micro.polymerRough,
    clearcoat: 0.06,
    clearcoatRoughness: 0.36,
  });
  const ink = physical({
    color: 0x1e1f22,
    metalness: 0.06,
    roughness: 0.46,
    ior: 1.5,
    normalMap: micro.polymerNormal,
    normalScale: new T.Vector2(0.04, 0.04),
    roughnessMap: micro.polymerRough,
  });
  const black = physical({
    color: 0x242427,
    metalness: 0.18,
    roughness: 0.62,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.025, 0.025),
    roughnessMap: micro.beadRough,
  });
  const trim = physical({
    color: 0x252629,
    metalness: 0.22,
    roughness: 0.58,
    normalMap: micro.beadNormal,
    normalScale: new T.Vector2(0.025, 0.025),
    roughnessMap: micro.beadRough,
  });
  const orange = physical({
    color: 0xfd4008,
    metalness: 0.0,
    roughness: 0.56,
    ior: 1.5,
    normalMap: micro.polymerNormal,
    normalScale: new T.Vector2(0.025, 0.025),
    roughnessMap: micro.polymerRough,
  });
  const charcoal = physical({
    color: 0x1c1b1e,
    metalness: 0.04,
    roughness: 0.5,
    ior: 1.5,
    normalMap: micro.polymerNormal,
    normalScale: new T.Vector2(0.035, 0.035),
    roughnessMap: micro.polymerRough,
    clearcoat: 0.06,
    clearcoatRoughness: 0.36,
  });
  const teOrange = physical({
    color: 0xff4f00,
    metalness: 0.0,
    roughness: 0.36,
    ior: 1.5,
    normalMap: micro.polymerNormal,
    normalScale: new T.Vector2(0.03, 0.03),
    roughnessMap: micro.polymerRough,
    clearcoat: 0.1,
    clearcoatRoughness: 0.28,
  });
  const socket = physical({
    color: 0x0a090b,
    metalness: 0.15,
    roughness: 0.6,
  });

  function add(
    geometry: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new T.Mesh(geometry, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = !mat.transparent;
    group.add(m);
    return m;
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
    return add(new RoundedBoxGeometry(w, h, d, 8, r), mat, x, y, z);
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
      return add(new T.LatheGeometry(pts, r > 1 ? 256 : 96), mat, x, y, z);
    }
    return add(new T.CylinderGeometry(r, r, h, r > 1 ? 256 : 96), mat, x, y, z);
  }

  function turned(mat: T.Material, x: number, y: number, z: number, profile: number[][]) {
    const pts = profile.map(([r, py]) => new T.Vector2(r, py));
    return add(
      new T.LatheGeometry(pts, profile[0][0] > 1 ? 512 : 256),
      mat,
      x,
      y,
      z,
    );
  }

  if (partId === "vinyl") {
    disc(ink, 0, 0.02, 0, 1.532, 0.036, 0.005);
    turned(
      physical({
        color: 0x08090c,
        roughness: 0.24,
        metalness: 0.0,
        ior: 1.54,
        clearcoat: 0.32,
        clearcoatRoughness: 0.14,
      }),
      0,
      -0.18,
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
    const vTop = add(
      new T.CircleGeometry(vinylRadius - 0.004, 512),
      vinylMaterial(),
      0,
      0.0442,
      0,
    );
    vTop.rotation.x = -Math.PI / 2;

    let labelMat: T.Material = orange;
    if (coverUrl) {
      const tex = new T.TextureLoader().load(coverUrl);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
      labelMat = physical({
        color: 0xe3e3e3,
        metalness: 0,
        roughness: 0.78,
        map: tex,
        normalMap: micro.polymerNormal,
        normalScale: new T.Vector2(0.02, 0.02),
      });
    }
    const label = add(new T.CircleGeometry(0.49, 256), labelMat, 0, 0.048, 0);
    label.rotation.x = -Math.PI / 2;

    turned(chrome, 0, -0.18, 0, [
      [0.034, 0.226],
      [0.034, 0.308],
      [0.032, 0.318],
      [0.025, 0.324],
      [0, 0.324],
    ]);
  } else if (partId === "platter") {
    turned(
      physical({ color: 0x111114, metalness: 0.2, roughness: 0.55 }),
      0,
      0,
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
    turned(ink, 0, 0, 0, [
      [1.55, 0],
      [1.571, 0.004],
      [1.579, 0.012],
      [1.58, 0.026],
      [1.58, 0.069],
    ]);
    turned(chrome, 0, 0, 0, [
      [1.565, 0.061],
      [1.583, 0.065],
      [1.59, 0.074],
      [1.59, 0.161],
      [1.586, 0.173],
      [1.575, 0.179],
      [0, 0.179],
    ]);
    disc(ink, 0, 0.2, 0, 1.55, 0.045, 0.006);
  } else if (partId === "tonearm") {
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

    const ox = -0.35;
    const oz = -0.55;
    // Larger circular metallic grey VTA base ring (r = 0.39) with knurled outer rim.
    turned(armMetal, ox, 0, oz, [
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
    // Fine knurled ridges around the VTA base perimeter.
    for (let k = 0; k < 48; k++) {
      const a = (k * Math.PI * 2) / 48;
      const ridge = add(
        new T.BoxGeometry(0.008, 0.056, 0.012),
        armDarkMetal,
        ox + Math.cos(a) * 0.389,
        0.048,
        oz + Math.sin(a) * 0.389,
      );
      ridge.rotation.y = -a;
    }
    // Recessed dark scale ring + upper bearing pedestal.
    disc(armDarkMetal, ox, 0.162, oz, 0.275, 0.014, 0.002);
    disc(armMetal, ox, 0.206, oz, 0.245, 0.074, 0.004);
    // Anti-skate dial offset to the right-front of the base.
    disc(armDarkMetal, ox + 0.24, 0.175, oz + 0.16, 0.072, 0.048, 0.003);
    disc(armMetal, ox + 0.24, 0.205, oz + 0.16, 0.062, 0.022, 0.002);
    // Cueing lever arm.
    disc(armDarkMetal, ox - 0.22, 0.185, oz + 0.14, 0.032, 0.068, 0.002);
    const cueBar = box(armMetal, ox - 0.28, 0.225, oz + 0.22, 0.018, 0.018, 0.18, 0.004);
    cueBar.rotation.y = 0.45;

    const axis = new T.Vector3(-0.32, 0, 1).normalize();
    function arm(mat: T.Material, t: number, r: number, h: number) {
      const part = disc(
        mat,
        ox + t * axis.x,
        0.36,
        oz + t * axis.z,
        r,
        h,
        Math.min(0.0015, r * 0.05, h * 0.15),
      );
      part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
    }
    // S-shaped tubular metallic grey tonearm (CatmullRomCurve3).
    const stylus = { x: ox - 0.69, z: oz + 2.1 };
    const sCurve = new T.CatmullRomCurve3([
      new T.Vector3(ox + 0.08 * axis.x, 0.36, oz + 0.08 * axis.z),
      new T.Vector3(ox + 0.68 * axis.x + 0.04, 0.36, oz + 0.68 * axis.z + 0.02),
      new T.Vector3(ox + 1.18 * axis.x + 0.16, 0.36, oz + 1.18 * axis.z + 0.06),
      new T.Vector3(ox + 1.56 * axis.x + 0.12, 0.36, oz + 1.56 * axis.z + 0.04),
      new T.Vector3(stylus.x + 0.12, 0.36, stylus.z - 0.22),
    ]);
    add(new T.TubeGeometry(sCurve, 72, 0.036, 24, false), armMetal, 0, 0, 0);

    // Rear stub & stepped metallic grey counterweight with dark tracking-force dial.
    arm(armMetal, -0.18, 0.036, 0.36);
    arm(armMetal, -0.38, 0.138, 0.24);
    arm(armDarkMetal, -0.46, 0.141, 0.022);
    arm(black, -0.258, 0.145, 0.044);
    arm(armMetal, 0.14, 0.054, 0.09);

    // Metallic grey gimbal bearing yoke & pivot screws.
    const axle = disc(chrome, ox, 0.36, oz, 0.046, 0.43, 0.0018);
    axle.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      new T.Vector3(axis.z, 0, -axis.x),
    );
    for (const sign of [-1, 1]) {
      const x = ox + sign * 0.165 * axis.z,
        z = oz - sign * 0.165 * axis.x;
      box(armMetal, x, 0.33, z, 0.066, 0.24, 0.195, 0.008).rotation.y =
        -Math.atan(0.32);
    }
    box(armDarkMetal, ox, 0.36, oz, 0.22, 0.155, 0.235, 0.009).rotation.y =
      -Math.atan(0.32);
    disc(armMetal, ox, 0.442, oz, 0.068, 0.018, 0.002);
    disc(chrome, ox, 0.453, oz, 0.032, 0.008, 0.001);

    // Bayonet SME locking collar at headshell joint.
    const collarPos = sCurve.getPoint(0.96);
    const collarTan = sCurve.getTangent(0.96);
    const collar = disc(chrome, collarPos.x, 0.36, collarPos.z, 0.052, 0.095, 0.002);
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
    // Dark anodized Technics-style headshell, cartridge & metallic finger lift.
    shell(black, 0, 0.36, -0.074, 0.158, 0.058, 0.33, 0.005);
    shell(armDarkMetal, 0, 0.299, -0.045, 0.123, 0.067, 0.18, 0.004);
    shell(orange, 0, 0.271, -0.014, 0.126, 0.029, 0.119, 0.003);
    shell(armMetal, 0.122, 0.368, -0.11, 0.135, 0.014, 0.036, 0.003);
    shell(armMetal, 0.192, 0.386, -0.11, 0.036, 0.046, 0.038, 0.004);
    for (const x of [-0.044, 0.044]) {
      const [px, pz] = shellPoint(x, -0.082);
      disc(chrome, px, 0.391, pz, 0.014, 0.006);
      shell(black, x, 0.395, -0.082, 0.02, 0.003, 0.004, 0.001);
    }
    disc(chrome, stylus.x, 0.241, stylus.z, 0.008, 0.034);
  } else if (partId === "knob") {
    disc(socket, 0, 0.004, 0, 0.154, 0.008, 0.0012);
    // Low-profile machined brushed-alloy rotary encoder.
    turned(alloy, 0, 0, 0, [
      [0.145, 0],
      [0.146, 0.004],
      [0.146, 0.106],
      [0.138, 0.118],
      [0, 0.118],
    ]);
    disc(charcoal, 0.067, 0.12, -0.067, 0.009, 0.004, 0.0006);
  } else if (partId === "buttons") {
    const xs = [-0.26, 0, 0.26];
    const symbols = ["previous", "play", "next"];
    xs.forEach((x, i) => {
      disc(socket, x, 0.004, 0.08, 0.116, 0.012, 0.002);
      disc(charcoal, x, 0.018, 0.08, 0.108, 0.032, 0.004);
      const map = surface(512, 512, keyPrint(symbols[i]));
      map.anisotropy = 16;
      const mark = add(
        new T.PlaneGeometry(0.154, 0.154),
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
        0.035,
        0.08,
      );
      mark.rotation.x = -Math.PI / 2;
    });
    const screenTex = surface(2048, 384, (c) =>
      screenPrint(c, {
        track: 4,
        levels: [0.88, 0.75],
        spectrum: new Float32Array([
          .12,.24,.52,.84,.92,.57,.38,.53,.68,.54,.31,.22,.44,.51,.32,.28,
          .41,.62,.48,.29,.16,.24,.35,.23,.15,.26,.33,.19,.13,.2,.11,.04,
        ]),
        time: "01:42",
      }),
    );
    screenTex.anisotropy = 16;
    box(socket, 0, 0.003, -0.15, 0.74, 0.012, 0.132, 0.003);
    const screenFace = add(
      new T.PlaneGeometry(0.71, 0.112),
      new T.MeshPhysicalMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: new T.Color(0xffffff),
        emissiveIntensity: 0.84,
        roughness: 0.1,
        metalness: 0.0,
        clearcoat: 0.95,
        clearcoatRoughness: 0.06,
        ior: 1.5,
      }),
      0,
      0.01,
      -0.15,
    );
    screenFace.rotation.x = -Math.PI / 2;
  } else if (partId === "chassis") {
    // Low-profile damped hi-fi isolation feet with machined collars.
    for (const x of [-1.88, 1.88]) {
      for (const z of [-1.62, 1.62]) {
        disc(ink, x, -0.405, z, 0.185, 0.16, 0.008);
        disc(chrome, x, -0.285, z, 0.162, 0.052, 0.004);
        disc(ink, x, -0.215, z, 0.17, 0.09, 0.004);
      }
    }
    // Compact, low-profile standalone hi-fi plinth with recessed shadow-gap sub-chassis.
    box(ink, 0, -0.13, 0, 4.12, 0.07, 3.66, 0.012);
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
    const chassisGeo = new RoundedBoxGeometry(4.39, 0.19, 3.92, 16, 0.014);
    const { position, uv } = chassisGeo.attributes;
    for (let i = 0; i < position.count; i++) {
      const height = position.getY(i);
      uv.setXY(
        i,
        0.5 + (position.getX(i) + height * 0.6) / 4.56,
        0.5 + (height * 0.8 - position.getZ(i)) / 3.92,
      );
    }
    add(
      chassisGeo,
      physical({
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
      }),
      0,
      0,
      0,
    );
    const lettering = surface(1000, 400, (c) => {
      c.fillStyle = "#525156";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = '500 34px "Helvetica Neue", Arial, sans-serif';
      c.fillText("L E V E L", 500, 200);
    });
    const print = add(
      new T.PlaneGeometry(0.65, 0.26),
      new T.MeshStandardMaterial({
        map: lettering,
        transparent: true,
        depthWrite: false,
        roughness: 0.48,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      1.79,
      0.097,
      1.045,
    );
    print.rotation.x = -Math.PI / 2;

    // Bottom-left Teenage Engineering-style OUTPUT & POWER front-edge jacks
    // with flush-to-edge physically embossed wrap-around label blocks and orange jack collars.
    const portHoleMat = physical({ color: 0x050507, roughness: 0.9, metalness: 0 });
    const frontPorts: { x: number; label: string; bg: string; fg: string; powerPin?: boolean }[] = [
      { x: -1.82, label: "OUTPUT", bg: "#e4e3df", fg: "#1e1e21" },
      { x: -1.36, label: "POWER", bg: "#ff4f00", fg: "#fffdfa", powerPin: true },
    ];
    const tabW = 0.35;
    const tabD = 0.139;
    const tabRaise = 0.015;
    const tabFrontZ = 1.964; // flush over chassis front edge (z = 1.960), slightly proud to wrap down the side
    const tabBottomY = -0.093; // wraps down the front vertical side of the chassis (-0.095..0.095)
    const tabTopY = 0.095 + tabRaise;
    const tabTopH = tabTopY - 0.078;
    const tabTopCenterY = (tabTopY + 0.078) / 2;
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
      const collar = disc(orange, p.x, 0, tabFrontZ + 0.004, 0.054, 0.018, 0.003);
      collar.rotation.x = Math.PI / 2;
      const bore = disc(portHoleMat, p.x, 0, tabFrontZ + 0.011, 0.032, 0.012, 0.001);
      bore.rotation.x = Math.PI / 2;
      if (p.powerPin) {
        const pin = disc(chrome, p.x, 0, tabFrontZ + 0.01, 0.01, 0.014, 0.001);
        pin.rotation.x = Math.PI / 2;
      }
      const tabShadow = add(
        new T.PlaneGeometry(tabW + 0.036, tabD - 0.008),
        new T.MeshBasicMaterial({
          map: tabAoMap,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        }),
        p.x,
        0.0956,
        tabZ - 0.016,
      );
      tabShadow.rotation.x = -Math.PI / 2;
      tabShadow.castShadow = false;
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
      const tabTex = surface(512, 198, portLabelPrint(p.label, null, p.fg));
      const tabPrint = add(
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
    // Matte light-grey plug seated in the POWER jack with curving cable.
    const plugMat = physical({
      color: 0xc2c3c6,
      roughness: 0.48,
      metalness: 0.04,
      normalMap: micro.polymerNormal,
      normalScale: new T.Vector2(0.025, 0.025),
    });
    const plugBody = disc(plugMat, -1.36, 0, 2.046, 0.04, 0.15, 0.004);
    plugBody.rotation.x = Math.PI / 2;
    const plugBoot = disc(plugMat, -1.36, 0, 2.146, 0.028, 0.068, 0.003);
    plugBoot.rotation.x = Math.PI / 2;
    const powerCord = new T.CatmullRomCurve3([
      new T.Vector3(-1.36, 0, 2.165),
      new T.Vector3(-1.36, -0.035, 2.27),
      new T.Vector3(-1.38, -0.22, 2.3),
      new T.Vector3(-1.42, -0.45, 2.18),
      new T.Vector3(-1.46, -0.5, 1.75),
    ]);
    add(new T.TubeGeometry(powerCord, 40, 0.018, 12, false), plugMat, 0, 0, 0);
  } else if (partId === "cabinet") {
    const loader = new T.TextureLoader();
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
      const finish = new T.MeshStandardMaterial({
        color,
        metalness: 0,
        roughness: 0.74,
        map: albedo,
      });
      finish.normalMap = texture("nor_gl");
      finish.normalScale.setScalar(relief);
      finish.roughnessMap = texture("rough");
      return finish;
    }
    const wood = scanned("wood_table_001", 0xd8d8c8, 1, 0.24);
    const lining = new T.MeshStandardMaterial({
      color: 0xb5b0a7,
      metalness: 0.12,
      roughness: 0.58,
      map: surface(512, 512, (c) => {
        const g = c.createLinearGradient(0, 0, 474, 512);
        g.addColorStop(0, "#eeeae4");
        g.addColorStop(0.6, "#fff");
        g.addColorStop(1, "#d0c6b9");
        c.fillStyle = g;
        c.fillRect(0, 0, 512, 512);
      }),
    });
    const cx = -1.64;
    for (const x of [-3.16 + cx, 6.44 + cx]) {
      for (const z of [-1.72, 1.72]) box(trim, x, 0.44, z, 0.16, 0.86, 0.16);
      box(trim, x, 0.066, 0, 0.16, 0.13, 3.6);
    }
    box(trim, 0, 0.84, 0, 11.32, 0.14, 4.44);
    box(wood, 0, 2.36, 0, 5.28, 2.94, 4.54, 0.014);
    box(lining, 0, 3.84, 0, 5.22, 0.052, 4.51);
    box(wood, 5.83 + cx, 3.1, 0, 3.18, 4.43, 4.54, 0.02);
    const weave = surface(512, 768, (c) => {
      c.fillStyle = "#242220";
      c.fillRect(0, 0, 512, 768);
      c.fillStyle = "#413e39";
      for (let y = 0; y < 768; y += 3)
        for (let x = y % 2; x < 512; x += 3) c.fillRect(x, y, 1.6, 2);
    });
    box(ink, 5.85 + cx, 3.1, 2.27, 2.82, 4.11, 0.025);
    add(
      new T.PlaneGeometry(2.78, 4.06),
      new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, map: weave }),
      5.85 + cx,
      3.1,
      2.29,
    );
    box(wood, -2.55 + cx, 2.36, 0, 3.22, 2.94, 4.54, 0.014);
    box(wood, -2.55 + cx, 4.5, -2.19, 3.22, 1.64, 0.16, 0.014);
    for (const x of [-4.1 + cx, -1.04 + cx])
      box(wood, x, 4.5, 0, 0.11, 1.64, 4.54, 0.014);
    box(wood, -2.55 + cx, 5.27, -1.55, 3.22, 0.1, 1.42, 0.014);
  } else if (partId === "dustcover") {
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
    const lidW = 4.44;
    const lidH = 3.98;
    const lidD = 0.68;
    const lidT = 0.028;
    const lidY = lidH / 2 + 0.16;
    const lidBackZ = -0.34;
    const lidMidZ = 0;

    // Main pane + left, right, and top/front return walls (open bottom, no frame rails).
    box(glass, 0, lidY, lidBackZ, lidW, lidH, lidT, 0.012).castShadow = false;
    box(glass, -lidW / 2 + lidT / 2, lidY, lidMidZ, lidT, lidH, lidD, 0.012).castShadow = false;
    box(glass, lidW / 2 - lidT / 2, lidY, lidMidZ, lidT, lidH, lidD, 0.012).castShadow = false;
    box(glass, 0, lidY + lidH / 2 - lidT / 2, lidMidZ, lidW, lidT, lidD, 0.012).castShadow = false;

    // Two compact rear friction hinges mounted directly to the chassis.
    for (const x of [-1.48, 1.48]) {
      box(trim, x, 0.12, lidBackZ - 0.02, 0.24, 0.16, 0.12, 0.008);
      box(trim, x, 0.2, lidBackZ + 0.02, 0.2, 0.16, 0.07, 0.006);
      const pin = disc(chrome, x, 0.14, lidBackZ - 0.01, 0.018, 0.28, 0.002);
      pin.rotation.z = Math.PI / 2;
    }
  } else if (partId === "sleeve") {
    const artwork = surface(2048, 2048, sleevePrint);
    box(
      new T.MeshStandardMaterial({ color: 0x90451e, roughness: 0.72 }),
      0,
      0.027,
      0,
      2.9,
      0.055,
      2.9,
      0.008,
    );
    const back = add(
      new T.PlaneGeometry(2.895, 2.895),
      new T.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.84,
        map: artwork,
      }),
      0,
      0.056,
      0,
    );
    back.rotation.x = -Math.PI / 2;
  } else if (partId === "lamp") {
    disc(trim, -0.7, 0.07, -0.4, 0.79, 0.14);
    disc(trim, -0.7, 1.77, -0.4, 0.049, 3.42);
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
    add(
      shadeGeo,
      new T.MeshStandardMaterial({
        map: paper,
        emissiveMap: paper,
        emissive: new T.Color(0xffdfa8),
        emissiveIntensity: 0.72,
        roughness: 0.88,
        metalness: 0.0,
        side: T.DoubleSide,
      }),
      -0.7,
      3.81,
      -0.4,
    ).castShadow = false;

    const brass = physical({
      color: 0xc8a464,
      metalness: 0.86,
      roughness: 0.28,
      normalMap: micro.brushedNormal,
      normalScale: new T.Vector2(0.025, 0.025),
      envMapIntensity: 1.15,
    });
    // Turned upper & lower binding collars + recessed inner diffuser ring.
    turned(trim, -0.7, 4.345, -0.4, [
      [0.372, 0],
      [0.415, 0],
      [0.418, 0.022],
      [0.41, 0.042],
      [0.376, 0.042],
      [0.372, 0.016],
    ]);
    const botRim = add(
      new T.TorusGeometry(1.43, 0.012, 12, 128),
      trim,
      -0.7,
      3.24,
      -0.4,
    );
    botRim.rotation.x = Math.PI / 2;
    // Proper E26 brass lamp socket seated on top of the stem + frosted globe bulb.
    turned(brass, -0.7, 3.42, -0.4, [
      [0.052, 0],
      [0.072, 0.025],
      [0.072, 0.135],
      [0.064, 0.155],
      [0.056, 0.155],
    ]);
    // Curved 3-arm brass spider fitter rising from collar to finial.
    for (let k = 0; k < 3; k++) {
      const ang = (k * Math.PI * 2) / 3;
      const c = Math.cos(ang),
        s = Math.sin(ang);
      const armCurve = new T.CatmullRomCurve3([
        new T.Vector3(-0.7 + c * 0.382, 4.365, -0.4 + s * 0.382),
        new T.Vector3(-0.7 + c * 0.24, 4.35, -0.4 + s * 0.24),
        new T.Vector3(-0.7 + c * 0.08, 4.385, -0.4 + s * 0.08),
        new T.Vector3(-0.7, 4.395, -0.4),
      ]);
      add(new T.TubeGeometry(armCurve, 20, 0.0085, 10, false), brass, 0, 0, 0);
    }
    // Turned brass finial cap.
    turned(brass, -0.7, 4.37, -0.4, [
      [0.048, 0],
      [0.048, 0.026],
      [0.032, 0.038],
      [0.036, 0.055],
      [0.024, 0.078],
      [0, 0.085],
    ]);
    add(
      new T.SphereGeometry(0.155, 36, 28),
      new T.MeshStandardMaterial({
        color: 0xfff6e5,
        emissive: new T.Color(0xffd28a),
        emissiveIntensity: 1.4,
        roughness: 0.32,
      }),
      -0.7,
      3.7,
      -0.4,
    ).castShadow = false;

    const pages = new T.MeshStandardMaterial({ color: 0xe1d6b9, roughness: 0.7 });
    let stackHeight = 0;
    for (const [color, width, depth, height, angle] of [
      [0x4d221a, 2.23, 2.84, 0.34, 0.14],
      [0xcfaa74, 2.13, 2.67, 0.21, 0.08],
      [0x33332c, 1.92, 2.47, 0.28, -0.07],
    ]) {
      const cover = new T.MeshStandardMaterial({ color, roughness: 0.65 });
      const book = new T.Group();
      for (const part of [
        new T.Mesh(
          new RoundedBoxGeometry(
            width - 0.055,
            height - 0.046,
            depth - 0.09,
            4,
            0.01,
          ),
          pages,
        ),
      ]) {
        part.position.set(0, height / 2, 0);
        book.add(part);
      }
      const b1 = new T.Mesh(
        new RoundedBoxGeometry(width, 0.024, depth, 4, 0.006),
        cover,
      );
      b1.position.set(0, 0.012, 0);
      const b2 = new T.Mesh(
        new RoundedBoxGeometry(width, 0.024, depth, 4, 0.006),
        cover,
      );
      b2.position.set(0, height - 0.012, 0);
      const spine = new T.Mesh(
        new RoundedBoxGeometry(0.05, height, depth, 4, 0.01),
        cover,
      );
      spine.position.set(-width / 2 + 0.02, height / 2, 0);
      book.add(b1, b2, spine);
      book.position.set(1.4, stackHeight, 0.9);
      book.rotation.y = angle;
      group.add(book);
      stackHeight += height;
    }
  } else if (partId === "test-arm") {
    const rig = buildTestArm();
    const idleTarget = new T.Vector3(
      rig.config.offsetX,
      rig.config.offsetY,
      rig.config.offsetZ,
    );
    rig.setPose("idle");
    group.add(rig.group);
    group.userData.update = (t: number) => {
      rig.solveViewmodel(
        {
          position: idleTarget,
          press: 0,
          pinch: 0,
          interactionWeight: 0,
        },
        t,
        0.016,
      );
    };
  }

  return group;
}
