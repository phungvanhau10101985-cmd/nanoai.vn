import { INK, clamp, ink, knob, textAt, tuneAt, type Ctx } from './bench-style'
import { C, bottomT, bottomX, keepTune, say, t0 } from './figure-draw-kit'
import type { FigureBand } from './figure-grade'
import { registerFigure, type LessonParams } from './figure-registry'

export type K12FigureSubject = 'math' | 'physics' | 'chemistry' | 'biology'
export type K12FigureLabel = [string, string, string, string, string]

export type K12FigureVariant = {
  id: string
  label: K12FigureLabel
  sample?: string
  grades?: FigureBand[]
}

export type K12FigureItem = {
  id: string
  subject: K12FigureSubject
  label: K12FigureLabel
  w: number
  h: number
  fields: Array<'variant' | 'liquid' | 'level' | 'label' | 'equation'>
  grades: FigureBand[]
  variants?: K12FigureVariant[]
}

export function L(vi: string, en: string, zh: string, ja: string, ko: string): K12FigureLabel {
  return [vi, en, zh, ja, ko]
}

export function V(
  id: string,
  vi: string,
  en: string,
  zh: string,
  ja: string,
  ko: string,
  grades?: FigureBand[],
): K12FigureVariant {
  return grades ? { id, label: L(vi, en, zh, ja, ko), grades } : { id, label: L(vi, en, zh, ja, ko) }
}

export function safeTime(time: number): number {
  return Number.isFinite(time) ? time : 0
}

export function posMod(n: number, m: number): number {
  if (!Number.isFinite(n) || !Number.isFinite(m) || m <= 0) return 0
  return ((n % m) + m) % m
}

export function circle(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  stroke: string,
  fill?: string,
  lineWidth = 1.6,
) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, Math.max(1.5, r), 0, Math.PI * 2)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  ctx.strokeStyle = stroke
  ctx.lineWidth = lineWidth
  ctx.stroke()
  ctx.restore()
}

export function roundCard(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  stroke: string,
  fill?: string,
  radius = 8,
) {
  const rw = Math.max(1, w)
  const rh = Math.max(1, h)
  const r = Math.min(Math.max(0, radius), rw / 2, rh / 2)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + rw - r, y)
  ctx.quadraticCurveTo(x + rw, y, x + rw, y + r)
  ctx.lineTo(x + rw, y + rh - r)
  ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh)
  ctx.lineTo(x + r, y + rh)
  ctx.quadraticCurveTo(x, y + rh, x, y + rh - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
}

