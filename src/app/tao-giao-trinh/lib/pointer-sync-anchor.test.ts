import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  fallbackPointerSyncAnchorId,
  resolvePointerSyncElement,
  TEACHER_BAR_POINTER_SYNC_IDS,
} from './pointer-sync-anchor'

function createFakeRoot(presentIds: string[]): Pick<ParentNode, 'querySelector'> {
  const byId = new Map<string, HTMLElement>()
  for (const id of presentIds) {
    byId.set(id, { id } as unknown as HTMLElement)
  }
  return {
    querySelector(selector: string) {
      const m = /^\[data-pointer-sync-id="(.+)"\]$/.exec(selector)
      if (!m) return null
      return byId.get(m[1]) ?? null
    },
  }
}

test('fallbackPointerSyncAnchorId chỉ fallback đúng nhóm ctrl-sand-* và ctrl-auto-interval', () => {
  assert.equal(fallbackPointerSyncAnchorId('ctrl-sand-60'), 'ctrl-sand')
  assert.equal(fallbackPointerSyncAnchorId('ctrl-sand-180'), 'ctrl-sand')
  assert.equal(fallbackPointerSyncAnchorId('ctrl-sand-300'), 'ctrl-sand')
  assert.equal(fallbackPointerSyncAnchorId('ctrl-sand-600'), 'ctrl-sand')
  assert.equal(fallbackPointerSyncAnchorId('ctrl-auto-interval'), 'ctrl-auto-play')
  assert.equal(fallbackPointerSyncAnchorId('ctrl-prev'), null)
  assert.equal(fallbackPointerSyncAnchorId('ctrl-next'), null)
  assert.equal(fallbackPointerSyncAnchorId('slide-title-0'), null)
  assert.equal(fallbackPointerSyncAnchorId(''), null)
})

test('resolvePointerSyncElement ưu tiên neo chính xác và fallback sang ctrl-sand khi popover hẹn giờ đang đóng', () => {
  const openRoot = createFakeRoot([...TEACHER_BAR_POINTER_SYNC_IDS])
  for (const id of TEACHER_BAR_POINTER_SYNC_IDS) {
    const found = resolvePointerSyncElement(openRoot, id) as unknown as { id: string } | null
    assert.equal(found?.id, id, `Expected exact match for ${id}`)
  }

  const closedPopoverRoot = createFakeRoot([
    'ctrl-teacher-timer-play',
    'ctrl-teacher-timer-reset',
    'ctrl-auto-play',
    'ctrl-auto-interval',
    'ctrl-sand',
    'ctrl-prev',
    'ctrl-next',
  ])
  for (const sec of [60, 180, 300, 600]) {
    const found = resolvePointerSyncElement(closedPopoverRoot, `ctrl-sand-${sec}`) as unknown as { id: string } | null
    assert.equal(found?.id, 'ctrl-sand', `Expected ctrl-sand-${sec} to fall back to ctrl-sand when closed`)
  }
  assert.equal(resolvePointerSyncElement(closedPopoverRoot, 'slide-title-3'), null)
})

test('PresentationControlBar (compactTeacherBar) giữ đủ toàn bộ data-pointer-sync-id để đồng bộ chuột ảo sang HS', () => {
  const barPath = path.join(process.cwd(), 'src/app/tao-giao-trinh/components/presentation-control-bar.tsx')
  const src = fs.readFileSync(barPath, 'utf8')
  const compactStart = src.indexOf('if (useCompactTeacherBar)')
  assert.ok(compactStart >= 0, 'compactTeacherBar branch must exist')
  const defaultStart = src.indexOf('return (\n    <div', compactStart)
  assert.ok(defaultStart > compactStart, 'default branch must remain intact after compact branch')
  const compactBranch = src.slice(compactStart, defaultStart)

  for (const id of [
    'ctrl-teacher-timer-play',
    'ctrl-teacher-timer-reset',
    'ctrl-auto-play',
    'ctrl-auto-interval',
    'ctrl-sand',
    'ctrl-prev',
    'ctrl-next',
  ]) {
    assert.ok(
      compactBranch.includes(`data-pointer-sync-id="${id}"`),
      `compactTeacherBar is missing data-pointer-sync-id="${id}"`
    )
  }
  assert.ok(
    compactBranch.includes('data-pointer-sync-id={`ctrl-sand-${sec}`}'),
    'compactTeacherBar is missing per-minute data-pointer-sync-id={`ctrl-sand-${sec}`}'
  )
  assert.ok(
    compactBranch.includes('data-control="dieu-khien-dt"') &&
      compactBranch.indexOf('data-control="dieu-khien-dt"') < compactBranch.indexOf('data-control="len-tivi"'),
    'compactTeacherBar should place phone remote QR button directly to the left of Lên tivi'
  )
  assert.ok(
    compactBranch.includes('data-control="len-tivi"'),
    'compactTeacherBar must expose unified cast button data-control="len-tivi"'
  )
  assert.ok(
    compactBranch.includes('data-control="xem-học-sinh"'),
    'compactTeacherBar split menu must retain student window action'
  )
  assert.ok(
    compactBranch.includes('ml-auto flex items-center gap-2 shrink-0 flex-nowrap'),
    'compactTeacherBar should stay right-aligned on desktop'
  )
  assert.ok(
    compactBranch.includes('data-control="trinh-chieu-hs"'),
    'compactTeacherBar split menu must retain fullscreen toggle action'
  )
})

