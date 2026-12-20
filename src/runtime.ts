export type Phase = "ready" | "opening" | "won" | "reset";
export const flight = {
  time: 0,
  x: 0,
  y: 0,
  hover: 0,
  kick: 0,
  reduced: false,
};
export const small =
  matchMedia("(max-width: 700px)").matches ||
  navigator.hardwareConcurrency <= 4;
export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
export const burstTime = 2.12;
