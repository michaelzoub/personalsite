import type { PlayerFrame } from "../src/app/player/scene";

export function render(
  canvas: HTMLCanvasElement,
  frame: PlayerFrame,
  report: (status: string, ready?: boolean) => void,
  signal: AbortSignal,
): Promise<void>;

export function renderContactAO(
  canvas: HTMLCanvasElement,
  frame: PlayerFrame,
  report: (status: string, ready?: boolean) => void,
  signal: AbortSignal,
): Promise<void>;
