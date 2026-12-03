import type { AppUser } from '@/lib/auth/app-user'
import type { NextRequest } from 'next/server'
import { getEmailSessionUser } from '@/lib/auth/email-session-user'
import type { SignupSource } from '@/lib/auth/signup-source'
import {
  createGuestSessionId,
  readGuestSessionIdFromRequestStrictOrLoose,
} from '@/lib/messaging/guest-auth-session'
import { readGuestAccountIdFromRequest } from '@/lib/messaging/guest-account-session'
import { mergeGuestSessionConversationToAccount } from '@/lib/messaging/guest-account-merge'
import { completeGuestEmailAuth } from '@/lib/messaging/complete-guest-email-auth'
import {
  findGuestAccountIdByEmailPg,
  guestShopAccountIsLockedPg,
  insertGuestAccountPg,
  updateGuestAccountLastLoginPg,
  upsertGuestIdentityPg,
} from '@/lib/db/messaging-guest-pg'
import { isPgConfigured } from '@/lib/db/pool'

export async function resolveGuestIdentity(request: NextRequest, opts?: { mint?: boolean }) {
  const user = await getEmailSessionUser()
  const accountFromRequest = readGuestAccountIdFromRequest(request)

  if (user?.id) {
    return {
      user,
      externalThreadId: accountFromRequest || user.id,
      linkedUserId: user.id,
      guestAccountId: accountFromRequest,
      newSessionId: null as string | null,
    }
  }

  if (accountFromRequest) {
    return {
      user: null,
      externalThreadId: accountFromRequest,
      linkedUserId: null,
      guestAccountId: accountFromRequest,
      newSessionId: null as string | null,
    }
  }

  const existingSessionId = readGuestSessionIdFromRequestStrictOrLoose(request)
  if (existingSessionId) {
    return {
      user: null,
      externalThreadId: existingSessionId,
      linkedUserId: null,
      guestAccountId: null as string | null,
      newSessionId: null as string | null,
    }
  }

  if (opts?.mint === false) {
    return {
      user: null,
      externalThreadId: '',
      linkedUserId: null,
      guestAccountId: null as string | null,
      newSessionId: null as string | null,
    }
  }

  const newSessionId = createGuestSessionId()
  return {
    user: null,
    externalThreadId: newSessionId,
    linkedUserId: null,
    guestAccountId: null as string | null,
    newSessionId,
  }
}

function normalizeEmail(v: string): string {
  return v.trim().toLowerCase()
}

export async function upsertGuestAccountForGoogleIdentity(
  partnerId: string,
  request: NextRequest,
  user: AppUser | null,
  opts?: { signupSource?: SignupSource; partnerSlug?: string | null }
): Promise<string | null> {
  if (!user?.email) return null
  if (!isPgConfigured()) return null
  const email = normalizeEmail(user.email)
  if (await guestShopAccountIsLockedPg(partnerId, email)) return null
  const nowIso = new Date().toISOString()
  let accountId: string | undefined

  try {
    let id: string | null = await findGuestAccountIdByEmailPg(partnerId, email)
    if (!id) {
      id = await insertGuestAccountPg({
        partnerId,
        emailRaw: user.email!,
        emailNormalized: email,
        firstVerifiedAt: nowIso,
        lastLoginAt: nowIso,
      })
    } else {
      await updateGuestAccountLastLoginPg(id, nowIso)
    }
    if (id) {
      const identityOk = await upsertGuestIdentityPg({
        partnerId,
        guestAccountId: id,
        provider: 'google',
        providerSubject: email,
      })
      if (identityOk) {
        accountId = id
      }
    }
  } catch (e) {
    console.warn('[guest] upsertGuestAccountForGoogleIdentity PG failed', e)
  }

  const anonymousSessionId = readGuestSessionIdFromRequestStrictOrLoose(request)
  if (anonymousSessionId && accountId) {
    await mergeGuestSessionConversationToAccount(partnerId, anonymousSessionId, accountId)
  }
  if (accountId && user?.id) {
    await mergeGuestSessionConversationToAccount(partnerId, user.id, accountId)
  }
  if (accountId && user?.email) {
    await completeGuestEmailAuth({
      partnerId,
      email: user.email,
      guestAccountId: accountId,
      signupSource: opts?.signupSource ?? 'partner_website',
      partnerSlug: opts?.partnerSlug,
    })
  }
  return accountId ?? null
}
