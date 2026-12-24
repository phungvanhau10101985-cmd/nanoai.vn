import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  analyzeCreatorCurriculumBehavior,
  curriculumBehaviorSectionLabel,
  formatBehaviorDuration,
  formatReturnLag,
  isCurriculumBehaviorSectionKey,
  parseCurriculumBehaviorPayload,
} from './curriculum-behavior'

const CURR_ID = '11111111-1111-4111-8111-111111111111'
const SESS_ID = '22222222-2222-4222-8222-222222222222'

describe('parseCurriculumBehaviorPayload', () => {
  it('validates start payload and defaults unknown surface to studio', () => {
    assert.deepEqual(
      parseCurriculumBehaviorPayload({
        type: 'start',
        sessionId: SESS_ID,
        curriculumId: CURR_ID,
        surface: 'studio',
        lessonNo: 2,
        initialSection: 'slide_studio',
      }),
      {
        type: 'start',
        sessionId: SESS_ID,
        curriculumId: CURR_ID,
        surface: 'studio',
        lessonNo: 2,
        initialSection: 'slide_studio',
      },
    )
    const fallback = parseCurriculumBehaviorPayload({
      type: 'start',
      sessionId: SESS_ID,
      curriculumId: CURR_ID,
      surface: 'bogus',
      initialSection: 'not_a_real_section',
    })
    assert.equal(fallback?.type, 'start')
    if (fallback?.type === 'start') {
      assert.equal(fallback.surface, 'studio')
      assert.equal(fallback.initialSection, null)
    }
  })

  it('clamps heartbeat and end deltaSeconds to [0, 60]', () => {
    const huge = parseCurriculumBehaviorPayload({
      type: 'heartbeat',
      sessionId: SESS_ID,
      curriculumId: CURR_ID,
      surface: 'slides',
      deltaSeconds: 99999,
      lessonNo: 1,
    })
    assert.deepEqual(huge, {
      type: 'heartbeat',
      sessionId: SESS_ID,
      curriculumId: CURR_ID,
      surface: 'slides',
      deltaSeconds: 60,
      lessonNo: 1,
    })

    const neg = parseCurriculumBehaviorPayload({
      type: 'end',
      sessionId: SESS_ID,
      curriculumId: CURR_ID,
      deltaSeconds: -15,
    })
    assert.equal(neg?.type, 'end')
    if (neg?.type === 'end') assert.equal(neg.deltaSeconds, 0)
  })

  it('validates section events and rejects invalid UUIDs or unknown section keys', () => {
    assert.deepEqual(
      parseCurriculumBehaviorPayload({
        type: 'section',
        sessionId: SESS_ID,
        curriculumId: CURR_ID,
        sectionKey: 'whiteboard',
        lessonNo: 3,
      }),
      {
        type: 'section',
        sessionId: SESS_ID,
        curriculumId: CURR_ID,
        sectionKey: 'whiteboard',
        lessonNo: 3,
      },
    )
    assert.equal(
      parseCurriculumBehaviorPayload({
        type: 'section',
        curriculumId: CURR_ID,
        sectionKey: 'unknown_feature',
      }),
      null,
    )
    assert.equal(
      parseCurriculumBehaviorPayload({
        type: 'section',
        curriculumId: 'not-a-uuid',
        sectionKey: 'whiteboard',
      }),
      null,
    )
    assert.equal(isCurriculumBehaviorSectionKey('whiteboard'), true)
    assert.equal(isCurriculumBehaviorSectionKey('nope'), false)
  })
})

