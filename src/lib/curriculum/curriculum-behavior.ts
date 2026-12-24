import { isValidUuidString } from '@/lib/validate-uuid'

export type CurriculumBehaviorSurface = 'studio' | 'slides' | 'classic' | 'review' | 'worksheet'

export const CURRICULUM_BEHAVIOR_SURFACES: readonly CurriculumBehaviorSurface[] = [
  'studio',
  'slides',
  'classic',
  'review',
  'worksheet',
] as const

export type CurriculumBehaviorSectionGroup =
  | 'presentation'
  | 'tools'
  | 'content'
  | 'class_activity'

export type CurriculumBehaviorLocaleText = Record<'vi' | 'en' | 'zh' | 'ja' | 'ko', string>

export const CURRICULUM_BEHAVIOR_SECTIONS = [
  {
    key: 'slide_studio',
    group: 'presentation',
    labels: {
      vi: 'Trình chiếu Slide',
      en: 'Slide presentation',
      zh: '幻灯片放映',
      ja: 'スライド表示',
      ko: '슬라이드 발표',
    },
  },
  {
    key: 'lesson_switch',
    group: 'presentation',
    labels: {
      vi: 'Chuyển tiết học',
      en: 'Switch lesson',
      zh: '切换课时',
      ja: '授業の切替',
      ko: '차시 전환',
    },
  },
  {
    key: 'curriculum_panel',
    group: 'presentation',
    labels: {
      vi: 'Cột giáo trình (bản chữ)',
      en: 'Curriculum panel',
      zh: '教案栏',
      ja: '教材パネル',
      ko: '교육과정 패널',
    },
  },
  {
    key: 'visual_panel',
    group: 'presentation',
    labels: {
      vi: 'Visual / Hình minh họa',
      en: 'Visual / Illustrations',
      zh: '视觉 / 配图',
      ja: 'ビジュアル / 図解',
      ko: '비주얼 / 시각자료',
    },
  },
  {
    key: 'infographic',
    group: 'presentation',
    labels: {
      vi: 'Infographic bài / tiết',
      en: 'Lesson infographic',
      zh: '信息图',
      ja: 'インフォグラフィック',
      ko: '인포그래픽',
    },
  },
  {
    key: 'whiteboard',
    group: 'tools',
    labels: {
      vi: 'Bảng trắng',
      en: 'Whiteboard',
      zh: '白板',
      ja: 'ホワイトボード',
      ko: '화이트보드',
    },
  },
  {
    key: 'student_view',
    group: 'presentation',
    labels: {
      vi: 'Giao diện học sinh',
      en: 'Student view',
      zh: '学生界面',
      ja: '生徒画面',
      ko: '학생 화면',
    },
  },
  {
    key: 'tv_cast',
    group: 'presentation',
    labels: {
      vi: 'Đưa lên Tivi / Máy chiếu',
      en: 'Cast to TV / Projector',
      zh: '投屏到电视/投影',
      ja: 'テレビ/投影機へ共有',
      ko: 'TV/프로젝터 공유',
    },
  },
  {
    key: 'phone_remote',
    group: 'tools',
    labels: {
      vi: 'Điều khiển điện thoại',
      en: 'Phone remote',
      zh: '手机遥控',
      ja: 'スマホ操作',
      ko: '휴대폰 리모컨',
    },
  },
  {
    key: 'bilingual',
    group: 'tools',
    labels: {
      vi: 'Song ngữ Việt – Anh',
      en: 'Bilingual mode',
      zh: '双语模式',
      ja: 'バイリンガル',
      ko: '이중 언어',
    },
  },
  {
    key: 'slide_quiz',
    group: 'class_activity',
    labels: {
      vi: 'Quiz trên slide',
      en: 'Slide quiz',
      zh: '幻灯片测验',
      ja: 'スライドクイズ',
      ko: '슬라이드 퀴즈',
    },
  },
  {
    key: 'lesson_review_gate',
    group: 'content',
    labels: {
      vi: 'Duyệt giáo trình / Ví dụ',
      en: 'Review lesson examples',
      zh: '核对教案与例题',
      ja: '授業・例題の確認',
      ko: '수업·예제 검토',
    },
  },
  {
    key: 'slide_edit',
    group: 'content',
    labels: {
      vi: 'Sửa / Đề xuất sửa slide',
      en: 'Edit / Propose slide',
      zh: '编辑 / 建议修改幻灯片',
      ja: 'スライド編集・提案',
      ko: '슬라이드 편집·제안',
    },
  },
  {
    key: 'teaching_timer',
    group: 'tools',
    labels: {
      vi: 'Đồng hồ giảng dạy / Cát',
      en: 'Teaching / Sand timer',
      zh: '教学计时 / 沙漏',
      ja: '授業タイマー / 砂時計',
      ko: '수업 타이머 / 모래시계',
    },
  },
  {
    key: 'text_and_worksheet',
    group: 'content',
    labels: {
      vi: 'Bản chữ & Phiếu bài tập',
      en: 'Text & Worksheets',
      zh: '文字教案与练习',
      ja: '本文・ワークシート',
      ko: '본문 및 활동지',
    },
  },
  {
    key: 'curriculum_edit',
    group: 'content',
    labels: {
      vi: 'Sửa nội dung giáo trình',
      en: 'Edit curriculum text',
      zh: '编辑教案文本',
      ja: '教材本文を編集',
      ko: '교육과정 본문 편집',
    },
  },
  {
    key: 'exercise_list',
    group: 'content',
    labels: {
      vi: 'Danh sách bài tập',
      en: 'Exercise list',
      zh: '练习列表',
      ja: '問題一覧',
      ko: '연습 문제 목록',
    },
  },
  {
    key: 'worksheet_sgk',
    group: 'content',
    labels: {
      vi: 'Tạo phiếu từ ảnh SGK',
      en: 'Worksheet from textbook photo',
      zh: '教材拍照出题',
      ja: '教科書写真から問題作成',
      ko: '교과서 사진 활동지',
    },
  },
  {
    key: 'worksheet_step_by_step',
    group: 'content',
    labels: {
      vi: 'Tạo phiếu từng câu (AI)',
      en: 'Step-by-step AI worksheet',
      zh: '逐题生成练习',
      ja: '1問ずつ問題作成',
      ko: '문항별 AI 활동지',
    },
  },
  {
    key: 'worksheet_view',
    group: 'content',
    labels: {
      vi: 'Mở phiếu bài tập đã tạo',
      en: 'Open saved worksheet',
      zh: '打开已保存练习',
      ja: '保存済みワークシート',
      ko: '저장된 활동지 열기',
    },
  },
  {
    key: 'curriculum_export',
    group: 'content',
    labels: {
      vi: 'Sao chép / Tải giáo trình',
      en: 'Copy / Download curriculum',
      zh: '复制 / 下载教案',
      ja: '教材コピー / 保存',
      ko: '교육과정 복사 / 저장',
    },
  },
  {
    key: 'classroom_game',
    group: 'class_activity',
    labels: {
      vi: 'Trò chơi trên lớp',
      en: 'Classroom game',
      zh: '课堂互动游戏',
      ja: 'クラスゲーム',
      ko: '수업 게임',
    },
  },
  {
    key: 'interactive_review',
    group: 'class_activity',
    labels: {
      vi: 'Ôn tập tương tác (Lộ trình)',
      en: 'Interactive review path',
      zh: '互动复习路径',
      ja: 'インタラクティブ復習',
      ko: '인터랙티브 복습',
    },
  },
  {
    key: 'attach_class',
    group: 'class_activity',
    labels: {
      vi: 'Gắn giáo trình vào lớp',
      en: 'Attach to class',
      zh: '关联到班级',
      ja: 'クラスに割当',
      ko: '학급에 연결',
    },
  },
  {
    key: 'create_exam',
    group: 'class_activity',
    labels: {
      vi: 'Tạo / Xem bài thi',
      en: 'Create / View exam',
      zh: '创建 / 查看考试',
      ja: 'テスト作成・確認',
      ko: '시험 만들기·보기',
    },
  },
  {
    key: 'create_homework',
    group: 'class_activity',
    labels: {
      vi: 'Tạo / Xem bài tập về nhà',
      en: 'Create / View homework',
      zh: '创建 / 查看作业',
      ja: '宿題作成・確認',
      ko: '숙제 만들기·보기',
    },
  },
] as const satisfies ReadonlyArray<{
  key: string
  group: CurriculumBehaviorSectionGroup
  labels: CurriculumBehaviorLocaleText
}>

