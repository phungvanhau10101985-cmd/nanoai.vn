import type { ReactNode } from 'react'
import { BrowserBackTextButton } from '@/components/navigation/browser-back-control'
import { ClassNameTag } from './class-name-tag'
import { redirect } from 'next/navigation'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { getServerDictionary } from '@/lib/i18n/server'
import { loadStudentSubjectInbox } from '@/lib/lop/class-subject-item-opens'
import type { ClassDetailPayload } from '@/lib/lop/load-class-detail-payload'
import { SUBJECTS } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import { listTaughtLessonsPg } from '@/lib/db/class-taught-lessons-pg'
import { listClassReviewPathStatusPg } from '@/lib/db/learning-path-pg'
import {
  fetchClassAllSubjectsLearningAggregatePg,
  fetchClassTaughtLessonsForTodoPg,
  listClassLessonReportSummaryMapPg,
} from '@/lib/db/learning-report-pg'
import { fetchStudentSubjectReviewToolsSummaryPg } from '@/lib/db/learning-review-tools-pg'
import { fetchActiveLiveGameForClassPg, type ActiveLiveGameBrief } from '@/lib/db/live-game-pg'
import {
  buildStudentClassTodoItems,
  buildTeacherClassTodoItems,
} from '@/lib/lop/class-todo-items'
import {
  ClassAllSubjectsScopeBanner,
  SubjectWorkspaceBanner,
  type SubjectSwitchOption,
} from '@/components/lop/class-scope-banner'
import { ClassTodoCard } from '@/components/lop/class-todo-card'
import {
  ClassAllSubjectsLearningSummaryCard,
  StudentClassReviewBannerCard,
  TeacherClassMasteryOverviewCard,
  type AllSubjectsSummaryRow,
  type StudentOverviewLessonItem,
  type TeacherOverviewLessonItem,
} from '@/components/lop/class-learning-overview-card'
import { ClassTuitionPanel } from './class-tuition-panel'
import type { RosterLearningSummaryPayload } from './class-roster-section'
import LopDetailClient from './lop-detail-client'
import { AnswerCardSchemaError, ensureClassAnswerCardsPg, type AnswerCardStudent } from '@/lib/db/answer-card-pg'

export type LopDetailPageMode =
  | 'hub'
  | 'exams-index'
  | 'exam-session'
  | 'roster'
  | 'gradebook'
  | 'student-worksheets'

export function classSubjectScopeFromSearch(sp: { subject?: string; teacher?: string } | undefined) {
  const subjectId = String(sp?.subject ?? '').trim().slice(0, 40)
  const teacherId = String(sp?.teacher ?? '').trim()
  if (!subjectId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(teacherId)) {
    return null
  }
  return { subjectId, teacherId }
}

function resolveSubjectDisplayLabel(
  subjectId: string,
  subjectLabel: string | null | undefined,
  locale: string
): string {
  const custom = String(subjectLabel ?? '').trim()
  if (custom) return custom
  const found = SUBJECTS.find((s) => s.id === subjectId)
  if (!found) return subjectId
  return locale === 'vi' ? found.labelVi : found.labelEn
}

