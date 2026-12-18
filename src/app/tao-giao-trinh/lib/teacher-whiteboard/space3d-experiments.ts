import type { Space3DExperimentId, Space3DExperimentObject, Vec3 } from './space3d-types'
import {
  clipPolyhedronByPlane,
  polygonArea3D,
  rotateAroundAxis,
  v3,
  v3Add,
  v3Cross,
  v3Dist,
  v3Dot,
  v3Len,
  v3Lerp,
  v3Mid,
  v3Norm,
  v3Scale,
  v3Sub,
} from './space3d-math'
import { buildSolid3DMesh } from './space3d-solids'

export type Experiment3DSubject = 'geometry' | 'physics' | 'chemistry' | 'astronomy-bio'

export type I18nLabel = [string, string, string, string, string]

export type Experiment3DSlider = {
  label: I18nLabel
  min: number
  max: number
  step: number
  unit?: string
}

export type Experiment3DVariant = {
  id: string
  label: I18nLabel
}

export type Experiment3DDefinition = {
  id: Space3DExperimentId
  subject: Experiment3DSubject
  label: I18nLabel
  summary: I18nLabel
  defaultVariant: string
  variants?: Experiment3DVariant[]
  defaultParams: number[]
  sliders: Experiment3DSlider[]
  animated: boolean
  defaultRunning: boolean
}

export type Scene3DFace = {
  points: Vec3[]
  fill: string
  stroke?: string
  opacity: number
  lineWidth?: number
}

export type Scene3DLine = {
  a: Vec3
  b: Vec3
  color: string
  width?: number
  dashed?: boolean
}

export type Scene3DArrow = {
  from: Vec3
  to: Vec3
  color: string
  width?: number
  label?: string
}

export type Scene3DSphere = {
  pos: Vec3
  radius: number
  color: string
  highlight?: string
  label?: string
  ring?: { normal: Vec3; radius: number; color: string }
}

export type Scene3DLabel = {
  pos: Vec3
  text: string
  color: string
  bold?: boolean
}

export type Experiment3DScene = {
  faces: Scene3DFace[]
  lines: Scene3DLine[]
  arrows: Scene3DArrow[]
  spheres: Scene3DSphere[]
  labels: Scene3DLabel[]
  snapPoints: { pos: Vec3; label?: string }[]
  metrics: string[]
}

export const SPACE3D_EXPERIMENT_SUBJECTS: {
  id: Experiment3DSubject
  label: I18nLabel
  color: string
}[] = [
  { id: 'geometry', label: ['Hình học 3D', '3D Geometry', '立体几何', '立体幾何', '공간기하'], color: '#2563eb' },
  { id: 'physics', label: ['Vật lí 3D', '3D Physics', '3D物理', '3D物理', '3D 물리'], color: '#d97706' },
  { id: 'chemistry', label: ['Hoá học 3D', '3D Chemistry', '3D化学', '3D化学', '3D 화학'], color: '#059669' },
  { id: 'astronomy-bio', label: ['Thiên văn & Sinh', 'Astro & Bio', '天文与生物', '天文・生物', '천문·생물'], color: '#7c3aed' },
]

