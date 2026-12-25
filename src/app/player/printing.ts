import tracks from "./resort.json";

// All placement is in a 1000-unit square, independent of texture resolution.
export function sleevePrint(c: CanvasRenderingContext2D) {
  const size = c.canvas.width;
  let seed = 19;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paper = c.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const fiber =
        26 * (random() + random() - 1) + (random() < 0.015 ? -38 : 0);
      const wash =
        6 * Math.sin(x * 0.004 + y * 0.002) +
        3 * Math.sin(x * 0.018 - y * 0.007);
      paper.data[i] = 202 + fiber + wash;
      paper.data[i + 1] = 99 + fiber + wash;
      paper.data[i + 2] = 22 + fiber * 0.65;
      paper.data[i + 3] = 255;
    }
  }
  c.putImageData(paper, 0, 0);
  c.scale(size / 1000, size / 1000);
  c.textAlign = "center";
  c.fillStyle = "#fffcf0";
  function type(text: string, y: number, px: number) {
    c.font = "bold " + px + "px Arial";
    c.fillText(text, 500, y);
  }
  c.beginPath();
  c.moveTo(486, 61);
  c.lineTo(514, 61);
  c.lineTo(518, 76);
  c.lineTo(511, 76);
  c.lineTo(506, 82);
  c.lineTo(502, 76);
  c.lineTo(498, 76);
  c.lineTo(494, 82);
  c.lineTo(489, 76);
  c.lineTo(482, 76);
  c.closePath();
  c.fillStyle = "#a42b15";
  c.fill();
  c.strokeStyle = c.fillStyle = "#fffaf0";
  c.lineWidth = 2.4;
  c.stroke();
  for (const x of [493, 507]) {
    c.beginPath();
    c.arc(x, 68, 2.5, 0, Math.PI * 2);
    c.fill();
  }
  type("ITLP19", 99, 11);
  type("SKEE MASK", 202, 23);
  type("RESORT", 229, 23);
  tracks.forEach(({ title }, i) => {
    const number = "ABCD"[Math.floor(i / 3)] + ((i % 3) + 1);
    type(number + ". " + title.toUpperCase(), 328 + 21 * i, 16);
  });
  const credits = [
    "WRITTEN, PRODUCED & MIXED BY SKEE MASK",
    "MASTERED BY TANGIBLE AIR",
    "ARTWORK PHOTOS BY LARA KÖCKE",
    "DISTRIBUTED BY DIAMONDS AND PEARLS",
    "PUBLISHED BY ILIAN TAPE PUBLISHING",
    "℗ & © ILIAN TAPE RECORDS 2024",
    "WWW.ILIANTAPE.DE",
  ];
  credits.forEach((line, i) => type(line, 642 + i * 11, 8.5));
  type(
    "SPECIAL THANKS AND LOVE TO LARA, THE ZENKER BROTHERS AND THE WHOLE ILIAN TAPE CREW",
    793,
    8,
  );
  type("AND EVERYONE SUPPORTING THE RELEASE.", 805, 8);
  c.fillStyle = "#982414";
  c.fillRect(471, 889, 58, 58);
  c.strokeRect(472, 890, 56, 56);
  c.fillStyle = "#fffaf0";
  c.save();
  c.translate(500, 0);
  c.scale(0.59, 1);
  c.translate(-500, 0);
  type("ILIAN", 917, 29);
  type("TAPE", 941, 29);
  c.restore();
}

export function keyPrint(symbol: string) {
  return (c: CanvasRenderingContext2D) => {
    const scale = c.canvas.width / 256;
    c.save();
    c.scale(scale, scale);
    c.fillStyle = symbol === "play" || symbol === "pause" ? "#ff4d17" : "#dcdbd6";
    c.translate(128, 128);
    c.scale(3.8, 3.8);
    if (symbol === "pause") {
      c.fillRect(-18, -22, 11, 44);
      c.fillRect(7, -22, 11, 44);
      c.restore();
      return;
    }
    // Balance the triangle against its heavier left edge.
    if (symbol === "play") c.translate(5, 0);
    if (symbol === "previous") c.scale(-1, 1);
    c.beginPath();
    c.moveTo(-18, -21);
    c.lineTo(16, 0);
    c.lineTo(-18, 21);
    c.closePath();
    c.fill();
    if (symbol !== "play") c.fillRect(17, -21, 6, 42);
    c.restore();
  };
}

