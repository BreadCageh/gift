import * as T from "three";

const { PI, cos, sin, exp, pow, abs } = Math;
const V = T.Vector3;
type Point = [number, number, number];

// A small HDR studio. Long rectangular softboxes leave distinct satin reflections
// along the ribbon folds, even when the box turns away from the key light.
export function studio() {
  const w = 512,
    h = 256;
  const pixels = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h;
      let r = 0.14,
        g = 0.12,
        b = 0.18;
      function panel(
        x: number,
        y: number,
        dx: number,
        dy: number,
        R: number,
        G: number,
        B: number,
      ) {
        const d = exp(-pow((u - x) / dx, 8) - pow((v - y) / dy, 6));
        r += d * R;
        g += d * G;
        b += d * B;
      }
      panel(0.12, 0.64, 0.04, 0.22, 6, 4, 8);
      panel(0.35, 0.52, 0.025, 0.26, 6, 5, 4);
      panel(0.53, 0.69, 0.085, 0.12, 4, 3.8, 3.5);
      panel(0.68, 0.57, 0.028, 0.27, 9, 8, 7);
      panel(0.82, 0.59, 0.06, 0.22, 2.4, 2.2, 2.8);
      panel(0.92, 0.44, 0.012, 0.16, 10, 8, 6);
      panel(0.5, 0.91, 0.49, 0.07, 4, 4, 5);
      panel(0.5, 0.28, 0.49, 0.05, 1, 0.65, 1.4);
      pixels.set([r, g, b, 1], (j * w + i) * 4);
    }
  const map = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}

// Parametric surfaces share vertices along each row, including a closed seam
// on the banana, so the metallic highlights flow continuously.
function surface(
  rows: number,
  cols: number,
  sample: (t: number, s: number) => T.Vector3,
  closed = false,
) {
  const pos: number[] = [],
    indices: number[] = [];
  const stride = closed ? cols : cols + 1;
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j < stride; j++) {
      pos.push(...sample(i / rows, j / cols).toArray());
      const a = i * stride + j,
        b = i * stride + ((j + 1) % stride);
      if (i < rows && j < cols)
        indices.push(a, b, a + stride, b, b + stride, a + stride);
    }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function ribbon(
  points: Point[],
  width: number,
  twist: (t: number) => number,
  tail = false,
) {
  const path = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
  const frame = path.computeFrenetFrames(100, false);
  const axis = new V(0, 0, 1).projectOnPlane(frame.tangents[0]).normalize();
  const offset = Math.atan2(
    axis.dot(frame.binormals[0]),
    axis.dot(frame.normals[0]),
  );
  function sample(t: number, s: number) {
    const i = Math.round(t * 100),
      a = twist(t) + offset;
    const side = frame.normals[i].clone().applyAxisAngle(frame.tangents[i], a);
    const normal = new V().crossVectors(side, frame.tangents[i]);
    const f = s * 2 - 1,
      fold = tail ? 1 - t : pow(abs(cos(t * PI)), 6);
    const hem = exp(-pow((abs(f) - 0.91) / 0.042, 2)) * 0.007;
    const bump = 0.032 * (1 - f * f) + 0.018 * fold * sin(f * 6 + 2 * t) + hem;
    const p = path
      .getPointAt(t)
      .addScaledVector(side, width * f * 0.5 * (1 - 0.28 * fold))
      .addScaledVector(normal, bump);
    if (tail) p.addScaledVector(frame.tangents[i], pow(t, 10) * abs(f) * 0.14);
    return p;
  }
  return surface(100, 40, sample);
}

