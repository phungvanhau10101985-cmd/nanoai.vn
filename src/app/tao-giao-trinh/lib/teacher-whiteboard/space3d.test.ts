import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DEFAULT_SPACE3D_CAMERA,
  SPACE3D_DEFAULT_FRAME_ID,
  SPACE3D_DIM_TOOLS,
  SPACE3D_EXPERIMENT_IDS,
  SPACE3D_RULER_KINDS,
  SPACE3D_SOLID_KINDS,
  angleAtPlace3D,
  applyWhiteboardMessage,
  buildExperiment3DScene,
  buildPlaneFromEdgeAndPoint3D,
  buildPlaneFromPlanarCurve3D,
  buildPlaneFromThreePoints3D,
  buildPlaneFromTwoEdges3D,
  buildQuickExtension3D,
  buildSolid3DMesh,
  chainFromDim3D,
  clipPolyhedronByPlane,
  closestPointRayToInfiniteLine3D,
  collectExtendedLineSnaps3D,
  collectSnapCandidates3D,
  collectSolid3DVolumes,
  collectSpace3DCircles,
  collectSpace3DEdges,
  composeDim3D,
  computeExtendedLineIntersections3D,
  computeFrameDragOrigin3D,
  computeSpace3DMinimapTransform,
  createExperiment3DObject,
  createMeasureToolOnPlane3D,
  defaultSpace3DFrame,
  dim3DLabel,
  emptySpace3DState,
  emptyWhiteboardState,
  experiment3DDef,
  findDominantCenterFrame3D,
  findNearestEdgePoint3D,
  findNearestSnap3D,
  findSpace3DFrameAtMinimapPx,
  findSpace3DFrameAtXY,
  getSpace3DFrames,
  hitTestSpace3DCircle,
  hitTestSpace3DDim,
  hitTestSpace3DEdge,
  hitTestSpace3DFrameAxis,
  hitTestSpace3DMeasureTool,
  hitTestSpace3DObject,
  hitTestSpace3DPlaneSource,
  isWhiteboardWireType,
  makeMeasurePlane3D,
  measurePickedArc3D,
  measurePickedCircle3D,
  measurePickedLine3D,
  measureToolGeometry3D,
  minimapToWorld3D,
  nextIndependentSpace3DFrameSpec,
  orbitCameraTowardPivot3D,
  pinLineEnds3D,
  plane2DToWorld3D,
  polygonArea3D,
  projectOnRuler3D,
  projectPoint3D,
  recognizeStraightStroke3D,
  removeSpace3DFrame,
  resolveExtensionSegment3D,
  resolvePointOnExtendedLine3D,
  sanitizeSpace3DState,
  scaleSpace3DFrame,
  screenToMeasurePlaneUV,
  screenToRay3D,
  screenToWorkplane3D,
  serializeWhiteboardSnapshot,
  snapAngleOnMeasurePlane3D,
  snapUVOnMeasurePlane3D,
  space3DFrameAxisLabels,
  space3DFrameScale,
  space3DFrameShowGrid,
  space3DMinimapBounds,
  splitSegmentBySolids3D,
  standardCameraForFrame3D,
  translateSpace3DFrame,
  v3,
  v3Cross,
  v3Dist,
  v3Dot,
  v3Scale,
  v3Sub,
  worldToMinimap3D,
} from './index'

test('projectPoint3D <-> screenToWorkplane3D khứ hồi chính xác ở cả Phối cảnh và Song song SGK', () => {
  const sample = v3(1.75, -1.25, 0)
  for (const projection of ['perspective', 'ortho'] as const) {
    const cam = { ...DEFAULT_SPACE3D_CAMERA, projection }
    const p = projectPoint3D(sample, cam, 900, 620)
    assert.equal(p.visible, true)
    const back = screenToWorkplane3D(p.x, p.y, cam, 900, 620, 'xy', 0, false)
    assert.ok(back, `screenToWorkplane3D must hit xy plane in ${projection}`)
    assert.ok(v3Dist(back, sample) < 1e-4, `Round-trip error too large in ${projection}: ${v3Dist(back, sample)}`)
  }
})

test('tất cả 12 khối Hình học Không gian 3D đều hợp lệ và mặt đa diện hướng ra ngoài', () => {
  for (const kind of SPACE3D_SOLID_KINDS) {
    const mesh = buildSolid3DMesh(kind, v3(0, 0, 0), 3, 2.2, 3.4)
    assert.ok(mesh.vertices.length >= 4, `${kind} should have vertices`)
    if (!mesh.curved) {
      assert.ok(mesh.faces.length >= 4, `${kind} polyhedron should have faces`)
      assert.ok(mesh.edges.length >= 6, `${kind} polyhedron should have edges`)
      const cx = mesh.vertices.reduce((s, p) => s + p.x, 0) / mesh.vertices.length
      const cy = mesh.vertices.reduce((s, p) => s + p.y, 0) / mesh.vertices.length
      const cz = mesh.vertices.reduce((s, p) => s + p.z, 0) / mesh.vertices.length
      const centroid = v3(cx, cy, cz)
      for (const face of mesh.faces) {
        const a = mesh.vertices[face[0]]
        const b = mesh.vertices[face[1]]
        const c = mesh.vertices[face[2]]
        const n = v3Cross(v3Sub(b, a), v3Sub(c, a))
        const fc = v3(
          face.reduce((s, i) => s + mesh.vertices[i].x, 0) / face.length,
          face.reduce((s, i) => s + mesh.vertices[i].y, 0) / face.length,
          face.reduce((s, i) => s + mesh.vertices[i].z, 0) / face.length,
        )
        assert.ok(v3Dot(n, v3Sub(fc, centroid)) > 0, `${kind} face normal must point outward`)
      }
    }
  }
})

test('cắt thiết diện bằng mặt phẳng cho đa giác và diện tích chính xác', () => {
  // 1. Cắt hình lập phương cạnh 3 bởi mặt phẳng ngang z = 1.5 -> hình vuông diện tích 9
  const cube = buildSolid3DMesh('cube', v3(0, 0, 0), 3, 3, 3)
  const cubeSec = clipPolyhedronByPlane(
    cube.vertices,
    cube.edges.map((e) => [e.a, e.b]),
    v3(0, 0, 1),
    -1.5,
  )
  assert.equal(cubeSec.length, 4)
  assert.ok(Math.abs(polygonArea3D(cubeSec) - 9) < 1e-4)

  // 2. Cắt chóp tứ giác đều đáy a = 4, cao h = 4 tại trung điểm z = 2 -> hình vuông cạnh 2, diện tích 4
  const pyr = buildSolid3DMesh('square-pyramid', v3(0, 0, 0), 4, 4, 4)
  const pyrSec = clipPolyhedronByPlane(
    pyr.vertices,
    pyr.edges.map((e) => [e.a, e.b]),
    v3(0, 0, 1),
    -2,
  )
  assert.equal(pyrSec.length, 4)
  assert.ok(Math.abs(polygonArea3D(pyrSec) - 4) < 1e-4)
})