export const SPACE3D_EXPERIMENTS: readonly Experiment3DDefinition[] = [
  // === 1. HÌNH HỌC KHÔNG GIAN 3D ===
  {
    id: 'cross-section-3d',
    subject: 'geometry',
    label: ['Thiết diện cắt khối 3D', '3D Cross-section Slicer', '立体截面实验', '立体の切断面', '입체 단면 실험'],
    summary: ['Cắt chóp / lập phương bằng mặt phẳng (P) động, tự tính các giao điểm & diện tích thiết diện', 'Slice a solid with an adjustable 3D plane and compute intersection vertices and area', '用可调平面截立体并计算交点与截面面积', '平面で立体を切断し交点と断面積を計算', '평면으로 입체를 잘라 교점과 단면적 계산'],
    defaultVariant: 'pyramid',
    variants: [
      { id: 'pyramid', label: ['Chóp S.ABCD', 'Pyramid S.ABCD', '四棱锥 S.ABCD', '四角錐 S.ABCD', '사각뿔 S.ABCD'] },
      { id: 'cube', label: ['Lập phương ABCD.A\'B\'C\'D\'', 'Cube', '正方体', '立方体', '정육면체'] },
      { id: 'tetra', label: ['Tứ diện S.ABC', 'Tetrahedron S.ABC', '四面体 S.ABC', '四面体 S.ABC', '사면체 S.ABC'] },
    ],
    defaultParams: [1.5, 22, -15],
    sliders: [
      { label: ['Độ cao cắt z', 'Slice height z', '截面高度 z', '切断高さ z', '절단 높이 z'], min: 0.2, max: 3.4, step: 0.05 },
      { label: ['Nghiêng α (°)', 'Tilt α (°)', '倾角 α (°)', '傾き α (°)', '기울기 α (°)'], min: -55, max: 55, step: 1, unit: '°' },
      { label: ['Xoay β (°)', 'Roll β (°)', '偏转 β (°)', '回転 β (°)', '회전 β (°)'], min: -55, max: 55, step: 1, unit: '°' },
    ],
    animated: true,
    defaultRunning: false,
  },
  {
    id: 'net-unfold-3d',
    subject: 'geometry',
    label: ['Trải phẳng khối đa diện', 'Polyhedron Net Unfold', '多面体展开图', '多面体の展開図', '다면체 전개도'],
    summary: ['Mở dần các mặt bên từ khối 3D thành hình khai triển 2D trên mặt phẳng đáy (Oxy)', 'Smoothly unfold 3D faces into a flat 2D net on Oxy', '将立体侧面平滑展开为平面展开图', '3D立体を平面展開図へ滑らかに展開', '입체 면을 평면 전개도로 부드럽게 펼침'],
    defaultVariant: 'cube',
    variants: [
      { id: 'cube', label: ['Hình lập phương', 'Cube', '正方体', '立方体', '정육면체'] },
      { id: 'pyramid', label: ['Chóp tứ giác đều', 'Square pyramid', '正四棱锥', '正四角錐', '정사각뿔'] },
      { id: 'tetra', label: ['Tứ diện đều', 'Tetrahedron', '正四面体', '正四面体', '정사면체'] },
    ],
    defaultParams: [0.35, 2.2, 2.8],
    sliders: [
      { label: ['Độ mở (%)', 'Unfold (%)', '展开度 (%)', '展開度 (%)', '펼침 (%)'], min: 0, max: 1, step: 0.01 },
      { label: ['Cạnh đáy a', 'Base edge a', '底边 a', '底辺 a', '밑변 a'], min: 1.4, max: 3.0, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'revolution-solid-3d',
    subject: 'geometry',
    label: ['Tạo mặt tròn xoay 3D', 'Surface of Revolution', '旋转体生成', '回転体の生成', '회전체 생성'],
    summary: ['Quay đường sinh quanh trục Oz từ 0° đến 360° tạo hình nón, hình trụ, hình cầu, paraboloid', 'Revolve a generator around Oz from 0° to 360° to sweep cone, cylinder, sphere, or paraboloid', '绕 Oz 轴旋转母线生成圆锥、圆柱、球和抛物面', '母線を Oz 軸周りに回転して回転体を生成', '모선을 Oz 축 주위로 회전해 회전체 생성'],
    defaultVariant: 'cone',
    variants: [
      { id: 'cone', label: ['Tam giác vuông → Hình nón', 'Triangle → Cone', '直角三角形→圆锥', '三角形→円錐', '삼각형→원뿔'] },
      { id: 'cylinder', label: ['Hình chữ nhật → Hình trụ', 'Rect → Cylinder', '矩形→圆柱', '長方形→円柱', '사각형→원기둥'] },
      { id: 'sphere', label: ['Nửa đường tròn → Hình cầu', 'Semicircle → Sphere', '半圆→球', '半円→球', '반원→구'] },
      { id: 'paraboloid', label: ['Parabol → Paraboloid', 'Parabola → Paraboloid', '抛物线→抛物面', '放物線→放物面', '포물선→포물면'] },
    ],
    defaultParams: [270, 1.8, 3.2],
    sliders: [
      { label: ['Góc quay φ (°)', 'Sweep angle (°)', '旋转角 (°)', '回転角 (°)', '회전각 (°)'], min: 15, max: 360, step: 5, unit: '°' },
      { label: ['Bán kính R', 'Radius R', '半径 R', '半径 R', '반지름 R'], min: 1.0, max: 2.8, step: 0.1 },
      { label: ['Chiều cao h', 'Height h', '高 h', '高さ h', '높이 h'], min: 1.6, max: 4.2, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'angle-distance-3d',
    subject: 'geometry',
    label: ['Góc & Khoảng cách Oxyz', '3D Angles & Distances', '空间角与距离', '空間の角と距離', '공간 각과 거리'],
    summary: ['Minh hoạ góc đường–mặt, góc nhị diện và khoảng cách từ điểm đến mặt phẳng kèm chân đường vuông góc', 'Visualize line-plane angle, dihedral angle, and point-to-plane distance with perpendicular foot', '可视化线面角、二面角和点到面距离及垂足', '線と面の角、二面角、点と面の距離を垂線付きで可視化', '선-면 각, 이면각, 점-평면 거리와 수선의 발 시각화'],
    defaultVariant: 'line-plane',
    variants: [
      { id: 'line-plane', label: ['Góc đường thẳng & mặt phẳng', 'Line–Plane angle', '线面角', '直線と平面の角', '직선과 평면의 각'] },
      { id: 'dihedral', label: ['Góc nhị diện [S, BC, A]', 'Dihedral angle', '二面角', '二面角', '이면각'] },
      { id: 'point-plane', label: ['Khoảng cách d(A, (SBC))', 'Point–Plane distance', '点到平面距离', '点と平面の距離', '점과 평면 거리'] },
    ],
    defaultParams: [3.4, 2.8, 0.5],
    sliders: [
      { label: ['Chiều cao SA', 'Height SA', '高 SA', '高さ SA', '높이 SA'], min: 1.4, max: 4.6, step: 0.1 },
      { label: ['Cạnh đáy a', 'Base a', '底边 a', '底辺 a', '밑변 a'], min: 1.6, max: 4.0, step: 0.1 },
    ],
    animated: false,
    defaultRunning: false,
  },
  {
    id: 'vector-box-3d',
    subject: 'geometry',
    label: ['Quy tắc hình hộp & Tích có hướng', '3D Vectors & Cross Product', '空间向量与叉积', '空間ベクトルと外積', '공간 벡터와 외적'],
    summary: ['Biểu diễn tổng 3 vectơ theo quy tắc hình hộp và vectơ tích có hướng [u, v] vuông góc mặt phẳng (u, v)', 'Show parallelepiped vector sum and cross product u × v with area and volume', '展示平行六面体向量和与叉积及其面积体积', '平行六面体のベクトル和と外積・面積・体積を表示', '평행육면체 벡터 합과 외적·넓이·부피 표시'],
    defaultVariant: 'cross',
    variants: [
      { id: 'cross', label: ['Tích có hướng u × v', 'Cross product u × v', '向量叉积 u × v', '外積 u × v', '외적 u × v'] },
      { id: 'parallelepiped', label: ['Quy tắc hình hộp a + b + c', 'Parallelepiped rule', '平行六面体法则', '平行六面体の法則', '평행육면체 법칙'] },
    ],
    defaultParams: [2.4, 2.2, 60],
    sliders: [
      { label: ['Độ dài |u|', 'Length |u|', '长度 |u|', '長さ |u|', '길이 |u|'], min: 1.0, max: 3.6, step: 0.1 },
      { label: ['Độ dài |v|', 'Length |v|', '长度 |v|', '長さ |v|', '길이 |v|'], min: 1.0, max: 3.6, step: 0.1 },
      { label: ['Góc (u, v) (°)', 'Angle (u, v)', '夹角 (u, v)', 'なす角 (u, v)', '사잇각 (u, v)'], min: 15, max: 165, step: 5, unit: '°' },
    ],
    animated: false,
    defaultRunning: false,
  },
  {
    id: 'orthographic-proj-3d',
    subject: 'geometry',
    label: ['3 hình chiếu vuông góc', '3-View Orthographic Projection', '三视图投影', '三面図投影', '삼면도 투영'],
    summary: ['Chiếu đồng thời khối 3D lên 3 mặt phẳng (Oxy) bằng, (Oxz) đứng, (Oyz) cạnh kèm tia chiếu nét đứt', 'Project a 3D solid simultaneously onto top, front, and side orthographic planes', '同时向水平、正面和侧面投影生成三视图', '3D立体を平面図・正面図・側面図へ同時投影', '입체를 평면도·정면도·측면도로 동시 투영'],
    defaultVariant: 'l-block',
    variants: [
      { id: 'l-block', label: ['Khối chữ L (Công nghệ)', 'L-Block', 'L形块', 'L字ブロック', 'L자 블록'] },
      { id: 'pyramid', label: ['Hình chóp S.ABCD', 'Pyramid', '四棱锥', '四角錐', '사각뿔'] },
    ],
    defaultParams: [1.8, 1.5, 1.8],
    sliders: [
      { label: ['Tâm X', 'Center X', '中心 X', '中心 X', '중심 X'], min: 1.0, max: 3.2, step: 0.1 },
      { label: ['Tâm Y', 'Center Y', '中心 Y', '中心 Y', '중심 Y'], min: 1.0, max: 3.2, step: 0.1 },
      { label: ['Cao độ Z', 'Height Z', '高度 Z', '高さ Z', '높이 Z'], min: 1.0, max: 3.2, step: 0.1 },
    ],
    animated: false,
    defaultRunning: false,
  },

  // === 2. VẬT LÍ 3D ===
  {
    id: 'projectile-3d',
    subject: 'physics',
    label: ['Ném xiên trong không gian 3D', '3D Projectile Motion', '三维斜抛运动', '3D斜方投射', '3D 포물선 운동'],
    summary: ['Quỹ đạo parabol 3D, hình chiếu xuống mặt đất (Oxy), vectơ vận tốc và gió ngang', '3D parabolic trajectory with ground shadow, velocity vector, and crosswind', '三维抛物轨迹、地面投影、速度矢量与侧风', '3D放物軌道、地面投影、速度ベクトルと横風', '3D 포물선 궤적, 지면 투영, 속도 벡터와 횡풍'],
    defaultVariant: 'vacuum',
    variants: [
      { id: 'vacuum', label: ['Không có gió ngang', 'No crosswind', '无侧风', '横風なし', '횡풍 없음'] },
      { id: 'wind', label: ['Có gió thổi theo trục Oy', 'With Oy crosswind', '含 Oy 侧风', 'Oy 横風あり', 'Oy 횡풍 포함'] },
    ],
    defaultParams: [8.5, 52, 20],
    sliders: [
      { label: ['Vận tốc v₀ (m/s)', 'Speed v₀', '初速 v₀', '初速 v₀', '초속 v₀'], min: 4, max: 12, step: 0.5, unit: ' m/s' },
      { label: ['Góc nâng α (°)', 'Elevation α', '仰角 α', '仰角 α', '발사각 α'], min: 15, max: 80, step: 1, unit: '°' },
      { label: ['Góc phương vị φ (°)', 'Azimuth φ', '方位角 φ', '方位角 φ', '방위각 φ'], min: -45, max: 65, step: 5, unit: '°' },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'lorentz-helix-3d',
    subject: 'physics',
    label: ['Lực Lorentz — Quỹ đạo xoắn ốc', 'Lorentz Force Helix', '洛伦兹力螺旋轨迹', 'ローレンツ力らせん運動', '로렌츠 힘 나선 궤적'],
    summary: ['Hạt mang điện bay vào từ trường đều B ∥ Oz tạo quỹ đạo xoắn ốc 3D kèm vectơ v, B, F_L', 'Charged particle in uniform B along Oz tracing a 3D helix with live v, B, F_L vectors', '带电粒子在匀强磁场中作三维螺旋运动并标注矢量', '一様磁場中の荷電粒子の3Dらせん運動とベクトル表示', '균일 자기장 속 하전입자의 3D 나선 궤적 및 벡터'],
    defaultVariant: 'positive',
    variants: [
      { id: 'positive', label: ['Điện tích dương (q > 0)', 'Positive (q > 0)', '正电荷 (q > 0)', '正電荷 (q > 0)', '양전하 (q > 0)'] },
      { id: 'negative', label: ['Điện tích âm (q < 0)', 'Negative (q < 0)', '负电荷 (q < 0)', '負電荷 (q < 0)', '음전하 (q < 0)'] },
    ],
    defaultParams: [1.6, 1.3, 1.2],
    sliders: [
      { label: ['Cảm ứng từ B (T)', 'Magnetic B', '磁感应强度 B', '磁束密度 B', '자기장 B'], min: 0.6, max: 2.8, step: 0.1, unit: ' T' },
      { label: ['Vận tốc ngang v⊥', 'Transverse v⊥', '垂直速度 v⊥', '垂直速度 v⊥', '수직 속도 v⊥'], min: 0.6, max: 2.4, step: 0.1 },
      { label: ['Vận tốc dọc v∥', 'Parallel v∥', '平行速度 v∥', '平行速度 v∥', '평행 속도 v∥'], min: 0.0, max: 2.0, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'em-wave-3d',
    subject: 'physics',
    label: ['Sóng điện từ 3D (E ⊥ B)', '3D Electromagnetic Wave', '三维电磁波 (E ⊥ B)', '3D電磁波 (E ⊥ B)', '3D 전자기파 (E ⊥ B)'],
    summary: ['Sóng ngang lan truyền theo Ox với điện trường E (đỏ) vuông góc từ trường B (xanh dương)', 'Transverse EM wave along Ox showing orthogonal oscillating E (red) and B (blue) fields', '沿 Ox 传播的横电磁波，电场 E 与磁场 B 相互垂直', 'Ox 方向に伝播する電磁波と直交する電場 E・磁場 B', 'Ox 방향으로 진행하는 전자기파와 직교 E·B 장'],
    defaultVariant: 'linear',
    variants: [
      { id: 'linear', label: ['Phân cực thẳng', 'Linear polarized', '线偏振', '直線偏光', '직선 편광'] },
      { id: 'circular', label: ['Phân cực tròn', 'Circular polarized', '圆偏振', '円偏光', '원 편광'] },
    ],
    defaultParams: [1.5, 1.6, 1.4],
    sliders: [
      { label: ['Tần số f', 'Frequency f', '频率 f', '振動数 f', '진동수 f'], min: 0.6, max: 2.8, step: 0.1 },
      { label: ['Biên độ E₀', 'Amplitude E₀', '振幅 E₀', '振幅 E₀', '진폭 E₀'], min: 0.6, max: 2.4, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'wave-interference-3d',
    subject: 'physics',
    label: ['Giao thoa sóng mặt nước 3D', '3D Wave Interference', '三维水波干涉', '3D水面波の干渉', '3D 수면파 간섭'],
    summary: ['Lưới mặt sóng 3D từ 2 nguồn kết hợp S₁, S₂ hiện rõ vân cực đại và vân cực tiểu', 'Live 3D surface wave mesh from two coherent sources S₁ and S₂ showing interference fringes', '两相干波源形成的三维水面干涉波面', '2つのコヒーレント波源による3D干渉波面', '두 결맞은 파원의 3D 수면 간섭 파면'],
    defaultVariant: 'in-phase',
    variants: [
      { id: 'in-phase', label: ['Cùng pha', 'In phase', '同相', '同位相', '동위상'] },
      { id: 'anti-phase', label: ['Ngược pha', 'Anti-phase', '反相', '逆位相', '반대 위상'] },
    ],
    defaultParams: [2.4, 2.2, 0.55],
    sliders: [
      { label: ['Khoảng cách S₁S₂', 'Source spacing', '波源间距', '波源間隔', '파원 간격'], min: 1.0, max: 4.0, step: 0.2 },
      { label: ['Số sóng k', 'Wave number k', '波数 k', '波数 k', '파수 k'], min: 1.2, max: 3.8, step: 0.2 },
      { label: ['Biên độ A', 'Amplitude A', '振幅 A', '振幅 A', '진폭 A'], min: 0.25, max: 0.9, step: 0.05 },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'magnetic-dipole-3d',
    subject: 'physics',
    label: ['Từ trường nam châm 3D', '3D Magnetic Dipole Field', '三维磁偶极子磁场', '3D棒磁石の磁場', '3D 막대자석 자기장'],
    summary: ['Đường sức từ không gian 3D quanh nam châm thẳng Bắc–Nam theo quy tắc vào Nam ra Bắc', '3D magnetic field loops around a bar magnet from North (red) to South (blue)', '三维条形磁铁周围从北极到南极的立体磁感线', '棒磁石周囲のN極からS極への3D磁力線', '막대자석 주위 N극에서 S극으로의 3D 자기력선'],
    defaultVariant: 'bar',
    variants: [
      { id: 'bar', label: ['Nam châm thẳng', 'Bar magnet', '条形磁铁', '棒磁石', '막대자석'] },
      { id: 'solenoid', label: ['Ống dây có dòng điện', 'Current solenoid', '通电螺线管', 'ソレノイドコイル', '솔레노이드 코일'] },
    ],
    defaultParams: [6, 1.0, 0],
    sliders: [
      { label: ['Số mặt phẳng sức từ', 'Field planes', '磁感面数', '磁力線面数', '자기력선 면 수'], min: 3, max: 8, step: 1 },
      { label: ['Cường độ từ', 'Field strength', '磁场强度', '磁場強度', '자기장 세기'], min: 0.6, max: 1.6, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },

  // === 3. HOÁ HỌC 3D ===
  {
    id: 'molecule-vsepr-3d',
    subject: 'chemistry',
    label: ['Hình học phân tử VSEPR 3D', '3D VSEPR Molecular Geometry', 'VSEPR 分子空间构型', 'VSEPR 分子の立体構造', 'VSEPR 분자 입체 구조'],
    summary: ['Mô hình phân tử 3D dạng cầu–thanh kèm góc liên kết chuẩn: CH₄, H₂O, NH₃, CO₂, BF₃, SF₆, Benzen', 'Interactive 3D ball-and-stick VSEPR molecules with exact bond angles', '交互式三维球棍分子模型及键角展示', '結合角付き3D球棒分子モデル', '결합각이 표시된 3D 공-막대 분자 모델'],
    defaultVariant: 'ch4',
    variants: [
      { id: 'ch4', label: ['CH₄ — Tứ diện (109.5°)', 'CH₄ — Tetrahedral', 'CH₄ — 正四面体', 'CH₄ — 正四面体', 'CH₄ — 정사면체'] },
      { id: 'h2o', label: ['H₂O — Góc chữ V (104.5°)', 'H₂O — Bent', 'H₂O — V形', 'H₂O — 折れ線形', 'H₂O — 굽은형'] },
      { id: 'nh3', label: ['NH₃ — Chóp tam giác (107°)', 'NH₃ — Trigonal pyramidal', 'NH₃ — 三角锥形', 'NH₃ — 三角錐形', 'NH₃ — 삼각뿔형'] },
      { id: 'co2', label: ['CO₂ — Thẳng hàng (180°)', 'CO₂ — Linear', 'CO₂ — 直线形', 'CO₂ — 直線形', 'CO₂ — 직선형'] },
      { id: 'bf3', label: ['BF₃ — Tam giác phẳng (120°)', 'BF₃ — Trigonal planar', 'BF₃ — 平面三角形', 'BF₃ — 平面三角形', 'BF₃ — 평면 삼각형'] },
      { id: 'sf6', label: ['SF₆ — Bát diện (90°)', 'SF₆ — Octahedral', 'SF₆ — 正八面体', 'SF₆ — 正八面体', 'SF₆ — 정팔면체'] },
      { id: 'c6h6', label: ['C₆H₆ — Vòng Benzen', 'C₆H₆ — Benzene ring', 'C₆H₆ — 苯环', 'C₆H₆ — ベンゼン環', 'C₆H₆ — 벤젠 고리'] },
    ],
    defaultParams: [1.0, 0, 0],
    sliders: [
      { label: ['Tỉ lệ độ dài liên kết', 'Bond scale', '键长比例', '結合長倍率', '결합 길이 배율'], min: 0.7, max: 1.4, step: 0.05 },
    ],
    animated: true,
    defaultRunning: false,
  },
  {
    id: 'crystal-lattice-3d',
    subject: 'chemistry',
    label: ['Mạng tinh thể 3D', '3D Crystal Lattices', '三维晶体结构', '3D結晶格子', '3D 결정 격자'],
    summary: ['Ô mạng cơ sở tinh thể ion NaCl, mạng lập phương tâm khối (BCC), tâm mặt (FCC) và Kim cương', 'Interactive 3D unit cells: NaCl, Diamond, Simple Cubic, BCC, and FCC', '交互式三维晶胞：NaCl、金刚石、SC、BCC、FCC', '3D単位格子：NaCl・ダイヤモンド・SC・BCC・FCC', '3D 단위세포: NaCl, 다이아몬드, SC, BCC, FCC'],
    defaultVariant: 'nacl',
    variants: [
      { id: 'nacl', label: ['Tinh thể muối ăn NaCl', 'NaCl Ionic Lattice', 'NaCl 离子晶体', 'NaCl イオン結晶', 'NaCl 이온 결정'] },
      { id: 'bcc', label: ['Lập phương tâm khối (BCC — Fe)', 'BCC (Fe)', '体心立方 (BCC)', '体心立方 (BCC)', '체심입방 (BCC)'] },
      { id: 'fcc', label: ['Lập phương tâm mặt (FCC — Cu)', 'FCC (Cu)', '面心立方 (FCC)', '面心立方 (FCC)', '면심입방 (FCC)'] },
      { id: 'diamond', label: ['Mạng tinh thể Kim cương (C)', 'Diamond (C)', '金刚石晶体', 'ダイヤモンド結晶', '다이아몬드 결정'] },
    ],
    defaultParams: [2.8, 1.0, 0],
    sliders: [
      { label: ['Hằng số mạng a', 'Lattice constant a', '晶格常数 a', '格子定数 a', '격자 상수 a'], min: 2.0, max: 3.8, step: 0.1 },
      { label: ['Cỡ nguyên tử', 'Atom size', '原子大小', '原子サイズ', '원자 크기'], min: 0.6, max: 1.5, step: 0.05 },
    ],
    animated: true,
    defaultRunning: false,
  },
  {
    id: 'atom-orbital-3d',
    subject: 'chemistry',
    label: ['Nguyên tử Bohr & Orbital 3D', '3D Atom & Orbitals', '三维原子与轨道', '3D原子と軌道', '3D 원자 및 오비탈'],
    summary: ['Mô phỏng electron chuyển động trên các lớp vỏ 3D hoặc đám mây orbital s, p_x, p_y, p_z', 'Animated 3D electron shells or s / p_x / p_y / p_z atomic orbitals', '动态三维电子层模型及 s、p 原子轨道', '3D電子殻モデルおよび s・p 原子軌道', '3D 전자껍질 및 s·p 원자 오비탈'],
    defaultVariant: 'bohr',
    variants: [
      { id: 'bohr', label: ['Mô hình lớp vỏ 3D (Carbon C)', '3D Shells (Carbon)', '三维电子层 (C)', '3D電子殻 (C)', '3D 전자껍질 (C)'] },
      { id: 'orbital-p', label: ['Orbital p (p_x, p_y, p_z)', 'p Orbitals', 'p 轨道', 'p 軌道', 'p 오비탈'] },
    ],
    defaultParams: [1.0, 1.0, 0],
    sliders: [
      { label: ['Tốc độ quay', 'Orbit speed', '公转速度', '回転速度', '공전 속도'], min: 0.3, max: 2.5, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },

  // === 4. THIÊN VĂN & SINH HỌC 3D ===
  {
    id: 'solar-orbit-3d',
    subject: 'astronomy-bio',
    label: ['Hệ Mặt Trời & Trái Đất – Mặt Trăng 3D', '3D Solar & Earth-Moon Orbits', '三维太阳系与地月轨道', '3D太陽系と地球・月軌道', '3D 태양계 및 지구-달 궤도'],
    summary: ['Quỹ đạo Trái Đất nghiêng trục 23.5° quanh Mặt Trời tạo 4 mùa và Mặt Trăng quay quanh Trái Đất', '3D Sun, 23.5° tilted Earth seasons, Moon orbit, and inner planets', '三维太阳、23.5° 倾角地球四季与月球公转轨道', '3D太陽・23.5°傾いた地球の季節・月の公転軌道', '3D 태양, 23.5° 기울어진 지구와 달 공전 궤도'],
    defaultVariant: 'earth-moon',
    variants: [
      { id: 'earth-moon', label: ['Mặt Trời – Trái Đất (23.5°) – Mặt Trăng', 'Sun–Earth–Moon', '日地月系统', '太陽・地球・月', '태양-지구-달'] },
      { id: 'inner-solar', label: ['Hệ Mặt Trời (4 hành tinh đất đá)', 'Inner Solar System', '内太阳系', '内太陽系', '내행성계'] },
    ],
    defaultParams: [1.0, 23.5, 0],
    sliders: [
      { label: ['Tốc độ quỹ đạo', 'Orbital speed', '公转速度', '公転速度', '공전 속도'], min: 0.2, max: 3.0, step: 0.1 },
      { label: ['Độ nghiêng trục (°)', 'Axial tilt (°)', '地轴倾角 (°)', '地軸傾き (°)', '자전축 기울기 (°)'], min: 0, max: 45, step: 0.5, unit: '°' },
    ],
    animated: true,
    defaultRunning: true,
  },
  {
    id: 'dna-helix-3d',
    subject: 'astronomy-bio',
    label: ['Chuỗi xoắn kép ADN 3D', '3D DNA Double Helix', '三维 DNA 双螺旋', '3D DNA 二重らせん', '3D DNA 이중나선'],
    summary: ['Hai mạch đường–photphat xoắn kép 3D liên kết theo nguyên tắc bổ sung A–T và G–C', '3D DNA double helix with sugar-phosphate strands and complementary A–T / G–C base pairs', '三维 DNA 双螺旋及 A-T / G-C 碱基互补配对', '3D DNA二重らせんと相補的塩基対 A-T / G-C', '3D DNA 이중나선과 상보적 염기쌍 A-T / G-C'],
    defaultVariant: 'standard',
    variants: [
      { id: 'standard', label: ['Đoạn gen 12 cặp nu (A–T, G–C)', '12 Base Pairs', '12 碱基对', '12塩基対', '12 염기쌍'] },
    ],
    defaultParams: [12, 1.0, 0],
    sliders: [
      { label: ['Số cặp nuclêôtit', 'Base pairs', '碱基对数', '塩基対数', '염기쌍 수'], min: 6, max: 18, step: 1 },
      { label: ['Tốc độ xoay', 'Spin speed', '旋转速度', '回転速度', '회전 속도'], min: 0, max: 2.0, step: 0.1 },
    ],
    animated: true,
    defaultRunning: true,
  },
]

export function experiment3DDef(id: Space3DExperimentId): Experiment3DDefinition {
  return SPACE3D_EXPERIMENTS.find((item) => item.id === id) ?? SPACE3D_EXPERIMENTS[0]
}

export function createExperiment3DObject(
  id: string,
  experimentId: Space3DExperimentId,
  frameId?: string,
): Space3DExperimentObject {
  const def = experiment3DDef(experimentId)
  return {
    kind: 'experiment3d',
    id,
    experimentId,
    variant: def.defaultVariant,
    params: def.defaultParams.slice(),
    running: def.defaultRunning,
    clock: 0,
    ...(frameId ? { frameId } : {}),
  }
}

function emptyScene(): Experiment3DScene {
  return { faces: [], lines: [], arrows: [], spheres: [], labels: [], snapPoints: [], metrics: [] }
}

const SEC_LABELS = ['M', 'N', 'P', 'Q', 'E', 'F', 'K', 'L']

export function buildExperiment3DScene(obj: Space3DExperimentObject, liveTime: number): Experiment3DScene {
  const def = experiment3DDef(obj.experimentId)
  const p0 = obj.params[0] ?? def.defaultParams[0] ?? 0
  const p1 = obj.params[1] ?? def.defaultParams[1] ?? 0
  const p2 = obj.params[2] ?? def.defaultParams[2] ?? 0
  const t = obj.running ? obj.clock + liveTime : obj.clock
  const scene = emptyScene()

  // 1. THIẾT DIỆN CẮT KHỐI 3D
  if (obj.experimentId === 'cross-section-3d') {
    const kind = obj.variant === 'cube' ? 'cube' : obj.variant === 'tetra' ? 'tetra' : 'square-pyramid'
    const mesh = buildSolid3DMesh(kind, v3(0, 0, 0), 3.2, 3.2, 3.8)
    for (const face of mesh.faces) {
      scene.faces.push({
        points: face.map((idx) => mesh.vertices[idx]),
        fill: '#38bdf8',
        opacity: 0.14,
      })
    }
    for (const edge of mesh.edges) {
      scene.lines.push({
        a: mesh.vertices[edge.a],
        b: mesh.vertices[edge.b],
        color: '#1e3a8a',
        width: 1.8,
      })
    }
    mesh.vertices.forEach((pt, idx) => {
      const label = mesh.vertexLabels[idx]
      scene.snapPoints.push({ pos: pt, label })
      if (label) scene.labels.push({ pos: pt, text: label, color: '#0f172a', bold: true })
    })

    const animZ = obj.running ? 0.5 + 2.6 * (0.5 + 0.5 * Math.sin(t * 0.9)) : p0
    const alpha = (p1 * Math.PI) / 180
    const beta = (p2 * Math.PI) / 180
    const normal = v3Norm(v3(Math.sin(alpha), Math.sin(beta) * Math.cos(alpha), Math.cos(alpha) * Math.cos(beta)))
    const planePoint = v3(0, 0, animZ)
    const d = -v3Dot(normal, planePoint)

    // Vẽ khung mặt phẳng cắt (P) mờ
    const ref = Math.abs(normal.z) < 0.9 ? v3(0, 0, 1) : v3(1, 0, 0)
    const u = v3Norm(v3Cross(ref, normal))
    const w = v3Cross(normal, u)
    const rPlane = 2.7
    const planeCorners = [
      v3Add(planePoint, v3Add(v3Scale(u, -rPlane), v3Scale(w, -rPlane))),
      v3Add(planePoint, v3Add(v3Scale(u, rPlane), v3Scale(w, -rPlane))),
      v3Add(planePoint, v3Add(v3Scale(u, rPlane), v3Scale(w, rPlane))),
      v3Add(planePoint, v3Add(v3Scale(u, -rPlane), v3Scale(w, rPlane))),
    ]
    scene.faces.push({
      points: planeCorners,
      fill: '#f59e0b',
      stroke: 'rgba(217,119,6,0.55)',
      opacity: 0.14,
      lineWidth: 1.2,
    })
    scene.labels.push({ pos: planeCorners[1], text: '(P)', color: '#b45309', bold: true })

    // Tính thiết diện chính xác
    const section = clipPolyhedronByPlane(
      mesh.vertices,
      mesh.edges.map((e) => [e.a, e.b]),
      normal,
      d,
    )
    if (section.length >= 3) {
      scene.faces.push({
        points: section,
        fill: '#f97316',
        stroke: '#c2410c',
        opacity: 0.45,
        lineWidth: 2.6,
      })
      for (let i = 0; i < section.length; i += 1) {
        const a = section[i]
        const b = section[(i + 1) % section.length]
        scene.lines.push({ a, b, color: '#ea580c', width: 2.8 })
        const lbl = SEC_LABELS[i] ?? `P${i + 1}`
        scene.spheres.push({ pos: a, radius: 0.085, color: '#ea580c' })
        scene.labels.push({ pos: v3Add(a, v3(0, 0, 0.16)), text: lbl, color: '#c2410c', bold: true })
        scene.snapPoints.push({ pos: a, label: lbl })
      }
      const area = polygonArea3D(section)
      const polyName = section.length === 3 ? 'Tam giác' : section.length === 4 ? 'Tứ giác' : section.length === 5 ? 'Ngũ giác' : 'Lục giác'
      scene.metrics.push(`Thiết diện: ${polyName} (${section.length} đỉnh)`)
      scene.metrics.push(`Diện tích S ≈ ${area.toFixed(2)} đvdt · z = ${animZ.toFixed(2)}`)
    } else {
      scene.metrics.push(`Mặt phẳng (P) không cắt khối (z = ${animZ.toFixed(2)})`)
    }
    return scene
  }

  // 2. TRẢI PHẲNG KHỐI ĐA DIỆN (3D -> 2D NET)
  if (obj.experimentId === 'net-unfold-3d') {
    const progress = obj.running ? 0.5 - 0.5 * Math.cos(t * 0.9) : Math.max(0, Math.min(1, p0))
    const a = Math.max(1.2, p1 || 2.0)
    const ha = a / 2
    if (obj.variant === 'pyramid') {
      const h = a * 1.15
      const base = [v3(ha, -ha, 0), v3(ha, ha, 0), v3(-ha, ha, 0), v3(-ha, -ha, 0)]
      scene.faces.push({ points: base, fill: '#38bdf8', stroke: '#0284c7', opacity: 0.35, lineWidth: 2 })
      const slantH = Math.hypot(ha, h)
      const dihedral = Math.atan2(h, ha) // góc giữa mặt bên và đáy
      const openAngle = (Math.PI - dihedral) * progress
      const colors = ['#fb923c', '#34d399', '#a78bfa', '#f472b6']
      const apex0 = v3(0, 0, h)
      for (let i = 0; i < 4; i += 1) {
        const pA = base[i]
        const pB = base[(i + 1) % 4]
        const axisDir = v3Sub(pB, pA)
        // Kiểm tra chiều xoay để đỉnh S bung RA NGOÀI khỏi tâm
        const cand1 = rotateAroundAxis(apex0, pA, axisDir, openAngle)
        const cand2 = rotateAroundAxis(apex0, pA, axisDir, -openAngle)
        const tip = Math.hypot(cand1.x, cand1.y) >= Math.hypot(cand2.x, cand2.y) ? cand1 : cand2
        scene.faces.push({ points: [pA, pB, tip], fill: colors[i], stroke: '#1e293b', opacity: 0.42, lineWidth: 1.9 })
        scene.snapPoints.push({ pos: pA }, { pos: tip })
      }
      const sTp = a * a + 2 * a * slantH
      scene.metrics.push(`Trải chóp tứ giác đều: ${Math.round(progress * 100)}%`)
      scene.metrics.push(`S_đáy = ${(a * a).toFixed(2)} · S_tp = ${sTp.toFixed(2)}`)
    } else if (obj.variant === 'tetra') {
      const r = a / Math.sqrt(3)
      const h = Math.sqrt(2 / 3) * a
      const base = [0, 1, 2].map((i) => {
        const ang = (i * 2 * Math.PI) / 3 - Math.PI / 6
        return v3(r * Math.cos(ang), r * Math.sin(ang), 0)
      })
      scene.faces.push({ points: base, fill: '#38bdf8', stroke: '#0284c7', opacity: 0.36, lineWidth: 2 })
      const dihedral = Math.acos(1 / 3)
      const openAngle = (Math.PI - dihedral) * progress
      const apex0 = v3(0, 0, h)
      const colors = ['#fb923c', '#34d399', '#a78bfa']
      for (let i = 0; i < 3; i += 1) {
        const pA = base[i]
        const pB = base[(i + 1) % 3]
        const axis = v3Sub(pB, pA)
        const c1 = rotateAroundAxis(apex0, pA, axis, openAngle)
        const c2 = rotateAroundAxis(apex0, pA, axis, -openAngle)
        const tip = Math.hypot(c1.x, c1.y) >= Math.hypot(c2.x, c2.y) ? c1 : c2
        scene.faces.push({ points: [pA, pB, tip], fill: colors[i], stroke: '#1e293b', opacity: 0.42, lineWidth: 1.9 })
      }
      scene.metrics.push(`Trải tứ diện đều: ${Math.round(progress * 100)}%`)
      scene.metrics.push(`S_tp = a²√3 ≈ ${(a * a * Math.sqrt(3)).toFixed(2)}`)
    } else {
      // Lập phương 6 mặt: đáy + 4 mặt bên xoay 90° + nắp gắn vào mặt sau xoay thêm 90°
      const base = [v3(ha, -ha, 0), v3(ha, ha, 0), v3(-ha, ha, 0), v3(-ha, -ha, 0)]
      scene.faces.push({ points: base, fill: '#38bdf8', stroke: '#0369a1', opacity: 0.38, lineWidth: 2 })
      const fold = (Math.PI / 2) * progress
      const sideSpecs = [
        { pA: base[0], pB: base[1], topA: v3(ha, -ha, a), topB: v3(ha, ha, a), fill: '#fb923c' },
        { pA: base[1], pB: base[2], topA: v3(ha, ha, a), topB: v3(-ha, ha, a), fill: '#34d399' },
        { pA: base[2], pB: base[3], topA: v3(-ha, ha, a), topB: v3(-ha, -ha, a), fill: '#a78bfa' },
        { pA: base[3], pB: base[0], topA: v3(-ha, -ha, a), topB: v3(ha, -ha, a), fill: '#f472b6' },
      ]
      let lidHingeA = v3(0, 0, 0)
      let lidHingeB = v3(0, 0, 0)
      let lidSign = 1
      sideSpecs.forEach((s, idx) => {
        const axis = v3Sub(s.pB, s.pA)
        const test1 = rotateAroundAxis(s.topA, s.pA, axis, fold)
        const test2 = rotateAroundAxis(s.topA, s.pA, axis, -fold)
        const sign = Math.hypot(test1.x, test1.y) >= Math.hypot(test2.x, test2.y) ? 1 : -1
        const tA = rotateAroundAxis(s.topA, s.pA, axis, sign * fold)
        const tB = rotateAroundAxis(s.topB, s.pA, axis, sign * fold)
        scene.faces.push({ points: [s.pA, s.pB, tB, tA], fill: s.fill, stroke: '#1e293b', opacity: 0.4, lineWidth: 1.8 })
        if (idx === 2) {
          lidHingeA = tA
          lidHingeB = tB
          lidSign = sign
        }
      })
      // Mặt nắp (gắn với cạnh trên mặt sau idx=2)
      const rawLid = [v3(-ha, ha, a), v3(-ha, -ha, a), v3(ha, -ha, a), v3(ha, ha, a)]
      const backAxis = v3Sub(base[3], base[2])
      const step1 = rawLid.map((pt) => rotateAroundAxis(pt, base[2], backAxis, lidSign * fold))
      const topAxis = v3Sub(lidHingeB, lidHingeA)
      const c1 = rotateAroundAxis(step1[2], lidHingeA, topAxis, fold)
      const c2 = rotateAroundAxis(step1[2], lidHingeA, topAxis, -fold)
      const lidSign2 = Math.hypot(c1.x, c1.y) >= Math.hypot(c2.x, c2.y) ? 1 : -1
      const lid = step1.map((pt) => rotateAroundAxis(pt, lidHingeA, topAxis, lidSign2 * fold))
      scene.faces.push({ points: lid, fill: '#facc15', stroke: '#854d0e', opacity: 0.42, lineWidth: 1.8 })
      scene.metrics.push(`Trải lập phương: ${Math.round(progress * 100)}%`)
      scene.metrics.push(`S_tp = 6a² = ${(6 * a * a).toFixed(2)} · V = a³ = ${(a ** 3).toFixed(2)}`)
    }
    return scene
  }

  // 3. TẠO MẶT TRÒN XOAY 3D (SURFACE OF REVOLUTION)
  if (obj.experimentId === 'revolution-solid-3d') {
    const R = Math.max(0.8, p1 || 1.8)
    const H = Math.max(1.2, p2 || 3.2)
    const sweepDeg = obj.running ? 30 + ((t * 55) % 330) : Math.max(15, Math.min(360, p0))
    const sweepRad = (sweepDeg * Math.PI) / 180
    const segs = Math.max(6, Math.round(sweepDeg / 14))
    const profilePts = (k: number): { r: number; z: number }[] => {
      const out: { r: number; z: number }[] = []
      for (let i = 0; i <= k; i += 1) {
        const u = i / k
        if (obj.variant === 'cylinder') out.push({ r: R, z: u * H })
        else if (obj.variant === 'sphere') {
          const th = -Math.PI / 2 + u * Math.PI
          out.push({ r: R * Math.cos(th), z: R + R * Math.sin(th) })
        } else if (obj.variant === 'paraboloid') {
          out.push({ r: R * Math.sqrt(u), z: u * H })
        } else {
          // cone
          out.push({ r: R * (1 - u), z: u * H })
        }
      }
      return out
    }
    const prof = profilePts(obj.variant === 'sphere' || obj.variant === 'paraboloid' ? 12 : 6)
    // Trục quay Oz
    scene.arrows.push({ from: v3(0, 0, -0.4), to: v3(0, 0, H + 0.8), color: '#2563eb', width: 2.2, label: 'Trục Δ (Oz)' })
    for (let s = 0; s < segs; s += 1) {
      const a0 = (s / segs) * sweepRad
      const a1 = ((s + 1) / segs) * sweepRad
      for (let i = 0; i < prof.length - 1; i += 1) {
        const q0 = v3(prof[i].r * Math.cos(a0), prof[i].r * Math.sin(a0), prof[i].z)
        const q1 = v3(prof[i].r * Math.cos(a1), prof[i].r * Math.sin(a1), prof[i].z)
        const q2 = v3(prof[i + 1].r * Math.cos(a1), prof[i + 1].r * Math.sin(a1), prof[i + 1].z)
        const q3 = v3(prof[i + 1].r * Math.cos(a0), prof[i + 1].r * Math.sin(a0), prof[i + 1].z)
        scene.faces.push({
          points: [q0, q1, q2, q3],
          fill: s === segs - 1 ? '#f97316' : '#38bdf8',
          stroke: 'rgba(14,116,144,0.35)',
          opacity: s === segs - 1 ? 0.45 : 0.24,
          lineWidth: 0.9,
        })
      }
    }
    // Tô nổi bật đường sinh gốc (góc 0) và đường sinh đang quay (góc sweepRad)
    for (let i = 0; i < prof.length - 1; i += 1) {
      scene.lines.push({
        a: v3(prof[i].r, 0, prof[i].z),
        b: v3(prof[i + 1].r, 0, prof[i + 1].z),
        color: '#0284c7',
        width: 2.4,
      })
      scene.lines.push({
        a: v3(prof[i].r * Math.cos(sweepRad), prof[i].r * Math.sin(sweepRad), prof[i].z),
        b: v3(prof[i + 1].r * Math.cos(sweepRad), prof[i + 1].r * Math.sin(sweepRad), prof[i + 1].z),
        color: '#ea580c',
        width: 3,
      })
    }
    const vol =
      obj.variant === 'cylinder'
        ? Math.PI * R * R * H
        : obj.variant === 'sphere'
          ? (4 / 3) * Math.PI * R ** 3
          : obj.variant === 'paraboloid'
            ? 0.5 * Math.PI * R * R * H
            : (1 / 3) * Math.PI * R * R * H
    scene.metrics.push(`Góc quay φ = ${Math.round(sweepDeg)}° · R = ${R.toFixed(1)}, h = ${H.toFixed(1)}`)
    scene.metrics.push(`Thể tích khi quay đủ 360°: V ≈ ${vol.toFixed(2)} đvtt`)
    return scene
  }

  // 4. GÓC & KHOẢNG CÁCH TRONG KHÔNG GIAN (TOÁN 11/12)
  if (obj.experimentId === 'angle-distance-3d') {
    const sa = Math.max(1.2, p0 || 3.4)
    const a = Math.max(1.4, p1 || 2.8)
    // Hình chóp S.ABCD có SA ⊥ (ABCD), đáy ABCD hình vuông cạnh a
    const A = v3(0, 0, 0)
    const B = v3(a, 0, 0)
    const C = v3(a, a, 0)
    const D = v3(0, a, 0)
    const S = v3(0, 0, sa)
    const verts = [A, B, C, D, S]
    const vNames = ['A', 'B', 'C', 'D', 'S']
    scene.faces.push(
      { points: [A, B, C, D], fill: '#cbd5e1', stroke: '#334155', opacity: 0.25, lineWidth: 1.5 },
      { points: [S, B, C], fill: '#38bdf8', stroke: '#0284c7', opacity: 0.2, lineWidth: 1.5 },
      { points: [S, C, D], fill: '#38bdf8', stroke: '#0284c7', opacity: 0.14, lineWidth: 1.2 },
    )
    const edges: [Vec3, Vec3, boolean][] = [
      [A, B, false], [B, C, false], [C, D, false], [D, A, true],
      [S, A, true], [S, B, false], [S, C, false], [S, D, false],
    ]
    for (const [ea, eb, dash] of edges) {
      scene.lines.push({ a: ea, b: eb, color: '#1e293b', width: 1.8, dashed: dash })
    }
    verts.forEach((pt, i) => {
      scene.labels.push({ pos: pt, text: vNames[i], color: '#0f172a', bold: true })
      scene.snapPoints.push({ pos: pt, label: vNames[i] })
    })
    if (obj.variant === 'line-plane') {
      // Góc (SC, (ABCD)) = góc SCA
      scene.lines.push({ a: A, b: C, color: '#16a34a', width: 2.6, dashed: true })
      scene.lines.push({ a: S, b: C, color: '#dc2626', width: 3.0 })
      scene.lines.push({ a: S, b: A, color: '#2563eb', width: 2.6 })
      scene.faces.push({ points: [S, A, C], fill: '#f59e0b', opacity: 0.25 })
      const ac = a * Math.SQRT2
      const angleDeg = (Math.atan2(sa, ac) * 180) / Math.PI
      scene.labels.push({ pos: v3Lerp(C, v3Mid(S, A), 0.25), text: `α = ${angleDeg.toFixed(1)}°`, color: '#b45309', bold: true })
      scene.metrics.push(`SA ⊥ (ABCD) ⇒ hình chiếu của SC là AC = a√2 ≈ ${ac.toFixed(2)}`)
      scene.metrics.push(`∠(SC, (ABCD)) = ∠SCA = arctan(SA/AC) ≈ ${angleDeg.toFixed(1)}°`)
    } else if (obj.variant === 'dihedral') {
      // Góc nhị diện [S, BC, A] = góc SBA (vì BC ⊥ AB và BC ⊥ SA ⇒ BC ⊥ SB)
      scene.lines.push({ a: S, b: B, color: '#dc2626', width: 3 })
      scene.lines.push({ a: A, b: B, color: '#16a34a', width: 3 })
      scene.lines.push({ a: B, b: C, color: '#7c3aed', width: 3.2 })
      scene.faces.push({ points: [S, A, B], fill: '#f97316', opacity: 0.28 })
      const angleDeg = (Math.atan2(sa, a) * 180) / Math.PI
      scene.labels.push({ pos: v3Lerp(B, v3Mid(S, A), 0.28), text: `φ = ${angleDeg.toFixed(1)}°`, color: '#c2410c', bold: true })
      scene.metrics.push(`BC ⊥ AB & BC ⊥ SB ⇒ góc nhị diện [S, BC, A] = ∠SBA`)
      scene.metrics.push(`tan φ = SA / AB = ${(sa / a).toFixed(2)} ⇒ φ ≈ ${angleDeg.toFixed(1)}°`)
    } else {
      // Khoảng cách d(A, (SBC)) = AH với H là chân đường cao của ΔSAB
      const tH = (a * a) / (sa * sa + a * a) // B -> S: AH ⊥ SB
      const H = v3Lerp(S, B, (sa * sa) / (sa * sa + a * a))
      void tH
      scene.lines.push({ a: A, b: H, color: '#dc2626', width: 3.2 })
      scene.lines.push({ a: S, b: B, color: '#2563eb', width: 2.6 })
      scene.spheres.push({ pos: H, radius: 0.09, color: '#dc2626' })
      scene.labels.push({ pos: v3Add(H, v3(0.18, 0.12, 0.14)), text: 'H', color: '#dc2626', bold: true })
      scene.snapPoints.push({ pos: H, label: 'H' })
      const dAH = (sa * a) / Math.hypot(sa, a)
      scene.metrics.push(`Kẻ AH ⊥ SB ⇒ AH ⊥ (SBC) ⇒ d(A, (SBC)) = AH`)
      scene.metrics.push(`1/AH² = 1/SA² + 1/AB² ⇒ d ≈ ${dAH.toFixed(2)}`)
    }
    return scene
  }

  // 5. QUY TẮC HÌNH HỘP & TÍCH CÓ HƯỚNG 3D
  if (obj.experimentId === 'vector-box-3d') {
    const lu = Math.max(0.8, p0 || 2.4)
    const lv = Math.max(0.8, p1 || 2.2)
    const ang = ((p2 || 60) * Math.PI) / 180
    const O = v3(0, 0, 0)
    const U = v3(lu, 0, 0)
    const V = v3(lv * Math.cos(ang), lv * Math.sin(ang), 0)
    const UV = v3Add(U, V)
    scene.arrows.push({ from: O, to: U, color: '#dc2626', width: 3, label: 'u' })
    scene.arrows.push({ from: O, to: V, color: '#16a34a', width: 3, label: 'v' })
    scene.faces.push({ points: [O, U, UV, V], fill: '#38bdf8', stroke: '#0284c7', opacity: 0.26, lineWidth: 1.4 })
    if (obj.variant === 'cross') {
      const cross = v3Cross(U, V)
      const area = v3Len(cross)
      const visCross = v3Scale(v3Norm(cross), Math.min(4.2, area * 0.65))
      scene.arrows.push({ from: O, to: visCross, color: '#7c3aed', width: 3.4, label: 'u × v' })
      scene.lines.push({ a: U, b: UV, color: '#64748b', dashed: true }, { a: V, b: UV, color: '#64748b', dashed: true })
      scene.metrics.push(`Diện tích hình bình hành: S = |u × v| = |u|·|v|·sin α ≈ ${area.toFixed(2)}`)
      scene.metrics.push(`u × v = (0; 0; ${cross.z.toFixed(2)}) ⊥ mp(u, v)`)
    } else {
      const W = v3(0.45, 0.35, 2.2)
      const UW = v3Add(U, W)
      const VW = v3Add(V, W)
      const SUM = v3Add(UV, W)
      scene.arrows.push({ from: O, to: W, color: '#2563eb', width: 3, label: 'w' })
      scene.arrows.push({ from: O, to: SUM, color: '#ea580c', width: 3.5, label: 'u + v + w' })
      const boxEdges: [Vec3, Vec3][] = [
        [U, UV], [V, UV], [W, UW], [W, VW], [UW, SUM], [VW, SUM], [U, UW], [V, VW], [UV, SUM],
      ]
      for (const [ea, eb] of boxEdges) scene.lines.push({ a: ea, b: eb, color: '#64748b', width: 1.4, dashed: true })
      scene.faces.push({ points: [W, UW, SUM, VW], fill: '#f97316', opacity: 0.14 })
      const vol = Math.abs(v3Dot(v3Cross(U, V), W))
      scene.metrics.push(`Quy tắc hình hộp: đường chéo = u + v + w`)
      scene.metrics.push(`Thể tích khối hộp: V = |[u, v] · w| ≈ ${vol.toFixed(2)}`)
    }
    return scene
  }

  // 6. PHÉP CHIẾU VUÔNG GÓC 3 MẶT PHẲNG HÌNH CHIẾU
  if (obj.experimentId === 'orthographic-proj-3d') {
    const cx = Math.max(0.9, p0 || 1.8)
    const cy = Math.max(0.9, p1 || 1.5)
    const cz = Math.max(0.9, p2 || 1.8)
    const sz = 4.2
    // 3 mặt phẳng hình chiếu (Oxy), (Oxz), (Oyz)
    scene.faces.push(
      { points: [v3(0, 0, 0), v3(sz, 0, 0), v3(sz, sz, 0), v3(0, sz, 0)], fill: '#dbeafe', stroke: '#60a5fa', opacity: 0.25 },
      { points: [v3(0, 0, 0), v3(sz, 0, 0), v3(sz, 0, sz), v3(0, 0, sz)], fill: '#dcfce7', stroke: '#4ade80', opacity: 0.22 },
      { points: [v3(0, 0, 0), v3(0, sz, 0), v3(0, sz, sz), v3(0, 0, sz)], fill: '#fef3c7', stroke: '#fbbf24', opacity: 0.22 },
    )
    const mesh = buildSolid3DMesh(obj.variant === 'pyramid' ? 'square-pyramid' : 'box', v3(cx, cy, cz - 0.6), 1.3, 1.1, 1.3)
    for (const face of mesh.faces) {
      const pts = face.map((i) => mesh.vertices[i])
      scene.faces.push({ points: pts, fill: '#2563eb', stroke: '#1e3a8a', opacity: 0.36, lineWidth: 1.6 })
      // Hình chiếu bằng (z=0), đứng (y=0), cạnh (x=0)
      scene.faces.push({ points: pts.map((q) => v3(q.x, q.y, 0.01)), fill: '#3b82f6', stroke: '#1d4ed8', opacity: 0.28, lineWidth: 1.2 })
      scene.faces.push({ points: pts.map((q) => v3(q.x, 0.01, q.z)), fill: '#16a34a', stroke: '#15803d', opacity: 0.28, lineWidth: 1.2 })
      scene.faces.push({ points: pts.map((q) => v3(0.01, q.y, q.z)), fill: '#d97706', stroke: '#b45309', opacity: 0.28, lineWidth: 1.2 })
    }
    // Tia chiếu nét đứt từ 3 đỉnh đại diện
    for (const pt of mesh.vertices.slice(0, 4)) {
      scene.lines.push(
        { a: pt, b: v3(pt.x, pt.y, 0), color: '#60a5fa', dashed: true, width: 1.1 },
        { a: pt, b: v3(pt.x, 0, pt.z), color: '#4ade80', dashed: true, width: 1.1 },
        { a: pt, b: v3(0, pt.y, pt.z), color: '#fbbf24', dashed: true, width: 1.1 },
      )
    }
    scene.labels.push(
      { pos: v3(sz - 0.5, sz - 0.4, 0.1), text: 'Hình chiếu bằng (Oxy)', color: '#1d4ed8', bold: true },
      { pos: v3(sz - 0.6, 0.1, sz - 0.3), text: 'Hình chiếu đứng (Oxz)', color: '#15803d', bold: true },
      { pos: v3(0.1, sz - 0.5, sz - 0.3), text: 'Hình chiếu cạnh (Oyz)', color: '#b45309', bold: true },
    )
    scene.metrics.push('3 hình chiếu vuông góc trên (Oxy), (Oxz), (Oyz)')
    return scene
  }

  // 7. CHUYỂN ĐỘNG NÉM XIÊN 3D
  if (obj.experimentId === 'projectile-3d') {
    const v0 = Math.max(3, p0 || 8.5)
    const alpha = ((p1 || 52) * Math.PI) / 180
    const phi = ((p2 || 20) * Math.PI) / 180
    const g = 9.81
    const windAy = obj.variant === 'wind' ? 2.4 : 0
    const vx0 = v0 * Math.cos(alpha) * Math.cos(phi)
    const vy0 = v0 * Math.cos(alpha) * Math.sin(phi)
    const vz0 = v0 * Math.sin(alpha)
    const tFlight = (2 * vz0) / g
    const scale = 0.55
    const posAt = (tau: number) =>
      v3(
        vx0 * tau * scale - 2.2,
        (vy0 * tau + 0.5 * windAy * tau * tau) * scale,
        Math.max(0, (vz0 * tau - 0.5 * g * tau * tau) * scale),
      )
    const steps = 42
    let prev = posAt(0)
    let prevShadow = v3(prev.x, prev.y, 0)
    for (let i = 1; i <= steps; i += 1) {
      const cur = posAt((tFlight * i) / steps)
      const curShadow = v3(cur.x, cur.y, 0)
      scene.lines.push({ a: prev, b: cur, color: '#ea580c', width: 2.5 })
      scene.lines.push({ a: prevShadow, b: curShadow, color: '#94a3b8', width: 1.3, dashed: true })
      prev = cur
      prevShadow = curShadow
    }
    const curT = tFlight > 0 ? (t * 0.9) % (tFlight + 0.35) : 0
    const tau = Math.min(tFlight, curT)
    const ball = posAt(tau)
    const shadow = v3(ball.x, ball.y, 0)
    scene.lines.push({ a: ball, b: shadow, color: '#0ea5e9', dashed: true, width: 1.5 })
    scene.spheres.push({ pos: ball, radius: 0.19, color: '#ea580c', highlight: '#ffedd5' })
    const vel = v3(vx0, vy0 + windAy * tau, vz0 - g * tau)
    const vVis = v3Scale(vel, 0.16)
    scene.arrows.push({ from: ball, to: v3Add(ball, vVis), color: '#dc2626', width: 2.4, label: 'v' })
    scene.arrows.push({ from: ball, to: v3Add(ball, v3(0, 0, -0.9)), color: '#2563eb', width: 2.0, label: 'g' })
    const hMax = (vz0 * vz0) / (2 * g)
    const range = Math.hypot(vx0 * tFlight, vy0 * tFlight + 0.5 * windAy * tFlight * tFlight)
    scene.metrics.push(`Tầm xa L = ${range.toFixed(2)} m · H_max = ${hMax.toFixed(2)} m`)
    scene.metrics.push(`Thời gian bay T = ${tFlight.toFixed(2)} s · v₀ = ${v0.toFixed(1)} m/s`)
    return scene
  }

  // 8. LỰC LORENTZ — QUỸ ĐẠO XOẮN ỐC 3D
  if (obj.experimentId === 'lorentz-helix-3d') {
    const B = Math.max(0.5, p0 || 1.6)
    const vPerp = Math.max(0.4, p1 || 1.3)
    const vPar = Math.max(0, p2 ?? 1.2)
    const qSign = obj.variant === 'negative' ? -1 : 1
    const R = Math.min(2.6, Math.max(0.45, (vPerp / B) * 1.45))
    const omega = qSign * B * 1.4
    const pitchRate = vPar * 0.6
    // Đường sức từ trường B song song Oz
    for (const bx of [-2.2, 0, 2.2]) {
      for (const by of [-2.2, 2.2]) {
        scene.arrows.push({ from: v3(bx, by, 0), to: v3(bx, by, 4.2), color: 'rgba(37,99,235,0.45)', width: 1.4 })
      }
    }
    scene.labels.push({ pos: v3(-2.2, 2.2, 4.45), text: 'B (từ trường đều)', color: '#2563eb', bold: true })
    const totalT = 6.2
    const steps = 90
    const helixPos = (tau: number) => v3(R * Math.cos(omega * tau), R * Math.sin(omega * tau), 0.3 + pitchRate * tau)
    let prev = helixPos(0)
    for (let i = 1; i <= steps; i += 1) {
      const cur = helixPos((totalT * i) / steps)
      scene.lines.push({ a: prev, b: cur, color: qSign > 0 ? '#dc2626' : '#0284c7', width: 2.4 })
      prev = cur
    }
    const tau = (t * 0.95) % totalT
    const p = helixPos(tau)
    const vDir = v3Norm(v3(-R * omega * Math.sin(omega * tau), R * omega * Math.cos(omega * tau), pitchRate))
    const fDir = v3Norm(v3(-Math.cos(omega * tau), -Math.sin(omega * tau), 0))
    scene.spheres.push({ pos: p, radius: 0.2, color: qSign > 0 ? '#ef4444' : '#0284c7', label: qSign > 0 ? 'q⁺' : 'q⁻' })
    scene.arrows.push({ from: p, to: v3Add(p, v3Scale(vDir, 1.15)), color: '#16a34a', width: 2.5, label: 'v' })
    scene.arrows.push({ from: p, to: v3Add(p, v3Scale(fDir, 1.1)), color: '#d97706', width: 2.7, label: 'F_L' })
    scene.metrics.push(`Bán kính xoắn R = mv⊥/(|q|B) ≈ ${R.toFixed(2)} · Bước xoắn h = ${(pitchRate * (2 * Math.PI / Math.abs(omega))).toFixed(2)}`)
    scene.metrics.push(`F_L = q(v × B) luôn hướng vào tâm trục xoắn`)
    return scene
  }

  // 9. SÓNG ĐIỆN TỪ 3D (E ⊥ B)
  if (obj.experimentId === 'em-wave-3d') {
    const freq = Math.max(0.5, p0 || 1.5)
    const amp = Math.max(0.5, p1 || 1.6)
    const circular = obj.variant === 'circular'
    scene.arrows.push({ from: v3(-3.8, 0, 1.6), to: v3(4.2, 0, 1.6), color: '#334155', width: 2.2, label: 'c (truyền sóng)' })
    const samples = 56
    const x0 = -3.5
    const x1 = 3.7
    let prevE: Vec3 | null = null
    let prevB: Vec3 | null = null
    for (let i = 0; i <= samples; i += 1) {
      const x = x0 + ((x1 - x0) * i) / samples
      const phase = freq * x * 1.4 - t * 3.0
      const eZ = amp * Math.sin(phase)
      const eY = circular ? amp * Math.cos(phase) : 0
      const bY = circular ? -amp * Math.sin(phase) : amp * Math.sin(phase)
      const bZ = circular ? amp * Math.cos(phase) : 0
      const base = v3(x, 0, 1.6)
      const ptE = v3(x, eY, 1.6 + eZ)
      const ptB = v3(x, bY, 1.6 + bZ)
      if (prevE) scene.lines.push({ a: prevE, b: ptE, color: '#dc2626', width: 2.5 })
      if (prevB) scene.lines.push({ a: prevB, b: ptB, color: '#2563eb', width: 2.5 })
      if (i % 4 === 0) {
        scene.arrows.push({ from: base, to: ptE, color: '#ef4444', width: 1.6 })
        scene.arrows.push({ from: base, to: ptB, color: '#3b82f6', width: 1.6 })
      }
      prevE = ptE
      prevB = ptB
    }
    scene.labels.push(
      { pos: v3(-2.6, 0, 1.6 + amp + 0.45), text: 'Điện trường E', color: '#dc2626', bold: true },
      { pos: v3(-2.6, amp + 0.45, 1.6), text: 'Từ trường B', color: '#2563eb', bold: true },
    )
    scene.metrics.push(`E ⊥ B ⊥ c · Cùng pha · f = ${freq.toFixed(1)} · λ = ${(2 * Math.PI / (freq * 1.4)).toFixed(2)}`)
    return scene
  }

  // 10. GIAO THOA SÓNG MẶT NƯỚC 3D
  if (obj.experimentId === 'wave-interference-3d') {
    const d = Math.max(0.8, p0 || 2.4)
    const k = Math.max(1.0, p1 || 2.2)
    const A = Math.max(0.2, p2 || 0.55)
    const sign = obj.variant === 'anti-phase' ? -1 : 1
    const s1 = v3(0, -d / 2, 0.8)
    const s2 = v3(0, d / 2, 0.8)
    const N = 16
    const span = 3.2
    const grid: Vec3[][] = []
    for (let j = 0; j <= N; j += 1) {
      const row: Vec3[] = []
      const y = -span + (2 * span * j) / N
      for (let i = 0; i <= N; i += 1) {
        const x = -span + (2 * span * i) / N
        const r1 = Math.hypot(x - s1.x, y - s1.y) + 0.25
        const r2 = Math.hypot(x - s2.x, y - s2.y) + 0.25
        const z = 0.8 + A * (Math.sin(k * r1 - t * 3.4) / Math.sqrt(r1) + sign * Math.sin(k * r2 - t * 3.4) / Math.sqrt(r2))
        row.push(v3(x, y, z))
      }
      grid.push(row)
    }
    for (let j = 0; j < N; j += 1) {
      for (let i = 0; i < N; i += 1) {
        const a = grid[j][i]
        const b = grid[j][i + 1]
        const c = grid[j + 1][i + 1]
        const dPt = grid[j + 1][i]
        const avgZ = (a.z + b.z + c.z + dPt.z) / 4 - 0.8
        const fill = avgZ > 0.12 ? '#0ea5e9' : avgZ < -0.12 ? '#1e40af' : '#38bdf8'
        scene.faces.push({
          points: [a, b, c, dPt],
          fill,
          stroke: 'rgba(15,23,42,0.16)',
          opacity: 0.72,
          lineWidth: 0.7,
        })
      }
    }
    scene.spheres.push(
      { pos: v3(s1.x, s1.y, 1.15), radius: 0.16, color: '#ef4444', label: 'S₁' },
      { pos: v3(s2.x, s2.y, 1.15), radius: 0.16, color: '#ef4444', label: 'S₂' },
    )
    const lambda = (2 * Math.PI) / k
    scene.metrics.push(`2 nguồn ${sign > 0 ? 'cùng pha' : 'ngược pha'} · S₁S₂ = ${d.toFixed(1)} · λ ≈ ${lambda.toFixed(2)}`)
    return scene
  }

  // 11. TỪ TRƯỜNG NAM CHÂM / ỐNG DÂY 3D
  if (obj.experimentId === 'magnetic-dipole-3d') {
    const planes = Math.max(3, Math.min(8, Math.round(p0 || 6)))
    const strength = Math.max(0.6, p1 || 1.0)
    const zMid = 1.6
    // Thanh nam châm / ống dây nằm dọc trục Oy
    if (obj.variant === 'solenoid') {
      const turns = 9
      const rCoil = 0.55
      let prev: Vec3 | null = null
      for (let i = 0; i <= turns * 12; i += 1) {
        const u = i / (turns * 12)
        const ang = u * turns * Math.PI * 2
        const pt = v3(rCoil * Math.cos(ang), -1.6 + 3.2 * u, zMid + rCoil * Math.sin(ang))
        if (prev) scene.lines.push({ a: prev, b: pt, color: '#b45309', width: 2.5 })
        prev = pt
      }
    } else {
      const nBox = buildSolid3DMesh('box', v3(0, 0.75, zMid - 0.35), 0.7, 1.5, 0.7)
      const sBox = buildSolid3DMesh('box', v3(0, -0.75, zMid - 0.35), 0.7, 1.5, 0.7)
      for (const f of nBox.faces) scene.faces.push({ points: f.map((i) => nBox.vertices[i]), fill: '#ef4444', stroke: '#991b1b', opacity: 0.78 })
      for (const f of sBox.faces) scene.faces.push({ points: f.map((i) => sBox.vertices[i]), fill: '#2563eb', stroke: '#1e3a8a', opacity: 0.78 })
    }
    scene.labels.push(
      { pos: v3(0, 1.75, zMid), text: 'N (Bắc)', color: '#dc2626', bold: true },
      { pos: v3(0, -1.75, zMid), text: 'S (Nam)', color: '#1d4ed8', bold: true },
    )
    const rMaxList = [1.8 * strength, 2.75 * strength]
    for (let pi = 0; pi < planes; pi += 1) {
      const phi = (pi * Math.PI * 2) / planes + (obj.running ? t * 0.25 : 0)
      for (const rMax of rMaxList) {
        let prev: Vec3 | null = null
        const steps = 28
        for (let i = 1; i < steps; i += 1) {
          const th = 0.22 + ((Math.PI - 0.44) * i) / steps
          const rad = rMax * Math.sin(th) * Math.sin(th)
          const y = rad * Math.cos(th)
          const perp = rad * Math.sin(th)
          const pt = v3(perp * Math.cos(phi), y, zMid + perp * Math.sin(phi))
          if (prev) scene.lines.push({ a: prev, b: pt, color: '#0284c7', width: 1.45 })
          if (i === Math.floor(steps / 2) && prev) {
            scene.arrows.push({ from: prev, to: pt, color: '#0369a1', width: 2.0 })
          }
          prev = pt
        }
      }
    }
    scene.metrics.push('Đường sức từ không gian 3D: đi ra cực Bắc (N), đi vào cực Nam (S)')
    return scene
  }

  // 12. HÌNH HỌC PHÂN TỬ VSEPR 3D
  if (obj.experimentId === 'molecule-vsepr-3d') {
    const scale = Math.max(0.7, p0 || 1.0)
    const z0 = 1.6
    const rot = obj.running ? t * 0.55 : 0
    const spin = (pt: Vec3) => rotateAroundAxis(v3Add(v3Scale(pt, scale), v3(0, 0, z0)), v3(0, 0, z0), v3(0, 0, 1), rot)
    type AtomSpec = { pos: Vec3; r: number; color: string; label: string }
    const atoms: AtomSpec[] = []
    const bonds: [number, number, number][] = [] // a, b, order
    let title = ''

    if (obj.variant === 'h2o') {
      const half = ((104.5 / 2) * Math.PI) / 180
      const L = 1.65
      atoms.push(
        { pos: v3(0, 0, 0.3), r: 0.42, color: '#ef4444', label: 'O' },
        { pos: v3(0, L * Math.sin(half), 0.3 - L * Math.cos(half)), r: 0.27, color: '#f1f5f9', label: 'H' },
        { pos: v3(0, -L * Math.sin(half), 0.3 - L * Math.cos(half)), r: 0.27, color: '#f1f5f9', label: 'H' },
      )
      bonds.push([0, 1, 1], [0, 2, 1])
      title = 'H₂O — Dạng chữ V (AX₂E₂) · Góc H–O–H = 104.5°'
    } else if (obj.variant === 'nh3') {
      const rBase = 1.48
      const drop = 0.62
      atoms.push({ pos: v3(0, 0, 0.5), r: 0.42, color: '#2563eb', label: 'N' })
      for (let i = 0; i < 3; i += 1) {
        const ang = (i * 2 * Math.PI) / 3
        atoms.push({ pos: v3(rBase * Math.cos(ang), rBase * Math.sin(ang), 0.5 - drop), r: 0.27, color: '#f1f5f9', label: 'H' })
        bonds.push([0, i + 1, 1])
      }
      title = 'NH₃ — Chóp tam giác (AX₃E) · Góc H–N–H = 107°'
    } else if (obj.variant === 'co2') {
      atoms.push(
        { pos: v3(0, 0, 0), r: 0.4, color: '#334155', label: 'C' },
        { pos: v3(0, -1.9, 0), r: 0.38, color: '#ef4444', label: 'O' },
        { pos: v3(0, 1.9, 0), r: 0.38, color: '#ef4444', label: 'O' },
      )
      bonds.push([0, 1, 2], [0, 2, 2])
      title = 'CO₂ — Thẳng hàng (AX₂) · Góc O=C=O = 180°'
    } else if (obj.variant === 'bf3') {
      atoms.push({ pos: v3(0, 0, 0), r: 0.4, color: '#ec4899', label: 'B' })
      for (let i = 0; i < 3; i += 1) {
        const ang = (i * 2 * Math.PI) / 3
        atoms.push({ pos: v3(1.8 * Math.cos(ang), 1.8 * Math.sin(ang), 0), r: 0.33, color: '#22c55e', label: 'F' })
        bonds.push([0, i + 1, 1])
      }
      title = 'BF₃ — Tam giác phẳng (AX₃) · Góc F–B–F = 120°'
    } else if (obj.variant === 'sf6') {
      atoms.push(
        { pos: v3(0, 0, 0), r: 0.44, color: '#eab308', label: 'S' },
        { pos: v3(1.85, 0, 0), r: 0.32, color: '#22c55e', label: 'F' },
        { pos: v3(-1.85, 0, 0), r: 0.32, color: '#22c55e', label: 'F' },
        { pos: v3(0, 1.85, 0), r: 0.32, color: '#22c55e', label: 'F' },
        { pos: v3(0, -1.85, 0), r: 0.32, color: '#22c55e', label: 'F' },
        { pos: v3(0, 0, 1.85), r: 0.32, color: '#22c55e', label: 'F' },
        { pos: v3(0, 0, -1.85), r: 0.32, color: '#22c55e', label: 'F' },
      )
      for (let i = 1; i <= 6; i += 1) bonds.push([0, i, 1])
      title = 'SF₆ — Bát diện đều (AX₆) · Góc F–S–F = 90°'
    } else if (obj.variant === 'c6h6') {
      const rC = 1.5
      const rH = 2.45
      for (let i = 0; i < 6; i += 1) {
        const ang = (i * Math.PI) / 3
        atoms.push({ pos: v3(rC * Math.cos(ang), rC * Math.sin(ang), 0), r: 0.32, color: '#334155', label: 'C' })
      }
      for (let i = 0; i < 6; i += 1) {
        const ang = (i * Math.PI) / 3
        atoms.push({ pos: v3(rH * Math.cos(ang), rH * Math.sin(ang), 0), r: 0.21, color: '#f1f5f9', label: 'H' })
        bonds.push([i, (i + 1) % 6, i % 2 === 0 ? 2 : 1])
        bonds.push([i, 6 + i, 1])
      }
      title = 'C₆H₆ — Vòng Benzen phẳng (lục giác đều 120°, hệ liên hợp π)'
    } else {
      // CH4 tứ diện đều
      const d = 1.15
      atoms.push(
        { pos: v3(0, 0, 0), r: 0.42, color: '#334155', label: 'C' },
        { pos: v3(d, d, d), r: 0.27, color: '#f1f5f9', label: 'H' },
        { pos: v3(d, -d, -d), r: 0.27, color: '#f1f5f9', label: 'H' },
        { pos: v3(-d, d, -d), r: 0.27, color: '#f1f5f9', label: 'H' },
        { pos: v3(-d, -d, d), r: 0.27, color: '#f1f5f9', label: 'H' },
      )
      for (let i = 1; i <= 4; i += 1) bonds.push([0, i, 1])
      // Khung tứ diện nét đứt giúp HS thấy rõ hình học tứ diện
      const hIdx = [1, 2, 3, 4]
      for (let i = 0; i < 4; i += 1) {
        for (let j = i + 1; j < 4; j += 1) {
          scene.lines.push({ a: spin(atoms[hIdx[i]].pos), b: spin(atoms[hIdx[j]].pos), color: '#94a3b8', width: 1.1, dashed: true })
        }
      }
      title = 'CH₄ — Tứ diện đều (AX₄, lai hoá sp³) · Góc H–C–H = 109.5°'
    }
    const worldAtoms = atoms.map((at) => ({ ...at, pos: spin(at.pos) }))
    for (const [ia, ib, order] of bonds) {
      const a = worldAtoms[ia].pos
      const b = worldAtoms[ib].pos
      if (order === 2) {
        const off = v3(0, 0, 0.08)
        scene.lines.push({ a: v3Add(a, off), b: v3Add(b, off), color: '#475569', width: 3.2 })
        scene.lines.push({ a: v3Sub(a, off), b: v3Sub(b, off), color: '#475569', width: 3.2 })
      } else {
        scene.lines.push({ a, b, color: '#475569', width: 4.0 })
      }
    }
    for (const at of worldAtoms) {
      scene.spheres.push({ pos: at.pos, radius: at.r * scale, color: at.color, label: at.label })
      scene.snapPoints.push({ pos: at.pos, label: at.label })
    }
    scene.metrics.push(title)
    return scene
  }

  // 13. MẠNG TINH THỂ 3D
  if (obj.experimentId === 'crystal-lattice-3d') {
    const a = Math.max(1.8, p0 || 2.8)
    const atomScale = Math.max(0.5, p1 || 1.0)
    const mesh = buildSolid3DMesh('cube', v3(0, 0, 0), a, a, a)
    for (const edge of mesh.edges) {
      scene.lines.push({ a: mesh.vertices[edge.a], b: mesh.vertices[edge.b], color: '#64748b', width: 1.4, dashed: true })
    }
    const toCell = (u: number, v: number, w: number) => v3((u - 0.5) * a, (v - 0.5) * a, w * a)
    if (obj.variant === 'nacl') {
      for (let i = 0; i <= 2; i += 1) {
        for (let j = 0; j <= 2; j += 1) {
          for (let k = 0; k <= 2; k += 1) {
            const isNa = (i + j + k) % 2 === 0
            const pos = toCell(i / 2, j / 2, k / 2)
            scene.spheres.push({
              pos,
              radius: (isNa ? 0.16 : 0.24) * atomScale,
              color: isNa ? '#7c3aed' : '#16a34a',
              label: i === 1 && j === 1 && k === 1 ? (isNa ? 'Na⁺' : 'Cl⁻') : undefined,
            })
            if (i < 2) scene.lines.push({ a: pos, b: toCell((i + 1) / 2, j / 2, k / 2), color: '#cbd5e1', width: 1.1 })
            if (j < 2) scene.lines.push({ a: pos, b: toCell(i / 2, (j + 1) / 2, k / 2), color: '#cbd5e1', width: 1.1 })
            if (k < 2) scene.lines.push({ a: pos, b: toCell(i / 2, j / 2, (k + 1) / 2), color: '#cbd5e1', width: 1.1 })
          }
        }
      }
      scene.metrics.push('Tinh thể NaCl: ion Na⁺ (tím) & Cl⁻ (xanh lá) xen kẽ · Số phối trí 6')
    } else if (obj.variant === 'diamond') {
      const fccCoords: [number, number, number][] = [
        [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1],
        [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5], [0.5, 0.5, 1], [0.5, 1, 0.5], [1, 0.5, 0.5],
      ]
      const innerCoords: [number, number, number][] = [
        [0.25, 0.25, 0.25], [0.75, 0.75, 0.25], [0.75, 0.25, 0.75], [0.25, 0.75, 0.75],
      ]
      const all = [...fccCoords, ...innerCoords].map(([u, v, w]) => toCell(u, v, w))
      for (const pIn of innerCoords.map(([u, v, w]) => toCell(u, v, w))) {
        for (const pOut of fccCoords.map(([u, v, w]) => toCell(u, v, w))) {
          if (v3Dist(pIn, pOut) < a * 0.48) {
            scene.lines.push({ a: pIn, b: pOut, color: '#0ea5e9', width: 2.6 })
          }
        }
      }
      for (const pos of all) scene.spheres.push({ pos, radius: 0.19 * atomScale, color: '#0284c7' })
      scene.metrics.push('Tinh thể Kim cương: mỗi nguyên tử C liên kết cộng hoá trị tứ diện với 4 C lân cận')
    } else if (obj.variant === 'bcc') {
      for (const u of [0, 1]) for (const v of [0, 1]) for (const w of [0, 1]) {
        scene.spheres.push({ pos: toCell(u, v, w), radius: 0.24 * atomScale, color: '#2563eb' })
      }
      const center = toCell(0.5, 0.5, 0.5)
      scene.spheres.push({ pos: center, radius: 0.28 * atomScale, color: '#f97316', label: 'Tâm' })
      for (const u of [0, 1]) for (const v of [0, 1]) for (const w of [0, 1]) {
        scene.lines.push({ a: center, b: toCell(u, v, w), color: '#fdba74', width: 1.5, dashed: true })
      }
      scene.metrics.push('Lập phương tâm khối (BCC — Fe, Cr): 2 nguyên tử/ô mạng · độ đặc khít 68%')
    } else {
      // FCC
      for (const u of [0, 1]) for (const v of [0, 1]) for (const w of [0, 1]) {
        scene.spheres.push({ pos: toCell(u, v, w), radius: 0.24 * atomScale, color: '#d97706' })
      }
      const faceCenters: [number, number, number][] = [
        [0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, 0, 0.5], [0.5, 1, 0.5], [0, 0.5, 0.5], [1, 0.5, 0.5],
      ]
      for (const [u, v, w] of faceCenters) {
        scene.spheres.push({ pos: toCell(u, v, w), radius: 0.25 * atomScale, color: '#f59e0b' })
      }
      scene.metrics.push('Lập phương tâm mặt (FCC — Cu, Al, Au): 4 nguyên tử/ô mạng · độ đặc khít 74%')
    }
    return scene
  }

  // 14. NGUYÊN TỬ BOHR & ORBITAL 3D
  if (obj.experimentId === 'atom-orbital-3d') {
    const speed = Math.max(0.2, p0 || 1.0)
    const center = v3(0, 0, 1.8)
    scene.spheres.push({ pos: center, radius: 0.36, color: '#ef4444', label: '+6' })
    if (obj.variant === 'orbital-p') {
      const lobe = (dir: Vec3, color: string, label: string) => {
        for (const sgn of [1, -1]) {
          scene.spheres.push({ pos: v3Add(center, v3Scale(dir, sgn * 1.15)), radius: 0.62, color })
          scene.spheres.push({ pos: v3Add(center, v3Scale(dir, sgn * 0.58)), radius: 0.34, color })
        }
        scene.labels.push({ pos: v3Add(center, v3Scale(dir, 2.05)), text: label, color, bold: true })
      }
      lobe(v3(1, 0, 0), '#ef4444', 'p_x')
      lobe(v3(0, 1, 0), '#16a34a', 'p_y')
      lobe(v3(0, 0, 1), '#2563eb', 'p_z')
      scene.metrics.push('3 Orbital p (p_x, p_y, p_z) dạng hình số 8 nổi định hướng dọc 3 trục Oxyz')
    } else {
      const shells = [
        { r: 1.2, tiltX: 0.45, tiltY: 0.3, count: 2, color: '#38bdf8', spd: 1.9 },
        { r: 2.25, tiltX: -0.55, tiltY: 0.65, count: 4, color: '#0284c7', spd: 1.15 },
      ]
      for (const sh of shells) {
        const steps = 40
        let prev: Vec3 | null = null
        const orbitPt = (ang: number) => {
          const base = v3(sh.r * Math.cos(ang), sh.r * Math.sin(ang), 0)
          const r1 = rotateAroundAxis(base, v3(0, 0, 0), v3(1, 0, 0), sh.tiltX)
          const r2 = rotateAroundAxis(r1, v3(0, 0, 0), v3(0, 1, 0), sh.tiltY)
          return v3Add(center, r2)
        }
        for (let i = 0; i <= steps; i += 1) {
          const cur = orbitPt((i / steps) * Math.PI * 2)
          if (prev) scene.lines.push({ a: prev, b: cur, color: 'rgba(14,165,233,0.45)', width: 1.3 })
          prev = cur
        }
        for (let e = 0; e < sh.count; e += 1) {
          const ang = t * speed * sh.spd + (e * Math.PI * 2) / sh.count
          scene.spheres.push({ pos: orbitPt(ang), radius: 0.14, color: sh.color, label: 'e⁻' })
        }
      }
      scene.metrics.push('Nguyên tử Carbon (Z = 6): lớp K có 2e⁻, lớp L có 4e⁻ chuyển động 3D')
    }
    return scene
  }

  // 15. HỆ MẶT TRỜI & TRÁI ĐẤT – MẶT TRĂNG 3D
  if (obj.experimentId === 'solar-orbit-3d') {
    const speed = Math.max(0.15, p0 || 1.0)
    const tiltRad = ((p1 || 23.5) * Math.PI) / 180
    const sun = v3(0, 0, 1.4)
    scene.spheres.push({ pos: sun, radius: 0.62, color: '#f59e0b', highlight: '#fef08a', label: 'Mặt Trời' })
    const drawOrbit = (r: number, color: string) => {
      let prev: Vec3 | null = null
      for (let i = 0; i <= 48; i += 1) {
        const a = (i / 48) * Math.PI * 2
        const pt = v3(r * Math.cos(a), r * Math.sin(a), sun.z)
        if (prev) scene.lines.push({ a: prev, b: pt, color, width: 1.2, dashed: true })
        prev = pt
      }
    }
    if (obj.variant === 'inner-solar') {
      const planets = [
        { name: 'Sao Thủy', r: 1.25, size: 0.14, color: '#94a3b8', w: 2.4 },
        { name: 'Sao Kim', r: 1.9, size: 0.2, color: '#fbbf24', w: 1.6 },
        { name: 'Trái Đất', r: 2.65, size: 0.24, color: '#2563eb', w: 1.0 },
        { name: 'Sao Hỏa', r: 3.45, size: 0.18, color: '#dc2626', w: 0.65 },
      ]
      for (const pl of planets) {
        drawOrbit(pl.r, 'rgba(100,116,139,0.45)')
        const a = t * speed * pl.w
        scene.spheres.push({ pos: v3(pl.r * Math.cos(a), pl.r * Math.sin(a), sun.z), radius: pl.size, color: pl.color, label: pl.name })
      }
      scene.metrics.push('4 hành tinh đất đá quay quanh Mặt Trời (định luật Kepler)')
    } else {
      const rEarth = 2.75
      drawOrbit(rEarth, 'rgba(37,99,235,0.45)')
      const earthAng = t * speed * 0.55
      const earth = v3(rEarth * Math.cos(earthAng), rEarth * Math.sin(earthAng), sun.z)
      // Trục nghiêng 23.5° của Trái Đất giữ phương không đổi trong không gian
      const axisVec = v3(Math.sin(tiltRad) * 0.72, 0, Math.cos(tiltRad) * 0.72)
      scene.lines.push({ a: v3Sub(earth, axisVec), b: v3Add(earth, axisVec), color: '#ef4444', width: 2.0 })
      scene.spheres.push({ pos: earth, radius: 0.34, color: '#2563eb', highlight: '#93c5fd', label: 'Trái Đất' })
      // Quỹ đạo Mặt Trăng nghiêng 5°
      const rMoon = 0.88
      const moonAng = t * speed * 3.1
      let prevM: Vec3 | null = null
      for (let i = 0; i <= 28; i += 1) {
        const a = (i / 28) * Math.PI * 2
        const mp = v3Add(earth, v3(rMoon * Math.cos(a), rMoon * Math.sin(a), 0.14 * Math.sin(a)))
        if (prevM) scene.lines.push({ a: prevM, b: mp, color: 'rgba(148,163,184,0.6)', width: 1.0 })
        prevM = mp
      }
      const moon = v3Add(earth, v3(rMoon * Math.cos(moonAng), rMoon * Math.sin(moonAng), 0.14 * Math.sin(moonAng)))
      scene.spheres.push({ pos: moon, radius: 0.14, color: '#cbd5e1', label: 'Mặt Trăng' })
      scene.metrics.push(`Trục Trái Đất nghiêng ${(p1 || 23.5).toFixed(1)}° so với pháp tuyến mặt phẳng hoàng đạo`)
    }
    return scene
  }

  // 16. CHUỖI XOẮN KÉP ADN 3D
  const pairs = Math.max(6, Math.min(18, Math.round(p0 || 12)))
  const spinSpeed = p1 ?? 1.0
  const rot = obj.running ? t * spinSpeed * 0.85 : 0
  const rHelix = 1.05
  const hTotal = 4.2
  let prev1: Vec3 | null = null
  let prev2: Vec3 | null = null
  const pairTypes: [string, string, string, string][] = [
    ['A', 'T', '#ef4444', '#22c55e'],
    ['G', 'C', '#2563eb', '#f59e0b'],
    ['T', 'A', '#22c55e', '#ef4444'],
    ['C', 'G', '#f59e0b', '#2563eb'],
  ]
  for (let i = 0; i < pairs; i += 1) {
    const u = i / Math.max(1, pairs - 1)
    const ang = u * Math.PI * 2.4 + rot
    const z = 0.2 + u * hTotal
    const s1 = v3(rHelix * Math.cos(ang), rHelix * Math.sin(ang), z)
    const s2 = v3(rHelix * Math.cos(ang + Math.PI), rHelix * Math.sin(ang + Math.PI), z)
    const mid = v3Mid(s1, s2)
    const [b1, b2, c1, c2] = pairTypes[i % pairTypes.length]
    if (prev1) scene.lines.push({ a: prev1, b: s1, color: '#1d4ed8', width: 3.4 })
    if (prev2) scene.lines.push({ a: prev2, b: s2, color: '#7c3aed', width: 3.4 })
    scene.lines.push({ a: s1, b: mid, color: c1, width: 2.6 })
    scene.lines.push({ a: mid, b: s2, color: c2, width: 2.6 })
    scene.spheres.push({ pos: s1, radius: 0.13, color: '#1d4ed8' })
    scene.spheres.push({ pos: s2, radius: 0.13, color: '#7c3aed' })
    if (i % 2 === 0) {
      scene.labels.push({ pos: v3Lerp(s1, mid, 0.45), text: b1, color: c1, bold: true })
      scene.labels.push({ pos: v3Lerp(s2, mid, 0.45), text: b2, color: c2, bold: true })
    }
    prev1 = s1
    prev2 = s2
  }
  scene.metrics.push(`Chuỗi xoắn kép ADN (${pairs} cặp nuclêôtit) · Nguyên tắc bổ sung A–T, G–C`)
  return scene
}