export type CurriculumBehaviorSectionKey = (typeof CURRICULUM_BEHAVIOR_SECTIONS)[number]['key']

const SECTION_MAP = new Map<string, (typeof CURRICULUM_BEHAVIOR_SECTIONS)[number]>(
  CURRICULUM_BEHAVIOR_SECTIONS.map((item) => [item.key, item]),
)
const SURFACE_SET = new Set<string>(CURRICULUM_BEHAVIOR_SURFACES)

export function isCurriculumBehaviorSectionKey(value: unknown): value is CurriculumBehaviorSectionKey {
  return typeof value === 'string' && SECTION_MAP.has(value)
}

export function isCurriculumBehaviorSurface(value: unknown): value is CurriculumBehaviorSurface {
  return typeof value === 'string' && SURFACE_SET.has(value)
}

export function curriculumBehaviorSectionMeta(key: string): {
  key: string
  group: CurriculumBehaviorSectionGroup
  labels: CurriculumBehaviorLocaleText
} {
  const found = SECTION_MAP.get(key)
  if (found) return found
  return {
    key,
    group: 'content',
    labels: { vi: key, en: key, zh: key, ja: key, ko: key },
  }
}

export function curriculumBehaviorSectionLabel(key: string, locale: string): string {
  const labels = curriculumBehaviorSectionMeta(key).labels
  const k = locale as keyof CurriculumBehaviorLocaleText
  return labels[k] || labels.vi
}

