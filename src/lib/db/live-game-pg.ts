import { randomBytes } from 'crypto'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import { fetchLearningPathByIdPg } from '@/lib/db/learning-path-pg'
import { listClassSubjectAvailableLessonsPg } from '@/lib/db/class-taught-lessons-pg'
import { computeNextLeitnerState } from '@/lib/learning/leitner'
import type { LearningStep } from '@/lib/learning/path-schema'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const TEAM_NAMES = ['Đội Đỏ', 'Đội Xanh', 'Đội Vàng', 'Đội Tím'] as const

export type LiveGameKind = 'speed_quiz' | 'golden_bell' | 'team_battle'
export type LiveGamePhase = 'lobby' | 'question' | 'reveal' | 'ended'

export type LiveGameQuestionView = {
  index: number
  total: number
  stepId: string
  type: 'mcq' | 'true_false'
  prompt: string
  options: string[]
  /** Chỉ có khi phase === 'reveal' */
  correctIndex?: number
  explanation?: string
}

export type LiveGamePlayerView = {
  userId: string
  displayName: string
  team: string | null
  score: number
  eliminated: boolean
  answeredCurrent: boolean
}

export type LiveGameTeamScore = {
  team: string
  memberCount: number
  avgScore: number
  totalScore: number
}

export type TeacherLiveGameView = {
  id: string
  classId: string
  pathId: string | null
  pathTitle: string
  gameKind: LiveGameKind
  status: 'live' | 'closed'
  joinCode: string
  questionIndex: number
  questionCount: number
  phase: LiveGamePhase
  questionStartedAt: string | null
  currentQuestion: LiveGameQuestionView | null
  players: LiveGamePlayerView[]
  answeredCount: number
  survivorCount: number
  distribution: number[]
  teamScores: LiveGameTeamScore[]
}

export type StudentLiveGameView = {
  gameId: string
  classId: string
  joinCode: string
  pathTitle: string
  gameKind: LiveGameKind
  status: 'live' | 'closed'
  phase: LiveGamePhase
  questionIndex: number
  questionCount: number
  questionStartedAt: string | null
  currentQuestion: LiveGameQuestionView | null
  me: {
    userId: string
    displayName: string
    team: string | null
    score: number
    eliminated: boolean
    rank: number
    totalPlayers: number
    myChoiceIndex: number | null
    myCorrect: boolean | null
  }
  topPlayers: Array<{ displayName: string; score: number; team: string | null }>
  teamScores: LiveGameTeamScore[]
}

function generateJoinCode(): string {
  const bytes = randomBytes(6)
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
  }
  return out
}

function toLiveQuestion(
  step: LearningStep,
  index: number,
  total: number,
  reveal: boolean
): LiveGameQuestionView | null {
  if (step.type === 'mcq') {
    return {
      index,
      total,
      stepId: step.id,
      type: 'mcq',
      prompt: step.question,
      options: step.options,
      correctIndex: reveal ? step.correctIndex : undefined,
      explanation: reveal ? step.explanation : undefined,
    }
  }
  if (step.type === 'true_false') {
    return {
      index,
      total,
      stepId: step.id,
      type: 'true_false',
      prompt: step.statement,
      options: ['ĐÚNG', 'SAI'],
      correctIndex: reveal ? (step.correctAnswer ? 0 : 1) : undefined,
      explanation: reveal ? step.explanation : undefined,
    }
  }
  return null
}

function expectedChoiceIndex(step: LearningStep): number {
  if (step.type === 'mcq') return step.correctIndex
  if (step.type === 'true_false') return step.correctAnswer ? 0 : 1
  return -1
}

export async function createLiveGamePg(input: {
  classId: string
  teacherId: string
  pathId: string
  gameKind: LiveGameKind
}): Promise<{ id: string; joinCode: string } | { error: string }> {
  if (
    !isPgConfigured() ||
    !UUID_RE.test(input.classId) ||
    !UUID_RE.test(input.teacherId) ||
    !UUID_RE.test(input.pathId)
  ) {
    return { error: 'Tham số không hợp lệ.' }
  }

  const pathRow = await fetchLearningPathByIdPg(input.pathId)
  if (!pathRow) return { error: 'Không tìm thấy bài ôn tương tác.' }

  const liveSteps = pathRow.pathJson.steps.filter(
    (s) => s.type === 'mcq' || s.type === 'true_false'
  )
  if (liveSteps.length === 0) {
    return { error: 'Bài ôn này chưa có câu trắc nghiệm hoặc đúng/sai để chơi trực tiếp.' }
  }
  const itemIds = liveSteps.map((s) => s.id)

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateJoinCode()
    try {
      const row = await pgQueryOne<{ id: string; join_code: string }>(
        `insert into public.class_live_games
           (class_id, teacher_id, path_id, game_kind, status, join_code, question_index, phase, item_ids)
         values ($1::uuid, $2::uuid, $3::uuid, $4, 'live', $5, 0, 'lobby', $6::jsonb)
         returning id::text, join_code`,
        [input.classId, input.teacherId, input.pathId, input.gameKind, code, JSON.stringify(itemIds)]
      )
      if (row) return { id: row.id, joinCode: row.join_code }
    } catch {
      // retry on duplicate join_code
    }
  }
  return { error: 'Không tạo được phòng chơi. Thử lại nhé.' }
}

