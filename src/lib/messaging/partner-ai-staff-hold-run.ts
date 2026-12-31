import type { Json } from '@/types/database.types'
import { mergeCustomerCareMessageRawPayloadPatchPg } from '@/lib/db/customer-care-pg'
import { cancelPendingAiJobsForConversationPg, insertPartnerAiJobPg } from '@/lib/db/messaging-partner-ai-jobs-pg'
import { fetchHeldInboundPg, fetchStaffTalkTimesPg } from '@/lib/db/messaging-staff-talk-pg'
import {
  planStaffHoldRelease,
  staffHoldFromPayload,
  staffHoldUntil,
  type StaffHoldNote,
} from '@/lib/messaging/partner-ai-staff-hold'

type HeldTurn = { partnerId: string; conversationId: string; messageId: string; note: StaffHoldNote }

/** Nhân viên vừa nhắn trong chat này: cất tin khách lại, hẹn lượt trả lời. Trả true khi AI phải nhường. */
export async function holdForStaff(turn: HeldTurn): Promise<boolean> {
  try {
    const times = await fetchStaffTalkTimesPg(turn.conversationId)
    const until = times ? staffHoldUntil({ ...times, now: Date.now() }) : null
    if (!until) return false
    await mergeCustomerCareMessageRawPayloadPatchPg(turn.messageId, {
      staff_hold: { ...turn.note, until: new Date(until).toISOString() },
    })
    await cancelPendingAiJobsForConversationPg(turn.conversationId)
    const job = await insertPartnerAiJobPg({
      partnerId: turn.partnerId,
      conversationId: turn.conversationId,
      triggerMessageId: turn.messageId,
      runAtIso: new Date(until).toISOString(),
    })
    return Boolean(job?.id)
  } catch (e) {
    console.warn('[staff-hold] hold', e instanceof Error ? e.message : e)
    return false
  }
}

/**
 * Hết 10 phút nhân viên chưa trả lời: cho tin đi lại đúng luồng như lúc khách vừa gửi.
 * Trả false khi tin này không phải tin đang nhường.
 */
export async function releaseStaffHold(turn: Omit<HeldTurn, 'note'>, raw: Json | null): Promise<boolean> {
  if (!staffHoldFromPayload(raw)) return false
  const rows = await fetchHeldInboundPg(turn.conversationId)
  const notes = rows.flatMap((row) => staffHoldFromPayload(row.raw_payload) ?? [])
  if (!notes.length) return false
  for (const row of rows) {
    await mergeCustomerCareMessageRawPayloadPatchPg(row.id, { staff_hold: { released_at: new Date().toISOString() } })
  }
  /** Đọc ảnh mất vài chục giây, không để khách khác phải chờ. */
  void (async () => {
    try {
      for (const note of planStaffHoldRelease(notes)) {
        if (note.kind === 'photo') {
          const { resumeHeldGuestImage } = await import('@/lib/messaging/widget-guest-post')
          await resumeHeldGuestImage(note.input as Parameters<typeof resumeHeldGuestImage>[0])
        } else {
          const { handlePartnerInboundForAi } = await import('@/lib/messaging/partner-ai-inbound')
          await handlePartnerInboundForAi(note.input as Parameters<typeof handlePartnerInboundForAi>[0])
        }
      }
    } catch (e) {
      console.warn('[staff-hold] release', e instanceof Error ? e.message : e)
      await insertPartnerAiJobPg({
        partnerId: turn.partnerId,
        conversationId: turn.conversationId,
        triggerMessageId: turn.messageId,
        runAtIso: new Date().toISOString(),
      })
    }
  })()
  return true
}
