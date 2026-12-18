'use client'

import type { PointerEvent as ReactPointerEvent, SVGProps } from 'react'
import { formatWholeGrid } from '../lib/teacher-whiteboard/line-measure'
import { rulerKindOf, type WhiteboardRuler } from '../lib/teacher-whiteboard/ruler'
import { WHITEBOARD_GRID, type WhiteboardCamera } from '../lib/teacher-whiteboard/types'
import { worldToScreen } from '../lib/teacher-whiteboard/geometry'

export type RulerDragMode = 'move' | 'rotate' | 'end' | 'arm' | 'rim'

const PLASTIC_FILL = 'rgba(125, 211, 252, 0.38)'
const PLASTIC_STROKE = '#0284c7'
const PLASTIC_INK = '#075985'
const PLASTIC_SHEEN = 'rgba(255, 255, 255, 0.72)'

type Props = {
  ruler: WhiteboardRuler
  camera: WhiteboardCamera
  boardW: number
  boardH: number
  onPointerDown: (mode: RulerDragMode, event: ReactPointerEvent<SVGElement>) => void
  onPointerMove: (event: ReactPointerEvent<SVGElement>) => void
  onPointerUp: () => void
  onClose: () => void
}

function MeasureOrigin() {
  return (
    <g className="pointer-events-none">
      <line x1={-9} y1={0} x2={9} y2={0} stroke="#ffffff" strokeWidth={3.4} />
      <line x1={0} y1={-9} x2={0} y2={9} stroke="#ffffff" strokeWidth={3.4} />
      <line x1={-9} y1={0} x2={9} y2={0} stroke="#0f172a" strokeWidth={1.4} />
      <line x1={0} y1={-9} x2={0} y2={9} stroke="#0f172a" strokeWidth={1.4} />
      <circle r={2.1} fill="#0f172a" />
    </g>
  )
}

function RotatePivot(props: { x: number; y: number; upright: number; hit: ReturnType<typeof bind> }) {
  return (
    <g transform={`translate(${props.x} ${props.y}) rotate(${props.upright})`} className="cursor-grab" style={{ pointerEvents: 'auto' }} {...props.hit}>
      <circle r={18} fill="transparent" />
      <circle r={8} fill="#ffffff" stroke={PLASTIC_STROKE} strokeWidth={2} className="pointer-events-none" />
      <path d="M6.8 11.7 A13.5 13.5 0 1 1 11.7 -6.8" fill="none" stroke="#ffffff" strokeWidth={4.4} strokeLinecap="round" className="pointer-events-none" />
      <path d="M6.8 11.7 A13.5 13.5 0 1 1 11.7 -6.8" fill="none" stroke={PLASTIC_INK} strokeWidth={2.5} strokeLinecap="round" className="pointer-events-none" />
      <path d="M7.4 -5 L15.7 0.1 L15.4 -9.6 Z" fill={PLASTIC_INK} className="pointer-events-none" />
    </g>
  )
}

function MoveHandle(props: { x: number; y: number; upright: number; hit: ReturnType<typeof bind> }) {
  return (
    <g transform={`translate(${props.x} ${props.y}) rotate(${props.upright})`} className="cursor-move" style={{ pointerEvents: 'auto' }} {...props.hit}>
      <circle r={18} fill="transparent" />
      <circle r={12.5} fill="#ffffff" stroke={PLASTIC_STROKE} strokeWidth={2} className="pointer-events-none" />
      {/* Hai mũi tên giao nhau chỉ 4 hướng (↑ ↓ ← →) đặt gọn ngoài thân thước */}
      <path
        d="M0 -7.8 L0 7.8 M-7.8 0 L7.8 0 M-2.7 -5.0 L0 -7.8 L2.7 -5.0 M-2.7 5.0 L0 7.8 L2.7 5.0 M-5.0 -2.7 L-7.8 0 L-5.0 2.7 M5.0 -2.7 L7.8 0 L5.0 2.7"
        fill="none"
        stroke={PLASTIC_INK}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none"
      />
    </g>
  )
}

function CloseRuler(props: { x: number; y: number; upright: number; onClose: () => void }) {
  return (
    <g
      transform={`translate(${props.x} ${props.y}) rotate(${props.upright})`}
      className="cursor-pointer"
      style={{ pointerEvents: 'auto' }}
      onPointerDown={(event) => {
        event.stopPropagation()
        event.preventDefault()
        props.onClose()
      }}
    >
      <circle r={10} fill="#ffffff" stroke="#b91c1c" strokeWidth={1.75} />
      <path d="M-3.6 -3.6 L3.6 3.6 M3.6 -3.6 L-3.6 3.6" stroke="#b91c1c" strokeWidth={2} strokeLinecap="round" className="pointer-events-none" />
    </g>
  )
}