export async function listRecentLiveGamesForClassPg(
  classId: string,
  teacherId: string
): Promise<
  Array<{
    id: string
    joinCode: string
    gameKind: LiveGameKind
    status: 'live' | 'closed'
    phase: LiveGamePhase
    createdAt: string
    playerCount: number
  }>
> {
  if (!isPgConfigured() || !UUID_RE.test(classId) || !UUID_RE.test(teacherId)) return []
  const rows = await pgQuery<{
    id: string
    join_code: string
    game_kind: string
    status: string
    phase: string
    created_at: string
    player_count: number
  }>(
    `select g.id::text, g.join_code, g.game_kind, g.status, g.phase, g.created_at::text,
            (select count(*)::int from public.class_live_game_players p where p.game_id = g.id) as player_count
     from public.class_live_games g
     where g.class_id = $1::uuid and g.teacher_id = $2::uuid
     order by g.created_at desc
     limit 10`,
    [classId, teacherId]
  )
  return rows.map((r) => ({
    id: r.id,
    joinCode: r.join_code,
    gameKind:
      r.game_kind === 'golden_bell' || r.game_kind === 'team_battle' ? r.game_kind : 'speed_quiz',
    status: r.status === 'closed' ? 'closed' : 'live',
    phase:
      r.phase === 'question' || r.phase === 'reveal' || r.phase === 'ended' ? r.phase : 'lobby',
    createdAt: String(r.created_at ?? ''),
    playerCount: Number(r.player_count ?? 0),
  }))
}

function computeTeamScores(players: LiveGamePlayerView[]): LiveGameTeamScore[] {
  const byTeam = new Map<string, { members: number; total: number }>()
  for (const p of players) {
    if (!p.team) continue
    const cur = byTeam.get(p.team) ?? { members: 0, total: 0 }
    cur.members += 1
    cur.total += p.score
    byTeam.set(p.team, cur)
  }
  return Array.from(byTeam.entries())
    .map(([team, v]) => ({
      team,
      memberCount: v.members,
      totalScore: v.total,
      avgScore: v.members > 0 ? Math.round(v.total / v.members) : 0,
    }))
    .sort((a, b) => b.avgScore - a.avgScore)
}