export function curriculumBehaviorGroupLabel(group: CurriculumBehaviorSectionGroup, locale: string): string {
  const map: Record<CurriculumBehaviorSectionGroup, CurriculumBehaviorLocaleText> = {
    presentation: {
      vi: 'Trình chiếu',
      en: 'Presentation',
      zh: '演示',
      ja: '発表',
      ko: '발표',
    },
    tools: {
      vi: 'Công cụ dạy',
      en: 'Teaching tools',
      zh: '教学工具',
      ja: '指導ツール',
      ko: '수업 도구',
    },
    content: {
      vi: 'Nội dung & Phiếu',
      en: 'Content & Worksheets',
      zh: '内容与练习',
      ja: '本文・プリント',
      ko: '내용 및 활동지',
    },
    class_activity: {
      vi: 'Hoạt động lớp',
      en: 'Class activities',
      zh: '课堂活动',
      ja: 'クラス活動',
      ko: '학급 활동',
    },
  }
  const labels = map[group]
  const k = locale as keyof CurriculumBehaviorLocaleText
  return labels[k] || labels.vi
}

export const MAX_HEARTBEAT_DELTA_SECONDS = 60
export const MAX_SESSION_ACTIVE_SECONDS = 86400

/**
 * Khoảng gộp phiên liên tiếp: tải lại trang hoặc tách cửa sổ trong <= 5 phút
 * được tính chung một lượt vào để không đếm ảo lượt quay lại.
 */
export const BEHAVIOR_VISIT_COALESCE_GAP_MS = 5 * 60 * 1000

/**
 * Nếu phiên mở bắt đầu sau thời điểm tạo >= 15 phút, ngay cả khi không có phiên lúc tạo,
 * vẫn tính giáo viên đã quay lại giáo trình đó.
 */
export const BEHAVIOR_RETURN_AFTER_CREATE_MS = 15 * 60 * 1000