test('bắt điểm 3D tìm đúng đỉnh S và trung điểm cạnh khối chóp', () => {
  const space = emptySpace3DState()
  space.objects.push({
    kind: 'solid3d',
    id: 'pyr-1',
    solid: 'square-pyramid',
    center: v3(0, 0, 0),
    a: 3,
    b: 3,
    h: 3.6,
    color: '#1d4ed8',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const candidates = collectSnapCandidates3D(space, 0)
  const apexProj = projectPoint3D(v3(0, 0, 3.6), space.camera, 900, 620)
  const hit = findNearestSnap3D(apexProj.x + 3, apexProj.y - 2, candidates, space.camera, 900, 620, 18)
  assert.ok(hit)
  assert.equal(hit.label, 'S')
  assert.ok(v3Dist(hit.pos, v3(0, 0, 3.6)) < 1e-6)
})

test('toàn bộ 16 thí nghiệm không gian 3D dựng cảnh hợp lệ ở mọi biến thể và thời điểm', () => {
  assert.equal(SPACE3D_EXPERIMENT_IDS.length, 16)
  for (const id of SPACE3D_EXPERIMENT_IDS) {
    const def = experiment3DDef(id)
    const variants = def.variants?.map((v) => v.id) ?? [def.defaultVariant]
    for (const variant of variants) {
      const obj = { ...createExperiment3DObject(`exp-${id}`, id), variant, running: true }
      for (const liveTime of [0, 1.8]) {
        const scene = buildExperiment3DScene(obj, liveTime)
        const totalDrawables = scene.faces.length + scene.lines.length + scene.arrows.length + scene.spheres.length
        assert.ok(totalDrawables > 0, `${id}/${variant} must produce 3D drawables`)
        assert.ok(scene.metrics.length > 0, `${id}/${variant} must produce Vietnamese metrics`)
      }
    }
  }
})

test('đồng bộ wire chế độ 2D <-> 3D, camera 3D và trạng thái space3d qua applyWhiteboardMessage', () => {
  assert.equal(isWhiteboardWireType('whiteboard-mode'), true)
  assert.equal(isWhiteboardWireType('whiteboard-3d-sync'), true)
  assert.equal(isWhiteboardWireType('whiteboard-3d-camera'), true)

  let st = emptyWhiteboardState()
  st = applyWhiteboardMessage(st, { type: 'whiteboard-mode', mode: '3d' })
  assert.equal(st.mode, '3d')
  assert.ok(st.space3d)

  const exp = createExperiment3DObject('exp-1', 'lorentz-helix-3d')
  const synced3d = sanitizeSpace3DState({
    ...emptySpace3DState(),
    objects: [exp],
    workplane: 'xz',
    workplaneOffset: 1.5,
  })
  st = applyWhiteboardMessage(st, { type: 'whiteboard-3d-sync', space3d: synced3d })
  assert.equal(st.space3d?.objects.length, 1)
  assert.equal(st.space3d?.workplane, 'xz')

  st = applyWhiteboardMessage(st, {
    type: 'whiteboard-3d-camera',
    camera: { ...DEFAULT_SPACE3D_CAMERA, yaw: 1.25, pitch: 0.6, zoom: 72, projection: 'ortho' },
  })
  assert.equal(st.space3d?.camera.projection, 'ortho')
  assert.equal(st.space3d?.camera.zoom, 72)

  // Snapshot giữ nguyên mode và space3d khi sync cho học sinh
  const snap = serializeWhiteboardSnapshot(st)
  const student = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-sync', ...snap })
  assert.equal(student.mode, '3d')
  assert.equal(student.space3d?.objects.length, 1)
  assert.equal(student.space3d?.camera.projection, 'ortho')

  // Chuyển về 2D không làm mất dữ liệu 3D đã vẽ
  const back2d = applyWhiteboardMessage(student, { type: 'whiteboard-mode', mode: '2d' })
  assert.equal(back2d.mode, '2d')
  assert.equal(back2d.space3d?.objects.length, 1)
})

test('hệ trục tọa độ độc lập: sinh vị trí không chồng lấn, gộp thí nghiệm và dịch chuyển điểm bắt theo hệ trục', () => {
  const f0 = defaultSpace3DFrame()
  const spec1 = nextIndependentSpace3DFrameSpec([f0])
  assert.equal(spec1.label, 'O₁')
  assert.equal(space3DFrameAxisLabels(spec1.label).full, 'O₁x₁y₁z₁')
  assert.ok(v3Dist(f0.origin, spec1.origin) >= 12)

  const f1 = { id: 'frame-1', label: spec1.label, origin: spec1.origin }
  const spec2 = nextIndependentSpace3DFrameSpec([f0, f1])
  assert.equal(spec2.label, 'O₂')
  assert.ok(v3Dist(f0.origin, spec2.origin) >= 12)
  assert.ok(v3Dist(f1.origin, spec2.origin) >= 12)

  // Gộp 1 thí nghiệm vào O và 1 thí nghiệm độc lập vào O₁
  const expMain = createExperiment3DObject('exp-main', 'cross-section-3d', f0.id)
  const expIndep = createExperiment3DObject('exp-indep', 'angle-distance-3d', f1.id)
  const state = sanitizeSpace3DState({
    ...emptySpace3DState(),
    frames: [f0, f1],
    activeFrameId: f1.id,
    objects: [expMain, expIndep],
  })
  assert.equal(getSpace3DFrames(state).length, 2)
  assert.equal(state.activeFrameId, f1.id)

  // Điểm bắt của thí nghiệm trong O₁ phải dịch chuyển theo f1.origin
  const snaps = collectSnapCandidates3D(state, 0)
  assert.ok(snaps.some((s) => s.kind === 'origin' && s.label === 'O₁' && v3Dist(s.pos, f1.origin) < 1e-6))
  assert.ok(snaps.some((s) => s.label === 'S' && Math.hypot(s.pos.x - f1.origin.x, s.pos.y - f1.origin.y) < 0.05))

  // Chiếu screenToWorkplane3D trên hệ trục độc lập O₁ phải khứ hồi chính xác
  const targetOnF1 = v3(f1.origin.x + 1.5, f1.origin.y - 2, f1.origin.z)
  const camOnF1 = { ...DEFAULT_SPACE3D_CAMERA, target: v3(f1.origin.x, f1.origin.y, 0.8) }
  const projected = projectPoint3D(targetOnF1, camOnF1, 900, 620)
  const roundTrip = screenToWorkplane3D(projected.x, projected.y, camOnF1, 900, 620, 'xy', 0, false, f1.origin)
  assert.ok(roundTrip)
  assert.ok(v3Dist(roundTrip, targetOnF1) < 1e-4)
})

test('bản đồ con 3D (minimap): khứ hồi tọa độ, căn hướng Oy sang phải và chọn đúng hệ trục', () => {
  const f0 = defaultSpace3DFrame()
  const f1 = { id: 'frame-1', label: 'O₁', origin: v3(0, 14, 0) }
  const state = sanitizeSpace3DState({
    ...emptySpace3DState(),
    frames: [f0, f1],
    activeFrameId: f1.id,
    objects: [createExperiment3DObject('exp-1', 'projectile-3d', f1.id)],
  })
  const bounds = space3DMinimapBounds(state)
  const tf = computeSpace3DMinimapTransform(bounds, 180, 116)

  const m0 = worldToMinimap3D(f0.origin, tf)
  const m1 = worldToMinimap3D(f1.origin, tf)
  // f1 nằm tại +y so với f0 nên phải nằm bên phải trên bản đồ con
  assert.ok(m1.mx > m0.mx)
  assert.ok(Math.abs(m1.my - m0.my) < 1e-6)

  // Khứ hồi world -> minimap -> world chính xác
  const back = minimapToWorld3D(m1.mx, m1.my, tf)
  assert.ok(Math.hypot(back.x - f1.origin.x, back.y - f1.origin.y) < 1e-6)

  // Bấm vào vùng của f1 chọn đúng f1, bấm ngoài trống trả về null
  assert.equal(findSpace3DFrameAtXY([f0, f1], back.x, back.y)?.id, f1.id)
  assert.equal(findSpace3DFrameAtXY([f0, f1], 50, 50), null)

  // Đồng bộ qua wire giữ nguyên frames, activeFrameId và frameId của từng thí nghiệm
  let wb = emptyWhiteboardState()
  wb = applyWhiteboardMessage(wb, { type: 'whiteboard-3d-sync', space3d: state })
  assert.equal(wb.space3d?.frames?.length, 2)
  assert.equal(wb.space3d?.activeFrameId, f1.id)
  assert.equal(wb.space3d?.objects[0]?.frameId, f1.id)

  // Dữ liệu cũ không có frames vẫn tự phục hồi hệ trục gốc O
  const legacy = sanitizeSpace3DState({ camera: DEFAULT_SPACE3D_CAMERA, objects: [] })
  assert.equal(legacy.frames?.length, 1)
  assert.equal(legacy.frames?.[0]?.id, SPACE3D_DEFAULT_FRAME_ID)
})

test('kéo di chuyển hệ trục 8 hướng và điều chỉnh tỉ lệ/lưới độc lập theo hệ trục được chọn', () => {
  const f0 = defaultSpace3DFrame()
  const f1 = { id: 'frame-1', label: 'O₁', origin: v3(0, 14, 0) }
  let state = sanitizeSpace3DState({
    ...emptySpace3DState(),
    frames: [f0, f1],
    activeFrameId: f0.id,
    objects: [
      { kind: 'point3d', id: 'pt-0', pos: v3(1, 2, 0), label: 'A', color: '#1d4ed8', frameId: f0.id },
      { kind: 'point3d', id: 'pt-1', pos: v3(1, 16, 0), label: 'B', color: '#dc2626', frameId: f1.id },
      {
        kind: 'solid3d',
        id: 'sol-1',
        solid: 'cube',
        center: v3(0, 14, 0),
        a: 2,
        b: 2,
        h: 2,
        color: '#1d4ed8',
        fill: '#38bdf8',
        opacity: 0.2,
        showLabels: true,
        wireframe: false,
        frameId: f1.id,
      },
    ],
  })

  // 1. Kéo hệ trục O₁ tới (3, 18, 0): chỉ hệ trục O₁ và các vật thể của O₁ di chuyển, O giữ nguyên
  state = translateSpace3DFrame(state, f1.id, v3(3, 18, 0))
  assert.equal(state.activeFrameId, f1.id)
  const movedF0 = getSpace3DFrames(state).find((f) => f.id === f0.id)!
  const movedF1 = getSpace3DFrames(state).find((f) => f.id === f1.id)!
  assert.ok(v3Dist(movedF0.origin, v3(0, 0, 0)) < 1e-6)
  assert.ok(v3Dist(movedF1.origin, v3(3, 18, 0)) < 1e-6)
  const pt0 = state.objects.find((o) => o.id === 'pt-0')!
  const pt1 = state.objects.find((o) => o.id === 'pt-1')!
  assert.equal(pt0.kind, 'point3d')
  assert.equal(pt1.kind, 'point3d')
  assert.ok(v3Dist(pt0.pos, v3(1, 2, 0)) < 1e-6)
  assert.ok(v3Dist(pt1.pos, v3(4, 20, 0)) < 1e-6)

  // 2. Phóng to hệ trục O₁ lên 150%: chỉ O₁ đổi scale, vật thể trong O₁ phóng theo gốc O₁, O vẫn 100%
  state = scaleSpace3DFrame(state, f1.id, 1.5)
  const sanitized = sanitizeSpace3DState(state)
  const sF0 = getSpace3DFrames(sanitized).find((f) => f.id === f0.id)!
  const sF1 = getSpace3DFrames(sanitized).find((f) => f.id === f1.id)!
  assert.equal(space3DFrameScale(sF0), 1)
  assert.equal(space3DFrameScale(sF1), 1.5)
  const sol1 = sanitized.objects.find((o) => o.id === 'sol-1')!
  assert.equal(sol1.kind, 'solid3d')
  assert.ok(Math.abs(sol1.a - 3) < 1e-4)

  // 3. Kéo 8 hướng trên mặt phẳng ngang từ gốc O khớp điểm chiếu màn hình & Shift nâng theo trục Oz
  const cam = DEFAULT_SPACE3D_CAMERA
  const pStart = projectPoint3D(v3(0, 0, 0), cam, 900, 620)
  const targetDiag = v3(2.5, 3.0, 0)
  const pDiag = projectPoint3D(targetDiag, cam, 900, 620)
  const draggedDiag = computeFrameDragOrigin3D(v3(0, 0, 0), pStart, pDiag, cam, 900, 620, false)
  assert.ok(v3Dist(draggedDiag, targetDiag) < 0.15)

  const draggedUp = computeFrameDragOrigin3D(v3(0, 0, 0), pStart, { x: pStart.x, y: pStart.y - 54 }, cam, 900, 620, true)
  assert.ok(draggedUp.z > 0.5)
  assert.equal(draggedUp.x, 0)
  assert.equal(draggedUp.y, 0)

  // 4. Bật/tắt lưới riêng cho O₁ không ảnh hưởng O
  const toggled = sanitizeSpace3DState({
    ...sanitized,
    frames: getSpace3DFrames(sanitized).map((f) => (f.id === f1.id ? { ...f, showGrid: false } : f)),
  })
  assert.equal(space3DFrameShowGrid(toggled, getSpace3DFrames(toggled)[0]), true)
  assert.equal(space3DFrameShowGrid(toggled, getSpace3DFrames(toggled)[1]), false)

  // 5. Đồng bộ trực tiếp sang cửa sổ học sinh: nhận whiteboard-3d-sync / whiteboard-3d-camera tự bật mode 3d và giữ đủ các hệ trục + tỉ lệ + lưới
  const student = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-3d-sync', space3d: toggled })
  assert.equal(student.mode, '3d')
  assert.equal(student.space3d?.frames?.length, 2)
  assert.equal(student.space3d?.activeFrameId, f1.id)
  assert.equal(space3DFrameScale(getSpace3DFrames(student.space3d!)[1]), 1.5)
  assert.equal(space3DFrameShowGrid(student.space3d!, getSpace3DFrames(student.space3d!)[1]), false)

  const snap = serializeWhiteboardSnapshot(student)
  const freshStudent = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-sync', ...snap })
  assert.equal(freshStudent.mode, '3d')
  assert.equal(freshStudent.space3d?.frames?.length, 2)
  assert.equal(freshStudent.space3d?.objects.length, toggled.objects.length)
  assert.equal(space3DFrameScale(getSpace3DFrames(freshStudent.space3d!)[1]), 1.5)
  assert.equal(space3DFrameShowGrid(freshStudent.space3d!, getSpace3DFrames(freshStudent.space3d!)[1]), false)

  const camOnlyStudent = applyWhiteboardMessage(emptyWhiteboardState(), {
    type: 'whiteboard-3d-camera',
    camera: { ...DEFAULT_SPACE3D_CAMERA, yaw: 1.1, target: v3(3, 18, 0.8) },
  })
  assert.equal(camOnlyStudent.mode, '3d')
  assert.ok(v3Dist(camOnlyStudent.space3d!.camera.target, v3(3, 18, 0.8)) < 1e-6)
})

test('nhận diện nét vẽ thẳng 3D và ghim đầu đoạn vào đỉnh / cạnh hiện có như bảng phẳng', () => {
  // 1. Nét vẽ tay hơi rung dọc theo đoạn thẳng nghiêng 3D -> nhận diện đoạn thẳng
  const straightPts = Array.from({ length: 12 }, (_, i) => {
    const t = i / 11
    const jitter = (i % 2 === 0 ? 1 : -1) * 0.04
    return v3(t * 3, t * 2 + jitter, t * 1.5 - jitter * 0.5)
  })
  const rec = recognizeStraightStroke3D(straightPts)
  assert.ok(rec, 'Straight 3D stroke must be recognized')
  assert.ok(rec.chord > 3.5)

  // 2. Đường cong hình cung -> không bị ép thành đoạn thẳng
  const arcPts = Array.from({ length: 16 }, (_, i) => {
    const ang = (i / 15) * Math.PI
    return v3(Math.cos(ang) * 2, Math.sin(ang) * 2, 0)
  })
  assert.equal(recognizeStraightStroke3D(arcPts), null)

  // 3. Ghim 2 đầu đoạn thẳng vào đỉnh S và một điểm trên cạnh AB của hình chóp
  const space = emptySpace3DState()
  space.objects.push({
    kind: 'solid3d',
    id: 'pyr-pin',
    solid: 'square-pyramid',
    center: v3(0, 0, 0),
    a: 4,
    b: 4,
    h: 4,
    color: '#1d4ed8',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const verts = collectSnapCandidates3D(space, 0)
  const edges = collectSpace3DEdges(space, 0)
  // Đỉnh S tại (0,0,4), cạnh đáy đi qua (2, -2, 0) -> (2, 2, 0)
  const nearS = v3(0.12, -0.08, 3.88)
  const nearBaseEdge = v3(2.08, 0.7, 0.06)
  const [pinA, pinB] = pinLineEnds3D(nearS, nearBaseEdge, verts, edges)
  assert.ok(v3Dist(pinA, v3(0, 0, 4)) < 1e-6, 'Start should pin exactly to apex S')
  assert.ok(Math.abs(pinB.x - 2) < 1e-4 && Math.abs(pinB.z) < 1e-4, 'End should pin directly onto edge x=2, z=0')

  // 4. Bắt điểm trực tiếp trên cạnh 3D từ tọa độ màn hình
  const edgeTarget = v3(2, 0.6, 0)
  const projEdge = projectPoint3D(edgeTarget, space.camera, 900, 620)
  const hitEdgePt = findNearestEdgePoint3D(space, projEdge.x + 2, projEdge.y - 2, 900, 620, 0, 14)
  assert.ok(hitEdgePt)
  assert.ok(v3Dist(hitEdgePt.pos, edgeTarget) < 0.15)
})

test('chọn mặt phẳng từ 2 cạnh cắt nhau hoặc 2 đường thẳng song song, từ chối chéo/trùng và đồng bộ màu mặt phẳng', () => {
  // 1. Hai cạnh chung đỉnh SA và SB -> tam giác (SAB)
  const sa = { a: v3(0, 0, 4), b: v3(-2, -2, 0), label: 'SA' }
  const sb = { a: v3(0, 0, 4), b: v3(2, -2, 0), label: 'SB' }
  const pInter = buildPlaneFromTwoEdges3D(sa, sb)
  assert.equal(pInter.ok, true)
  if (pInter.ok) {
    assert.equal(pInter.relation, 'intersecting')
    assert.equal(pInter.points.length, 3)
    assert.equal(pInter.label, '(SAB)')
    assert.ok(polygonArea3D(pInter.points) > 4)
  }

  // 2. Hai đường chéo AC và BD cắt nhau tại tâm -> hình vuông (ABCD)
  const ac = { a: v3(-2, -2, 0), b: v3(2, 2, 0), label: 'AC' }
  const bd = { a: v3(2, -2, 0), b: v3(-2, 2, 0), label: 'BD' }
  const pCross = buildPlaneFromTwoEdges3D(ac, bd)
  assert.equal(pCross.ok, true)
  if (pCross.ok) {
    assert.equal(pCross.relation, 'intersecting')
    assert.equal(pCross.points.length, 4)
    assert.ok(Math.abs(polygonArea3D(pCross.points) - 16) < 1e-4)
  }

  // 3. Hai đường thẳng song song AB và CD (ngược chiều vectơ vẫn dựng tứ giác không tự cắt)
  const ab = { a: v3(-2, -2, 0), b: v3(2, -2, 0), label: 'AB' }
  const cd = { a: v3(2, 2, 0), b: v3(-2, 2, 0), label: 'CD' }
  const pPar = buildPlaneFromTwoEdges3D(ab, cd)
  assert.equal(pPar.ok, true)
  if (pPar.ok) {
    assert.equal(pPar.relation, 'parallel')
    assert.equal(pPar.points.length, 4)
    assert.equal(pPar.label, '(ABCD)')
    assert.ok(Math.abs(polygonArea3D(pPar.points) - 16) < 1e-4)
  }

  // 4. Hai trục Ox và Oy -> mặt phẳng (Oxy)
  const ox = { a: v3(-4, 0, 0), b: v3(5, 0, 0), label: 'Ox' }
  const oy = { a: v3(0, -4, 0), b: v3(0, 5, 0), label: 'Oy' }
  const pOxy = buildPlaneFromTwoEdges3D(ox, oy)
  assert.equal(pOxy.ok, true)
  if (pOxy.ok) {
    assert.equal(pOxy.relation, 'intersecting')
    assert.equal(pOxy.label, '(Oxy)')
  }

  // 5. Hai đường thẳng chéo nhau (cạnh đáy và cạnh trên vuông góc khác cao độ) -> reason: 'skew'
  const skew1 = { a: v3(-2, -2, 0), b: v3(2, -2, 0) }
  const skew2 = { a: v3(2, -2, 3), b: v3(2, 2, 3) }
  const pSkew = buildPlaneFromTwoEdges3D(skew1, skew2)
  assert.equal(pSkew.ok, false)
  if (!pSkew.ok) assert.equal(pSkew.reason, 'skew')

  // 6. Hai đường thẳng trùng nhau -> reason: 'collinear'
  const col1 = { a: v3(0, 0, 0), b: v3(2, 0, 0) }
  const col2 = { a: v3(1, 0, 0), b: v3(4, 0, 0) }
  const pCol = buildPlaneFromTwoEdges3D(col1, col2)
  assert.equal(pCol.ok, false)
  if (!pCol.ok) assert.equal(pCol.reason, 'collinear')

  // 7. Hit-test cạnh 3D, click bên trong mặt phẳng đã tạo & đổi màu mặt phẳng đồng bộ sang học sinh
  const space = emptySpace3DState()
  const planePts = pPar.ok ? pPar.points : [v3(-2, -2, 0), v3(2, -2, 0), v3(2, 2, 0), v3(-2, 2, 0)]
  space.objects.push({
    kind: 'polygon3d',
    id: 'plane-1',
    points: planePts,
    color: '#10b981',
    fill: '#10b981',
    opacity: 0.4,
    label: '(ABCD)',
  })
  // Click vào chính giữa tâm mặt phẳng (0, 0, 0) vẫn chọn trúng polygon3d
  const centerProj = projectPoint3D(v3(0, 0, 0), space.camera, 900, 620)
  const hitPlane = hitTestSpace3DObject(space, centerProj.x, centerProj.y, 900, 620, 0, 12)
  assert.equal(hitPlane?.id, 'plane-1')

  // Hit-test cạnh mặt phẳng
  const edgeMidProj = projectPoint3D(v3(0, -2, 0), space.camera, 900, 620)
  const hitEdge = hitTestSpace3DEdge(space, edgeMidProj.x, edgeMidProj.y, 900, 620, 0, 14)
  assert.ok(hitEdge)
  assert.equal(hitEdge.sourceKind, 'polygon3d')

  // Đổi màu sang tím và độ mờ 55%, đồng bộ qua whiteboard-3d-sync giữ nguyên màu & độ mờ
  const recolored = sanitizeSpace3DState({
    ...space,
    objects: space.objects.map((o) =>
      o.kind === 'polygon3d' && o.id === 'plane-1' ? { ...o, color: '#7c3aed', fill: '#7c3aed', opacity: 0.55 } : o,
    ),
  })
  const student = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-3d-sync', space3d: recolored })
  const stPlane = student.space3d?.objects.find((o) => o.id === 'plane-1')
  assert.ok(stPlane && stPlane.kind === 'polygon3d')
  assert.equal(stPlane.fill, '#7c3aed')
  assert.equal(stPlane.color, '#7c3aed')
  assert.equal(stPlane.opacity, 0.55)
})

test('các nét vẽ bên trong khối 3D (đa diện, chóp, nón, trụ, cầu) tự động chia thành nét đứt', () => {
  // 1. Hình lập phương cạnh 4 tâm đáy (0,0,0) -> x,y ∈ [-2,2], z ∈ [0,4]
  const cubeState = emptySpace3DState()
  cubeState.objects.push({
    kind: 'solid3d',
    id: 'cube-1',
    solid: 'cube',
    center: v3(0, 0, 0),
    a: 4,
    b: 4,
    h: 4,
    color: '#1d4ed8',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const cubeVols = collectSolid3DVolumes(cubeState)
  assert.equal(cubeVols.length, 1)

  // Đường chéo không gian AC' đi xuyên trong lòng khối -> 100% trong khối (nét đứt)
  const spaceDiag = splitSegmentBySolids3D(v3(2, -2, 0), v3(-2, 2, 4), cubeVols)
  assert.equal(spaceDiag.length, 1)
  assert.equal(spaceDiag[0].insideSolid, true)

  // Đường chéo đáy AC (mặt đáy z=0 bị che từ góc nhìn phía trên) -> 100% nét đứt
  const baseDiag = splitSegmentBySolids3D(v3(2, -2, 0), v3(-2, 2, 0), cubeVols)
  assert.equal(baseDiag.length, 1)
  assert.equal(baseDiag[0].insideSolid, true)

  // Đường chéo nắp trên A'C' (mặt nắp z=4 hướng về camera) -> giữ nét liền
  const topDiag = splitSegmentBySolids3D(v3(2, -2, 4), v3(-2, 2, 4), cubeVols)
  assert.equal(topDiag.length, 1)
  assert.equal(topDiag[0].insideSolid, false)

  // Đường thẳng xuyên từ ngoài (-4,0,2) qua khối lập phương tới ngoài (4,0,2) -> [liền, đứt, liền]
  const pierce = splitSegmentBySolids3D(v3(-4, 0, 2), v3(4, 0, 2), cubeVols)
  assert.equal(pierce.length, 3)
  assert.equal(pierce[0].insideSolid, false)
  assert.equal(pierce[1].insideSolid, true)
  assert.equal(pierce[2].insideSolid, false)
  assert.ok(Math.abs(pierce[1].a.x - -2) < 1e-3 && Math.abs(pierce[1].b.x - 2) < 1e-3)

  // 2. Hình nón bán kính 2, cao 4: đường kính đáy & đường cao bên trong đều nét đứt
  const coneState = emptySpace3DState()
  coneState.objects.push({
    kind: 'solid3d',
    id: 'cone-1',
    solid: 'cone',
    center: v3(0, 0, 0),
    a: 2,
    b: 2,
    h: 4,
    color: '#0284c7',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const coneVols = collectSolid3DVolumes(coneState)
  const coneBaseDiam = splitSegmentBySolids3D(v3(0, -2, 0), v3(0, 2, 0), coneVols)
  assert.equal(coneBaseDiam.length, 1)
  assert.equal(coneBaseDiam[0].insideSolid, true)

  const coneAxis = splitSegmentBySolids3D(v3(0, 0, 0), v3(0, 0, 4), coneVols)
  assert.equal(coneAxis.length, 1)
  assert.equal(coneAxis[0].insideSolid, true)

  // Đường xuyên ngang qua hình nón ở cao độ z = 2 (bán kính tại z=2 là r = 1)
  const conePierce = splitSegmentBySolids3D(v3(-3, 0, 2), v3(3, 0, 2), coneVols)
  assert.equal(conePierce.length, 3)
  assert.equal(conePierce[0].insideSolid, false)
  assert.equal(conePierce[1].insideSolid, true)
  assert.equal(conePierce[2].insideSolid, false)
  assert.ok(Math.abs(conePierce[1].a.x - -1) < 1e-2 && Math.abs(conePierce[1].b.x - 1) < 1e-2)

  // 3. Mặt cầu tâm (0,0,2) bán kính 2: dây cung trong cầu nét đứt, đường xuyên cầu tách 3 đoạn
  const sphState = emptySpace3DState()
  sphState.objects.push({
    kind: 'sphereEq3d',
    id: 'sph-1',
    center: v3(0, 0, 2),
    radius: 2,
    color: '#0284c7',
    opacity: 0.2,
  })
  const sphVols = collectSolid3DVolumes(sphState)
  const chord = splitSegmentBySolids3D(v3(-2, 0, 2), v3(2, 0, 2), sphVols)
  assert.equal(chord.length, 1)
  assert.equal(chord[0].insideSolid, true)

  const sphPierce = splitSegmentBySolids3D(v3(-4, 0, 2), v3(4, 0, 2), sphVols)
  assert.equal(sphPierce.length, 3)
  assert.equal(sphPierce[1].insideSolid, true)

  // 4. Hình trụ bán kính 1.5, cao 3: đường kính nắp trên nét liền, đường kính đáy dưới nét đứt
  const cylState = emptySpace3DState()
  cylState.objects.push({
    kind: 'solid3d',
    id: 'cyl-1',
    solid: 'cylinder',
    center: v3(0, 0, 0),
    a: 1.5,
    b: 1.5,
    h: 3,
    color: '#1d4ed8',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const cylVols = collectSolid3DVolumes(cylState)
  const cylTopDiam = splitSegmentBySolids3D(v3(-1.5, 0, 3), v3(1.5, 0, 3), cylVols)
  assert.equal(cylTopDiam.length, 1)
  assert.equal(cylTopDiam[0].insideSolid, false)
  const cylBotDiam = splitSegmentBySolids3D(v3(-1.5, 0, 0), v3(1.5, 0, 0), cylVols)
  assert.equal(cylBotDiam.length, 1)
  assert.equal(cylBotDiam[0].insideSolid, true)
})

test('bấm trúng tia hệ trục Ox/Oy/Oz chọn đúng hệ trục và xoá mất hoàn toàn hệ trục đó (kể cả hệ trục cuối) cùng đồng bộ học sinh', () => {
  const f0 = defaultSpace3DFrame()
  const f1 = { id: 'frame-1', label: 'O₁', origin: v3(0, 14, 0) }
  let state = sanitizeSpace3DState({
    ...emptySpace3DState(),
    frames: [f0, f1],
    activeFrameId: f0.id,
    objects: [
      { kind: 'point3d', id: 'pt-main', pos: v3(2, 0, 0), label: 'A', color: '#1d4ed8', frameId: f0.id },
      { kind: 'point3d', id: 'pt-sub', pos: v3(0, 16, 0), label: 'B', color: '#dc2626', frameId: f1.id },
    ],
  })

  // 1. Bấm lên từng tia Ox, Oy, Oz của hệ trục O đều chọn đúng hệ trục O
  for (const [pt, expectedAxis] of [
    [v3(2.4, 0, 0), 'x'],
    [v3(0, 2.6, 0), 'y'],
    [v3(0, 0, 2.2), 'z'],
  ] as const) {
    const screen = projectPoint3D(pt, state.camera, 900, 620)
    const hit = hitTestSpace3DFrameAxis(state, screen.x + 2, screen.y - 2, 900, 620, 14)
    assert.ok(hit, `Expected hit on ${expectedAxis} ray`)
    assert.equal(hit.frame.id, f0.id)
    assert.equal(hit.axis, expectedAxis)
  }

  // 2. Xoá hệ trục gốc O -> mất hoàn toàn hệ trục O và điểm A, giữ nguyên O₁ và điểm B
  state = removeSpace3DFrame(state, f0.id)
  assert.equal(getSpace3DFrames(state).length, 1)
  assert.equal(getSpace3DFrames(state)[0].id, f1.id)
  assert.equal(state.activeFrameId, f1.id)
  assert.deepEqual(state.objects.map((o) => o.id), ['pt-sub'])

  // 3. Xoá tiếp hệ trục cuối cùng O₁ -> frames rỗng, objects rỗng, đồng bộ sang học sinh giữ nguyên trạng thái đã xoá hết
  state = removeSpace3DFrame(state, f1.id)
  assert.equal(getSpace3DFrames(state).length, 0)
  assert.equal(state.objects.length, 0)

  const sanitized = sanitizeSpace3DState(state)
  assert.equal(getSpace3DFrames(sanitized).length, 0)

  const student = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-3d-sync', space3d: sanitized })
  assert.equal(getSpace3DFrames(student.space3d!).length, 0)
  assert.equal(student.space3d?.objects.length, 0)

  // 4. Nếu thêm hệ trục mới khi đang 0 hệ trục -> tạo lại từ O tại (0, 0, 0)
  const freshSpec = nextIndependentSpace3DFrameSpec(getSpace3DFrames(sanitized))
  assert.equal(freshSpec.label, 'O')
  assert.ok(v3Dist(freshSpec.origin, v3(0, 0, 0)) < 1e-6)
})

test('thước đo độ & thước kẻ 3D: xác định mặt phẳng từ cung tròn, mặt khối, 2 đường, 1 đường+điểm, 3 điểm và đo chính xác góc/cạnh', () => {
  // 1. Cung tròn nghiêng trong không gian (nằm trong mặt phẳng nghiêng 45°) -> tự xác định đúng mặt phẳng
  const tiltedPlane = makeMeasurePlane3D(v3(0, 0, 2), v3(1, 0, 1), 'Mặt nghiêng')
  const arcPts = Array.from({ length: 16 }, (_, i) => {
    const ang = (i / 15) * Math.PI * 1.1
    return plane2DToWorld3D(tiltedPlane, Math.cos(ang) * 2, Math.sin(ang) * 2)
  })
  const fromArc = buildPlaneFromPlanarCurve3D(arcPts, 'Mặt cung tròn')
  assert.ok(fromArc, 'Tilted circular arc must define a plane')
  assert.ok(Math.abs(v3Dot(fromArc.plane.normal, tiltedPlane.normal)) > 0.999)

  // Đường xoắn ốc 3D không đồng phẳng -> không xác định mặt phẳng
  const helixPts = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 23) * Math.PI * 3
    return v3(Math.cos(t) * 2, Math.sin(t) * 2, t * 0.4)
  })
  assert.equal(buildPlaneFromPlanarCurve3D(helixPts), null)

  // 2. Đường thẳng + điểm ngoài đường & 3 điểm không thẳng hàng
  const ep = buildPlaneFromEdgeAndPoint3D({ a: v3(0, 0, 0), b: v3(3, 0, 0), label: 'AB' }, v3(0, 0, 4), 'S')
  assert.ok(ep)
  assert.ok(Math.abs(ep.plane.normal.y) > 0.999)
  assert.equal(buildPlaneFromEdgeAndPoint3D({ a: v3(0, 0, 0), b: v3(3, 0, 0) }, v3(1.5, 0, 0)), null)

  const tp = buildPlaneFromThreePoints3D(v3(0, 0, 0), v3(2, 0, 0), v3(0, 2, 0), ['O', 'A', 'B'])
  assert.ok(tp)
  assert.equal(tp.plane.label, '(OAB)')
  assert.equal(buildPlaneFromThreePoints3D(v3(0, 0, 0), v3(1, 1, 1), v3(2, 2, 2)), null)

  // 3. Đặt thước đo độ lên mặt bên tam giác đều của tứ diện đều cạnh 4 -> đo góc chính xác 60.0°
  const tetra = buildSolid3DMesh('tetra', v3(0, 0, 0), 4, 4, 4)
  const vA = tetra.vertices[0]
  const vB = tetra.vertices[1]
  const vS = tetra.vertices[3]
  const edgeSA = { a: vS, b: vA, label: 'SA' }
  const edgeSB = { a: vS, b: vB, label: 'SB' }
  const twoEdges = buildPlaneFromTwoEdges3D(edgeSA, edgeSB)
  assert.equal(twoEdges.ok, true)
  if (twoEdges.ok) {
    const planeSAB = makeMeasurePlane3D(vS, twoEdges.normal, twoEdges.label, v3Sub(vA, vS))
    const prot = createMeasureToolOnPlane3D('protractor', planeSAB, {
      centerWorld: vS,
      dirWorld: v3Sub(vA, vS),
      secondDirWorld: v3Sub(vB, vS),
    })
    assert.ok(Math.abs(prot.armDeg - 60) < 0.2, `Expected 60°, got ${prot.armDeg}`)
    const geom = measureToolGeometry3D(prot)
    assert.ok(v3Dist(geom.center, vS) < 1e-4)
    // Tia kim đo trùng hướng cạnh SB
    const sbUnit = v3Scale(v3Sub(vB, vS), 1 / v3Dist(vB, vS))
    assert.ok(v3Dot(geom.dirArm, sbUnit) > 0.999)

    // Khứ hồi screenToMeasurePlaneUV và hitTestSpace3DMeasureTool
    const cam = DEFAULT_SPACE3D_CAMERA
    const pCenter = projectPoint3D(geom.center, cam, 900, 620)
    const pArm = projectPoint3D(geom.tipArm, cam, 900, 620)
    const pEnd = projectPoint3D(geom.tip0, cam, 900, 620)
    const pRot = projectPoint3D(geom.rotatePivot, cam, 900, 620)
    const pMove = projectPoint3D(geom.movePos, cam, 900, 620)
    const pClose = projectPoint3D(geom.closePos, cam, 900, 620)
    assert.equal(hitTestSpace3DMeasureTool(prot, pArm.x, pArm.y, cam, 900, 620), 'arm')
    assert.equal(hitTestSpace3DMeasureTool(prot, pEnd.x, pEnd.y, cam, 900, 620), 'end')
    assert.equal(hitTestSpace3DMeasureTool(prot, pRot.x, pRot.y, cam, 900, 620), 'rotate')
    assert.equal(hitTestSpace3DMeasureTool(prot, pMove.x, pMove.y, cam, 900, 620), 'move')
    assert.equal(hitTestSpace3DMeasureTool(prot, pClose.x, pClose.y, cam, 900, 620), 'close')
    assert.equal(hitTestSpace3DMeasureTool(prot, pCenter.x, pCenter.y, cam, 900, 620), 'center')
    const backUV = screenToMeasurePlaneUV(pCenter.x, pCenter.y, planeSAB, cam, 900, 620)
    assert.ok(backUV && v3Dist(backUV.world, vS) < 1e-3)

    // Bắt điểm và bắt góc trực tiếp trên mặt phẳng đo
    const snappedUV = snapUVOnMeasurePlane3D(prot.posU + 0.08, prot.posV - 0.05, planeSAB, [{ pos: vS, label: 'S', kind: 'vertex' }], 0.3)
    assert.equal(snappedUV.snapped, true)
    assert.ok(Math.hypot(snappedUV.u - prot.posU, snappedUV.v - prot.posV) < 1e-4)
    const snappedDeg = snapAngleOnMeasurePlane3D(prot.posU, prot.posV, 2.1, planeSAB, [{ id: 'e1', a: vS, b: vA, sourceKind: 'solid3d' }], [], 4.5)
    assert.ok(Math.abs(snappedDeg - 0) < 0.2 || Math.abs(snappedDeg - 360) < 0.2)

    // 4. Đồng bộ thước đo 3D qua whiteboard-3d-sync giữ nguyên trạng thái cho học sinh
    const stWithTool = sanitizeSpace3DState({ ...emptySpace3DState(), measureTool: prot })
    assert.ok(stWithTool.measureTool)
    assert.equal(stWithTool.measureTool.kind, 'protractor')
    assert.ok(Math.abs(stWithTool.measureTool.armDeg - 60) < 0.2)

    const student = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-3d-sync', space3d: stWithTool })
    assert.ok(student.space3d?.measureTool)
    assert.equal(student.space3d.measureTool.plane.label, '(SAB)')
    assert.ok(Math.abs(student.space3d.measureTool.armDeg - 60) < 0.2)
  }

  // 5. hitTestSpace3DPlaneSource nhận diện vòng tròn đáy hình nón & cung tròn vẽ tay
  const coneState = emptySpace3DState()
  coneState.objects.push({
    kind: 'solid3d',
    id: 'cone-measure',
    solid: 'cone',
    center: v3(0, 0, 0),
    a: 2,
    b: 2,
    h: 4,
    color: '#0284c7',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const rimPt = projectPoint3D(v3(2, 0, 0), coneState.camera, 900, 620)
  const conePlaneHit = hitTestSpace3DPlaneSource(coneState, rimPt.x, rimPt.y, 900, 620, 0, 14)
  assert.ok(conePlaneHit)
  assert.equal(conePlaneHit.sourceKind, 'circle-rim')
  assert.ok(Math.abs(conePlaneHit.plane.normal.z) > 0.999)
})

test('chế độ quay tự nhận hệ trục hiển thị nhiều nhất ở giữa màn hình làm hệ trục chính và xoay quanh tâm hệ trục đó', () => {
  const f0 = defaultSpace3DFrame()
  const f1 = { id: 'frame-1', label: 'O₁', origin: v3(0, 14, 0) }
  const baseState = sanitizeSpace3DState({
    ...emptySpace3DState(),
    frames: [f0, f1],
    activeFrameId: f0.id,
    objects: [
      {
        kind: 'solid3d',
        id: 'cube-f1',
        solid: 'cube',
        center: v3(0, 14, 0),
        a: 4,
        b: 4,
        h: 4,
        color: '#1d4ed8',
        fill: '#38bdf8',
        opacity: 0.16,
        showLabels: true,
        wireframe: false,
        frameId: f1.id,
      },
    ],
  })

  // 1. Khi camera đang ở gần O₁ (O₁ + khối lập phương nằm giữa màn hình) -> chọn O₁ làm hệ trục chính và tâm xoay ở giữa khối (0, 14, 2)
  const viewingF1 = {
    ...baseState,
    camera: { ...DEFAULT_SPACE3D_CAMERA, target: v3(0, 13.1, 1.5) },
  }
  const dom1 = findDominantCenterFrame3D(viewingF1, 1000, 640)
  assert.ok(dom1)
  assert.equal(dom1.frame.id, f1.id)
  assert.ok(Math.abs(dom1.pivot.x - 0) < 1e-4 && Math.abs(dom1.pivot.y - 14) < 1e-4)
  assert.ok(Math.abs(dom1.pivot.z - 2) < 0.1)

  // 2. Khi camera kéo về gần O -> chọn O làm hệ trục chính
  const viewingF0 = {
    ...baseState,
    activeFrameId: f1.id,
    camera: { ...DEFAULT_SPACE3D_CAMERA, target: v3(0.4, 0.5, 0.8) },
  }
  const dom0 = findDominantCenterFrame3D(viewingF0, 1000, 640)
  assert.ok(dom0)
  assert.equal(dom0.frame.id, f0.id)

  // 3. orbitCameraTowardPivot3D giữ mượt không giật khi bắt đầu kéo (dragDist=0) và khóa tâm vào đúng pivot khi kéo xoay
  const camStart = orbitCameraTowardPivot3D(viewingF1.camera.target, dom1.pivot, 0.5, 0.4, 54, 'perspective', 0)
  assert.ok(v3Dist(camStart.target, viewingF1.camera.target) < 1e-6)
  const camLocked = orbitCameraTowardPivot3D(viewingF1.camera.target, dom1.pivot, 1.2, 0.5, 54, 'perspective', 100)
  assert.ok(v3Dist(camLocked.target, dom1.pivot) < 1e-6)
})

test('đủ 5 loại thước 3D giống bảng phẳng 2D (thước thẳng, đo độ, êke 45°, êke 30°–60°, compa) và bắt mép thước', () => {
  assert.deepEqual([...SPACE3D_RULER_KINDS], ['length', 'protractor', 'set-square-45', 'set-square-60', 'compass'])
  const oxy = makeMeasurePlane3D(v3(0, 0, 0), v3(0, 0, 1), '(Oxy)', v3(1, 0, 0))

  // 1. Thước thẳng, êke 45°, êke 30°–60°, compa dựng đúng hình học & chiếu bám mép thước
  const lenTool = createMeasureToolOnPlane3D('length', oxy, { size: 4 })
  const snapEdge = projectOnRuler3D(lenTool, v3(2, 0.12, 0.05), 0.25)
  assert.ok(snapEdge && Math.abs(snapEdge.x - 2) < 1e-4 && Math.abs(snapEdge.y) < 1e-4 && Math.abs(snapEdge.z) < 1e-4)

  const sq45 = createMeasureToolOnPlane3D('set-square-45', oxy, { size: 3 })
  const g45 = measureToolGeometry3D(sq45)
  assert.ok(Math.abs(v3Dist(g45.center, g45.tipTop) - 3) < 1e-4)

  const sq60 = createMeasureToolOnPlane3D('set-square-60', oxy, { size: 3 })
  const g60 = measureToolGeometry3D(sq60)
  assert.ok(Math.abs(v3Dist(g60.center, g60.tipTop) - 3 / Math.sqrt(3)) < 1e-4)

  const comp = createMeasureToolOnPlane3D('compass', oxy, { size: 2.5 })
  const gComp = measureToolGeometry3D(comp)
  const pRim = projectPoint3D(gComp.tip0, DEFAULT_SPACE3D_CAMERA, 900, 620)
  const pCompMove = projectPoint3D(gComp.movePos, DEFAULT_SPACE3D_CAMERA, 900, 620)
  assert.equal(hitTestSpace3DMeasureTool(comp, pRim.x, pRim.y, DEFAULT_SPACE3D_CAMERA, 900, 620), 'rim')
  assert.equal(hitTestSpace3DMeasureTool(comp, pCompMove.x, pCompMove.y, DEFAULT_SPACE3D_CAMERA, 900, 620), 'move')
  // Tay cầm 4 hướng trên cả 5 dụng cụ đo đều nằm bên ngoài thân thước (không vướng vạch đo)
  for (const kind of SPACE3D_RULER_KINDS) {
    const t = createMeasureToolOnPlane3D(kind, oxy, { size: 3 })
    const g = measureToolGeometry3D(t)
    const pm = projectPoint3D(g.movePos, DEFAULT_SPACE3D_CAMERA, 900, 620)
    assert.equal(hitTestSpace3DMeasureTool(t, pm.x, pm.y, DEFAULT_SPACE3D_CAMERA, 900, 620), 'move')
    assert.ok(v3Dist(g.movePos, g.rotatePivot) > 0.8)
    assert.ok(v3Dist(g.movePos, g.closePos) > 0.8)
  }
  const snapArc = projectOnRuler3D(comp, v3(0, 2.6, 0), 0.25)
  assert.ok(snapArc && Math.abs(v3Dist(snapArc, v3(0, 0, 0)) - 2.5) < 1e-4)

  // 2. Tương thích ngược: dữ liệu cũ kind='ruler' tự chuẩn hoá thành 'length'
  const legacy = sanitizeSpace3DState({
    ...emptySpace3DState(),
    measureTool: { ...lenTool, kind: 'ruler' as unknown as 'length' },
  })
  assert.equal(legacy.measureTool?.kind, 'length')
})

test('toàn bộ 11 công cụ Đo kích thước CAD 3D (Nhanh, Thẳng, Song song, Góc, Cung, R, Ø, R gãy, Tọa độ, Tiếp tục, Đường gióng) hoạt động và đồng bộ', () => {
  assert.equal(SPACE3D_DIM_TOOLS.length, 11)
  const oxy = makeMeasurePlane3D(v3(0, 0, 0), v3(0, 0, 1), '(Oxy)', v3(1, 0, 0))

  // 1. Thẳng, Song song, Nhanh
  const seg = { a: v3(0, 0, 0), b: v3(3, 4, 0) }
  const aligned = measurePickedLine3D('aligned', seg, v3(1, 3, 0), oxy)
  assert.ok(aligned && dim3DLabel(aligned) === '5')

  const linHoriz = measurePickedLine3D('linear', seg, v3(1.5, 6, 0), oxy)
  assert.ok(linHoriz && dim3DLabel(linHoriz) === '3')

  const quick = composeDim3D('quick', [seg.a, seg.b], oxy, null)
  assert.ok(quick && quick.dim === 'aligned' && dim3DLabel(quick) === '5')

  // 2. Tiếp tục & Đường gióng từ kích thước đã có
  const baseChain = chainFromDim3D({ dim: 'linear', plane: oxy, points: [v3(0, 0, 0), v3(2, 0, 0), v3(1, 1.5, 0)] })
  assert.ok(baseChain)
  const cont = composeDim3D('continue', [v3(5, 0, 0)], oxy, baseChain)
  assert.ok(cont && dim3DLabel(cont) === '3')
  const base = composeDim3D('baseline', [v3(5, 0, 0)], oxy, baseChain)
  assert.ok(base && dim3DLabel(base) === '5')

  // 3. Góc giữa 2 cạnh giao nhau trong không gian 3D (mặt bên tứ diện đều -> 60°)
  const tetra = buildSolid3DMesh('tetra', v3(0, 0, 0), 4, 4, 4)
  const vS = tetra.vertices[3]
  const vA = tetra.vertices[0]
  const vB = tetra.vertices[1]
  const midAB = v3((vA.x + vB.x) * 0.5, (vA.y + vB.y) * 0.5, (vA.z + vB.z) * 0.5)
  const ang = angleAtPlace3D({ a: vS, b: vA, label: 'SA' }, { a: vS, b: vB, label: 'SB' }, midAB)
  assert.ok(ang)
  assert.equal(dim3DLabel({ dim: 'angular', plane: ang.plane, points: ang.points }), '60°')

  // 4. Bán kính, Đường kính, Bán kính gãy, Chiều dài cung trên hình trụ bán kính 2
  const cylState = emptySpace3DState()
  cylState.objects.push({
    kind: 'solid3d',
    id: 'cyl-1',
    solid: 'cylinder',
    center: v3(0, 0, 0),
    a: 2,
    b: 2,
    h: 4,
    color: '#0284c7',
    fill: '#38bdf8',
    opacity: 0.16,
    showLabels: true,
    wireframe: false,
  })
  const circles = collectSpace3DCircles(cylState)
  assert.ok(circles.length >= 2)
  const botCircle = circles[0]
  const rDim = measurePickedCircle3D('radius', botCircle, v3(2, 0, 0))
  const dDim = measurePickedCircle3D('diameter', botCircle, v3(2, 0, 0))
  const jDim = measurePickedCircle3D('jogged', botCircle, v3(3, 1, 0))
  const aDim = measurePickedArc3D(botCircle, v3(4, 0, 0))
  assert.equal(rDim && dim3DLabel(rDim), 'R 2')
  assert.equal(dDim && dim3DLabel(dDim), 'Ø 4')
  assert.equal(jDim && dim3DLabel(jDim), 'R 2')
  assert.equal(aDim && dim3DLabel(aDim), '12.57')

  const pCircleRim = projectPoint3D(v3(2, 0, 0), cylState.camera, 900, 620)
  const hitC = hitTestSpace3DCircle(cylState, pCircleRim.x, pCircleRim.y, 900, 620, 18)
  assert.ok(hitC && Math.abs(hitC.radius - 2) < 1e-4)

  // 5. Tọa độ điểm (Ordinate) & đồng bộ học sinh + dịch chuyển hệ trục
  const ord = composeDim3D('ordinate', [v3(2, -1, 3), v3(3, -1, 3)], oxy, null, defaultSpace3DFrame())
  assert.ok(ord && dim3DLabel(ord) === '(2; -1; 3)')

  const dimObj = {
    kind: 'dim3d' as const,
    id: 'dim-1',
    dim: 'aligned' as const,
    plane: oxy,
    points: [v3(0, 0, 0), v3(3, 0, 0), v3(1.5, 1.5, 0)],
    color: '#0284c7',
    frameId: SPACE3D_DEFAULT_FRAME_ID,
  }
  const stWithDim = sanitizeSpace3DState({ ...emptySpace3DState(), objects: [dimObj] })
  assert.equal(stWithDim.objects.length, 1)
  assert.equal(stWithDim.objects[0].kind, 'dim3d')

  const pDimMid = projectPoint3D(v3(1.5, 1.5, 0), stWithDim.camera, 900, 620)
  assert.equal(hitTestSpace3DDim(stWithDim, pDimMid.x, pDimMid.y, 900, 620, 16)?.id, 'dim-1')

  const moved = translateSpace3DFrame(stWithDim, SPACE3D_DEFAULT_FRAME_ID, v3(5, 0, 0))
  const movedDim = moved.objects[0]
  assert.ok(movedDim.kind === 'dim3d' && Math.abs(movedDim.points[0].x - 5) < 1e-4 && Math.abs(movedDim.points[1].x - 8) < 1e-4)

  const student = applyWhiteboardMessage(emptyWhiteboardState(), { type: 'whiteboard-3d-sync', space3d: moved })
  assert.equal(student.space3d?.objects[0]?.kind, 'dim3d')
})

test('bấm chọn hệ trục trên bản đồ con nhận đúng ô hệ trục và căn giữa về góc nhìn 3D tiêu chuẩn dễ nhìn nhất', () => {
  const f0 = defaultSpace3DFrame()
  const f1 = { id: 'frame-far', label: 'O₁', origin: v3(40, 0, 0) }
  const st = sanitizeSpace3DState({
    ...emptySpace3DState(),
    frames: [f0, f1],
    activeFrameId: f0.id,
    // Camera đang bị xoay nghiêng / phóng xa bất thường
    camera: { yaw: 2.8, pitch: 1.35, zoom: 20, target: v3(0, 0, 0), projection: 'ortho' },
    objects: [
      {
        kind: 'solid3d',
        id: 'cube-far',
        solid: 'cube',
        center: v3(40, 0, 0),
        a: 4,
        b: 4,
        h: 4,
        color: '#1d4ed8',
        fill: '#38bdf8',
        opacity: 0.16,
        showLabels: true,
        wireframe: false,
        frameId: f1.id,
      },
    ],
  })

  // 1. Khi 2 hệ trục ở xa nhau (40 đơn vị), ô trên bản đồ con thu nhỏ nhưng bấm gần tâm O₁ vẫn nhận chính xác f1
  const bounds = space3DMinimapBounds(st)
  const tf = computeSpace3DMinimapTransform(bounds, 180, 116, 8)
  const pF1 = worldToMinimap3D(f1.origin, tf)
  const hit = findSpace3DFrameAtMinimapPx([f0, f1], pF1.mx + 6, pF1.my - 5, tf, 16)
  assert.equal(hit?.id, f1.id)

  // 2. standardCameraForFrame3D đưa hệ trục O₁ về chính giữa màn hình với góc nhìn chuẩn SGK Oxyz & zoom dễ nhìn
  const camStd = standardCameraForFrame3D(st, f1, 1000, 640)
  assert.equal(camStd.yaw, DEFAULT_SPACE3D_CAMERA.yaw)
  assert.equal(camStd.pitch, DEFAULT_SPACE3D_CAMERA.pitch)
  assert.equal(camStd.projection, 'perspective')
  assert.equal(camStd.target.x, 40)
  assert.equal(camStd.target.y, 0)
  assert.ok(Math.abs(camStd.target.z - 2) < 1e-4)
  assert.ok(camStd.zoom >= 35 && camStd.zoom <= 78)

  // Điểm tâm hình khối (40, 0, 2) chiếu đúng vào chính giữa màn hình (500, 345)
  const projCenter = projectPoint3D(v3(40, 0, 2), camStd, 1000, 640)
  assert.ok(Math.abs(projCenter.x - 500) < 1)
  assert.ok(Math.abs(projCenter.y - 640 * 0.54) < 1)
})

test('kéo dài đường thẳng 3D: chiếu tia lên đường thẳng vô hạn giữ đúng phương 3D ở cả hai đầu', () => {
  const a = v3(1, -1, 0)
  const b = v3(-1, 1, 2.5)
  for (const projection of ['perspective', 'ortho'] as const) {
    const cam = { ...DEFAULT_SPACE3D_CAMERA, projection }
    const targetB = v3(a.x + 1.8 * (b.x - a.x), a.y + 1.8 * (b.y - a.y), a.z + 1.8 * (b.z - a.z))
    const pB = projectPoint3D(targetB, cam, 900, 620)
    assert.equal(pB.visible, true)
    const rayB = screenToRay3D(pB.x, pB.y, cam, 900, 620)
    const hitB = closestPointRayToInfiniteLine3D(rayB, a, b)
    assert.ok(hitB)
    assert.ok(v3Dist(hitB.point, targetB) < 1e-3, `Expected exact projection past B in ${projection}`)
    const extB = resolveExtensionSegment3D(a, b, hitB.point, hitB.t)
    assert.ok(extB && extB.side === 'b')
    assert.ok(v3Dist(extB.start, b) < 1e-6)
    assert.ok(v3Dist(extB.end, targetB) < 1e-3)

    const targetA = v3(a.x - 0.7 * (b.x - a.x), a.y - 0.7 * (b.y - a.y), a.z - 0.7 * (b.z - a.z))
    const pA = projectPoint3D(targetA, cam, 900, 620)
    assert.equal(pA.visible, true)
    const rayA = screenToRay3D(pA.x, pA.y, cam, 900, 620)
    const hitA = closestPointRayToInfiniteLine3D(rayA, a, b)
    assert.ok(hitA)
    const extA = resolveExtensionSegment3D(a, b, hitA.point, hitA.t)
    assert.ok(extA && extA.side === 'a')
    assert.ok(v3Dist(extA.start, a) < 1e-6)
    assert.ok(v3Dist(extA.end, targetA) < 1e-3)
  }

  // Điểm nằm trong đoạn [a, b] không tạo đoạn kéo dài
  const mid = v3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  assert.equal(resolveExtensionSegment3D(a, b, mid, 0.5), null)
})

test('kéo dài đường thẳng 3D: tự bắt giao điểm với cạnh đồng phẳng, mặt phẳng và bỏ qua đường chéo nhau', () => {
  // Đoạn MN trên mặt z = 0 đi từ (0, 0, 0) tới (1, 1, 0) -> kéo dài cắt cạnh y = 3 tại (3, 3, 0)
  const base = { id: 'seg-mn', a: v3(0, 0, 0), b: v3(1, 1, 0), label: 'MN', sourceKind: 'segment3d' as const }
  const snaps = computeExtendedLineIntersections3D(
    base,
    [
      base,
      { id: 'edge-bc', a: v3(0, 3, 0), b: v3(5, 3, 0), label: 'BC', sourceKind: 'solid3d' },
      // Đường chéo nhau ở độ cao z = 2 (không đồng phẳng) -> phải bỏ qua
      { id: 'edge-skew', a: v3(0, 2, 2), b: v3(5, 2, 2), label: 'HK', sourceKind: 'solid3d' },
    ],
    [{ point: v3(0, 4, 0), normal: v3(0, 1, 0), label: '(P)' }],
  )
  const hitBC = snaps.find((s) => s.label === 'Giao BC')
  assert.ok(hitBC, 'Must find intersection with coplanar edge BC')
  assert.ok(v3Dist(hitBC.pos, v3(3, 3, 0)) < 1e-4)
  assert.equal(snaps.some((s) => s.label.includes('HK')), false, 'Skew edge must not produce false intersection')
  const hitP = snaps.find((s) => s.label === 'Giao (P)')
  assert.ok(hitP, 'Must find intersection with plane (P)')
  assert.ok(v3Dist(hitP.pos, v3(4, 4, 0)) < 1e-4)

  // Kiểm tra gom giao điểm trực tiếp trên cảnh 3D và hút nam châm khi rê chuột gần giao điểm
  const st = sanitizeSpace3DState({
    ...emptySpace3DState(),
    objects: [
      {
        kind: 'segment3d',
        id: 'seg-mn',
        a: v3(0, 0, 0),
        b: v3(1, 1, 0),
        color: '#ea580c',
        size: 2.2,
        lineStyle: 'dashed',
      },
      {
        kind: 'segment3d',
        id: 'edge-bc',
        a: v3(0, 3, 0),
        b: v3(5, 3, 0),
        color: '#1d4ed8',
        size: 2,
        lineStyle: 'solid',
        labelA: 'B',
        labelB: 'C',
      },
    ],
  })
  const sceneSnaps = collectExtendedLineSnaps3D(st, 0, base)
  assert.ok(sceneSnaps.some((s) => v3Dist(s.pos, v3(3, 3, 0)) < 1e-4))
  const projI = projectPoint3D(v3(3, 3, 0), st.camera, 900, 620)
  const resolved = resolvePointOnExtendedLine3D(st, projI.x + 3, projI.y - 2, 900, 620, 0, base, 18)
  assert.ok(resolved?.snap && resolved.ext)
  assert.ok(v3Dist(resolved.ext.end, v3(3, 3, 0)) < 1e-4)

  // Kéo dài nhanh 1 đầu / 2 đầu luôn thẳng hàng đúng độ dài
  const both = buildQuickExtension3D(v3(0, 0, 0), v3(0, 0, 2), 'both', 1.5)
  assert.equal(both.length, 2)
  assert.ok(v3Dist(both[0].start, v3(0, 0, 2)) < 1e-6)
  assert.ok(v3Dist(both[0].end, v3(0, 0, 3.5)) < 1e-6)
  assert.ok(v3Dist(both[1].start, v3(0, 0, 0)) < 1e-6)
  assert.ok(v3Dist(both[1].end, v3(0, 0, -1.5)) < 1e-6)
})