export async function fetchLiveGameStateForTeacherPg(
  gameId: string,
  teacherId: string
): Promise<TeacherLiveGameView | null> {
  if (!isPgConfigured() || !UUID_RE.test(gameId) || !UUID_RE.test(teacherId)) return null
  const game = await pgQueryOne<{
    id: string
    class_id: string
    teacher_id: string
    path_id: string | null
    game_kind: string
    status: string
    join_code: string
    question_index: number
    phase: string
    question_started_at: string | null
    item_ids: unknown
  }>(
    `select id::text, class_id::text, teacher_id::text, path_id::text, game_kind, status,
            join_code, question_index, phase, question_started_at::text, item_ids
     from public.class_live_games
     where id = $1::uuid and teacher_id = $2::uuid
     limit 1`,
    [gameId, teacherId]
  )
  if (!game) return null

  const pathRow = game.path_id ? await fetchLearningPathByIdPg(game.path_id) : null
  const itemIds = Array.isArray(game.item_ids) ? game.item_ids.map(String) : []
  const qIndex = Number(game.question_index ?? 0)
  const phase: LiveGamePhase =
    game.phase === 'question' || game.phase === 'reveal' || game.phase === 'ended'
      ? game.phase
      : 'lobby'
  const gameKind: LiveGameKind =
    game.game_kind === 'golden_bell' || game.game_kind === 'team_battle'
      ? game.game_kind
      : 'speed_quiz'

  const currentStepId = itemIds[qIndex]
  const currentStep = pathRow?.pathJson.steps.find((s) => s.id === currentStepId)
  const currentQuestion = currentStep
    ? toLiveQuestion(currentStep, qIndex, itemIds.length, phase === 'reveal')
    : null

  const [playerRows, answerRows] = await Promise.all([
    pgQuery<{
      user_id: string
      display_name: string
      team: string | null
      score: number
      eliminated: boolean
    }>(
      `select user_id::text, display_name, team, score, eliminated
       from public.class_live_game_players
       where game_id = $1::uuid
       order by score desc, joined_at asc`,
      [gameId]
    ),
    pgQuery<{ user_id: string; choice: unknown; correct: boolean }>(
      `select user_id::text, choice, correct
       from public.class_live_game_answers
       where game_id = $1::uuid and question_index = $2::int`,
      [gameId, qIndex]
    ),
  ])

  const answeredSet = new Set(answerRows.map((a) => a.user_id))
  const players: LiveGamePlayerView[] = playerRows.map((p) => ({
    userId: p.user_id,
    displayName: p.display_name || 'Học sinh',
    team: p.team,
    score: Number(p.score ?? 0),
    eliminated: Boolean(p.eliminated),
    answeredCurrent: answeredSet.has(p.user_id),
  }))

  const optLen = currentQuestion?.options.length ?? 4
  const distribution = Array.from({ length: optLen }, () => 0)
  for (const a of answerRows) {
    const idx =
      a.choice && typeof a.choice === 'object' && 'index' in a.choice
        ? Number((a.choice as { index?: unknown }).index)
        : -1
    if (Number.isInteger(idx) && idx >= 0 && idx < optLen) {
      distribution[idx] += 1
    }
  }

  return {
    id: game.id,
    classId: game.class_id,
    pathId: game.path_id,
    pathTitle: pathRow?.pathJson.title ?? 'Trò chơi trên lớp',
    gameKind,
    status: game.status === 'closed' ? 'closed' : 'live',
    joinCode: game.join_code,
    questionIndex: qIndex,
    questionCount: itemIds.length,
    phase,
    questionStartedAt: game.question_started_at,
    currentQuestion,
    players,
    answeredCount: answerRows.length,
    survivorCount: players.filter((p) => !p.eliminated).length,
    distribution,
    teamScores: gameKind === 'team_battle' ? computeTeamScores(players) : [],
  }
}

export async function updateLiveGamePhasePg(input: {
  gameId: string
  teacherId: string
  action: 'start_question' | 'reveal' | 'next_question' | 'rescue_all' | 'end_game'
}): Promise<TeacherLiveGameView | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.gameId) || !UUID_RE.test(input.teacherId)) return null
  const game = await pgQueryOne<{
    id: string
    game_kind: string
    question_index: number
    item_ids: unknown
  }>(
    `select id::text, game_kind, question_index, item_ids
     from public.class_live_games
     where id = $1::uuid and teacher_id = $2::uuid
     limit 1`,
    [input.gameId, input.teacherId]
  )
  if (!game) return null
  const total = Array.isArray(game.item_ids) ? game.item_ids.length : 0
  const curIdx = Number(game.question_index ?? 0)

  if (input.action === 'start_question') {
    await pgQuery(
      `update public.class_live_games
       set phase = 'question', question_started_at = timezone('utc'::text, now())
       where id = $1::uuid`,
      [input.gameId]
    )
  } else if (input.action === 'reveal') {
    await pgQuery(
      `update public.class_live_games
       set phase = 'reveal'
       where id = $1::uuid`,
      [input.gameId]
    )
    // Rung chuông vàng: loại học sinh trả lời sai hoặc chưa kịp trả lời câu hiện tại
    if (game.game_kind === 'golden_bell') {
      await pgQuery(
        `update public.class_live_game_players p
         set eliminated = true
         where p.game_id = $1::uuid
           and p.eliminated = false
           and not exists (
             select 1 from public.class_live_game_answers a
             where a.game_id = p.game_id
               and a.user_id = p.user_id
               and a.question_index = $2::int
               and a.correct = true
           )`,
        [input.gameId, curIdx]
      )
    }
  } else if (input.action === 'next_question') {
    const nextIdx = curIdx + 1
    if (nextIdx >= total) {
      await pgQuery(
        `update public.class_live_games
         set phase = 'ended', status = 'closed', closed_at = timezone('utc'::text, now())
         where id = $1::uuid`,
        [input.gameId]
      )
    } else {
      await pgQuery(
        `update public.class_live_games
         set question_index = $2::int, phase = 'question', question_started_at = timezone('utc'::text, now())
         where id = $1::uuid`,
        [input.gameId, nextIdx]
      )
    }
  } else if (input.action === 'rescue_all') {
    await pgQuery(
      `update public.class_live_game_players
       set eliminated = false
       where game_id = $1::uuid`,
      [input.gameId]
    )
  } else if (input.action === 'end_game') {
    await pgQuery(
      `update public.class_live_games
       set phase = 'ended', status = 'closed', closed_at = timezone('utc'::text, now())
       where id = $1::uuid`,
      [input.gameId]
    )
  }

  return fetchLiveGameStateForTeacherPg(input.gameId, input.teacherId)
}

