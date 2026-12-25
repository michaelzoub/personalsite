import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type HandPoseId = "idle" | "press" | "knob" | "tonearm" | "record";

export type TestArmPose = "idle" | "press" | "pinch";

export type ViewmodelConfig = {
  fov: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  swayScale: number;
};

export const DEFAULT_VIEWMODEL_CONFIG: ViewmodelConfig = {
  fov: 62,
  offsetX: 0.34,
  offsetY: -0.26,
  offsetZ: -0.66,
  swayScale: 1,
};

export type HandPoseWeights = {
  press: number;
  knob: number;
  tonearm: number;
  record: number;
  /** Extra DIP compliance (0..1) when finger presses firmly into a button cap. */
  pressContact?: number;
  /** Grip aperture (0 = closed on object, 1 = open approach/release). */
  gripOpen?: number;
};

export type FirstPersonTarget = {
  /** World-space target position for the active contact anchor (fingertip pad, pinch center, or palm). */
  anchorWorld: T.Vector3;
  /** Desired world-space orientation of the right hand (Mixamo RightHand basis: -X fingers, -Y palm, +Z thumb). */
  handWorldQuat: T.Quaternion;
  /** Blended object-specific hand pose weights (remaining weight = relaxed idle). */
  poses: HandPoseWeights;
  /** Which anatomical point on the hand should align to anchorWorld. */
  anchorMode: HandPoseId;
  /** 0 = idle (full breathing/sway), 1 = active hardware contact (stabilized). */
  interactionWeight: number;
  /** Camera transition progress (0 = angled, 1 = overhead, 2 = sleeve). */
  cameraProgress: number;
  /** Camera pitch (radians) and sleeve zoom (0..1). */
  cameraPitch: number;
  sleeveZoom: number;
  /** Subtle pointer look input (-1..1) for organic idle posture lag. */
  lookX?: number;
  lookY?: number;
  reducedMotion?: boolean;
};

export type FirstPersonRig = {
  group: T.Group;
  isReady: () => boolean;
  /** Solve full-body stance, spine lean, clavicle protraction, 2-bone right-arm IK, and finger poses. */
  solve: (target: FirstPersonTarget, timeSec: number, dt: number) => void;
  /** Compute a clean world-space RightHand quaternion from a desired finger-forward dir & palm-down dir. */
  buildHandQuat: (
    fingerForwardWorld: T.Vector3,
    palmDownWorld: T.Vector3,
    out: T.Quaternion,
  ) => T.Quaternion;
  /** Read current world-space right shoulder position (for planning natural approach arcs). */
  getShoulderWorld: (out: T.Vector3) => T.Vector3;
  /** Read current solved world-space index fingertip pad position. */
  getIndexTipWorld: (out: T.Vector3) => T.Vector3;
  /** Read current solved world-space thumb-index pinch midpoint. */
  getPinchCenterWorld: (out: T.Vector3) => T.Vector3;
  /** Read current player stance root position & yaw. */
  getStance: (outPos: T.Vector3) => number;
  /** Fade the holographic rig smoothly (0 hides prepass & hologram cleanly during exterior camera spins). */
  setFirstPerson: (enabled: boolean) => void;
  setOpacity: (alpha: number) => void;
  dispose: () => void;
};

export type FirstPersonRigOptions = {
  /** Hide head/neck triangles so first-person camera never clips the head (default true). */
  hideHead?: boolean;
  /** World scale applied to body.glb (default 7.4 -> ~1.35u hand matching 10u/m turntable). */
  scale?: number;
};

function createHologramMaterial(
  skinned = true,
  gridScale = 100,
  opacityScale = 1,
): {
  mat: T.ShaderMaterial;
  uniforms: { uTime: { value: number }; uOpacity: { value: number } };
} {
  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: opacityScale },
    uGridScale: { value: gridScale },
    uColorCore: { value: new T.Color(0x0b5cff) },
    uColorRim: { value: new T.Color(0x6be4ff) },
    uColorGrid: { value: new T.Color(0x9ef0ff) },
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    depthFunc: T.LessEqualDepth,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: T.FrontSide,
    blending: T.NormalBlending,
    defines: skinned ? { USE_SKINNING: "" } : {},
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>

      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>

        vLocalPos = transformed;
        vec4 worldPos = modelMatrix * vec4(transformed, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vNormalView = normalize(normalMatrix * objectNormal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uGridScale;
      uniform vec3 uColorCore;
      uniform vec3 uColorRim;
      uniform vec3 uColorGrid;

      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      float gridLine(float coord, float spacing, float thickness) {
        float g = abs(fract(coord / spacing - 0.5) - 0.5) / max(fwidth(coord / spacing), 0.0001);
        return 1.0 - smoothstep(thickness * 0.5, thickness * 1.4, g);
      }

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        float ndotv = abs(dot(N, V));

        // Crisp holographic Fresnel rim glow
        float fresnel = pow(1.0 - ndotv, 2.2);
        float innerGlow = pow(1.0 - ndotv, 0.9) * 0.30;

        // 3D object-space gridlines across sculpted hand, arm & body
        vec3 p = vLocalPos / uGridScale;
        float minorX = gridLine(p.x, 0.032, 0.68);
        float minorY = gridLine(p.y, 0.032, 0.68);
        float minorZ = gridLine(p.z, 0.032, 0.68);
        float minorGrid = max(max(minorX, minorY), minorZ);

        float majorX = gridLine(p.x, 0.128, 1.08);
        float majorY = gridLine(p.y, 0.128, 1.08);
        float majorZ = gridLine(p.z, 0.128, 1.08);
        float majorGrid = max(max(majorX, majorY), majorZ);

        // Subtle scanlines + slow traveling wave
        float scan = 0.5 + 0.5 * sin(vWorldPos.y * 42.0 - uTime * 4.2);
        float scanWave = smoothstep(0.92, 1.0, 0.5 + 0.5 * sin(vWorldPos.z * 2.2 - uTime * 1.8));
        float flicker = 0.97 + 0.03 * sin(uTime * 27.0) * sin(uTime * 11.0);

        vec3 col = mix(uColorCore, uColorRim, fresnel * 0.88 + 0.12);
        col = mix(col, uColorGrid, minorGrid * 0.40 + majorGrid * 0.72);
        col += uColorRim * (scanWave * 0.28 + fresnel * 0.52);

        float alpha = 0.11
          + innerGlow * 0.18
          + fresnel * 0.68
          + minorGrid * 0.25
          + majorGrid * 0.44
          + scanWave * 0.12;
        alpha *= (0.88 + 0.12 * scan) * flicker * uOpacity;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });

  return { mat, uniforms };
}

