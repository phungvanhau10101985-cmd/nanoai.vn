import assert from 'node:assert/strict'
import test from 'node:test'
import {
  initialTeachClassDialogState,
  isTeachClassDialogOpen,
  reduceTeachClassDialog,
  type TeachClassDialogState,
} from './teach-class-dialog-state'

function startChoosing(): { state: TeachClassDialogState; generation: number } {
  const started = reduceTeachClassDialog(initialTeachClassDialogState(), { type: 'start' })
  const state = reduceTeachClassDialog(started, { type: 'classes-ready', generation: started.generation })
  return { state, generation: started.generation }
}

test('modal chọn lớp hiện ngay khi đang tải danh sách', () => {
  const started = reduceTeachClassDialog(initialTeachClassDialogState(), { type: 'start' })
  assert.equal(started.phase, 'loading')
  assert.equal(isTeachClassDialogOpen(started), true)
})

test('modal chọn lớp hiện khi đã có danh sách lớp và slide chưa mở xong', () => {
  const { state } = startChoosing()
  assert.equal(isTeachClassDialogOpen(state), true)
})

test('khi slide giáo trình đã mở xong thì modal chọn lớp ẩn', () => {
  const { state, generation } = startChoosing()
  const hidden = reduceTeachClassDialog(state, { type: 'dismiss', generation })
  assert.equal(isTeachClassDialogOpen(hidden), false)
  assert.equal(hidden.phase, 'closed')
})

test('danh sách lớp đến sau khi slide mở xong không mở lại modal', () => {
  const started = reduceTeachClassDialog(initialTeachClassDialogState(), { type: 'start' })
  const hidden = reduceTeachClassDialog(started, { type: 'dismiss', generation: started.generation })
  const late = reduceTeachClassDialog(hidden, { type: 'classes-ready', generation: started.generation })
  assert.equal(isTeachClassDialogOpen(late), false)
})

test('danh sách lớp đến muộn sau khi modal đã ẩn không mở lại', () => {
  const { state, generation } = startChoosing()
  const hidden = reduceTeachClassDialog(state, { type: 'dismiss', generation })
  const late = reduceTeachClassDialog(hidden, { type: 'classes-ready', generation })
  assert.equal(late, hidden)
  assert.equal(isTeachClassDialogOpen(late), false)
})

test('lần mở slide trước không đóng modal của lần mở sau', () => {
  let state = reduceTeachClassDialog(initialTeachClassDialogState(), { type: 'start' })
  const first = state.generation
  state = reduceTeachClassDialog(state, { type: 'start' })
  const second = state.generation
  state = reduceTeachClassDialog(state, { type: 'classes-ready', generation: second })
  state = reduceTeachClassDialog(state, { type: 'dismiss', generation: first })
  assert.equal(isTeachClassDialogOpen(state), true)
  state = reduceTeachClassDialog(state, { type: 'dismiss', generation: second })
  assert.equal(isTeachClassDialogOpen(state), false)
})
