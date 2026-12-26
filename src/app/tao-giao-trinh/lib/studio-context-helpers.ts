import { equivalentGradeLevelIds } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { equivalentSubjectIds } from '@/lib/lop/class-subject'
import type {
  StudioClassOption,
  StudioCurriculumOption,
} from '@/lib/db/teaching-studio-pg'

export type StudioPickerStep = 'class' | 'subject' | 'curriculum' | 'lesson'

export type GroupedStudioClass = {
  classId: string
  className: string
  schoolName: string
  gradeLevelId: string
  studentCount: number
  joinCode: string
  subjects: StudioClassOption[]
}

export type StudioHubAction =
  | { kind: 'create-class' }
  | { kind: 'classes-list' }
  | { kind: 'library' }
  | { kind: 'create-curriculum'; classOption?: StudioClassOption | null }
  | { kind: 'create-exam'; classOption?: StudioClassOption | null }
  | { kind: 'create-homework'; classOption?: StudioClassOption | null }
  | { kind: 'class-students'; classId: string; className: string; subjectId?: string; subjectLabel?: string }
  | { kind: 'class-subject-hub'; classOption: StudioClassOption }
  | { kind: 'class-review'; classOption: StudioClassOption }
  | { kind: 'class-exams'; classOption: StudioClassOption }
  | { kind: 'class-homework'; classOption: StudioClassOption }
  | { kind: 'class-games'; classOption: StudioClassOption }
  | { kind: 'class-grades'; classOption: StudioClassOption }

export function studioCurriculumMatchesClass(
  curr: Pick<StudioCurriculumOption, 'subjectId' | 'gradeLevelId'>,
  cls: Pick<StudioClassOption, 'subjectId' | 'gradeLevelId'>
): boolean {
  const subjIds = equivalentSubjectIds(cls.subjectId)
  const gradeIds = equivalentGradeLevelIds(cls.gradeLevelId)
  const subjMatch = subjIds.length > 0 && subjIds.includes(curr.subjectId)
  const gradeMatch = gradeIds.length > 0 && gradeIds.includes(curr.gradeLevelId)
  return subjMatch && gradeMatch
}

/** Gom các bản ghi (lớp + môn) theo từng lớp để bước 1 chỉ hiện mỗi lớp 1 dòng gọn gàng. */
export function groupStudioClasses(classes: readonly StudioClassOption[]): GroupedStudioClass[] {
  const map = new Map<string, GroupedStudioClass>()
  for (const row of classes) {
    const existing = map.get(row.classId)
    if (existing) {
      if (!existing.subjects.some((s) => s.key === row.key)) {
        existing.subjects.push(row)
      }
      if (!existing.gradeLevelId && row.gradeLevelId) existing.gradeLevelId = row.gradeLevelId
      if (!existing.schoolName && row.schoolName) existing.schoolName = row.schoolName
      if (!existing.joinCode && row.joinCode) existing.joinCode = row.joinCode
      if (typeof row.studentCount === 'number' && row.studentCount > existing.studentCount) {
        existing.studentCount = row.studentCount
      }
    } else {
      map.set(row.classId, {
        classId: row.classId,
        className: row.className,
        schoolName: row.schoolName,
        gradeLevelId: row.gradeLevelId,
        studentCount: typeof row.studentCount === 'number' ? row.studentCount : 0,
        joinCode: row.joinCode ?? '',
        subjects: [row],
      })
    }
  }
  return Array.from(map.values())
}

/**
 * Khi chọn 1 lớp:
 * - Nếu lớp đó chỉ dạy 1 môn -> bỏ qua bước Chọn môn, vào thẳng bước Chọn giáo trình.
 * - Nếu dạy >= 2 môn -> sang bước Chọn môn.
 */
export function resolveStepAfterPickingClass(group: GroupedStudioClass): {
  nextStep: 'subject' | 'curriculum'
  autoSelectedSubject: StudioClassOption | null
} {
  if (group.subjects.length === 1) {
    return { nextStep: 'curriculum', autoSelectedSubject: group.subjects[0] }
  }
  return { nextStep: 'subject', autoSelectedSubject: null }
}

/**
 * Khi chọn 1 giáo trình:
 * - Nếu giáo trình chỉ có 1 tiết -> áp dụng ngay Tiết 1 và đóng bảng chọn.
 * - Nếu có >= 2 tiết -> sang bước Chọn tiết.
 */
export function resolveStepAfterPickingCurriculum(curr: Pick<StudioCurriculumOption, 'numLessons'>): {
  shouldOpenLessonStep: boolean
  defaultLessonNo: number
} {
  const n = Number(curr.numLessons)
  if (Number.isFinite(n) && n > 1) {
    return { shouldOpenLessonStep: true, defaultLessonNo: 1 }
  }
  return { shouldOpenLessonStep: false, defaultLessonNo: 1 }
}

/**
 * Quyết định bước mở đầu tiên của bảng chọn ngữ cảnh Studio:
 * - Nếu giáo viên chưa tạo lớp nhưng đã có giáo trình -> mở thẳng danh sách giáo trình để không gặp màn trống.
 * - Ngược lại -> mở bước chọn lớp.
 */
export function resolveInitialStudioPickerStep(params: {
  classCount: number
  curriculumCount: number
}): StudioPickerStep {
  if (params.classCount === 0 && params.curriculumCount > 0) {
    return 'curriculum'
  }
  return 'class'
}

export type ToolbarScrollHintState = {
  dismissed: boolean
  views: number
}

export const TOOLBAR_SCROLL_HINT_MAX_AUTO_VIEWS = 4

/**
 * Quyết định có hiện dải hướng dẫn vuốt/kéo ngang thanh công cụ cho giáo viên không:
 * - Đã bấm "Đã hiểu" -> ẩn vĩnh viễn.
 * - Chưa bấm -> nhắc nhẹ tối đa 4 lần mở để giáo viên chắc chắn nhận ra.
 */
export function shouldShowToolbarScrollHint(state: ToolbarScrollHintState): boolean {
  if (state.dismissed) return false
  return state.views <= TOOLBAR_SCROLL_HINT_MAX_AUTO_VIEWS
}
