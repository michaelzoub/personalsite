export function render(
  canvas: HTMLCanvasElement,
  frame: import("../../src/app/player/scene").PlayerFrame,
  report: (s: string, ready?: boolean) => void,
  signal: AbortSignal,
): Promise<void>;
