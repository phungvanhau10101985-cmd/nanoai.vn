'use client'

import Link from 'next/link'
import { useState } from 'react'
import { BookOpenCheck, CheckCircle2, FolderOpen, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { sanitizeLoginNext } from '@/lib/auth/sanitize-login-next'
import { EmailAuthPanel } from '@/app/auth/login/email-auth-panel'
import { signInWithGoogle } from '@/app/auth/actions'

type Props = {
  defaultNextPath: string
  createNextPath: string
  hasExplicitDeepLink?: boolean
  loginHref: string
  emailAuthEnabled: boolean
  googleAuthEnabled: boolean
  freeBodies: number
  locale: string
}

function makeTr(locale: string) {
  return (vi: string, en: string, zh: string, ja: string, ko: string) => {
    if (locale === 'en') return en
    if (locale === 'zh') return zh
    if (locale === 'ja') return ja
    if (locale === 'ko') return ko
    return vi
  }
}

export function CurriculumInlineAuthCard({
  defaultNextPath,
  createNextPath,
  hasExplicitDeepLink = false,
  loginHref,
  emailAuthEnabled,
  googleAuthEnabled,
  freeBodies,
  locale,
}: Props) {
  const tr = makeTr(locale)
  const initialIntent: 'new' | 'returning' = hasExplicitDeepLink ? 'returning' : 'new'
  const [intent, setIntent] = useState<'new' | 'returning'>(initialIntent)

  const activeNextPath =
    intent === 'new' && !hasExplicitDeepLink ? createNextPath : defaultNextPath
  const safeNextPath = sanitizeLoginNext(activeNextPath)

  return (
    <div
      id="curriculum-quick-auth"
      className="rounded-3xl border border-violet-200/80 bg-card p-5 shadow-xl sm:p-6 dark:border-violet-800/70"
    >
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-muted/70 p-1">
        <button
          type="button"
          onClick={() => setIntent('new')}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:text-[13px] ${
            intent === 'new'
              ? 'bg-background text-violet-700 shadow-sm dark:text-violet-300'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {tr('Giáo viên mới', 'New teacher', '新教师', '新規の先生', '신규 교사')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setIntent('returning')}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:text-[13px] ${
            intent === 'returning'
              ? 'bg-background text-emerald-700 shadow-sm dark:text-emerald-300'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <FolderOpen className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {tr('Đã có tài khoản', 'Returning teacher', '已有账号', '登録済みの先生', '기존 계정')}
          </span>
        </button>
      </div>

      <div className="mb-4 space-y-1">
        <h2 className="text-lg font-bold tracking-tight text-foreground">
          {intent === 'new'
            ? tr(
                'Tạo tài khoản & soạn bài miễn phí ngay',
                'Start creating lessons for free',
                '立即免费创建课程',
                '無料で教材作成を始める',
                '무료로 수업 자료 만들기'
              )
            : tr(
                'Đăng nhập mở lại giáo trình đã lưu',
                'Open your saved curricula',
                '打开已保存的课程',
                '保存済みの教材を開く',
                '저장된 교육과정 열기'
              )}
        </h2>
        <p className="text-xs leading-5 text-muted-foreground">
          {intent === 'new'
            ? tr(
                'Chưa có tài khoản? Bấm Google hoặc nhập Email là hệ thống tự tạo ngay — không cần đặt mật khẩu. Vào thẳng khung tạo giáo trình mới!',
                'No account yet? Continue with Google or Email and we create it automatically — no password needed.',
                '还没有账号？用 Google 或邮箱即可自动创建，无需设置密码。',
                'アカウント不要。Google またはメールで自動作成されます。',
                '계정이 없어도 Google 또는 이메일로 자동 생성됩니다.'
              )
            : tr(
                'Đăng nhập 1 chạm để mở lại toàn bộ giáo trình, slide theo tiết và lớp học đã lưu của Thầy/Cô.',
                'One-click sign-in to reopen your saved curricula, slides, and classes.',
                '一键登录，重新打开您的全部课程、幻灯片和班级。',
                'ワンクリックで保存済みの教材・スライド・クラスを開きます。',
                '한 번의 로그인으로 저장된 교육과정·슬라이드·학급을 다시 엽니다.'
              )}
        </p>
      </div>

      {emailAuthEnabled ? (
        <div className="space-y-4">
          {googleAuthEnabled ? (
            <>
              <form action={signInWithGoogle}>
                <input type="hidden" name="next" value={safeNextPath} />
                <Button
                  type="submit"
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white shadow-md hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
                >
                  <GoogleIcon />
                  <span className="ml-2.5">
                    {tr(
                      'Tiếp tục bằng Google (Nhanh nhất)',
                      'Continue with Google (Fastest)',
                      '使用 Google 继续（最快）',
                      'Google で続ける（最速）',
                      'Google로 계속하기 (가장 빠름)'
                    )}
                  </span>
                </Button>
              </form>
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-[11px] font-medium uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    {tr(
                      'Hoặc dùng Email (mã 6 số / link)',
                      'Or use Email (6-digit code / link)',
                      '或使用邮箱（6位验证码 / 链接）',
                      'またはメール（6桁コード / リンク）',
                      '또는 이메일(6자리 코드 / 링크)'
                    )}
                  </span>
                </div>
              </div>
            </>
          ) : null}
          <EmailAuthPanel nextPath={safeNextPath} tr={tr} />
        </div>
      ) : (
        <Link
          href={loginHref}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm hover:opacity-95"
        >
          {tr('Đăng nhập để bắt đầu', 'Sign in to start', '登录开始使用', 'ログインして始める', '로그인하고 시작하기')}
        </Link>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t pt-3 text-[11px] font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          {tr(
            `Miễn phí ${freeBodies} bài SGK mới/ngày`,
            `${freeBodies} free textbook lessons/day`,
            `每日免费 ${freeBodies} 篇教材课`,
            `毎日 ${freeBodies} 本無料`,
            `매일 ${freeBodies}편 무료`
          )}
        </span>
        <span className="inline-flex items-center gap-1">
          <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
          {tr('2 màn GV & HS độc lập', 'Separate teacher & student views', '师生双屏独立', '教師・生徒2画面', '교사/학생 화면 분리')}
        </span>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
          {tr('Tự lưu kho bài lâu dài', 'Saved to your library', '自动保存课程库', '自動でライブラリ保存', '라이브러리 자동 저장')}
        </span>
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}
