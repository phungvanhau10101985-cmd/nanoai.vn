import type { Metadata } from 'next'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { gradeLevelLabel } from '@/app/tao-giao-trinh/lib/curriculum-subjects'
import {
  CURRICULUM_BEHAVIOR_SECTIONS,
  curriculumBehaviorGroupLabel,
  curriculumBehaviorSectionLabel,
  formatBehaviorDuration,
  formatReturnLag,
  isCurriculumBehaviorSectionKey,
  type CurriculumBehaviorSectionGroup,
} from '@/lib/curriculum/curriculum-behavior'
import {
  ADMIN_CURRICULUM_BEHAVIOR_LIMIT,
  fetchAdminCurriculumBehavior,
  type AdminCurriculumBehaviorReturnFilter,
  type AdminCurriculumBehaviorSort,
} from '@/lib/db/admin-curriculum-behavior-pg'
import { getCurrentWebLocale } from '@/lib/i18n/server'
import { buildMetadata } from '@/lib/seo'
import { ApiStatsDateFilter } from '../api-stats/api-stats-date-filter'
import { ictDayEndIso, ictDayStartIso, ictShiftDays, ictYmd } from '../api-stats/ict-date'
import { CurriculumManageTableScroll } from '../curriculum-manage/curriculum-manage-table-scroll'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = buildMetadata({
  title: 'Hành vi giáo trình',
  description: 'Theo dõi giáo viên có quay lại giáo trình sau khi tạo, thời gian lưu lại và các mục hay mở.',
  path: '/admin/curriculum-behavior',
  noIndex: true,
})

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/

const SUBJECT_LABEL: Record<string, string> = {
  toan: 'Toán',
  'ngu-van': 'Ngữ văn',
  'tieng-anh': 'Tiếng Anh',
  'vat-ly': 'Vật lý',
  'hoa-hoc': 'Hóa học',
  'sinh-hoc': 'Sinh học',
  'lich-su': 'Lịch sử',
  'dia-ly': 'Địa lý',
  gdcd: 'GDCD',
  'tin-hoc': 'Tin học',
  'cong-nghe': 'Công nghệ',
  'am-nhac': 'Âm nhạc',
  'my-thuat': 'Mỹ thuật',
  'the-duc': 'Thể dục',
  khac: 'Khác',
}

function parseReturnFilter(raw: string | undefined): AdminCurriculumBehaviorReturnFilter {
  if (raw === 'returned' || raw === 'not_returned') return raw
  return 'all'
}

function parseSort(raw: string | undefined): AdminCurriculumBehaviorSort {
  if (raw === 'dwell_desc' || raw === 'returns_desc' || raw === 'last_active_desc') return raw
  return 'newest'
}

function brief(value: string | null | undefined, max: number): { shown: string; full: string } {
  const full = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (!full) return { shown: '—', full: '' }
  if (full.length <= max) return { shown: full, full }
  return { shown: `${full.slice(0, max - 1)}…`, full }
}

function groupBadgeClass(group: CurriculumBehaviorSectionGroup): string {
  switch (group) {
    case 'presentation':
      return 'border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-200'
    case 'tools':
      return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200'
    case 'class_activity':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
    default:
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
  }
}

