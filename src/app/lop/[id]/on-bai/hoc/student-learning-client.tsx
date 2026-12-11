'use client'

import { useState } from 'react'
import { LearningPlayer, type PlayerProgressSnapshot } from '@/components/learning/learning-player'
import type { BuiltStudentSession, StudentSessionMode } from '@/lib/learning/build-session'
import type { GradeStepResult, StudentAnswerPayload } from '@/lib/learning/grade-step'

export function StudentLearningClient({
  classId,
  subjectId,
  teacherId,
  curriculumId,
  lessonNo,
  pathId,
  initialSession,
  initialProgress,
  backHref,
  slideHref,
}: {
  classId: string
  subjectId: string
  teacherId: string
  curriculumId: string
  lessonNo: number
  pathId: string
  initialSession: BuiltStudentSession
  initialProgress: PlayerProgressSnapshot | null
  backHref: string
  slideHref: string
}) {
  const [session, setSession] = useState<BuiltStudentSession>(initialSession)
  const [progress, setProgress] = useState<PlayerProgressSnapshot | null>(initialProgress)
  const [mode, setMode] = useState<StudentSessionMode>(initialSession.mode)
  const [sessionKey, setSessionKey] = useState(0)

  const handleSubmitAnswer = async (input: {
    stepId: string
    payload: StudentAnswerPayload
    ms: number
  }): Promise<{ result: GradeStepResult; progress?: PlayerProgressSnapshot | null }> => {
    const res = await fetch('/api/lop/learning/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId,
        subjectId,
        teacherId,
        curriculumId,
        lessonNo,
        stepId: input.stepId,
        mode,
        payload: input.payload,
        ms: input.ms,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data?.error || 'Không gửi được câu trả lời.')
    }
    if (data.progress) {
      setProgress(data.progress)
    }
    return {
      result: data.result as GradeStepResult,
      progress: data.progress ?? null,
    }
  }

  const handleReplay = async () => {
    await fetch('/api/lop/learning/replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId,
        subjectId,
        teacherId,
        curriculumId,
        lessonNo,
      }),
    })
    // Tải phiên mới (sau lần đầu hoàn thành, tự chuyển sang chế độ ôn nhanh hoặc giữ đủ nếu muốn)
    const nextMode: StudentSessionMode =
      (progress?.completedRuns ?? 0) >= 1 ? 'spaced_review' : 'first_review'
    const q = new URLSearchParams({
      classId,
      subject: subjectId,
      teacher: teacherId,
      curriculum: curriculumId,
      lesson: String(lessonNo),
      mode: nextMode,
    })
    const res = await fetch(`/api/lop/learning/session?${q.toString()}`, { cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data?.ready && data.session) {
      setMode(nextMode)
      setSession(data.session)
      setProgress(data.progress ?? null)
      setSessionKey((k) => k + 1)
    }
  }

  return (
    <LearningPlayer
      key={sessionKey}
      session={session}
      initialProgress={progress}
      backHref={backHref}
      slideHref={slideHref}
      classId={classId}
      pathId={pathId}
      onSubmitAnswer={handleSubmitAnswer}
      onReplay={handleReplay}
    />
  )
}
