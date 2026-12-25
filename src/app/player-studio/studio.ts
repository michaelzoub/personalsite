import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createAlbum } from "../player/album";
import { vinylMaterial, vinylRadius } from "../player/vinyl";

function print(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const c = canvas.getContext("2d")!;
  c.scale(3, 3);
  c.textAlign = "center";
  draw(c);
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 8;
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

function keyInk(i: number) {
  return print((c) => {
    c.fillStyle = "#fffaf4";
    c.font = "500 30px Helvetica, Arial";
    c.fillText(["PREV", "NEXT", "PLAY", "PAUSE"][i], 128, 60);
    c.translate(128, 165);
    if (i === 3) {
      for (const x of [-21, 9]) c.fillRect(x, -25, 12, 50);
      return;
    }
    if (i === 0) c.scale(-1, 1);
    if (i !== 2) c.fillRect(16, -24, 7, 48);
    c.beginPath();
    c.moveTo(-21, -24);
    c.lineTo(i === 2 ? 23 : 16, 0);
    c.lineTo(-21, 24);
    c.fill();
  });
}

function setupLighting(renderer: T.WebGLRenderer, scene: T.Scene) {
  const studio = new T.Scene();
  studio.background = new T.Color(0.125, 0.12, 0.115);
  const panel = new T.PlaneGeometry();
  // Broad window, narrow rim and front fill reflected in the machined edge.
  for (const [x, y, z, w, h, k] of [
    [-5, 3, -0.4, 2.9, 5, 7],
    [4, 2, -3, 1, 6, 3.8],
    [-4, 1, 4, 3, 2, 2],
    [1, 0.1, 5, 5, 0.5, 1.4],
    [3, -3, 3, 1.9, 3, 3.2],
  ]) {
    const light = new T.Mesh(
      panel,
      new T.MeshBasicMaterial({ color: new T.Color(k, k * 0.985, k * 0.955) }),
    );
    light.position.set(x, y, z);
    light.scale.set(w, h, 1);
    light.lookAt(0, 0, 0);
    studio.add(light);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio, 0.025);
  pmrem.dispose();
  panel.dispose();
  studio.children.forEach((o) =>
    (o as T.Mesh<T.BufferGeometry, T.Material>).material.dispose(),
  );
  scene.environment = env.texture;
  const key = new T.DirectionalLight(0xfff9f1, 1.65);
  key.position.set(-5, 4, -1);
  scene.add(key);
  return env;
}

function dispose(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    for (const value of Object.values(o.material))
      if (value instanceof T.Texture) value.dispose();
    o.material.dispose();
  });
}

