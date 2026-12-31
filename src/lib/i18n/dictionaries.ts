import { DEFAULT_WEB_LOCALE, type WebLocale } from '@/lib/i18n/config'
import type { LegalPagesBundle } from '@/lib/i18n/dictionary-legal-pages'
import { LEGAL_PAGES_BY_LOCALE } from '@/lib/i18n/dictionary-legal-pages'

export type NavGroupKey =
  | 'try_on'
  | 'education'
  | 'image_edit'
  | 'design_creative'
  | 'three_d_special'
  | 'music_ai'
  | 'system'

export type ToolKey =
  | 'try_on'
  | 'restore_image'
  | 'enhance_image'
  | 'beautify_image'
  | 'merge_image'
  | 'create_banner'
  | 'wedding_invitation_ai'
  | 'text_to_image'
  | 'infographic_from_book'
  | 'sketch_to_image'
  | 'create_id_photo'
  | 'design_logo'
  | 'story_with_images'
  | 'create_sticker'
  | 'create_product_label'
  | 'create_barcode'
  | 'design_package'
  | 'design_flat_bag'
  | 'cylinder_wrap_mockup'
  | 'create_seal_warranty_label'
  | 'design_stamp'
  | 'meme_maker'
  | 'remove_object'
  | 'remove_bg_png'
  | 'replace_product_bg'
  | 'edit_image_by_request'
  | 'product_3d_sample'
  | 'model_3d_from_image'
  | 'create_video_from_image'
  | 'flow_music_veo_video'
  | 'interior_exterior'
  | 'my_house'
  | 'portrait_photo'
  | 'expand_frame'
  | 'face_swap'
  | 'translate_document_image'
  | 'lyria3_instrumental_song'
  | 'meeting_recorder_report'
  | 'ai_language_learning'
  | 'ai_learn_vietnamese'
  | 'ai_learn_chinese'
  | 'ai_learn_japanese'
  | 'ai_learn_korean'
  | 'create_curriculum'
  | 'my_curricula'
  | 'curriculum_plan'
  | 'student_study_package'
  | 'online_exam'
  | 'homework_online'
  | 'classroom_game'
  | 'homework_help'
  | 'ai_tutor'
  | 'classes'
  | 'try_on_1'
  | 'try_on_2'
  | 'try_on_3'
  | 'try_on_4'
  | 'try_on_5'
  | 'image_result_display'
  | 'catalog_photo_pack'
  | 'admin'

export type Dictionary = {
  app: {
    siteName: string
    defaultTitle: string
    defaultDescription: string
    toolHub: string
    login: string
    tryFree: string
    pricing: string
    homeSearchPlaceholder: string
    homeSearchEmpty: string
  }
  menu: {
    openMenu: string
    /** Nút danh mục ghim trên thanh đáy mobile. */
    catalogButton: string
    /** Nút cuối bảng Danh mục, tách khỏi danh sách cuộn. */
    openHomeGrid: string
    /** Đầu lưới danh mục: vừa mở, rồi tính năng hay xem. */
    featureGridLead: string
    /** Phần còn lại của lưới danh mục. */
    featureGridRest: string
    mainMenu: string
    accountMenu: string
    personalSection: string
    messagesSection: string
    businessSection: string
    historySection: string
    system: string
    admin: string
    dashboard: string
    processedImages: string
    translateHistory: string
    musicHistory: string
    wallet: string
    credits: string
    signIn: string
    signOut: string
    switchToRealAccount: string
    exitDevMode: string
    notifications: string
    noNotifications: string
    inviteFriends: string
    /** Menu tài khoản → trang phí tháng giáo trình */
    viewPlan: string
    /** Nút / mục menu nạp thêm credit */
    topUpCredits: string
    /** Trung tâm tác vụ / hàng đợi */
    tasksHub: string
    /** Menu → /support-chat */
    supportChat: string
    /** Menu → /dashboard/messaging (kênh kinh doanh của đối tác) */
    partnerInbox: string
    /** Menu → /dashboard/messaging/website (AI tạo web/landing cho shop) */
    messagingWebsite: string
    /** Menu → /dashboard/api-integration (chủ shop: API, nhúng chat) */
    partnerApiIntegration: string
    /** Menu → /dashboard/customer-api-keys (BYOK AI provider keys) */
    customerApiKeys: string
    /** Menu → /messaging/my-chats (khách: tin với các shop khác, không phải inbox chủ shop) */
    myChats: string
    /** Menu → /messaging/my-orders (đơn đặt qua chat widget) */
    myOrders: string
    /** Menu tài khoản → hộp thoại cài web app (PWA): Chrome/Android + Safari/iOS */
    downloadApp: string
    downloadAppSubtitle: string
    downloadAndroidTitle: string
    downloadAndroidChromeHint: string
    downloadAndroidStep1: string
    downloadAndroidStep2: string
    downloadAndroidStep3: string
    downloadIosTitle: string
    downloadIosSafariHint: string
    downloadIosStep1: string
    downloadIosStep2: string
    downloadIosStep3: string
  }
  home: {
    title: string
  }
  hubChat: {
    title: string
    subtitle: string
    placeholder: string
    modeChat: string
    modeWorkflow: string
    workflowAll: string
    modelLabel: string
    send: string
    thinking: string
    openTool: string
    suggested: string
    suggestedExamplePrefix: string
    loginRequired: string
    errorGeneric: string
    creditNote: string
    fallbackReply: string
    workflowPick: string
    clearReply: string
    modePipeline: string
    modeStudio: string
    studioSubtitle: string
    studioPlaceholder: string
    /** Trang chủ, ô trống: nói rõ gõ hoặc bấm tính năng phía trên. */
    composerIdleHint: string
    /** Ví dụ ngắn trong ô gõ khi chưa vào flow. */
    composerIdlePlaceholder: string
    studioProcessTitle: string
    studioProcessForwardOnlyHint: string
    studioNavigateStepHint: string
    studioNavigatedToStep: string
    studioStepSavedStay: string
    studioNavigateStepBlocked: string
    studioRegenerate: string
    studioRegenerateDialogTitle: string
    studioRegeneratePromptLabel: string
    studioRegeneratePromptHint: string
    /** design_recreate: optional add-on notes when regenerating the single board image */
    studioDesignRecreateRegenerateTitle: string
    studioDesignRecreateRegeneratePromptLabel: string
    studioDesignRecreateRegeneratePromptHint: string
    studioRegenerateConfirm: string
    studioExistingStepHint: string
    studioUseReference: string
    studioImageCredit: string
    studioGenerating: string
    studioSampleLabel: string
    studioSamplePrompt: string
    studioApprovedNext: string
    studioApprovedGenerated: string
    studioReferenceWillUse: string
    studioReferenceTitle: string
    studioReferenceLimit: string
    studioReferenceRemoved: string
    studioBriefUpdated: string
    studioFacePrintStyleConfirmed: string
    studioDiscoveryBriefConfirmed: string
    studioBoxFaceConfirmed: string
    studioEditStep: string
    studioEditSave: string
    studioEditCancel: string
    studioEditStepUnknown: string
    studioEditCredit: string
    studioReferenceRemove: string
    studioReferenceAttachHint: string
    studioReferenceCount: string
    studioGenRefPickerTitle: string
    studioGenRefPickerHint: string
    studioGenRefApprovedSection: string
    studioGenRefProductSection: string
    studioGenRefProductLabel: string
    studioGenRefProductUploadNote: string
    studioGenProductUploaded: string
    studioGenRefStyleSection: string
    studioGenRefStyleLabel: string
    studioGenRefStyleUploadNote: string
    studioGenRefStyleRemove: string
    studioStyleRefUploaded: string
    studioStyleRefWrongStep: string
    studioGenRefAttachCount: string
    studioLogoFirst: string
    studioNeedLogoReference: string
    studioLogoApprovedNext: string
    studioStartWithLogo: string
    studioLogoUploadHint: string
    studioLogoUploadBtn: string
    studioLogoUploadUserLabel: string
    studioLogoUploadNeedFile: string
    studioLogoUploadWrongStep: string
    studioLogoUploadAlready: string
    studioFaceUploadNeedFile: string
    studioFaceUploadWrongStep: string
    studioFaceUploadSaved: string
    studioFaceUploadUserLabel: string
    studioFaceUploadReplaceBtn: string
    studioFaceUploadConfirmTitle: string
    studioFaceUploadConfirmFaceField: string
    studioFaceUploadConfirmSizeField: string
    studioFaceUploadConfirmFile: string
    studioFaceUploadConfirmHint: string
    studioFaceUploadConfirmOk: string
    studioFaceUploadConfirmSizeUnknown: string
    studioGeneratedStep: string
    studioGenerateCurrent: string
    studioGenerateFace: string
    studioFacePolishAi: string
    studioFacePolishHint: string
    studioFacePolishEmpty: string
    studioFacePolishSkip: string
    studioFacePolishDone: string
    studioFacePolishDoneDesc: string
    studioFacePolishFailed: string
    studioFacePolishNoKey: string
    studioFacePolishNeedCredit: string
    studioFacePolishWrongStep: string
    studioFacePolishDroppedCopy: string
    studioFacePolishTooLong: string
    studioGenerateMusic: string
    studioGenerateArtifact: string
    studioNewFlowConfirmTitle: string
    studioNewFlowConfirmBody: string
    studioNewFlowConfirmOk: string
    studioNewFlowConfirmCancel: string
    studioNewFlowThreadRequired: string
    advisoryFeatureOpenConfirmTitle: string
    advisoryFeatureOpenConfirmBody: string
    advisoryFeatureOpenConfirmOk: string
    advisoryFeatureOpenConfirmCancel: string
    advisoryOpenFeature: string
    advisoryStandaloneFeatureBody: string
    featureOpenHint: string
    /** «Giúp tôi học bài» — nhắc bấm một tính năng học bài. */
    studyHelpPickHint: string
    /** Nhãn nút bài học có sẵn, tách khỏi «Học ngoại ngữ AI». */
    studyHelpPresetLesson: string
    featureGroupStudioInline: string
    featurePickerHint: string
    featureChipPrev: string
    featureChipNext: string
    featureFeedbackOpen: string
    featureFeedbackTitle: string
    featureFeedbackHint: string
    featureFeedbackPlaceholder: string
    featureFeedbackSend: string
    featureFeedbackClose: string
    featureFeedbackSent: string
    featureFeedbackNeedText: string
    unmatchedSentToAdmin: string
    studioLogoPendingApprove: string
    studioStepPendingApprove: string
    studioApproveBeforeNext: string
    studioRegenerated: string
    studioAllDone: string
    studioPostFlowSuggestHint: string
    planCreated: string
    startStep: string
    continueNextStep: string
    planBannerTitle: string
    planStepProgress: string
    planCompleteStep: string
    planSkipStep: string
    planCancel: string
    planOpenQueue: string
    viewTaskQueue: string
    newThread: string
    newHub: string
    newThreadFlowHint: string
    chatHistory: string
    chatHistoryEmpty: string
    chatHistoryLoadFailed: string
    chatHistoryDelete: string
    chatHistoryDeleted: string
    chatHistoryDeleteFailed: string
    chatHistoryClose: string
    autoRunTitle: string
    autoRunEstimate: string
    autoRunUpload: string
    autoRunImagesSelected: string
    autoRunStart: string
    autoRunRunning: string
    autoRunDone: string
    autoRunNeedImage: string
    studioNeedUpload: string
    studioBannerSavedCreateNext: string
    studioBannerNeedRatio: string
    studioBannerNeedCopy: string
    studioBannerLogoNeedFile: string
    studioBannerLogoWrongStep: string
    studioBannerOptimizeAi: string
    studioBannerOptimizeEmpty: string
    studioBannerOptimizeDone: string
    studioBannerOptimizeDoneDesc: string
    studioBannerOptimizeFailed: string
    studioBannerOptimizeNoDeepSeek: string
    studioBannerPromptBuildFailed: string
    studioBannerBatchMax: string
    studioBannerBatchSelected: string
    studioBannerBatchGenerated: string
    studioBannerBatchProgress: string
    studioBannerNext: string
    studioBannerBatchApproveNext: string
    studioGenerateBanner: string
    studioGenerateMenu: string
    studioGenerateLanding: string
    studioMenuNeedFormat: string
    studioMenuNeedDishes: string
    studioMenuPromptBuildFailed: string
    studioMenuLogoNeedFile: string
    studioMenuLogoWrongStep: string
    studioLandingNeedCopy: string
    studioLandingNeedLogo: string
    studioLandingCopySaved: string
    studioLandingLogoNeedFile: string
    studioLandingLogoWrongStep: string
    studioLandingLogoNeedBrief: string
    studioLandingLogoGenerated: string
    studioLogoStripBg: string
    studioUploadBtn: string
    studioImagesUploaded: string
    studioMusicCredit: string
    studioContinue: string
    studioNoPreview: string
    studioNoPrompt: string
    studioMinChars: string
    studioViewLarge: string
    studioDownload: string
    studioDownloadPng: string
    studioDownloadJpeg: string
    studioDownloadFailed: string
    studioDownloadFailedHint: string
    studioCropImage: string
    studioCropSizeDisplay: string
    studioCropTargetDisplay: string
    studioCropTitle: string
    studioCropSave: string
    studioCropDone: string
    studioCropCancel: string
    studioCropZoom: string
    studioCropTargetSize: string
    studioCropResultSize: string
    studioCropDragHint: string
    studioCropRatioLocked: string
    studioCropFillEdgeColor: string
    studioCropFillEdgeColorOff: string
    studioCropOutpaintBackground: string
    studioCropOutpaintBusy: string
    studioCropOutpaintNeedGaps: string
    studioCropOutpaintDone: string
    studioCropOutpaintCredit: string
    studioCropBlendSeams: string
    studioCropBlendSeamsBusy: string
    studioCropEraser: string
    studioCropAdjustFrame: string
    studioCropFrameModeFree: string
    studioCropFrameModePrint: string
    studioCropDragHintFree: string
    studioCropRatioFree: string
    studioCropEraserSize: string
    studioCropEraserUndo: string
    studioCropEraserUndoHint: string
    studioCropMagicEraser: string
    studioCropMagicEraserBusy: string
    studioCropMagicEraserHint: string
    studioCropMagicEraserModeBox: string
    studioCropMagicEraserModeBrush: string
    studioCropMagicEraserBoxHint: string
    studioEditAddText: string
    studioEditAddImage: string
    studioEditAddSticker: string
    studioEditOverlayHint: string
    studioEditTextPlaceholder: string
    studioEditTextColor: string
    studioEditColorOk: string
    studioEditDeleteLayer: string
    studioEditRevertOriginal: string
    studioEditReverted: string
    studioCropApplied: string
    studioCropSizeLine: string
    studioDiscoveryBlocked: string
    studioPresets: {
      mobile_shop: { title: string; sample: string; steps: Record<string, string> }
      product_listing: { title: string; sample: string; uploadHint: string; steps: Record<string, string> }
      wedding_invite: { title: string; sample: string; steps: Record<string, string> }
      packaging_kit: { title: string; sample: string; steps: Record<string, string> }
    }
  }
  referral: {
    pageTitle: string
    metaDescription: string
    headline: string
    description: string
    yourLinkLabel: string
    copyButton: string
    copied: string
    howItWorksTitle: string
    step1: string
    step2: string
    step3: string
    bonusNote: string
    inviteVisualYou: string
    inviteVisualFriend: string
    /** Người được mời không nhận credit giới thiệu — hiển thị thay cho +2 */
    inviteeNoReferralCredit: string
    errorGeneric: string
  }
  /** /privacy, /terms, /data-deletion — URL công khai cho Meta Developer & minh bạch */
  legal: LegalPagesBundle
  /** Trang /account/plan — dùng thử + phí tháng giáo trình; English AI trả theo bài */
  accountPlan: {
    pageTitle: string
    metaDescription: string
    headline: string
    /** {period} kỳ YYYY-MM (VN) */
    billingPeriod: string
    trialSectionTitle: string
    trialActiveLine: string
    /** {days} */
    trialTotalDaysNote: string
    /** {days} — chưa mở tiết học lần nào */
    trialNotStarted: string
    /** {days} */
    trialDaysLeft: string
    /** {datetime} */
    trialEndsAtLine: string
    trialNotActive: string
    statusTrialPending: string
    servicesSectionTitle: string
    productCurriculum: string
    statusViaTrial: string
    /** Hiếm: API đồng bộ — đã access nhưng không khớp trial/charge */
    statusAccessOn: string
    /** {period} */
    statusPaidMonth: string
    /** {credits} {period} */
    statusPendingPayment: string
    /** {credits} */
    noteSignupBonus: string
    noteAiCredits: string
    refresh: string
    loading: string
    errorLoad: string
    errorConfig: string
    /** {credits} {vnd} số tiền đã format theo locale */
    monthlyCostLine: string
    backDashboard: string
    linkWallet: string
  }
  push: {
    bannerTitle: string
    bannerHint: string
    enable: string
    later: string
    enabledToast: string
    bellEnableHint: string
    bellEnableButton: string
    bellSubscribedShort: string
    bellDeniedHint: string
    bellSyncHint: string
  }
  /** /support-chat — chat nội bộ, cùng hộp thư với FB/Zalo */
  supportChat: {
    pageTitle: string
    metaDescription: string
    /** Nhãn nhỏ phía trên tiêu đề (thương hiệu) */
    brandBadge: string
    headline: string
    subline: string
    loginRequired: string
    /** Gợi ý dưới tiêu đề thẻ đăng nhập (khác pollNote) */
    loginSupportingLine: string
    loginLink: string
    placeholder: string
    send: string
    emptyThread: string
    loadError: string
    sendError: string
    pollNote: string
    /** Gợi ý phím tắt ô nhập */
    sendKeyboardHint: string
    /** Thẻ sản phẩm AI: mở trang sản phẩm */
    messageProductCardOpenProduct: string
    /** Thẻ sản phẩm AI: nút mở trang chi tiết (phía trên tư vấn/mua) */
    messageProductCardViewDetails: string
  }
  /** /admin/customer-care */
  customerCareAdmin: {
    pageTitle: string
    pageDescription: string
    inboxTitle: string
    pickConversation: string
    replyPlaceholder: string
    send: string
    refresh: string
    channelFacebook: string
    channelZalo: string
    channelInternal: string
    channelWidget: string
    unknownUser: string
    sendFailed: string
    noMessages: string
    sendKeyboardHint: string
    messageProductCardOpenProduct: string
    messageProductCardViewDetails: string
  }
  /** /dashboard/messaging — đối tác B2B: inbox + FB/Zalo/widget */
  partnerMessaging: {
    pageTitle: string
    pageDescription: string
    cardTitle: string
    cardDescription: string
    createWorkspace: string
    workspaceNameLabel: string
    workspaceLabel: string
    createButton: string
    saveOk: string
    channelsSection: string
    channelsSectionDesc: string
    fbPageId: string
    fbPageToken: string
    fbVerifyToken: string
    saveFacebook: string
    zaloSecret: string
    zaloToken: string
    saveZalo: string
    embedSection: string
    embedHint: string
    embedHeadersHelp: string
    /** Khác biệt embed ẩn danh vs chat có đăng nhập NanoAI */
    embedAnonymousFootnote: string
    inboxTitle: string
    /** Ô tìm trong danh sách hội thoại (inbox shop) */
    inboxSearchPlaceholder: string
    /** Không có mục nào khớp ô tìm */
    inboxNoSearchResults: string
    /** Cột phải kiểu CRM */
    inboxSideInfoTab: string
    inboxSideOrderTab: string
    inboxSideNoNotes: string
    inboxSideNotePlaceholder: string
    inboxSideOrderEmpty: string
    inboxSideCreateOrder: string
    pickConversation: string
    replyPlaceholder: string
    send: string
    refresh: string
    channelFacebook: string
    channelZalo: string
    channelWidget: string
    unknownUser: string
    noMessages: string
    /** Inbox shop: trợ lý AI đang xử lý tin khách */
    inboxShopDrafting: string
    replyKeyboardHint: string
    /** Thẻ sản phẩm AI trong inbox / guest chat */
    messageProductCardOpenProduct: string
    messageProductCardViewDetails: string
    /** Shop gửi ảnh cho khách (dashboard inbox) */
    partnerAttachPhoto: string
    partnerTakePhoto: string
    partnerRemoveAttachmentAria: string
    partnerCaptionHint: string
    partnerUploading: string
    partnerImageTooLarge: string
    partnerImageInvalidType: string
    nanoaiHostedSection: string
    nanoaiHostedHint: string
    nanoaiHostedUrlLabel: string
    nanoaiHostedIframeTitle: string
    /** Thuộc tính title="" trong mã iframe (a11y) */
    nanoaiHostedIframeTitleAttr: string
    nanoaiHostedIframeHelp: string
    copyHostedChatLinkButton: string
    hostedChatLinkCopiedToast: string
    copyIframeSnippetButton: string
    iframeSnippetCopiedToast: string
    integrationSectionTitle: string
    integrationSectionHint: string
    googleTagLabel: string
    googleTagPlaceholder: string
    facebookPixelLabel: string
    facebookPixelPlaceholder: string
    shopFacebookPixelHint: string
    shopFacebookCapiHint: string
    shopFacebookPixelInvalidToast: string
    /** Meta Pixel + CAPI cho trang tư vấn / link có ctx_inventory */
    metaConsultTrackingSection: string
    metaConsultTrackingHint: string
    metaConsultCapiTokenLabel: string
    metaConsultCapiTokenPlaceholder: string
    /** Hiển thị cạnh nhãn khi DB đã có token CAPI */
    metaConsultCapiConfiguredBadge: string
    metaConsultCapiSavedHint: string
    metaConsultSaveButton: string
    shopGa4MeasurementLabel: string
    shopGa4MeasurementHint: string
    shopGa4MeasurementPlaceholder: string
    shopGa4InvalidIdToast: string
    shopGa4SaveButton: string
    shopGoogleAdsIdLabel: string
    shopGoogleAdsIdHint: string
    shopGoogleAdsIdPlaceholder: string
    shopGoogleAdsInvalidIdToast: string
    shopGoogleAdsSaveButton: string
    shopGcrMerchantIdLabel: string
    shopGcrMerchantIdHint: string
    shopGcrMerchantIdPlaceholder: string
    shopGcrInvalidIdToast: string
    shopGcrSaveButton: string
    shopTiktokPixelLabel: string
    shopTiktokPixelHint: string
    shopTiktokPixelPlaceholder: string
    shopTiktokPixelInvalidIdToast: string
    shopTiktokPixelSaveButton: string
    shopGtmContainerLabel: string
    shopGtmContainerHint: string
    shopGtmContainerPlaceholder: string
    shopGtmContainerInvalidIdToast: string
    shopGtmContainerSaveButton: string
    shopAdsConversionLabelsTitle: string
    shopAdsConversionLabelsHint: string
    shopAdsConversionPdpLabel: string
    shopAdsConversionAddToCartLabel: string
    shopAdsConversionBeginCheckoutLabel: string
    shopAdsConversionDepositPageLabel: string
    shopAdsConversionPurchaseLabel: string
    shopAdsConversionPlaceholder: string
    shopAdsConversionInvalidToast: string
    shopAdsConversionSaveButton: string
    shopVerifyTagsTitle: string
    shopVerifyTagsHint: string
    shopSearchConsoleVerifyLabel: string
    shopMerchantCenterVerifyLabel: string
    shopFacebookDomainVerifyLabel: string
    shopVerifyPlaceholder: string
    shopVerifyInvalidToast: string
    shopSitemapTitle: string
    shopSitemapHint: string
    shopSitemapIndexUrlLabel: string
    shopSitemapPathToSubmitLabel: string
    shopSitemapCopyFullUrl: string
    shopSitemapCopyPath: string
    shopSitemapOpenGsc: string
    shopSitemapViewXml: string
    shopSitemapCopiedToast: string
    shopSitemapDraftWarning: string
    shopSitemapReadyBadge: string
    shopSitemapDraftBadge: string
    shopSitemapSubfilesLabel: string
    shopSitemapPagesLabel: string
    shopSitemapProductsLabel: string
    shopSitemapInstructionsTitle: string
    shopSitemapStep1: string
    shopSitemapStep2: string
    shopSitemapStep3: string
    shopCustomHtmlTitle: string
    shopCustomHtmlHint: string
    shopCustomHtmlHeadLabel: string
    shopCustomHtmlBodyOpenLabel: string
    shopCustomHtmlBodyCloseLabel: string
    shopTrackingExtrasSaveButton: string
    shopChatWidgetsTitle: string
    shopChatWidgetsHint: string
    shopFacebookChatPageLabel: string
    shopFacebookChatPageHint: string
    shopFacebookChatPagePlaceholder: string
    shopZaloOpenLabel: string
    shopZaloOpenPersonal: string
    shopZaloOpenOa: string
    shopZaloOpenPersonalHint: string
    shopZaloOpenOaHint: string
    shopZaloFloatLabel: string
    shopZaloFloatHint: string
    shopZaloOaLabel: string
    shopZaloOaHint: string
    shopZaloOaPlaceholder: string
    shopZaloPersonalLabel: string
    shopZaloPersonalHint: string
    shopZaloPersonalPlaceholder: string
    shopZaloCustomHtmlLabel: string
    shopZaloCustomHtmlHint: string
    shopChatWidgetsInvalidToast: string
    shopTiktokEventsTokenLabel: string
    shopTiktokEventsTokenHint: string
    shopTiktokEventsTokenPlaceholder: string
    shopTiktokEventsTokenConfiguredBadge: string
    shopTiktokEventsTokenSavedHint: string
    /** S0.10 */
    shopDefaultCurrencyLabel: string
    shopDefaultCurrencyHint: string
    shopDefaultCurrencySaveButton: string
    shopDefaultCurrencyInvalidToast: string
    shopContactChannelsTitle: string
    shopContactChannelsHint: string
    shopContactPhoneLabel: string
    shopContactZaloLabel: string
    shopContactMessengerLabel: string
    shopContactInstagramLabel: string
    shopContactChannelsSaveButton: string
    shopShippingCarrierLabel: string
    shopShippingCarrierHint: string
    shopShippingCarrierPlaceholder: string
    /** M3.3 */
    messagingSettingsWebhookCardTitle: string
    messagingSettingsWebhookCardBody: string
    messagingSettingsWebhookOpenButton: string
    /** S0.1 */
    customDomainRefreshStatusButton: string
    customDomainStatusHintPending: string
    customDomainStatusHintDnsOk: string
    customDomainStatusHintSslActive: string
    customDomainStatusHintError: string
    customDomainLastErrorTitle: string
    /** URL feed CSV cho Meta Commerce / Facebook danh mục sản phẩm */
    facebookCatalogFeedTitle: string
    facebookCatalogFeedHint: string
    facebookCatalogFeedCopyButton: string
    facebookCatalogFeedCopiedToast: string
    googleMerchantCatalogFeedTitle: string
    googleMerchantCatalogFeedHint: string
    googleMerchantCatalogFeedCopyButton: string
    googleMerchantCatalogFeedCopiedToast: string
    tiktokCatalogFeedTitle: string
    tiktokCatalogFeedHint: string
    tiktokCatalogFeedCopyButton: string
    tiktokCatalogFeedCopiedToast: string
    catalogFeedsPageHint: string
    nanoaiEmbedCodeLabel: string
    facebookChatEmbedCodeLabel: string
    zaloChatEmbedCodeLabel: string
    embedCodePlaceholder: string
    copyNanoaiEmbedButton: string
    copyFacebookChatEmbedButton: string
    copyZaloChatEmbedButton: string
    addAnotherWorkspace: string
    cancelAddWorkspace: string
    deleteWorkspaceButton: string
    deleteWorkspaceConfirm: string
    deleteWorkspaceSuccess: string
    /** Xóa workspace: OTP + lên lịch */
    deleteWorkspaceOtpIntro: string
    deleteWorkspaceOtpSend: string
    deleteWorkspaceOtpLabel: string
    deleteWorkspaceOtpConfirm: string
    deleteWorkspaceScheduledBanner: string
    deleteWorkspaceCancelSchedule: string
    deleteWorkspaceOtpSentToast: string
    deleteWorkspaceScheduleCancelled: string
    teamStaffSectionTitle: string
    teamStaffSectionHint: string
    badgeStaffWorkspace: string
    teamInviteEmailLabel: string
    teamInviteEmailPlaceholder: string
    teamInviteButton: string
    teamStaffListTitle: string
    teamRemoveMember: string
    teamSavePermissions: string
    teamInviteErrorNotFound: string
    teamInviteErrorBadEmail: string
    teamInviteErrorOwner: string
    teamInviteOk: string
    teamInviteOkEmailFailed: string
    teamInviteMailSubject: string
    teamInviteMailTitle: string
    teamInviteMailBody: string
    teamInviteMailCta: string
    teamInviteMailNeedLogin: string
    teamInviteMailOrLink: string
    teamInviteMailIgnore: string
    teamStaffRestrictedNote: string
    teamPermInbox: string
    teamPermOrders: string
    teamPermInventory: string
    teamPermAiSettings: string
    teamPermWorkspaceBranding: string
    teamPermWorkspacePayment: string
    teamPermIntegrationsChannels: string
    teamPermIntegrationsAnalytics: string
    teamPermUsageReports: string
    teamPermMarketingCampaigns: string
    teamPermWebsite: string
    /** Staff có quyền analytics chỉ xem Pixel/GA4; chỉ chủ được lưu. */
    integrationsAnalyticsOwnerOnly: string
    teamRemoveMemberConfirm: string
    fbLinkedLine: string
    fbLoginWithFacebook: string
    fbLoginHint: string
    fbPickPagesTitle: string
    fbPickPagesDesc: string
    fbPickPagesSearch: string
    fbPickPagesSelectAll: string
    fbPickPagesConnect: string
    fbPickPagesConnecting: string
    fbPickPagesEmpty: string
    fbPickPagesLater: string
    fbConnectedHeading: string
    fbUnlinkPage: string
    fbManualTokenToggle: string
    fbConnectPartial: string
    zaloLinkedLine: string
    credentialsKeepHint: string
    /** Bố cục trang: cột cấu hình */
    setupColumnTitle: string
    /** Bố cục trang: cột chat */
    chatColumnTitle: string
    /** Nút/link tới /dashboard/messaging/settings */
    messagingSettingsLink: string
    marketingCampaignsLink: string
    notificationsLink: string
    emailManagementLink: string
    /** Link tới /dashboard/messaging/website */
    messagingWebsiteLink: string
    messagingOrdersLink: string
    messagingProfitLink: string
    messagingShipQueueLink: string
    messagingAnalyticsLink: string
    messagingSettingsPageTitle: string
    /** Ô chọn shop trên thanh header trang quản trị */
    settingsHeaderShopSelect: string
    messagingInboxDescription: string
    noWorkspaceInboxCta: string
    goToInbox: string
    /** Nút quay lại danh sách hội thoại (inbox shop, mobile) */
    inboxMobileBackAria: string
    /** Link tới /dashboard/api-integration */
    apiIntegrationGuideLink: string
    apiIntegrationGuideShort: string
    /** Link tới /dashboard/messaging/partner-site-login */
    partnerSiteLoginGuideLink: string
    partnerSiteLoginGuideShort: string
    /** /dashboard/messaging/settings — thẻ dẫn sang trang tích hợp API (nhúng/keys không còn trên trang này) */
    messagingSettingsApiHubCardTitle: string
    messagingSettingsApiHubCardBody: string
    /** Hướng dẫn tạo workspace shop chăm sóc khách (đa ngôn ngữ) */
    customerCareShopSetupGuideTitle: string
    customerCareShopSetupGuideBody: string
    /** Sidebar trang /dashboard/messaging/settings */
    settingsSidebarTitle: string
    /** Nút X / lớp phủ đóng drawer quản trị (mobile) */
    settingsCloseSidebar: string
    /** Nhóm link vận hành (Marketing, Đơn hàng) trên sidebar Quản trị */
    settingsNavOperationsTitle: string
    settingsNavOperationsDesc: string
    /** Nhóm quản trị website trên sidebar Quản trị */
    settingsNavWebsiteTitle: string
    settingsNavShopTitle: string
    settingsNavSalesTitle: string
    settingsNavWorkspace: string
    settingsNavGoLive: string
    settingsNavGoLiveDesc: string
    settingsNavIsolation: string
    settingsNavIsolationDesc: string
    /** Chú giải màu trường: nội bộ / cấp ra / nhận vào */
    settingsDataRoleLegendTitle: string
    settingsDataRoleLegendInternal: string
    settingsDataRoleLegendIssued: string
    settingsDataRoleLegendInbound: string
    settingsDataRoleBadgeInternal: string
    settingsDataRoleBadgeIssued: string
    settingsDataRoleBadgeInbound: string
    settingsNavBrandDesc: string
    settingsNavWebsiteEditor: string
    settingsNavConnectTitle: string
    settingsNavCustomersTitle: string
    settingsNavAiGroupTitle: string
    settingsNavPaymentDesc: string
    /** Nút mở website công khai (trang Quản trị) */
    settingsOpenWebsiteButton: string
    settingsManageWebsiteButton: string
    settingsCreateWebsiteButton: string
    settingsNavPayment: string
    paymentHighUnitPriceThresholdLabel: string
    paymentHighUnitPriceMinPercentLabel: string
    paymentHighUnitPriceDepositHint: string
    sepayHmacLabel: string
    sepayHmacHint: string
    sepayHmacPlaceholder: string
    sepayHmacConfiguredBadge: string
    sepayHmacSavedHint: string
    sepayHmacKeepHint: string
    settingsNavShipping: string
    settingsNavShippingDesc: string
    settingsNavShippingFeeTitle: string
    settingsShippingOpenFromPayment: string
    settingsNavShippingSaveFee: string
    settingsNavEmsOps: string
    settingsNavEmsOpsDesc: string
    settingsNavAffiliate: string
    settingsNavLoyalty: string
    settingsNavLoyaltyDesc: string
    settingsNavPromotions: string
    settingsNavPromotionsDesc: string
    settingsNavAnalyticsMeta: string
    settingsNavAnalyticsMetaDesc: string
    settingsNavAnalyticsGoogleMerchant: string
    settingsNavAnalyticsGoogleMerchantDesc: string
    settingsNavAnalyticsTiktokCatalog: string
    settingsNavAnalyticsTiktokCatalogDesc: string
    settingsNavAnalyticsAds: string
    settingsNavAnalyticsAdsDesc: string
    settingsNavSheets: string
    settingsNavSheetsDesc: string
    settingsNavAiUsage: string
    settingsNavAiUsageDesc: string
    settingsNavInventoryDesc: string
    settingsNavInventoryGroupTitle: string
    settingsNavInventoryCatalog: string
    settingsNavInventoryStudio: string
    settingsNavInventoryStudioDesc: string
    settingsNavListingFacetCache: string
    settingsNavListingFacetCacheDesc: string
    settingsNavSearchCache: string
    settingsNavSearchCacheDesc: string
    settingsNavCustomDomain: string
    customDomainSectionTitle: string
    customDomainSectionDesc: string
    customDomainGuideTitle: string
    customDomainGuideBody: string
    customDomainStep1: string
    customDomainStep2: string
    customDomainStep3: string
    customDomainStep4: string
    customDomainHostnameLabel: string
    customDomainHostnamePlaceholder: string
    customDomainUseForChat: string
    customDomainUseForSite: string
    customDomainCnameTitle: string
    customDomainCnameHint: string
    customDomainApexTitle: string
    customDomainApexHint: string
    customDomainCopyApexIp: string
    customDomainSslTitle: string
    customDomainSslHint: string
    customDomainSaveButton: string
    customDomainVerifyButton: string
    customDomainRemoveButton: string
    customDomainCopyTarget: string
    customDomainCopyFailed: string
    customDomainStatusPending: string
    customDomainStatusDnsOk: string
    customDomainStatusSslActive: string
    customDomainStatusError: string
    customDomainPreviewTitle: string
    customDomainPreviewChat: string
    customDomainPreviewSite: string
    customDomainPreviewPendingTitle: string
    customDomainPreviewPendingHint: string
    customDomainInvalidHostname: string
    customDomainHostnameTaken: string
    customDomainSaveFailed: string
    customDomainSavedOk: string
    customDomainRemovedOk: string
    shopSsoSectionTitle: string
    shopSsoSectionDesc: string
    shopSsoLoginOriginLabel: string
    shopSsoLoginOriginPlaceholder: string
    shopSsoLoginPathLabel: string
    shopSsoLoginPathPlaceholder: string
    shopSsoSaveButton: string
    shopSsoSavedOk: string
    shopSsoInvalidOrigin: string
    customDomainVerifyOk: string
    customDomainVerifyDnsFail: string
    customDomainVerifySslPending: string
  }
  /** /dashboard/messaging/orders — đơn tạo từ widget chat */
  partnerMessagingOrders: {
    pageTitle: string
    pageDescription: string
    introLine: string
    allWorkspaces: string
    allStatuses: string
    searchPlaceholder: string
    exportExcel: string
    exportExcelTitle: string
    reload: string
    filterCreatedFrom: string
    filterCreatedTo: string
    summaryTitle: string
    summaryDescription: string
    statOrders: string
    statSubtotal: string
    statSubtotalHint: string
    statRequired: string
    statRequiredHint: string
    statPaid: string
    statPaidHint: string
    statOutstanding: string
    statOutstandingHint: string
    statusAwaitingPayment: string
    statusPaymentChecking: string
    statusPaidVerified: string
    statusPendingManualReview: string
    statusCancelled: string
    emptyList: string
    emptyFiltered: string
    shippingPending: string
    shippingConfirmed: string
    shippingPacking: string
    shippingShipping: string
    shippingDelivered: string
    shippingReturned: string
    shippingCancelled: string
    proofVerified: string
    proofManualReview: string
    proofFailed: string
    proofPending: string
    proofNone: string
    labelWorkspace: string
    labelCustomer: string
    labelEmail: string
    labelAddress: string
    labelProduct: string
    labelMoneyPrefix: string
    /** {subtotal}{required}{paid} — đã format tiền */
    moneyLine: string
    openProduct: string
    openProofImage: string
    openInbox: string
    openChat: string
    orderLocked: string
    notePlaceholder: string
    btnConfirmPaid: string
    btnMarkManualReview: string
    btnCancelOrder: string
    btnViewTimeline: string
    timelineTitle: string
    timelinePickOrder: string
    timelineNoEvents: string
    timelineLoading: string
    toastStatusUpdated: string
    toastShippingUpdated: string
    /** W1.7 */
    refundSectionTitle: string
    refundAmountLabel: string
    refundNoteLabel: string
    btnMarkRefunded: string
    toastRefundUpdated: string
    /** {count} {filename} */
    toastExportDone: string
    /** Tiền cọc so với mức yêu cầu */
    depositNone: string
    depositPartial: string
    depositFull: string
    /** Kênh thanh toán cọc — dùng `{shop}` = tên shop. */
    pathSepay: string
    pathManual: string
    /** Gợi ý đối soát tự động — `{shop}` = tên shop. */
    sepayAutoHint: string
    /** Biên lai ảnh — dạng ngắn trên dải tóm tắt */
    proofReceiptShortVerified: string
    proofReceiptShortPending: string
    proofReceiptShortFailed: string
    proofReceiptShortManual: string
    proofReceiptShortNone: string
    /** Tab tóm tắt theo giai đoạn xử lý đơn (bảng shop) */
    tabAll: string
    tabAwaitDeposit: string
    tabDepositOverdue: string
    tabAwaitShip: string
    tabAwaitReceive: string
    tabReceived: string
    tabReviewed: string
    tabCancelled: string
    tableColOrderCode: string
    tableColConsulted: string
    /** Tiêu đề cột tư vấn rút gọn trên bảng desktop */
    tableColConsultedShort: string
    tableColCustomer: string
    tableColSubtotal: string
    /** Theo cấu hình đơn (khoản cọc / thanh toán ngay) */
    tableColDepositRequired: string
    /** Đã ghi nhận thanh toán */
    tableColPaidAmount: string
    /** max(0, tổng tiền hàng − đã thanh toán) */
    tableColDueOnDelivery: string
    /** Tiêu đề cột còn thu rút gọn trên bảng desktop */
    tableColDueOnDeliveryShort: string
    /** Thanh cuộn ngang phía trên bảng đơn */
    tableHScrollAria: string
    tableColStatus: string
    tableColOrderDate: string
    tableColActions: string
    filterShippingLabel: string
    filterPaymentShort: string
    clearTableFilters: string
    consultedAria: string
    reviewedAria: string
    expandRow: string
    collapseRow: string
    listCapNote: string
    consultLocalHint: string
    badgePayAwaiting: string
    badgePayPartial: string
    badgePayDone: string
    btnConfirmDeposit: string
    tableDetails: string
    /** Modal chi tiết đơn — `{id}` = UUID đơn */
    modalTitle: string
    modalInternalIdLine: string
    modalConsultedCustomer: string
    modalPaymentHeading: string
    modalOrderTotal: string
    /** Số cọc đơn này phải thu (`required_amount`), khác số đã nhận. */
    modalDepositRequiredAmount: string
    modalDepositNeed: string
    modalDepositDeposited: string
    modalCodAfterDeposit: string
    modalProductsHeading: string
    modalColImage: string
    modalColProduct: string
    modalCopyAddress: string
    toastAddressCopied: string
    toastAddressCopyFailed: string
    modalSkuPrefix: string
    modalColor: string
    modalSize: string
    modalQty: string
    modalOrderUnavailable: string
    modalOrderNoteLabel: string
    modalShippingAddressHeading: string
    modalContactSectionTitle: string
    kpiTodayRevenue: string
    kpiWaitingDeposit: string
    kpiDepositedOrders: string
    kpiDepositedRevenue: string
    kpiDepositCollected: string
    kpiShippingNow: string
    depositPercentStatsTitle: string
    depositPercentStatsHint: string
    depositPercentColShare: string
    revenueReportTitle: string
    revenueReportDesc: string
    revenueModeDay: string
    revenueModeWeek: string
    revenueModeMonth: string
    revenueModeYear: string
    revenueModeRange: string
    revenuePickDay: string
    revenueToday: string
    revenueThisWeek: string
    revenueLastWeek: string
    revenueThisMonth: string
    revenueLastMonth: string
    revenuePickMonth: string
    revenueViewMonth: string
    revenueYear: string
    revenueViewYear: string
    revenueViewRange: string
    revenuePeriod: string
    revenueAmount: string
    revenueOrderCount: string
    revenueCancelledReturned: string
    revenueLoading: string
    revenuePickPeriod: string
    revenueNeedDay: string
    revenueNeedWeek: string
    revenueNeedMonth: string
    revenueNeedYear: string
    revenueNeedRange: string
    revenueInvalidMonth: string
    revenueInvalidYear: string
    revenueLoadError: string
    tabReturned: string
    tableColDeposit: string
    tableColPayment: string
    depositNeed: string
    depositPaid: string
    depositNotRequired: string
    pageSize25: string
    pageSize50: string
    pageSize100: string
    pageSizeAria: string
    paginationSummary: string
    paginationSearchHint: string
    paginationFirst: string
    paginationPrev: string
    paginationNext: string
    paginationLast: string
    loadingOrders: string
    filterPayFailed: string
    confirmDepositTitle: string
    confirmDepositBody: string
    confirmDepositNoTxn: string
    confirmDepositManualHint: string
    confirmDepositReceivedLabel: string
    confirmDepositReceivedHint: string
    confirmDepositRemainingPreview: string
    confirmDepositRemainingFormula: string
    confirmDepositAmountRequired: string
    confirmDepositNoteLabel: string
    confirmDepositNotePlaceholder: string
    btnRejectDeposit: string
    btnConfirmDepositReceived: string
    btnCancelModal: string
    btnMarkShipping: string
    btnComplete: string
    btnApproveReturn: string
    btnRefundDeposit: string
    btnClose: string
    noAddress: string
    customerCodeLabel: string
    internalIdLabel: string
    paymentWhenReceive: string
    colQty: string
    colUnitPrice: string
    colLineTotal: string
    skuLabel: string
    modalImageLink: string
    modalChinaLink: string
    modalShopLink: string
    modalNoShopSlug: string
    modalOpenVariantImage: string
    timelineHeading: string
    timelineEmpty: string
    filterFulfillmentAll: string
    filterFulfillmentVietnam: string
    filterFulfillmentChina: string
    filterFulfillmentChinaNoDeposit: string
    filterFulfillmentNeedsReview: string
    badgeVietnam: string
    badgeChina: string
    badgeNeedsReview: string
    badgeSla4h: string
    badgeSla24h: string
    badgeDepositException: string
    siblingOrdersLabel: string
    btnClearCustoms: string
    btnStartVnPacking: string
    btnMarkOutForConfirm: string
    shipmentTrackingLabel: string
    shipmentProviderLabel: string
    emsLatestLabel: string
    shipmentWaitingLabel: string
    shipmentActorSystem: string
    shipmentActorSeller: string
    shipmentActorCarrier: string
    shipmentActorBuyer: string
    shipmentCarrierMeta: string
    shipmentStepConfirmed: string
    shipmentStepChinaPreparing: string
    shipmentStepChinaWarehouse: string
    shipmentStepInternational: string
    shipmentStepCustoms: string
    shipmentStepDomestic: string
    shipmentStepVietnamPicking: string
    shipmentStepVietnamPacked: string
    shipmentStepAwaitingBuyer: string
  }
  /** /dashboard/messaging/analytics — S0.8 dashboard doanh thu/conversion/UTM */
  partnerMessagingAnalytics: {
    pageTitle: string
    pageDescription: string
    allWorkspaces: string
    dateFrom: string
    dateTo: string
    applyFilter: string
    statRevenue: string
    statRevenueHint: string
    statOrders: string
    statOrdersHint: string
    statAvgOrderValue: string
    statVisitors: string
    statVisitorsHint: string
    statConversionRate: string
    revenueByDayTitle: string
    revenueByUtmTitle: string
    utmSourceColumn: string
    utmCampaignColumn: string
    topProductsTitle: string
    productColumn: string
    quantityColumn: string
    revenueColumn: string
    ordersColumn: string
    noData: string
  }
  /** /dashboard/messaging/marketing — remarketing hàng loạt (widget chat) */
  partnerMessagingMarketing: {
    pageTitle: string
    pageDescription: string
    workspaceLabel: string
    safeModeNote: string
    stepAudience: string
    audienceHint: string
    segmentPresetLabel: string
    segmentChat90d: string
    recipientCount: string
    loadingCount: string
    refreshPreview: string
    stepContent: string
    contentHint: string
    offerPercentLabel: string
    templateLabel: string
    mergeFieldsLabel: string
    personalizationNote: string
    channelEmailLabel: string
    channelEmailHint: string
    emailIntroLabel: string
    emailIntroPlaceholder: string
    emailStatsLabel: string
    testOptOutTitle: string
    optOutCountLabel: string
    testEmailLabel: string
    testEmailPlaceholder: string
    sendTestButton: string
    testEmailSent: string
    testEmailInvalid: string
    testEmailNotCustomer: string
    smtpNotConfigured: string
    stepSend: string
    sendHint: string
    sendButton: string
    saveDraft: string
    queueSuccessTitle: string
    queueSuccessDescription: string
    noRecipients: string
    draftSaved: string
    cancelled: string
    campaignHistory: string
    campaignHistoryHint: string
    reload: string
    noCampaigns: string
    statsLine: string
    viewLog: string
    cancelCampaign: string
    deliveryLog: string
    colRecipient: string
    colStatus: string
    colReason: string
    viewAllRecipients: string
    recipientListTitle: string
    colName: string
    colEmail: string
    colLastChat: string
    sendLimitsThisMonth: string
    exportCustomerEmailsExcel: string
    exportCustomerEmailsCsv: string
    exportCustomerEmailsHint: string
    exportCustomerEmailsEmpty: string
    exportCustomerEmailsDone: string
    exportCustomerEmailsLoading: string
    noWorkspace: string
  }
  /** /dashboard/messaging/notifications — tạo thông báo + email giống 188 */
  partnerMessagingNotifications: {
    pageTitle: string
    pageDescription: string
    workspaceLabel: string
    composeTitle: string
    composeHint: string
    titleLabel: string
    bodyLabel: string
    scheduleLabel: string
    expireHint: string
    sendEmailLabel: string
    pushHint: string
    smtpMissing: string
    audienceCount: string
    sendButton: string
    sending: string
    composeSuccess: string
    importTitle: string
    importHint: string
    colPhone: string
    colTitle: string
    colContent: string
    colTime: string
    colEmailOptional: string
    downloadTemplate: string
    importButton: string
    importing: string
    importSuccess: string
    resultTitle: string
    resultTotal: string
    resultSuccess: string
    resultError: string
    resultEmail: string
    historyTitle: string
    historyEmpty: string
    historyWhen: string
    historySource: string
    sourceCompose: string
    sourceImport: string
    noWorkspace: string
    errorGeneric: string
    errorMissingFile: string
    errorInvalidFile: string
    errorReadFile: string
    errorMissingColumns: string
    errorEmptySheet: string
    errorNoRecipients: string
    errorInvalidSchedule: string
  }
  /** /dashboard/messaging/settings — Quản lý gửi email (warmup + newsletter) */
  partnerMessagingEmail: {
    pageTitle: string
    pageDescription: string
    tabManage: string
    tabList: string
    warmupTitle: string
    warmupHint: string
    warmupEnabled: string
    startLimit: string
    dailyIncrement: string
    maxLimit: string
    maxLimitHint: string
    saveSettings: string
    saving: string
    saved: string
    smtpMissing: string
    statsTitle: string
    warmupDay: string
    dailyLimit: string
    sentToday: string
    birthdayToday: string
    marketingToday: string
    remainingToday: string
    unlimited: string
    birthdayAllTime: string
    activeSubscribers: string
    cronTitle: string
    birthdayCron: string
    runBirthdayNow: string
    runningBirthday: string
    birthdayRunOk: string
    channelsTitle: string
    cartEmail: string
    comebackEmail: string
    newsletterWelcome: string
    reminderTitle: string
    reminderHint: string
    reminderEnabled: string
    reminderPercent: string
    reminderMax: string
    reminderPreview: string
    reminderPreviewResult: string
    reminderSave: string
    testTitle: string
    testEmail: string
    testKind: string
    testBirthday: string
    testCart: string
    testComeback: string
    testNewsletter: string
    testBroadcast: string
    sendTest: string
    testOk: string
    logTitle: string
    logEmpty: string
    logWhen: string
    logKind: string
    logTo: string
    logStatus: string
    logSubject: string
    subscribersTitle: string
    searchPlaceholder: string
    filterAll: string
    filterActive: string
    filterInactive: string
    importTitle: string
    importHint: string
    importTextPlaceholder: string
    importFile: string
    importButton: string
    importing: string
    importResult: string
    exportCsv: string
    composeTitle: string
    composeHint: string
    subjectLabel: string
    bodyLabel: string
    sendBroadcast: string
    confirmBroadcast: string
    broadcasting: string
    broadcastOk: string
    noWorkspace: string
    errorGeneric: string
    errorSmtp: string
    errorWarmup: string
    errorInvalidEmail: string
    statusSent: string
    statusFailed: string
    statusSkipped: string
    colEmail: string
    colName: string
    colSource: string
    colStatus: string
    colWhen: string
    unsubscribe: string
    active: string
    inactive: string
  }
  /** /dashboard/messaging — trợ lý AI (chờ nhân viên + LLM / kho) */
  partnerMessagingAi: {
    panelTitle: string
    panelSubtitle: string
    tabSettings: string
    tabInventory: string
    /** Tab thống kê token API LLM */
    tabUsage: string
    usagePeriodLabel: string
    usagePeriodDay: string
    usagePeriodWeek: string
    usagePeriodMonth: string
    usagePeriodScopeDay: string
    usagePeriodScopeWeek: string
    usagePeriodScopeMonth: string
    /** Chế độ: lăn vs chọn ngày UTC */
    usageRangeModeLabel: string
    usageRangeModeRolling: string
    usageRangeModeCalendar: string
    usageCalendarFromLabel: string
    usageCalendarToLabel: string
    /** {from} {to} ngày YYYY-MM-DD ICT */
    usagePeriodScopeCalendar: string
    usagePresetToday: string
    usagePresetYesterday: string
    usagePresetThisWeek: string
    usagePresetLastWeek: string
    usagePresetThisMonth: string
    usagePresetLastMonth: string
    usagePresetYear: string
    usagePresetAll: string
    usageCreditHeroKicker: string
    usageCreditHeroHint: string
    usageApiHeroKicker: string
    usageApiHeroHint: string
    usageApiEmbedImageLine: string
    usageApiEmbedTextLine: string
    usageApiModelTableNote: string
    usageColYear: string
    usageCreditTypeFromImage: string
    usageCreditTypeSlideVerify: string
    usageCreditTypeLessonSlides: string
    usageCreditTypeInfographic: string
    usageCreditTypeMonthlyCurriculum: string
    usageCreditTypeEnglishLiveStart: string
    usageCreditTypeEnglishLiveUnlock: string
    usageCreditTypeEnglishPreset: string
    usageSectionCreditTitle: string
    usageSectionCreditIntro: string
    usageSectionApiTitle: string
    usageSectionApiIntro: string
    /** {scope} = usagePeriodScopeDay | Week | Month */
    tokenUsageIntro: string
    tokenUsageEmpty: string
    tokenUsageColProvider: string
    tokenUsageColModel: string
    tokenUsageColCalls: string
    tokenUsageColPrompt: string
    tokenUsageColCompletion: string
    tokenUsageColTotal: string
    /** Ước tính chi phí (VNĐ) theo bảng giá tham khảo — cột bảng token theo model */
    tokenUsageColEstimatedCost: string
    /** Đoạn giải thích + tỷ giá; có thể ghi env PARTNER_AI_TOKEN_COST_USD_TO_VND */
    tokenUsageCostDisclaimer: string
    /** Tổng ước tính; placeholder {amount} = số VNĐ định dạng */
    tokenUsageEstimatedTotalLabel: string
    /** Trung bình mỗi lần gọi */
    tokenUsageKpiAvg: string
    /** Cột % chi phí */
    tokenUsageColShare: string
    /** {detailAmount} {periodAmount} khi bảng chi tiết bị cắt */
    tokenUsageDetailMismatchNote: string
    /** Tổng chi tiết từng lần gọi; placeholder {amount} */
    tokenUsageDetailEstimatedTotalLabel: string
    /** Gom theo usage_kind (inbox / material_infer / …) */
    tokenUsageByKindTitle: string
    tokenUsageByKindIntro: string
    /** Gom theo ngày UTC */
    tokenUsageByDayTitle: string
    tokenUsageByDayIntro: string
    tokenUsageColDay: string
    /** Chi tiết usage_kind + model + chi phí ước tính */
    tokenUsageCostByKindAndModelTitle: string
    tokenUsageCostByKindAndModelIntro: string
    /** Gộp theo tuần (bắt đầu thứ Hai UTC) trong khoảng đã chọn */
    tokenUsageCostByWeekTitle: string
    tokenUsageCostByWeekIntro: string
    tokenUsageColWeekStart: string
    /** Gộp theo tháng lịch UTC (YYYY-MM) trong khoảng đã chọn */
    tokenUsageCostByMonthTitle: string
    tokenUsageCostByMonthIntro: string
    tokenUsageColMonthUtc: string
    /** Gợi ý khi có bảng chi phí theo nhánh/ngày/tuần/tháng */
    tokenUsageCostTablesNote: string
    /** Tab chi tiết thống kê token shop */
    usageSliceOverview: string
    usageSliceTime: string
    usageSliceCalls: string
    usageSliceMedia: string
    usageDetailApiTitle: string
    usageDetailApiIntro: string
    usageDetailColTime: string
    usageDetailColUsageKind: string
    usageTokenKindInbox: string
    usageTokenKindMaterialInfer: string
    usageTokenKindLandingImage: string
    usageDetailEmpty: string
    usageCreditLedgerTitle: string
    usageCreditLedgerIntro: string
    usageCreditLedgerEmpty: string
    usageCreditColType: string
    usageCreditColAmount: string
    usageCreditColCount: string
    usageCreditDetailTitle: string
    usageCreditColWhen: string
    usageCreditColSingle: string
    usageLogoCreditTitle: string
    usageLogoCreditIntro: string
    usageLogoCreditCappedNote: string
    usageLogoCreditEmpty: string
    usageLogoColModel: string
    usageLogoColStatus: string
    usageNoOwnerHint: string
    usageEmbedImageTitle: string
    usageEmbedImageIntro: string
    usageEmbedImageEmpty: string
    usageEmbedTextTitle: string
    usageEmbedTextIntro: string
    usageEmbedTextEmpty: string
    usageEmbedTextSourceQuery: string
    usageEmbedColSource: string
    usageEmbedSourceInventory: string
    usageEmbedSourceGuest: string
    usageEmbedColPromptSum: string
    usageEmbedColTotalSum: string
    usageEmbedDetailTitle: string
    usageEmbedColInventoryId: string
    /** Thống kê Gemini tạo ảnh (chất liệu / thực tế) — tab Token API */
    usageImageGenTitle: string
    usageImageGenIntro: string
    usageImageGenEmpty: string
    usageImageGenColKind: string
    usageImageGenKindMaterial: string
    usageImageGenKindRealUse: string
    usageImageGenColCalls: string
    usageImageGenColTotalTokens: string
    usageImageGenTotalCallsLabel: string
    /** Tên gọi nội bộ / sản phẩm cho Gemini tạo ảnh inbox */
    usageNanoBananaBadge: string
    /** Gợi ý model — tab Token */
    usageNanoBananaModelHint: string
    /** Thống kê lượt gọi; placeholder {calls} */
    usageNanoBananaStatCalls: string
    /** Thống kê token; placeholder {tokens} */
    usageNanoBananaStatTokens: string
    enableLabel: string
    enableHint: string
    delayLabel: string
    delayHint: string
    typingMinLabel: string
    typingMaxLabel: string
    typingHint: string
    productConsultationContextLabel: string
    productConsultationContextHint: string
    productConsultationContextPlaceholder: string
    afterSalesReturnAddressLabel: string
    afterSalesReturnAddressHint: string
    afterSalesReturnAddressPlaceholder: string
    shippingLookupTitle: string
    shippingLookupHint: string
    shippingLookupUrlLabel: string
    shippingLookupUrlPlaceholder: string
    shippingLookupKeyLabel: string
    shippingLookupKeyHint: string
    shippingLookupKeyPlaceholder: string
    shippingLookupKeyConfigured: string
    shippingLookupKeyMissing: string
    shippingLookupTestButton: string
    shippingLookupClearKey: string
    shippingLookupGuideLink: string
    disclosureToggle: string
    disclosureSuffixLabel: string
    disclosureSuffixHint: string
    saveSettings: string
    loadError: string
    faqKeywordsLabel: string
    faqKeywordsHint: string
    faqAnswerLabel: string
    faqSortLabel: string
    faqActiveLabel: string
    inactiveBadge: string
    addFaq: string
    saveRow: string
    deleteRow: string
    cancelEdit: string
    inventoryName: string
    inventorySku: string
    inventoryDesc: string
    inventoryStock: string
    inventoryPrice: string
    inventorySort: string
    inventoryImageUrl: string
    inventoryImageUrlHint: string
    inventoryProductUrl: string
    inventoryProductUrlHint: string
    inventoryProductVideoUrl: string
    inventoryProductVideoUrlHint: string
    inventoryOpenProductPage: string
    inventoryOpenProductVideo: string
    inventoryListCount: string
    inventoryListScrollHint: string
    inventoryColId: string
    inventoryColWeb: string
    inventoryColMainImage: string
    inventoryColGallery: string
    inventoryColDetailImages: string
    inventoryColSlug: string
    inventoryColBrand: string
    inventoryColQty: string
    inventoryColStatus: string
    inventoryColSourceStock: string
    inventoryColImageI18n: string
    inventoryColActions: string
    inventoryDeleteSelected: string
    inventoryDeleteSelectedBusy: string
    inventoryDeleteSelectedConfirm: string
    inventoryDeleteSelectedOk: string
    inventoryDeleteSelectedFailed: string
    inventoryStatusShown: string
    inventoryStatusHidden: string
    inventoryViewWeb: string
    inventoryViewDetail: string
    inventoryDetailTitle: string
    inventoryDetailBack: string
    inventoryDetailLoading: string
    inventoryDetailFailed: string
    inventoryDetailEmbeddingOmitted: string
    inventoryEmptyCell: string
    inventoryClearanceBadge: string
    /** Link /messaging/p/{slug}?ctx_* — mở chat tư vấn kèm ảnh SP */
    inventoryGuestConsultLink: string
    inventoryGuestConsultLinkHint: string
    inventoryGuestConsultLinkNeedSave: string
    inventoryGuestConsultLinkCopied: string
    inventoryConsultNote: string
    inventoryConsultNoteHint: string
    inventoryDescHint: string
    inventoryStockHint: string
    inventoryMaterialNote: string
    inventoryMaterialNoteHint: string
    inventoryMaterialDetailImageUrl: string
    inventoryMaterialDetailImageUrlHint: string
    inventoryRealUseImageUrl: string
    inventoryRealUseImageUrlHint: string
    inventoryRealUseImageUrl2: string
    inventoryRealUseImageUrl2Hint: string
    inventoryRemarketingId: string
    inventoryRemarketingIdHint: string
    inventoryFieldsGuide: string
    /** Nút/link tới /dashboard/api-integration — Open Catalog */
    inventoryOpenApiLink: string
    inventoryOpenApiHint: string
    listingImportTitle: string
    listingImportIntro: string
    /** {n} số dòng bị loại, {brands} tên thương hiệu */
    listingImportMajorBrandDropped: string
    listingImportCookieTitle: string
    listingImportCookieHint: string
    listingImportCookiePaste: string
    listingImportCookieSave: string
    listingImportCookieClear: string
    listingImportPandamallUser: string
    listingImportPandamallPass: string
    listingImportPandamallPassKeep: string
    listingImportDraftEditHint: string
    /** Nút trên đợt cào: mở nháp done để đăng lên kho shop */
    listingImportProductsButton: string
    listingImportProductsButtonBusy: string
    listingImportProductsButtonTitle: string
    /** {n} = số nháp đang chọn */
    listingImportProductsSubmit: string
    /** {done} {total} tiến trình import */
    listingImportProductsSubmitting: string
    /** Nút teal: chọn file .xlsx catalog 41 cột — cùng API kho, overwrite=false */
    listingImportExcelButton: string
    listingImportExcelButtonBusy: string
    listingImportExcelButtonTitle: string
    listingImportExcelUploading: string
    /** {mb} kích thước file */
    listingImportExcelUploadingLarge: string
    /** {pct} {loaded} {total} MB */
    listingImportExcelUploadPct: string
    listingImportExcelProcessing: string
    listingImportExcelCancel: string
    listingImportExcelCancelling: string
    listingImportExcelHideTrack: string
    listingImportExcelClose: string
    /** {inserted} {updated} {deleted} — {deleted} có thể rỗng */
    listingImportExcelSuccess: string
    /** {n} số dòng xóa — gắn vào {deleted} */
    listingImportExcelSuccessDeleted: string
    listingImportExcelFailedTitle: string
    listingImportExcelFailedToast: string
    listingImportExcelOkTitle: string
    listingImportExcelDoneTitle: string
    /** {n} số cảnh báo */
    listingImportExcelWarnings: string
    listingImportExcelCancelTitle: string
    listingImportExcelCancelBody: string
    listingImportExcelCancelToast: string
    sourceStockTitle: string
    sourceStockIntro: string
    sourceStockApiError: string
    sourceStockClose: string
    sourceStockDomainLabel: string
    sourceStockDomainCssbuy: string
    sourceStockDomainVipomall: string
    sourceStockTestHeading: string
    sourceStockTestHint: string
    sourceStockTestRunning: string
    sourceStockTestRun: string
    sourceStockTestPlaceholder: string
    sourceStockEligible: string
    sourceStockIneligible: string
    sourceStockMerged: string
    sourceStockWorkerHeading: string
    sourceStockOn: string
    sourceStockOff: string
    sourceStockPauseFlag: string
    sourceStockDaemon: string
    sourceStockRunning: string
    sourceStockIdle: string
    sourceStockWorkerLoading: string
    sourceStockWriting: string
    sourceStockPause: string
    sourceStockResume: string
    sourceStockPausedOk: string
    sourceStockResumedOk: string
    sourceStockChecking: string
    sourceStockCheckingHint: string
    sourceStockCheckingEmpty: string
    sourceStockLastDone: string
    sourceStockLastDoneHint: string
    sourceStockLastDoneEmpty: string
    sourceStockUpcoming: string
    sourceStockUpcomingHint: string
    sourceStockUpcomingEmpty: string
    sourceStockRefreshingQueue: string
    sourceStockRefreshQueue: string
    sourceStockRefreshingReport: string
    sourceStockRefreshReport: string
    sourceStockResetPdp: string
    sourceStockStatTotal: string
    sourceStockStatEligible: string
    sourceStockStatTraffic: string
    sourceStockStatCooldown: string
    sourceStockStatNever: string
    sourceStockStatRescan: string
    sourceStockStatNoPdp: string
    sourceStockTtlHint: string
    sourceStockReportHeading: string
    sourceStockCountTtl: string
    sourceStockCountChecked: string
    sourceStockCountOos: string
    sourceStockCountIn: string
    sourceStockCountQtyPos: string
    sourceStockCountQtyZero: string
    sourceStockOosTable: string
    sourceStockSelectAll: string
    sourceStockClearSel: string
    sourceStockDeleteDb: string
    sourceStockClearFlag: string
    sourceStockRecheck: string
    sourceStockDeleteAllWindow: string
    sourceStockClearAllWindow: string
    sourceStockRecheckAllWindow: string
    sourceStockColName: string
    sourceStockColQty: string
    sourceStockOosEmpty: string
    sourceStockInTable: string
    sourceStockInEmpty: string
    sourceStockTtlTable: string
    sourceStockTtlEmpty: string
    sourceStockResetTitle: string
    sourceStockResetBody: string
    sourceStockResetType: string
    sourceStockCancel: string
    sourceStockResetting: string
    sourceStockResetConfirm: string
    sourceStockResetOk: string
    sourceStockDeleteTitle: string
    sourceStockDeleteBody: string
    sourceStockDeleting: string
    sourceStockDeleteConfirm: string
    sourceStockDeletedOk: string
    sourceStockClearedOk: string
    sourceStockRecheckOk: string
    sourceStockPlatformLabel: string
    sourceStockLinkLabel: string
    sourceStockStartedLabel: string
    sourceStockStatusLabel: string
    sourceStockNormalizedLabel: string
    sourceStockJustNow: string
    sourceStockMinutesAgo: string
    sourceStockHoursAgo: string
    sourceStockDaysAgo: string
    sourceStockReadMore: string
    sourceStockReadMoreP1: string
    sourceStockReadMoreP2: string
    sourceStockReadMoreP3: string
    sourceStockFlowLabel: string
    sourceStockFlowValue: string
    sourceStockFlowHint: string
    sourceStockDomainHint: string
    sourceStockCoerceCssbuy: string
    sourceStockCoerceVipomall: string
    sourceStockCoercePandamall: string
    sourceStockBranchCssbuy: string
    sourceStockBranchVipomall: string
    sourceStockBranchPandamall: string
    sourceStockBranchMerged: string
    sourceStockPauseOnDetail: string
    sourceStockRamLabel: string
    sourceStockCycleLabel: string
    sourceStockIdlePrefix: string
    sourceStockCommitFail: string
    sourceStockCommitOk: string
    sourceStockCommitUnknown: string
    sourceStockCommitWhen: string
    sourceStockCommitNone: string
    sourceStockMultiProcess: string
    sourceStockProgressHeading: string
    sourceStockUpcomingList: string
    sourceStockFinishedLabel: string
    sourceStockQueueHeading: string
    sourceStockCountHow: string
    sourceStockCountHowBody: string
    sourceStockTtlClassic: string
    sourceStockPdpGap: string
    sourceStockPdpWindow: string
    sourceStockReportExplain: string
    sourceStockReportExplainBody: string
    sourceStockReportFrom: string
    sourceStockReportNewestNote: string
    sourceStockReportUtc: string
    sourceStockNoChecked: string
    sourceStockOosWhyTitle: string
    sourceStockOosWhy1: string
    sourceStockOosWhy2: string
    sourceStockOosWhy3: string
    sourceStockOosWhy4: string
    sourceStockColDbId: string
    sourceStockColLinkDb: string
    sourceStockColVipomall: string
    sourceStockColCssbuy: string
    sourceStockColSku: string
    sourceStockColPlatform: string
    sourceStockColChecked: string
    sourceStockColBatch: string
    sourceStockColPdp: string
    sourceStockColActions: string
    sourceStockViewPdp: string
    sourceStockOpenClose: string
    sourceStockPageOn: string
    sourceStockPageFooter: string
    sourceStockSelectedOf: string
    sourceStockByMarks: string
    sourceStockWindowOos: string
    sourceStockDeleteLine: string
    sourceStockDeleteHint: string
    sourceStockClearLine: string
    sourceStockClearHint: string
    sourceStockRecheckLine: string
    sourceStockRecheckHint: string
    sourceStockServerTitle: string
    sourceStockServerBody: string
    sourceStockResetP1: string
    sourceStockResetP2: string
    sourceStockResetP3: string
    sourceStockResetPhraseNote: string
    sourceStockDeleteAndMore: string
    sourceStockDeleteWaiting: string
    sourceStockDeleteRunning: string
    sourceStockDeleteChunkNote: string
    sourceStockDeleteRetryNote: string
    sourceStockDeletePartial: string
    sourceStockQueueLoading: string
    sourceStockQueueMissing: string
    sourceStockReportLoading: string
    sourceStockReportRetry: string
    sourceStockReportEmpty: string
    imageLocTitle: string
    imageLocIntro: string
    imageLocRefresh: string
    imageLocAiOffBanner: string
    imageLocBulkHint: string
    imageLocModeLabel: string
    imageLocModeLocal: string
    imageLocModeLocalHint: string
    imageLocModeGemini: string
    imageLocModeGeminiHint: string
    imageLocModeOpenai: string
    imageLocModeOpenaiHint: string
    imageLocNeedSelect: string
    imageLocAiOff: string
    imageLocCustomModel: string
    imageLocGeminiModel: string
    imageLocGeminiModelHint: string
    imageLocGeminiSize: string
    imageLocGeminiSizeHint: string
    imageLocEnvDefault: string
    imageLocOpenaiModel: string
    imageLocOpenaiOut: string
    imageLocLanguage: string
    imageLocLangVi: string
    imageLocLangEn: string
    imageLocLangTh: string
    imageLocLangId: string
    imageLocSelectedOnly: string
    imageLocForce: string
    imageLocStatPending: string
    imageLocStatDone: string
    imageLocStatError: string
    imageLocStatSkip: string
    imageLocStatRun: string
    imageLocOffPeak: string
    imageLocOffPeakHint: string
    imageLocLogoLabel: string
    imageLocLogoHint: string
    imageLocLogoUpload: string
    imageLocLogoSave: string
    imageLocLogoSaved: string
    imageLocTestProduct: string
    imageLocAllPending: string
    imageLocErrorDetails: string
    imageLocPeakWaitTitle: string
    imageLocPeakNowTitle: string
    imageLocStart: string
    imageLocStarting: string
    imageLocStartMore: string
    imageLocQueued: string
    imageLocJobsHeading: string
    imageLocJobsEmpty: string
    imageLocJobsLoading: string
    imageLocCancelGraceful: string
    imageLocCancelForce: string
    imageLocDelete: string
    imageLocDeleteTerminal: string
    imageLocSelectRequired: string
    imageLocSelectProduct: string
    imageLocProbeTitle: string
    imageLocProbeHint: string
    imageLocProbeDrop: string
    imageLocProbeDropHint: string
    imageLocProbeReplace: string
    imageLocProbeClear: string
    imageLocProbeApparel: string
    imageLocProbeApparelYes: string
    imageLocProbeApparelNo: string
    imageLocProbeApparelHint: string
    imageLocProbeRun: string
    imageLocProbeRunning: string
    imageLocProbeNeedFile: string
    imageLocProbeUrl: string
    imageLocProbeUrlPlaceholder: string
    imageLocProbeBadUrl: string
    imageLocProbeFolder: string
    imageLocProbeOpenAll: string
    imageLocProbeEmpty: string
    imageLocProbeExpires: string
    imageLocProbeDaysLeft: string
    imageLocProbeOriginal: string
    imageLocProbeResult: string
    imageLocProbeEngineLocal: string
    imageLocProbeEngineAi: string
    imageLocProbeEngineKeep: string
    imageLocProbeEngineDelete: string
    imageLocProbeLog: string
    imageLocProbeModel: string
    imageLocProbeClose: string
    imageLocProbeDeleteNow: string
    imageLocProbeCount: string
    imageLocProbeCollapse: string
    imageLocProbePrev: string
    imageLocProbeNext: string
    imageLocProbeCounter: string
    imageLocProbeError: string
    imageLocProbeRunningBadge: string
    inventoryExternalSyncTitle: string
    inventoryExternalSyncIntro: string
    inventoryExternalSyncReconcileHint: string
    inventoryExternalSyncListUrlLabel: string
    inventoryExternalSyncListUrlHint: string
    inventoryExternalSyncColNano: string
    inventoryExternalSyncColCustomer: string
    inventoryExternalSyncColSample: string
    inventoryExternalSyncColCustomerHint: string
    inventoryExternalSyncSampleHint: string
    inventoryExternalSyncVectorCol: string
    inventoryExternalSyncVectorImage: string
    inventoryExternalSyncVectorText: string
    inventoryExternalSyncVectorFootnote: string
    inventoryExternalSyncSave: string
    inventoryExternalSyncSaveRunning: string
    inventoryExternalSyncSaved: string
    inventoryExternalSyncLoadError: string
    inventoryExternalSyncPreset188: string
    inventoryExternalSyncPresetSapo: string
    inventoryExternalSyncSapoBadge: string
    inventoryExternalSyncSapoHint: string
    inventoryExternalSyncRowRemarketing: string
    inventoryExternalSyncRowStockQty: string
    inventoryExternalSyncRowSlug: string
    inventoryExternalSyncRowIsActive: string
    inventoryExternalSyncRowImageConsult: string
    /** Màu sắc dạng JSON mảng — map tới trường API khách (vd colors) */
    inventoryExternalSyncRowColorsJson: string
    /** Đồng bộ GET từ kho khách — cron + nút tay */
    inventoryExternalSyncAutoLabel: string
    inventoryExternalSyncAutoHint: string
    inventoryExternalSyncIntervalLabel: string
    inventoryExternalSyncIntervalHint: string
    inventoryExternalSyncRemarketingSnapshotHint: string
    inventoryExternalSyncRunNow: string
    inventoryExternalSyncRunPending: string
    inventoryExternalSyncRunSuccess: string
    inventoryExternalSyncLastSuccess: string
    inventoryExternalSyncNeverSynced: string
    inventoryExternalSyncLastErrorLabel: string
    inventoryExternalSyncInitialPending: string
    inventoryExternalSyncInitialProgress: string
    inventoryExternalSyncErrNoPartnerId: string
    inventoryExternalSyncErrMissingListUrl: string
    inventoryExternalSyncErrInvalidListUrl: string
    inventoryExternalSyncErrNotJsonObject: string
    inventoryExternalSyncErrNoProductsArray: string
    inventoryExternalSyncErrFetchTimeout: string
    inventoryExternalSyncErrFetchFailed: string
    inventoryExternalSyncErrNoValidRows: string
    inventoryExternalSyncErrListInventoryFailed: string
    inventoryExternalSyncErrUpsertFailed: string
    /** Báo cáo sau mỗi lần đồng bộ GET kho khách (thông báo + email + push) */
    inventoryExternalCatalogSyncReportTitleOk: string
    inventoryExternalCatalogSyncReportTitleFail: string
    inventoryExternalCatalogSyncReportSourceManual: string
    inventoryExternalCatalogSyncReportSourceCron: string
    /**
     * {time} ISO · {source} · {shop} · {fetched}{mapped}{remarketing}{inserted}{updated}{deleted}{embedNote}{extraNote}
     */
    inventoryExternalCatalogSyncReportBodyOk: string
    /**
     * {time} · {source} · {shop} · {code} · {detail}
     */
    inventoryExternalCatalogSyncReportBodyFail: string
    inventoryExternalCatalogSyncReportEmbedDeferred: string
    inventoryExternalCatalogSyncReportEmbedSync: string
    inventoryExternalCatalogSyncReportExtraEmptyApi: string
    inventoryDownloadTemplate: string
    inventoryExportExcel: string
    inventoryImportExcel: string
    /** File mẫu / import khớp ~41 cột Excel 188 + file kho 12 cột cũ */
    inventoryExcel188Hint: string
    /** Tải lại 9 sản phẩm demo (túi/giày/quần áo) sau khi merchant đã xóa */
    inventoryReloadDemoProducts: string
    inventoryReloadDemoHint: string
    /** {count} = số sản phẩm vừa thêm */
    inventoryReloadDemoSuccess: string
    inventoryReloadDemoNone: string
    inventoryReloadDemoFailed: string
    /** PS.10 — Product Studio: nút mở wizard đăng sản phẩm thủ công/AI */
    productStudioOpenButton: string
    productStudioTitle: string
    productStudioManualTab: string
    productStudioAiTab: string
    productStudioFieldName: string
    productStudioFieldPrice: string
    productStudioFieldMaterial: string
    productStudioFieldStyle: string
    productStudioFieldGender: string
    productStudioFieldProductType: string
    productStudioFieldSizes: string
    productStudioFieldNoSize: string
    productStudioFieldColors: string
    productStudioAddColor: string
    productStudioColorName: string
    productStudioColorImage: string
    productStudioFieldMainImage: string
    productStudioFieldGallery: string
    productStudioFieldDescription: string
    productStudioFieldNotes: string
    productStudioFieldStock: string
    productStudioUploadButton: string
    productStudioUploading: string
    productStudioSubmit: string
    productStudioSubmitting: string
    productStudioSuccess: string
    productStudioCancel: string
    productStudioRemove: string
    productStudioRequiredName: string
    productStudioRequiredImage: string
    productStudioRequiredPrice: string
    productStudioAiComingSoon: string
    productStudioRefImagesLabel: string
    productStudioColorNamesLabel: string
    productStudioModelPresenceLabel: string
    productStudioShotStyleLabel: string
    productStudioAspectRatioLabel: string
    productStudioImageModelLabel: string
    productStudioImageModelPro: string
    productStudioImageModelFlash: string
    productStudioImageModelFlash3: string
    productStudioCreditPerImage: string
    productStudioMaterialCreditNote: string
    productStudioGalleryCountLabel: string
    productStudioDetailCountLabel: string
    productStudioStartStudio: string
    productStudioApprove: string
    productStudioRegenerate: string
    productStudioStudioDone: string
    productStudioSuggestName: string
    productStudioSuggestedName: string
    productStudioStepAttrs: string
    productStudioStepStudioSettings: string
    productStudioStepStudio: string
    productStudioStepImages: string
    productStudioStepPublish: string
    productStudioManualModeHint: string
    productStudioColorRowHint: string
    productStudioRequiredColor: string
    productStudioColorNameMissing: string
    productStudioRequiredGallery: string
    productStudioStartPublish: string
    productStudioNamePlaceholder: string
    productStudioColorNamePlaceholder: string
    productStudioImageEmpty: string
    productStudioFieldGalleryMin: string
    productStudioManualAiDescHint: string
    productStudioNext: string
    productStudioBack: string
    productStudioRequiredMaterial: string
    productStudioRequiredSizes: string
    productStudioRequiredModelFields: string
    productStudioAiModeHint: string
    productStudioTypeApparel: string
    productStudioTypeShoes: string
    productStudioTypeAccessory: string
    productStudioTypeHousehold: string
    productStudioTypeFood: string
    productStudioTypeOther: string
    productStudioGenderFemale: string
    productStudioGenderMale: string
    productStudioGenderUnisex: string
    productStudioShotStudio: string
    productStudioShotLifestyle: string
    productStudioShotOutdoor: string
    productStudioModelNone: string
    productStudioModelYes: string
    productStudioModelGender: string
    productStudioModelAge: string
    productStudioModelEthnicity: string
    productStudioModelAgeBaby: string
    productStudioModelAgeChild: string
    productStudioModelAgeTeen: string
    productStudioModelAgeAdult: string
    productStudioModelAgeMiddle: string
    productStudioModelEthnicityAsian: string
    productStudioModelEthnicityWestern: string
    productStudioNonWearableHint: string
    productStudioTabColor: string
    productStudioTabGallery: string
    productStudioTabMaterial: string
    productStudioTabDetail: string
    productStudioTabDetailOptional: string
    productStudioColorFirstHint: string
    productStudioColorNextHint: string
    productStudioGalleryHint: string
    productStudioDetailHint: string
    productStudioMaterialHint: string
    productStudioSampleImage: string
    productStudioSampleImageNew: string
    productStudioPickRefs: string
    productStudioGenerate: string
    productStudioApproveContinue: string
    productStudioFaceLockLabel: string
    productStudioProgressTitle: string
    productStudioProgressColor: string
    productStudioProgressGallery: string
    productStudioProgressMaterial: string
    productStudioProgressDetail: string
    productStudioSelectGalleryStep: string
    productStudioSelectDetailStep: string
    productStudioConfirmSelection: string
    productStudioSkipDetail: string
    productStudioResumeTitle: string
    productStudioResumeContinue: string
    productStudioResumeDelete: string
    productStudioNoUploadHere: string
    productStudioSizeChipPlaceholder: string
    productStudioNeedAttach: string
    productStudioNeedRefs: string
    productStudioSeoName: string
    productStudioShotLocked: string
    productStudioSwitchTabHint: string
    productStudioMinPublishHint: string
    productStudioPromptColorPlaceholder: string
    productStudioGalleryMinHint: string
    productStudioDetailOptionalHint: string
    inventoryImportReplaceWarning: string
    /** {count} tổng dòng; {inserted} thêm mới; {updated} cập nhật; {deleted} đã xóa */
    inventoryImportSuccess: string
    inventoryImportFailed: string
    /** Tiến trình nhập Excel: đang gửi file (có thể kèm % trên UI) */
    inventoryExcelImportUploading: string
    /** Trình duyệt không báo được % — thanh không xác định */
    inventoryExcelImportSending: string
    inventoryErrInvalidXlsx: string
    inventoryErrEmptySheet: string
    inventoryErrMissingName: string
    inventoryErrNoRows: string
    inventoryErrNoFile: string
    inventoryErrFileTooLarge: string
    inventoryErrTooManyRows: string
    inventoryLoadMore: string
    /** Tìm kho bằng vector (tab Kho) */
    inventoryVectorSearchPlaceholder: string
    inventoryVectorSearchHint: string
    inventoryVectorSearchByText: string
    inventoryVectorSearchByImage: string
    inventoryVectorSearchClear: string
    inventoryVectorSearching: string
    inventoryVectorSearchFailed: string
    inventoryVectorSearchNoResults: string
    addInventory: string
    edit: string
    emptyFaq: string
    emptyInventory: string
    /** {count} = số dòng kho */
    inventoryProductCountSummary: string
    inventoryEmbeddingTitle: string
    inventoryEmbeddingSummary: string
    inventoryEmbeddingSyncNow: string
    inventoryEmbeddingSyncRunning: string
    inventoryEmbeddingSyncDoneTitle: string
    inventoryEmbeddingSyncDoneBody: string
    /** Gợi ý: đồng bộ tự động khi mở trang + cron nền */
    inventoryEmbeddingAutoHint: string
    inventoryTextEmbeddingTitle: string
    inventoryTextEmbeddingSummary: string
    inventoryTextEmbeddingAutoHint: string
    inventoryEmbeddingErrorsTitle: string
    inventoryEmbeddingErrorsSummary: string
    inventoryEmbeddingErrorsEmpty: string
    inventoryEmbeddingErrorsColSku: string
    inventoryEmbeddingErrorsColName: string
    inventoryEmbeddingErrorsColImageError: string
    inventoryEmbeddingErrorsColTextError: string
    inventoryEmbeddingErrorsColUpdatedAt: string
    inventoryEmbeddingErrorsLoadMore: string
    inventoryEmbeddingErrorsExportCsv: string
    inventoryEmbeddingErrorsExporting: string
    inventoryEmbeddingErrorsExportDone: string
    inventoryEmbeddingErrorsExportEmpty: string
    inventoryEmbeddingErrorsLoadFailed: string
    inventoryEmbeddingErrorsCsvHeaderSku: string
    inventoryEmbeddingErrorsCsvHeaderName: string
    inventoryEmbeddingErrorsCsvHeaderId: string
    inventoryEmbeddingErrorsCsvHeaderImageUrl: string
    inventoryEmbeddingErrorsCsvHeaderImageError: string
    inventoryEmbeddingErrorsCsvHeaderImageErrorAt: string
    inventoryEmbeddingErrorsCsvHeaderTextError: string
    inventoryEmbeddingErrorsCsvHeaderTextErrorAt: string
    cronSetupHint: string
    /** Trạng thái nút gạt AI */
    toggleStatusOn: string
    toggleStatusOff: string
    aiEngineTitle: string
    /** Placeholder {model} = DEEPSEEK_MODEL hoặc mặc định */
    aiEngineDescription: string
    disclosureSwitchOn: string
    disclosureSwitchOff: string
    /** FAQ mẫu: giới thiệu dưới tab FAQ */
    faqPresetsIntro: string
    faqPresetSaveHint: string
    faqPresetAnswerRequired: string
    faqCustomSectionTitle: string
    faqCustomSectionIntro: string
    faqCustomAddTitle: string
    faqCustomQuestionLabel: string
    faqCustomQuestionHint: string
    faqCustomKeywordsRequired: string
    faqPresetQuestions: {
      stock: string
      shipping: string
      price: string
      size_fit: string
      payment: string
      return_policy: string
      order_track: string
      warranty: string
      authentic: string
      promo: string
    }
    visionSearchTitle: string
    visionSearchHint: string
    visionSearchEnable: string
    /** Chọn quốc gia shop → gợi ý vùng Vision */
    visionShopCountryLabel: string
    visionShopCountryHint: string
    visionShopCountryCustom: string
    visionShopCountryAdvancedHint: string
    visionLocationLabel: string
    visionCategoryLabel: string
    visionBucketOverrideLabel: string
    visionBucketOverrideHint: string
    /** {total} mặt hàng kho; {withImage} dòng URL ảnh https */
    visionWarehouseInventorySummary: string
    visionCatalogSyncStatsTitle: string
    /** {n} = số dòng */
    visionCatalogSyncStatsLineSynced: string
    visionCatalogSyncStatsLinePending: string
    visionCatalogSyncStatsLineNoHttps: string
    visionCatalogSyncStatsLineExcluded: string
    visionCatalogSyncStatsExplain: string
    visionSyncButton: string
    /** Gợi ý dưới nút đồng bộ: bật tính năng → tự đồng bộ nhiều lượt có giới hạn */
    visionSyncAutoWhenEnableHint: string
    visionSyncing: string
    visionSyncOk: string
    visionIndexReady: string
    visionIndexNotReady: string
    visionLastSynced: string
    visionSyncErrorLabel: string
    visionWarehouseReindexPending: string
    visionWarehouseCorpusUnsupportedType: string
    visionProductSearchMaintenanceTitle: string
    visionProductSearchMaintenanceDetail: string
    visionSyncToastImported: string
    visionSyncToastRemoved: string
    visionSyncToastMore: string
    visionSyncToastIdle: string
    /** Placeholder {n} = số lượt gọi API đồng bộ trong một chuỗi */
    visionSyncChainedRounds: string
    visionSyncChainedStoppedMaxRounds: string
    visionSyncChainedStoppedTimeout: string
    /** Chạm trần tuyệt đối số lượt — cần bấm đồng bộ hoặc kiểm tra lỗi */
    visionSyncChainedAbortedSafety: string
    /** Đồng bộ catalog Vision nền (cron VPS) */
    visionBgSyncTitle: string
    visionBgSyncHint: string
    visionBgSyncButton: string
    visionBgSyncUseResumeHint: string
    visionBgSyncCancel: string
    visionBgSyncDismiss: string
    visionBgSyncStatusQueued: string
    visionBgSyncStatusRunning: string
    visionBgSyncStatusDone: string
    visionBgSyncStatusError: string
    visionBgSyncStatusIdle: string
    visionBgSyncReportTitle: string
    visionBgSyncFieldRounds: string
    visionBgSyncFieldImported: string
    visionBgSyncFieldRemoved: string
    visionBgSyncFieldHasMore: string
    visionBgSyncFieldLastScanned: string
    visionBgSyncFieldStopped: string
    visionBgSyncFieldMessage: string
    visionBgSyncFieldServerError: string
    visionBgSyncBoolYes: string
    visionBgSyncBoolNo: string
    visionBgSyncPollingNote: string
    /** Tiến trình đăng chỉ mục Google (job queued/running) */
    visionBgSyncProgressTitle: string
    /** {imported} {total} */
    visionBgSyncProgressRatio: string
    visionBgSyncProgressHint: string
    visionBgSyncProgressNoImageRows: string
    /** Giải thích 0% khi queued — chưa có cron / chưa chạy lượt xử lý */
    visionBgSyncQueuedExplain: string
    /** POST trang cài đặt khi auto-refresh */
    visionBgSyncPostRefreshExplain: string
    visionBgSyncRunSliceButton: string
    visionBgSyncRunSliceHint: string
    /** {rounds} {partners} */
    visionBgSyncRunSliceOk: string
    visionBgSyncEnqueueOk: string
    visionBgSyncToastDone: string
    visionBgSyncToastError: string
    visionBgSyncAlreadyActive: string
    visionBgSyncAlreadyActiveRefreshHint: string
    visionBgSyncEnableVisionFirst: string
    visionBgSyncSaveSettingsFirst: string
    /** Map stoppedReason trong JSON báo cáo cron */
    visionBgSyncStopCompleted: string
    visionBgSyncStopError: string
    visionBgSyncStopCronSlice: string
    visionBgSyncStopBadCursor: string
    visionBgSyncServerErrCursor: string
    visionBgSyncMsgCompleted: string
    visionBgSyncMsgInProgress: string
    visionBgSyncMsgBadCursor: string
    visionHealthPanelTitle: string
    visionHealthStatusHealthy: string
    visionHealthStatusWarning: string
    visionHealthStatusStuck: string
    visionHealthStatusIdle: string
    visionHealthPendingCount: string
    visionHealthChecksumDone: string
    visionHealthLockAge: string
    visionHealthLockBusy: string
    visionHealthLockFree: string
    visionHealthLockOwner: string
    visionHealthOwnerUnknown: string
    visionHealthHeartbeatAge: string
    visionHealthHeartbeatAlive: string
    visionHealthHeartbeatNone: string
    visionHealthLastProgress: string
    visionHealthLastProgressNone: string
    visionHealthUnlockButton: string
    visionHealthUnlockOk: string
    visionEmergencyDisableButton: string
    visionEmergencyDisableConfirm: string
    visionEmergencyDisableOk: string
    /** Xóa dòng kho → tự gỡ Vision (thay cho file danh sách gỡ) */
    visionInventoryDeleteRemovesIndexNote: string
    imageSearchApiTitle: string
    imageSearchApiHint: string
    imageSearchApiEnable: string
    imageSearchApiKeyConfigured: string
    imageSearchApiKeyMissing: string
    imageSearchApiEndpointLabel: string
    imageSearchApiBaseUrlNote: string
    imageSearchApiDocHint: string
    imageSearchApiGenerate: string
    imageSearchApiGenerating: string
    imageSearchApiKeyCreated: string
    /** Link tới /dashboard/api-integration#partner-api-keys */
    imageSearchApiManageKeysLink: string
    guestPurchaseFlowLabel: string
    guestPurchaseFlowHint: string
    guestPurchaseFlowInChat: string
    guestPurchaseFlowExternal: string
    guestPurchaseFlowExternalCart: string
    guestExternalCartUrlTemplateLabel: string
    guestExternalCartUrlTemplateHint: string
    guestExternalCartUrlTemplatePlaceholder: string
    guestExternalCartUrlTemplateSaveHint: string
    guestPurchaseFlowSaasLinkedHint: string
    guestPurchaseFlowDualHint: string
    guestPurchaseFlowNeedWebsite: string
    guestPurchaseFlowSaasPreviewLabel: string
    shopCheckoutLoginLabel: string
    shopCheckoutLoginHint: string
    shopCheckoutLoginRequiredOn: string
    shopCheckoutLoginRequiredOff: string
    usagePanelTitle: string
    usagePanelSubtitle: string
    birthdayPromoSettingsTitle: string
    birthdayPromoSettingsDesc: string
    birthdayPromoSettingsHint: string
    birthdayDiscountLabel: string
    birthdayDaysMaxLabel: string
    birthdayDaysMinLabel: string
    birthdayEnableAria: string
    birthdayPromoAutoSaveHint: string
    birthdayPromoSaveFailed: string
  }
  /** /messaging/p/[slug] — khách chat với shop trên domain NanoAI */
  partnerGuestChat: {
    notFoundTitle: string
    notFoundDescription: string
    pageTitleSuffix: string
    metaDescription: string
    shopLabel: string
    subline: string
    placeholder: string
    send: string
    emptyThread: string
    loadError: string
    sendError: string
    pollNote: string
    guestAttachPhoto: string
    guestTakePhoto: string
    guestRemoveAttachment: string
    guestUploading: string
    guestImageTooLarge: string
    guestImageInvalidType: string
    guestCaptionHint: string
    loginPromptTitle: string
    loginPromptDescription: string
    signInWithGoogle: string
    linkMyShops: string
    /** Nút mở dialog đơn widget (cùng `messagingMyOrders`). */
    linkMyOrders: string
    /** Trang chat hosted trên nanoai.vn — về trang chủ. */
    backHome: string
    backHomeAria: string
    /** Mở danh sách công cụ NanoAI khác (sidebar / sheet mobile). */
    exploreToolsButton: string
    exploreToolsTitle: string
    /** Thanh công cụ widget nhúng / sheet giỏ — ngắn gọn. */
    widgetShoppingCart: string
    /** `aria-label` cho ô chọn ngôn ngữ (select) trên thanh widget. */
    widgetLanguageSelectAria: string
    sendKeyboardHint: string
    tryOnOpen: string
    tryOnTitle: string
    tryOnModelPhoto: string
    tryOnGarmentPhoto: string
    tryOnGarmentSourceTitle: string
    tryOnGarmentSourceDevice: string
    tryOnGarmentSourceRecent: string
    tryOnGarmentRecentEmpty: string
    tryOnGenerate: string
    tryOnGenerateWithCost: string
    tryOnPreparing: string
    tryOnNeedBoth: string
    tryOnGarmentLimitReached: string
    tryOnGarmentItemsLabel: string
    tryOnFailed: string
    tryOnReady: string
    tryOnChargedToast: string
    tryOnCreditsBalanceLabel: string
    tryOnTopUpCredits: string
    /** Sau thử đồ: mở lại dialog ảnh lớn từ ô soạn tin. */
    tryOnResultViewLarge: string
    /** Tải ảnh kết quả thử đồ trong dialog xem lớn. */
    tryOnResultDownload: string
    /** Nhãn ảnh trang phục khi widget tự điền từ ctx_image (không có SKU). */
    tryOnEmbedGarmentFromPage: string
    /** Nhãn khi có SKU — placeholder {sku}. */
    tryOnEmbedGarmentFromPageWithSku: string
    /** Mở từ widget data-primary=try_on: nhắc ảnh người / SP / credits trong iframe. */
    tryOnEmbedOnlyFlowHint: string
    /** Dialog đăng nhập OTP khi cần ví credit (thử đồ / nạp). */
    guestCreditWalletLoginTitle: string
    guestCreditWalletLoginDescription: string
    toastGuestTopUpLoginRequired: string
    toastTryOnInsufficientCredits: string
    guestAuthPromptTitle: string
    guestAuthPromptBody: string
    guestAuthEmailPlaceholder: string
    guestAuthSendMagicLink: string
    guestAuthSendOtp: string
    guestAuthOtpPlaceholder: string
    guestAuthVerifyOtp: string
    guestAuthRequiredAfterLimit: string
    guestAuthEmailSent: string
    guestAuthCheckEmailSpamTrashHint: string
    guestAuthOpenGmail: string
    guestAuthOpenMailbox: string
    guestAuthOtpInvalid: string
    guestAuthAccountLocked: string
    guestAuthRateLimited: string
    /** Checkbox «tin cậy thiết bị» (OTP guest). */
    guestAuthRememberDeviceHint: string
    /** Đang chờ verify OTP (dialog / inline). */
    guestAuthVerifyingProgress: string
    /** Hiển thị khi shop/AI đang chuẩn bị trả lời sau tin của khách. `{shop}` = tên shop. */
    shopTypingHint: string
    /** Khi mở link tư vấn — chờ gửi tin (vector + lời mở đầu) hiển thị */
    consultLinkShopPreparingHint: string
    /** Shop AI — tin cố định + carousel mẫu khác (vector kho). VI dùng anh/chị khi chưa có giới tính; có giới tính → `enforceConfiguredGenderAddressing`. */
    similarAlternativesTemplateMessage: string
    similarConstraintMissMessage: string
    productSearchTemplateMessage: string
    photoAngleDetailTemplateMessage: string
    /** Ngành CNTT — một tính năng. `{name}` = tên trong kho. */
    itFeatureLinkOneLead: string
    /** Ngành CNTT — vài tính năng khớp câu hỏi. */
    itFeatureLinkManyLead: string
    /** Ngành CNTT — nhắc bấm link vừa gửi. */
    itFeatureLinkClickHint: string
    /** Ngành CNTT — câu khách chưa chỉ một tính năng. */
    itFeatureLinkClarify: string
    /** Ngành CNTT — khách kết thúc, không gửi link. */
    itFeatureLinkPause: string
    /** «Giúp tôi học bài» — liệt kê nút tính năng học bài. */
    studyHelpPickHint: string
    /** Ngành CNTT — một tính năng, dòng «Gồm». Có `{features}`. */
    itFeatureConsultIncludes: string
    /** Ngành CNTT — nhắc bấm nút mở tính năng, không dán URL. */
    itFeatureConsultTap: string
    visionPickHint: string
    visionPickBusy: string
    visionPickError: string
    visionProductLink: string
    /** Thẻ SP sau khi đã bấm «tư vấn» — mở form đặt hàng */
    visionProductBuy: string
    /** Nút thêm giỏ trên thẻ SP / carousel (theo chế độ mua khách). */
    guestProductAddToCart: string
    /** Nút đặt hàng trong modal «muốn mua sản phẩm nào». */
    guestProductPlaceOrder: string
    /** Mở trang sản phẩm trên thẻ (phía trên Tư vấn / Mua hàng) */
    visionProductViewDetails: string
    /** Ô video cạnh ảnh trên thẻ (khi kho có video) */
    visionProductVideo: string
    /** a11y đóng dialog video toàn màn hình */
    visionVideoCloseAria: string
    /** Nút mở danh sách sản phẩm đã xem / quan tâm gần đây */
    productShelfButton: string
    /** Chip tùy chọn: gửi ngữ cảnh SP từ trang (thumbnail) — không tự gửi khi mở chat */
    urlProductContextChipLabel: string
    urlProductContextChipAria: string
    /** Nút X đóng chip — không gửi ngữ cảnh SP từ trang */
    urlProductContextChipDismissAria: string
    productShelfTitle: string
    productShelfEmpty: string
    /** Tìm trên kệ SP (vector) */
    productShelfSearchPlaceholder: string
    productShelfSearchButton: string
    productShelfSearchImage: string
    productShelfSearchClear: string
    productShelfSearching: string
    productShelfSearchFailed: string
    productShelfSearchNoResults: string
    /** Nút «Mua» ngắn trên kệ SP (sau khi đã tư vấn) */
    productShelfBuy: string
    /** Toast khi chế độ mua trên web — đã mở tab */
    purchaseOpenSiteToast: string
    /** Chế độ link giỏ web — đã mở tab */
    purchaseOpenCartUrlToast: string
    /** Chế độ web nhưng thiếu URL sản phẩm */
    purchaseMissingProductUrlToast: string
    /** Chế độ link giỏ nhưng thiếu SKU trên thẻ */
    purchaseMissingSkuToast: string
    /** Chế độ link giỏ nhưng shop chưa cấu hình mẫu URL */
    purchaseMissingCartTemplateToast: string
    /** Ghép «mã sản phẩm …» khi có SKU — thay `{sku}`. */
    productConsultProductRefFromSku: string
    /** Khi không có SKU — thay `{name}` (tên mẫu). */
    productConsultProductRefFromName: string
    /** Khách bấm Tư vấn (ưu tiên hỏi ship) — `{productRef}` từ hai chuỗi trên. */
    productConsultAskShipping: string
    /** Khách bấm Tư vấn (chung) — `{productRef}`. */
    productConsultAskDetail: string
    /** Khách bấm Tư vấn khi có SKU — thay `{sku}`. */
    productConsultAskDetailFromSku: string
    /** Mở chat từ link có ctx_inventory nhưng không có ctx_sku — không hiển thị UUID trong bubble (shop vẫn nhận trong pageContext). */
    pageContextInboundConsultNoSku: string
    /** Chỉ gửi ảnh ngữ cảnh, không có mã SP. */
    pageContextInboundImageOnlyNote: string
    guestProfileDialogTitle: string
    guestProfileDialogDescription: string
    guestProfileBirthLabel: string
    guestProfileBirthDayPlaceholder: string
    guestProfileBirthMonthPlaceholder: string
    guestProfileBirthYearPlaceholder: string
    guestProfileGenderLabel: string
    guestProfileGenderMale: string
    guestProfileGenderFemale: string
    guestProfileSave: string
    guestProfileRemindLater: string
    guestProfileInvalid: string
    /** Thanh nhập: gợi ý ưu đãi sinh nhật — `{percent}`. */
    birthdayPromoComposerHint: string
    /** Bubble shop (cục bộ): chúc SN — `{shopName}`, `{percent}`; dùng `\\n` xuống dòng. */
    birthdayPromoChatGreeting: string
    /** Toast khi vào chat có ưu đãi — `{percent}`. */
    birthdayPromoEnterToastTitle: string
    birthdayPromoEnterToastDescription: string
  }
  /** /messaging/my-chats — danh sách shop đã chat (tài khoản Google) */
  messagingMyChats: {
    pageTitle: string
    pageDescription: string
    emptyList: string
    openChat: string
    lastActivity: string
    loadFailed: string
    backHomeAria: string
  }
  /** /messaging/my-orders — đơn widget khi user đã liên kết tài khoản */
  messagingMyOrders: {
    pageTitle: string
    /** Nút «Đơn hàng» ngắn trên thanh nhập chat nhúng (khác `pageTitle` modal). */
    composerOrdersLabel: string
    pageDescription: string
    emptyList: string
    loadFailed: string
    backHomeAria: string
    openChat: string
    createdAt: string
    totalLabel: string
    payStatus: string
    shipStatus: string
    stAwaiting: string
    stChecking: string
    stPaid: string
    stManual: string
    stCancelled: string
    shPending: string
    shConfirmed: string
    shPacking: string
    shShipping: string
    shDelivered: string
    shReturned: string
    shCancelled: string
    orderIdLabel: string
    transferMemoLabel: string
    qtyLabel: string
    colorLabel: string
    sizeLabel: string
    noteLabel: string
    unitPriceLabel: string
    depositPctLabel: string
    amountDueLabel: string
    paidRecordedLabel: string
    /** Còn lại phải trả khi nhận hàng ≈ tổng đơn − đã ghi nhận */
    balanceOnDeliveryLabel: string
    shipToLabel: string
    productPhotoAlt: string
    /** Ảnh thumbnail màu/mẫu (palette) khách đã chọn — phần tiêu đề nhỏ phía trên lưới ảnh. */
    variantImagesSectionLabel: string
    /** Dòng tóm tắt khi có ≥2 mẫu: «Tổng số lượng: N». */
    totalQtySummaryLabel: string
    viewTimelineButton: string
    timelineTitle: string
    timelineLoadFailed: string
    timelineEmpty: string
  }
  footer: {
    platformTitle: string
    platformDescription: string
    policyTitle: string
    policyNotice: string
    contactTitle: string
    contactEmailLabel: string
    contactEmailValue: string
    supportHours: string
    adDisclosure: string
    rights: string
    /** Liên kết chân trang → /privacy */
    privacyPolicyLink: string
    /** Liên kết chân trang → /terms */
    termsOfServiceLink: string
    /** Liên kết chân trang → /chinh-sach-doi-tra */
    returnPolicyLink: string
    /** Liên kết chân trang → /chinh-sach-giao-hang */
    shippingPolicyLink: string
    /** Liên kết chân trang → /chinh-sach-thanh-toan */
    paymentPolicyLink: string
    /** Liên kết chân trang → /lien-he */
    contactPageLink: string
    /** Liên kết chân trang → /data-deletion (Facebook: user data deletion URL) */
    dataDeletionLink: string
  }
  navGroup: Record<NavGroupKey, string>
  tool: Record<ToolKey, string>
  creationSidebar: {
    back: string
    relatedTitle: string
    popularTitle: string
  }
  /** Trang /cai-dat-hien-thi-ket-qua-anh — cách hiển thị Trước/Sau */
  imageResultDisplay: {
    pageTitle: string
    pageIntro: string
    modeSplitTitle: string
    modeSplitDesc: string
    modeCompareTitle: string
    modeCompareDesc: string
    persistNote: string
  }
  /** Toast khi server action hoàn tất nhưng client không nhận được URL hoặc lỗi mạng */
  imageGenerationClient: {
    unexpectedNoUrl: string
    clientFault: string
    imageEngineLabel: string
    imageEngineGemini: string
    imageEngineGpt: string
    imageEngineQuality: string
    imageEnginePickQuality: string
  }
  /** Trang /dashboard/tasks — tác vụ & hàng đợi thống nhất */
  taskHub: {
    pageTitle: string
    pageDescription: string
    sectionRunning: string
    sectionRecent: string
    emptyRunning: string
    emptyRecent: string
    openTool: string
    batchSummary: string
    itemsCount: string
    worksheetSection: string
    worksheetParseSgk: string
    worksheetQuiz: string
    worksheetEssay: string
    worksheetUnknownType: string
    statusProcessing: string
    statusFailed: string
    statusCompleted: string
    statusCancelled: string
    statusMixed: string
    hintTranslateProgress: string
    linkProcessedImages: string
    linkTranslateHistory: string
    /** Link tới /dich-anh-tai-lieu/tien-trinh */
    linkTranslateProgress: string
    /** Gợi ý dưới tiêu đề khi bật poll client */
    autoRefreshNote: string
    sectionHubPlans: string
    emptyHubPlans: string
    hubPlanSteps: string
    hubPlanContinue: string
    hubPlanCancel: string
    hubPlanStatusActive: string
    hubPlanStatusCompleted: string
  }
  /** /ghi-am-bao-cao-cuoc-hop — ghi âm miễn phí, trừ credit khi tạo báo cáo AI */
  meetingRecorder: {
    cardTitle: string
    cardDescription: string
    freeRecordingNote: string
    /** Ghi âm tự dừng khi không có tiếng nói đủ lâu */
    silenceAutoStopNote: string
    /** Toast khi hệ thống tự dừng vì im lặng */
    autoStoppedBySilence: string
    /** Cứ ~5 phút tự ngắt đoạn và ghi tiếp trên client */
    segmentAutoSplitNote: string
    /** Toast khi vừa xoay đoạn 5 phút */
    segmentRotatedToast: string
    chargeNote: string
    /** {days} — số ngày lưu trên máy chủ */
    sessionNote: string
    meetingTitleLabel: string
    meetingTitlePlaceholder: string
    savingRecording: string
    saveRecordingFailed: string
    retrySaveRecording: string
    needServerRecording: string
    startRecording: string
    stopRecording: string
    stopRecordingConfirmTitle: string
    stopRecordingConfirmDescription: string
    stopRecordingConfirmOk: string
    stopRecordingConfirmContinue: string
    recording: string
    idleHint: string
    /** Đang ghi — {duration} mm:ss */
    recordingTimeLabel: string
    durationLabel: string
    createNewMeeting: string
    /** Tooltip khi đang ghi — nút tạo cuộc họp mới bị tắt */
    stopBeforeNewMeeting: string
    downloadRecording: string
    generateReport: string
    reportLanguageLabel: string
    estimatedCost: string
    costExplain: string
    needRecording: string
    processing: string
    reportHeading: string
    briefReportHeading: string
    fullReportHeading: string
    transcriptHeading: string
    copy: string
    copied: string
    downloadMd: string
    downloadBriefMd: string
    micError: string
    fileTooLarge: string
    genericError: string
    insufficientCredits: string
  }
  /** /flow-nhac-video-veo — video âm nhạc: Gemini Flash lời → nhiều clip Veo 8s độc lập */
  flowMusicVeo: {
    pageTitle: string
    metaDescription: string
    headline: string
    subtitle: string
    stepLyricsTitle: string
    stepLyricsBody: string
    lyricsModeLabel: string
    lyricsModeAllAtOnce: string
    lyricsModeProgressive: string
    lyricsProgressiveHelp: string
    /** {k} */
    openNextLyricsSegmentButton: string
    segmentVideoSubBlockHint: string
    progressiveStyleOnlyInStep1Note: string
    progressiveExtendStyleLockedNote: string
    lyricsGenreOnlyHelp: string
    veoStyleFieldsIntro: string
    progressiveVideoSectionTitle: string
    /** {k}{n} */
    generateNextSegmentButton: string
    /** {k}{n} */
    successLyricsOneSegment: string
    incrementalPlanFrozenHelp: string
    lyricsModeFrozenHint: string
    progressiveNoNextSegment: string
    hintLabel: string
    hintPlaceholder: string
    lyricsImageHelp: string
    generateLyricsButton: string
    generatingLyrics: string
    lyricsNeedHintOrImage: string
    successLyrics: string
    /** {n} */
    successLyricsBlocks: string
    lyricsBlockCountLabel: string
    lyricsBlockCountHelp: string
    openingLyricsLabel: string
    openingLyricsHelp: string
    fillOpeningButton: string
    assignOpeningToSegment1: string
    styleBlockTitle: string
    styleBlockBody: string
    genreLabel: string
    voiceGenderLabel: string
    voiceTimbreLabel: string
    voiceLangLabel: string
    bpmLabel: string
    structureLabel: string
    densityLabel: string
    videoBlockTitle: string
    videoBlockBody: string
    aspectLabel: string
    aspect169: string
    aspect916: string
    framesLabel: string
    framesHelpSingle: string
    framesHelpMulti: string
    visualExtraLabel: string
    visualExtraPlaceholder: string
    createClip8s: string
    creatingClip: string
    clip720Note: string
    needImage: string
    previewTitle: string
    downloadMp4: string
    /** {n} */
    segmentIndexLabel: string
    createSegment1VideoButton: string
    /** Dưới video vừa tạo — mở đoạn lời + thông số rồi nối Veo */
    addEightMoreVideoButton: string
    addEightMoreVideoHelp: string
    /** {k} */
    extendSegmentVideoButton: string
    /** {k} */
    extendingVeoSegmentBusy: string
    videoSequentialBlockIntro: string
    videoImagesOnlyStep3Note: string
    previewInStep4Note: string
    videoForSegmentLockedNote: string
    /** {k} */
    successExtendSegment: string
    /** {n} */
    partialSegmentsFail: string
    startOver: string
    veoAudioNote: string
    successClip: string
    segmentCountLockedHelp: string
    lyricsLockedNote: string
    segmentsCountSyncedNote: string
    /** {n}{seconds} */
    videoAfterSegmentLabel: string
    /** {n} */
    downloadMp4Step: string
    extendPerStepSectionTitle: string
    extendPerStepSectionBody: string
    /** {to} */
    extendBridgeLabel: string
    extendSegmentVisualLabel: string
    cameraHintLabel: string
    cameraHintPlaceholder: string
    characterStoryLabel: string
    characterStoryPlaceholder: string
    standaloneFramesNote: string
    mergeClipsSectionTitle: string
    mergeClipsSectionHelp: string
    mergeClipsButton: string
    mergingClips: string
    successMergedClip: string
  }
  classes: {
    title: string
    myClasses: string
    createClass: string
    joinClass: string
    joinClassForStudent: string
    createClassForTeacher: string
    joinClassRoleHint: string
    joinClassPreviewTitle: string
    joinClassPreviewCheckHint: string
    joinClassPreviewLoading: string
    joinClassPreviewNotFound: string
    joinClassPreviewNeedCode: string
    createClassFacingSubjectLabel: string
    createClassFacingSubjectPlaceholder: string
    createClassFacingTeacherLabel: string
    createClassFacingTeacherPlaceholder: string
    teacherIdentityTitle: string
    teacherIdentityLead: string
    teacherIdentityNameLabel: string
    teacherIdentityNamePlaceholder: string
    teacherIdentityGenderLabel: string
    teacherIdentityMale: string
    teacherIdentityFemale: string
    teacherIdentitySave: string
    teacherIdentityRequired: string
    teacherIdentitySaved: string
    teacherIdentityEdit: string
    teacherIdentityShownAs: string
    teacherIdentityAccountNote: string
    studentIdentityTitle: string
    studentIdentityLead: string
    studentIdentityRequired: string
    studentIdentitySaved: string
    studentIdentityEdit: string
    studentIdentityShownAs: string
    studentIdentityAccountNote: string
    studentIdentityCodeLabel: string
    studentIdentityCodePlaceholder: string
    rosterTemplate: string
    rosterImport: string
    rosterImporting: string
    rosterImportHint: string
    rosterImportDone: string
    rosterImportFailed: string
    rosterRowError: string
    rosterCodeRequired: string
    rosterCodeInvalid: string
    rosterNameInvalid: string
    rosterBirthInvalid: string
    rosterCodeTaken: string
    rosterSchemaMissing: string
    rosterNotJoined: string
    entryLinkTitle: string
    entryLinkHint: string
    entryLinkCopy: string
    entryLinkCopied: string
    entryLoginCodeOnCard: string
    answerCardFoldHint: string
    answerCardClassLabel: string
    answerCardJoinCodeLabel: string
    entryReissue: string
    entryReissuing: string
    entryReissueDone: string
    entryReissueFailed: string
    entryPageTitle: string
    entryPageLead: string
    entryContinue: string
    entryOtherStudent: string
    entryCodeLabel: string
    entryPasswordLabel: string
    entrySubmit: string
    entrySubmitting: string
    entryFailed: string
    entryLocked: string
    entryNotReady: string
    entryEmailSubject: string
    entryEmailText: string
    createClassFacingFieldsHint: string
    updateClassFacingSave: string
    updateClassFacingSaveAsDefaults: string
    updateClassFacingSuccess: string
    updateClassFacingFailed: string
    /** Tiêu đề khối chỉnh môn/GV hiển thị cho HS trên trang chi tiết lớp */
    classPageStudentFacingTitle: string
    className: string
    joinCode: string
    copyCode: string
    copied: string
    joinQrButton: string
    joinQrTitle: string
    joinQrHint: string
    joinQrCopyLink: string
    joinQrFailed: string
    joinChoiceLink: string
    joinChoiceTitle: string
    joinChoiceLead: string
    joinChoiceGmail: string
    joinChoiceGmailHint: string
    joinChoiceIdentity: string
    joinChoiceIdentityHint: string
    joinChoiceNotFound: string
    joinChoiceRecommended: string
    joinChoiceExamLead: string
    joinWayLead: string
    joinWayIdentityHint: string
    joinByCodeLead: string
    students: string
    worksheets: string
    noStudents: string
    noClasses: string
    enterCode: string
    join: string
    alreadyJoined: string
    invalidCode: string
    created: string
    /** `{name}` = tên lớp đã có ở trường */
    classNameTaken: string
    classNameTakenHint: string
    classNameTakenOpen: string
    classNameTakenTryOther: string
    enterClassLead: string
    enterClassPickClass: string
    enterClassPickClassPlaceholder: string
    enterClassSelectPlaceholder: string
    enterClassSearchPlaceholder: string
    enterClassSelected: string
    enterClassSearching: string
    enterClassTypeOwnPlaceholder: string
    enterClassNewNamePlaceholder: string
    enterClassListEmpty: string
    enterClassExistingClasses: string
    enterClassSubject: string
    enterClassSubjectRequired: string
    enterClassAddSubject: string
    enterClassAddSubjectPlaceholder: string
    enterClassAddSubjectSave: string
    enterClassAddSubjectSaving: string
    enterClassAddSubjectFailed: string
    enterClassAddSubjectExisting: string
    enterClassSubmit: string
    enterClassCreated: string
    enterClassAttached: string
    enterClassAlready: string
    enterClassFailed: string
    classSubjectsTitle: string
    classSubjectsEmpty: string
    classSubjectPickHint: string
    /** GV chỉ mở môn của mình; môn cô khác chỉ hiện */
    classSubjectOwnOnlyHint: string
    classSubjectBack: string
    backToList: string
    /** Chỉ mobile: mở /tao-bai-thi (cùng trang tạo bài thi trực tuyến) */
    mobileCreateExam: string
    /** Chỉ mobile: mở /tao-bai-tap-ve-nha */
    mobileCreateHomework: string
    /** Hub + /lop/[id]/gan-phieu — tiêu đề thẻ: bài tập về nhà gắn lớp */
    assignWorksheet: string
    /** /lop/[id]/gan-phieu — chưa có phiên homework nào gắn lớp */
    classHomeworkListEmpty: string
    /** Nút/link tới /tao-bai-tap-ve-nha */
    classHomeworkListCreateCta: string
    /** Mở /lam-bai/[code] cho học sinh */
    classHomeworkOpenLamBai: string
    /** /lop/.../gan-phieu — gắn phiên bài tập về nhà sang lớp khác */
    classHomeworkAttachOtherClassButton: string
    classHomeworkAttachPickTitle: string
    classHomeworkAttachPickDescription: string
    classHomeworkAttachSessionLabel: string
    /** HS /lop/.../phieu-bai-tap — chưa có phiên bài tập về nhà (exam session) */
    classStudentHomeworkSessionsEmpty: string
    noWorksheets: string
    doWorksheet: string
    submit: string
    submitSuccess: string
    viewResult: string
    quizScore: string
    sampleAnswer: string
    submissions: string
    submittedAt: string
    noSubmissions: string
    presentWorksheet: string
    schoolLabel: string
    gradeLevelLabel: string
    subjectLabel: string
    renameClass: string
    saveClassName: string
    cancelAction: string
    renameClassFailed: string
    renameClassHasStudents: string
    renameClassSuccess: string
    examSubmissions: string
    noExamSubmissions: string
    /** Lớp chưa gắn phiên đề thi nào */
    noExamsForClass: string
    /** HS: tiêu đề danh sách đề thi trong lớp */
    studentClassExamsTitle: string
    /** GV: nhóm phiên thi có chấm điểm (tách khỏi bài tập về nhà) */
    classExamsSubsectionGraded: string
    /** GV: nhóm bài tập (có điểm, không tính tổng kết) */
    classExamsSubsectionPracticeHomework: string
    /** HS: điểm bài tập không tính vào điểm tổng kết */
    studentClassHomeworkSubmittedCaption: string
    /** Nhãn nhỏ: phiên là bài tập về nhà */
    classSessionBadgeHomework: string
    /** SEO /lam-bai/[code]: hậu tố sau tên phiên (thi) */
    lamBaiSeoTitleSuffixExam: string
    lamBaiSeoTitleSuffixHomework: string
    lamBaiSeoDescriptionExam: string
    lamBaiSeoDescriptionHomework: string
    /** Từ khóa meta, phân tách bằng dấu phẩy */
    lamBaiSeoKeywordsExam: string
    lamBaiSeoKeywordsHomework: string
    lamBaiSeoFallbackTitle: string
    lamBaiSeoFallbackDescription: string
    lamBaiSeoFallbackKeywords: string
    /** HS: chưa nộp bài thi */
    studentClassExamNotStarted: string
    /** HS: đã nộp */
    studentClassExamSubmitted: string
    /** HS: {score100}, {grade10} */
    studentClassExamProgressScores: string
    /** HS: {time} */
    studentClassExamSubmittedAt: string
    studentClassExamCtaStart: string
    studentClassExamCtaViewResult: string
    /** Phiên đề đóng */
    studentClassExamBadgeClosed: string
    /** Phiên đóng, HS chưa kịp nộp */
    studentClassExamClosedMissed: string
    /** Đã có đề nhưng chưa ai nộp trong phiên đó */
    examSessionNoAttemptsYet: string
    /** Mở / sao chép URL học sinh làm bài (lam-bai/[code]) */
    examStudentDoLinkOpen: string
    examStudentDoLinkCopy: string
    examStudentDoLinkCopied: string
    /** Hộp thoại QR + link — GV chia sẻ cho HS, không mở trang lam-bai */
    examStudentShareDialogTitle: string
    examStudentShareDialogDescription: string
    examStudentShareUrlLabel: string
    /** Gắn bản sao đề sang lớp khác (mã & QR mới) */
    examAttachToOtherClassButton: string
    /** Danh sách đề đã tạo (vd. tạo giáo trình): gán vào lớp — nhãn ngắn */
    examAssignClassButton: string
    examAttachPickClassTitle: string
    examAttachPickClassDescription: string
    examAttachSelectClassLabel: string
    examAttachSelectClassPlaceholder: string
    examAttachSubmit: string
    examAttachLoadingClasses: string
    examAttachWorking: string
    examAttachNoClassesBody: string
    examAttachNoOtherClassesBody: string
    examAttachFailed: string
    /** Placeholder {classLine} — tên lớp, có thể kèm trường */
    examAttachSuccessSummary: string
    examAttachClose: string
    examAttachPickAnotherClass: string
    /** Nhãn tên đề trong popup gắn lớp */
    examAttachExamLabel: string
    /** Mọi lớp của GV đều đã có phiên của đề này */
    examAttachAllClassesAlreadyAttachedBody: string
    /** Gợi ý dưới dropdown: tạo lớp tab mới rồi làm mới */
    examAttachNeedDifferentClassHint: string
    examAttachReloadClassList: string
    /** Nút mở /lop/tao ở tab mới */
    examAttachOpenCreateClassNewTab: string
    /** API 409 / lớp đã có đề cùng lineage */
    examAttachClassAlreadyHasExam: string
    /** Trang lam-bai: đã có hồ sơ lớp — chỉ cần bấm bắt đầu */
    examIdentityFromClassHint: string
    examChangeIdentityManual: string
    examManualIdentityIntro: string
    examStartTestButton: string
    examOneAttemptNote: string
    /** Trang lam-bai — phiên bài tập về nhà */
    examStartHomeworkButton: string
    homeworkIdentityFromClassHint: string
    homeworkManualIdentityIntro: string
    homeworkEnrollGateTitle: string
    homeworkEnrollGateDescription: string
    homeworkEnrollSubmitButton: string
    homeworkDefaultTitle: string
    lamBaiLoadingNeutral: string
    lamBaiFiveMinWarning: string
    lamBaiTimerTimeUpAutoSubmittingExam: string
    lamBaiTimerTimeUpAutoSubmittingHomework: string
    /** Thanh đồng hồ gọn khi hết giờ */
    lamBaiTimerStickySubmittingExam: string
    lamBaiTimerStickySubmittingHomework: string
    /** Trang lam-bai đang làm — nhắc: chỉ thoát sau khi nộp; quay lại thì đồng hồ vẫn tính từ lúc bấm Bắt đầu */
    lamBaiExitBlockedBanner: string
    /** Trước khi bấm Bắt đầu — cảnh báo đóng/tải lại; có thể quay lại nhưng đồng hồ không dừng */
    lamBaiExitBlockedBeforeStartHint: string
    lamBaiExitBlockedDialogTitle: string
    lamBaiExitBlockedDialogDescription: string
    lamBaiExitBlockedSubmitNow: string
    lamBaiExitBlockedStay: string
    /** Sau khi tải lại trang — có phiên làm bài chưa nộp */
    lamBaiExamResumeNotice: string
    /** Nút Bắt đầu đang gọi API */
    examBeginStarting: string
    examBeginFailed: string
    examSubmitSending: string
    examSubmitButton: string
    homeworkSubmitSending: string
    homeworkSubmitButton: string
    homeworkLoadFailed: string
    /** Trang lam-bai — tiêu đề câu hỏi, placeholder {index} */
    lamBaiQuestionLabel: string
    /** Trang lam-bai: đã nộp trước (máy khác / phiên khác) — hiển thị kết quả đã lưu */
    examSubmittedTitle: string
    examSubmittedSavedEarlier: string
    /** Kết quả sau khi hết giờ server (tự nộp) */
    examSubmittedDueToDeadlineHint: string
    /** Bài thi bị ẩn / rời trang nên nộp */
    examSubmittedDueToHiddenHint: string
    /** Mất tín hiệu quá ngưỡng nên nộp */
    examSubmittedDueToSignalLostHint: string
    /** Cảnh báo trước khi bấm Bắt đầu bài thi tính điểm */
    examProctorBeforeStartHint: string
    /** Nhắc khi đang làm bài thi tính điểm */
    examProctorDuringHint: string
    /** Bài tập: có điểm, không tính tổng kết */
    homeworkSubmittedTitle: string
    homeworkSubmittedSavedEarlier: string
    homeworkSubmittedBody: string
    /** {correct}, {total} */
    homeworkMcCorrectOnlyLine: string
    /** {title} */
    homeworkShareLine: string
    /** Placeholder {grade} */
    examScoreOutOf10: string
    /** Quy theo tỷ lệ đạt/tối đa → thang 100 — placeholder {score100} */
    examResultScale100Line: string
    /** Tổng kết = điểm thang 100 ÷ 10 — placeholder {grade} */
    examResultSummaryGrade10Line: string
    /** Chia sẻ kết quả có thang 100 + /10 — {title}, {score100}, {grade} */
    examShareResultScaleLine: string
    /** Placeholders {score}, {max}, {pct} — điểm đạt/tối đa (không nhất thiết = số câu) */
    examCorrectRatioLine: string
    /** Placeholders {title}, {grade}, {score}, {max}, {pct} — chia sẻ kết quả */
    examShareResultLine: string
    /** Đề có TN + TL: {title}, {grade}, {score}, {max} */
    examShareResultLineMixed: string
    /** Kết quả lam-bai: {correct}, {total}, {quizPoints}, {quizMax} */
    examMcBreakdownLine: string
    /** {essayMax} */
    examEssayPendingBreakdownLine: string
    /** {score}, {max} */
    examTotalPendingBreakdownLine: string
    /** Chỉ TN hoặc điểm xong — {score}, {max} (điểm theo đề, đã format) */
    examTotalScoreByExamLine: string
    /** GV xem lớp — bài có TL: {correct}, {wrong}, {total}, {grade10}, {score}, {max}, {essayMax}, {time} */
    examTeacherAttemptMixedSummary: string
    /** Chỉ tự luận: {score}, {max}, {essayMax}, {time} */
    examTeacherAttemptEssayOnlySummary: string
    examShareDone: string
    /** Nút trên màn đã nộp — mở bài đã điền, không sửa */
    examReviewSubmittedWork: string
    examReviewSubmittedWorkHide: string
    examReviewSubmittedReadonlyHint: string
    examReviewNoChoice: string
    examReviewNoEssay: string
    examReviewAnswerCorrect: string
    examReviewAnswerWrong: string
    /** {letter} */
    examReviewCorrectAnswerLine: string
    examReviewEssayPending: string
    examReviewSolutionLabel: string
    examReviewSolutionMissing: string
    /** Nút trên màn đã nộp — về trang lớp */
    examResultBack: string
    showStudentsAction: string
    hideStudentsAction: string
    examReviewAction: string
    examTeacherOpenExam: string
    /** Xóa phiên đề thi gắn lớp (GV) */
    examDeleteAction: string
    examDeleteConfirmTitle: string
    examDeleteConfirmDescription: string
    examDeleteConfirmAction: string
    examDeleteSuccess: string
    examDeleteFailed: string
    examDeleting: string
    examDeleteConfirmTypeHint: string
    /** Cụm người dùng phải gõ (hiển thị + so khớp, không phân biệt hoa/thường) */
    examDeleteConfirmPhrase: string
    examAttemptCount: string
    /** Placeholders {submitted}, {notSubmitted} — roster lớp; chuỗi ngắn gọn cho một dòng */
    examSessionRosterReport: string
    /** Phiên đề / bài tập — {time} đã format (ngày giờ tạo) */
    examSessionCreatedAt: string
    /** Nút mở danh sách HS trong lớp chưa nộp bài thi */
    examSessionShowNotSubmitted: string
    examSessionNotSubmittedTitle: string
    examSessionNotSubmittedAllSubmitted: string
    examSessionNotSubmittedNoRoster: string
    lowScoreWarningPrefix: string
    lowScoreWarningSuffix: string
    correctLabel: string
    wrongLabel: string
    scoreLabel: string
    questionSuffix: string
    /** HS: gợi ý đính kèm ảnh bài làm tự luận */
    examEssayPhotoHint: string
    /** HS: giới hạn lưu ảnh — {days} */
    examEssayImageRetentionHint: string
    /** HS sau nộp bài — {expiresAt}, {days} */
    examEssayImageRetentionResult: string
    /** GV chấm TL — {days}, {expiresAt} */
    examGradeEssayImageRetentionTeacher: string
    /** GV khi có ảnh nhưng không có mốc ISO trong meta — {days} */
    examGradeEssayImageRetentionTeacherFallback: string
    examEssayUploadPick: string
    examEssayUploadCamera: string
    examEssayUploading: string
    examEssayCropTitle: string
    examEssayCropHint: string
    examEssayCropConfirm: string
    examEssayCropCancel: string
    examEssayCropWhole: string
    examEssayCropFailed: string
    /** {current} {total} */
    examEssayCropProgress: string
    examEssayRemoveImage: string
    examEssayTooManyImages: string
    examEssayUploadFailed: string
    examEssayAnswerPlaceholder: string
    /** GV: chấm điểm tự luận */
    examGradeEssayAction: string
    examGradeEssayDialogTitle: string
    examGradeEssayPointsLabel: string
    /** {max} */
    examGradeEssayPointsMaxHint: string
    examGradeEssaySave: string
    examGradeEssayAiSuggest: string
    examGradeEssayAiRunning: string
    examGradeEssayAiApply: string
    examGradeEssayStudentText: string
    examGradeEssayNoText: string
    examGradeEssayAiNote: string
    /** Tiêu đề khối văn bản lý do / nhận xét từ AI sau khi gợi ý điểm */
    examGradeEssayAiRationaleHeading: string
    examGradeEssayLoadFailed: string
    examGradeEssaySaved: string
    examGradeEssaySaveFailed: string
    examGradeEssayAiFailed: string
    /** {index} */
    examGradeEssayQuestionLabel: string
    examGradeEssayStudentImages: string
    /** Tooltip: mở ảnh gốc (tab mới) */
    examGradeEssayImageOpenHint: string
    examGradeEssayLoadingDetail: string
    examGradeEssayGradedBadge: string
    examGradeEssayPendingBadge: string
    /** GV: chấm hàng loạt TL chưa chấm bằng AI trong một phiên thi */
    examGradeAllEssayAiButton: string
    /** Đang chạy — {current}, {total} */
    examGradeAllEssayAiRunning: string
    examGradeAllEssayAiNonePending: string
    /** Hoàn tất toàn bộ OK — {n} */
    examGradeAllEssayAiSummarySuccess: string
    /** Một phần lỗi — {ok}, {fail} */
    examGradeAllEssayAiSummaryPartial: string
    /** Trang lam-bai: tiêu đề khối lỗi */
    examErrorTitle: string
    examLoadFailed: string
    examLayoutTokenMissingSubmit: string
    examSubmitFailed: string
    examDefaultTitle: string
    deleteClass: string
    deleteClassConfirmTitle: string
    deleteClassConfirmDescription: string
    deleteClassConfirmAction: string
    deleteClassFailed: string
    deleteClassHasStudents: string
    deleteClassSuccess: string
    deleteClassDeleting: string
    deleteClassConfirmTypeHint: string
    /** Cụm xác nhận xóa lớp — phải gõ đúng (không phân biệt hoa/thường) */
    deleteClassConfirmPhrase: string
    memberRoleStudent: string
    memberRoleTeacher: string
    createClassSchoolRequired: string
    createClassGradeLabel: string
    createClassGradePlaceholder: string
    createClassGradeRequired: string
    createClassGradeMismatch: string
    createClassSchoolPlaceholder: string
    createClassSchoolHint: string
    createClassSchoolSearching: string
    createClassSchoolAddNew: string
    createClassSchoolSelected: string
    createClassSchoolNotFound: string
    createClassSchoolTryOther: string
    createClassSchoolSuggesting: string
    createClassSchoolSuggestions: string
    createClassSchoolTypeOwn: string
    createClassSchoolEdit: string
    createClassSchoolEditSave: string
    createClassSchoolTypeOwnPlaceholder: string
    classKindSchool: string
    classKindTutoring: string
    classKindSchoolHint: string
    classKindTutoringHint: string
    classKindTutoringBadge: string
    tutoringTuitionAmountLabel: string
    tutoringTuitionAmountPlaceholder: string
    tutoringTuitionAmountHint: string
    tutoringDueAfterDaysLabel: string
    tutoringDueAfterDaysHint: string
    tutoringBillingDayLabel: string
    tutoringBillingDayHint: string
    /** {day} */
    tutoringBillingDayLine: string
    tutoringBankLabel: string
    tutoringBankPlaceholder: string
    tutoringBankLoading: string
    tutoringAccountNoLabel: string
    tutoringAccountNameLabel: string
    tutoringAccountNamePlaceholder: string
    tutoringSectionTitle: string
    tutoringSettingsTitle: string
    tutoringSettingsSave: string
    tutoringSettingsSaved: string
    tutoringSettingsFailed: string
    tutoringPayTitle: string
    /** {amount} */
    tutoringPayAmount: string
    tutoringPayContentLabel: string
    tutoringPayContentHint: string
    tutoringPayWaiting: string
    /** {date} */
    tutoringPayNotDue: string
    /** {month} */
    tutoringPayConfirmed: string
    /** {month} */
    tutoringPayUnpaid: string
    /** {month} {amount} */
    tutoringPayForMonth: string
    tutoringCatchUp: string
    tutoringConfirmButton: string
    tutoringUnconfirmButton: string
    tutoringConfirmFailed: string
    tutoringNoStudents: string
    tutoringQrAlt: string
    /** {bank} {account} {name} */
    tutoringAccountLine: string
    /** {count} */
    tutoringHubUnpaid: string
    tutoringHubAllPaid: string
    tutoringHubNoneDue: string
    tutoringHubOpenRoster: string
    /** {date} */
    tutoringDueFrom: string
    tutoringEarlyNote: string
    /** {date} */
    tutoringPayBy: string
    tutoringLockedLead: string
    /** {days} {total} {monthly} {amount} */
    tutoringFirstShare: string
    tutoringAmountInvalid: string
    tutoringDaysInvalid: string
    tutoringBillingDayInvalid: string
    tutoringBankInvalid: string
    /** {days} */
    tutoringGraceBanner: string
    tutoringGraceRenew: string
    /** {days} */
    tutoringPackageEnding: string
    tutoringPackageEndingToday: string
    /** {count} */
    tutoringUnpaidStudents: string
    tutoringGraceCreateBlocked: string
    tutoringPackageRequired: string
    /** {slots} */
    tutoringSlotsFull: string
    tutoringJoinClosed: string
    tutoringClassDissolved: string
    tutoringTrialLead: string
    /** {slots} {count} */
    tutoringPackageRoom: string
    joinStudentDisplayName: string
    joinStudentBirthDate: string
    joinDobDayPlaceholder: string
    joinDobMonthPlaceholder: string
    joinDobYearPlaceholder: string
    joinNameRequired: string
    joinBirthRequired: string
    joinNameTooShort: string
    memberBirthDateLabel: string
    removeStudentFromClass: string
    teacherEditStudentNameButton: string
    teacherEditStudentNameTitle: string
    teacherEditStudentNameHint: string
    teacherEditStudentNameSuccess: string
    teacherEditStudentNameFailed: string
    teacherEditStudentNameTooLong: string
    removeStudentConfirmTitle: string
    removeStudentConfirmDescription: string
    removeStudentConfirmAction: string
    removeStudentFailed: string
    removeStudentSuccess: string
    removeStudentRemoving: string
    leaveClassButton: string
    leaveClassConfirmTitle: string
    leaveClassConfirmDescription: string
    leaveClassConfirmAction: string
    leaveClassFailed: string
    leaveClassSuccess: string
    leaveClassLeaving: string
    leaveClassTeachersCannotRemove: string
    /** Màn tham gia lớp ngay trên trang làm bài thi (đề gắn lớp) */
    examEnrollGateTitle: string
    examEnrollGateDescription: string
    examEnrollSubmitButton: string
    examEnrollSubmitting: string
    /** Bảng điểm tổng hợp phiếu + đề thi (GV) */
    gradebookTitle: string
    gradebookDescription: string
    gradebookExportExcel: string
    gradebookLoading: string
    gradebookEmptyColumns: string
    gradebookFetchError: string
    gradebookColNo: string
    gradebookColName: string
    gradebookColDob: string
    gradebookColTotal: string
    gradebookExportFailed: string
    gradebookKindWorksheet: string
    gradebookKindExam: string
    /** Trang con lớp: về trang tổng lớp */
    classPageBackToClass: string
    /** Thẻ hub: mô tả đề thi */
    classHubCardExamsDesc: string
    classHubCardStudentsDesc: string
    /** Trang lớp: mở danh sách để xem học lực mọi môn */
    classRosterOverviewLead: string
    classRosterNoSubjectScore: string
    /** Trong một môn: danh sách để quản lý học sinh môn đó */
    classSubjectRosterDesc: string
    /** Hub: mô tả đề thi / danh sách lớp khi người xem là học sinh */
    classHubCardExamsDescStudent: string
    classHubCardStudentsDescStudent: string
    classHubCardRosterTitleStudent: string
    classHubCardGradebookDesc: string
    /** Danh sách đề thi (trang con) */
    classExamsIndexTitle: string
    /** Chi tiết một phiên thi */
    classExamSessionPageTitle: string
    /** Danh sách đề thi: nút vào trang chấm từng phiên */
    classExamGoToSession: string
    /** SEO mô tả trang tổng /lop/[id] */
    classDetailSeoDescription: string
    /** Hub: mô tả thẻ bài tập về nhà (gan-phieu) */
    classHubCardAssignWorksheetDesc: string
    /** Tóm tắt một dòng khi chưa có môn/GV hiển thị cho HS */
    classPageStudentFacingNotSet: string
    /** Hub HS: mô tả thẻ bài tập về nhà (trang /lop/.../phieu-bai-tap) */
    classHubCardStudentWorksheetsDesc: string
    /** Hub GV: nút trong thẻ đề thi → /tao-bai-thi */
    classHubCardCreateExamButton: string
    /** Hub GV: nút trong thẻ bài tập → /tao-bai-tap-ve-nha */
    classHubCardCreateHomeworkButton: string
    classHubCardCurriculaTitle: string
    classHubCardCurriculaDesc: string
    classCurriculaEmpty: string
    classCurriculaOpen: string
    classCurriculaCreate: string
    classCurriculaOther: string
    /** {n} — số bài */
    classCurriculaLesson: string
    classReviewTitle: string
    classStudentAiTutor: string
    classStudentHomeworkHelp: string
    consultExerciseButton: string
    consultExerciseOpening: string
    consultExerciseFailed: string
    classReviewLead: string
    classReviewEmpty: string
    classReviewOpen: string
    classReviewLesson: string
    classReviewNoSlides: string
    answerCardsTitle: string
    answerCardsLead: string
    answerCardsHubDesc: string
    answerCardsPrint: string
    answerCardsDownloadPdf: string
    answerCardsDownloadDocx: string
    answerCardsOneQr: string
    answerCardsExporting: string
    answerCardsExportFailed: string
    answerCardsPrintHint: string
    answerCardsExportAllHint: string
    answerCardsExportSelectedHint: string
    answerCardsSelectStudent: string
    answerCardsStudentOwnHint: string
    answerCardsEmptyStudents: string
    answerCardsEmptySources: string
    answerCardsStart: string
    answerScanNow: string
    answerScanResult: string
    answerScanPhone: string
    answerScanPickClass: string
    answerScanDialogTitle: string
    answerScanDialogLead: string
    /** Quét thẻ còn khóa vì chưa hết giờ làm bài. */
    answerScanWait: string
    answerCardsMcqCount: string
    answerCardsSourcesTitle: string
    answerCardsRoundsTitle: string
    answerCardsRoundOpen: string
    answerCardsNoRounds: string
    answerCardsKindExam: string
    answerCardsKindHomework: string
    answerCardsKindWorksheet: string
    answerCardsConnect: string
    answerCardsConnectLead: string
    answerCardsWaitingPhone: string
    answerCardsPhoneReady: string
    answerCardsConnectOnce: string
    answerCardsGrade: string
    answerCardsPhoneScan: string
    answerCardsExamSummary: string
    answerCardsExamSummaryLead: string
    answerCardsScoreSpread: string
    answerCardsScoreScale100: string
    answerCardsScoreBand: string
    answerCardsScoreStudents: string
    answerCardsScoreShare: string
    answerCardsStudentColumn: string
    answerCardsNotDone: string
    answerCardsScoreboardLead: string
    answerCardsOpenQuestionStats: string
    answerCardsClose: string
    answerCardsResult: string
    answerCardsHideResult: string
    answerCardsNext: string
    answerCardsPrev: string
    answerCardsBackToList: string
    answerCardsListHint: string
    answerCardsSavedCount: string
    answerCardsCorrect: string
    answerCardsWrong: string
    answerCardsUnanswered: string
    answerCardsAll: string
    answerCardsHideNames: string
    answerCardsShowNames: string
    answerCardsEnd: string
    answerCardsEnded: string
    answerCardsLive: string
    answerCardsScanTitle: string
    answerCardsScanning: string
    answerCardsSavedToast: string
    answerCardsHoldPortrait: string
    answerCardsHoldLeft: string
    answerCardsHoldRight: string
    answerCardsHoldHint: string
    answerCardsNoLandscape: string
    answerCardsScanName: string
    answerCardsSwitchCamera: string
    answerCardsOpenPaper: string
    answerCardsCameraOff: string
    answerCardsCameraOn: string
    answerCardsCameraDenied: string
    answerCardsCameraInsecure: string
    answerCardsCorrectIs: string
    answerCardsCorrectRatio: string
    answerCardsNotFound: string
    answerCardsNoMcq: string
    answerCardsQuestionWord: string
    answerCardsRosterCount: string
    answerCardsBack: string
    answerCardsRaiseHint: string
    answerCardsReviewHint: string
    answerCardsScore: string
    answerCardsRecord: string
    answerCardsRecordAck: string
    answerCardsResultTitle: string
    answerCardsPeopleCorrect: string
    answerCardsPeopleWrong: string
    answerCardsDone: string
    answerCardsRecordNext: string
    answerCardsCapture: string
    answerCardsCaptured: string
    answerCardsCaptureFailed: string
    answerCardsShots: string
    answerCardsAllScanned: string
    answerCardsSavedOf: string
    answerCardsGathered: string
    answerCardsSchema: string
    answerCardsLoadError: string
    answerCardsTunnelMissing: string
    studentMyScoresTitle: string
    studentMyScoresLead: string
    studentMyScoresEmpty: string
    studentMyScoresExam: string
    studentMyScoresHomework: string
    studentMyScoresNotSubmitted: string
    studentMyScoresSubmitted: string
    studentMyScoresPoints: string
    /** Nhãn bài trong môn mà học sinh chưa mở */
    subjectItemNew: string
    /** {n} — số bài chưa mở, gắn trên mục menu môn */
    subjectItemUnreadAria: string
    /** Trang lam-bai: không parse được TN/TL */
    worksheetLamBaiNoInteractiveHint: string
    /** Trang lam-bai: nút về danh sách phiếu trong lớp */
    worksheetLamBaiBackToClassWorksheets: string
    worksheetLamBaiMcqSectionTitle: string
    worksheetLamBaiEssaySectionTitle: string
    worksheetLamBaiEssayPlaceholder: string
    /** Server / toast: chặn nộp khi không có câu hỏi tương tác */
    worksheetSubmitNoInteractiveError: string
    /** Trang gán phiếu: cảnh báo chưa có question_ids */
    assignWorksheetNoQuestionBankHint: string
    /** Trang gán phiếu: link mở phiếu trong công cụ soạn */
    assignWorksheetOpenInCurriculumTool: string
  }
  /** Trang công khai /phieu-bai-tap/[id] — lời giải & đáp án */
  worksheetSolutionPage: {
    metaTitlePrefix: string
    metaTitleFallback: string
    metaDescription: string
    eyebrow: string
    qrHint: string
    cardTitle: string
    backHome: string
    updatedLabel: string
    /** Nhãn nhỏ cạnh số thứ tự trong khối câu hỏi (WorksheetView) */
    questionBadge: string
  }
  /** /tao-thiep-moi-cuoi-ai — khoảng phát nhạc nền (file upload) */
  weddingCardAiMusic: {
    playStartLabel: string
    playEndLabel: string
    playStartPlaceholder: string
    playEndPlaceholder: string
    segmentHint: string
    /** Nút: ghi vị trí playhead vào ô «bắt đầu phát» */
    useCurrentPlaybackAsStart: string
    /** Khách xem thiệp: file nhạc không tải được (404 / mất file). */
    playbackLoadFailed: string
    /** FAB góc màn — trợ năng nhạc đang phát */
    publicFabPauseAria: string
    /** FAB góc màn — trợ năng nhạc đang tắt */
    publicFabPlayAria: string
    /** Thiệp công khai: tiêu đề iframe bản đồ (trợ năng) */
    publicMapEmbedTitle: string
    libraryHeading: string
    libraryHint: string
    uploadLabel: string
    sharedUploadNote: string
    seedCredit: string
    chooseMusic: string
    chooseAgain: string
    previewListen: string
    stopPreview: string
    confirmPick: string
    pickerTitle: string
    /** Gợi ý trong hộp chọn: chọn nhiều file, tải lần lượt vào kho. */
    uploadHint: string
    uploadProgress: string
    uploadSaved: string
    uploadPartial: string
    /** Bài trùng tên trong kho — không tải lại. */
    uploadSkipped: string
    uploadTooLarge: string
    uploadInvalidType: string
    uploadFailed: string
    deleteTrack: string
    deleteTrackConfirm: string
    deleteDenied: string
    deleteFailed: string
  }
  /** Thiệp công khai / preview: khối lịch & giờ tiệc (save-the-date) */
  weddingCardCalendar: {
    sectionTitle: string
    introLine: string
    receptionLabel: string
    partyLabel: string
    /** Ô chờ khi chỉ có một mốc giờ được trích ra */
    timePlaceholderDash: string
    countdownTitle: string
    countdownDay: string
    countdownDays: string
    countdownHour: string
    countdownHours: string
    countdownMinute: string
    countdownMinutes: string
    countdownSecond: string
    countdownSeconds: string
    countdownPast: string
  }
  /** Hộp mừng cưới + VietQR */
  weddingGiftBox: {
    boxTitle: string
    tapToOpen: string
    dialogTitle: string
    brideSection: string
    groomSection: string
    accountHolder: string
    accountNumber: string
    bankSelectPlaceholder: string
    vietqrFooterNote: string
    closeButton: string
    envelopeButtonAria: string
    editorHint: string
    legacyImageLabel: string
    legacyImageDesc: string
    saveNeedConfig: string
    qrAltBride: string
    qrAltGroom: string
    qrAltLegacy: string
    downloadQr: string
  }
  /** /tao-thiep-moi-cuoi-ai — mô tả nội dung brief & auto-save */
  weddingCardAiBrief: {
    step2Description: string
    autoSavingLabel: string
    autoSavedLabel: string
    autoSaveFailedLabel: string
    dateFormatHint: string
    dateSelectedPrefix: string
    guestInviteVenueLabel: string
    guestInviteVenueHint: string
    effectsToggleLabel: string
    effectsToggleDesc: string
    openBurstLabel: string
    openBurstHint: string
    openFallLabel: string
    openFallHint: string
    openEffectNone: string
    openBurstBloom: string
    openBurstPetals: string
    openBurstHearts: string
    openBurstStars: string
    openBurstFireworks: string
    openBurstGold: string
    openBurstButterflies: string
    openFallPetals: string
    openFallHearts: string
    openFallStars: string
    openFallFireworks: string
    openFallGold: string
    openFallSnow: string
    openFallConfetti: string
    openFallLanterns: string
    openFallDurationLabel: string
    openFallDurationHint: string
    openFallDurationForever: string
    openFallDurationSeconds: string
    openEffectPreview: string
    loginGateLead: string
    loginGateHint: string
    loginGateCta: string
  }
  featureCatalogOffer: {
    priceLabel: string
    cta: string
    note: string
  }
  homeworkHelpLanding: {
    eyebrow: string
    title: string
    promise: string
    parentLine: string
    cta: string
    ctaNote: string
    flowStatement: string
    flowKnowledge: string
    flowThinking: string
    flowHint: string
    flowAnswer: string
    flowAnswerLock: string
    contrastTitle: string
    contrastLead: string
    othersTitle: string
    othersBody: string
    oursTitle: string
    oursBody: string
    strengthsTitle: string
    strengthUnderstandTitle: string
    strengthUnderstandBody: string
    strengthThinkTitle: string
    strengthThinkBody: string
    strengthMasterTitle: string
    strengthMasterBody: string
    stepsTitle: string
    step1Title: string
    step1Body: string
    step2Title: string
    step2Body: string
    step3Title: string
    step3Body: string
    step4Title: string
    step4Body: string
    priceTitle: string
    priceLead: string
    priceTrialName: string
    priceTrialDetail: string
    priceMonthName: string
    priceQuarterName: string
    priceYearName: string
    priceYearBadge: string
    priceIncludes: string
    priceNote: string
    faqTitle: string
    faq1q: string
    faq1a: string
    faq2q: string
    faq2a: string
    faq3q: string
    faq3a: string
    faq4q: string
    faq4a: string
    faq5q: string
    faq5a: string
    finalTitle: string
    finalBody: string
  }
  curriculumLanding: {
    eyebrow: string
    title: string
    promise: string
    teacherLine: string
    cta: string
    ctaNote: string
    flowSubject: string
    flowSource: string
    flowCurriculum: string
    flowSlides: string
    flowWorksheet: string
    contrastTitle: string
    contrastLead: string
    othersTitle: string
    othersBody: string
    oursTitle: string
    oursBody: string
    strengthsTitle: string
    strengthScreensTitle: string
    strengthScreensBody: string
    strengthSlidesTitle: string
    strengthSlidesBody: string
    strengthSummaryTitle: string
    strengthSummaryBody: string
    summaryShotTitle: string
    summaryShotBody: string
    summaryShotAlt: string
    labShotTitle: string
    labShotBody: string
    labShotAlt: string
    chartShotTitle: string
    chartShotBody: string
    chartShotAlt: string
    videoShotTitle: string
    videoShotBody: string
    videoShotAlt: string
    strengthLabTitle: string
    strengthLabBody: string
    strengthChartTitle: string
    strengthChartBody: string
    strengthVideoTitle: string
    strengthVideoBody: string
    stepsTitle: string
    step1Title: string
    step1Body: string
    step2Title: string
    step2Body: string
    step3Title: string
    step3Body: string
    step4Title: string
    step4Body: string
    priceTitle: string
    priceLead: string
    priceFreeName: string
    priceFreeDetail: string
    priceImageName: string
    priceImageDetail: string
    priceSlideName: string
    priceSlideDetail: string
    priceAgainName: string
    priceAgainDetail: string
    priceNote: string
    faqTitle: string
    faq1q: string
    faq1a: string
    faq2q: string
    faq2a: string
    faq3q: string
    faq3a: string
    faq4q: string
    faq4a: string
    faq5q: string
    faq5a: string
    guideTitle: string
    guideBody: string
    guideVideoTitle: string
    guideOpen: string
    finalTitle: string
    finalBody: string
  }
  curriculumMobileLead: {
    badge: string
    eyebrow: string
    title: string
    promise: string
    videoTitle: string
    noteStrong: string
    noteRest: string
    formTitle: string
    formLead: string
    nameLabel: string
    namePlaceholder: string
    contactLabel: string
    contactPlaceholder: string
    contactHint: string
    subjectLabel: string
    subjectPlaceholder: string
    submit: string
    submitting: string
    success: string
    errorInvalid: string
    errorRate: string
    errorSave: string
    featuresTitle: string
    summaryTitle: string
    summaryBody: string
    summaryAlt: string
    labTitle: string
    labBody: string
    labAlt: string
    chartTitle: string
    chartBody: string
    chartAlt: string
    embedTitle: string
    embedBody: string
    embedAlt: string
    stepsTitle: string
    step1Title: string
    step1Body: string
    step2Title: string
    step2Body: string
    step3Title: string
    step3Body: string
    quotaTitle: string
    quotaFree: string
    quotaDetail: string
    quotaCredit: string
    faqTitle: string
    faqPhoneQ: string
    faqPhoneA: string
    faqSlideQ: string
    faqSlideA: string
    faqBookQ: string
    faqBookA: string
    faqStudentQ: string
    faqStudentA: string
    faqSubjectQ: string
    faqSubjectA: string
    footer: string
    zaloLabel: string
    stickyCta: string
  }
  weddingCardAiLanding: {
    eyebrow: string
    title: string
    promise: string
    freeLine: string
    cta: string
    samplesTitle: string
    samplesHint: string
    themesMore: string
    themesLess: string
    themesOpen: string
    sampleAlt: string
    guestSectionTitle: string
    guestSectionLead: string
    guestNameTitle: string
    guestNameBody: string
    guestRsvpTitle: string
    guestRsvpBody: string
    guestCountTitle: string
    guestCountBody: string
    featuresTitle: string
    featureBgTitle: string
    featureBgBody: string
    featureFrameTitle: string
    featureFrameBody: string
    featureTextTitle: string
    featureTextBody: string
    featureSidesTitle: string
    featureSidesBody: string
    featurePlanTitle: string
    featurePlanBody: string
    featureMusicTitle: string
    featureMusicBody: string
    featureAlbumTitle: string
    featureAlbumBody: string
    featureGuestTitle: string
    featureGuestBody: string
    featureGiftTitle: string
    featureGiftBody: string
    stepsTitle: string
    step1Title: string
    step1Body: string
    step2Title: string
    step2Body: string
    step3Title: string
    step3Body: string
    priceTitle: string
    priceLead: string
    priceTrialName: string
    priceTrialDetail: string
    price100Name: string
    price100Detail: string
    price200Name: string
    price200Detail: string
    priceUnlimitedName: string
    priceUnlimitedDetail: string
    priceNote: string
    faqTitle: string
    faq1q: string
    faq1a: string
    faq2q: string
    faq2a: string
    faq3q: string
    faq3a: string
    faq4q: string
    faq4a: string
    faq5q: string
    faq5a: string
    faq6q: string
    faq6a: string
    reviewTitle: string
    reviewLead: string
    reviewPlaceholder: string
    reviewSend: string
    reviewLogin: string
    reviewThanks: string
    reviewError: string
  }
  weddingCardAiImage: {
    customReferenceLabel: string
    customReferenceHint: string
    customReferenceChoose: string
    customReferenceRemove: string
    customReferenceUrlPlaceholder: string
    customReferenceEmpty: string
    referenceFrameLibraryLabel: string
    referenceFrameLibraryHint: string
    referenceFrameLibraryEmpty: string
    referenceBackgroundLibraryLabel: string
    referenceBackgroundLibraryEmpty: string
    referenceUploadNew: string
    referencePickFrame: string
    referencePickBackground: string
    libraryRecommendedHeading: string
    libraryAllHeading: string
    frameReferenceHint: string
    chooseBackground: string
    chooseBackgroundAgain: string
    sampleLookInUse: string
    backgroundPickedOk: string
    backgroundPickedTitle: string
    backgroundSectionTitle: string
    backgroundSectionHint: string
    backgroundLibraryTitle: string
    backgroundLibraryHint: string
    backgroundLibraryEmpty: string
    backgroundPreviewOpen: string
    backgroundPreviewTitle: string
    backgroundPreviewSelect: string
    createBackgroundAi: string
    createBackgroundModalTitle: string
    createBackgroundButton: string
    createBackgroundAgain: string
    pickOutsideBackground: string
    backgroundEmptyPreview: string
    readyBackgroundHeading: string
    readyBackgroundHint: string
    readyBackgroundLocked: string
    ornamentAdminHint: string
    ornamentAdminAdd: string
    ornamentPickerHint: string
    ornamentPickerConfirm: string
    ornamentPickerSelected: string
    ornamentAdminSave: string
    ornamentAdminSaved: string
    ornamentAdminDelete: string
    ornamentAdminZoomIn: string
    ornamentAdminZoomOut: string
    ornamentAdminReset: string
    ornamentAdminResetConfirm: string
    ornamentAdminResetCancel: string
    ornamentAdminFailed: string
    ornamentAdminOnDevice: string
    ornamentTemplateHint: string
    ornamentCardHint: string
    ornamentFrameLinesHide: string
    ornamentFrameLinesShow: string
    previewBrowseMode: string
    previewEditMode: string
    ornamentEditMode: string
    previewChangeLook: string
    previewChangeLookHint: string
    previewChangeLookClose: string
    ornamentAdminRotateLeft: string
    ornamentAdminRotateRight: string
    ornamentAdminBlur: string
    ornamentAdminFade: string
    ornamentAdminMotionStill: string
    ornamentAdminMotionRise: string
    textStyleSize: string
    textStyleFont: string
    textStyleColor: string
    textFontScript: string
    textFontSoft: string
    textFontFormal: string
    textFontLotus: string
    ornamentAdminUpload: string
    ornamentAdminPasteLink: string
    ornamentAdminAddLink: string
    ornamentAdminSelectFirst: string
    previewDesktop: string
    previewMobile: string
    previewCover: string
    previewLetter: string
    previewQuote: string
    previewInvite: string
    previewInviteEn: string
    previewPolishAi: string
    previewPolishEmptyTitle: string
    previewPolishEmptyBody: string
    previewPolishDoneTitle: string
    previewPolishDoneBody: string
    previewPolishFailTitle: string
    previewTimelineAdd: string
    previewTimelineRemove: string
    previewMapUrl: string
    previewContact: string
    previewPartyTime: string
    previewFieldDate: string
    previewFieldReception: string
    previewFieldParty: string
    previewFieldVenue: string
    previewFieldMap: string
    previewFieldContact: string
    previewTimeHour: string
    previewTimeMinute: string
    previewTimeOk: string
    previewTimeHint: string
    previewAlbumLayout: string
    previewGiftEnable: string
    previewRsvpEnable: string
    previewEffectsEnable: string
    previewDeviceHint: string
    previewColumnNote: string
    previewRefresh: string
    workspaceDemoTitle: string
    workspaceDemoHint: string
    workspaceDemoEmpty: string
    workspaceExtrasTitle: string
    workspaceExtrasHint: string
    readyBackgroundOne: string
    readyBackgroundSet: string
    readyBackgroundLayered: string
    sampleCardsTitle: string
    sampleAiCardsTitle: string
    sampleCardsHint: string
    sampleCardUse: string
    sampleCardPhotos: string
    sampleCardAppliedTitle: string
    sampleCardAppliedHint: string
    sampleCardExit: string
    sampleComposeTitle: string
    sampleComposeHint: string
    sampleComposeGroom: string
    sampleComposeBride: string
    sampleComposeStory: string
    sampleComposeStoryPlaceholder: string
    sampleComposeNotes: string
    sampleComposeNotesPlaceholder: string
    sampleComposeSuggestions: string
    sampleComposeSuggestMet: string
    sampleComposeSuggestPlace: string
    sampleComposeSuggestMemory: string
    sampleComposeSuggestWeddingDay: string
    sampleComposeSuggestNote: string
    sampleComposeLineMet: string
    sampleComposeLinePlace: string
    sampleComposeLineMemory: string
    sampleComposeLineWeddingDay: string
    sampleComposeLineNote: string
    sampleComposeOk: string
    sampleComposeCancel: string
    sampleComposeNeedNames: string
    sampleComposeWorking: string
    sampleComposeSavedTitle: string
    sampleComposeSavedHint: string
    sampleComposeSavedPlain: string
    sampleComposeWordsOnly: string
    sampleComposeKeptHint: string
    downloadCreated: string
    back: string
    generateStyleLabel: string
    creditShortTitle: string
    creditShortKeep: string
    creditReadyAgain: string
  }
  weddingCardAiStyle: {
    sectionTitle: string
    sectionDescription: string
  }
  weddingCardAiCover: {
    sectionTitle: string
    sectionDescription: string
    tagNew: string
    tagHot: string
    previewLabel: string
    previewGuestPrefix: string
    previewOpenButton: string
    uploadLabel: string
    choosePhoto: string
    chooseWeddingAlbum: string
    albumUploadProgress: string
    albumUploadHint: string
    albumUploadFailed: string
    albumUploadFull: string
    chooseGroomPhoto: string
    chooseBridePhoto: string
    chooseFrame: string
    frameFollowBackground: string
    composedLayouts: string
    dragPlace: string
    stackMoveFrame: string
    stackMoveName: string
    stackFrameRotate: string
    stackFrameRotateLeft: string
    stackFrameRotateRight: string
    frameSizeLabel: string
    changePhoto: string
    restylePhoto: string
    restylePhotoDownload: string
    restylePhotoCredit: string
    restylePhotoBusy: string
    restylePhotoHint: string
    restylePhotoDone: string
    restylePhotoNeedCredit: string
    restylePhotoFailed: string
    restylePhotoEmpty: string
    restylePhotoTitle: string
    restylePhotoOutfit: string
    restylePhotoOutfitHint: string
    restylePhotoShared: string
    restylePhotoSharedHint: string
    restylePhotoUpload: string
    restylePhotoUploadHint: string
    restylePhotoUploadBusy: string
    restylePhotoUploadFailed: string
    restylePhotoOutfitConfirm: string
    restylePhotoBackground: string
    restylePhotoPlace: string
    restylePhotoPlaceHint: string
    restylePhotoVietnam: string
    restylePhotoWorld: string
    restylePhotoPhotos: string
    restylePhotoStart: string
    restylePhotoProgress: string
    restylePhotoProgressHint: string
    restylePhotoPartial: string
    restylePhotoDoneMany: string
    restylePhotoNeedOutfit: string
    restylePhotoReportTitle: string
    restylePhotoReportClose: string
    restylePhotoReportFailed: string
    restylePhotoReportSkipped: string
    restyleSlotCover: string
    restyleSlotGroom: string
    restyleSlotBride: string
    restyleSlotAlbum: string
    coverPhotoZoomOut: string
    coverPhotoZoomIn: string
    uploadHint: string
    removeCustomCover: string
    aiCoverHint: string
    aiFrameButton: string
    aiFrameHint: string
    aiFramePromptPlaceholder: string
    aiFrameDone: string
    aiFrameDoneDetail: string
    aiFrameUsing: string
    aiFrameUseStock: string
    coverLibraryHint: string
    coverUploadDevice: string
    coverLibraryEmpty: string
    aiFrameLibraryHeading: string
    aiFrameLibraryHint: string
    aiFrameLibraryEmpty: string
    aiFrameLibraryApplied: string
    frameModeNone: string
    frameModePick: string
    frameModeAi: string
    photoOpenLabel: string
    frameOpenLabel: string
    photoOpenNone: string
    photoOpenRise: string
    photoOpenFade: string
    photoOpenZoom: string
    photoOpenAssemble: string
    frameOpenNone: string
    frameOpenFade: string
    frameOpenBloom: string
    frameOpenAssemble: string
    frameShapeLabel: string
    frameShapeCircle: string
    frameShapeEllipse: string
    frameShapeHeart: string
    frameShapeArch: string
    frameShapeDiamond: string
    frameShapeRounded: string
    buttonColorLabel: string
    buttonColorHint: string
    attendColorLabel: string
    attendColorHint: string
    buttonColorChoose: string
    buttonColorOk: string
    buttonColorCancel: string
    buttonColorBronze: string
    buttonColorRed: string
    buttonColorPink: string
    buttonColorBlack: string
    buttonColorCream: string
    heroLayoutLabel: string
    heroLayoutHint: string
    heroLayoutSingle: string
    heroLayoutSingleHint: string
    heroLayoutStack: string
    heroLayoutStackHint: string
    heroLayoutStackPhotoHint: string
  }
  weddingCardPublic: {
    invitation: string
    openInvitation: string
    openEnvelope: string
    navInvitation: string
    navEvent: string
    navStory: string
    navRsvp: string
    cordiallyInvites: string
    guestInviteVenueGroom: string
    guestInviteVenueBride: string
    guestInviteVenueNone: string
    guestInviteViewMap: string
    weddingInvitation: string
    dateFallback: string
    timeFallback: string
    defaultInvitation: string
    defaultCoupleIntro: string
    familiesIntro: string
    groomFamily: string
    brideFamily: string
    groomRole: string
    brideRole: string
    letterViewAsk: string
    letterViewBoth: string
    previewTryFab: string
    exitPreviewFab: string
    hometownLabel: string
    coupleIntroTitle: string
    timelineTitle: string
    defaultTimeline: string
    dressCodeTitle: string
    musicTitle: string
    openMaps: string
    storyTitle: string
    albumTitle: string
    albumHint: string
    albumGridHint: string
    albumAlt: string
    rsvpTitle: string
    guestNameLabel: string
    guestNamePlaceholder: string
    attendYes: string
    attendNo: string
    rsvpChoiceRequired: string
    coverAttendYes: string
    coverAttendNo: string
    coverRsvpSavedYes: string
    coverRsvpSavedNo: string
    guestCountLabel: string
    rsvpAdultLabel: string
    rsvpChildLabel: string
    coverPartyConfirm: string
    coverPartyClose: string
    coverReminderOptIn: string
    wishLabel: string
    wishPlaceholder: string
    wishPresetOpen: string
    wishPresetList: string
    submitResponse: string
    submitErrorTitle: string
    submitSuccessTitle: string
    submitSuccessDesc: string
    wishesTitle: string
    noWishes: string
    noWishesPersonal: string
    thankYouTitle: string
    defaultThankYou: string
    closeGallery: string
    coverPhotoAlt: string
    contactLabel: string
    addToGoogleCalendar: string
    downloadCalendarFile: string
    shareZalo: string
    calendarEventTitle: string
    calendarEventDescription: string
    reminderTitle: string
    reminderHint: string
    reminderEmailLabel: string
    reminderEmailPlaceholder: string
    reminderDaysLabel: string
    reminderDaysPlaceholder: string
    reminderDaysHint: string
    reminderSubmit: string
    reminderSuccessTitle: string
    reminderSuccessDesc: string
    reminderErrorTitle: string
    reminderErrorInvalidEmail: string
    reminderErrorInvalidDays: string
    reminderErrorNoDate: string
    reminderErrorPassed: string
    reminderErrorDaysTooLarge: string
    reminderErrorGeneric: string
  }
  /** Trang /tao-bai-thi — tạo phiên thi trực tuyến (GV) */
  createExamPage: {
    error: string
    cancel: string
    close: string
    delete: string
    open: string
    copied: string
    copyLink: string
    missingInput: string
    missingInputSchoolAi: string
    schoolAiFailed: string
    schoolAiNormalized: string
    schoolAiNormalizedDesc: string
    missingSchool: string
    selectSchoolBeforeClass: string
    missingClassName: string
    enterClassName: string
    createClassFailed: string
    classCreated: string
    classCreatedDesc: string
    selectSchoolBeforeExam: string
    missingClass: string
    selectClassBeforeExam: string
    invalidQuestionCount: string
    setQuestionCountHint: string
    noQuizSelected: string
    selectQuizMatchCounts: string
    notEnoughQuizByDifficulty: string
    selectEnoughQuizByDifficulty: string
    totalMustBe100: string
    /** {total} */
    totalMustBe100Desc: string
    examCreateSuccess: string
    examCreateSuccessDesc: string
    linkCopiedDesc: string
    deleteExamConfirm: string
    examDeleted: string
    examDeletedDesc: string
    loadExamFailed: string
    pdfExported: string
    wordExported: string
    pageTitle: string
    pageSubtitle: string
    examCreatedBadge: string
    questions: string
    minutes: string
    minAbbr: string
    points: string
    examLink: string
    copyLinkTitle: string
    examCode: string
    classLabel: string
    schoolLabel: string
    gradeLevelLabel: string
    reviewSlides: string
    presetExamsTitle: string
    presetExamsHint: string
    presetExamsEmpty: string
    presetExamsLoading: string
    presetUseThis: string
    presetReviewExam: string
    /** {n} {points} {minutes} */
    presetQuestionMeta: string
    createQuizButton: string
    createEssayButton: string
    createQuestionCount: string
    createQuestionLesson: string
    createQuestionAddType: string
    createQuestionRemoveType: string
    createQuestionSubmit: string
    /** {credits} */
    createQuestionCharge: string
    /** {free} {credits} */
    createQuestionChargeMixed: string
    createQuestionRunning: string
    /** {n} */
    createQuestionDone: string
    createReportTitle: string
    /** {created} {requested} */
    createReportCreated: string
    /** {n} */
    createReportFailed: string
    /** {credits} */
    createReportCredits: string
    createReportFree: string
    /** {free} {credits} */
    createReportMixed: string
    createReportPlace: string
    createReportClose: string
    createdInExam: string
    createdInWorksheet: string
    exportPdf: string
    exportWord: string
    createAnotherExam: string
    cardExamInfo: string
    cardExamInfoDesc: string
    /** Mô tả dưới tiêu đề thẻ form tạo đề (luồng thủ công chọn câu) */
    examFormCardDescription: string
    titleOptional: string
    titlePlaceholder: string
    subject: string
    targetSchoolAndClass: string
    /** Gợi ý: form được ghi nhớ cục bộ trên trình duyệt */
    examFormRememberHint: string
    school: string
    schoolPlaceholder: string
    search: string
    searchingSchools: string
    schoolMinChars: string
    selectedPrefix: string
    class: string
    loadingClasses: string
    noClassClickNew: string
    selectSchoolBeforeNewClass: string
    createNew: string
    studentFacingBlockTitle: string
    studentFacingBlockHint: string
    subjectForStudents: string
    subjectForStudentsPh: string
    teacherForStudents: string
    teacherForStudentsPh: string
    saveAsDefaultsNextClasses: string
    saved: string
    classDisplayUpdated: string
    saving: string
    saveClassFacing: string
    examType: string
    examType15: string
    examType45: string
    examType90: string
    examType120: string
    part1Quiz: string
    colDifficulty: string
    colCount: string
    colMinPerQ: string
    colPtsPerQ: string
    colSumMin: string
    easyQuestions: string
    mediumQuestions: string
    hardQuestions: string
    easy: string
    medium: string
    hard: string
    quizPartTotal: string
    /** {n} */
    quizRemainForEssay: string
    /** Chưa chọn TL: {quizTotal} {remainForEssay} */
    quizTnOptionalEssayHint: string
    /** {n} */
    quizOver100: string
    selectCurricula: string
    loading: string
    noCurriculaForSubject: string
    createCurriculum: string
    first: string
    selectCurriculaForQuizList: string
    loadingQuestionList: string
    remainingEasy: string
    remainingMedium: string
    remainingHard: string
    searchQuizPlaceholder: string
    badgeQuiz: string
    verified: string
    unverified: string
    lessonTag: string
    selectedBadge: string
    quickView: string
    noQuizInCurricula: string
    selectedQuiz: string
    /** {selected}, {total} */
    selectedQuizCount: string
    part2Essay: string
    essayIntroNoRandom: string
    essayIntro100scale: string
    hideEssayPicker: string
    showEssayPicker: string
    selectCurriculaBeforeEssay: string
    essayQuestionList: string
    searchEssayPlaceholder: string
    badgeEssay: string
    selectedEssayListTitle: string
    timeMinutes: string
    maxPoints: string
    /** {max} */
    essayMaxAllowedLine: string
    noEssaySelectedYet: string
    noEssayInPicker: string
    summaryBeforeCreate: string
    quizSection: string
    /** {label}, {count}, {min}, {sum} */
    summaryQuizLine: string
    quizSubtotalLabel: string
    essaySection: string
    noEssaySelectedSummary: string
    essayTotalLabel: string
    targetLabel: string
    pointsFullExam: string
    allocated: string
    /** {n} */
    ptsShort: string
    /** {n} */
    ptsOver: string
    equals100: string
    selectionFullLock: string
    totalDurationNeeded: string
    totalPointsExam: string
    selectedExamType: string
    officialExamDuration: string
    /** {total}, {limit} */
    durationWarning: string
    creating: string
    need100ToCreate: string
    createExam: string
    createAnyway: string
    createdExamsList: string
    /** Nút mở panel danh sách bài thi (trang tạo đề) */
    openCreatedExamsListButton: string
    createdExamsHint: string
    loadingExamList: string
    noExamsYet: string
    examTitle: string
    review: string
    scanQrTitle: string
    qrFailedUseLink: string
    openOnThisDevice: string
    teacherOpenExam: string
    teacherPaperStart: string
    teacherPaperTimeUp: string
    teacherPaperLoading: string
    teacherPaperForbidden: string
    teacherPaperLoadFailed: string
    teacherPaperEmpty: string
    teacherPaperQuestion: string
    teacherPaperHint: string
    teacherPaperHintClose: string
    teacherPaperThinking: string
    teacherPaperThinkingLoading: string
    teacherPaperThinkingEmpty: string
    teacherPaperThinkingFailed: string
    createNewClass: string
    selectSchoolAboveForClass: string
    newClassNamePlaceholder: string
    createClass: string
    quickViewTitle: string
    quickViewEdit: string
    quickViewSave: string
    quickViewConfirm: string
    quickViewConfirmed: string
    quickViewDisagree: string
    quickViewUsingEdit: string
    quickViewUsingOriginal: string
    quickViewOriginalCompare: string
    quickViewEditCompare: string
    /** {agree} {reject} {need} {edits} */
    quickViewCounts: string
    quickViewRule: string
    quickViewEditShort: string
    quickViewEditBad: string
    examVerifyThenCreate: string
    problem: string
    noProblem: string
    solution: string
    noSolution: string
    levelRecognition: string
    levelComprehension: string
    levelLowApplication: string
    levelHighApplication: string
    levelPractical: string
    sourceTextbook: string
    sourceAi: string
    sourceEdited: string
    sourceOther: string
    defaultExamTitle: string
    /** {limit} {n} — phút còn lại cho tự luận sau phần trắc nghiệm */
    quizRemainMinutesForEssay: string
    /** {n} {limit} */
    quizMinutesOverDuration: string
    /** {limit} */
    essayIntroDuration: string
    /** {max} */
    essayMaxMinutesLine: string
    quizMaxMinutesLine: string
    quizMaxPointsLine: string
    /** {n} */
    minutesShort: string
    /** {n} */
    minutesOver: string
    /** {limit} */
    equalsDuration: string
    /** {limit} */
    needDurationToCreate: string
    totalMustMatchDuration: string
    /** {total} {limit} */
    totalMustMatchDurationDesc: string
    /** Luồng /tao-bai-tap-ve-nha — cùng form tạo đề, không bắt tổng 100 điểm */
    homeworkPageTitle: string
    homeworkPageSubtitle: string
    defaultHomeworkTitle: string
    homeworkCreatedBadge: string
    createHomework: string
    createAnotherHomework: string
    createdHomeworkListTitle: string
    createdHomeworkHint: string
    openCreatedHomeworkListButton: string
    homeworkCreateSuccess: string
    homeworkCreateSuccessDesc: string
    homeworkEssayNo100Note: string
    /** Tiêu đề thẻ form — luồng homework */
    homeworkCardInfo: string
    homeworkFormCardDescription: string
    homeworkTitlePlaceholder: string
    /** Gợi ý dưới bảng gán số câu TN (không hiện phút/điểm) */
    homeworkQuizPartFooterHint: string
    noHomeworkSessionsYet: string
    /** {count} */
    homeworkCreatedResultLine: string
    /** {count} */
    homeworkSummaryMc: string
    /** {count} */
    homeworkSummaryEssay: string
    homeworkDeleteConfirm: string
    homeworkDeleted: string
    homeworkDeletedDesc: string
  }
  adminWorksheetVerify: {
    pageTitle: string
    pageDescription: string
    /** Giải thích: báo cáo gồm cả verify ngầm + quét lô */
    reportScopeNote: string
    newScan: string
    nextBatch: string
    refresh: string
    noReports: string
    worksheetsPlanned: string
    worksheetsProcessed: string
    qsMarked: string
    qsPatched: string
    qsSkipped: string
    status: string
    details: string
    batchSize: string
    running: string
    completed: string
    failed: string
    cancelled: string
    openRow: string
    nonePending: string
    cronDoc: string
    toastStarted: string
    toastStepOk: string
    toastDone: string
    toastErr: string
    worksheetId: string
    errors: string
    durationMs: string
    stopPoll: string
    reportUpdatedAt: string
  }
}

export const VI_DICTIONARY: Dictionary = {
  app: {
    siteName: 'NanoAI',
    defaultTitle: 'NanoAI - Sáng tạo không giới hạn cùng AI',
    defaultDescription: 'Trải nghiệm phòng thử đồ ảo với AI. Thử đồ 1-5 người, phục dựng ảnh, làm nét ảnh, ghép ảnh. Nhanh chóng, chính xác.',
    toolHub: 'Công cụ AI',
    login: 'Đăng nhập',
    tryFree: 'Dùng thử miễn phí',
    pricing: 'Bảng giá',
    homeSearchPlaceholder: 'Tìm công cụ…',
    homeSearchEmpty: 'Không có công cụ khớp.',
  },
  menu: {
    openMenu: 'Mở menu',
    catalogButton: 'Danh mục',
    openHomeGrid: 'Mở trang chủ',
    featureGridLead: 'Vừa mở và hay xem',
    featureGridRest: 'Tính năng khác',
    mainMenu: 'Menu chính',
    accountMenu: 'Mở menu tài khoản',
    personalSection: 'Cá nhân',
    messagesSection: 'Tin nhắn & đơn hàng',
    businessSection: 'Công cụ kinh doanh',
    historySection: 'Lịch sử',
    system: 'Hệ thống',
    admin: 'Quản trị',
    dashboard: 'Bảng điều khiển',
    processedImages: 'Ảnh đã xử lý',
    translateHistory: 'Lịch sử dịch ảnh',
    musicHistory: 'Lịch sử tạo nhạc',
    wallet: 'Ví',
    credits: 'Tín dụng',
    signIn: 'Đăng nhập',
    signOut: 'Đăng xuất',
    switchToRealAccount: 'Đăng nhập tài khoản thật',
    notifications: 'Thông báo',
    noNotifications: 'Chưa có thông báo',
    exitDevMode: 'Thoát chế độ dev',
    inviteFriends: 'Mời bạn bè',
    viewPlan: 'Gói giáo trình',
    topUpCredits: 'Nạp credit',
    tasksHub: 'Tác vụ & hàng đợi',
    supportChat: 'Hỗ trợ từ NanoAI',
    partnerInbox: 'Kênh kinh doanh',
    messagingWebsite: 'Tạo web & landing',
    partnerApiIntegration: 'Tích hợp API (chủ shop)',
    customerApiKeys: 'Thuê nền tảng AI',
    myChats: 'Tin nhắn với cửa hàng',
    myOrders: 'Đơn hàng của tôi',
    downloadApp: 'Tải ứng dụng',
    downloadAppSubtitle:
      'Đây là bản web (PWA): cài lên màn hình chính giống app. Android dùng Chrome; iPhone/iPad dùng Safari.',
    downloadAndroidTitle: 'Android (Chrome)',
    downloadAndroidChromeHint:
      'Chrome thường hiện "Cài đặt ứng dụng" hoặc mục Thêm vào Màn hình chính trong menu.',
    downloadAndroidStep1: 'Mở trang NanoAI (nanoai.vn) trong Chrome.',
    downloadAndroidStep2: 'Chạm nút menu ⋮ (ba chấm) ở góc trên bên phải.',
    downloadAndroidStep3:
      'Chọn "Cài đặt ứng dụng" hoặc "Thêm vào Màn hình chính", rồi xác nhận.',
    downloadIosTitle: 'iPhone / iPad',
    downloadIosSafariHint: 'Nên dùng Safari.',
    downloadIosStep1: 'Mở trang NanoAI (nanoai.vn) trong Safari.',
    downloadIosStep2: 'Chạm nút Chia sẻ (ô vuông có mũi tên hướng lên) ở thanh công cụ dưới cùng.',
    downloadIosStep3:
      'Trong trình đơn, chọn "Thêm vào Màn hình chính", rồi chạm Thêm.',
  },
  home: {
    title: 'NanoAI - Sáng tạo không giới hạn cùng AI',
  },
  hubChat: {
    title: 'Trợ lý NanoAI',
    subtitle: 'Mô tả việc cần làm — AI gợi ý công cụ phù hợp và điền sẵn prompt.',
    placeholder: 'Ví dụ: làm banner sale áo thun, làm nét ảnh chân dung, tạo giáo trình Toán lớp 10…',
    modeChat: 'Chat tư vấn',
    modeWorkflow: 'Workflow',
    workflowAll: 'Tất cả nhóm',
    modelLabel: 'Model',
    send: 'Gửi',
    thinking: 'Đang suy nghĩ…',
    openTool: 'Mở công cụ',
    suggested: 'Ví dụ gợi ý nhanh',
    suggestedExamplePrefix: 'Ví dụ:',
    loginRequired: 'Đăng nhập để dùng trợ lý AI (0,1 credit/lượt).',
    errorGeneric: 'Không gửi được. Thử lại sau.',
    creditNote: 'Tin đầu mỗi hội thoại miễn phí. Sau đó 0,1 credit / lượt chat hoặc sửa bước',
    fallbackReply: 'Bạn có thể chọn một công cụ bên dưới hoặc mô tả rõ hơn nhu cầu.',
    workflowPick: 'Nhóm workflow',
    clearReply: 'Xóa',
    modePipeline: 'Đa bước',
    modeStudio: 'Thiết kế liền mạch',
    studioSubtitle: 'Thiết kế ngay trong chat — app, banner, brand kit, ảnh SP, thiệp, nhạc quảng cáo. AI hỏi từng bước, bạn duyệt và tiếp tục.',
    studioPlaceholder: 'Hôm nay bạn muốn làm gì?',
    composerIdleHint: 'Gõ việc bạn muốn làm, hoặc bấm một tính năng phía trên.',
    composerIdlePlaceholder: 'Ví dụ: thiết kế logo, làm banner sale…',
    studioProcessTitle: 'Quy trình thiết kế',
    studioProcessForwardOnlyHint: 'Quy trình chỉ đi tiến — hoàn thành từng bước theo thứ tự.',
    studioNavigateStepHint: 'Bấm bước đã xong để quay lại sửa — các bước sau vẫn giữ nguyên.',
    studioNavigatedToStep: 'Đang xem/sửa **{screen}**. Mô tả thay đổi hoặc bấm bước khác trên quy trình để chuyển.',
    studioStepSavedStay: 'Đã lưu **{screen}**. Bấm bước khác trên quy trình để tiếp tục.',
    studioNavigateStepBlocked: 'Chưa thể chuyển tới bước này — chỉ các bước đã hoàn thành mới bấm được.',
    studioRegenerate: 'Tạo lại',
    studioRegenerateDialogTitle: 'Tạo lại — xem & chọn nội dung',
    studioRegeneratePromptLabel: 'Mô tả / nội dung tạo ảnh',
    studioRegeneratePromptHint: 'Chỉnh mô tả nếu cần — đây là nội dung AI sẽ dùng để tạo phiên bản mới.',
    studioDesignRecreateRegenerateTitle: 'Tạo lại bản thiết kế',
    studioDesignRecreateRegeneratePromptLabel: 'Nội dung muốn thêm vào ảnh (tuỳ chọn)',
    studioDesignRecreateRegeneratePromptHint:
      'Ví dụ: đổi màu cổ áo, thêm chi tiết thêu, tên thiết kế… Có thể để trống rồi bấm Tạo lại.',
    studioRegenerateConfirm: 'Tạo lại ngay',
    studioExistingStepHint: 'Ảnh đã tạo — giữ nguyên hoặc bấm Tạo lại nếu muốn phiên bản khác.',
    studioUseReference: 'Chọn làm tham chiếu và tiếp',
    studioImageCredit: 'Tạo ảnh: {n} credits',
    studioGenerating: 'AI đang xử lý…',
    studioSampleLabel: 'App mobile bán hàng',
    studioSamplePrompt: 'Tôi muốn thiết kế giao diện app mobile bán hàng thời trang, phong cách hiện đại',
    studioApprovedNext: 'Đã lưu ảnh tham chiếu cho {screen}. Tiếp theo: {next} — bạn muốn màn hình này trông như thế nào?',
    studioApprovedGenerated: 'Đã lưu tham chiếu {screen}. Đã tạo {next} — xem và duyệt tiếp nhé.',
    studioReferenceWillUse: 'Khi tạo, AI sẽ dùng {n} ảnh tham chiếu đã duyệt bên dưới để giữ đồng bộ style.',
    studioReferenceTitle: 'Ảnh tham chiếu đã duyệt',
    studioReferenceLimit: 'Đã đủ {max} ảnh tham chiếu. Gỡ bớt một ảnh trước khi chọn thêm.',
    studioReferenceRemoved: 'Đã gỡ ảnh tham chiếu: {screen}. Bạn có thể chọn lại ảnh cho bước này.',
    studioBriefUpdated: 'Đã cập nhật brief {screen}. Tiếp tục bước hiện tại bên dưới.',
    studioFacePrintStyleConfirmed: 'Đã chọn phong cách hình ảnh: **{style}** — áp dụng đồng bộ cho cả 6 mặt hộp.',
    studioDiscoveryBriefConfirmed: 'Đã ghi nhận: **{value}**',
    studioBoxFaceConfirmed: 'Đã xác nhận kích thước mặt hộp.',
    studioEditStep: 'Sửa',
    studioEditSave: 'Lưu',
    studioEditCancel: 'Hủy',
    studioEditStepUnknown: 'Không xác định được bước cần sửa.',
    studioEditCredit: '0,1 credit / lượt sửa',
    studioReferenceRemove: 'Gỡ ảnh tham chiếu',
    studioReferenceAttachHint: 'Mỗi lần tạo, AI chỉ gửi tối đa {n} ảnh (ưu tiên Logo + các bước gần nhất) để tránh loãng style.',
    studioReferenceCount: '({count}/{max})',
    studioGenRefPickerTitle: 'Ảnh ghép lên bao bì (lần tạo này)',
    studioGenRefPickerHint:
      'Tối đa {max} ảnh/lần: Logo + ảnh mặt 1 (neo màu/style từ mặt 2) + ảnh SP ghép.',
    studioGenRefApprovedSection: 'Logo + mặt 1 (neo style)',
    studioGenRefStyleSection: 'Ảnh tham khảo phong cách (mặt đầu tiên)',
    studioGenRefStyleLabel: 'Thêm ảnh tham khảo style',
    studioGenRefStyleUploadNote:
      'AI đọc màu sắc, kiểu dáng, layout rồi chuyển thành hướng dẫn text. Không gửi ảnh này khi tạo mặt 1 — style mặt 1 lấy từ các bước brief đã chọn.',
    studioGenRefStyleRemove: 'Gỡ ảnh tham khảo style',
    studioStyleRefUploaded: 'Đã phân tích ảnh tham khảo phong cách — style dùng chung cả 6 mặt.',
    studioStyleRefWrongStep: 'Chỉ thêm ảnh tham khảo phong cách ở mặt hộp đầu tiên.',
    studioGenRefProductSection: 'Ảnh sản phẩm ghép phẳng',
    studioGenRefProductLabel: 'Thêm ảnh SP (ghép lên thiết kế)',
    studioGenRefProductUploadNote:
      'Chỉ ghép lên mặt AI đang tạo — không thay toàn bộ file mặt in. Muốn dùng sẵn file thiết kế từ máy? Xem mục «Thay mặt in» bên dưới.',
    studioGenProductUploaded: 'Đã thêm {n} ảnh sản phẩm cho lần tạo.',
    studioGenRefAttachCount: '{n}/{max} ảnh',
    studioLogoFirst: 'Cần tạo và chọn Logo làm tham chiếu trước khi tạo các trang giao diện.',
    studioNeedLogoReference: 'Chưa có Logo tham chiếu — tải logo lên hoặc mô tả để AI tạo, rồi bấm «Chọn làm tham chiếu và tiếp».',
    studioLogoApprovedNext: 'Đã lưu Logo làm tham chiếu. Tiếp theo: {next} — mô tả yêu cầu (Logo đồng bộ trên các bước sau).',
    studioStartWithLogo:
      'Brief đã đủ. Bước Logo (bắt buộc): **đã có logo** → bấm **Tải logo** làm tham chiếu; **chưa có** → mô tả bên dưới để AI tạo. Phải có logo duyệt trước khi sang bước sau.',
    studioLogoUploadHint: 'Bắt buộc có logo: tải file ảnh lên — hoặc mô tả bên dưới để AI tạo logo mới.',
    studioLogoUploadBtn: 'Tải logo',
    studioLogoUploadUserLabel: '📎 Tải logo làm tham chiếu',
    studioLogoUploadNeedFile: 'Vui lòng chọn file ảnh logo.',
    studioLogoUploadWrongStep: 'Chỉ tải logo khi đang ở bước Logo.',
    studioLogoUploadAlready: 'Logo tham chiếu đã được lưu.',
    studioFaceUploadNeedFile: 'Vui lòng chọn file ảnh mặt hộp.',
    studioFaceUploadWrongStep: 'Chỉ tải ảnh khi đang ở bước thiết kế một mặt hộp.',
    studioFaceUploadSaved: 'Đã lưu ảnh mặt **{screen}** từ máy.',
    studioFaceUploadUserLabel: '📎 Tải ảnh mặt {face}',
    studioFaceUploadReplaceBtn: 'Thay toàn bộ mặt in',
    studioFaceUploadConfirmTitle: 'Xác nhận ảnh mặt in',
    studioFaceUploadConfirmFaceField: 'Mặt hộp',
    studioFaceUploadConfirmSizeField: 'Kích thước chuẩn in',
    studioFaceUploadConfirmFile: 'File',
    studioFaceUploadConfirmHint:
      'Ảnh này sẽ **thay toàn bộ** mặt in ở trên. Kiểm tra đúng mặt và đúng kích thước trước khi xác nhận.',
    studioFaceUploadConfirmOk: 'Đúng — dùng làm mặt in',
    studioFaceUploadConfirmSizeUnknown: 'Chưa xác định — hãy kiểm tra kích thước hộp ở bước trước',
    studioGeneratedStep: 'Đã tạo {screen} theo mô tả của bạn. Xem bên dưới — ổn thì bấm «Chọn làm tham chiếu và tiếp».',
    studioGenerateCurrent: 'Tạo ảnh cho bước này',
    studioGenerateFace: 'Tạo ảnh mặt hộp',
    studioFacePolishAi: 'Tối ưu AI · 0,1 credit',
    studioFacePolishHint:
      'Viết lại câu trong ô chat để bạn sửa trước khi tạo ảnh. Mỗi lần 0,1 credit. Chưa tạo ảnh.',
    studioFacePolishEmpty: 'Gõ sơ ý trước khi tối ưu.',
    studioFacePolishSkip: 'Lệnh bỏ trống hoặc giống mặt khác không cần tối ưu. Dùng nút Bỏ trống hoặc Giống mặt.',
    studioFacePolishDone: 'Đã tối ưu câu mô tả',
    studioFacePolishDoneDesc: 'Sửa thêm nếu cần, rồi bấm tạo ảnh.',
    studioFacePolishFailed: 'Không tối ưu được câu mô tả. Thử lại sau.',
    studioFacePolishNoKey: 'Chưa cấu hình the AI key trên server.',
    studioFacePolishNeedCredit: 'Không đủ credit. Mỗi lần tối ưu câu tốn 0,1 credit.',
    studioFacePolishWrongStep: 'Chỉ tối ưu câu khi đang ở bước tạo ảnh.',
    studioFacePolishDroppedCopy: 'AI bỏ mất chữ in trong ngoặc. Credit đã hoàn. Thử lại.',
    studioFacePolishTooLong: 'Câu mô tả quá dài (tối đa 4000 ký tự).',
    studioGenerateMusic: 'Tạo nhạc cho bước này',
    studioGenerateArtifact: 'Tạo đầu ra bước này',
    studioNewFlowConfirmTitle: 'Bắt đầu dự án thiết kế mới?',
    studioNewFlowConfirmBody: 'Bạn đang làm “{current}”. Chuyển sang “{target}” sẽ mở một hội thoại mới; dự án hiện tại vẫn được giữ nguyên trong lịch sử.',
    studioNewFlowConfirmOk: 'Mở dự án mới',
    studioNewFlowConfirmCancel: 'Tiếp tục dự án hiện tại',
    studioNewFlowThreadRequired: 'Flow mới phải được mở trong một hội thoại mới để không trộn dữ liệu với dự án hiện tại.',
    advisoryFeatureOpenConfirmTitle: 'Mở công cụ riêng?',
    advisoryFeatureOpenConfirmBody: 'Tính năng “{feature}” chưa có flow chat đầy đủ. Bạn sẽ chuyển sang trang công cụ để thực hiện — có thể quay lại hub bất cứ lúc nào.',
    advisoryFeatureOpenConfirmOk: 'Mở công cụ',
    advisoryFeatureOpenConfirmCancel: 'Ở lại tư vấn',
    advisoryOpenFeature: 'Mở tính năng',
    advisoryStandaloneFeatureBody:
      'Bạn muốn dùng “{feature}”. Tính năng này chạy trên trang công cụ riêng — bấm “Mở tính năng” bên dưới để xác nhận và bắt đầu.',
    featureOpenHint: 'Bạn muốn dùng “{feature}”. Bấm vào link bên dưới để mở tính năng.',
    studyHelpPickHint: 'Bạn muốn học bài. Bấm tính năng bên dưới.',
    studyHelpPresetLesson: 'Bài học có sẵn',
    featureGroupStudioInline: 'Thiết kế trong chat',
    featurePickerHint: 'Chọn tính năng — hệ thống mở đúng flow theo lập trình',
    featureChipPrev: 'Tính năng phía trước',
    featureChipNext: 'Tính năng tiếp theo',
    featureFeedbackOpen: 'Góp ý tính năng còn thiếu',
    featureFeedbackTitle: 'Góp ý tính năng còn thiếu',
    featureFeedbackHint: 'Viết việc bạn cần mà NanoAI chưa có. Đội ngũ nhận trên chuông thông báo.',
    featureFeedbackPlaceholder: 'Ví dụ: xuất PDF giáo trình theo từng lớp…',
    featureFeedbackSend: 'Gửi góp ý',
    featureFeedbackClose: 'Đóng',
    featureFeedbackSent: 'Đã gửi góp ý. Cảm ơn bạn.',
    featureFeedbackNeedText: 'Viết vài chữ về tính năng còn thiếu.',
    unmatchedSentToAdmin: 'Mình chưa khớp được tính năng có sẵn. Câu của bạn đã được gửi cho đội ngũ NanoAI.',
    studioLogoPendingApprove: 'Logo đã được tạo sẵn bên dưới — bấm «Chọn làm tham chiếu và tiếp» nếu ổn, hoặc «Tạo lại» để thử phiên bản khác.',
    studioStepPendingApprove: '{screen} đã được tạo sẵn bên dưới — bấm «Chọn làm tham chiếu và tiếp» nếu ổn, hoặc «Tạo lại» để thử phiên bản khác.',
    studioApproveBeforeNext: 'Bấm «Chọn làm tham chiếu và tiếp» cho {screen} trước — sau đó hệ thống sẽ chuyển sang bước tiếp theo.',
    studioRegenerated: 'Đã tạo lại giao diện {screen}. Bạn thấy ổn chưa?',
    studioAllDone: 'Đã hoàn tất toàn bộ quy trình thiết kế. Bạn có thể yêu cầu chỉnh sửa thêm bất kỳ màn hình nào.',
    studioPostFlowSuggestHint: 'Muốn làm tác vụ khác? Bấm tính năng bên dưới — hệ thống sẽ mở hội thoại mới.',
    planCreated: 'Đã tạo kế hoạch {n} bước',
    startStep: 'Bắt đầu bước 1',
    continueNextStep: 'Tiếp tục bước {n}',
    planBannerTitle: 'Kế hoạch: {title}',
    planStepProgress: 'Bước {current}/{total} · đã xong {done}',
    planCompleteStep: 'Hoàn thành bước',
    planSkipStep: 'Bỏ qua',
    planCancel: 'Hủy kế hoạch',
    planOpenQueue: 'Hàng đợi',
    viewTaskQueue: 'Xem hàng đợi tác vụ',
    newThread: 'Hội thoại mới',
    newHub: 'Tạo hub mới',
    newThreadFlowHint: 'Flow khác → tạo hội thoại mới',
    chatHistory: 'Danh sách đã chat',
    chatHistoryEmpty: 'Chưa có hội thoại nào.',
    chatHistoryLoadFailed: 'Không tải được danh sách hội thoại.',
    chatHistoryDelete: 'Xóa hội thoại',
    chatHistoryDeleted: 'Đã xóa hội thoại.',
    chatHistoryDeleteFailed: 'Không xóa được hội thoại.',
    chatHistoryClose: 'Đóng danh sách chat',
    autoRunTitle: 'Chạy tự động (NanoAI Agent)',
    autoRunEstimate: 'Ước tính ~{n} credits cho toàn bộ kế hoạch',
    autoRunUpload: 'Chọn ảnh sản phẩm',
    autoRunImagesSelected: 'Đã chọn {n} ảnh',
    autoRunStart: 'Chạy tự động',
    autoRunRunning: 'Đang chạy tự động các bước…',
    autoRunDone: 'Đã chạy xong kế hoạch tự động',
    autoRunNeedImage: 'Cần chọn ít nhất 1 ảnh sản phẩm.',
    studioNeedUpload: 'Vui lòng tải ảnh sản phẩm/mẫu lên trước khi tạo.',
    studioBannerSavedCreateNext:
      'Đã lưu **Banner {n}**. Chọn tỷ lệ, ảnh ghép và nội dung chữ bên dưới để tạo banner tiếp, hoặc bấm «Hoàn tất quy trình».',
    studioBannerNeedRatio: 'Vui lòng chọn ít nhất 1 tỷ lệ banner (tối đa 4 mỗi lần tạo).',
    studioBannerNeedCopy: 'Vui lòng nhập nội dung chữ hiển thị trên banner.',
    studioBannerLogoNeedFile: 'Vui lòng chọn file ảnh logo.',
    studioBannerLogoWrongStep: 'Chỉ tải logo khi đang ở bước Thiết kế banner.',
    studioBannerOptimizeAi: 'Tối ưu AI',
    studioBannerOptimizeEmpty: 'Nhập sơ ý nội dung & bố cục banner trước khi tối ưu.',
    studioBannerOptimizeDone: 'Đã tối ưu bằng AI',
    studioBannerOptimizeDoneDesc: 'Bạn có thể chỉnh thêm hoặc bấm lại nếu chưa ưng ý.',
    studioBannerOptimizeFailed: 'Không tối ưu được nội dung banner. Thử lại sau.',
    studioBannerOptimizeNoDeepSeek:
      'Chưa cấu hình the AI key trên server — không thể tối ưu copy banner.',
    studioBannerPromptBuildFailed: 'Không tạo được prompt ảnh banner. Thử lại sau.',
    studioBannerBatchMax: 'Mỗi lần tạo tối đa 4 tỷ lệ banner.',
    studioBannerBatchSelected: 'Đã chọn {n} tỷ lệ → tạo {n} banner một lúc.',
    studioBannerBatchGenerated: 'Đã tạo {n} banner — xem tất cả bên dưới, bấm Tiếp khi xong.',
    studioBannerBatchProgress: 'Đang duyệt banner {index}/{total} — bấm Tiếp tục để xem banner tiếp theo.',
    studioBannerNext: 'Tiếp',
    studioBannerBatchApproveNext: 'Đã lưu banner. Xem banner {index}/{total} trong lô — duyệt hoặc tạo lại.',
    studioGenerateBanner: 'Tạo banner',
    studioGenerateMenu: 'Tạo menu',
    studioGenerateLanding: 'Tạo ảnh phân đoạn',
    studioMenuNeedFormat: 'Vui lòng chọn kiểu menu (tỷ lệ in hoặc màn hình).',
    studioMenuNeedDishes: 'Vui lòng nhập ít nhất một món (tên món và giá VND).',
    studioMenuPromptBuildFailed: 'Không tạo được prompt thiết kế menu. Thử lại sau.',
    studioMenuLogoNeedFile: 'Vui lòng chọn file ảnh logo.',
    studioMenuLogoWrongStep: 'Chỉ tải logo khi đang ở bước Thiết kế menu.',
    studioLandingNeedCopy: 'Nhập mô tả phân đoạn trước khi tạo ảnh.',
    studioLandingNeedLogo: 'Tải hoặc tạo logo trước — ảnh Hero desktop (phân đoạn đầu) cần ghép logo vào header.',
    studioLandingCopySaved:
      'Đã lưu mô tả {screen}. Bấm «Tạo ảnh phân đoạn» để AI vẽ mockup.',
    studioLandingLogoNeedFile: 'Vui lòng chọn file ảnh logo.',
    studioLandingLogoWrongStep: 'Logo landing chỉ dùng sau khi hoàn tất brief thương hiệu.',
    studioLandingLogoNeedBrief: 'Nhập prompt logo (wordmark, icon, màu…) hoặc hoàn tất tên thương hiệu ở brief trước.',
    studioLandingLogoGenerated: 'Đã tạo logo — ghép vào header preview landing.',
    studioLogoStripBg: 'Xóa nền (PNG trong suốt, +1.5 credits)',
    studioUploadBtn: 'Tải ảnh lên',
    studioImagesUploaded: 'Đã tải {n} ảnh. Mô tả yêu cầu cho bước tiếp theo.',
    studioMusicCredit: 'Nhạc: {n} credits',
    studioContinue: 'Tiếp tục',
    studioNoPreview: 'Không có nội dung để duyệt.',
    studioNoPrompt: 'Không có prompt để tạo lại.',
    studioMinChars: 'Nhập ít nhất 2 ký tự.',
    studioViewLarge: 'Xem to',
    studioDownload: 'Tải xuống',
    studioDownloadPng: 'PNG (chất lượng cao)',
    studioDownloadJpeg: 'JPG (chất lượng cao)',
    studioDownloadFailed: 'Không tải được ảnh',
    studioDownloadFailedHint: 'Đã mở ảnh trong tab mới — giữ ảnh để lưu.',
    studioCropImage: 'Cắt / sửa',
    studioCropSizeDisplay: 'Ảnh đã sửa: {size}',
    studioCropTargetDisplay: 'Kích thước mặt hộp: {size}',
    studioCropTitle: 'Chỉnh sửa ảnh mặt in',
    studioCropSave: 'Áp dụng',
    studioCropDone: 'Xong',
    studioCropCancel: 'Hủy',
    studioCropZoom: 'Thu phóng',
    studioCropTargetSize: 'Mặt hộp (mục tiêu): {size}',
    studioCropResultSize: 'Vùng in sau cắt: {size}',
    studioCropDragHint: 'Kéo khung đỏ để di chuyển — kéo góc để phóng to/thu nhỏ.',
    studioCropRatioLocked: 'Tỷ lệ khung cắt luôn khớp mặt in: {size}',
    studioCropFillEdgeColor: 'Lấp màu nền',
    studioCropFillEdgeColorOff: 'Vùng trống trắng',
    studioCropOutpaintBackground: 'Vẽ nền AI',
    studioCropOutpaintBusy: 'Đang vẽ nền AI…',
    studioCropOutpaintNeedGaps: 'Kéo khung ra ngoài ảnh để mở rộng trước.',
    studioCropOutpaintDone: 'Đã vẽ nền AI cho vùng mở rộng — xem preview và bấm Lưu nếu ổn.',
    studioCropOutpaintCredit: '{n} credits',
    studioCropBlendSeams: 'Làm mượt vùng nối',
    studioCropBlendSeamsBusy: 'Đang làm mượt vùng nối…',
    studioCropEraser: 'Cục tẩy',
    studioCropAdjustFrame: 'Chỉnh khung cắt',
    studioCropFrameModeFree: 'Tùy ý',
    studioCropFrameModePrint: 'Chuẩn in hộp',
    studioCropDragHintFree: 'Kéo khung đỏ tùy ý — kéo góc để đổi rộng/cao độc lập, không khóa tỷ lệ.',
    studioCropRatioFree: 'Khung tùy ý — có thể lệch tỷ lệ mặt in trên hộp.',
    studioCropEraserSize: 'Cỡ tẩy',
    studioCropEraserUndo: 'Quay lại',
    studioCropEraserUndoHint: 'Ctrl+Z hoặc Quay lại để hoàn tác nét tẩy',
    studioCropMagicEraser: 'Xóa magic',
    studioCropMagicEraserBusy: 'Đang lấp vùng…',
    studioCropMagicEraserHint: 'Tô vùng cần xóa — tự lấp bằng màu xung quanh (như Photoshop)',
    studioCropMagicEraserModeBox: 'Chọn ô',
    studioCropMagicEraserModeBrush: 'Tô vùng',
    studioCropMagicEraserBoxHint: 'Kéo chuột vẽ khung chữ nhật — thả tay để xóa và lấp vùng trong khung.',
    studioEditAddText: 'Thêm chữ',
    studioEditAddImage: 'Chèn ảnh',
    studioEditAddSticker: 'Chèn nhãn dán',
    studioEditOverlayHint: 'Chạm/chọn lớp để kéo — kéo góc tím để phóng to/thu nhỏ nhãn dán hoặc ảnh chèn.',
    studioEditTextPlaceholder: 'Nội dung chữ',
    studioEditTextColor: 'Màu chữ',
    studioEditColorOk: 'OK',
    studioEditDeleteLayer: 'Xóa lớp',
    studioEditRevertOriginal: 'Quay lại ảnh gốc',
    studioEditReverted: 'Đã khôi phục ảnh gốc AI ({screen}).',
    studioCropApplied: 'Đã cập nhật ảnh sau khi cắt ({screen}).',
    studioCropSizeLine: 'Kích thước ảnh đã sửa: {size}',
    studioDiscoveryBlocked: 'Đang thu thập brief — chưa tạo ảnh ở bước này.',
    studioPresets: {
      mobile_shop: {
        title: 'App bán hàng',
        sample: 'Thiết kế app mobile bán thời trang nữ, tone pastel',
        steps: {
          home: 'Trang chủ',
          product_list: 'Danh sách SP',
          product_detail: 'Chi tiết SP',
          cart: 'Giỏ hàng',
          checkout: 'Thanh toán',
          profile: 'Tài khoản',
        },
      },
      product_listing: {
        title: 'Ảnh sản phẩm',
        sample: 'Ảnh sản phẩm túi xách đăng Shopee, nền trắng',
        uploadHint: 'Tải ảnh sản phẩm gốc',
        steps: { product_clean: 'Nền trắng', product_lifestyle: 'Lifestyle', promo_banner: 'Banner KM' },
      },
      wedding_invite: {
        title: 'Thiệp mời',
        sample: 'Thiệp cưới tone hồng pastel, phong cách tối giản',
        steps: { cover: 'Mặt trước', inside: 'Mặt trong', story: 'Story' },
      },
      packaging_kit: {
        title: 'Thiết kế hộp giấy',
        sample: 'Bao bì mỹ phẩm organic, hộp vuông, tem niêm phong',
        steps: { logo: 'Logo', body_strip: 'Đủ 6 mặt hộp', box_3d: 'Mockup 3D', dieline: 'Dieline PDF', label: 'Nhãn' },
      },
    },
  },
  referral: {
    pageTitle: 'Mời bạn bè – nhận thưởng credit',
    metaDescription:
      'Chia sẻ NanoAI với bạn bè. Khi có người đăng ký mới qua link của bạn, chỉ bạn nhận 2 credit giới thiệu.',
    headline: 'Giới thiệu NanoAI cho bạn bè',
    description:
      'Sao chép liên kết cá nhân của bạn. Khi có người đăng ký tài khoản mới và tham gia qua link đó (trong 30 ngày kể từ khi họ tạo tài khoản), bạn nhận 2 credit — mỗi người được mời chỉ tính một lần.',
    yourLinkLabel: 'Liên kết giới thiệu của bạn',
    copyButton: 'Sao chép liên kết',
    copied: 'Đã sao chép',
    howItWorksTitle: 'Cách hoạt động',
    step1: 'Gửi liên kết có mã giới thiệu của bạn cho bạn bè.',
    step2: 'Họ mở link và đăng ký / đăng nhập NanoAI trong vòng 30 ngày kể từ khi tạo tài khoản.',
    step3: 'Hệ thống cộng 2 credit cho bạn (người mời). Người được mời không nhận credit từ chương trình giới thiệu này.',
    bonusNote:
      'Chỉ tài khoản mới đủ điều kiện mới kích hoạt thưởng cho người mời; mỗi người được mời chỉ được tính một lần.',
    inviteVisualYou: 'Bạn (người mời)',
    inviteVisualFriend: 'Người được mời',
    inviteeNoReferralCredit: 'Không có thưởng credit giới thiệu',
    errorGeneric: 'Không thể áp dụng giới thiệu lúc này. Thử lại sau nhé.',
  },
  legal: LEGAL_PAGES_BY_LOCALE.vi,
  accountPlan: {
    pageTitle: 'Gói giáo trình',
    metaDescription:
      'Xem dùng thử 18 ngày, phí tháng và credit AI trong tính năng giáo trình & tạo bài.',
    headline: 'Gói giáo trình',
    billingPeriod: 'Kỳ phí tháng (lịch Việt Nam): {period}',
    trialSectionTitle: 'Dùng thử miễn phí',
    trialActiveLine:
      'Bạn đang trong thời gian dùng thử — chưa trừ phí tháng giáo trình.',
    trialTotalDaysNote: 'Thời lượng dùng thử: {days} ngày kể từ lần đầu mở tiết học.',
    trialNotStarted:
      'Chưa bắt đầu. {days} ngày dùng thử tính từ lần đầu bạn mở tiết học — không tính từ lúc tạo tài khoản.',
    trialDaysLeft: 'Còn lại khoảng {days} ngày.',
    trialEndsAtLine: 'Hết hạn dùng thử (dự kiến): {datetime}',
    trialNotActive:
      'Đã hết thời gian dùng thử kể từ lần đầu mở tiết học. Phí tháng giáo trình sẽ trừ bằng credit mỗi kỳ khi áp dụng.',
    statusTrialPending: 'Chưa mở tiết học — phí tháng chưa trừ.',
    servicesSectionTitle: 'Phí tháng giáo trình (credit)',
    productCurriculum: 'Giáo trình & tạo bài',
    statusViaTrial: 'Đang dùng thử — chưa trừ phí tháng.',
    statusAccessOn: 'Đang có quyền truy cập giáo trình.',
    statusPaidMonth: 'Đã trừ phí tháng cho kỳ {period}.',
    statusPendingPayment: 'Chưa trừ phí tháng — cần {credits} credit cho kỳ {period}.',
    noteSignupBonus: 'Khi đăng ký, tài khoản được tặng {credits} credit (dùng trong giáo trình).',
    noteAiCredits:
      'Phí tháng chỉ mở quyền dùng giáo trình. Tạo nội dung bằng AI (slide, infographic, tạo bài…) vẫn trừ credit riêng theo lượt — lần đầu infographic/slide trong bài miễn phí, tạo lại mới trừ credit.',
    refresh: 'Làm mới',
    loading: 'Đang tải…',
    errorLoad: 'Không tải được thông tin gói. Thử làm mới trang.',
    errorConfig: 'Máy chủ chưa cấu hình đầy đủ. Thử lại sau.',
    monthlyCostLine: '{credits} credit / kỳ · ước tính ~{vnd}₫',
    backDashboard: 'Về bảng điều khiển',
    linkWallet: 'Mở ví để nạp credit',
  },
  push: {
    bannerTitle: 'Nhận thông báo trên điện thoại',
    bannerHint:
      'Bạn đang dùng NanoAI như ứng dụng (PWA). Bật thông báo để biết tin mới (nạp tiền, thưởng, xử lý báo cáo…) ngay cả khi không mở app.',
    enable: 'Bật thông báo',
    later: 'Để sau',
    enabledToast: 'Đã bật thông báo đẩy',
    bellEnableHint: 'Thông báo trong app khác thông báo hệ thống. Bật đẩy để nhận tin khi không mở NanoAI.',
    bellEnableButton: 'Bật thông báo đẩy',
    bellSubscribedShort: 'Đã bật thông báo đẩy trên thiết bị này',
    bellDeniedHint: 'Thông báo hệ thống đang tắt. Vào Cài đặt trình duyệt → NanoAI → Bật thông báo.',
    bellSyncHint: 'Trình duyệt đã cho phép thông báo nhưng máy chủ chưa lưu thiết bị. Nhấn để đồng bộ.',
  },
  supportChat: {
    pageTitle: 'Chat hỗ trợ',
    metaDescription:
      'Nhắn tin với đội ngũ NanoAI; đồng bộ với Facebook Messenger và Zalo OA khi đã tích hợp webhook.',
    brandBadge: 'NanoAI',
    headline: 'Hỗ trợ qua chat',
    subline:
      'Tin nhắn từ trang này vào cùng hộp thư chăm sóc khách hàng với Facebook và Zalo (nếu đã cấu hình trên máy chủ).',
    loginRequired: 'Đăng nhập để gửi tin nhắn tới đội ngũ hỗ trợ.',
    loginSupportingLine: 'Dùng tài khoản NanoAI của bạn; sau khi đăng nhập bạn soạn tin ngay tại đây.',
    loginLink: 'Đăng nhập',
    placeholder: 'Nhập nội dung…',
    send: 'Gửi',
    emptyThread: 'Chưa có tin nhắn. Gửi câu hỏi đầu tiên bên dưới.',
    loadError: 'Không tải được hội thoại.',
    sendError: 'Không gửi được tin nhắn.',
    pollNote: 'Phản hồi từ admin có thể hiện sau vài giây; bạn có thể tải lại trang.',
    sendKeyboardHint: 'Enter để gửi · Shift+Enter xuống dòng',
    messageProductCardOpenProduct: 'Xem sản phẩm',
    messageProductCardViewDetails: 'Xem chi tiết',
  },
  customerCareAdmin: {
    pageTitle: 'Chăm sóc khách hàng',
    pageDescription:
      'Chỉ hộp thư nền tảng NanoAI (support-chat và kênh Facebook/Zalo gắn nền tảng). Inbox từng shop: Bảng điều khiển → Nhắn tin. Khi bạn là khách của shop: Tin nhắn của tôi — không trộn vào đây.',
    inboxTitle: 'Hội thoại (nền tảng)',
    pickConversation: 'Chọn một hội thoại để xem tin nhắn.',
    replyPlaceholder: 'Soạn phản hồi…',
    send: 'Gửi',
    refresh: 'Làm mới',
    channelFacebook: 'Facebook',
    channelZalo: 'Zalo',
    channelInternal: 'NanoAI',
    channelWidget: 'Web (embed)',
    unknownUser: 'Khách',
    sendFailed: 'Gửi thất bại',
    noMessages: 'Chưa có tin nhắn.',
    sendKeyboardHint: 'Enter để gửi · Shift+Enter xuống dòng',
    messageProductCardOpenProduct: 'Xem sản phẩm',
    messageProductCardViewDetails: 'Xem chi tiết',
  },
  partnerMessaging: {
    pageTitle: 'Nhắn tin cho khách (đối tác)',
    pageDescription:
      'Một workspace cho shop của bạn: khách nhắn qua Facebook Page, Zalo OA, trang chat trên NanoAI hoặc API nhúng trên web — cùng một hộp thư.',
    cardTitle: 'Inbox khách (đối tác)',
    cardDescription: 'Facebook, Zalo, chat trên NanoAI và chat nhúng web — cùng một inbox.',
    createWorkspace: 'Tạo workspace nhắn tin',
    workspaceNameLabel: 'Tên shop / thương hiệu',
    workspaceLabel: 'Workspace',
    createButton: 'Tạo mới',
    saveOk: 'Đã lưu.',
    channelsSection: 'Thu tin Zalo & Facebook',
    channelsSectionDesc:
      'Kéo tin khách nhắn trên Zalo OA và Facebook Page vào hộp thư NanoAI để AI và nhân viên trả lời.',
    fbPageId: 'Facebook Page ID',
    fbPageToken: 'Page access token',
    fbVerifyToken: 'Verify token (webhook GET)',
    saveFacebook: 'Lưu Facebook',
    zaloSecret: 'Webhook secret (header)',
    zaloToken: 'OA access token',
    saveZalo: 'Lưu Zalo',
    embedSection: 'API chat ẩn danh trên web shop (tùy chọn)',
    embedHint:
      'Gọi API từ domain shop (CORS mở). Mỗi trình duyệt giữ UUID ổn định (localStorage) và gửi header X-Session-Id.',
    embedHeadersHelp:
      'Gửi header X-Embed-Key (khóa như trên) và X-Session-Id (UUID cố định trên trình duyệt khách).',
    embedAnonymousFootnote:
      'Luồng này không đăng nhập NanoAI: shop không biết danh tính thật và không đồng bộ với Google. Để khách dùng cùng đăng nhập như mở NanoAI trực tiếp (và có trang “Tin nhắn của tôi”), hãy gửi link chat NanoAI hoặc nhúng iframe ở mục trên.',
    inboxTitle: 'Hội thoại khách',
    inboxSearchPlaceholder: 'Tìm theo tên hoặc tin nhắn…',
    inboxNoSearchResults: 'Không có hội thoại khớp.',
    inboxSideInfoTab: 'Thông tin',
    inboxSideOrderTab: 'Tạo đơn',
    inboxSideNoNotes: 'Bạn chưa có ghi chú nào',
    inboxSideNotePlaceholder: 'Nhập ghi chú (Enter để gửi)',
    inboxSideOrderEmpty: 'Chưa có lịch sử đơn hàng',
    inboxSideCreateOrder: 'Tạo đơn',
    pickConversation: 'Chọn hội thoại.',
    replyPlaceholder: 'Soạn tin trả khách…',
    send: 'Gửi',
    refresh: 'Làm mới',
    channelFacebook: 'Facebook',
    channelZalo: 'Zalo',
    channelWidget: 'Web',
    unknownUser: 'Khách',
    noMessages: 'Chưa có tin.',
    inboxShopDrafting: 'Cửa hàng đang soạn tin',
    replyKeyboardHint: 'Enter gửi · Shift+Enter xuống dòng · Ctrl+V dán ảnh hoặc link ảnh',
    messageProductCardOpenProduct: 'Xem sản phẩm',
    messageProductCardViewDetails: 'Xem chi tiết',
    partnerAttachPhoto: 'Ảnh từ máy',
    partnerTakePhoto: 'Chụp ảnh',
    partnerRemoveAttachmentAria: 'Bỏ ảnh đính kèm',
    partnerCaptionHint: 'Có thể thêm chú thích dưới đây trước khi gửi.',
    partnerUploading: 'Đang tải ảnh…',
    partnerImageTooLarge: 'Ảnh quá lớn (tối đa ~3 MB).',
    partnerImageInvalidType: 'Định dạng ảnh không được hỗ trợ.',
    nanoaiHostedSection: 'Chat trên NanoAI — cùng đăng nhập như dùng NanoAI trực tiếp (khuyến nghị)',
    nanoaiHostedHint:
      'Khách bắt buộc đăng nhập Google trên NanoAI giống khi dùng nền tảng trực tiếp: một tài khoản, đồng bộ tin nhắn giữa thiết bị, xem danh sách shop tại /messaging/my-chats. Shop vẫn nhận hội thoại trong inbox như hiện tại.',
    nanoaiHostedUrlLabel: 'Liên kết chat',
    nanoaiHostedIframeTitle: 'Nhúng lên web shop (iframe)',
    nanoaiHostedIframeTitleAttr: 'Chat NanoAI',
    nanoaiHostedIframeHelp:
      'Dán vào HTML trang của bạn. Khách chat và đăng nhập trong khung NanoAI (cookie first-party), không phụ thuộc API embed ẩn danh.',
    copyHostedChatLinkButton: 'Sao chép liên kết chat',
    hostedChatLinkCopiedToast: 'Đã sao chép liên kết chat.',
    copyIframeSnippetButton: 'Sao chép mã iframe',
    iframeSnippetCopiedToast: 'Đã sao chép mã nhúng.',
    integrationSectionTitle: 'Thẻ theo dõi & mã nhúng',
    integrationSectionHint:
      'Thiết kế khu vực để dán Google tag, Facebook Pixel và mã nhúng chat. Bạn có thể sao chép nhanh mã nhúng NanoAI bên dưới.',
    googleTagLabel: 'Google tag (GA4 / GTM)',
    googleTagPlaceholder: 'Ví dụ: G-XXXXXXXXXX hoặc GTM-XXXXXXX',
    facebookPixelLabel: 'Facebook Pixel / Meta Pixel',
    facebookPixelPlaceholder: 'Ví dụ: 123456789012345',
    shopFacebookPixelHint:
      'Chỉ nhập Pixel ID (số). Dùng chung cho chuyển đổi và tiếp thị động trên web shop. Dán snippet Meta cũng được — hệ thống tự lấy số.',
    shopFacebookCapiHint:
      'Events Manager → Cài đặt → Conversions API. Token chỉ dùng trên máy chủ, không gắn vào HTML. Ô trống giữ token đã lưu.',
    shopFacebookPixelInvalidToast: 'Pixel ID không hợp lệ. Nhập số Pixel (ít nhất 10 chữ số) hoặc dán snippet Meta.',
    metaConsultTrackingSection: 'Meta Pixel & Conversions API (tư vấn sản phẩm)',
    metaConsultTrackingHint:
      'Khi khách mở link tư vấn từng sản phẩm (trang /tu-van/… hoặc chat có ?ctx_inventory=), hệ thống gửi ViewContent trùng tham số trên Pixel và máy chủ (dedupe bằng event_id).',
    metaConsultCapiTokenLabel: 'Access token Conversions API (máy chủ)',
    metaConsultCapiTokenPlaceholder: 'Dán token từ Meta Events Manager',
    metaConsultCapiConfiguredBadge: 'Đã lưu token',
    metaConsultCapiSavedHint:
      'Sau khi lưu, ô này cố ý để trống — không hiển thị lại token vì bảo mật; token vẫn nằm trên máy chủ. Chỉ dán token mới khi muốn thay; để trống nếu chỉ đổi Pixel ID.',
    metaConsultSaveButton: 'Lưu Pixel & CAPI',
    shopGa4MeasurementLabel: 'Mã Google Analytics 4 (GA4)',
    shopGa4MeasurementHint:
      'Nhập mã G-… để đo lượt trên trang tư vấn/shop của bạn. Trong GA4 mở Báo cáo → Thời gian thực (Realtime) để xem có bao nhiêu người đang xem.',
    shopGa4MeasurementPlaceholder: 'Ví dụ: G-XXXXXXXXXX',
    shopGa4InvalidIdToast: 'Mã GA4 không hợp lệ. Định dạng: G-XXXXXXXXXX',
    shopGa4SaveButton: 'Lưu mã GA4',
    shopGoogleAdsIdLabel: 'Mã Google Ads (AW-...)',
    shopGoogleAdsIdHint:
      'Thẻ chuyển đổi / tiếp thị lại động trên website shop — gửi view_item, add_to_cart, purchase.',
    shopGoogleAdsIdPlaceholder: 'Ví dụ: AW-123456789',
    shopGoogleAdsInvalidIdToast: 'Mã Google Ads không hợp lệ. Định dạng: AW-XXXXXXXXX',
    shopGoogleAdsSaveButton: 'Lưu mã Google Ads',
    shopGcrMerchantIdLabel: 'Mã Google Customer Reviews (Merchant ID)',
    shopGcrMerchantIdHint:
      'Mã số Merchant Center — hiện hộp thoại đánh giá Google sau khi khách đặt hàng (COD) hoặc sau khi đặt cọc thành công.',
    shopGcrMerchantIdPlaceholder: 'Ví dụ: 123456789',
    shopGcrInvalidIdToast: 'Merchant ID không hợp lệ. Chỉ nhập số nguyên dương.',
    shopGcrSaveButton: 'Lưu Google Customer Reviews',
    shopTiktokPixelLabel: 'TikTok Pixel',
    shopTiktokPixelHint: 'Pixel TikTok Ads — PageView, ViewContent, AddToCart, CompletePayment trên shop.',
    shopTiktokPixelPlaceholder: 'Ví dụ: CXXXXXXXXXXXXXXXXX',
    shopTiktokPixelInvalidIdToast: 'TikTok Pixel ID không hợp lệ.',
    shopTiktokPixelSaveButton: 'Lưu TikTok Pixel',
    shopGtmContainerLabel: 'GTM Container ID',
    shopGtmContainerHint: 'Nhập ID container Google Tag Manager (GTM-XXXXXXX) — hệ thống tự sinh script chèn vào trang shop.',
    shopGtmContainerPlaceholder: 'GTM-XXXXXXX',
    shopGtmContainerInvalidIdToast: 'GTM Container ID không hợp lệ (phải dạng GTM-XXXXXXX).',
    shopGtmContainerSaveButton: 'Lưu GTM Container',
    shopAdsConversionLabelsTitle: 'Nhãn chuyển đổi Google Ads (AW-/label)',
    shopAdsConversionLabelsHint:
      'Dán send_to từng bước như 188: xem sản phẩm, thêm giỏ, giỏ hàng, trang cọc, mua. Để trống nếu chưa có nhãn.',
    shopAdsConversionPdpLabel: 'Xem sản phẩm (PDP)',
    shopAdsConversionAddToCartLabel: 'Thêm giỏ',
    shopAdsConversionBeginCheckoutLabel: 'Bắt đầu thanh toán (giỏ)',
    shopAdsConversionDepositPageLabel: 'Trang đặt cọc',
    shopAdsConversionPurchaseLabel: 'Mua hàng',
    shopAdsConversionPlaceholder: 'AW-123456789/AbCdEfGh',
    shopAdsConversionInvalidToast: 'Nhãn chuyển đổi không hợp lệ. Định dạng: AW-123456789/label',
    shopAdsConversionSaveButton: 'Lưu nhãn Ads',
    shopVerifyTagsTitle: 'Thẻ xác minh tên miền',
    shopVerifyTagsHint: 'Dán chuỗi content, hoặc dán cả thẻ meta Google/Facebook — hệ thống tự lấy content và gắn thẻ.',
    shopSearchConsoleVerifyLabel: 'Google Search Console',
    shopMerchantCenterVerifyLabel: 'Google Merchant Center',
    shopFacebookDomainVerifyLabel: 'Facebook domain verification',
    shopVerifyPlaceholder: 'Chuỗi xác minh',
    shopVerifyInvalidToast: 'Chuỗi xác minh không hợp lệ (chỉ chữ, số, gạch).',
    shopSitemapTitle: 'Sơ đồ trang web (Sitemap XML) cho Google Search Console',
    shopSitemapHint:
      'Sitemap tự động cập nhật danh mục, trang tĩnh và toàn bộ sản phẩm đang bán. Nộp link này vào Google Search Console để Google lập chỉ mục nhanh.',
    shopSitemapIndexUrlLabel: 'URL sơ đồ trang web chính (Sitemap Index)',
    shopSitemapPathToSubmitLabel: 'Đường dẫn nộp vào ô Search Console',
    shopSitemapCopyFullUrl: 'Sao chép toàn bộ URL',
    shopSitemapCopyPath: 'Sao chép sitemap.xml',
    shopSitemapOpenGsc: 'Mở Google Search Console Sitemaps',
    shopSitemapViewXml: 'Xem tệp XML',
    shopSitemapCopiedToast: 'Đã sao chép vào bộ nhớ tạm',
    shopSitemapDraftWarning: 'Website của shop đang ở trạng thái Bản nháp. Hãy xuất bản website để Google có thể truy cập sitemap.xml.',
    shopSitemapReadyBadge: 'Sẵn sàng nộp',
    shopSitemapDraftBadge: 'Bản nháp',
    shopSitemapSubfilesLabel: 'Các sơ đồ trang thành phần tự động:',
    shopSitemapPagesLabel: 'Trang tĩnh & Danh mục sản phẩm',
    shopSitemapProductsLabel: 'Danh sách sản phẩm (tự động phân trang 5.000 sản phẩm/tệp)',
    shopSitemapInstructionsTitle: 'Hướng dẫn nộp lên Google Search Console:',
    shopSitemapStep1: 'Bấm nút "Mở Google Search Console Sitemaps" ở trên hoặc truy cập Search Console của tên miền shop.',
    shopSitemapStep2: 'Tại mục "Thêm sơ đồ trang web mới", dán "sitemap.xml" vào ô nhập liệu.',
    shopSitemapStep3: 'Bấm "Gửi" (Submit). Google sẽ tự động đọc sơ đồ trang chính và lập chỉ mục các trang thành phần.',
    shopCustomHtmlTitle: 'HTML tùy chỉnh',
    shopCustomHtmlHint:
      'Tối đa script/meta/link/noscript từ Google / Meta / TikTok. Sửa nhanh không nhúng mã này. Script ads chờ khách đồng ý cookie.',
    shopCustomHtmlHeadLabel: 'Head',
    shopCustomHtmlBodyOpenLabel: 'Đầu body',
    shopCustomHtmlBodyCloseLabel: 'Cuối body',
    shopTrackingExtrasSaveButton: 'Lưu thẻ Ads / xác minh / HTML',
    shopChatWidgetsTitle: 'Zalo và chat Facebook',
    shopChatWidgetsHint:
      'Chọn nút Zalo trên trang mở số cá nhân hay Official Account. Nút nổi góc màn hình bật tắt riêng. Số cá nhân vẫn dùng cho nút nhắn trên trang.',
    shopZaloOpenLabel: 'Bấm nút Zalo thì mở',
    shopZaloOpenPersonal: 'Zalo cá nhân — số hoặc link ở dưới',
    shopZaloOpenOa: 'Zalo Official Account — widget OA',
    shopZaloOpenPersonalHint: 'Nút nhắn trên trang mở số cá nhân, kể cả chỗ giải thích đặt cọc. Widget OA tắt.',
    shopZaloOpenOaHint: 'Nút Zalo mở Official Account. Số cá nhân không được mở khi khách bấm.',
    shopZaloFloatLabel: 'Nút Zalo nổi trên web',
    shopZaloFloatHint:
      'Bật thì hiện nút «Nhắn Zalo» góc màn hình. Tắt thì ẩn nút nổi. Số Zalo cá nhân vẫn giữ cho nút nhắn trên trang.',
    shopFacebookChatPageLabel: 'Facebook — Chat plugin (Page ID)',
    shopFacebookChatPageHint: 'Chỉ nhập Page ID (số). Không dán script.',
    shopFacebookChatPagePlaceholder: 'Ví dụ: 123456789012345',
    shopZaloOaLabel: 'Zalo — Chat / Widget Official Account',
    shopZaloOaHint: 'Chỉ nhập OA ID (chuỗi số). Không dán script.',
    shopZaloOaPlaceholder: 'OA ID',
    shopZaloPersonalLabel: 'Zalo cá nhân — nút nhắn shop',
    shopZaloPersonalHint:
      'Số điện thoại hoặc link https://zalo.me/…. Nút liên hệ dùng số này khi ô link Zalo ở mục liên hệ đang trống.',
    shopZaloPersonalPlaceholder: '0968659836 hoặc https://zalo.me/0968659836',
    shopZaloCustomHtmlLabel: 'Zalo — mã khác (ZNS,…)',
    shopZaloCustomHtmlHint: 'HTML đã lọc (script Zalo / thẻ cho phép). Không dán script lạ.',
    shopChatWidgetsInvalidToast: 'Nhập Page ID, OA ID, số Zalo hoặc HTML Zalo hợp lệ.',
    shopTiktokEventsTokenLabel: 'TikTok Events API token',
    shopTiktokEventsTokenHint: 'Chỉ lưu — chưa gửi server (giống 188). Pixel TikTok phía trên vẫn bắn trên web.',
    shopTiktokEventsTokenPlaceholder: 'Dán token Events API',
    shopTiktokEventsTokenConfiguredBadge: 'Đã lưu token',
    shopTiktokEventsTokenSavedHint: 'Ô trống = giữ token đã lưu. Dán token mới khi muốn đổi.',
    shopDefaultCurrencyLabel: "Tiền tệ cửa hàng",
    shopDefaultCurrencyHint: "Dùng cho hiển thị và sự kiện theo dõi (GA4/Meta/TikTok). Không quy đổi tỷ giá.",
    shopDefaultCurrencySaveButton: "Lưu tiền tệ",
    shopDefaultCurrencyInvalidToast: "Mã tiền tệ không hợp lệ.",
    shopContactChannelsTitle: "Liên hệ công khai (shop)",
    shopContactChannelsHint: "Hiện nút gọi/Zalo/Messenger/Instagram trên trang shop. Không dùng token webhook.",
    shopContactPhoneLabel: "Số điện thoại",
    shopContactZaloLabel: "Link Zalo (zalo.me/...)",
    shopContactMessengerLabel: "Link Messenger (m.me/...)",
    shopContactInstagramLabel: "Link Instagram",
    shopContactChannelsSaveButton: "Lưu liên hệ công khai",
    shopShippingCarrierLabel: "Đơn vị vận chuyển (nhãn)",
    shopShippingCarrierHint: "Chỉ hiển thị cho khách — không kết nối API GHN/GHTK.",
    shopShippingCarrierPlaceholder: "Ví dụ: GHN, GHTK, Viettel Post",
    messagingSettingsWebhookCardTitle: "Webhook outbound & API key",
    messagingSettingsWebhookCardBody: "Cấu hình URL nhận sự kiện (lead/order/payment), signing secret và khoá API tại trang Tích hợp API.",
    messagingSettingsWebhookOpenButton: "Mở cấu hình Webhook / API",
    customDomainRefreshStatusButton: "Làm mới trạng thái DNS/SSL",
    customDomainStatusHintPending: "Chưa xác minh DNS — thêm CNAME rồi bấm xác minh hoặc làm mới.",
    customDomainStatusHintDnsOk: "DNS đúng — hệ thống đang chờ cấp chứng chỉ SSL.",
    customDomainStatusHintSslActive: "Domain đã sẵn sàng với HTTPS.",
    customDomainStatusHintError: "Xác minh thất bại — kiểm tra CNAME và thử làm mới lại.",
    customDomainLastErrorTitle: "Chi tiết lỗi gần nhất",
    facebookCatalogFeedTitle: 'Facebook — danh mục sản phẩm (CSV)',
    facebookCatalogFeedHint:
      'Dán URL này vào Commerce Manager khi chọn «URL hoặc Google Trang tính». CSV gồm sản phẩm đang bật; cột link là trang sản phẩm web shop đã đăng. Đủ trường: giá/sale, ảnh, danh mục Google, màu, size, chất liệu, giới tính, video, nhãn tuỳ chỉnh. key = khóa nhúng (giữ bí mật).',
    facebookCatalogFeedCopyButton: 'Sao chép URL feed',
    facebookCatalogFeedCopiedToast: 'Đã sao chép URL feed danh mục.',
    googleMerchantCatalogFeedTitle: 'Google Merchant Center — feed sản phẩm (TSV)',
    googleMerchantCatalogFeedHint:
      'Dán URL này vào Merchant Center: Sản phẩm → Nguồn dữ liệu → Lấy theo lịch. TSV đủ cột như catalog 188 (id, giá/sale, ảnh, danh mục, màu, size, MPN, video…). id khớp remarketing với Meta/TikTok. key = khóa nhúng (giữ bí mật).',
    googleMerchantCatalogFeedCopyButton: 'Sao chép URL feed',
    googleMerchantCatalogFeedCopiedToast: 'Đã sao chép URL feed Google Merchant Center.',
    tiktokCatalogFeedTitle: 'TikTok — danh mục sản phẩm (CSV)',
    tiktokCatalogFeedHint:
      'Dán URL này vào TikTok Ads Manager: Tài sản → Catalog → Nguồn dữ liệu → Feed theo lịch. CSV đủ trường (sku_id, giá/sale, danh mục, màu, size, video…). sku_id khớp id Meta/Google. key = khóa nhúng (giữ bí mật).',
    tiktokCatalogFeedCopyButton: 'Sao chép URL feed',
    tiktokCatalogFeedCopiedToast: 'Đã sao chép URL feed danh mục TikTok.',
    catalogFeedsPageHint:
      'Ba URL dưới đây là nguồn cấp dữ liệu catalog (scheduled fetch) cho Facebook, Google Merchant Center và TikTok. Cùng kho sản phẩm, đủ trường: tiêu đề, mô tả, giá, giá sale, ảnh, danh mục, màu, size, chất liệu, giới tính, tồn kho, video và nhãn tuỳ chỉnh. Cột link là trang sản phẩm web shop đã đăng.',
    nanoaiEmbedCodeLabel: 'Mã nhúng chat NanoAI',
    facebookChatEmbedCodeLabel: 'Mã nhúng chat Facebook',
    zaloChatEmbedCodeLabel: 'Mã nhúng chat Zalo',
    embedCodePlaceholder: 'Dán đoạn script/iframe hoặc mã plugin vào đây…',
    copyNanoaiEmbedButton: 'Sao chép mã chat NanoAI',
    copyFacebookChatEmbedButton: 'Sao chép mã Facebook chat',
    copyZaloChatEmbedButton: 'Sao chép mã Zalo chat',
    addAnotherWorkspace: 'Tạo thêm workspace',
    cancelAddWorkspace: 'Hủy',
    deleteWorkspaceButton: 'Xóa workspace',
    deleteWorkspaceConfirm:
      'Canh bao: xoa workspace nay se xoa vinh vien va KHONG THE KHOI PHUC. Hay go "XOA" de xac nhan.',
    deleteWorkspaceSuccess: 'Đã xóa workspace.',
    deleteWorkspaceOtpIntro:
      'Workspace sẽ được lên lịch xóa sau 7 ngày. Trong thời gian chờ shop không nhận tin khách. Chúng tôi gửi mã OTP tới email đăng nhập của bạn.',
    deleteWorkspaceOtpSend: 'Gửi mã OTP',
    deleteWorkspaceOtpLabel: 'Mã OTP (6 số)',
    deleteWorkspaceOtpConfirm: 'Xác nhận lên lịch xóa',
    deleteWorkspaceScheduledBanner:
      'Đang chờ xóa workspace — không nhận tin từ khách. Bạn có thể hủy trong Cài đặt nhắn tin trước khi hết hạn.',
    deleteWorkspaceCancelSchedule: 'Hủy lịch xóa',
    deleteWorkspaceOtpSentToast: 'Đã gửi mã OTP tới email của bạn.',
    deleteWorkspaceScheduleCancelled: 'Đã hủy lịch xóa workspace.',
    teamStaffSectionTitle: 'Nhân viên workspace',
    teamStaffSectionHint:
      'Mời bằng Gmail/email. Chưa có tài khoản NanoAI thì hệ thống tạo khi họ đăng nhập Google trên web shop. Email kèm link quản trị. Mỗi ô là một mục con trên sidebar quản trị, không cấp cả nhóm. Chỉ nên cho quyền nhạy cảm khi tin tưởng hoàn toàn.',
    badgeStaffWorkspace: 'được mời',
    teamInviteEmailLabel: 'Email đăng nhập',
    teamInviteEmailPlaceholder: 'email@vidu.com',
    teamInviteButton: 'Mời',
    teamStaffListTitle: 'Danh sách nhân viên',
    teamRemoveMember: 'Gỡ',
    teamSavePermissions: 'Lưu quyền',
    teamInviteErrorNotFound:
      'Không tìm thấy tài khoản với email này — người được mời cần đăng ký NanoAI và xác nhận email.',
    teamInviteErrorBadEmail: 'Email không hợp lệ.',
    teamInviteErrorOwner: 'Không thể mời chủ workspace hoặc chủ của shop này.',
    teamInviteOk: 'Đã mời nhân viên. Email kèm link quản trị shop đã được gửi.',
    teamInviteOkEmailFailed:
      'Đã thêm nhân viên. Không gửi được email — kiểm tra SMTP hoặc bấm Mời lại để gửi link quản trị.',
    teamInviteMailSubject: '{shop} — lời mời quản trị shop',
    teamInviteMailTitle: 'Bạn được mời quản trị {shop}',
    teamInviteMailBody:
      '{inviter} đã mời bạn làm quản trị viên shop {shop}. Bấm nút bên dưới để vào trang quản trị shop.',
    teamInviteMailCta: 'Vào trang quản trị shop',
    teamInviteMailNeedLogin:
      'Đăng nhập bằng đúng email được mời rồi mở liên kết. Nếu chưa có tài khoản, hãy đăng ký bằng email này.',
    teamInviteMailOrLink: 'Hoặc mở liên kết:',
    teamInviteMailIgnore: 'Nếu bạn không nhận lời mời này, hãy bỏ qua email.',
    teamStaffRestrictedNote:
      'Đang vào vai trò nhân viên: chỉ chủ workspace mới xem/sửa thanh toán, API nhúng, xóa workspace và các mục nhạy cảm khác.',
    teamPermInbox: 'Hộp thư khách',
    teamPermOrders: 'Đơn hàng',
    teamPermInventory: 'Kho sản phẩm',
    teamPermAiSettings: 'Cài đặt AI',
    teamPermWorkspaceBranding: 'Thương hiệu & logo',
    teamPermWorkspacePayment: 'Thanh toán trong chat',
    teamPermIntegrationsChannels: 'Thu tin Zalo / Facebook',
    teamPermIntegrationsAnalytics: 'Meta Pixel / GA4 / Catalog',
    teamPermUsageReports: 'Báo cáo sử dụng',
    teamPermMarketingCampaigns: 'Campaign marketing',
    teamPermWebsite: 'Website & landing shop',
    integrationsAnalyticsOwnerOnly: 'Chỉ chủ workspace mới có thể lưu Pixel, CAPI và GA4.',
    teamRemoveMemberConfirm: 'Gỡ nhân viên này khỏi workspace?',
    fbLinkedLine: 'Facebook Page đã liên kết: {pageId}',
    fbLoginWithFacebook: 'Đăng nhập bằng Facebook',
    fbLoginHint: 'Đăng nhập Facebook, rồi chọn Page để nhận tin và trả lời ngay trên Messenger.',
    fbPickPagesTitle: 'Chọn Facebook Page',
    fbPickPagesDesc: 'Chọn một hoặc nhiều Page. Tin nhắn vào hộp thư shop và câu trả lời gửi lại Messenger.',
    fbPickPagesSearch: 'Tìm Page',
    fbPickPagesSelectAll: 'Chọn tất cả',
    fbPickPagesConnect: 'Kết nối',
    fbPickPagesConnecting: 'Đang kết nối…',
    fbPickPagesEmpty: 'Tài khoản Facebook này chưa quản trị Page nào.',
    fbPickPagesLater: 'Để sau',
    fbConnectedHeading: 'Page đã kết nối',
    fbUnlinkPage: 'Gỡ',
    fbManualTokenToggle: 'Nhập Page token thủ công',
    fbConnectPartial: 'Đã kết nối {ok} Page. {fail} Page không lưu được.',
    zaloLinkedLine: 'Zalo OA đã cấu hình webhook & token.',
    credentialsKeepHint:
      'Để trống ô token hoặc secret nếu không đổi — hệ thống giữ giá trị đã lưu.',
    setupColumnTitle: 'Kết nối & trợ lý AI',
    chatColumnTitle: 'Hội thoại khách',
    messagingSettingsLink: 'Quản trị',
    marketingCampaignsLink: 'Remarketing chat',
    notificationsLink: 'Thông báo khách web',
    emailManagementLink: 'Quản lý gửi email',
    messagingWebsiteLink: 'Tạo web & landing',
    messagingOrdersLink: 'Đơn hàng',
    messagingProfitLink: 'Chi phí lợi nhuận',
    messagingShipQueueLink: 'Quản lý đơn đặt và gửi',
    messagingAnalyticsLink: 'Doanh thu',
    messagingSettingsPageTitle: 'Quản trị shop',
    settingsHeaderShopSelect: 'Chọn shop',
    messagingInboxDescription:
      'Danh sách khách bên trái; khi mở một hội thoại, ô soạn tin cố định dưới cùng màn hình.',
    noWorkspaceInboxCta: 'Bạn chưa có workspace nhắn tin. Vào Quản trị để tạo shop và kết nối Facebook / Zalo / chat.',
    goToInbox: 'Về hộp thư',
    inboxMobileBackAria: 'Danh sách hội thoại',
    apiIntegrationGuideLink: 'Hướng dẫn tích hợp API (khóa & endpoint)',
    apiIntegrationGuideShort: 'Dành cho dev tích hợp web shop: nhúng chat, tìm ảnh sản phẩm, API thử đồ B2B.',
    partnerSiteLoginGuideLink: 'Đăng nhập tự động — khách đã login web shop',
    partnerSiteLoginGuideShort:
      'Ký token trên server shop, truyền vào widget — inbox hiển thị đúng tên khách (không còn Guest).',
    messagingSettingsApiHubCardTitle: 'Nhúng chat & API',
    messagingSettingsApiHubCardBody:
      'URL hosted, mã iframe, endpoint embed, khóa X-Embed-Key / Bearer và tài liệu cho developer đã chuyển sang trang «Tích hợp API» — không còn hiển thị trên trang cài đặt này.',
    customerCareShopSetupGuideTitle: 'Hướng dẫn tạo shop chăm sóc khách hàng',
    customerCareShopSetupGuideBody:
      'Bước 1 — Vào Bảng điều khiển → Nhắn tin → Quản trị (trang này).\n\nBước 2 — Ở mục «Tạo workspace nhắn tin», nhập tên hiển thị, tên thương hiệu, chọn ngành; có thể dán URL logo hoặc tải ảnh lên.\n\nBước 3 — Nhấn «Tạo mới». Đây là workspace của shop: mọi tin từ Facebook Page, Zalo OA, chat trên NanoAI và chat nhúng trên web shop đều vào cùng một inbox.\n\nBước 4 — Sau đó kết nối kênh (Facebook/Zalo), sao chép liên kết chat hoặc mã nhúng iframe, và tùy chọn bật trợ lý AI cùng kho hàng ngay trên trang quản trị này.',
    settingsSidebarTitle: 'Danh mục quản trị',
    settingsCloseSidebar: 'Đóng menu quản trị',
    settingsNavOperationsTitle: 'Vận hành',
    settingsNavOperationsDesc: 'Đơn hàng, thông báo khách và chiến dịch marketing.',
    settingsNavWebsiteTitle: 'Quản trị website',
    settingsNavShopTitle: 'Cửa hàng',
    settingsNavSalesTitle: 'Bán hàng',
    settingsNavWorkspace: 'Shop & nhân viên',
    settingsNavGoLive: 'Checklist mở bán',
    settingsNavGoLiveDesc: 'Các mục bắt buộc trước khi nhận đơn trên web shop.',
    settingsNavIsolation: 'Tách bạch shop',
    settingsNavIsolationDesc: 'Khi cài shop mới: tên miền, pháp lý, quảng cáo và ảnh không trùng workspace khác.',
    settingsDataRoleLegendTitle: 'Màu trường thông tin',
    settingsDataRoleLegendInternal: 'Đen — thông tin dùng nội bộ trên nền tảng.',
    settingsDataRoleLegendIssued: 'Xanh dương — khóa / dữ liệu nền tảng cấp sang hệ thống khác (dán bên kia).',
    settingsDataRoleLegendInbound: 'Xanh lá — cần dữ liệu từ nền tảng khác điền vào đây để hoạt động.',
    settingsDataRoleBadgeInternal: 'Nội bộ',
    settingsDataRoleBadgeIssued: 'Cấp ra',
    settingsDataRoleBadgeInbound: 'Nhận vào',
    settingsNavBrandDesc:
      'Tên hiển thị, ngành hàng, logo chat, favicon và logo header / chân trang trên website.',
    settingsNavWebsiteEditor: 'Giao diện web shop',
    settingsNavConnectTitle: 'Kết nối',
    settingsNavCustomersTitle: 'Khách hàng',
    settingsNavAiGroupTitle: 'AI',
    settingsNavPaymentDesc: 'Tài khoản nhận tiền, đặt cọc và SePay cho đơn trên web/chat.',
    settingsOpenWebsiteButton: 'Xem web',
    settingsManageWebsiteButton: 'Chỉnh web',
    settingsCreateWebsiteButton: 'Tạo web',
    settingsNavPayment: 'Cài đặt thanh toán',
    paymentHighUnitPriceThresholdLabel: 'Mốc giá trị hàng (VND)',
    paymentHighUnitPriceMinPercentLabel: 'Cọc đơn từ mốc (%)',
    paymentHighUnitPriceDepositHint:
      'Đơn dưới mốc dùng % «Cọc đơn dưới mốc». Đơn từ mốc trở lên dùng đúng % «Cọc đơn từ mốc», kể cả khi từng sản phẩm dưới mức đó và chưa bật «Cần đặt cọc». Ba món 1 triệu vẫn là đơn 3 triệu. Hàng thanh lý kho không tính. Điền 0 ở mốc hoặc % từ mốc để tắt luật đơn lớn. Cọc tối thiểu không thấp hơn 100.000đ.',
    sepayHmacLabel: 'Secret Key HMAC-SHA256 (whsec_)',
    sepayHmacHint:
      'SePay → Webhooks của shop → Bảo mật → HMAC-SHA256 → bấm mắt, copy Secret Key (whsec_…). Không dùng merchant key spsk_. Để trống ô này nếu không đổi key đã lưu.',
    sepayHmacPlaceholder: 'whsec_…',
    sepayHmacConfiguredBadge: 'Đã lưu HMAC',
    sepayHmacSavedHint: 'Key hiện tại kết thúc bằng ****{last4}. Điền key mới bên dưới nếu muốn thay.',
    sepayHmacKeepHint: 'Chưa lưu Secret Key HMAC. Webhook shop vẫn nhận theo token; bật HMAC trên SePay thì dán whsec_ vào đây.',
    settingsNavShipping: 'Cài đặt vận chuyển',
    settingsNavShippingDesc:
      'Hai phần: (1) quản lý vận chuyển/COD web shop (EMS, đối soát, hoàn hàng); (2) cổng API tra cứu đơn của website khách khác hệ thống.',
    settingsNavShippingFeeTitle: 'Phí vận chuyển (đơn trên chat)',
    settingsShippingOpenFromPayment: 'Phí ship, đơn vị vận chuyển, địa chỉ hoàn và cổng tra cứu đơn → Quản lý vận chuyển',
    settingsNavShippingSaveFee: 'Lưu phí vận chuyển',
    settingsNavEmsOps: 'Vận chuyển EMS',
    settingsNavEmsOpsDesc:
      'Import EMS, đối soát COD/cước, xác nhận hoàn và nhập kho — cùng bảng với Cài đặt vận chuyển, đặt cạnh danh sách đơn.',
    settingsNavAffiliate: 'Affiliate',
    settingsNavLoyalty: 'Thành viên thân quen',
    settingsNavLoyaltyDesc:
      'Tính hạng theo chi tiêu của khách trong cửa sổ thời gian và tự động giảm giá khi chốt đơn.',
    settingsNavPromotions: 'Ưu đãi sinh nhật',
    settingsNavPromotionsDesc: 'Email và giảm giá sinh nhật khách hàng — tách với voucher trên website.',
    settingsNavAnalyticsMeta: 'Nguồn cấp dữ liệu',
    settingsNavAnalyticsMetaDesc: 'Feed catalog Facebook, Google Merchant Center và TikTok — cùng kho sản phẩm, đủ trường thông tin.',
    settingsNavAnalyticsGoogleMerchant: 'Google Merchant Center',
    settingsNavAnalyticsGoogleMerchantDesc: 'Feed TSV sản phẩm để đồng bộ catalog Google Merchant Center.',
    settingsNavAnalyticsTiktokCatalog: 'TikTok Catalog',
    settingsNavAnalyticsTiktokCatalogDesc: 'Feed CSV sản phẩm để đồng bộ catalog TikTok Ads.',
    settingsNavAnalyticsAds: 'Pixel theo dõi',
    settingsNavAnalyticsAdsDesc:
      'Meta Pixel, Conversions API, Google Analytics 4, Google Ads và TikTok Pixel — không phải feed catalog.',
    settingsNavSheets: 'Google Sheet',
    settingsNavSheetsDesc: 'Đồng bộ đơn hàng từ chat lên Google Sheet của shop.',
    settingsNavAiUsage: 'Token API AI',
    settingsNavAiUsageDesc: 'Thống kê token LLM, embedding, tạo ảnh và chi phí ước tính.',
    settingsNavInventoryDesc: 'Bảng kho, Excel, tìm vector ảnh/chữ — AI tư vấn dùng dữ liệu này.',
    settingsNavInventoryGroupTitle: 'Kho hàng & tìm kiếm',
    settingsNavInventoryCatalog: 'Sản phẩm',
    settingsNavInventoryStudio: 'Đăng sản phẩm',
    settingsNavInventoryStudioDesc: 'Đăng thủ công hoặc bằng AI — cùng engine danh mục + SEO khi công tắc tự tạo bật.',
    settingsNavListingFacetCache: 'Cache bộ lọc',
    settingsNavListingFacetCacheDesc: 'Snapshot size / màu / kiểu / giá cho listing danh mục và từ khóa tìm.',
    settingsNavSearchCache: 'Cache tìm kiếm',
    settingsNavSearchCacheDesc: 'Thống kê từ khóa khách và cache danh sách id listing / catalog shop.',
    settingsNavCustomDomain: 'Tên miền riêng (SSL)',
    customDomainSectionTitle: 'Tên miền thương hiệu',
    customDomainSectionDesc:
      'Dùng domain của shop (vd. shop.188.com.vn) thay link nanoai.vn — khách thấy HTTPS trên tên miền của bạn.',
    customDomainGuideTitle: 'Hướng dẫn gắn tên miền riêng',
    customDomainGuideBody:
      'Sau khi cấu hình, chat tư vấn và website shop có thể mở trên domain của bạn với chứng chỉ SSL do nền tảng cấp tự động (không cần tự mua cert).',
    customDomainStep1: 'Bước 1 — Nhập hostname (không gõ https://), chọn dùng cho chat và/hoặc website shop, bấm Lưu.',
    customDomainStep2:
      'Bước 2 — Vào nhà cung cấp domain (Cloudflare, GoDaddy, tenten…): CNAME www (hoặc subdomain) tới {target}. Tên miền gốc không www (vd. tiemanhai.vn) thêm bản ghi A trỏ IP VPS.',
    customDomainStep3:
      'Bước 3 — Chờ DNS cập nhật (5–30 phút, đôi khi đến 24h), quay lại đây bấm «Kiểm tra DNS & SSL».',
    customDomainStep4:
      'Bước 4 — Khi trạng thái «SSL đang hoạt động», cập nhật link nhúng chat / marketing sang domain mới (xem ô xem trước bên dưới).',
    customDomainHostnameLabel: 'Hostname (tên miền shop)',
    customDomainHostnamePlaceholder: 'shop.example.com hoặc chat.188.com.vn',
    customDomainUseForChat: 'Dùng cho chat tư vấn (hosted + embed)',
    customDomainUseForSite: 'Dùng cho website shop (trang /site)',
    customDomainCnameTitle: 'Bản ghi DNS (CNAME)',
    customDomainCnameHint:
      'Tạo CNAME: hostname shop (thường www) → {target}. Tên miền gốc không www dùng bản ghi A ở ô bên dưới.',
    customDomainApexTitle: 'Bản ghi DNS gốc (A) — gõ không www cũng vào được',
    customDomainApexHint:
      'Tạo A record: tên miền gốc (@) → {ip}. Đây là URL SEO chính (https://tên-miền/). www sẽ chuyển 301 về bản không www. Không dùng CNAME ở root.',
    customDomainCopyApexIp: 'Sao chép IP',
    customDomainSslTitle: 'SSL (HTTPS)',
    customDomainSslHint:
      'NanoAI cấp HTTPS trên domain của bạn qua reverse proxy sau khi CNAME đúng. Khách luôn truy cập https:// — không cần cài Let\'s Encrypt trên server shop.',
    customDomainSaveButton: 'Lưu tên miền',
    customDomainVerifyButton: 'Kiểm tra DNS & SSL',
    customDomainRemoveButton: 'Gỡ tên miền',
    customDomainCopyTarget: 'Sao chép CNAME đích',
    customDomainCopyFailed: 'Không sao chép được.',
    customDomainStatusPending: 'Chờ DNS',
    customDomainStatusDnsOk: 'DNS OK · chờ SSL',
    customDomainStatusSslActive: 'SSL hoạt động',
    customDomainStatusError: 'Lỗi DNS/SSL',
    customDomainPreviewTitle: 'URL công khai trên domain riêng',
    customDomainPreviewChat: 'Chat tư vấn:',
    customDomainPreviewSite: 'Website shop:',
    customDomainPreviewPendingTitle: 'Link website (chờ DNS / SSL)',
    customDomainPreviewPendingHint:
      'Nút «Xem web» và link bên dưới dùng tên miền này. Trang chỉ mở được sau khi CNAME đúng và SSL hoạt động.',
    customDomainInvalidHostname: 'Tên miền không hợp lệ (không dùng nanoai.vn hoặc localhost).',
    customDomainHostnameTaken: 'Tên miền này đã được shop khác đăng ký.',
    customDomainSaveFailed: 'Không lưu được tên miền. Thử lại sau.',
    customDomainSavedOk: 'Đã lưu tên miền — hãy cấu hình CNAME rồi kiểm tra.',
    customDomainRemovedOk: 'Đã gỡ tên miền riêng.',
    shopSsoSectionTitle: 'Đăng nhập Google trên website shop',
    shopSsoSectionDesc:
      'Để trống «Website đăng nhập» → dùng tên miền riêng ở trên (sau khi SSL hoạt động). Điền URL nếu trang login nằm trên domain khác (vd. https://188.com.vn).',
    shopSsoLoginOriginLabel: 'Website đăng nhập (tuỳ chọn)',
    shopSsoLoginOriginPlaceholder: 'https://shop.example.com',
    shopSsoLoginPathLabel: 'Đường dẫn trang đăng nhập',
    shopSsoLoginPathPlaceholder: '/dang-nhap',
    shopSsoSaveButton: 'Lưu cấu hình đăng nhập',
    shopSsoSavedOk: 'Đã lưu cấu hình đăng nhập Google.',
    shopSsoInvalidOrigin: 'URL website đăng nhập không hợp lệ.',
    customDomainVerifyOk: 'DNS và SSL đã sẵn sàng trên domain của bạn.',
    customDomainVerifyDnsFail: 'Chưa thấy CNAME hoặc A record đúng — kiểm tra lại DNS (www = CNAME, không www = A).',
    customDomainVerifySslPending: 'DNS đã đúng — SSL có thể cần thêm vài phút, thử lại sau.',
  },
  partnerMessagingOrders: {
    pageTitle: 'Quản lý đơn hàng',
    pageDescription: 'Quản lý và xử lý đơn hàng, đặt cọc',
    introLine:
      'Theo dõi đơn đã tạo trong khung chat, xác nhận thủ công khi cần và cập nhật trạng thái.',
    allWorkspaces: 'Tất cả workspace',
    allStatuses: 'Tất cả trạng thái',
    searchPlaceholder: 'Tìm theo mã đơn, tên, SĐT...',
    exportExcel: 'Xuất Excel',
    exportExcelTitle:
      'Xuất tất cả đơn khớp bộ lọc workspace + trạng thái + khoảng ngày (nếu chọn; không theo ô tìm kiếm nhanh).',
    reload: 'Làm mới',
    filterCreatedFrom: 'Từ ngày',
    filterCreatedTo: 'Đến ngày',
    summaryTitle: 'Tóm tắt theo bộ lọc (workspace + trạng thái + ngày tạo đơn)',
    summaryDescription:
      'Toàn bộ đơn khớp bộ lọc (không giới hạn 200 dòng như danh sách bên dưới). Lọc ngày theo giờ Việt Nam (ngày tạo đơn). Để trống cả hai ô = không giới hạn ngày. Ô tìm nhanh chỉ lọc trên trang, không đổi các số này.',
    statOrders: 'Số đơn',
    statSubtotal: 'Tổng tiền hàng',
    statSubtotalHint: 'Tổng giá trị đơn (subtotal)',
    statRequired: 'Tiền cọc / khoản yêu cầu',
    statRequiredHint: 'Theo cấu hình từng đơn',
    statPaid: 'Đã thu (ghi nhận)',
    statPaidHint: 'Khách đã chuyển / hệ thống ghi nhận',
    statOutstanding: 'Còn phải thu (ước tính)',
    statOutstandingHint: 'Đơn chưa hủy: max(0, tiền hàng − đã thu)',
    statusAwaitingPayment: 'Chờ thanh toán',
    statusPaymentChecking: 'Đang đối soát',
    statusPaidVerified: 'Đã xác nhận TT',
    statusPendingManualReview: 'Cần duyệt tay',
    statusCancelled: 'Đã hủy',
    emptyList: 'Chưa có đơn hàng nào.',
    emptyFiltered: 'Không có đơn nào khớp bộ lọc.',
    shippingPending: 'Chờ xác nhận',
    shippingConfirmed: 'Đã xác nhận đơn',
    shippingPacking: 'Đang đóng gói',
    shippingShipping: 'Đang giao hàng',
    shippingDelivered: 'Đã giao thành công',
    shippingReturned: 'Hoàn / trả hàng',
    shippingCancelled: 'Đã hủy',
    proofVerified: 'Proof: khớp',
    proofManualReview: 'Proof: cần duyệt tay',
    proofFailed: 'Proof: không khớp',
    proofPending: 'Proof: đang xử lý',
    proofNone: 'Proof: chưa có',
    labelWorkspace: 'Workspace',
    labelCustomer: 'Khách',
    labelEmail: 'Email',
    labelAddress: 'Địa chỉ',
    labelProduct: 'Sản phẩm',
    labelMoneyPrefix: 'Tiền',
    moneyLine: 'Tổng {subtotal} · Cần thanh toán {required} · Đã ghi nhận {paid}',
    openProduct: 'Mở sản phẩm',
    openProofImage: 'Mở ảnh chứng từ',
    openInbox: 'Mở inbox',
    openChat: 'Mở chat',
    orderLocked: 'Đã khóa đơn',
    notePlaceholder: 'Ghi chú xác nhận / lý do (tùy chọn)',
    btnConfirmPaid: 'Xác nhận đã thanh toán',
    btnMarkManualReview: 'Đánh dấu cần duyệt tay',
    btnCancelOrder: 'Hủy đơn',
    btnViewTimeline: 'Xem timeline',
    timelineTitle: 'Lịch sử đơn hàng',
    timelinePickOrder: 'Chọn một đơn bên trái để xem lịch sử sự kiện.',
    timelineNoEvents: 'Chưa có sự kiện.',
    timelineLoading: 'Đang tải lịch sử…',
    toastStatusUpdated: 'Đã cập nhật trạng thái đơn.',
    toastShippingUpdated: 'Đã cập nhật giao hàng và thông báo về chat.',
    refundSectionTitle: 'Hoàn tiền',
    refundAmountLabel: 'Số tiền hoàn (VND)',
    refundNoteLabel: 'Ghi chú hoàn tiền',
    btnMarkRefunded: 'Đánh dấu đã hoàn tiền',
    toastRefundUpdated: 'Đã cập nhật hoàn tiền và thông báo về chat.',
    toastExportDone: 'Đã tải {count} đơn ({filename}).',
    depositNone: 'Chưa cọc',
    depositPartial: 'Cọc một phần',
    depositFull: 'Đã cọc đủ',
    pathSepay: '{shop} (tự động)',
    pathManual: 'CK ngân hàng · ảnh biên lai',
    sepayAutoHint: 'Đối soát tự động qua hệ thống của {shop} — không cần ảnh giao dịch.',
    proofReceiptShortVerified: 'Biên lai: khớp',
    proofReceiptShortPending: 'Biên lai: chờ xử lý',
    proofReceiptShortFailed: 'Biên lai: không khớp',
    proofReceiptShortManual: 'Biên lai: cần duyệt tay',
    proofReceiptShortNone: 'Biên lai: chưa có',
    tabAll: 'Tất cả',
    tabAwaitDeposit: 'Chờ đặt cọc',
    tabDepositOverdue: 'Quá hạn cọc',
    tabAwaitShip: 'Chờ gửi hàng',
    tabAwaitReceive: 'Chờ nhận hàng',
    tabReceived: 'Đã nhận hàng',
    tabReviewed: 'Đã đánh giá',
    tabCancelled: 'Đã hủy',
    tableColOrderCode: 'Mã đơn',
    tableColConsulted: 'Đã liên hệ tư vấn',
    tableColConsultedShort: 'Tư vấn',
    tableColCustomer: 'Khách hàng',
    tableColSubtotal: 'Tổng tiền',
    tableColDepositRequired: 'Tiền cọc cần thu',
    tableColPaidAmount: 'Đã thanh toán',
    tableColDueOnDelivery: 'Số tiền cần thanh toán khi nhận hàng',
    tableColDueOnDeliveryShort: 'Còn thu khi nhận',
    tableHScrollAria: 'Cuộn ngang danh sách đơn hàng',
    tableColStatus: 'Trạng thái',
    tableColOrderDate: 'Ngày đặt',
    tableColActions: 'Thao tác',
    filterShippingLabel: 'Tất cả trạng thái',
    filterPaymentShort: 'TT thanh toán',
    clearTableFilters: 'Xóa bộ lọc',
    consultedAria: 'Đã liên hệ tư vấn (lưu trên cửa hàng)',
    reviewedAria: 'Khách đã đánh giá (lưu trên trình duyệt này)',
    expandRow: 'Mở rộng',
    collapseRow: 'Thu gọn',
    listCapNote: 'Danh sách tối đa 200 đơn mới nhất theo bộ lọc ngày / workspace.',
    consultLocalHint: 'Ghi trên cửa hàng, đồng bộ mọi máy nhân viên.',
    badgePayAwaiting: 'Chờ thanh toán',
    badgePayPartial: 'Đã đặt cọc',
    badgePayDone: 'Đã thanh toán đủ',
    btnConfirmDeposit: 'Xác nhận cọc',
    tableDetails: 'Chi tiết',
    modalTitle: 'Chi tiết đơn hàng',
    modalInternalIdLine: 'ID đơn nội bộ: {id}',
    modalConsultedCustomer: 'Đã liên hệ tư vấn khách',
    modalPaymentHeading: 'Thanh toán',
    modalOrderTotal: 'Tổng đơn',
    modalDepositRequiredAmount: 'Số tiền cần cọc',
    modalDepositNeed: 'Cần',
    modalDepositDeposited: 'Đã cọc',
    modalCodAfterDeposit: 'Số tiền thanh toán khi nhận hàng (sau cọc)',
    modalProductsHeading: 'Sản phẩm',
    modalColImage: 'Ảnh',
    modalColProduct: 'Sản phẩm',
    modalCopyAddress: 'Sao chép',
    toastAddressCopied: 'Đã sao chép địa chỉ',
    toastAddressCopyFailed: 'Không sao chép được địa chỉ',
    modalSkuPrefix: 'Mã SP (ID):',
    modalColor: 'Màu',
    modalSize: 'Size',
    modalQty: 'Số lượng',
    modalOrderUnavailable: 'Không thấy đơn trong danh sách hiện tại. Thử Tải lại hoặc đóng.',
    modalOrderNoteLabel: 'Ghi chú đơn',
    modalShippingAddressHeading: 'Địa chỉ nhận hàng',
    modalContactSectionTitle: 'Khách hàng & xử lý đơn',
    kpiTodayRevenue: 'Doanh thu hôm nay',
    kpiWaitingDeposit: 'Chờ đặt cọc',
    kpiDepositedOrders: 'Số đơn đã cọc',
    kpiDepositedRevenue: 'Doanh thu đơn đã cọc',
    kpiDepositCollected: 'Cọc đã thu',
    kpiShippingNow: 'Đang giao hàng',
    depositPercentStatsTitle: 'Thống kê % đặt cọc',
    depositPercentStatsHint: 'Số đơn theo mức cọc khách chọn (0% là không cọc). Cùng kỳ với báo cáo doanh thu.',
    depositPercentColShare: 'Tỷ lệ đơn',
    revenueReportTitle: 'Báo cáo doanh thu',
    revenueReportDesc: 'Tổng doanh thu và số đơn theo ngày, tuần, tháng, năm hoặc khoảng ngày. Đơn trùng cùng khách, cùng tiền và cùng hàng chỉ tính một lần; trong nhóm trùng thì chỉ tính đơn đã đặt cọc.',
    revenueModeDay: 'Theo ngày',
    revenueModeWeek: 'Theo tuần',
    revenueModeMonth: 'Theo tháng',
    revenueModeYear: 'Theo năm',
    revenueModeRange: 'Khoảng ngày',
    revenuePickDay: 'Chọn ngày',
    revenueToday: 'Hôm nay',
    revenueThisWeek: 'Tuần này',
    revenueLastWeek: 'Tuần trước',
    revenueThisMonth: 'Tháng này',
    revenueLastMonth: 'Tháng trước',
    revenuePickMonth: 'Chọn tháng',
    revenueViewMonth: 'Xem tháng',
    revenueYear: 'Năm',
    revenueViewYear: 'Xem theo năm',
    revenueViewRange: 'Xem khoảng ngày',
    revenuePeriod: 'Kỳ báo cáo',
    revenueAmount: 'Doanh thu',
    revenueOrderCount: 'Số đơn hàng',
    revenueCancelledReturned: '{cancelled} hủy · {returned} hoàn',
    revenueLoading: 'Đang tải báo cáo…',
    revenuePickPeriod: 'Chọn kỳ để xem báo cáo.',
    revenueNeedDay: 'Chọn ngày hoặc bấm «Hôm nay».',
    revenueNeedWeek: 'Chọn «Tuần này» hoặc «Tuần trước».',
    revenueNeedMonth: 'Chọn tháng hoặc bấm «Tháng này» / «Tháng trước».',
    revenueNeedYear: 'Năm không hợp lệ.',
    revenueNeedRange: 'Chọn ít nhất ngày bắt đầu.',
    revenueInvalidMonth: 'Tháng không hợp lệ.',
    revenueInvalidYear: 'Năm không hợp lệ.',
    revenueLoadError: 'Không tải được báo cáo doanh thu',
    tabReturned: 'Đơn hoàn đã trả shop',
    tableColDeposit: 'Đặt cọc',
    tableColPayment: 'Thanh toán',
    depositNeed: 'Cần',
    depositPaid: 'Đã cọc',
    depositNotRequired: 'Không cần cọc',
    pageSize25: '25 / trang',
    pageSize50: '50 / trang',
    pageSize100: '100 / trang',
    pageSizeAria: 'Số đơn mỗi trang',
    paginationSummary: 'Hiển thị {from}–{to} / {total} đơn · Trang {page} / {pages}',
    paginationSearchHint: ' · tra «{q}»',
    paginationFirst: 'Đầu',
    paginationPrev: 'Trước',
    paginationNext: 'Sau',
    paginationLast: 'Cuối',
    loadingOrders: 'Đang tải...',
    filterPayFailed: 'Thanh toán thất bại',
    confirmDepositTitle: 'Xác nhận đặt cọc',
    confirmDepositBody: 'Đơn {code}.',
    confirmDepositNoTxn: 'Chưa có giao dịch cọc.',
    confirmDepositManualHint: 'Nhập đúng số khách đã chuyển (số bất kỳ). Còn thu khi nhận hàng = tổng đơn trừ số đã cọc, không trừ theo % cọc.',
    confirmDepositReceivedLabel: 'Số tiền đã nhận cọc',
    confirmDepositReceivedHint: 'Không bắt buộc đúng số % cọc trên web. Nhập số thực đã nhận.',
    confirmDepositRemainingPreview: 'Còn thu khi nhận hàng: {amount}',
    confirmDepositRemainingFormula: '{total} − {paid} = {remaining}',
    confirmDepositAmountRequired: 'Nhập số tiền đã nhận cọc.',
    confirmDepositNoteLabel: 'Ghi chú',
    confirmDepositNotePlaceholder: 'Ghi chú...',
    btnRejectDeposit: 'Từ chối cọc',
    btnConfirmDepositReceived: 'Xác nhận đã nhận cọc',
    btnCancelModal: 'Hủy',
    btnMarkShipping: 'Chuyển đang giao (thủ công)',
    btnComplete: 'Hoàn thành',
    btnApproveReturn: 'Xác nhận đơn hoàn đã trả shop',
    btnRefundDeposit: 'Duyệt hoàn cọc',
    btnClose: 'Đóng',
    noAddress: 'Chưa có địa chỉ',
    customerCodeLabel: 'Mã đơn (hiển thị khách)',
    internalIdLabel: 'ID đơn nội bộ: #{id}',
    paymentWhenReceive: 'Số tiền thanh toán khi nhận hàng',
    colQty: 'SL',
    colUnitPrice: 'Đơn giá',
    colLineTotal: 'Thành tiền',
    skuLabel: 'Mã SP (SKU): {sku}',
    modalImageLink: 'Link ảnh',
    modalChinaLink: 'Link Trung Quốc',
    modalShopLink: 'Link shop',
    modalNoShopSlug: 'Không có slug — không tạo link trang SP',
    modalOpenVariantImage: 'Mở ảnh biến thể',
    timelineHeading: 'Lịch trình đơn hàng',
    timelineEmpty: 'Chưa có lịch trình.',
    filterFulfillmentAll: 'Mọi nguồn',
    filterFulfillmentVietnam: 'Việt Nam',
    filterFulfillmentChina: 'Trung Quốc',
    filterFulfillmentChinaNoDeposit: 'TQ không cọc',
    filterFulfillmentNeedsReview: 'Cần rà nguồn',
    badgeVietnam: 'VN',
    badgeChina: 'TQ',
    badgeNeedsReview: 'Rà nguồn',
    badgeSla4h: 'SLA 4h',
    badgeSla24h: 'SLA 24h',
    badgeDepositException: 'Ngoại lệ cọc',
    siblingOrdersLabel: 'Mã nhóm',
    btnClearCustoms: 'Thông quan',
    btnStartVnPacking: 'Bắt đầu soạn hàng',
    btnMarkOutForConfirm: 'Gửi shipper / chờ nhận',
    shipmentTrackingLabel: 'Mã vận đơn',
    shipmentProviderLabel: 'Hãng',
    emsLatestLabel: 'EMS',
    shipmentWaitingLabel: 'Đang chờ: {step} · {actor}',
    shipmentActorSystem: 'Hệ thống',
    shipmentActorSeller: 'Shop',
    shipmentActorCarrier: 'Hãng vận chuyển',
    shipmentActorBuyer: 'Khách mua',
    shipmentCarrierMeta: 'Nguồn hãng: {source} · {time}',
    shipmentStepConfirmed: 'Đã xác nhận đơn',
    shipmentStepChinaPreparing: 'Chuẩn bị hàng tại Trung Quốc',
    shipmentStepChinaWarehouse: 'Hàng về kho Trung Quốc',
    shipmentStepInternational: 'Vận chuyển quốc tế',
    shipmentStepCustoms: 'Thông quan',
    shipmentStepDomestic: 'Vận chuyển về shop',
    shipmentStepVietnamPicking: 'Lấy hàng / kiểm kho',
    shipmentStepVietnamPacked: 'Đóng gói',
    shipmentStepAwaitingBuyer: 'Chờ khách xác nhận nhận hàng',
  },
  partnerMessagingAnalytics: {
    pageTitle: 'Doanh thu & Chuyển đổi',
    pageDescription: 'Theo dõi doanh thu, tỉ lệ chuyển đổi và hiệu quả nguồn khách theo UTM.',
    allWorkspaces: 'Tất cả workspace',
    dateFrom: 'Từ ngày',
    dateTo: 'Đến ngày',
    applyFilter: 'Áp dụng',
    statRevenue: 'Doanh thu',
    statRevenueHint: 'Đơn đã xác nhận thanh toán + đã giao thành công',
    statOrders: 'Đơn hàng',
    statOrdersHint: 'Tổng số đơn trong khoảng thời gian',
    statAvgOrderValue: 'Giá trị đơn trung bình',
    statVisitors: 'Khách truy cập (ước tính)',
    statVisitorsHint: 'Số khách vãng lai ghi nhận được — không phải số liệu tuyệt đối chính xác',
    statConversionRate: 'Tỉ lệ chuyển đổi (ước tính)',
    revenueByDayTitle: 'Doanh thu theo ngày',
    revenueByUtmTitle: 'Doanh thu theo nguồn (UTM)',
    utmSourceColumn: 'Nguồn',
    utmCampaignColumn: 'Chiến dịch',
    topProductsTitle: 'Sản phẩm bán chạy',
    productColumn: 'Sản phẩm',
    quantityColumn: 'Số lượng',
    revenueColumn: 'Doanh thu',
    ordersColumn: 'Đơn',
    noData: 'Chưa có dữ liệu trong khoảng thời gian này.',
  },
  partnerMessagingMarketing: {
    pageTitle: 'Marketing remarketing',
    pageDescription:
      'Gửi tin ưu đãi trong hội thoại widget cho khách đã từng nhắn tin — an toàn, có giới hạn tần suất.',
    workspaceLabel: 'Chọn workspace',
    safeModeNote:
      'Chỉ gửi trong chat widget tới khách đã tương tác (≤90 ngày hoặc có đơn). Tối đa 1 campaign / 14 ngày / khách. Không dùng AI viết lại toàn bộ nội dung.',
    stepAudience: '1. Đối tượng',
    audienceHint: 'Preset: khách đã chat widget trong 90 ngày gần nhất (hoặc có đơn hàng) và có email.',
    segmentPresetLabel: 'Preset',
    segmentChat90d: 'Đã chat 90 ngày · có email',
    recipientCount: '{count} khách có email đủ điều kiện',
    loadingCount: 'Đang đếm…',
    refreshPreview: 'Làm mới xem trước',
    stepContent: '2. Nội dung',
    contentHint: 'Template + biến cá nhân hóa (tên, SP quan tâm, ưu đãi). Mỗi khách nhận nội dung khác nhau nhờ merge field.',
    offerPercentLabel: '% giảm (tùy chọn)',
    templateLabel: 'Nội dung tin chat',
    mergeFieldsLabel: 'Biến hỗ trợ',
    personalizationNote:
      'Không cần AI viết từng tin — hệ thống điền tên, sản phẩm đã xem và ưu đãi theo dữ liệu thật của từng khách.',
    channelEmailLabel: 'Gửi kèm email nhắc (khi khách offline)',
    channelEmailHint:
      'Chỉ gửi email cho khách đang không mở chat, có email, chưa hủy nhận. Email kèm ảnh + link sản phẩm quan tâm, nút mở lại chat, và link hủy nhận. Tối đa 1 email / khách / 7 ngày.',
    emailIntroLabel: 'Câu mở đầu email (tùy chọn)',
    emailIntroPlaceholder: 'Ví dụ: Shop thấy bạn đang quan tâm vài mẫu, nhắn lại để được tư vấn nhé.',
    emailStatsLabel: 'Đã gửi email: {sentEmail}',
    testOptOutTitle: 'Kiểm tra & Hủy nhận',
    optOutCountLabel: 'Khách đã hủy nhận email: {count}',
    testEmailLabel: 'Gửi email thử tới',
    testEmailPlaceholder: 'email@noi-bo.com',
    sendTestButton: 'Gửi email thử',
    testEmailSent: 'Đã gửi email thử tới {to}.',
    testEmailInvalid: 'Email không hợp lệ.',
    testEmailNotCustomer: 'Email này chưa từng nhắn tin với shop nên không gửi thử được. Hãy nhập email của một khách đã chat.',
    smtpNotConfigured: 'Chưa cấu hình SMTP trên máy chủ.',
    stepSend: '3. Gửi',
    sendHint: 'Tin được đưa vào hàng đợi; cron gửi ~1 khách / 2 giây. Chat là kênh chính, email chỉ là kênh phụ khi khách offline.',
    sendButton: 'Gửi campaign',
    saveDraft: 'Lưu nháp',
    queueSuccessTitle: 'Đã xếp hàng gửi',
    queueSuccessDescription: '{count} khách trong hàng đợi. Tiến trình cập nhật khi cron chạy.',
    noRecipients: 'Không có khách có email đủ điều kiện trong segment.',
    draftSaved: 'Đã lưu nháp.',
    cancelled: 'Đã hủy campaign.',
    campaignHistory: 'Lịch sử campaign',
    campaignHistoryHint: 'Theo dõi trạng thái và log từng người nhận.',
    reload: 'Tải lại',
    noCampaigns: 'Chưa có campaign nào.',
    statsLine: 'Hàng đợi: {queued} · Đã gửi chat: {sent} · Bỏ qua: {skipped} · Lỗi: {failed}',
    viewLog: 'Xem log',
    cancelCampaign: 'Hủy',
    deliveryLog: 'Log gửi',
    colRecipient: 'Người nhận',
    colStatus: 'Trạng thái',
    colReason: 'Lý do',
    viewAllRecipients: 'Xem danh sách tất cả ({count})',
    recipientListTitle: 'Danh sách khách đủ điều kiện',
    colName: 'Tên',
    colEmail: 'Email',
    colLastChat: 'Chat gần nhất',
    sendLimitsThisMonth:
      'Tháng này: đã gửi {emailsSent} email, {chatSent} tin chat. Giới hạn mỗi khách: 1 email / {emailDays} ngày (~{emailPerMonth} email/tháng), 1 tin chat / {chatDays} ngày.',
    exportCustomerEmailsExcel: 'Xuất Excel',
    exportCustomerEmailsCsv: 'Xuất CSV',
    exportCustomerEmailsHint:
      'Xuất toàn bộ khách đã nhắn tin widget với shop và có email (không giới hạn 90 ngày).',
    exportCustomerEmailsEmpty: 'Không có khách nào có email để xuất.',
    exportCustomerEmailsDone: 'Đã xuất {count} khách → {filename}',
    exportCustomerEmailsLoading: 'Đang xuất…',
    noWorkspace: 'Chưa có workspace. Tạo workspace trong Cài đặt nhắn tin.',
  },
  partnerMessagingNotifications: {
    pageTitle: 'Thông báo khách hàng',
    pageDescription: 'Tạo thông báo trong tài khoản shop, gửi email và Web Push — giống 188.com.vn.',
    workspaceLabel: 'Chọn workspace',
    composeTitle: 'Tạo thông báo',
    composeHint: 'Gửi tới mọi khách đã có tài khoản shop. Thông báo hiện trong Trung tâm thông báo, có thể gửi kèm email, và đẩy ra trình duyệt nếu khách đã bật.',
    titleLabel: 'Tiêu đề',
    bodyLabel: 'Nội dung',
    scheduleLabel: 'Thời điểm gửi',
    expireHint: 'Thông báo tự xóa sau 15 ngày kể từ thời điểm gửi.',
    sendEmailLabel: 'Gửi kèm email cho khách có địa chỉ email',
    pushHint: 'Khách đã bật thông báo trình duyệt sẽ nhận Web Push khi đến giờ gửi (không gửi sớm nếu hẹn lịch).',
    smtpMissing: 'Chưa cấu hình SMTP trên máy chủ — vẫn tạo thông báo trong app.',
    audienceCount: '{count} khách có tài khoản shop',
    sendButton: 'Tạo và gửi',
    sending: 'Đang gửi…',
    composeSuccess: 'Đã tạo thông báo.',
    importTitle: 'Import thông báo từ Excel/CSV',
    importHint: 'Mỗi dòng một khách — tìm theo số điện thoại hoặc email đã đăng ký shop.',
    colPhone: 'Cột 1: phone (Số điện thoại)',
    colTitle: 'Cột 2: title (Tiêu đề)',
    colContent: 'Cột 3: content (Nội dung)',
    colTime: 'Cột 4: time_will_send (Thời gian gửi: dd/mm/yyyy HH:MM:SS)',
    colEmailOptional: 'Cột 5 (tuỳ chọn): email — dùng khi không có số điện thoại',
    downloadTemplate: 'Tải file mẫu',
    importButton: 'Upload và Import',
    importing: 'Đang xử lý…',
    importSuccess: 'Đã import thông báo.',
    resultTitle: 'Kết quả Import:',
    resultTotal: 'Tổng số dòng',
    resultSuccess: 'Thành công',
    resultError: 'Lỗi',
    resultEmail: 'Đã gửi email',
    historyTitle: 'Lịch sử gửi',
    historyEmpty: 'Chưa có đợt gửi nào.',
    historyWhen: 'Thời điểm',
    historySource: 'Nguồn',
    sourceCompose: 'Soạn tay',
    sourceImport: 'Excel/CSV',
    noWorkspace: 'Chưa có workspace shop. Tạo workspace trong Quản trị.',
    errorGeneric: 'Không gửi được thông báo.',
    errorMissingFile: 'Chưa chọn file.',
    errorInvalidFile: 'Định dạng file không hợp lệ. Hãy tải Excel hoặc CSV.',
    errorReadFile: 'Không đọc được file.',
    errorMissingColumns: 'Thiếu cột: phone, title, content, time_will_send.',
    errorEmptySheet: 'File không có dòng dữ liệu.',
    errorNoRecipients: 'Chưa có khách có tài khoản shop.',
    errorInvalidSchedule: 'Thời điểm gửi không hợp lệ.',
  },
  partnerMessagingEmail: {
    pageTitle: 'Quản lý gửi email',
    pageDescription: 'Warmup SMTP, email sinh nhật / giỏ / quay lại, danh sách nhận tin và gửi chiến dịch — cùng engine mọi shop.',
    tabManage: 'Quản lý gửi',
    tabList: 'Danh sách email',
    warmupTitle: 'Warmup gửi email',
    warmupHint: 'Giới hạn số mail mỗi ngày theo shop, tăng dần để bảo vệ SMTP. CMSN được ưu tiên trong hạn mức.',
    warmupEnabled: 'Bật warmup',
    startLimit: 'Hạn mức ngày 1',
    dailyIncrement: 'Tăng mỗi ngày',
    maxLimit: 'Trần tối đa',
    maxLimitHint: 'Để trống = không trần.',
    saveSettings: 'Lưu cài đặt',
    saving: 'Đang lưu…',
    saved: 'Đã lưu cài đặt email.',
    smtpMissing: 'Chưa cấu hình SMTP trên máy chủ — không gửi được email.',
    statsTitle: 'Hôm nay',
    warmupDay: 'Ngày warmup',
    dailyLimit: 'Hạn mức hôm nay',
    sentToday: 'Đã gửi',
    birthdayToday: 'Sinh nhật',
    marketingToday: 'Marketing',
    remainingToday: 'Còn lại',
    unlimited: 'Không giới hạn',
    birthdayAllTime: 'CMSN đã gửi (mọi thời điểm)',
    activeSubscribers: 'Đang nhận tin',
    cronTitle: 'Cron sinh nhật T-7',
    birthdayCron: 'Cho phép cron gửi mail CMSN',
    runBirthdayNow: 'Chạy batch CMSN ngay',
    runningBirthday: 'Đang chạy…',
    birthdayRunOk: 'Đã gửi {sent}, bỏ qua {skipped}, hết hạn mức {deferred}.',
    channelsTitle: 'Kênh email tự động',
    cartEmail: 'Email bỏ giỏ',
    comebackEmail: 'Email quay lại',
    newsletterWelcome: 'Email chào khi đăng ký nhận tin',
    reminderTitle: 'Nhắc khách bỏ giỏ và chưa đặt cọc',
    reminderHint: 'Giỏ hàng: nhắc sau 3 giờ, tặng mã CARTSAVE10 sau 24 giờ, nhắc lần cuối trước khi mã hết hạn. Đơn chưa cọc: nhắc sau 1 giờ, tặng ưu đãi sau 24 giờ, nhắc lần cuối sau khoảng 42 giờ. Mỗi khách nhận tối đa một ưu đãi trong 60 ngày, tổng giảm không quá 15% giá gốc. Sửa mức giảm của mã giỏ hàng ở mục Khuyến mãi.',
    reminderEnabled: 'Bật chương trình nhắc khách',
    reminderPercent: 'Ưu đãi cọc sớm (%)',
    reminderMax: 'Giảm tối đa (đ)',
    reminderPreview: 'Xem số khách sẽ nhận',
    reminderPreviewResult: 'Nếu bật bây giờ: {cart} khách có giỏ hàng, {deposit} đơn chưa cọc, trong đó {backlog} thuộc hàng tồn đọng (gửi dần tối đa 50 mỗi ngày).',
    reminderSave: 'Lưu chương trình nhắc',
    testTitle: 'Gửi thử',
    testEmail: 'Email nhận thử',
    testKind: 'Loại mail',
    testBirthday: 'Sinh nhật',
    testCart: 'Bỏ giỏ',
    testComeback: 'Quay lại',
    testNewsletter: 'Chào nhận tin',
    testBroadcast: 'Chiến dịch (dùng ô soạn bên tab Danh sách)',
    sendTest: 'Gửi thử',
    testOk: 'Đã gửi mail thử.',
    logTitle: 'Log gửi gần đây',
    logEmpty: 'Chưa có log.',
    logWhen: 'Thời điểm',
    logKind: 'Loại',
    logTo: 'Đến',
    logStatus: 'Trạng thái',
    logSubject: 'Tiêu đề',
    subscribersTitle: 'Người nhận tin',
    searchPlaceholder: 'Tìm email / tên',
    filterAll: 'Tất cả',
    filterActive: 'Đang nhận',
    filterInactive: 'Đã hủy',
    importTitle: 'Import email',
    importHint: 'Mỗi dòng một email. Tự sửa gmail.con / gmial.com. File txt hoặc CSV cột đầu là email.',
    importTextPlaceholder: 'email1@gmail.com\nemail2@yahoo.com',
    importFile: 'Hoặc chọn file',
    importButton: 'Import',
    importing: 'Đang import…',
    importResult: 'Hợp lệ {parsed}: thêm {created}, kích hoạt lại {reactivated}, đã có {skipped}. Sửa gõ nhầm {corrected}. Không hợp lệ {invalid}. Trùng trong file {dup}.',
    exportCsv: 'Xuất CSV',
    composeTitle: 'Gửi chiến dịch',
    composeHint: 'Gửi tới mọi email đang nhận tin. Tôn trọng warmup và hủy nhận.',
    subjectLabel: 'Tiêu đề',
    bodyLabel: 'Nội dung',
    sendBroadcast: 'Gửi tới danh sách',
    confirmBroadcast: 'Gửi tới {count} email đang nhận tin?',
    broadcasting: 'Đang gửi…',
    broadcastOk: 'Đã gửi {sent}, bỏ qua {skipped}, lỗi {failed}.',
    noWorkspace: 'Chưa chọn workspace.',
    errorGeneric: 'Không thực hiện được.',
    errorSmtp: 'Chưa cấu hình SMTP.',
    errorWarmup: 'Hết hạn mức warmup hôm nay.',
    errorInvalidEmail: 'Email không hợp lệ.',
    statusSent: 'Đã gửi',
    statusFailed: 'Lỗi',
    statusSkipped: 'Bỏ qua',
    colEmail: 'Email',
    colName: 'Tên',
    colSource: 'Nguồn',
    colStatus: 'Trạng thái',
    colWhen: 'Đăng ký',
    unsubscribe: 'Hủy nhận',
    active: 'Đang nhận',
    inactive: 'Đã hủy',
  },
  partnerMessagingAi: {
    panelTitle: 'Trợ lý AI tự động',
    panelSubtitle:
      'Sau tin khách hệ thống chờ bạn trong khoảng thời gian cấu hình; hết giờ mà chưa trả lời thì AI dùng chính sách shop, giọng điệu và danh mục hàng trong kho để tư vấn. Một số tin được xử lý không qua model (danh sách đặt mua, hướng dẫn mua trong chat…).',
    tabSettings: 'Cài đặt',
    tabInventory: 'Hàng trong kho',
    tabUsage: 'Token API',
    usagePeriodLabel: 'Khoảng',
    usagePeriodDay: 'Ngày',
    usagePeriodWeek: 'Tuần',
    usagePeriodMonth: 'Tháng',
    usagePeriodScopeDay: 'trong 24 giờ qua',
    usagePeriodScopeWeek: 'trong 7 ngày gần nhất',
    usagePeriodScopeMonth: 'trong 30 ngày gần nhất',
    usageRangeModeLabel: 'Cách xem',
    usageRangeModeRolling: 'Theo khoảng lăn',
    usageRangeModeCalendar: 'Chọn ngày (giờ Việt Nam)',
    usageCalendarFromLabel: 'Từ ngày',
    usageCalendarToLabel: 'Đến ngày',
    usagePeriodScopeCalendar: 'từ {from} đến {to} (giờ Việt Nam, cả hai ngày tính trọn)',
    usagePresetToday: 'Hôm nay',
    usagePresetYesterday: 'Hôm qua',
    usagePresetThisWeek: 'Tuần này',
    usagePresetLastWeek: 'Tuần trước',
    usagePresetThisMonth: 'Tháng này',
    usagePresetLastMonth: 'Tháng trước',
    usagePresetYear: 'Năm nay',
    usagePresetAll: 'Tất cả',
    usageCreditHeroKicker: 'Đã trừ credit',
    usageCreditHeroHint:
      'Credit đã trừ trên ví chủ shop (giáo trình, English coach…) và logo. Không phải tiền gọi API.',
    usageApiHeroKicker: 'API chưa trừ credit',
    usageApiHeroHint:
      'Ước tính tiền nhà cung cấp (₫) cho LLM, tạo ảnh và embedding. Shop không bị trừ ví cho các lần gọi này.',
    usageApiEmbedImageLine: 'Embedding ảnh',
    usageApiEmbedTextLine: 'Embedding chữ',
    usageApiModelTableNote:
      'Bảng model bên dưới là LLM và tạo ảnh. Embedding được cộng vào tổng API phía trên, không nằm trong bảng đó.',
    usageColYear: 'Năm',
    usageCreditTypeFromImage: 'Giáo trình — tạo từ ảnh',
    usageCreditTypeSlideVerify: 'Giáo trình — kiểm tra đề xuất slide',
    usageCreditTypeLessonSlides: 'Giáo trình — tạo slide tiết',
    usageCreditTypeInfographic: 'Giáo trình — infographic',
    usageCreditTypeMonthlyCurriculum: 'Gói tháng — giáo trình',
    usageCreditTypeEnglishLiveStart: 'Học ngoại ngữ — bắt đầu live',
    usageCreditTypeEnglishLiveUnlock: 'Học ngoại ngữ — mở thêm lượt live',
    usageCreditTypeEnglishPreset: 'Học ngoại ngữ — bài có sẵn',
    usageSectionCreditTitle: 'Trừ credit (ví & logo workspace)',
    usageSectionCreditIntro:
      'Các khoản đã trừ số dư trên tài khoản: nhật ký ví (giáo trình, English coach, …) và phí chuẩn hóa logo shop — khác với nhóm chỉ ghi nhận token API phía dưới.',
    usageSectionApiTitle: 'Gọi API (token / ảnh / embedding)',
    usageSectionApiIntro:
      'LLM inbox, tạo ảnh Nano Banana, embedding ảnh/văn bản, suy chất liệu từ ảnh sản phẩm… — thống kê theo usage đã ghi, không đi qua ví như phần trên.',
    tokenUsageIntro:
      'Khoảng {scope} (giờ Việt Nam). Thẻ vàng là credit đã trừ. Thẻ xanh là ước tính tiền API, shop không bị trừ ví.',
    tokenUsageEmpty: 'Chưa có lần gọi API nào trong khoảng này.',
    tokenUsageColProvider: 'Nhà cung cấp',
    tokenUsageColModel: 'Model',
    tokenUsageColCalls: 'Số lần gọi',
    tokenUsageColPrompt: 'Token đầu vào',
    tokenUsageColCompletion: 'Token đầu ra',
    tokenUsageColTotal: 'Tổng token',
    tokenUsageColEstimatedCost: 'Ước tính (₫)',
    tokenUsageCostDisclaimer:
      'Ước tính theo bảng giá Gemini, DeepSeek và OpenAI (USD/1M token). Dòng gom nhiều lần gọi dùng bậc thấp. Model chưa có trong bảng dùng gemini-3-flash-preview. Tỷ giá: env PARTNER_AI_TOKEN_COST_USD_TO_VND.',
    tokenUsageEstimatedTotalLabel: 'Tổng ước tính (khoảng {amount} ₫)',
    tokenUsageKpiAvg: 'Trung bình mỗi lần gọi',
    tokenUsageColShare: 'Tỷ lệ',
    tokenUsageDetailMismatchNote:
      'Cộng các dòng chi tiết đang hiện là {detailAmount}. Tổng kỳ là {periodAmount}. Bảng chi tiết chỉ giữ 250 lần gọi mới nhất.',
    tokenUsageDetailEstimatedTotalLabel: 'Cộng các dòng chi tiết (khoảng {amount} ₫)',
    tokenUsageByKindTitle: 'Theo loại gọi (usage_kind)',
    tokenUsageByKindIntro:
      'Gom tất cả lần ghi token LLM: inbox (job hội thoại), suy chất liệu, tạo ảnh inbox, v.v.',
    tokenUsageByDayTitle: 'Theo ngày (giờ Việt Nam)',
    tokenUsageByDayIntro: 'Tổng token và số lần gọi từng ngày theo lịch giờ Việt Nam.',
    tokenUsageColDay: 'Ngày',
    tokenUsageCostByKindAndModelTitle: 'Chi tiết theo nhánh và model',
    tokenUsageCostByKindAndModelIntro:
      'Mỗi dòng là một cặp usage_kind + model; chi phí ước tính (₫) cộng từ token đã gom.',
    tokenUsageCostByWeekTitle: 'Theo tuần (từ thứ Hai)',
    tokenUsageCostByWeekIntro:
      'Gộp các ngày trong khoảng đã chọn theo tuần lịch giờ Việt Nam (tuần bắt đầu thứ Hai).',
    tokenUsageColWeekStart: 'Tuần từ',
    tokenUsageCostByMonthTitle: 'Theo tháng',
    tokenUsageCostByMonthIntro: 'Gộp theo tháng lịch giờ Việt Nam (YYYY-MM) trong khoảng đã chọn.',
    tokenUsageColMonthUtc: 'Tháng',
    tokenUsageCostTablesNote:
      'Có thêm cột chi phí ước tính (₫) theo nhánh, ngày, tuần và tháng; cùng cách tính với tổng kỳ.',
    usageSliceOverview: 'Theo việc',
    usageSliceTime: 'Theo thời gian',
    usageSliceCalls: 'Từng lần gọi',
    usageSliceMedia: 'Ảnh và embedding',
    usageDetailApiTitle: 'Chi tiết từng lần gọi',
    usageDetailApiIntro:
      'Mỗi dòng là một lần gọi đã ghi — hội thoại, suy chất liệu hoặc tạo ảnh. Bảng giữ 250 lần mới nhất.',
    usageDetailColTime: 'Thời điểm',
    usageDetailColUsageKind: 'Nhánh',
    usageTokenKindInbox: 'LLM hội thoại',
    usageTokenKindMaterialInfer: 'Suy chất liệu (ảnh SP)',
    usageTokenKindLandingImage: 'Ảnh chất liệu landing',
    usageDetailEmpty: 'Chưa có lần gọi chi tiết trong khoảng này.',
    usageCreditLedgerTitle: 'Trừ credit (nhật ký ví — spend có ghi nhận)',
    usageCreditLedgerIntro:
      'Các khoản dùng cơ chế trừ idempotent trên tài khoản của bạn (ví dụ giáo trình, English coach). Khác với phần thống kê token API ở khối bên dưới.',
    usageCreditLedgerEmpty: 'Không có khoản trừ nào trong khoảng thời gian.',
    usageCreditColType: 'Loại (charge_type)',
    usageCreditColAmount: 'Tổng credit',
    usageCreditColCount: 'Số lần',
    usageCreditDetailTitle: 'Chi tiết các khoản trừ gần nhất',
    usageCreditColWhen: 'Lúc',
    usageCreditColSingle: 'Credit',
    usageLogoCreditTitle: 'Chuẩn hóa logo (workspace shop)',
    usageLogoCreditIntro: 'Trừ credit trực tiếp khi tạo/chỉnh logo brand; không đi qua bảng nhật ký spend ở trên.',
    usageLogoCreditCappedNote:
      'Bảng dưới là các lần gần nhất. Số trên thẻ vàng là tổng đủ trong khoảng đang xem.',
    usageLogoCreditEmpty: 'Chưa có lần chuẩn hóa logo có trừ credit trong khoảng này.',
    usageLogoColModel: 'Model',
    usageLogoColStatus: 'Trạng thái',
    usageNoOwnerHint: 'Workspace chưa gắn chủ tài khoản — không thống kê nhật ký trừ credit trên ví.',
    usageEmbedImageTitle: 'Embedding ảnh (Gemini) — tạo vector',
    usageEmbedImageIntro:
      'Mỗi lần gọi API embedContent cho ảnh: đồng bộ vector kho (inventory_sync) hoặc khách gửi ảnh tìm hàng (guest_image_search). Token lấy từ usageMetadata của Google, nếu thiếu thì ước lượng (xem GEMINI_IMAGE_EMBED_FALLBACK_TOKENS).',
    usageEmbedImageEmpty: 'Chưa có lần embed ảnh ghi nhận trong khoảng này.',
    usageEmbedTextTitle: 'Embedding văn bản (Gemini) — vector tìm kiếm',
    usageEmbedTextIntro:
      'Mỗi lần gọi API embedContent cho văn bản: đồng bộ vector kho (inventory_sync) hoặc embed tin khách để tìm hàng theo ngữ nghĩa (customer_query). Token lấy từ usageMetadata của Google.',
    usageEmbedTextEmpty: 'Chưa có lần embed văn bản ghi nhận trong khoảng này.',
    usageEmbedTextSourceQuery: 'Tin khách (tìm SP theo ngữ nghĩa)',
    usageEmbedColSource: 'Nguồn',
    usageEmbedSourceInventory: 'Đồng bộ kho',
    usageEmbedSourceGuest: 'Khách gửi ảnh (tìm SP)',
    usageEmbedColPromptSum: 'Tổng token (prompt)',
    usageEmbedColTotalSum: 'Tổng token (billable)',
    usageEmbedDetailTitle: 'Chi tiết từng lần embed',
    usageEmbedColInventoryId: 'Mã dòng kho',
    usageImageGenTitle: 'Nano Banana — tạo ảnh (inbox khách)',
    usageImageGenIntro:
      'Nano Banana là lối gọi nội bộ cho pipeline Gemini tạo ảnh (model gemini-3-pro-image). Cả hai nhánh — ảnh chi tiết chất liệu/màu và ảnh thực tế / đời thường — đều lấy một ảnh sản phẩm trong kho làm đầu vào và model sinh một ảnh mới từ ảnh đó (không chỉ tái dùng file gốc). Mỗi lần gọi API sinh ảnh mới và lưu URL vào kho — cùng khoảng thời gian với bảng token LLM phía trên. Ảnh đã cache trong kho không tạo lại nên không tính thêm.',
    usageImageGenEmpty: 'Chưa có lượt tạo ảnh Nano Banana ghi nhận trong khoảng này.',
    usageImageGenColKind: 'Loại ảnh',
    usageImageGenKindMaterial: 'Chi tiết chất liệu / màu',
    usageImageGenKindRealUse: 'Ảnh thực tế / feedback khách',
    usageImageGenColCalls: 'Số lần gọi API',
    usageImageGenColTotalTokens: 'Tổng token (ước lượng billable)',
    usageImageGenTotalCallsLabel: 'Tổng lượt tạo ảnh (Nano Banana)',
    usageNanoBananaBadge: 'Nano Banana',
    usageNanoBananaModelHint: 'gemini-3-pro-image · inbox',
    usageNanoBananaStatCalls: 'Lượt gọi tạo ảnh: {calls}',
    usageNanoBananaStatTokens: 'Tổng token (billable ước lượng): {tokens}',
    enableLabel: 'Bật trả lời tự động',
    enableHint: 'Khi tắt, chỉ còn tin nhắn thủ công từ bạn.',
    delayLabel: 'Chờ trước khi AI trả lời (giây)',
    delayHint:
      '0–30 giây: chờ trước khi lên lịch xử lý câu cần model AI (sau tin khách; không cộng thêm sau khi model đã trả lời). Mặc định 0. Nếu bạn trả lời trước, AI sẽ không gửi.',
    typingMinLabel: 'Độ trễ gõ tối thiểu (ms)',
    typingMaxLabel: 'Độ trễ gõ tối đa (ms)',
    typingHint:
      'Độ trễ ngẫu nhiên (ms) trước khi gửi tin điều phối tự động không đi qua model LLM (ví dụ gợi ý đặt mua, hướng dẫn mua trong chat). Tin DeepSeek không dùng bước này sau khi model đã trả kết quả. Đặt cả hai 0 để tắt.',
    productConsultationContextLabel: 'Ngữ cảnh & hướng dẫn AI của shop',
    productConsultationContextHint:
      'Cách cọc (có cọc hay không, %) AI chỉ đọc ô này, không lấy từ Cài đặt thanh toán. Ghi thời gian giao sau khi shop gửi, đổi trả, giọng điệu, cách chốt. Không bịa % cọc của shop khác.',
    productConsultationContextPlaceholder:
      'Ví dụ: giọng lịch sự, xưng em — anh/chị. Hàng thường giao 7–12 ngày sau khi shop gửi. Đổi size 1 lần nếu không vừa số đo. Shop không cọc thì ghi rõ; nếu có cọc thì ghi đúng % và điều kiện trong ô này. Hàng sale không đổi trả…',
    afterSalesReturnAddressLabel: 'Địa chỉ nhận hàng hoàn / đổi size / trả hàng',
    afterSalesReturnAddressHint:
      'Địa chỉ shop nhận khi khách gửi hàng hoàn, đổi size hoặc trả hàng. AI sẽ gửi địa chỉ này trong chat hậu mãi. Để trống thì AI vẫn hướng dẫn quy trình, không tự bịa địa chỉ.',
    afterSalesReturnAddressPlaceholder:
      'Ví dụ: 188 Fashion — số …, phường …, quận …, Hà Nội. SĐT nhận hàng: …',
    shippingLookupTitle: 'Cổng API tra cứu vận chuyển (web shop)',
    shippingLookupHint:
      'NanoAI gọi API này từ máy chủ (không lộ key) khi khách gửi mã đơn, SĐT hoặc mã vận. Điền URL + key shop cấp. Xem hướng dẫn tích hợp để web shop triển khai cùng contract.',
    shippingLookupUrlLabel: 'URL tra cứu vận chuyển',
    shippingLookupUrlPlaceholder: 'https://188.com.vn/api/v1/shipping/lookup',
    shippingLookupKeyLabel: 'API key (shop cấp cho NanoAI)',
    shippingLookupKeyHint:
      'Header X-Api-Key hoặc Authorization Bearer. Để trống khi lưu nếu đã có key. Không đưa key vào frontend public.',
    shippingLookupKeyPlaceholder: 'Dán key mới — để trống để giữ key đã lưu',
    shippingLookupKeyConfigured: 'Đã lưu API key.',
    shippingLookupKeyMissing: 'Chưa có API key.',
    shippingLookupTestButton: 'Thử kết nối',
    shippingLookupClearKey: 'Xóa key',
    shippingLookupGuideLink: 'Hướng dẫn tích hợp cổng vận chuyển',
    disclosureToggle: 'Thêm dòng công bố tin nhắn từ AI',
    disclosureSuffixLabel: 'Nội dung công bố (cuối tin)',
    disclosureSuffixHint: 'Hiển thị ở cuối mỗi tin AI gửi để khách biết đây là trợ lý tự động.',
    saveSettings: 'Lưu cài đặt',
    loadError: 'Không tải được cấu hình AI.',
    faqKeywordsLabel: 'Từ khóa kích hoạt',
    faqKeywordsHint: 'Phân tách bằng dấu phẩy hoặc xuống dòng.',
    faqAnswerLabel: 'Câu trả lời',
    faqSortLabel: 'Thứ tự',
    faqActiveLabel: 'Đang dùng',
    inactiveBadge: 'Tắt',
    addFaq: 'Thêm FAQ',
    saveRow: 'Lưu',
    deleteRow: 'Xóa',
    cancelEdit: 'Hủy',
    inventoryName: 'Tên hàng / sản phẩm',
    inventorySku: 'Mã SKU (tuỳ chọn)',
    inventoryDesc: 'Size (JSON)',
    inventoryStock: 'Màu sắc (JSON)',
    inventoryPrice: 'Giá (ghi chú text)',
    inventorySort: 'Thứ tự',
    inventoryImageUrl: 'Ảnh sản phẩm (URL)',
    inventoryImageUrlHint:
      'Dán link ảnh công khai bắt đầu bằng https:// (ví dụ ảnh trên drive, CDN, website). Hệ thống đưa URL vào ngữ cảnh AI; AI có thể gửi lại link cho khách.',
    inventoryProductUrl: 'Link trang sản phẩm (URL)',
    inventoryProductUrlHint:
      'Trang chi tiết trên website shop (https://…). Dùng trong kết quả tìm kiếm bằng ảnh và cột Excel “Link trang sản phẩm”.',
    inventoryProductVideoUrl: 'Video sản phẩm (URL)',
    inventoryProductVideoUrlHint:
      'Link YouTube (xem / embed) hoặc URL https://… tới file .mp4 / player CDN. Cùng cột “Video sản phẩm” trong Excel.',
    inventoryOpenProductPage: 'Mở trang sản phẩm',
    inventoryOpenProductVideo: 'Mở video',
    inventoryListCount: '{n} sản phẩm trong danh sách',
    inventoryListScrollHint: '↔ Cuộn ngang để xem đủ cột',
    inventoryColId: 'ID',
    inventoryColWeb: 'Web',
    inventoryColMainImage: 'Ảnh đại diện',
    inventoryColGallery: 'Thư viện ảnh',
    inventoryColDetailImages: 'Ảnh chi tiết SP',
    inventoryColSlug: 'Slug',
    inventoryColBrand: 'Thương hiệu',
    inventoryColQty: 'Tồn',
    inventoryColStatus: 'Trạng thái',
    inventoryColSourceStock: 'Nguồn hàng',
    inventoryColImageI18n: 'Ảnh i18n',
    inventoryColActions: 'Thao tác',
    inventoryDeleteSelected: 'Xóa ({n})',
    inventoryDeleteSelectedBusy: 'Đang xóa...',
    inventoryDeleteSelectedConfirm: 'Xóa {n} sản phẩm đang chọn?',
    inventoryDeleteSelectedOk: 'Đã xóa {n} sản phẩm',
    inventoryDeleteSelectedFailed: 'Không xóa được sản phẩm nào',
    inventoryStatusShown: 'Hiển thị',
    inventoryStatusHidden: 'Ẩn',
    inventoryViewWeb: 'Xem web',
    inventoryViewDetail: 'Chi tiết',
    inventoryDetailTitle: 'Chi tiết sản phẩm',
    inventoryDetailBack: 'Quay lại danh sách',
    inventoryDetailLoading: 'Đang tải thông tin sản phẩm…',
    inventoryDetailFailed: 'Không tải được thông tin sản phẩm.',
    inventoryDetailEmbeddingOmitted: 'Vector embedding ảnh và chữ được lưu trong kho nhưng không in ra trang này.',
    inventoryEmptyCell: '—',
    inventoryClearanceBadge: 'Kho thanh lý',
    inventoryGuestConsultLink: 'Mở chat tư vấn',
    inventoryGuestConsultLinkHint:
      'Link trang chat NanoAI kèm ảnh & ngữ cảnh mặt hàng (đặt vào website, QR, quảng cáo). Khách mở sẽ tự gửi tin tư vấn kèm ảnh.',
    inventoryGuestConsultLinkNeedSave: 'Lưu mặt hàng trước để có link chat đầy đủ.',
    inventoryGuestConsultLinkCopied: 'Đã copy link chat.',
    inventoryConsultNote: 'Ghi chú khi tư vấn',
    inventoryConsultNoteHint:
      'Mô tả ngắn hiển thị trên web shop + ghi chú AI tư vấn (bảo hành, giao hàng, KM…).',
    inventoryDescHint: 'JSON mảng size, vd: ["S","M","L","XL"] hoặc ["38","39","40"]. Dùng cho chọn size trên shop.',
    inventoryStockHint:
      'JSON mảng màu + ảnh, vd: [{"name":"Đen","img":"https://..."}]. Dùng cho chọn màu trên shop.',
    inventoryMaterialNote: 'Mô tả chi tiết sản phẩm',
    inventoryMaterialNoteHint:
      'Mô tả dài trên trang shop (nhiều đoạn, xuống dòng). Chất liệu, form, bảo quản, đi kèm…',
    inventoryMaterialDetailImageUrl: 'Ảnh chi tiết chất liệu (URL)',
    inventoryMaterialDetailImageUrlHint:
      'Ảnh cận cảnh vải, da, đế giày… Hiển thị trong gallery và mục ảnh chi tiết shop.',
    inventoryRealUseImageUrl: 'Ảnh thực tế 1 (URL)',
    inventoryRealUseImageUrlHint: 'Ảnh mặc / sử dụng thực tế — gallery shop.',
    inventoryRealUseImageUrl2: 'Ảnh thực tế 2 (URL)',
    inventoryRealUseImageUrl2Hint: 'Góc chụp lifestyle bổ sung — gallery shop.',
    inventoryRemarketingId: 'Id remarketing',
    inventoryRemarketingIdHint: 'Mã content/remarketing (Meta/Google) — dùng đồng bộ catalog và marketing.',
    inventoryFieldsGuide:
      'Trường shop web: Size/Màu (JSON), mô tả ngắn (ghi chú tư vấn), mô tả chi tiết, ảnh chính + ảnh chi tiết/thực tế, video. Mọi dòng trong danh sách kho đều được đưa vào ngữ cảnh AI; muốn AI không nhắc tới một mặt hàng thì xóa dòng đó hoặc bỏ khỏi file nhập Excel. File mẫu có cột «Trạng thái»: 1 = thêm/cập nhật, 0 = xóa (khớp Mã SKU hoặc tên).',
    inventoryOpenApiLink: 'Hướng dẫn tích hợp API',
    inventoryOpenApiHint:
      'Backend website shop có thể đẩy kho vào NanoAI bằng JSON (chuẩn Open Catalog, tên trường gần Shopee). Cùng khóa Bearer với API tìm ảnh; không cần Vision.',
    listingImportTitle: 'Cào listing Taobao / 1688',
    listingImportIntro:
      'Dán HTML listing Taobao/Tmall/1688 (cùng mặt admin 188), chọn dòng, lấy thông tin qua Vipomall/PandaMall, rồi đăng lên kho shop. Mọi workspace cùng một engine — không khóa slug 188.',
    listingImportMajorBrandDropped:
      'Đã loại {n} sản phẩm vì tên chứa thương hiệu lớn ({brands}). Không đưa vào danh sách cào để tránh chính sách hàng giả.',
    listingImportCookieTitle: 'Cookie scrape + tài khoản PandaMall',
    listingImportCookieHint:
      'Dán JSON cookie Chrome (EditThisCookie / Cookie-Editor) khi đã đăng nhập vipomall.vn / pandamall.vn. Không dùng cookie shop NanoAI.',
    listingImportCookiePaste: 'JSON cookie',
    listingImportCookieSave: 'Lưu cookie',
    listingImportCookieClear: 'Xóa cookie workspace',
    listingImportPandamallUser: 'Tài khoản PandaMall',
    listingImportPandamallPass: 'Mật khẩu PandaMall',
    listingImportPandamallPassKeep: 'Để trống = giữ mật khẩu đã lưu',
    listingImportDraftEditHint: 'Sửa tên/danh mục trên modal này rồi đăng, hoặc dùng bảng Kho hàng bên dưới.',
    listingImportProductsButton: 'Chọn để đăng web…',
    listingImportProductsButtonBusy: 'Đang tải nháp…',
    listingImportProductsButtonTitle:
      'Mở danh sách nháp đã crawl xong — chọn rồi đăng lên cửa hàng (cùng luồng Import 1688).',
    listingImportProductsSubmit: 'Import {n} sản phẩm',
    listingImportProductsSubmitting: 'Đang import ({done}/{total})…',
    listingImportExcelButton: 'Import Excel dữ liệu SP',
    listingImportExcelButtonBusy: 'Đang import…',
    listingImportExcelButtonTitle:
      'Chọn file .xlsx dữ liệu sản phẩm (cùng mẫu «Tải Excel nhập web») để tạo/cập nhật sản phẩm trên web. Trùng id/SKU thì cập nhật; listed=0 thì xóa; không xóa hàng không có trong file.',
    listingImportExcelUploading: 'Đang tải file lên server…',
    listingImportExcelUploadingLarge: 'Đang tải file ({mb} MB)… File lớn có thể vài phút.',
    listingImportExcelUploadPct: 'Đang tải lên {pct}% ({loaded} / {total} MB)',
    listingImportExcelProcessing: 'Đã nhận file, đang xử lý trên server (file lớn có thể vài phút)…',
    listingImportExcelCancel: 'Hủy ngay',
    listingImportExcelCancelling: 'Đang hủy…',
    listingImportExcelHideTrack: 'Ẩn theo dõi',
    listingImportExcelClose: 'Đóng',
    listingImportExcelSuccess: 'Import xong: {inserted} mới, {updated} cập nhật, {skipped} bỏ qua (trùng mã 1688/Tmall){deleted}',
    listingImportExcelSuccessDeleted: ', {n} đã xóa',
    listingImportExcelFailedTitle: 'Import thất bại',
    listingImportExcelFailedToast: 'Import lỗi — xem chi tiết phía dưới ô Import.',
    listingImportExcelOkTitle: 'Import xong',
    listingImportExcelDoneTitle: 'Import xong — có cảnh báo',
    listingImportExcelWarnings: 'Có {n} dòng cần rà soát.',
    listingImportExcelCancelTitle: 'Import đã hủy',
    listingImportExcelCancelBody: 'Đã hủy lúc đang tải file. Các dòng chưa ghi thì không vào kho.',
    listingImportExcelCancelToast: 'Đã hủy import Excel.',
    sourceStockTitle: 'Kiểm tra nguồn hàng',
    sourceStockIntro:
      'Kiểm tra hết/còn hàng trên nguồn chạy trên máy chủ: daemon trong process Node, xếp từng SP và ghi vào DB. Env chính SOURCE_STOCK_CHECK_ENABLED (mặc định bật; đặt false và khởi động lại để tắt), cùng SOURCE_STOCK_CHECK_* (interval, stale…). Thứ tự Vipomall → PandaMall → CSSBuy. Hết hàng hoặc còn hàng thì dừng. Chỉ khi nền đang đọc bị Cloudflare / CAPTCHA mới chuyển nền sau. Cả ba bị chặn thì worker dừng hẳn, ghi blocked và gửi email quản trị shop. Bật lại bằng nút tiếp tục trên trang này. Tab này chỉ là dashboard.',
    sourceStockApiError: 'Lỗi API kiểm tra nguồn',
    sourceStockClose: 'Đóng',
    sourceStockDomainLabel: 'Góc nhìn thống kê (batch)',
    sourceStockDomainCssbuy: 'cssbuy.com — Playwright PDP',
    sourceStockDomainVipomall: 'vipomall.vn — gương 1688',
    sourceStockTestHeading: 'Thử PDP theo link (không ghi DB)',
    sourceStockTestHint:
      'Dán 1688 / Taobao / Tmall / CSSBuy / Vipomall / PandaMall. Worker chạy Vipomall trước, bị Cloudflare/CAPTCHA mới sang PandaMall, rồi mới sang CSSBuy. Hết hàng hoặc còn hàng thì dừng. Có thể chậm khi phải mở nền sau. Không ghi kho.',
    sourceStockTestRunning: 'Đang chạy…',
    sourceStockTestRun: 'Chạy thử',
    sourceStockTestPlaceholder: 'https://detail.1688.com/offer/… · cssbuy.com · vipomall.vn/san-pham/…',
    sourceStockEligible: 'Hợp miền worker',
    sourceStockIneligible: 'Ngoài miền worker',
    sourceStockMerged: 'Kết quả dùng (một PDP — như worker)',
    sourceStockWorkerHeading: 'Worker PDP · Vipomall → PandaMall → CSSBuy',
    sourceStockOn: 'bật',
    sourceStockOff: 'tắt',
    sourceStockPauseFlag: 'Cờ tạm dừng (DB)',
    sourceStockDaemon: 'Luồng source-stock-checker trong process này',
    sourceStockRunning: 'đang chạy',
    sourceStockIdle: 'đang nghỉ',
    sourceStockWorkerLoading: 'Đang đọc trạng thái worker…',
    sourceStockWriting: 'Đang ghi…',
    sourceStockPause: 'Tạm dừng (DB)',
    sourceStockResume: 'Chạy tiếp (DB)',
    sourceStockPausedOk: 'Đã tạm dừng worker của workspace này.',
    sourceStockResumedOk: 'Đã tiếp tục worker của workspace này.',
    sourceStockChecking: 'Đang chạy',
    sourceStockCheckingHint: 'Ghi vào DB khi worker bước vào scrape (mọi process đọc chung).',
    sourceStockCheckingEmpty: 'Không có SP đang «checking» trên snapshot — có thể worker đang nghỉ giữa chu kỳ hoặc vừa xong và chưa kịp vào PDP kế.',
    sourceStockLastDone: 'Vừa chạy xong',
    sourceStockLastDoneHint: 'PDP kết thúc gần nhất đã commit trạng thái.',
    sourceStockLastDoneEmpty: 'Chưa ghi «vừa xong» (chưa có lần scrape commit / worker mới restart).',
    sourceStockUpcoming: 'Chuẩn bị chạy tiếp',
    sourceStockUpcomingHint: 'Ưu tiên FIFO hàng chờ RAM process này, rồi SP đến hạn theo DB.',
    sourceStockUpcomingEmpty: 'FIFO RAM trống và không còn dòng đến hạn phù hợp trong bản preview (hoặc đang chờ TTL).',
    sourceStockRefreshingQueue: 'Đang đếm queue…',
    sourceStockRefreshQueue: 'Làm mới queue',
    sourceStockRefreshingReport: 'Đang tải BC…',
    sourceStockRefreshReport: 'Làm mới báo cáo 30 ngày',
    sourceStockResetPdp: 'Reset kiểm tra PDP (toàn phạm vi)',
    sourceStockStatTotal: 'Tổng phạm vi',
    sourceStockStatEligible: 'Đến lượt ngay',
    sourceStockStatTraffic: 'PDP trong đến lượt',
    sourceStockStatCooldown: 'Chờ TTL',
    sourceStockStatNever: 'Chưa batch lần nào',
    sourceStockStatRescan: 'Đến lượt sau TTL',
    sourceStockStatNoPdp: 'Đến lượt không PDP',
    sourceStockTtlHint: 'TTL cổ điển {n} ngày.',
    sourceStockReportHeading: 'Báo cáo cửa sổ {n} ngày',
    sourceStockCountTtl: 'TTL batch trong cửa sổ',
    sourceStockCountChecked: 'Đã có checked_at',
    sourceStockCountOos: 'Cờ hết trong cửa sổ',
    sourceStockCountIn: 'Cờ còn trong cửa sổ',
    sourceStockCountQtyPos: 'Sau KT: tồn > 0',
    sourceStockCountQtyZero: 'Sau KT: tồn ≤ 0',
    sourceStockOosTable: 'Mẫu: cờ hết hàng (out_of_stock) trong cửa sổ',
    sourceStockSelectAll: 'Chọn hết',
    sourceStockClearSel: 'Bỏ chọn',
    sourceStockDeleteDb: 'Xóa DB',
    sourceStockClearFlag: 'Gỡ cờ',
    sourceStockRecheck: 'PDP lại',
    sourceStockDeleteAllWindow: 'Xóa DB (tất cả)',
    sourceStockClearAllWindow: 'Gỡ cờ (tất cả)',
    sourceStockRecheckAllWindow: 'PDP lại (tất cả)',
    sourceStockColName: 'Tên',
    sourceStockColQty: 'Tồn',
    sourceStockOosEmpty:
      'Không có sản nào thỏa: trong cửa sổ 30 ngày + source_stock_status = out_of_stock. Nếu vừa kiểm tra xong — bấm «Làm mới báo cáo 30 ngày». Luôn gắn cờ lên đúng SP được chọn trong hàng chờ.',
    sourceStockInTable: 'Mẫu: cờ còn hàng (in_stock) trong cửa sổ',
    sourceStockInEmpty: 'Không có dòng trong phạm vi.',
    sourceStockTtlTable: 'Mẫu: TTL batch gần nhất trong cửa sổ',
    sourceStockTtlEmpty: 'Không có dòng trong phạm vi.',
    sourceStockResetTitle: 'Xác nhận reset kiểm tra PDP toàn phạm vi?',
    sourceStockResetBody:
      'Đặt source_stock_status về unknown, xóa source_stock_checked_at, source_stock_next_check_at, source_stock_check_platform và ghi chú lỗi cho mọi SP trong phạm vi link đang hiển thị.',
    sourceStockResetType: 'Gõ',
    sourceStockCancel: 'Hủy',
    sourceStockResetting: 'Đang reset…',
    sourceStockResetConfirm: 'Đồng ý — reset',
    sourceStockResetOk: 'Đã reset {n} sản phẩm.',
    sourceStockDeleteTitle: 'Xóa vĩnh viễn {n} sản khỏi DB cửa hàng?',
    sourceStockDeleteBody:
      'Xóa theo khóa inventory id — không hoàn tác. Xóa DB trước, dọn Bunny CDN sau. Gặp timeout/502 sẽ tạm dừng khoảng 12 giây rồi tự xóa tiếp.',
    sourceStockDeleting: 'Đang xóa…',
    sourceStockDeleteConfirm: 'Đồng ý — xóa',
    sourceStockDeletedOk: 'Đã xóa {n} dòng.',
    sourceStockClearedOk: 'Đã xóa cờ hết hàng nguồn.',
    sourceStockRecheckOk: 'Đã đưa vào hàng kiểm lại.',
    sourceStockPlatformLabel: 'Nền',
    sourceStockLinkLabel: 'Liên kết',
    sourceStockStartedLabel: 'Bắt đầu',
    sourceStockStatusLabel: 'Trạng thái',
    sourceStockNormalizedLabel: 'Chuẩn hóa',
    sourceStockJustNow: 'vừa ghi',
    sourceStockMinutesAgo: '{n} phút trước',
    sourceStockHoursAgo: '{n} giờ trước',
    sourceStockDaysAgo: '{n} ngày trước',
    sourceStockReadMore: 'Đọc thêm — TTL batch, PDP traffic, chặn / captcha, CSSBuy & Vipomall',
    sourceStockReadMoreP1:
      'Worker (khi SOURCE_STOCK_CHECK_ENABLED bật — mặc định vậy) chạy Vipomall trước, bị Cloudflare/CAPTCHA mới sang PandaMall, rồi mới sang CSSBuy. Hết hàng hoặc còn hàng thì dừng, không mở nền sau. Cả ba bị chặn mới dừng hẳn. Mỗi vòng một SP, nghỉ theo SOURCE_STOCK_CHECK_INTERVAL_SECONDS. Không cần mở tab này để duy trì luồng. Khi phản hồi blocked hoặc captcha, xử lý nguồn hoặc hạ tần suất trên server. error / fetch_error: không đánh dấu TTL batch và giữ đúng SP đó để thử lại.',
    sourceStockReadMoreP2:
      'PDP traffic lấy từ lượt xem trong cửa sổ ADMIN_SOURCE_BATCH_TRAFFIC_VIEW_WINDOW_DAYS; SP có traffic được ưu tiên. Nếu đã có admin_source_batch_scanned_at nhưng chưa qua ADMIN_SOURCE_BATCH_TRAFFIC_CHECK_GAP_DAYS thì không xếp hàng. SP không traffic vẫn theo TTL ADMIN_SOURCE_BATCH_SCAN_COOLDOWN_DAYS (= {n} ngày theo API hiện tại). Một lần chạy cần link đủ dài trong DB.',
    sourceStockReadMoreP3:
      'CSSBuy: .ty_button_btn6 Add to Cart / Buy now. Vipomall: button.button + cart_detail.svg «Thêm giỏ hàng». PandaMall: .btn-addcart / .btn-buynow (disabled vẫn còn hàng).',
    sourceStockFlowLabel: 'Luồng',
    sourceStockFlowValue: 'Theo DB (queue)',
    sourceStockFlowHint:
      'Worker máy chủ (mặc định bật): Vipomall → PandaMall → CSSBuy. Chỉ Cloudflare/CAPTCHA mới chuyển nền; cả ba bị chặn mới dừng.',
    sourceStockDomainHint: 'Bộ lọc báo cáo. Worker kiểm tra: Vipomall → PandaMall → CSSBuy; chỉ Cloudflare/CAPTCHA mới chuyển nền.',
    sourceStockCoerceCssbuy: 'CSSBuy (coerce)',
    sourceStockCoerceVipomall: 'Vipomall (coerce)',
    sourceStockCoercePandamall: 'PandaMall (coerce)',
    sourceStockBranchCssbuy: 'CSSBuy (Add to Cart / Buy now)',
    sourceStockBranchVipomall: 'Vipomall («Thêm giỏ hàng»)',
    sourceStockBranchPandamall: 'PandaMall («Thêm vào giỏ» / «Mua ngay»)',
    sourceStockBranchMerged: 'Kết quả dùng (một PDP — như worker)',
    sourceStockPauseOnDetail: 'BẬT — không scrape',
    sourceStockRamLabel: 'Hàng chờ RAM process',
    sourceStockCycleLabel: 'chu kỳ',
    sourceStockIdlePrefix: 'Hiện worker idle',
    sourceStockCommitFail: 'Commit bảng kho: chưa ghi được (hoặc lỗi ghi).',
    sourceStockCommitOk: 'Commit bảng kho: đã ghi (theo audit worker state).',
    sourceStockCommitUnknown: 'Commit bảng kho: chưa rõ — xem detail / đối chiếu.',
    sourceStockCommitWhen: 'Thời điểm audit',
    sourceStockCommitNone: 'Chưa có audit commit bảng kho — lần scrape đầu sau khi cập nhật sẽ có dòng trạng thái tại đây.',
    sourceStockMultiProcess: 'Nhiều tiến trình / VPS',
    sourceStockProgressHeading: 'Link PDP — tiến trình scrape',
    sourceStockUpcomingList: 'Các PDP xếp tiếp theo snapshot ({n} dòng)',
    sourceStockFinishedLabel: 'Hoàn tất',
    sourceStockQueueHeading: 'Tiến độ DB · đang bán',
    sourceStockCountHow: 'Cách đếm & thứ tự chọn',
    sourceStockCountHowBody:
      'Ưu tiên PDP traffic trong cửa sổ; trong mỗi nhóm: admin_source_batch_scanned_at chưa có đi trước → ai càng cũ càng được lấy → inventory id tăng dần. «Chờ TTL» gồm SP traffic chưa qua chờ-gap và SP không traffic chưa qua TTL cổ điển.',
    sourceStockTtlClassic: 'TTL cổ điển {n} ngày',
    sourceStockPdpGap: 'PDP gap {n}d',
    sourceStockPdpWindow: 'PDP cửa sổ {n}d',
    sourceStockReportExplain: 'Giải thích nhanh các cột đếm',
    sourceStockReportExplainBody:
      'Cùng phạm vi đang bán và link như queue. «Nền kết luận»: source_stock_check_platform (cssbuy / vipomall / pandamall). «TTL batch»: admin_source_batch_scanned_at trong cửa sổ. «Kiểm tra nguồn»: source_stock_checked_at trong cửa sổ. Hết / còn: theo source_stock_status và tồn.',
    sourceStockReportFrom: 'Từ',
    sourceStockReportNewestNote:
      'Danh sách mẫu: mới nhất trước, {n} SP/trang cho mỗi nhóm (phân trang riêng OOS / in_stock / TTL batch).',
    sourceStockReportUtc: '(UTC rolling)',
    sourceStockNoChecked: 'Không có checked_at trong cửa sổ.',
    sourceStockOosWhyTitle: 'Vì sao vừa «hết» nhưng bảng này vẫn trống, hoặc F5 là mất link?',
    sourceStockOosWhy1: 'Dữ liệu bền nằm ở bảng mẫu và kho (theo cờ và timestamp trong DB), không nhờ bảng tạm trên tab.',
    sourceStockOosWhy2:
      'Hàng chờ DB: mỗi lần kiểm tra ghi source_stock_checked_at và source_stock_status lên đúng inventory được lấy từ queue. Hết nguồn thì tồn ≤ 0 / out_of_stock; đọc OK thì in_stock; lỗi scrape thì error.',
    sourceStockOosWhy3:
      'Nếu đã commit nhưng bảng này chưa đổi: bấm «Làm mới báo cáo 30 ngày» và kiểm tra ô domain (cssbuy/vipomall).',
    sourceStockOosWhy4: 'Card «Sau KT: tồn ≤ 0» khác chỉ báo out_of_stock của bảng OOS — đừng so sánh một-một.',
    sourceStockColDbId: 'DB id',
    sourceStockColLinkDb: 'Link DB',
    sourceStockColVipomall: 'Link Vipomall (1688)',
    sourceStockColCssbuy: 'Link CSSBuy (quy đổi)',
    sourceStockColSku: 'Mã SP',
    sourceStockColPlatform: 'Nền kết luận',
    sourceStockColChecked: 'Kiểm tra nguồn',
    sourceStockColBatch: 'Batch TTL',
    sourceStockColPdp: 'PDP',
    sourceStockColActions: 'Thao tác',
    sourceStockViewPdp: 'Xem',
    sourceStockOpenClose: 'Mở / thu',
    sourceStockPageOn: '{shown} trên trang · {total} trong cửa sổ · trang {page}/{pages}',
    sourceStockPageFooter: 'Thứ tự mới nhất trước · trang {page} / {pages} · {size} SP/trang · tổng {total}',
    sourceStockSelectedOf: 'Đã chọn {selected} / {shown} trong bảng',
    sourceStockByMarks: 'Theo ô đánh dấu',
    sourceStockWindowOos: 'Cờ hết trong cửa sổ',
    sourceStockDeleteLine: 'Xóa khỏi DB…',
    sourceStockDeleteHint: 'Đúng là hết, gỡ SP shop',
    sourceStockClearLine: 'Gỡ cờ hết…',
    sourceStockClearHint: 'Đọc sai — giữ SP, mở tồn lại',
    sourceStockRecheckLine: 'Kiểm tra lại PDP',
    sourceStockRecheckHint: 'Hết vẫn cờ • còn thì báo',
    sourceStockServerTitle: 'Luồng chính: máy chủ',
    sourceStockServerBody:
      'Worker kiểm tra nguồn chạy trong process backend khi SOURCE_STOCK_CHECK_ENABLED=true (mặc định). Các ô đếm trên chỉ đọc DB đã được worker ghi — tần suất và sự cố chỉnh env và log trên máy chủ (tab không bắt đầu scrape tay).',
    sourceStockResetP1:
      'Sẽ đặt source_stock_status về unknown, xóa source_stock_checked_at, source_stock_next_check_at, source_stock_check_platform và ghi chú lỗi — cho tất cả sản trong phạm vi link như ô «Tiến độ DB» đang hiển thị ({domain}, active only).',
    sourceStockResetP2:
      'Bỏ qua sản đang queued / checking. Queue RAM chỉ một process nhận request được xóa — nếu nhiều worker, chỉ một instance được dọn hàng chờ.',
    sourceStockResetP3: 'Không đụng TTL batch (admin_source_batch_scanned_at) và không tự chỉnh tồn.',
    sourceStockResetPhraseNote: 'rồi mới được bấm reset (không phân biệt hoa thường, có hoặc không dấu).',
    sourceStockDeleteAndMore: 'và {n} mã khác trong cùng lần xóa.',
    sourceStockDeleteWaiting: 'Tạm dừng — sẽ tự xóa tiếp…',
    sourceStockDeleteRunning: 'Đang xóa khỏi DB…',
    sourceStockDeleteChunkNote: 'Đã xóa {deleted} sản · lô {index}/{total} ({size} mã/lô; Bunny dọn sau)',
    sourceStockDeleteRetryNote:
      'Gặp timeout/502 — chờ {sec}s rồi tự thử lại (lần {attempt}). Đã xóa {deleted} sản; không cần bấm lại.',
    sourceStockDeletePartial:
      'Đã xóa {done}/{total} sản rồi dừng (còn {left}). Đã tự thử lại {retries} lần sau mỗi 12s vẫn lỗi. {detail}',
    sourceStockQueueLoading: 'Đang đếm hàng chờ…',
    sourceStockQueueMissing: 'Không đọc được số đếm — bấm «Làm mới queue».',
    sourceStockReportLoading: 'Đang tải báo cáo…',
    sourceStockReportRetry: 'Thử lại',
    sourceStockReportEmpty: 'Chưa có dữ liệu báo cáo.',
    imageLocTitle: 'Bản địa hóa ảnh',
    imageLocIntro:
      'Xử lý ảnh cột O/P/Q/T cho sản phẩm chưa bản địa hóa. Trước đó Gemini 3.8 Flash kiểm tra logo hàng giả trên một file batch. Sản phẩm có logo không được xử lý ảnh và không vào nguồn cấp Google, Facebook, TikTok.',
    imageLocRefresh: 'Làm mới trạng thái',
    imageLocAiOffBanner: 'Công tắc mọi ảnh qua GPT đang tắt. Ảnh size, hướng dẫn giặt và bảng thông số của áo, quần, váy vẫn gọi GPT nếu có OPENAI_API_KEY. Ảnh khác vẽ local.',
    imageLocBulkHint: 'Giày, túi, phụ kiện và ảnh lookbook vẽ local. Ảnh size, hướng dẫn giặt hoặc bảng thông số của áo, quần, váy qua GPT, xóa ảnh người và ảnh sản phẩm, giữ bảng chữ, rồi lưu cho cùng shop Trung Quốc, shop này và danh mục cấp 2.',
    imageLocModeLabel: 'Sinh/sửa ảnh (chữ Trung → bản địa)',
    imageLocModeLocal: 'DeepSeek + vẽ local',
    imageLocModeLocalHint: 'Mọi ảnh: OCR → DeepSeek → vẽ local. Thời trang: bảng size, hướng dẫn giặt và bảng thông số đi GPT, cần OPENAI_API_KEY.',
    imageLocModeGemini: 'Gemini API (GEMINI_API_KEY)',
    imageLocModeGeminiHint: 'Bảng size, hướng dẫn giặt tẩy và bảng thông số mặc định dịch bằng Gemini rồi lưu. Cùng shop Trung Quốc, shop này và danh mục cấp 2 thì dùng ảnh đã lưu. Ảnh size có người mẫu thì xóa người mẫu, giữ số đo. Cần GEMINI_API_KEY.',
    imageLocModeOpenai: 'OpenAI GPT Image (OPENAI_API_KEY)',
    imageLocModeOpenaiHint: 'Mọi ảnh còn chữ Trung đi GPT Image. Thời trang thì bảng size, hướng dẫn giặt và bảng thông số xóa ảnh người và ảnh sản phẩm. Cần OPENAI_API_KEY.',
    imageLocNeedSelect: 'chọn SP trong bảng',
    imageLocAiOff: 'tạm tắt',
    imageLocCustomModel: 'Tùy chỉnh…',
    imageLocGeminiModel: 'Chọn nhanh model Gemini',
    imageLocGeminiModelHint: 'Để trống = model mặc định trên server (.env).',
    imageLocGeminiSize: 'Độ phân giải (imageSize)',
    imageLocGeminiSizeHint: 'Chỉ 2K và 4K.',
    imageLocEnvDefault: 'Mặc định (.env)',
    imageLocOpenaiModel: 'Chọn nhanh model GPT Image',
    imageLocOpenaiOut: 'Đầu ra — chất lượng & kích thước',
    imageLocLanguage: 'Ngôn ngữ bản địa',
    imageLocLangVi: 'Tiếng Việt',
    imageLocLangEn: 'English',
    imageLocLangTh: 'Thai',
    imageLocLangId: 'Indonesian',
    imageLocSelectedOnly: 'Chỉ chạy {n} sản phẩm đang chọn',
    imageLocForce: 'Chạy lại cả ảnh đã xử lý',
    imageLocStatPending: 'Pending',
    imageLocStatDone: 'Done',
    imageLocStatError: 'Error',
    imageLocStatSkip: 'Bỏ qua',
    imageLocStatRun: 'Đang chạy',
    imageLocOffPeak: 'Chờ giờ thấp điểm DeepSeek',
    imageLocOffPeakHint: 'Bật: job chờ hết giờ cao điểm (08–11h, 13–17h VN) rồi mới OCR/DeepSeek. Tắt: chạy ngay dù giá ×2.',
    imageLocLogoLabel: 'Logo đóng trên ảnh đã dịch',
    imageLocLogoHint: 'Không bắt buộc. Chỉ ảnh đã dịch và tải lên CDN NanoAI mới được đóng logo; để trống thì không đóng logo.',
    imageLocLogoUpload: 'Tải logo',
    imageLocLogoSave: 'Lưu logo',
    imageLocLogoSaved: 'Đã lưu logo bản địa hóa ảnh.',
    imageLocTestProduct: 'Sản phẩm kiểm thử',
    imageLocAllPending: 'Tất cả sản phẩm đang chờ',
    imageLocErrorDetails: 'Chi tiết lỗi gần nhất',
    imageLocPeakWaitTitle: 'Giờ cao điểm DeepSeek — job sẽ chờ',
    imageLocPeakNowTitle: 'Giờ cao điểm DeepSeek — giá ×2',
    imageLocStart: 'Chạy bản địa hóa ảnh',
    imageLocStarting: 'Đang gửi job…',
    imageLocStartMore: 'Chạy thêm job ảnh',
    imageLocQueued: 'Đã xếp hàng. Kiểm hàng giả chạy trước, bản địa hóa ảnh chạy sau khi có kết quả.',
    imageLocJobsHeading: 'Tiến trình job',
    imageLocJobsEmpty: 'Không có job trên server. Bấm Chạy bản địa hóa ảnh để bắt đầu — job vẫn chạy nền khi đóng trình duyệt.',
    imageLocJobsLoading: 'Đang tải job từ server…',
    imageLocCancelGraceful: 'Hủy sau SP hiện tại',
    imageLocCancelForce: 'Hủy ngay',
    imageLocDelete: 'Xóa',
    imageLocDeleteTerminal: 'Xóa job đã xong',
    imageLocSelectRequired: 'Chọn sản phẩm trong bảng kho trước khi dùng GPT Image.',
    imageLocSelectProduct: 'Chọn sản phẩm để bản địa hóa',
    imageLocProbeTitle: 'Cổng thử một ảnh',
    imageLocProbeHint:
      'Cùng pipeline với job thật, theo chế độ đang chọn phía trên. Thời trang thì bảng size, hướng dẫn giặt và bảng thông số đi GPT. Loại khác vẽ local. Không ghi vào kho. Ảnh thử tự xóa sau 7 ngày.',
    imageLocProbeDrop: 'Thả ảnh, bấm để chọn, hoặc Ctrl+V',
    imageLocProbeDropHint: 'JPG, PNG hoặc WebP, tối đa 8 MB. Dán ảnh bằng Ctrl+V, hoặc dán link bên dưới.',
    imageLocProbeReplace: 'Đổi ảnh',
    imageLocProbeClear: 'Bỏ ảnh',
    imageLocProbeApparel: 'Loại sản phẩm',
    imageLocProbeApparelYes: 'Thời trang',
    imageLocProbeApparelNo: 'Không phải thời trang',
    imageLocProbeApparelHint: 'Thời trang: bảng size, hướng dẫn giặt và bảng thông số đi GPT như job quần áo. Không phải thời trang: những ảnh đó vẽ local.',
    imageLocProbeRun: 'Chạy ảnh này',
    imageLocProbeRunning: 'Đang chạy…',
    imageLocProbeNeedFile: 'Chọn ảnh, dán Ctrl+V, hoặc dán link trước khi chạy.',
    imageLocProbeUrl: 'Link ảnh',
    imageLocProbeUrlPlaceholder: 'https://…',
    imageLocProbeBadUrl: 'Link ảnh không hợp lệ.',
    imageLocProbeFolder: 'Thư mục thử',
    imageLocProbeOpenAll: 'Mở hết',
    imageLocProbeEmpty: 'Chưa có ảnh. Ảnh sau khi chạy sẽ nằm ở đây.',
    imageLocProbeExpires: 'Tự xóa sau 7 ngày',
    imageLocProbeDaysLeft: 'Còn {n} ngày',
    imageLocProbeOriginal: 'Ảnh gốc',
    imageLocProbeResult: 'Ảnh kết quả',
    imageLocProbeEngineLocal: 'Local',
    imageLocProbeEngineAi: 'GPT',
    imageLocProbeEngineKeep: 'Giữ',
    imageLocProbeEngineDelete: 'Xóa',
    imageLocProbeLog: 'Nhật ký chạy',
    imageLocProbeModel: 'Model',
    imageLocProbeClose: 'Đóng',
    imageLocProbeDeleteNow: 'Xóa khỏi thư mục',
    imageLocProbeCount: '{n} ảnh',
    imageLocProbeCollapse: 'Thu thư mục',
    imageLocProbePrev: 'Ảnh trước',
    imageLocProbeNext: 'Ảnh sau',
    imageLocProbeCounter: '{i} / {n}',
    imageLocProbeError: 'Lỗi',
    imageLocProbeRunningBadge: 'Đang chạy',
    inventoryExternalSyncTitle: 'Tích hợp kho web khách → kho NanoAI',
    inventoryExternalSyncIntro:
      'So khớp từng trường kho trên NanoAI với tên trường JSON trên API kho khách (dùng dấu chấm cho object lồng, ví dụ product_info). Link trang sản phẩm lấy từ trường map tới slug — hỗ trợ URL đầy đủ. Lưu để backend/script đồng bộ Open Catalog dùng thống nhất.',
    inventoryExternalSyncReconcileHint:
      'Open Catalog: kho khách là nguồn chuẩn. Mỗi POST phải gửi snapshot «items» đầy đủ từ API khách; NanoAI thêm/cập nhật từng dòng và xóa khỏi kho những mặt hàng đã có nhưng không còn trong danh sách (ưu tiên khớp SKU; không SKU thì khớp tên). Không gửi từng đợt thiếu catalog — dễ xóa nhầm.',
    inventoryExternalSyncListUrlLabel: 'URL danh sách sản phẩm (REST)',
    inventoryExternalSyncListUrlHint:
      'Gợi ý cho đội kỹ thuật/cron: endpoint GET phân trang, ví dụ https://shop.example/api/v1/products/',
    inventoryExternalSyncColNano: 'Trường kho NanoAI',
    inventoryExternalSyncColCustomer: 'Trường JSON kho khách',
    inventoryExternalSyncColSample: 'Giá trị mẫu (hình dạng API khách)',
    inventoryExternalSyncColCustomerHint: 'Tên trường hoặc path (dot). Để trống một dòng thì khi đồng bộ có thể bỏ qua trường đó (tuỳ script).',
    inventoryExternalSyncSampleHint:
      'Cột mẫu luôn hiển thị dữ liệu tham chiếu kiểu 188.com.vn; web khách phải trả đúng kiểu tại trường đã map (không cần trùng nguyên văn).',
    inventoryExternalSyncVectorCol: 'Vector',
    inventoryExternalSyncVectorImage: 'Ảnh',
    inventoryExternalSyncVectorText: 'Văn bản',
    inventoryExternalSyncVectorFootnote:
      'Cột Vector: «Ảnh» = trường map tới ảnh (embed URL ảnh). «Văn bản» = tên + giá + ghi chú tư vấn trên kho được ghép rồi embed. Các dòng «—» không dùng làm nguồn vector.',
    inventoryExternalSyncSave: 'Lưu bảng so khớp',
    inventoryExternalSyncSaveRunning: 'Đang lưu…',
    inventoryExternalSyncSaved: 'Đã lưu cấu hình so khớp kho khách.',
    inventoryExternalSyncLoadError: 'Không tải được cấu hình so khớp.',
    inventoryExternalSyncPreset188: 'Điền sẵn preset API kiểu 188',
    inventoryExternalSyncPresetSapo: 'Cổng Sapo.vn (Feed)',
    inventoryExternalSyncSapoBadge: 'Cổng Sapo.vn (Nguồn cấp dữ liệu)',
    inventoryExternalSyncSapoHint:
      'Hỗ trợ link nguồn cấp dữ liệu Sapo.vn: JSON cửa hàng (https://ten-shop.com/products.json hoặc https://ten-shop.com/collections/all/products.json) và link XML Google Products Feed / Facebook Product Feed từ Sapo (tự gom biến thể màu/size/ảnh).',
    inventoryExternalSyncRowRemarketing: 'Remarketing / content ID',
    inventoryExternalSyncRowStockQty: 'Số lượng tồn (stock_qty)',
    inventoryExternalSyncRowSlug: 'Slug (đoạn URL sản phẩm)',
    inventoryExternalSyncRowIsActive: 'Đang bán (trạng thái)',
    inventoryExternalSyncRowImageConsult: 'Chữ trên ảnh (tư vấn)',
    inventoryExternalSyncRowColorsJson:
      'Màu sắc (JSON) — vd [{"name":"Đen","img":"https://..."}]',
    inventoryExternalSyncAutoLabel: 'Tự động đồng bộ từ API kho khách',
    inventoryExternalSyncAutoHint:
      'Khi bật, máy chủ gọi URL danh sách sản phẩm mỗi ngày theo giờ Việt Nam (cần cron VPS / Vercel trỏ tới endpoint). Bạn vẫn có thể bấm «Đồng bộ ngay».',
    inventoryExternalSyncIntervalLabel: 'Giờ chạy (VN)',
    inventoryExternalSyncIntervalHint:
      'Chọn giờ Việt Nam (Asia/Ho_Chi_Minh). Cron chỉ chạy 1 lần/ngày khi đã tới giờ và có URL danh sách.',
    inventoryExternalSyncRemarketingSnapshotHint:
      'Đồng bộ GET tăng tiến: lấy sản phẩm có updated_since = lần thành công gần nhất. Mã Remarketing/content ID đã có được cập nhật, mã mới được thêm; is_deleted=true sẽ xóa. API có thể trả lại item đúng mốc thời gian; UPSERT theo ID an toàn, không tạo trùng.',
    inventoryExternalSyncRunNow: 'Đồng bộ ngay',
    inventoryExternalSyncRunPending: 'Đang đồng bộ…',
    inventoryExternalSyncRunSuccess:
      'Đã đồng bộ {fetched} sản phẩm từ kho khách: thêm {inserted}, cập nhật {updated}, xóa {deleted}.',
    inventoryExternalSyncLastSuccess: 'Lần đồng bộ gần nhất: {time}',
    inventoryExternalSyncNeverSynced: 'Chưa có lần đồng bộ hoàn tất.',
    inventoryExternalSyncLastErrorLabel: 'Lỗi gần nhất',
    inventoryExternalSyncInitialPending: 'Đồng bộ đầy đủ ban đầu đang chờ chạy.',
    inventoryExternalSyncInitialProgress: 'Đồng bộ đầy đủ ban đầu: trang {page}/{total}.',
    inventoryExternalSyncErrNoPartnerId: 'Thiếu mã shop.',
    inventoryExternalSyncErrMissingListUrl: 'Chưa có URL danh sách sản phẩm (REST).',
    inventoryExternalSyncErrInvalidListUrl: 'URL danh sách không hợp lệ (chỉ https công khai).',
    inventoryExternalSyncErrNotJsonObject: 'Phản hồi API không phải JSON object.',
    inventoryExternalSyncErrNoProductsArray: 'JSON thiếu mảng products / items / data.',
    inventoryExternalSyncErrFetchTimeout: 'Hết thời gian khi tải danh sách từ kho khách.',
    inventoryExternalSyncErrFetchFailed: 'Không tải được danh sách: {detail}',
    inventoryExternalSyncErrNoValidRows: 'Không map được dòng kho hợp lệ (ví dụ thiếu tên sản phẩm).',
    inventoryExternalSyncErrListInventoryFailed: 'Không đọc được kho hiện tại: {detail}',
    inventoryExternalSyncErrUpsertFailed: 'Không cập nhật được kho: {detail}',
    inventoryExternalCatalogSyncReportTitleOk: 'Đồng bộ kho từ API khách — thành công',
    inventoryExternalCatalogSyncReportTitleFail: 'Đồng bộ kho từ API khách — thất bại',
    inventoryExternalCatalogSyncReportSourceManual: 'Nút «Đồng bộ ngay» trên Cài đặt',
    inventoryExternalCatalogSyncReportSourceCron: 'Lịch tự động (cron)',
    inventoryExternalCatalogSyncReportBodyOk:
      'Thời gian: {time}\nNguồn: {source}\nCửa hàng: {shop}\n\nKết quả: Thành công\n• Sản phẩm API trả về: {fetched}\n• Dòng map được (có tên SP): {mapped}\n• Số mã Remarketing trong đợt: {remarketing}\n• Thêm / Cập nhật / Xóa: {inserted} / {updated} / {deleted}\n• Embedding (ảnh + văn bản): {embedNote}\n{extraNote}',
    inventoryExternalCatalogSyncReportBodyFail:
      'Thời gian: {time}\nNguồn: {source}\nCửa hàng: {shop}\n\nKết quả: Thất bại\n• Mã: {code}\n• Chi tiết: {detail}',
    inventoryExternalCatalogSyncReportEmbedDeferred:
      'Đang xếp hàng — cron/「Đồng bộ ngay» vector sẽ xử lý (deferEmbeddings).',
    inventoryExternalCatalogSyncReportEmbedSync: 'Đã kích hoạt đồng bộ vector trong phiên này.',
    inventoryExternalCatalogSyncReportExtraEmptyApi:
      'Ghi chú: API trả 0 sản phẩm — kho không đổi (không xóa).\n',
    inventoryDownloadTemplate: 'Tải file Excel mẫu',
    inventoryExportExcel: 'Xuất Excel',
    inventoryImportExcel: 'Nhập Excel',
    inventoryExcel188Hint:
      'File mẫu / xuất Excel dùng đủ cột catalog (id, sku, mô tả, biến thể, thư viện ảnh, 3 cấp danh mục, chất liệu, listed…). File kho 12 cột cũ vẫn nhập được. Cột A mã 1688 (A…) hoặc Tmall (T…) đã có thì bỏ qua. Mã khác khớp Id, rồi SKU, rồi tên. listed=0 xóa theo id/SKU/tên.',
    inventoryReloadDemoProducts: 'Tải lại sản phẩm demo',
    inventoryReloadDemoHint:
      '9 sản phẩm mẫu từ catalog thời trang (3 túi nhiều màu, 3 giày nhiều màu·size, 3 quần áo nhiều màu·size) — đủ cột giống 188.com.vn. Có thể xóa rồi tải lại.',
    inventoryReloadDemoSuccess: 'Đã thêm {count} sản phẩm demo.',
    inventoryReloadDemoNone: 'Sản phẩm demo đã có đủ trong kho. Xóa bớt rồi tải lại nếu muốn.',
    inventoryReloadDemoFailed: 'Không tải được sản phẩm demo.',
    productStudioOpenButton: 'Đăng sản phẩm',
    productStudioTitle: 'Đăng sản phẩm',
    productStudioManualTab: 'Thủ công',
    productStudioAiTab: 'Bằng AI',
    productStudioFieldName: 'Tên sản phẩm',
    productStudioFieldPrice: 'Giá (đ)',
    productStudioFieldMaterial: 'Chất liệu',
    productStudioFieldStyle: 'Kiểu dáng',
    productStudioFieldGender: 'Giới tính',
    productStudioFieldProductType: 'Loại sản phẩm',
    productStudioFieldSizes: 'Size',
    productStudioFieldNoSize: 'Không phân size',
    productStudioFieldColors: 'Màu sắc',
    productStudioAddColor: 'Thêm màu',
    productStudioColorName: 'Tên màu',
    productStudioColorImage: 'Ảnh màu',
    productStudioFieldMainImage: 'Ảnh chính',
    productStudioFieldGallery: 'Ảnh phụ (gallery)',
    productStudioFieldDescription: 'Mô tả sản phẩm',
    productStudioFieldNotes: 'Ghi chú thêm (không hiển thị khách)',
    productStudioFieldStock: 'Tồn kho',
    productStudioUploadButton: 'Tải ảnh lên',
    productStudioUploading: 'Đang tải ảnh…',
    productStudioSubmit: 'Đăng sản phẩm',
    productStudioSubmitting: 'Đang đăng…',
    productStudioSuccess: 'Đã đăng sản phẩm thành công!',
    productStudioCancel: 'Huỷ',
    productStudioRemove: 'Xoá',
    productStudioRequiredName: 'Vui lòng nhập tên sản phẩm.',
    productStudioRequiredImage: 'Vui lòng tải lên ít nhất 1 ảnh.',
    productStudioRequiredPrice: 'Vui lòng nhập giá hợp lệ.',
    productStudioAiComingSoon: 'Đăng bằng AI sẽ mở trong bản cập nhật tới — dùng Thủ công để đăng ngay.',
    productStudioRefImagesLabel: 'Ảnh tham chiếu (không hiển thị cho khách, tối đa 3)',
    productStudioColorNamesLabel: 'Tên màu muốn tạo (cách nhau bằng dấu phẩy)',
    productStudioModelPresenceLabel: 'Có người mẫu trong ảnh',
    productStudioShotStyleLabel: 'Bối cảnh chụp',
    productStudioAspectRatioLabel: 'Tỉ lệ ảnh',
    productStudioImageModelLabel: 'Model tạo ảnh',
    productStudioImageModelPro: 'Pro (chất lượng cao)',
    productStudioImageModelFlash: 'Flash 2.5 (nhanh)',
    productStudioImageModelFlash3: 'Flash 3',
    productStudioCreditPerImage: '{n} credit/ảnh',
    productStudioMaterialCreditNote: 'Chất liệu luôn dùng Gemini Pro: {n} credit/ảnh',
    productStudioGalleryCountLabel: 'Số ảnh gallery',
    productStudioDetailCountLabel: 'Số ảnh chi tiết',
    productStudioStartStudio: 'Bắt đầu tạo ảnh bằng AI',
    productStudioApprove: 'Duyệt ảnh này',
    productStudioRegenerate: 'Tạo lại',
    productStudioStudioDone: 'Đã đủ ảnh — sẵn sàng đăng sản phẩm',
    productStudioSuggestName: 'Đặt tên bằng AI',
    productStudioSuggestedName: 'Tên do AI đề xuất',
    productStudioStepAttrs: 'Thuộc tính',
    productStudioStepStudioSettings: 'Cài đặt Studio',
    productStudioStepStudio: 'Studio ảnh',
    productStudioStepImages: 'Ảnh',
    productStudioStepPublish: 'Đăng',
    productStudioManualModeHint:
      'Upload ảnh chính, gallery và ảnh từng màu từ máy. AI viết mô tả khi đăng.',
    productStudioColorRowHint: 'Mỗi dòng: tên + ảnh',
    productStudioRequiredColor: 'Cần ít nhất 1 ảnh màu (có tên + ảnh).',
    productStudioColorNameMissing: 'Mỗi ảnh màu cần có tên màu.',
    productStudioRequiredGallery: 'Cần ít nhất 2 ảnh gallery.',
    productStudioStartPublish: 'Bắt đầu đăng sản phẩm',
    productStudioNamePlaceholder: 'VD: Áo sơ mi linen nữ form rộng…',
    productStudioColorNamePlaceholder: 'VD: Đen, Be, Hồng phấn…',
    productStudioImageEmpty: 'Ảnh',
    productStudioFieldGalleryMin: 'Ảnh gallery * (tối thiểu 2)',
    productStudioManualAiDescHint: 'Không cần nhập mô tả — AI sẽ viết khi đăng.',
    productStudioNext: 'Tiếp',
    productStudioBack: 'Quay lại',
    productStudioRequiredMaterial: 'Vui lòng nhập chất liệu.',
    productStudioRequiredSizes: 'Thêm size (Enter sau mỗi size) hoặc chọn «Không phân size».',
    productStudioRequiredModelFields: 'Chọn «Có người mẫu» thì cần giới tính, tuổi và gốc người mẫu.',
    productStudioAiModeHint:
      'Không nhập tên sản phẩm ở bước này. Sang Studio: upload ảnh mẫu từng màu — AI tự đọc tên màu. Ảnh màu đầu: AI đọc luôn tên SEO.',
    productStudioTypeApparel: 'Quần áo',
    productStudioTypeShoes: 'Giày dép',
    productStudioTypeAccessory: 'Phụ kiện',
    productStudioTypeHousehold: 'Gia dụng',
    productStudioTypeFood: 'Thực phẩm',
    productStudioTypeOther: 'Khác',
    productStudioGenderFemale: 'Nữ',
    productStudioGenderMale: 'Nam',
    productStudioGenderUnisex: 'Unisex',
    productStudioShotStudio: 'Studio chuyên nghiệp (nền sạch)',
    productStudioShotLifestyle: 'Lifestyle trong nhà',
    productStudioShotOutdoor: 'Phong cảnh / ngoài trời',
    productStudioModelNone: 'Không người mẫu — chỉ sản phẩm',
    productStudioModelYes: 'Có người mẫu mặc đồ / cầm SP',
    productStudioModelGender: 'Giới tính người mẫu',
    productStudioModelAge: 'Tuổi người mẫu',
    productStudioModelEthnicity: 'Quốc tịch / gốc người mẫu',
    productStudioModelAgeBaby: 'Em bé (0–3 tuổi)',
    productStudioModelAgeChild: 'Trẻ em (4–12 tuổi)',
    productStudioModelAgeTeen: 'Thiếu niên (13–17 tuổi)',
    productStudioModelAgeAdult: 'Người lớn (18–35 tuổi)',
    productStudioModelAgeMiddle: 'Trung niên (35–55 tuổi)',
    productStudioModelEthnicityAsian: 'Châu Á',
    productStudioModelEthnicityWestern: 'Châu Âu / phương Tây',
    productStudioNonWearableHint: 'Loại này chụp ảnh sản phẩm tĩnh, không có người mẫu mặc/đeo/dùng.',
    productStudioTabColor: 'Ảnh màu',
    productStudioTabGallery: 'Ảnh gallery',
    productStudioTabMaterial: 'Ảnh chất liệu',
    productStudioTabDetail: 'Ảnh chi tiết',
    productStudioTabDetailOptional: 'tuỳ chọn',
    productStudioColorFirstHint:
      'Ảnh màu đầu tiên: upload ảnh mẫu SP — AI tự đọc tên SP + tên màu, giữ góc nhìn/tư thế như ảnh mẫu.',
    productStudioColorNextHint:
      'Ảnh màu tiếp theo: upload ảnh mẫu SP mới — AI lấy kiểu/màu từ ảnh này, giữ khuôn mặt từ ảnh màu #1.',
    productStudioGalleryHint: 'Chọn ảnh ref rồi Tạo mới — AI tạo cùng sản phẩm nhưng góc ảnh khác. Cần đủ 2 ảnh gallery trước khi đăng.',
    productStudioDetailHint: 'Ảnh chi tiết tuỳ chọn — chọn ref rồi Tạo mới; AI cận cảnh góc khác ref.',
    productStudioMaterialHint:
      'Collage chi tiết chất liệu — chọn ảnh tham khảo rồi Tạo mới. Bắt buộc 1 ảnh chất liệu trước khi đăng.',
    productStudioSampleImage: 'Ảnh mẫu sản phẩm',
    productStudioSampleImageNew: 'Ảnh mẫu sản phẩm mới',
    productStudioPickRefs: 'Chọn ảnh tham khảo (tối đa 3)',
    productStudioGenerate: 'Tạo mới',
    productStudioApproveContinue: 'OK — Tiếp',
    productStudioFaceLockLabel: 'Khuôn mẫu người mẫu (từ ảnh màu #1)',
    productStudioProgressTitle: 'Tiến độ ảnh trước khi đăng',
    productStudioProgressColor: 'Ảnh màu',
    productStudioProgressGallery: 'Gallery',
    productStudioProgressMaterial: 'Ảnh chất liệu',
    productStudioProgressDetail: 'Ảnh chi tiết',
    productStudioSelectGalleryStep: 'Bước 1: Chọn ảnh gallery',
    productStudioSelectDetailStep: 'Bước 2: Chọn ảnh chi tiết',
    productStudioConfirmSelection: 'Xác nhận lựa chọn',
    productStudioSkipDetail: 'Bỏ qua ảnh chi tiết',
    productStudioResumeTitle: 'Có phiên tạo sản phẩm đang dở',
    productStudioResumeContinue: 'Tiếp tục',
    productStudioResumeDelete: 'Xóa',
    productStudioNoUploadHere:
      'Không upload ảnh ở bước này. Sang Studio ảnh, mỗi màu bạn upload ảnh tham chiếu riêng khi bấm Tạo.',
    productStudioSizeChipPlaceholder: 'Gõ size rồi Enter (VD: S hoặc 39)',
    productStudioNeedAttach: 'Upload ảnh mẫu sản phẩm — AI tự đọc tên màu.',
    productStudioNeedRefs: 'Chọn ít nhất 1 ảnh tham khảo hoặc upload ảnh kèm.',
    productStudioSeoName: 'Tên SEO',
    productStudioShotLocked: 'Bối cảnh cố định',
    productStudioSwitchTabHint: 'Chuyển tab bất kỳ lúc nào — hệ thống không tự nhảy sang mục khác khi đã đủ ảnh tối thiểu.',
    productStudioMinPublishHint: 'Bắt buộc trước khi đăng: 1 ảnh màu, 2 gallery, 1 ảnh chất liệu. Ảnh chi tiết tuỳ chọn.',
    productStudioPromptColorPlaceholder: 'Để trống → AI giữ góc nhìn như ảnh mẫu. Hoặc nhập thêm chi tiết (cầm túi, cổ V…).',
    productStudioGalleryMinHint: 'Gallery đã chọn — tối thiểu 2 ảnh.',
    productStudioDetailOptionalHint: 'Chi tiết đã chọn — không chọn gì cũng được (bỏ qua).',
    inventoryImportReplaceWarning:
      'Nhập Excel catalog: cột A (Id) là mã 1688 (A…) hoặc Tmall (T…) đã có trên kho thì bỏ qua — không cập nhật, không tạo mới. Mã khác trùng Id hoặc SKU thì cập nhật; chưa có thì thêm. Không có id/SKU thì khớp theo tên. listed = 0 vẫn xóa. Hàng không có trong file vẫn giữ. Tiếp tục?',
    inventoryImportSuccess: 'Đã xử lý {count} dòng: thêm {inserted}, cập nhật {updated}, bỏ qua {skipped} (trùng mã 1688/Tmall), xóa {deleted}.',
    inventoryImportFailed: 'Không nhập được từ Excel.',
    inventoryExcelImportUploading: 'Đang tải file Excel lên…',
    inventoryExcelImportSending: 'Đang gửi file…',
    inventoryErrInvalidXlsx: 'File không đúng định dạng Excel (.xlsx).',
    inventoryErrEmptySheet: 'Trang tính trống.',
    inventoryErrMissingName: 'Thiếu cột tên hàng (name / Tên) hoặc Id sản phẩm trên file catalog. Hãy dùng file mẫu.',
    inventoryErrNoRows:
      'Không có dòng dữ liệu hợp lệ (cần tên hoặc id để thêm/cập nhật; listed=0 cần id, SKU hoặc tên để xóa).',
    inventoryErrNoFile: 'Chưa chọn file.',
    inventoryErrFileTooLarge: 'File quá lớn (tối đa 80 MB).',
    inventoryErrTooManyRows: 'File có quá nhiều dòng. Tối đa {max} dòng mỗi lần import.',
    inventoryLoadMore: 'Tải thêm ({shown}/{total})',
    inventoryVectorSearchPlaceholder: 'Gõ mô tả (vd áo len, giày da…) — tìm ngữ nghĩa',
    inventoryVectorSearchHint:
      'Tìm theo vector văn bản (tên, giá, ghi chú) hoặc ảnh tương tự (vector ảnh). Cần đã «Đồng bộ ngay» và GOOGLE_API_KEY.',
    inventoryVectorSearchByText: 'Tìm',
    inventoryVectorSearchByImage: 'Ảnh',
    inventoryVectorSearchClear: 'Xóa lọc',
    inventoryVectorSearching: 'Đang tìm…',
    inventoryVectorSearchFailed: 'Không tìm được. Kiểm tra API key và vector đã đồng bộ.',
    inventoryVectorSearchNoResults: 'Không có mặt hàng khớp.',
    addInventory: 'Thêm mặt hàng',
    edit: 'Sửa',
    emptyFaq: 'Chọn câu hỏi mẫu bên dưới và chỉ cần nhập cách shop trả lời.',
    emptyInventory:
      'Chưa có mặt hàng nào. Thêm danh sách hàng có trong kho để AI chỉ tư vấn theo đúng hàng bạn khai báo.',
    inventoryProductCountSummary: 'Đang có {count} sản phẩm trong kho.',
    inventoryEmbeddingTitle: 'Tiến độ tạo vector ảnh',
    inventoryEmbeddingSummary: 'Đã tạo {done}/{eligible}. Còn thiếu {pending}. Lỗi {failed}.',
    inventoryEmbeddingSyncNow: 'Đồng bộ ngay',
    inventoryEmbeddingSyncRunning: 'Đang đồng bộ...',
    inventoryEmbeddingSyncDoneTitle: 'Đã chạy đồng bộ vector kho',
    inventoryEmbeddingSyncDoneBody: 'Đã xử lý {synced} mục (ảnh + văn bản). Lỗi {failed}.',
    inventoryEmbeddingAutoHint:
      'Trên trình duyệt: tự chạy nối nhiều lô khi trang Messaging → Cài đặt AI đang mở; đóng tab thì dừng. Chạy ngầm 24/7: bật cron — deploy Vercel (file vercel.json, biến server secret + server secret) hoặc crontab curl POST server cron — chi tiết .env.example. Vector ảnh chỉ tạo sau khi sản phẩm đã bản địa hóa (localized hoặc skipped).',
    inventoryTextEmbeddingTitle: 'Tiến độ tạo vector văn bản',
    inventoryTextEmbeddingSummary: 'Đã tạo {done}/{eligible}. Còn thiếu {pending}. Lỗi {failed}.',
    inventoryTextEmbeddingAutoHint:
      'Vector văn bản (tên + giá + ghi chú tư vấn) dùng cho tìm kiếm ngữ nghĩa trong chat. Cùng lệnh «Đồng bộ ngay» với vector ảnh; trang mở thì tự chạy nối lô khi còn thiếu ảnh hoặc văn bản; cron server cron xử lý nền.',
    inventoryEmbeddingErrorsTitle: 'Danh sách lỗi vector',
    inventoryEmbeddingErrorsSummary: '{count} sản phẩm có lỗi tạo vector (ảnh hoặc văn bản).',
    inventoryEmbeddingErrorsEmpty: 'Không có sản phẩm lỗi vector.',
    inventoryEmbeddingErrorsColSku: 'SKU',
    inventoryEmbeddingErrorsColName: 'Tên sản phẩm',
    inventoryEmbeddingErrorsColImageError: 'Lỗi vector ảnh',
    inventoryEmbeddingErrorsColTextError: 'Lỗi vector văn bản',
    inventoryEmbeddingErrorsColUpdatedAt: 'Lần thử gần nhất',
    inventoryEmbeddingErrorsLoadMore: 'Tải thêm',
    inventoryEmbeddingErrorsExportCsv: 'Xuất CSV',
    inventoryEmbeddingErrorsExporting: 'Đang xuất...',
    inventoryEmbeddingErrorsExportDone: 'Đã xuất {count} dòng → {filename}',
    inventoryEmbeddingErrorsExportEmpty: 'Không có dòng lỗi để xuất.',
    inventoryEmbeddingErrorsLoadFailed: 'Không tải được danh sách lỗi vector.',
    inventoryEmbeddingErrorsCsvHeaderSku: 'SKU',
    inventoryEmbeddingErrorsCsvHeaderName: 'Ten san pham',
    inventoryEmbeddingErrorsCsvHeaderId: 'ID',
    inventoryEmbeddingErrorsCsvHeaderImageUrl: 'URL anh',
    inventoryEmbeddingErrorsCsvHeaderImageError: 'Loi vector anh',
    inventoryEmbeddingErrorsCsvHeaderImageErrorAt: 'Thoi diem loi anh',
    inventoryEmbeddingErrorsCsvHeaderTextError: 'Loi vector van ban',
    inventoryEmbeddingErrorsCsvHeaderTextErrorAt: 'Thoi diem loi van ban',
    cronSetupHint:
      'Production: cấu hình cron gọi GET hoặc POST server cron kèm Bearer server secret (ví dụ mỗi phút) và the AI key. Không có cron thì job vẫn tạo nhưng AI không bao giờ gửi. Môi trường `next dev` tự chạy xử lý job sau thời gian chờ (không cần cron). Chạy `next start` local mà chưa có cron: thêm the dev wake flag=1 vào .env.',
    toggleStatusOn: 'Đang bật',
    toggleStatusOff: 'Đang tắt',
    aiEngineTitle: 'AI trả lời thông minh',
    aiEngineDescription:
      'Sau thời gian chờ, tin cần tư vấn gọi API DeepSeek (model {model}) với kho và chính sách bạn cài.',
    disclosureSwitchOn: 'Có ghi chú cuối tin',
    disclosureSwitchOff: 'Không ghi chú',
    faqPresetsIntro:
      'Các câu hỏi thường gặp khi mua đã được soạn sẵn. Bạn chỉ cần điền nội dung trả lời và bật “Đang dùng”; hệ thống tự nhận tin nhắn của khách tương tự (nhiều ngôn ngữ).',
    faqPresetSaveHint: 'Lưu từng mục sau khi chỉnh.',
    faqPresetAnswerRequired: 'Bật “Đang dùng” thì cần nhập nội dung trả lời.',
    faqCustomSectionTitle: 'Câu hỏi riêng của shop',
    faqCustomSectionIntro:
      'Thêm câu khách hay hỏi chỉ riêng cửa hàng bạn: ghi cách khách thường hỏi (để bạn nhớ), từ khóa để hệ thống nhận tin tương tự, và nội dung trả lời.',
    faqCustomAddTitle: 'Thêm câu hỏi riêng',
    faqCustomQuestionLabel: 'Cách khách hay hỏi (ghi nhớ cho bạn)',
    faqCustomQuestionHint: 'Tuỳ chọn. Ví dụ: “Có may thêm túi không?” — không dùng để tự động khớp tin.',
    faqCustomKeywordsRequired: 'Bật “Đang dùng” thì cần ít nhất một từ khóa (mỗi từ ≥ 2 ký tự), phân tách bằng dấu phẩy hoặc xuống dòng.',
    faqPresetQuestions: {
      stock: 'Còn hàng / hết hàng / còn size không?',
      shipping: 'Giao hàng, phí ship, bao lâu nhận được?',
      price: 'Giá bao nhiêu, có giảm giá không?',
      size_fit: 'Chọn size, có vừa không, bảng size?',
      payment: 'Thanh toán như thế nào (COD, chuyển khoản…)?',
      return_policy: 'Đổi trả, hoàn tiền thế nào?',
      order_track: 'Theo dõi đơn, mã vận đơn ở đâu?',
      warranty: 'Bảo hành ra sao?',
      authentic: 'Có phải hàng chính hãng không?',
      promo: 'Khuyến mãi, mã giảm giá hiện có?',
    },
    visionSearchTitle: 'Gợi ý sản phẩm khi khách gửi ảnh',
    visionSearchHint:
      'Dùng Vertex AI Vision Image Warehouse: mỗi shop lọc theo partner_id trong cùng corpus/index. Cần GCP (vùng us-central1 hoặc europe-west4), bucket GCS, service account có Vision AI + Storage; đặt the storage bucket, the corpus id, the index id, the endpoint id, tùy chọn the cloud project number. Cron analyze/reindex dùng cùng vùng với shop (lưu trong vision_warehouse_runner khi đồng bộ hoặc gỡ asset). Sau khi import ảnh, bắt buộc chạy cron server cron (cùng secret vision catalog) để analyze corpus và rebuild index — tìm theo ảnh chỉ đầy đủ sau bước này. Đồng bộ tích lũy; xóa dòng kho sẽ gỡ asset tương ứng và cần cron lại.',
    visionSearchEnable: 'Bật gợi ý theo ảnh',
    visionShopCountryLabel: 'Quốc gia / khu vực shop (gợi ý Vision)',
    visionShopCountryHint:
      'Chọn nơi shop chủ yếu hoạt động — hệ thống gợi ý vùng Google Cloud Vision phù hợp; gần đúng khu vực dự án GCP của bạn thì đồng bộ và tải dữ liệu ảnh catalog thường nhanh, ổn định hơn. Có thể chỉnh vùng thủ công bên dưới nếu biết rõ. Nếu không chắc, tránh chọn bừa — dùng «Tự chọn vùng Vision (nâng cao)» rồi nhờ người quản lý GCP/server chọn đúng vùng.',
    visionShopCountryCustom: 'Tự chọn vùng Vision (nâng cao)',
    visionShopCountryAdvancedHint:
      'Hãy chọn «Vùng Vision» và danh mục sản phẩm bên dưới cho đúng dự án GCP. Hiển thị khi không dùng preset quốc gia hoặc vùng đã lưu không khớp preset.',
    visionLocationLabel: 'Vùng Vision (region)',
    visionCategoryLabel: 'Danh mục sản phẩm (index)',
    visionBucketOverrideLabel: 'Bucket GCS (tuỳ chọn)',
    visionBucketOverrideHint: 'Để trống để dùng the storage bucket trên server.',
    visionWarehouseInventorySummary:
      'Trong kho: {total} mặt hàng · {withImage} dòng có URL ảnh https (chỉ các dòng này mới được đưa lên Google Vision).',
    visionCatalogSyncStatsTitle: 'Trạng thái đồng bộ catalog ảnh (NanoAI → Google)',
    visionCatalogSyncStatsLineSynced: 'Đã khớp — lần đồng bộ sau sẽ bỏ qua (không tải lại): {n} dòng',
    visionCatalogSyncStatsLinePending: 'Còn chờ đẩy / cập nhật (đổi ảnh hoặc tên): {n} dòng',
    visionCatalogSyncStatsLineNoHttps: 'Không có URL ảnh https — không import được lên Vision: {n} dòng',
    visionCatalogSyncStatsLineExcluded: 'Đã loại trừ khỏi Vision: {n} dòng',
    visionCatalogSyncStatsExplain:
      'Hệ thống chỉ import các dòng «còn chờ»; dòng đã khớp checksum (ảnh + tên) được coi là đã đăng xong và không upload lại. Trên GCS, số file (object) thường khác số sản phẩm vì có thêm file jsonl và nhiều ảnh. Muốn biết đã có bao nhiêu asset trong corpus/index, xem Vision Warehouse trên Google Cloud. Link ảnh dạng //domain/... (không ghi https) vẫn dùng được: hệ thống tự thêm https.',
    visionSyncButton: 'Đồng bộ ảnh kho lên Google',
    visionSyncAutoWhenEnableHint:
      'Sau khi bật «Bật gợi ý theo ảnh» và lưu thành công, hệ thống tự đồng bộ liên tục (nhiều segment, resume) cho đến khi xong — thường không cần bấm thêm. Chỉ khi gặp lỗi hoặc trần an toàn tuyệt đối mới cần bấm «Đồng bộ ảnh kho lên Google».',
    visionSyncing: 'Đang đồng bộ…',
    visionSyncOk: 'Đã đồng bộ catalog ảnh.',
    visionIndexReady: 'Index sẵn sàng',
    visionIndexNotReady: 'Chưa đồng bộ hoặc lỗi index',
    visionLastSynced: 'Đồng bộ lần cuối',
    visionSyncErrorLabel: 'Lỗi gần nhất',
    visionWarehouseReindexPending:
      'Đã cập nhật ảnh trên Vision Warehouse; chờ cron rebuild chỉ mục (gọi server cron). Tìm theo ảnh sẽ đầy đủ sau khi cron chạy xong.',
    visionWarehouseCorpusUnsupportedType:
      'Corpus trong the corpus id không phải Image Warehouse loại ảnh (IMAGE): Google từ chối import (CORPUS_UNSUPPORTED_TYPE). Hãy tạo corpus Image Warehouse mới với type IMAGE theo tài liệu Google, gắn index/endpoint phù hợp, cập nhật ID trong .env và cài đặt AI, rồi đồng bộ lại. Corpus video hoặc loại khác không dùng được luồng ảnh này.',
    visionProductSearchMaintenanceTitle: 'Google Vision Product Search đang bảo trì / hạn chế',
    visionProductSearchMaintenanceDetail:
      'Google tạm không cho tạo hoặc cập nhật catalog qua Product Search cũ (lỗi phía Google). Tham khảo Image Warehouse: https://cloud.google.com/vision-ai/docs/image-warehouse-overview — Đơn xin dùng Product Search cũ: https://forms.gle/QPLzMdwSMCR2pPsq5 — NanoAI đã dùng Image Warehouse để đồng bộ ảnh kho; bạn chỉ thấy thông báo này khi phản hồi Google còn nhắc Product Search.',
    visionSyncToastImported: 'Đã đưa lên chỉ mục',
    visionSyncToastRemoved: 'Đã gỡ (mất URL ảnh hợp lệ)',
    visionSyncToastMore: 'Còn mặt hàng chưa xử lý — hãy bấm đồng bộ lần nữa.',
    visionSyncToastIdle: 'Không có thay đổi cần đồng bộ.',
    visionSyncChainedRounds: 'Đã gọi {n} lượt đồng bộ liên tiếp',
    visionSyncChainedStoppedMaxRounds:
      'Đã đạt giới hạn số lượt tự động — bấm đồng bộ để tiếp.',
    visionSyncChainedStoppedTimeout:
      'Đã dừng theo giới hạn thời gian (tránh treo trình duyệt) — bấm đồng bộ để tiếp.',
    visionSyncChainedAbortedSafety:
      'Đồng bộ tự động dừng do trần an toàn tuyệt đối — hãy bấm đồng bộ để tiếp hoặc kiểm tra lỗi.',
    visionBgSyncTitle: 'Đồng bộ nền lên Google (VPS / cron)',
    visionBgSyncHint:
      'Xếp hàng job trên server: VPS gọi định kỳ GET hoặc POST server cron kèm Bearer server secret (xem .env.example). Có thể đóng tab; khi xong hoặc lỗi, mở lại trang này để xem báo cáo chi tiết. Tuỳ chọn: crontab 1 lần/ngày gọi GET/POST server cron (cùng Bearer hoặc server secret) để tự xếp hàng lại đồng bộ nền cho mọi shop đã bật gợi ý theo ảnh — không thay thế cron catalog-sync.',
    visionBgSyncButton: 'Bắt đầu đồng bộ nền',
    visionBgSyncUseResumeHint:
      'Nếu tab đang giữ cursor đồng bộ dở (đồng bộ trên trình duyệt trước đó), job nền sẽ tiếp từ cursor đó; nếu không có cursor, quét lại từ đầu.',
    visionBgSyncCancel: 'Hủy job nền',
    visionBgSyncDismiss: 'Đóng báo cáo',
    visionBgSyncStatusQueued: 'Đang chờ cron',
    visionBgSyncStatusRunning: 'Cron đang chạy',
    visionBgSyncStatusDone: 'Hoàn tất',
    visionBgSyncStatusError: 'Lỗi',
    visionBgSyncStatusIdle: 'Không có job nền',
    visionBgSyncReportTitle: 'Báo cáo đồng bộ nền',
    visionBgSyncFieldRounds: 'Số lượt API',
    visionBgSyncFieldImported: 'Đã đưa lên chỉ mục',
    visionBgSyncFieldRemoved: 'Đã gỡ',
    visionBgSyncFieldHasMore: 'Còn backlog',
    visionBgSyncFieldLastScanned: 'Cursor (mặt hàng cuối)',
    visionBgSyncFieldStopped: 'Lý do dừng',
    visionBgSyncFieldMessage: 'Thông điệp',
    visionBgSyncFieldServerError: 'Lỗi server',
    visionBgSyncBoolYes: 'Có',
    visionBgSyncBoolNo: 'Không',
    visionBgSyncPollingNote:
      'Đang chờ hoặc đang chạy nền: trang tự làm mới khoảng 8 giây (tab đang mở).',
    visionBgSyncProgressTitle: 'Tiến trình đăng sản phẩm lên Google',
    visionBgSyncProgressRatio: 'Đã đưa lên chỉ mục: {imported} / ~{total} mặt hàng có ảnh trong kho',
    visionBgSyncProgressHint:
      'Mẫu số ~ là số dòng kho đang có link ảnh (ước lượng). Số từ API có thể khác nếu một lượt xử lý nhiều thao tác.',
    visionBgSyncProgressNoImageRows: 'Kho chưa có mặt hàng nào có link ảnh — không ước lượng được tiến độ.',
    visionBgSyncQueuedExplain:
      '«Đang chờ cron» nghĩa là job đã xếp hàng trên database nhưng **chưa có lần xử lý nào** — số 0/500 là bình thường cho đến khi máy chủ gọi GET/POST `server cron` (Bearer secret) hoặc bạn bấm «Chạy một lượt trên server» bên dưới.',
    visionBgSyncPostRefreshExplain:
      'Các POST tới `/dashboard/messaging/settings` khoảng 8 giây/lần chỉ là **tải lại trạng thái** job (server action), không phải gọi Google Vision.',
    visionBgSyncRunSliceButton: 'Chạy một lượt trên server',
    visionBgSyncRunSliceHint:
      'Tương đương một lần gọi cron (có thể vài phút). Production vẫn nên cấu hình crontab trên VPS.',
    visionBgSyncRunSliceOk: 'Đã xử lý xong một lượt: {rounds} vòng API · {partners} shop trong hàng đợi được chạm tới.',
    visionBgSyncEnqueueOk: 'Đã xếp hàng đồng bộ nền. Cron VPS sẽ xử lý.',
    visionBgSyncToastDone: 'Đồng bộ nền Vision đã hoàn tất.',
    visionBgSyncToastError: 'Đồng bộ nền Vision gặp lỗi.',
    visionBgSyncAlreadyActive: 'Job nền đang chờ hoặc đang chạy.',
    visionBgSyncAlreadyActiveRefreshHint:
      'Đã làm mới trạng thái từ máy chủ. Nếu vẫn «Đang chờ» lâu, kiểm tra cron đồng bộ Vision trên VPS hoặc bấm «Hủy job nền».',
    visionBgSyncEnableVisionFirst: 'Hãy bật «Bật gợi ý theo ảnh» trước khi chạy đồng bộ nền.',
    visionBgSyncSaveSettingsFirst: 'Hãy lưu cài đặt AI (Messaging) ít nhất một lần trước.',
    visionBgSyncStopCompleted: 'Đã hoàn tất',
    visionBgSyncStopError: 'Lỗi xử lý',
    visionBgSyncStopCronSlice: 'Hết slice cron (lượt sau chạy tiếp)',
    visionBgSyncStopBadCursor: 'Cursor không hợp lệ',
    visionBgSyncServerErrCursor: 'Còn backlog nhưng thiếu id quét — đã dừng an toàn',
    visionBgSyncMsgCompleted: 'Đã đồng bộ xong catalog.',
    visionBgSyncMsgInProgress: 'Đang chạy — lượt cron sau sẽ tiếp tục.',
    visionBgSyncMsgBadCursor: 'Đã dừng: dữ liệu cursor từ máy chủ không nhất quán.',
    visionHealthPanelTitle: 'Health đồng bộ Vision',
    visionHealthStatusHealthy: 'Xanh',
    visionHealthStatusWarning: 'Vàng',
    visionHealthStatusStuck: 'Đỏ (kẹt)',
    visionHealthStatusIdle: 'Chưa có dữ liệu',
    visionHealthPendingCount: 'Pending cần xử lý: {n}',
    visionHealthChecksumDone: 'Checksum done: {done}/{total}',
    visionHealthLockAge: 'Tuổi lock',
    visionHealthLockBusy: 'Đang bị giữ ({sec}s)',
    visionHealthLockFree: 'Đang rảnh',
    visionHealthLockOwner: 'Lock owner',
    visionHealthOwnerUnknown: 'Không rõ owner',
    visionHealthHeartbeatAge: 'Tuổi heartbeat',
    visionHealthHeartbeatAlive: 'Đang sống ({sec}s)',
    visionHealthHeartbeatNone: 'Chưa có heartbeat',
    visionHealthLastProgress: 'Tiến triển gần nhất',
    visionHealthLastProgressNone: 'Chưa có',
    visionHealthUnlockButton: 'Mở khóa import',
    visionHealthUnlockOk: 'Đã mở khóa import Vision Warehouse.',
    visionEmergencyDisableButton: 'Tắt khẩn cấp Vision',
    visionEmergencyDisableConfirm:
      'Bạn có chắc muốn tắt toàn bộ Vision cho shop này? Hệ thống sẽ dừng đồng bộ nền, tắt gợi ý ảnh và mở khóa runner.',
    visionEmergencyDisableOk: 'Đã tắt toàn bộ Vision cho shop này.',
    visionInventoryDeleteRemovesIndexNote:
      'Xóa mặt hàng trong tab «Hàng trong kho» (nút xóa từng dòng) sẽ tự gỡ sản phẩm đó khỏi Google Vision — không cần tải file danh sách gỡ.',
    imageSearchApiTitle: 'API tìm sản phẩm bằng ảnh (cho website shop)',
    imageSearchApiHint:
      'Website khách gửi ảnh (multipart, field image hoặc file) kèm header Authorization: Bearer cùng khóa API. Trả về sản phẩm gần giống trong catalog Vision đã đồng bộ. Nên gọi từ backend shop để không lộ khóa trong trình duyệt.',
    imageSearchApiEnable: 'Bật API công khai',
    imageSearchApiKeyConfigured: 'Đã có khóa API.',
    imageSearchApiKeyMissing: 'Chưa có khóa — tạo và quản lý (che, xem, sao chép, xóa) tại trang Tích hợp API.',
    imageSearchApiEndpointLabel: 'Đường dẫn (thêm domain NanoAI của bạn phía trước)',
    imageSearchApiBaseUrlNote: 'Ví dụ: https://your-domain.com/api/messaging/partners/…/image-search',
    imageSearchApiDocHint:
      'POST, multipart: image (file). Tuỳ chọn: limit (1–25, mặc định 8). JSON: products[] gồm inventory_id, name, sku, image_url, product_url, score.',
    imageSearchApiGenerate: 'Tạo / làm mới khóa API',
    imageSearchApiGenerating: 'Đang tạo khóa…',
    imageSearchApiKeyCreated: 'Đã tạo khóa (đã thử copy vào clipboard). Lưu ngay — không hiện lại.',
    imageSearchApiManageKeysLink: 'Mở trang Tích hợp API — quản lý khóa',
    guestPurchaseFlowLabel: 'Khách mua hàng từ chat',
    guestPurchaseFlowHint:
      'Nút Chat mua vẫn mở hộp chat. Chọn mua luôn trong chat, hoặc khi khách bấm Mua / Thêm giỏ thì mở modal giỏ trên đúng web đang chat. Shop có cả web khách ngoài hệ thống và web cùng nền tảng thì hai nhánh độc lập.',
    guestPurchaseFlowInChat: 'Mua ngay trên chat',
    guestPurchaseFlowExternal: 'Mở trang chi tiết sản phẩm',
    guestPurchaseFlowExternalCart: 'Mở modal giỏ trên web shop',
    guestExternalCartUrlTemplateLabel: 'URL giỏ web khách (ngoài hệ thống)',
    guestExternalCartUrlTemplateHint:
      'Dán vào đây khi shop thêm web nằm ngoài NanoAI. Bắt buộc {sku}. Ví dụ: https://188.com.vn/cart/add/{sku}?from=nanoai. Để trống nếu chỉ có web trên hệ thống — đường dẫn xanh dương phía trên đã đủ. Chat trên web ngoài dùng link đã dán; chat trên tên miền cùng hệ thống vẫn mở giỏ tên miền đó.',
    guestExternalCartUrlTemplatePlaceholder: 'https://shop.vn/cart/add/{sku}?from=nanoai',
    guestExternalCartUrlTemplateSaveHint:
      'Điền link thật của shop → click ra ngoài ô (hoặc bấm «Lưu cài đặt») để lưu chế độ mở giỏ web.',
    guestPurchaseFlowSaasLinkedHint:
      'Đã liên kết web shop trên hệ thống. Mua / Thêm giỏ trên tên miền này dùng đường dẫn xanh dương, không cần dán. Muốn thêm web khách ngoài: dán URL giỏ của web đó vào ô xanh lá bên dưới. Nút Chat mua vẫn mở chat.',
    guestPurchaseFlowDualHint:
      'Shop có cả web khách ngoài hệ thống và web cùng nền tảng. Chat nhúng trên web khách giữ URL giỏ web khách. Chat mua trên tên miền cùng hệ thống thì Mua / Thêm giỏ mở giỏ trên tên miền đó — hai nhánh độc lập.',
    guestPurchaseFlowNeedWebsite:
      'Chưa có website shop trên hệ thống. Đăng web trong Tạo web & landing, hoặc dán URL giỏ của web khách bên ngoài.',
    guestPurchaseFlowSaasPreviewLabel: 'Đường dẫn tự liên kết',
    shopCheckoutLoginLabel: 'Thanh toán trên website shop',
    shopCheckoutLoginHint:
      'Áp dụng trang /site/… của shop. Bật: khách xác minh email (OTP) trước khi đặt hàng. Tắt: chỉ cần họ tên, SĐT và địa chỉ giao hàng.',
    shopCheckoutLoginRequiredOn: 'Yêu cầu đăng nhập OTP',
    shopCheckoutLoginRequiredOff: 'Khách mua không cần đăng nhập',
    usagePanelTitle: 'Thống kê token API',
    usagePanelSubtitle: 'Theo dõi lượng gọi LLM, embedding, tạo ảnh và chi phí ước tính theo khoảng thời gian.',
    birthdayPromoSettingsTitle: 'Chúc mừng sinh nhật — email & ưu đãi',
    birthdayPromoSettingsDesc:
      'Gửi email và giảm giá tự động cho khách có ngày sinh trên tài khoản trong khoảng ngày bạn chọn.',
    birthdayPromoSettingsHint:
      'Gửi email cho khách đã chat, đã đăng nhập và có ngày sinh; giá sản phẩm trong kho giảm theo % khi đặt qua chat — tự động, không cần mã. Cron chạy hằng ngày (cần SMTP).',
    birthdayDiscountLabel: 'Giảm giá (%)',
    birthdayDaysMaxLabel: 'Trước SN — từ (ngày)',
    birthdayDaysMinLabel: 'Trước SN — đến (ngày)',
    birthdayEnableAria: 'Bật chương trình sinh nhật',
    birthdayPromoAutoSaveHint: 'Công tắc và các số trên được lưu tự động (ô số lưu sau khi bạn ngừng gõ ~0,5 giây).',
    birthdayPromoSaveFailed: 'Không lưu được cài đặt khuyến mãi sinh nhật.',
  },
  partnerGuestChat: {
    notFoundTitle: 'Không tìm thấy trang chat',
    notFoundDescription: 'Liên kết không hợp lệ hoặc shop đã tắt tính năng.',
    pageTitleSuffix: 'Chat trên NanoAI',
    metaDescription: 'Nhắn tin với {shop} trên NanoAI — cùng hộp thư với Facebook, Zalo và web shop.',
    shopLabel: 'Cửa hàng',
    subline:
      'Bạn đang chat trên NanoAI; cửa hàng trả lời trong trang quản lý của họ. Đăng nhập Google để đồng bộ tin nhắn trên mọi thiết bị.',
    placeholder: 'Nhập tin nhắn…',
    send: 'Gửi',
    emptyThread: 'Chưa có tin nhắn. Gửi câu đầu tiên bên dưới.',
    loadError: 'Không tải được tin nhắn.',
    sendError: 'Không gửi được tin nhắn.',
    pollNote: 'Phản hồi từ cửa hàng có thể hiện sau vài giây.',
    guestAttachPhoto: 'Gửi ảnh',
    guestTakePhoto: 'Chụp ảnh',
    guestRemoveAttachment: 'Bỏ ảnh',
    guestUploading: 'Đang tải ảnh…',
    guestImageTooLarge: 'Ảnh quá lớn (tối đa ~15 MB).',
    guestImageInvalidType: 'Chỉ hỗ trợ JPG, PNG, WebP hoặc GIF.',
    guestCaptionHint: 'Có thể thêm chú thích kèm ảnh (tuỳ chọn).',
    loginPromptTitle: 'Đăng nhập để chat',
    loginPromptDescription:
      'Đăng nhập bằng email để nhắn tin với cửa hàng và xem lại hội thoại trên thiết bị khác.',
    signInWithGoogle: 'Đăng nhập',
    linkMyShops: 'Tin nhắn của tôi',
    linkMyOrders: 'Đơn hàng của tôi',
    backHome: 'Về trang chủ',
    backHomeAria: 'Về trang chủ',
    exploreToolsButton: 'Công cụ NanoAI',
    exploreToolsTitle: 'Công cụ khác của NanoAI',
    widgetShoppingCart: 'Giỏ hàng',
    widgetLanguageSelectAria: 'Ngôn ngữ',
    sendKeyboardHint: 'Enter gửi · Shift+Enter xuống dòng · Ctrl+V dán ảnh hoặc link ảnh',
    tryOnOpen: 'Thử đồ',
    tryOnTitle: 'Thử đồ ngay trong chat',
    tryOnModelPhoto: 'Ảnh người mẫu',
    tryOnGarmentPhoto: 'Ảnh trang phục',
    tryOnGarmentSourceTitle: 'Chọn nguồn ảnh trang phục',
    tryOnGarmentSourceDevice: 'Chọn ảnh trong máy',
    tryOnGarmentSourceRecent: 'Chọn từ 20 ảnh shop đề xuất gần nhất',
    tryOnGarmentRecentEmpty: 'Chưa có ảnh đề xuất gần đây.',
    tryOnGenerate: 'Tạo ảnh thử đồ',
    tryOnGenerateWithCost: 'Tạo ảnh thử đồ (-{credits} credits)',
    tryOnPreparing: 'Đang tạo ảnh thử đồ…',
    tryOnNeedBoth: 'Cần đủ ảnh người mẫu và ảnh trang phục.',
    tryOnGarmentLimitReached: 'Bạn chỉ có thể chọn tối đa {max} món trang phục.',
    tryOnGarmentItemsLabel: 'món',
    tryOnFailed: 'Không tạo được ảnh thử đồ.',
    tryOnReady: 'Đã tạo ảnh thử đồ. Bạn có thể gửi ngay trong chat.',
    tryOnChargedToast: 'Đã trừ {cost} credits. Còn lại {remaining} credits.',
    tryOnCreditsBalanceLabel: 'Số dư: {credits}',
    tryOnTopUpCredits: 'Nạp credit',
    tryOnResultViewLarge: 'Xem ảnh thử đồ lớn',
    tryOnResultDownload: 'Tải xuống',
    tryOnEmbedGarmentFromPage: 'Ảnh sản phẩm đang xem',
    tryOnEmbedGarmentFromPageWithSku: 'Sản phẩm đang xem (SKU: {sku})',
    tryOnEmbedOnlyFlowHint:
      'Chọn ảnh người của bạn (lần sau trình duyệt này nhớ trong khung chat). Ảnh trang phục đã lấy từ sản phẩm đang xem. Thử đồ tốn credits — nạp bằng nút trong cùng khung chat (cùng tab shop, không cần mở tab NanoAI riêng).',
    guestCreditWalletLoginTitle: 'Đăng nhập để dùng ví credit',
    guestCreditWalletLoginDescription:
      'Thử đồ và nạp credit cần xác thực email (mã OTP). Hoàn tất bên dưới để tiếp tục.',
    toastGuestTopUpLoginRequired: 'Vui lòng đăng nhập bằng email (OTP) trước khi nạp credit.',
    toastTryOnInsufficientCredits: 'Không đủ credit. Vui lòng nạp thêm rồi thử lại.',
    guestAuthPromptTitle: 'Đăng nhập để lưu lịch sử lâu dài',
    guestAuthPromptBody: 'Bạn vẫn có thể chat ngay. Đăng nhập giúp đồng bộ hội thoại khi đổi máy/trình duyệt.',
    guestAuthEmailPlaceholder: 'Nhập email của bạn',
    guestAuthSendMagicLink: 'Gửi link đăng nhập',
    guestAuthSendOtp: 'Gửi mã OTP',
    guestAuthOtpPlaceholder: 'Nhập mã OTP 6 số',
    guestAuthVerifyOtp: 'Đăng nhập',
    guestAuthRequiredAfterLimit: 'Bạn đã nhắn {count} tin. Vui lòng xác thực email để tiếp tục chat.',
    guestAuthEmailSent: 'Đã gửi email xác thực. Vui lòng kiểm tra hộp thư.',
    guestAuthCheckEmailSpamTrashHint:
      'Vui lòng kiểm tra mã OTP trong Hộp thư đến, Thư rác (Spam) hoặc Thùng rác (Trash). Nếu không thấy, hãy tìm mã cả ở Thùng rác.',
    guestAuthOpenGmail: 'Mở Gmail kiểm tra mã',
    guestAuthOpenMailbox: 'Mở hộp thư kiểm tra mã',
    guestAuthOtpInvalid: 'Mã OTP không hợp lệ hoặc đã hết hạn.',
    guestAuthAccountLocked: 'Tài khoản đã bị khóa.',
    guestAuthRateLimited: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau {seconds} giây.',
    guestAuthRememberDeviceHint:
      'Tin cậy thiết bị/trình duyệt này lâu dài (đăng nhập lại cùng email sẽ bỏ qua OTP).',
    guestAuthVerifyingProgress: 'Đang đăng nhập, vui lòng chờ...',
    shopTypingHint: 'Shop {shop} đang soạn thông tin để gửi…',
    consultLinkShopPreparingHint: 'Cửa hàng đang gửi thông tin sản phẩm…',
    similarAlternativesTemplateMessage:
      'Bên em có thêm một số mẫu khác bên dưới, anh/chị tham khảo ạ.',
    similarConstraintMissMessage: 'Em chưa thấy mẫu khóa số trong các mẫu đang có.',
    productSearchTemplateMessage:
      'Dạ em gửi vài mẫu phù hợp bên dưới ạ. Anh/chị ưng mẫu nào bấm Tư vấn để em xem màu/size hoặc bấm Mua để đặt nhé.',
    photoAngleDetailTemplateMessage:
      'Dạ anh/chị bấm "Xem chi tiết" trên thẻ sản phẩm bên dưới để xem đủ các góc ảnh của mẫu này giúp em nhé.',
    itFeatureLinkOneLead: 'Dạ, tính năng {name} nằm tại:',
    itFeatureLinkManyLead: 'Dạ, em gửi đường dẫn các tính năng phù hợp:',
    itFeatureLinkClickHint: 'Anh/chị bấm vào link để sử dụng tính năng ạ.',
    itFeatureLinkClarify:
      'Anh/chị muốn dùng tính năng nào? Nhắn tên tính năng, ví dụ thử đồ 1 người hoặc thiết kế logo, để em gửi đúng link ạ.',
    itFeatureLinkPause: 'Dạ em chào anh/chị. Khi cần dùng tính năng, nhắn tên tính năng để em gửi link ạ.',
    studyHelpPickHint: 'Anh/chị muốn học bài. Bấm tính năng bên dưới ạ.',
    itFeatureConsultIncludes: 'Gồm: {features}.',
    itFeatureConsultTap: 'Anh/chị bấm nút bên dưới để mở tính năng ạ.',
    visionPickHint: '',
    visionPickBusy: 'Đang gửi…',
    visionPickError: 'Không gửi được lựa chọn. Thử lại.',
    visionProductLink: 'Tư vấn',
    visionProductBuy: 'Mua ngay',
    guestProductAddToCart: 'Thêm giỏ',
    guestProductPlaceOrder: 'Đặt hàng',
    visionProductViewDetails: 'Xem chi tiết',
    visionProductVideo: 'Video',
    visionVideoCloseAria: 'Đóng video',
    productShelfButton: 'Sản phẩm',
    urlProductContextChipLabel: 'Gửi mã SP đang xem',
    urlProductContextChipAria:
      'Gửi shop ngữ cảnh sản phẩm trên trang này (mã, ảnh). Bỏ qua nếu bạn nhập tin nhắn khác trước.',
    urlProductContextChipDismissAria: 'Đóng — không gửi mã sản phẩm đang xem',
    productShelfTitle: 'Gợi ý tương tự cho bạn',
    productShelfEmpty:
      'Chưa có gợi ý tương tự. Chat với shop (hoặc gửi ảnh SP) để nhận gợi ý, hoặc tìm trong kho bên trên.',
    productShelfSearchPlaceholder: 'Tìm trong kho (mô tả, kiểu dáng…)',
    productShelfSearchButton: 'Tìm',
    productShelfSearchImage: 'Ảnh',
    productShelfSearchClear: 'Xóa lọc',
    productShelfSearching: 'Đang tìm…',
    productShelfSearchFailed: 'Không tìm được. Thử lại sau khi đồng bộ vector kho.',
    productShelfSearchNoResults: 'Không có sản phẩm khớp.',
    productShelfBuy: 'Mua',
    purchaseOpenSiteToast: 'Đã mở trang sản phẩm trên website shop.',
    purchaseOpenCartUrlToast: 'Đã mở trang thêm giỏ trên website shop.',
    purchaseMissingProductUrlToast: 'Mẫu này chưa có link trang sản phẩm — shop vui lòng thêm URL trong kho.',
    purchaseMissingSkuToast: 'Mẫu này chưa có mã SKU — shop vui lòng thêm SKU trong kho.',
    purchaseMissingCartTemplateToast:
      'Chưa liên kết được giỏ web. Đăng website shop trên hệ thống, hoặc dán URL giỏ của web khách có {sku}.',
    productConsultProductRefFromSku: 'mã sản phẩm {sku}',
    productConsultProductRefFromName: 'mẫu {name}',
    productConsultAskShipping:
      'Em nhận tin về {productRef} — anh/chị muốn hỏi giao hàng hay chi tiết sản phẩm trước ạ?',
    productConsultAskDetail:
      'Em nhận tin tư vấn về {productRef} — anh/chị muốn hỏi thêm điểm nào ạ?',
    productConsultAskDetailFromSku:
      'Mình quan tâm mẫu này "{sku}", shop tư vấn cho mình nhé.',
    pageContextInboundConsultNoSku:
      'Chào anh/chị! Anh/chị vừa vào từ trang sản phẩm — nhắn em thêm để em hỗ trợ đúng ý nhé ạ.',
    pageContextInboundImageOnlyNote:
      'Khách mở link sản phẩm — ảnh đã gửi kèm tin để shop tư vấn (giống đính ảnh).',
    guestProfileDialogTitle: 'Giúp shop xưng hô đúng ý bạn',
    guestProfileDialogDescription:
      'Thông tin lưu một lần trên tài khoản NanoAI (dùng cho mọi shop): ngày sinh và giới tính (nam hoặc nữ) để xưng hô anh/chị và gợi ý tư vấn phù hợp. Bạn có thể bỏ qua và nhập sau.',
    guestProfileBirthLabel: 'Ngày sinh',
    guestProfileBirthDayPlaceholder: 'Ngày',
    guestProfileBirthMonthPlaceholder: 'Tháng',
    guestProfileBirthYearPlaceholder: 'Năm',
    guestProfileGenderLabel: 'Giới tính',
    guestProfileGenderMale: 'Nam',
    guestProfileGenderFemale: 'Nữ',
    guestProfileSave: 'Lưu',
    guestProfileRemindLater: 'Để sau',
    guestProfileInvalid: 'Vui lòng chọn đủ ngày sinh và giới tính.',
    birthdayPromoComposerHint:
      'Ưu đãi sinh nhật: giảm {percent}% — áp dụng tự động cho giá các sản phẩm trong kho trong tuần trước sinh nhật khi đặt qua chat, không cần mã giảm giá.',
    birthdayPromoChatGreeting:
      'Chúc mừng sinh nhật bạn!\n{shopName} gửi lời chúc và tặng bạn ưu đãi giảm {percent}% trên giá sản phẩm trong kho khi đặt qua chat — áp dụng tự động trong tuần trước sinh nhật, không cần mã giảm giá.',
    birthdayPromoEnterToastTitle: 'Ưu đãi sinh nhật {percent}%',
    birthdayPromoEnterToastDescription: 'Giá trên kệ đã giảm tự động. Chúc bạn mua sắm vui vẻ!',
  },
  messagingMyChats: {
    pageTitle: 'Tin nhắn của tôi',
    pageDescription: 'Các cửa hàng bạn đã nhắn qua NanoAI.',
    emptyList: 'Bạn chưa có hội thoại nào. Mở liên kết chat của cửa hàng để bắt đầu.',
    openChat: 'Mở chat',
    lastActivity: 'Hoạt động gần nhất',
    loadFailed: 'Không tải được danh sách.',
    backHomeAria: 'Về trang chủ',
  },
  messagingMyOrders: {
    pageTitle: 'Đơn hàng của tôi',
    composerOrdersLabel: 'Đơn hàng',
    pageDescription: 'Đơn đặt qua chat NanoAI — trạng thái thanh toán và giao hàng theo từng đơn.',
    emptyList: 'Chưa có đơn hàng. Đặt trong chat với shop để thấy đơn tại đây.',
    loadFailed: 'Không tải được danh sách.',
    backHomeAria: 'Về trang chủ',
    openChat: 'Mở chat',
    createdAt: 'Đặt lúc',
    totalLabel: 'Tổng đơn',
    payStatus: 'Thanh toán',
    shipStatus: 'Giao hàng',
    stAwaiting: 'Chờ đặt cọc (chuyển khoản)',
    stChecking: 'Đang xác nhận CK',
    stPaid: 'Đã thanh toán',
    stManual: 'Chờ shop xử lý',
    stCancelled: 'Đã hủy',
    shPending: 'Chờ xử lý',
    shConfirmed: 'Đã xác nhận',
    shPacking: 'Đang đóng gói',
    shShipping: 'Đang giao',
    shDelivered: 'Đã giao',
    shReturned: 'Hoàn / trả',
    shCancelled: 'Hủy giao',
    orderIdLabel: 'Mã đơn',
    transferMemoLabel: 'Mã CK (nội dung chuyển khoản)',
    qtyLabel: 'Số lượng',
    colorLabel: 'Màu / mẫu',
    sizeLabel: 'Size',
    noteLabel: 'Ghi chú',
    unitPriceLabel: 'Đơn giá',
    depositPctLabel: 'Tỷ lệ cọc',
    amountDueLabel: 'Cần thanh toán (cọc)',
    paidRecordedLabel: 'Đã thanh toán',
    balanceOnDeliveryLabel: 'Cần thanh toán khi nhận hàng (còn lại)',
    shipToLabel: 'Giao đến',
    productPhotoAlt: 'Ảnh sản phẩm đã đặt',
    variantImagesSectionLabel: 'Ảnh màu / mẫu đã chọn',
    totalQtySummaryLabel: 'Tổng số lượng',
    viewTimelineButton: 'Xem timeline đơn hàng',
    timelineTitle: 'Timeline đơn hàng',
    timelineLoadFailed: 'Không tải được lịch sử đơn.',
    timelineEmpty: 'Chưa có sự kiện nào.',
  },
  footer: {
    platformTitle: 'NanoAI Platform',
    platformDescription: 'Nền tảng AI hỗ trợ học tập và sáng tạo nội dung số.',
    policyTitle: 'Minh bạch quảng cáo',
    policyNotice: 'Nội dung trên nền tảng được hiển thị trung tính, không cam kết kết quả tuyệt đối. Người dùng cần dùng thử và tự đánh giá đầu ra trước khi sử dụng.',
    contactTitle: 'Liên hệ hỗ trợ',
    contactEmailLabel: 'Email',
    contactEmailValue: 'support@nanoai.vn',
    supportHours: 'Giờ hỗ trợ: 08:30 - 17:30 (Thứ 2 - Thứ 7)',
    adDisclosure: 'NanoAI tuân thủ chính sách nội dung quảng cáo của Google, Meta và TikTok tại Việt Nam.',
    rights: '© NanoAI. All rights reserved.',
    privacyPolicyLink: 'Chính sách quyền riêng tư',
    termsOfServiceLink: 'Điều khoản dịch vụ',
    returnPolicyLink: 'Chính sách đổi trả',
    shippingPolicyLink: 'Chính sách giao hàng',
    paymentPolicyLink: 'Chính sách thanh toán',
    contactPageLink: 'Liên hệ',
    dataDeletionLink: 'Xóa dữ liệu người dùng',
  },
  navGroup: {
    try_on: 'Thử đồ & Phối đồ',
    education: 'Giáo dục & Đào tạo',
    image_edit: 'Chỉnh sửa ảnh',
    design_creative: 'Thiết kế & Sáng tạo',
    three_d_special: '3D & Chuyên dụng',
    music_ai: 'Âm nhạc AI',
    system: 'Hệ thống',
  },
  tool: {
    try_on: 'Thử đồ',
    restore_image: 'Phục dựng ảnh',
    enhance_image: 'Làm nét ảnh',
    beautify_image: 'Làm đẹp ảnh',
    merge_image: 'Ghép ảnh',
    create_banner: 'Tạo banner',
    wedding_invitation_ai: 'Tạo thiệp cưới AI',
    text_to_image: 'Tạo ảnh bằng ý tưởng',
    infographic_from_book: 'Infographic từ sách',
    sketch_to_image: 'Dựng ảnh từ phác thảo',
    create_id_photo: 'Tạo ảnh thẻ',
    design_logo: 'Thiết kế logo',
    story_with_images: 'Kể chuyện bằng ảnh',
    create_sticker: 'Tạo nhãn dán',
    create_product_label: 'Tạo nhãn giới thiệu sản phẩm',
    create_barcode: 'Tạo mã vạch & QR Code',
    design_package: 'Thiết kế bao bì (hộp, túi)',
    design_flat_bag: 'Thiết kế túi đựng (mặt phẳng)',
    cylinder_wrap_mockup: 'Mockup nhãn chai / lon',
    create_seal_warranty_label: 'Tạo tem niêm phong, bảo hành',
    design_stamp: 'Thiết kế con dấu',
    meme_maker: 'Chế ảnh',
    remove_object: 'Xóa vật thể',
    remove_bg_png: 'Xóa nền PNG',
    replace_product_bg: 'Thay nền ảnh',
    edit_image_by_request: 'Sửa ảnh theo yêu cầu',
    product_3d_sample: 'Ảnh sản phẩm mẫu 3D',
    model_3d_from_image: 'Mô hình 3D từ ảnh',
    create_video_from_image: 'Tạo video AI (Veo)',
    flow_music_veo_video: 'Video âm nhạc AI (Flash + Veo)',
    interior_exterior: 'Nội ngoại thất',
    my_house: 'Kiểu nhà bạn muốn xây',
    portrait_photo: 'Ảnh chân dung',
    expand_frame: 'Mở rộng khung hình',
    face_swap: 'Hoán đổi khuôn mặt',
    translate_document_image: 'Dịch ảnh tài liệu',
    lyria3_instrumental_song: 'Tạo bài nhạc (có lời / không lời)',
    meeting_recorder_report: 'Ghi âm & báo cáo cuộc họp',
    ai_language_learning: 'Học ngoại ngữ AI',
    ai_learn_vietnamese: 'Học tiếng Việt',
    ai_learn_chinese: 'Học tiếng Trung',
    ai_learn_japanese: 'Học tiếng Nhật',
    ai_learn_korean: 'Học tiếng Hàn',
    create_curriculum: 'Tạo giáo trình',
    my_curricula: 'Giáo trình của tôi',
    curriculum_plan: 'Gói giáo trình',
    student_study_package: 'Gói học sinh',
    online_exam: 'Tạo bài thi trực tuyến',
    homework_online: 'Tạo bài tập về nhà',
    classroom_game: 'Trò chơi trên lớp',
    homework_help: 'Hỗ trợ làm bài',
    ai_tutor: 'Gia sư AI',
    classes: 'Lớp học',
    try_on_1: 'Thử đồ 1 người',
    try_on_2: 'Thử đồ 2 người',
    try_on_3: 'Thử đồ 3 người',
    try_on_4: 'Thử đồ 4 người',
    try_on_5: 'Thử đồ 5 người',
    image_result_display: 'Hiển thị kết quả ảnh',
    catalog_photo_pack: 'Tạo ảnh đăng Facebook',
    admin: 'Quản trị',
  },
  creationSidebar: {
    back: 'Quay lại',
    relatedTitle: 'Liên quan',
    popularTitle: 'Nhiều người dùng',
  },
  imageResultDisplay: {
    pageTitle: 'Cách xem ảnh trước & sau',
    pageIntro:
      'Mặc định: kéo so sánh một khung (giống Thiết kế nội ngoại thất). Có thể chọn hai ảnh cạnh nhau. Thiết lập áp cho mọi công cụ chỉnh ảnh; có thể đổi tạm ngay trên từng trang kết quả.',
    modeSplitTitle: 'Hai ảnh cạnh nhau',
    modeSplitDesc: 'Ảnh gốc và ảnh sau xử lý hiển thị riêng, bấm ảnh để xem phóng to như trước.',
    modeCompareTitle: 'Kéo so sánh (mặc định)',
    modeCompareDesc: 'Một khung: kéo thanh giữa — trái ảnh gốc, phải kết quả; có fullscreen như các công cụ ảnh khác đồng bộ kiểu này.',
    persistNote: 'Lưu trong trình duyệt của bạn (thiết bị này).',
  },
  imageGenerationClient: {
    unexpectedNoUrl:
      'Máy chủ có thể đã xử lý xong nhưng trình duyệt không nhận được link ảnh. Mở mục Ảnh đã xử lý trong Dashboard để xem kết quả hoặc thử lại.',
    clientFault:
      'Lỗi kết nối hoặc hết thời gian chờ. Ảnh có thể đã được lưu — kiểm tra Ảnh đã xử lý hoặc thử lại.',
    imageEngineLabel: 'Model',
    imageEngineGemini: 'NanoAI 2K',
    imageEngineGpt: 'NanoAI 2M',
    imageEngineQuality: 'Chất lượng',
    imageEnginePickQuality: 'Chưa chọn — chọn một mức',
  },
  taskHub: {
    pageTitle: 'Tác vụ & hàng đợi',
    pageDescription:
      'Theo dõi xử lý đang chạy (ảnh, video, dịch hàng loạt, giáo trình) và mở nhanh từng công cụ.',
    sectionRunning: 'Đang xử lý',
    sectionRecent: 'Vừa hoàn tất hoặc lỗi (7 ngày)',
    emptyRunning: 'Không có tác vụ đang chạy.',
    emptyRecent: 'Chưa có tác vụ hoàn tất gần đây trong 7 ngày.',
    openTool: 'Mở công cụ',
    batchSummary: '{done}/{total} xong',
    itemsCount: '{n} mục',
    worksheetSection: 'Bài tập / giáo trình (chạy nền)',
    worksheetParseSgk: 'Trích SGK',
    worksheetQuiz: 'Tạo quiz theo bước',
    worksheetEssay: 'Chấm / tạo bài luận',
    worksheetUnknownType: 'Tác vụ worksheet',
    statusProcessing: 'Đang chạy',
    statusFailed: 'Lỗi',
    statusCompleted: 'Xong',
    statusCancelled: 'Đã hủy',
    statusMixed: 'Một phần',
    hintTranslateProgress:
      'Lô dịch ảnh: mở trang công cụ để xem tiến độ chi tiết, tải ZIP và hủy lô.',
    linkProcessedImages: 'Ảnh đã xử lý',
    linkTranslateHistory: 'Lịch sử dịch ảnh',
    linkTranslateProgress: 'Tiến trình dịch ảnh',
    autoRefreshNote:
      'Có tác vụ đang chạy: tự làm mới khoảng 8 giây một lần (tab đang mở). Hết hàng đợi: chỉ cập nhật khi bạn chuyển lại tab này.',
    sectionHubPlans: 'Kế hoạch đa bước (NanoAI Assistant)',
    emptyHubPlans: 'Chưa có kế hoạch đa bước đang chạy.',
    hubPlanSteps: '{done}/{total} bước',
    hubPlanContinue: 'Tiếp tục',
    hubPlanCancel: 'Hủy',
    hubPlanStatusActive: 'Đang thực hiện',
    hubPlanStatusCompleted: 'Hoàn tất',
  },
  meetingRecorder: {
    cardTitle: 'Ghi âm cuộc họp → báo cáo AI',
    cardDescription:
      'Ghi âm trên trình duyệt không tính phí. Tên cuộc họp tự lưu trên thiết bị khi bạn bấm bắt đầu ghi. Chỉ khi tạo báo cáo AI hệ thống mới trừ credits theo độ dài ghi âm.',
    freeRecordingNote: 'Ghi âm và lưu tên cuộc họp: không trừ credits.',
    silenceAutoStopNote:
      'Nếu không phát hiện tiếng nói trong 5 phút liên tục, ghi âm sẽ tự dừng và lưu bản ghi như khi bạn bấm dừng.',
    autoStoppedBySilence: 'Đã tự dừng ghi âm: không phát hiện tiếng nói trong 5 phút.',
    segmentAutoSplitNote:
      'Cứ mỗi 5 phút hệ thống tự kết thúc đoạn hiện tại và bắt đầu đoạn mới (cùng micro), không cần cắt file trên máy chủ.',
    segmentRotatedToast: 'Đã tự chuyển sang đoạn ghi mới (5 phút).',
    chargeNote:
      'Tạo báo cáo AI (biên bản + tóm tắt): 5 phút đầu 1 credit; từ phút thứ 6 trở đi mỗi phút thêm 0,2 credit (làm tròn lên phần vượt).',
    sessionNote:
      'Bản ghi được lưu trên máy chủ tối đa {days} ngày rồi tự xóa. Trong phiên này bạn vẫn nghe/tải file cục bộ; tên cuộc họp tự lưu trên thiết bị khi bạn bấm bắt đầu ghi.',
    meetingTitleLabel: 'Tên cuộc họp',
    meetingTitlePlaceholder: 'Ví dụ: Họp dự án Q1',
    savingRecording: 'Đang lưu bản ghi lên máy chủ…',
    saveRecordingFailed: 'Không lưu được bản ghi. Kiểm tra mạng và thử lại.',
    retrySaveRecording: 'Thử lưu lại bản ghi',
    needServerRecording: 'Cần lưu bản ghi lên máy chủ trước khi tạo báo cáo AI.',
    startRecording: 'Bắt đầu ghi',
    stopRecording: 'Dừng ghi',
    stopRecordingConfirmTitle: 'Xác nhận dừng ghi âm',
    stopRecordingConfirmDescription:
      'Chỉ bấm xác nhận khi cuộc họp đã thực sự ngừng. Bản ghi sẽ được lưu; credits chỉ trừ khi bạn tạo báo cáo AI.',
    stopRecordingConfirmOk: 'Xác nhận — cuộc họp đã ngừng',
    stopRecordingConfirmContinue: 'Tiếp tục ghi',
    recording: 'Đang ghi…',
    idleHint: 'Cho phép truy cập micro khi trình duyệt hỏi.',
    recordingTimeLabel: 'Đang ghi: {duration}',
    durationLabel: 'Thời lượng: {duration}',
    createNewMeeting: 'Tạo cuộc họp mới',
    stopBeforeNewMeeting: 'Dừng ghi âm trước khi tạo cuộc họp mới.',
    downloadRecording: 'Tải file ghi âm',
    generateReport: 'Tạo báo cáo AI',
    reportLanguageLabel: 'Ngôn ngữ báo cáo',
    estimatedCost: 'Ước tính: {credits} credits',
    costExplain:
      '5 phút đầu: 1 credit; sau đó mỗi phút (làm tròn lên phần thời gian vượt quá 5 phút) thêm 0,2 credit — ví dụ 5:47 ≈ 1,2 credit.',
    needRecording: 'Hãy ghi âm ít nhất vài giây trước khi tạo báo cáo.',
    processing: 'Đang phân tích âm thanh…',
    reportHeading: 'Báo cáo cuộc họp',
    briefReportHeading: 'Báo cáo ngắn (ý chính)',
    fullReportHeading: 'Báo cáo chi tiết',
    transcriptHeading: 'Phiên âm',
    copy: 'Sao chép',
    copied: 'Đã sao chép',
    downloadMd: 'Tải báo cáo (.md)',
    downloadBriefMd: 'Tải bản ngắn (.md)',
    micError: 'Không bật được micro. Kiểm tra quyền trình duyệt.',
    fileTooLarge: 'File âm thanh quá lớn (giới hạn 20MB).',
    genericError: 'Có lỗi xảy ra. Thử lại sau.',
    insufficientCredits: 'Không đủ credits.',
  },
  flowMusicVeo: {
    pageTitle: 'Tạo video âm nhạc AI (lời Flash + Veo)',
    metaDescription:
      'Sinh lời theo từng đoạn (Flash + JSON), phong cách Lyria có lời, clip đầu từ ảnh rồi Veo kéo dài nối tiếp — mỗi bước một prompt kèm lời đoạn đó. Một file MP4 liền. Âm thanh do Veo sinh.',
    headline: 'Video âm nhạc — lời (Flash) + hình & nhạc (Veo)',
    subtitle:
      'Bước 1: thể loại (Flash) + ảnh/gợi ý. Bước 4: các ô lời xếp liền; «Mở ô lời …» hoặc «Tạo video dài thêm ~8 giây» để thêm đoạn; sinh lời hoặc gõ tay — dưới mỗi đoạn là Veo (ảnh rồi nối video).',
    stepLyricsTitle: 'Bước 1 — Thể loại nhạc & gợi ý (Flash sinh lời)',
    stepLyricsBody:
      'Chỉ thể loại + ảnh + gợi ý cho Flash (không chọn giọng/tempo ở đây). Bước 4: các ô lời hiện cùng lúc; thêm ô bằng «Mở ô lời …» hoặc «Tạo video dài thêm ~8 giây» (tối đa 20). «Sinh lời đoạn …» hoặc gõ tay.',
    lyricsModeLabel: 'Cách sinh lời',
    lyricsModeAllAtOnce: 'Một lần — đủ N đoạn',
    lyricsModeProgressive: 'Từng đoạn — đến đâu sinh đến đó',
    lyricsProgressiveHelp:
      'Bước 1 — chọn thể loại → ảnh → gợi ý; xuống bước 4: các ô lời xếp liền từ trên xuống, bấm «Sinh lời đoạn …» tại ô đang cần. Giọng/tempo/cấu trúc chọn khi tạo video (Veo). «Mở ô lời đoạn …» thêm một hàng trống (tối đa 20). Mỗi lần sinh: {credits} credit — tách với nút video.',
    openNextLyricsSegmentButton: 'Mở ô lời đoạn {k}',
    segmentVideoSubBlockHint: 'Video Veo (luồng riêng, sau khi lời đã ổn):',
    progressiveStyleOnlyInStep1Note:
      'Bước 1 chỉ chọn thể loại nhạc cho Flash sinh lời; giọng, tempo, cấu trúc… chọn khi tạo video ở bước 4.',
    progressiveExtendStyleLockedNote:
      'Thể loại nhạc giữ như đã chọn khi sinh lời; chỉnh giọng/tempo/cấu trúc bên dưới cho từng bước Veo. Có thể thêm gợi ý hình / máy / nhân vật (tùy chọn).',
    lyricsGenreOnlyHelp:
      'Chỉ đưa vào prompt sinh lời (Flash). Giọng, tempo, cấu trúc… chọn khi tạo video (Veo), không gửi lúc sinh lời.',
    veoStyleFieldsIntro:
      'Giọng, ngôn ngữ hát, tempo và cấu trúc — gửi Veo cho clip này (không dùng khi sinh lời).',
    progressiveVideoSectionTitle: 'Tạo video — đoạn {k}',
    generateNextSegmentButton: 'Sinh lời đoạn {k} / {n}',
    successLyricsOneSegment: 'Đã sinh đoạn {k}/{n}. Tiếp tục hoặc xuống bước sau khi đủ các đoạn.',
    incrementalPlanFrozenHelp: 'Đã bắt đầu sinh từng đoạn — không đổi số đoạn. «Làm lại từ đầu» để đổi.',
    lyricsModeFrozenHint: 'Đã có lời từ AI — không đổi luồng sinh. Dùng «Làm lại từ đầu».',
    progressiveNoNextSegment: 'Đã đủ các ô đoạn — xuống bước 4 hoặc «Làm lại từ đầu».',
    hintLabel: 'Gợi ý chủ đề / câu chuyện (tùy chọn nếu có ảnh)',
    hintPlaceholder: 'VD: Bài pop tiếng Việt về mùa hè và biển, tâm trạng vui…',
    lyricsImageHelp: 'Ảnh tham chiếu tâm trạng (tùy chọn) — Flash đọc ảnh để gợi ý lời.',
    generateLyricsButton: 'Sinh lời (Flash)',
    generatingLyrics: 'Đang sinh lời…',
    lyricsNeedHintOrImage: 'Cần gợi ý ít nhất 4 ký tự hoặc một ảnh.',
    successLyrics: 'Đã sinh lời — hãy kiểm tra và chỉnh sửa.',
    successLyricsBlocks: 'Đã sinh {n} đoạn lời liên kết (JSON) — kiểm tra từng ô ở bước 4.',
    lyricsBlockCountLabel: 'Số đoạn lời / clip 8s',
    lyricsBlockCountHelp: 'Flash sinh đúng số đoạn này (JSON); nên trùng số ô lời ở bước 4 và số lần nối Veo.',
    openingLyricsLabel: 'Đoạn lời cho clip 8 giây đầu',
    openingLyricsHelp:
      'Nhập đủ vài dòng trong ô đoạn 1 (khoảng ~8 giây hát). Prompt Veo gồm đoạn này và mô tả phong cách ở phần tạo video.',
    fillOpeningButton: 'Lấy đoạn đầu từ toàn bộ lời',
    assignOpeningToSegment1: 'Đã gán lời đoạn đầu vào ô đoạn 1.',
    styleBlockTitle: 'Bước 2 — Phong cách âm nhạc (giống Lyria có lời)',
    styleBlockBody:
      'Các lựa chọn được đưa vào prompt Veo dạng mô tả tiếng Anh (thể loại, giọng, tempo, cấu trúc…). Không tạo file MP3 — Veo tự sinh âm thanh video.',
    genreLabel: 'Thể loại',
    voiceGenderLabel: 'Giọng (nam/nữ/…)',
    voiceTimbreLabel: 'Timbre / màu giọng',
    voiceLangLabel: 'Ngôn ngữ hát',
    bpmLabel: 'Tempo (BPM)',
    structureLabel: 'Cấu trúc bài',
    densityLabel: 'Độ dày phối khí',
    videoBlockTitle: 'Bước 3 — Ảnh & clip 8 giây (720p)',
    videoBlockBody:
      'Một ảnh: khung đầu image-to-video. Hai hoặc ba ảnh: chỉ dùng ảnh tham chiếu (API không kết hợp khung đầu + tham chiếu). Tối đa 3 file.',
    aspectLabel: 'Tỷ lệ',
    aspect169: '16:9',
    aspect916: '9:16',
    framesLabel: 'Ảnh (1–3)',
    framesHelpSingle: 'Một file: ảnh khung đầu video.',
    framesHelpMulti: 'Hai hoặc ba file: toàn bộ là ảnh tham chiếu (ASSET), không có khung đầu riêng.',
    visualExtraLabel: 'Gợi ý hình ảnh thêm (tùy chọn)',
    visualExtraPlaceholder: 'VD: Hoàng hôn, slow motion, góc máy gần mặt khi hát…',
    createClip8s: 'Tạo clip 8s (720p)',
    creatingClip: 'Đang tạo clip 8s (Veo)…',
    clip720Note:
      'Mỗi đoạn là một clip Veo ~8s độc lập (cùng bộ ảnh đoạn 1); sau đó ghép MP4 trên server. Mỗi clip ~8 credits; ghép không tốn credits.',
    needImage: 'Cần ít nhất một ảnh.',
    previewTitle: 'Ghi chú xem thử',
    downloadMp4: 'Tải file MP4',
    segmentIndexLabel: 'Đoạn {n}',
    createSegment1VideoButton: 'Tạo clip đoạn 1 từ ảnh (~8s, 720p)',
    addEightMoreVideoButton: 'Tạo video dài thêm ~8 giây',
    addEightMoreVideoHelp:
      'Mở ô lời đoạn tiếp theo: sinh lời hoặc gõ tay, rồi tạo clip ~8s độc lập cho đoạn đó (cùng ảnh đoạn 1). Cuối cùng có thể ghép các clip thành một MP4.',
    extendSegmentVideoButton: 'Tạo clip đoạn {k} (~8s, độc lập)',
    extendingVeoSegmentBusy: 'Đang tạo clip đoạn {k} (Veo) — có thể vài phút…',
    videoSequentialBlockIntro: 'Video và nút bước kế hiển thị ngay bên dưới từng đoạn.',
    videoImagesOnlyStep3Note:
      'Ảnh và tỷ lệ chọn ở đoạn 1 được dùng lại cho mọi clip đoạn sau (mỗi clip sinh riêng, không extend).',
    previewInStep4Note: 'Mỗi mốc video nằm ngay trong bước 4 (không gom chỗ khác).',
    videoForSegmentLockedNote:
      'Phần Veo của đoạn này mở sau khi bạn bấm «Tạo video dài thêm ~8 giây» và đã có clip đoạn trước.',
    successExtendSegment: 'Đã tạo xong clip đoạn {k}. Xem video bên dưới.',
    partialSegmentsFail: 'Dừng khi tạo đoạn {n} — các clip trước vẫn xem/tải/ghép được.',
    startOver: 'Làm lại từ đầu',
    veoAudioNote:
      'Âm thanh trong file MP4 do Veo sinh theo prompt (lời + mô tả phong cách), không phải file nhạc tải lên.',
    successClip: 'Đã tạo clip 8s.',
    segmentCountLockedHelp:
      'Đã mở thêm ô lời (hoặc sinh lời bằng AI) — không tự thu số đoạn. «Làm lại từ đầu» để đặt lại.',
    lyricsLockedNote: 'Lời các đoạn đã khóa (đúng thứ tự gửi Veo).',
    segmentsCountSyncedNote: 'Cùng số đoạn với bước 1: {n}.',
    videoAfterSegmentLabel: 'Sau đoạn lời {n} (ước tính ~{seconds}s)',
    downloadMp4Step: 'Tải MP4 — mốc {n}',
    extendPerStepSectionTitle: 'Tùy chọn mỗi clip đoạn',
    extendPerStepSectionBody:
      'Phong cách nhạc (bước 2) áp dụng cho mọi clip; góc máy / nhân vật có thể chỉnh trước mỗi lần tạo clip.',
    extendBridgeLabel: 'Clip ~8 giây độc lập cho đoạn {to} — cùng ảnh đoạn 1; ghép MP4 sau.',
    extendSegmentVisualLabel: 'Gợi ý hình (lần nối này)',
    cameraHintLabel: 'Góc máy / chuyển động camera',
    cameraHintPlaceholder: 'VD: Pan chậm sang trái, góc rộng, handheld nhẹ…',
    characterStoryLabel: 'Hành động nhân vật / diễn biến câu chuyện',
    characterStoryPlaceholder: 'VD: Nhìn ra biển, giơ tay, quay lưng bước đi…',
    standaloneFramesNote:
      'Dùng lại đúng bộ ảnh đã chọn ở đoạn 1. Có thể chỉnh góc máy / nhân vật cho prompt clip này.',
    mergeClipsSectionTitle: 'Ghép các clip đã tạo',
    mergeClipsSectionHelp:
      'Ghép theo thứ tự đoạn 1 → 2 → … thành một MP4. Không trừ credits; cần ffmpeg trên máy chủ.',
    mergeClipsButton: 'Ghép thành một MP4',
    mergingClips: 'Đang ghép video trên server…',
    successMergedClip: 'Đã ghép xong. Xem bên dưới hoặc trong lịch sử.',
  },
  classes: {
    title: 'Lớp học',
    myClasses: 'Lớp của tôi',
    createClass: 'Tạo lớp',
    joinClass: 'Tham gia lớp',
    joinClassForStudent: 'Tham gia lớp · Học sinh',
    createClassForTeacher: 'Tạo lớp · Giáo viên',
    joinClassRoleHint:
      'Tham gia bằng mã lớp: bạn là học sinh/thành viên. Mở link hoặc mã làm bài thi cũng chỉ đăng ký bạn là học sinh. Thầy/cô là người đã tạo lớp và người đã tạo bài thi — không đổi được qua mã hay link tham gia.',
    joinClassPreviewTitle: 'Bạn sắp vào lớp',
    joinClassPreviewCheckHint: 'Hãy kiểm tra đúng lớp — môn — giáo viên trước khi gửi.',
    joinClassPreviewLoading: 'Đang kiểm tra mã…',
    joinClassPreviewNotFound: 'Không có lớp nào với mã này.',
    joinClassPreviewNeedCode: 'Nhập mã lớp để xem tên lớp, môn và giáo viên.',
    createClassFacingSubjectLabel: 'Môn học (hiển thị cho học sinh)',
    createClassFacingSubjectPlaceholder: 'VD: Toán',
    createClassFacingTeacherLabel: 'Tên giáo viên (hiển thị cho học sinh)',
    createClassFacingTeacherPlaceholder: 'VD: Cô Duyên',
    teacherIdentityTitle: 'Cập nhật thông tin cá nhân',
    teacherIdentityLead: 'Cần có họ tên và giới tính trước khi tạo lớp hoặc vào lớp. Nam hiển thị Thầy, nữ hiển thị Cô. Sửa tên tài khoản thì mọi lớp cập nhật theo.',
    teacherIdentityNameLabel: 'Họ và tên',
    teacherIdentityNamePlaceholder: 'Ví dụ: Hoa',
    teacherIdentityGenderLabel: 'Giới tính',
    teacherIdentityMale: 'Nam',
    teacherIdentityFemale: 'Nữ',
    teacherIdentitySave: 'Lưu và tiếp tục',
    teacherIdentityRequired: 'Nhập họ tên và chọn giới tính.',
    teacherIdentitySaved: 'Đã cập nhật. Tên trên các lớp đã đổi theo tài khoản.',
    teacherIdentityEdit: 'Sửa tên tài khoản',
    teacherIdentityShownAs: 'Học sinh thấy: {name}',
    teacherIdentityAccountNote: 'Tên lấy từ tài khoản, không nhập riêng khi tạo lớp.',
    studentIdentityTitle: 'Cập nhật thông tin học sinh',
    studentIdentityLead:
      'Cần có họ tên, ngày sinh, giới tính và mã định danh cá nhân trước khi tham gia lớp. Mã định danh cá nhân khớp danh sách đã có, không tạo thêm học sinh.',
    studentIdentityRequired: 'Nhập họ tên, ngày sinh, mã định danh cá nhân và chọn giới tính.',
    studentIdentitySaved: 'Đã lưu. Tài khoản đã khớp với danh sách lớp theo mã định danh.',
    studentIdentityEdit: 'Sửa thông tin học sinh',
    studentIdentityShownAs: 'Tên trong lớp: {name} · Sinh {birth} · {gender} · Mã {code}',
    studentIdentityAccountNote: 'Họ tên, ngày sinh, giới tính và mã định danh lấy từ tài khoản. Mã này là khóa đồng bộ với danh sách lớp.',
    studentIdentityCodeLabel: 'Mã định danh cá nhân',
    studentIdentityCodePlaceholder: 'Ví dụ HS0000000001',
    rosterTemplate: 'Tải file mẫu',
    rosterImport: 'Nhập danh sách',
    rosterImporting: 'Đang nhập…',
    rosterImportHint: 'File có cột STT, họ tên, ngày sinh và mã định danh cá nhân. Mã định danh cá nhân là bắt buộc. Trùng mã thì ghi đè, không tạo học sinh mới.',
    rosterImportDone: 'Đã ghi đè {updated} học sinh, thêm {inserted} học sinh.',
    rosterImportFailed: 'Không nhập được danh sách.',
    rosterRowError: 'Dòng {row}: {message}',
    rosterCodeRequired: 'Thiếu cột hoặc ô mã định danh.',
    rosterCodeInvalid: 'Mã định danh cần 4–32 chữ hoặc số.',
    rosterNameInvalid: 'Thiếu họ tên.',
    rosterBirthInvalid: 'Ngày sinh không đúng. Dùng dạng ngày/tháng/năm.',
    rosterCodeTaken: 'Mã định danh này đã gắn với học sinh khác.',
    rosterSchemaMissing: 'Danh sách lớp chưa được cập nhật trên máy chủ.',
    rosterNotJoined: 'Chưa vào lớp',
    entryLinkTitle: 'Link vào lớp không cần email',
    entryLinkHint:
      'Đưa link này cho học sinh. Link luôn có hai cách vào lớp: Google, hoặc mã định danh và mật khẩu trên phiếu QR.',
    entryLinkCopy: 'Sao chép link',
    entryLinkCopied: 'Đã chép link',
    entryLoginCodeOnCard: 'Mật khẩu {code}',
    answerCardFoldHint: 'Giáo viên hãy gấp ngược phần dưới này ra đằng sau mã quét.',
    answerCardClassLabel: 'Lớp',
    answerCardJoinCodeLabel: 'Mã lớp',
    entryReissue: 'Cấp lại mật khẩu',
    entryReissuing: 'Đang cấp…',
    entryReissueDone: 'Mật khẩu mới của {name}: {code}. In lại phiếu QR. Mã QR đáp án giữ nguyên.',
    entryReissueFailed: 'Không cấp lại được mật khẩu.',
    entryPageTitle: 'Vào lớp {name}',
    entryPageLead: 'Gõ mã định danh cá nhân và mật khẩu in trên phiếu. Lần sau máy này nhớ em.',
    entryContinue: 'Vào lớp — {name}',
    entryOtherStudent: 'Em khác',
    entryCodeLabel: 'Mã định danh cá nhân',
    entryPasswordLabel: 'Mật khẩu trên phiếu',
    entrySubmit: 'Vào lớp',
    entrySubmitting: 'Đang vào…',
    entryFailed: 'Mã định danh hoặc mật khẩu chưa đúng.',
    entryLocked: 'Nhập sai nhiều lần. Đợi một lát rồi thử lại.',
    entryNotReady: 'Phiếu của lớp chưa được cấp. Nhờ cô giáo mở danh sách học sinh.',
    entryEmailSubject: 'Link cho học sinh vào lớp {name}',
    entryEmailText:
      'Gửi các em link này:\n{url}\nLink có hai cách vào lớp: Google, hoặc mã định danh và mật khẩu trên phiếu QR.',
    createClassFacingFieldsHint:
      'Học sinh sẽ thấy dạng: Tên lớp — Môn — Giáo viên khi tham gia và trong danh sách lớp. Có thể sửa sau ở trang lớp hoặc khi tạo đề thi.',
    updateClassFacingSave: 'Lưu thông tin hiển thị',
    updateClassFacingSaveAsDefaults: 'Lưu làm mặc định cho lớp sau',
    updateClassFacingSuccess: 'Đã cập nhật thông tin lớp.',
    updateClassFacingFailed: 'Không thể lưu thông tin lớp.',
    classPageStudentFacingTitle: 'Học sinh thấy khi tham gia lớp',
    className: 'Tên lớp',
    joinCode: 'Mã tham gia',
    copyCode: 'Sao chép mã',
    copied: 'Đã sao chép',
    joinQrButton: 'Xem mã QR',
    joinQrTitle: 'Mã QR tham gia lớp',
    joinQrHint: 'Học sinh quét mã, rồi chọn một link: tham gia bằng Gmail hoặc bằng mã định danh.',
    joinQrCopyLink: 'Sao chép liên kết',
    joinQrFailed: 'Không tạo được mã QR. Dùng liên kết bên dưới.',
    joinChoiceLink: 'Link tham gia',
    joinChoiceTitle: 'Chọn cách vào lớp',
    joinChoiceLead: 'Chọn một link. Link nào được chọn thì mở đúng cách vào đó.',
    joinChoiceGmail: 'Vào bằng Google',
    joinChoiceGmailHint: 'Đăng nhập Google. Họ tên và mã định danh đã lưu sẽ được điền sẵn.',
    joinChoiceIdentity: 'Vào bằng mã định danh',
    joinChoiceIdentityHint: 'Gõ mã định danh in trên phiếu và mật khẩu trên phiếu QR của học sinh.',
    joinChoiceNotFound: 'Không có lớp với mã này.',
    joinChoiceRecommended: 'Đề xuất',
    joinChoiceExamLead: 'Cần vào lớp trước khi làm bài. Cách đề xuất là Google. Cách còn lại dùng mã định danh và mật khẩu trên phiếu QR.',
    joinWayLead: 'Có hai cách vào lớp. Google dùng tài khoản. Mã định danh dùng mã lớp, mã định danh và mật khẩu cô giáo in trên bảng QR.',
    joinWayIdentityHint: 'Nhập mã lớp, mã định danh và mật khẩu cô giáo in trên bảng QR.',
    joinByCodeLead: 'Lấy ba dòng trên bảng QR cô giáo đã in: mã lớp, mã định danh và mật khẩu.',
    students: 'Học sinh',
    worksheets: 'Phiếu bài tập',
    noClasses: 'Chưa có lớp nào',
    enterCode: 'Nhập mã tham gia',
    join: 'Tham gia',
    alreadyJoined: 'Bạn đã trong lớp này',
    invalidCode: 'Mã không hợp lệ',
    created: 'Đã tạo',
    classNameTaken: 'Trường này đã có lớp {name}. Không tạo thêm lớp trùng.',
    classNameTakenHint: 'Hãy thêm người vào lớp đã có bằng mã tham gia. Không tạo lớp mới.',
    classNameTakenOpen: 'Mở lớp đã có',
    classNameTakenTryOther: 'Nhập tên lớp khác',
    enterClassLead: 'Chọn trường, lớp, rồi môn bạn dạy. Lớp chưa có thì tạo mới. Lớp đã có thì môn của bạn gắn vào lớp đó, học sinh dùng chung.',
    enterClassPickClass: 'Lớp',
    enterClassPickClassPlaceholder: 'Chọn lớp có sẵn hoặc gõ tên lớp mới',
    enterClassSelectPlaceholder: 'Chọn lớp',
    enterClassSearchPlaceholder: 'Gõ tên lớp để tìm…',
    enterClassSelected: 'Lớp đã chọn',
    enterClassSearching: 'Đang tìm lớp…',
    enterClassTypeOwnPlaceholder: 'Tự điền tên lớp',
    enterClassNewNamePlaceholder: 'Tên lớp mới, ví dụ 12A6',
    enterClassListEmpty: 'Trường này chưa có lớp.',
    enterClassExistingClasses: 'Lớp đã có ở trường này',
    enterClassSubject: 'Môn dạy',
    enterClassSubjectRequired: 'Vui lòng chọn môn.',
    enterClassAddSubject: 'Thêm môn',
    enterClassAddSubjectPlaceholder: 'Gõ tên môn, ví dụ Giáo dục quốc phòng',
    enterClassAddSubjectSave: 'Tự điền',
    enterClassAddSubjectSaving: 'Đang lưu…',
    enterClassAddSubjectFailed: 'Không thêm được môn. Thử lại.',
    enterClassAddSubjectExisting: 'Môn đã có — bấm để chọn',
    enterClassSubmit: 'Vào lớp',
    enterClassCreated: 'Đã tạo lớp và gắn môn của bạn.',
    enterClassFailed: 'Không vào được lớp. Thử lại.',
    enterClassAttached: 'Đã gắn môn của bạn vào lớp có sẵn. Học sinh trong lớp dùng chung cho môn này.',
    enterClassAlready: 'Bạn đã dạy môn này ở lớp đó.',
    classSubjectsTitle: 'Môn trong lớp',
    classSubjectsEmpty: 'Chưa có môn nào trong lớp.',
    classSubjectPickHint: 'Chọn môn của một cô để vào. Muốn sang môn khác thì bấm Quay lại.',
    classSubjectOwnOnlyHint: 'Bạn chỉ vào được môn của mình. Môn của cô khác chỉ xem, không mở được.',
    classSubjectBack: 'Quay lại',
    backToList: 'Về danh sách',
    mobileCreateExam: 'Tạo bài thi',
    mobileCreateHomework: 'Tạo bài tập về nhà',
    assignWorksheet: 'Bài tập về nhà',
    classHomeworkListEmpty: 'Chưa có bài tập về nhà nào gắn lớp này.',
    classHomeworkListCreateCta: 'Tạo bài tập về nhà',
    classHomeworkOpenLamBai: 'Trang làm bài',
    classHomeworkAttachOtherClassButton: 'Gắn bài tập vào lớp khác',
    classHomeworkAttachPickTitle: 'Gắn bài tập về nhà vào lớp khác',
    classHomeworkAttachPickDescription:
      'Tạo phiên bài tập mới (mã và link riêng) với cùng nội dung, gắn vào lớp bạn chọn.',
    classHomeworkAttachSessionLabel: 'Bài tập về nhà',
    classStudentHomeworkSessionsEmpty: 'Chưa có bài tập về nhà nào từ giáo viên.',
    noWorksheets: 'Chưa có phiếu nào',
    noStudents: 'Chưa có học sinh',
    doWorksheet: 'Làm bài',
    submit: 'Nộp bài',
    submitSuccess: 'Đã nộp bài',
    viewResult: 'Xem kết quả',
    quizScore: 'Điểm trắc nghiệm',
    sampleAnswer: 'Đáp án mẫu',
    submissions: 'Bài nộp',
    submittedAt: 'Nộp lúc',
    noSubmissions: 'Chưa có bài nộp',
    presentWorksheet: 'Trình chiếu phiếu bài tập',
    schoolLabel: 'Trường',
    gradeLevelLabel: 'Khối',
    subjectLabel: 'Môn',
    renameClass: 'Đổi tên lớp',
    saveClassName: 'Lưu tên lớp',
    cancelAction: 'Hủy',
    renameClassFailed: 'Đổi tên lớp thất bại.',
    renameClassHasStudents: 'Lớp đã có học sinh, không đổi tên được.',
    renameClassSuccess: 'Đã đổi tên lớp.',
    examSubmissions: 'Bài nộp từ đề thi',
    noExamSubmissions: 'Chưa có bài nộp đề thi nào.',
    noExamsForClass: 'Lớp này chưa có đề thi nào.',
    studentClassExamsTitle: 'Bài thi trong lớp',
    classExamsSubsectionGraded: 'Bài thi (có chấm điểm)',
    classExamsSubsectionPracticeHomework: 'Bài tập (có chấm điểm, không tính tổng kết)',
    studentClassHomeworkSubmittedCaption:
      'Điểm này không tính vào điểm tổng kết. Chỉ để đánh giá mức hiểu biết.',
    classSessionBadgeHomework: 'Bài tập về nhà',
    lamBaiSeoTitleSuffixExam: 'Bài thi trực tuyến',
    lamBaiSeoTitleSuffixHomework: 'Bài tập về nhà',
    lamBaiSeoDescriptionExam:
      'Làm bài thi trực tuyến theo mã phiên: trắc nghiệm và tự luận, có chấm điểm.',
    lamBaiSeoDescriptionHomework:
      'Làm bài tập về nhà trực tuyến theo mã phiên. Có chấm điểm. Điểm không tính vào điểm tổng kết.',
    lamBaiSeoKeywordsExam: 'bài thi, làm bài, trắc nghiệm, tự luận, NanoAI',
    lamBaiSeoKeywordsHomework: 'bài tập về nhà, ôn tập, NanoAI',
    lamBaiSeoFallbackTitle: 'Làm bài trực tuyến',
    lamBaiSeoFallbackDescription:
      'Đăng nhập để làm bài theo mã phiên hoặc liên kết giáo viên gửi.',
    lamBaiSeoFallbackKeywords: 'làm bài, NanoAI',
    studentClassExamNotStarted: 'Chưa nộp bài',
    studentClassExamSubmitted: 'Đã nộp',
    studentClassExamProgressScores: 'Quy thang 100: {score100} · Thang 10: {grade10}',
    studentClassExamSubmittedAt: 'Nộp lúc {time}',
    studentClassExamCtaStart: 'Vào làm bài',
    studentClassExamCtaViewResult: 'Xem kết quả',
    studentClassExamBadgeClosed: 'Đã đóng',
    studentClassExamClosedMissed: 'Phiên thi đã đóng — bạn chưa nộp bài.',
    examSessionNoAttemptsYet: 'Chưa có học sinh nộp bài thi này.',
    examStudentDoLinkOpen: 'QR & link cho học sinh',
    examStudentDoLinkCopy: 'Sao chép link làm bài',
    examStudentDoLinkCopied: 'Đã sao chép link làm bài cho học sinh.',
    examStudentShareDialogTitle: 'Chia sẻ bài thi cho học sinh',
    examStudentShareDialogDescription:
      'Học sinh quét mã QR hoặc mở link bên dưới. Trang đó dành cho học sinh làm bài — thầy/cô không cần điền tên hay làm bài tại đây.',
    examStudentShareUrlLabel: 'Link làm bài',
    examAttachToOtherClassButton: 'Gắn lớp khác',
    examAssignClassButton: 'Gán lớp',
    examAttachPickClassTitle: 'Gắn bài thi vào lớp khác',
    examAttachPickClassDescription:
      'Hệ thống tạo một phiên thi mới (mã và link riêng) với cùng câu hỏi, gắn vào lớp bạn chọn.',
    examAttachSelectClassLabel: 'Chọn lớp',
    examAttachSelectClassPlaceholder: '— Chọn lớp —',
    examAttachSubmit: 'Gắn vào lớp',
    examAttachLoadingClasses: 'Đang tải danh sách lớp…',
    examAttachWorking: 'Đang tạo phiên thi…',
    examAttachNoClassesBody:
      'Bạn chưa có lớp nào. Hãy tạo lớp trước, sau đó quay lại để gắn bài thi.',
    examAttachNoOtherClassesBody:
      'Bạn chưa có lớp nào khác ngoài lớp hiện tại. Tạo thêm lớp để gắn bản sao đề.',
    examAttachFailed: 'Không gắn được bài thi. Thử lại sau.',
    examAttachSuccessSummary: 'Phiên mới đã gắn vào: {classLine}.',
    examAttachClose: 'Đóng',
    examAttachPickAnotherClass: 'Gắn thêm lớp khác',
    examAttachExamLabel: 'Bài thi',
    examAttachAllClassesAlreadyAttachedBody:
      'Mọi lớp của bạn đã có phiên của bài thi này (cùng bộ câu hỏi). Không còn lớp nào để gắn thêm.',
    examAttachNeedDifferentClassHint:
      'Không thấy lớp cần gắn? Tạo lớp mới ở tab khác, rồi bấm «Làm mới danh sách lớp» bên dưới.',
    examAttachReloadClassList: 'Làm mới danh sách lớp',
    examAttachOpenCreateClassNewTab: 'Tạo lớp mới (tab mới)',
    examAttachClassAlreadyHasExam: 'Lớp này đã có bài thi này rồi.',
    examIdentityFromClassHint:
      'Hồ sơ trong lớp đã có họ tên và ngày sinh. Bấm Bắt đầu khi sẵn sàng làm bài; đồng hồ chỉ chạy sau khi bấm.',
    examChangeIdentityManual: 'Nhập họ tên và ngày sinh khác',
    examManualIdentityIntro:
      'Nhập thông tin và bấm Bắt đầu để làm bài. Đồng hồ chỉ chạy sau khi bấm Bắt đầu.',
    examStartTestButton: 'Bắt đầu bài kiểm tra',
    examOneAttemptNote:
      'Mỗi tài khoản một lượt: sau khi bấm Bắt đầu hệ thống khóa phiên trên máy chủ — không xem lại đề mới; muốn thoát cần nộp bài.',
    examStartHomeworkButton: 'Bắt đầu làm bài tập',
    homeworkIdentityFromClassHint:
      'Hồ sơ trong lớp đã có họ tên và ngày sinh. Bấm Bắt đầu khi sẵn sàng làm bài tập về nhà; đồng hồ chỉ chạy sau khi bấm.',
    homeworkManualIdentityIntro:
      'Nhập thông tin và bấm Bắt đầu để làm bài tập về nhà. Đồng hồ chỉ chạy sau khi bấm Bắt đầu.',
    homeworkEnrollGateTitle: 'Tham gia lớp để làm bài tập về nhà',
    homeworkEnrollGateDescription:
      'Bài tập về nhà này gắn với một lớp. Nhập họ tên và ngày sinh đúng như trong sổ lớp (không dùng tên mặc định tài khoản Google). Sau đó em có thể bắt đầu làm bài tập.',
    homeworkEnrollSubmitButton: 'Tham gia lớp và làm bài tập',
    homeworkDefaultTitle: 'Bài tập về nhà',
    lamBaiLoadingNeutral: 'Đang tải…',
    lamBaiFiveMinWarning: 'Còn 5 phút! Em rà soát đáp án trước khi hết giờ.',
    lamBaiTimerTimeUpAutoSubmittingExam: 'Hết giờ! Bài làm đang được tự động nộp.',
    lamBaiTimerTimeUpAutoSubmittingHomework: 'Hết giờ! Bài tập đang được gửi tự động.',
    lamBaiTimerStickySubmittingExam: 'Hết giờ — đang nộp…',
    lamBaiTimerStickySubmittingHomework: 'Hết giờ — đang gửi…',
    lamBaiExitBlockedBanner:
      'Bạn đang làm bài: chỉ nên rời trang sau khi đã nộp bài. Đóng tab, làm mới hoặc bấm Quay lại sẽ bị chặn hoặc nhắc — hãy nộp bài để kết thúc phiên làm bài. Nếu tạm thoát rồi mở lại, đồng hồ vẫn tính từ lúc bấm Bắt đầu.',
    lamBaiExitBlockedBeforeStartHint:
      'Sau khi bấm Bắt đầu, chỉ nên rời trang sau khi nộp bài. Trình duyệt sẽ cảnh báo nếu bạn đóng tab, tải lại hoặc rời trang. Bạn vẫn có thể thoát rồi quay lại, nhưng đồng hồ vẫn tính từ lúc bấm Bắt đầu.',
    lamBaiExitBlockedDialogTitle: 'Cần nộp bài để thoát',
    lamBaiExitBlockedDialogDescription:
      'Bạn đang trong phiên làm bài. Để thoát an toàn, hãy nộp bài. Bạn có thể bấm «Nộp bài ngay» bên dưới hoặc kéo xuống cuối trang để nộp.',
    lamBaiExitBlockedSubmitNow: 'Nộp bài ngay',
    lamBaiExitBlockedStay: 'Ở lại làm bài',
    lamBaiExamResumeNotice:
      'Bạn đang có phiên làm bài chưa nộp — đáp án đã lưu được khôi phục. Tiếp tục làm và nộp bài khi xong.',
    examBeginStarting: 'Đang bắt đầu…',
    examBeginFailed: 'Không bắt đầu được phiên làm bài. Vui lòng thử lại.',
    examSubmitSending: 'Đang nộp bài…',
    examSubmitButton: 'Nộp bài',
    homeworkSubmitSending: 'Đang gửi bài tập…',
    homeworkSubmitButton: 'Gửi bài tập',
    homeworkLoadFailed: 'Không tải được bài tập về nhà.',
    lamBaiQuestionLabel: 'Câu {index}.',
    examSubmittedTitle: 'Đã nộp bài',
    examSubmittedSavedEarlier: 'Bạn đã nộp bài thi này. Dưới đây là kết quả đã lưu.',
    examSubmittedDueToDeadlineHint:
      'Thời gian làm bài trên hệ thống đã hết — bài được nộp tự động theo đáp án đã lưu. Dưới đây là kết quả.',
    examSubmittedDueToHiddenHint:
      'Trang làm bài bị ẩn hoặc bạn đã rời trang — bài được nộp tự động theo phần đã lưu. Dưới đây là kết quả.',
    examSubmittedDueToSignalLostHint:
      'Mất kết nối quá 25 giây — bài được nộp tự động theo phần đã lưu. Dưới đây là kết quả.',
    examProctorBeforeStartHint:
      'Đây là bài thi tính điểm. Rời trang, chuyển tab, thu nhỏ hoặc khóa máy quá 3 giây thì bài được nộp bằng phần đã lưu. Mất mạng quá 25 giây cũng nộp. Mở lại link chỉ xem kết quả. Không sao chép được nội dung đề.',
    examProctorDuringHint:
      'Đang thi: chuyển tab, thu nhỏ hoặc khóa máy quá 3 giây thì bài được nộp. Mất mạng quá 25 giây cũng nộp. Không sao chép được đề.',
    homeworkSubmittedTitle: 'Đã nộp bài tập về nhà',
    homeworkSubmittedSavedEarlier: 'Bạn đã nộp bài tập này. Thông tin đã lưu bên dưới.',
    homeworkSubmittedBody:
      'Điểm này không tính vào điểm tổng kết. Chỉ để đánh giá mức hiểu biết.',
    homeworkMcCorrectOnlyLine: 'Trắc nghiệm: {correct}/{total} câu đúng',
    homeworkShareLine: 'Đã nộp: {title}',
    examScoreOutOf10: 'Điểm {grade}/10',
    examResultScale100Line: 'Quy thang 100: {score100}/100',
    examResultSummaryGrade10Line: 'Tổng kết thang 10: {grade}/10',
    examShareResultScaleLine: '{title}: {score100}/100 (tương đương {grade}/10)',
    examCorrectRatioLine: '{score}/{max} điểm ({pct}%)',
    examShareResultLine: '{title}: Điểm {grade}/10 ({score}/{max} đúng - {pct}%)',
    examShareResultLineMixed: '{title}: Trắc nghiệm {grade}/10 · Tổng tạm {score}/{max}',
    examMcBreakdownLine: 'Trắc nghiệm: {correct}/{total} câu đúng → {quizPoints}/{quizMax} điểm',
    examEssayPendingBreakdownLine: 'Tự luận: chưa chấm (tối đa {essayMax} điểm)',
    examTotalPendingBreakdownLine: 'Tổng điểm tạm thời: {score}/{max}',
    examTotalScoreByExamLine: 'Tổng điểm theo đề: {score}/{max}',
    examTeacherAttemptMixedSummary:
      'TN: {correct}/{total} đúng, {wrong} sai · Điểm TN {grade10}/10 · Tạm {score}/{max} (TL tối đa {essayMax}) · {time}',
    examTeacherAttemptEssayOnlySummary: 'Đã nộp · Tạm {score}/{max} (tự luận, tối đa {essayMax}) · {time}',
    examShareDone: 'Đã chia sẻ!',
    examReviewSubmittedWork: 'Xem lại bài làm',
    examReviewSubmittedWorkHide: 'Ẩn bài làm',
    examReviewSubmittedReadonlyHint:
      'Bài đã nộp. Xem lại phần đã điền, kết quả và lời giải từng câu. Không sửa được.',
    examReviewNoChoice: 'Chưa chọn',
    examReviewNoEssay: 'Chưa điền',
    examReviewAnswerCorrect: 'Đúng',
    examReviewAnswerWrong: 'Sai',
    examReviewCorrectAnswerLine: 'Đáp án đúng: {letter}',
    examReviewEssayPending: 'Tự luận chưa chấm',
    examReviewSolutionLabel: 'Lời giải',
    examReviewSolutionMissing: 'Chưa có lời giải chi tiết cho câu này.',
    examResultBack: 'Quay lại',
    showStudentsAction: 'Xem học sinh làm bài',
    hideStudentsAction: 'Ẩn danh sách',
    examReviewAction: 'Chữa bài',
    examTeacherOpenExam: 'Giáo viên mở đề',
    examDeleteAction: 'Xóa bài thi',
    examDeleteConfirmTitle: 'Xóa bài thi này?',
    examDeleteConfirmDescription:
      'Toàn bộ bài làm và dữ liệu phiên thi sẽ bị xóa vĩnh viễn. Học sinh không còn mở được link làm bài.',
    examDeleteConfirmAction: 'Xóa bài thi',
    examDeleteSuccess: 'Đã xóa bài thi.',
    examDeleteFailed: 'Không xóa được bài thi.',
    examDeleting: 'Đang xóa…',
    examDeleteConfirmTypeHint: 'Nhập chính xác cụm sau để xác nhận (không phân biệt chữ hoa/thường):',
    examDeleteConfirmPhrase: 'XÓA BÀI THI',
    examAttemptCount: 'bài nộp',
    examSessionRosterReport: '{submitted} đã nộp · {notSubmitted} chưa nộp',
    examSessionCreatedAt: 'Tạo lúc {time}',
    examSessionShowNotSubmitted: 'Ai chưa nộp?',
    examSessionNotSubmittedTitle: 'Học sinh chưa nộp bài',
    examSessionNotSubmittedAllSubmitted: 'Mọi học sinh trong lớp đã nộp bài thi này.',
    examSessionNotSubmittedNoRoster: 'Chưa có học sinh trong lớp — không có danh sách để hiển thị.',
    lowScoreWarningPrefix: 'Có',
    lowScoreWarningSuffix: 'học sinh điểm thấp (< 5/10). Giáo viên nên để ý và hỗ trợ thêm.',
    correctLabel: 'Đúng',
    wrongLabel: 'Sai',
    scoreLabel: 'Điểm',
    questionSuffix: 'câu',
    examEssayPhotoHint:
      'Có thể chọn ảnh từ máy hoặc chụp bằng camera (tối đa 10 ảnh mỗi câu tự luận, mỗi ảnh ≤ 5MB, JPEG/PNG/WebP). Trước khi gửi, khoanh vùng phần bài cần nộp. Cô sẽ xem khi chấm.',
    examEssayImageRetentionHint:
      'Ảnh tải lên được lưu tối đa {days} ngày để chấm bài; sau đó có thể bị xóa khỏi hệ thống.',
    examEssayImageRetentionResult:
      'Ảnh bạn đã tải được giữ đến khoảng {expiresAt} (khoảng {days} ngày kể từ lúc nộp).',
    examGradeEssayImageRetentionTeacher:
      'Ảnh học sinh tải lên được lưu khoảng {days} ngày (dự kiến đến {expiresAt}); cần bản sao thì hãy tải về sớm.',
    examGradeEssayImageRetentionTeacherFallback:
      'Ảnh học sinh tải lên được lưu khoảng {days} ngày; sau đó liên kết có thể không còn hoạt động.',
    examEssayUploadPick: 'Chọn ảnh',
    examEssayUploadCamera: 'Chụp ảnh',
    examEssayUploading: 'Đang tải ảnh…',
    examEssayCropTitle: 'Chọn vùng cần gửi',
    examEssayCropHint: 'Kéo khung hoặc các góc để chỉ giữ phần bài. Phần ngoài khung không gửi lên máy chủ.',
    examEssayCropConfirm: 'Dùng vùng này',
    examEssayCropCancel: 'Hủy',
    examEssayCropWhole: 'Chọn cả ảnh',
    examEssayCropFailed: 'Không cắt được vùng này. Thử lại.',
    examEssayCropProgress: 'Ảnh {current}/{total}',
    examEssayRemoveImage: 'Xóa ảnh',
    examEssayTooManyImages: 'Tối đa 10 ảnh mỗi câu tự luận.',
    examEssayUploadFailed: 'Tải ảnh thất bại.',
    examEssayAnswerPlaceholder: 'Nhập câu trả lời hoặc chỉ gửi ảnh bài làm…',
    examGradeEssayAction: 'Chấm tự luận',
    examGradeEssayDialogTitle: 'Chấm phần tự luận',
    examGradeEssayPointsLabel: 'Điểm tự luận (tổng)',
    examGradeEssayPointsMaxHint: 'Tối đa {max} điểm (theo đề).',
    examGradeEssaySave: 'Lưu điểm',
    examGradeEssayAiSuggest: 'Gợi ý điểm (AI)',
    examGradeEssayAiRunning: 'Đang gọi AI…',
    examGradeEssayAiApply: 'Dùng điểm gợi ý',
    examGradeEssayStudentText: 'Bài làm (text)',
    examGradeEssayNoText: '(Không có text)',
    examGradeEssayAiNote:
      'AI đọc ảnh bài làm (nếu có), so với đề và lời giải trong ngân hàng câu; chỉ gợi ý — giáo viên quyết định điểm cuối.',
    examGradeEssayAiRationaleHeading: 'Gợi ý chi tiết (AI)',
    examGradeEssayLoadFailed: 'Không tải được bài làm.',
    examGradeEssaySaved: 'Đã lưu điểm tự luận.',
    examGradeEssaySaveFailed: 'Lưu điểm thất bại.',
    examGradeEssayAiFailed: 'Gợi ý AI thất bại.',
    examGradeEssayQuestionLabel: 'Câu {index}',
    examGradeEssayStudentImages: 'Ảnh bài làm',
    examGradeEssayImageOpenHint: 'Bấm ảnh để xem kích thước gốc (tab mới)',
    examGradeEssayLoadingDetail: 'Đang tải bài làm…',
    examGradeEssayGradedBadge: 'đã chấm TL',
    examGradeEssayPendingBadge: 'chưa chấm TL',
    examGradeAllEssayAiButton: 'Chấm tất cả TL bằng AI',
    examGradeAllEssayAiRunning: 'Đang chấm AI ({current}/{total})…',
    examGradeAllEssayAiNonePending:
      'Không có bài tự luận nào cần chấm (đã chấm hết hoặc đề không có phần TL).',
    examGradeAllEssayAiSummarySuccess: 'Đã lưu điểm tự luận do AI gợi ý cho {n} bài.',
    examGradeAllEssayAiSummaryPartial: 'Chấm hàng loạt xong: {ok} bài thành công, {fail} lỗi.',
    examErrorTitle: 'Lỗi',
    examLoadFailed: 'Không tải được đề thi.',
    examLayoutTokenMissingSubmit: 'Thiếu phiên đề thi. Vui lòng tải lại trang.',
    examSubmitFailed: 'Nộp bài thất bại.',
    examDefaultTitle: 'Bài thi',
    deleteClass: 'Xóa lớp',
    deleteClassConfirmTitle: 'Xóa lớp này?',
    deleteClassConfirmDescription:
      'Không thể hoàn tác. Thành viên, phiếu đã gán và bài nộp của lớp sẽ bị xóa. Phiếu bài tập gốc trong giáo trình vẫn được giữ.',
    deleteClassConfirmAction: 'Xóa vĩnh viễn',
    deleteClassFailed: 'Không xóa được lớp.',
    deleteClassHasStudents: 'Lớp đã có học sinh, không xóa được.',
    deleteClassSuccess: 'Đã xóa lớp.',
    deleteClassDeleting: 'Đang xóa…',
    deleteClassConfirmTypeHint: 'Nhập chính xác cụm sau để xác nhận (không phân biệt chữ hoa/thường):',
    deleteClassConfirmPhrase: 'XÓA LỚP',
    memberRoleStudent: 'Học sinh',
    memberRoleTeacher: 'Giáo viên',
    createClassSchoolRequired: 'Vui lòng chọn trường trước khi tạo lớp.',
    createClassGradeLabel: 'Khối lớp',
    createClassGradePlaceholder: 'Chọn khối lớp',
    createClassGradeRequired: 'Vui lòng chọn khối lớp.',
    createClassGradeMismatch: 'Lớp đã chọn thuộc khối khác.',
    createClassSchoolPlaceholder: 'Gõ tên trường để tìm…',
    createClassSchoolHint: 'Lớp phải gắn với một trường. Chọn trường có sẵn hoặc thêm trường mới.',
    createClassSchoolSearching: 'Đang tìm trường…',
    createClassSchoolAddNew: 'Thêm trường này',
    createClassSchoolSelected: 'Trường đã chọn',
    createClassSchoolNotFound: 'Không tìm thấy trường đã chọn.',
    createClassSchoolTryOther: 'Chưa có trường này trong danh sách. Chọn tên DeepSeek đề xuất hoặc tự điền tên vừa gõ.',
    createClassSchoolSuggesting: 'Đang nhờ DeepSeek đề xuất tên trường…',
    createClassSchoolSuggestions: 'DeepSeek đề xuất',
    createClassSchoolTypeOwn: 'Tự điền',
    createClassSchoolEdit: 'Sửa',
    createClassSchoolEditSave: 'Lưu',
    createClassSchoolTypeOwnPlaceholder: 'Tự điền tên trường',
    classKindSchool: 'Lớp trên trường',
    classKindTutoring: 'Lớp học thêm',
    classKindSchoolHint: 'Lớp gắn với một trường. Chọn trường, rồi nhập tên lớp.',
    classKindTutoringHint: 'Không cần chọn trường. Nhập tên lớp, chọn môn, học phí, hạn đóng và tài khoản nhận tiền.',
    classKindTutoringBadge: 'Học thêm',
    tutoringTuitionAmountLabel: 'Học phí mỗi tháng (đồng)',
    tutoringTuitionAmountPlaceholder: 'VD: 500000',
    tutoringTuitionAmountHint: 'Học phí cả tháng. Lần đầu chỉ tính số ngày còn lại trong tháng. Từ tháng sau đóng đủ số này.',
    tutoringDueAfterDaysLabel: 'Lần đầu phải đóng sau (ngày)',
    tutoringDueAfterDaysHint: 'Đếm theo ngày. Vào lớp ngày 15, nhập 2 thì ngày 17 phải đóng. Không đóng thì không vào lớp được.',
    tutoringBillingDayLabel: 'Ngày đóng hàng tháng',
    tutoringBillingDayHint: 'Từ tháng sau, đến ngày này phải đóng đủ học phí cả tháng thì mới vào lớp tiếp. Tháng không có ngày đó thì lấy ngày cuối tháng.',
    tutoringBillingDayLine: 'Đóng đủ vào ngày {day} hàng tháng.',
    tutoringBankLabel: 'Ngân hàng nhận học phí',
    tutoringBankPlaceholder: 'Chọn ngân hàng',
    tutoringBankLoading: 'Đang tải danh sách ngân hàng…',
    tutoringAccountNoLabel: 'Số tài khoản',
    tutoringAccountNameLabel: 'Tên chủ tài khoản',
    tutoringAccountNamePlaceholder: 'VD: NGUYEN THI DUYEN',
    tutoringSectionTitle: 'Học phí',
    tutoringSettingsTitle: 'Cài đặt học phí',
    tutoringSettingsSave: 'Lưu cài đặt',
    tutoringSettingsSaved: 'Đã lưu cài đặt học phí.',
    tutoringSettingsFailed: 'Không lưu được cài đặt học phí.',
    tutoringPayTitle: 'Đóng học phí',
    tutoringPayAmount: 'Số tiền: {amount}',
    tutoringPayContentLabel: 'Nội dung chuyển khoản',
    tutoringPayContentHint: 'Nội dung là tên lớp và tên học sinh. Cô đối chiếu khi nhận tiền, rồi tự xác nhận.',
    tutoringPayWaiting: 'Chuyển khoản xong thì chờ cô xác nhận. Hệ thống không tự đối soát ngân hàng.',
    tutoringPayNotDue: 'Chưa đến hạn. Học phí được yêu cầu từ ngày {date}.',
    tutoringPayConfirmed: 'Đã đóng học phí tháng {month}.',
    tutoringPayUnpaid: 'Chưa đóng học phí tháng {month}.',
    tutoringPayForMonth: 'Mã QR này là {amount} cho tháng {month}.',
    tutoringCatchUp: 'Còn kỳ trước chưa được cô xác nhận. Cần đóng kỳ đó thì mới vào lớp được.',
    tutoringConfirmButton: 'Đã nhận tiền',
    tutoringUnconfirmButton: 'Bỏ xác nhận',
    tutoringConfirmFailed: 'Không xác nhận được học phí.',
    tutoringNoStudents: 'Chưa có học sinh để xác nhận học phí.',
    tutoringQrAlt: 'Mã QR đóng học phí',
    tutoringAccountLine: '{bank} · {account} · {name}',
    tutoringHubUnpaid: '{count} học sinh chưa đóng tháng đang mở.',
    tutoringHubAllPaid: 'Học sinh đã đến hạn đều được xác nhận.',
    tutoringHubNoneDue: 'Chưa có học sinh đến hạn đóng học phí.',
    tutoringHubOpenRoster: 'Xác nhận học phí',
    tutoringDueFrom: 'Yêu cầu đóng từ {date}',
    tutoringEarlyNote: 'Có thể xác nhận sớm nếu đã nhận tiền.',
    tutoringPayBy: 'Hạn đóng: {date}. Quá hạn mà cô chưa xác nhận thì không vào lớp được.',
    tutoringLockedLead: 'Chưa đóng học phí nên không vào lớp được. Chuyển khoản rồi chờ cô xác nhận để mở lớp.',
    tutoringFirstShare: 'Lần đầu: {days}/{total} ngày của tháng × {monthly} = {amount}',
    tutoringAmountInvalid: 'Học phí phải là số nguyên từ 1.000 đến 100.000.000 đồng.',
    tutoringDaysInvalid: 'Số ngày phải từ 0 đến 365.',
    tutoringBillingDayInvalid: 'Ngày đóng hàng tháng phải từ 1 đến 31.',
    tutoringBankInvalid: 'Chọn ngân hàng và nhập số tài khoản, tên chủ tài khoản.',
    tutoringGraceBanner: 'Gói lớp học thêm đã hết hạn. Bạn chỉ xem được danh sách lớp. Lớp sẽ giải tán sau {days} ngày.',
    tutoringGraceRenew: 'Gia hạn gói',
    tutoringPackageEnding: 'Gói lớp học thêm còn {days} ngày. Gia hạn trước khi lớp bị khóa.',
    tutoringPackageEndingToday: 'Gói lớp học thêm hết hạn trong hôm nay. Gia hạn trước khi lớp bị khóa.',
    tutoringUnpaidStudents: '{count} học sinh chưa đóng',
    tutoringGraceCreateBlocked: 'Gói đã hết hạn. Trong 30 ngày này chỉ xem được danh sách lớp. Gia hạn để tạo lớp và dùng lại các tính năng.',
    tutoringPackageRequired: 'Cần mua gói lớp học thêm để tạo thêm lớp.',
    tutoringSlotsFull: 'Gói đang cho {slots} lớp. Mua thêm chỗ để tạo lớp mới.',
    tutoringJoinClosed: 'Lớp đang chờ cô gia hạn, chưa nhận học sinh mới.',
    tutoringClassDissolved: 'Lớp này đã giải tán.',
    tutoringTrialLead: 'Lần đầu được dùng thử 7 ngày, 1 lớp. Hết hạn mà không gia hạn thì 30 ngày chỉ xem danh sách lớp, rồi lớp giải tán. Gói tính theo số lớp: 60.000₫ một lớp một tháng.',
    tutoringPackageRoom: 'Gói đang mở {slots} lớp, đã tạo {count}.',
    joinStudentDisplayName: 'Họ và tên học sinh',
    joinStudentBirthDate: 'Ngày sinh',
    joinDobDayPlaceholder: 'Ngày',
    joinDobMonthPlaceholder: 'Tháng',
    joinDobYearPlaceholder: 'Năm',
    joinNameRequired: 'Vui lòng nhập họ và tên.',
    joinBirthRequired: 'Vui lòng chọn ngày sinh.',
    joinNameTooShort: 'Họ tên quá ngắn (ít nhất 2 ký tự).',
    memberBirthDateLabel: 'Sinh',
    removeStudentFromClass: 'Xóa khỏi lớp',
    teacherEditStudentNameButton: 'Sửa tên',
    teacherEditStudentNameTitle: 'Đổi tên học sinh',
    teacherEditStudentNameHint: 'Tên hiển thị trong lớp này (không đổi tên tài khoản đăng nhập).',
    teacherEditStudentNameSuccess: 'Đã cập nhật tên học sinh.',
    teacherEditStudentNameFailed: 'Không thể cập nhật tên.',
    teacherEditStudentNameTooLong: 'Họ tên quá dài (tối đa 120 ký tự).',
    removeStudentConfirmTitle: 'Xóa học sinh khỏi lớp?',
    removeStudentConfirmDescription:
      'Học sinh sẽ không còn trong danh sách lớp. Có thể tham gia lại bằng mã nếu cần.',
    removeStudentConfirmAction: 'Xóa khỏi lớp',
    removeStudentFailed: 'Không xóa được học sinh.',
    removeStudentSuccess: 'Đã xóa học sinh khỏi lớp.',
    removeStudentRemoving: 'Đang xóa…',
    leaveClassButton: 'Rời lớp',
    leaveClassConfirmTitle: 'Rời khỏi lớp?',
    leaveClassConfirmDescription:
      'Bạn sẽ không còn trong danh sách lớp. Có thể tham gia lại bằng mã lớp.',
    leaveClassConfirmAction: 'Rời lớp',
    leaveClassFailed: 'Không rời được lớp.',
    leaveClassSuccess: 'Đã rời lớp.',
    leaveClassLeaving: 'Đang rời…',
    leaveClassTeachersCannotRemove: 'Giáo viên không xóa học sinh khỏi lớp. Học sinh tự rời lớp.',
    examEnrollGateTitle: 'Tham gia lớp để làm bài thi',
    examEnrollGateDescription:
      'Đề thi này gắn với một lớp. Cần họ tên, ngày sinh và giới tính trên tài khoản trước khi vào lớp. Sau đó em có thể bắt đầu làm bài.',
    examEnrollSubmitButton: 'Tham gia lớp và làm bài thi',
    examEnrollSubmitting: 'Đang tham gia…',
    gradebookTitle: 'Sổ điểm học sinh',
    gradebookDescription:
      'Mỗi cột là một phiếu bài tập hoặc một đề thi đã gắn lớp. Ô điểm dạng đúng/tổng (ví dụ 8/10). Tổng điểm = cộng điểm quy về thang 10 của từng bài. Đề có tự luận: cột tổng hàng gồm điểm tự luận sau khi giáo viên chấm; trước đó chỉ quy đổi phần trắc nghiệm. Danh sách sắp xếp từ tổng thấp đến cao.',
    gradebookExportExcel: 'Xuất Excel',
    gradebookLoading: 'Đang tải sổ điểm…',
    gradebookEmptyColumns: 'Chưa có phiếu hoặc đề thi nào gắn lớp — gán phiếu hoặc tạo đề thi để có cột điểm.',
    gradebookFetchError: 'Không tải được sổ điểm.',
    gradebookColNo: 'STT',
    gradebookColName: 'Họ và tên',
    gradebookColDob: 'Ngày sinh',
    gradebookColTotal: 'Tổng (thang 10)',
    gradebookExportFailed: 'Xuất Excel thất bại.',
    gradebookKindWorksheet: 'Phiếu',
    gradebookKindExam: 'Đề thi',
    classPageBackToClass: 'Về trang lớp',
    classHubCardExamsDesc: 'Danh sách đề thi — mỗi đề một trang: QR, chấm tự luận, AI hàng loạt.',
    classHubCardStudentsDesc: 'Thành viên lớp, sửa tên, in mã QR từng học sinh.',
    classRosterOverviewLead: 'Mở để xem học lực từng học sinh trên mọi môn.',
    classRosterNoSubjectScore: 'Chưa có điểm',
    classSubjectRosterDesc: 'Quản lý học sinh của môn này.',
    classHubCardExamsDescStudent:
      'Các đề thi của lớp: làm bài và xem điểm, nhận xét sau khi giáo viên chấm.',
    classHubCardStudentsDescStudent: 'Xem danh sách bạn cùng lớp và giáo viên.',
    classHubCardRosterTitleStudent: 'Thành viên lớp',
    classHubCardGradebookDesc: 'Sổ điểm tổng hợp phiếu + đề thi, xuất Excel.',
    classExamsIndexTitle: 'Đề thi trong lớp',
    classExamSessionPageTitle: 'Chi tiết đề thi',
    classExamGoToSession: 'Mở trang chấm thi',
    classDetailSeoDescription: 'Trang lớp: đề thi, học sinh, sổ điểm.',
    classHubCardAssignWorksheetDesc:
      'Các phiên bài tập về nhà đã tạo và gắn lớp này. Học sinh làm qua link hoặc mã.',
    classPageStudentFacingNotSet: 'Chưa thiết lập',
    classHubCardStudentWorksheetsDesc:
      'Bài tập về nhà giáo viên giao: mở link hoặc mã phiên để làm bài (trang làm bài).',
    classHubCardCreateExamButton: 'Tạo đề thi',
    classHubCardCreateHomeworkButton: 'Tạo bài tập',
    classHubCardCurriculaTitle: 'Giáo trình của tôi',
    classHubCardCurriculaDesc: 'Giáo trình cô đã tạo hoặc đã mở, lưu theo môn của lớp này.',
    classCurriculaEmpty: 'Chưa có giáo trình cho môn này. Tạo hoặc mở một giáo trình để lưu vào lớp.',
    classCurriculaOpen: 'Mở',
    classCurriculaCreate: 'Tạo giáo trình',
    classCurriculaOther: 'Chưa lưu giáo trình môn này. Mở một giáo trình của cô để lưu vào lớp.',
    classCurriculaLesson: 'Bài {n}',
    classReviewTitle: 'Ôn bài',
    classStudentAiTutor: 'Gia sư AI',
    classStudentHomeworkHelp: 'Hỗ trợ làm bài',
    consultExerciseButton: 'Tư vấn làm bài',
    consultExerciseOpening: 'Đang mở hỗ trợ làm bài…',
    consultExerciseFailed: 'Chưa mở được hỗ trợ làm bài. Thử lại.',
    classReviewLead: 'Các tiết cô đã lên lớp. Học sinh mở lại đúng tiết để ôn.',
    classReviewEmpty: 'Chưa có tiết nào được gắn vào môn này.',
    classReviewOpen: 'Ôn',
    classReviewLesson: 'Tiết {n}',
    classReviewNoSlides: 'Tiết này chưa có slide để ôn.',
    answerCardsTitle: 'Thẻ trả lời',
    answerCardsLead: 'Học sinh giơ thẻ giấy. Thầy cô lia điện thoại một vòng để thu đáp án cả lớp. Học sinh không cần điện thoại.',
    answerCardsHubDesc: 'In thẻ A B C D, quét kết quả khi cả lớp làm trắc nghiệm.',
    answerCardsPrint: 'In thẻ',
    answerCardsDownloadPdf: 'PDF cả lớp',
    answerCardsDownloadDocx: 'Word cả lớp',
    answerCardsOneQr: 'Mã QR',
    answerCardsExporting: 'Đang xuất…',
    answerCardsExportFailed: 'Không xuất được file.',
    answerCardsPrintHint: 'Mỗi dòng một học sinh. Học sinh bấm Mã QR để tự in. Tick những ai cần in, rồi xuất Word hoặc PDF.',
    answerCardsExportAllHint: 'Không chọn ai thì xuất cả lớp. Một file gửi cửa hàng in.',
    answerCardsExportSelectedHint: 'Đã chọn {n}. Word và PDF chỉ xuất những người này.',
    answerCardsSelectStudent: 'Chọn {name}',
    answerCardsStudentOwnHint: 'Bấm Mã QR để tải thẻ của bạn, rồi mang đi in.',
    answerCardsEmptyStudents: 'Lớp chưa có học sinh. Mời vào lớp trước khi in thẻ.',
    answerCardsEmptySources: 'Chưa có bài trắc nghiệm A–D trong môn này. Tạo đề hoặc phiếu có câu chọn A B C D.',
    answerCardsStart: 'Chiếu và quét',
    answerScanNow: 'Quét',
    answerScanResult: 'Quét kết quả',
    answerScanPhone: 'Mở bằng điện thoại',
    answerScanPickClass: 'Lớp',
    answerScanDialogTitle: 'Quét bằng điện thoại',
    answerScanDialogLead: 'Quét mã này. Điện thoại mở camera và nhận đáp án trên thẻ. Màn học sinh đang chiếu hiện câu và kết quả.',
    answerScanWait: 'Hết giờ mới quét được',
    answerCardsMcqCount: '{n} câu A–D',
    answerCardsSourcesTitle: 'Bài để quét',
    answerCardsRoundsTitle: 'Kết quả đã thu',
    answerCardsRoundOpen: 'Mở lại',
    answerCardsNoRounds: 'Chưa thu lần nào.',
    answerCardsKindExam: 'Đề thi',
    answerCardsKindHomework: 'Bài tập',
    answerCardsKindWorksheet: 'Phiếu',
    answerCardsConnect: 'Nối',
    answerCardsConnectLead: 'Mở camera điện thoại và quét mã này. Điện thoại vào buổi đang chiếu. Chỉ cần nối một lần.',
    answerCardsWaitingPhone: 'Đang chờ điện thoại...',
    answerCardsPhoneReady: 'Điện thoại đã nối',
    answerCardsConnectOnce: 'Chọn một lần cho cả buổi',
    answerCardsGrade: 'Quét chấm bài',
    answerCardsPhoneScan: 'Quét điện thoại',
    answerCardsExamSummary: 'Bảng điểm',
    answerCardsExamSummaryLead: 'Điểm từng học sinh sau khi quét hết đề.',
    answerCardsScoreSpread: 'Phân bố điểm',
    answerCardsScoreScale100: 'Thang 100',
    answerCardsScoreBand: 'Khoảng',
    answerCardsScoreStudents: 'Số HS',
    answerCardsScoreShare: 'Tỷ lệ',
    answerCardsStudentColumn: 'Họ tên',
    answerCardsNotDone: 'Chưa làm',
    answerCardsScoreboardLead: 'Có điểm khi học sinh nộp bài trên máy, hoặc khi cô quét thẻ trên lớp. Chưa nộp và chưa quét thì là chưa làm, không phải 0 điểm.',
    answerCardsOpenQuestionStats: 'Mở thống kê câu {n}',
    answerCardsClose: 'Xong',
    answerCardsResult: 'Kết quả',
    answerCardsHideResult: 'Ẩn kết quả',
    answerCardsNext: 'Câu sau',
    answerCardsPrev: 'Câu trước',
    answerCardsBackToList: 'Danh sách đề',
    answerCardsListHint: 'Đề hiện đủ mọi câu. Bấm Quét ở một câu thì điện thoại chỉ thu câu đó và đối chiếu đáp án câu đó.',
    answerCardsSavedCount: '{saved}/{total}',
    answerCardsCorrect: 'Đúng',
    answerCardsWrong: 'Sai',
    answerCardsUnanswered: 'Chưa trả lời',
    answerCardsAll: 'Tất cả',
    answerCardsHideNames: 'Ẩn tên',
    answerCardsShowNames: 'Hiện tên',
    answerCardsEnd: 'Kết thúc',
    answerCardsEnded: 'Đã kết thúc',
    answerCardsLive: 'Đang thu',
    answerCardsScanTitle: 'Câu {n}/{total}',
    answerCardsScanning: 'Đang thu',
    answerCardsSavedToast: 'Đã lưu {n} thẻ vào hệ thống',
    answerCardsHoldPortrait: 'Bình thường',
    answerCardsHoldLeft: 'Quay ngang cam bên trái',
    answerCardsHoldRight: 'Quay ngang cam bên phải',
    answerCardsHoldHint: 'Cầm dọc khi chữ trên thẻ đã xoay đúng. Nếu quay ngang, chọn cam bên trái hoặc cam bên phải cho khớp chữ đang ở trên thẻ.',
    answerCardsNoLandscape: 'Không quay ngang điện thoại',
    answerCardsScanName: 'Em - {name}',
    answerCardsSwitchCamera: 'Đổi camera',
    answerCardsOpenPaper: 'Mở đề',
    answerCardsCameraOff: 'Tắt camera',
    answerCardsCameraOn: 'Bật camera',
    answerCardsCameraDenied: 'Chưa mở được camera. Cho phép camera rồi thử lại.',
    answerCardsCameraInsecure: 'Điện thoại đang mở trang bằng http. Trình duyệt không hỏi quyền camera trên địa chỉ này. Camera chỉ bật khi trang là https.',
    answerCardsCorrectIs: 'Đáp án đúng {letter}',
    answerCardsCorrectRatio: '{correct}/{answered} câu trả lời đúng',
    answerCardsNotFound: 'Không tìm thấy buổi quét.',
    answerCardsNoMcq: 'Bài này không có câu trắc nghiệm A–D để quét.',
    answerCardsQuestionWord: 'Câu {n}',
    answerCardsRosterCount: '{n} học sinh',
    answerCardsBack: 'Về thẻ trả lời',
    answerCardsRaiseHint: 'Giơ thẻ, xoay đáp án lên trên',
    answerCardsReviewHint: 'Xanh là đúng, đỏ là sai.',
    answerCardsScore: 'Điểm {points}/{total}',
    answerCardsRecord: 'Ghi kết quả',
    answerCardsRecordAck: 'Đã bấm',
    answerCardsResultTitle: 'Kết quả câu {n}',
    answerCardsPeopleCorrect: '{n} người đúng',
    answerCardsPeopleWrong: '{n} người sai',
    answerCardsDone: 'Đã xong',
    answerCardsRecordNext: 'Tiếp',
    answerCardsCapture: 'Chụp ảnh',
    answerCardsCaptured: 'Đã lưu vào máy',
    answerCardsCaptureFailed: 'Chưa lưu được ảnh trên máy',
    answerCardsShots: 'Ảnh đã chụp',
    answerCardsAllScanned: 'Đã quét đủ cả lớp.',
    answerCardsSavedOf: 'Đã lưu {saved}/{total} em',
    answerCardsGathered: 'Đã gom {saved}/{total} em',
    answerCardsSchema: 'Chưa có bảng thẻ trả lời. Chạy migration rồi mở lại trang.',
    answerCardsLoadError: 'Không tải được thẻ trả lời.',
    answerCardsTunnelMissing: 'Chưa đọc được đường Cloudflare. Giữ tunnel đang chạy rồi bấm quét lại.',
    studentMyScoresTitle: 'Điểm của tôi',
    studentMyScoresLead: 'Bài thi và bài tập trong môn này đều có điểm. Điểm bài tập không tính vào điểm tổng kết.',
    studentMyScoresEmpty: 'Chưa có bài nào được giao trong môn này.',
    studentMyScoresExam: 'Bài thi',
    studentMyScoresHomework: 'Bài tập',
    studentMyScoresNotSubmitted: 'Chưa làm',
    studentMyScoresSubmitted: 'Đã nộp',
    studentMyScoresPoints: '{score}/10',
    subjectItemNew: 'Mới',
    subjectItemUnreadAria: '{n} chưa mở',
    worksheetLamBaiNoInteractiveHint:
      'Phiếu chưa có phần trắc nghiệm hoặc tự luận làm được trên web (giáo viên cần gắn câu hỏi vào phiếu trong Tạo giáo trình). Bạn chưa thể nộp bài ở đây.',
    worksheetLamBaiBackToClassWorksheets: 'Về danh sách phiếu lớp',
    worksheetLamBaiMcqSectionTitle: 'Trắc nghiệm',
    worksheetLamBaiEssaySectionTitle: 'Tự luận',
    worksheetLamBaiEssayPlaceholder: 'Nhập câu trả lời…',
    worksheetSubmitNoInteractiveError:
      'Phiếu chưa có câu hỏi làm trực tuyến. Giáo viên cần gắn câu hỏi vào phiếu trước.',
    assignWorksheetNoQuestionBankHint:
      'Chưa gắn câu hỏi từ kho — học sinh không làm/nộp trên web được.',
    assignWorksheetOpenInCurriculumTool: 'Mở trong Tạo giáo trình',
  },
  worksheetSolutionPage: {
    metaTitlePrefix: 'Lời giải',
    metaTitleFallback: 'Phiếu bài tập — Lời giải',
    metaDescription:
      'Xem đáp án và lời giải chi tiết phiếu bài tập. Quét mã QR trên phiếu để mở trang này.',
    eyebrow: 'Phiếu bài tập',
    qrHint: 'Quét mã QR trên phiếu để mở trang này trên điện thoại hoặc máy tính.',
    cardTitle: 'Nội dung lời giải',
    backHome: 'Về trang chủ',
    updatedLabel: 'Cập nhật',
    questionBadge: 'Câu hỏi',
  },
  weddingCardAiMusic: {
    playStartLabel: 'Bắt đầu phát',
    playEndLabel: 'Kết thúc / lặp lại tại',
    playStartPlaceholder: 'Để trống hoặc 0 · 30 · 1:30 (trống = cả bài từ đầu)',
    playEndPlaceholder: 'Để trống = không cắt, phát đến hết bài',
    segmentHint:
      'Không nhập ô nào = phát nguyên bản cả nhạc từ đầu đến hết. Có ô mới vào chi tiết: giây (30) hoặc phút:giây (1:30). Nếu có mốc kết thúc, nhạc lặp trong đoạn đó. Nhấn «Lưu» để áp dụng trên thiệp.',
    useCurrentPlaybackAsStart: 'Dùng vị trí đang phát làm điểm bắt đầu',
    playbackLoadFailed:
      'Không tải được file nhạc (có thể đã xóa trên máy chủ). Chủ thiệp vui lòng vào trang chỉnh sửa và tải lại nhạc nền.',
    publicFabPauseAria: 'Tắt nhạc nền thiệp',
    publicFabPlayAria: 'Bật nhạc nền thiệp',
    publicMapEmbedTitle: 'Bản đồ địa điểm tiệc cưới',
    libraryHeading: 'Kho nhạc nền',
    libraryHint: 'Bấm «Chọn nhạc» để mở kho. Hoặc tải file của bạn. Bài tải lên được lưu vào kho để mọi người cùng chọn.',
    uploadLabel: 'Tải nhạc lên',
    sharedUploadNote: 'File bạn tải sẽ vào kho dùng chung. Người tạo thiệp khác cũng chọn được bài này.',
    seedCredit: 'Bài có sẵn: Kevin MacLeod (incompetech.com), giấy phép CC BY 4.0.',
    chooseMusic: 'Chọn nhạc',
    chooseAgain: 'Chọn lại',
    previewListen: 'Nghe thử',
    stopPreview: 'Dừng',
    confirmPick: 'OK',
    pickerTitle: 'Chọn nhạc nền',
    uploadHint: 'Chọn nhiều bài (mỗi bài tối đa 20 MB). Bài đã có trong kho sẽ không tải lại.',
    uploadProgress: 'Đang tải {current}/{total}: {name}',
    uploadSaved: 'Đã lưu {count} bài vào kho nhạc.',
    uploadPartial: 'Đã lưu {ok}/{total}. {failed} bài không tải được.',
    uploadSkipped: 'Đã có {count} bài trong kho, không tải lại.',
    uploadTooLarge: 'Mỗi bài tối đa 20 MB.',
    uploadInvalidType: 'Chỉ nhận file nhạc (mp3, m4a, wav, aac, ogg).',
    uploadFailed: 'Không tải được bài này.',
    deleteTrack: 'Xóa',
    deleteTrackConfirm: 'Xóa bài này khỏi kho nhạc? Thiệp đang dùng bài này sẽ không còn nhạc nền.',
    deleteDenied: 'Chỉ quản trị mới xóa được nhạc trong kho.',
    deleteFailed: 'Không xóa được bài nhạc.',
  },
  weddingCardCalendar: {
    sectionTitle: 'THÔNG TIN TIỆC CƯỚI',
    introLine: 'TIỆC CƯỚI SẼ DIỄN RA VÀO LÚC:',
    receptionLabel: 'ĐÓN KHÁCH',
    partyLabel: 'KHAI TIỆC',
    timePlaceholderDash: '—',
    countdownTitle: 'CÙNG ĐẾM NGƯỢC',
    countdownDay: 'ngày',
    countdownDays: 'ngày',
    countdownHour: 'giờ',
    countdownHours: 'giờ',
    countdownMinute: 'phút',
    countdownMinutes: 'phút',
    countdownSecond: 'giây',
    countdownSeconds: 'giây',
    countdownPast: 'Ngày cưới đã đến — hẹn gặp bạn tại tiệc!',
  },
  weddingGiftBox: {
    boxTitle: 'Hộp Mừng Cưới',
    tapToOpen: 'Nhấn để mở',
    dialogTitle: 'Mừng cưới — quét VietQR',
    brideSection: 'Cô dâu',
    groomSection: 'Chú rể',
    accountHolder: 'Tên chủ tài khoản',
    accountNumber: 'Số tài khoản',
    bankSelectPlaceholder: 'Chọn ngân hàng',
    vietqrFooterNote: 'Quét bằng app ngân hàng (VietQR).',
    closeButton: 'Đóng',
    envelopeButtonAria: 'Mở hộp mừng cưới, xem mã quét',
    editorHint:
      'Bật hộp mừng cưới: điền đủ ngân hàng, số TK và tên chủ TK cho cả cô dâu và chú rể để tạo hai mã VietQR. Hoặc dán một URL ảnh QR dưới đây (cách cũ).',
    legacyImageLabel: 'URL ảnh QR một mã (tùy chọn)',
    legacyImageDesc: 'Chỉ dùng khi không dùng hai VietQR ở trên; thiệp sẽ hiển thị một QR duy nhất.',
    saveNeedConfig:
      'Đã bật QR mừng cưới: nhập đủ thông tin hai tài khoản (cô dâu + chú rể), hoặc điền URL ảnh QR.',
    qrAltBride: 'VietQR chuyển khoản — cô dâu',
    qrAltGroom: 'VietQR chuyển khoản — chú rể',
    qrAltLegacy: 'Mã QR mừng cưới',
    downloadQr: 'Tải mã QR',
  },
  weddingCardAiBrief: {
    step2Description:
      'Sửa nội dung và xem preview đều miễn phí. Mọi thay đổi tự lưu, không cần bấm Lưu.',
    autoSavingLabel: 'Đang lưu…',
    autoSavedLabel: 'Đã lưu tự động',
    autoSaveFailedLabel: 'Chưa lưu được. Kiểm tra mạng rồi sửa lại một chỗ để lưu tiếp.',
    dateFormatHint:
      'Chọn ngày cưới trên lịch. «Giờ đón khách» và «Giờ khai tiệc» hiển thị trên khối thông tin tiệc.',
    dateSelectedPrefix: 'Đã chọn:',
    guestInviteVenueLabel: 'Mời đến tại',
    guestInviteVenueHint: 'Hiển thị cùng tên khách trên thiệp (ví dụ: Đến tại nhà trai).',
    effectsToggleLabel: 'Bật hiệu ứng thiệp',
    effectsToggleDesc: 'Bao gồm: tự động cuộn sau khi mở thiệp, nút nhạc nổi và tự động phát nhạc. Hiệu ứng bung và rơi chọn bên dưới. Tắt nếu muốn thiệp tĩnh hoàn toàn.',
    openBurstLabel: 'Khi bấm mở thiệp',
    openBurstHint: 'Nở ngay lúc khách bấm Mở thiệp.',
    openFallLabel: 'Khi thiệp lướt lên',
    openFallHint: 'Rơi trong lúc thiệp hiện lên.',
    openEffectNone: 'Không hiệu ứng',
    openBurstBloom: 'Bung hoa',
    openBurstPetals: 'Cánh hoa tung',
    openBurstHearts: 'Trái tim',
    openBurstStars: 'Sao lấp lánh',
    openBurstFireworks: 'Pháo hoa',
    openBurstGold: 'Bụi vàng',
    openBurstButterflies: 'Bướm',
    openFallPetals: 'Cánh hoa rơi',
    openFallHearts: 'Trái tim rơi',
    openFallStars: 'Sao rơi',
    openFallFireworks: 'Pháo hoa',
    openFallGold: 'Kim tuyến vàng',
    openFallSnow: 'Tuyết lấp lánh',
    openFallConfetti: 'Hoa giấy',
    openFallLanterns: 'Đèn lồng',
    openFallDurationLabel: 'Thời gian hiệu ứng rơi',
    openFallDurationHint: 'Kéo để chọn số giây sau khi mở thiệp. Đầu bên phải là suốt lúc khách còn xem.',
    openFallDurationForever: 'Suốt lúc xem',
    openFallDurationSeconds: '{n} giây',
    openEffectPreview: 'Xem thử',
    loginGateLead:
      'Đăng nhập để tạo thiệp cưới AI, xem trước nội dung miễn phí và xuất bản link RSVP cho khách mời.',
    loginGateHint: 'Soạn lời mời tiếng Việt và gửi thiệp điện tử chỉ với một đường dẫn. Chỉ tốn credit khi AI sinh ảnh mới.',
    loginGateCta: 'Đăng nhập để tạo thiệp',
  },
  featureCatalogOffer: {
    priceLabel: 'Giá',
    cta: 'Dùng ngay',
    note: 'Một lượt dùng tính năng trên NanoAI.',
  },
  homeworkHelpLanding: {
    eyebrow: 'Chữa bài tập',
    title: 'Hiểu bài và tự suy luận, không nhận lời giải sẵn',
    promise:
      'Chụp hoặc gõ một câu. Giáo viên gọi tên kiến thức cần nhớ, chỉ hướng tư duy, rồi mở gợi ý từng bước. Học sinh tự làm. Đáp án chỉ hiện khi bấm bước cuối.',
    parentLine: 'Phụ huynh thấy con phải tự nghĩ trước khi đối chiếu đáp án.',
    cta: 'Học thử {days} ngày',
    ctaNote: 'Đăng nhập là học thử. Credit chỉ trừ khi mua gói sau thời gian thử.',
    flowStatement: 'Đề',
    flowKnowledge: 'Kiến thức liên quan',
    flowThinking: 'Hướng tư duy',
    flowHint: 'Gợi ý mở từng bước',
    flowAnswer: 'Đáp án',
    flowAnswerLock: 'Chỉ hiện khi bấm bước cuối',
    contrastTitle: 'Lời giải sẵn làm não lười',
    contrastLead:
      'Đưa sẵn bài giải thì học sinh chép. Chép nhiều thì quên cách lập luận. Dần dần mất khả năng suy luận và lập luận logic.',
    othersTitle: 'Chỗ khác',
    othersBody:
      'Bài giải nằm sẵn trên màn hình. Học sinh đọc đường người khác đã đi, không tự nối các ý. Lần sau gặp bài gần giống thì đứng lại, vì chưa từng tự nghĩ.',
    oursTitle: 'Chữa bài ở đây',
    oursBody:
      'Kiến thức và hướng tư duy hiện trước. Gợi ý mở lần lượt. Học sinh ra kết quả của mình rồi mới đối chiếu. Nhớ đường mình đã đi nên hiểu bài và nắm vững kiến thức.',
    strengthsTitle: 'Ba việc trang này làm cho học sinh',
    strengthUnderstandTitle: 'Hiểu bài',
    strengthUnderstandBody: 'Gọi tên kiến thức đang dùng. Học sinh thấy mình đang áp dụng ý nào, không nhảy cóc tới con số.',
    strengthThinkTitle: 'Có tư duy',
    strengthThinkBody: 'Hướng làm đi từng bước. Học sinh phải tự nối các ý, không nhận một đoạn chép vào vở.',
    strengthMasterTitle: 'Nắm vững kiến thức',
    strengthMasterBody: 'Tự làm xong mới đối chiếu đáp án. Kiến thức ở lại vì học sinh đã đi đường đó một lần.',
    stepsTitle: 'Một câu, bốn bước',
    step1Title: 'Gửi một câu',
    step1Body: 'Chụp bài hoặc gõ đề. Mỗi câu là một hội thoại riêng.',
    step2Title: 'Đọc kiến thức',
    step2Body: 'Thấy ý cần nhớ trước khi tính. Bấm để nghe giải thích và một tình huống thật.',
    step3Title: 'Đi hướng tư duy',
    step3Body: 'Gợi ý mở lần lượt. Chưa xong bước này thì chưa có đáp án.',
    step4Title: 'Tự làm, rồi đối chiếu',
    step4Body: 'Lấy kết quả của mình trước. Bấm bước cuối mới thấy đáp án để so.',
    priceTitle: 'Học thử, rồi mới chọn gói',
    priceLead: 'Thử {days} ngày kể từ lần đầu gửi bài chữa hoặc hỏi gia sư.',
    priceTrialName: 'Học thử',
    priceTrialDetail: '{days} ngày',
    priceMonthName: '1 tháng',
    priceQuarterName: '3 tháng',
    priceYearName: '1 năm',
    priceYearBadge: 'Để thói quen tự nghĩ kịp thành',
    priceIncludes: 'Cùng gói có gia sư: chat riêng, lời dễ hiểu và ví dụ thực tế.',
    priceNote:
      'Lời giải chi tiết không nằm sẵn. Muốn mở thì có lời nhắc: đọc xong dễ nhớ đường người khác đã đi, và lần sau ngừng tự suy luận.',
    faqTitle: 'Câu hỏi thường gặp',
    faq1q: 'Có đưa đáp án ngay không?',
    faq1a: 'Không. Kiến thức và hướng tư duy hiện trước. Gợi ý mở từng bước. Đáp án chỉ hiện khi bấm bước cuối.',
    faq2q: 'Khác chỗ đưa lời giải sẵn ở đâu?',
    faq2a:
      'Lời giải sẵn khiến học sinh chép và lười tư duy, dần mất khả năng suy luận và lập luận logic. Ở đây học sinh phải đi hướng làm và tự ra kết quả trước khi đối chiếu.',
    faq3q: 'Vẫn xem được lời giải chi tiết không?',
    faq3a:
      'Có, sau khi đã đi hướng tư duy. Lời giải mở riêng, kèm lời nhắc nên tự làm trước. Đọc xong dễ nhớ đường người khác đã đi và lần sau ngừng tự suy luận.',
    faq4q: 'Môn nào, cấp nào?',
    faq4a: 'Toán, Ngữ văn, Tiếng Anh, Lý, Hóa, Sinh, Sử, Địa, GDCD, Tin, Công nghệ và môn khác. Mọi cấp.',
    faq5q: 'Học thử tính thế nào?',
    faq5a: 'Đăng nhập, gửi bài chữa hoặc hỏi gia sư. {days} ngày tính từ lần đầu. Credit chỉ trừ khi mua gói sau thời gian thử.',
    finalTitle: 'Để học sinh nghĩ được, đừng đưa bài giải trước',
    finalBody: 'Học thử {days} ngày. Chụp một câu đang bí.',
  },
  curriculumLanding: {
    eyebrow: 'Tạo giáo trình',
    title: 'Một bài thành giáo trình, slide theo tiết và phiếu',
    promise:
      'Hai giao diện tách riêng. Giáo viên giữ ghi chú và nút sửa. Học sinh chỉ thấy bài chiếu. Đổi slide, vẽ đồ thị, mở thí nghiệm PhET hoặc video YouTube thì hai màn đi cùng một chỗ.',
    teacherLine: 'Chiếu lên tivi chỉ màn học sinh. Màn giáo viên ở lại máy tính.',
    cta: 'Đăng nhập để tạo',
    ctaNote: '{freeBodies} bài giáo trình mới mỗi ngày không trừ credit. Bài thứ {chargedFrom}, hoặc khi tạo lại, mới trừ.',
    flowSubject: 'Môn, lớp, bộ sách',
    flowSource: 'Chủ đề hoặc ảnh trang sách',
    flowCurriculum: 'Giáo trình theo tiết',
    flowSlides: 'Slide để chiếu',
    flowWorksheet: 'Phiếu bài tập',
    contrastTitle: 'Một file chữ chưa phải bài dạy',
    contrastLead: 'Soạn xong vẫn phải cắt slide, làm phiếu và mở phần mềm chiếu khác. Bài dễ lệch bộ sách lớp đang học.',
    othersTitle: 'Soạn rời',
    othersBody:
      'Giáo án một file. Slide làm chỗ khác. Phiếu làm chỗ khác. Chiếu lên lớp thì học sinh có thể thấy cả phần giáo viên đang sửa.',
    oursTitle: 'Tạo giáo trình ở đây',
    oursBody:
      'Giáo trình, slide theo tiết và phiếu nằm cùng một bài. Hai màn tách riêng, thao tác đồng bộ. Biểu đồ, thí nghiệm PhET và video YouTube nằm trên chính slide.',
    strengthsTitle: 'Điểm mạnh khi lên lớp',
    strengthScreensTitle: 'Hai giao diện, một thao tác',
    strengthScreensBody:
      'Màn giáo viên và màn học sinh là hai cửa sổ riêng. Ghi chú và nút sửa không lọt sang màn học sinh. Đổi slide, gõ lời giải, mở đồ thị, thí nghiệm hay video thì màn học sinh theo đúng chỗ đó.',
    strengthSlidesTitle: 'Tạo slide',
    strengthSlidesBody: 'Mỗi tiết có slide để chiếu. Giáo viên gộp, tách, rồi chọn tiết để mở. Màn học sinh theo đúng tiết đó.',
    strengthSummaryTitle: 'Tạo ảnh tóm tắt',
    strengthSummaryBody: 'Một ảnh infographic cho cả bài hoặc cho một tiết. Học sinh xem cùng ảnh trên màn của mình.',
    summaryShotTitle: 'Tạo ảnh tóm tắt ngay trên giáo trình',
    summaryShotBody: 'Một nút cho tiết đang dạy, một nút cho cả bài. Ảnh nằm trên slide. Học sinh xem cùng ảnh.',
    summaryShotAlt: 'Giáo trình với ảnh tóm tắt công thức tọa độ vectơ và nút tạo infographic cho tiết hoặc cả bài',
    labShotTitle: 'Thêm thí nghiệm PhET ngay trên bài giảng',
    labShotBody: 'Dán link mô phỏng PhET vào ô visual. Thí nghiệm chạy trên slide. Học sinh thao tác cùng thí nghiệm giáo viên đang mở.',
    labShotAlt: 'Giáo trình với thí nghiệm PhET Quang hình học gắn trên bài và link phet.colorado.edu trong ô visual',
    chartShotTitle: 'Hiển thị đồ thị ngay trong bài giảng',
    chartShotBody: 'Dán công thức vào ô visual. Đồ thị hiện trên slide. Học sinh xem cùng đồ thị giáo viên đang mở.',
    chartShotAlt: 'Giáo trình với đồ thị hàm y = x³ − 5x² − x + 1 hiện trong bài',
    videoShotTitle: 'Nhúng video YouTube hoặc ảnh ngay trong bài',
    videoShotBody: 'Dán link YouTube hoặc một ảnh vào ô visual. Video và ảnh nằm trên slide. Học sinh xem đúng nội dung giáo viên đang mở.',
    videoShotAlt: 'Giáo trình với video YouTube về vectơ nhúng trong bài và link youtube.com trong ô visual',
    strengthLabTitle: 'Thí nghiệm trên slide',
    strengthLabBody: 'Gắn mô phỏng thí nghiệm PhET vào ô visual. Học sinh thấy đúng thí nghiệm giáo viên đang mở, không cần tab khác.',
    strengthChartTitle: 'Vẽ biểu đồ và đồ thị',
    strengthChartBody:
      'Dán công thức, nhiều đồ thị trên một hình, GeoGebra hoặc Desmos. Đồ thị hiện cùng lúc ở hai màn. Đổi ô visual mà không phải rời bài.',
    strengthVideoTitle: 'Nhúng video YouTube',
    strengthVideoBody:
      'Dán link YouTube vào bài. Video nằm trên slide, cạnh biểu đồ hoặc thí nghiệm. Học sinh xem đúng video giáo viên đang mở.',
    stepsTitle: 'Bốn bước lên lớp',
    step1Title: 'Chọn môn và lớp',
    step1Body: 'Chọn bộ sách và loại bài: hình thành kiến thức, luyện tập, hoặc thực hành.',
    step2Title: 'Đưa nội dung',
    step2Body: 'Gõ chủ đề, hoặc gửi ảnh trang sách. Có thể đọc ISBN trên sách.',
    step3Title: 'Chiếu đúng tiết',
    step3Body: 'Chọn tiết, mở slide. Bản học sinh là màn trình chiếu.',
    step4Title: 'Gắn phiếu và câu hỏi',
    step4Body: 'Phiếu từ bài vừa soạn. Câu trắc nghiệm tạo trên slide.',
    priceTitle: '{freeBodies} bài mỗi ngày, chưa trừ credit',
    priceLead: 'Đăng nhập là tạo. {freeBodies} bài giáo trình mới trong ngày không trừ credit.',
    priceFreeName: 'Mỗi ngày',
    priceFreeDetail: '{freeBodies} bài · 0 credit',
    priceImageName: 'Ảnh trang sách',
    priceImageDetail: '{image} credit',
    priceSlideName: 'Slide một tiết, lần đầu',
    priceSlideDetail: '0 credit',
    priceAgainName: 'Tạo lại',
    priceAgainDetail: '{slide} credit, infographic 1 hoặc 2',
    priceNote:
      'Ảnh trang sách trừ {image} credit khi đã đủ {freeBodies} bài miễn phí trong ngày, hoặc khi ghi đè bài cũ. Slide một tiết lần đầu không trừ. Tạo lại slide trừ {slide} credit. Tạo lại infographic trừ 1 credit (medium) hoặc 2 credit (high). Mở bản đã lưu, không gọi AI, thì không trừ. 1 credit = {creditVnd}₫.',
    faqTitle: 'Câu hỏi thường gặp',
    faq1q: 'Có phải tự cắt slide không?',
    faq1a: 'Không. Giáo trình sinh kèm slide theo tiết. Giáo viên chọn tiết rồi chiếu.',
    faq2q: 'Có bám sách giáo khoa không?',
    faq2a: 'Có. Chọn Kết nối tri thức, Cánh diều, Chân trời sáng tạo, hoặc sách khác. Có thể chụp trang sách.',
    faq3q: 'Học sinh thấy gì?',
    faq3a:
      'Giao diện riêng, chỉ bài chiếu. Đúng slide, đồ thị, thí nghiệm PhET và video YouTube. Nút sửa và ghi chú ở lại màn giáo viên.',
    faq4q: 'Môn và lớp nào?',
    faq4a: 'Toán, Ngữ văn, Tiếng Anh, Lý, Hóa, Sinh, Sử, Địa, GDCD, Tin, Công nghệ, Âm nhạc, Mỹ thuật, Thể dục và môn khác. Nhà trẻ, mẫu giáo, lớp 1 đến 12, học nghề, trung cấp, cao đẳng, đại học, cao học và tiến sĩ.',
    faq5q: 'Khi nào trừ credit?',
    faq5a: '{freeBodies} bài mới mỗi ngày không trừ. Bài thứ {chargedFrom}, tạo từ ảnh khi vượt mức hoặc ghi đè, và lần tạo lại slide hoặc infographic thì trừ.',
    guideTitle: 'Xem cách dùng',
    guideBody: 'Video ngắn: chọn môn, đưa nội dung, rồi chiếu slide theo tiết.',
    guideVideoTitle: 'Video hướng dẫn tạo giáo trình',
    guideOpen: 'Mở trên YouTube',
    finalTitle: 'Soạn một lần, lên lớp được ngay',
    finalBody: 'Đăng nhập. Chọn môn, lớp, rồi gõ chủ đề hoặc chụp một trang sách.',
  },
  curriculumMobileLead: {
    badge: 'Dùng trên máy tính',
    eyebrow: 'Giáo trình AI',
    title: 'Giảm tới {percent} thời gian soạn bài',
    promise:
      'Một bài thành giáo trình, slide theo tiết và phiếu. Gắn ảnh tóm tắt, thí nghiệm PhET, đồ thị 2D/3D, YouTube, GeoGebra hoặc Desmos ngay trên bài giảng.',
    videoTitle: 'Video demo Giáo trình AI, khoảng 20 giây',
    noteStrong: 'Dùng trên máy tính (laptop/PC).',
    noteRest:
      'Trên điện thoại, bạn xem demo rồi để lại thông tin. Chúng tôi gửi link để bạn mở và soạn bài trên máy tính.',
    formTitle: 'Nhận link mở trên máy tính',
    formLead: 'Điền thông tin bên dưới. Không cần soạn bài trên điện thoại.',
    nameLabel: 'Họ tên',
    namePlaceholder: 'Nguyễn Văn A',
    contactLabel: 'Số điện thoại Zalo hoặc email',
    contactPlaceholder: '0912… hoặc email@…',
    contactHint: 'Dùng Zalo hoặc email để nhận link mở trên máy tính.',
    subjectLabel: 'Môn / cấp đang dạy',
    subjectPlaceholder: 'Ví dụ: Toán lớp 8, Hóa lớp 11',
    submit: 'Gửi link mở trên máy tính',
    submitting: 'Đang gửi…',
    success: 'Cảm ơn bạn. Hãy kiểm tra Zalo hoặc email để nhận link mở Giáo trình AI trên máy tính.',
    errorInvalid: 'Vui lòng điền đủ họ tên, số Zalo hoặc email hợp lệ, và môn đang dạy.',
    errorRate: 'Bạn vừa gửi rồi. Hãy đợi một lát rồi thử lại.',
    errorSave: 'Chưa lưu được. Hãy thử lại, hoặc gửi email tới support@nanoai.vn.',
    featuresTitle: 'Tính năng hỗ trợ giảng dạy',
    summaryTitle: 'Ảnh tóm tắt bài giảng',
    summaryBody: 'AI tạo infographic cho tiết đang dạy hoặc cho cả bài. Ảnh nằm trên slide, học sinh xem cùng ảnh.',
    summaryAlt: 'Giáo trình với ảnh tóm tắt công thức tọa độ vectơ và nút tạo infographic cho tiết hoặc cả bài',
    labTitle: 'Thí nghiệm PhET ngay trên slide',
    labBody: 'Dán link mô phỏng PhET vào ô visual. Thí nghiệm chạy trên slide, học sinh thao tác cùng thí nghiệm giáo viên đang mở.',
    labAlt: 'Giáo trình với thí nghiệm PhET Quang hình học gắn trên bài',
    chartTitle: 'Đồ thị 2D và 3D',
    chartBody: 'Dán công thức, vẽ đồ thị hai chiều hoặc ba chiều ngay trong slide. Nhiều đồ thị trên một hình, không phải rời bài.',
    chartAlt: 'Giáo trình với đồ thị hàm số hiện trong bài',
    embedTitle: 'YouTube, GeoGebra, Desmos',
    embedBody:
      'Dán link YouTube, GeoGebra hoặc Desmos vào ô visual. Video và công cụ nằm trên slide, học sinh xem đúng nội dung giáo viên đang mở.',
    embedAlt: 'Giáo trình với video YouTube nhúng trong bài',
    stepsTitle: 'Ba bước để bắt đầu',
    step1Title: 'Để lại Zalo hoặc email',
    step1Body: 'Điền form trên điện thoại. Chúng tôi gửi link mở Giáo trình trên máy tính.',
    step2Title: 'Mở link trên laptop hoặc PC',
    step2Body: 'Tính năng soạn và dạy dùng trên máy tính, không soạn trên điện thoại.',
    step3Title: 'Chọn môn, lớp rồi soạn bài',
    step3Body: 'Gõ chủ đề hoặc chụp một trang sách. Có giáo trình, slide theo tiết và phiếu trong cùng một bài.',
    quotaTitle: 'Mức dùng miễn phí',
    quotaFree: '{freeBodies} bài miễn phí/ngày',
    quotaDetail: ', không trừ credit khi tạo bài mới trong hạn mức này.',
    quotaCredit: '1 credit = {creditVnd}₫. Mở bản đã lưu, không gọi AI, thì không trừ credit.',
    faqTitle: 'Câu hỏi thường gặp',
    faqPhoneQ: 'Có dùng được trên điện thoại không?',
    faqPhoneA:
      'Trang này xem được trên điện thoại. Việc soạn giáo trình, chiếu slide và dùng PhET, đồ thị, YouTube được thiết kế để dùng trên máy tính (laptop/PC). Hãy nhận link rồi mở lại trên máy tính.',
    faqSlideQ: 'Có phải tự cắt slide không?',
    faqSlideA: 'Không. Giáo trình sinh kèm slide theo tiết. Giáo viên chọn tiết rồi chiếu.',
    faqBookQ: 'Có bám sách giáo khoa không?',
    faqBookA: 'Có. Chọn Kết nối tri thức, Cánh diều, Chân trời sáng tạo, hoặc sách khác. Có thể chụp trang sách.',
    faqStudentQ: 'Học sinh thấy gì?',
    faqStudentA:
      'Giao diện riêng, chỉ bài chiếu. Đúng slide, đồ thị, thí nghiệm PhET và video YouTube. Nút sửa và ghi chú ở lại màn giáo viên.',
    faqSubjectQ: 'Môn và lớp nào?',
    faqSubjectA:
      'Toán, Ngữ văn, Tiếng Anh, Lý, Hóa, Sinh, Sử, Địa, GDCD, Tin, Công nghệ, Âm nhạc, Mỹ thuật, Thể dục và môn khác. Nhà trẻ, mẫu giáo, lớp 1 đến 12, học nghề, trung cấp, cao đẳng, đại học, cao học và tiến sĩ.',
    footer: 'NanoAI · Hỗ trợ: support@nanoai.vn · 08:30–17:30 (Thứ 2–Thứ 7)',
    zaloLabel: 'Chat Zalo',
    stickyCta: 'Gửi link mở trên máy tính',
  },
  weddingCardAiLanding: {
    eyebrow: 'Thiệp cưới điện tử',
    title: 'Lời mời gọi đúng tên từng khách',
    promise: 'Mỗi khách một lời mời riêng. Khách chọn đi hoặc không đi và ghi số người. Bạn thấy rõ từng nhà còn bao nhiêu người để tính cỗ.',
    freeLine: 'Tạo, xem trước và xuất bản miễn phí. Ba khách mỗi bên dùng thử.',
    cta: 'Tạo thiệp ngay',
    samplesTitle: 'Thiệp mẫu',
    samplesHint: 'Chọn loại thiệp, rồi bấm một mẫu để mở demo. Xem tất cả để hiện hết mẫu.',
    themesMore: 'Xem tất cả',
    themesLess: 'Thu gọn',
    themesOpen: 'Xem demo',
    sampleAlt: 'Mẫu thiệp cưới gọi tên khách',
    guestSectionTitle: 'Biết ai đi, mấy người, để làm cỗ',
    guestSectionLead: 'Không chỉ một link chung. Lời mời gọi đúng danh xưng và tên. Danh sách đi và không đi tách nhà trai, nhà gái.',
    guestNameTitle: 'Lời mời riêng từng khách',
    guestNameBody: 'Gọi đúng chú, cô, anh, chị và tên. Mỗi khách một link, mở ra thấy lời mời của mình.',
    guestRsvpTitle: 'Đi hoặc không đi',
    guestRsvpBody: 'Khách bấm đi hoặc không đi trên thiệp, kèm số người lớn và trẻ em.',
    guestCountTitle: 'Đếm người để tính cỗ',
    guestCountBody: 'Mỗi nhà một số: người đi, người không đi, và khách chưa trả lời.',
    featuresTitle: 'Đủ thứ để gửi khách',
    featureBgTitle: 'Nền hoa văn',
    featureBgBody: 'Chọn thiệp mẫu. Xem hoa văn lớn rồi mới chọn.',
    featureFrameTitle: 'Khung và ảnh',
    featureFrameBody: 'Vỏ thiệp, ảnh cặp đôi và khung chân dung.',
    featureTextTitle: 'Chữ tiếng Việt',
    featureTextBody: 'Tên, ngày giờ và lời mời do hệ thống sắp chữ, không phụ thuộc chữ vẽ trong ảnh.',
    featureSidesTitle: 'Nhà trai và nhà gái',
    featureSidesBody: 'Mỗi bên một ngày, giờ, địa điểm và bản đồ.',
    featurePlanTitle: 'Lịch trình',
    featurePlanBody: 'Đón khách, làm lễ, khai tiệc — từng mốc trên thiệp.',
    featureMusicTitle: 'Nhạc và hiệu ứng',
    featureMusicBody: 'Nhạc nền, hoa bung khi mở thiệp, cánh hoa khi lướt.',
    featureAlbumTitle: 'Album',
    featureAlbumBody: 'Ảnh cưới xếp trên thiệp. Khách xem không cần tải app.',
    featureGuestTitle: 'Khách đi, khách không đi',
    featureGuestBody: 'Lời mời riêng, danh sách từng nhà, số người đi để tính cỗ.',
    featureGiftTitle: 'QR và mừng cưới',
    featureGiftBody: 'Mã QR thiệp và thông tin chuyển khoản trên cùng trang.',
    stepsTitle: 'Ba bước',
    step1Title: 'Chọn nền',
    step1Body: 'Xem hoa văn lớn, rồi chọn thiệp mẫu.',
    step2Title: 'Điền thiệp',
    step2Body: 'Tên, ngày, giờ, địa điểm và lời mời hai bên.',
    step3Title: 'Gửi và theo dõi',
    step3Body: 'Gửi link riêng từng khách. Khi họ trả lời, số người đi hiện rõ để tính cỗ.',
    priceTitle: 'Gói khách mời',
    priceLead: 'Soạn, xem trước và xuất bản miễn phí. Tiền khi gửi quá ba khách mỗi bên.',
    priceTrialName: 'Dùng thử',
    priceTrialDetail: '3 khách mỗi bên',
    price100Name: '100 khách',
    price100Detail: '149.000đ',
    price200Name: '200 khách',
    price200Detail: '199.000đ',
    priceUnlimitedName: 'Không giới hạn',
    priceUnlimitedDetail: '299.000đ',
    priceNote: 'Nhà trai và nhà gái tính riêng. Soạn, xem trước và xuất bản không tốn credit.',
    faqTitle: 'Câu hỏi thường gặp',
    faq1q: 'Tạo thiệp cưới AI có miễn phí không?',
    faq1a: 'Xem mẫu, xem trước, QR, RSVP và xuất bản không tốn credit. Dùng mẫu rồi OK để AI soạn lời mở đầu, quote, câu chuyện và lời cảm ơn không trừ credit. Tối ưu AI từng đoạn sau đó trừ 0,1 credit.',
    faq2q: 'Gói khách mời giá bao nhiêu?',
    faq2a: 'Ba khách đầu mỗi bên dùng thử. Gói 100 khách 149.000đ, gói 200 khách 199.000đ, không giới hạn 299.000đ. Nhà trai và nhà gái tính riêng.',
    faq3q: 'Lời mời có gọi đúng tên khách không?',
    faq3a: 'Có. Mỗi khách một link và một lời mời theo danh xưng, tên. Khách mở thiệp thấy lời của mình, không cần tải app.',
    faq4q: 'Làm sao biết mấy người để làm cỗ?',
    faq4a: 'Khách chọn đi hoặc không đi, ghi người lớn và trẻ em. Bạn xem số người đi, số người không đi và khách chưa trả lời. Nhà trai và nhà gái tính riêng.',
    faq5q: 'Chữ tiếng Việt có bị lỗi font không?',
    faq5a: 'Tên, lời mời, ngày giờ do hệ thống sắp chữ, không phụ thuộc chữ vẽ trong ảnh AI, nên tiếng Việt giữ dấu.',
    faq6q: 'Gửi Zalo hoặc Facebook được không?',
    faq6a: 'Được. Link thiệp là đường dẫn web, chia sẻ như mọi link khác.',
    reviewTitle: 'Khách nói về thiệp',
    reviewLead: 'Lướt ngang để đọc. Ai đã tạo thiệp có thể gửi đánh giá của mình.',
    reviewPlaceholder: 'Thiệp bạn gửi ra sao, khách trả lời thế nào, chỗ nào phải sửa...',
    reviewSend: 'Gửi đánh giá',
    reviewLogin: 'Đăng nhập để đánh giá',
    reviewThanks: 'Đã đăng đánh giá.',
    reviewError: 'Chưa gửi được. Viết từ 12 đến 600 ký tự.',
  },
  weddingCardAiImage: {
    customReferenceLabel: 'Ảnh tham khảo tùy chỉnh (tùy chọn)',
    customReferenceHint:
      'AI lấy tông màu, họa tiết và không khí từ ảnh này — không sao chép bố cục hay chữ. Tải ảnh mới, hoặc chọn một khung AI có sẵn.',
    customReferenceChoose: 'Chọn ảnh tham khảo',
    customReferenceRemove: 'Gỡ ảnh',
    customReferenceUrlPlaceholder: 'Hoặc dán URL ảnh tham khảo (https://...)',
    customReferenceEmpty: 'Chưa chọn ảnh tham khảo',
    referenceFrameLibraryLabel: 'Khung AI đã có',
    referenceFrameLibraryHint: 'Bấm một khung trong kho để nền cùng họa tiết và tông màu với khung. Vẫn tải được ảnh từ máy hoặc dán link.',
    referenceFrameLibraryEmpty: 'Kho khung còn trống. Tạo một khung AI trước, hoặc tải ảnh tham khảo từ máy.',
    referenceBackgroundLibraryLabel: 'Nền AI đã có',
    referenceBackgroundLibraryEmpty: 'Kho nền còn trống. Tạo một nền AI trước, hoặc tải ảnh tham khảo từ máy.',
    referenceUploadNew: 'Tải ảnh mới',
    referencePickFrame: 'Chọn khung AI có sẵn',
    referencePickBackground: 'Chọn nền AI có sẵn',
    libraryRecommendedHeading: 'Đề xuất',
    libraryAllHeading: 'Kho AI',
    frameReferenceHint: 'Tải ảnh mới, hoặc chọn một nền AI có sẵn. AI vẽ khung mới theo họa tiết và tông màu đó, không chép nguyên ảnh.',
    chooseBackground: 'Xem thiệp mẫu',
    chooseBackgroundAgain: 'Đổi thiệp mẫu',
    sampleLookInUse: 'Đang dùng',
    backgroundPickedOk: 'OK',
    backgroundPickedTitle: 'Đã chọn nền',
    backgroundSectionTitle: 'Thiệp mẫu',
    backgroundSectionHint: 'Xem thiệp mẫu. Dùng mẫu này đưa nền, khung, hoa, màu chữ và 5 ảnh cô dâu chú rể cùng tông vào thiệp đang tạo. Không trừ credit.',
    backgroundLibraryTitle: 'Kho ảnh nền',
    backgroundLibraryHint: 'Bấm Xem trước để phóng to hoa văn, rồi chọn nền. Không trừ credit. Ảnh AI chọn xong là gắn luôn khung, hoa, màu nút và chữ của bộ cùng phong cách. Tạo mới vẫn 1 credit và ảnh mới được lưu vào kho. Ảnh chọn từ máy chỉ dùng cho thiệp này, không vào kho.',
    backgroundLibraryEmpty: 'Kho còn trống.',
    backgroundPreviewOpen: 'Xem trước',
    backgroundPreviewTitle: 'Xem hoa văn nền',
    backgroundPreviewSelect: 'Chọn nền này',
    createBackgroundAi: 'Tạo nền mới AI',
    createBackgroundModalTitle: 'Tạo nền mới bằng AI',
    createBackgroundButton: 'Tạo ảnh nền - {n} credit',
    createBackgroundAgain: 'Tạo lại ảnh nền - {n} credit',
    pickOutsideBackground: 'Chọn ảnh ngoài · 0 credit',
    backgroundEmptyPreview: 'Chưa chọn thiệp mẫu.',
    readyBackgroundHeading: 'Nền có sẵn',
    readyBackgroundHint: 'Chọn một bộ là đổi luôn nền, khung, hoa nổi, màu nút, màu chữ, nền chữ và kiểu chữ. Chọn sẵn không trừ credit.',
    readyBackgroundLocked: 'Khung vỏ, khung ảnh, bố cục ảnh, màu nút, màu chữ, nền chữ và kiểu chữ đi theo bộ nền này.',
    ornamentAdminHint: 'Kéo một hoa tới mép hoặc chỗ nào cũng được, hoa khác đứng im. Phím mũi tên dời, Shift dời xa hơn. Delete xóa. Phóng, thu, xoay, làm mờ, làm nhạt màu, đứng im hoặc lên khi lướt. Mỗi lần sửa tự lưu vào thiệp này. Khách không sửa được.',
    ornamentAdminAdd: 'Thêm hoa',
    ornamentPickerHint: 'Chạm một hoa để xem lớn. Bấm Thêm vào thiệp mới gắn. Vuốt danh sách không thêm hoa.',
    ornamentPickerConfirm: 'Thêm vào thiệp',
    ornamentPickerSelected: 'Đã chọn',
    ornamentAdminSave: 'Lưu hoa văn',
    ornamentAdminSaved: 'Đã lưu hoa văn vào thiệp này.',
    ornamentAdminDelete: 'Xóa hoa này',
    ornamentAdminZoomIn: 'Phóng to',
    ornamentAdminZoomOut: 'Thu nhỏ',
    ornamentAdminReset: 'Về hoa mặc định',
    ornamentAdminResetConfirm: 'Xác nhận',
    ornamentAdminResetCancel: 'Hủy',
    ornamentAdminFailed: 'Chưa lưu được lớp hoa.',
    ornamentAdminOnDevice: 'Đang xem kiểu {device}. Điện thoại và desktop dùng cùng một bố cục.',
    ornamentTemplateHint: 'Hoa và vỏ vừa sửa thành mẫu cho khách khác. Khách đã tự sửa thì giữ bản của họ. Tên, ngày và địa chỉ chỉ lưu trên thiệp này.',
    ornamentCardHint: 'Sửa này chỉ lưu trên thiệp của bạn. Thiệp của khách khác không đổi.',
    ornamentFrameLinesHide: 'Ẩn nét khung',
    ornamentFrameLinesShow: 'Hiện nét khung',
    previewBrowseMode: 'Xem thử',
    previewEditMode: 'Sửa nội dung',
    ornamentEditMode: 'Sửa hoa văn',
    previewChangeLook: 'Đổi giao diện',
    previewChangeLookHint: 'Bấm một giao diện. Popup có OK và Đóng. OK đổi thiệp đang sửa ngay.',
    previewChangeLookClose: 'Đóng',
    ornamentAdminRotateLeft: 'Xoay trái',
    ornamentAdminRotateRight: 'Xoay phải',
    ornamentAdminBlur: 'Làm mờ',
    ornamentAdminFade: 'Làm nhạt màu',
    ornamentAdminMotionStill: 'Đứng im',
    ornamentAdminMotionRise: 'Lên khi lướt',
    textStyleSize: 'Cỡ chữ',
    textStyleFont: 'Kiểu chữ',
    textStyleColor: 'Màu chữ',
    textFontScript: 'Thảo',
    textFontSoft: 'Mềm',
    textFontFormal: 'Trang trọng',
    textFontLotus: 'Sen',
    ornamentAdminUpload: 'Tải ảnh',
    ornamentAdminPasteLink: 'Dán link ảnh hoa',
    ornamentAdminAddLink: 'Thêm',
    ornamentAdminSelectFirst: 'Bấm một hoa để hiện nút. Kéo hoa đó tới mép hoặc chỗ nào cũng được, hoa khác đứng im. Phím mũi tên dời. Delete xóa. Mỗi lần sửa tự lưu vào thiệp này.',
    previewDesktop: 'Desktop',
    previewMobile: 'Điện thoại',
    previewCover: 'Vỏ thiệp',
    previewLetter: 'Nội dung thiệp',
    previewQuote: 'Câu quote',
    previewInvite: 'Lời mời',
    previewInviteEn: 'Lời mời tiếng Anh',
    previewPolishAi: 'Chuẩn hóa AI · 0,1 credit',
    previewPolishEmptyTitle: 'Chưa có nội dung',
    previewPolishEmptyBody: 'Gõ sơ ý rồi bấm Chuẩn hóa AI. Mỗi lần 0,1 credit.',
    previewPolishDoneTitle: 'Đã chuẩn hóa bằng AI',
    previewPolishDoneBody: 'Đã trừ 0,1 credit. Có thể sửa thêm hoặc bấm lại.',
    previewPolishFailTitle: 'Chuẩn hóa thất bại',
    previewTimelineAdd: 'Thêm mục',
    previewTimelineRemove: 'Xóa',
    previewMapUrl: 'Link bản đồ',
    previewContact: 'Liên hệ',
    previewPartyTime: 'Giờ khai tiệc',
    previewFieldDate: 'Ngày cưới',
    previewFieldReception: 'Giờ đón khách',
    previewFieldParty: 'Giờ khai tiệc',
    previewFieldVenue: 'Địa điểm tổ chức',
    previewFieldMap: 'Link Google Maps',
    previewFieldContact: 'Số điện thoại liên hệ',
    previewTimeHour: 'Giờ',
    previewTimeMinute: 'Phút',
    previewTimeOk: 'OK',
    previewTimeHint: 'Bấm một giờ, rồi bấm phút. Bấm OK để ghi vào thiệp.',
    previewAlbumLayout: 'Kiểu album',
    previewGiftEnable: 'Bật hộp mừng cưới',
    previewRsvpEnable: 'Bật xác nhận tham dự',
    previewEffectsEnable: 'Bật hiệu ứng thiệp',
    previewDeviceHint: 'Preview là bản điện thoại. Chọn nền hoặc giao diện bên trái thì cột này đổi theo ngay. Sửa hoa văn tới đâu tự lưu tới đó.',
    previewColumnNote: 'Chọn nền hoặc giao diện bên trái thì cột này đổi theo ngay. Sửa hoa văn tới đâu tự lưu vào thiệp này tới đó.',
    previewRefresh: 'Cập nhật preview',
    workspaceDemoTitle: 'Demo thiệp',
    workspaceDemoHint: 'Đây là mẫu đang chọn, cỡ điện thoại, với tên và lời bạn đã điền. Đổi mẫu thì giao diện đổi theo ngay.',
    workspaceDemoEmpty: 'Thiệp chưa có link xem. Bấm Sửa thiệp để mở.',
    workspaceExtrasTitle: 'Nhạc, QR, album và hiệu ứng',
    workspaceExtrasHint: 'Những phần này chưa sửa trên mặt thiệp. Lời tiếng Anh và Tối ưu AI cũng nằm ở đây.',
    readyBackgroundOne: 'Một ảnh nền',
    readyBackgroundSet: 'Bộ {n} ảnh nền',
    readyBackgroundLayered: 'Nền và hoa nổi',
    sampleCardsTitle: 'Thiệp mẫu',
    sampleAiCardsTitle: 'Chủ đề AI',
    sampleCardsHint: 'Bấm một mẫu để mở thiệp demo. Chưa có thiệp và chưa có tên cô dâu chú rể thì Dùng mẫu này sẽ hỏi tên. Đã có thì đưa thông tin đó sang mẫu mới. Xem mẫu không trừ credit.',
    sampleCardUse: 'Dùng mẫu này',
    sampleCardPhotos: '1 ảnh đầu thiệp · 2 ảnh riêng · 2 ảnh album',
    sampleCardAppliedTitle: 'Đã dùng mẫu này',
    sampleCardAppliedHint: 'Nền, khung, hoa và màu chữ đã vào thiệp đang tạo. Chỗ ảnh để trống để bạn chọn ảnh. Không trừ credit.',
    sampleCardExit: 'Thoát',
    sampleComposeTitle: 'Điền thông tin để soạn lời thiệp',
    sampleComposeHint:
      'Điền tên và vài dòng về buổi này. Có thể để trống phần ghi chú. Bấm OK, AI soạn lời mở đầu, quote, câu chuyện và lời cảm ơn đúng loại thiệp rồi điền vào thiệp. Lần soạn này miễn phí.',
    sampleComposeGroom: 'Tên chú rể',
    sampleComposeBride: 'Tên cô dâu',
    sampleComposeStory: 'Câu chuyện tình yêu (tuỳ chọn)',
    sampleComposeStoryPlaceholder: 'Vài dòng về hai người. Có thể để trống.',
    sampleComposeNotes: 'Ghi chú (tuỳ chọn)',
    sampleComposeNotesPlaceholder: 'Vài dòng về buổi này. Có thể để trống.',
    sampleComposeSuggestions: 'Gợi ý — bấm để chèn, rồi điền tiếp.',
    sampleComposeSuggestMet: 'Ngày gặp nhau',
    sampleComposeSuggestPlace: 'Nơi gặp nhau',
    sampleComposeSuggestMemory: 'Kỷ niệm đáng nhớ',
    sampleComposeSuggestWeddingDay: 'Ngày cưới',
    sampleComposeSuggestNote: 'Điều muốn khách biết',
    sampleComposeLineMet: 'Ngày gặp nhau: ',
    sampleComposeLinePlace: 'Nơi gặp nhau: ',
    sampleComposeLineMemory: 'Kỷ niệm đáng nhớ: ',
    sampleComposeLineWeddingDay: 'Ngày cưới: ',
    sampleComposeLineNote: 'Điều muốn khách biết: ',
    sampleComposeOk: 'Soạn và lưu · miễn phí',
    sampleComposeCancel: 'Để sau',
    sampleComposeNeedNames: 'Điền đủ tên cô dâu và chú rể.',
    sampleComposeWorking: 'AI đang soạn lời thiệp…',
    sampleComposeSavedTitle: 'Đã soạn và lưu lời thiệp',
    sampleComposeSavedHint:
      'Lời mở đầu, quote, câu chuyện và lời cảm ơn đã vào thiệp. Không trừ credit. Sửa tay hoặc bấm Tối ưu AI từng đoạn nếu muốn viết lại.',
    sampleComposeSavedPlain:
      'Lời mở đầu, quote, câu chuyện và lời cảm ơn đã vào thiệp. Sửa tay hoặc bấm Tối ưu AI từng đoạn nếu muốn viết lại.',
    sampleComposeWordsOnly: 'Lời đã lưu trên thiệp. Chưa gắn được nền mẫu — chọn lại mẫu nếu muốn đổi nền.',
    sampleComposeKeptHint: 'Tên cô dâu, chú rể và nội dung đã có được giữ trên mẫu mới. Không hỏi lại.',
    downloadCreated: 'Tải ảnh đã tạo',
    back: 'Quay lại',
    generateStyleLabel: 'Phong cách',
    creditShortTitle: 'Chưa đủ credit',
    creditShortKeep: 'Phần đang nhập đã được giữ. Đóng được cửa sổ nạp, hoặc nạp xong rồi bấm tạo lại.',
    creditReadyAgain: 'Đã nạp credit. Bấm tạo lại — nội dung vẫn nguyên.',
  },
  weddingCardAiStyle: {
    sectionTitle: '1. Chọn phong cách',
    sectionDescription:
      'Chọn chủ đề màu và cảm giác cho nền AI — miễn phí, không tốn credit. Mỗi phong cách có thumbnail mô phỏng để dễ nhận biết.',
  },
  weddingCardAiCover: {
    sectionTitle: '1. Chọn vỏ thiệp',
    sectionDescription:
      'Mỗi vỏ là một khung khác nhau, lỗ giữa để ảnh — miễn phí, không tốn credit. Nền full màn là nền đang chọn: một ảnh hoặc một bộ ảnh.',
    tagNew: 'Mới',
    tagHot: 'Hot',
    previewLabel: 'Thiệp mời',
    previewGuestPrefix: 'Thân mời',
    previewOpenButton: 'Mở thiệp',
    uploadLabel: 'Ảnh cặp đôi trên vỏ thiệp',
    choosePhoto: 'Chọn ảnh',
    chooseWeddingAlbum: 'Chọn album ảnh cưới',
    albumUploadProgress: 'Đang tải album {done}/{total}',
    albumUploadHint: 'Ảnh đã tải hiện trên album ngay, không cần tải lại trang.',
    albumUploadFailed: 'Có ảnh chưa tải được. Những ảnh đã xong vẫn nằm trên album.',
    albumUploadFull: 'Album giữ tối đa 30 ảnh.',
    chooseGroomPhoto: 'Chọn ảnh chú rể',
    chooseBridePhoto: 'Chọn ảnh cô dâu',
    chooseFrame: 'Chọn khung',
    frameFollowBackground: 'Theo nền',
    composedLayouts: 'Bố cục khung và hoa văn',
    dragPlace: 'Kéo',
    stackMoveFrame: 'Di chuyển khung',
    stackMoveName: 'Di chuyển tên',
    stackFrameRotate: 'Góc',
    stackFrameRotateLeft: 'Xoay trái',
    stackFrameRotateRight: 'Xoay phải',
    frameSizeLabel: 'Cỡ khung',
    changePhoto: 'Đổi ảnh',
    restylePhoto: 'Dựng lại ảnh',
    restylePhotoDownload: 'Tải ảnh',
    restylePhotoCredit: '{n} credit',
    restylePhotoBusy: 'Đang dựng…',
    restylePhotoHint: 'Chọn trang phục, nền và những ảnh cần dựng. Giữ khuôn mặt. Mỗi ảnh tốn {n} credit.',
    restylePhotoDone: 'Đã dựng lại ảnh. Đã trừ {n} credit.',
    restylePhotoNeedCredit: 'Không đủ credit. Cần {n} credit.',
    restylePhotoFailed: 'Không dựng lại được ảnh.',
    restylePhotoEmpty: 'Chưa có ảnh để dựng lại.',
    restylePhotoTitle: 'Dựng lại ảnh',
    restylePhotoOutfit: 'Trang phục cô dâu chú rể',
    restylePhotoOutfitHint: 'Mỗi ảnh là một bộ váy và trang phục chú rể, hợp màu với nền. Chọn một bộ để dựng theo.',
    restylePhotoShared: 'Bộ dùng chung',
    restylePhotoSharedHint: 'Váy dài trắng, hoa văn đám cưới gắn kim sa cườm. Vest đen hoặc xám. Mọi chủ đề đều chọn được.',
    restylePhotoUpload: 'Tải ảnh muốn mặc',
    restylePhotoUploadHint: 'Tải ảnh cô dâu chú rể đang mặc bộ muốn dựng. Ảnh có mặt sẽ được cắt từ cổ xuống, chỉ giữ trang phục rồi mới đưa vào dựng.',
    restylePhotoUploadBusy: 'Đang cắt mặt…',
    restylePhotoUploadFailed: 'Không cắt được mặt trên ảnh này. Chọn ảnh JPG hoặc PNG dưới 12 MB.',
    restylePhotoOutfitConfirm: 'Xác nhận',
    restylePhotoBackground: 'Ảnh nền',
    restylePhotoPlace: 'Vị trí',
    restylePhotoPlaceHint: 'Chọn địa danh để đặt ảnh. Màu cảnh vẫn cùng tông với chủ đề.',
    restylePhotoVietnam: 'Việt Nam',
    restylePhotoWorld: 'Thế giới',
    restylePhotoPhotos: 'Ảnh cần dựng lại',
    restylePhotoStart: 'Dựng {count} ảnh',
    restylePhotoProgress: 'Đang dựng {done}/{total}',
    restylePhotoProgressHint: 'Đang dựng ảnh. Giữ trang này mở, ảnh hiện trên thiệp ngay khi xong.',
    restylePhotoPartial: 'Đã dựng {done} ảnh. Ảnh tiếp theo không dựng được.',
    restylePhotoDoneMany: 'Đã dựng {count} ảnh. Đã trừ {n} credit.',
    restylePhotoNeedOutfit: 'Chủ đề này chưa có bộ trang phục.',
    restylePhotoReportTitle: 'Ảnh vừa dựng',
    restylePhotoReportClose: 'Xong',
    restylePhotoReportFailed: 'Không dựng được',
    restylePhotoReportSkipped: 'Chưa dựng',
    restyleSlotCover: 'Ảnh bìa',
    restyleSlotGroom: 'Chú rể',
    restyleSlotBride: 'Cô dâu',
    restyleSlotAlbum: 'Album {n}',
    coverPhotoZoomOut: 'Thu nhỏ',
    coverPhotoZoomIn: 'Phóng to',
    uploadHint: 'Ảnh trong khung là ảnh khách tải từ máy, không phải ảnh nền. Bấm Chọn ảnh hoặc Đổi ảnh để tải. Kéo trong khung để đổi vị trí, nút zoom để phóng hoặc thu nhỏ.',
    removeCustomCover: 'Gỡ ảnh giữa thiệp',
    aiCoverHint: 'Nền phía sau khung thiệp là ảnh nền chính, dùng chung cả thiệp. Bấm Chọn nền ở trên.',
    aiFrameButton: 'Tạo khung AI',
    aiFrameHint: 'AI vẽ khung theo model đang chọn, rồi đục lỗ giữa ({hole} credit) để đặt ảnh. Chỉ trừ {n} credit khi khung dùng được.',
    aiFramePromptPlaceholder: 'Gợi ý thêm (tùy chọn): hoa mẫu đơn, viền vàng…',
    aiFrameDone: 'Đã tạo khung AI',
    aiFrameDoneDetail: 'Đã trừ {n} credit (vẽ khung + đục lỗ {hole}). Khung vào kho chung — khách sau chọn lại không tốn credit.',
    aiFrameUsing: 'Đang dùng khung AI. Chọn một vỏ có sẵn để trở lại khung mẫu.',
    aiFrameUseStock: 'Dùng khung có sẵn',
    coverLibraryHint: 'Ảnh trong khung là ảnh khách tải từ máy. Ảnh nền thiệp không gắn vào ô này.',
    coverUploadDevice: 'Tải từ máy',
    coverLibraryEmpty: 'Chưa có ảnh khách tải lên. Bấm Chọn ảnh để tải từ máy.',
    aiFrameLibraryHeading: 'Kho khung AI',
    aiFrameLibraryHint: 'Bấm một khung đã tạo để dùng. Không trừ credit. Tạo mới tốn {n} credit: credit model đang chọn cộng {hole} credit đục lỗ. Khung mới vào kho chung.',
    aiFrameLibraryEmpty: 'Kho khung còn trống. Tạo khung AI để lưu — khách sau chọn lại không mất credit.',
    aiFrameLibraryApplied: 'Đã chọn khung từ kho. Không trừ credit.',
    frameModeNone: 'Không khung',
    frameModePick: 'Chọn khung',
    frameModeAi: 'Tạo khung AI',
    photoOpenLabel: 'Hiệu ứng mở ảnh',
    frameOpenLabel: 'Hiệu ứng mở khung',
    photoOpenNone: 'Hiện nhẹ',
    photoOpenRise: 'Hạ nét',
    photoOpenFade: 'Sáng dần',
    photoOpenZoom: 'Lấy nét',
    photoOpenAssemble: 'Mở từ giữa',
    frameOpenNone: 'Hiện nhẹ',
    frameOpenFade: 'Sáng dần',
    frameOpenBloom: 'Nở nhẹ',
    frameOpenAssemble: 'Mở từ giữa',
    frameShapeLabel: 'Hình lỗ khung',
    frameShapeCircle: 'Tròn',
    frameShapeEllipse: 'Elip',
    frameShapeHeart: 'Trái tim',
    frameShapeArch: 'Vòm',
    frameShapeDiamond: 'Thoi',
    frameShapeRounded: 'Chữ nhật',
    buttonColorLabel: 'Màu nút Mở thiệp',
    buttonColorHint: 'Dùng cho Mở thiệp, Gửi phản hồi, nhắc lịch và bản đồ. Không đổi màu nút Có đi / Không đi.',
    attendColorLabel: 'Màu nút Có đi / Không đi',
    attendColorHint: 'Chỉ nút Có đi trên vỏ thiệp và trong thiệp, kể cả nút xác nhận số khách. Không đi vẫn trắng. Không theo màu nút Mở thiệp.',
    buttonColorChoose: 'Chọn màu',
    buttonColorOk: 'OK',
    buttonColorCancel: 'Hủy',
    buttonColorBronze: 'Nâu đồng',
    buttonColorRed: 'Đỏ son',
    buttonColorPink: 'Hồng',
    buttonColorBlack: 'Đen',
    buttonColorCream: 'Vàng kem',
    heroLayoutLabel: 'Bố cục ảnh',
    heroLayoutHint: 'Khung theo giao diện đang chọn. Vỏ thiệp và nội dung thiệp dùng một ảnh trong khung của chủ đề.',
    heroLayoutSingle: 'Một khung',
    heroLayoutSingleHint: 'Một ảnh trong khung. Chân dung hai người đứng ngang phía dưới.',
    heroLayoutStack: 'Hai khung chồng',
    heroLayoutStackHint: 'Hai ảnh chồng nhẹ, hơi nghiêng, tên nằm dưới.',
    heroLayoutStackPhotoHint: 'Hai ảnh dùng ảnh chú rể và cô dâu. Nút Chọn khung gắn cùng một khung cho cả hai.',
  },
  weddingCardPublic: {
    invitation: 'Thiệp mời / Invitation',
    openInvitation: 'Mở thiệp',
    openEnvelope: 'Mở phong bì',
    navInvitation: 'Thiệp',
    navEvent: 'Sự kiện',
    navStory: 'Câu chuyện',
    navRsvp: 'Khách mời',
    cordiallyInvites: 'Thân mời',
    guestInviteVenueGroom: 'Đến tại nhà trai',
    guestInviteVenueBride: 'Đến tại nhà gái',
    guestInviteVenueNone: '— Chưa chọn —',
    guestInviteViewMap: 'Xem địa chỉ trên Google Maps',
    weddingInvitation: 'Wedding Invitation',
    dateFallback: 'Ngày cưới',
    timeFallback: 'Giờ cưới',
    defaultInvitation: 'Trân trọng kính mời quý khách đến dự lễ thành hôn của {couple}.',
    defaultCoupleIntro: 'Cảm ơn bạn đã hiện diện trong ngày đặc biệt của {couple} và cùng chúng tôi lưu giữ khoảnh khắc yêu thương này.',
    familiesIntro: 'Gia đình hai bên',
    groomFamily: 'Nhà trai',
    brideFamily: 'Nhà gái',
    groomRole: 'Chú rể',
    brideRole: 'Cô dâu',
    letterViewAsk: 'Xem thiệp nhà nào?',
    letterViewBoth: 'Gộp 2 nhà',
    previewTryFab: 'Sửa thiệp',
    exitPreviewFab: 'Thoát chế độ sửa',
    hometownLabel: 'Quê quán',
    coupleIntroTitle: 'Câu chuyện của chúng tôi',
    timelineTitle: 'Lịch trình buổi tiệc',
    defaultTimeline: 'Đón khách, chụp ảnh lưu niệm và cùng nâng ly chúc mừng trong không gian ấm áp của ngày cưới.',
    dressCodeTitle: 'Dress code',
    musicTitle: 'Nhạc nền thiệp',
    openMaps: 'Mở Google Maps',
    storyTitle: 'Album / Story',
    albumTitle: 'Album ảnh cô dâu chú rể',
    albumHint: 'Vuốt ngang hoặc bấm mũi tên để xem từng ảnh.',
    albumGridHint: 'Bấm một ảnh để mở cả album.',
    albumAlt: 'Ảnh album cưới',
    rsvpTitle: 'Xác nhận tham dự',
    guestNameLabel: 'Họ tên',
    guestNamePlaceholder: 'Tên của bạn',
    attendYes: 'Sẽ tham dự',
    attendNo: 'Không tham dự',
    rsvpChoiceRequired: 'Hãy chọn Có đi hoặc Không đi.',
    coverAttendYes: 'Có đi',
    coverAttendNo: 'Không đi',
    coverRsvpSavedYes: 'Đã xác nhận có đi',
    coverRsvpSavedNo: 'Đã xác nhận không đi',
    guestCountLabel: 'Số khách',
    rsvpAdultLabel: 'Số người lớn đi cùng',
    rsvpChildLabel: 'Số trẻ con đi cùng',
    coverPartyConfirm: 'Xác nhận',
    coverPartyClose: 'Đóng',
    coverReminderOptIn: 'Nhắc lịch cưới (tùy chọn)',
    wishLabel: 'Lời chúc',
    wishPlaceholder: 'Gửi lời chúc đến cô dâu chú rể...',
    wishPresetOpen: 'Câu chúc có sẵn',
    wishPresetList:
      'Chúc hai bạn trăm năm hạnh phúc, luôn bên nhau thật lâu.\nChúc cô dâu chú rể sớm có tổ ấm bình an và đủ đầy.\nChúc mừng ngày trọng đại. Mong hai bạn luôn cười thật tươi.\nChúc hai bạn sức khỏe, bình an và hạnh phúc mãi mãi.\nCảm ơn lời mời. Chúc ngày cưới thật trọn vẹn và đáng nhớ.\nChúc hai bạn luôn đồng lòng, cùng đi hết những ngày đẹp nhất.',
    submitResponse: 'Gửi phản hồi',
    submitErrorTitle: 'Chưa gửi được',
    submitSuccessTitle: 'Cảm ơn bạn!',
    submitSuccessDesc: 'Phản hồi đã được ghi nhận.',
    wishesTitle: 'Lời chúc',
    noWishes: 'Quý khách là niềm vinh hạnh của gia đình hai bên và ngày cưới {couple} — sự hiện diện của bạn là món quà quý giá nhất.',
    noWishesPersonal: '{guest} là khách quý đối với gia đình hai bên và ngày cưới {couple} — sự có mặt của {guest} là niềm vinh hạnh lớn lao.',
    thankYouTitle: 'Trân trọng cảm ơn',
    defaultThankYou:
      '{couple} xin chân thành cảm ơn quý gia đình, người thân, bạn bè và toàn thể quý khách đã dành thời gian quý báu đến chung vui trong ngày trọng đại của chúng tôi.\n\nSự hiện diện, lời chúc phúc và tình cảm của mọi người là món quà vô cùng ý nghĩa, giúp ngày cưới của chúng tôi trở nên trọn vẹn và đáng nhớ hơn.\n\nKính chúc quý khách thật nhiều sức khỏe, bình an và hạnh phúc.',
    closeGallery: 'Đóng · về thiệp',
    coverPhotoAlt: 'Ảnh cặp đôi trên vỏ thiệp',
    contactLabel: 'Liên hệ',
    addToGoogleCalendar: 'Thêm vào Google Calendar',
    downloadCalendarFile: 'Tải file lịch (.ics)',
    shareZalo: 'Chia sẻ Zalo',
    calendarEventTitle: 'Tiệc cưới {groom} & {bride}',
    calendarEventDescription: 'Trân trọng kính mời bạn đến dự lễ thành hôn của {couple}.',
    reminderTitle: 'Nhắc lịch đám cưới',
    reminderHint: 'Nhập email và số ngày trước ngày cưới — hệ thống sẽ gửi mail nhắc kèm nút xem lại thiệp.',
    reminderEmailLabel: 'Email nhận nhắc',
    reminderEmailPlaceholder: 'email@example.com',
    reminderDaysLabel: 'Nhắc trước bao nhiêu ngày?',
    reminderDaysPlaceholder: 'Ví dụ: 3',
    reminderDaysHint: 'Từ 1 đến 90 ngày trước ngày cưới.',
    reminderSubmit: 'Đăng ký nhắc lịch',
    reminderSuccessTitle: 'Đã đăng ký nhắc lịch',
    reminderSuccessDesc: 'Chúng tôi sẽ gửi email nhắc trước {days} ngày kèm link mở thiệp cưới.',
    reminderErrorTitle: 'Chưa đăng ký được',
    reminderErrorInvalidEmail: 'Vui lòng nhập email hợp lệ.',
    reminderErrorInvalidDays: 'Số ngày nhắc phải từ 1 đến 90.',
    reminderErrorNoDate: 'Thiệp chưa có ngày cưới để đặt nhắc lịch.',
    reminderErrorPassed: 'Ngày cưới đã qua, không thể đăng ký nhắc lịch.',
    reminderErrorDaysTooLarge: 'Số ngày nhắc phải nhỏ hơn số ngày còn lại đến ngày cưới.',
    reminderErrorGeneric: 'Không thể đăng ký nhắc lịch. Vui lòng thử lại.',
  },
  createExamPage: {
    error: 'Lỗi',
    cancel: 'Hủy',
    close: 'Đóng',
    delete: 'Xóa',
    open: 'Mở',
    copied: 'Đã copy',
    copyLink: 'Copy link',
    missingInput: 'Thiếu dữ liệu',
    missingInputSchoolAi: 'Vui lòng nhập tên trường dài hơn trước khi tìm AI.',
    schoolAiFailed: 'Không thể tìm và chuẩn hóa trường bằng AI.',
    schoolAiNormalized: 'Đã chuẩn hóa bằng AI',
    schoolAiNormalizedDesc: 'Đã lưu vào DB. Giáo viên chọn trường trong danh sách bên dưới.',
    missingSchool: 'Thiếu trường',
    selectSchoolBeforeClass: 'Vui lòng chọn trường trước khi tạo lớp.',
    missingClassName: 'Thiếu tên lớp',
    enterClassName: 'Vui lòng nhập tên lớp.',
    createClassFailed: 'Không thể tạo lớp.',
    classCreated: 'Đã tạo lớp',
    classCreatedDesc: 'Lớp mới đã sẵn sàng để gắn vào bài thi.',
    selectSchoolBeforeExam: 'Vui lòng chọn trường trước khi tạo bài thi.',
    missingClass: 'Thiếu lớp',
    selectClassBeforeExam: 'Vui lòng chọn lớp trước khi tạo bài thi.',
    invalidQuestionCount: 'Thiếu số lượng câu',
    setQuestionCountHint: 'Hãy nhập số câu cho ít nhất 1 mức độ.',
    noQuizSelected: 'Chưa chọn câu hỏi',
    selectQuizMatchCounts: 'Hãy chọn câu trắc nghiệm theo chỉ tiêu đã cài đặt.',
    notEnoughQuizByDifficulty: 'Chưa đủ số câu theo mức độ',
    selectEnoughQuizByDifficulty: 'Giáo viên cần chọn đủ câu Dễ/Trung bình/Khó theo cài đặt.',
    totalMustBe100: 'Tổng điểm toàn bài phải bằng 100',
    totalMustBe100Desc:
      'Hiện tổng điểm là {total}. Chỉnh điểm từng câu trắc nghiệm và điểm tối đa từng câu tự luận (nếu có) sao cho cộng lại đúng 100 điểm.',
    examCreateSuccess: 'Tạo thành công!',
    examCreateSuccessDesc: 'Đã tạo bài thi. Chia sẻ link hoặc QR cho học sinh.',
    linkCopiedDesc: 'Link đã được sao chép.',
    deleteExamConfirm: 'Xóa bài thi này? Hành động không thể hoàn tác.',
    examDeleted: 'Đã xóa',
    examDeletedDesc: 'Đã xóa bài thi.',
    loadExamFailed: 'Không tải được đề thi.',
    pdfExported: 'Đã xuất PDF',
    wordExported: 'Đã xuất Word',
    pageTitle: 'Tạo bài thi trực tuyến',
    pageSubtitle:
      '15 phút, 1 tiết, học kỳ, tốt nghiệp. Chọn môn, lớp, bài. QR + link cho học sinh.',
    examFormCardDescription:
      'Chọn môn/lớp và cách lấy câu hỏi: ngẫu nhiên hoặc giáo viên tự chọn từ danh sách bài tập trong giáo trình.',
    examCreatedBadge: 'Bài thi đã tạo',
    questions: 'câu',
    minutes: 'phút',
    minAbbr: 'phút',
    points: 'điểm',
    examLink: 'Link làm bài',
    copyLinkTitle: 'Copy link',
    examCode: 'Mã bài thi',
    classLabel: 'Lớp',
    schoolLabel: 'Trường',
    gradeLevelLabel: 'Lớp',
    reviewSlides: 'Chữa bài (slide)',
    presetExamsTitle: 'Đề dựng sẵn',
    presetExamsHint: 'Cùng môn, lớp, bài học và thời lượng. Chọn một đề có sẵn, hoặc ghép từng câu bên dưới.',
    presetExamsEmpty: 'Chưa có đề dựng sẵn khớp các mục này. Ghép câu bên dưới để tạo đề mới — đề đó sẽ hiện cho giáo viên khác.',
    presetExamsLoading: 'Đang tìm đề dựng sẵn...',
    presetUseThis: 'Dùng đề này',
    presetReviewExam: 'Chữa đề',
    presetQuestionMeta: 'Câu {n} · {points} điểm · {minutes} phút',
    createQuizButton: 'Tạo câu trắc nghiệm',
    createEssayButton: 'Tạo bài tự luận',
    createQuestionCount: 'Số câu',
    createQuestionLesson: 'Gắn vào bài',
    createQuestionAddType: 'Thêm loại',
    createQuestionRemoveType: 'Xóa loại',
    createQuestionSubmit: 'Tạo câu',
    createQuestionCharge: 'Sẽ trừ {credits} credit nếu tạo thành công',
    createQuestionChargeMixed: '{free} câu còn miễn phí. Sẽ trừ {credits} credit cho câu vượt suất, nếu tạo thành công',
    createQuestionRunning: 'Đang tạo câu theo bài...',
    createQuestionDone: 'Đã tạo {n} câu',
    createReportTitle: 'Kết quả tạo câu',
    createReportCreated: 'Tạo thành công {created}/{requested} câu',
    createReportFailed: 'Không tạo được {n} câu',
    createReportCredits: 'Đã trừ {credits} credit',
    createReportFree: 'Nằm trong suất miễn phí, không trừ credit',
    createReportMixed: '{free} câu miễn phí. Đã trừ {credits} credit',
    createReportPlace: 'Nơi tạo: tạo khi làm đề',
    createReportClose: 'Đóng',
    createdInExam: 'Tạo khi làm đề',
    createdInWorksheet: 'Tạo trong phiếu',
    exportPdf: 'Xuất PDF',
    exportWord: 'Xuất Word',
    createAnotherExam: 'Tạo bài thi khác',
    cardExamInfo: 'Thông tin bài thi',
    cardExamInfoDesc:
      'Chọn lớp, loại bài thi, số câu và thời gian. Chọn giáo trình để lấy câu hỏi. Bấm tạo để có link và QR.',
    titleOptional: 'Tiêu đề (tùy chọn)',
    titlePlaceholder: 'Bài thi Toán 15 phút',
    subject: 'Môn học',
    targetSchoolAndClass: 'Lớp áp dụng',
    examFormRememberHint:
      'Trường lấy từ lớp đã chọn. Trình duyệt ghi nhớ lớp, môn, khối, loại đề và tiêu đề.',
    school: 'Trường',
    schoolPlaceholder: 'Gõ tên trường',
    search: 'Tìm kiếm',
    searchingSchools: 'Đang tìm trường...',
    schoolMinChars: 'Nhập ít nhất 3 ký tự để tìm trường.',
    selectedPrefix: 'Đang chọn',
    class: 'Lớp',
    loadingClasses: 'Đang tải lớp...',
    noClassClickNew: 'Chưa có lớp. Tạo lớp trước.',
    selectSchoolBeforeNewClass: 'Vui lòng chọn trường trước khi tạo lớp mới.',
    createNew: 'Tạo mới',
    studentFacingBlockTitle: 'Thông tin học sinh thấy (lớp đã chọn)',
    studentFacingBlockHint:
      'Dùng khi HS tham gia lớp / xem danh sách lớp. Lưu để cập nhật lớp; có thể lưu làm mặc định cho lớp sau.',
    subjectForStudents: 'Môn (hiển thị HS)',
    subjectForStudentsPh: 'VD: Toán',
    teacherForStudents: 'Tên GV (hiển thị HS)',
    teacherForStudentsPh: 'VD: Cô Duyên',
    saveAsDefaultsNextClasses: 'Lưu làm mặc định cho lớp sau',
    saved: 'Đã lưu',
    classDisplayUpdated: 'Đã cập nhật thông tin hiển thị lớp.',
    saving: 'Đang lưu…',
    saveClassFacing: 'Lưu thông tin lớp',
    examType: 'Loại bài thi',
    examType15: '15 phút',
    examType45: '1 tiết (45 phút)',
    examType90: 'Học kỳ (90 phút)',
    examType120: 'Tốt nghiệp (120 phút)',
    part1Quiz: 'Phần 1: Trắc nghiệm',
    colDifficulty: 'Mức độ',
    colCount: 'Số câu',
    colMinPerQ: 'Phút/câu',
    colPtsPerQ: 'Điểm/câu',
    colSumMin: 'Tổng phút',
    easyQuestions: 'Câu dễ',
    mediumQuestions: 'Câu trung bình',
    hardQuestions: 'Câu khó',
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
    quizPartTotal: 'Tổng phần trắc nghiệm',
    quizRemainForEssay:
      'Trong thang 100 điểm: sau phần TN còn tối đa {n} điểm để phân cho tự luận.',
    quizTnOptionalEssayHint:
      'Cả bài tối đa 100 điểm (TN + TL). Phần 2 bên dưới có thể chọn câu tự luận và chia điểm. Hiện tổng điểm TN: {quizTotal} — còn tối đa {remainForEssay} điểm có thể gán cho TL. Nếu không dùng TL, chỉnh điểm TN sao cho tổng đúng 100.',
    quizOver100:
      'Cảnh báo: điểm trắc nghiệm ({n}) đã vượt 100 — hãy giảm điểm/câu hoặc số câu.',
    selectCurricula: 'Chọn giáo trình theo môn và lớp đã chọn',
    loading: 'Đang tải...',
    noCurriculaForSubject: 'Chưa có giáo trình cho môn/lớp này. ',
    createCurriculum: 'Tạo giáo trình',
    first: ' trước.',
    selectCurriculaForQuizList: 'Hãy chọn giáo trình trước để tải danh sách câu trắc nghiệm.',
    loadingQuestionList: 'Đang tải danh sách câu...',
    remainingEasy: 'Còn lại Dễ',
    remainingMedium: 'Còn lại Trung bình',
    remainingHard: 'Còn lại Khó',
    searchQuizPlaceholder: 'Tìm câu trắc nghiệm...',
    badgeQuiz: 'Trắc nghiệm',
    verified: 'Đã verify',
    unverified: 'Chưa verify',
    lessonTag: 'Thuộc bài',
    selectedBadge: 'Đã chọn',
    quickView: 'Xem nhanh',
    noQuizInCurricula: 'Không có câu trắc nghiệm trong giáo trình đã chọn.',
    selectedQuiz: 'Đã chọn trắc nghiệm',
    selectedQuizCount: '{selected}/{total} câu',
    part2Essay: 'Phần 2: Tự luận',
    essayIntroNoRandom:
      'Tự luận không có chế độ ngẫu nhiên. Chọn bài tự luận từ giáo trình đã chọn, rồi điền thời gian từng bài.',
    essayIntro100scale:
      'Tổng điểm TN + TL phải đúng 100. Điểm tối đa mỗi bài tự luận không vượt quá phần còn lại (100 trừ điểm TN và trừ điểm các bài TL khác).',
    hideEssayPicker: 'Ẩn chọn bài tự luận',
    showEssayPicker: 'Chọn bài tự luận',
    selectCurriculaBeforeEssay: 'Hãy chọn giáo trình ở trên trước khi chọn tự luận.',
    essayQuestionList: 'Danh sách bài tự luận',
    searchEssayPlaceholder: 'Tìm câu tự luận...',
    badgeEssay: 'Tự luận',
    selectedEssayListTitle:
      'Danh sách tự luận đã chọn (chọn ở trên sẽ tự nhảy xuống đây)',
    timeMinutes: 'Thời gian (phút)',
    maxPoints: 'Điểm tối đa',
    essayMaxAllowedLine: 'Có thể cho tối đa {max} điểm (đã trừ TN và các bài TL khác).',
    noEssaySelectedYet: 'Chưa chọn bài tự luận.',
    noEssayInPicker: 'Không có bài tự luận trong giáo trình đã chọn.',
    summaryBeforeCreate: 'Tóm tắt trước khi tạo đề',
    quizSection: 'Phần trắc nghiệm',
    summaryQuizLine: '{label}: {count} câu x {min} phút = {sum} phút',
    quizSubtotalLabel: 'Tổng trắc nghiệm',
    essaySection: 'Phần tự luận',
    noEssaySelectedSummary: 'Chưa chọn bài tự luận.',
    essayTotalLabel: 'Tổng tự luận',
    targetLabel: 'Mục tiêu',
    pointsFullExam: 'điểm toàn đề',
    allocated: 'Đã phân',
    ptsShort: 'Còn thiếu {n} điểm',
    ptsOver: 'Thừa {n} điểm',
    equals100: 'Đủ 100 điểm',
    selectionFullLock: 'Đã đủ điểm và thời lượng',
    totalDurationNeeded: 'Tổng thời gian cần làm bài',
    totalPointsExam: 'Tổng điểm đề',
    selectedExamType: 'Loại bài thi đã chọn',
    officialExamDuration: 'Thời gian đề chuẩn',
    durationWarning:
      'Cảnh báo: Tổng thời gian dự tính ({total} phút) đang lớn hơn thời gian loại bài thi đã chọn ({limit} phút). Đề vẫn được tạo, nhưng học sinh chỉ làm trong {limit} phút.',
    creating: 'Đang tạo...',
    need100ToCreate: 'Chưa tạo được: tổng điểm toàn bài phải = 100 (TN + TL nếu có)',
    createExam: 'Tạo bài thi',
    createAnyway: 'Vẫn tạo bài thi',
    createdExamsList: 'Danh sách bài thi đã tạo',
    openCreatedExamsListButton: 'Mở danh sách bài thi đã tạo',
    createdExamsHint: 'Giáo viên có thể mở link hoặc xóa bài thi đã tạo.',
    loadingExamList: 'Đang tải danh sách...',
    noExamsYet: 'Chưa có bài thi nào.',
    examTitle: 'Bài thi',
    review: 'Chữa bài',
    scanQrTitle: 'Quét mã QR làm bài',
    qrFailedUseLink: 'Không tạo được QR. Dùng link bên dưới.',
    openOnThisDevice: 'Mở trên máy này',
    teacherOpenExam: 'Giáo viên mở đề',
    teacherPaperStart: 'Bắt đầu làm',
    teacherPaperTimeUp: 'Hết giờ',
    teacherPaperLoading: 'Đang tải đề...',
    teacherPaperForbidden: 'Chỉ giáo viên tạo đề hoặc mở đề này mới xem được.',
    teacherPaperLoadFailed: 'Không tải được đề.',
    teacherPaperEmpty: 'Đề chưa có câu hỏi.',
    teacherPaperQuestion: 'Câu',
    teacherPaperHint: 'Gợi ý',
    teacherPaperHintClose: 'Đóng gợi ý',
    teacherPaperThinking: 'Hướng tư duy',
    teacherPaperThinkingLoading: 'Đang mở hướng tư duy...',
    teacherPaperThinkingEmpty: 'Câu này chưa có hướng tư duy.',
    teacherPaperThinkingFailed: 'Không mở được hướng tư duy.',
    createNewClass: 'Tạo lớp mới',
    selectSchoolAboveForClass: 'Vui lòng chọn trường ở trên trước khi tạo lớp mới.',
    newClassNamePlaceholder: 'Nhập tên lớp mới (VD: 12A6)',
    createClass: 'Tạo lớp mới',
    quickViewTitle: 'Xem nhanh đề và lời giải',
    quickViewEdit: 'Sửa',
    quickViewSave: 'Lưu',
    quickViewConfirm: 'Xác nhận đúng',
    quickViewConfirmed: 'Đã xác nhận',
    quickViewDisagree: 'Không đồng ý',
    quickViewUsingEdit: 'Đang dùng bản sửa',
    quickViewUsingOriginal: 'Đang dùng bản gốc',
    quickViewOriginalCompare: 'Bản gốc để đối chiếu',
    quickViewEditCompare: 'Bản sửa để đối chiếu',
    quickViewCounts: '{agree}/{need} đúng liên tiếp · {reject}/{need} sai liên tiếp · Sửa {edits} lần',
    quickViewRule: '7 lần đúng liên tiếp thì thay bản gốc bằng bản sửa. 7 lần sai liên tiếp thì giữ bản gốc và bỏ bản sửa.',
    quickViewEditShort: 'Nội dung câu quá ngắn.',
    quickViewEditBad: 'Chưa đọc được câu vừa sửa. Giữ đầu câu và phần lời giải.',
    examVerifyThenCreate: 'Đang duyệt câu chưa duyệt...',
    problem: 'Đề bài',
    noProblem: 'Không có nội dung đề bài.',
    solution: 'Lời giải',
    noSolution: 'Chưa có lời giải.',
    levelRecognition: 'Nhận biết',
    levelComprehension: 'Thông hiểu',
    levelLowApplication: 'Vận dụng thấp',
    levelHighApplication: 'Vận dụng cao',
    levelPractical: 'Thực tế',
    sourceTextbook: 'SGK',
    sourceAi: 'AI tạo',
    sourceEdited: 'Chỉnh sửa',
    sourceOther: 'Nguồn khác',
    defaultExamTitle: 'Bài thi',
    quizRemainMinutesForEssay:
      'Trong thời lượng {limit} phút: sau phần TN còn tối đa {n} phút để phân cho tự luận.',
    quizMinutesOverDuration:
      'Cảnh báo: thời gian trắc nghiệm ({n} phút) đã vượt thời lượng đề ({limit} phút) — hãy giảm phút/câu hoặc số câu.',
    essayIntroDuration:
      'Tổng thời gian TN + TL phải đúng thời lượng loại bài thi đã chọn ({limit} phút). Thời gian tối đa mỗi bài tự luận không vượt quá phần còn lại (thời lượng đề trừ phút TN và trừ phút các bài TL khác).',
    essayMaxMinutesLine: 'Có thể cho tối đa {max} phút (đã trừ TN và các bài TL khác).',
    quizMaxMinutesLine: 'Có thể cho tối đa {max} phút (đã trừ các câu khác).',
    quizMaxPointsLine: 'Có thể cho tối đa {max} điểm (đã trừ các câu khác).',
    minutesShort: 'Còn thiếu {n} phút',
    minutesOver: 'Thừa {n} phút',
    equalsDuration: 'Đủ {limit} phút',
    needDurationToCreate: 'Chưa tạo được: tổng thời gian toàn bài phải = {limit} phút (TN + TL nếu có)',
    totalMustMatchDuration: 'Tổng thời gian chưa khớp thời lượng đề',
    totalMustMatchDurationDesc:
      'Hiện tổng thời gian là {total} phút. Chỉnh phút từng câu trắc nghiệm và từng câu tự luận sao cho cộng lại đúng {limit} phút.',
    homeworkPageTitle: 'Tạo bài tập về nhà',
    homeworkPageSubtitle:
      'Cùng cách làm với bài thi. Có chấm điểm. Điểm bài tập không tính vào điểm tổng kết.',
    defaultHomeworkTitle: 'Bài tập về nhà',
    homeworkCreatedBadge: 'Đã tạo bài tập về nhà',
    createHomework: 'Tạo bài tập về nhà',
    createAnotherHomework: 'Tạo bài tập về nhà khác',
    createdHomeworkListTitle: 'Bài tập về nhà đã tạo',
    createdHomeworkHint: 'Mở link hoặc QR để học sinh làm bài; gán sang lớp khác giống bài thi.',
    openCreatedHomeworkListButton: 'Xem danh sách bài tập về nhà',
    homeworkCreateSuccess: 'Đã tạo bài tập về nhà',
    homeworkCreateSuccessDesc: 'Chia sẻ link hoặc mã QR cho học sinh.',
    homeworkEssayNo100Note:
      'Chọn câu tự luận nếu cần. Chấm điểm giống bài thi. Điểm không tính vào điểm tổng kết.',
    homeworkCardInfo: 'Thông tin bài tập về nhà',
    homeworkFormCardDescription:
      'Chọn môn, lớp và câu hỏi từ giáo trình. Chấm điểm và thời gian giống bài thi. Điểm không tính vào điểm tổng kết.',
    homeworkTitlePlaceholder: 'Bài tập Toán — ôn tập',
    homeworkQuizPartFooterHint:
      'Nhập số câu từng mức độ, rồi chọn đúng số câu trong danh sách bên dưới. Chỉnh phút và điểm giống bài thi.',
    noHomeworkSessionsYet: 'Chưa có bài tập về nhà nào.',
    homeworkCreatedResultLine: '{count} câu hỏi',
    homeworkSummaryMc: 'Trắc nghiệm: {count} câu',
    homeworkSummaryEssay: 'Tự luận: {count} câu',
    homeworkDeleteConfirm: 'Xóa bài tập về nhà này? Hành động này không thể hoàn tác.',
    homeworkDeleted: 'Đã xóa',
    homeworkDeletedDesc: 'Đã xóa bài tập về nhà.',
  },
  adminWorksheetVerify: {
    pageTitle: 'Báo cáo verify phiếu bài tập',
    pageDescription:
      'Trang này chủ yếu để đọc lại báo cáo các lượt verify tự động (cron): số phiếu trong hàng đợi, đã xử lý, số lần đóng verified và sửa nội dung. Bấm một dòng để xem chi tiết từng phiếu. Khi cần, có thể bấm "Bắt đầu quét mới" để chạy thủ công từng lô trên máy chủ.',
    reportScopeNote:
      'Mỗi lần verify ngầm sau khi tạo/sửa phiếu (Tạo giáo trình) cũng được ghi vào danh sách này khi máy chủ được cấu hình đầy đủ cho verify nền. Trước đây chỉ có quét lô/cron mới tạo dòng — nếu bạn đã verify nhưng không thấy báo cáo, hãy kiểm tra biến môi trường máy chủ và chạy verify lại một lần.',
    newScan: 'Bắt đầu quét mới',
    nextBatch: 'Xử lý lô tiếp theo',
    refresh: 'Làm mới',
    noReports: 'Chưa có báo cáo.',
    worksheetsPlanned: 'Phiếu trong hàng đợi',
    worksheetsProcessed: 'Phiếu đã xử lý',
    qsMarked: 'Lần đóng verified',
    qsPatched: 'Lần sửa nội dung',
    qsSkipped: 'Câu bỏ qua (thiếu dữ liệu)',
    status: 'Trạng thái',
    details: 'Chi tiết',
    batchSize: 'Phiếu mỗi bước',
    running: 'Đang chạy',
    completed: 'Hoàn tất',
    failed: 'Thất bại',
    cancelled: 'Đã hủy',
    openRow: 'Xem chi tiết phiếu',
    nonePending: 'Không có phiếu nào cần verify.',
    cronDoc: 'Tự động: GET server cron với Authorization: Bearer server secret',
    toastStarted: 'Đã tạo báo cáo',
    toastStepOk: 'Đã xử lý một lô',
    toastDone: 'Đã hoàn tất lượt quét',
    toastErr: 'Lỗi',
    worksheetId: 'ID phiếu',
    errors: 'Lỗi',
    durationMs: 'Thời gian (ms)',
    stopPoll: 'Dừng sau bước hiện tại',
    reportUpdatedAt: 'Cập nhật báo cáo',
  },
}
const DICTIONARIES: Partial<Record<WebLocale, Dictionary>> = { vi: VI_DICTIONARY }

/**
 * Only Vietnamese ships in the browser bundle (~1/5 of all copy). The server keeps every
 * locale; browsers on another locale load `/i18n-dict/<locale>` (blocking, cached) before
 * hydration, which fills `window.__NANOAI_DICTS__`.
 */
if (typeof window === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Object.assign(DICTIONARIES, require('@/lib/i18n/dictionary-extra-locales').EXTRA_LOCALE_DICTIONARIES)
}

declare global {
  interface Window {
    __NANOAI_DICTS__?: Partial<Record<WebLocale, Dictionary>>
  }
}

export function getDictionary(locale: WebLocale | null | undefined): Dictionary {
  if (!locale) return VI_DICTIONARY
  const hit = DICTIONARIES[locale]
  if (hit) return hit
  if (typeof window !== 'undefined') {
    const loaded = window.__NANOAI_DICTS__?.[locale] || loadClientDictionarySync(locale)
    if (loaded) {
      DICTIONARIES[locale] = loaded
      return loaded
    }
  }
  return DICTIONARIES[DEFAULT_WEB_LOCALE] || VI_DICTIONARY
}

/** Safety net when a page renders a locale the root layout did not preload (copy must never fall back). */
function loadClientDictionarySync(locale: WebLocale): Dictionary | undefined {
  try {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', `/api/i18n-dict/${locale}`, false)
    xhr.send()
    if (xhr.status !== 200) return undefined
    new Function(xhr.responseText)()
    return window.__NANOAI_DICTS__?.[locale]
  } catch {
    return undefined
  }
}

export function hasDictionaryLoaded(locale: WebLocale): boolean {
  return Boolean(DICTIONARIES[locale] || (typeof window !== 'undefined' && window.__NANOAI_DICTS__?.[locale]))
}