function bind(
  mode: RulerDragMode,
  props: Props,
): Pick<SVGProps<SVGElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'> {
  return {
    onPointerDown: (event) => props.onPointerDown(mode, event),
    onPointerMove: props.onPointerMove,
    onPointerUp: props.onPointerUp,
    onPointerCancel: props.onPointerUp,
  }
}

export function WhiteboardRulerGraphic(props: Props) {
  const { ruler, camera, boardW, boardH } = props
  const scale = camera.scale || 1
  const origin = worldToScreen({ x: ruler.x, y: ruler.y }, camera, boardW, boardH)
  const kind = rulerKindOf(ruler)
  const lenPx = Math.max(1, ruler.length * scale)
  const flip = ruler.angleDeg > 90 && ruler.angleDeg < 270
  const hand = bind('move', props)
  const pivot = bind('rotate', props)
  const end = bind('end', props)
  const arm = bind('arm', props)
  const rim = bind('rim', props)

  if (kind === 'length') {
    const mmCount = Math.max(0, Math.round((ruler.length / WHITEBOARD_GRID) * 10))
    const ticks: number[] = []
    for (let mm = 0; mm <= mmCount; mm += 1) ticks.push(mm)
    return (
      <g transform={`translate(${origin.x} ${origin.y}) rotate(${-ruler.angleDeg})`}>
        <rect x={0} y={0} width={lenPx} height={26} rx={4} fill={PLASTIC_FILL} stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-move" style={{ pointerEvents: 'auto' }} {...hand} />
        <line x1={3} y1={2} x2={Math.max(3, lenPx - 3)} y2={2} stroke={PLASTIC_SHEEN} strokeWidth={1.25} className="pointer-events-none" />
        {ticks.map((mm) => {
          const x = (mm * WHITEBOARD_GRID * scale) / 10
          const cm = mm % 10 === 0
          const half = mm % 5 === 0
          return (
            <g key={mm} className="pointer-events-none">
              <line x1={x} y1={0} x2={x} y2={cm ? 12 : half ? 7.5 : 4} stroke={PLASTIC_INK} strokeWidth={cm ? 1.2 : half ? 0.9 : 0.65} />
              {cm ? <text x={x + 2} y={22} fill={PLASTIC_INK} fontSize={9}>{mm / 10}</text> : null}
            </g>
          )
        })}
        <text x={lenPx / 2} y={-8} fill={PLASTIC_INK} fontSize={12} fontWeight={700} textAnchor="middle" transform={flip ? `rotate(180 ${lenPx / 2} -8)` : undefined} className="pointer-events-none">
          {formatWholeGrid(ruler.length)}
        </text>
        <MeasureOrigin />
        <line x1={Math.max(18, lenPx * 0.28)} y1={26} x2={Math.max(18, lenPx * 0.28)} y2={54} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
        <MoveHandle x={Math.max(18, lenPx * 0.28)} y={54} upright={ruler.angleDeg} hit={hand} />
        <line x1={Math.max(36, lenPx * 0.72)} y1={0} x2={Math.max(72, lenPx * 0.75)} y2={-40} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
        <RotatePivot x={Math.max(72, lenPx * 0.75)} y={-40} upright={ruler.angleDeg} hit={pivot} />
        <circle cx={lenPx} cy={0} r={8} fill="#e0f2fe" stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-grab" style={{ pointerEvents: 'auto' }} {...end} />
        <CloseRuler x={lenPx + 16} y={-16} upright={ruler.angleDeg} onClose={props.onClose} />
      </g>
    )
  }

  if (kind === 'protractor') {
    const radius = lenPx
    const armDeg = Math.max(0, Math.min(180, ruler.armDeg ?? 0))
    const armRad = (armDeg * Math.PI) / 180
    const armX = Math.cos(armRad) * radius
    const armY = -Math.sin(armRad) * radius
    const ticks: number[] = []
    for (let d = 0; d <= 180; d += 1) ticks.push(d)
    return (
      <g transform={`translate(${origin.x} ${origin.y}) rotate(${-ruler.angleDeg})`}>
        <path d={`M ${radius} 0 A ${radius} ${radius} 0 0 0 ${-radius} 0 Z`} fill={PLASTIC_FILL} stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-move" style={{ pointerEvents: 'auto' }} {...hand} />
        <path d={`M ${radius - 3} 0 A ${radius - 3} ${radius - 3} 0 0 0 ${-(radius - 3)} 0`} fill="none" stroke={PLASTIC_SHEEN} strokeWidth={1.15} className="pointer-events-none" />
        {ticks.map((d) => {
          const rad = (d * Math.PI) / 180
          const outer = radius
          const major10 = d % 10 === 0
          const half5 = !major10 && d % 5 === 0
          const inner = radius - (major10 ? 13 : half5 ? 8.5 : 4.5)
          return (
            <g key={d} className="pointer-events-none">
              <line
                x1={Math.cos(rad) * inner}
                y1={-Math.sin(rad) * inner}
                x2={Math.cos(rad) * outer}
                y2={-Math.sin(rad) * outer}
                stroke={PLASTIC_INK}
                strokeOpacity={major10 ? 1 : half5 ? 0.8 : 0.52}
                strokeWidth={major10 ? 1.15 : half5 ? 0.85 : 0.6}
              />
              {major10 ? (
                <text x={Math.cos(rad) * (radius - 22)} y={-Math.sin(rad) * (radius - 22)} fill={PLASTIC_INK} fontSize={8} fontWeight={d % 30 === 0 ? 700 : 500} textAnchor="middle" dominantBaseline="middle">{d}</text>
              ) : null}
            </g>
          )
        })}
        <line x1={0} y1={0} x2={armX} y2={armY} stroke={PLASTIC_STROKE} strokeWidth={1.5} className="pointer-events-none" />
        <text x={0} y={16} fill={PLASTIC_INK} fontSize={12} fontWeight={700} textAnchor="middle" className="pointer-events-none">{Math.round(armDeg)}°</text>
        <circle cx={radius} cy={0} r={8} fill="#e0f2fe" stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-grab" style={{ pointerEvents: 'auto' }} {...end} />
        <circle cx={armX} cy={armY} r={8} fill="#e0f2fe" stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-grab" style={{ pointerEvents: 'auto' }} {...arm} />
        <MeasureOrigin />
        <line x1={-radius} y1={0} x2={-(radius + 28)} y2={0} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
        <MoveHandle x={-(radius + 28)} y={0} upright={ruler.angleDeg} hit={hand} />
        <line x1={0} y1={-radius} x2={0} y2={-(radius + 28)} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
        <RotatePivot x={0} y={-(radius + 28)} upright={ruler.angleDeg} hit={pivot} />
        <CloseRuler x={radius + 16} y={-16} upright={ruler.angleDeg} onClose={props.onClose} />
      </g>
    )
  }

  if (kind === 'compass') {
    const mmCount = Math.max(0, Math.floor((ruler.length / WHITEBOARD_GRID) * 10 + 1e-4))
    const mmTicks: number[] = []
    for (let mm = 0; mm <= mmCount; mm += 1) mmTicks.push(mm)
    return (
      <g transform={`translate(${origin.x} ${origin.y}) rotate(${-ruler.angleDeg})`}>
        <circle r={lenPx} fill={PLASTIC_FILL} stroke="none" className="pointer-events-none" />
        <circle r={lenPx} fill="none" stroke="transparent" strokeWidth={16} className="cursor-move" style={{ pointerEvents: 'auto' }} {...hand} />
        <circle r={lenPx} fill="none" stroke={PLASTIC_STROKE} strokeWidth={1.5} className="pointer-events-none" />
        <circle r={Math.max(1, lenPx - 3)} fill="none" stroke={PLASTIC_SHEEN} strokeWidth={1.25} className="pointer-events-none" />
        <line x1={0} y1={0} x2={lenPx} y2={0} stroke={PLASTIC_STROKE} strokeWidth={1.5} className="pointer-events-none" />
        {mmTicks.map((mm) => {
          const x = (mm * WHITEBOARD_GRID * scale) / 10
          const cm = mm % 10 === 0
          const half = !cm && mm % 5 === 0
          return (
            <g key={mm} className="pointer-events-none">
              <line x1={x} y1={0} x2={x} y2={cm ? 9 : half ? 6 : 3.5} stroke={PLASTIC_INK} strokeOpacity={cm ? 1 : half ? 0.8 : 0.55} strokeWidth={cm ? 1.1 : 0.7} />
              {cm && mm > 0 ? <text x={x} y={18} fill={PLASTIC_INK} fontSize={8.5} textAnchor="middle">{mm / 10}</text> : null}
            </g>
          )
        })}
        <text x={0} y={-14} fill={PLASTIC_INK} fontSize={12} fontWeight={700} textAnchor="middle" className="pointer-events-none">{formatWholeGrid(ruler.length)}</text>
        <MeasureOrigin />
        <line x1={0} y1={-lenPx} x2={0} y2={-(lenPx + 28)} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
        <MoveHandle x={0} y={-(lenPx + 28)} upright={ruler.angleDeg} hit={hand} />
        <line x1={-lenPx} y1={0} x2={-(lenPx + 28)} y2={0} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
        <RotatePivot x={-(lenPx + 28)} y={0} upright={ruler.angleDeg} hit={pivot} />
        <circle cx={lenPx} cy={0} r={8} fill="#e0f2fe" stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-grab" style={{ pointerEvents: 'auto' }} {...rim} />
        <CloseRuler x={lenPx + 16} y={-16} upright={ruler.angleDeg} onClose={props.onClose} />
      </g>
    )
  }

  const short = kind === 'set-square-60' ? lenPx / Math.sqrt(3) : lenPx
  const points = `0,0 ${lenPx},0 0,${-short}`
  const farLabel = kind === 'set-square-60' ? '30°' : '45°'
  const topLabel = kind === 'set-square-60' ? '60°' : '45°'
  const mmXCount = Math.max(0, Math.floor((ruler.length / WHITEBOARD_GRID) * 10 + 1e-4))
  const mmYCount = Math.max(0, Math.floor(((kind === 'set-square-60' ? ruler.length / Math.sqrt(3) : ruler.length) / WHITEBOARD_GRID) * 10 + 1e-4))
  const ticksX: number[] = []
  for (let mm = 0; mm <= mmXCount; mm += 1) ticksX.push(mm)
  const ticksY: number[] = []
  for (let mm = 0; mm <= mmYCount; mm += 1) ticksY.push(mm)
  const midX = lenPx / 2
  const midY = -short / 2
  const midLen = Math.hypot(midX, midY) || 1
  const spinX = midX + (midX / midLen) * 36
  const spinY = midY + (midY / midLen) * 36
  return (
    <g transform={`translate(${origin.x} ${origin.y}) rotate(${-ruler.angleDeg})`}>
      <polygon points={points} fill={PLASTIC_FILL} stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-move" style={{ pointerEvents: 'auto' }} {...hand} />
      {ticksX.map((mm) => {
        const x = (mm * WHITEBOARD_GRID * scale) / 10
        const cm = mm % 10 === 0
        const half = !cm && mm % 5 === 0
        return (
          <g key={`x-${mm}`} className="pointer-events-none">
            <line x1={x} y1={0} x2={x} y2={-(cm ? 10 : half ? 6.5 : 3.5)} stroke={PLASTIC_INK} strokeOpacity={cm ? 1 : half ? 0.8 : 0.5} strokeWidth={cm ? 1.1 : 0.65} />
            {cm && x <= lenPx - 24 ? <text x={x + 2} y={-12} fill={PLASTIC_INK} fontSize={8.5}>{mm / 10}</text> : null}
          </g>
        )
      })}
      {ticksY.map((mm) => {
        const y = -((mm * WHITEBOARD_GRID * scale) / 10)
        const cm = mm % 10 === 0
        const half = !cm && mm % 5 === 0
        return (
          <g key={`y-${mm}`} className="pointer-events-none">
            <line x1={0} y1={y} x2={cm ? 10 : half ? 6.5 : 3.5} y2={y} stroke={PLASTIC_INK} strokeOpacity={cm ? 1 : half ? 0.8 : 0.5} strokeWidth={cm ? 1.1 : 0.65} />
            {cm && mm > 0 && -y <= short - 22 ? <text x={12} y={y + 3} fill={PLASTIC_INK} fontSize={8.5}>{mm / 10}</text> : null}
          </g>
        )
      })}
      <text x={24} y={-24} fill={PLASTIC_INK} fontSize={10.5} fontWeight={700} className="pointer-events-none">90°</text>
      <text x={lenPx - 28} y={-10} fill={PLASTIC_INK} fontSize={10.5} fontWeight={700} className="pointer-events-none">{farLabel}</text>
      <text x={12} y={-short + 20} fill={PLASTIC_INK} fontSize={10.5} fontWeight={700} className="pointer-events-none">{topLabel}</text>
      <text x={lenPx / 2.8} y={-short / 2.2} fill={PLASTIC_INK} fontSize={12} fontWeight={700} textAnchor="middle" className="pointer-events-none">{formatWholeGrid(ruler.length)}</text>
      <MeasureOrigin />
      <line x1={-8} y1={8} x2={-28} y2={28} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
      <MoveHandle x={-28} y={28} upright={ruler.angleDeg} hit={hand} />
      <line x1={midX} y1={midY} x2={spinX} y2={spinY} stroke={PLASTIC_STROKE} strokeWidth={1.25} className="pointer-events-none" />
      <RotatePivot x={spinX} y={spinY} upright={ruler.angleDeg} hit={pivot} />
      <circle cx={lenPx} cy={0} r={8} fill="#e0f2fe" stroke={PLASTIC_STROKE} strokeWidth={1.5} className="cursor-grab" style={{ pointerEvents: 'auto' }} {...end} />
      <CloseRuler x={lenPx + 16} y={-16} upright={ruler.angleDeg} onClose={props.onClose} />
    </g>
  )
}
