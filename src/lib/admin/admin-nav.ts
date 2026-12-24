import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  Users,
  BarChart3,
  BookOpen,
  FileEdit,
  Flag,
  Download,
  ClipboardCheck,
  GraduationCap,
  Library,
  ShieldCheck,
  Landmark,
  Wallet,
  Receipt,
  MessageCircle,
  Code2,
  Globe,
  KeyRound,
  Table2,
  LayoutDashboard,
  AlertTriangle,
  CircleHelp,
  Heart,
  PieChart,
} from 'lucide-react'
import type { WebLocale } from '@/lib/i18n/config'

export type AdminNavLabel = Record<'vi' | 'en' | 'zh' | 'ja' | 'ko', string>

export type AdminNavItem = {
  href: string
  title: AdminNavLabel
  description: AdminNavLabel
  icon: LucideIcon
  /** Prefix match for nested routes (e.g. /admin/api-stats/*). */
  matchPrefix?: boolean
}

export type AdminNavGroup = {
  id: string
  title: AdminNavLabel
  items: AdminNavItem[]
}

export const ADMIN_OVERVIEW_HREF = '/admin'

export const ADMIN_OVERVIEW_TITLE: AdminNavLabel = {
  vi: 'Tổng quan',
  en: 'Overview',
  zh: '概览',
  ja: '概要',
  ko: '개요',
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'platform',
    title: {
      vi: 'Hệ thống',
      en: 'Platform',
      zh: '系统',
      ja: 'システム',
      ko: '시스템',
    },
    items: [
      {
        href: '/admin/payment-config',
        title: {
          vi: 'Cấu hình nạp tiền / SePay',
          en: 'Top-up / SePay',
          zh: '充值 / SePay',
          ja: '入金 / SePay',
          ko: '충전 / SePay',
        },
        description: {
          vi: 'Số tài khoản, QR SePay, và Secret Key HMAC webhook (whsec_).',
          en: 'Bank account, SePay QR, and HMAC webhook Secret Key (whsec_).',
          zh: '银行账户、SePay 二维码，以及 HMAC webhook Secret Key（whsec_）。',
          ja: '銀行口座・SePay QR・HMAC webhook Secret Key（whsec_）。',
          ko: '은행 계좌, SePay QR, HMAC 웹훅 Secret Key(whsec_).',
        },
        icon: Landmark,
      },
      {
        href: '/admin/credit-deposit-stats',
        title: {
          vi: 'Thống kê nạp credit',
          en: 'Credit top-ups',
          zh: '充值统计',
          ja: 'チャージ統計',
          ko: '충전 통계',
        },
        description: {
          vi: 'Mã đơn nạp chờ xác nhận (bấm hai lần), lịch sử đã xong, thống kê ngày / tháng / năm.',
          en: 'Pending top-up codes (confirm twice), completed history, day / month / year stats.',
          zh: '待确认充值单号（需确认两次）、已完成记录，以及日 / 月 / 年统计。',
          ja: '確認待ちのチャージ注文番号（2回確認）、完了履歴、日 / 月 / 年の統計。',
          ko: '확인 대기 충전 주문번호(두 번 확인), 완료 내역, 일 / 월 / 년 통계.',
        },
        icon: Wallet,
      },
      {
        href: '/admin/credit-spend-stats',
        title: {
          vi: 'Thống kê trừ credit',
          en: 'Credit spend',
          zh: '积分消耗',
          ja: '消費統計',
          ko: '크레딧 사용',
        },
        description: {
          vi: 'Nhật ký trừ credit theo tính năng — ngày, tháng, năm.',
          en: 'Credit spend ledger by feature — day, month, year.',
          zh: '按功能记录积分消耗 — 日 / 月 / 年。',
          ja: '機能別のクレジット消費 — 日 / 月 / 年。',
          ko: '기능별 크레딧 사용 기록 — 일 / 월 / 년.',
        },
        icon: Receipt,
      },
      {
        href: '/admin/customer-care',
        title: {
          vi: 'Chăm sóc khách hàng',
          en: 'Customer care',
          zh: '客户关怀',
          ja: 'カスタマーケア',
          ko: '고객 케어',
        },
        description: {
          vi: 'Facebook Messenger, Zalo OA và chat nội bộ NanoAI trong một hộp thư.',
          en: 'Facebook Messenger, Zalo OA, and in-app chat in one inbox.',
          zh: 'Facebook Messenger、Zalo OA 与应用内聊天统一收件箱。',
          ja: 'Facebook Messenger、Zalo OA、アプリ内チャットを一元管理。',
          ko: 'Facebook Messenger, Zalo OA, 앱 내 채팅을 하나의 수신함에서.',
        },
        icon: MessageCircle,
      },
      {
        href: '/admin/error-reports',
        title: {
          vi: 'Nhật ký lỗi khách',
          en: 'Customer errors',
          zh: '客户错误日志',
          ja: '顧客エラーログ',
          ko: '고객 오류 로그',
        },
        description: {
          vi: 'Khách thao tác bị lỗi — ghi lại và gửi email cho admin.',
          en: 'Failed customer actions — logged and emailed to admins.',
          zh: '客户操作失败 — 记录并邮件通知管理员。',
          ja: '顧客の操作エラー — 記録して管理者にメール通知。',
          ko: '고객 작업 오류 — 기록하고 관리자에게 메일 발송.',
        },
        icon: AlertTriangle,
      },
      {
        href: '/admin/homework-unsolved',
        title: {
          vi: 'Bài chưa có đáp án',
          en: 'Homework without an answer',
          zh: '没有答案的作业',
          ja: '解答のない宿題',
          ko: '답이 없는 숙제',
        },
        description: {
          vi: 'GPT không khớp DeepSeek và Gemini Pro. Mail admin một lần mỗi ngày nếu có bài mới.',
          en: 'GPT matched neither DeepSeek nor Gemini Pro. Admins get one email a day when there is something new.',
          zh: 'GPT 与 DeepSeek、Gemini Pro 都不一致。有新题时每天给管理员发一封邮件。',
          ja: 'GPT が DeepSeek にも Gemini Pro にも一致しない宿題。新しい問題がある日は管理者にメールを1通送ります。',
          ko: 'GPT가 DeepSeek과 Gemini Pro 어느 쪽과도 맞지 않은 숙제. 새 문제가 있으면 하루에 한 번 관리자에게 메일을 보냅니다.',
        },
        icon: CircleHelp,
      },
      {
        href: '/admin/homework-compare-stats',
        title: {
          vi: 'Tỷ lệ khớp bài',
          en: 'Homework match rate',
          zh: '作业核对率',
          ja: '宿題の一致率',
          ko: '숙제 일치율',
        },
        description: {
          vi: 'DeepSeek với Gemini Pro, GPT khi lệch, và từng dòng kiến thức.',
          en: 'DeepSeek against Gemini Pro, GPT when they differ, and each knowledge line.',
          zh: 'DeepSeek 与 Gemini Pro、不一致时的 GPT，以及每条知识点。',
          ja: 'DeepSeek と Gemini Pro、ずれたときの GPT、知識の各行。',
          ko: 'DeepSeek와 Gemini Pro, 다를 때의 GPT, 지식 줄마다.',
        },
        icon: PieChart,
      },
      {
        href: '/admin/api-keys',
        title: {
          vi: 'Khóa API hệ thống',
          en: 'Platform API keys',
          zh: '平台 API 密钥',
          ja: 'API キー',
          ko: '플랫폼 API 키',
        },
        description: {
          vi: 'Cron, .env, webhook inbox NanoAI.',
          en: 'Cron, .env, NanoAI inbox webhooks.',
          zh: 'Cron、.env、NanoAI 收件箱 Webhook。',
          ja: 'cron、.env、NanoAI 受信箱 Webhook。',
          ko: 'cron, .env, NanoAI 수신함 Webhook.',
        },
        icon: KeyRound,
      },
      {
        href: '/admin/integrations',
        title: {
          vi: 'Thẻ & mã nhúng',
          en: 'Tags & embeds',
          zh: '标签与嵌入',
          ja: 'タグ・埋め込み',
          ko: '태그·임베드',
        },
        description: {
          vi: 'Google tag, Meta Pixel và mã nhúng chat.',
          en: 'Google tags, Meta Pixel, and chat embed snippets.',
          zh: 'Google 标签、Meta Pixel 与聊天嵌入代码。',
          ja: 'Google タグ、Meta Pixel、チャット埋め込み。',
          ko: 'Google 태그, Meta Pixel, 채팅 임베드.',
        },
        icon: Code2,
      },
      {
        href: '/admin/partner-website-templates',
        title: {
          vi: 'Landing template',
          en: 'Landing templates',
          zh: '落地页模板',
          ja: 'LPテンプレート',
          ko: '랜딩 템플릿',
        },
        description: {
          vi: 'Bật/tắt block giao diện khách dùng — backend chat do platform.',
          en: 'Enable UI blocks for tenants — chat backend is platform-owned.',
          zh: '启用租户 UI 区块 — 聊天后端归平台。',
          ja: 'テナント向けUIブロック — チャットはプラットフォーム。',
          ko: '테넌트 UI 블록 — 채팅 백엔드는 플랫폼.',
        },
        icon: Globe,
      },
    ],
  },
  {
    id: 'members',
    title: {
      vi: 'Thành viên',
      en: 'Members',
      zh: '成员',
      ja: 'メンバー',
      ko: '회원',
    },
    items: [
      {
        href: '/admin/users',
        title: {
          vi: 'Quản lý thành viên',
          en: 'User management',
          zh: '成员管理',
          ja: 'ユーザー管理',
          ko: '회원 관리',
        },
        description: {
          vi: 'Xem danh sách thành viên, chỉnh sửa tín dụng.',
          en: 'View members and update credit balances.',
          zh: '查看成员列表并调整积分余额。',
          ja: 'ユーザー一覧の確認とクレジット調整。',
          ko: '회원 목록 확인 및 크레딧 조정.',
        },
        icon: Users,
      },
      {
        href: '/admin/wedding-card-stats',
        title: {
          vi: 'Thống kê thiệp',
          en: 'Invitation stats',
          zh: '请柬统计',
          ja: '招待状の統計',
          ko: '청첩장 통계',
        },
        description: {
          vi: 'Khách đã bấm tạo thiệp, link, mức hoàn thiện và thời điểm tạo.',
          en: 'Customers who created an invitation, with link, completion, and time.',
          zh: '已创建请柬的客户，含链接、完成度与时间。',
          ja: '招待状を作成したお客様。リンク、完成度、日時。',
          ko: '청첩장을 만든 고객, 링크, 완성도, 만든 시각.',
        },
        icon: Heart,
      },
      {
        href: '/admin/customer-api-keys',
        title: {
          vi: 'API key riêng (BYOK)',
          en: 'BYOK members',
          zh: '自带密钥成员',
          ja: 'BYOK 利用者',
          ko: 'BYOK 사용자',
        },
        description: {
          vi: 'Theo dõi khách đã lưu Gemini API key riêng.',
          en: 'Track customers who saved Gemini API keys.',
          zh: '跟踪已保存 Gemini API 密钥的客户。',
          ja: 'Gemini API キーを保存した顧客を確認。',
          ko: 'Gemini API 키를 저장한 고객 확인.',
        },
        icon: KeyRound,
      },
    ],
  },
  {
    id: 'education',
    title: {
      vi: 'Giáo dục',
      en: 'Education',
      zh: '教育',
      ja: '教育',
      ko: '교육',
    },
    items: [
      {
        href: '/admin/curriculum-manage',
        title: {
          vi: 'Quản lý giáo trình',
          en: 'Curriculum library',
          zh: '课程管理',
          ja: '教材の管理',
          ko: '교육과정 관리',
        },
        description: {
          vi: 'Chi tiết từng giáo trình và chi phí API tạo bài, câu hỏi, slide, ảnh.',
          en: 'Each curriculum with the API cost of the lesson, questions, slides, and images.',
          zh: '每份课程的详情，以及创建课程、题目、幻灯片和图片的 API 费用。',
          ja: '各教材の詳細と、教材・問題・スライド・画像の API 費用。',
          ko: '교육과정별 상세와 수업, 문항, 슬라이드, 이미지 API 비용.',
        },
        icon: Library,
      },
      {
        href: '/admin/curriculum-teacher-stats',
        title: {
          vi: 'Thống kê giáo viên',
          en: 'Teacher stats',
          zh: '教师统计',
          ja: '教師の統計',
          ko: '교사 통계',
        },
        description: {
          vi: 'Số người mở giáo trình, tạo giáo trình, giáo viên đã mua gói, và nguồn khách.',
          en: 'People who opened or created a curriculum, teachers who bought a plan, and where they came from.',
          zh: '打开或创建课程的人数、已购买套餐的教师，以及客户来源。',
          ja: '教材を開いた人、作成した人、プランを購入した教師、流入元。',
          ko: '교육과정을 열거나 만든 사람, 요금제를 산 교사, 유입 경로.',
        },
        icon: GraduationCap,
      },
      {
        href: '/admin/curriculum-behavior',
        title: {
          vi: 'Hành vi giáo trình',
          en: 'Curriculum behavior',
          zh: '课程行为分析',
          ja: '教材の利用行動',
          ko: '교육과정 행동 분석',
        },
        description: {
          vi: 'Xem giáo viên có quay lại giáo trình sau khi tạo, thời gian lưu lại và các mục hay mở.',
          en: 'Track whether teachers return after creating a curriculum, dwell time, and most-opened sections.',
          zh: '查看教师创建课程后是否回访、停留时长及最常打开的功能模块。',
          ja: '作成後に教師が教材へ戻ったか、滞在時間、よく開く項目を確認。',
          ko: '교사가 교육과정 생성 후 재방문 여부, 체류 시간, 자주 여는 항목을 확인.',
        },
        icon: Activity,
      },
      {
        href: '/admin/english-coach',
        title: {
          vi: 'Học ngoại ngữ AI',
          en: 'Language coach',
          zh: '语言教练',
          ja: '言語コーチ',
          ko: '언어 코치',
        },
        description: {
          vi: 'Chuẩn hóa từ vựng và bài học đã lưu.',
          en: 'Vocabulary normalization and saved lessons.',
          zh: '词汇标准化与已保存课程。',
          ja: '語彙の正規化と保存済みレッスン。',
          ko: '어휘 정규화 및 저장된 레슨.',
        },
        icon: BookOpen,
      },
      {
        href: '/admin/slide-proposals',
        title: {
          vi: 'Đề xuất sửa slide',
          en: 'Slide proposals',
          zh: '幻灯片建议',
          ja: 'スライド提案',
          ko: '슬라이드 제안',
        },
        description: {
          vi: 'Danh sách đề xuất sửa/bổ sung slide từ giáo viên.',
          en: 'Slide edit proposals from teachers.',
          zh: '教师提交的幻灯片编辑建议。',
          ja: '教師からのスライド編集提案。',
          ko: '교사 제출 슬라이드 편집 제안.',
        },
        icon: FileEdit,
      },
      {
        href: '/admin/curriculum-edit-reviews',
        title: {
          vi: 'Duyệt giáo trình',
          en: 'Curriculum reviews',
          zh: '教材审核',
          ja: '教材審査',
          ko: '교육과정 검토',
        },
        description: {
          vi: 'Giáo viên gửi khi 2 AI báo sai nhưng vẫn muốn lưu.',
          en: 'Teachers submit when 2 AIs flag errors.',
          zh: '教师在2个AI报错时提交。',
          ja: '2つのAIがエラーと判断した場合に教師が送信。',
          ko: '2개 AI가 오류로 표시할 때 교사가 제출.',
        },
        icon: ClipboardCheck,
      },
      {
        href: '/admin/quiz-reports',
        title: {
          vi: 'Báo cáo câu hỏi sai',
          en: 'Quiz reports',
          zh: '题目报告',
          ja: '問題報告',
          ko: '문제 신고',
        },
        description: {
          vi: 'Giáo viên báo câu hỏi trắc nghiệm sai.',
          en: 'Teachers report wrong quiz questions.',
          zh: '教师报告题目错误。',
          ja: '教師が問題の誤りを報告。',
          ko: '교사가 문제 오류 신고.',
        },
        icon: Flag,
      },
      {
        href: '/admin/worksheet-verify-reports',
        title: {
          vi: 'Verify phiếu bài tập',
          en: 'Worksheet verify',
          zh: '作业单核验',
          ja: 'WS検証',
          ko: '워크시트 검증',
        },
        description: {
          vi: 'Quét DB, chạy verify câu chưa đóng dấu.',
          en: 'Scan DB and verify unverified questions.',
          zh: '扫描数据库并核验未标记题目。',
          ja: 'DBを走査し未検証の設問を検証。',
          ko: 'DB를 검사해 미검증 문항 검증.',
        },
        icon: ShieldCheck,
      },
    ],
  },
  {
    id: 'data',
    title: {
      vi: 'Dữ liệu',
      en: 'Data',
      zh: '数据',
      ja: 'データ',
      ko: '데이터',
    },
    items: [
      {
        href: '/admin/api-stats',
        title: {
          vi: 'Thống kê API',
          en: 'API analytics',
          zh: 'API 统计',
          ja: 'API 分析',
          ko: 'API 통계',
        },
        description: {
          vi: 'Xem chi phí và log sử dụng API.',
          en: 'Track API cost and usage logs.',
          zh: '查看 API 成本与调用日志。',
          ja: 'API コストと利用ログを確認。',
          ko: 'API 비용 및 사용 로그를 확인.',
        },
        icon: BarChart3,
        matchPrefix: true,
      },
      {
        href: '/admin/export-data',
        title: {
          vi: 'Xuất dữ liệu',
          en: 'Export data',
          zh: '导出数据',
          ja: 'データ出力',
          ko: '데이터 내보내기',
        },
        description: {
          vi: 'Chọn bảng, format JSON/Excel.',
          en: 'Select tables, JSON/Excel format.',
          zh: '选择表，JSON/Excel 格式。',
          ja: 'テーブル選択、JSON/Excel形式。',
          ko: '테이블 선택, JSON/Excel 형식.',
        },
        icon: Download,
      },
      {
        href: '/admin/db-tables',
        title: {
          vi: 'Duyệt mọi bảng',
          en: 'Browse tables',
          zh: '浏览表',
          ja: 'テーブル参照',
          ko: '테이블 보기',
        },
        description: {
          vi: 'Xem danh sách và nội dung phân trang (chỉ đọc).',
          en: 'List and paginate rows (read-only).',
          zh: '列出并分页查看（只读）。',
          ja: '一覧とページ表示（読み取り専用）。',
          ko: '목록 및 페이지 조회(읽기 전용).',
        },
        icon: Table2,
      },
    ],
  },
]

export const ADMIN_OVERVIEW_ICON = LayoutDashboard

export function adminNavLabel(labels: AdminNavLabel, locale: WebLocale | string): string {
  const key = locale as keyof AdminNavLabel
  return labels[key] || labels.vi
}

export function flattenAdminNavItems(): AdminNavItem[] {
  return ADMIN_NAV_GROUPS.flatMap((g) => g.items)
}

export function isAdminNavItemActive(pathname: string, item: AdminNavItem): boolean {
  const path = pathname.split('?')[0] || ''
  if (item.matchPrefix) {
    return path === item.href || path.startsWith(`${item.href}/`)
  }
  return path === item.href
}

export function findActiveAdminNavItem(pathname: string): AdminNavItem | null {
  const items = flattenAdminNavItems()
  const exact = items.find((item) => (pathname.split('?')[0] || '') === item.href)
  if (exact) return exact
  return items.find((item) => isAdminNavItemActive(pathname, item)) ?? null
}
