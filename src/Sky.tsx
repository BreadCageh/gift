import { useEffect, useRef } from "react";
import { flight, small, smooth, burstTime, clamp } from "./runtime";

function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// A domain-warped nebula is painted once per aspect ratio, separate from the
// moving dust. No bitmap backgrounds or downloaded environment maps.
function paintSky(canvas: HTMLCanvasElement, w: number, h: number) {
  const rand = random(303),
    noise = Float32Array.from({ length: 65536 }, rand);
  function n(x: number, y: number) {
    const X = Math.floor(x),
      Y = Math.floor(y),
      u = smooth(x - X),
      v = smooth(y - Y);
    const p = (X + 256 * Y) & 65535;
    return (
      (1 - v) * ((1 - u) * noise[p] + u * noise[(p + 1) & 65535]) +
      v * ((1 - u) * noise[(p + 256) & 65535] + u * noise[(p + 257) & 65535])
    );
  }
  const W = (canvas.width = small ? 360 : 800),
    H = (canvas.height = Math.round((W * h) / w));
  const c = canvas.getContext("2d", { willReadFrequently: true })!,
    img = c.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const u = (i % W) / W - 0.5,
      v = Math.floor(i / W) / H;
    let x = (u + 1) * 5,
      y = v * 4;
    y += n(x * 0.7, y * 0.8) * 0.72;
    let f = 0;
    for (let k = 0; k < 7; k++) {
      f += (n(x, y) - 0.5) * 0.57 ** k;
      x = x * 2.15 + 11;
      y = y * 2.15;
    }
    const line = v - 0.57 + u * 0.34 + Math.sin(u * 8) * 0.095 + f * 0.23;
    const haze =
      Math.exp(-line * line * 23) * (0.42 + f * 0.84) +
      0.36 * Math.exp(-line * line * 410) * (0.41 + f);
    const core = Math.exp(-((v - 0.52) ** 2 * 15 + u * u * 14));
    const intensity =
      Math.max(0, haze * 1.07 + 0.9 * core) *
      smooth(v * 3.4) *
      smooth((1 - v) * 4);
    img.data.set(
      [6 + 54 * intensity, 5 + 17 * intensity, 12 + 111 * intensity, 255],
      i * 4,
    );
  }
  c.putImageData(img, 0, 0);
}

function flare(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  purple = false,
) {
  c.save();
  c.translate(x, y);
  const fill = c.createRadialGradient(0, 0, 0, 0, 0, r * 2.8);
  const color = purple ? "186,128,255" : "255,173,35";
  fill.addColorStop(0, "rgba(" + color + ",.9)");
  fill.addColorStop(0.21, "rgba(" + color + ",.31)");
  fill.addColorStop(1, "rgba(" + color + ",0)");
  c.fillStyle = fill;
  c.fillRect(-r * 3, -r * 3, r * 6, r * 6);
  c.beginPath();
  c.scale(0.78, 1);
  c.moveTo(0, r);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0.12 * r, 0.12 * r, r, 0);
    c.rotate(-Math.PI / 2);
  }
  c.fillStyle = purple ? "#f6e5ff" : "#fff2a1";
  c.fill();
  c.restore();
}

function stream(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  ang: number,
  purple: boolean,
) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(r, r);
  const color = c.createLinearGradient(-0.36, 0, 0.4, 0);
  const colors = purple
    ? ["#6018a8", "#c797ff", "#7933e9", "#461299"]
    : ["#9f4d0b", "#ffe985", "#fbac24", "#8e430c"];
  colors.forEach((v, i) => color.addColorStop(i / 3, v));
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0.23, -1);
  c.bezierCurveTo(-1, -0.28, 1, 0.04, -0.26, 1);
  c.lineTo(0.11, 0.92);
  c.bezierCurveTo(1.34, 0.04, -0.6, -0.34, 0.6, -1.06);
  c.fill();
  c.restore();
}

