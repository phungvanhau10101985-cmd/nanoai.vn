'use client'

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

function playTone(
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
) {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime + startOffsetSec
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + durationSec + 0.02)
  } catch {
    // ignore Web Audio errors on restricted devices
  }
}

export function playCorrectChime() {
  playTone(587.33, 0, 0.14, 'sine', 0.07) // D5
  playTone(880, 0.09, 0.22, 'sine', 0.08) // A5
}

export function playWrongHintTone() {
  playTone(260, 0, 0.16, 'triangle', 0.06)
  playTone(220, 0.1, 0.2, 'triangle', 0.05)
}

export function playCompleteFanfare() {
  playTone(523.25, 0, 0.14, 'sine', 0.07) // C5
  playTone(659.25, 0.1, 0.14, 'sine', 0.07) // E5
  playTone(783.99, 0.2, 0.16, 'sine', 0.08) // G5
  playTone(1046.5, 0.32, 0.34, 'sine', 0.09) // C6
}

export function speakLearningText(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const clean = text.replace(/___/g, ' chỗ trống ').replace(/_/g, ' ').trim()
  if (!clean) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(clean)
    utter.lang = 'vi-VN'
    utter.rate = 0.98
    window.speechSynthesis.speak(utter)
  } catch {
    // ignore speech errors
  }
}

export function stopLearningSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // ignore
  }
}
