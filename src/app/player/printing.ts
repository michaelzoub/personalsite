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
    c.fillStyle = symbol === "play" || symbol === "pause" ? "#ff521a" : "#e6e5e0";
    c.translate(128, 128);
    if (symbol === "pause") {
      c.fillRect(-20, -24, 12, 48);
      c.fillRect(8, -24, 12, 48);
      c.restore();
      return;
    }
    if (symbol === "previous") c.scale(-1, 1);
    c.beginPath();
    c.moveTo(-20, -24);
    c.lineTo(18, 0);
    c.lineTo(-20, 24);
    c.closePath();
    c.fill();
    if (symbol !== "play") c.fillRect(19, -24, 7, 48);
    c.restore();
  };
}

export function portLabelPrint(text: string, bg: string, fg: string) {
  return (c: CanvasRenderingContext2D) => {
    const w = c.canvas.width;
    const h = c.canvas.height;
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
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
  playing: boolean;
  rpm?: string;
  side?: string;
  track?: string;
  time?: string;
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

  // Smoked obsidian OLED glass background.
  c.fillStyle = "#090a0d";
  c.fillRect(0, 0, vw, vh);

  const ghost = "rgba(255, 255, 255, 0.08)";
  const litWhite = "#f4f3ee";
  const teOrange = "#ff4514";
  const teCyan = "#2ec4ff";
  const teAmber = "#ffaa1d";

  // --- LEFT ZONE: Side badge, stereo rings, and segmented mini VU meter ---
  c.font = '700 24px "Helvetica Neue", Arial, sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";

  // Active white pill badge
  c.fillStyle = litWhite;
  c.fillRect(34, 28, 58, 34);
  c.fillStyle = "#090a0d";
  c.fillText(state.side ?? "A1", 63, 46);

  // Ghosted inactive badge
  c.fillStyle = ghost;
  c.fillRect(102, 28, 34, 34);

  // Stereo overlapping rings icon (orange + cyan)
  c.lineWidth = 3.5;
  c.strokeStyle = teOrange;
  c.beginPath();
  c.arc(52, 134, 14, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = teCyan;
  c.beginPath();
  c.arc(70, 134, 14, 0, Math.PI * 2);
  c.stroke();

  // Segmented mini VU / level meter (2 columns)
  for (let col = 0; col < 2; col++) {
    const bx = 178 + col * 24;
    for (let row = 0; row < 6; row++) {
      const by = 148 - row * 22;
      const lit = state.playing ? row < (col === 0 ? 5 : 4) : row === 0;
      c.fillStyle = !lit
        ? ghost
        : row >= 4
          ? teOrange
          : row >= 2
            ? teCyan
            : litWhite;
      c.fillRect(bx, by, 15, 14);
    }
  }

  // --- CENTER ZONE: Crisp 7-segment time display + transport & RPM ---
  const timeStr = state.time ?? "00:00";
  const [m0, m1, , s0, s1] = timeStr.padEnd(5, "0").split("");
  const segY = 24;
  const segW = 48;
  const segH = 92;
  const segT = 9.5;
  drawSevenSeg(c, m0, 294, segY, segW, segH, segT, litWhite, ghost);
  drawSevenSeg(c, m1, 356, segY, segW, segH, segT, litWhite, ghost);

  // Colon dots
  c.fillStyle = litWhite;
  c.fillRect(420, segY + 25, 9, 9);
  c.fillRect(420, segY + 58, 9, 9);

  drawSevenSeg(c, s0, 444, segY, segW, segH, segT, litWhite, ghost);
  drawSevenSeg(c, s1, 506, segY, segW, segH, segT, litWhite, ghost);

  // Bottom center transport dot, play triangle, and RPM readout
  c.fillStyle = state.playing ? teOrange : ghost;
  c.beginPath();
  c.arc(312, 150, 12, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = state.playing ? litWhite : ghost;
  c.beginPath();
  c.moveTo(342, 137);
  c.lineTo(364, 150);
  c.lineTo(342, 163);
  c.closePath();
  c.fill();

  c.font = '700 24px "SF Mono", Menlo, monospace';
  c.textAlign = "left";
  c.fillStyle = litWhite;
  c.fillText("33⅓", 394, 151);
  c.fillStyle = ghost;
  c.fillText("45", 468, 151);
  c.fillStyle = teAmber;
  c.font = '600 16px "Helvetica Neue", Arial, sans-serif';
  c.fillText("RPM", 512, 151);

  // --- RIGHT ZONE: 4-quadrant segmented circular platter ring ---
  const cx = 772;
  const cy = 96;
  const rOut = 54;
  const rIn = 27;
  const quads: [number, number, string][] = [
    [-Math.PI * 0.92, -Math.PI * 0.08, teOrange],
    [Math.PI * 0.08, Math.PI * 0.44, teCyan],
    [Math.PI * 0.54, Math.PI * 0.92, litWhite],
  ];
  quads.forEach(([a0, a1, col]) => {
    c.beginPath();
    c.arc(cx, cy, rOut, a0, a1);
    c.arc(cx, cy, rIn, a1, a0, true);
    c.closePath();
    c.fillStyle = state.playing ? col : ghost;
    c.fill();
  });
  c.fillStyle = state.playing ? teAmber : ghost;
  c.beginPath();
  c.arc(cx, cy, 8, 0, Math.PI * 2);
  c.fill();

  // Right-edge micro dot-matrix indicator column
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 2; col++) {
      c.fillStyle =
        r < 2 ? teCyan : r < 4 ? litWhite : r === 4 ? teOrange : ghost;
      c.fillRect(906 + col * 16, 32 + r * 22, 10, 12);
    }
  }

  c.restore();
}