export async function lookupLiveGameByCodePg(joinCode: string): Promise<{
  id: string
  classId: string
  pathId: string | null
  gameKind: LiveGameKind
  status: 'live' | 'closed'
  questionIndex: number
  phase: LiveGamePhase
  questionStartedAt: string | null
  itemIds: string[]
} | null> {
  if (!isPgConfigured()) return null
  const code = joinCode.trim().toUpperCase()
  if (!code) return null
  const row = await pgQueryOne<{
    id: string
    class_id: string
    path_id: string | null
    game_kind: string
    status: string
    question_index: number
    phase: string
    question_started_at: string | null
    item_ids: unknown
  }>(
    `select id::text, class_id::text, path_id::text, game_kind, status,
            question_index, phase, question_started_at::text, item_ids
     from public.class_live_games
     where upper(join_code) = $1
     limit 1`,
    [code]
  )
  if (!row) return null
  return {
    id: row.id,
    classId: row.class_id,
    pathId: row.path_id,
    gameKind:
      row.game_kind === 'golden_bell' || row.game_kind === 'team_battle'
        ? row.game_kind
        : 'speed_quiz',
    status: row.status === 'closed' ? 'closed' : 'live',
    questionIndex: Number(row.question_index ?? 0),
    phase:
      row.phase === 'question' || row.phase === 'reveal' || row.phase === 'ended'
        ? row.phase
        : 'lobby',
    questionStartedAt: row.question_started_at,
    itemIds: Array.isArray(row.item_ids) ? row.item_ids.map(String) : [],
  }
}

export async function joinAndFetchLiveGameForStudentPg(input: {
  joinCode: string
  userId: string
  displayName: string
}): Promise<StudentLiveGameView | null> {
  if (!isPgConfigured() || !UUID_RE.test(input.userId)) return null
  const game = await lookupLiveGameByCodePg(input.joinCode)
  if (!game) return null

  // Đảm bảo học sinh có mặt trong phòng chơi (tự chia đội cân bằng nếu là Đấu đội)
  const existingPlayer = await pgQueryOne<{ user_id: string; team: string | null }>(
    `select user_id::text, team from public.class_live_game_players
     where game_id = $1::uuid and user_id = $2::uuid limit 1`,
    [game.id, input.userId]
  )

  if (!existingPlayer) {
    let team: string | null = null
    if (game.gameKind === 'team_battle') {
      const counts = await pgQuery<{ team: string; cnt: number }>(
        `select team, count(*)::int as cnt
         from public.class_live_game_players
         where game_id = $1::uuid and team is not null
         group by team`,
        [game.id]
      )
      const countMap = new Map(counts.map((c) => [c.team, Number(c.cnt ?? 0)]))
      const totalPlayers = counts.reduce((s, c) => s + Number(c.cnt ?? 0), 0)
      const activeTeams = totalPlayers < 8 ? TEAM_NAMES.slice(0, 2) : TEAM_NAMES
      team = [...activeTeams].sort((a, b) => (countMap.get(a) ?? 0) - (countMap.get(b) ?? 0))[0]
    }

    await pgQuery(
      `insert into public.class_live_game_players (game_id, user_id, display_name, team)
       values ($1::uuid, $2::uuid, $3, $4)
       on conflict (game_id, user_id) do nothing`,
      [game.id, input.userId, input.displayName.trim().slice(0, 80) || 'Học sinh', team]
    )
  }

  const [pathRow, playerRows, myAns] = await Promise.all([
    game.pathId ? fetchLearningPathByIdPg(game.pathId) : Promise.resolve(null),
    pgQuery<{
      user_id: string
      display_name: string
      team: string | null
      score: number
      eliminated: boolean
    }>(
      `select user_id::text, display_name, team, score, eliminated
       from public.class_live_game_players
       where game_id = $1::uuid
       order by score desc, joined_at asc`,
      [game.id]
    ),
    pgQueryOne<{ choice: unknown; correct: boolean }>(
      `select choice, correct
       from public.class_live_game_answers
       where game_id = $1::uuid and user_id = $2::uuid and question_index = $3::int
       limit 1`,
      [game.id, input.userId, game.questionIndex]
    ),
  ])

  const players: LiveGamePlayerView[] = playerRows.map((p) => ({
    userId: p.user_id,
    displayName: p.display_name || 'Học sinh',
    team: p.team,
    score: Number(p.score ?? 0),
    eliminated: Boolean(p.eliminated),
    answeredCurrent: false,
  }))

  const myIndex = players.findIndex((p) => p.userId === input.userId)
  const meRow = myIndex >= 0 ? players[myIndex] : null
  const currentStepId = game.itemIds[game.questionIndex]
  const currentStep = pathRow?.pathJson.steps.find((s) => s.id === currentStepId)
  const currentQuestion = currentStep
    ? toLiveQuestion(currentStep, game.questionIndex, game.itemIds.length, game.phase === 'reveal')
    : null

  const myChoiceIndex =
    myAns?.choice && typeof myAns.choice === 'object' && 'index' in myAns.choice
      ? Number((myAns.choice as { index?: unknown }).index)
      : null

  return {
    gameId: game.id,
    classId: game.classId,
    joinCode: input.joinCode.trim().toUpperCase(),
    pathTitle: pathRow?.pathJson.title ?? 'Trò chơi trên lớp',
    gameKind: game.gameKind,
    status: game.status,
    phase: game.phase,
    questionIndex: game.questionIndex,
    questionCount: game.itemIds.length,
    questionStartedAt: game.questionStartedAt,
    currentQuestion,
    me: {
      userId: input.userId,
      displayName: meRow?.displayName ?? input.displayName,
      team: meRow?.team ?? null,
      score: meRow?.score ?? 0,
      eliminated: meRow?.eliminated ?? false,
      rank: myIndex >= 0 ? myIndex + 1 : players.length,
      totalPlayers: players.length,
      myChoiceIndex,
      myCorrect: game.phase === 'reveal' && myAns ? Boolean(myAns.correct) : null,
    },
    topPlayers: players.slice(0, 5).map((p) => ({
      displayName: p.displayName,
      score: p.score,
      team: p.team,
    })),
    teamScores: game.gameKind === 'team_battle' ? computeTeamScores(players) : [],
  }
}