/**
 * Precision 270-degree radial graduation scale + understated micro-legend
 * silkscreened onto the anodized control bay around the rotary level encoder.
 */
export function knobScalePrint(c: CanvasRenderingContext2D) {
  const w = c.canvas.width;
  const h = c.canvas.height;
  const s = w / 512;
  c.save();
  c.scale(s, s);
  c.clearRect(0, 0, 512, h / s);

  const cx = 256;
  const cy = 228;
  const ticks = 11; // 0..10 evenly across 270 deg (-135 deg to +135 deg from 12 o'clock)
  for (let i = 0; i < ticks; i++) {
    const t = i / (ticks - 1);
    const angle = (t - 0.5) * Math.PI * 1.5 - Math.PI / 2;
    const major = i === 0 || i === 5 || i === ticks - 1;
    const r0 = major ? 174 : 178;
    const r1 = major ? 196 : 191;
    c.strokeStyle = i === ticks - 1 ? "#d94518" : major ? "#3d3e42" : "#6c6d72";
    c.lineWidth = major ? 4.2 : 2.6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    c.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    c.stroke();
  }

  // Min / Max micro-dots at arc ends
  c.fillStyle = "#4b4c52";
  c.font = '600 22px "Helvetica Neue", -apple-system, Arial, sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("L E V E L", cx, 464);
  c.restore();
}

export function portLabelPrint(text: string, bg: string | null, fg: string) {
  return (c: CanvasRenderingContext2D) => {
    const w = c.canvas.width;
    const h = c.canvas.height;
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
    } else {
      c.clearRect(0, 0, w, h);
    }
    c.fillStyle = fg;
    c.font = '600 62px "Helvetica Neue", -apple-system, Arial, sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, w / 2, h / 2 + 2);
  };
}

export function speakerGridPrint(cols = 20, rows = 6) {
  return (c: CanvasRenderingContext2D) => {
    const w = c.canvas.width;
    const h = c.canvas.height;
    // Matte darker-gray TE speaker grille panel background
    c.fillStyle = "#8a8c90";
    c.fillRect(0, 0, w, h);
    // Subtle recessed perimeter seam
    c.strokeStyle = "rgba(0, 0, 0, 0.22)";
    c.lineWidth = 4;
    c.strokeRect(2, 2, w - 4, h - 4);

    const padX = 28;
    const padY = 24;
    const stepX = (w - padX * 2) / (cols - 1);
    const stepY = (h - padY * 2) / (rows - 1);
    const r = Math.min(stepX, stepY) * 0.31;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = padX + col * stepX;
        const cy = padY + row * stepY;

        // Subtle anodized lower-right rim highlight
        c.fillStyle = "rgba(255, 255, 255, 0.28)";
        c.beginPath();
        c.arc(cx + 1.4, cy + 1.4, r + 1.1, 0, Math.PI * 2);
        c.fill();

        // Deep matte recessed perforation hole
        c.fillStyle = "#141518";
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();

        // Subtle inner rim shadow
        c.strokeStyle = "rgba(0, 0, 0, 0.4)";
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
  };
}

export type ScreenState = {
  track: number;
  time: string;
  levels?: number[];
  spectrum?: Float32Array;
};

// Crisp 7-segment digit renderer with faint ghosted unlit segments (K.O. II style).
function drawSevenSeg(
  c: CanvasRenderingContext2D,
  digit: string,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  litColor: string,
  ghostColor: string,
) {
  // Segments: a(top), b(tr), c(br), d(bot), e(bl), f(tl), g(mid)
  const map: Record<string, number[]> = {
    "0": [1, 1, 1, 1, 1, 1, 0],
    "1": [0, 1, 1, 0, 0, 0, 0],
    "2": [1, 1, 0, 1, 1, 0, 1],
    "3": [1, 1, 1, 1, 0, 0, 1],
    "4": [0, 1, 1, 0, 0, 1, 1],
    "5": [1, 0, 1, 1, 0, 1, 1],
    "6": [1, 0, 1, 1, 1, 1, 1],
    "7": [1, 1, 1, 0, 0, 0, 0],
    "8": [1, 1, 1, 1, 1, 1, 1],
    "9": [1, 1, 1, 1, 0, 1, 1],
  };
  const segs = map[digit] ?? [0, 0, 0, 0, 0, 0, 0];
  const half = h / 2;
  const g = 2.5; // tiny gap between segments

  const rects: [number, number, number, number][] = [
    [x + t + g, y, w - 2 * t - 2 * g, t], // a
    [x + w - t, y + t + g, t, half - t - 1.5 * g], // b
    [x + w - t, y + half + 0.5 * g, t, half - t - 1.5 * g], // c
    [x + t + g, y + h - t, w - 2 * t - 2 * g, t], // d
    [x, y + half + 0.5 * g, t, half - t - 1.5 * g], // e
    [x, y + t + g, t, half - t - 1.5 * g], // f
    [x + t + g, y + half - t / 2, w - 2 * t - 2 * g, t], // g
  ];

  rects.forEach(([rx, ry, rw, rh], i) => {
    c.fillStyle = segs[i] ? litColor : ghostColor;
    c.fillRect(rx, ry, rw, rh);
  });
}