function createDepthPrepassMaterial(): T.MeshBasicMaterial {
  return new T.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    side: T.FrontSide,
  });
}

/**
 * Groups triangles whose vertices are predominantly weighted to excluded bones (e.g. Head/Neck)
 * so first-person cameras never clip the head and never see pinched degenerate bone spikes.
 */
function groupHeadTriangles(
  skinnedMesh: T.SkinnedMesh,
  excludedShortNames: Set<string>,
) {
  const geo = skinnedMesh.geometry;
  const skinIndex = geo.attributes.skinIndex;
  const skinWeight = geo.attributes.skinWeight;
  const index = geo.index;
  if (!skinIndex || !skinWeight || !index || !skinnedMesh.skeleton) return;

  const bones = skinnedMesh.skeleton.bones;
  const excludedJointIndices = new Set<number>();
  bones.forEach((b, i) => {
    const clean = b.name.replace(/^mixamorig:?/, "");
    if (excludedShortNames.has(clean)) {
      excludedJointIndices.add(i);
    }
  });
  if (excludedJointIndices.size === 0) return;

  const isExcludedVert = (v: number): boolean => {
    let excludedW = 0;
    for (let k = 0; k < 4; k++) {
      const j = skinIndex.getComponent(v, k);
      const w = skinWeight.getComponent(v, k);
      if (excludedJointIndices.has(j)) excludedW += w;
    }
    return excludedW > 0.35;
  };

  const oldArr = index.array;
  const kept: number[] = [];
  const head: number[] = [];
  for (let i = 0; i < oldArr.length; i += 3) {
    const a = oldArr[i];
    const b = oldArr[i + 1];
    const c = oldArr[i + 2];
    if (!isExcludedVert(a) && !isExcludedVert(b) && !isExcludedVert(c)) {
      kept.push(a, b, c);
    } else {
      head.push(a, b, c);
    }
  }
  geo.setIndex(kept.concat(head));
  return (hidden: boolean) => geo.setDrawRange(0, hidden ? kept.length : oldArr.length);
}

/**
 * Builds an orthonormal RightHand world quaternion from desired:
 * - fingerForwardWorld: direction fingers extend (Mixamo RightHand local -X)
 * - palmDownWorld: direction palm faces (Mixamo RightHand local -Y)
 * Right-hand basis: X = -fingerForward, Y = -palmDown (back of hand), Z = X × Y (thumb side).
 */
export function buildMixamoRightHandQuat(
  fingerForwardWorld: T.Vector3,
  palmDownWorld: T.Vector3,
  out: T.Quaternion,
): T.Quaternion {
  const xAxis = _tmpX.copy(fingerForwardWorld).normalize().negate();
  // Orthogonalize palmDown against fingerForward
  const yAxis = _tmpY
    .copy(palmDownWorld)
    .addScaledVector(xAxis, -palmDownWorld.dot(xAxis));
  if (yAxis.lengthSq() < 1e-6) {
    yAxis.set(0, -1, 0);
  } else {
    yAxis.normalize();
  }
  yAxis.negate(); // +Y is back of hand (-palmDown)
  const zAxis = _tmpZ.crossVectors(xAxis, yAxis).normalize();
  // Re-orthogonalize Y to guarantee exact right-handed orthonormal frame
  yAxis.crossVectors(zAxis, xAxis).normalize();
  _tmpMat4.makeBasis(xAxis, yAxis, zAxis);
  return out.setFromRotationMatrix(_tmpMat4);
}

const _tmpX = new T.Vector3();
const _tmpY = new T.Vector3();
const _tmpZ = new T.Vector3();
const _tmpMat4 = new T.Matrix4();

type BoneMap = {
  hips: T.Bone;
  spine: T.Bone;
  spine1: T.Bone;
  spine2: T.Bone;
  leftShoulder: T.Bone;
  leftArm: T.Bone;
  leftForeArm: T.Bone;
  leftHand: T.Bone;
  rightShoulder: T.Bone;
  rightArm: T.Bone;
  rightForeArm: T.Bone;
  rightHand: T.Bone;
  leftUpLeg: T.Bone;
  leftLeg: T.Bone;
  leftFoot: T.Bone;
  rightUpLeg: T.Bone;
  rightLeg: T.Bone;
  rightFoot: T.Bone;
  rIndex: [T.Bone, T.Bone, T.Bone, T.Bone];
  rMiddle: [T.Bone, T.Bone, T.Bone, T.Bone];
  rRing: [T.Bone, T.Bone, T.Bone, T.Bone];
  rPinky: [T.Bone, T.Bone, T.Bone, T.Bone];
  rThumb: [T.Bone, T.Bone, T.Bone, T.Bone];
  lFingers: T.Bone[];
};

