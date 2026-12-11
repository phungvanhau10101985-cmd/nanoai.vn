import { buildMetadata } from '@/lib/seo'
import { StudentLiveGameClient } from './student-live-game-client'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return buildMetadata({
    title: 'Tham gia trò chơi lớp học',
    description: 'Trả lời câu hỏi trực tiếp cùng cả lớp.',
    path: '/choi',
    noIndex: true,
  })
}

export default async function StudentLiveGameJoinPage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  return <StudentLiveGameClient code={code} />
}