export function mountStudio(
  canvas: HTMLCanvasElement,
  notify: (s: string) => void,
) {
  let stopped = false;
  const loader = new T.TextureLoader();
  const audio = new Audio();
  audio.volume = 0.65;
  audio.onplaying = () => notify("");
  audio.onerror = () => notify("Album audio unavailable");
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.3;
  const camera = new T.PerspectiveCamera(18, 1, 0.1, 40);
  let release = () => {};
  async function load() {
    const [model, bounce, art, desk] = await Promise.all([
      new GLTFLoader().loadAsync("/player-studio/controls.glb"),
      loader.loadAsync("/player-studio/bounce.png"),
      loader.loadAsync("/resort.webp"),
      loader.loadAsync("/player-materials/concrete_floor_02_diff_1k.jpg"),
    ]);
    if (stopped) {
      dispose(model.scene);
      [bounce, art, desk].forEach((t) => t.dispose());
      return;
    }
    const env = setupLighting(renderer, scene);
    scene.add(model.scene);
    for (const tex of [bounce, art, desk]) {
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
    }
    const part = (id: string) =>
      model.scene.getObjectByName(id) as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >;
    const deck = part("deck");
    // Map the orthographic Cycles pass back to the same receiver in object space.
    const p = deck.geometry.attributes.position;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[2 * i] = 0.5 + p.getX(i) / 4.06;
      uv[2 * i + 1] = 0.5 - p.getZ(i) / 3.48;
    }
    deck.geometry.setAttribute("uv", new T.BufferAttribute(uv, 2));
    deck.material = deck.material.clone();
    deck.material.map = bounce;
    deck.material.color.setRGB(0.82, 0.82, 0.83);
    deck.material.metalness = 0.37;
    deck.material.roughness = 0.47;
    deck.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 float grain=fract(52.982*fract(dot(floor(vMapUv*vec2(7600.,6500.)),vec2(.06711,.005837))));
 roughnessFactor+=.035*(grain-.5);
 diffuseColor.rgb*=1.+.038*(grain-.5);`,
      );
    };
    function flat(
      g: T.BufferGeometry,
      m: T.Material,
      x: number,
      y: number,
      z: number,
    ) {
      const o = new T.Mesh(g, m);
      o.position.set(x, y, z);
      o.rotation.x = -Math.PI / 2;
      scene.add(o);
      return o;
    }
    const ground = new T.MeshStandardMaterial({
      color: 0x514d48,
      map: desk,
      roughness: 0.8,
    });
    desk.wrapS = desk.wrapT = T.RepeatWrapping;
    desk.repeat.setScalar(5);
    flat(new T.PlaneGeometry(16, 16), ground, 0, -0.36, 0);
    flat(new T.CircleGeometry(vinylRadius, 640), vinylMaterial(), 0, 0.185, 0);
    const label = flat(
      new T.CircleGeometry(0.49, 256),
      new T.MeshStandardMaterial({ map: art, roughness: 0.78 }),
      0,
      0.186,
      0,
    );
    const spindle = new T.Mesh(
      new T.CylinderGeometry(0.026, 0.03, 0.075, 96),
      part("rim").material,
    );
    spindle.position.y = 0.219;
    scene.add(spindle);
    const keys = [0, 1, 2].map((i) => part("key" + i));
    keys[0].material.roughness = 0.54;
    keys[2].material.roughness = 0.48;
    keys[2].material.color.setHex(0xff3000);
    const ink = [0, 1, 2, 3].map(keyInk);
    const faces = keys.map((key, i) =>
      flat(
        new T.PlaneGeometry(0.298, 0.298),
        ink[i],
        key.position.x,
        0.0977,
        1.36,
      ),
    );
    const shade = print((c) => {
      const f = c.createRadialGradient(128, 128, 65, 128, 128, 127);
      f.addColorStop(0, "rgba(0,0,0,.5)");
      f.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = f;
      c.fillRect(0, 0, 256, 256);
    });
    flat(new T.PlaneGeometry(5.8, 5.1), shade, 0.3, -0.358, 0);
    const contact = print((c) => {
      const f = c.createRadialGradient(128, 128, 39, 128, 128, 124);
      f.addColorStop(0, "rgba(20,12,6,.56)");
      f.addColorStop(0.48, "rgba(20,12,6,.21)");
      f.addColorStop(1, "rgba(20,12,6,0)");
      c.fillStyle = f;
      c.fillRect(0, 0, 256, 256);
    });
    flat(new T.PlaneGeometry(0.35, 0.35), contact, 1.961, 0.0871, 0.55);
    flat(new T.PlaneGeometry(0.6, 0.6), contact, 1.95, 0.0004, 0.54);
    const led = part("led2");
    led.material = led.material.clone();
    const dial = part("indicator");
    flat(
      new T.PlaneGeometry(0.62, 0.62),
      print((c) => {
        c.fillStyle = "#29292a";
        c.font = "14px Helvetica, Arial";

        for (let i = 0; i <= 30; i++) {
          c.save();
          c.translate(128, 128);
          c.rotate(((i - 15) * Math.PI) / 18);
          c.fillRect(-0.65, -98, 1.3, i % 5 === 0 ? 9 : 4);
          c.restore();
        }
        c.font = "16px Helvetica, Arial";
        c.fillText("−", 66, 224);
        c.fillText("+", 190, 224);
      }),
      1.95,
      0.0008,
      0.54,
    );
    flat(
      new T.PlaneGeometry(0.4, 0.4),
      print((c) => {
        c.fillStyle = "#282828";
        c.font = "23px Helvetica, Arial";
        c.fillText("VOLUME", 128, 135);
      }),
      1.95,
      0.001,
      0.209,
    );
    for (const [i, text] of ["", "33 ⅓", "RUN"].entries()) {
      flat(
        new T.PlaneGeometry(0.31, 0.31),
        print((c) => {
          c.fillStyle = "#272628";
          c.font = "25px Helvetica, Arial";
          c.fillText(text, 135, 137);
        }),
        keys[i].position.x,
        0.0008,
        1.104,
      );
    }
    let raf = 0,
      last = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function draw(t: number) {
      raf = 0;
      const playing = !audio.paused && !audio.ended;
      if (playing && !reduced.matches) {
        label.rotation.z -= (Math.min(50, t - last) * Math.PI) / 900;
        request();
      }
      last = t;
      faces[2].material = ink[playing ? 3 : 2];
      led.material.emissive.setHex(playing ? 0xff2500 : 0);
      led.material.emissiveIntensity = 3;
      const a = ((audio.volume - 0.5) * Math.PI * 5) / 3;
      dial.position.set(
        1.95 + 0.072 * Math.sin(a),
        0.202,
        0.54 - 0.072 * Math.cos(a),
      );
      renderer.render(scene, camera);
    }
    function request() {
      if (!raf && !stopped) raf = requestAnimationFrame(draw);
    }
    const album = createAlbum(audio, request);
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(
        Math.max(2, devicePixelRatio),
        Math.sqrt(9000000 / (w * h)),
      );
      renderer.setDrawingBufferSize(w, h, dpr);
      camera.aspect = w / h;
      const portrait = w / h < 0.86;
      const focus = new T.Vector3(
        portrait ? 1.58 : 1.18,
        0.04,
        portrait ? 1 : 1.04,
      );
      const height = Math.max(1.87, (portrait ? 1.65 : 2.64) / camera.aspect);
      camera.position
        .copy(focus)
        .addScaledVector(
          new T.Vector3(0.34, 1, 0.78).normalize(),
          height / (2 * Math.tan(Math.PI / 20)),
        );
      camera.lookAt(focus);
      camera.updateProjectionMatrix();
      request();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const ray = new T.Raycaster();
    const targets = [...keys, part("dial"), part("grip"), dial, part("record")];
    function hit(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      return targets.indexOf(
        ray.intersectObjects(targets, false)[0]?.object as typeof deck,
      );
    }
    let held = -1,
      startY = 0,
      startVolume = 0;
    function press(e: PointerEvent) {
      if (held !== -1) return;
      held = hit(e);
      if (held < 0) return;
      canvas.setPointerCapture(e.pointerId);
      if (held < 3) {
        keys[held].position.y -= 0.028;
        faces[held].position.y -= 0.028;
        request();
      }
      startY = e.clientY;
      startVolume = audio.volume;
    }
    function move(e: PointerEvent) {
      if (held >= 3 && held <= 5) {
        audio.volume = T.MathUtils.clamp(
          startVolume + (startY - e.clientY) / 155,
          0,
          1,
        );
        request();
      } else {
        const i = hit(e);
        canvas.style.cursor =
          i < 0 ? "default" : i >= 3 && i <= 5 ? "ns-resize" : "pointer";
      }
    }
    function up(e: PointerEvent) {
      if (held < 0) return;
      if (held < 3) {
        keys[held].position.y += 0.028;
        faces[held].position.y += 0.028;
        request();
      }
      if (e.type === "pointerup" && (held < 3 || held === 6))
        album.transport(held === 0 ? -1 : held === 1 ? 1 : 0);
      held = -1;
    }
    function key(e: KeyboardEvent) {
      if (e.code === "Space") album.transport();
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
        album.transport(e.key === "ArrowLeft" ? -1 : 1);
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        audio.volume = T.MathUtils.clamp(
          audio.volume + (e.key === "ArrowUp" ? 0.05 : -0.05),
          0,
          1,
        );
        request();
      } else return;
      e.preventDefault();
    }
    canvas.onpointerdown = press;
    canvas.onpointermove = move;
    canvas.onpointerup = canvas.onpointercancel = up;
    window.addEventListener("keydown", key);
    notify("");
    release = () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      album.dispose();
      env.dispose();
      ink.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      window.removeEventListener("keydown", key);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointercancel =
        canvas.onpointerup =
          null;
    };
  }
  load().catch((error) => {
    if (!stopped) {
      console.warn(error);
      notify("Unable to load the studio.");
    }
  });
  return () => {
    stopped = true;
    audio.onplaying = audio.onerror = null;
    release();
    dispose(scene);
    renderer.dispose();
  };
}
