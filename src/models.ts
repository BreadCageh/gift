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

export function bananaShape() {
  const profile: Point[] = [
    [-1.76, 0.49, 0],
    [-1.71, 0.41, 0],
    [-1.59, 0.23, 0],
    [-1.23, -0.19, 0.01],
    [-0.7, -0.51, 0.02],
    [0, -0.61, 0.02],
    [0.64, -0.46, 0],
    [1.08, -0.12, -0.03],
    [1.35, 0.33, 0],
    [1.44, 0.69, 0.06],
    [1.47, 0.96, 0.08],
    [1.63, 1.24, 0.1],
    [1.67, 1.29, 0.1],
  ];
  const spine = new T.CatmullRomCurve3(profile.map((p) => new V(...p)));
  const sizes = [
    0.001, 0.067, 0.135, 0.283, 0.364, 0.396, 0.367, 0.327, 0.228, 0.119, 0.099,
    0.149, 0.001,
  ];
  const radius = new T.CatmullRomCurve3(
    sizes.map((v, i) => new V(i, v, 0)),
    false,
    "catmullrom",
  );
  return surface(
    144,
    64,
    (t, s) => {
      const a = s * 2 * PI,
        tangent = spine.getTangent(t);
      const up = new V(-tangent.y, tangent.x, 0).normalize();
      const side = new V().crossVectors(tangent, up);
      const ridges =
        1 + 0.031 * cos(5 * a + 0.65 * t) + 0.009 * cos(10 * a + 1.3 * t);
      const r = radius.getPoint(t).y * ridges;
      return spine
        .getPoint(t)
        .addScaledVector(up, r * cos(a))
        .addScaledVector(side, r * 0.92 * sin(a));
    },
    true,
  );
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