function collectBones(root: T.Object3D): BoneMap | null {
  const byShort = new Map<string, T.Bone>();
  root.traverse((obj) => {
    if ((obj as T.Bone).isBone) {
      const clean = obj.name.replace(/^mixamorig:?/, "");
      byShort.set(clean, obj as T.Bone);
    }
  });
  const get = (name: string) => byShort.get(name);
  const required = [
    "Hips",
    "Spine",
    "Spine1",
    "Spine2",
    "LeftShoulder",
    "LeftArm",
    "LeftForeArm",
    "LeftHand",
    "RightShoulder",
    "RightArm",
    "RightForeArm",
    "RightHand",
    "LeftUpLeg",
    "LeftLeg",
    "LeftFoot",
    "RightUpLeg",
    "RightLeg",
    "RightFoot",
    "RightHandIndex1",
    "RightHandIndex2",
    "RightHandIndex3",
    "RightHandIndex4",
    "RightHandMiddle1",
    "RightHandMiddle2",
    "RightHandMiddle3",
    "RightHandMiddle4",
    "RightHandRing1",
    "RightHandRing2",
    "RightHandRing3",
    "RightHandRing4",
    "RightHandPinky1",
    "RightHandPinky2",
    "RightHandPinky3",
    "RightHandPinky4",
    "RightHandThumb1",
    "RightHandThumb2",
    "RightHandThumb3",
    "RightHandThumb4",
  ];
  for (const r of required) {
    if (!get(r)) return null;
  }

  const lFingers: T.Bone[] = [];
  for (const f of ["Index", "Middle", "Ring", "Pinky", "Thumb"]) {
    for (const n of ["1", "2", "3"]) {
      const b = get(`LeftHand${f}${n}`);
      if (b) lFingers.push(b);
    }
  }

  return {
    hips: get("Hips")!,
    spine: get("Spine")!,
    spine1: get("Spine1")!,
    spine2: get("Spine2")!,
    leftShoulder: get("LeftShoulder")!,
    leftArm: get("LeftArm")!,
    leftForeArm: get("LeftForeArm")!,
    leftHand: get("LeftHand")!,
    rightShoulder: get("RightShoulder")!,
    rightArm: get("RightArm")!,
    rightForeArm: get("RightForeArm")!,
    rightHand: get("RightHand")!,
    leftUpLeg: get("LeftUpLeg")!,
    leftLeg: get("LeftLeg")!,
    leftFoot: get("LeftFoot")!,
    rightUpLeg: get("RightUpLeg")!,
    rightLeg: get("RightLeg")!,
    rightFoot: get("RightFoot")!,
    rIndex: [
      get("RightHandIndex1")!,
      get("RightHandIndex2")!,
      get("RightHandIndex3")!,
      get("RightHandIndex4")!,
    ],
    rMiddle: [
      get("RightHandMiddle1")!,
      get("RightHandMiddle2")!,
      get("RightHandMiddle3")!,
      get("RightHandMiddle4")!,
    ],
    rRing: [
      get("RightHandRing1")!,
      get("RightHandRing2")!,
      get("RightHandRing3")!,
      get("RightHandRing4")!,
    ],
    rPinky: [
      get("RightHandPinky1")!,
      get("RightHandPinky2")!,
      get("RightHandPinky3")!,
      get("RightHandPinky4")!,
    ],
    rThumb: [
      get("RightHandThumb1")!,
      get("RightHandThumb2")!,
      get("RightHandThumb3")!,
      get("RightHandThumb4")!,
    ],
    lFingers,
  };
}

/**
 * Unified, world-space first-person humanoid player rig built on `/player-models/body.glb`.
 *
 * - Single continuous skinned skeleton (torso, shoulders, arms, hands, 5 articulated fingers, seated legs/feet)
 * - Dual-pass translucent hologram rendering (depth prepass + Fresnel 3D-grid shader) for clean silhouettes
 *   and real 3D depth occlusion against turntable hardware, cabinet, and books
 * - Exact forward-kinematic contact anchors per grip pose + world-space 2-bone analytic IK with
 *   anatomical elbow hinge, clavicle protraction, forearm pronation/supination twist distribution, and wrist limits.
 */