export function screenPrint(
  c: CanvasRenderingContext2D,
  state: ScreenState,
) {
  const w = c.canvas.width;
  const h = c.canvas.height;
  const s = w / 1024;
  c.save();
  c.scale(s, s);
  const vw = 1024;
  const vh = h / s;
  c.clearRect(0, 0, vw, vh);

  const white = "#f4f5ee";
  const orange = "#ff6028";
  const dim = "#283337";
  c.fillStyle = "#090a0d";
  c.fillRect(0, 0, vw, vh);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = 'bold 27px "Helvetica Neue", Arial, sans-serif';
  c.fillStyle = white;
  c.fillText("Track Number", 119, 36);
  c.fillText("Elapsed", 382, 36);
  const blue = "#50baff";
  const track = String(state.track).padStart(2, "0");
  [...track].forEach((digit, i) =>
    drawSevenSeg(c, digit, 65 + 59 * i, 65, 49, 100, 11, orange, "#291b16"),
  );

  // Fit longer sessions without dropping minute or second digits.
  c.save();
  const width = 263 + 59 * (state.time.length - 5);
  c.translate(382, 65);
  c.scale(263 / width, 1);
  let x = -width / 2;
  for (const digit of state.time) {
    if (digit === ":") {
      c.fillStyle = white;
      c.fillRect(x + 8, 24, 11, 11);
      c.fillRect(x + 8, 65, 11, 11);
      x += 37;
    } else {
      drawSevenSeg(c, digit, x, 0, 49, 100, 11, white, "#182024");
      x += 59;
    }
  }
  c.restore();

  c.font = 'bold 28px Menlo, monospace';
  ["L", "R"].forEach((label, i) => {
    const y = 32 + i * 36;
    c.fillStyle = white;
    c.fillText(label, 566, y);
    const lit = Math.round((state.levels?.[i] ?? 0) * 24);
    for (let j = 0; j < 24; j++) {
      c.fillStyle = j >= lit ? dim : j >= 20 ? orange : white;
      c.fillRect(590 + 17 * j, y - 11, 13, 22);
    }
  });

  // Match the analyser's logarithmic 30 Hz–18 kHz band edges.
  const left = 554;
  const span = 440;
  const base = 149;
  c.fillStyle = dim;
  for (const y of [99, 124, base]) c.fillRect(left, y, span, 2);
  c.font = 'bold 19px Menlo, monospace';
  for (const hz of [100, 1000, 10000]) {
    const tick = left + span * Math.log(hz / 30) / Math.log(600);
    c.fillStyle = dim;
    c.fillRect(tick, 91, 2, 65);
    c.fillStyle = "#97c9e8";
    c.fillText(hz === 100 ? "100" : hz === 1000 ? "1k" : "10k", tick, 172);
  }

  const wave = state.spectrum;
  if (wave?.length) {
    const step = span / wave.length;
    const height = (i: number) => base - wave[i] * 58;
    c.beginPath();
    c.moveTo(left, height(0));
    for (let i = 0; i < wave.length; i++) {
      const next = Math.min(i + 1, wave.length - 1);
      c.quadraticCurveTo(left + (i + 0.5) * step, height(i),
        left + (i + 1) * step, (height(i) + height(next)) / 2);
    }
    c.lineWidth = 5;
    c.strokeStyle = blue;
    c.stroke();
    c.lineTo(left + span, base);
    c.lineTo(left, base);
    const fill = c.createLinearGradient(0, 91, 0, base);
    fill.addColorStop(0, "#50baffaa");
    fill.addColorStop(1, "#168cff22");
    c.fillStyle = fill;
    c.fill();
  }
  c.restore();
}