export async function submitLiveGameAnswerPg(input: {
  joinCode: string
  userId: string
  choiceIndex: number
}): Promise<{ ok: true; alreadyAnswered?: boolean } | { ok: false; error: string }> {
  if (!isPgConfigured() || !UUID_RE.test(input.userId)) {
    return { ok: false, error: 'Chưa kết nối CSDL.' }
  }
  const game = await lookupLiveGameByCodePg(input.joinCode)
  if (!game || game.status !== 'live' || game.phase !== 'question') {
    return { ok: false, error: 'Câu hỏi hiện đã khóa nhận đáp án.' }
  }

  const player = await pgQueryOne<{ eliminated: boolean }>(
    `select eliminated from public.class_live_game_players
     where game_id = $1::uuid and user_id = $2::uuid limit 1`,
    [game.id, input.userId]
  )
  if (!player) return { ok: false, error: 'Bạn chưa tham gia phòng chơi.' }
  if (game.gameKind === 'golden_bell' && player.eliminated) {
    return { ok: false, error: 'Bạn đang chờ thầy cô cứu trợ ở Rung chuông vàng.' }
  }

  const pathRow = game.pathId ? await fetchLearningPathByIdPg(game.pathId) : null
  const stepId = game.itemIds[game.questionIndex]
  const step = pathRow?.pathJson.steps.find((s) => s.id === stepId)
  if (!pathRow || !step) return { ok: false, error: 'Không tìm thấy câu hỏi.' }

  const correct = input.choiceIndex === expectedChoiceIndex(step)
  const startedMs = game.questionStartedAt ? new Date(game.questionStartedAt).getTime() : Date.now()
  const elapsedMs = Math.max(0, Math.min(60000, Date.now() - startedMs))

  const inserted = await pgQuery<{ game_id: string }>(
    `insert into public.class_live_game_answers
       (game_id, user_id, question_index, choice, correct, ms)
     values ($1::uuid, $2::uuid, $3::int, $4::jsonb, $5, $6::int)
     on conflict (game_id, user_id, question_index) do nothing
     returning game_id::text`,
    [game.id, input.userId, game.questionIndex, JSON.stringify({ index: input.choiceIndex }), correct, elapsedMs]
  )
  if (inserted.length === 0) {
    return { ok: true, alreadyAnswered: true }
  }

  const points = correct
    ? game.gameKind === 'speed_quiz'
      ? 600 + Math.max(0, 400 - Math.round(elapsedMs / 50))
      : 100
    : 0

  if (points > 0) {
    await pgQuery(
      `update public.class_live_game_players
       set score = score + $3::int
       where game_id = $1::uuid and user_id = $2::uuid`,
      [game.id, input.userId, points]
    )
  }

  // Đổ kết quả chơi trên lớp về chung bảng learning_attempts & Leitner mastery
  await pgQuery(
    `insert into public.learning_attempts
       (user_id, class_id, assignment_id, path_id, item_id, concept_key, correct, is_sibling, answer_json, ms, source)
     values ($1::uuid, $2::uuid, null, $3::uuid, $4, $5, $6, false, $7::jsonb, $8::int, 'live')`,
    [
      input.userId,
      game.classId,
      pathRow.id,
      step.id,
      step.conceptKey,
      correct,
      JSON.stringify({ kind: step.type, selectedIndex: input.choiceIndex, liveGameId: game.id }),
      elapsedMs,
    ]
  ).catch(() => {})

  const existingM = await pgQueryOne<{ box: number; mastery: number }>(
    `select box, mastery
     from public.learning_concept_mastery
     where user_id = $1::uuid and curriculum_id = $2::uuid and lesson_no = $3::int and concept_key = $4
     limit 1`,
    [input.userId, pathRow.curriculumId, pathRow.lessonNo, step.conceptKey]
  ).catch(() => null)
  const nextM = computeNextLeitnerState({
    currentBox: existingM?.box ?? 1,
    currentMastery: existingM?.mastery ?? 0,
    correct,
  })
  await pgQuery(
    `insert into public.learning_concept_mastery
       (user_id, curriculum_id, lesson_no, concept_key, box, mastery, next_review_at, last_seen_at)
     values ($1::uuid, $2::uuid, $3::int, $4, $5, $6, $7::timestamptz, timezone('utc'::text, now()))
     on conflict (user_id, curriculum_id, lesson_no, concept_key)
     do update set
       box = excluded.box,
       mastery = excluded.mastery,
       next_review_at = excluded.next_review_at,
       last_seen_at = timezone('utc'::text, now())`,
    [
      input.userId,
      pathRow.curriculumId,
      pathRow.lessonNo,
      step.conceptKey,
      nextM.box,
      nextM.mastery,
      nextM.nextReviewAt.toISOString(),
    ]
  ).catch(() => {})

  return { ok: true }
}