export function k12Line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string = INK.text, width = 1.6, dashed = false) {
  ctx.save()
  ink(ctx, color)
  ctx.lineWidth = width
  if (dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.restore()
}

export function k12Title(ctx: Ctx, w: number, label: K12FigureLabel) {
  textAt(ctx, say(label), w / 2, 16, 13, INK.text)
}

export function k12Sub(ctx: Ctx, w: number, h: number, label: K12FigureLabel) {
  textAt(ctx, say(label), w / 2, h - 34, 11.5, INK.muted)
}

export function k12Badge(ctx: Ctx, x: number, y: number, text: string, color: string, bg: string) {
  const bw = Math.max(40, text.length * 6.8 + 14)
  roundCard(ctx, x - bw / 2, y - 10, bw, 20, color, bg, 10)
  textAt(ctx, text, x, y, 10.5, color)
}

export function drawSingleSlider(ctx: Ctx, w: number, h: number, t: number) {
  const x = bottomX(w, t)
  const y = h - 16
  ctx.save()
  ink(ctx, '#cbd5e1')
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(36, y)
  ctx.lineTo(w - 36, y)
  ctx.stroke()
  ink(ctx, INK.sky)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(36, y)
  ctx.lineTo(x, y)
  ctx.stroke()
  ctx.restore()
  knob(ctx, x, y)
}

export function dualSliderSpan(w: number) {
  const pad = 28
  const gap = 24
  const seg = Math.max(40, (w - pad * 2 - gap) / 2)
  return {
    l0: pad,
    l1: pad + seg,
    r0: pad + seg + gap,
    r1: w - pad,
  }
}

export function drawDualSlider(ctx: Ctx, w: number, h: number, v0: number, v1: number, labels?: [string, string]) {
  const s = dualSliderSpan(w)
  const y = h - 16
  const x0 = s.l0 + clamp(v0, 0, 1) * (s.l1 - s.l0)
  const x1 = s.r0 + clamp(v1, 0, 1) * (s.r1 - s.r0)
  const track = (a: number, b: number, x: number, color: string) => {
    ctx.save()
    ink(ctx, '#cbd5e1')
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(a, y)
    ctx.lineTo(b, y)
    ctx.stroke()
    ink(ctx, color)
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(a, y)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.restore()
    knob(ctx, x, y)
  }
  track(s.l0, s.l1, x0, INK.sky)
  track(s.r0, s.r1, x1, INK.amber)
  if (labels) {
    textAt(ctx, labels[0], (s.l0 + s.l1) / 2, y - 13, 10, INK.muted)
    textAt(ctx, labels[1], (s.r0 + s.r1) / 2, y - 13, 10, INK.muted)
  }
}

export function registerSliderFigure(
  meta: K12FigureItem,
  draw: (ctx: Ctx, w: number, h: number, p: LessonParams, t: number) => void,
  runs = false,
): K12FigureItem {
  registerFigure(meta.id, {
    runs,
    draw: (ctx, w, h, p, rawTime) => {
      draw(ctx, w, h, p, safeTime(rawTime))
      if (h >= 56 && w >= 96) {
        drawSingleSlider(ctx, w, h, t0(p.tune))
      }
    },
    handles: (w, h, p) => [{ id: 'k', x: bottomX(w, t0(p.tune)), y: h - 16 }],
    move: (p, w, _h, handle, x) => (handle === 'k' ? keepTune(p.tune, 0, bottomT(w, x)) : null),
  })
  return meta
}

export function registerDualSliderFigure(
  meta: K12FigureItem,
  draw: (ctx: Ctx, w: number, h: number, p: LessonParams, t: number, v0: number, v1: number) => void,
  runs = false,
  sliderLabels?: (p: LessonParams) => [string, string],
  defaults: [number, number] = [0.45, 0.55],
): K12FigureItem {
  registerFigure(meta.id, {
    runs,
    draw: (ctx, w, h, p, rawTime) => {
      const v0 = clamp(tuneAt(p.tune, 0, defaults[0]), 0, 1)
      const v1 = clamp(tuneAt(p.tune, 1, defaults[1]), 0, 1)
      draw(ctx, w, h, p, safeTime(rawTime), v0, v1)
      if (h >= 60 && w >= 140) {
        drawDualSlider(ctx, w, h, v0, v1, sliderLabels?.(p))
      }
    },
    handles: (w, h, p) => {
      const s = dualSliderSpan(w)
      const v0 = clamp(tuneAt(p.tune, 0, defaults[0]), 0, 1)
      const v1 = clamp(tuneAt(p.tune, 1, defaults[1]), 0, 1)
      return [
        { id: 'k0', x: s.l0 + v0 * (s.l1 - s.l0), y: h - 16 },
        { id: 'k1', x: s.r0 + v1 * (s.r1 - s.r0), y: h - 16 },
      ]
    },
    move: (p, w, _h, handle, x) => {
      const s = dualSliderSpan(w)
      if (handle === 'k0') {
        const v0 = clamp((x - s.l0) / Math.max(1, s.l1 - s.l0), 0, 1)
        const base = keepTune(p.tune, 0, v0)
        return base.length < 2 ? [v0, defaults[1]] : base
      }
      if (handle === 'k1') {
        const v1 = clamp((x - s.r0) / Math.max(1, s.r1 - s.r0), 0, 1)
        const base = [...(p.tune ?? [])]
        if (base.length === 0) base.push(defaults[0])
        return keepTune(base, 1, v1)
      }
      return null
    },
  })
  return meta
}

export { C, INK, clamp, ink, textAt, tuneAt, say, t0, type Ctx, type LessonParams }