export async function LopClassDetailView({
  payload,
  currentHref,
  pageMode,
  focusSessionId,
  focusSubject = null,
}: {
  payload: ClassDetailPayload
  currentHref: string
  pageMode: LopDetailPageMode
  focusSessionId?: string
  focusSubject?: { subjectId: string; teacherId: string } | null
}) {
  const { locale, t } = getServerDictionary()
  const {
    cls,
    isTeacher,
    isOwner,
    viewerUserId,
    viewerTeacherPublicName,
    viewerTeacherGivenName,
    viewerTeacherGender,
    classSubjects,
    members,
    studentEntryPath,
    initialExamAttempts,
    initialExamSessions,
    schoolName,
    subjectNames,
    tuition,
  } = payload

  const tuitionLocked =
    !isTeacher && Boolean(tuition?.students.some((student) => student.userId === viewerUserId && student.locked))

  if (tuitionLocked && tuition) {
    return (
      <div className="app-shell min-h-screen">
        <CreationToolPageShell currentHref={currentHref}>
          <div className="mx-auto w-full max-w-2xl pb-8 lg:max-w-3xl lg:pb-10">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <BrowserBackTextButton
                fallbackHref="/lop"
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
              >
                ← {t.creationSidebar.back}
              </BrowserBackTextButton>
              <ClassNameTag name={cls.name} school={schoolName} />
            </div>
            <h1 className="mb-4 text-xl font-semibold text-foreground">{cls.name}</h1>
            <ClassTuitionPanel classId={cls.id} view={tuition} isOwner={false} pageMode="hub" t={t.classes} />
          </div>
        </CreationToolPageShell>
      </div>
    )
  }

  if (isTeacher && focusSubject && focusSubject.teacherId !== viewerUserId) {
    redirect(`/lop/${cls.id}`)
  }

  let answerCards: AnswerCardStudent[] = []
  if (pageMode === 'roster') {
    try {
      const all = (await ensureClassAnswerCardsPg(cls.id)) ?? []
      answerCards = isTeacher ? all : all.filter((card) => card.userId === viewerUserId)
    } catch (error) {
      if (!(error instanceof AnswerCardSchemaError)) console.error('[hoc-sinh answer cards]', error)
    }
  }

  const subjectInbox =
    !isTeacher &&
    focusSubject &&
    (pageMode === 'hub' || pageMode === 'exams-index' || pageMode === 'student-worksheets')
      ? await loadStudentSubjectInbox({
          userId: viewerUserId,
          classId: cls.id,
          teacherId: focusSubject.teacherId,
          subjectId: focusSubject.subjectId,
        })
      : null

  // Xây đúng thẻ ôn tập theo ngữ cảnh:
  // 1) TRONG 1 MÔN (`focusSubject != null`, hub): chỉ hiện các tiết ôn của đúng môn đó.
  // 2) NGOÀI LỚP (`focusSubject == null`, hub): tổng hợp học lực ôn tập theo TẤT CẢ các môn.
  // 3) TRANG HỌC SINH (`pageMode === 'roster'`, `!focusSubject`, giáo viên): học lực từng HS trên mọi môn.
  let learningOverviewSlot: ReactNode = null

  const allTeacherIds = new Set<string>(classSubjects.map((s) => s.teacherId))
  const classStudents = members.filter((m) => m.kind === 'student' && !allTeacherIds.has(m.userId))
  const subjectLabelByKey: Record<string, string> = {}
  for (const sub of classSubjects) {
    subjectLabelByKey[`${sub.subjectId}:${sub.teacherId}`] = resolveSubjectDisplayLabel(
      sub.subjectId,
      sub.subjectLabel,
      locale
    )
  }

  const accessibleSwitchOptions: SubjectSwitchOption[] = classSubjects
    .filter((sub) => !isTeacher || sub.teacherId === viewerUserId)
    .map((sub) => ({
      subjectId: sub.subjectId,
      teacherId: sub.teacherId,
      label: subjectLabelByKey[`${sub.subjectId}:${sub.teacherId}`] || sub.subjectId,
      teacherName: sub.teacherDisplayName?.trim() || t.classes.memberRoleTeacher,
      href: `/lop/${cls.id}?subject=${encodeURIComponent(sub.subjectId)}&teacher=${encodeURIComponent(sub.teacherId)}`,
      active: Boolean(
        focusSubject &&
          sub.subjectId === focusSubject.subjectId &&
          sub.teacherId === focusSubject.teacherId
      ),
    }))

  let topScopeBannerNode: ReactNode = null
  if (pageMode === 'hub') {
    if (focusSubject) {
      const matched = classSubjects.find(
        (s) => s.subjectId === focusSubject.subjectId && s.teacherId === focusSubject.teacherId
      )
      topScopeBannerNode = (
        <SubjectWorkspaceBanner
          classId={cls.id}
          className={cls.name}
          schoolName={schoolName}
          subjectId={focusSubject.subjectId}
          subjectLabel={
            subjectLabelByKey[`${focusSubject.subjectId}:${focusSubject.teacherId}`] ||
            focusSubject.subjectId
          }
          teacherName={matched?.teacherDisplayName?.trim() || t.classes.memberRoleTeacher}
          isTeacher={isTeacher}
          switchOptions={accessibleSwitchOptions}
        />
      )
    } else {
      topScopeBannerNode = (
        <ClassAllSubjectsScopeBanner
          isTeacher={isTeacher}
          subjectCount={classSubjects.length}
        />
      )
    }
  }

  let activeLiveGame: ActiveLiveGameBrief | null = null
  let todoCardNode: ReactNode = null
  // Việc cần làm của môn nào chỉ hiển thị KHI ĐÃ VÀO ĐÚNG MÔN ĐÓ (ngoài lớp chỉ xem tổng quan chung)
  if (pageMode === 'hub' && focusSubject) {
    const [todoLessons, studentRemTools, liveGame] = await Promise.all([
      fetchClassTaughtLessonsForTodoPg({
        classId: cls.id,
        viewerUserId,
        isTeacher,
        studentUserIds: classStudents.map((s) => s.userId),
        totalStudents: classStudents.length,
        focusSubject,
      }),
      !isTeacher
        ? fetchStudentSubjectReviewToolsSummaryPg({
            classId: cls.id,
            teacherId: focusSubject.teacherId,
            subjectId: focusSubject.subjectId,
            userId: viewerUserId,
          })
        : Promise.resolve(null),
      fetchActiveLiveGameForClassPg(cls.id, focusSubject.teacherId),
    ])
    activeLiveGame = liveGame
    const baseTodoItems = isTeacher
      ? buildTeacherClassTodoItems({
          classId: cls.id,
          teacherId: viewerUserId,
          focusSubject,
          examSessions: initialExamSessions,
          examAttempts: initialExamAttempts,
          taughtLessons: todoLessons,
          subjectLabelByKey,
        })
      : buildStudentClassTodoItems({
          classId: cls.id,
          viewerUserId,
          focusSubject,
          examSessions: initialExamSessions,
          examAttempts: initialExamAttempts,
          taughtLessons: todoLessons,
          subjectLabelByKey,
        })
    const remedialTodoItems =
      !isTeacher && studentRemTools
        ? studentRemTools.remedialItems.map((rem) => ({
            id: `rem:${rem.id}`,
            kind: 'review' as const,
            subjectId: focusSubject.subjectId,
            subjectLabel:
              subjectLabelByKey[`${focusSubject.subjectId}:${focusSubject.teacherId}`] ??
              focusSubject.subjectId,
            title: rem.title,
            subtitle: `Bài luyện bổ trợ riêng thầy cô gửi (${rem.stepCount} câu)`,
            ctaLabel: 'Luyện ngay',
            href: `/lop/${cls.id}/on-bai/luyen-them/${encodeURIComponent(rem.id)}?subject=${encodeURIComponent(focusSubject.subjectId)}&teacher=${encodeURIComponent(focusSubject.teacherId)}`,
            priority: 0,
          }))
        : []
    const todoItems = [...remedialTodoItems, ...baseTodoItems]
    if (todoItems.length > 0) {
      const scopeLabel =
        subjectLabelByKey[`${focusSubject.subjectId}:${focusSubject.teacherId}`] ?? null
      todoCardNode = (
        <ClassTodoCard
          isTeacher={isTeacher}
          scopeLabel={scopeLabel}
          showSubjectTag={false}
          items={todoItems}
        />
      )
    }
  }

  let summaryCardNode: ReactNode = null
  let rosterLearningSummary: RosterLearningSummaryPayload | null = null

  if (pageMode === 'hub' && focusSubject) {
    const matchedSubj = classSubjects.find(
      (s) => s.subjectId === focusSubject.subjectId && s.teacherId === focusSubject.teacherId
    )
    const subjectLabel = resolveSubjectDisplayLabel(
      focusSubject.subjectId,
      matchedSubj?.subjectLabel,
      locale
    )
    const taughtLessons = await listTaughtLessonsPg({
      classId: cls.id,
      teacherId: focusSubject.teacherId,
      subjectId: focusSubject.subjectId,
    })
    if (taughtLessons.length > 0) {
      const allReviewsHref = `/lop/${cls.id}/on-bai?subject=${encodeURIComponent(focusSubject.subjectId)}&teacher=${encodeURIComponent(focusSubject.teacherId)}`
      const lessonKeys = taughtLessons.map((l) => ({
        curriculumId: l.curriculumId,
        lessonNo: l.lessonNo,
      }))

      if (isTeacher) {
        const [pathMap, summaryMap] = await Promise.all([
          listClassReviewPathStatusPg({
            classId: cls.id,
            teacherId: focusSubject.teacherId,
            subjectId: focusSubject.subjectId,
            viewerUserId,
            lessons: lessonKeys,
          }),
          listClassLessonReportSummaryMapPg({
            classId: cls.id,
            teacherId: focusSubject.teacherId,
            subjectId: focusSubject.subjectId,
            studentUserIds: classStudents.map((s) => s.userId),
            totalStudents: classStudents.length,
            lessons: lessonKeys,
          }),
        ])
        const teacherItems: TeacherOverviewLessonItem[] = taughtLessons.map((l) => {
          const k = `${l.curriculumId}:${l.lessonNo}`
          const p = pathMap[k]
          const s = summaryMap[k]
          const name = l.title || l.topic
          return {
            key: k,
            label: `${t.classes.classReviewLesson.replace('{n}', String(l.lessonNo))}${name ? ` · ${name}` : ''}`,
            reportHref: `/lop/${cls.id}/on-bai/bao-cao?subject=${encodeURIComponent(focusSubject.subjectId)}&teacher=${encodeURIComponent(focusSubject.teacherId)}&curriculum=${encodeURIComponent(l.curriculumId)}&lesson=${l.lessonNo}`,
            editHref: `/giao-trinh/lo-trinh?curriculum=${encodeURIComponent(l.curriculumId)}&lesson=${l.lessonNo}&classId=${encodeURIComponent(cls.id)}&subject=${encodeURIComponent(focusSubject.subjectId)}&teacher=${encodeURIComponent(focusSubject.teacherId)}`,
            hasPublishedPath: Boolean(p?.hasPublishedPath),
            totalStudents: s?.totalStudents ?? classStudents.length,
            completedCount: s?.completedCount ?? 0,
            masteredCount: s?.masteredCount ?? 0,
            needsSupportCount: s?.needsSupportCount ?? 0,
            inProgressCount: s?.inProgressCount ?? 0,
            notStartedCount: s?.notStartedCount ?? classStudents.length,
          }
        })
        summaryCardNode = (
          <TeacherClassMasteryOverviewCard
            subjectLabel={subjectLabel}
            items={teacherItems}
            allReviewsHref={allReviewsHref}
          />
        )
      } else {
        const pathMap = await listClassReviewPathStatusPg({
          classId: cls.id,
          teacherId: focusSubject.teacherId,
          subjectId: focusSubject.subjectId,
          viewerUserId,
          lessons: lessonKeys,
        })
        const studentItems: StudentOverviewLessonItem[] = taughtLessons.map((l) => {
          const k = `${l.curriculumId}:${l.lessonNo}`
          const p = pathMap[k]
          const name = l.title || l.topic
          return {
            key: k,
            label: `${t.classes.classReviewLesson.replace('{n}', String(l.lessonNo))}${name ? ` · ${name}` : ''}`,
            playHref: `/lop/${cls.id}/on-bai/hoc?subject=${encodeURIComponent(focusSubject.subjectId)}&teacher=${encodeURIComponent(focusSubject.teacherId)}&curriculum=${encodeURIComponent(l.curriculumId)}&lesson=${l.lessonNo}`,
            completed: Boolean(p?.studentCompleted),
            bestStars: p?.studentBestStars ?? 0,
            currentStep: p?.studentCurrentStep ?? 0,
            stepCount: p?.stepCount ?? 0,
          }
        })
        // Khi học sinh còn bài chưa ôn, danh sách đó đã hiển thị gọn trong thẻ "Công việc cần hoàn thành".
        // Chỉ hiện dải chúc mừng khi đã hoàn thành hết tất cả bài ôn của môn.
        if (studentItems.every((it) => it.completed)) {
          summaryCardNode = (
            <StudentClassReviewBannerCard
              subjectLabel={subjectLabel}
              items={studentItems}
              allReviewsHref={allReviewsHref}
            />
          )
        }
      }
    }
  } else if (pageMode === 'hub' && !focusSubject) {
    const targetIds = isTeacher ? classStudents.map((s) => s.userId) : [viewerUserId]
    const totalCount = isTeacher ? classStudents.length : 1
    const agg = await fetchClassAllSubjectsLearningAggregatePg({
      classId: cls.id,
      studentUserIds: targetIds,
      totalStudents: totalCount,
    })
    const summaryRows: AllSubjectsSummaryRow[] = classSubjects
      .map((sub) => {
        const key = `${sub.subjectId}:${sub.teacherId}`
        const st = agg.bySubject[key]
        if (!st || st.taughtLessonCount === 0) return null
        const canOpen = !isTeacher || sub.teacherId === viewerUserId
        return {
          key,
          subjectLabel: resolveSubjectDisplayLabel(sub.subjectId, sub.subjectLabel, locale),
          teacherName: sub.teacherDisplayName?.trim() || t.classes.memberRoleTeacher,
          openHref: canOpen
            ? `/lop/${cls.id}?subject=${encodeURIComponent(sub.subjectId)}&teacher=${encodeURIComponent(sub.teacherId)}`
            : null,
          taughtLessonCount: st.taughtLessonCount,
          totalSlots: st.totalSlots,
          completedSlots: st.completedSlots,
          masteredSlots: st.masteredSlots,
          needsSupportSlots: st.needsSupportSlots,
          inProgressSlots: st.inProgressSlots,
          notStartedSlots: st.notStartedSlots,
          avgFirstTryAccuracy: st.avgFirstTryAccuracy,
        }
      })
      .filter((row): row is AllSubjectsSummaryRow => row != null)

    if (summaryRows.length > 0) {
      summaryCardNode = (
        <ClassAllSubjectsLearningSummaryCard
          isTeacher={isTeacher}
          rows={summaryRows}
          totalStudents={classStudents.length}
          rosterHref={`/lop/${cls.id}/hoc-sinh`}
        />
      )
    }
  } else if (pageMode === 'roster' && isTeacher) {
    const agg = await fetchClassAllSubjectsLearningAggregatePg({
      classId: cls.id,
      studentUserIds: classStudents.map((s) => s.userId),
      totalStudents: classStudents.length,
    })
    if (agg.totalTaughtLessons > 0) {
      const byStudent: RosterLearningSummaryPayload['byStudent'] = {}
      for (const stu of classStudents) {
        const st = agg.byStudent[stu.userId]
        byStudent[stu.userId] = {
          completedLessons: st?.completedLessons ?? 0,
          totalTaughtLessons: agg.totalTaughtLessons,
          masteredLessons: st?.masteredLessons ?? 0,
          needsSupportLessons: st?.needsSupportLessons ?? 0,
          inProgressLessons: st?.inProgressLessons ?? 0,
          totalStars: st?.totalStars ?? 0,
          avgFirstTryAccuracy: st?.avgFirstTryAccuracy ?? null,
        }
      }
      rosterLearningSummary = {
        totalTaughtLessons: agg.totalTaughtLessons,
        byStudent,
      }
    }
  }

  if (todoCardNode || summaryCardNode) {
    learningOverviewSlot = (
      <>
        {todoCardNode}
        {summaryCardNode}
      </>
    )
  }

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref={currentHref}>
        <div
          className={
            pageMode === 'roster' || pageMode === 'gradebook'
              ? 'mx-auto w-full max-w-5xl pb-8 lg:pb-10'
              : 'mx-auto w-full max-w-2xl pb-8 lg:max-w-3xl lg:pb-10'
          }
        >
          {pageMode === 'hub' && isTeacher && !focusSubject ? (
            <div className="mb-3 flex items-center gap-2">
              <BrowserBackTextButton
                fallbackHref="/lop"
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
              >
                ← {t.creationSidebar.back}
              </BrowserBackTextButton>
            </div>
          ) : null}
          {topScopeBannerNode}
          <LopDetailClient
            cls={{
              id: cls.id,
              name: cls.name,
              join_code: cls.join_code,
              gradeLevelId: cls.grade_level_id,
              schoolName,
              subjectNames,
              subjectLabel: cls.subject_label,
              teacherDisplayName: cls.teacher_display_name,
              classKind: cls.class_kind,
            }}
            isTeacher={isTeacher}
            isOwner={isOwner}
            viewerUserId={viewerUserId}
            viewerTeacherPublicName={viewerTeacherPublicName}
            viewerTeacherGivenName={viewerTeacherGivenName}
            viewerTeacherGender={viewerTeacherGender}
            classSubjects={classSubjects}
            members={members}
            studentEntryPath={studentEntryPath}
            initialExamAttempts={initialExamAttempts}
            initialExamSessions={initialExamSessions}
            pageMode={pageMode}
            focusSessionId={focusSessionId}
            showClassHomeLink={pageMode !== 'hub'}
            focusSubject={focusSubject}
            subjectInbox={subjectInbox}
            webLocale={locale}
            tuition={tuition}
            answerCards={answerCards}
            learningOverviewSlot={learningOverviewSlot}
            rosterLearningSummary={rosterLearningSummary}
            activeLiveGame={activeLiveGame}
            t={t.classes}
          />
        </div>
      </CreationToolPageShell>
    </div>
  )
}