export function Sky() {
  const sky = useRef<HTMLCanvasElement>(null!),
    dust = useRef<HTMLCanvasElement>(null!);
  useEffect(() => {
    const canvas = dust.current,
      c = canvas.getContext("2d", { willReadFrequently: true })!;
    let w = 0,
      h = 0,
      frame = 0,
      last = 0,
      elapsed = 0,
      slow = 0;
    const rand = random(65);
    const stars = Array.from({ length: small ? 410 : 1080 }, () => ({
      x: rand(),
      y: rand(),
      r: rand() ** 3,
      angle: rand() * 6.28,
      speed: rand(),
    }));
    let count = stars.length;
    const trail: { x: number; y: number; t: number }[] = [];
    function pointer(e: PointerEvent) {
      flight.x = (e.clientX / w) * 2 - 1;
      flight.y = (e.clientY / h) * 2 - 1;
      if (e.pointerType === "mouse" && !flight.reduced)
        trail.push({ x: e.clientX, y: e.clientY, t: elapsed });
    }
    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(devicePixelRatio, 1.6);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintSky(sky.current, w, h);
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const delta = now - last;
      if (delta < (flight.reduced ? 85 : 14)) return;
      last = now;
      if (delta > 39 && delta < 130 && ++slow % 36 === 0)
        count = Math.max(240, count * 0.77);
      if (!flight.reduced) elapsed += Math.min(0.06, delta / 1000);
      const t = elapsed,
        p = flight.time - burstTime,
        pull = smooth(flight.time / 2.1) * (1 - smooth(p / 0.76));
      const x = flight.reduced ? 0 : flight.x,
        y = flight.reduced ? 0 : flight.y;
      c.clearRect(0, 0, w, h);
      c.globalCompositeOperation = "lighter";
      const mid = h * 0.505;
      for (let i = 0; i < count; i++) {
        const s = stars[i],
          near = i % 5 === 0,
          depth = near ? 1 : 0.27;
        const u = s.x * w + Math.sin(t * 0.31 + s.angle) * 11 + x * 21 * depth;
        const v =
          (s.y * h - t * (2 + 6 * s.speed) * depth + y * 14 * depth + h * 100) %
          h;
        const move = flight.reduced ? 0 : pull * (i % 3 === 0 ? 1 : 0.6);
        const r = s.r * (near ? 2.45 : 1.04) + 0.35;
        const X = u + (w * 0.5 - u) * move,
          Y = v + (mid - v) * move;
        c.globalAlpha =
          (0.46 + 0.33 * Math.sin(s.angle + t * (0.8 + s.speed * 1.7))) *
          (near ? 0.94 : 0.87);
        c.fillStyle = near ? "#ffc04a" : i % 2 ? "#edc0ff" : "#b3a5ff";
        if (near && s.r > 0.5) {
          c.globalAlpha *= 0.084;
          c.beginPath();
          c.arc(X, Y, r * 2.3, 0, 6.29);
          c.fill();
          c.globalAlpha /= 0.084;
        }
        c.beginPath();
        c.arc(X, Y, r, 0, 6.29);
        c.fill();
        c.shadowBlur = 0;
      }
      const size = Math.min(w / 1040, h / 805, 1.4);
      const ornaments = [
        [0.29, 0.347, 15, 0],
        [0.698, 0.417, 19, 0],
        [0.332, 0.622, 9, 0],
        [0.72, 0.651, 8, 1],
        [0.164, 0.49, 9, 1],
        [0.84, 0.22, 7, 0],
        [0.58, 0.29, 5, 0],
        [0.225, 0.758, 5, 0],
        [0.812, 0.566, 6, 0],
        [0.254, 0.578, 15, 2],
        [0.76, 0.325, 14, 3],
        [0.386, 0.307, 8, 3],
        [0.673, 0.7, 10, 2],
        [0.11, 0.29, 12, 3],
        [0.887, 0.676, 13, 2],
      ];
      ornaments.forEach(([u, v, r, k], i) => {
        const offset = (u - 0.5) * (w < 700 ? 1.66 : 1) * w;
        const X = w / 2 + offset + size * (Math.sin(t * 0.9 + i) * 8 + x * 28);
        const Y = v * h + (Math.cos(t * 1.4 + i) * 7 + y * 17) * size;
        const R = r * Math.max(0.68, size);
        c.globalAlpha = (k >= 2 ? 0.89 : 0.82) + 0.11 * Math.sin(t * 2 + i);
        if (k < 2) flare(c, X, Y, R * (1 + 0.2 * Math.cos(i + t * 2)), k === 1);
        else stream(c, X, Y, R, Math.sin(i * 3 + t * 0.72) * 1.45, k === 3);
      });
      if (p > 0 && p < 1.88 && !flight.reduced)
        for (let i = 0; i < 130; i++) {
          const s = stars[i],
            dist = (1 - (1 - p / 1.88) ** 3) * h * (0.2 + 0.63 * s.speed);
          c.globalAlpha = clamp(1 - p / 1.88);
          flare(
            c,
            w * 0.5 + Math.cos(s.angle) * dist,
            mid + Math.sin(s.angle) * dist + p * p * 45,
            s.r * 6 + 1,
          );
        }
      while (trail.length && elapsed - trail[0].t > 0.4) trail.shift();
      if (!flight.reduced)
        trail.slice(-23).forEach(({ x, y, t }) => {
          c.globalAlpha = clamp(1 - (elapsed - t) / 0.4) * 0.64;
          c.fillStyle = "#ffda59";
          c.beginPath();
          c.arc(x, y + 30 * (elapsed - t), c.globalAlpha * 3, 0, 6.29);
          c.fill();
        });
      c.globalAlpha = 1;
    }
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", pointer);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return (
    <>
      <canvas className="sky" ref={sky} />
      <div className="vignette" />
      <canvas className="dust" ref={dust} />
    </>
  );
}