export type ActiveLiveGameBrief = {
  id: string
  classId: string
  className: string
  joinCode: string
  gameKind: LiveGameKind
  phase: LiveGamePhase
  playerCount: number
  pathTitle: string
  createdAt: string
}

export type TeacherGameHubLessonItem = {
  key: string
  curriculumId: string
  lessonNo: number
  label: string
  pathId: string | null
  questionCount: number
  isTaught: boolean
}

export type TeacherGameHubTarget = {
  classId: string
  className: string
  schoolName: string
  subjectId: string
  subjectLabel: string
  /** Tổng số tiết tự động có từ giáo trình đúng khối/môn + tiết đã gắn dạy */
  availableLessonCount: number
  taughtLessonCount: number
  readyPathCount: number
  lessons: TeacherGameHubLessonItem[]
  activeGame: {
    id: string
    joinCode: string
    gameKind: LiveGameKind
    playerCount: number
  } | null
}

export type TeacherGameHubRecentRow = {
  id: string
  classId: string
  className: string
  joinCode: string
  gameKind: LiveGameKind
  status: 'live' | 'closed'
  phase: LiveGamePhase
  playerCount: number
  pathTitle: string
  createdAt: string
}

function normalizeGameKind(raw: string): LiveGameKind {
  return raw === 'golden_bell' || raw === 'team_battle' ? raw : 'speed_quiz'
}

function normalizeGamePhase(raw: string): LiveGamePhase {
  return raw === 'question' || raw === 'reveal' || raw === 'ended' ? raw : 'lobby'
}

/** Lấy phòng chơi đang mở gần nhất trong 1 lớp (tùy chọn lọc theo giáo viên dạy môn). */
export async function fetchActiveLiveGameForClassPg(
  classId: string,
  teacherId?: string
): Promise<ActiveLiveGameBrief | null> {
  if (!isPgConfigured() || !UUID_RE.test(classId)) return null
  const filterTeacher = teacherId && UUID_RE.test(teacherId) ? teacherId : null
  const row = await pgQueryOne<{
    id: string
    class_id: string
    class_name: string | null
    join_code: string
    game_kind: string
    phase: string
    player_count: number
    path_title: string | null
    created_at: string
  }>(
    `select g.id::text,
            g.class_id::text as class_id,
            c.name as class_name,
            g.join_code,
            g.game_kind,
            g.phase,
            (select count(*)::int from public.class_live_game_players p where p.game_id = g.id) as player_count,
            coalesce(lp.path_json->>'title', '') as path_title,
            g.created_at::text
     from public.class_live_games g
     join public.classes c on c.id = g.class_id
     left join public.lesson_learning_paths lp on lp.id = g.path_id
     where g.class_id = $1::uuid
       and g.status = 'live'
       and g.created_at > timezone('utc'::text, now()) - interval '12 hours'
       and ($2::uuid is null or g.teacher_id = $2::uuid)
     order by g.created_at desc
     limit 1`,
    [classId, filterTeacher]
  ).catch(() => null)
  if (!row) return null
  return {
    id: row.id,
    classId: row.class_id,
    className: String(row.class_name ?? '').trim(),
    joinCode: row.join_code,
    gameKind: normalizeGameKind(row.game_kind),
    phase: normalizeGamePhase(row.phase),
    playerCount: Number(row.player_count ?? 0),
    pathTitle: String(row.path_title ?? '').trim() || 'Trò chơi trên lớp',
    createdAt: String(row.created_at ?? ''),
  }
}

