import type { ReactNode } from 'react'
import { Metadata } from 'next'
import { Toaster } from '@/components/ui/toaster'
import { buildMetadata } from '@/lib/seo'
import { StepUpOtpProvider, StepUpStatusBanner } from '@/components/auth/step-up-otp-provider'

export const metadata: Metadata = buildMetadata({
  title: 'Bảng điều khiển',
  description: 'Quản lý tài khoản, xem lịch sử và credits.',
  path: '/dashboard',
  noIndex: true,
})

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <StepUpOtpProvider scope="account">
      <div className="container max-w-screen-2xl space-y-4 py-4 [:is(html[data-shop-inbox])_&]:flex [:is(html[data-shop-inbox])_&]:min-h-0 [:is(html[data-shop-inbox])_&]:flex-col [:is(html[data-shop-inbox])_&]:overflow-hidden [:is(html[data-shop-inbox])_&]:space-y-0 [:is(html[data-shop-inbox])_&]:max-md:h-[calc(var(--shop-inbox-viewport-height,100dvh)-var(--shop-inbox-header-height,3rem)-var(--shop-inbox-bottom-inset,4.75rem))] [:is(html[data-shop-inbox])_&]:max-md:gap-1 [:is(html[data-shop-inbox])_&]:max-md:px-2 [:is(html[data-shop-inbox])_&]:max-md:py-1 [:is(html[data-shop-inbox])_&]:md:h-[calc(100dvh-var(--shop-inbox-header-height,4.25rem))] [:is(html[data-shop-inbox])_&]:md:gap-2 [:is(html[data-shop-inbox])_&]:md:py-2">
        <StepUpStatusBanner />
        {children}
      </div>
      <Toaster />
    </StepUpOtpProvider>
  )
}
