import type { Space3DSolidKind, Vec3 } from './space3d-types'
import { v3, v3Add, v3Cross, v3Dot, v3Sub } from './space3d-math'

export type Solid3DLabel = [string, string, string, string, string]

export type Solid3DMeta = {
  kind: Space3DSolidKind
  label: Solid3DLabel
  defaultA: number
  defaultB: number
  defaultH: number
  fields: { key: 'a' | 'b' | 'h'; label: Solid3DLabel }[]
  formula: string
}

export const SPACE3D_SOLIDS_META: readonly Solid3DMeta[] = [
  {
    kind: 'cube',
    label: ['Hình lập phương', 'Cube', '正方体', '立方体', '정육면체'],
    defaultA: 2.8,
    defaultB: 2.8,
    defaultH: 2.8,
    fields: [{ key: 'a', label: ['Cạnh a', 'Edge a', '棱长 a', '辺 a', '모서리 a'] }],
    formula: 'V = a³, S_tp = 6a²',
  },
  {
    kind: 'box',
    label: ['Hình hộp chữ nhật', 'Rectangular box', '长方体', '直方体', '직육면체'],
    defaultA: 3.2,
    defaultB: 2.2,
    defaultH: 2.6,
    fields: [
      { key: 'a', label: ['Dài a', 'Length a', '长 a', '長さ a', '길이 a'] },
      { key: 'b', label: ['Rộng b', 'Width b', '宽 b', '幅 b', '너비 b'] },
      { key: 'h', label: ['Cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = a·b·h',
  },
  {
    kind: 'square-pyramid',
    label: ['Chóp tứ giác đều', 'Square pyramid', '正四棱锥', '正四角錐', '정사각뿔'],
    defaultA: 3.0,
    defaultB: 3.0,
    defaultH: 3.6,
    fields: [
      { key: 'a', label: ['Cạnh đáy a', 'Base a', '底边 a', '底辺 a', '밑변 a'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = ⅓·a²·h',
  },
  {
    kind: 'tetra',
    label: ['Tứ diện đều', 'Regular tetrahedron', '正四面体', '正四面体', '정사면체'],
    defaultA: 3.4,
    defaultB: 3.4,
    defaultH: 3.2,
    fields: [{ key: 'a', label: ['Cạnh a', 'Edge a', '棱长 a', '辺 a', '모서리 a'] }],
    formula: 'V = a³√2 / 12',
  },
  {
    kind: 'tri-prism',
    label: ['Lăng trụ tam giác', 'Triangular prism', '三棱柱', '三角柱', '삼각기둥'],
    defaultA: 3.0,
    defaultB: 3.0,
    defaultH: 3.2,
    fields: [
      { key: 'a', label: ['Cạnh đáy a', 'Base a', '底边 a', '底辺 a', '밑변 a'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = S_đáy · h',
  },
  {
    kind: 'hex-prism',
    label: ['Lăng trụ lục giác', 'Hexagonal prism', '六棱柱', '六角柱', '육각기둥'],
    defaultA: 1.8,
    defaultB: 1.8,
    defaultH: 3.2,
    fields: [
      { key: 'a', label: ['Cạnh đáy a', 'Base a', '底边 a', '底辺 a', '밑변 a'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = (3√3/2)a²·h',
  },
  {
    kind: 'frustum',
    label: ['Chóp cụt tứ giác', 'Square frustum', '正四棱台', '四角錐台', '사각뿔대'],
    defaultA: 3.4,
    defaultB: 1.8,
    defaultH: 2.8,
    fields: [
      { key: 'a', label: ['Đáy lớn a', 'Bottom a', '下底 a', '下底 a', '아랫변 a'] },
      { key: 'b', label: ['Đáy nhỏ b', 'Top b', '上底 b', '上底 b', '윗변 b'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = ⅓·h(S₁ + S₂ + √(S₁S₂))',
  },
  {
    kind: 'cylinder',
    label: ['Hình trụ tròn xoay', 'Cylinder', '圆柱', '円柱', '원기둥'],
    defaultA: 1.5,
    defaultB: 1.5,
    defaultH: 3.4,
    fields: [
      { key: 'a', label: ['Bán kính R', 'Radius R', '半径 R', '半径 R', '반지름 R'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = πR²h, S_xq = 2πRh',
  },
  {
    kind: 'cone',
    label: ['Hình nón tròn xoay', 'Cone', '圆锥', '円錐', '원뿔'],
    defaultA: 1.7,
    defaultB: 1.7,
    defaultH: 3.6,
    fields: [
      { key: 'a', label: ['Bán kính R', 'Radius R', '半径 R', '半径 R', '반지름 R'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = ⅓·πR²h, S_xq = πRl',
  },
  {
    kind: 'cone-frustum',
    label: ['Hình nón cụt', 'Truncated cone', '圆台', '円錐台', '원뿔대'],
    defaultA: 1.9,
    defaultB: 1.0,
    defaultH: 2.8,
    fields: [
      { key: 'a', label: ['Bán kính lớn R', 'Bottom R', '下半径 R', '下半径 R', '아래 반지름 R'] },
      { key: 'b', label: ['Bán kính nhỏ r', 'Top r', '上半径 r', '上半径 r', '위 반지름 r'] },
      { key: 'h', label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'] },
    ],
    formula: 'V = ⅓·πh(R² + Rr + r²)',
  },
  {
    kind: 'sphere',
    label: ['Mặt cầu / Hình cầu', 'Sphere', '球', '球', '구'],
    defaultA: 2.0,
    defaultB: 2.0,
    defaultH: 2.0,
    fields: [{ key: 'a', label: ['Bán kính R', 'Radius R', '半径 R', '半径 R', '반지름 R'] }],
    formula: 'V = ⁴⁄₃·πR³, S = 4πR²',
  },
  {
    kind: 'octa',
    label: ['Bát diện đều', 'Octahedron', '正八面体', '正八面体', '정팔면체'],
    defaultA: 2.6,
    defaultB: 2.6,
    defaultH: 2.6,
    fields: [{ key: 'a', label: ['Cạnh a', 'Edge a', '棱长 a', '辺 a', '모서리 a'] }],
    formula: 'V = a³√2 / 3',
  },
]

export function solid3DMeta(kind: Space3DSolidKind): Solid3DMeta {
  return SPACE3D_SOLIDS_META.find((item) => item.kind === kind) ?? SPACE3D_SOLIDS_META[0]
}

export type Solid3DMesh = {
  /** Toàn bộ đỉnh của khối trong không gian Oxyz. */
  vertices: Vec3[]
  /** Nhãn chuẩn Hình học không gian (ví dụ A, B, C, D, S, A'...). */
  vertexLabels: string[]
  /** Chỉ số đỉnh góc chính (dùng cho bắt điểm và nhãn; khác với các điểm lấy mẫu của vòng tròn). */
  keyVertexIndices: number[]
  /** Danh sách mặt đa giác (chỉ số đỉnh sắp theo chiều ngược kim đồng hồ khi nhìn từ ngoài). */
  faces: number[][]
  /** Cạnh đa diện (các cặp chỉ số đỉnh, kèm danh sách mặt kề nhau để tính nét khuất tự động). */
  edges: { a: number; b: number; adjacentFaces: number[] }[]
  /** Các đoạn trục / đường cao đặc trưng (ví dụ trục OO' hình trụ, đường cao SO hình chóp). */
  axisLines?: { a: Vec3; b: Vec3; dashed: boolean; labelA?: string; labelB?: string }[]
  /** Nếu là khối tròn xoay, lưu thông số để vẽ mượt các đường sinh biên & vòng tròn khuất/thấy. */
  curved?:
    | { type: 'cylinder'; center: Vec3; r: number; h: number }
    | { type: 'cone'; center: Vec3; r: number; h: number }
    | { type: 'cone-frustum'; center: Vec3; rBottom: number; rTop: number; h: number }
    | { type: 'sphere'; center: Vec3; r: number }
}

/** Đảm bảo mọi mặt của đa diện lồi đều có pháp tuyến hướng RA NGOÀI (tính từ tâm đa diện). */
function orientOutwardFaces(vertices: Vec3[], rawFaces: number[][]): number[][] {
  if (vertices.length === 0) return rawFaces
  let cx = 0
  let cy = 0
  let cz = 0
  for (const p of vertices) {
    cx += p.x
    cy += p.y
    cz += p.z
  }
  const centroid = v3(cx / vertices.length, cy / vertices.length, cz / vertices.length)
  return rawFaces.map((face) => {
    if (face.length < 3) return face
    const a = vertices[face[0]]
    const b = vertices[face[1]]
    const c = vertices[face[2]]
    const n = v3Cross(v3Sub(b, a), v3Sub(c, a))
    let fx = 0
    let fy = 0
    let fz = 0
    for (const idx of face) {
      fx += vertices[idx].x
      fy += vertices[idx].y
      fz += vertices[idx].z
    }
    const faceCenter = v3(fx / face.length, fy / face.length, fz / face.length)
    const out = v3Sub(faceCenter, centroid)
    return v3Dot(n, out) >= 0 ? face : face.slice().reverse()
  })
}

function buildPolyhedron(
  vertices: Vec3[],
  vertexLabels: string[],
  rawFaces: number[][],
  axisLines?: Solid3DMesh['axisLines'],
): Solid3DMesh {
  const faces = orientOutwardFaces(vertices, rawFaces)
  const edgeMap = new Map<string, { a: number; b: number; adjacentFaces: number[] }>()
  faces.forEach((face, fi) => {
    for (let i = 0; i < face.length; i += 1) {
      const ia = face[i]
      const ib = face[(i + 1) % face.length]
      const key = ia < ib ? `${ia}-${ib}` : `${ib}-${ia}`
      const entry = edgeMap.get(key) ?? { a: Math.min(ia, ib), b: Math.max(ia, ib), adjacentFaces: [] }
      entry.adjacentFaces.push(fi)
      edgeMap.set(key, entry)
    }
  })
  return {
    vertices,
    vertexLabels,
    keyVertexIndices: vertices.map((_, i) => i),
    faces,
    edges: Array.from(edgeMap.values()),
    axisLines,
  }
}

export function buildSolid3DMesh(
  kind: Space3DSolidKind,
  center: Vec3,
  a: number,
  b: number,
  h: number,
): Solid3DMesh {
  const shift = (p: Vec3) => v3Add(center, p)

  if (kind === 'cube' || kind === 'box') {
    const lx = kind === 'cube' ? a : a
    const ly = kind === 'cube' ? a : b
    const lz = kind === 'cube' ? a : h
    const hx = lx / 2
    const hy = ly / 2
    // Đáy ABCD nằm trên z = center.z, đỉnh A'B'C'D' ở z = center.z + lz
    const verts: Vec3[] = [
      shift(v3(hx, -hy, 0)),   // 0: A (trước-trái)
      shift(v3(hx, hy, 0)),    // 1: B (trước-phải)
      shift(v3(-hx, hy, 0)),   // 2: C (sau-phải)
      shift(v3(-hx, -hy, 0)),  // 3: D (sau-trái)
      shift(v3(hx, -hy, lz)),  // 4: A'
      shift(v3(hx, hy, lz)),   // 5: B'
      shift(v3(-hx, hy, lz)),  // 6: C'
      shift(v3(-hx, -hy, lz)), // 7: D'
    ]
    const labels = ['A', 'B', 'C', 'D', "A'", "B'", "C'", "D'"]
    const faces = [
      [0, 3, 2, 1], // đáy
      [4, 5, 6, 7], // nắp
      [0, 1, 5, 4], // mặt trước
      [1, 2, 6, 5], // mặt phải
      [2, 3, 7, 6], // mặt sau
      [3, 0, 4, 7], // mặt trái
    ]
    return buildPolyhedron(verts, labels, faces)
  }

  if (kind === 'square-pyramid') {
    const ha = a / 2
    const verts: Vec3[] = [
      shift(v3(ha, -ha, 0)),  // 0: A
      shift(v3(ha, ha, 0)),   // 1: B
      shift(v3(-ha, ha, 0)),  // 2: C
      shift(v3(-ha, -ha, 0)), // 3: D
      shift(v3(0, 0, h)),     // 4: S
    ]
    const faces = [
      [0, 3, 2, 1],
      [0, 1, 4],
      [1, 2, 4],
      [2, 3, 4],
      [3, 0, 4],
    ]
    return buildPolyhedron(verts, ['A', 'B', 'C', 'D', 'S'], faces, [
      { a: shift(v3(0, 0, h)), b: shift(v3(0, 0, 0)), dashed: true, labelB: 'O' },
    ])
  }

  if (kind === 'tetra') {
    const r = a / Math.sqrt(3)
    const height = Math.sqrt(2 / 3) * a
    const verts: Vec3[] = [
      shift(v3(r * Math.cos(Math.PI * 0.25), r * Math.sin(Math.PI * 0.25), 0)),             // B
      shift(v3(r * Math.cos(Math.PI * 0.25 + (2 * Math.PI) / 3), r * Math.sin(Math.PI * 0.25 + (2 * Math.PI) / 3), 0)), // C
      shift(v3(r * Math.cos(Math.PI * 0.25 + (4 * Math.PI) / 3), r * Math.sin(Math.PI * 0.25 + (4 * Math.PI) / 3), 0)), // A
      shift(v3(0, 0, height)), // S
    ]
    // Đổi thứ tự để A, B, C thuận mắt
    const ordered = [verts[2], verts[0], verts[1], verts[3]]
    const faces = [
      [0, 2, 1],
      [0, 1, 3],
      [1, 2, 3],
      [2, 0, 3],
    ]
    return buildPolyhedron(ordered, ['A', 'B', 'C', 'S'], faces, [
      { a: ordered[3], b: shift(v3(0, 0, 0)), dashed: true, labelB: 'G' },
    ])
  }

  if (kind === 'tri-prism') {
    const r = a / Math.sqrt(3)
    const angles = [-Math.PI * 0.65, Math.PI * 0.02, Math.PI * 0.68]
    const bot = angles.map((t) => shift(v3(r * Math.cos(t), r * Math.sin(t), 0)))
    const top = angles.map((t) => shift(v3(r * Math.cos(t), r * Math.sin(t), h)))
    const verts = [...bot, ...top]
    const faces = [
      [0, 2, 1],
      [3, 4, 5],
      [0, 1, 4, 3],
      [1, 2, 5, 4],
      [2, 0, 3, 5],
    ]
    return buildPolyhedron(verts, ['A', 'B', 'C', "A'", "B'", "C'"], faces)
  }

  if (kind === 'hex-prism') {
    const bot: Vec3[] = []
    const top: Vec3[] = []
    for (let i = 0; i < 6; i += 1) {
      const t = (i * Math.PI) / 3
      bot.push(shift(v3(a * Math.cos(t), a * Math.sin(t), 0)))
      top.push(shift(v3(a * Math.cos(t), a * Math.sin(t), h)))
    }
    const verts = [...bot, ...top]
    const faces: number[][] = [
      [0, 5, 4, 3, 2, 1],
      [6, 7, 8, 9, 10, 11],
    ]
    for (let i = 0; i < 6; i += 1) {
      const j = (i + 1) % 6
      faces.push([i, j, 6 + j, 6 + i])
    }
    return buildPolyhedron(
      verts,
      ['A', 'B', 'C', 'D', 'E', 'F', "A'", "B'", "C'", "D'", "E'", "F'"],
      faces,
    )
  }

  if (kind === 'frustum') {
    const ha = a / 2
    const hb = Math.min(a * 0.92, b) / 2
    const verts: Vec3[] = [
      shift(v3(ha, -ha, 0)),
      shift(v3(ha, ha, 0)),
      shift(v3(-ha, ha, 0)),
      shift(v3(-ha, -ha, 0)),
      shift(v3(hb, -hb, h)),
      shift(v3(hb, hb, h)),
      shift(v3(-hb, hb, h)),
      shift(v3(-hb, -hb, h)),
    ]
    const faces = [
      [0, 3, 2, 1],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
    ]
    return buildPolyhedron(verts, ['A', 'B', 'C', 'D', "A'", "B'", "C'", "D'"], faces)
  }

  if (kind === 'octa') {
    const r = a / Math.SQRT2
    const midZ = r
    const verts: Vec3[] = [
      shift(v3(r, 0, midZ)),   // 0: A
      shift(v3(0, r, midZ)),   // 1: B
      shift(v3(-r, 0, midZ)),  // 2: C
      shift(v3(0, -r, midZ)),  // 3: D
      shift(v3(0, 0, 2 * r)),  // 4: S
      shift(v3(0, 0, 0)),      // 5: S'
    ]
    const faces = [
      [0, 1, 4],
      [1, 2, 4],
      [2, 3, 4],
      [3, 0, 4],
      [1, 0, 5],
      [2, 1, 5],
      [3, 2, 5],
      [0, 3, 5],
    ]
    return buildPolyhedron(verts, ['A', 'B', 'C', 'D', 'S', "S'"], faces)
  }

  // Các khối tròn xoay: giữ điểm đặc trưng (tâm đáy, đỉnh, 4 điểm biên) để bắt điểm 3D chuẩn
  if (kind === 'cylinder') {
    const r = a
    const verts: Vec3[] = [
      shift(v3(0, 0, 0)), // 0: O
      shift(v3(0, 0, h)), // 1: O'
      shift(v3(r, 0, 0)),
      shift(v3(-r, 0, 0)),
      shift(v3(0, r, 0)),
      shift(v3(0, -r, 0)),
      shift(v3(r, 0, h)),
      shift(v3(-r, 0, h)),
      shift(v3(0, r, h)),
      shift(v3(0, -r, h)),
    ]
    return {
      vertices: verts,
      vertexLabels: ['O', "O'", '', '', '', '', '', '', '', ''],
      keyVertexIndices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      faces: [],
      edges: [],
      axisLines: [{ a: verts[0], b: verts[1], dashed: true, labelA: 'O', labelB: "O'" }],
      curved: { type: 'cylinder', center, r, h },
    }
  }

  if (kind === 'cone') {
    const r = a
    const verts: Vec3[] = [
      shift(v3(0, 0, 0)), // 0: O
      shift(v3(0, 0, h)), // 1: S
      shift(v3(r, 0, 0)),
      shift(v3(-r, 0, 0)),
      shift(v3(0, r, 0)),
      shift(v3(0, -r, 0)),
    ]
    return {
      vertices: verts,
      vertexLabels: ['O', 'S', '', '', '', ''],
      keyVertexIndices: [0, 1, 2, 3, 4, 5],
      faces: [],
      edges: [],
      axisLines: [{ a: verts[0], b: verts[1], dashed: true, labelA: 'O', labelB: 'S' }],
      curved: { type: 'cone', center, r, h },
    }
  }

  if (kind === 'cone-frustum') {
    const rBot = a
    const rTop = Math.min(a * 0.92, b)
    const verts: Vec3[] = [
      shift(v3(0, 0, 0)),
      shift(v3(0, 0, h)),
      shift(v3(rBot, 0, 0)),
      shift(v3(-rBot, 0, 0)),
      shift(v3(0, rBot, 0)),
      shift(v3(0, -rBot, 0)),
      shift(v3(rTop, 0, h)),
      shift(v3(-rTop, 0, h)),
      shift(v3(0, rTop, h)),
      shift(v3(0, -rTop, h)),
    ]
    return {
      vertices: verts,
      vertexLabels: ['O', "O'", '', '', '', '', '', '', '', ''],
      keyVertexIndices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      faces: [],
      edges: [],
      axisLines: [{ a: verts[0], b: verts[1], dashed: true, labelA: 'O', labelB: "O'" }],
      curved: { type: 'cone-frustum', center, rBottom: rBot, rTop, h },
    }
  }

  // sphere
  const r = a
  const sphereCenter = shift(v3(0, 0, r))
  const verts: Vec3[] = [
    sphereCenter,
    v3Add(sphereCenter, v3(0, 0, r)),
    v3Add(sphereCenter, v3(0, 0, -r)),
    v3Add(sphereCenter, v3(r, 0, 0)),
    v3Add(sphereCenter, v3(-r, 0, 0)),
    v3Add(sphereCenter, v3(0, r, 0)),
    v3Add(sphereCenter, v3(0, -r, 0)),
  ]
  return {
    vertices: verts,
    vertexLabels: ['I', 'N', 'S', '', '', '', ''],
    keyVertexIndices: [0, 1, 2, 3, 4, 5, 6],
    faces: [],
    edges: [],
    curved: { type: 'sphere', center: sphereCenter, r },
  }
}