export type ParsedCurriculumBehaviorPayload =
  | {
      type: 'start'
      sessionId: string
      curriculumId: string
      surface: CurriculumBehaviorSurface
      lessonNo: number | null
      initialSection: CurriculumBehaviorSectionKey | null
    }
  | {
      type: 'heartbeat' | 'end'
      sessionId: string
      curriculumId: string
      surface: CurriculumBehaviorSurface
      deltaSeconds: number
      lessonNo: number | null
    }
  | {
      type: 'section'
      sessionId: string | null
      curriculumId: string
      sectionKey: CurriculumBehaviorSectionKey
      lessonNo: number | null
    }

function parseLessonNo(raw: unknown): number | null {
  if (raw == null || raw === '') return null
  const n = Number(raw)
  if (!Number.isFinite(n)) return null
  const floored = Math.floor(n)
  if (floored < 1 || floored > 200) return null
  return floored
}

function clampDeltaSeconds(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(MAX_HEARTBEAT_DELTA_SECONDS, Math.round(n))
}

export function parseCurriculumBehaviorPayload(body: unknown): ParsedCurriculumBehaviorPayload | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  const rec = body as Record<string, unknown>
  const type = typeof rec.type === 'string' ? rec.type.trim() : ''
  const curriculumId = typeof rec.curriculumId === 'string' ? rec.curriculumId.trim() : ''
  if (!isValidUuidString(curriculumId)) return null

  const lessonNo = parseLessonNo(rec.lessonNo)

  if (type === 'start') {
    const sessionId = typeof rec.sessionId === 'string' ? rec.sessionId.trim() : ''
    if (!isValidUuidString(sessionId)) return null
    const surface = isCurriculumBehaviorSurface(rec.surface) ? rec.surface : 'studio'
    const initialSection = isCurriculumBehaviorSectionKey(rec.initialSection) ? rec.initialSection : null
    return { type: 'start', sessionId, curriculumId, surface, lessonNo, initialSection }
  }

  if (type === 'heartbeat' || type === 'end') {
    const sessionId = typeof rec.sessionId === 'string' ? rec.sessionId.trim() : ''
    if (!isValidUuidString(sessionId)) return null
    const surface = isCurriculumBehaviorSurface(rec.surface) ? rec.surface : 'studio'
    const deltaSeconds = clampDeltaSeconds(rec.deltaSeconds)
    return { type, sessionId, curriculumId, surface, deltaSeconds, lessonNo }
  }

  if (type === 'section') {
    if (!isCurriculumBehaviorSectionKey(rec.sectionKey)) return null
    const rawSessionId = typeof rec.sessionId === 'string' ? rec.sessionId.trim() : ''
    const sessionId = rawSessionId && isValidUuidString(rawSessionId) ? rawSessionId : null
    return { type: 'section', sessionId, curriculumId, sectionKey: rec.sectionKey, lessonNo }
  }

  return null
}

export type BehaviorSessionSample = {
  startedAt: string
  lastActiveAt: string
  activeSeconds: number
  lessonNos?: number[]
}

export type AnalyzedCreatorBehavior = {
  /** Giáo viên tạo có quay lại giáo trình này không (bao gồm cả tín hiệu cũ nếu chưa có phiên mới). */
  hasReturned: boolean
  /** Nguồn xác định quay lại: 'tracked' = có phiên theo dõi thật; 'legacy_open' = chỉ có opened_at cũ; 'none'. */
  returnSource: 'tracked' | 'legacy_open' | 'none'
  /** Tổng số lượt vào (đã gộp các lần tải lại trong 5 phút). */
  totalVisits: number
  /** Số lần quay lại thực tế sau lần đầu tạo. */
  returnVisits: number
  /** Tổng thời gian lưu lại (giây) trên mọi lượt. */
  totalDwellSeconds: number
  /** Thời gian lưu lại (giây) ở lần đầu ngay sau khi tạo. */
  initialDwellSeconds: number
  /** Thời gian lưu lại (giây) ở các lần quay lại sau đó. */
  returnDwellSeconds: number
  /** Thời điểm bắt đầu phiên đầu tiên ghi nhận được. */
  firstVisitAt: string | null
  /** Thời điểm bắt đầu lần quay lại gần nhất (hoặc opened_at cũ nếu legacy). */
  lastReturnAt: string | null
  /** Thời điểm hoạt động gần nhất. */
  lastActivityAt: string | null
  /** Các tiết học giáo viên đã mở trong giáo trình. */
  lessonsOpened: number[]
}