test('giao-vien-curriculum-page dùng thanh gọn, bỏ nút nổi Trình chiếu HS và giữ fallback trên popup 1 màn hình', () => {
  const pagePath = path.join(process.cwd(), 'src/app/tao-giao-trinh/giao-vien/giao-vien-curriculum-page.tsx')
  const pageSrc = fs.readFileSync(pagePath, 'utf8')
  assert.ok(pageSrc.includes('compactTeacherBar={!narrowTeacherLayout}'))
  assert.ok(pageSrc.includes('showInlineSlideIndex={!narrowTeacherLayout}'))
  assert.ok(pageSrc.includes('onProjectHere='))
  assert.ok(pageSrc.includes('onOpenStudentWindow='))
  assert.ok(pageSrc.includes('resolvePointerSyncElement(document, msg.syncAnchor)'))
  assert.equal(
    pageSrc.includes('fixed bottom-3 right-3 z-[120]'),
    false,
    'Floating bottom-right Trình chiếu HS button should be removed'
  )
})

test('sendPointerMove vẫn đồng bộ chuột ảo khi rê trên ảnh slide / ảnh tiết / ảnh cả bài (chỉ chặn lúc đang vẽ)', () => {
  const pagePath = path.join(process.cwd(), 'src/app/tao-giao-trinh/giao-vien/giao-vien-curriculum-page.tsx')
  const pageSrc = fs.readFileSync(pagePath, 'utf8')
  const moveStart = pageSrc.indexOf('const sendPointerMove = (e: MouseEvent | PointerEvent) => {')
  assert.ok(moveStart >= 0, 'sendPointerMove must exist')
  const moveHead = pageSrc.slice(moveStart, moveStart + 600)
  assert.ok(
    moveHead.includes('if (infographicDrawingRef.current) return'),
    'sendPointerMove must still pause cursor sync while actively drawing a stroke'
  )
  assert.ok(
    moveHead.includes("hit?.closest?.('[data-teacher-whiteboard], [data-curriculum-fs-overlay]')"),
    'sendPointerMove must still delegate whiteboard and curriculum fullscreen pointer sync'
  )
  assert.equal(
    moveHead.includes('data-teacher-infographic-draw-pane-stage'),
    false,
    'sendPointerMove must NOT block hover pointer sync on slide/lesson/curriculum image pane'
  )
  assert.equal(
    moveHead.includes('data-teacher-infographic-draw-fullscreen-stage'),
    false,
    'sendPointerMove must NOT block hover pointer sync on fullscreen slide/lesson/curriculum image'
  )
})

test('AnswerTypingPositionPopover tự mở xuống dưới khi nút ở gần mép trên và nút Tiến độ gõ mở trực tiếp trên desktop', () => {
  const popoverPath = path.join(process.cwd(), 'src/app/tao-giao-trinh/components/answer-typing-position-popover.tsx')
  const popoverSrc = fs.readFileSync(popoverPath, 'utf8')
  assert.ok(popoverSrc.includes('chooseTypingPositionPopoverSide'))
  assert.ok(popoverSrc.includes('data-teacher-chrome'))
  assert.ok(popoverSrc.includes('side={preferSide}'))

  const pagePath = path.join(process.cwd(), 'src/app/tao-giao-trinh/giao-vien/giao-vien-curriculum-page.tsx')
  const pageSrc = fs.readFileSync(pagePath, 'utf8')
  assert.ok(pageSrc.includes('openAnswerRevealJumpForSlide(slideIndex, e.currentTarget)'))
})
