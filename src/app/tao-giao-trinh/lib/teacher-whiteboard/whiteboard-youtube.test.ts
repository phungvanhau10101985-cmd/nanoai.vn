import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildYoutubeEmbedUrl,
  formatYoutubeTimestamp,
  isValidYoutubeVideoId,
  parseYoutubeInput,
  parseYoutubeTimestampSeconds,
} from './whiteboard-youtube'
import { hitTestTop, sanitizeWhiteboardObject, scaleObject, translateObject } from './model'

test('parseYoutubeInput hỗ trợ watch, youtu.be, shorts, live, iframe và mốc thời gian ?t=', () => {
  assert.deepEqual(
    parseYoutubeInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s'),
    { videoId: 'dQw4w9WgXcQ', startSeconds: 90 },
  )
  assert.deepEqual(
    parseYoutubeInput('https://youtu.be/abcDEF_12-3?t=45'),
    { videoId: 'abcDEF_12-3', startSeconds: 45 },
  )
  assert.deepEqual(
    parseYoutubeInput('https://www.youtube.com/shorts/9bZkp7q19f0'),
    { videoId: '9bZkp7q19f0' },
  )
  assert.deepEqual(
    parseYoutubeInput('https://m.youtube.com/live/jfKfPfyJRdk?feature=share'),
    { videoId: 'jfKfPfyJRdk' },
  )
  assert.deepEqual(
    parseYoutubeInput('<iframe width="560" height="315" src="https://www.youtube.com/embed/aqz-KE-bpKQ?start=12"></iframe>'),
    { videoId: 'aqz-KE-bpKQ', startSeconds: 12 },
  )
  assert.deepEqual(parseYoutubeInput('dQw4w9WgXcQ'), { videoId: 'dQw4w9WgXcQ' })
  assert.equal(parseYoutubeInput('https://example.com/video'), null)
  assert.equal(isValidYoutubeVideoId('short'), false)
})

test('parseYoutubeTimestampSeconds, formatYoutubeTimestamp và buildYoutubeEmbedUrl chuẩn iOS playsinline', () => {
  assert.equal(parseYoutubeTimestampSeconds('02:15'), 135)
  assert.equal(parseYoutubeTimestampSeconds('1:02:05'), 3725)
  assert.equal(formatYoutubeTimestamp(135), '2:15')
  assert.equal(formatYoutubeTimestamp(3725), '1:02:05')

  const embed = new URL(buildYoutubeEmbedUrl('dQw4w9WgXcQ', 135))
  assert.equal(embed.pathname, '/embed/dQw4w9WgXcQ')
  assert.equal(embed.searchParams.get('playsinline'), '1')
  assert.equal(embed.searchParams.get('rel'), '0')
  assert.equal(embed.searchParams.get('start'), '135')
})

test('WhiteboardYoutube đồng bộ wire, dịch chuyển, thu phóng 16:9 và nằm dưới nét bút khi hitTestTop', () => {
  const sanitized = sanitizeWhiteboardObject({
    kind: 'youtube',
    id: 'yt-1',
    videoId: 'dQw4w9WgXcQ',
    startSeconds: 95,
    x: 100,
    y: 50,
    w: 480,
    h: 270,
  })
  assert.ok(sanitized && sanitized.kind === 'youtube')
  assert.equal(sanitized.videoId, 'dQw4w9WgXcQ')
  assert.equal(sanitized.startSeconds, 95)

  assert.equal(
    sanitizeWhiteboardObject({ kind: 'youtube', id: 'bad', videoId: 'invalid!!', x: 0, y: 0, w: 400, h: 225 }),
    null,
  )

  const moved = translateObject(sanitized, 20, -10)
  assert.ok(moved.kind === 'youtube')
  assert.equal(moved.x, 120)
  assert.equal(moved.y, 40)

  const scaled = scaleObject(sanitized, { x: 100, y: 50 }, 1.25)
  assert.ok(scaled.kind === 'youtube')
  assert.equal(scaled.w, 600)
  assert.equal(scaled.h, Math.round((600 * 9) / 16))

  const strokeOverVideo = {
    kind: 'stroke' as const,
    id: 'ink-1',
    tool: 'pen' as const,
    color: '#ef4444',
    size: 3,
    points: [
      { x: 150, y: 100 },
      { x: 250, y: 100 },
    ],
  }
  const hitStroke = hitTestTop([sanitized, strokeOverVideo], { x: 200, y: 100 }, 6)
  assert.equal(hitStroke?.id, 'ink-1')
  const hitVideo = hitTestTop([sanitized, strokeOverVideo], { x: 200, y: 200 }, 6)
  assert.equal(hitVideo?.id, 'yt-1')
})