function toMs(iso: string | null | undefined): number {
  if (!iso) return Number.NaN
  return Date.parse(iso)
}

/**
 * Phân tích hành vi quay lại & thời gian lưu lại của giáo viên tạo giáo trình.
 * - Gộp các phiên liên tiếp có khoảng cách <= 5 phút (reload / tách cửa sổ) thành 1 lượt vào.
 * - Lượt vào là "Quay lại" nếu: là lượt thứ 2 trở đi, HOẶC bắt đầu >= 15 phút sau thời điểm tạo giáo trình.
 * - Nếu chưa có phiên theo dõi (giáo trình cũ trước khi bật đo), fallback sang `legacyOpenedAt >= createdAt + 15p`.
 */
export function analyzeCreatorCurriculumBehavior(input: {
  createdAt: string
  sessions: BehaviorSessionSample[]
  legacyOpenedAt?: string | null
}): AnalyzedCreatorBehavior {
  const createdMs = toMs(input.createdAt)
  const validSessions = input.sessions
    .map((s) => {
      const startMs = toMs(s.startedAt)
      const rawLastMs = toMs(s.lastActiveAt)
      const lastMs = Number.isFinite(rawLastMs) && rawLastMs >= startMs ? rawLastMs : startMs
      const secs = Number.isFinite(s.activeSeconds) && s.activeSeconds > 0 ? Math.round(s.activeSeconds) : 0
      const lessons = Array.isArray(s.lessonNos)
        ? s.lessonNos.filter((n) => Number.isFinite(n) && n >= 1 && n <= 200).map((n) => Math.floor(n))
        : []
      return { startMs, lastMs, startedAt: s.startedAt, lastActiveAt: s.lastActiveAt, secs, lessons }
    })
    .filter((s) => Number.isFinite(s.startMs))
    .sort((a, b) => a.startMs - b.startMs)

  if (validSessions.length === 0) {
    const legacyMs = toMs(input.legacyOpenedAt)
    const isLegacyReturn =
      Number.isFinite(createdMs) &&
      Number.isFinite(legacyMs) &&
      legacyMs - createdMs >= BEHAVIOR_RETURN_AFTER_CREATE_MS
    return {
      hasReturned: isLegacyReturn,
      returnSource: isLegacyReturn ? 'legacy_open' : 'none',
      totalVisits: 0,
      returnVisits: isLegacyReturn ? 1 : 0,
      totalDwellSeconds: 0,
      initialDwellSeconds: 0,
      returnDwellSeconds: 0,
      firstVisitAt: null,
      lastReturnAt: isLegacyReturn ? input.legacyOpenedAt ?? null : null,
      lastActivityAt: isLegacyReturn ? input.legacyOpenedAt ?? null : null,
      lessonsOpened: [],
    }
  }

  type CoalescedVisit = {
    startMs: number
    lastMs: number
    startedAt: string
    lastActiveAt: string
    dwellSeconds: number
  }

  const visits: CoalescedVisit[] = []
  const lessonSet = new Set<number>()

  for (const s of validSessions) {
    for (const l of s.lessons) lessonSet.add(l)
    const prev = visits[visits.length - 1]
    if (prev && s.startMs - prev.lastMs <= BEHAVIOR_VISIT_COALESCE_GAP_MS) {
      if (s.lastMs > prev.lastMs) {
        prev.lastMs = s.lastMs
        prev.lastActiveAt = s.lastActiveAt
      }
      prev.dwellSeconds += s.secs
    } else {
      visits.push({
        startMs: s.startMs,
        lastMs: s.lastMs,
        startedAt: s.startedAt,
        lastActiveAt: s.lastActiveAt,
        dwellSeconds: s.secs,
      })
    }
  }

  let returnVisits = 0
  let initialDwellSeconds = 0
  let returnDwellSeconds = 0
  let lastReturnAt: string | null = null

  for (let i = 0; i < visits.length; i += 1) {
    const v = visits[i]
    const startedLongAfterCreate =
      Number.isFinite(createdMs) && v.startMs - createdMs >= BEHAVIOR_RETURN_AFTER_CREATE_MS
    const isReturn = i > 0 || startedLongAfterCreate
    if (isReturn) {
      returnVisits += 1
      returnDwellSeconds += v.dwellSeconds
      lastReturnAt = v.startedAt
    } else {
      initialDwellSeconds += v.dwellSeconds
    }
  }

  const totalDwellSeconds = initialDwellSeconds + returnDwellSeconds
  const firstVisitAt = visits[0]?.startedAt ?? null
  const lastActivityAt = visits[visits.length - 1]?.lastActiveAt ?? null
  const lessonsOpened = Array.from(lessonSet).sort((a, b) => a - b)

  return {
    hasReturned: returnVisits > 0,
    returnSource: returnVisits > 0 ? 'tracked' : 'none',
    totalVisits: visits.length,
    returnVisits,
    totalDwellSeconds,
    initialDwellSeconds,
    returnDwellSeconds,
    firstVisitAt,
    lastReturnAt,
    lastActivityAt,
    lessonsOpened,
  }
}

