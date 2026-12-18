import assert from 'node:assert/strict'
import test from 'node:test'
import { clientPointForWhiteboardPointer } from './host-pointer'
import { projectPoint3D } from './space3d-math'
import { DEFAULT_SPACE3D_CAMERA } from './space3d-types'

function mockDomForWhiteboard(viewRect: { left: number; top: number; width: number; height: number }) {
  const view = {
    getBoundingClientRect: () => ({
      ...viewRect,
      right: viewRect.left + viewRect.width,
      bottom: viewRect.top + viewRect.height,
    }),
  }
  const root = {
    getBoundingClientRect: () => ({
      ...viewRect,
      right: viewRect.left + viewRect.width,
      bottom: viewRect.top + viewRect.height,
    }),
    querySelector: (sel: string) => (sel === '[data-teacher-whiteboard-view]' ? view : null),
  }
  const prevDoc = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = {
    querySelectorAll: (sel: string) => (sel === '[data-teacher-whiteboard]' ? [root] : []),
  }
  return () => {
    ;(globalThis as { document?: unknown }).document = prevDoc
  }
}

test('chuột ảo 3D khớp chính xác đỉnh hình học giữa màn GV chia đôi và màn HS toàn màn hình', () => {
  const vertexS = { x: 0, y: 0, z: 4 }
  const cam = DEFAULT_SPACE3D_CAMERA
  const teacherW = 650
  const teacherH = 620
  const studentRect = { left: 0, top: 0, width: 1920, height: 1080 }

  const pTeacher = projectPoint3D(vertexS, cam, teacherW, teacherH)
  const dx3d = pTeacher.x - teacherW * 0.5
  const dy3d = pTeacher.y - teacherH * 0.54

  const restore = mockDomForWhiteboard(studentRect)
  try {
    const mapped = clientPointForWhiteboardPointer(
      { space3d: true, dx3d, dy3d },
      { x: 0, y: 0, scale: 1 },
    )
    const pStudent = projectPoint3D(vertexS, cam, studentRect.width, studentRect.height)
    assert.ok(mapped)
    assert.ok(Math.abs(mapped.x - (studentRect.left + pStudent.x)) < 1e-6)
    assert.ok(Math.abs(mapped.y - (studentRect.top + pStudent.y)) < 1e-6)
  } finally {
    restore()
  }
})

test('chuột ảo 2D khớp điểm thế giới theo camera và khung bảng trắng', () => {
  const restore = mockDomForWhiteboard({ left: 100, top: 50, width: 800, height: 600 })
  try {
    const mapped = clientPointForWhiteboardPointer(
      { worldX: 40, worldY: -20 },
      { x: 10, y: 5, scale: 2 },
    )
    assert.ok(mapped)
    // screen.x = 800/2 + (40 - 10)*2 = 460 -> clientX = 560
    // screen.y = 600/2 + (-20 - 5)*2 = 250 -> clientY = 300
    assert.equal(mapped.x, 560)
    assert.equal(mapped.y, 300)
  } finally {
    restore()
  }
})
