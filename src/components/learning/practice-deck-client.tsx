'use client'

import { useRef, useState } from 'react'
import { LearningPlayer, type PlayerProgressSnapshot } from '@/components/learning/learning-player'
import type { BuiltPracticeDeck } from '@/lib/db/learning-review-tools-pg'
import type { GradeStepResult, StudentAnswerPayload } from '@/lib/learning/grade-step'
import { computeStars } from '@/lib/learning/leitner'

export function PracticeDeckClient({
  classId,
  subjectId,
  teacherId,
  deck,
  backHref,
  backLabel = 'Quay lại danh sách ôn bài',
}: {
  classId: string
  subjectId: string
  teacherId: string
  deck: BuiltPracticeDeck
  backHref: string
  backLabel?: string
}) {
  const answeredIdsRef = useRef<Set<string>>(new Set())
  const [localProgress, setLocalProgress] = useState<PlayerProgressSnapshot>({
    currentStep: 0,
    firstTryCorrect: 0,
    firstTryTotal: 0,
    stars: 0,
    bestStars: 0,
    completedRuns: 0,
    completedAt: null,
  })
  const [runKey, setRunKey] = useState(0)
  const totalSteps = deck.session.steps.length

  const handleSubmit = async (input: {
    stepId: string
    payload: StudentAnswerPayload
    ms: number
  }): Promise<{ result: GradeStepResult; progress?: PlayerProgressSnapshot | null }> => {
    const ref = deck.stepRefs[input.stepId]
    if (!ref) {
      return { result: { correct: true, isGraded: false, explanation: '' } }
    }
    const stepIndex = deck.session.steps.findIndex((s) => s.id === input.stepId)
    const isFinalStep = stepIndex >= totalSteps - 1

    const res = await fetch('/api/lop/learning/practice-answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId,
        subjectId,
        teacherId,
        pathId: ref.pathId,
        originalStepId: ref.originalStepId,
        practiceMode: deck.mode,
        payload: input.payload,
        ms: input.ms,
        remedialId: deck.remedialId,
        isFinalStep,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data?.error || 'Không gửi được câu trả lời.')
    }
    const result = data.result as GradeStepResult

    let nextProg = localProgress
    const isFirstTry = !answeredIdsRef.current.has(input.stepId)
    if (result.isGraded && isFirstTry) {
      answeredIdsRef.current.add(input.stepId)
      const ftTotal = localProgress.firstTryTotal + 1
      const ftCorrect = localProgress.firstTryCorrect + (result.correct ? 1 : 0)
      const nextStep = result.correct ? Math.min(totalSteps, stepIndex + 1) : localProgress.currentStep
      const finished = result.correct && isFinalStep
      const stars = finished ? computeStars(ftCorrect, ftTotal) : localProgress.stars
      nextProg = {
        ...localProgress,
        currentStep: nextStep,
        firstTryCorrect: ftCorrect,
        firstTryTotal: ftTotal,
        stars,
        bestStars: Math.max(localProgress.bestStars, stars),
        completedAt: finished ? new Date().toISOString() : null,
      }
      setLocalProgress(nextProg)
    } else if (result.correct) {
      const nextStep = Math.min(totalSteps, stepIndex + 1)
      const finished = isFinalStep
      const stars = finished
        ? computeStars(localProgress.firstTryCorrect, localProgress.firstTryTotal)
        : localProgress.stars
      nextProg = {
        ...localProgress,
        currentStep: nextStep,
        stars,
        bestStars: Math.max(localProgress.bestStars, stars),
        completedAt: finished ? new Date().toISOString() : null,
      }
      setLocalProgress(nextProg)
    }

    return { result, progress: nextProg }
  }

  const handleReplay = async () => {
    answeredIdsRef.current = new Set()
    setLocalProgress({
      currentStep: 0,
      firstTryCorrect: 0,
      firstTryTotal: 0,
      stars: 0,
      bestStars: localProgress.bestStars,
      completedRuns: localProgress.completedRuns + 1,
      completedAt: null,
    })
    setRunKey((k) => k + 1)
  }

  return (
    <LearningPlayer
      key={runKey}
      session={deck.session}
      initialProgress={localProgress}
      backHref={backHref}
      backLabel={backLabel}
      classId={classId}
      reportPathByStepId={Object.fromEntries(
        Object.entries(deck.stepRefs).map(([k, v]) => [k, { pathId: v.pathId, stepId: v.originalStepId }])
      )}
      onSubmitAnswer={handleSubmit}
      onReplay={handleReplay}
    />
  )
}