export function bowParts() {
  return [
    ribbon(
      [
        [0, 0.19, 0],
        [-0.42, 0.63, -0.04],
        [-0.99, 0.76, -0.07],
        [-1.27, 0.46, 0.02],
        [-1.08, 0.22, 0.12],
        [-0.53, 0.145, 0.11],
        [0, 0.21, 0],
      ],
      0.64,
      (t) => -0.52 + 1.81 * t - 0.83 * sin(t * PI),
    ),
    ribbon(
      [
        [0, 0.2, 0],
        [0.47, 0.66, -0.08],
        [1.04, 0.81, -0.12],
        [1.31, 0.53, -0.01],
        [1.13, 0.25, 0.08],
        [0.56, 0.14, 0.12],
        [0, 0.16, 0.03],
      ],
      0.65,
      (t) => 0.54 - 1.84 * t + 0.94 * sin(t * PI),
    ),
    ribbon(
      [
        [-0.05, 0.14, 0.06],
        [-0.45, 0.19, 0.5],
        [-0.68, 0.14, 1],
        [-0.77, 0.035, 1.29],
        [-0.85, -0.37, 1.43],
        [-1.09, -0.71, 1.52],
      ],
      0.436,
      (t) => -0.23 + 0.29 * t,
      true,
    ),
    ribbon(
      [
        [0.06, 0.12, 0],
        [0.55, 0.16, 0.35],
        [1.14, 0.11, 0.58],
        [1.38, 0.03, 0.69],
        [1.53, -0.33, 0.75],
        [1.68, -0.58, 0.81],
      ],
      0.453,
      (t) => 0.27 - 0.44 * t,
      true,
    ),
  ];
}

// Each ring stores the centre of the fruit and the radius of its peel.
// Closely spaced rings define the flared neck and tiny blossom at the tip.
export function bananaShape() {
  const rings = [
    [-1.89, 0.38, 0, 0],
    [-1.85, 0.33, 0, 0.082],
    [-1.77, 0.25, 0, 0.105],
    [-1.59, 0.065, 0.016, 0.205],
    [-1.23, -0.224, 0.052, 0.333],
    [-0.72, -0.44, 0.079, 0.419],
    [-0.1, -0.51, 0.055, 0.468],
    [0.48, -0.396, -0.012, 0.448],
    [0.96, -0.13, -0.054, 0.391],
    [1.29, 0.274, -0.04, 0.308],
    [1.44, 0.62, 0.01, 0.208],
    [1.465, 0.84, 0.04, 0.134],
    [1.43, 1.055, 0.061, 0.111],
    [1.36, 1.234, 0.069, 0.14],
    [1.344, 1.27, 0.071, 0.151],
    [1.331, 1.3, 0.073, 0.141],
    [1.325, 1.314, 0.074, 0],
  ];
  const path = new T.CatmullRomCurve3(rings.map(([x, y, z]) => new V(x, y, z)));
  const width = new T.CatmullRomCurve3(
    rings.map((r, i) => new V(i, r[3], 0)),
    false,
    "catmullrom",
  );
  const rows = 192,
    cols = 72;
  const colors: number[] = [];
  const base = new T.Color("#ffca34"),
    amber = new T.Color("#da6a08"),
    champagne = new T.Color("#ffed94");
  const shell = surface(
    rows,
    cols,
    (t, s) => {
      const a = 2 * PI * s,
        tangent = path.getTangent(t);
      const up = new V(-tangent.y, tangent.x, 0).normalize();
      const side = new V().crossVectors(tangent, up);
      const line = 5 * a + 0.95 * t - 0.28;
      const facet = cos(line);
      const r =
        width.getPoint(t).y * (1 + 0.025 * facet + 0.0045 * cos(2 * line));
      // Deeper amber along the underside, pale gold on the five raised ribs.
      const color = base
        .clone()
        .lerp(amber, 0.42 * Math.max(0, -cos(a)) + (0.23 * (1 - facet)) / 2)
        .lerp(
          champagne,
          0.21 * Math.max(0, cos(a)) + 0.12 * pow((1 + facet) / 2, 5),
        );
      if (t > 0.94 || t < 0.095) color.lerp(amber, 0.52);
      colors.push(color.r, color.g, color.b);
      return path
        .getPoint(t)
        .addScaledVector(up, r * cos(a))
        .addScaledVector(side, r * 0.92 * sin(a));
    },
    true,
  );
  shell.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return shell;
}

export function sparkleShape() {
  const shape = new T.Shape();
  shape.moveTo(0, 1);
  shape.quadraticCurveTo(0.1, 0.12, 0.79, 0);
  shape.quadraticCurveTo(0.1, -0.12, 0, -1);
  shape.quadraticCurveTo(-0.1, -0.12, -0.79, 0);
  shape.quadraticCurveTo(-0.1, 0.12, 0, 1);
  return new T.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelSegments: 3,
    bevelSize: 0.04,
    bevelThickness: 0.07,
  });
}
