import Link from 'next/link'
import Image from 'next/image'
import { headers } from 'next/headers'
import type { AppUser } from '@/lib/auth/app-user'
import { readLoginNextFromHeaders } from '@/lib/auth/app-request-headers'
import { Button } from '@/components/ui/button'
import { getUserOrBypass } from '@/lib/auth'
import { MobileHubHistoryButton } from './mobile-hub-history-button'
import { SITE_HEADER_BACK_SLOT_ID } from './site-header-back-slot'
import { SiteHeaderDefaultBackButton } from './site-header-default-back'
import { HeaderUserMenu } from './header-user-menu'
import { LocaleSwitcher } from './locale-switcher'
import { LayoutGrid } from 'lucide-react'
import { NotificationBell } from './notification-bell'
import { LoginNavButton } from './login-nav-button'
import { CurriculumDetachedWindowBridge } from './curriculum-detached-window-bridge'
import { getServerDictionary, getCurrentWebLocale } from '@/lib/i18n/server'
import { getDictionary, type Dictionary } from '@/lib/i18n/dictionaries'
import { getProfileRoleWithFallback, readUserDashboardFromPg } from '@/lib/db/read-user-dashboard-pg'
import { getCreditBalanceByUserId } from '@/lib/db/credits-balance'

export async function Header() {
  const { t } = getServerDictionary()
  const locale = getCurrentWebLocale()
  const pathWithQuery = readLoginNextFromHeaders((name) => headers().get(name))
  const initialPath = pathWithQuery.split('?')[0] || '/'
  const clientDictionary: Dictionary = getDictionary(locale)

  let user: AppUser | null = null
  let credits = 0
  let isAdmin = false
  let isGuestTrialUser = false

  try {
    user = await getUserOrBypass()
  } catch (err) {
    console.error('[Header] getUserOrBypass failed, showing logged-out shell', err)
  }

  if (user) {
    isGuestTrialUser = String(user.email ?? '').includes('@guest.nanoai.local')
    try {
      const fromPg = await readUserDashboardFromPg(user.id)
      if (fromPg !== null) {
        credits = isGuestTrialUser ? 0 : fromPg.credits
        isAdmin = fromPg.isAdmin
      } else {
        try {
          credits = isGuestTrialUser ? 0 : await getCreditBalanceByUserId(user.id)
        } catch {
          credits = 0
        }
        const role = await getProfileRoleWithFallback(user.id)
        isAdmin = role === 'admin'
      }
    } catch (err) {
      console.warn('[Header] DB fetch for user dashboard failed, using defaults', err)
    }
  }

  return (
    <header data-nanoai-chrome="" className="sticky top-0 z-50 w-full border-b border-border/60 bg-background [--site-header-height:3rem] backdrop-blur-xl supports-[backdrop-filter]:bg-background/65 md:bg-background/95 md:shadow-sm md:[--site-header-height:3.75rem] lg:[--site-header-height:4rem]">
      <div className="container mx-auto max-w-7xl px-3 py-2 sm:px-6 lg:px-8 lg:py-2.5 xl:px-10">
        <div className="flex items-center justify-between gap-2 sm:gap-3.5 lg:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 md:max-w-none md:flex-none md:gap-3.5 lg:gap-4">
            <div id={SITE_HEADER_BACK_SLOT_ID} className="contents" />
            <SiteHeaderDefaultBackButton label={t.creationSidebar.back} initialPath={initialPath} />
            <MobileHubHistoryButton />
            <Link href="/" className="group flex min-w-0 shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 bg-card/90 shadow-sm transition-transform duration-200 group-hover:scale-[1.02] lg:h-9 lg:w-9">
                <Image
                  src="/icons/icon-192x192.png"
                  alt={t.app.siteName}
                  width={24}
                  height={24}
                  priority
                  unoptimized
                  className="rounded-md lg:h-6 lg:w-6"
                />
              </span>
              <span className="min-w-0 truncate text-sm font-semibold tracking-tight sm:text-base lg:text-lg">{t.app.siteName}</span>
            </Link>
            <LocaleSwitcher currentLocale={locale} />
            <nav className="hidden items-center lg:flex">
              <Link href="/dashboard">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 gap-1.5 rounded-lg px-3 text-sm shadow-sm"
                >
                  <LayoutGrid className="h-4 w-4" />
                  {t.app.toolHub}
                </Button>
              </Link>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {user && !isGuestTrialUser ? <CurriculumDetachedWindowBridge /> : null}
            <span id="nanoai-is-admin" data-admin={isAdmin ? '1' : '0'} hidden />
            {user ? (
              <>
                {!isGuestTrialUser && <NotificationBell t={clientDictionary} locale={locale} />}
                <HeaderUserMenu user={user} credits={credits} isAdmin={isAdmin} t={clientDictionary} />
              </>
            ) : (
              <LoginNavButton label={t.app.login} className="rounded-lg px-2.5 py-1.5 text-xs md:h-11 md:px-3 md:py-0 md:text-sm" />
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
