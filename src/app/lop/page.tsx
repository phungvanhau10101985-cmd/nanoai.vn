import { FeatureCatalogPublicOffer } from '@/components/catalog/feature-catalog-public-offer'
import { getUserOrBypass } from '@/lib/auth'
import { isCatalogShopper } from '@/lib/catalog/catalog-shopper'
import { fetchClassesAsMemberForUserPg, fetchClassesMineListForTeacherPg } from '@/lib/db/classes-pg'
import { countLockedTuitionStudentsByClassPg } from '@/lib/db/class-tuition-pg'
import { listTutoringGraceClassIds } from '@/lib/db/tutoring-package-pg'
import { buildMetadata } from '@/lib/seo'
import { getServerDictionary } from '@/lib/i18n/server'
import Link from 'next/link'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import LopClientPage, { type ClassItem } from './lop-client-page'

export const metadata = buildMetadata({
  title: 'Lớp học',
  description: 'Quản lý lớp học, tạo lớp, tham gia lớp qua mã.',
  path: '/lop',
  keywords: ['lớp học', 'quản lý lớp', 'tham gia lớp'],
})

function mapMineToClassItem(
  c: NonNullable<Awaited<ReturnType<typeof fetchClassesMineListForTeacherPg>>>[number]
): ClassItem {
  return {
    id: c.id,
    name: c.name,
    join_code: c.join_code,
    grade_level_id: c.grade_level_id,
    subject_label: c.subject_label,
    teacher_display_name: c.teacher_display_name,
    schools: c.school_name ? { name: c.school_name } : null,
    classKind: c.class_kind,
  }
}

export default async function LopPage() {
  const user = await getUserOrBypass()
  if (!isCatalogShopper(user)) {
    return (
      <div className="app-shell">
        <FeatureCatalogPublicOffer path="/lop" />
      </div>
    )
  }

  const tutoringGrace = await listTutoringGraceClassIds(user.id)
  const myRows = await fetchClassesMineListForTeacherPg(user.id)
  const memberRows = await fetchClassesAsMemberForUserPg(user.id)
  const unpaidByClassId = await countLockedTuitionStudentsByClassPg(
    (myRows ?? []).filter((row) => row.class_kind === 'tutoring').map((row) => row.id)
  )

  const myClasses: ClassItem[] = (myRows ?? []).map(mapMineToClassItem)
  const memberClasses: ClassItem[] = (memberRows ?? []).map(mapMineToClassItem)

  const { locale, t } = await getServerDictionary()

  return (
    <div className="app-shell min-h-screen">
      <CreationToolPageShell currentHref="/lop">
        <div className="mx-auto w-full max-w-2xl pb-8 lg:max-w-3xl lg:pb-10">
          <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between lg:mb-8">
            <h1 className="text-xl font-bold text-foreground lg:text-2xl lg:tracking-tight">{t.classes.myClasses}</h1>
            <div className="flex flex-wrap gap-2 lg:gap-3">
              <Link
                href="/lop/tham-gia"
                className="rounded-lg border border-indigo-300 bg-indigo-100 px-4 py-2 text-sm font-medium text-indigo-950 hover:bg-indigo-200 lg:rounded-xl lg:px-5 lg:py-2.5 lg:shadow-sm"
              >
                {t.classes.joinClassForStudent}
              </Link>
              <Link
                href="/lop/tao"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 lg:rounded-xl lg:px-5 lg:py-2.5 lg:shadow-md lg:transition-shadow lg:hover:shadow-lg"
              >
                {t.classes.createClassForTeacher}
              </Link>
            </div>
          </header>

          {myClasses.length > 0 ? (
            <div className="mb-6 grid gap-2 md:hidden sm:grid-cols-2">
              <Link
                href="/tao-bai-thi"
                className="flex w-full touch-manipulation items-center justify-center rounded-lg border border-sky-300 bg-sky-100 px-4 py-3 text-center text-sm font-semibold text-sky-950 shadow-sm transition-colors hover:bg-sky-200 active:bg-sky-300 dark:border-sky-400/45 dark:bg-sky-950/50 dark:text-sky-50 dark:hover:bg-sky-950/70"
              >
                {t.classes.mobileCreateExam}
              </Link>
              <Link
                href="/tao-bai-tap-ve-nha"
                className="flex w-full touch-manipulation items-center justify-center rounded-lg border border-indigo-300 bg-indigo-100 px-4 py-3 text-center text-sm font-semibold text-indigo-950 shadow-sm transition-colors hover:bg-indigo-200"
              >
                {t.classes.mobileCreateHomework}
              </Link>
              <Link
                href="/tro-choi"
                className="flex w-full touch-manipulation items-center justify-center rounded-lg border border-rose-300 bg-rose-100 px-4 py-3 text-center text-sm font-semibold text-rose-950 shadow-sm transition-colors hover:bg-rose-200 sm:col-span-2 dark:border-rose-400/45 dark:bg-rose-950/50 dark:text-rose-50 dark:hover:bg-rose-950/70"
              >
                {t.tool.classroom_game}
              </Link>
            </div>
          ) : null}

          {tutoringGrace.daysLeft != null ? (
            <div className="mb-4 rounded-xl border border-input bg-card p-4">
              <p className="text-sm text-foreground">
                {t.classes.tutoringGraceBanner.replaceAll('{days}', String(tutoringGrace.daysLeft))}
              </p>
              <Link href="/account/plan#goi-lop-hoc-them" className="mt-2 inline-block text-sm font-medium text-foreground underline">
                {t.classes.tutoringGraceRenew}
              </Link>
            </div>
          ) : tutoringGrace.endingDaysLeft != null ? (
            <div className="mb-4 rounded-xl border border-input bg-card p-4">
              <p className="text-sm text-foreground">
                {tutoringGrace.endingDaysLeft === 0
                  ? t.classes.tutoringPackageEndingToday
                  : t.classes.tutoringPackageEnding.replaceAll('{days}', String(tutoringGrace.endingDaysLeft))}
              </p>
              <Link href="/account/plan#goi-lop-hoc-them" className="mt-2 inline-block text-sm font-medium text-foreground underline">
                {t.classes.tutoringGraceRenew}
              </Link>
            </div>
          ) : null}

          <LopClientPage
            t={t.classes}
            locale={locale}
            myClasses={myClasses}
            memberClasses={memberClasses}
            lockedClassIds={tutoringGrace.classIds}
            unpaidByClassId={unpaidByClassId}
          />
        </div>
      </CreationToolPageShell>
    </div>
  )
}