export default async function AdminCurriculumBehaviorPage({
  searchParams = {},
}: {
  searchParams?: {
    from?: string
    to?: string
    q?: string
    returned?: string
    section?: string
    sort?: string
  }
}) {
  const uiLocale = getCurrentWebLocale()
  const localeTag =
    uiLocale === 'en' ? 'en-US' : uiLocale === 'zh' ? 'zh-CN' : uiLocale === 'ja' ? 'ja-JP' : uiLocale === 'ko' ? 'ko-KR' : 'vi-VN'
  const tr = (vi: string, en: string, zh: string, ja: string, ko: string) => {
    if (uiLocale === 'en') return en
    if (uiLocale === 'zh') return zh
    if (uiLocale === 'ja') return ja
    if (uiLocale === 'ko') return ko
    return vi
  }

  const today = ictYmd()
  const fromDate = YMD_RE.test(searchParams.from ?? '') ? String(searchParams.from) : ictShiftDays(-29)
  const toDate = YMD_RE.test(searchParams.to ?? '') ? String(searchParams.to) : today
  const query = (searchParams.q ?? '').trim().slice(0, 80)
  const returnFilter = parseReturnFilter(searchParams.returned)
  const sectionFilter =
    searchParams.section && isCurriculumBehaviorSectionKey(searchParams.section)
      ? searchParams.section
      : ''
  const sort = parseSort(searchParams.sort)

  const result = await fetchAdminCurriculumBehavior({
    fromIso: ictDayStartIso(fromDate),
    toIso: ictDayEndIso(toDate),
    query,
    returnFilter,
    sectionFilter,
    sort,
  })

  const formatDateTime = (iso: string | null) => {
    if (!iso) return '—'
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '—'
    return new Intl.DateTimeFormat(localeTag, {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)
  }

  const buildFilterHref = (overrides: {
    returned?: AdminCurriculumBehaviorReturnFilter
    section?: string
    sort?: AdminCurriculumBehaviorSort
    q?: string
  }) => {
    const params = new URLSearchParams()
    params.set('from', fromDate)
    params.set('to', toDate)
    const nextQ = overrides.q !== undefined ? overrides.q : query
    const nextReturned = overrides.returned !== undefined ? overrides.returned : returnFilter
    const nextSection = overrides.section !== undefined ? overrides.section : sectionFilter
    const nextSort = overrides.sort !== undefined ? overrides.sort : sort
    if (nextQ) params.set('q', nextQ)
    if (nextReturned !== 'all') params.set('returned', nextReturned)
    if (nextSection) params.set('section', nextSection)
    if (nextSort !== 'newest') params.set('sort', nextSort)
    return `/admin/curriculum-behavior?${params.toString()}`
  }

  const extraQuery: Record<string, string> = {}
  if (query) extraQuery.q = query
  if (returnFilter !== 'all') extraQuery.returned = returnFilter
  if (sectionFilter) extraQuery.section = sectionFilter
  if (sort !== 'newest') extraQuery.sort = sort

  const maxSectionOpens = result.sectionStats[0]?.totalOpens ?? 1
  const hasActiveSubFilters = Boolean(query || returnFilter !== 'all' || sectionFilter || sort !== 'newest')

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {tr(
            'Hành vi giáo viên sau khi tạo giáo trình',
            'Teacher behavior after creating curricula',
            '创建课程后的教师行为',
            '教材作成後の教師の行動',
            '교육과정 생성 후 교사 행동',
          )}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {tr(
            'Chỉ tính hành vi của chính giáo viên tạo giáo trình (không tính tài khoản dùng thử khách hay lượt admin mở kiểm tra). Giờ theo Việt Nam.',
            'Tracks only the creator teacher’s own activity on each curriculum (guest trials and admin inspections are excluded). Times are Vietnam time.',
            '仅统计课程创建教师本人的行为（不含访客试用账号和管理员查看）。时间为越南时间。',
            '教材を作成した教師本人の行動のみを集計します（ゲスト試用や管理者の確認は除外）。時刻はベトナム時間。',
            '교육과정을 만든 교사 본인의 활동만 집계합니다(게스트 체험 및 관리자 확인 제외). 시간은 베트남 시간.',
          )}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {tr(
            'Quay lại: các lần tải lại trong 5 phút được gộp thành 1 lượt; mở lại sau ≥ 5 phút hoặc mở sau khi tạo ≥ 15 phút được tính là đã quay lại. Thời gian lưu lại chỉ cộng khi tab đang mở và giáo viên còn tương tác (tự dừng khi chuyển tab hoặc nhàn rỗi quá 10 phút).',
            'Return visits: reloads within 5 minutes are merged into one visit; reopening after ≥ 5 minutes or ≥ 15 minutes after creation counts as a return. Dwell time counts only while the tab is visible and active (pauses when hidden or idle over 10 minutes).',
            '回访：5 分钟内的刷新合并为一次访问；间隔 ≥ 5 分钟再次打开，或在创建 ≥ 15 分钟后打开计为回访。停留时长仅在标签页可见且活跃时累计（切换标签页或空闲超 10 分钟自动暂停）。',
            '再訪：5分以内の再読み込みは1回に統合。5分以上あけて再度開くか、作成から15分以上後に開くと再訪とします。滞在時間はタブが表示中かつ操作がある間のみ計測します（10分無操作で停止）。',
            '재방문: 5분 이내 새로고침은 1회로 합치며, 5분 이상 지나 다시 열거나 생성 15분 이후에 열면 재방문으로 셉니다. 체류 시간은 탭이 보이고 활동 중일 때만 누적됩니다(10분 유휴 시 일시정지).',
          )}
        </p>
      </div>

      <ApiStatsDateFilter
        defaultFrom={fromDate}
        defaultTo={toDate}
        basePath="/admin/curriculum-behavior"
        extraQuery={Object.keys(extraQuery).length > 0 ? extraQuery : undefined}
      />

      <form
        method="get"
        action="/admin/curriculum-behavior"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border/70 bg-card/60 p-4"
      >
        <input type="hidden" name="from" value={fromDate} />
        <input type="hidden" name="to" value={toDate} />

        <div className="min-w-[220px] flex-1 space-y-1.5">
          <label htmlFor="behavior-q" className="text-xs text-muted-foreground">
            {tr('Tìm giáo trình hoặc giáo viên', 'Find curriculum or teacher', '查找课程或教师', '教材・教師を検索', '교육과정 또는 교사 검색')}
          </label>
          <Input
            id="behavior-q"
            name="q"
            defaultValue={query}
            placeholder={tr('Chủ đề, email, tên giáo viên, môn, khối', 'Topic, email, teacher name, subject, grade', '主题、邮箱、教师姓名、科目、年级', '主題、メール、教師名、教科、学年', '주제, 이메일, 교사 이름, 과목, 학년')}
          />
        </div>

        <div className="w-full space-y-1.5 sm:w-44">
          <label htmlFor="behavior-returned" className="text-xs text-muted-foreground">
            {tr('Trạng thái quay lại', 'Return status', '回访状态', '再訪状況', '재방문 여부')}
          </label>
          <select
            id="behavior-returned"
            name="returned"
            defaultValue={returnFilter}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">{tr('Tất cả', 'All', '全部', 'すべて', '전체')}</option>
            <option value="returned">{tr('Đã quay lại', 'Returned', '已回访', '再訪あり', '재방문함')}</option>
            <option value="not_returned">{tr('Chưa quay lại', 'Not returned', '未回访', '未再訪', '미재방문')}</option>
          </select>
        </div>

        <div className="w-full space-y-1.5 sm:w-56">
          <label htmlFor="behavior-section" className="text-xs text-muted-foreground">
            {tr('Mục đã mở', 'Opened section', '已打开模块', '開いた項目', '열어본 항목')}
          </label>
          <select
            id="behavior-section"
            name="section"
            defaultValue={sectionFilter}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">{tr('Tất cả các mục', 'All sections', '全部模块', 'すべての項目', '모든 항목')}</option>
            {CURRICULUM_BEHAVIOR_SECTIONS.map((s) => (
              <option key={s.key} value={s.key}>
                {curriculumBehaviorSectionLabel(s.key, uiLocale)}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full space-y-1.5 sm:w-48">
          <label htmlFor="behavior-sort" className="text-xs text-muted-foreground">
            {tr('Sắp xếp', 'Sort by', '排序', '並び替え', '정렬')}
          </label>
          <select
            id="behavior-sort"
            name="sort"
            defaultValue={sort}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="newest">{tr('Mới tạo nhất', 'Newest created', '最新创建', '作成が新しい順', '최신 생성순')}</option>
            <option value="dwell_desc">{tr('Lưu lại lâu nhất', 'Longest dwell time', '停留最久', '滞在時間が長い順', '체류 시간 긴 순')}</option>
            <option value="returns_desc">{tr('Quay lại nhiều nhất', 'Most return visits', '回访最多', '再訪が多い順', '재방문 많은 순')}</option>
            <option value="last_active_desc">{tr('Hoạt động gần nhất', 'Most recently active', '最近活跃', '最終活動が新しい順', '최근 활동순')}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" className="h-10">
            {tr('Lọc', 'Filter', '筛选', '絞り込む', '필터')}
          </Button>
          {hasActiveSubFilters ? (
            <Button asChild type="button" variant="ghost" size="sm" className="h-10">
              <Link href={`/admin/curriculum-behavior?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`}>
                {tr('Xóa lọc', 'Reset', '重置', 'リセット', '초기화')}
              </Link>
            </Button>
          ) : null}
        </div>
      </form>

      {result.migrationMissing ? (
        <Card className="border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30">
          <CardContent className="pt-6 text-sm text-amber-900 dark:text-amber-200">
            {tr(
              'Chưa áp migration bảng hành vi giáo trình (curriculum_behavior_sessions). Hãy chạy npm run db:migrate:push để bắt đầu lưu thời gian lưu lại và các mục đã mở. Dữ liệu quay lại cũ từ user_opened_curricula vẫn đang hiển thị bên dưới.',
              'The behavior tracking tables have not been migrated yet. Run npm run db:migrate:push to record dwell time and section opens. Historical return signals from user_opened_curricula are still shown below.',
              '尚未应用行为统计表迁移。请运行 npm run db:migrate:push 以记录停留时长和模块打开次数。下方仍显示旧的回访记录。',
              '行動追跡テーブルのマイグレーションが未適用です。npm run db:migrate:push を実行してください。',
              '행동 추적 테이블 마이그레이션이 아직 적용되지 않았습니다. npm run db:migrate:push 를 실행해 주세요.',
            )}
          </CardContent>
        </Card>
      ) : null}

      {result.error ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-destructive">
              {tr('Lỗi', 'Error', '错误', 'エラー', '오류')}: {result.error}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>
                  {tr('Giáo trình đã tạo', 'Curricula created', '已创建课程', '作成された教材', '생성된 교육과정')}
                </CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {result.summary.curricula.toLocaleString(localeTag)}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    `${result.summary.teachers.toLocaleString(localeTag)} giáo viên · ${result.summary.trackedCurricula.toLocaleString(localeTag)} bài có phiên đo`,
                    `${result.summary.teachers.toLocaleString(localeTag)} teachers · ${result.summary.trackedCurricula.toLocaleString(localeTag)} with tracked sessions`,
                    `${result.summary.teachers.toLocaleString(localeTag)} 位教师 · ${result.summary.trackedCurricula.toLocaleString(localeTag)} 份有会话记录`,
                    `${result.summary.teachers.toLocaleString(localeTag)} 名の教師 · ${result.summary.trackedCurricula.toLocaleString(localeTag)} 件を計測`,
                    `교사 ${result.summary.teachers.toLocaleString(localeTag)}명 · 세션 측정 ${result.summary.trackedCurricula.toLocaleString(localeTag)}건`,
                  )}
                </p>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>
                  {tr('Tỷ lệ giáo viên quay lại', 'Teacher return rate', '教师回访率', '教師の再訪率', '교사 재방문율')}
                </CardDescription>
                <CardTitle className="text-2xl tabular-nums text-emerald-700 dark:text-emerald-400">
                  {result.summary.returnRatePct}%
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    `${result.summary.returnedCurricula}/${result.summary.curricula} giáo trình`,
                    `${result.summary.returnedCurricula}/${result.summary.curricula} curricula`,
                    `${result.summary.returnedCurricula}/${result.summary.curricula} 份课程`,
                    `${result.summary.returnedCurricula}/${result.summary.curricula} 件の教材`,
                    `${result.summary.returnedCurricula}/${result.summary.curricula}개 교육과정`,
                  )}
                  {result.summary.returnedLegacyCurricula > 0
                    ? tr(
                        ` (${result.summary.returnedTrackedCurricula} đo mới · ${result.summary.returnedLegacyCurricula} cũ)`,
                        ` (${result.summary.returnedTrackedCurricula} tracked · ${result.summary.returnedLegacyCurricula} legacy)`,
                        `（新记录 ${result.summary.returnedTrackedCurricula} · 旧记录 ${result.summary.returnedLegacyCurricula}）`,
                        `（計測 ${result.summary.returnedTrackedCurricula}・旧 ${result.summary.returnedLegacyCurricula}）`,
                        ` (신규 ${result.summary.returnedTrackedCurricula} · 기존 ${result.summary.returnedLegacyCurricula})`,
                      )
                    : ''}
                </p>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>
                  {tr('Thời gian lưu lại TB / bài', 'Avg dwell time / curriculum', '平均停留时长 / 课', '平均滞在時間 / 教材', '평균 체류 시간 / 과정')}
                </CardDescription>
                <CardTitle className="text-2xl tabular-nums text-violet-700 dark:text-violet-300">
                  {formatBehaviorDuration(result.summary.avgDwellSeconds, uiLocale)}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {tr('Tổng', 'Total', '总计', '合計', '합계')}:{' '}
                  {formatBehaviorDuration(result.summary.totalDwellSeconds, uiLocale)}
                  {result.summary.avgReturnDwellSeconds > 0
                    ? ` · ${tr('TB khi quay lại', 'Avg return', '回访均值', '再訪平均', '재방문 평균')}: ${formatBehaviorDuration(result.summary.avgReturnDwellSeconds, uiLocale)}`
                    : ''}
                </p>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>
                  {tr('Mục giáo viên hay mở nhất', 'Most-opened section', '最常打开模块', '最もよく開かれる項目', '가장 많이 연 항목')}
                </CardDescription>
                <CardTitle className="truncate text-xl">
                  {result.summary.topSectionKey
                    ? curriculumBehaviorSectionLabel(result.summary.topSectionKey, uiLocale)
                    : '—'}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    `${result.summary.totalSectionOpens.toLocaleString(localeTag)} lượt mở mục`,
                    `${result.summary.totalSectionOpens.toLocaleString(localeTag)} total section opens`,
                    `共 ${result.summary.totalSectionOpens.toLocaleString(localeTag)} 次打开`,
                    `合計 ${result.summary.totalSectionOpens.toLocaleString(localeTag)} 回開かれました`,
                    `총 ${result.summary.totalSectionOpens.toLocaleString(localeTag)}회 열람`,
                  )}
                </p>
              </CardHeader>
            </Card>
          </div>

          {/* Xếp hạng các mục giáo viên hay mở trong giáo trình */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {tr(
                  'Các mục giáo viên hay mở trong giáo trình',
                  'Sections teachers open most inside curricula',
                  '教师在课程中最常打开的功能',
                  '教材内で教師がよく開く項目',
                  '교사가 교육과정 안에서 자주 여는 항목',
                )}
              </CardTitle>
              <CardDescription>
                {tr(
                  'Bấm vào một mục để lọc danh sách giáo trình bên dưới theo đúng mục đó. Những mục ít mở hoặc chưa mở là gợi ý để tối ưu vị trí nút / trải nghiệm.',
                  'Click any section to filter the table below. Rarely or never opened sections highlight opportunities to simplify or improve discoverability.',
                  '点击任一模块可按该模块筛选下方课程表。打开较少或未打开的模块可用于优化入口与体验。',
                  '項目をクリックすると下の表を絞り込めます。開かれていない項目はUI改善のヒントになります。',
                  '항목을 클릭하면 아래 표가 해당 항목으로 필터링됩니다. 열람이 적은 항목은 UX 최적화 포인트입니다.',
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.sectionStats.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  {tr(
                    'Chưa có dữ liệu mở mục nào trong khoảng ngày này. Khi giáo viên mở giáo trình và bấm vào các công cụ (Bảng trắng, Bản chữ & Phiếu BT, Giao diện học sinh, Trò chơi, Ôn tập...), bảng xếp hạng sẽ tự cập nhật tại đây.',
                    'No section-open events recorded in this date range yet. Once teachers open curricula and use tools, the ranking will appear here.',
                    '该日期范围内尚无模块打开记录。教师打开课程并使用各功能后，此处将自动更新排名。',
                    'この期間にはまだ項目オープンの記録がありません。教師が教材を使うとここに集計されます。',
                    '이 기간에 아직 항목 열람 기록이 없습니다. 교사가 교육과정을 사용하면 여기에 집계됩니다.',
                  )}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {result.sectionStats.map((stat) => {
                    const widthPct = Math.max(4, Math.round((stat.totalOpens / maxSectionOpens) * 100))
                    const isSelected = sectionFilter === stat.sectionKey
                    return (
                      <Link
                        key={stat.sectionKey}
                        href={buildFilterHref({ section: isSelected ? '' : stat.sectionKey })}
                        className={`block rounded-lg border px-3 py-2 transition-colors hover:bg-muted/40 ${
                          isSelected
                            ? 'border-violet-500 bg-violet-500/[0.06]'
                            : 'border-border/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="font-medium">
                              {curriculumBehaviorSectionLabel(stat.sectionKey, uiLocale)}
                            </span>
                            <span
                              className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${groupBadgeClass(stat.group)}`}
                            >
                              {curriculumBehaviorGroupLabel(stat.group, uiLocale)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs tabular-nums text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              {stat.totalOpens.toLocaleString(localeTag)}{' '}
                              {tr('lượt mở', 'opens', '次', '回', '회')}
                            </span>
                            <span>
                              {stat.curriculaCount} {tr('bài', 'curricula', '课', '教材', '과정')} ({stat.shareOfCurriculaPct}%)
                            </span>
                            <span>
                              {stat.teacherCount} {tr('GV', 'teachers', '位教师', '名', '명')}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-violet-600/85 dark:bg-violet-400"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}

              {result.unusedSectionKeys.length > 0 ? (
                <div className="border-t pt-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    {tr(
                      `Chưa có lượt mở trong khoảng này (${result.unusedSectionKeys.length} mục):`,
                      `No opens in this range (${result.unusedSectionKeys.length} sections):`,
                      `该范围内暂无打开（${result.unusedSectionKeys.length} 项）：`,
                      `この期間に未利用の項目（${result.unusedSectionKeys.length} 件）：`,
                      `이 기간에 열람 없는 항목 (${result.unusedSectionKeys.length}개):`,
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.unusedSectionKeys.map((key) => (
                      <Badge key={key} variant="outline" className="text-[11px] font-normal text-muted-foreground">
                        {curriculumBehaviorSectionLabel(key, uiLocale)}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {result.scanTruncated || result.truncated ? (
            <p className="text-sm text-muted-foreground">
              {result.truncated
                ? tr(
                    `Đang hiện ${ADMIN_CURRICULUM_BEHAVIOR_LIMIT}/${result.totalMatchedRows} giáo trình khớp bộ lọc. Thu hẹp khoảng ngày hoặc từ khóa để xem chi tiết hơn.`,
                    `Showing ${ADMIN_CURRICULUM_BEHAVIOR_LIMIT} of ${result.totalMatchedRows} matching curricula. Narrow the date range or search query to see more.`,
                    `正在显示符合条件的 ${ADMIN_CURRICULUM_BEHAVIOR_LIMIT}/${result.totalMatchedRows} 份课程。`,
                    `一致した ${result.totalMatchedRows} 件のうち ${ADMIN_CURRICULUM_BEHAVIOR_LIMIT} 件を表示しています。`,
                    `일치하는 ${result.totalMatchedRows}건 중 ${ADMIN_CURRICULUM_BEHAVIOR_LIMIT}건을 표시합니다.`,
                  )
                : tr(
                    'Đang tổng hợp trên tối đa 1.000 giáo trình mới nhất trong khoảng ngày đã chọn.',
                    'Aggregating across up to the 1,000 newest curricula in the selected date range.',
                    '当前按所选日期范围内最新的 1,000 份课程汇总。',
                    '選択期間の最新最大1,000件の教材を集計しています。',
                    '선택한 기간의 최신 최대 1,000개 교육과정을 집계했습니다.',
                  )}
            </p>
          ) : null}

          <Card>
            <CardContent className="pt-3">
              <CurriculumManageTableScroll
                scrollLabel={tr(
                  'Cuộn ngang bảng hành vi giáo trình',
                  'Scroll the curriculum behavior table sideways',
                  '横向滚动课程行为表',
                  '教材行動表を横にスクロール',
                  '교육과정 행동 표를 가로로 스크롤',
                )}
              >
                <Table
                  containerClassName="w-max min-w-full overflow-visible"
                  className="w-max min-w-full [&_td]:align-top [&_th]:whitespace-nowrap"
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tr('Mở', 'Open', '打开', '開く', '열기')}</TableHead>
                      <TableHead>{tr('Tạo lúc', 'Created', '创建时间', '作成', '만든 시각')}</TableHead>
                      <TableHead>{tr('Giáo trình', 'Curriculum', '课程', '教材', '교육과정')}</TableHead>
                      <TableHead>{tr('Giáo viên tạo', 'Creator teacher', '创建教师', '作成教師', '만든 교사')}</TableHead>
                      <TableHead>{tr('Quay lại', 'Returned', '是否回访', '再訪', '재방문')}</TableHead>
                      <TableHead className="text-right">{tr('Thời gian lưu lại', 'Dwell time', '停留时长', '滞在時間', '체류 시간')}</TableHead>
                      <TableHead>{tr('Hoạt động gần nhất', 'Last activity', '最近活跃', '最終活動', '최근 활동')}</TableHead>
                      <TableHead>{tr('Tiết đã mở', 'Lessons opened', '已开课时', '開いた時限', '열어본 차시')}</TableHead>
                      <TableHead>{tr('Các mục đã mở trong giáo trình', 'Sections opened inside curriculum', '打开的模块', '開いた項目', '열어본 항목')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                          {tr(
                            'Không có giáo trình nào khớp bộ lọc trong khoảng này.',
                            'No curricula match these filters in this date range.',
                            '该范围内没有符合条件的课程。',
                            'この条件に一致する教材はありません。',
                            '이 조건에 맞는 교육과정이 없습니다.',
                          )}
                        </TableCell>
                      </TableRow>
                    ) : (
                      result.rows.map((row) => {
                        const topic = brief(row.topic, 44)
                        const subject = SUBJECT_LABEL[row.subjectId.trim()] || row.subjectId || '—'
                        const grade = gradeLevelLabel(row.gradeLevelId, 'vi') || '—'
                        const creatorName = brief(row.fullName || row.email, 26)
                        const creatorMail = brief(row.email && row.fullName ? row.email : '', 30)
                        const returnLag = formatReturnLag(row.createdAt, row.behavior.lastReturnAt, uiLocale)
                        const shownSections = row.sections.slice(0, 5)
                        const hiddenSectionCount = Math.max(0, row.sections.length - shownSections.length)
                        const fullSectionsTooltip = row.sections
                          .map((s) => `${curriculumBehaviorSectionLabel(s.sectionKey, uiLocale)} ×${s.openCount}`)
                          .join(' · ')
                        const lessonsText =
                          row.behavior.lessonsOpened.length > 0
                            ? `${row.behavior.lessonsOpened.map((n) => `T${n}`).join(', ')} / ${row.numLessons}`
                            : '—'

                        return (
                          <TableRow key={row.id}>
                            <TableCell className="whitespace-nowrap">
                              <form method="post" action={`/admin/curriculum-manage/open/${row.id}`} target="_blank">
                                <Button type="submit" size="sm" variant="outline">
                                  {tr('Mở', 'Open', '打开', '開く', '열기')}
                                </Button>
                              </form>
                            </TableCell>
                            <TableCell className="whitespace-nowrap tabular-nums">
                              {formatDateTime(row.createdAt)}
                            </TableCell>
                            <TableCell className="max-w-[18rem]">
                              <div className="truncate font-medium" title={topic.full || undefined}>
                                {topic.shown}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                {subject} · {grade} · {row.numLessons} {tr('tiết', 'lessons', '课时', '時', '차시')}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[14rem]">
                              <div className="truncate font-medium" title={creatorName.full || undefined}>
                                {creatorName.shown}
                              </div>
                              {creatorMail.full ? (
                                <div className="truncate text-xs text-muted-foreground" title={creatorMail.full}>
                                  {creatorMail.shown}
                                </div>
                              ) : null}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {row.behavior.hasReturned ? (
                                <div>
                                  <Badge variant={row.behavior.returnSource === 'tracked' ? 'success' : 'secondary'}>
                                    {row.behavior.returnSource === 'tracked'
                                      ? tr(
                                          `Đã quay lại · ${row.behavior.returnVisits} lần`,
                                          `Returned · ${row.behavior.returnVisits}×`,
                                          `已回访 · ${row.behavior.returnVisits}次`,
                                          `再訪 · ${row.behavior.returnVisits}回`,
                                          `재방문 · ${row.behavior.returnVisits}회`,
                                        )
                                      : tr('Quay lại (ghi nhận cũ)', 'Returned (legacy)', '回访（旧记录）', '再訪（旧記録）', '재방문(기존 기록)')}
                                  </Badge>
                                  {returnLag ? (
                                    <div className="mt-1 text-xs text-muted-foreground">{returnLag}</div>
                                  ) : null}
                                </div>
                              ) : (
                                <div>
                                  <Badge variant="outline" className="text-muted-foreground">
                                    {tr('Chưa quay lại', 'Not returned', '未回访', '未再訪', '미재방문')}
                                  </Badge>
                                  {row.behavior.totalVisits > 0 ? (
                                    <div className="mt-1 text-xs text-muted-foreground">
                                      {tr('Chỉ mở lúc tạo', 'Creation visit only', '仅创建时查看', '作成時のみ閲覧', '생성 시에만 열람')}
                                    </div>
                                  ) : null}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">
                              <div className="font-semibold text-foreground">
                                {formatBehaviorDuration(row.behavior.totalDwellSeconds, uiLocale)}
                              </div>
                              {row.behavior.totalVisits > 0 ? (
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                  {row.behavior.totalVisits} {tr('lượt vào', 'visits', '次访问', '回', '방문')}
                                  {row.behavior.returnDwellSeconds > 0
                                    ? ` · ${tr('quay lại', 'return', '回访', '再訪', '재방문')} ${formatBehaviorDuration(row.behavior.returnDwellSeconds, uiLocale)}`
                                    : ''}
                                </div>
                              ) : (
                                <div className="mt-0.5 text-xs text-muted-foreground">
                                  {tr('Chưa ghi phiên', 'No tracked session', '暂无会话', '未計測', '세션 없음')}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="whitespace-nowrap tabular-nums text-sm">
                              {formatDateTime(row.behavior.lastActivityAt)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                              {lessonsText}
                            </TableCell>
                            <TableCell className="min-w-[20rem] max-w-[28rem]">
                              {shownSections.length === 0 ? (
                                <span className="text-xs text-muted-foreground">—</span>
                              ) : (
                                <div className="flex flex-wrap gap-1.5" title={fullSectionsTooltip}>
                                  {shownSections.map((s) => (
                                    <Badge
                                      key={s.sectionKey}
                                      variant="secondary"
                                      className="gap-1 font-normal text-xs"
                                    >
                                      <span>{curriculumBehaviorSectionLabel(s.sectionKey, uiLocale)}</span>
                                      <span className="font-semibold tabular-nums text-violet-700 dark:text-violet-300">
                                        ×{s.openCount}
                                      </span>
                                    </Badge>
                                  ))}
                                  {hiddenSectionCount > 0 ? (
                                    <Badge variant="outline" className="text-xs text-muted-foreground">
                                      +{hiddenSectionCount}
                                    </Badge>
                                  ) : null}
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </CurriculumManageTableScroll>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