/** Danh sách lớp/môn của giáo viên và lịch sử phòng chơi cho trang trung tâm /tro-choi. */
export async function listTeacherGameHubSummaryPg(teacherId: string): Promise<{
  targets: TeacherGameHubTarget[]
  recentGames: TeacherGameHubRecentRow[]
}> {
  if (!isPgConfigured() || !UUID_RE.test(teacherId)) {
    return { targets: [], recentGames: [] }
  }

  const [subjectRows, recentRows] = await Promise.all([
    pgQuery<{
      class_id: string
      class_name: string | null
      grade_level_id: string | null
      school_name: string | null
      subject_id: string
      subject_label: string | null
    }>(
      `select cs.class_id::text as class_id,
              c.name as class_name,
              c.grade_level_id,
              sch.name as school_name,
              cs.subject_id,
              cs.subject_label
       from public.class_subjects cs
       join public.classes c on c.id = cs.class_id
       left join public.schools sch on sch.id = c.school_id
       where cs.teacher_id = $1::uuid
         and c.dissolved_at is null
       order by c.name asc, cs.subject_label asc
       limit 60`,
      [teacherId]
    ).catch(() => []),
    pgQuery<{
      id: string
      class_id: string
      class_name: string | null
      join_code: string
      game_kind: string
      status: string
      phase: string
      player_count: number
      path_title: string | null
      created_at: string
    }>(
      `select g.id::text,
              g.class_id::text as class_id,
              c.name as class_name,
              g.join_code,
              g.game_kind,
              g.status,
              g.phase,
              (select count(*)::int from public.class_live_game_players p where p.game_id = g.id) as player_count,
              coalesce(lp.path_json->>'title', '') as path_title,
              g.created_at::text
       from public.class_live_games g
       join public.classes c on c.id = g.class_id
       left join public.lesson_learning_paths lp on lp.id = g.path_id
       where g.teacher_id = $1::uuid
       order by g.created_at desc
       limit 12`,
      [teacherId]
    ).catch(() => []),
  ])

  const recentGames: TeacherGameHubRecentRow[] = recentRows.map((r) => ({
    id: r.id,
    classId: r.class_id,
    className: String(r.class_name ?? '').trim() || 'Lớp học',
    joinCode: r.join_code,
    gameKind: normalizeGameKind(r.game_kind),
    status: r.status === 'closed' ? 'closed' : 'live',
    phase: normalizeGamePhase(r.phase),
    playerCount: Number(r.player_count ?? 0),
    pathTitle: String(r.path_title ?? '').trim() || 'Trò chơi trên lớp',
    createdAt: String(r.created_at ?? ''),
  }))

  const activeByClassId = new Map<string, TeacherGameHubTarget['activeGame']>()
  const cutoff = Date.now() - 12 * 3600 * 1000
  for (const g of recentGames) {
    if (g.status !== 'live') continue
    const ts = Date.parse(g.createdAt)
    if (Number.isFinite(ts) && ts < cutoff) continue
    if (!activeByClassId.has(g.classId)) {
      activeByClassId.set(g.classId, {
        id: g.id,
        joinCode: g.joinCode,
        gameKind: g.gameKind,
        playerCount: g.playerCount,
      })
    }
  }

  // Tự đồng bộ giáo trình đúng khối/môn cho từng lớp và đếm số tiết sẵn sàng chơi
  const perSubjectLessons = await Promise.all(
    subjectRows.map((r) =>
      listClassSubjectAvailableLessonsPg({
        classId: r.class_id,
        teacherId,
        subjectId: r.subject_id,
        gradeLevelId: r.grade_level_id,
      }).catch(() => [])
    )
  )

  const allCurriculumIds = Array.from(
    new Set(perSubjectLessons.flatMap((list) => list.map((l) => l.curriculumId)))
  ).filter((id) => UUID_RE.test(id))

  const publishedByKey = new Map<string, { pathId: string; qCount: number }>()
  if (allCurriculumIds.length > 0) {
    const pubRows = await pgQuery<{
      id: string
      curriculum_id: string
      lesson_no: number
      q_count: number
    }>(
      `select id::text as id,
              curriculum_id::text as curriculum_id,
              lesson_no,
              (
                select count(*)::int
                from jsonb_array_elements(coalesce(path_json->'steps', '[]'::jsonb)) as st
                where st->>'type' in ('mcq', 'true_false')
              ) as q_count
       from public.lesson_learning_paths
       where curriculum_id = any($1::uuid[])
         and status = 'published'
         and (user_id is null or user_id = $2::uuid)
       order by case when user_id is not null then 0 else 1 end, updated_at desc`,
      [allCurriculumIds, teacherId]
    ).catch(() => [])
    for (const pr of pubRows) {
      const k = `${pr.curriculum_id}:${pr.lesson_no}`
      if (!publishedByKey.has(k)) {
        publishedByKey.set(k, { pathId: pr.id, qCount: Number(pr.q_count ?? 0) })
      }
    }
  }

  const targets: TeacherGameHubTarget[] = subjectRows
    .map((r, idx) => {
      const list = perSubjectLessons[idx] ?? []
      const taughtCount = list.filter((l) => l.isTaught).length
      const lessons: TeacherGameHubLessonItem[] = list.map((l) => {
        const k = `${l.curriculumId}:${l.lessonNo}`
        const pub = publishedByKey.get(k)
        const name = l.title || l.topic
        return {
          key: k,
          curriculumId: l.curriculumId,
          lessonNo: l.lessonNo,
          label: `Tiết ${l.lessonNo}${name ? ` · ${name}` : ''}`,
          pathId: pub && pub.qCount > 0 ? pub.pathId : null,
          questionCount: pub?.qCount ?? 0,
          isTaught: l.isTaught,
        }
      })
      const readyCount = lessons.filter((l) => Boolean(l.pathId)).length
      return {
        classId: r.class_id,
        className: String(r.class_name ?? '').trim() || 'Lớp học',
        schoolName: String(r.school_name ?? '').trim(),
        subjectId: r.subject_id,
        subjectLabel: String(r.subject_label ?? '').trim(),
        availableLessonCount: lessons.length,
        taughtLessonCount: taughtCount,
        readyPathCount: readyCount,
        lessons,
        activeGame: activeByClassId.get(r.class_id) ?? null,
      }
    })
    .sort(
      (a, b) =>
        b.availableLessonCount - a.availableLessonCount ||
        b.readyPathCount - a.readyPathCount ||
        a.className.localeCompare(b.className, 'vi')
    )

  return { targets, recentGames }
}