describe('analyzeCreatorCurriculumBehavior', () => {
  const createdAt = '2026-12-20T08:00:00.000Z'

  it('does not mark an immediate post-create session (even with quick reload) as returned', () => {
    const res = analyzeCreatorCurriculumBehavior({
      createdAt,
      sessions: [
        {
          startedAt: '2026-12-20T08:00:10.000Z',
          lastActiveAt: '2026-12-20T08:05:10.000Z',
          activeSeconds: 260,
          lessonNos: [1],
        },
        {
          // Page reload 30 seconds later -> coalesced into same initial visit
          startedAt: '2026-12-20T08:05:40.000Z',
          lastActiveAt: '2026-12-20T08:08:40.000Z',
          activeSeconds: 140,
          lessonNos: [1, 2],
        },
      ],
    })
    assert.equal(res.hasReturned, false)
    assert.equal(res.returnSource, 'none')
    assert.equal(res.totalVisits, 1)
    assert.equal(res.returnVisits, 0)
    assert.equal(res.totalDwellSeconds, 400)
    assert.equal(res.initialDwellSeconds, 400)
    assert.equal(res.returnDwellSeconds, 0)
    assert.deepEqual(res.lessonsOpened, [1, 2])
  })

  it('marks returning visits after >= 5m gap and splits initial vs return dwell time', () => {
    const res = analyzeCreatorCurriculumBehavior({
      createdAt,
      sessions: [
        {
          startedAt: '2026-12-20T08:00:15.000Z',
          lastActiveAt: '2026-12-20T08:04:15.000Z',
          activeSeconds: 200,
          lessonNos: [1],
        },
        {
          startedAt: '2026-12-20T10:30:00.000Z',
          lastActiveAt: '2026-12-20T11:00:00.000Z',
          activeSeconds: 1500,
          lessonNos: [1, 2],
        },
        {
          startedAt: '2026-12-21T07:45:00.000Z',
          lastActiveAt: '2026-12-21T08:15:00.000Z',
          activeSeconds: 1200,
          lessonNos: [2],
        },
      ],
    })
    assert.equal(res.hasReturned, true)
    assert.equal(res.returnSource, 'tracked')
    assert.equal(res.totalVisits, 3)
    assert.equal(res.returnVisits, 2)
    assert.equal(res.totalDwellSeconds, 2900)
    assert.equal(res.initialDwellSeconds, 200)
    assert.equal(res.returnDwellSeconds, 2700)
    assert.equal(res.lastReturnAt, '2026-12-21T07:45:00.000Z')
    assert.equal(res.lastActivityAt, '2026-12-21T08:15:00.000Z')
    assert.deepEqual(res.lessonsOpened, [1, 2])
  })

  it('marks a first recorded session >= 15m after creation as a return visit', () => {
    const res = analyzeCreatorCurriculumBehavior({
      createdAt,
      sessions: [
        {
          startedAt: '2026-12-20T09:00:00.000Z',
          lastActiveAt: '2026-12-20T09:20:00.000Z',
          activeSeconds: 900,
          lessonNos: [1],
        },
      ],
    })
    assert.equal(res.hasReturned, true)
    assert.equal(res.returnSource, 'tracked')
    assert.equal(res.totalVisits, 1)
    assert.equal(res.returnVisits, 1)
    assert.equal(res.returnDwellSeconds, 900)
    assert.equal(res.initialDwellSeconds, 0)
  })

  it('falls back to legacy opened_at when no tracked sessions exist yet', () => {
    const returnedLegacy = analyzeCreatorCurriculumBehavior({
      createdAt,
      sessions: [],
      legacyOpenedAt: '2026-12-20T12:00:00.000Z',
    })
    assert.equal(returnedLegacy.hasReturned, true)
    assert.equal(returnedLegacy.returnSource, 'legacy_open')
    assert.equal(returnedLegacy.returnVisits, 1)
    assert.equal(returnedLegacy.lastReturnAt, '2026-12-20T12:00:00.000Z')

    const immediateLegacy = analyzeCreatorCurriculumBehavior({
      createdAt,
      sessions: [],
      legacyOpenedAt: '2026-12-20T08:02:00.000Z',
    })
    assert.equal(immediateLegacy.hasReturned, false)
    assert.equal(immediateLegacy.returnSource, 'none')
  })
})

describe('formatting helpers', () => {
  it('formats dwell durations and return lags cleanly', () => {
    assert.equal(formatBehaviorDuration(0, 'vi'), '—')
    assert.equal(formatBehaviorDuration(42, 'vi'), '42s')
    assert.equal(formatBehaviorDuration(185, 'vi'), '3p 5s')
    assert.equal(formatBehaviorDuration(3660, 'vi'), '1g 1p')
    assert.equal(formatBehaviorDuration(185, 'en'), '3m 5s')
    assert.equal(curriculumBehaviorSectionLabel('whiteboard', 'vi'), 'Bảng trắng')
    assert.equal(curriculumBehaviorSectionLabel('whiteboard', 'en'), 'Whiteboard')
    assert.equal(
      formatReturnLag('2026-12-20T08:00:00.000Z', '2026-12-22T08:00:00.000Z', 'vi'),
      'sau tạo 2 ngày',
    )
  })
})
