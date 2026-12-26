import { figureShown, type FigureBand, type FigureScope } from './figure-grade'
import type { CoreSpace3DExperimentId, Space3DExperimentObject, Vec3 } from './space3d-types'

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
  id: Space3DExperimentObject['experimentId']
  subject: Experiment3DSubject
  label: I18nLabel
  summary: I18nLabel
  defaultVariant: string
  variants?: Experiment3DVariant[]
  defaultParams: number[]
  sliders: Experiment3DSlider[]
  animated: boolean
  defaultRunning: boolean
  grades?: FigureBand[]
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

export function emptyExperiment3DScene(): Experiment3DScene {
  return { faces: [], lines: [], arrows: [], spheres: [], labels: [], snapPoints: [], metrics: [] }
}

export const CORE_SPACE3D_GRADES: Record<CoreSpace3DExperimentId, FigureBand[]> = {
  'cross-section-3d': ['g11', 'g12'],
  'net-unfold-3d': ['p45', 'g7', 'g8', 'g11'],
  'revolution-solid-3d': ['g9', 'g12'],
  'angle-distance-3d': ['g11', 'g12'],
  'vector-box-3d': ['g12'],
  'orthographic-proj-3d': ['g8', 'g11', 'voc'],
  'projectile-3d': ['g10'],
  'lorentz-helix-3d': ['g11', 'g12'],
  'em-wave-3d': ['g11', 'g12'],
  'wave-interference-3d': ['g11'],
  'magnetic-dipole-3d': ['g7', 'g9', 'g11'],
  'molecule-vsepr-3d': ['g7', 'g10'],
  'crystal-lattice-3d': ['g10', 'g12'],
  'atom-orbital-3d': ['g7', 'g10'],
  'solar-orbit-3d': ['p3', 'p45', 'g6', 'g10'],
  'dna-helix-3d': ['g9', 'g10', 'g12'],
}

type RegisteredEntry = {
  def: Experiment3DDefinition
  build: (obj: Space3DExperimentObject, liveTime: number) => Experiment3DScene
}

const registry = new Map<string, RegisteredEntry>()

export function registerSpace3DExperiment(
  def: Experiment3DDefinition,
  build: (obj: Space3DExperimentObject, liveTime: number) => Experiment3DScene,
) {
  registry.set(def.id, { def, build })
}

export function getRegisteredSpace3DExperiment(id: string): RegisteredEntry | undefined {
  return registry.get(id)
}

export function listRegisteredSpace3DExperiments(): Experiment3DDefinition[] {
  return [...registry.values()].map((entry) => entry.def)
}

export function buildRegisteredSpace3DScene(
  obj: Space3DExperimentObject,
  liveTime: number,
): Experiment3DScene | null {
  const entry = registry.get(obj.experimentId)
  if (!entry) return null
  return entry.build(obj, Number.isFinite(liveTime) ? liveTime : 0)
}

export function space3DExperimentVisible(
  def: Experiment3DDefinition,
  band: FigureBand | null,
  scope: FigureScope,
): boolean {
  return figureShown(def.grades, band, scope)
}
