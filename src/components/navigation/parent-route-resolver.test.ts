import test from 'node:test'
import assert from 'node:assert/strict'
import {
  resolveBackNavigationTarget,
  resolveStructuralParentHref,
} from './parent-route-resolver'

test('resolveStructuralParentHref steps cleanly up the class -> subject -> section hierarchy', () => {
  assert.equal(
    resolveStructuralParentHref('/lop/12a/on-bai/bao-cao', '?subject=toan&teacher=t1&curriculum=c1&lesson=1'),
    '/lop/12a/on-bai?subject=toan&teacher=t1'
  )
  assert.equal(
    resolveStructuralParentHref('/lop/12a/on-bai', '?subject=toan&teacher=t1'),
    '/lop/12a?subject=toan&teacher=t1'
  )
  assert.equal(
    resolveStructuralParentHref('/lop/12a', '?subject=toan&teacher=t1'),
    '/lop/12a'
  )
  assert.equal(resolveStructuralParentHref('/lop/12a', ''), '/lop')
  assert.equal(resolveStructuralParentHref('/lop', ''), '/')
})

test('resolveStructuralParentHref handles roster, exam sessions, games, and generic nested routes', () => {
  assert.equal(resolveStructuralParentHref('/lop/12a/hoc-sinh', ''), '/lop/12a')
  assert.equal(
    resolveStructuralParentHref('/lop/12a/hoc-sinh', '?subject=toan&teacher=t1'),
    '/lop/12a?subject=toan&teacher=t1'
  )
  assert.equal(
    resolveStructuralParentHref('/lop/12a/bai-thi/sess-1', '?subject=toan&teacher=t1'),
    '/lop/12a/bai-thi?subject=toan&teacher=t1'
  )
  assert.equal(
    resolveStructuralParentHref('/lop/12a/tro-choi/game-9', '?subject=toan&teacher=t1'),
    '/lop/12a/tro-choi?subject=toan&teacher=t1'
  )
  assert.equal(
    resolveStructuralParentHref('/tao-bai-thi', '?classId=12a&subject=toan'),
    '/lop/12a'
  )
  assert.equal(resolveStructuralParentHref('/admin/quiz-reports', ''), '/admin')
})

test('resolveBackNavigationTarget always uses explicitParentHref and preserves embed=1 inside Studio overlay', () => {
  const res = resolveBackNavigationTarget({
    currentPathname: '/lop/12a/on-bai',
    currentSearch: '?subject=toan&teacher=t1&embed=1',
    explicitParentHref: '/lop/12a?subject=toan&teacher=t1',
    isStudioEmbed: true,
  })
  assert.deepEqual(res, {
    kind: 'navigate',
    href: '/lop/12a?subject=toan&teacher=t1&embed=1',
  })
})

test('resolveBackNavigationTarget closes Studio overlay instead of escaping to /', () => {
  const res = resolveBackNavigationTarget({
    currentPathname: '/lop',
    currentSearch: '?embed=1',
    explicitParentHref: '/',
    isStudioEmbed: true,
  })
  assert.deepEqual(res, { kind: 'close-studio-overlay' })
})

test('resolveBackNavigationTarget avoids no-op if explicitParentHref equals current page', () => {
  const res = resolveBackNavigationTarget({
    currentPathname: '/lop/12a/on-bai',
    currentSearch: '?subject=toan&teacher=t1',
    explicitParentHref: '/lop/12a/on-bai?subject=toan&teacher=t1',
    isStudioEmbed: false,
  })
  assert.deepEqual(res, {
    kind: 'navigate',
    href: '/lop/12a?subject=toan&teacher=t1',
  })
})