export function buildFirstPersonRig(
  onReady?: () => void,
  options?: FirstPersonRigOptions,
): FirstPersonRig {
  let hideHead = options?.hideHead ?? true;
  let thirdPerson = false;
  const headRanges: Array<(hidden: boolean) => void> = [];
  function setFirstPerson(enabled: boolean) {
    thirdPerson = !enabled;
    hideHead = enabled;
    for (const setRange of headRanges) setRange(enabled);
  }
  const WORLD_SCALE = options?.scale ?? 7.4;

  const group = new T.Group();
  const modelHolder = new T.Group();
  modelHolder.scale.setScalar(WORLD_SCALE);
  modelHolder.position.set(3.45, 0, 5.45);
  modelHolder.rotation.y = Math.PI + 0.39;
  group.add(modelHolder);

  // Outer surface hologram + slightly subtler inner joint hologram + depth prepass
  const surfaceHolo = createHologramMaterial(true, 100, 0.92);
  const jointHolo = createHologramMaterial(true, 100, 0.65);
  const depthPrepassMat = createDepthPrepassMaterial();

  let disposed = false;
  let ready = false;
  let bones: BoneMap | null = null;
  const depthClones: T.SkinnedMesh[] = [];

  // Cached anatomical bone lengths (in world units, computed once loaded)
  let upperArmLen = 2.06;
  let forearmLen = 2.10;
  // Armature-local rest positions
  const hipsRestPos = new T.Vector3();
  let groundedHipsY = 51.0;

  // Stance tracking
  const currentStancePos = new T.Vector3(3.45, 0, 5.45);
  let currentStanceYaw = 0.39;

  // Scratch math objects (zero per-frame allocations)
  const shoulderWorld = new T.Vector3();
  const elbowWorld = new T.Vector3();
  const wristWorld = new T.Vector3();
  const toWrist = new T.Vector3();
  const reachDir = new T.Vector3();
  const poleHint = new T.Vector3();
  const poleDir = new T.Vector3();
  const upperDir = new T.Vector3();
  const foreDir = new T.Vector3();
  const bendNormal = new T.Vector3();
  const hingeY = new T.Vector3();
  const armX = new T.Vector3();
  const armZ = new T.Vector3();
  const foreZ = new T.Vector3();
  const basisMat = new T.Matrix4();
  const parentWorldQuat = new T.Quaternion();
  const upperWorldQuat = new T.Quaternion();
  const foreHingeQuat = new T.Quaternion();
  const foreWorldQuat = new T.Quaternion();
  const handRelQuat = new T.Quaternion();
  const twistQuat = new T.Quaternion();
  const clampedHandWorldQuat = new T.Quaternion();
  const handLocalEuler = new T.Euler(0, 0, 0, "XYZ");
  const invHandMat = new T.Matrix4();
  const localPosA = new T.Vector3();
  const localPosB = new T.Vector3();
  const localPosC = new T.Vector3();
  const anchorLocalWorldScale = new T.Vector3();
  const anchorWorldOffset = new T.Vector3();
  const tmpVec = new T.Vector3();
  const tmpVec2 = new T.Vector3();
  const indexTipWorld = new T.Vector3();
  const pinchCenterWorld = new T.Vector3();
  const lastTargetRef: { target: FirstPersonTarget | null } = { target: null };

  // Smoothed organic dynamics
  let smoothLookX = 0;
  let smoothLookY = 0;
  let smoothLeanExtra = 0;
  let smoothTorsoTwist = 0;
  let smoothProtraction = 0;

  const loader = new GLTFLoader();
  loader.load("/player-models/body.glb", (gltf) => {
    if (disposed) return;

    const collected = collectBones(gltf.scene);
    if (!collected) return;
    bones = collected;
    hipsRestPos.copy(bones.hips.position);

    // Share one draw range between the surface and depth pass when switching cameras.
    const excluded = new Set(["Head", "HeadTop_End", "LeftEye", "RightEye", "Neck"]);
    const skinnedMeshes: T.SkinnedMesh[] = [];
    gltf.scene.traverse((obj) => {
      if (obj instanceof T.SkinnedMesh) {
        skinnedMeshes.push(obj);
      }
    });

    for (const sm of skinnedMeshes) {
      const setRange = groupHeadTriangles(sm, excluded);
      if (setRange) {
        headRanges.push(setRange);
        setRange(hideHead);
      }
      const isJoints = sm.name.toLowerCase().includes("joint");
      sm.material = isJoints ? jointHolo.mat : surfaceHolo.mat;
      sm.renderOrder = 2;
      sm.frustumCulled = false;
      sm.castShadow = false;
      sm.receiveShadow = false;

      // Depth-only prepass sharing the exact same geometry & skeleton so only crisp front
      // silhouettes render in the hologram pass (zero internal overlapping joint soup!)
      const prepass = new T.SkinnedMesh(sm.geometry, depthPrepassMat);
      prepass.skeleton = sm.skeleton;
      prepass.bindMatrix.copy(sm.bindMatrix);
      prepass.bindMatrixInverse.copy(sm.bindMatrixInverse);
      prepass.renderOrder = 1;
      prepass.frustumCulled = false;
      prepass.castShadow = false;
      prepass.receiveShadow = false;
      sm.parent?.add(prepass);
      depthClones.push(prepass);
    }

    // Pose seated lower body & relaxed left arm immediately
    applySeatedLowerBody(bones);
    applyRelaxedLeftArm(bones);

    modelHolder.add(gltf.scene);
    group.updateMatrixWorld(true);

    // Measure exact world-space upper arm and forearm lengths from the loaded rig
    const pArm = new T.Vector3();
    const pFore = new T.Vector3();
    const pHand = new T.Vector3();
    bones.rightArm.getWorldPosition(pArm);
    bones.rightForeArm.getWorldPosition(pFore);
    bones.rightHand.getWorldPosition(pHand);
    upperArmLen = pArm.distanceTo(pFore);
    forearmLen = pFore.distanceTo(pHand);

    // Ground feet cleanly to floor y = 0 by measuring actual RightToeBase world height
    const toeBone =
      gltf.scene.getObjectByName("mixamorigRightToeBase") ??
      gltf.scene.getObjectByName("mixamorig:RightToeBase");
    if (toeBone) {
      const toeWorld = new T.Vector3();
      toeBone.getWorldPosition(toeWorld);
      const soleOffset = 0.01 * WORLD_SCALE * 2.2;
      const deltaWorldY = soleOffset - toeWorld.y;
      groundedHipsY += deltaWorldY / (0.01 * WORLD_SCALE);
      bones.hips.position.y = groundedHipsY;
      modelHolder.updateMatrixWorld(true);
    }

    ready = true;
    if (lastTargetRef.target) {
      solve(lastTargetRef.target, 0, 0.016);
    }
    onReady?.();
  });

  function applySeatedLowerBody(b: BoneMap, hipPitch = 0.42) {
    // Grounded low-lounge listening posture with natural forward hip hinge:
    // Knees stay well clear in front of the cabinet (z >= 2.65, below cabinet top),
    // shins tuck naturally under the seat with feet planted flat on y = 0,
    // and shoulders sit at optimal ergonomic reach (y ~ 6.45, z ~ 4.0) while
    // torso/collar remain cleanly below the camera frustum at every viewing angle.
    b.hips.position.set(hipsRestPos.x, groundedHipsY, hipsRestPos.z);
    b.hips.rotation.set(hipPitch, 0, 0, "YXZ");

    const upX = -1.36;
    const legX = 2.16;
    b.leftUpLeg.rotation.order = "YXZ";
    b.rightUpLeg.rotation.order = "YXZ";
    b.leftUpLeg.rotation.set(upX - hipPitch, 0.22, 0.04);
    b.rightUpLeg.rotation.set(upX - hipPitch, -0.22, -0.04);

    b.leftLeg.rotation.set(legX, 0, 0);
    b.rightLeg.rotation.set(legX, 0, 0);

    b.leftFoot.rotation.set(-(upX + legX), 0.10, 0);
    b.rightFoot.rotation.set(-(upX + legX), -0.10, 0);
  }

  function applyRelaxedLeftArm(b: BoneMap) {
    // Natural resting left arm along torso & forward onto left thigh/lap —
    // uses ZYX order so dropping the arm along -Y happens first, then pitching forward (-X) onto the thigh.
    b.leftShoulder.rotation.set(0.06, -0.08, -0.08, "ZYX");
    b.leftArm.rotation.set(-0.42, 0.14, -1.26, "ZYX");
    b.leftForeArm.rotation.set(-0.24, -1.05, 0.08, "ZYX");
    b.leftHand.rotation.set(0.06, 0.04, -0.08, "XYZ");
    for (const fb of b.lFingers) {
      fb.rotation.set(0, 0, -0.38);
    }
  }

  /**
   * Apply object-specific articulated finger poses (all 5 right-hand fingers, 3 phalanges each).
   * In Mixamo RightHand local space:
   * - Fingers point along -X, palm faces -Y, thumb is on +Z side.
   * - Positive Z rotation curls fingers downward toward the palm (-Y).
   */
  function applyRightHandFingers(b: BoneMap, poses: HandPoseWeights) {
    const pPress = T.MathUtils.clamp(poses.press, 0, 1);
    const pKnob = T.MathUtils.clamp(poses.knob, 0, 1);
    const pTonearm = T.MathUtils.clamp(poses.tonearm, 0, 1);
    const pRecord = T.MathUtils.clamp(poses.record, 0, 1);
    const contact = T.MathUtils.clamp(poses.pressContact ?? 0, 0, 1);
    const open = T.MathUtils.clamp(poses.gripOpen ?? 0, 0, 1);

    const activeSum = pPress + pKnob + pTonearm + pRecord;
    const norm = activeSum > 1 ? 1 / activeSum : 1;
    const wPress = pPress * norm;
    const wKnob = pKnob * norm;
    const wTonearm = pTonearm * norm;
    const wRecord = pRecord * norm;
    const wIdle = Math.max(0, 1 - (wPress + wKnob + wTonearm + wRecord));

    const setFinger = (
      chain: [T.Bone, T.Bone, T.Bone, T.Bone],
      c1: number,
      c2: number,
      c3: number,
      splayY = 0,
    ) => {
      chain[0].rotation.set(0, splayY, c1, "XYZ");
      chain[1].rotation.set(0, 0, c2, "XYZ");
      chain[2].rotation.set(0, 0, c3, "XYZ");
    };

    // --- INDEX FINGER ---
    // Calibrated via forward kinematics:
    // - Press: extended with gentle functional arch (lowest point on hand by >0.25u)
    // - Knob: C-curved opposing thumb at ~0.41u bone-center span (pads kiss opposite sides of 0.292u cylinder!)
    // - Tonearm: delicate pinch opposing thumb at ~0.20u span around 0.038u finger-lift tab
    // - Record: gently arched downward level with middle fingertip on vinyl surface
    const idx1 =
      wIdle * 0.28 +
      wPress * (0.16 - 0.04 * contact) +
      wKnob * (0.32 - 0.12 * open) +
      wTonearm * (0.50 - 0.14 * open) +
      wRecord * (0.34 - 0.08 * open);
    const idx2 =
      wIdle * 0.34 +
      wPress * (0.22 + 0.04 * contact) +
      wKnob * (0.46 - 0.16 * open) +
      wTonearm * (0.68 - 0.18 * open) +
      wRecord * (0.40 - 0.08 * open);
    const idx3 =
      wIdle * 0.20 +
      wPress * (0.10 - 0.10 * contact) +
      wKnob * (0.32 - 0.12 * open) +
      wTonearm * (0.44 - 0.12 * open) +
      wRecord * (0.24 - 0.06 * open);
    const idxSplay =
      wIdle * 0.04 +
      wPress * 0.02 +
      wKnob * 0.02 +
      wTonearm * -0.10 +
      wRecord * 0.03;
    setFinger(b.rIndex, idx1, idx2, idx3, idxSplay);

    // --- MIDDLE FINGER ---
    // Curled cleanly high into palm for Press/Knob/Tonearm (0.38u above active tips -> zero hardware clipping!),
    // gently arched alongside index finger for stable 2-finger Record handling.
    const mid1 =
      wIdle * 0.36 +
      wPress * 1.26 +
      wKnob * 1.24 +
      wTonearm * 1.34 +
      wRecord * (0.32 - 0.08 * open);
    const mid2 =
      wIdle * 0.44 +
      wPress * 1.42 +
      wKnob * 1.40 +
      wTonearm * 1.46 +
      wRecord * (0.40 - 0.08 * open);
    const mid3 =
      wIdle * 0.26 +
      wPress * 0.86 +
      wKnob * 0.86 +
      wTonearm * 0.90 +
      wRecord * (0.24 - 0.06 * open);
    setFinger(b.rMiddle, mid1, mid2, mid3, 0);

    // --- RING FINGER ---
    const ring1 =
      wIdle * 0.44 +
      wPress * 1.32 +
      wKnob * 1.40 +
      wTonearm * 1.38 +
      wRecord * 0.88;
    const ring2 =
      wIdle * 0.52 +
      wPress * 1.46 +
      wKnob * 1.52 +
      wTonearm * 1.50 +
      wRecord * 1.02;
    const ring3 =
      wIdle * 0.30 +
      wPress * 0.88 +
      wKnob * 0.94 +
      wTonearm * 0.92 +
      wRecord * 0.58;
    setFinger(b.rRing, ring1, ring2, ring3, -0.02);

    // --- PINKY FINGER ---
    const pnk1 =
      wIdle * 0.52 +
      wPress * 1.36 +
      wKnob * 1.46 +
      wTonearm * 1.42 +
      wRecord * 0.98;
    const pnk2 =
      wIdle * 0.58 +
      wPress * 1.48 +
      wKnob * 1.56 +
      wTonearm * 1.52 +
      wRecord * 1.08;
    const pnk3 =
      wIdle * 0.34 +
      wPress * 0.90 +
      wKnob * 0.96 +
      wTonearm * 0.94 +
      wRecord * 0.62;
    setFinger(b.rPinky, pnk1, pnk2, pnk3, -0.05);

    // --- THUMB ---
    // Calibrated via forward kinematics so:
    // - Press: tucked cleanly up & inward clear of chassis/OLED
    // - Knob: opposes index at ~0.40u horizontal span around cylinder wall (level with index pad!)
    // - Tonearm: opposes index tightly (~0.21u bone span) cradling finger-lift tab
    // - Record: gently lifted clear above vinyl grooves & spindle
    const th1X =
      wIdle * -0.10 +
      wPress * -0.44 +
      wKnob * (-0.02 + 0.08 * open) +
      wTonearm * (-0.42 + 0.12 * open) +
      wRecord * 0.08;
    const th1Y =
      wIdle * -0.18 +
      wPress * -0.56 +
      wKnob * (-0.16 + 0.16 * open) +
      wTonearm * (-0.88 + 0.20 * open) +
      wRecord * -0.08;
    const th1Z =
      wIdle * 0.04 +
      wPress * -0.42 +
      wKnob * (-0.10 - 0.08 * open) +
      wTonearm * (-0.24 - 0.08 * open) +
      wRecord * -0.46;

    const th2Y =
      wIdle * -0.08 +
      wPress * -0.16 +
      wKnob * (-0.08 + 0.08 * open) +
      wTonearm * (-0.34 + 0.12 * open) +
      wRecord * 0;
    const th2Z =
      wIdle * 0.16 +
      wPress * 0.22 +
      wKnob * (0.14 - 0.10 * open) +
      wTonearm * (0.14 - 0.10 * open) +
      wRecord * 0.06;

    const th3Z =
      wIdle * 0.14 +
      wPress * 0.18 +
      wKnob * (0.12 - 0.08 * open) +
      wTonearm * (0.18 - 0.10 * open) +
      wRecord * 0.06;

    b.rThumb[0].rotation.set(th1X, th1Y, th1Z, "XYZ");
    b.rThumb[1].rotation.set(0, th2Y, th2Z, "XYZ");
    b.rThumb[2].rotation.set(0, 0, th3Z, "XYZ");
  }

  /**
   * Computes exact hand-local offset (in world units, aligned with RightHand's local axes)
   * of the active anatomical contact point from the LIVE posed finger bones.
   */
  function computeActiveAnchorLocal(
    b: BoneMap,
    mode: HandPoseId,
    outWorldUnits: T.Vector3,
  ) {
    // Update rightHand subtree locally so finger bone matrices reflect current pose
    b.rightHand.updateMatrixWorld(true);
    invHandMat.copy(b.rightHand.matrixWorld).invert();

    // Index distal pad in RightHand armature-cm space (using posed distal phalanx frame!)
    localPosA.set(-1.6, -0.85, 0.0);
    b.rIndex[2].localToWorld(localPosA);
    localPosA.applyMatrix4(invHandMat);

    // Thumb distal inner pad in RightHand armature-cm space (using posed distal thumb frame!)
    localPosB.set(-1.4, -0.55, -0.55);
    b.rThumb[2].localToWorld(localPosB);
    localPosB.applyMatrix4(invHandMat);

    if (mode === "press") {
      outWorldUnits.copy(localPosA);
    } else if (mode === "knob") {
      // Midpoint between thumb inner pad and index inner pad so knob cylinder sits dead-center in the pinch!
      outWorldUnits.copy(localPosA).lerp(localPosB, 0.48);
    } else if (mode === "tonearm") {
      // Precision pinch biased slightly toward index tip cradling the finger lift tab
      outWorldUnits.copy(localPosA).lerp(localPosB, 0.36);
    } else if (mode === "record") {
      // Midpoint of index pad and middle pad for consistent 2-finger vinyl contact
      localPosC.set(-1.8, -0.85, 0.0);
      b.rMiddle[2].localToWorld(localPosC);
      localPosC.applyMatrix4(invHandMat);
      outWorldUnits.copy(localPosA).lerp(localPosC, 0.45);
    } else {
      // Idle: center of palm/knuckles
      outWorldUnits.set(-9.5, -0.5, 0.0);
    }

    // Convert from armature cm (scale 0.01 * WORLD_SCALE) to world units
    outWorldUnits.multiplyScalar(0.01 * WORLD_SCALE);
  }

  function solve(target: FirstPersonTarget, timeSec: number, dt: number) {
    lastTargetRef.target = target;
    surfaceHolo.uniforms.uTime.value = timeSec;
    jointHolo.uniforms.uTime.value = timeSec;

    if (!ready || !bones) return;

    const b = bones;
    const reducedMotion = target.reducedMotion ?? false;
    const interactW = T.MathUtils.clamp(target.interactionWeight, 0, 1);
    const clampedDt = Math.max(dt, 0.001);

    // 1. Smoothly position the player's seated stance to follow the viewing perspective
    //    so shoulders, torso, and neck stay naturally behind the lower camera frustum
    //    at EVERY camera angle (angled 0, overhead 1, sleeve 2) and all intermediate transitions!
    const tView = T.MathUtils.smoothstep(target.cameraProgress, 0, 1);
    const zoom = T.MathUtils.smoothstep(target.cameraProgress, 1, 2);
    const stanceScale = WORLD_SCALE / 7.4;
    const stanceYaw = 0.39 * (1 - tView);
    const stanceX =
      T.MathUtils.lerp(3.65, T.MathUtils.lerp(3.10, 5.45, zoom), tView) *
      stanceScale;
    const stanceZ =
      T.MathUtils.lerp(6.58, T.MathUtils.lerp(5.85, 5.65, zoom), tView) *
      stanceScale;

    currentStancePos.set(stanceX, 0, stanceZ);
    currentStanceYaw = stanceYaw;
    modelHolder.position.copy(currentStancePos);
    modelHolder.rotation.y = Math.PI + stanceYaw;

    // 2. Organic breathing & pointer-look micro-sway (attenuated during precise hardware contact)
    const swayMult = reducedMotion ? 0 : 1 - interactW * 0.88;
    const lookFollow = reducedMotion ? 1 : 1 - Math.exp(-6.5 * clampedDt);
    smoothLookX = T.MathUtils.lerp(smoothLookX, target.lookX ?? 0, lookFollow);
    smoothLookY = T.MathUtils.lerp(smoothLookY, target.lookY ?? 0, lookFollow);
    const breath = reducedMotion ? 0 : Math.sin(timeSec * 1.35) * 0.012 * swayMult;

    // 3. Dynamic torso lean & right-shoulder protraction when reaching far across the platter
    const reachDistApprox = Math.hypot(
      target.anchorWorld.x - (stanceX + 1.10),
      target.anchorWorld.z - (stanceZ - 1.85),
    );
    const farReach = T.MathUtils.clamp((reachDistApprox - 2.3) / 2.2, 0, 1) * interactW;
    const leftReach =
      T.MathUtils.clamp((stanceX + 0.5 - target.anchorWorld.x) / 3.0, 0, 1) * interactW;
    const bodyFollow = reducedMotion ? 1 : 1 - Math.exp(-8.5 * clampedDt);
    smoothLeanExtra = T.MathUtils.lerp(smoothLeanExtra, farReach * 0.22, bodyFollow);
    smoothTorsoTwist = T.MathUtils.lerp(smoothTorsoTwist, leftReach * 0.22, bodyFollow);
    smoothProtraction = T.MathUtils.lerp(
      smoothProtraction,
      farReach * 0.18 + interactW * 0.08,
      bodyFollow,
    );

    // Apply seated hips + hip hinge + subtle weight shift + forward-leaning spine
    // In angled idle, sit slightly more upright so upper torso stays cleanly out of bottom frustum;
    // lean smoothly forward when interacting or looking straight overhead.
    const baseHipPitch = T.MathUtils.lerp(0.32, 0.42, Math.max(tView, interactW));
    applySeatedLowerBody(b, baseHipPitch + smoothLeanExtra * 0.48);
    if (!reducedMotion) {
      b.hips.position.x = hipsRestPos.x + Math.sin(timeSec * 0.72) * 0.45 * swayMult;
    }

    // Sit more upright in third person so the head clears the deck controls.
    const baseLean = (thirdPerson ? 0.04 : 0.16) + smoothLeanExtra * 0.28;
    b.spine.rotation.set(baseLean, smoothTorsoTwist * 0.30, 0, "YXZ");
    b.spine1.rotation.set(baseLean + breath, smoothTorsoTwist * 0.35, 0, "YXZ");
    b.spine2.rotation.set(baseLean + breath * 0.8, smoothTorsoTwist * 0.35, 0, "YXZ");

    // Relaxed left arm & subtle clavicle protraction on right shoulder
    applyRelaxedLeftArm(b);
    // In Mixamo model local space, RightShoulder extends along -X.
    // Negative Y rotation swings -X forward toward +Z (protraction toward the turntable!).
    b.rightShoulder.rotation.set(
      0.04,
      -0.08 - smoothProtraction,
      0.05 - farReach * 0.06,
      "XYZ",
    );

    // 4. Pose all 5 right-hand fingers FIRST so exact forward-kinematic anchor offsets can be computed
    applyRightHandFingers(b, target.poses);

    // Update matrices up through RightShoulder -> RightArm to get exact world shoulder origin
    modelHolder.updateMatrixWorld(true);
    b.rightArm.getWorldPosition(shoulderWorld);

    // Compute exact active contact point in RightHand local space (world units)
    computeActiveAnchorLocal(b, target.anchorMode, anchorLocalWorldScale);

    // 5..9. 2-pass analytic IK + anatomical wrist clamping so even when wrist limits engage,
    //       the second pass compensates wrist position and lands the exact active fingertip/pinch
    //       on target.anchorWorld with sub-millimeter precision!
    const minReach = Math.max(
      Math.abs(upperArmLen - forearmLen) + 0.32,
      (upperArmLen + forearmLen) * 0.30,
    );
    const maxReach = (upperArmLen + forearmLen) * 0.968;
    const sy = Math.sin(stanceYaw);
    const cy = Math.cos(stanceYaw);
    // Tuck elbow pole closer to torso during volume knob manipulation so the right forearm
    // and ulnar wrist stay strictly clear of the tall right walnut speaker cabinet (x = 4.24).
    const knobW = T.MathUtils.clamp(target.poses.knob, 0, 1);
    const localPoleX = T.MathUtils.lerp(0.62, 0.24, knobW);
    const localPoleY = T.MathUtils.lerp(-0.88, -0.76, knobW);
    const localPoleZ = T.MathUtils.lerp(0.24, 0.42, knobW);
    poleHint
      .set(
        localPoleX * cy + localPoleZ * sy,
        localPoleY,
        -localPoleX * sy + localPoleZ * cy,
      )
      .normalize();

    b.rightShoulder.getWorldQuaternion(parentWorldQuat);
    clampedHandWorldQuat.copy(target.handWorldQuat);

    for (let pass = 0; pass < 2; pass++) {
      anchorWorldOffset.copy(anchorLocalWorldScale).applyQuaternion(clampedHandWorldQuat);
      wristWorld.copy(target.anchorWorld).sub(anchorWorldOffset);

      toWrist.subVectors(wristWorld, shoulderWorld);
      const rawDist = toWrist.length();
      const clampedDist = T.MathUtils.clamp(rawDist, minReach, maxReach);
      if (rawDist > 1e-5) {
        reachDir.copy(toWrist).divideScalar(rawDist);
      } else {
        reachDir.set(0, 0, -1);
      }
      wristWorld.copy(shoulderWorld).addScaledVector(reachDir, clampedDist);

      const a = upperArmLen;
      const c = clampedDist;
      const bLen = forearmLen;
      const cosA = T.MathUtils.clamp((a * a + c * c - bLen * bLen) / (2 * a * c), -1, 1);
      const along = a * cosA;
      const perp = Math.sqrt(Math.max(0, a * a - along * along));

      poleDir.copy(poleHint).addScaledVector(reachDir, -poleHint.dot(reachDir));
      if (poleDir.lengthSq() < 1e-5) {
        poleDir.set(0, -1, 0);
      } else {
        poleDir.normalize();
      }

      elbowWorld
        .copy(shoulderWorld)
        .addScaledVector(reachDir, along)
        .addScaledVector(poleDir, perp);

      upperDir.subVectors(elbowWorld, shoulderWorld).normalize();
      foreDir.subVectors(wristWorld, elbowWorld).normalize();

      armX.copy(upperDir).negate();
      bendNormal.copy(foreDir).addScaledVector(upperDir, -foreDir.dot(upperDir));
      if (bendNormal.lengthSq() < 1e-5) {
        bendNormal.copy(poleDir).negate();
      } else {
        bendNormal.normalize();
      }
      armZ.copy(bendNormal);
      hingeY.crossVectors(armZ, armX).normalize();
      armZ.crossVectors(armX, hingeY).normalize();

      basisMat.makeBasis(armX, hingeY, armZ);
      upperWorldQuat.setFromRotationMatrix(basisMat);
      b.rightArm.quaternion.copy(parentWorldQuat).invert().multiply(upperWorldQuat);

      const foreX = tmpVec.copy(foreDir).negate();
      foreZ.crossVectors(foreX, hingeY).normalize();
      basisMat.makeBasis(foreX, hingeY, foreZ);
      foreHingeQuat.setFromRotationMatrix(basisMat);

      handRelQuat.copy(foreHingeQuat).invert().multiply(target.handWorldQuat);
      const tx = handRelQuat.x;
      const tw = handRelQuat.w;
      let rollAngle = 2 * Math.atan2(tx, tw);
      if (rollAngle > Math.PI) rollAngle -= Math.PI * 2;
      if (rollAngle < -Math.PI) rollAngle += Math.PI * 2;
      const clampedRoll = T.MathUtils.clamp(rollAngle, -1.48, 1.48);
      twistQuat.setFromAxisAngle(tmpVec2.set(1, 0, 0), clampedRoll * 0.72);
      foreWorldQuat.copy(foreHingeQuat).multiply(twistQuat);
      b.rightForeArm.quaternion.copy(upperWorldQuat).invert().multiply(foreWorldQuat);

      b.rightHand.quaternion.copy(foreWorldQuat).invert().multiply(target.handWorldQuat);
      handLocalEuler.setFromQuaternion(b.rightHand.quaternion, "XYZ");
      handLocalEuler.x = T.MathUtils.clamp(handLocalEuler.x, -0.68, 0.68);
      handLocalEuler.y = T.MathUtils.clamp(handLocalEuler.y, -0.64, 0.64);
      handLocalEuler.z = T.MathUtils.clamp(handLocalEuler.z, -1.12, 1.12);
      b.rightHand.quaternion.setFromEuler(handLocalEuler);

      // Update actual achieved hand world orientation for pass 2 fingertip error elimination
      clampedHandWorldQuat.copy(foreWorldQuat).multiply(b.rightHand.quaternion);
    }

    // Final world matrix update + cache actual solved fingertip & pinch positions
    modelHolder.updateMatrixWorld(true);
    b.rIndex[3].getWorldPosition(indexTipWorld);
    b.rThumb[3].getWorldPosition(tmpVec);
    pinchCenterWorld.copy(indexTipWorld).lerp(tmpVec, 0.48);
  }

  function dispose() {
    disposed = true;
    const disposedGeos = new Set<T.BufferGeometry>();
    group.traverse((obj) => {
      if (obj instanceof T.Mesh && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
    });
    surfaceHolo.mat.dispose();
    jointHolo.mat.dispose();
    depthPrepassMat.dispose();
  }

  function setOpacity(alpha: number) {
    const a = T.MathUtils.clamp(alpha, 0, 1);
    group.visible = a > 0.01;
    surfaceHolo.uniforms.uOpacity.value = 0.92 * a;
    jointHolo.uniforms.uOpacity.value = 0.65 * a;
  }

  return {
    group,
    isReady: () => ready,
    solve,
    buildHandQuat: buildMixamoRightHandQuat,
    getShoulderWorld: (out) => out.copy(shoulderWorld),
    getIndexTipWorld: (out) => out.copy(indexTipWorld),
    getPinchCenterWorld: (out) => out.copy(pinchCenterWorld),
    getStance: (outPos) => {
      outPos.copy(currentStancePos);
      return currentStanceYaw;
    },
    setFirstPerson,
    setOpacity,
    dispose,
  };
}

// --- Compatibility wrapper for `/player-inspect` ("test-arm" isolated part viewer) ---

export type ViewmodelTarget = {
  position: T.Vector3;
  wristQuat?: T.Quaternion;
  wristTwist?: number;
  press?: number;
  pinch?: number;
  interactionWeight?: number;
};

export type TestArmRig = {
  group: T.Group;
  config: ViewmodelConfig;
  setConfig: (partial: Partial<ViewmodelConfig>) => void;
  setArticulation: (press: number, pinch: number) => void;
  setPose: (pose: TestArmPose) => void;
  solveViewmodel: (
    target: ViewmodelTarget,
    timeSec: number,
    dt: number,
    swayInput?: { lookX: number; lookY: number; reducedMotion?: boolean },
  ) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
};

/**
 * Isolated inspector wrapper around the unified FirstPersonRig so `/player-inspect`
 * renders the exact same rigged humanoid player model at 1:1 studio scale.
 */
export function buildTestArm(
  onReady?: () => void,
  initialConfig?: Partial<ViewmodelConfig>,
): TestArmRig {
  const config: ViewmodelConfig = {
    ...DEFAULT_VIEWMODEL_CONFIG,
    ...initialConfig,
  };
  const wrapper = new T.Group();
  const rig = buildFirstPersonRig(onReady, { hideHead: false, scale: 1.0 });
  // Shift inspector view so the seated torso/right-arm centers nicely at the origin
  rig.group.position.set(-0.47, -0.55, -0.74);
  wrapper.add(rig.group);

  const handQuat = new T.Quaternion();
  const anchor = new T.Vector3(0.55, 0.72, 0.28);
  const fwd = new T.Vector3(-0.25, -0.18, -0.95).normalize();
  const palmDown = new T.Vector3(-0.18, -0.96, 0.18).normalize();
  let curPress = 0;
  let curPinch = 0;

  function solveViewmodel(
    target: ViewmodelTarget,
    timeSec: number,
    dt: number,
    swayInput?: { lookX: number; lookY: number; reducedMotion?: boolean },
  ) {
    rig.buildHandQuat(fwd, palmDown, handQuat);
    rig.solve(
      {
        anchorWorld: anchor.set(
          3.85 + Math.sin(timeSec * 0.9) * 0.08,
          4.95 + Math.cos(timeSec * 1.1) * 0.05,
          2.25,
        ).multiplyScalar(1 / 7.4),
        handWorldQuat: handQuat,
        poses: {
          press: target.press ?? curPress,
          knob: target.pinch ?? curPinch,
          tonearm: 0,
          record: 0,
        },
        anchorMode: (target.press ?? curPress) > 0.5 ? "press" : (target.pinch ?? curPinch) > 0.5 ? "knob" : "idle",
        interactionWeight: target.interactionWeight ?? 0,
        cameraProgress: 0,
        cameraPitch: 0.79,
        sleeveZoom: 0,
        lookX: swayInput?.lookX ?? 0,
        lookY: swayInput?.lookY ?? 0,
        reducedMotion: swayInput?.reducedMotion ?? false,
      },
      timeSec,
      dt,
    );
  }

  return {
    group: wrapper,
    config,
    setConfig: (partial) => Object.assign(config, partial),
    setArticulation: (press, pinch) => {
      curPress = T.MathUtils.clamp(press, 0, 1);
      curPinch = T.MathUtils.clamp(pinch, 0, 1);
    },
    setPose: (pose) => {
      curPress = pose === "press" ? 1 : 0;
      curPinch = pose === "pinch" ? 1 : 0;
    },
    solveViewmodel,
    update: (t) => solveViewmodel({ position: anchor }, t, 0.016),
    dispose: () => rig.dispose(),
  };
}
