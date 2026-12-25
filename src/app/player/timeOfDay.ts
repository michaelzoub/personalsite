import * as T from "three";

export type TimeLighting = {
  hour: number;
  label: string;
  sunPos: [number, number, number];
  sunColor: T.Color;
  sunIntensity: number;
  hemiSky: T.Color;
  hemiGround: T.Color;
  hemiIntensity: number;
  lampColor: T.Color;
  lampIntensity: number;
  daylightIntensity: number;
  softboxIntensity: number;
  envMultiplier: number;
  nightFactor: number;
};

type Stop = {
  hour: number;
  label: string;
  sunPos: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  lampColor: number;
  lampIntensity: number;
  daylightIntensity: number;
  softboxIntensity: number;
  envMultiplier: number;
  nightFactor: number;
};

// Continuous 24-hour lighting stops. Keeps turntable & controls readable at all hours.
const STOPS: Stop[] = [
  {
    hour: 0,
    label: "Night",
    sunPos: [-9.5, 6.2, 4.2],
    sunColor: 0x9ab8eb,
    sunIntensity: 0.58,
    hemiSky: 0x6c82ad,
    hemiGround: 0x453b35,
    hemiIntensity: 0.42,
    lampColor: 0xffa046,
    lampIntensity: 26,
    daylightIntensity: 48,
    softboxIntensity: 1.05,
    envMultiplier: 0.72,
    nightFactor: 1.0,
  },
  {
    hour: 5.5,
    label: "Dawn",
    sunPos: [-11.5, 4.2, 4.8],
    sunColor: 0xffa878,
    sunIntensity: 0.95,
    hemiSky: 0xd9c2c8,
    hemiGround: 0xa89284,
    hemiIntensity: 0.48,
    lampColor: 0xffae56,
    lampIntensity: 14,
    daylightIntensity: 145,
    softboxIntensity: 1.55,
    envMultiplier: 0.86,
    nightFactor: 0.25,
  },
  {
    hour: 8.5,
    label: "Morning",
    sunPos: [-8.2, 9.2, 3.6],
    sunColor: 0xfff0d8,
    sunIntensity: 1.18,
    hemiSky: 0xf4f6fa,
    hemiGround: 0xded9d2,
    hemiIntensity: 0.5,
    lampColor: 0xffbe73,
    lampIntensity: 6,
    daylightIntensity: 215,
    softboxIntensity: 1.9,
    envMultiplier: 0.98,
    nightFactor: 0.0,
  },
  {
    hour: 12.5,
    label: "Daytime",
    sunPos: [-3.2, 13.8, 2.2],
    sunColor: 0xfffaf2,
    sunIntensity: 1.32,
    hemiSky: 0xffffff,
    hemiGround: 0xe6e4e0,
    hemiIntensity: 0.56,
    lampColor: 0xffc88a,
    lampIntensity: 3,
    daylightIntensity: 255,
    softboxIntensity: 2.1,
    envMultiplier: 1.06,
    nightFactor: 0.0,
  },
  {
    hour: 17.5,
    label: "Golden hour",
    sunPos: [-10.8, 5.0, 4.6],
    sunColor: 0xffa64d,
    sunIntensity: 1.12,
    hemiSky: 0xefd2b4,
    hemiGround: 0xb5957a,
    hemiIntensity: 0.48,
    lampColor: 0xffaa4d,
    lampIntensity: 16,
    daylightIntensity: 195,
    softboxIntensity: 1.65,
    envMultiplier: 0.9,
    nightFactor: 0.1,
  },
  {
    hour: 19.8,
    label: "Evening",
    sunPos: [-10.2, 5.5, 4.4],
    sunColor: 0x94aad8,
    sunIntensity: 0.68,
    hemiSky: 0x7b96c4,
    hemiGround: 0x5c4f46,
    hemiIntensity: 0.44,
    lampColor: 0xffa348,
    lampIntensity: 24,
    daylightIntensity: 72,
    softboxIntensity: 1.18,
    envMultiplier: 0.76,
    nightFactor: 0.72,
  },
  {
    hour: 22.0,
    label: "Night",
    sunPos: [-9.5, 6.2, 4.2],
    sunColor: 0x9ab8eb,
    sunIntensity: 0.58,
    hemiSky: 0x6c82ad,
    hemiGround: 0x453b35,
    hemiIntensity: 0.42,
    lampColor: 0xffa046,
    lampIntensity: 26,
    daylightIntensity: 48,
    softboxIntensity: 1.05,
    envMultiplier: 0.72,
    nightFactor: 1.0,
  },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function getLocalHour(date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

export function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function sampleTimeLighting(rawHour: number): TimeLighting {
  const hour = ((rawHour % 24) + 24) % 24;

  // Find surrounding stops with wrap-around at 24 -> 0
  let i = STOPS.length - 1;
  for (let k = 0; k < STOPS.length; k++) {
    if (STOPS[k].hour <= hour) i = k;
  }
  const a = STOPS[i];
  const b = STOPS[(i + 1) % STOPS.length];
  const span = b.hour > a.hour ? b.hour - a.hour : 24 - a.hour + b.hour;
  const elapsed = hour >= a.hour ? hour - a.hour : 24 - a.hour + hour;
  const rawT = span > 0 ? elapsed / span : 0;
  // Smoothstep for organic continuous transitions
  const t = rawT * rawT * (3 - 2 * rawT);

  const sunColor = new T.Color(a.sunColor).lerp(new T.Color(b.sunColor), t);
  const hemiSky = new T.Color(a.hemiSky).lerp(new T.Color(b.hemiSky), t);
  const hemiGround = new T.Color(a.hemiGround).lerp(
    new T.Color(b.hemiGround),
    t,
  );
  const lampColor = new T.Color(a.lampColor).lerp(new T.Color(b.lampColor), t);

  return {
    hour,
    label: t < 0.5 ? a.label : b.label,
    sunPos: [
      lerp(a.sunPos[0], b.sunPos[0], t),
      lerp(a.sunPos[1], b.sunPos[1], t),
      lerp(a.sunPos[2], b.sunPos[2], t),
    ],
    sunColor,
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    hemiSky,
    hemiGround,
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    lampColor,
    lampIntensity: lerp(a.lampIntensity, b.lampIntensity, t),
    daylightIntensity: lerp(a.daylightIntensity, b.daylightIntensity, t),
    softboxIntensity: lerp(a.softboxIntensity, b.softboxIntensity, t),
    envMultiplier: lerp(a.envMultiplier, b.envMultiplier, t),
    nightFactor: lerp(a.nightFactor, b.nightFactor, t),
  };
}