/** Danh sách phòng chơi đang mở trong các lớp mà học sinh đang tham gia. */
export async function listStudentActiveLiveGamesPg(
  userId: string
): Promise<ActiveLiveGameBrief[]> {
  if (!isPgConfigured() || !UUID_RE.test(userId)) return []
  const rows = await pgQuery<{
    id: string
    class_id: string
    class_name: string | null
    join_code: string
    game_kind: string
    phase: string
    player_count: number
    path_title: string | null
    created_at: string
  }>(
    `select g.id::text,
            g.class_id::text as class_id,
            c.name as class_name,
            g.join_code,
            g.game_kind,
            g.phase,
            (select count(*)::int from public.class_live_game_players p where p.game_id = g.id) as player_count,
            coalesce(lp.path_json->>'title', '') as path_title,
            g.created_at::text
     from public.class_live_games g
     join public.classes c on c.id = g.class_id
     join public.class_members cm on cm.class_id = g.class_id and cm.user_id = $1::uuid
     left join public.lesson_learning_paths lp on lp.id = g.path_id
     where g.status = 'live'
       and g.created_at > timezone('utc'::text, now()) - interval '12 hours'
       and g.teacher_id <> $1::uuid
     order by g.created_at desc
     limit 10`,
    [userId]
  ).catch(() => [])

  return rows.map((r) => ({
    id: r.id,
    classId: r.class_id,
    className: String(r.class_name ?? '').trim() || 'Lớp học',
    joinCode: r.join_code,
    gameKind: normalizeGameKind(r.game_kind),
    phase: normalizeGamePhase(r.phase),
    playerCount: Number(r.player_count ?? 0),
    pathTitle: String(r.path_title ?? '').trim() || 'Trò chơi trên lớp',
    createdAt: String(r.created_at ?? ''),
  }))
}