export function formatBehaviorDuration(seconds: number, locale: string): string {
  const s = Math.max(0, Math.round(Number(seconds) || 0))
  if (s <= 0) return '—'
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (locale === 'en') {
    if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`
    if (m > 0) return rem > 0 ? `${m}m ${rem}s` : `${m}m`
    return `${rem}s`
  }
  if (locale === 'zh') {
    if (h > 0) return m > 0 ? `${h}小时${m}分` : `${h}小时`
    if (m > 0) return rem > 0 ? `${m}分${rem}秒` : `${m}分`
    return `${rem}秒`
  }
  if (locale === 'ja') {
    if (h > 0) return m > 0 ? `${h}時間${m}分` : `${h}時間`
    if (m > 0) return rem > 0 ? `${m}分${rem}秒` : `${m}分`
    return `${rem}秒`
  }
  if (locale === 'ko') {
    if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`
    if (m > 0) return rem > 0 ? `${m}분 ${rem}초` : `${m}분`
    return `${rem}초`
  }
  if (h > 0) return m > 0 ? `${h}g ${m}p` : `${h}g`
  if (m > 0) return rem > 0 ? `${m}p ${rem}s` : `${m}p`
  return `${rem}s`
}

export function formatReturnLag(createdAtIso: string, returnAtIso: string | null, locale: string): string {
  if (!returnAtIso) return ''
  const diffMs = Date.parse(returnAtIso) - Date.parse(createdAtIso)
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return ''
  const mins = Math.round(diffMs / 60_000)
  if (mins < 60) {
    if (locale === 'en') return `+${mins}m after create`
    if (locale === 'zh') return `创建后 +${mins}分`
    if (locale === 'ja') return `作成から +${mins}分`
    if (locale === 'ko') return `생성 후 +${mins}분`
    return `sau tạo ${mins} phút`
  }
  const hours = Math.round(mins / 60)
  if (hours < 48) {
    if (locale === 'en') return `+${hours}h after create`
    if (locale === 'zh') return `创建后 +${hours}小时`
    if (locale === 'ja') return `作成から +${hours}時間`
    if (locale === 'ko') return `생성 후 +${hours}시간`
    return `sau tạo ${hours} giờ`
  }
  const days = Math.round(hours / 24)
  if (locale === 'en') return `+${days}d after create`
  if (locale === 'zh') return `创建后 +${days}天`
  if (locale === 'ja') return `作成から +${days}日`
  if (locale === 'ko') return `생성 후 +${days}일`
  return `sau tạo ${days} ngày`
}
