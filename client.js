/**
 * CxTS Hub / 创想通算工作台 — Client half (H2c).
 *
 * Registers two surfaces:
 * - `plugins.bundle.config` (keyed by the bundle package name): the Hub
 *   settings page on Plugins → CxTS Hub. The Account card offers a single
 *   sign-in method — **account name + API Key** — through the Host's
 *   authenticated `login/key` command (`/api/cxts-hub/...`). It does not
 *   render any authorization-code UI or password form: the old code-based
 *   sign-in was removed in H2c and password sign-in is no longer offered by
 *   this bundle (the backend may still expose legacy endpoints, but the
 *   Client only drives `login/key`).
 * - `plugins.detail.section`: a short H2c status section on the bundle's
 *   detail page.
 *
 * Security boundary: this module never receives a token. The Host keeps the
 * scoped token in the DSH credential store and returns only state projections;
 * the account name / API key are typed into this page, sent once to the
 * owner-only Host command, and immediately dropped from component state.
 * Therefore there is nothing credential-shaped to persist in the browser here,
 * and this file does not use browser-side persistent storage (only the
 * whitelisted draft and console-tab keys use the guarded store).
 *
 * Hub Studio (2026-12-10, [L-137]) replaces the video placeholder with a real
 * panel: the model list and capabilities come from the Host `video-models`
 * command (the catalog `video_models` block), the form adapts to the selected
 * model (resolutions exactly as catalogued, duration range, aspect ratios,
 * media URLs, draft only where supported), `video-quote` renders the price
 * estimate, `video-generate` submits and the panel polls `video-task` (with
 * backoff) while it is open, `video-cancel` cancels where supported and
 * `video-final` turns a seedance2.5 draft task into a final 1080p render.
 * DSH cannot embed an mp4 player, so a finished task exposes its `video_url`
 * with open/copy actions only. Operations (Ops) stays a placeholder.
 *
 * L-149 (2026-12-13, Playground parity): the video form gains a metadata-driven
 * 文生视频 / 图生视频 switch (only when the model bills image input), the media
 * type dropdown is localized (首帧 / 尾帧 / 参考图 / 参考视频) and restricted to
 * the model's catalogued types, image-to-video may submit without a prompt, and
 * image sizes show the backend pixel tier (`1k` / `2k`) verbatim. Prices are
 * **never** computed here: the page prints the server's quote numbers as-is.
 */
window.__ModuleLoader__.load({
  id: '@cxts/dsh-hub',
  factory(require) {
    const React = require('react')
    const { createElement: h, useState, useEffect, useRef } = React

    const NS = 'cxts-hub'
    const PACKAGE_NAME = '@cxts/dsh-hub'
const PLUGIN_VERSION = '1.1.10'
const ENGINES_DSH = '>=0.3.0-rc.2'
const VERIFIED_DSH = '0.4.0-rc.2'
    // Automatic sign-in is only initiated on the CXTS team portal. The browser
    // reads the portal username, while the API key stays in the Host credential
    // store and is never sent to the browser or read from browser storage.
    const AUTO_LOGIN_HOST = 'cxts.zdniu.com'
    const PORTAL_IDENTITY_URL = '/admin-api/api/v1/auth/me'
    const AUTO_LOGIN_POLL_MS = 15000
    const AUTO_LOGIN_RETRY_MAX_MS = 120000
    const HUB_SYMBOL_VIEWBOX = '50 50 600 300'
    const HOST_COMMAND_BASE = './api/cxts-hub/'
    const DEFAULT_CATALOG_URL = 'https://www.cxts.top/api/dsh/catalog'
    const DEFAULT_PROVIDER = 'cxts'
    const STYLE_ID = 'cxts-hub-styles'
    const win = typeof window === 'undefined' ? undefined : window

    const zh = {
      "hubTitle": "创想通算工作台",
      "hubSubtitle": "模型同步、账号与创作工作台。",
      "accountSection": "账号",
      "accountBadgeLoading": "读取中",
      "accountBadgeSignedOut": "未登录",
      "accountBadgeSignedIn": "已登录",
      "accountBadgeExpired": "登录已过期",
      "accountBadgeDisabled": "账号功能已关闭",
      "accountBadgeUnavailable": "账号不可用",
      "accountBadgeError": "状态异常",
      "accountHintLoading": "正在读取账号信息…",
      "accountHintSignedOut": "使用账号名称和 API Key 登录，即可同步模型并使用生成功能。",
      "accountHintSignedIn": "已登录，登录信息仅保存在本机。",
      "accountHintExpired": "登录已过期，请重新登录。",
      "accountHintDisabled": "账号功能已关闭。",
      "accountHintUnavailable": "当前环境不支持账号登录。",
      "accountHintError": "账号信息读取失败，请稍后重试。",
      "accountScopesPlanned": "可用权限",
      "loginMethodKey": "API Key",
      "loginMethodUnknown": "—",
      "loginMethodsHint": "使用账号名称（用户名或邮箱）和 API Key 登录。",
      "loginKeyLabel": "API Key",
      "loginKeyPlaceholder": "粘贴 API Key",
      "loginKeyHint": "在创想通算控制台创建 API Key。",
      "loginIdentifierLabel": "账号名称",
      "loginIdentifierPlaceholder": "用户名或邮箱",
      "loginAction": "登录",
      "loginBusy": "登录中…",
      "loginSecurityNote": "登录信息只保存在本机，不会写入浏览器存储。",
      "signedUser": "用户",
      "signedUserUnavailable": "已登录",
      "signedRole": "角色",
      "signedScope": "权限",
      "signedDevice": "设备",
      "signedMethod": "登录方式",
      "signedTokenExpiresAt": "登录有效期至",
      "signedRefreshExpiresAt": "续期有效期至",
      "signedSince": "登录时间",
      "refreshStatus": "刷新状态",
      "refreshingStatus": "正在刷新…",
      "logout": "退出登录",
      "loggingOut": "正在退出…",
      "relogin": "重新登录",
      "roleRoot": "超级管理员",
      "roleAdmin": "管理员",
      "roleUser": "普通用户",
      "roleUnknown": "未知角色",
      "noticeTokenExpired": "登录已过期，请重新登录。",
      "noticeTokenRevoked": "登录已失效，请重新登录。",
      "noticeApiBaseChanged": "服务地址已变更，请重新登录。",
      "noticeProfileUnavailable": "暂时无法读取用户信息。",
      "noticeRefreshFailed": "刷新登录状态失败，请稍后重试。",
      "noticeLogoutWarning": "已退出登录，远端撤销未确认。",
      "noticeAutoLoginFallback": "自动登录未成功，已切换为手动登录。请检查本机 CXTS_API_KEY 或手动输入账号信息，也可点击“重试自动登录”。",
      "noticeAutoLoginSuppressed": "未自动登录：自动登录当前已暂停。请手动登录，或点击“重试自动登录”。",
      "noticeAutoLoginNoKey": "未检测到本机 CXTS_API_KEY，已回退手动登录。可在模型设置保存密钥，或手动输入账号信息。",
      "retryAutoLogin": "重试自动登录",
      "noticeAccountDisabled": "账号功能已关闭。",
      "noticeCredentialsUnavailable": "本机登录信息不可用。",
      "noticeApiBaseInvalid": "服务地址配置有误。",
      "apiBaseLabel": "创想通算服务地址",
      "requestedScopesLabel": "申请权限",
      "errorGeneric": "操作失败，请稍后重试。",
      "errorHostNetwork": "页面连接异常，请刷新后重试。",
      "errorHostUnavailable": "当前环境不支持此操作，请在桌面端或网页端使用。",
      "errorHostUnauthorized": "页面登录状态已失效，请刷新后重试。",
      "errorInvalidResponse": "服务返回异常，请稍后重试。",
      "errorInternal": "操作失败，请稍后重试。",
      "errorInvalidApiKey": "API Key 无效，请检查后重试。",
      "errorApiKeyExpired": "API Key 已过期或已停用，请重新创建。",
      "errorInvalidCredentials": "账号名称或 API Key 不正确，请检查后重试。",
      "errorAccountDisabled": "该账号已被停用，请联系管理员。",
      "errorAccountMerged": "该账号已合并，请使用合并后的账号登录。",
      "errorAccountAccessDenied": "该账号暂不能使用此插件。",
      "errorPermission": "当前账号没有所需权限。",
      "errorAdminScope": "当前账号不能申请管理员权限。",
      "errorRateLimited": "操作过于频繁，请稍后再试。",
      "errorNetwork": "无法连接创想通算服务，请检查网络后重试。",
      "errorTimeout": "服务响应超时，请稍后重试。",
      "errorApiBase": "服务地址配置有误，请检查设置。",
      "errorApiBaseMissing": "服务暂不可用，请检查网络或联系管理员。",
      "errorCredentials": "本机登录信息不可用，请重新登录。",
      "errorMissingApiKey": "请输入 API Key。",
      "errorMissingIdentifier": "请输入账号名称。",
      "errorBackend": "服务暂时不可用，请稍后重试。",
      "catalogSection": "模型目录同步",
      "catalogEnabled": "已开启",
      "catalogDisabled": "已关闭",
      "catalogUrl": "目录地址（默认）",
      "catalogProvider": "Provider",
      "catalogInterval": "同步时机",
      "catalogIntervalValue": "每 6 小时 + 新建会话时",
      "catalogSwitch": "自动同步模型目录",
      "catalogSwitchHint": "保持模型与平台一致；关闭后可随时重新开启。",
      "catalogSafety": "自动同步失败时会保留现有模型。",
      "catalogReadOnly": "同步设置沿用现有配置。",
      "catalogVideo": "视频与图片模型不会加入聊天模型列表。",
      "advancedFeaturesTitle": "输入框增强",
      "featureModelDiscountTitle": "模型列表显示折扣",
      "featureModelDiscountHint": "在模型列表右侧显示平台折扣。",
      "featureComposerAccountTitle": "输入栏显示账号与余额",
      "featureComposerAccountHint": "显示账号、余额与用量浮层，仅在选择创想通算模型时出现。",
      "composerBalanceRecharge": "充值余额",
      "composerBalanceGift": "赠送余额",
      "modelDiscountBadge": "{discount}折",
      "studioSection": "生成工作台（Hub Studio）",
      "studioBadgeLoading": "读取中",
      "studioTabVideo": "视频",
      "studioTabImage": "图片",
      "studioHintLoading": "正在读取模型…",
      "studioHintReady": "选择模型、填写参数并生成。",
      "studioHintSignIn": "登录后使用生成功能。",
      "studioHintScope": "当前账号没有生成权限。",
      "studioHintUnavailable": "账号模块不可用，生成功能暂时不可用。",
      "studioModelLabel": "模型",
      "studioResolutionLabel": "分辨率",
      "studioResolutionHint": "大小写敏感，按该模型支持的档位原样展示。",
      "studioDurationLabel": "时长（秒）",
      "studioDurationRange": "范围 {min}–{max} 秒（按模型支持的整数秒区间）。",
      "studioRatioLabel": "画幅比例",
      "studioRatioAdaptive": "adaptive（按素材自适应）",
      "studioModeLabel": "生成模式",
      "studioModeText": "文生视频",
      "studioModeImage": "图生视频",
      "studioModeHint": "单张参考图作为首帧，多张作为参考图；费用以报价为准。",
      "studioMediaTypeFirstImage": "首帧",
      "studioMediaTypeLastImage": "尾帧",
      "studioMediaTypeReferenceImage": "参考图",
      "studioMediaTypeReferenceVideo": "参考视频",
      "studioImageInputLabel": "参考图片（图生视频）",
      "studioImageInputHint": "支持上传、拖拽/粘贴或图片链接；单张 ≤5MB；张数上限以模型能力为准。",
      "studioVideoRefLabel": "参考图片（最多 {max} 张）",
      "studioVideoReferenceVideoLabel": "参考视频（可选）",
      "studioVideoReferenceVideoHint": "仅支持 http(s) 视频链接。",
      "studioPromptOptional": "图生视频可只填写参考图。",
      "studioImageTierHint": "「1k / 2k」表示清晰度档位。",
      "studioImageSizeLabel": "尺寸",
      "studioImageSizeHint": "尺寸按模型支持的列表展示。",
      "studioImageCountLabel": "张数",
      "studioImageCountHint": "单次生成张数。",
      "studioPromptLabel": "提示词",
      "studioPromptPlaceholder": "描述你想生成的内容…",
      "studioMediaLabel": "素材（可选）",
      "studioMediaHint": "参考视频仅支持 http(s) 链接。",
      "studioMediaEmpty": "未添加素材",
      "studioMediaAdd": "添加素材",
      "studioMediaRemove": "删除",
      "studioMediaUrlPlaceholder": "https://…",
      "studioDraftLabel": "样片",
      "studioDraftHint": "支持时先生成低清样片。",
      "studioWatermarkLabel": "添加水印",
      "studioSeedLabel": "随机种子（可选）",
      "studioSeedPlaceholder": "留空则随机",
      "studioQuoteAction": "估算费用",
      "studioQuoteBusy": "正在估算…",
      "studioQuoteLabel": "费用估算",
      "studioQuoteTier": "计费档位",
      "studioQuoteUnitPrice": "档位单价",
      "studioQuoteUnits": "估算用量",
      "studioQuoteTotal": "预估总额（上界）",
      "studioQuoteImage": "图片输入费用",
      "studioQuoteImageCount": "参考图片数量",
      "studioQuoteInputUnit": "参考图单价",
      "studioQuoteInputTotal": "参考图费用",
      "studioQuoteNoteLabel": "说明",
      "studioGenerateAction": "开始生成",
      "studioGenerateBusy": "提交中…",
      "studioTaskLabel": "生成任务",
      "studioTaskId": "任务 ID",
      "studioTaskModel": "模型",
      "studioTaskSize": "尺寸",
      "studioTaskCount": "张数",
      "studioStatusQueued": "排队中",
      "studioStatusRunning": "生成中",
      "studioStatusSucceeded": "已完成",
      "studioStatusFailed": "失败",
      "studioStatusCancelled": "已取消",
      "studioStatusUnknown": "未知状态",
      "studioProgress": "进度",
      "studioCreatedAt": "提交时间",
      "studioFinishedAt": "完成时间",
      "studioRefreshTask": "刷新任务",
      "studioCancelTask": "取消任务",
      "studioCancelling": "正在取消…",
      "studioCancelUnsupported": "该模型不支持取消任务",
      "studioOpenVideo": "打开视频",
      "studioDownloadVideo": "下载视频",
      "studioOpenImage": "打开图片",
      "studioDownloadImage": "下载图片",
      "studioImageAlt": "生成结果",
      "studioImageAltIndex": "生成结果 {index}",
      "studioImagePreview": "预览",
      "studioImagePreviewLabel": "预览第 {index} 张图像",
      "studioCopyLink": "复制链接",
      "studioCopied": "已复制",
      "studioResultHint": "视频可打开、下载或复制链接。",
      "studioImageResultHint": "图片链接为临时地址，请及时打开或下载。",
      "studioBillingNotice": "在线体验将按用量产生费用，详见",
      "studioBillingNoticeDetail": "模型详情",
      "studioGeneratingImage": "正在生成图像...",
      "studioHistoryInProgressHint": "任务进行中，完成后将自动更新",
      "studioHistoryPromptExpand": "展开",
      "studioHistoryPromptCollapse": "收起",
      "studioVideoUrlMissing": "任务已完成，但没有可用的成片链接。",
      "studioImageMissing": "出图已完成，但没有可用的图片地址。",
      "studioVideoUrlLabel": "成片地址",
      "studioFailureLabel": "失败原因",
      "studioCancelledHint": "任务已取消。",
      "studioSucceededHint": "生成完成，可打开或复制成片链接。",
      "studioPollHint": "打开面板时自动更新任务进度。",
      "studioTaskError": "任务状态读取失败，稍后自动重试。",
      "studioAdvancedTitle": "高级选项",
      "studioAdvancedOptions": "生成选项",
      "studioAdvancedShow": "展开高级选项",
      "studioAdvancedHide": "收起高级选项",
      "studioFinalHint": "填写样片任务编号生成成片。",
      "studioFinalTaskIdLabel": "样片任务 ID",
      "studioFinalAction": "用样片生成成片",
      "studioFinalBusy": "正在提交成片…",
      "studioFinalUnsupported": "当前目录没有支持「样片 → 成片」的模型。",
      "studioNoModels": "暂无数据",
      "studioApiKeyLabel": "API Key",
      "studioApiKeyPlaceholder": "选择 API Key",
      "studioApiKeyEmpty": "尚未添加 API Key",
      "studioApiKeyUnavailable": "尚未加载到 API Key",
      "studioApiKeyLoadError": "API Key 列表加载失败，可稍后重试或直接去添加。",
      "studioApiKeyAdd": "去添加 →",
      "studioApiKeyRequired": "请先选择 API Key",
      "errorStudioApiKeyInvalid": "所选 API Key 无效，请重新选择。",
      "errorStudioApiKeyForbidden": "所选 API Key 不可用（不存在或不属于当前账号），请重新选择。",
      "errorStudioApiKeyDisabled": "所选 API Key 不可用（已禁用），请启用后重试或改选其它 Key。",
      "errorStudioApiKeyExpired": "所选 API Key 不可用（已过期），请重新选择。",
      "errorStudioApiKeyExhausted": "所选 API Key 不可用（额度已用完），请充值或改选其它 Key。",
      "studioRefreshModels": "刷新模型目录",
      "studioInvalidPrompt": "请先填写提示词。",
      "studioInvalidMediaUrl": "素材地址必须是 http(s) URL；图片素材也支持本地上传或粘贴的图片。",
      "studioInvalidDuration": "时长必须是该模型可选范围内的整数秒。",
      "studioInvalidRatio": "当前画幅不可用：adaptive 只在带素材时可选。",
      "studioInvalidSize": "请选择该模型支持的尺寸。",
      "studioInvalidCount": "张数必须是该模型允许范围内的整数。",
      "studioInvalidImageInput": "图生视频需要至少一张参考图；文生视频请勿添加图片素材。",
      "studioInvalidImageCount": "图片素材张数超出该模型的上限。",
      "studioInvalidDraftTaskId": "请填写合法的样片任务 ID。",
      "studioReady": "已就绪",
      "studioNeedSignIn": "需要登录",
      "studioNeedScope": "需要生成权限",
      "studioModuleReadyNote": "在下方选择模型、估算费用并提交。",
      "studioModuleOpen": "打开",
      "errorStudioSignIn": "请先登录。",
      "errorStudioScope": "当前账号没有生成权限。",
      "errorStudioCatalog": "暂时无法读取模型目录，请稍后重试。",
      "errorStudioModel": "当前模型不可用，请重新选择。",
      "errorStudioResolution": "分辨率不适用于当前模型。",
      "errorStudioDuration": "时长超出模型范围。",
      "errorStudioRatio": "画幅不可用；自适应画幅需要素材。",
      "errorStudioMedia": "素材无效，请检查类型或链接。",
      "errorStudioMediaUnsupported": "该模型不支持所选素材类型。",
      "errorStudioMediaLimit": "素材数量超出上限。",
      "errorStudioPrompt": "提示词为空或超过 4000 个字符。",
      "errorStudioSeed": "随机种子必须是整数。",
      "errorStudioDraft": "该模型不支持样片。",
      "errorStudioTaskId": "任务编号不正确。",
      "errorStudioTaskNotFound": "找不到该任务（可能已过期）。",
      "errorStudioTaskForbidden": "无权访问该任务。",
      "errorStudioCancelUnsupported": "该模型不支持取消。",
      "errorStudioUpstream": "生成失败，请稍后重试或调整参数。",
      "errorStudioPrice": "暂时无法估算费用，请稍后重试。",
      "errorStudioImageInput": "当前模型暂不支持带参考图生成，或参考图数量超出上限。",
      "errorStudioImageLimit": "参考图数量超出上限。",
      "errorStudioImageSize": "尺寸不可用。",
      "errorStudioImageCount": "生成张数超出范围。",
      "errorStudioImageRatio": "比例不适用于当前模型。",
      "errorStudioOutputFormat": "输出格式不适用于当前模型。",
      "errorStudioParamUnsupported": "当前模型不支持该参数。",
      "errorStudioReference": "参考图无效：仅支持 http(s) 链接或 5MB 以内的 PNG / JPG / WEBP 图片。",
      "errorStudioReferenceBudget": "参考图合计大小超出上限，请减少数量或压缩后重试。",
      "errorStudioUnavailable": "生成服务暂不可用，请稍后重试。",
      "errorStudioRequest": "设置不正确，请检查后重试。",
      "studioHistoryButton": "历史记录",
      "studioHistoryVideoTitle": "视频生成历史",
      "studioHistoryImageTitle": "图像生成历史",
      "studioHistoryHint": "仅显示最近 24 小时记录。",
      "studioHistoryEmpty": "暂无数据",
      "studioHistoryLoading": "正在读取历史记录…",
      "studioHistoryRefresh": "刷新",
      "studioHistoryClose": "关闭",
      "studioHistoryView": "查看",
      "studioHistoryOpen": "打开",
      "studioHistoryDownload": "下载",
      "studioHistoryRetry": "重试",
      "studioHistoryReplay": "历史记录（只读）",
      "studioHistoryUnknownModel": "未知模型",
      "studioHistoryThumb": "历史记录缩略图",
      "studioHistoryUnavailable": "历史记录暂不可用，请更新插件后重试。",
      "studioRefLabel": "参考图片（最多 {max} 张）",
      "studioRefHint": "单张 ≤5MB · 分辨率 ≤1920px · 支持 PNG / JPG / WEBP",
      "studioRefDrop": "点击上传 / 拖拽到此 / 粘贴",
      "studioRefUrlToggle": "+ 改用图片 URL",
      "studioRefUrlPlaceholder": "https://…",
      "studioRefUrlAdd": "添加",
      "studioRefSelected": "已选 {count}/{max} 张",
      "studioRefRemove": "移除参考图片 {index}",
      "studioRefAlt": "参考图片 {index}",
      "studioRefErrorFormat": "「{name}」格式不支持（只支持 PNG / JPG / WEBP）。",
      "studioRefErrorSize": "「{name}」超过 5MB，请压缩后再上传。",
      "studioRefErrorResolution": "「{name}」分辨率 {width}×{height} 超过 1920px。",
      "studioRefErrorMax": "最多 {max} 张，已忽略多余的图片。",
      "studioRefErrorUrl": "只支持 http/https 图片直链（或已上传的图片）。",
      "studioRefErrorRead": "读取图片失败，请重试。",
      "studioRefErrorLimit": "最多 {max} 张。",
      "studioRefUpload": "上传图片",
      "studioRefPaste": "粘贴图片",
      "studioRefUploaded": "已上传参考图片",
      "studioRefRemoveImage": "移除图片",
      "studioRefPasteUnavailable": "无法读取剪贴板，请将图片粘贴到该区域（Ctrl+V）。",
      "studioImageRatioLabel": "比例",
      "studioImageRatioAuto": "自动（按尺寸）",
      "studioOutputFormatLabel": "输出格式",
      "studioOutputFormatDefault": "默认",
      "studioNegativeLabel": "反向提示词",
      "studioNegativePlaceholder": "不想出现的内容，例如：模糊、变形、低质",
      "studioEmptyTitle": "准备生成",
      "studioEmptyHint": "在左侧填写参数后点击「开始生成」。",
      "studioDraftAutoSave": "草稿已自动保存在本机。",
      "studioDraftRestored": "已自动恢复本地草稿。",
      "studioDraftClear": "清空草稿",
      "studioDraftCleared": "草稿已清空。",
      "studioDroppedPrefix": "切换模型后已清空新模型不支持的参数：",
      "studioDroppedSuffix": "。",
      "studioDroppedNegativePrompt": "反向提示词",
      "studioDroppedSeed": "随机种子",
      "studioDroppedReferences": "参考图片",
      "studioDroppedMedia": "素材",
      "studioDroppedMode": "图生视频模式",
      "studioDroppedDismiss": "知道了",
      "studioInvalidNegativePrompt": "反向提示词不能超过 1000 个字符。",
      "studioInvalidReferenceUrl": "参考图片必须是 http(s) 图片直链或已上传的图片。",
      "studioInvalidReferenceCount": "参考图片数量超过该模型上限。",
      "studioInvalidImageRatio": "请选择该模型支持的比例。",
      "studioInvalidOutputFormat": "请选择该模型支持的输出格式。",
      "studioInvalidSeed": "随机种子必须是 0 或正整数（留空则随机）。",
      "studioMediaImageUploaded": "已上传的参考图片",
      "studioImageRatioHint": "选择比例会同步对应尺寸；直接选择尺寸时不绑定比例。",
      "studioImageRatioCustom": "当前为自定义尺寸（未绑定比例）。",
      "studioOutputFormatHint": "默认格式由模型决定。",
      "studioRefCountHint": "张数上限与计费以模型和报价为准。",
      "studioDraftClearHint": "清空后表单恢复为当前模型默认值。",
      "opsSection": "运营助手（Hub Ops）",
      "opsNote": "运营工具即将推出。",
      "personalizeSection": "个性化（Hub Personalize）",
      "personalizeNote": "个性化设置即将推出。",
      "modulesTitle": "模块状态",
      "moduleCatalog": "模型目录同步",
      "moduleCatalogValue": "已启用（聊天模型）",
      "moduleAccount": "账号",
      "moduleAccountValueSignedOut": "未登录",
      "moduleAccountValueSignedIn": "已登录",
      "moduleAccountValueExpired": "登录已过期",
      "moduleAccountValueDisabled": "账号模块不可用",
      "moduleStudio": "视频 / 图片生成",
      "moduleOps": "运营助手",
      "moduleOpsValue": "即将推出",
      "modulePersonalize": "个性化",
      "modulePersonalizeValue": "即将推出",
      "gateSignIn": "请先登录",
      "gateVideoScope": "需要生成权限",
      "gateAdminReadScope": "需要管理查看权限",
      "gateAdminWriteScope": "需要管理操作权限",
      "gateOpsPlaceholder": "需要管理权限",
      "gatedNote": "登录后按账号权限使用对应功能。",
      "detailTitle": "创想通算工作台状态",
      "detailBadge": "创想通算 · Studio",
      "detailHint": "模型同步、账号登录、用量查看与图片/视频生成。",
      "detailWhere": "配置与使用位置",
      "detailWhereValue": "侧边栏「插件」→「创想通算工作台」页面",
      "detailMethodsLabel": "可用登录方式",
      "detailMethodsValue": "账号名称 + API Key",
      "versionLabel": "插件版本",
      "scopesLabel": "权限",
      "detailAccountLabel": "账号",
      "detailAccountValue": "账号名称 + API Key 登录",
      "detailLoginLabel": "登录入口",
      "detailLoginValue": "设置页账号卡片",
      "scopeCatalogRead": "读取模型目录",
      "scopeVideoWrite": "生成视频",
      "scopeAdminRead": "读取运营数据",
      "scopeAdminWrite": "修改运营数据",
      "consoleSubtitle": "模型 · 用量 · 创作",
      "consoleStatusLoading": "读取中",
      "consoleStatusEnabled": "服务已启用",
      "consoleStatusSignedOut": "未登录",
      "consoleStatusExpired": "登录已过期",
      "consoleStatusUnavailable": "服务不可用",
      "consoleStatusError": "状态异常",
      "consoleTabsLabel": "控制台导航",
      "consoleTabOverview": "概览",
      "consoleTabImage": "图像生成",
      "consoleTabVideo": "视频生成",
      "consoleTabUsage": "用量",
      "consoleTabAccount": "账号",
      "consoleTabModels": "模型",
      "consoleTabAppearance": "外观",
      "consoleTabAbout": "关于",
      "overviewKpiRequests": "今日请求数",
      "overviewKpiTokens": "今日 Token",
      "overviewKpiCacheHit": "缓存命中率",
      "overviewKpiCost": "今日消费金额",
      "overviewKpiPhaseANote": "暂无更多明细。",
      "overviewAccountTitle": "当前账号",
      "overviewAccountSignedOut": "登录后即可使用生成与用量功能。",
      "overviewGoLogin": "去账号登录",
      "overviewServiceTitle": "服务状态",
      "overviewServiceAccount": "账号",
      "overviewServiceCatalog": "模型目录",
      "overviewServiceModels": "生成模型",
      "overviewServiceModelsCount": "视频 {video} · 图像 {image}",
      "overviewServiceModelsUnavailable": "模型列表不可用",
      "overviewServiceLoading": "读取中",
      "overviewServiceReadiness": "模型就绪",
      "overviewQuickTitle": "快捷入口",
      "overviewQuickImage": "图像生成",
      "overviewQuickVideo": "视频生成",
      "overviewQuickUsage": "用量",
      "overviewQuickModels": "模型",
      "overviewQuickAppearance": "外观",
      "overviewTrendTitle": "最近 7 天",
      "overviewTrendEmptyTitle": "暂无消费数据",
      "overviewTrendEmptyHint": "暂无趋势数据。",
      "overviewTrendDetails": "查看用量",
      "overviewSettingsFallback": "插件配置读取失败，侧栏入口按默认开启显示：",
      "usageTitle": "用量",
      "usageEmptyHint": "暂无用量数据。",
      "usageBadge": "即将推出",
      "modelsHint": "查看模型能力、价格与启用状态。",
      "modelsVideoFamily": "视频模型",
      "modelsImageFamily": "图像模型",
      "modelsCount": "{count} 个模型",
      "modelsCapabilities": "能力",
      "modelsEmpty": "模型目录中没有可用的视频或图像模型。",
      "modelsLoading": "正在读取模型目录…",
      "modelsCapDraft": "样片",
      "modelsCapCancel": "可取消",
      "modelsCapFinal": "样片→成片",
      "modelsCapNegative": "反向提示词",
      "modelsCapSeed": "随机种子",
      "modelsCapWatermark": "水印选项",
      "appearanceThemeTitle": "外观",
      "appearanceThemeNative": "跟随当前主题",
      "appearanceThemeCurrent": "当前",
      "appearanceThemeHint": "自动使用当前的亮色或暗色主题。",
      "appearanceThemeReadOnly": "只读",
      "appearanceClassicDeferred": "经典主题即将推出。",
      "appearanceSidebarTitle": "侧栏入口",
      "appearanceSidebarLabel": "在左侧栏显示「{title}」",
      "appearanceSidebarHint": "关闭后可从插件设置页重新开启。",
      "appearanceSidebarUnsupported": "当前环境暂不支持侧栏入口开关。",
      "appearanceSaving": "保存中…",
      "appearanceOn": "已开启",
      "appearanceOff": "已关闭",
      "advancedHint": "目录同步与输入框增强。",
      "advancedConfigTitle": "当前配置（只读展示）",
      "advancedConfigHint": "不含任何登录信息。",
      "advancedConfigLoading": "正在读取配置…",
      "advancedConfigFailed": "配置读取失败：",
      "advancedReload": "重新读取配置",
      "advancedApiBase": "创想通算服务地址（apiBase）",
      "advancedCatalogUrl": "目录地址",
      "advancedIntervalHours": "同步间隔",
      "advancedHoursValue": "{hours} 小时",
      "advancedSyncOnSessionCreated": "新建会话时同步（syncOnSessionCreated）",
      "advancedAccountScopes": "账号权限",
      "advancedAutoRefresh": "自动续期登录",
      "advancedRequestTimeoutMs": "请求超时毫秒（account.requestTimeoutMs）",
      "advancedDeviceName": "设备名（account.deviceName）",
      "advancedBoolOn": "开启",
      "advancedBoolOff": "关闭",
      "aboutPackage": "包名",
      "aboutHost": "最低宿主",
      "aboutHostValue": "当前兼容版本",
      "aboutBuild": "构建",
      "aboutBuildValue": "单文件客户端",
      "aboutCompat": "兼容范围",
  "aboutCompatValue": ">=0.3.0-rc.2（已验证 0.4.0-rc.2）",
      "aboutRuntimeTitle": "运行时诊断",
      "aboutRuntimeConfigEditor": "服务连接",
      "aboutRuntimeLastSync": "最近目录同步错误",
      "aboutRuntimeAvailable": "可用",
      "aboutRuntimeUnavailable": "不可用",
      "aboutSlotStatus": "侧栏入口状态",
      "aboutSlotRegistered": "已注册",
      "aboutSlotUnregistered": "未注册",
      "aboutSlotUnsupported": "宿主不支持",
      "aboutSlotHint": "由宿主侧栏槽位是否可用、侧栏入口开关与当前注册状态共同决定。",
      "aboutDiagnosticsTitle": "诊断",
      "aboutDiagnosticsHint": "仅包含版本、功能开关与账号状态摘要，绝不包含任何 API Key。",
      "aboutCopyDiagnostics": "复制诊断摘要",
      "aboutCopied": "已复制",
      "aboutCopyFailed": "复制失败",
      "compatErrorTitle": "创想通算工作台界面渲染异常",
      "compatErrorHint": "插件版本 {version} 暂时无法显示，请点击重试；若仍异常，请更新或重新安装插件。",
      "compatErrorRetry": "重试",
      "aboutAccountPhase": "账号状态",
      "aboutAccountUser": "用户",
      "aboutAccountRole": "角色",
      "aboutAccountScopes": "权限",
      "aboutModels": "生成模型",
      "aboutModelsCount": "视频 {video} · 图像 {image}",
      "aboutModelsLoading": "读取中",
      "aboutModelsError": "读取失败",
      "aboutSidebarEntry": "侧栏入口开关",
      "aboutSidebarEntryOn": "开启",
      "aboutSidebarEntryOff": "关闭",
      "aboutConfig": "插件配置",
      "aboutConfigOk": "已读取",
      "aboutConfigLoading": "读取中",
      "aboutConfigError": "读取失败（{code}）",
      "errorConsoleSaveInvalid": "保存失败，请检查设置。",
      "errorConsoleSaveUnavailable": "保存失败，请稍后重试。",
      "errorConsoleSaveRow": "保存失败，请刷新后重试。",
      "errorConsoleSaveFailed": "保存失败，请稍后重试。",
      "overviewRefresh": "刷新",
      "overviewRefreshing": "刷新中…",
      "overviewLoading": "正在读取概览…",
      "overviewLoadError": "概览数据读取失败：",
      "overviewRetry": "重试",
      "overviewSignedOutKpi": "登录后查看今日用量与最近 7 天趋势。",
      "overviewSignedOutBalance": "登录后查看余额与额度。",
      "overviewSignedOutTrend": "登录后查看最近 7 天用量趋势。",
      "overviewTrendNoDataHint": "所选范围内暂无消费数据。",
      "overviewTrendChartLabel": "最近 7 天消费金额柱状图",
      "overviewTrendLegend": "Token 用量",
      "overviewKpiCacheFormula": "缓存命中的 Token 占输入 Token 的比例",
      "overviewDataCaliber": "模型同步、用量与创作数据来自创想通算。",
      "overviewUpdatedAt": "更新于",
      "overviewBalanceTitle": "用量",
      "overviewBalanceAvailable": "可用余额",
      "overviewBalanceQuota": "充值余额",
      "overviewBalanceGift": "赠送余额",
      "overviewBalanceUsed": "累计消费金额",
      "overviewBalanceGiftExpires": "赠送余额到期",
      "overviewServiceVideo": "视频生成",
      "overviewServiceImage": "图像生成",
      "overviewServiceReady": "已就绪",
      "overviewServiceNotReady": "未就绪",
      "usageRangeGroupLabel": "时间维度",
      "usageRange1": "今天",
      "usageRange7": "近 7 天",
      "usageRange30": "近 30 天",
      "usageRange90": "近 90 天",
      "usageKpiRequests": "API 请求次数",
      "usageKpiTokens": "Tokens",
      "usageKpiCacheHit": "缓存命中率",
      "usageKpiCost": "消费金额",
      "usageTokenBreakdown": "输入 {prompt} · 缓存 {cached} · 输出 {completion}",
      "usageLoading": "正在读取用量数据…",
      "usageLoadError": "用量数据读取失败：",
      "usageRetry": "重试",
      "usageRefresh": "刷新",
      "usageRefreshing": "正在刷新…",
      "usageNeedSignIn": "登录后查看用量明细。",
      "usageEmptyTitle": "暂无用量数据",
      "usageNoDataHint": "切换时间范围或稍后刷新。",
      "usageChartTitle": "消费金额",
      "usageChartLabel": "每日消费金额柱状图",
      "usageLegendInput": "输入",
      "usageLegendCached": "缓存",
      "usageLegendOutput": "输出",
      "usageModelsTitle": "模型明细",
      "usageModelsEmpty": "该范围内暂无模型用量。",
      "usageCsvDate": "日期",
      "usageCsvModel": "模型",
      "usageCsvRequests": "请求数",
      "usageCsvPromptTokens": "输入 Token",
      "usageCsvCachedTokens": "缓存 Token",
      "usageCsvCompletionTokens": "输出 Token",
      "usageCsvAmountCny": "消费金额",
      "usageExportCsv": "导出",
      "usageCsvExported": "CSV 已导出。",
      "usageCsvFailed": "CSV 导出失败，请重试。",
      "usageCaliberTitle": "用量统计",
      "usageCaliberNote": "金额为实际消费金额，已包含赠送余额抵扣。",
      "usageUpdatedAt": "更新于",
      "modelsHintPhaseB": "查看模型能力、价格与启用状态。",
      "modelsEmptyPhaseB": "暂无可用模型。",
      "modelsLoadError": "模型读取失败：",
      "modelsRetry": "重试",
      "modelsReload": "刷新",
      "modelsGuestNote": "未登录可查看模型与价格；登录后可使用生成。",
      "modelsSearchLabel": "搜索",
      "modelsSearchPlaceholder": "搜索模型名称或 ID",
      "modelsFilterTypeLabel": "类型",
      "modelsTypeAll": "全部",
      "modelsTypeChat": "文本",
      "modelsTypeVideo": "视频",
      "modelsTypeImage": "图像",
      "modelsFilterVisibilityLabel": "状态",
      "modelsVisibilityAll": "全部",
      "modelsVisibilityEnabled": "已启用",
      "modelsVisibilityDisabled": "已停用",
      "modelsCounts": "聊天 {chat} · 视频 {video} · 图像 {image}",
      "modelsNoMatch": "没有匹配的模型",
      "modelsReadOnly": "仅查看",
      "modelsNoSelection": "选择一个模型查看详情",
      "modelsContextWindow": "上下文窗口",
      "modelsMaxOutputTokens": "最大输出",
      "modelsInputModalities": "输入模态",
      "modelsReasoningEfforts": "推理档位",
      "modelsMaxDuration": "最大时长（秒）",
      "modelsCapabilitiesUnavailable": "模型能力信息暂不可用。",
      "modelsPricingTitle": "价格",
      "modelsPriceUnit": "计费单位",
      "modelsOfficialPrice": "官方价",
      "modelsPlatformPrice": "平台价",
      "modelsPriceDiscount": "折扣",
      "modelsPriceInput": "输入",
      "modelsPriceCachedInput": "缓存输入",
      "modelsPriceOutput": "输出",
      "modelsPricingUnconfigured": "暂无价格",
      "modelsTierName": "档位",
      "modelsTierListPrice": "标价（CNY）",
      "modelsTierSellerPrice": "平台价（CNY）",
      "modelsTierAmountDisplay": "展示价",
      "modelsNoTiers": "暂无已发布价目",
      "modelsVisibilityHint": "拖动左侧手柄调整顺序；聊天模型可开启或关闭。",
      "modelsVisibilitySaveFailed": "模型启停保存失败：",
      "modelsVisibilitySwitchLabel": "切换 {name} 的启用状态",
      "modelsSyncCatalog": "立即同步",
      "modelsSyncing": "同步中…",
      "modelsSyncDone": "目录已同步：聊天 {chat} · 视频 {video} · 图像 {image}",
      "modelsSyncFailed": "同步失败：",
      "modelsReadOnlyHint": "仅查看。",
      "modelsProvider": "提供商",
      "modelsReleaseId": "目录版本",
      "modelsUpdatedAt": "更新时间",
      "errorModelsSaveInvalid": "保存失败，请检查设置。",
      "errorModelsSaveUnavailable": "保存失败，请稍后重试。",
      "errorModelsSaveRow": "保存失败，请刷新后重试。",
      "errorModelsSaveFailed": "保存失败，请稍后重试。",
      "errorModelsCatalogDisabled": "模型目录同步已关闭。",
      "errorModelsSyncFailed": "目录同步失败，请稍后重试。",
      "aboutDescription": "模型同步、用量查看、图片与视频生成、输入框增强。",
      "aboutCapabilitiesLabel": "主要功能",
      "aboutCapabilitiesValue": "模型同步 · 用量 · 图片生成 · 视频生成 · 输入框增强",
      "usageGuestHint": "登录后查看 Token 用量与消费明细。",
      "modelsVisibilityLabel": "启用状态",
      "modelsDragHandle": "拖动排序（聚焦后可按 ↑ / ↓）",
      "modelsDragHandleLabel": "调整 {name} 的顺序",
      "modelsResetOrder": "恢复默认排序",
      "modelsOrderSaving": "正在保存排序…",
      "modelsOrderSaveFailed": "排序保存失败，请重试。",
      "settingsOpenConsole": "打开创想通算工作台",
      "composerAccountFallback": "账号",
      "composerAccountUnavailable": "未连接",
      "composerAccountPopoverTitle": "账号与用量",
      "composerConnected": "已连接",
      "composerConnecting": "连接中…",
      "composerDisconnected": "连接异常",
      "composerStatusError": "无法读取账号状态。",
      "composerOverviewError": "无法读取账号数据。",
      "composerCurrentModel": "当前模型",
      "composerOpenUsage": "查看用量",
      "composerRefresh": "刷新",
      "timeTierPeakShort": "峰",
      "timeTierOffPeakShort": "闲",
      "timeTierPeakHint": "当前为高峰时段",
      "timeTierOffPeakHint": "当前为闲时",
      "studioRefreshHistory": "刷新",
      "overviewPermanentLoginHint": "插件登录长期有效",
      "overviewServiceCatalogDesc": "自动保持模型与平台目录一致。",
      "overviewServiceDiscountDesc": "在模型列表右侧显示平台折扣。",
      "overviewServiceComposerDesc": "在选择创想通算模型时显示账号、余额与用量。",
      "overviewTrendMetaRequests": "请求 {count}",
      "overviewTrendMetaTokens": "Token {count}",
      "usageBalanceHelp": "调用 API 会消耗余额，如有疑问，查看文档。",
      "usageBalanceHelpPrefix": "调用 API 会消耗余额，如有疑问，",
      "usageBalanceHelpLink": "查看文档",
      "usageBalanceHelpSuffix": "。",
      "usageGiftHelp": "调用 API 时优先抵扣赠送余额；赠送余额不足后，再扣充值余额。",
      "usageGiftExpiry": "赠送余额有效期至 {date}",
      "usageTopup": "去充值",
      "usagePageTitle": "用量信息",
      "usageTimezoneNote": "按北京时间自然日统计",
      "usageTrendByModel": "调用类型",
      "usageOtherSegment": "其他",
      "modelsPricePeak": "高峰时段",
      "modelsPriceOffPeak": "闲时",
      "modelsPriceCurrent": "当前",
      "modelsOfficialTierLine": "官方价：输入 {input} · 缓存 {cached} · 输出 {output}",
      "modelsTimedChip": "按峰谷计费",
      "modelsHolidayOffPeak": "节假日按闲时计费",
      "modelsPeakSchedule": "高峰时段：{days} {windows}（{timezone}）",
      "modelsWeekdayEveryDay": "每天",
      "modelsWeekdayJoin": "、",
      "modelsWeekday1": "周一",
      "modelsWeekday2": "周二",
      "modelsWeekday3": "周三",
      "modelsWeekday4": "周四",
      "modelsWeekday5": "周五",
      "modelsWeekday6": "周六",
      "modelsWeekday7": "周日",
      "aboutCardTitle": "关于",
      "aboutEntry": "侧边栏入口",
      "aboutEntryShown": "已在侧边栏显示",
      "aboutEntryHidden": "未显示（可在设置中开启）",
      "aboutLinkModels": "模型广场",
      "aboutLinkHelp": "帮助文档",
      "aboutLinkUsage": "用量明细",
      "aboutDiagCatalog": "模型目录同步",
      "aboutDiagDiscount": "模型列表折扣",
      "aboutDiagComposer": "输入栏账号与余额",
      "aboutSignedIn": "已登录",
      "aboutSignedOut": "未登录",
      "aboutLastRefresh": "最近刷新",
      "aboutOpenedAt": "页面打开时间",
      "aboutDiagAutoLogin": "自动登录诊断",
      "usageModelRequestsSeries": "请求次数",
      "studioImagePromptLabel": "提示词 Prompt",
      "studioVideoPromptLabel": "提示词",
      "studioImagePromptPlaceholder": "描述你想生成的图像，例如：一只在星空下奔跑的赛博朋克风格狐狸...",
      "studioVideoPromptPlaceholder": "描述你想生成的视频，例如：航拍视角下雪山日出的延时摄影...",
      "studioImageRefLabel": "参考图片（图生图，最多 {max} 张）",
      "studioRatioAdaptiveHint": "带参考图时可选服务端支持的 adaptive 比例。",
      "studioSeedImageLabel": "随机种子（可选，用于复现）",
      "studioVideoNegativeLabel": "反向提示词（可选）",
      "studioEmptyTitleImage": "准备生成图像",
      "studioEmptyTitleVideo": "准备生成视频",
      "usageKpiSeconds": "秒",
      "usageKpiImages": "张",
      "usageKeyFilterLabel": "API Key 筛选",
      "usageKeyAll": "全部",
      "usageKeySearchPlaceholder": "搜索 API Key...",
      "usageKeyNoMatch": "没有匹配的 API Key",
      "usageTrendByApiKey": "API Key",
      "commonNoData": "暂无数据",
      "modelsPeakValleyNote": "该模型按峰谷计费，高峰时段与闲时执行不同价格，当前为{current}。"
    }

    const en = {
      "hubTitle": "CxTS Hub",
      "hubSubtitle": "Model sync, account, and creation workspace.",
      "accountSection": "Account",
      "accountBadgeLoading": "Loading",
      "accountBadgeSignedOut": "Not signed in",
      "accountBadgeSignedIn": "Signed in",
      "accountBadgeExpired": "Sign-in expired",
      "accountBadgeDisabled": "Account off",
      "accountBadgeUnavailable": "Account unavailable",
      "accountBadgeError": "Status unavailable",
      "accountHintLoading": "Loading account…",
      "accountHintSignedOut": "Sign in with your account name and API key to sync models and generate.",
      "accountHintSignedIn": "Signed in; sign-in data stays on this device.",
      "accountHintExpired": "Sign-in expired; sign in again.",
      "accountHintDisabled": "Account features are turned off.",
      "accountHintUnavailable": "Sign-in is not available here.",
      "accountHintError": "Could not load account information. Try again later.",
      "accountScopesPlanned": "Available permissions",
      "loginMethodKey": "API Key",
      "loginMethodUnknown": "—",
      "loginMethodsHint": "Sign in with your account name (username or e-mail) and API key.",
      "loginKeyLabel": "API key",
      "loginKeyPlaceholder": "Paste API key",
      "loginKeyHint": "Create an API key in the CxTS console.",
      "loginIdentifierLabel": "Account name",
      "loginIdentifierPlaceholder": "Username or e-mail",
      "loginAction": "Sign in",
      "loginBusy": "Signing in…",
      "loginSecurityNote": "Sign-in data stays on this device and is never stored in browser storage.",
      "signedUser": "User",
      "signedUserUnavailable": "Signed in",
      "signedRole": "Role",
      "signedScope": "Permissions",
      "signedDevice": "Device",
      "signedMethod": "Sign-in method",
      "signedTokenExpiresAt": "Sign-in valid until",
      "signedRefreshExpiresAt": "Renewal valid until",
      "signedSince": "Signed in",
      "refreshStatus": "Refresh status",
      "refreshingStatus": "Refreshing…",
      "logout": "Sign out",
      "loggingOut": "Signing out…",
      "relogin": "Sign in again",
      "roleRoot": "Root administrator",
      "roleAdmin": "Administrator",
      "roleUser": "User",
      "roleUnknown": "Unknown role",
      "noticeTokenExpired": "Sign-in expired; sign in again.",
      "noticeTokenRevoked": "Sign-in revoked; sign in again.",
      "noticeApiBaseChanged": "The service address changed; sign in again.",
      "noticeProfileUnavailable": "User information is unavailable right now.",
      "noticeRefreshFailed": "Could not refresh sign-in status. Try again later.",
      "noticeLogoutWarning": "Signed out; remote revocation is unconfirmed.",
      "noticeAutoLoginFallback": "Automatic sign-in did not complete; use manual sign-in. Check the local CXTS_API_KEY or enter your account details, or select Retry auto sign-in.",
      "noticeAutoLoginSuppressed": "Automatic sign-in is currently paused. Sign in manually or select Retry auto sign-in.",
      "noticeAutoLoginNoKey": "No local CXTS_API_KEY was found; manual sign-in is active. Save a key in model settings or enter your account details.",
      "retryAutoLogin": "Retry auto sign-in",
      "noticeAccountDisabled": "Account features are turned off.",
      "noticeCredentialsUnavailable": "Local sign-in data is unavailable.",
      "noticeApiBaseInvalid": "The service address is misconfigured.",
      "apiBaseLabel": "CxTS service address",
      "requestedScopesLabel": "Requested permissions",
      "errorGeneric": "The action failed. Try again later.",
      "errorHostNetwork": "Connection error. Refresh and try again.",
      "errorHostUnavailable": "This action is not available here; use the desktop or web app.",
      "errorHostUnauthorized": "The page session expired. Refresh and try again.",
      "errorInvalidResponse": "Unexpected response from the service. Try again later.",
      "errorInternal": "The action failed. Try again later.",
      "errorInvalidApiKey": "Invalid API key. Check it and try again.",
      "errorApiKeyExpired": "The API key expired or was disabled. Create a new one.",
      "errorInvalidCredentials": "Incorrect account name or API key. Check both and try again.",
      "errorAccountDisabled": "This account is disabled; contact an administrator.",
      "errorAccountMerged": "This account was merged; sign in with the merged account.",
      "errorAccountAccessDenied": "This account cannot use this plugin.",
      "errorPermission": "This account lacks the required permission.",
      "errorAdminScope": "This account cannot request administrator access.",
      "errorRateLimited": "Too many attempts. Try again later.",
      "errorNetwork": "Cannot reach CxTS. Check your connection and try again.",
      "errorTimeout": "The service timed out. Try again later.",
      "errorApiBase": "The service address is misconfigured. Check the settings.",
      "errorApiBaseMissing": "The service is unavailable; check your connection or contact an administrator.",
      "errorCredentials": "Local sign-in data is unavailable; sign in again.",
      "errorMissingApiKey": "Enter an API key.",
      "errorMissingIdentifier": "Enter your account name.",
      "errorBackend": "The service is temporarily unavailable. Try again later.",
      "catalogSection": "Model catalog sync",
      "catalogEnabled": "On",
      "catalogDisabled": "Off",
      "catalogUrl": "Catalog URL (default)",
      "catalogProvider": "Provider",
      "catalogInterval": "Sync schedule",
      "catalogIntervalValue": "Every 6 hours and on session creation",
      "catalogSwitch": "Sync model catalog automatically",
      "catalogSwitchHint": "Keeps models in sync with the platform; turn it back on anytime.",
      "catalogSafety": "Existing models are kept if a sync fails.",
      "catalogReadOnly": "Sync settings follow the current configuration.",
      "catalogVideo": "Video and image models never enter the chat model list.",
      "advancedFeaturesTitle": "Composer enhancements",
      "featureModelDiscountTitle": "Show model discounts",
      "featureModelDiscountHint": "Show the platform discount beside model names.",
      "featureComposerAccountTitle": "Show account and balances in the composer",
      "featureComposerAccountHint": "Show the account, balance, and usage popover only when a CxTS model is selected.",
      "composerBalanceRecharge": "Top-up balance",
      "composerBalanceGift": "Gift balance",
      "modelDiscountBadge": "{discount}/10",
      "studioSection": "Generation workbench (Hub Studio)",
      "studioBadgeLoading": "Loading",
      "studioTabVideo": "Video",
      "studioTabImage": "Image",
      "studioHintLoading": "Loading models…",
      "studioHintReady": "Pick a model, set parameters, and generate.",
      "studioHintSignIn": "Sign in to generate.",
      "studioHintScope": "This account cannot generate.",
      "studioHintUnavailable": "The account module is unavailable, so generation is disabled.",
      "studioModelLabel": "Model",
      "studioResolutionLabel": "Resolution",
      "studioResolutionHint": "Case-sensitive: the options are shown exactly as the model catalog lists them.",
      "studioDurationLabel": "Duration (seconds)",
      "studioDurationRange": "Range {min}–{max}s (integer seconds supported by this model).",
      "studioRatioLabel": "Aspect ratio",
      "studioRatioAdaptive": "adaptive (follow the media)",
      "studioModeLabel": "Mode",
      "studioModeText": "Text to video",
      "studioModeImage": "Image to video",
      "studioModeHint": "One reference image is the first frame; multiple images are reference images. See the quote for cost.",
      "studioMediaTypeFirstImage": "First frame",
      "studioMediaTypeLastImage": "Last frame",
      "studioMediaTypeReferenceImage": "Reference image",
      "studioMediaTypeReferenceVideo": "Reference video",
      "studioImageInputLabel": "Reference images (image to video)",
      "studioImageInputHint": "Upload, drag/paste, or use an image link; each ≤5MB; the count limit follows the model.",
      "studioVideoRefLabel": "Reference images (up to {max})",
      "studioVideoReferenceVideoLabel": "Reference video (optional)",
      "studioVideoReferenceVideoHint": "Accepts http(s) video links only.",
      "studioPromptOptional": "Image-to-video can rely on reference images only.",
      "studioImageTierHint": "“1k / 2k” indicates the clarity tier.",
      "studioImageSizeLabel": "Size",
      "studioImageSizeHint": "Sizes follow the model’s supported list.",
      "studioImageCountLabel": "Count",
      "studioImageCountHint": "Images per request.",
      "studioPromptLabel": "Prompt",
      "studioPromptPlaceholder": "Describe what you want to generate…",
      "studioMediaLabel": "Media (optional)",
      "studioMediaHint": "Reference videos accept http(s) links only.",
      "studioMediaEmpty": "No media added",
      "studioMediaAdd": "Add media",
      "studioMediaRemove": "Remove",
      "studioMediaUrlPlaceholder": "https://…",
      "studioDraftLabel": "Draft",
      "studioDraftHint": "Generate a lower-resolution draft first when supported.",
      "studioWatermarkLabel": "Add watermark",
      "studioSeedLabel": "Random seed (optional)",
      "studioSeedPlaceholder": "Leave empty for a random seed",
      "studioQuoteAction": "Estimate cost",
      "studioQuoteBusy": "Estimating…",
      "studioQuoteLabel": "Cost estimate",
      "studioQuoteTier": "Billing tier",
      "studioQuoteUnitPrice": "Unit price",
      "studioQuoteUnits": "Estimated usage",
      "studioQuoteTotal": "Estimated total (upper bound)",
      "studioQuoteImage": "Image input cost",
      "studioQuoteImageCount": "Reference images",
      "studioQuoteInputUnit": "Reference image unit price",
      "studioQuoteInputTotal": "Reference image cost",
      "studioQuoteNoteLabel": "Note",
      "studioGenerateAction": "Start generating",
      "studioGenerateBusy": "Submitting…",
      "studioTaskLabel": "Generation task",
      "studioTaskId": "Task ID",
      "studioTaskModel": "Model",
      "studioTaskSize": "Size",
      "studioTaskCount": "Images",
      "studioStatusQueued": "Queued",
      "studioStatusRunning": "Running",
      "studioStatusSucceeded": "Succeeded",
      "studioStatusFailed": "Failed",
      "studioStatusCancelled": "Cancelled",
      "studioStatusUnknown": "Unknown",
      "studioProgress": "Progress",
      "studioCreatedAt": "Created",
      "studioFinishedAt": "Finished",
      "studioRefreshTask": "Refresh task",
      "studioCancelTask": "Cancel task",
      "studioCancelling": "Cancelling…",
      "studioCancelUnsupported": "This model does not support cancelling a task",
      "studioOpenVideo": "Open video",
      "studioDownloadVideo": "Download video",
      "studioOpenImage": "Open image",
      "studioDownloadImage": "Download image",
      "studioImageAlt": "Generated result",
      "studioImageAltIndex": "Generated image {index}",
      "studioImagePreview": "Preview",
      "studioImagePreviewLabel": "Preview image {index}",
      "studioCopyLink": "Copy link",
      "studioCopied": "Copied",
      "studioResultHint": "Open, download, or copy the video link.",
      "studioImageResultHint": "Image links expire; open or download them promptly.",
      "studioBillingNotice": "Online usage is billed; see ",
      "studioBillingNoticeDetail": "model details",
      "studioGeneratingImage": "Generating image...",
      "studioHistoryInProgressHint": "Task in progress; it updates automatically when finished",
      "studioHistoryPromptExpand": "Expand",
      "studioHistoryPromptCollapse": "Collapse",
      "studioVideoUrlMissing": "The task finished but no usable video link was returned.",
      "studioImageMissing": "Generation finished but no usable image URL was returned.",
      "studioVideoUrlLabel": "Video URL",
      "studioFailureLabel": "Failure reason",
      "studioCancelledHint": "The task was cancelled.",
      "studioSucceededHint": "Generation finished; open or copy the video link.",
      "studioPollHint": "Task progress refreshes while the panel is open.",
      "studioTaskError": "Reading the task status failed; retrying soon.",
      "studioAdvancedTitle": "Advanced",
      "studioAdvancedOptions": "Generation options",
      "studioAdvancedShow": "Show advanced",
      "studioAdvancedHide": "Hide advanced",
      "studioFinalHint": "Enter a draft task number to generate the final video.",
      "studioFinalTaskIdLabel": "Draft task ID",
      "studioFinalAction": "Generate final from draft",
      "studioFinalBusy": "Submitting final…",
      "studioFinalUnsupported": "The catalog has no model that supports draft → final.",
      "studioNoModels": "No data",
      "studioApiKeyLabel": "API Key",
      "studioApiKeyPlaceholder": "Select API Key",
      "studioApiKeyEmpty": "No API Key yet",
      "studioApiKeyUnavailable": "API Key list unavailable",
      "studioApiKeyLoadError": "Could not load the API Key list. Try again or add one.",
      "studioApiKeyAdd": "Add one →",
      "studioApiKeyRequired": "Select an API Key first",
      "errorStudioApiKeyInvalid": "The selected API Key is invalid. Choose another.",
      "errorStudioApiKeyForbidden": "The selected API Key is unavailable (not found or not owned by this account). Choose another.",
      "errorStudioApiKeyDisabled": "The selected API Key is disabled. Enable it or choose another.",
      "errorStudioApiKeyExpired": "The selected API Key has expired. Choose another.",
      "errorStudioApiKeyExhausted": "The selected API Key has no remaining quota. Top up or choose another.",
      "studioRefreshModels": "Reload models",
      "studioInvalidPrompt": "Enter a prompt first.",
      "studioInvalidMediaUrl": "Media URLs must be http(s) URLs; image media also accepts uploaded or pasted images.",
      "studioInvalidDuration": "Duration must be an integer inside the model range.",
      "studioInvalidRatio": "This aspect ratio is unavailable: adaptive requires media.",
      "studioInvalidSize": "Pick a size the selected model supports.",
      "studioInvalidCount": "The image count must be an integer inside the model range.",
      "studioInvalidImageInput": "Image-to-video needs at least one reference image; text-to-video must not add image media.",
      "studioInvalidImageCount": "Too many image inputs for this model.",
      "studioInvalidDraftTaskId": "Enter a valid draft task ID.",
      "studioReady": "Ready",
      "studioNeedSignIn": "Sign-in required",
      "studioNeedScope": "Generation permission required",
      "studioModuleReadyNote": "Pick a model, estimate cost, and submit below.",
      "studioModuleOpen": "Open",
      "errorStudioSignIn": "Sign in first.",
      "errorStudioScope": "This account cannot generate.",
      "errorStudioCatalog": "Could not load models. Try again later.",
      "errorStudioModel": "This model is unavailable; pick another.",
      "errorStudioResolution": "This resolution is not available for the model.",
      "errorStudioDuration": "Duration is outside the model’s range.",
      "errorStudioRatio": "This aspect ratio is unavailable; adaptive needs media.",
      "errorStudioMedia": "Invalid media; check the type or link.",
      "errorStudioMediaUnsupported": "This model does not accept the selected media type.",
      "errorStudioMediaLimit": "Too many media items.",
      "errorStudioPrompt": "The prompt is empty or over 4000 characters.",
      "errorStudioSeed": "Seed must be an integer.",
      "errorStudioDraft": "This model does not support drafts.",
      "errorStudioTaskId": "Invalid task ID.",
      "errorStudioTaskNotFound": "Task not found; it may have expired.",
      "errorStudioTaskForbidden": "You cannot access this task.",
      "errorStudioCancelUnsupported": "This model does not support cancellation.",
      "errorStudioUpstream": "Generation failed; retry later or adjust parameters.",
      "errorStudioPrice": "Could not estimate cost. Try again later.",
      "errorStudioImageInput": "This model cannot take reference images, or too many were added.",
      "errorStudioImageLimit": "Too many reference images.",
      "errorStudioImageSize": "This size is unavailable.",
      "errorStudioImageCount": "Image count is outside the allowed range.",
      "errorStudioImageRatio": "This aspect ratio is not available for the model.",
      "errorStudioOutputFormat": "This output format is not available for the model.",
      "errorStudioParamUnsupported": "This model does not support that parameter.",
      "errorStudioReference": "Invalid reference image: use an http(s) link or a PNG / JPG / WEBP image up to 5MB.",
      "errorStudioReferenceBudget": "Reference images exceed the total size limit; reduce or compress them.",
      "errorStudioUnavailable": "Generation service is unavailable. Try again later.",
      "errorStudioRequest": "Some settings are invalid; check and retry.",
      "studioHistoryButton": "History",
      "studioHistoryVideoTitle": "Video generation history",
      "studioHistoryImageTitle": "Image generation history",
      "studioHistoryHint": "Shows the last 24 hours only.",
      "studioHistoryEmpty": "No data",
      "studioHistoryLoading": "Loading history…",
      "studioHistoryRefresh": "Refresh",
      "studioHistoryClose": "Close",
      "studioHistoryView": "View",
      "studioHistoryOpen": "Open",
      "studioHistoryDownload": "Download",
      "studioHistoryRetry": "Retry",
      "studioHistoryReplay": "History (read only)",
      "studioHistoryUnknownModel": "Unknown model",
      "studioHistoryThumb": "History thumbnail",
      "studioHistoryUnavailable": "History is unavailable. Update the plugin and try again.",
      "studioRefLabel": "Reference images (up to {max})",
      "studioRefHint": "≤5MB each · ≤1920px · PNG / JPG / WEBP",
      "studioRefDrop": "Click to upload / drag here / paste",
      "studioRefUrlToggle": "+ Use image URL",
      "studioRefUrlPlaceholder": "https://…",
      "studioRefUrlAdd": "Add",
      "studioRefSelected": "{count}/{max} selected",
      "studioRefRemove": "Remove reference image {index}",
      "studioRefAlt": "Reference image {index}",
      "studioRefErrorFormat": "\"{name}\" is not supported (PNG / JPG / WEBP only).",
      "studioRefErrorSize": "\"{name}\" exceeds 5MB; compress it and upload again.",
      "studioRefErrorResolution": "\"{name}\" is {width}×{height}, over the 1920px limit.",
      "studioRefErrorMax": "At most {max} images; the extra images were ignored.",
      "studioRefErrorUrl": "Only http/https image URLs (or uploaded images) are accepted.",
      "studioRefErrorRead": "Reading the image failed; try again.",
      "studioRefErrorLimit": "At most {max} images.",
      "studioRefUpload": "Upload image",
      "studioRefPaste": "Paste image",
      "studioRefUploaded": "Uploaded reference image",
      "studioRefRemoveImage": "Remove image",
      "studioRefPasteUnavailable": "Cannot read the clipboard; paste the image into this area (Ctrl+V).",
      "studioImageRatioLabel": "Aspect ratio",
      "studioImageRatioAuto": "Auto (follow size)",
      "studioOutputFormatLabel": "Output format",
      "studioOutputFormatDefault": "Default",
      "studioNegativeLabel": "Negative prompt",
      "studioNegativePlaceholder": "What to avoid, e.g. blurry, deformed, low quality",
      "studioEmptyTitle": "Ready to generate",
      "studioEmptyHint": "Fill in the parameters on the left and click “Start generating”.",
      "studioDraftAutoSave": "Draft saved on this device.",
      "studioDraftRestored": "Local draft restored automatically.",
      "studioDraftClear": "Clear draft",
      "studioDraftCleared": "Draft cleared.",
      "studioDroppedPrefix": "Cleared parameters not supported by the new model: ",
      "studioDroppedSuffix": ".",
      "studioDroppedNegativePrompt": "negative prompt",
      "studioDroppedSeed": "seed",
      "studioDroppedReferences": "reference images",
      "studioDroppedMedia": "media",
      "studioDroppedMode": "image-to-video mode",
      "studioDroppedDismiss": "Got it",
      "studioInvalidNegativePrompt": "The negative prompt must stay under 1000 characters.",
      "studioInvalidReferenceUrl": "Reference images must be http(s) image URLs or uploaded images.",
      "studioInvalidReferenceCount": "Too many reference images for this model.",
      "studioInvalidImageRatio": "Pick an aspect ratio the selected model supports.",
      "studioInvalidOutputFormat": "Pick an output format the selected model supports.",
      "studioInvalidSeed": "The seed must be 0 or a positive integer (leave empty for random).",
      "studioMediaImageUploaded": "Uploaded reference image",
      "studioImageRatioHint": "Choosing a ratio sets its size; choosing a size directly leaves the ratio unset.",
      "studioImageRatioCustom": "This is a custom size (no aspect ratio selected).",
      "studioOutputFormatHint": "The default format is chosen by the model.",
      "studioRefCountHint": "Count limits and billing follow the model and quote.",
      "studioDraftClearHint": "Clearing resets the form to the current model defaults.",
      "opsSection": "Operations assistant (Hub Ops)",
      "opsNote": "Operations tools are coming soon.",
      "personalizeSection": "Personalization (Hub Personalize)",
      "personalizeNote": "Personalization is coming soon.",
      "modulesTitle": "Module status",
      "moduleCatalog": "Model catalog sync",
      "moduleCatalogValue": "Enabled (chat models)",
      "moduleAccount": "Account",
      "moduleAccountValueSignedOut": "Not signed in",
      "moduleAccountValueSignedIn": "Signed in",
      "moduleAccountValueExpired": "Sign-in expired",
      "moduleAccountValueDisabled": "Account unavailable",
      "moduleStudio": "Video / image generation",
      "moduleOps": "Operations assistant",
      "moduleOpsValue": "Coming soon",
      "modulePersonalize": "Personalization",
      "modulePersonalizeValue": "Coming soon",
      "gateSignIn": "Sign in first",
      "gateVideoScope": "Generation permission required",
      "gateAdminReadScope": "Admin view permission required",
      "gateAdminWriteScope": "Admin write permission required",
      "gateOpsPlaceholder": "Admin permission required",
      "gatedNote": "Sign in to use features allowed by your account.",
      "detailTitle": "CxTS Hub status",
      "detailBadge": "CxTS · Studio",
      "detailHint": "Model sync, sign-in, usage, and image/video generation.",
      "detailWhere": "Where to configure and use",
      "detailWhereValue": "Plugins in the sidebar → CxTS Hub page",
      "detailMethodsLabel": "Sign-in methods",
      "detailMethodsValue": "Account name + API key",
      "versionLabel": "Plugin version",
      "scopesLabel": "Permissions",
      "detailAccountLabel": "Account",
      "detailAccountValue": "Account name + API key",
      "detailLoginLabel": "Sign-in entry",
      "detailLoginValue": "Account card on the settings page",
      "scopeCatalogRead": "Read model catalog",
      "scopeVideoWrite": "Generate video",
      "scopeAdminRead": "Read operations data",
      "scopeAdminWrite": "Modify operations data",
      "consoleSubtitle": "Models · Usage · Creation",
      "consoleStatusLoading": "Loading",
      "consoleStatusEnabled": "Service enabled",
      "consoleStatusSignedOut": "Not signed in",
      "consoleStatusExpired": "Sign-in expired",
      "consoleStatusUnavailable": "Service unavailable",
      "consoleStatusError": "Status error",
      "consoleTabsLabel": "Console navigation",
      "consoleTabOverview": "Overview",
      "consoleTabImage": "Image generation",
      "consoleTabVideo": "Video generation",
      "consoleTabUsage": "Usage",
      "consoleTabAccount": "Account",
      "consoleTabModels": "Models",
      "consoleTabAppearance": "Appearance",
      "consoleTabAbout": "About",
      "overviewKpiRequests": "Requests today",
      "overviewKpiTokens": "Tokens today",
      "overviewKpiCacheHit": "Cache hit rate",
      "overviewKpiCost": "Spend today",
      "overviewKpiPhaseANote": "No more details yet.",
      "overviewAccountTitle": "Current account",
      "overviewAccountSignedOut": "Sign in to use generation and usage features.",
      "overviewGoLogin": "Go to sign-in",
      "overviewServiceTitle": "Service status",
      "overviewServiceAccount": "Account",
      "overviewServiceCatalog": "Model catalog",
      "overviewServiceModels": "Generation models",
      "overviewServiceModelsCount": "Video {video} · Image {image}",
      "overviewServiceModelsUnavailable": "Model list unavailable",
      "overviewServiceLoading": "Loading",
      "overviewServiceReadiness": "Model readiness",
      "overviewQuickTitle": "Quick actions",
      "overviewQuickImage": "Image generation",
      "overviewQuickVideo": "Video generation",
      "overviewQuickUsage": "Usage",
      "overviewQuickModels": "Models",
      "overviewQuickAppearance": "Appearance",
      "overviewTrendTitle": "Last 7 days",
      "overviewTrendEmptyTitle": "No spend data yet",
      "overviewTrendEmptyHint": "No trend data yet.",
      "overviewTrendDetails": "View usage",
      "overviewSettingsFallback": "Reading plugin config failed; the sidebar entry defaults to on:",
      "usageTitle": "Usage",
      "usageEmptyHint": "No usage yet.",
      "usageBadge": "Coming soon",
      "modelsHint": "Review capabilities, pricing, and availability.",
      "modelsVideoFamily": "Video models",
      "modelsImageFamily": "Image models",
      "modelsCount": "{count} models",
      "modelsCapabilities": "Capabilities",
      "modelsEmpty": "The catalog lists no usable video or image models.",
      "modelsLoading": "Loading models…",
      "modelsCapDraft": "Draft",
      "modelsCapCancel": "Cancellable",
      "modelsCapFinal": "Draft → final",
      "modelsCapNegative": "Negative prompt",
      "modelsCapSeed": "Seed",
      "modelsCapWatermark": "Watermark option",
      "appearanceThemeTitle": "Appearance",
      "appearanceThemeNative": "Follow current theme",
      "appearanceThemeCurrent": "Current",
      "appearanceThemeHint": "Automatically follows the current light or dark theme.",
      "appearanceThemeReadOnly": "Read-only",
      "appearanceClassicDeferred": "A classic theme is coming soon.",
      "appearanceSidebarTitle": "Sidebar entry",
      "appearanceSidebarLabel": "Show “{title}” in the sidebar",
      "appearanceSidebarHint": "If turned off, turn it back on from the plugin settings page.",
      "appearanceSidebarUnsupported": "The sidebar toggle is unavailable in this environment.",
      "appearanceSaving": "Saving…",
      "appearanceOn": "On",
      "appearanceOff": "Off",
      "advancedHint": "Catalog sync and composer enhancements.",
      "advancedConfigTitle": "Current configuration (read-only)",
      "advancedConfigHint": "Never includes sign-in data.",
      "advancedConfigLoading": "Loading configuration…",
      "advancedConfigFailed": "Reading the configuration failed:",
      "advancedReload": "Reload configuration",
      "advancedApiBase": "CxTS service address (apiBase)",
      "advancedCatalogUrl": "Catalog address",
      "advancedIntervalHours": "Sync interval",
      "advancedHoursValue": "{hours} h",
      "advancedSyncOnSessionCreated": "Sync on session creation (syncOnSessionCreated)",
      "advancedAccountScopes": "Account permissions",
      "advancedAutoRefresh": "Auto-renew sign-in",
      "advancedRequestTimeoutMs": "Request timeout ms (account.requestTimeoutMs)",
      "advancedDeviceName": "Device name (account.deviceName)",
      "advancedBoolOn": "On",
      "advancedBoolOff": "Off",
      "aboutPackage": "Package",
      "aboutHost": "Minimum host",
      "aboutHostValue": "Current compatible version",
      "aboutBuild": "Build",
      "aboutBuildValue": "Single-file client",
      "aboutCompat": "Compatibility",
  "aboutCompatValue": ">=0.3.0-rc.2 (verified 0.4.0-rc.2)",
      "aboutRuntimeTitle": "Runtime diagnostics",
      "aboutRuntimeConfigEditor": "Service connection",
      "aboutRuntimeLastSync": "Last catalog sync error",
      "aboutRuntimeAvailable": "Available",
      "aboutRuntimeUnavailable": "Unavailable",
      "aboutSlotStatus": "Sidebar entry status",
      "aboutSlotRegistered": "Registered",
      "aboutSlotUnregistered": "Not registered",
      "aboutSlotUnsupported": "Not supported by host",
      "aboutSlotHint": "Derived from host sidebar slot availability, the sidebar entry switch, and the current registration state.",
      "aboutDiagnosticsTitle": "Diagnostics",
      "aboutDiagnosticsHint": "Contains only version, feature switches and account status — never any API key.",
      "aboutCopyDiagnostics": "Copy diagnostics",
      "aboutCopied": "Copied",
      "aboutCopyFailed": "Copy failed",
      "compatErrorTitle": "CxTS Hub console failed to render",
      "compatErrorHint": "Plugin version {version} cannot be shown right now. Retry; if it persists, update or reinstall the plugin.",
      "compatErrorRetry": "Retry",
      "aboutAccountPhase": "Account phase",
      "aboutAccountUser": "User",
      "aboutAccountRole": "Role",
      "aboutAccountScopes": "Permissions",
      "aboutModels": "Generation models",
      "aboutModelsCount": "Video {video} · Image {image}",
      "aboutModelsLoading": "Loading",
      "aboutModelsError": "Load failed",
      "aboutSidebarEntry": "Sidebar entry switch",
      "aboutSidebarEntryOn": "On",
      "aboutSidebarEntryOff": "Off",
      "aboutConfig": "Plugin config",
      "aboutConfigOk": "Loaded",
      "aboutConfigLoading": "Loading",
      "aboutConfigError": "Read failed ({code})",
      "errorConsoleSaveInvalid": "Could not save. Check the settings.",
      "errorConsoleSaveUnavailable": "Could not save. Try again later.",
      "errorConsoleSaveRow": "Could not save. Refresh and try again.",
      "errorConsoleSaveFailed": "Could not save. Try again later.",
      "overviewRefresh": "Refresh",
      "overviewRefreshing": "Refreshing…",
      "overviewLoading": "Loading overview…",
      "overviewLoadError": "Could not load overview: ",
      "overviewRetry": "Retry",
      "overviewSignedOutKpi": "Sign in to see today’s usage and the 7-day trend.",
      "overviewSignedOutBalance": "Sign in to view balance and quota.",
      "overviewSignedOutTrend": "Sign in to see the 7-day usage trend.",
      "overviewTrendNoDataHint": "No spend recorded in this range yet.",
      "overviewTrendChartLabel": "7-day spend bar chart",
      "overviewTrendLegend": "Tokens",
      "overviewKpiCacheFormula": "Share of input tokens served from cache",
      "overviewDataCaliber": "Model, usage, and creation data come from CxTS.",
      "overviewUpdatedAt": "Updated",
      "overviewBalanceTitle": "Usage",
      "overviewBalanceAvailable": "Available balance",
      "overviewBalanceQuota": "Top-up balance",
      "overviewBalanceGift": "Gift balance",
      "overviewBalanceUsed": "Total spend",
      "overviewBalanceGiftExpires": "Gift balance expires",
      "overviewServiceVideo": "Video generation",
      "overviewServiceImage": "Image generation",
      "overviewServiceReady": "Ready",
      "overviewServiceNotReady": "Not ready",
      "usageRangeGroupLabel": "Time range",
      "usageRange1": "Today",
      "usageRange7": "Last 7 days",
      "usageRange30": "Last 30 days",
      "usageRange90": "Last 90 days",
      "usageKpiRequests": "API requests",
      "usageKpiTokens": "Tokens",
      "usageKpiCacheHit": "Cache hit rate",
      "usageKpiCost": "Spend",
      "usageTokenBreakdown": "Input {prompt} · Cached {cached} · Output {completion}",
      "usageLoading": "Loading usage…",
      "usageLoadError": "Could not load usage: ",
      "usageRetry": "Retry",
      "usageRefresh": "Refresh",
      "usageRefreshing": "Refreshing…",
      "usageNeedSignIn": "Sign in to view usage details.",
      "usageEmptyTitle": "No usage yet",
      "usageNoDataHint": "Try another range or refresh later.",
      "usageChartTitle": "Spend",
      "usageChartLabel": "Daily spend bar chart",
      "usageLegendInput": "Input",
      "usageLegendCached": "Cached",
      "usageLegendOutput": "Output",
      "usageModelsTitle": "Model breakdown",
      "usageModelsEmpty": "No model usage in this range.",
      "usageCsvDate": "Date",
      "usageCsvModel": "Model",
      "usageCsvRequests": "Requests",
      "usageCsvPromptTokens": "Input tokens",
      "usageCsvCachedTokens": "Cached tokens",
      "usageCsvCompletionTokens": "Output tokens",
      "usageCsvAmountCny": "Spend",
      "usageExportCsv": "Export",
      "usageCsvExported": "CSV exported.",
      "usageCsvFailed": "CSV export failed. Try again.",
      "usageCaliberTitle": "Usage",
      "usageCaliberNote": "Spend is the actual amount charged, including gift-balance offsets.",
      "usageUpdatedAt": "Updated",
      "modelsHintPhaseB": "Review capabilities, pricing, and availability.",
      "modelsEmptyPhaseB": "No models available.",
      "modelsLoadError": "Could not load models: ",
      "modelsRetry": "Retry",
      "modelsReload": "Refresh",
      "modelsGuestNote": "View models and pricing without signing in; sign in to generate.",
      "modelsSearchLabel": "Search",
      "modelsSearchPlaceholder": "Search model name or ID",
      "modelsFilterTypeLabel": "Type",
      "modelsTypeAll": "All",
      "modelsTypeChat": "Chat",
      "modelsTypeVideo": "Video",
      "modelsTypeImage": "Image",
      "modelsFilterVisibilityLabel": "Status",
      "modelsVisibilityAll": "All",
      "modelsVisibilityEnabled": "On",
      "modelsVisibilityDisabled": "Off",
      "modelsCounts": "Chat {chat} · Video {video} · Image {image}",
      "modelsNoMatch": "No matching models",
      "modelsReadOnly": "View only",
      "modelsNoSelection": "Select a model to view details",
      "modelsContextWindow": "Context window",
      "modelsMaxOutputTokens": "Max output",
      "modelsInputModalities": "Input modalities",
      "modelsReasoningEfforts": "Reasoning efforts",
      "modelsMaxDuration": "Max duration (s)",
      "modelsCapabilitiesUnavailable": "Model capability details are unavailable.",
      "modelsPricingTitle": "Pricing",
      "modelsPriceUnit": "Billing unit",
      "modelsOfficialPrice": "Official",
      "modelsPlatformPrice": "Platform",
      "modelsPriceDiscount": "Discount",
      "modelsPriceInput": "Input",
      "modelsPriceCachedInput": "Cached input",
      "modelsPriceOutput": "Output",
      "modelsPricingUnconfigured": "No price yet",
      "modelsTierName": "Tier",
      "modelsTierListPrice": "List price (CNY)",
      "modelsTierSellerPrice": "Platform price (CNY)",
      "modelsTierAmountDisplay": "Display price",
      "modelsNoTiers": "No published pricing tiers",
      "modelsVisibilityHint": "Drag the handle to reorder; chat models can be toggled.",
      "modelsVisibilitySaveFailed": "Saving model visibility failed: ",
      "modelsVisibilitySwitchLabel": "Toggle availability for {name}",
      "modelsSyncCatalog": "Sync now",
      "modelsSyncing": "Syncing…",
      "modelsSyncDone": "Synced: chat {chat} · video {video} · image {image}",
      "modelsSyncFailed": "Sync failed: ",
      "modelsReadOnlyHint": "View only.",
      "modelsProvider": "Provider",
      "modelsReleaseId": "Catalog release",
      "modelsUpdatedAt": "Updated",
      "errorModelsSaveInvalid": "Could not save. Check the settings.",
      "errorModelsSaveUnavailable": "Could not save. Try again later.",
      "errorModelsSaveRow": "Could not save. Refresh and try again.",
      "errorModelsSaveFailed": "Could not save. Try again later.",
      "errorModelsCatalogDisabled": "Model catalog sync is off.",
      "errorModelsSyncFailed": "Catalog sync failed. Try again later.",
      "aboutDescription": "Model sync, usage, image and video generation, and composer enhancements.",
      "aboutCapabilitiesLabel": "Highlights",
      "aboutCapabilitiesValue": "Model sync · Usage · Image · Video · Composer",
      "usageGuestHint": "Sign in to view token usage and spend details.",
      "modelsVisibilityLabel": "Availability",
      "modelsDragHandle": "Drag to reorder (press ↑ / ↓ when focused)",
      "modelsDragHandleLabel": "Reorder {name}",
      "modelsResetOrder": "Reset order",
      "modelsOrderSaving": "Saving order…",
      "modelsOrderSaveFailed": "Could not save the order. Try again.",
      "settingsOpenConsole": "Open CxTS Hub",
      "composerAccountFallback": "Account",
      "composerAccountUnavailable": "Offline",
      "composerAccountPopoverTitle": "Account and usage",
      "composerConnected": "Connected",
      "composerConnecting": "Connecting…",
      "composerDisconnected": "Connection issue",
      "composerStatusError": "Could not load account status.",
      "composerOverviewError": "Could not load account data.",
      "composerCurrentModel": "Current model",
      "composerOpenUsage": "View usage",
      "composerRefresh": "Refresh",
      "timeTierPeakShort": "Peak",
      "timeTierOffPeakShort": "Off-peak",
      "timeTierPeakHint": "Currently peak hours",
      "timeTierOffPeakHint": "Currently off-peak",
      "studioRefreshHistory": "Refresh",
      "overviewPermanentLoginHint": "Plugin sign-in stays valid",
      "overviewServiceCatalogDesc": "Keeps models in sync with the platform catalog.",
      "overviewServiceDiscountDesc": "Shows platform discounts beside model names.",
      "overviewServiceComposerDesc": "Shows your account, balances and usage while a CxTS model is selected.",
      "overviewTrendMetaRequests": "Requests {count}",
      "overviewTrendMetaTokens": "Tokens {count}",
      "usageBalanceHelp": "API calls use your balance; see the docs for details.",
      "usageBalanceHelpPrefix": "API calls use your balance; if you have questions, ",
      "usageBalanceHelpLink": "view docs",
      "usageBalanceHelpSuffix": ".",
      "usageGiftHelp": "API calls use gift balance first; when it runs out, top-up balance is used.",
      "usageGiftExpiry": "Gift balance valid until {date}",
      "usageTopup": "Top up",
      "usagePageTitle": "Usage",
      "usageTimezoneNote": "Calendar days in Asia/Shanghai",
      "usageTrendByModel": "Call type",
      "usageOtherSegment": "Other",
      "modelsPricePeak": "Peak hours",
      "modelsPriceOffPeak": "Off-peak",
      "modelsPriceCurrent": "Current",
      "modelsOfficialTierLine": "Official: input {input} · cached {cached} · output {output}",
      "modelsTimedChip": "Peak / off-peak billing",
      "modelsHolidayOffPeak": "Holidays are billed as off-peak",
      "modelsPeakSchedule": "Peak hours: {days} {windows} ({timezone})",
      "modelsWeekdayEveryDay": "Every day",
      "modelsWeekdayJoin": ", ",
      "modelsWeekday1": "Mon",
      "modelsWeekday2": "Tue",
      "modelsWeekday3": "Wed",
      "modelsWeekday4": "Thu",
      "modelsWeekday5": "Fri",
      "modelsWeekday6": "Sat",
      "modelsWeekday7": "Sun",
      "aboutCardTitle": "About",
      "aboutEntry": "Sidebar entry",
      "aboutEntryShown": "Shown in sidebar",
      "aboutEntryHidden": "Hidden (enable in settings)",
      "aboutLinkModels": "Model catalog",
      "aboutLinkHelp": "Help docs",
      "aboutLinkUsage": "Usage details",
      "aboutDiagCatalog": "Catalog sync",
      "aboutDiagDiscount": "Model discounts",
      "aboutDiagComposer": "Composer account & balance",
      "aboutSignedIn": "Signed in",
      "aboutSignedOut": "Not signed in",
      "aboutLastRefresh": "Last refreshed",
      "aboutOpenedAt": "Page opened",
      "aboutDiagAutoLogin": "Auto-login diagnostics",
      "usageModelRequestsSeries": "Requests",
      "studioImagePromptLabel": "Prompt",
      "studioVideoPromptLabel": "Prompt",
      "studioImagePromptPlaceholder": "Describe the image you want to generate, e.g. a cyberpunk fox running under the stars...",
      "studioVideoPromptPlaceholder": "Describe the video you want to generate, e.g. an aerial timelapse of a snowy mountain sunrise...",
      "studioImageRefLabel": "Reference image (image-to-image, up to {max})",
      "studioRatioAdaptiveHint": "Adaptive ratio is available with reference images when supported by the server.",
      "studioSeedImageLabel": "Random seed (optional, for reproduction)",
      "studioVideoNegativeLabel": "Negative prompt (optional)",
      "studioEmptyTitleImage": "Ready to generate image",
      "studioEmptyTitleVideo": "Ready to generate video",
      "usageKpiSeconds": "Seconds",
      "usageKpiImages": "Images",
      "usageKeyFilterLabel": "API Key filter",
      "usageKeyAll": "All",
      "usageKeySearchPlaceholder": "Search API Key...",
      "usageKeyNoMatch": "No matching API key",
      "usageTrendByApiKey": "API Key",
      "commonNoData": "No data",
      "modelsPeakValleyNote": "This model is billed by peak/off-peak windows; peak and off-peak prices differ. Current tier: {current}."
    }

    const SCOPE_KEYS = [
      ['catalog:read', 'scopeCatalogRead'],
      ['video:write', 'scopeVideoWrite'],
      ['admin:read', 'scopeAdminRead'],
      ['admin:write', 'scopeAdminWrite'],
    ]

    const ERROR_KEYS = {
      invalid_api_key: 'errorInvalidApiKey',
      invalid_key: 'errorInvalidApiKey',
      api_key_not_found: 'errorInvalidApiKey',
      api_key_expired: 'errorApiKeyExpired',
      api_key_disabled: 'errorApiKeyExpired',
      invalid_credentials: 'errorInvalidCredentials',
      invalid_token: 'errorInvalidCredentials',
      invalid_grant: 'errorInvalidCredentials',
      unauthorized: 'errorInvalidCredentials',
      account_disabled: 'errorAccountDisabled',
      account_merged: 'errorAccountMerged',
      account_access_denied: 'errorAccountAccessDenied',
      invalid_scope: 'errorPermission',
      admin_scope_forbidden: 'errorAdminScope',
      permission_denied: 'errorPermission',
      forbidden: 'errorPermission',
      too_many_requests: 'errorRateLimited',
      slow_down: 'errorRateLimited',
      rate_limited: 'errorRateLimited',
      network_error: 'errorNetwork',
      timeout: 'errorTimeout',
      api_base_invalid: 'errorApiBase',
      api_unavailable: 'errorApiBaseMissing',
      server_error: 'errorBackend',
      plugin_auth_unavailable: 'errorBackend',
      credentials_unavailable: 'errorCredentials',
      credentials_error: 'errorCredentials',
      missing_api_key: 'errorMissingApiKey',
      missing_identifier: 'errorMissingIdentifier',
      host_network_error: 'errorHostNetwork',
      host_unavailable: 'errorHostUnavailable',
      host_unauthorized: 'errorHostUnauthorized',
      invalid_response: 'errorInvalidResponse',
      internal_error: 'errorInternal',
      config_editor_unavailable: 'errorConsoleSaveUnavailable',
      hub_row_unavailable: 'errorConsoleSaveRow',
      config_write_failed: 'errorConsoleSaveFailed',
      // Hub Studio video errors (Host whitelist + CxTS video API).
      not_signed_in: 'errorStudioSignIn',
      scope_required: 'errorStudioScope',
      playground_api_key_required: 'studioApiKeyRequired',
      playground_api_key_invalid: 'errorStudioApiKeyInvalid',
      playground_api_key_forbidden: 'errorStudioApiKeyForbidden',
      playground_api_key_disabled: 'errorStudioApiKeyDisabled',
      playground_api_key_expired: 'errorStudioApiKeyExpired',
      playground_api_key_exhausted: 'errorStudioApiKeyExhausted',
      catalog_unavailable: 'errorStudioCatalog',
      video_model_unsupported: 'errorStudioModel',
      video_resolution_unsupported: 'errorStudioResolution',
      video_duration_out_of_range: 'errorStudioDuration',
      invalid_ratio: 'errorStudioRatio',
      invalid_media: 'errorStudioMedia',
      video_media_unsupported: 'errorStudioMediaUnsupported',
      video_media_limit_exceeded: 'errorStudioMediaLimit',
      invalid_prompt: 'errorStudioPrompt',
      invalid_seed: 'errorStudioSeed',
      draft_unsupported: 'errorStudioDraft',
      invalid_task_id: 'errorStudioTaskId',
      task_not_found: 'errorStudioTaskNotFound',
      task_forbidden: 'errorStudioTaskForbidden',
      video_cancel_unsupported: 'errorStudioCancelUnsupported',
      video_upstream_failed: 'errorStudioUpstream',
      video_price_unavailable: 'errorStudioPrice',
      image_input_not_priced: 'errorStudioImageInput',
      image_input_limit_exceeded: 'errorStudioImageLimit',
      video_image_input_unsupported: 'errorStudioImageInput',
      video_request_failed: 'errorStudioRequest',
      // Hub Studio image errors (Host whitelist + CxTS image API).
      image_model_unsupported: 'errorStudioModel',
      image_size_unsupported: 'errorStudioImageSize',
      image_count_out_of_range: 'errorStudioImageCount',
      image_ratio_unsupported: 'errorStudioImageRatio',
      image_output_format_unsupported: 'errorStudioOutputFormat',
      image_param_unsupported: 'errorStudioParamUnsupported',
      image_reference_invalid: 'errorStudioReference',
      playground_reference_too_large: 'errorStudioReferenceBudget',
      image_upstream_failed: 'errorStudioUpstream',
      image_price_unavailable: 'errorStudioPrice',
      image_cancel_unsupported: 'errorStudioCancelUnsupported',
      task_query_failed: 'errorStudioUpstream',
    }

    const NOTICE_KEYS = {
      token_expired: 'noticeTokenExpired',
      token_revoked: 'noticeTokenRevoked',
      api_base_changed: 'noticeApiBaseChanged',
      profile_unavailable: 'noticeProfileUnavailable',
      refresh_failed: 'noticeRefreshFailed',
      account_disabled: 'noticeAccountDisabled',
      credentials_unavailable: 'noticeCredentialsUnavailable',
      credentials_error: 'noticeCredentialsUnavailable',
      api_base_invalid: 'noticeApiBaseInvalid',
      revoke_failed: 'noticeLogoutWarning',
    }

    const CSS = [
      '.cxts-hub-panel{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;color:var(--dsw-alias-label-primary,#0f1115);font-size:13px;line-height:1.5;min-width:0;min-height:0;max-height:100%;height:100%;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable}',
      '.cxts-hub-lead{display:flex;flex-direction:column;gap:2px}',
      '.cxts-hub-title{margin:0;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-sub{margin:0;font-size:13px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-card{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#ffffff);border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:10px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px}',
      '.cxts-hub-card-title{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;margin:0;font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-badge{display:inline-flex;align-items:center;flex:none;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:500;line-height:17px;background:var(--dsw-alias-bg-module-platform,#f1f2f4);color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-badge--ok{color:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-badge--pending{color:var(--dsw-alias-state-warn-label,#b45309)}',
      '.cxts-hub-badge--danger{color:var(--dsw-alias-state-critical-primary,#dc2626)}',
      '.cxts-hub-badge--muted{color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-rows{display:flex;flex-direction:column}',
      '.cxts-hub-row{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding-top:8px;margin-top:8px;border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1))}',
      '.cxts-hub-rows>.cxts-hub-row:first-child{padding-top:0;margin-top:0;border-top:0}',
      '.cxts-hub-row-label{flex:none;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-row-value{color:var(--dsw-alias-label-primary,#0f1115);text-align:right;overflow-wrap:anywhere}',
      '.cxts-hub-row-value--mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}',
      '.cxts-hub-hint{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-notice{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-state-warn-label,#b45309)}',
      '.cxts-hub-notice--error{color:var(--dsw-alias-state-critical-primary,#dc2626)}',
      '.cxts-hub-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}',
      '.cxts-hub-chip{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:999px;padding:1px 8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap}',
      '.cxts-hub-chip--ok{border-color:var(--dsw-alias-state-success-primary,#16a34a);color:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-switch{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-switch-track{position:relative;display:inline-block;width:30px;height:18px;border-radius:999px;background:var(--dsw-alias-brand-primary,#2563eb);opacity:.55}',
      '.cxts-hub-switch-knob{position:absolute;top:2px;right:2px;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground,#ffffff)}',
      '.cxts-hub-btn{appearance:none;font:inherit;font-size:12px;font-weight:500;line-height:18px;padding:3px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-module-platform,#f1f2f4);color:var(--dsw-alias-label-secondary,#4b5563);cursor:pointer;align-self:flex-start}',
      '.cxts-hub-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l1,rgba(0,0,0,.2))}',
      '.cxts-hub-btn:disabled{color:var(--dsw-alias-label-tertiary,#81858c);cursor:not-allowed;opacity:.7}',
      '.cxts-hub-btn--primary{border-color:var(--dsw-alias-brand-primary,#2563eb);background:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-label-primary-foreground,#ffffff)}',
      '.cxts-hub-btn--danger{border-color:var(--dsw-alias-state-critical-primary,#dc2626);color:var(--dsw-alias-state-critical-primary,#dc2626);background:transparent}',
      '.cxts-hub-actions{display:flex;flex-wrap:wrap;gap:8px}',
      '.cxts-hub-tabs{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:8px;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1))}',
      '.cxts-hub-tab{appearance:none;font:inherit;font-size:12px;font-weight:500;line-height:18px;padding:3px 12px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-tertiary,#81858c);cursor:pointer}',
      '.cxts-hub-tab:hover:not(:disabled){color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-tab--active{border-color:var(--dsw-alias-brand-primary,#2563eb);background:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-label-primary-foreground,#ffffff)}',
      '.cxts-hub-tab:disabled{cursor:not-allowed;opacity:.7}',
      '.cxts-hub-form{display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-field{display:flex;flex-direction:column;gap:4px}',
      '.cxts-hub-field-label{font-size:12px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-input{font:inherit;font-size:13px;line-height:20px;padding:6px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.15));background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);box-sizing:border-box;width:100%}',
      '.cxts-hub-input:focus{outline:2px solid var(--dsw-alias-brand-primary,#2563eb);outline-offset:0}',
      '.cxts-hub-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;overflow-wrap:anywhere}',
      '.cxts-hub-modules{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:0;padding:0;list-style:none}',
      '.cxts-hub-module{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}',
      '.cxts-hub-module-head{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%}',
      '.cxts-hub-module-name{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-module-note{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-detail{display:flex;flex-direction:column;gap:10px}',
      '.cxts-hub-detail-head{display:flex;align-items:center;justify-content:space-between;gap:10px}',
      '.cxts-hub-studio{scroll-margin-top:16px}',
      '.cxts-hub-card-head-extra{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
      '.cxts-hub-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}',
      '.cxts-hub-select{appearance:auto}',
      '.cxts-hub-select-field{position:relative;width:100%;min-width:0;box-sizing:border-box}',
      '.cxts-hub-select-button{appearance:none;display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:36px;padding:7px 10px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}',
      '.cxts-hub-select-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2563eb);outline-offset:0}',
      '.cxts-hub-select-button:disabled{opacity:.55;cursor:default}',
      '.cxts-hub-select-value{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cxts-hub-select-caret{flex:none;font-size:10px;line-height:1;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-select-prefix{flex:none;font-size:13px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap}',
      '.cxts-hub-select-menu{position:absolute;top:calc(100% + 4px);left:0;z-index:100;min-width:100%;max-width:min(360px,86vw);max-height:260px;box-sizing:border-box;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:4px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;background:var(--dsw-alias-bg-layer-2,#ffffff);box-shadow:0 8px 24px rgba(15,23,42,.16)}',
      '.cxts-hub-select-option{appearance:none;display:block;width:100%;box-sizing:border-box;padding:7px 10px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cxts-hub-select-option:hover{background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-select-option.is-active{background:var(--dsw-alias-bg-module-platform,#f5f4f1);color:var(--dsw-alias-brand-primary,#2563eb);font-weight:500}',
      '.cxts-hub-select-field--compact{display:inline-flex;width:auto;min-width:0}',
      '.cxts-hub-select-field--compact .cxts-hub-select-button{width:auto;min-height:0;padding:0;border:0;background:transparent;font-size:13px;font-weight:500;line-height:18px;gap:4px}',
      '.cxts-hub-select-field--compact .cxts-hub-select-menu{left:auto;right:0;min-width:140px}',
      '.cxts-hub-media-row .cxts-hub-select-field{width:auto;flex:none;min-width:110px}',
      '.cxts-hub-textarea{min-height:68px;resize:vertical;line-height:1.5}',
      '.cxts-hub-check{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-inline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.cxts-hub-media{display:flex;flex-direction:column;gap:6px}',
      '.cxts-hub-media-row{display:flex;align-items:center;gap:6px}',
      '.cxts-hub-media-row .cxts-hub-select{flex:none;width:auto}',
      '.cxts-hub-subcard{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-quote{border-top:1px dashed var(--dsw-alias-border-l2,rgba(0,0,0,.15));padding-top:8px;margin-top:2px;display:flex;flex-direction:column;gap:6px}',
      '.cxts-hub-task{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}',
      '.cxts-hub-task-head{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.cxts-hub-studio-body{display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-images{display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-image-row{display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap}',
      '.cxts-hub-image{max-width:220px;max-height:220px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-2,#ffffff);object-fit:contain}',
      '.cxts-hub-link{color:var(--dsw-alias-brand-primary,#2563eb);font-size:12px;overflow-wrap:anywhere}',
      '.cxts-hub-divider{border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));margin:2px 0}',
      '.cxts-hub-playground{background:var(--dsw-alias-bg-layer-1,#ffffff);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;padding:0;min-width:0;width:100%}',
      '.cxts-hub-studio-tab{width:100%;min-width:0}',
      '.cxts-hub-studio-gate{padding:16px 18px}',
      '.cxts-hub-studio{padding:16px 18px}',
      '.cxts-hub-studio-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:0 2px}',
      '.cxts-hub-studio-head-main{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0;flex:1}',
      '.cxts-hub-studio-title{margin:0;font-size:20px;line-height:28px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-studio-history{appearance:none;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 4px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-brand-primary,#2563eb);font:inherit;font-size:13px;line-height:20px;font-weight:500;cursor:pointer;white-space:nowrap}',
      '.cxts-hub-studio-history:hover:not(:disabled){text-decoration:underline}',
      '.cxts-hub-studio-history:disabled{opacity:.45;cursor:default}',
      '.cxts-hub-studio-history svg{display:block;flex:none}',
      '.cxts-hub-btn--ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-brand-primary,#2563eb);font-weight:600;padding:4px 10px}',
      '.cxts-hub-btn--ghost:hover:not(:disabled){background:var(--dsw-alias-bg-module-platform,#f1f2f4);border-color:transparent}',
      '.cxts-hub-btn--secondary{border-color:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-brand-primary,#2563eb);background:transparent;font-weight:600}',
      '.cxts-hub-tabs--segmented{display:inline-flex;flex-wrap:wrap;gap:4px;padding:4px;border:0;border-radius:10px;background:var(--dsw-alias-bg-module-platform,#f1f2f4);align-self:flex-start}',
      '.cxts-hub-tabs--segmented .cxts-hub-tab{padding:5px 16px;border-radius:6px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-tabs--segmented .cxts-hub-tab--active{background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-brand-primary,#2563eb);font-weight:600;border-color:transparent;box-shadow:0 1px 2px rgba(0,0,0,.06)}',
      '.cxts-hub-studio-layout{display:grid;grid-template-columns:280px minmax(0,1fr);gap:0;align-items:stretch;min-height:520px;width:100%}',
      '.cxts-hub-studio-params{display:flex;flex-direction:column;gap:18px;padding:18px 16px;border-right:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));min-width:0}',
      '.cxts-hub-studio-result{display:flex;flex-direction:column;gap:12px;padding:18px 20px;min-width:0;flex:1}',
      '@media (max-width:820px){.cxts-hub-studio-layout{grid-template-columns:1fr}.cxts-hub-studio-params{border-right:0;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1))}.cxts-hub-studio-result{padding:14px 16px}}',
      '.cxts-hub-studio-params .cxts-hub-field{gap:6px}',
      '.cxts-hub-studio-apikey{gap:6px}',
      '.cxts-hub-studio-params .cxts-hub-field-label{font-size:13px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-field-helper{display:block;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c);margin-top:2px}',
      '.cxts-hub-studio-params .cxts-hub-input{min-height:36px;font-size:13px;line-height:20px;padding:7px 10px;background:var(--dsw-alias-bg-layer-2,#ffffff);border-radius:8px}',
      '.cxts-hub-studio-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(56px,1fr));gap:6px;min-width:0}',
      '.cxts-hub-studio-option{appearance:none;display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:5px 8px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:8px;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-secondary,#4b5563);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}',
      '.cxts-hub-studio-option:hover{border-color:var(--dsw-alias-border-l1,rgba(0,0,0,.2))}',
      '.cxts-hub-studio-option.is-active{border-color:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-brand-primary,#2563eb);font-weight:500;box-shadow:none}',
      '.cxts-hub-studio-options--segmented{grid-template-columns:repeat(2,minmax(0,1fr));gap:2px;padding:2px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-studio-options--segmented .cxts-hub-studio-option{min-height:30px;border-color:transparent;border-radius:6px;background:transparent}',
      '.cxts-hub-studio-options--segmented .cxts-hub-studio-option:hover{border-color:transparent;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-studio-options--segmented .cxts-hub-studio-option.is-active{border-color:transparent;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-brand-primary,#2563eb);box-shadow:none}',
      '.cxts-hub-studio-params .cxts-hub-textarea{min-height:92px;line-height:20px}',
      '.cxts-hub-studio-params .cxts-hub-grid{gap:10px}',
      '.cxts-hub-studio-submit{display:flex;width:100%;margin-top:4px}',
      '.cxts-hub-studio-submit .cxts-hub-btn{flex:1;width:100%;min-height:40px;font-size:14px;font-weight:600;border-radius:8px;justify-content:center;text-align:center}',
      '.cxts-hub-studio-params .cxts-hub-actions .cxts-hub-btn{min-height:30px}',
      '.cxts-hub-draft-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;border-top:1px dashed var(--dsw-alias-border-l2,rgba(0,0,0,.15));padding-top:8px}',
      '.cxts-hub-dropped{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;border:1px solid var(--dsw-alias-state-warn-label,rgba(180,83,9,.35));border-radius:8px;padding:8px 10px;font-size:12px;line-height:17px;color:var(--dsw-alias-state-warn-label,#b45309);background:transparent}',
      '.cxts-hub-dropped .cxts-hub-btn{min-height:24px;padding:2px 8px;font-size:11px}',
      '.cxts-hub-ref{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.cxts-hub-dropzone{appearance:none;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;min-height:96px;padding:12px 10px;box-sizing:border-box;border-radius:8px;border:1px dashed var(--dsw-alias-border-l1,rgba(0,0,0,.22));background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-secondary,#4b5563);cursor:pointer;text-align:center;width:100%;transition:border-color 120ms ease,background-color 120ms ease}',
      '.cxts-hub-dropzone:hover,.cxts-hub-dropzone.is-over{border-color:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-dropzone.is-busy{opacity:.7;cursor:progress}',
      '.cxts-hub-dropzone-icon{display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary,#6b7280);line-height:0;margin-bottom:2px}',
      '.cxts-hub-dropzone-title{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-dropzone-hint{display:block;max-width:220px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#81858c);text-align:center;white-space:normal}',
      '.cxts-hub-ref > .cxts-hub-btn{align-self:flex-start;min-height:28px;padding:3px 10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#4b5563);font-size:12px;font-weight:500}',
      '.cxts-hub-ref > .cxts-hub-btn:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-brand-primary,#2563eb);background:transparent}',
      '.cxts-hub-ref-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
      '.cxts-hub-ref-thumb{position:relative;padding-top:100%;border-radius:6px;overflow:hidden;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:var(--dsw-alias-bg-module-platform,#f1f2f4)}',
      '.cxts-hub-ref-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}',
      '.cxts-hub-ref-remove{position:absolute;top:3px;right:3px;width:20px;height:20px;padding:0;line-height:16px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.15));background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-secondary,#4b5563);font-size:12px;cursor:pointer}',
      '.cxts-hub-ref-footer{font-size:12px;line-height:17px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-inline-row{display:flex;align-items:center;gap:6px}',
      '.cxts-hub-inline-row .cxts-hub-input{flex:1;min-width:0}',
      '.cxts-hub-inline-row .cxts-hub-btn{flex:none;min-height:32px}',
      '.cxts-hub-hidden-file{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;clip:rect(0 0 0 0)}',
      '.cxts-hub-media-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.cxts-hub-media-row.is-over{outline:1px dashed var(--dsw-alias-brand-primary,#2563eb);outline-offset:2px;border-radius:8px}',
      '.cxts-hub-media-url{flex:1;min-width:120px}',
      '.cxts-hub-media-uploaded{display:inline-flex;align-items:center;gap:6px;flex:1;min-width:120px}',
      '.cxts-hub-media-thumb{width:34px;height:34px;border-radius:6px;object-fit:cover;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));flex:none}',
      '.cxts-hub-media-row .cxts-hub-btn{flex:none;min-height:28px;padding:2px 8px;font-size:11px}',
      '.cxts-hub-advanced{display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-quote{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff);padding:12px 14px;margin:0;display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-task{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff);padding:12px 14px;display:flex;flex-direction:column;gap:8px}',
      '.cxts-hub-task--replay{border-style:dashed}',
      '.cxts-hub-task-head{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.cxts-hub-images{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}',
      '.cxts-hub-image-row{display:flex;flex-direction:column;gap:8px;min-width:0}',
      '.cxts-hub-image{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-module-platform,#f1f2f4)}',
      '.cxts-hub-result-empty{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:300px;text-align:center;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-result-empty-icon{display:inline-flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:999px;background:var(--dsw-alias-bg-module-platform,#f5f4f1);border:0;color:var(--dsw-alias-brand-primary,#2563eb);line-height:0}',
      '.cxts-hub-result-empty-icon svg{display:block}',
      '.cxts-hub-result-empty-title{margin:6px 0 0;font-size:13px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-result-empty-hint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-drawer-backdrop{position:fixed;inset:0;z-index:1400;background:rgba(15,17,21,.36);display:flex;justify-content:flex-end}',
      '.cxts-hub-drawer{width:min(480px,100vw);height:100%;box-sizing:border-box;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);display:flex;flex-direction:column;gap:12px;padding:20px;box-shadow:-8px 0 24px rgba(0,0,0,.12);overflow:hidden}',
      '.cxts-hub-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '.cxts-hub-drawer-title{margin:0;font-size:18px;line-height:26px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-drawer-actions{display:flex;align-items:center;gap:4px}',
      '.cxts-hub-history-hint{padding:8px 12px;border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f1f2f4);color:var(--dsw-alias-label-secondary,#4b5563);font-size:12px;line-height:17px}',
      '.cxts-hub-history-list{display:flex;flex-direction:column;gap:12px;overflow-y:auto;flex:1;min-height:0;padding-right:2px}',
      '.cxts-hub-history-card{display:flex;align-items:flex-start;gap:12px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;padding:12px}',
      '.cxts-hub-history-thumb{width:64px;height:64px;flex:none;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-module-platform,#f1f2f4);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-history-img{width:100%;height:100%;object-fit:cover;display:block}',
      '.cxts-hub-history-kind{font-size:11px;font-weight:600;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-history-main{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}',
      '.cxts-hub-history-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.cxts-hub-history-model{font-size:14px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary,#0f1115);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}',
      '.cxts-hub-history-time{font-size:12px;line-height:17px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-history-prompt{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#4b5563);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}',
      '.cxts-hub-history-actions{margin-top:2px;gap:6px}',
      '.cxts-hub-history-actions .cxts-hub-btn{min-height:28px;padding:2px 10px}',
      '.cxts-hub-history-empty{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;padding:40px 8px;text-align:center;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-history-empty--warn{color:var(--dsw-alias-state-warn-label,#b45309)}',
      '.cxts-hub-history-empty--error{color:var(--dsw-alias-state-critical-primary,#dc2626)}',
      '.cxts-hub-history-replay{color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-model-label{display:inline-flex;align-items:center;gap:8px;min-width:0;max-width:100%;vertical-align:baseline}',
      '.cxts-hub-model-label--option{width:100%;justify-content:space-between}',
      '.cxts-hub-model-label-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
      '.cxts-hub-model-label-badge{flex:none;font-size:11px;line-height:16px;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-model-label-badge--info{color:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-model-label-badge--success{color:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-model-label-badge--warning{color:var(--dsw-alias-state-warn-label,#b45309)}',
      '.cxts-hub-composer-account{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cxts-hub-composer-account-name{overflow:hidden;text-overflow:ellipsis;max-width:160px}',
      '.cxts-hub-composer-account-balance{flex:none;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-ratio-options{display:flex;flex-wrap:wrap;gap:6px}',
      '.cxts-hub-ratio-option{appearance:none;font:inherit;font-size:12px;line-height:18px;min-height:32px;padding:5px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);cursor:pointer}',
      '.cxts-hub-ratio-option--active{border-color:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-ref-note{margin:2px 0 0;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-billing-notice{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0;padding:8px 12px;border-radius:8px;font-size:12px;line-height:18px;background:rgba(255,138,75,.1);color:var(--dsw-alias-state-warn-label,#8f390f)}',
      '.cxts-hub-billing-link{color:inherit;font-weight:600;text-decoration:underline;text-underline-offset:2px;cursor:pointer}',
      '.cxts-hub-billing-link--plain{font-weight:500;text-decoration:none;cursor:default}',
      '.cxts-hub-generating{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:240px;padding:24px 12px;text-align:center;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff)}',
      '.cxts-hub-spinner{display:inline-block;flex:none;width:32px;height:32px;color:var(--dsw-alias-label-secondary,#6b7280);animation:cxts-hub-spin .8s linear infinite;vertical-align:middle;line-height:0}',
      '.cxts-hub-spinner svg{display:block;width:100%;height:100%}',
      '@keyframes cxts-hub-spin{to{transform:rotate(360deg)}}',
      '.cxts-hub-generating-label{margin:0;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-progress{width:min(280px,85%);height:6px;border-radius:999px;background:var(--dsw-alias-bg-module-platform,#f1f2f4);overflow:hidden}',
      '.cxts-hub-progress-bar{display:block;height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary,#2563eb);transition:width 200ms ease}',
      '.cxts-hub-result-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;align-items:start}',
      '.cxts-hub-result-image-card{display:flex;flex-direction:column;gap:8px;min-width:0;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;padding:8px;background:var(--dsw-alias-bg-layer-2,#ffffff)}',
      '.cxts-hub-result-image-button{appearance:none;display:block;width:100%;padding:0;border:0;border-radius:8px;background:transparent;cursor:zoom-in;overflow:hidden}',
      '.cxts-hub-result-image{display:block;width:100%;height:auto;max-width:none;max-height:none;border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f1f2f4)}',
      '.cxts-hub-lightbox{position:fixed;inset:0;z-index:2100;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(10,12,16,.78);cursor:zoom-out}',
      '.cxts-hub-lightbox-close{position:absolute;top:16px;right:18px;width:36px;height:36px;border:0;border-radius:999px;background:rgba(255,255,255,.92);color:#111;font-size:22px;line-height:34px;cursor:pointer}',
      '.cxts-hub-lightbox-img{max-width:94vw;max-height:88vh;width:auto;height:auto;object-fit:contain;border-radius:8px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.35);cursor:default}',
      '.cxts-hub-history-prompt-row{display:flex;align-items:flex-start;gap:6px;min-width:0}',
      '.cxts-hub-history-prompt-clamp{position:relative;flex:1;min-width:0}',
      '.cxts-hub-history-prompt--clamp{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#4b5563);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;white-space:pre-wrap}',
      '.cxts-hub-history-prompt-toggle{appearance:none;border:0;background:transparent;padding:0;color:var(--dsw-alias-brand-primary,#2563eb);font:inherit;font-size:12px;line-height:18px;cursor:pointer;flex:none}',
      '.cxts-hub-history-prompt-full{margin:0;padding:10px 12px;border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f1f2f4);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary,#0f1115);white-space:pre-wrap;word-break:break-word}',
      '.cxts-hub-history-prompt-measure{position:absolute;top:0;left:0;right:0;visibility:hidden;pointer-events:none;z-index:-1;margin:0;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word;display:block}',
      '.cxts-hub-history-in-progress{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-console{box-sizing:border-box;width:100%;max-width:1160px;margin:0 auto;padding:28px 28px 48px;display:flex;flex-direction:column;gap:20px;color:var(--dsw-alias-label-primary,#0f1115);font-size:13px;line-height:1.5;text-align:left;min-width:0;height:100%;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable}',
      '.cxts-hub-console-header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}',
      '.cxts-hub-console-brand{display:flex;align-items:center;gap:12px;min-width:0}',
      '.cxts-hub-console-mark{width:40px;height:40px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-2,#ffffff);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));flex:none;box-sizing:border-box}',
      '.cxts-hub-console-mark-svg{flex:none;max-width:100%}',
      '.cxts-hub-compat-fallback{align-items:flex-start;gap:10px}',
      '.cxts-hub-compat-fallback .cxts-hub-notice{overflow-wrap:anywhere}',
      '.cxts-hub-console-brand-text{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.cxts-hub-console-title{margin:0;font-size:22px;line-height:30px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);overflow-wrap:anywhere}',
      '.cxts-hub-console-subtitle{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-status{display:inline-flex;align-items:center;gap:8px;flex:none;padding:6px 12px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);font-size:12px;font-weight:500;line-height:18px;white-space:nowrap}',
      '.cxts-hub-console-status-dot{width:8px;height:8px;border-radius:999px;background:var(--dsw-alias-state-idle-primary,#81858c);flex:none}',
      '.cxts-hub-console-status--ok .cxts-hub-console-status-dot{background:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-console-status--danger .cxts-hub-console-status-dot{background:var(--dsw-alias-state-error-primary,#dc2626)}',
      '.cxts-hub-console-status--muted .cxts-hub-console-status-dot{background:var(--dsw-alias-state-idle-primary,#81858c)}',
      '.cxts-hub-console-tabs-wrap{border-bottom:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));min-width:0}',
      '.cxts-hub-console-tabs{display:flex;flex-wrap:nowrap;gap:2px;overflow-x:auto;overflow-y:hidden;padding:0 2px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}',
      '.cxts-hub-console-tab{appearance:none;flex:0 0 auto;border:0;border-bottom:2px solid transparent;border-radius:6px 6px 0 0;margin-bottom:-1px;background:transparent;color:var(--dsw-alias-label-secondary,#4b5563);font:inherit;font-size:13px;line-height:20px;font-weight:500;padding:10px 12px;min-height:42px;cursor:pointer;white-space:nowrap;transition:color 120ms ease,border-color 120ms ease,background-color 120ms ease}',
      '.cxts-hub-console-tab:hover:not(:disabled){color:var(--dsw-alias-label-primary,#0f1115);background:var(--dsw-alias-bg-layer-2,#ffffff)}',
      '.cxts-hub-console-tab--active,.cxts-hub-console-tab--active:hover:not(:disabled){color:var(--dsw-alias-brand-primary,#2563eb);border-bottom-color:var(--dsw-alias-brand-primary,#2563eb);font-weight:600}',
      '.cxts-hub-console-body{display:flex;flex-direction:column;gap:16px;min-width:0}',
      '.cxts-hub-console-stack{display:flex;flex-direction:column;gap:16px;min-width:0}',
      '.cxts-hub-console-card{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#ffffff);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:12px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-console-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-card-heading{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}',
      '.cxts-hub-console-card-head-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.cxts-hub-console-card-title{margin:0;font-size:15px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-card-sub{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-note{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#4b5563);padding:10px 12px;border:1px dashed var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff)}',
      '.cxts-hub-console-notices{display:flex;flex-direction:column;gap:6px}',
      '.cxts-hub-console-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;min-width:0}',
      '.cxts-hub-console-kpi{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#ffffff);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-console-kpi-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-kpi-value{font-size:24px;line-height:30px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);font-variant-numeric:tabular-nums}',
      '.cxts-hub-console-overview-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:start;min-width:0}',
      '.cxts-hub-console-col{display:flex;flex-direction:column;gap:16px;min-width:0}',
      '.cxts-hub-console-account-identity{display:flex;align-items:center;gap:10px;min-width:0}',
      '.cxts-hub-console-avatar{width:38px;height:38px;flex:0 0 38px;display:inline-flex;align-items:center;justify-content:center;padding:0;margin:0;border:0;border-radius:50%;background:transparent;overflow:hidden;line-height:0}',
      '.cxts-hub-console-avatar-svg{display:block;width:38px;height:38px;flex:none}',
      '.cxts-hub-console-avatar-bg{fill:var(--dsw-alias-bg-layer-2,#ffffff);stroke:var(--dsw-alias-border-l2,rgba(0,0,0,.1));stroke-width:1}',
      '.cxts-hub-console-avatar-text{fill:var(--dsw-alias-brand-primary,#2563eb);font-family:inherit;font-size:15px;font-weight:600;text-transform:uppercase}',
      '.cxts-hub-console-account-meta{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.cxts-hub-console-account-name{font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);overflow-wrap:anywhere}',
      '.cxts-hub-console-account-sub{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-quick{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;min-width:0}',
      '.cxts-hub-console-quick-btn{appearance:none;font:inherit;font-size:13px;line-height:20px;font-weight:500;min-height:40px;padding:8px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);cursor:pointer;text-align:left;transition:border-color 120ms ease,color 120ms ease}',
      '.cxts-hub-console-quick-btn:hover{border-color:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:28px 16px;border:1px dashed var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff);text-align:center;min-width:0}',
      '.cxts-hub-console-empty--plain{border:0;background:transparent;padding:16px 8px;min-height:120px;gap:0}',
      '.cxts-hub-console-empty-mark{width:40px;height:40px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-1,#ffffff);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));color:var(--dsw-alias-label-secondary,#4b5563);font-size:18px;line-height:1;flex:none}',
      '.cxts-hub-console-empty-title{margin:0;font-size:14px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-loading-inline{display:inline-flex;align-items:center;gap:8px;min-width:0}',
      '.cxts-hub-console-model-group{display:flex;flex-direction:column;gap:10px;min-width:0}',
      '.cxts-hub-console-model-group-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-model-group-title{margin:0;font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-model-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}',
      '.cxts-hub-console-model{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-2,#ffffff);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-console-model-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-model-name{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);overflow-wrap:anywhere;min-width:0}',
      '.cxts-hub-console-model-caps{display:flex;flex-wrap:wrap;gap:6px;min-width:0}',
      '.cxts-hub-console-cap{display:inline-flex;align-items:center;max-width:100%;padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#ffffff);color:var(--dsw-alias-label-secondary,#4b5563);font-size:11px;line-height:17px;overflow-wrap:anywhere}',
      '.cxts-hub-console-theme{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff);min-width:0}',
      '.cxts-hub-console-theme-swatch{width:40px;height:40px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;flex:none;background:var(--dsw-alias-bg-base,#ffffff);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));box-sizing:border-box}',
      '.cxts-hub-console-theme-info{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.cxts-hub-console-theme-name{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.cxts-hub-console-theme-native{font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-switch-row{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-switch-copy{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}',
      '.cxts-hub-console-switch-title{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);overflow-wrap:anywhere}',
      '.cxts-hub-console-switch{appearance:none;display:inline-flex;align-items:center;gap:8px;flex:none;padding:4px;margin:-4px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary,#4b5563);font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.cxts-hub-console-switch:disabled{cursor:not-allowed;opacity:.55}',
      '.cxts-hub-console-switch-track{position:relative;display:inline-block;width:40px;height:22px;border-radius:999px;background:var(--dsw-alias-state-idle-primary,#81858c);transition:background-color 120ms ease;flex:none}',
      '.cxts-hub-console-switch-knob{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:var(--dsw-alias-bg-layer-1,#ffffff);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));box-sizing:border-box;transition:transform 120ms ease}',
      '.cxts-hub-console-switch[aria-checked="true"] .cxts-hub-console-switch-track{background:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-switch[aria-checked="true"] .cxts-hub-console-switch-knob{transform:translateX(18px)}',
      '.cxts-hub-console-about-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:16px;align-items:start;min-width:0}',
      '.cxts-hub-console-about-brand{display:flex;align-items:center;gap:10px;min-width:0}',
      '.cxts-hub-console-about-brand-text{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.cxts-hub-console-about-title{font-size:15px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-about-sub{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-diagnostics{margin:0;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-secondary,#4b5563);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere;max-height:280px;overflow:auto;user-select:text}',
      '.cxts-hub-console-copy-status{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-console button:focus-visible,.cxts-hub-console a:focus-visible,.cxts-hub-console input:focus-visible,.cxts-hub-console select:focus-visible,.cxts-hub-console textarea:focus-visible,.cxts-hub-console [role="tab"]:focus-visible,.cxts-hub-console [role="switch"]:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2563eb);outline-offset:2px}',
      '.cxts-hub-console-card button:focus-visible,.cxts-hub-console-card a:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2563eb);outline-offset:2px}',
      '.cxts-hub-console-kpi-hint{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-toolbar-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
      '.cxts-hub-console-meta{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#4b5563);overflow-wrap:anywhere}',
      '.cxts-hub-console-inline-alert{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);min-width:0}',
      '.cxts-hub-console-inline-alert .cxts-hub-notice{margin:0}',
      '.cxts-hub-console-balance-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}',
      '.cxts-hub-console-balance-item{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);padding:10px 12px;display:flex;flex-direction:column;gap:4px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-console-balance-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-balance-value{font-size:16px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
      '.cxts-hub-console-chart-wrap{display:flex;flex-direction:column;gap:10px;min-width:0}',
      '.cxts-hub-console-chart{overflow-x:auto;overflow-y:hidden;min-width:0;scrollbar-width:thin}',
      '.cxts-hub-console-chart-legend{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '.cxts-hub-console-legend-item{display:inline-flex;align-items:center;gap:6px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-legend-swatch{width:10px;height:10px;border-radius:3px;display:inline-block;flex:none}',
      '.cxts-hub-console-legend-swatch--line{background:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-legend-swatch--input{background:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-legend-swatch--cached{background:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-console-legend-swatch--output{background:var(--dsw-alias-state-warn-primary,#b45309)}',
      '.cxts-hub-console-chart-svg{display:block;width:100%;height:auto;min-width:520px;max-height:300px}',
      '.cxts-hub-console-chart-grid{stroke:var(--dsw-alias-border-l2,rgba(0,0,0,.1));stroke-width:1}',
      '.cxts-hub-console-chart-axis{fill:var(--dsw-alias-label-secondary,#4b5563);font-size:12px}',
      '.cxts-hub-console-chart-area{fill:var(--dsw-alias-brand-primary,#2563eb);opacity:.12}',
      '.cxts-hub-console-chart-line{fill:none;stroke:var(--dsw-alias-brand-primary,#2563eb);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
      '.cxts-hub-console-chart-dot{fill:var(--dsw-alias-brand-primary,#2563eb);stroke:var(--dsw-alias-bg-layer-1,#ffffff);stroke-width:1.5}',
      '.cxts-hub-console-chart-bar--input{fill:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-chart-bar--cached{fill:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-console-chart-bar--output{fill:var(--dsw-alias-state-warn-primary,#b45309)}',
      '.cxts-hub-console-segmented{display:inline-flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);max-width:100%;overflow-x:auto;scrollbar-width:thin;box-sizing:border-box}',
      '.cxts-hub-console-segment{appearance:none;flex:0 0 auto;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary,#4b5563);font:inherit;font-size:12px;line-height:18px;font-weight:500;padding:5px 10px;min-height:28px;cursor:pointer;white-space:nowrap}',
      '.cxts-hub-console-segment:hover{color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-segment--active,.cxts-hub-console-segment--active:hover{background:var(--dsw-alias-bg-layer-1,#ffffff);color:var(--dsw-alias-brand-primary,#2563eb);border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.1));font-weight:600}',
      '.cxts-hub-console-filters{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-filter{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.cxts-hub-console-filter--search{flex:1;min-width:200px}',
      '.cxts-hub-console-filter-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-input{font:inherit;font-size:13px;line-height:20px;min-height:34px;padding:6px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);box-sizing:border-box;width:100%}',
      '.cxts-hub-console-input::placeholder{color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-models-layout{display:grid;grid-template-columns:minmax(240px,340px) minmax(0,1fr);gap:14px;align-items:start;min-width:0}',
      '.cxts-hub-console-models-list{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.cxts-hub-console-model-row{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);padding:6px 8px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-console-model-row--selected{border-color:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-model-row-main{appearance:none;flex:1;min-width:0;border:0;background:transparent;padding:4px;border-radius:8px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:3px;color:inherit;font:inherit}',
      '.cxts-hub-console-model-row-name{font-size:13px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);overflow-wrap:anywhere}',
      '.cxts-hub-console-model-row-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-model-row-timed{display:flex;flex-direction:column;gap:2px;width:100%;margin-top:3px;padding:5px 6px;box-sizing:border-box;border-radius:6px;background:var(--dsw-alias-bg-module-platform,#f5f4f1);font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#4b5563);white-space:normal}',
      '.cxts-hub-console-timing-chip{align-self:flex-start;display:inline-flex;align-items:center;height:18px;padding:0 6px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:4px;background:var(--dsw-alias-bg-layer-1,#ffffff);font-size:10px;line-height:16px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-timing-line{display:block;white-space:normal;overflow-wrap:anywhere}',
      '.cxts-hub-console-timed-note{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-model-family{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;line-height:16px;padding:1px 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));color:var(--dsw-alias-label-secondary,#4b5563);background:var(--dsw-alias-bg-layer-1,#ffffff);flex:none}',
      '.cxts-hub-console-model-row-id{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#4b5563);overflow-wrap:anywhere;min-width:0}',
      '.cxts-hub-console-model-row .cxts-hub-console-switch{flex:none;gap:5px;padding:3px}',
      '.cxts-hub-console-model-row .cxts-hub-console-switch-label{font-size:11px;white-space:nowrap}',
      '.cxts-hub-console-model-detail{border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff);padding:14px;display:flex;flex-direction:column;gap:12px;min-width:0;box-sizing:border-box}',
      '.cxts-hub-console-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.cxts-hub-console-detail-heading{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.cxts-hub-console-detail-name{margin:0;font-size:16px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);overflow-wrap:anywhere}',
      '.cxts-hub-console-detail-section{display:flex;flex-direction:column;gap:8px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));min-width:0}',
      '.cxts-hub-console-detail-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.cxts-hub-console-detail-title{margin:0;font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-kv-list{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.cxts-hub-console-kv{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;min-width:0;font-size:12px;line-height:18px}',
      '.cxts-hub-console-kv-label{flex:none;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-kv-value{color:var(--dsw-alias-label-primary,#0f1115);text-align:right;overflow-wrap:anywhere;min-width:0}',
      '.cxts-hub-console-kv-value--mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px}',
      '.cxts-hub-console-price-block{display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-layer-1,#ffffff);min-width:0}',
      '.cxts-hub-console-price-title{font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-tier-keys{display:block;margin-top:2px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary,#4b5563);overflow-wrap:anywhere}',
      '.cxts-hub-console-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;min-width:0}',
      '.cxts-hub-console-table-wrap{overflow-x:auto;max-width:100%;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);min-width:0}',
      '.cxts-hub-console-table{width:100%;min-width:560px;border-collapse:collapse;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-table th,.cxts-hub-console-table td{padding:8px 10px;text-align:left;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));vertical-align:top}',
      '.cxts-hub-console-table th{font-weight:500;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap}',
      '.cxts-hub-console-table td{overflow-wrap:anywhere}',
      '.cxts-hub-console-table .cxts-hub-console-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.cxts-hub-console-table tbody tr:last-child td{border-bottom:0}',
      '@media (max-width:960px){.cxts-hub-console-models-layout{grid-template-columns:1fr}}',
      '@media (max-width:760px){.cxts-hub-console-filter--search{flex-basis:100%;min-width:100%}.cxts-hub-console-filter{flex:1 1 auto}.cxts-hub-console-filters{align-items:stretch}}',
      '@media (max-width:520px){.cxts-hub-console-balance-grid{grid-template-columns:1fr}.cxts-hub-console-kv{flex-direction:column;gap:2px}.cxts-hub-console-kv-value{text-align:left}.cxts-hub-console-chips{justify-content:flex-start}.cxts-hub-console-filter{width:100%}.cxts-hub-console-segmented{width:100%}.cxts-hub-console-model-row{align-items:flex-start}.cxts-hub-console-chart-svg{min-width:480px}}',
      '@media (max-width:900px){.cxts-hub-console-overview-grid{grid-template-columns:1fr}.cxts-hub-console-about-grid{grid-template-columns:1fr}.cxts-hub-console-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@media (max-width:760px){.cxts-hub-console-model-list{grid-template-columns:1fr}}',
      '@media (max-width:720px){.cxts-hub-console{padding:18px 16px 32px;gap:16px}.cxts-hub-console-title{font-size:20px;line-height:28px}.cxts-hub-console-card{padding:14px}.cxts-hub-console-header{align-items:flex-start}}',
      '@media (max-width:520px){.cxts-hub-console-kpis{grid-template-columns:1fr}.cxts-hub-console-quick{grid-template-columns:1fr}.cxts-hub-console-model-list{grid-template-columns:1fr}.cxts-hub-console-switch-row{align-items:flex-start}.cxts-hub-console-tabs{gap:0}.cxts-hub-console-tab{padding:10px}}',
      /* ---- 0.9.1 UI polish, help tips, drag sorting and composer pill ---- */
      '.cxts-hub-console{max-width:1200px;padding:22px 28px 36px;gap:16px}',
      '.cxts-hub-console-title{font-size:20px;line-height:28px}',
      '.cxts-hub-console-body,.cxts-hub-console-stack{gap:14px}',
      '.cxts-hub-console-stack{width:100%;min-width:0}',
      '.cxts-hub-console-card{padding:16px 18px;border-radius:12px;gap:10px;width:100%}',
      '.cxts-hub-console-card-title{font-size:14px;line-height:20px}',
      '.cxts-hub-console-card-sub{font-size:12px;line-height:1.55}',
      '.cxts-hub-console-tab{padding:9px 10px;min-height:38px;font-size:12px}',
      '.cxts-hub-console-kpis{gap:10px}',
      '.cxts-hub-console-kpi{padding:12px 14px;border-radius:10px;gap:4px}',
      '.cxts-hub-console-kpi-value{font-size:22px;line-height:28px}',
      '.cxts-hub-console-overview-grid{gap:14px}',
      '.cxts-hub-console-col{gap:14px}',
      '.cxts-hub-console-note{padding:8px 10px;border-style:solid;border-color:transparent;background:var(--dsw-alias-bg-module-platform,#f5f6f8);border-radius:8px}',
      '.cxts-hub-field-label-row{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-field-label-row .cxts-hub-field-label{font-weight:500}',
      '.cxts-hub-help{position:relative;display:inline-flex;align-items:center;justify-content:center;width:12px;height:12px;min-width:12px;min-height:12px;flex:0 0 12px;box-sizing:border-box;padding:0;margin:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;user-select:none;vertical-align:middle;line-height:0;overflow:visible}',
      '.cxts-hub-help-icon{display:block;width:12px;height:12px;flex:none}',
      '.cxts-hub-help-circle{fill:transparent;stroke:currentColor;stroke-width:1.45}',
      '.cxts-hub-help-mark{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}',
      '.cxts-hub-help-dot{fill:currentColor}',
      '.cxts-hub-help:hover,.cxts-hub-help:focus-visible{color:var(--dsw-alias-brand-primary,#2563eb);border-color:transparent;background:transparent;outline:none}',
      '.cxts-hub-help::after{content:attr(data-tip);position:absolute;left:50%;bottom:calc(100% + 7px);transform:translateX(-50%);z-index:3000;display:none;width:max-content;max-width:min(280px,72vw);padding:7px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:var(--dsw-alias-label-primary,#1f242c);color:var(--dsw-alias-bg-layer-1,#ffffff);border-color:transparent;box-shadow:0 8px 24px rgba(0,0,0,.28);font-size:12px;font-weight:400;line-height:1.55;text-align:left;white-space:normal;overflow-wrap:anywhere;pointer-events:none}',
      '.cxts-hub-help:hover::after,.cxts-hub-help:focus-visible::after{display:block}',
      '.cxts-hub-help:hover,.cxts-hub-help:focus-visible{color:var(--dsw-alias-brand-primary,#2563eb);border-color:transparent;background:transparent;outline:none}',
      '.cxts-hub-dropzone{min-height:74px;padding:8px;gap:2px;border-radius:8px}',
      '.cxts-hub-ref-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}',
      '.cxts-hub-ref-footer{display:none}',
      '.cxts-hub-console-model-row{gap:4px;padding:5px 6px;border-radius:9px}',
      '.cxts-hub-console-model-row--dragging{opacity:.45}',
      '.cxts-hub-console-model-row--drag-over{border-color:var(--dsw-alias-brand-primary,#2563eb);background:var(--dsw-alias-bg-layer-1,#ffffff);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-console-model-drag{display:inline-flex;align-items:center;justify-content:center;width:18px;height:28px;flex:none;border-radius:6px;color:var(--dsw-alias-label-tertiary,#81858c);font-size:12px;line-height:1;letter-spacing:-2px;cursor:grab;user-select:none}',
      '.cxts-hub-console-model-drag:hover,.cxts-hub-console-model-drag:focus-visible{background:var(--dsw-alias-bg-module-platform,#f1f2f4);color:var(--dsw-alias-label-primary,#0f1115);outline:none}',
      '.cxts-hub-console-model-drag:active{cursor:grabbing}',
      '.cxts-hub-console-model-row-main{padding:4px 2px}',
      '.cxts-hub-console-model-family{font-family:inherit;font-size:10px}',
      '.cxts-hub-composer-account-wrap{position:relative;display:inline-flex;align-items:center;min-width:0;max-width:100%}',
      '.cxts-hub-account-pill{appearance:none;display:inline-flex;align-items:center;gap:6px;height:28px;max-width:100%;padding:0 9px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#4b5563);font:inherit;font-size:12px;line-height:18px;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}',
      '.cxts-hub-account-pill:hover,.cxts-hub-account-pill[aria-expanded="true"]{background:var(--dsw-alias-bg-module-platform,#f1f2f4);border-color:var(--dsw-alias-border-l1,rgba(0,0,0,.2));color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-account-dot{width:6px;height:6px;border-radius:999px;flex:none;background:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-account-dot--warn{background:var(--dsw-alias-state-warn-label,#b45309)}',
      '.cxts-hub-account-dot--loading{background:var(--dsw-alias-label-tertiary,#9ca3af)}',
      '.cxts-hub-account-pill-balance{flex:none;color:var(--dsw-alias-label-secondary,#4b5563);font-variant-numeric:tabular-nums}',
      '.cxts-hub-account-sep{width:3px;height:3px;border-radius:999px;flex:none;background:var(--dsw-alias-label-tertiary,#81858c);margin:0 1px}',
      '.cxts-hub-account-pill-name{min-width:0;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-account-popover{position:fixed;z-index:2600;width:296px;max-width:calc(100vw - 24px);box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);box-shadow:0 12px 36px rgba(0,0,0,.18);padding:14px;display:flex;flex-direction:column;gap:10px}',
      '.cxts-hub-account-pop-head{display:flex;align-items:center;gap:8px;min-width:0}',
      '.cxts-hub-account-pop-id{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1}',
      '.cxts-hub-account-pop-name{font-size:13px;line-height:18px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cxts-hub-account-pop-state{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-account-pop-icon{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;flex:none;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#81858c);font-size:14px;line-height:1;cursor:pointer}',
      '.cxts-hub-account-pop-icon:hover{background:var(--dsw-alias-bg-module-platform,#f1f2f4);color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-account-pop-model{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f5f6f8);font-size:12px;line-height:17px}',
      '.cxts-hub-account-pop-model-label{color:var(--dsw-alias-label-tertiary,#81858c);flex:none}',
      '.cxts-hub-account-pop-model-name{color:var(--dsw-alias-label-primary,#0f1115);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}',
      '.cxts-hub-account-tier{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:20px;height:18px;padding:0 5px;border-radius:5px;font-size:11px;font-weight:600;line-height:18px}',
      '.cxts-hub-account-tier--peak{background:rgba(180,83,9,.12);color:var(--dsw-alias-state-warn-label,#b45309)}',
      '.cxts-hub-account-tier--off-peak{background:rgba(22,163,74,.12);color:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.cxts-hub-account-pop-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
      '.cxts-hub-account-pop-cell{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.08));background:var(--dsw-alias-bg-layer-1,#ffffff);min-width:0}',
      '.cxts-hub-account-pop-cell-label{font-size:11px;line-height:15px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-account-pop-cell-value{font-size:13px;line-height:18px;font-weight:600;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
      '.cxts-hub-account-pop-error{margin:0;padding:8px 10px;border-radius:8px;background:rgba(180,83,9,.1);color:var(--dsw-alias-state-warn-label,#b45309);font-size:12px;line-height:17px}',
      '.cxts-hub-account-pop-footer{display:flex;justify-content:flex-end;padding-top:2px}',
      '.cxts-hub-account-pop-usage{appearance:none;border:0;background:transparent;padding:2px 0;color:var(--dsw-alias-brand-primary,#2563eb);font:inherit;font-size:12px;line-height:18px;font-weight:500;cursor:pointer}',
      '.cxts-hub-account-pop-usage:hover{text-decoration:underline;text-underline-offset:2px}',
      '.cxts-hub-settings-stack{display:flex;flex-direction:column;gap:12px;min-width:0}',
      '.cxts-hub-settings-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;align-items:start}',
      '.cxts-hub-composer-account-wrap .cxts-hub-account-pill:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2563eb);outline-offset:2px}',
      '.cxts-hub-card-title-row{display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-setting-label{display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-sync-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f5f6f8);min-width:0}',
      '.cxts-hub-console-sync-copy{display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-sync-title{font-weight:500;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-feature-row{padding:10px 0;border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.08))}',
      '.cxts-hub-console-feature-row--first{padding-top:0;border-top:0}',
      '@media (max-width:720px){.cxts-hub-console{padding:16px 14px 28px;gap:12px}.cxts-hub-console-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      /* Round help affordance (0.9.4): always a centered circle with pointer cursor. */
      '.cxts-hub-help{position:relative;display:inline-flex;align-items:center;justify-content:center;width:12px;height:12px;min-width:12px;min-height:12px;flex:0 0 12px;box-sizing:border-box;padding:0;margin:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;user-select:none;vertical-align:middle;line-height:0;overflow:visible}',
      '.cxts-hub-help-icon{display:block;width:12px;height:12px;flex:none}',
      '.cxts-hub-help-circle{fill:transparent;stroke:currentColor;stroke-width:1.45}',
      '.cxts-hub-help-mark{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}',
      '.cxts-hub-help-dot{fill:currentColor}',
      '.cxts-hub-help:hover,.cxts-hub-help:focus-visible{color:var(--dsw-alias-brand-primary,#2563eb);border-color:transparent;background:transparent;outline:none}',
      '.cxts-hub-console-kpi-label,.cxts-hub-console-card-title,.cxts-hub-console-sync-copy,.cxts-hub-usage-asset-head,.cxts-hub-overview-service-title,.cxts-hub-about-title-lead,.cxts-hub-card-title-row{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-console-kpi{background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-console-kpi-label{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-console-kpi-value{font-size:24px;line-height:32px;font-weight:600}',
      /* Usage-page-aligned asset/KPI cards, charts and model blocks. */
      '.cxts-hub-usage-assets-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}',
      '.cxts-hub-usage-assets-grid--three{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '.cxts-hub-usage-asset-card{display:flex;flex-direction:column;gap:6px;min-width:0;box-sizing:border-box;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-usage-asset-head{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-usage-asset-card .cxts-hub-help::after{left:0;right:auto;transform:none;max-width:min(280px,calc(100vw - 96px))}',
      '.cxts-hub-help-anchor{position:relative;display:inline-flex;align-items:center;flex:none}',
      '.cxts-hub-help--interactive::after,.cxts-hub-help--interactive:hover::after,.cxts-hub-help--interactive:focus-visible::after{display:none!important;content:none!important}',
      '.cxts-hub-help-popover{position:absolute;left:0;right:auto;bottom:calc(100% + 7px);z-index:3000;display:block;width:max-content;max-width:min(360px,calc(100vw - 96px));padding:8px 10px;border-radius:8px;border:1px solid transparent;background:var(--dsw-alias-label-primary,#1f242c);color:var(--dsw-alias-bg-layer-1,#ffffff);box-shadow:0 8px 24px rgba(0,0,0,.28);font-size:13px;font-weight:400;line-height:20px;text-align:left;white-space:normal;overflow-wrap:anywhere;pointer-events:auto}',
      '.cxts-hub-help-popover::before{content:"";position:absolute;left:0;right:0;top:100%;height:9px}',
      '.cxts-hub-help-link{color:inherit;font-weight:600;text-decoration:underline;cursor:pointer}',
      '.cxts-hub-help-link:hover,.cxts-hub-help-link:focus-visible{color:inherit;outline:none;text-decoration-thickness:2px}',
      '.cxts-hub-usage-asset-label{font-size:13px;line-height:20px;font-weight:400;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-usage-asset-body{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;flex-wrap:wrap}',
      '.cxts-hub-usage-asset-value{font-size:24px;line-height:32px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;min-width:0}',
      '.cxts-hub-usage-asset-caption{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c);overflow-wrap:anywhere}',
      '.cxts-hub-usage-topup{display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 12px;border-radius:8px;background:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-label-primary-foreground,#ffffff);font-size:12px;line-height:18px;font-weight:500;text-decoration:none;white-space:nowrap;flex:none;cursor:pointer}',
      '.cxts-hub-usage-topup:hover{background:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-label-primary-foreground,#ffffff);filter:brightness(.94);text-decoration:none}',
      '.cxts-hub-usage-card .cxts-hub-usage-asset-card{padding:12px 14px;border-radius:12px}',
      '.cxts-hub-usage-card .cxts-hub-console-card-head{align-items:center}',
      '.cxts-hub-usage-page{max-width:none;width:100%;margin:0;gap:14px}',
      '.cxts-hub-usage-page-title{margin:0;font-size:22px;line-height:30px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-usage-page-assets .cxts-hub-usage-asset-card{min-height:86px}',
      '.cxts-hub-usage-divider{width:100%;height:1px;border:0;margin:2px 0 0;background:var(--dsw-alias-border-l2,rgba(0,0,0,.1))}',
      '.cxts-hub-usage-filter-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-usage-filter-left{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-usage-filter-pill{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:8px;background:var(--dsw-alias-bg-layer-1,#ffffff);font-size:13px;color:var(--dsw-alias-label-secondary,#4b5563);cursor:pointer}',
      '.cxts-hub-usage-filter-label{font-size:13px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap}',
      '.cxts-hub-usage-range-select-field.cxts-hub-select-field{display:inline-flex;align-items:center;width:auto;height:32px;padding:0 10px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:8px;background:var(--dsw-alias-bg-layer-1,#ffffff);cursor:pointer}',
      '.cxts-hub-usage-range-select-field .cxts-hub-select-button{width:auto;gap:6px}',
      '.cxts-hub-usage-range-select-field .cxts-hub-select-menu{left:0;right:auto;min-width:100%}',
      '.cxts-hub-usage-filter-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-usage-filter-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-usage-filter-actions .cxts-hub-btn{align-self:center;min-height:32px;padding:5px 12px;font-size:13px}',
      '.cxts-hub-usage-content{display:flex;flex-direction:column;gap:14px;min-width:0}',
      '.cxts-hub-usage-kpis-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;min-width:0}',
      '.cxts-hub-usage-chart-card{display:flex;flex-direction:column;gap:10px;min-width:0;box-sizing:border-box;padding:16px 18px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-1,#ffffff);width:100%}',
      '.cxts-hub-usage-chart-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-usage-chart-title-row{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-usage-chart-title{font-size:14px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-usage-chart-total{font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary,#4b5563);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
      '.cxts-hub-usage-dimension-pill{display:inline-flex;align-items:center;height:24px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:6px;background:var(--dsw-alias-bg-module-platform,#f5f4f1);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap}',
      '.cxts-hub-usage-dimension-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-usage-dimension-tab{appearance:none;display:inline-flex;align-items:center;justify-content:center;height:24px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary,#4b5563);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}',
      '.cxts-hub-usage-dimension-tab.is-active{background:var(--dsw-alias-bg-layer-1,#ffffff);color:var(--dsw-alias-label-primary,#0f1115);font-weight:500}',
      '.cxts-hub-usage-key-picker{position:relative;display:inline-flex;min-width:0}',
      '.cxts-hub-usage-key-button{cursor:pointer;gap:6px}',
      '.cxts-hub-usage-key-selected{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:18px;font-weight:500;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-usage-key-caret{font-size:10px;line-height:1;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-usage-key-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:80;display:flex;flex-direction:column;gap:0;width:min(340px,86vw);box-sizing:border-box;padding:10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff);box-shadow:0 12px 36px rgba(15,23,42,.18)}',
      '.cxts-hub-usage-key-search{width:100%;box-sizing:border-box;height:34px;padding:6px 10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f5f4f1);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:13px;line-height:20px;outline:none}',
      '.cxts-hub-usage-key-search:focus{border-color:var(--dsw-alias-brand-primary,#2563eb)}',
      '.cxts-hub-usage-key-options{display:flex;flex-direction:column;gap:2px;margin-top:8px;max-height:260px;overflow-y:auto;min-width:0}',
      '.cxts-hub-usage-key-option{appearance:none;display:block;width:100%;box-sizing:border-box;text-align:left;padding:7px 10px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:13px;line-height:20px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cxts-hub-usage-key-option:hover{background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-usage-key-option.is-active{background:var(--dsw-alias-bg-module-platform,#f5f4f1);color:var(--dsw-alias-brand-primary,#2563eb);font-weight:600}',
      '.cxts-hub-usage-key-empty{margin:0;padding:10px 4px 2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c);text-align:center}',
      '.cxts-hub-usage-models{display:flex;flex-direction:column;gap:18px;min-width:0}',
      '.cxts-hub-usage-model-block{display:flex;flex-direction:column;gap:10px;min-width:0}',
      '.cxts-hub-usage-model-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-usage-model-name{margin:0;font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-usage-model-meta{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c);font-variant-numeric:tabular-nums}',
      '.cxts-hub-usage-model-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}',
      '.cxts-hub-usage-model-card{padding:14px 16px 12px;border-radius:12px;background:var(--dsw-alias-bg-layer-1,#ffffff)}',
      '.cxts-hub-usage-model-card .cxts-hub-usage-chart-title{font-size:13px;line-height:20px}',
      '.cxts-hub-usage-model-card .cxts-hub-usage-chart-total{font-size:15px;line-height:22px;font-weight:500}',
      /* Spend bars + hover popover. */
      '.cxts-hub-spend-chart{position:relative;overflow:visible;min-width:0}',
      '.cxts-hub-spend-chart-svg{display:block;width:100%;height:auto;min-width:0;max-height:none}',
      '.cxts-hub-spend-bar{transition:opacity .12s ease}',
      '.cxts-hub-spend-bar--active{opacity:.82}',
      '.cxts-hub-spend-area{pointer-events:none}',
      '.cxts-hub-spend-line{pointer-events:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
      '.cxts-hub-spend-marker{pointer-events:none;stroke:var(--dsw-alias-bg-layer-1,#ffffff);stroke-width:1.5}',
      '.cxts-hub-spend-crosshair{stroke:var(--dsw-alias-label-tertiary,#81858c);stroke-width:1;stroke-dasharray:4 4;pointer-events:none}',
      '.cxts-hub-spend-hit{cursor:pointer;outline:none}',
      '.cxts-hub-spend-tip{position:absolute;z-index:60;display:flex;flex-direction:column;gap:0;min-width:260px;max-width:min(360px,86vw);box-sizing:border-box;padding:14px 18px 15px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:14px;background:var(--dsw-alias-bg-layer-2,#ffffff);box-shadow:0 8px 28px rgba(15,23,42,.14);color:var(--dsw-alias-label-primary,#0f1115);pointer-events:none}',
      '.cxts-hub-spend-tip-head{display:flex;align-items:center;justify-content:space-between;gap:18px;font-size:16px;line-height:24px}',
      '.cxts-hub-spend-tip-date{font-weight:600;white-space:nowrap}',
      '.cxts-hub-spend-tip-total{font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.cxts-hub-spend-tip-rows{display:flex;flex-direction:column;gap:0;min-width:0;margin-top:10px}',
      '.cxts-hub-spend-tip-row{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:10px;font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary,#4b5563);min-width:0}',
      
      '.cxts-hub-spend-tip-name{display:inline-flex;align-items:center;gap:8px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cxts-hub-spend-tip-swatch{display:inline-block;width:12px;height:12px;border-radius:3px;flex:none}',
      '.cxts-hub-spend-tip-value{font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.cxts-hub-spend-tip-meta{margin-top:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c);white-space:normal}',
      '.cxts-hub-spend-heading{align-items:flex-start;gap:2px}',
      '.cxts-hub-spend-total{margin:0}',
      /* Overview service switch card. */
      '.cxts-hub-overview-service-list{display:flex;flex-direction:column;gap:0;min-width:0}',
      '.cxts-hub-overview-service-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:11px 0;border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.08));min-width:0}',
      '.cxts-hub-overview-service-row:first-child{border-top:0;padding-top:2px}',
      '.cxts-hub-overview-service-copy{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}',
      '.cxts-hub-overview-service-title{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-overview-service-desc{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4b5563);overflow-wrap:anywhere}',
      /* Timed pricing tier cards. */
      '.cxts-hub-console-tier-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}',
      '.cxts-hub-console-tier-card{display:flex;flex-direction:column;gap:6px;min-width:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#ffffff)}',
      '.cxts-hub-console-tier-card--current{border-color:var(--dsw-alias-brand-primary,#2563eb);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary,#2563eb);background:var(--dsw-alias-bg-module-platform,#f5f6f8)}',
      '.cxts-hub-console-tier-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}',
      '.cxts-hub-console-tier-label{font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-console-tier-official{margin:0;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#81858c);overflow-wrap:anywhere}',
      /* About + Diagnostics cards. */
      '.cxts-hub-about-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:14px;align-items:start;min-width:0;width:100%}',
      '.cxts-hub-about-card{display:flex;flex-direction:column;gap:12px;min-width:0;box-sizing:border-box;padding:16px 18px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;background:var(--dsw-alias-bg-layer-1,#ffffff)}',
      '.cxts-hub-about-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}',
      '.cxts-hub-about-title-lead{gap:8px}',
      '.cxts-hub-about-mark{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;flex:none;border-radius:8px;background:var(--dsw-alias-bg-module-platform,#f5f4f1)}',
      '.cxts-hub-about-card-title{margin:0;font-size:14px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}',
      '.cxts-hub-about-version-badge{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;background:var(--dsw-alias-bg-module-platform,#f5f4f1);font-size:11px;line-height:16px;font-weight:500;color:var(--dsw-alias-label-secondary,#4b5563);white-space:nowrap;flex:none}',
      '.cxts-hub-about-rows .cxts-hub-row{padding-top:8px;margin-top:8px;font-size:13px;line-height:20px}',
      '.cxts-hub-about-rows .cxts-hub-row:first-child{border-top:0;padding-top:0;margin-top:0}',
      '.cxts-hub-about-rows .cxts-hub-row-label{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4b5563)}',
      '.cxts-hub-about-rows .cxts-hub-row-value{font-size:13px;line-height:20px}',
      '.cxts-hub-about-divider{width:100%;height:1px;background:var(--dsw-alias-border-l2,rgba(0,0,0,.1))}',
      '.cxts-hub-about-links{display:flex;align-items:center;gap:16px;flex-wrap:wrap;font-size:13px;line-height:20px}',
      '.cxts-hub-about-link{display:inline-flex;align-items:center;gap:3px;color:var(--dsw-alias-brand-primary,#2563eb);text-decoration:none;cursor:pointer}',
      '.cxts-hub-about-link:hover{text-decoration:underline}',
      '.cxts-hub-about-link-arrow{font-size:12px;line-height:1}',
      '.cxts-hub-about-diag-foot{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;min-width:0}',
      '.cxts-hub-about-diag-hint{margin:0;flex:1;min-width:180px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858c)}',
      '.cxts-hub-about-copy{appearance:none;display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 12px;flex:none;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.2));border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:12px;line-height:18px;font-weight:500;white-space:nowrap;cursor:pointer}',
      '.cxts-hub-about-copy:hover{background:var(--dsw-alias-bg-module-platform,#f1f2f4)}',
      '@media (max-width:900px){.cxts-hub-about-grid{grid-template-columns:1fr}.cxts-hub-usage-model-grid{grid-template-columns:1fr}}',
      '@media (max-width:620px){.cxts-hub-usage-assets-grid,.cxts-hub-usage-assets-grid--three,.cxts-hub-usage-kpis-grid,.cxts-hub-console-tier-grid{grid-template-columns:1fr}.cxts-hub-overview-service-row{align-items:flex-start}.cxts-hub-spend-tip{min-width:200px}}',
    ].join('')

    function pickT(props, fallback) {
      return props && typeof props.t === 'function' ? props.t : fallback
    }

    function asString(value) {
      return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
    }

    function asArray(value) {
      return Array.isArray(value) ? value : []
    }

    function asNumber(value) {
      const parsed = Number(value)
      return Number.isFinite(parsed) ? parsed : undefined
    }

    function roleLabel(t, status) {
      const kind = status && asString(status.roleKind)
      if (kind === 'root') return t('roleRoot')
      if (kind === 'admin') return t('roleAdmin')
      if (kind === 'user') return t('roleUser')
      return t('roleUnknown')
    }

    function authMethodLabel(t, status) {
      const method = status && asString(status.authMethod)
      if (method === 'key') return t('loginMethodKey')
      return t('loginMethodUnknown')
    }

    function formatTimestamp(t, unixSeconds) {
      const seconds = asNumber(unixSeconds)
      if (seconds === undefined || seconds <= 0) return '—'
      try {
        return new Date(seconds * 1000).toLocaleString()
      } catch {
        return String(seconds)
      }
    }

    function describeFailure(t, failure, overrides) {
      if (!failure) return t('errorGeneric')
      const code = asString(failure.code)
      const extra = overrides && typeof overrides === 'object' ? overrides : undefined
      const key = code ? (extra && extra[code]) || ERROR_KEYS[code] : undefined
      if (key) return t(key)
      const fallbackKey = failure.key ? (extra && extra[failure.key]) || ERROR_KEYS[failure.key] : undefined
      if (fallbackKey) return t(fallbackKey)
      return asString(failure.message) || t('errorGeneric')
    }

    function describeNotice(t, notice) {
      if (!notice) return undefined
      const key = NOTICE_KEYS[notice.code]
      if (key) return t(key)
      return asString(notice.message) || t('errorGeneric')
    }

    /* ------------------------------------------------------------------ */
    /* Hub Studio helpers (video capability projection + formatting)       */
    /* ------------------------------------------------------------------ */

    function asRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
    }

    function isHttpUrl(value) {
      const text = asString(value)
      if (!text) return false
      try {
        const parsed = new URL(text)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
        return !parsed.username && !parsed.password && parsed.hostname.length > 0
      } catch {
        return false
      }
    }

    /** CNY amounts: 2 decimals above 1 CNY, up to 4 decimals for small prices. */
    function formatCny(value) {
      const amount = asNumber(value)
      if (amount === undefined) return '—'
      return '\u00a5' + (amount >= 1 || amount === 0 ? amount.toFixed(2) : amount.toFixed(4))
    }

    /** Task timestamps arrive as unix seconds or RFC3339 text. */
    function formatMoment(value, fallback) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        try {
          return new Date(value * 1000).toLocaleString()
        } catch {
          return String(value)
        }
      }
      const text = asString(value)
      if (!text) return fallback || '—'
      const parsed = Date.parse(text)
      if (!Number.isNaN(parsed)) {
        try {
          return new Date(parsed).toLocaleString()
        } catch {
          return text
        }
      }
      return text
    }

    /** Fill `{name}`-style placeholders in a localized template (no eval, no HTML). */
    function studioFormat(t, key, vars) {
      let text = String(t(key))
      const values = asRecord(vars)
      for (const name of Object.keys(values)) {
        text = text.split('{' + name + '}').join(String(values[name]))
      }
      return text
    }

    /** Inline image data URL accepted by the Host (PNG / JPEG / WEBP, encoded ≤8MB). */
    function isDataImageUrl(value) {
      const text = typeof value === 'string' ? value.trim() : ''
      if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(text)) return false
      if (text.length > 8 * 1024 * 1024) return false
      return true
    }

    /** A reference image URL: http(s) direct link (≤4096 chars) or uploaded data image. */
    function isUsableReferenceUrl(value) {
      const text = typeof value === 'string' ? value.trim() : ''
      if (!text) return false
      if (isDataImageUrl(text)) return true
      return isHttpUrl(text) && text.length <= 4096
    }

    /** Media rows: image types accept uploaded data images; reference videos stay http(s). */
    function isUsableMediaUrl(type, url) {
      if (STUDIO_IMAGE_MEDIA_TYPES.includes(asString(type))) return isUsableReferenceUrl(url)
      return isHttpUrl(url)
    }

    /** Derive `W:H` from a catalogued `WxH` size (used when ratio metadata is absent). */
    function studioRatioFromSize(size) {
      const match = /^(\d+)x(\d+)$/i.exec(asString(size) || '')
      if (!match) return ''
      const width = Number(match[1])
      const height = Number(match[2])
      if (!width || !height) return ''
      const gcd = (left, right) => {
        let a = Math.abs(left)
        let b = Math.abs(right)
        while (b) {
          const rest = a % b
          a = b
          b = rest
        }
        return a || 1
      }
      const divisor = gcd(width, height)
      return Math.round(width / divisor) + ':' + Math.round(height / divisor)
    }

    /** Reference-image hard limits mirrored from the Playground rules. */
    const STUDIO_REF_MAX_BYTES = 5 * 1024 * 1024
    const STUDIO_REF_MAX_EDGE = 1920
    const STUDIO_REF_MAX_COUNT = 32
    const STUDIO_REF_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']
    const STUDIO_REF_ACCEPT = 'image/png,image/jpeg,image/webp'

    /** Local draft storage (browser localStorage only; all access is guarded). */
    const STUDIO_DRAFT_VERSION = 1
    const STUDIO_DRAFT_KEYS = { video: 'cxts.create.video.draft', image: 'cxts.create.image.draft' }
    const STUDIO_DRAFT_MAX_BYTES = 32 * 1024
    const STUDIO_HISTORY_WINDOW_MS = 24 * 60 * 60 * 1000

    /** Project one model capability record from the Host `studio-models` block. */
    function normalizeStudioCapabilities(raw) {
      const source = asRecord(raw)
      const caps = {}
      let usable = false

      const resolution = asRecord(source.resolution)
      const resolutions = asArray(resolution.options).filter(value => typeof value === 'string' && value.length > 0)
      if (resolutions.length > 0) {
        caps.resolution = resolutions
        usable = true
      }
      const duration = asRecord(source.duration)
      const durationMin = asNumber(duration.min)
      const durationMax = asNumber(duration.max)
      if (durationMin !== undefined && durationMax !== undefined && durationMax >= durationMin) {
        caps.duration = { min: Math.floor(durationMin), max: Math.floor(durationMax) }
        const durationOptions = asArray(duration.options)
          .map(item => asNumber(item && typeof item === 'object' ? asRecord(item).value : item))
          .filter(value => value !== undefined && Number.isInteger(value) && value > 0)
        if (durationOptions.length > 0) caps.duration.options = [...new Set(durationOptions)].sort((a, b) => a - b)
        const durationDefault = asNumber(duration.default)
        if (
          durationDefault !== undefined &&
          Number.isInteger(durationDefault) &&
          durationDefault >= caps.duration.min &&
          durationDefault <= caps.duration.max
        ) {
          caps.duration.default = durationDefault
        }
        usable = true
      }
      const ratio = asRecord(source.ratio)
      const ratioOptions = []
      const ratioSizes = {}
      const ratioSupported = {}
      for (const entry of asArray(ratio.options)) {
        let value
        let size
        let supported = true
        if (typeof entry === 'string') {
          value = entry
        } else {
          const option = asRecord(entry)
          value = asString(option.value)
          size = asString(option.size)
          if (option.supported === false) supported = false
        }
        if (!value || ratioOptions.includes(value)) continue
        ratioSupported[value] = supported
        if (supported && size) ratioSizes[value] = size
        ratioOptions.push(value)
      }
      if (ratioOptions.length > 0) {
        const ratioDefault = asString(ratio.default)
        caps.ratio = {
          options: ratioOptions,
          adaptive: ratio.adaptive === true,
          sizes: ratioSizes,
          supported: ratioSupported,
          default: ratioDefault !== undefined && ratioOptions.includes(ratioDefault) ? ratioDefault : undefined,
        }
        usable = true
      }
      const outputFormat = asRecord(source.output_format || source.outputFormat)
      const formatOptions = []
      for (const entry of asArray(outputFormat.options)) {
        if (typeof entry === 'string') {
          if (entry.length > 0 && !formatOptions.some(item => item.value === entry)) {
            formatOptions.push({ value: entry, label: '', supported: true })
          }
          continue
        }
        const option = asRecord(entry)
        const value = asString(option.value)
        if (!value || formatOptions.some(item => item.value === value)) continue
        formatOptions.push({
          value,
          label: asString(option.label) || '',
          supported: option.supported !== false,
        })
      }
      if (formatOptions.length > 0) {
        const formatDefault = asString(outputFormat.default)
        caps.outputFormat = {
          options: formatOptions,
          default:
            formatDefault !== undefined && formatOptions.some(item => item.value === formatDefault)
              ? formatDefault
              : formatOptions[0].value,
        }
        usable = true
      }
      if (Object.prototype.hasOwnProperty.call(source, 'reference')) {
        if (source.reference === null || source.reference === false) {
          caps.reference = { max_images: 0 }
        } else {
          const reference = asRecord(source.reference)
          const maxImages = asNumber(reference.max_images)
          caps.reference = { max_images: maxImages === undefined ? 0 : Math.max(0, Math.min(STUDIO_REF_MAX_COUNT, Math.floor(maxImages))) }
        }
      }
      const media = asRecord(source.media)
      const mediaTypeList = asArray(media.types).filter(value => typeof value === 'string' && value.length > 0)
      if (mediaTypeList.length > 0) {
        // Media capabilities are metadata: `image_input` decides whether the
        // 文生视频 / 图生视频 switch exists, `max_images` is the per-request cap
        // the backend bills for. Nothing here is derived from a model id.
        caps.media = {
          types: [...new Set(mediaTypeList)],
          image_input: media.image_input === true,
          video_input: media.video_input === true,
          max_images: Math.max(0, Math.floor(asNumber(media.max_images) || 0)),
        }
        usable = true
      }
      const size = asRecord(source.size)
      const sizes = asArray(size.options).filter(value => typeof value === 'string' && value.length > 0)
      if (sizes.length > 0) {
        const preferred = asString(size.default)
        // Per-size pixel tier keys (`1k` / `2k`) come from the backend; the page
        // only prints them and never recomputes pixels or prices.
        const tierSource = asRecord(size.tiers)
        const tiers = {}
        for (const sizeValue of sizes) {
          const tierKey = asString(tierSource[sizeValue])
          if (tierKey !== undefined && tierKey.length <= 16) tiers[sizeValue] = tierKey
        }
        caps.size = {
          options: sizes,
          default: preferred !== undefined && sizes.includes(preferred) ? preferred : sizes[0],
          tiers,
        }
        usable = true
      }
      const multiple = asRecord(source.multiple)
      const countMin = asNumber(multiple.min)
      const countMax = asNumber(multiple.max)
      if (countMin !== undefined && countMax !== undefined && countMax >= countMin) {
        caps.multiple = { min: Math.max(1, Math.floor(countMin)), max: Math.max(1, Math.floor(countMax)) }
        usable = true
      }
      const final = asRecord(source.final)
      const finalResolution = asString(final.resolution)
      caps.draft = source.draft === true
      caps.cancel = source.cancel === true
      caps.watermark = source.watermark !== false
      caps.negative = source.negative === true
      caps.seed = source.seed === true
      caps.final = finalResolution === undefined ? null : { resolution: finalResolution }
      return usable ? caps : undefined
    }

    /**
     * Defensive projection of the Host `studio-models` result. Both tabs (video /
     * image) use the same shape: `{ id, name, caps }`, where `caps` only contains
     * the capability blocks the model actually supports. The renderer branches on
     * block presence, never on a model id.
     */
    function normalizeStudioTabs(raw) {
      const tabs = []
      for (const item of asArray(raw)) {
        const source = asRecord(item)
        const id = asString(source.id)
        if (!id || tabs.some(tab => tab.id === id)) continue
        const models = []
        for (const entry of asArray(source.models)) {
          const model = asRecord(entry)
          const modelId = asString(model.id)
          if (!modelId || models.some(existing => existing.id === modelId)) continue
          const caps = normalizeStudioCapabilities(model.capabilities)
          if (!caps) continue
          const detail = asString(model.detail_url)
          models.push({
            id: modelId,
            name: asString(model.name) || modelId,
            detailUrl: detail && isHttpUrl(detail) ? detail : '',
            caps,
          })
        }
        if (models.length === 0) continue
        tabs.push({ id, name: asString(source.name) || id, models })
      }
      return tabs
    }

    /**
     * Studio readiness projection: ready only for a valid sign-in that carries
     * `video:write`; every other state gets the localized reason it is blocked.
     */
    function studioReadiness(t, status) {
      const phase = status ? status.phase : 'loading'
      if (phase === 'loading') return { value: t('accountBadgeLoading'), tone: 'muted', allowed: false, reason: t('studioHintLoading') }
      if (phase === 'signedIn') {
        const scopes = asArray(status.scopes)
        const capabilities = asRecord(status.capabilities)
        if (scopes.includes('video:write') || capabilities.video === true) {
          return { value: t('studioReady'), tone: 'ok', allowed: true, reason: t('studioHintReady') }
        }
        return { value: t('studioNeedScope'), tone: 'pending', allowed: false, reason: t('studioHintScope') }
      }
      if (phase === 'disabled' || phase === 'unavailable' || phase === 'error') {
        return { value: t('accountBadgeUnavailable'), tone: 'muted', allowed: false, reason: t('studioHintUnavailable') }
      }
      return { value: t('studioNeedSignIn'), tone: 'muted', allowed: false, reason: t('studioHintSignIn') }
    }

    /** Image models: number of reference images the model accepts (0 = unsupported). */
    function studioImageMaxReferences(model) {
      const caps = model && model.caps ? model.caps : {}
      if (!caps.reference) return 0
      const max = asNumber(caps.reference.max_images)
      if (max === undefined) return 0
      return Math.max(0, Math.min(STUDIO_REF_MAX_COUNT, Math.floor(max)))
    }

    /** Video models: image-to-video reference cap from `media.max_images`. */
    function studioVideoMaxReferences(model) {
      const caps = model && model.caps ? model.caps : {}
      if (!caps.media || caps.media.image_input !== true) return 0
      return Math.max(0, Math.min(STUDIO_REF_MAX_COUNT, Math.floor(asNumber(caps.media.max_images) || 0)))
    }

    function studioReferenceMax(model, family) {
      return family === 'image' ? studioImageMaxReferences(model) : studioVideoMaxReferences(model)
    }

    /**
     * Renderable image ratio options. Only ratios the Host marks supported (with a
     * contract size mapping) are shown; a legacy string-only list stays intact.
     */
    function studioImageRatioOptions(model) {
      const caps = model && model.caps ? model.caps : {}
      if (!caps.ratio || caps.ratio.options.length === 0) return []
      const sizes = asRecord(caps.ratio.sizes)
      const options = []
      for (const value of caps.ratio.options) {
        const size = asString(sizes[value])
        if (caps.ratio.supported && caps.ratio.supported[value] === false) continue
        if (size !== undefined) {
          options.push({ value, size })
        } else if (Object.keys(sizes).length === 0) {
          options.push({ value, size: '' })
        }
      }
      return options
    }

    /** Renderable image output formats (unsupported entries are hidden). */
    function studioImageOutputFormats(model) {
      const caps = model && model.caps ? model.caps : {}
      if (!caps.outputFormat || caps.outputFormat.options.length === 0) return []
      return caps.outputFormat.options.filter(option => option.supported !== false)
    }

    /**
     * Video duration choices, mirroring the Playground rule: use explicit
     * metadata when present, otherwise keep the range endpoints plus multiples
     * of five and the default (4–15 with default 10 → 4s / 5s / 10s / 15s).
     */
    function studioDurationOptions(caps) {
      const duration = caps && caps.duration ? asRecord(caps.duration) : null
      if (!duration) return []
      const explicit = []
        .concat(asArray(duration.options))
        .map(item => asNumber(item && typeof item === 'object' ? asRecord(item).value : item))
        .filter(value => value !== undefined && Number.isInteger(value) && value > 0)
      if (explicit.length > 0) {
        return [...new Set(explicit)]
          .sort((left, right) => left - right)
          .map(value => ({ value: String(value), label: value + 's' }))
      }
      const min = Math.floor(asNumber(duration.min) ?? 0)
      const max = Math.floor(asNumber(duration.max) ?? 0)
      if (!(max > 0) || max < min) return []
      const fallback = asNumber(duration.default)
      const values = new Set()
      for (let value = min; value <= max; value += 1) {
        if (value === min || value === max || value % 5 === 0 || value === fallback) values.add(value)
      }
      return [...values].sort((left, right) => left - right).map(value => ({ value: String(value), label: value + 's' }))
    }

    /** Preferred initial duration (metadata default, else common 10s, else min). */
    function studioDefaultDuration(caps) {
      const duration = caps && caps.duration ? asRecord(caps.duration) : null
      if (!duration) return ''
      const min = Math.floor(asNumber(duration.min) ?? 0)
      const max = Math.floor(asNumber(duration.max) ?? 0)
      const preferred = asNumber(duration.default)
      if (preferred !== undefined && Number.isInteger(preferred) && preferred >= min && preferred <= max) return preferred
      if (min <= 10 && 10 <= max) return 10
      return min
    }

    /** Form defaults derived from the selected model capability (no hard-coded capabilities). */
    function defaultStudioForm(model, family) {
      const caps = model && model.caps ? model.caps : {}
      const image = family === 'image'
      let ratio = ''
      if (caps.ratio && caps.ratio.options.length > 0) {
        if (image) {
          const ratioOptions = studioImageRatioOptions(model)
          const preferred = caps.ratio.default
          ratio =
            preferred !== undefined && ratioOptions.some(option => option.value === preferred)
              ? preferred
              : ratioOptions.length > 0
                ? ratioOptions[0].value
                : ''
        } else {
          ratio = caps.ratio.options[0]
        }
      }
      let size = caps.size ? caps.size.default : ''
      if (image && ratio) {
        const option = studioImageRatioOptions(model).find(item => item.value === ratio)
        if (option && option.size && caps.size && caps.size.options.includes(option.size)) size = option.size
      }
      return {
        modelId: model ? model.id : '',
        resolution: caps.resolution && caps.resolution.length > 0 ? caps.resolution[0] : '',
        duration: caps.duration ? studioDefaultDuration(caps) : '',
        ratio,
        outputFormat: image && caps.outputFormat ? caps.outputFormat.default : '',
        negativePrompt: '',
        size,
        count: caps.multiple ? caps.multiple.min : 1,
        prompt: '',
        references: [],
        media: [],
        // 图生视频 mode (L-149): only meaningful when the model bills image input.
        // The renderer decides whether to show the switch; the value stays a
        // local form field and never goes on the wire as `mode`.
        mode: 'text2video',
        draft: false,
        watermark: false,
        seed: '',
        draftTaskId: '',
      }
    }

    /**
     * Reconcile an existing form with a model's capability metadata: keep every
     * value that is still valid, fall back to the model default otherwise. Used
     * for draft hydration and catalog reloads.
     */
    function reconcileStudioForm(form, model, family) {
      const caps = model.caps || {}
      const source = asRecord(form)
      const defaults = defaultStudioForm(model, family)
      const next = { ...defaults, modelId: model.id }
      next.prompt = typeof source.prompt === 'string' ? source.prompt : ''
      if (family === 'image' || caps.negative === true) {
        next.negativePrompt = typeof source.negativePrompt === 'string' ? source.negativePrompt : ''
      }
      if (family === 'image' || caps.seed === true) {
        next.seed = source.seed === undefined || source.seed === null ? '' : String(source.seed)
      }
      if (family === 'image') {
        const ratioOptions = studioImageRatioOptions(model)
        if (ratioOptions.length > 0) {
          next.ratio = ratioOptions.some(option => option.value === source.ratio) ? source.ratio : defaults.ratio
        } else {
          next.ratio = ''
        }
        const formats = studioImageOutputFormats(model)
        if (formats.length > 0) {
          next.outputFormat = formats.some(option => option.value === source.outputFormat)
            ? source.outputFormat
            : defaults.outputFormat
        } else {
          next.outputFormat = ''
        }
        if (caps.size && caps.size.options.includes(source.size)) next.size = source.size
        const count = asNumber(source.count)
        if (caps.multiple && Number.isInteger(count) && count >= caps.multiple.min && count <= caps.multiple.max) {
          next.count = count
        }
        const maxRefs = studioImageMaxReferences(model)
        next.references = asArray(source.references)
          .map(item => asRecord(item))
          .filter(item => isUsableReferenceUrl(asString(item.url)))
          .slice(0, maxRefs)
          .map(item => ({ url: asString(item.url), name: asString(item.name) || '', local: item.local === true }))
        if (next.ratio && ratioOptions.length > 0) {
          const option = ratioOptions.find(item => item.value === next.ratio)
          if (option && option.size && caps.size && caps.size.options.includes(option.size)) next.size = option.size
        }
      } else {
        if (caps.media && caps.media.image_input && source.mode === 'image2video') next.mode = 'image2video'
        if (caps.ratio && caps.ratio.options.includes(source.ratio)) next.ratio = source.ratio
        if (caps.resolution && caps.resolution.includes(source.resolution)) next.resolution = source.resolution
        const duration = asNumber(source.duration)
        if (
          caps.duration &&
          Number.isInteger(duration) &&
          duration >= caps.duration.min &&
          duration <= caps.duration.max
        ) {
          next.duration = duration
        }
        const allowedMedia = caps.media ? asArray(caps.media.types) : []
        next.media = asArray(source.media)
          .map(item => asRecord(item))
          // Image inputs are carried by `references` (single → first_image,
          // multiple → reference_image); only reference_video stays in `media`.
          .filter(item => asString(item.type) === 'reference_video' && allowedMedia.includes('reference_video') && asString(item.url))
          .map(item => ({ type: asString(item.type), url: asString(item.url) }))
        const maxRefs = studioVideoMaxReferences(model)
        next.references = asArray(source.references)
          .map(item => asRecord(item))
          .filter(item => isUsableReferenceUrl(asString(item.url)))
          .slice(0, maxRefs)
          .map(item => ({ url: asString(item.url), name: asString(item.name) || '', local: item.local === true }))
        next.watermark = caps.watermark === true && source.watermark === true
        if (caps.final && typeof source.draftTaskId === 'string') next.draftTaskId = source.draftTaskId
      }
      if (caps.draft) next.draft = source.draft === true
      return next
    }

    /**
     * Switch to another model the way the Playground does: keep the prompt (and
     * the optional text params the new model still supports), reset every
     * model-specific parameter to the new model's defaults, and report which
     * previously entered params had to be cleared so the UI can tell the user.
     */
    function switchStudioModel(form, model, family) {
      const caps = model.caps || {}
      const source = asRecord(form)
      const base = defaultStudioForm(model, family)
      const next = { ...base, modelId: model.id }
      next.prompt = typeof source.prompt === 'string' ? source.prompt : ''
      const dropped = []
      if (family === 'image' || caps.negative === true) {
        if (typeof source.negativePrompt === 'string') next.negativePrompt = source.negativePrompt
      } else if (asString(source.negativePrompt)) {
        dropped.push('studioDroppedNegativePrompt')
      }
      if (family === 'image' || caps.seed === true) {
        if (source.seed !== undefined && source.seed !== null) next.seed = String(source.seed)
      } else if (asString(source.seed)) {
        dropped.push('studioDroppedSeed')
      }
      if (family === 'image') {
        if (asArray(source.references).length > 0) {
          if (studioImageMaxReferences(model) === 0) dropped.push('studioDroppedReferences')
          next.references = []
        }
      } else {
        if (asArray(source.media).length > 0) {
          const supportsMedia = Boolean(caps.media && asArray(caps.media.types).length > 0)
          if (!supportsMedia) dropped.push('studioDroppedMedia')
          next.media = []
        }
        if (asArray(source.references).length > 0) {
          if (studioVideoMaxReferences(model) === 0) dropped.push('studioDroppedReferences')
          next.references = []
        }
        if (source.mode === 'image2video' && !(caps.media && caps.media.image_input)) {
          dropped.push('studioDroppedMode')
        }
        next.mode = 'text2video'
      }
      return { form: next, dropped }
    }

    /* ------------------------------------------------------------------ */
    /* Local drafts (image / video independent, whitelist only)            */
    /* ------------------------------------------------------------------ */

    function studioDraftStore() {
      try {
        if (typeof win === 'undefined' || !win) return null
        const store = win.localStorage
        if (
          store &&
          typeof store.getItem === 'function' &&
          typeof store.setItem === 'function' &&
          typeof store.removeItem === 'function'
        ) {
          return store
        }
      } catch {
        // Privacy mode / blocked storage: drafts silently degrade to no-op.
      }
      return null
    }

    /** Whitelist + length-clip a draft; uploaded data URLs are never persisted. */
    function sanitizeStudioDraft(family, form) {
      const source = asRecord(form)
      const result = {}
      const text = (field, limit) => {
        if (typeof source[field] !== 'string') return ''
        return source[field].length > limit ? source[field].slice(0, limit) : source[field]
      }
      const model = text('modelId', 200) || text('model', 200)
      if (model) result.model = model
      const prompt = text('prompt', 4000)
      if (prompt) result.prompt = prompt
      const negative = text('negativePrompt', 1000)
      if (negative) result.negativePrompt = negative
      const seed = text('seed', 32)
      if (seed) result.seed = seed
      if (family === 'image') {
        const ratio = text('ratio', 64)
        if (ratio) result.ratio = ratio
        const outputFormat = text('outputFormat', 64)
        if (outputFormat) result.outputFormat = outputFormat
        const size = text('size', 64)
        if (size) result.size = size
        const count = asNumber(source.count)
        if (count !== undefined && count >= 0) result.count = Math.floor(count)
        const references = []
        for (const item of asArray(source.references)) {
          const url = asString(asRecord(item).url)
          if (url && isHttpUrl(url) && url.length <= 4096 && references.length < STUDIO_REF_MAX_COUNT) {
            references.push({ url })
          }
        }
        if (references.length > 0) result.references = references
        return result
      }
      const mode = text('mode', 32)
      if (mode === 'text2video' || mode === 'image2video') result.mode = mode
      const ratio = text('ratio', 64)
      if (ratio) result.ratio = ratio
      const resolution = text('resolution', 64)
      if (resolution) result.resolution = resolution
      const duration = asNumber(source.duration)
      if (duration !== undefined && duration >= 0) result.duration = Math.floor(duration)
      if (source.watermark === true) result.watermark = true
      const videoReferences = []
      for (const item of asArray(source.references)) {
        const url = asString(asRecord(item).url)
        if (url && isHttpUrl(url) && url.length <= 4096 && videoReferences.length < STUDIO_REF_MAX_COUNT) {
          videoReferences.push({ url })
        }
      }
      if (videoReferences.length > 0) result.references = videoReferences
      const media = []
      for (const item of asArray(source.media)) {
        const record = asRecord(item)
        const type = asString(record.type)
        const url = asString(record.url)
        if (!type || !url || !Object.prototype.hasOwnProperty.call(STUDIO_MEDIA_TYPE_KEYS, type)) continue
        if (!isHttpUrl(url) || url.length > 4096 || media.length >= 8) continue
        media.push({ type, url })
      }
      if (media.length > 0) result.media = media
      return result
    }

    /** Read a draft; a broken/old-version payload is removed and treated as absent. */
    function readStudioDraft(family) {
      const key = STUDIO_DRAFT_KEYS[family]
      const store = studioDraftStore()
      if (!key || !store) return null
      const remove = () => {
        try {
          store.removeItem(key)
        } catch {
          // Removing a broken draft is best-effort.
        }
      }
      let raw
      try {
        raw = store.getItem(key)
      } catch {
        return null
      }
      if (typeof raw !== 'string' || raw.length === 0) return null
      if (raw.length > STUDIO_DRAFT_MAX_BYTES) {
        remove()
        return null
      }
      let parsed
      try {
        parsed = JSON.parse(raw)
      } catch {
        remove()
        return null
      }
      const record = asRecord(parsed)
      if (Number(record.v) !== STUDIO_DRAFT_VERSION || record.type !== family) {
        remove()
        return null
      }
      const form = sanitizeStudioDraft(family, record.form)
      if (Object.keys(form).length === 0) {
        remove()
        return null
      }
      return { form, savedAt: asString(record.savedAt) || '' }
    }

    function writeStudioDraft(family, form) {
      const key = STUDIO_DRAFT_KEYS[family]
      const store = studioDraftStore()
      if (!key || !store) return false
      const draft = sanitizeStudioDraft(family, form)
      if (Object.keys(draft).length === 0) return false
      let raw
      try {
        raw = JSON.stringify({
          v: STUDIO_DRAFT_VERSION,
          type: family,
          savedAt: new Date().toISOString(),
          form: draft,
        })
      } catch {
        return false
      }
      if (raw.length > STUDIO_DRAFT_MAX_BYTES) return false
      try {
        store.setItem(key, raw)
        return true
      } catch {
        return false
      }
    }

    function clearStudioDraft(family) {
      const key = STUDIO_DRAFT_KEYS[family]
      const store = studioDraftStore()
      if (!key || !store) return false
      try {
        store.removeItem(key)
        return true
      } catch {
        return false
      }
    }

    /** Merge a stored draft into a model's default form, capability-filtered. */
    function applyStudioDraft(family, model, base, saved) {
      const draft = sanitizeStudioDraft(family, saved)
      const merged = { ...base, ...draft, modelId: model.id }
      if (draft.references) {
        merged.references = draft.references.map(item => ({ url: item.url, name: item.url, local: false }))
      }
      return reconcileStudioForm(merged, model, family)
    }

    /** First hydration for a tab: stored draft wins over defaults when present. */
    function hydrateStudioForm(family, models, currentForm) {
      const list = asArray(models)
      if (list.length === 0) return null
      const draft = readStudioDraft(family)
      if (draft) {
        const target = list.find(item => item.id === draft.form.model) || list[0]
        return { form: applyStudioDraft(family, target, defaultStudioForm(target, family), draft.form), draft }
      }
      const current = asRecord(currentForm)
      const target = list.find(item => item.id === current.modelId) || list[0]
      return { form: reconcileStudioForm(current, target, family), draft: null }
    }

    /* ------------------------------------------------------------------ */
    /* Studio history projection (24h window, newest first)                */
    /* ------------------------------------------------------------------ */

    function studioMomentMs(value) {
      if (typeof value === 'number' && Number.isFinite(value)) return value < 1e12 ? value * 1000 : value
      const text = asString(value)
      if (!text) return undefined
      const numeric = Number(text)
      if (Number.isFinite(numeric)) return numeric < 1e12 ? numeric * 1000 : numeric
      const parsed = Date.parse(text)
      return Number.isNaN(parsed) ? undefined : parsed
    }

    function studioTaskErrorText(error) {
      if (typeof error === 'string') return asString(error) || ''
      const record = asRecord(error)
      return asString(record.message) || asString(record.code) || ''
    }

    /** Project one list payload (`{tasks:[...]}`) into newest-first history rows. */
    function normalizeStudioHistoryTasks(family, raw, nowMs) {
      const now = typeof nowMs === 'number' ? nowMs : Date.now()
      const rows = []
      for (const item of asArray(asRecord(raw).tasks)) {
        const source = asRecord(item)
        const taskId = asString(source.task_id)
        if (!taskId) continue
        const createdRaw = source.created_at !== undefined ? source.created_at : source.createdAt
        const createdAt = studioMomentMs(createdRaw)
        if (createdAt === undefined) continue
        if (now - createdAt > STUDIO_HISTORY_WINDOW_MS) continue
        const status = asString(source.status) || 'unknown'
        let images = []
        let videoUrl = ''
        if (family === 'image') {
          images = asArray(source.images).filter(value => typeof value === 'string' && isHttpUrl(value))
        } else {
          const url = asString(source.video_url)
          if (url && isHttpUrl(url)) videoUrl = url
        }
        rows.push({
          taskId,
          model: asString(source.model) || '',
          status,
          images,
          videoUrl,
          error: studioTaskErrorText(source.error),
          createdAt,
          createdRaw: createdRaw === undefined ? '' : createdRaw,
          finishedRaw: source.finished_at === undefined ? '' : source.finished_at,
          prompt: asString(source.prompt) || '',
          size: asString(source.size) || '',
        })
      }
      rows.sort((left, right) => right.createdAt - left.createdAt)
      return rows
    }

    function studioPromptEstimateLines(prompt, lineUnits) {
      const text = asString(prompt)
      if (!text.trim()) return 0
      const capacity = Number(lineUnits) > 0 ? Number(lineUnits) : 46
      const weight = character =>
        /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(character) ? 2 : 1
      let lines = 0
      for (const line of text.split(/\r?\n/)) {
        let units = 0
        for (const character of line) units += weight(character)
        lines += Math.max(1, Math.ceil(units / capacity))
      }
      return lines
    }

    function studioPromptNeedsToggle(prompt) {
      return studioPromptEstimateLines(prompt) > 3
    }

    /** Project the live image generation into a top history row (in-progress or just-finished). */
    function studioActiveHistoryRow(family, state) {
      if (family !== 'image') return null
      const source = asRecord(state)
      const form = asRecord(source.form)
      const modelId = asString(form.modelId) || ''
      const formPrompt = asString(form.prompt) || ''
      if (source.generateBusy === true) {
        return {
          taskId: '',
          localKey: 'studio-active-generating',
          inProgress: true,
          status: 'RUNNING',
          model: modelId,
          prompt: formPrompt,
          images: [],
          videoUrl: '',
          error: '',
          createdAt: Date.now(),
          createdRaw: new Date().toISOString(),
          finishedRaw: '',
          size: asString(form.size) || '',
        }
      }
      const task = asRecord(source.task)
      if (!task || task.historyReplay === true) return null
      if (asString(task.status) !== 'succeeded') return null
      const images = asArray(task.images).filter(value => typeof value === 'string' && isHttpUrl(value))
      if (images.length === 0) return null
      const createdAt = studioMomentMs(task.created_at) ?? Date.now()
      return {
        taskId: asString(task.task_id) || '',
        localKey: asString(task.task_id) || 'studio-active-result',
        inProgress: false,
        status: 'succeeded',
        model: asString(task.model) || modelId,
        prompt: asString(task.prompt) || formPrompt,
        images,
        videoUrl: '',
        error: '',
        createdAt,
        createdRaw: task.created_at === undefined || task.created_at === null ? createdAt : task.created_at,
        finishedRaw: task.finished_at === undefined || task.finished_at === null ? '' : task.finished_at,
        size: asString(task.size) || asString(form.size) || '',
      }
    }

    /** Merge the live row into the fetched list, deduping by taskId and keeping in-progress first. */
    function studioMergeHistoryRows(rows, activeRow) {
      const list = asArray(rows).filter(Boolean)
      if (!activeRow) return list
      if (activeRow.inProgress) {
        return [activeRow, ...list.filter(row => !activeRow.taskId || row.taskId !== activeRow.taskId)]
      }
      if (activeRow.taskId) {
        const index = list.findIndex(row => row.taskId === activeRow.taskId)
        if (index >= 0) {
          if (studioInFlight(asString(list[index].status))) {
            const next = list.slice()
            next[index] = activeRow
            return next
          }
          return list
        }
      }
      return [activeRow, ...list]
    }

    /** Convert a history row into the task projection the result pane renders. */
    function studioHistoryTask(row) {
      const task = {
        task_id: row.taskId,
        model: row.model,
        status: row.status,
        created_at: row.createdRaw,
        finished_at: row.finishedRaw,
        historyReplay: true,
      }
      if (row.videoUrl) task.video_url = row.videoUrl
      if (row.images.length > 0) task.images = row.images
      if (row.error) task.error = row.error
      if (row.size) task.size = row.size
      if (row.prompt) task.prompt = row.prompt
      return task
    }

    function studioOpenUrl(url) {
      if (!isHttpUrl(url)) return false
      try {
        if (win && typeof win.open === 'function') {
          win.open(url, '_blank')
          return true
        }
      } catch {
        // Opening a link is best-effort.
      }
      return false
    }

    async function studioCopyUrl(url) {
      if (!isHttpUrl(url)) return false
      try {
        if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.writeText === 'function') {
          await win.navigator.clipboard.writeText(url)
          return true
        }
      } catch {
        // Clipboard access is best-effort.
      }
      return false
    }

function studioStatusTone(status) {
      if (status === 'succeeded') return 'ok'
      if (status === 'failed') return 'danger'
      if (status === 'cancelled') return 'muted'
      if (status === 'queued' || status === 'running') return 'pending'
      return 'muted'
    }

    function studioStatusLabel(t, status) {
      if (status === 'queued') return t('studioStatusQueued')
      if (status === 'running') return t('studioStatusRunning')
      if (status === 'succeeded') return t('studioStatusSucceeded')
      if (status === 'failed') return t('studioStatusFailed')
      if (status === 'cancelled') return t('studioStatusCancelled')
      return t('studioStatusUnknown')
    }

    function studioInFlight(status) {
      return status === 'queued' || status === 'running'
    }

    /** Scroll the Studio panel into view (the module card's "Open" entry). */
    function openStudioPanel() {
      try {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return
        const node = document.getElementById('cxts-hub-studio')
        if (node && typeof node.scrollIntoView === 'function') node.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } catch {
        // Scrolling is a convenience only; never break the panel.
      }
    }

    function accountBadge(t, status) {
      const phase = status ? status.phase : 'loading'
      if (phase === 'loading') return [t('accountBadgeLoading'), 'muted']
      if (phase === 'signedIn') return [t('accountBadgeSignedIn'), 'ok']
      if (phase === 'expired') return [t('accountBadgeExpired'), 'danger']
      if (phase === 'disabled') return [t('accountBadgeDisabled'), 'muted']
      if (phase === 'unavailable') return [t('accountBadgeUnavailable'), 'muted']
      if (phase === 'error') return [t('accountBadgeError'), 'danger']
      return [t('accountBadgeSignedOut'), 'muted']
    }

    function accountModuleValue(t, status) {
      const phase = status ? status.phase : 'loading'
      if (phase === 'signedIn') return t('moduleAccountValueSignedIn')
      if (phase === 'expired') return t('moduleAccountValueExpired')
      if (phase === 'disabled' || phase === 'unavailable') return t('moduleAccountValueDisabled')
      if (phase === 'loading') return t('accountBadgeLoading')
      return t('moduleAccountValueSignedOut')
    }

    async function hostCommand(action, payload) {
      const fetcher = win && typeof win.fetch === 'function' ? win.fetch.bind(win) : undefined
      if (!fetcher) return { ok: false, code: 'host_unavailable', message: '' }
      let response
      try {
        response = await fetcher(HOST_COMMAND_BASE + action, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(payload === undefined ? {} : payload),
          credentials: 'same-origin',
          cache: 'no-store',
        })
      } catch {
        return { ok: false, code: 'host_network_error', message: '' }
      }
      if (!response || typeof response !== 'object') return { ok: false, code: 'invalid_response', message: '' }
      if (response.status === 404) return { ok: false, code: 'host_unavailable', message: '' }
      if (response.status === 401 || response.status === 403) return { ok: false, code: 'host_unauthorized', message: '' }
      let body
      try {
        body = await response.json()
      } catch {
        return { ok: false, code: 'invalid_response', message: '' }
      }
      if (!body || typeof body !== 'object') return { ok: false, code: 'invalid_response', message: '' }
      if (body.ok === true && body.data && typeof body.data === 'object') return { ok: true, data: body.data }
      const error = body.error && typeof body.error === 'object' ? body.error : {}
      return {
        ok: false,
        code: asString(error.code) || 'host_error',
        message: asString(error.message) || '',
      }
    }

    function announceAccountChanged() {
      try {
        if (typeof win === 'undefined' || !win || typeof win.dispatchEvent !== 'function') return
        const EventCtor = typeof win.Event === 'function' ? win.Event : typeof Event === 'function' ? Event : undefined
        if (EventCtor) win.dispatchEvent(new EventCtor('cxts-hub-account-changed'))
      } catch {
        // Cross-window event dispatch is best-effort; polling remains the fallback.
      }
    }

    /** Auto sign-in only runs on the CXTS team portal origin. */
    function isCxtsPortalHost() {
      try {
        return Boolean(win && win.location && win.location.hostname === AUTO_LOGIN_HOST)
      } catch {
        return false
      }
    }

    function currentHostname() {
      try {
        return asString(win && win.location && win.location.hostname) || ''
      } catch {
        return ''
      }
    }

    function maskPortalIdentity(username) {
      const value = asString(username) || ''
      if (!value) return ''
      if (value.length <= 4) return '***'
      return value.slice(0, 2) + '***' + value.slice(-2)
    }

    /**
     * Read the signed-in portal account name from the same-origin control plane
     * for diagnostics only. It is never used as the CxTS account identifier and
     * never sent to the plugin login backend.
     */
    function readPortalIdentity() {
      const fetcher = win && typeof win.fetch === 'function' ? win.fetch.bind(win) : undefined
      if (!fetcher) return Promise.resolve({ available: false, username: '' })
      return fetcher(PORTAL_IDENTITY_URL, {
        method: 'GET',
        headers: { accept: 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
      })
        .then(response => (response && response.ok ? response.json() : null))
        .then(identity => {
          const record = identity && typeof identity === 'object' ? identity : {}
          const username = asString(record.username) || ''
          return { available: Boolean(username), username }
        })
        .catch(() => ({ available: false, username: '' }))
    }

    /**
     * Secret-free automatic-login diagnostics shared by the About tab and the
     * settings diagnostics copy. Only hostnames, booleans, stable codes, key
     * fingerprint prefixes and masked portal names appear here.
     */
    function autoLoginDiagnosticText(controller, consoleState) {
      const model = controller && controller.model ? controller.model : {}
      const portal = asRecord(model.portal)
      const auto = asRecord(model.autoLogin)
      const settings = asRecord(consoleState && consoleState.settings)
      const runtimeAuto = asRecord(asRecord(settings.runtime).autoLogin)
      const hostname = asString(portal.hostname) || currentHostname() || '—'
      const eligible = portal.isCxtsPortal === true ? 'yes' : 'no'
      const identityAvailable = portal.identityAvailable
      const identityText =
        identityAvailable === true
          ? 'resolved(masked=' + (asString(portal.identityMasked) || '—') + ')'
          : identityAvailable === false
            ? 'unavailable'
            : 'not_checked'
      const attempted = auto.attempted === true ? 'true' : 'false'
      const ok = auto.ok === true ? 'true' : 'false'
      const code = asString(auto.code) || '—'
      const reason = asString(auto.reason) || asString(runtimeAuto.suppressionReason) || '—'
      const suppressed =
        auto.code === 'suppressed' || auto.suppressed === true || runtimeAuto.suppressed === true ? 'yes' : 'no'
      const lastOutcome = asString(runtimeAuto.lastOutcome) || '—'
      const lastCode = asString(runtimeAuto.lastCode) || '—'
      const lastAttemptAt = asNumber(runtimeAuto.lastAttemptAt)
      const lastAttempt = lastAttemptAt !== undefined && lastAttemptAt > 0
        ? consoleClockTime(new Date(lastAttemptAt * 1000))
        : '—'
      const keyConfigured =
        runtimeAuto.keyConfigured === true ? 'yes' : runtimeAuto.keyConfigured === false ? 'no' : 'unknown'
      const keySource = asString(runtimeAuto.keySource) || '—'
      const keyFingerprintPrefix = asString(runtimeAuto.keyFingerprintPrefix) || '—'
      const strategyVersion = asNumber(runtimeAuto.strategyVersion)
      const autoLoginStrategyVersion = asNumber(runtimeAuto.autoLoginStrategyVersion) ?? strategyVersion
      return (
        `host=${hostname} eligible=${eligible} portal=${identityText} ` +
        `attempted=${attempted} ok=${ok} code=${code} suppressed=${suppressed} reason=${reason} ` +
        `lastOutcome=${lastOutcome} lastCode=${lastCode} lastAttempt=${lastAttempt} ` +
        `keyConfigured=${keyConfigured} keySource=${keySource} keyFingerprintPrefix=${keyFingerprintPrefix} ` +
        `strategyVersion=${strategyVersion === undefined ? '—' : strategyVersion} ` +
        `autoLoginStrategyVersion=${autoLoginStrategyVersion === undefined ? '—' : autoLoginStrategyVersion}`
      )
    }

    function useAccountController() {
      const [model, setModel] = useState({
        status: null,
        loading: true,
        busy: null,
        error: null,
        warning: null,
        autoLogin: null,
        portal: {
          hostname: currentHostname(),
          isCxtsPortal: isCxtsPortalHost(),
          identityAvailable: null,
          identityMasked: '',
        },
        lastRefreshAt: null,
        openedAt: consoleClockTime(),
      })
      const aliveRef = useRef(true)
      const modelRef = useRef(model)
      const autoLoginInFlightRef = useRef(false)
      modelRef.current = model

      function applyStatus(status, extras) {
        setModel(current => ({
          ...current,
          status,
          loading: false,
          busy: null,
          error: null,
          autoLogin: null,
          lastRefreshAt: consoleClockTime(),
          ...(extras || {}),
        }))
      }

      function applyFailure(failure) {
        setModel(current => ({ ...current, loading: false, busy: null, error: failure, lastRefreshAt: consoleClockTime() }))
      }

      async function runStatus() {
        const result = await hostCommand('status', {})
        if (!aliveRef.current) return
        if (result.ok) applyStatus(result.data)
        else applyFailure(result)
      }

      async function attemptAutoLogin(payload) {
        if (!isCxtsPortalHost() || autoLoginInFlightRef.current) return null
        const snapshot = modelRef.current
        if (snapshot.busy === 'login' || snapshot.busy === 'logout') return null
        autoLoginInFlightRef.current = true
        try {
          const identity = await readPortalIdentity()
          if (!aliveRef.current) return null
          setModel(current => ({
            ...current,
            portal: {
              hostname: currentHostname(),
              isCxtsPortal: true,
              identityAvailable: identity.available,
              identityMasked: maskPortalIdentity(identity.username),
            },
          }))
          const result = await hostCommand('auto-login', payload || {})
          if (!aliveRef.current) return null
          if (result.ok) {
            const autoLogin =
              result.data && result.data.autoLogin && typeof result.data.autoLogin === 'object'
                ? result.data.autoLogin
                : null
            const previousFailure = modelRef.current.autoLogin
            const keepFailureNotice =
              previousFailure &&
              previousFailure.attempted === true &&
              previousFailure.ok === false &&
              result.data &&
              result.data.phase !== 'signedIn' &&
              autoLogin &&
              autoLogin.attempted === false &&
              autoLogin.code === 'suppressed'
            setModel(current => ({
              ...current,
              status: result.data,
              loading: false,
              busy: null,
              error: null,
              autoLogin: keepFailureNotice ? previousFailure : autoLogin,
              lastRefreshAt: consoleClockTime(),
            }))
            if (result.data && result.data.phase === 'signedIn') announceAccountChanged()
            return autoLogin
          }
          const autoLogin = { attempted: true, ok: false, code: result.code || 'auto_login_failed', retryable: true }
          setModel(current => ({ ...current, autoLogin, lastRefreshAt: consoleClockTime() }))
          return autoLogin
        } finally {
          autoLoginInFlightRef.current = false
        }
      }

      async function runAutoLogin() {
        if (modelRef.current.error) return null
        return attemptAutoLogin({})
      }

      async function retryAutoLogin() {
        return attemptAutoLogin({ retry: true })
      }

      async function runLogin(action, payload) {
        setModel(current => ({ ...current, busy: 'login', error: null, warning: null }))
        const result = await hostCommand(action, payload)
        if (!aliveRef.current) return { ok: false, error: result }
        if (result.ok) {
          applyStatus(result.data)
          announceAccountChanged()
          return { ok: true }
        }
        applyFailure(result)
        return { ok: false, error: result }
      }

      function loginKey(identifier, apiKey) {
        return runLogin('login/key', { identifier, apiKey })
      }

      async function logout() {
        setModel(current => ({ ...current, busy: 'logout', error: null }))
        const result = await hostCommand('logout', {})
        if (!aliveRef.current) return
        if (!result.ok) {
          applyFailure(result)
          return
        }
        const logoutInfo = result.data.logout && typeof result.data.logout === 'object' ? result.data.logout : {}
        applyStatus(result.data, {
          warning: logoutInfo.warning && typeof logoutInfo.warning === 'object' ? logoutInfo.warning : null,
        })
        announceAccountChanged()
      }

      async function refreshProfile() {
        setModel(current => ({ ...current, busy: 'refresh', error: null }))
        const result = await hostCommand('profile', {})
        if (!aliveRef.current) return
        if (result.ok) {
          applyStatus(result.data)
          announceAccountChanged()
        } else applyFailure(result)
      }

      async function retryRefresh() {
        setModel(current => ({ ...current, busy: 'refresh', error: null }))
        const result = await hostCommand('refresh', {})
        if (!aliveRef.current) return
        if (result.ok) {
          applyStatus(result.data)
          announceAccountChanged()
        } else applyFailure(result)
      }

      useEffect(() => {
        aliveRef.current = true
        void runStatus()
        return () => {
          aliveRef.current = false
        }
      }, [])

      useEffect(() => {
        if (!isCxtsPortalHost()) return undefined
        const phase = model.status ? model.status.phase : null
        if (!model.status || model.loading || (phase !== 'signedOut' && phase !== 'expired')) return undefined
        let cancelled = false
        let timer
        let delay = AUTO_LOGIN_POLL_MS
        const schedule = ms => {
          if (cancelled || !win || typeof win.setTimeout !== 'function') return
          timer = win.setTimeout(() => {
            if (cancelled) return
            void tick()
          }, ms)
        }
        const tick = async () => {
          const auto = await runAutoLogin()
          if (cancelled) return
          if (auto && auto.ok === true) return
          // Transient failures, no-key and suppressed states all back off up to
          // a hard ceiling; focus/visibility still trigger an immediate retry.
          delay = Math.min(AUTO_LOGIN_RETRY_MAX_MS, Math.max(AUTO_LOGIN_POLL_MS, delay * 2))
          schedule(delay)
        }
        void tick()
        const onFocus = () => {
          if (cancelled) return
          delay = AUTO_LOGIN_POLL_MS
          void runAutoLogin()
        }
        const onVisibility = () => {
          if (cancelled || typeof document === 'undefined' || document.visibilityState !== 'visible') return
          delay = AUTO_LOGIN_POLL_MS
          void runAutoLogin()
        }
        if (win && typeof win.addEventListener === 'function') win.addEventListener('focus', onFocus)
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', onVisibility)
        }
        return () => {
          cancelled = true
          if (timer !== undefined && win && typeof win.clearTimeout === 'function') win.clearTimeout(timer)
          if (win && typeof win.removeEventListener === 'function') win.removeEventListener('focus', onFocus)
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', onVisibility)
          }
        }
      }, [model.status ? model.status.phase : null, model.loading])

      return {
        model,
        reload: runStatus,
        loginKey,
        logout,
        refreshProfile,
        retryRefresh,
        runAutoLogin,
        retryAutoLogin,
      }
    }

        const STUDIO_POLL_BASE_MS = 4000
    const STUDIO_POLL_MAX_MS = 15000

    /**
     * Image media types (L-149). The backend counts exactly these as "image
     * input"; `reference_video` is a video input, not image input. The list is a
     * protocol constant (not a model capability): which of these a model accepts
     * is decided by `caps.media.types` from the Host catalog.
     */
    const STUDIO_IMAGE_MEDIA_TYPES = ['first_image', 'last_image', 'reference_image']
    /** Localized labels for the media type dropdown (catalog values stay English). */
    const STUDIO_MEDIA_TYPE_KEYS = {
      first_image: 'studioMediaTypeFirstImage',
      last_image: 'studioMediaTypeLastImage',
      reference_image: 'studioMediaTypeReferenceImage',
      reference_video: 'studioMediaTypeReferenceVideo',
    }

    /** Poll cadence grows by 1s per failed attempt, capped at 15s. */
    function studioPollDelay(attempts) {
      const value = asNumber(attempts) || 0
      return Math.min(STUDIO_POLL_MAX_MS, STUDIO_POLL_BASE_MS + Math.max(0, Math.min(8, Math.round(value))) * 1000)
    }

    /** Simulated progress for the synchronous image endpoint (same curve as the web page). */
    function studioNextImageProgress(current) {
      const value = Number(current)
      const safe = Number.isFinite(value) ? Math.max(10, Math.min(94, Math.round(value))) : 10
      if (safe >= 94) return 94
      return Math.min(94, safe + Math.max(1, Math.ceil((94 - safe) * 0.12)))
    }

    /**
     * Fixed per-family Host command names. This is the **only** place the two tabs
     * differ on the wire; the form/quote/submit/poll/result flow itself is shared.
     */
    const STUDIO_FAMILY_COMMANDS = {
      video: {
        quote: 'video-quote',
        generate: 'video-generate',
        task: 'video-task',
        cancel: 'video-cancel',
        final: 'video-final',
        tasks: 'video-tasks',
      },
      image: {
        quote: 'image-quote',
        generate: 'image-generate',
        task: 'image-task',
        tasks: 'image-tasks',
      },
    }

    /**
     * Read the unified Studio capability block once per allowed session.
     * Every model of every tab is projected into `{ id, name, caps }`; the panel
     * renders only the capability blocks that exist, so adding a model (or a
     * whole new family) never needs a renderer change.
     */
    function useStudioModels(t, status) {
      const allowed = studioReadiness(t, status).allowed
      const [model, setModel] = useState({ tabs: [], loading: false, error: null, reloadTick: 0 })
      const aliveRef = useRef(true)
      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])
      const reloadTick = model.reloadTick
      useEffect(() => {
        if (!allowed) {
          setModel(current => ({ ...current, tabs: [], loading: false, error: null }))
          return undefined
        }
        let cancelled = false
        setModel(current => ({ ...current, loading: true, error: null }))
        void (async () => {
          const result = await hostCommand('studio-models', {})
          if (cancelled || !aliveRef.current) return
          if (!result.ok) {
            setModel(current => ({ ...current, tabs: [], loading: false, error: result }))
            return
          }
          const tabs = normalizeStudioTabs(asRecord(result.data).tabs)
          setModel(current => ({ ...current, tabs, loading: false, error: null }))
        })()
        return () => {
          cancelled = true
        }
      }, [allowed, reloadTick])
      function reload() {
        setModel(current => ({ ...current, reloadTick: current.reloadTick + 1 }))
      }
      return { tabs: model.tabs, loading: model.loading, error: model.error, reload, allowed }
    }

    /* ------------------------------------------------------------------ */
    /* Studio API Key selection (aligned with web Playground apiKeys)      */
    /* ------------------------------------------------------------------ */

    // Same storage key as the web playground so the selection survives tab
    // switches and reloads; image and video tabs share it.
    const STUDIO_API_KEY_STORAGE_KEY = 'cxts.playground.apiKeyId'
    const STUDIO_API_KEY_ENABLED_STATUS = 1

    function normalizeStudioApiKeyId(value) {
      const id = Number(value)
      return Number.isInteger(id) && id > 0 ? id : 0
    }

    function readStoredStudioApiKeyId() {
      try {
        const store = studioDraftStore()
        return store ? normalizeStudioApiKeyId(store.getItem(STUDIO_API_KEY_STORAGE_KEY)) : 0
      } catch {
        return 0
      }
    }

    function writeStoredStudioApiKeyId(value) {
      const id = normalizeStudioApiKeyId(value)
      const store = studioDraftStore()
      if (!store) return false
      try {
        if (id) store.setItem(STUDIO_API_KEY_STORAGE_KEY, String(id))
        else store.removeItem(STUDIO_API_KEY_STORAGE_KEY)
        return true
      } catch {
        return false
      }
    }

    /** The backend already masks `key`; this also keeps raw input from leaking. */
    function studioMaskApiKey(key) {
      const raw = asString(key) ?? ''
      if (!raw) return ''
      if (raw.includes('****')) return raw
      const text = raw.startsWith('sk-') ? raw : 'sk-' + raw
      if (text.length <= 12) return text.slice(0, 3) + '****'
      return text.slice(0, 6) + '****' + text.slice(-6)
    }

    function studioApiKeyOptionLabel(item) {
      const source = asRecord(item)
      const name = asString(source.name) || 'API Key'
      const masked = studioMaskApiKey(source.key)
      return masked ? name + '\uFF08' + masked + '\uFF09' : name
    }

    /**
     * Project the Host studio-api-keys rows with the exact web rule: only
     * `status === 1` (enabled) keys are selectable; backend validates quota /
     * expiry / ownership on quote and submit. Order stays backend id DESC.
     */
    function usableStudioApiKeys(payload) {
      const body = asRecord(payload)
      const nested = asRecord(body.data)
      const rows = Array.isArray(body.data) ? body.data : Array.isArray(nested.data) ? nested.data : []
      return rows
        .filter(row => Number(asRecord(row).status) === STUDIO_API_KEY_ENABLED_STATUS && normalizeStudioApiKeyId(asRecord(row).id) > 0)
        .map(row => {
          const item = asRecord(row)
          const id = normalizeStudioApiKeyId(item.id)
          return { id, name: asString(item.name) || 'Key #' + id, key: asString(item.key) || '' }
        })
    }

    /**
     * Selection rule (same as web resolveApiKeySelection):
     *   cached key still usable => restore it;
     *   no cached key => default to first/newest enabled key;
     *   cached key deleted/disabled => keep unselected (0), never auto-fallback.
     */
    function resolveStudioApiKeySelection(keys, storedId) {
      const list = Array.isArray(keys) ? keys : []
      const wanted = normalizeStudioApiKeyId(storedId)
      if (list.length === 0) return { keyId: 0, reason: wanted > 0 ? 'stale' : 'empty' }
      const hit = wanted ? list.find(item => normalizeStudioApiKeyId(item.id) === wanted) : null
      if (hit) return { keyId: normalizeStudioApiKeyId(hit.id), reason: 'restored' }
      if (wanted > 0) return { keyId: 0, reason: 'stale' }
      return { keyId: normalizeStudioApiKeyId(list[0].id), reason: 'default' }
    }

    /**
     * Load the user's API Keys for Studio. Mirrors usePlaygroundApiKeys:
     * status loading/ready/error; selectedId persisted across image/video and
     * reloads; stale selection stays unselected (for the required-key gate).
     * `去添加 →` opens the website API-key page; when the window regains focus
     * the list reloads and selects the newest key (same as the web modal).
     */
    function useStudioApiKeys(allowed) {
      const [state, setState] = useState(() => ({
        keys: [],
        status: allowed ? 'loading' : 'locked',
        storedId: readStoredStudioApiKeyId(),
        manageUrl: '',
      }))
      const [reloadTick, setReloadTick] = useState(0)
      const aliveRef = useRef(true)
      const selectNewestRef = useRef(false)
      const openedManageRef = useRef(false)

      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])

      useEffect(() => {
        if (!allowed) {
          setState(current => ({ ...current, keys: [], status: 'locked', storedId: readStoredStudioApiKeyId() }))
          return undefined
        }
        let cancelled = false
        setState(current => ({ ...current, status: 'loading' }))
        void (async () => {
          const result = await hostCommand('studio-api-keys', {})
          if (cancelled || !aliveRef.current) return
          if (!result.ok) {
            selectNewestRef.current = false
            setState(current => ({ ...current, keys: [], status: 'error' }))
            return
          }
          const data = asRecord(result.data)
          const list = usableStudioApiKeys(data)
          const manageUrl = asString(data.manage_url) || ''
          if (selectNewestRef.current && list.length > 0) {
            selectNewestRef.current = false
            const newest = list.reduce((best, item) => (item.id > best.id ? item : best), list[0])
            writeStoredStudioApiKeyId(newest.id)
            setState(current => ({ ...current, keys: list, status: 'ready', storedId: newest.id, manageUrl }))
            return
          }
          selectNewestRef.current = false
          const resolved = resolveStudioApiKeySelection(list, readStoredStudioApiKeyId())
          if (resolved.keyId) writeStoredStudioApiKeyId(resolved.keyId)
          else if (resolved.reason === 'stale') writeStoredStudioApiKeyId(0)
          setState(current => ({ ...current, keys: list, status: 'ready', storedId: resolved.keyId, manageUrl }))
        })()
        return () => {
          cancelled = true
        }
      }, [allowed, reloadTick])

      useEffect(() => {
        if (typeof win === 'undefined' || !win || typeof win.addEventListener !== 'function') return undefined
        const onFocus = () => {
          if (!openedManageRef.current) return
          openedManageRef.current = false
          selectNewestRef.current = true
          setReloadTick(current => current + 1)
        }
        win.addEventListener('focus', onFocus)
        return () => {
          if (typeof win.removeEventListener === 'function') win.removeEventListener('focus', onFocus)
        }
      }, [])

      const selectedId = state.keys.some(item => item.id === state.storedId) ? state.storedId : 0

      function select(value) {
        if (!state.keys.length) return
        const wanted = normalizeStudioApiKeyId(value)
        if (!wanted) {
          writeStoredStudioApiKeyId(0)
          setState(current => ({ ...current, storedId: 0 }))
          return
        }
        const next = resolveStudioApiKeySelection(state.keys, wanted)
        writeStoredStudioApiKeyId(next.keyId)
        setState(current => ({ ...current, storedId: next.keyId }))
      }

      function requestCreate() {
        openedManageRef.current = true
        studioOpenUrl(state.manageUrl || 'https://www.cxts.top/panel/api-keys')
      }

      return {
        keys: state.keys,
        status: state.status,
        selectedId,
        manageUrl: state.manageUrl,
        select,
        requestCreate,
      }
    }

    /**
     * Studio state machine shared by both tabs: capability-driven form -> quote ->
     * generate -> poll (video only, stop on terminal state) -> result actions.
     * The `family` only selects the fixed Host command names; every field the form
     * renders/sends is decided by `model.caps`.
     */
    function useStudioController(t, status, family, models) {
      const access = studioReadiness(t, status)
      const allowed = access.allowed
      const commands = STUDIO_FAMILY_COMMANDS[family] || STUDIO_FAMILY_COMMANDS.video
      const apiKeys = useStudioApiKeys(allowed)
      const [state, setState] = useState({
        form: defaultStudioForm(models && models.length > 0 ? models[0] : null, family),
        draftFamily: '',
        draftRestored: false,
        draftCleared: false,
        dropped: null,
        formError: null,
        quote: null,
        quoteBusy: false,
        generateBusy: false,
        imageProgress: 0,
        task: null,
        taskError: null,
        cancelBusy: false,
        cancelError: null,
        finalBusy: false,
        advancedOpen: false,
        pollAttempts: 0,
        pollTick: 0,
        pollStopped: false,
        copied: false,
      })
      const aliveRef = useRef(true)
      const dirtyRef = useRef(false)

      function patch(update) {
        setState(current => ({ ...current, ...(typeof update === 'function' ? update(current) : update) }))
      }

      function modelFor(id) {
        return (models || []).find(item => item.id === id)
      }

      function selectedModel() {
        return modelFor(state.form.modelId)
      }

      /** Media rows the model accepts (`{type,url}`; URL validity is checked on submit). */
      function capturedMedia(form, model) {
        const caps = model && model.caps ? model.caps : {}
        if (!caps.media) return []
        const allowed = asArray(caps.media.types)
        const media = []
        for (const item of asArray(form.media)) {
          const source = asRecord(item)
          const type = asString(source.type)
          const url = asString(source.url)
          if (!type || !url) continue
          // Image inputs are owned by `references`; only reference videos stay
          // in `media` (single image → first_image, multiple → reference_image).
          if (type !== 'reference_video') continue
          if (!allowed.includes(type)) return undefined
          media.push({ type, url })
        }
        if (form.mode === 'image2video') {
          const refs = capturedReferences(form, model)
          if (refs.length === 1) {
            if (!allowed.includes('first_image')) return undefined
            media.push({ type: 'first_image', url: refs[0] })
          } else if (refs.length > 1) {
            if (!allowed.includes('reference_image')) return undefined
            for (const url of refs) media.push({ type: 'reference_image', url })
          }
        }
        return media
      }

      /** Reference image URLs for the image tab (http(s) or uploaded data URL). */
      function capturedReferences(form, model) {
        const refs = []
        for (const item of asArray(form.references)) {
          const url = asString(asRecord(item).url)
          if (url) refs.push(url)
        }
        return refs.slice(0, Math.max(0, studioReferenceMax(model, family)))
      }

      function selectModel(modelId) {
        const target = modelFor(modelId)
        if (!target) return
        dirtyRef.current = true
        setState(current => {
          const switched = switchStudioModel(current.form, target, family)
          return {
            ...current,
            form: switched.form,
            dropped: switched.dropped.length > 0 ? switched.dropped : null,
            formError: null,
            quote: null,
            task: null,
            taskError: null,
            cancelBusy: false,
            cancelError: null,
            finalBusy: false,
            pollAttempts: 0,
            pollTick: current.pollTick + 1,
            pollStopped: true,
            copied: false,
            draftCleared: false,
          }
        })
      }

      function setField(field, value) {
        dirtyRef.current = true
        setState(current => ({
          ...current,
          form: { ...current.form, [field]: value },
          formError: null,
          quote: null,
          draftCleared: false,
        }))
      }

      /** Switch the billing API Key; clear a previous key-related form error. */
      function selectApiKey(value) {
        apiKeys.select(value)
        patch(current => {
          const error = current.formError
          const marker = error && (error.key || error.code)
          if (marker && /api.?key/i.test(String(marker))) return { ...current, formError: null }
          return current
        })
      }

      /** Image ratio picker: selecting a ratio also picks its mapped contract size. */
      function setImageRatio(value) {
        dirtyRef.current = true
        setState(current => {
          const model = modelFor(current.form.modelId)
          const options = studioImageRatioOptions(model)
          const selected = options.find(option => option.value === value)
          const form = { ...current.form, ratio: selected ? selected.value : '' }
          if (selected && selected.size && model.caps.size && model.caps.size.options.includes(selected.size)) {
            form.size = selected.size
          }
          return { ...current, form, formError: null, quote: null, draftCleared: false }
        })
      }

      /** Image size picker: keep the selected ratio only when it still maps to this size. */
      function setImageSize(value) {
        dirtyRef.current = true
        setState(current => {
          const model = modelFor(current.form.modelId)
          const form = { ...current.form, size: value }
          if (form.ratio) {
            const options = studioImageRatioOptions(model)
            const currentOption = options.find(option => option.value === form.ratio)
            if (currentOption && currentOption.size && currentOption.size !== value) {
              const matching = options.find(option => option.size === value)
              form.ratio = matching ? matching.value : ''
            }
          }
          return { ...current, form, formError: null, quote: null, draftCleared: false }
        })
      }

      /** Add reference items (uploaded files or http(s) URLs), capped by the model. */
      function addReferences(items) {
        const nextItems = asArray(items).filter(item => isUsableReferenceUrl(asRecord(item).url))
        if (nextItems.length === 0) return
        dirtyRef.current = true
        setState(current => {
          const model = modelFor(current.form.modelId)
          const maxRefs = studioReferenceMax(model, family)
          if (maxRefs <= 0) return current
          const existing = asArray(current.form.references)
          const merged = [...existing]
          for (const item of nextItems) {
            if (merged.length >= maxRefs) break
            merged.push(asRecord(item))
          }
          return {
            ...current,
            form: { ...current.form, references: merged },
            formError: null,
            quote: null,
            draftCleared: false,
          }
        })
      }

      function removeReference(index) {
        dirtyRef.current = true
        setState(current => ({
          ...current,
          form: {
            ...current.form,
            references: asArray(current.form.references).filter((item, position) => position !== index),
          },
          formError: null,
          quote: null,
          draftCleared: false,
        }))
      }

      /**
       * 图生视频 / 文生视频 switch (L-149). Switching back to text-to-video drops
       * the image rows (they would be rejected by the image-input gate), while
       * reference videos stay — they are not image input.
       */
      function setMode(mode) {
        const nextMode = mode === 'image2video' ? 'image2video' : 'text2video'
        dirtyRef.current = true
        setState(current => {
          const model = modelFor(current.form.modelId)
          const caps = model && model.caps ? model.caps : {}
          if (nextMode === 'image2video' && (!caps.media || !caps.media.image_input)) return current
          return {
            ...current,
            form: { ...current.form, mode: nextMode },
            formError: null,
            quote: null,
            draftCleared: false,
          }
        })
      }

      function addMedia(preferredType) {
        dirtyRef.current = true
        setState(current => {
          const model = modelFor(current.form.modelId)
          const mediaCaps = model && model.caps.media ? model.caps.media : undefined
          const types = mediaCaps ? asArray(mediaCaps.types) : []
          if (types.length === 0) return current
          const wanted = asString(preferredType) || 'reference_video'
          if (!types.includes(wanted)) return current
          return {
            ...current,
            form: { ...current.form, media: [...current.form.media, { type: wanted, url: '' }] },
            formError: null,
            quote: null,
            draftCleared: false,
          }
        })
      }

      function updateMedia(index, field, value) {
        dirtyRef.current = true
        setState(current => ({
          ...current,
          form: {
            ...current.form,
            media: current.form.media.map((item, position) =>
              position === index ? { ...item, [field]: value } : item,
            ),
          },
          formError: null,
          quote: null,
          draftCleared: false,
        }))
      }

      function removeMedia(index) {
        dirtyRef.current = true
        setState(current => {
          const media = current.form.media.filter((item, position) => position !== index)
          const form = { ...current.form, media }
          // `adaptive` exists only while media is present; fall back to the first
          // concrete ratio of the selected model when the last row is removed.
          if (form.ratio === 'adaptive' && media.length === 0) {
            const model = modelFor(form.modelId)
            if (model && model.caps.ratio && model.caps.ratio.options.length > 0) form.ratio = model.caps.ratio.options[0]
          }
          return { ...current, form, formError: null, quote: null, draftCleared: false }
        })
      }

      function setAdvanced(open) {
        patch({ advancedOpen: open === true })
      }

      /** Client-side validation mirrors the Host whitelist and gives fast feedback. */
      function validateForm(forGenerate) {
        const model = selectedModel()
        if (!model) return { key: 'studioNoModels' }
        const caps = model.caps
        const media = capturedMedia(state.form, model)
        if (media === undefined) return { key: 'studioInvalidMediaUrl' }
        for (const item of media) {
          if (!isUsableMediaUrl(item.type, item.url)) return { key: 'studioInvalidMediaUrl' }
        }
        if (caps.duration) {
          const duration = asNumber(state.form.duration)
          if (
            duration === undefined ||
            !Number.isInteger(duration) ||
            duration < caps.duration.min ||
            duration > caps.duration.max
          ) {
            return { key: 'studioInvalidDuration' }
          }
        }
        if (family === 'image') {
          // Reference images: only when the image model declares the capability.
          const refs = capturedReferences(state.form, model)
          const maxRefs = studioImageMaxReferences(model)
          const rawRefs = asArray(state.form.references).filter(item => asString(asRecord(item).url))
          if (rawRefs.length > 0) {
            if (maxRefs <= 0) return { key: 'studioInvalidReferenceCount' }
            if (rawRefs.length > maxRefs) return { key: 'studioInvalidReferenceCount' }
            if (rawRefs.some(item => !isUsableReferenceUrl(asRecord(item).url))) {
              return { key: 'studioInvalidReferenceUrl' }
            }
          }
          if (refs.length === 0 && rawRefs.length > 0) return { key: 'studioInvalidReferenceUrl' }
          const ratioOptions = studioImageRatioOptions(model)
          if (state.form.ratio) {
            if (ratioOptions.length === 0 || !ratioOptions.some(option => option.value === state.form.ratio)) {
              return { key: 'studioInvalidImageRatio' }
            }
          }
          const formats = studioImageOutputFormats(model)
          if (state.form.outputFormat) {
            if (formats.length === 0 || !formats.some(option => option.value === state.form.outputFormat)) {
              return { key: 'studioInvalidOutputFormat' }
            }
          }
        } else if (caps.ratio) {
          if (state.form.ratio === 'adaptive') {
            if (!caps.ratio.adaptive || media.length === 0) return { key: 'studioInvalidRatio' }
          } else if (!caps.ratio.options.includes(state.form.ratio)) {
            return { key: 'studioInvalidRatio' }
          }
        }
        if (caps.size && !caps.size.options.includes(state.form.size)) return { key: 'studioInvalidSize' }
        // ── 图生视频 mode + reference image gate (video only) ──
        if (family !== 'image') {
          const rawRefs = asArray(state.form.references).filter(item => asString(asRecord(item).url))
          const maxRefs = studioVideoMaxReferences(model)
          if (rawRefs.length > 0) {
            if (maxRefs <= 0) return { key: 'studioInvalidReferenceCount' }
            if (rawRefs.length > maxRefs) return { key: 'studioInvalidImageCount' }
            if (rawRefs.some(item => !isUsableReferenceUrl(asRecord(item).url))) {
              return { key: 'studioInvalidReferenceUrl' }
            }
          }
          if (state.form.mode === 'image2video' && rawRefs.length === 0) {
            return { key: 'studioInvalidImageInput' }
          }
        }
        if (caps.multiple) {
          const count = asNumber(state.form.count)
          if (!Number.isInteger(count) || count < caps.multiple.min || count > caps.multiple.max) {
            return { key: 'studioInvalidCount' }
          }
        }
        if (caps.seed === true) {
          const seedText = String(state.form.seed === undefined || state.form.seed === null ? '' : state.form.seed).trim()
          if (seedText.length > 0) {
            const seed = Number(seedText)
            if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) return { key: 'errorStudioSeed' }
          }
        }
        if (family === 'image' && caps.negative === true) {
          const negative = String(state.form.negativePrompt === undefined || state.form.negativePrompt === null ? '' : state.form.negativePrompt)
          if (negative.trim().length > 1000) return { key: 'studioInvalidNegativePrompt' }
        }
        if (forGenerate) {
          const promptEmpty = String(state.form.prompt || '').trim().length === 0
          // 文生视频必须给提示词；图生视频可只给参考图（与后端 "prompt 与 media 至少一个" 一致）。
          if (family === 'image') {
            if (promptEmpty) return { key: 'studioInvalidPrompt' }
          } else if (media.length === 0 && promptEmpty) {
            return { key: 'studioInvalidPrompt' }
          }
        }
        return null
      }

      /** Build the exact backend body from the capability blocks (whitelist only). */
      function buildPayload(forGenerate) {
        const model = selectedModel()
        const caps = model ? model.caps : {}
        const apiKeyId = apiKeys.selectedId
        const prompt = String(state.form.prompt || '').trim()
        const negative = String(
          state.form.negativePrompt === undefined || state.form.negativePrompt === null ? '' : state.form.negativePrompt,
        ).trim()
        const seedText = String(state.form.seed === undefined || state.form.seed === null ? '' : state.form.seed).trim()
        if (family === 'image') {
          const payload = { model: state.form.modelId, size: state.form.size, ...(apiKeyId ? { apiKeyId } : {}) }
          if (caps.multiple) payload.n = Math.round(asNumber(state.form.count) || 1)
          const refs = capturedReferences(state.form, model).filter(url => isUsableReferenceUrl(url))
          if (!forGenerate) {
            // The quote bills the same reference count as the submission; only the
            // count leaves the Host (no base64 payload goes to the read-only quote).
            if (refs.length > 0) payload.image_count = refs.length
            return payload
          }
          if (prompt.length > 0) payload.prompt = prompt
          const ratio = asString(state.form.ratio)
          if (ratio) payload.ratio = ratio
          if (caps.outputFormat) {
            const format = asString(state.form.outputFormat)
            if (format && format !== 'default' && studioImageOutputFormats(model).some(option => option.value === format)) {
              payload.output_format = format
            }
          }
          if (caps.negative === true && negative.length > 0) payload.negative_prompt = negative
          if (caps.seed === true && seedText.length > 0) payload.seed = Number(seedText)
          if (refs.length > 0) payload.image = refs
          return payload
        }
        const payload = { model: state.form.modelId, ...(apiKeyId ? { apiKeyId } : {}) }
        if (caps.resolution) payload.resolution = state.form.resolution
        if (caps.duration) payload.duration = Math.round(asNumber(state.form.duration) || 0)
        if (caps.ratio) payload.ratio = state.form.ratio
        if (caps.size) payload.size = state.form.size
        if (caps.multiple) payload.n = Math.round(asNumber(state.form.count) || 1)
        const media = capturedMedia(state.form, model)
        if (media && media.length > 0) payload.media = media
        if (forGenerate) {
          // Empty prompt is omitted (图生视频 may only carry a reference image).
          if (prompt.length > 0) payload.prompt = prompt
          if (caps.seed === true && seedText.length > 0) payload.seed = Number(seedText)
        }
        return payload
      }

      async function estimate() {
        if (state.quoteBusy || state.generateBusy) return
        // Same as web: without a selected API Key no quote request is sent.
        if (!apiKeys.selectedId) {
          patch({ quote: null, quoteBusy: false })
          return
        }
        const invalid = validateForm(false)
        if (invalid) {
          patch({ formError: invalid })
          return
        }
        patch({ quoteBusy: true, formError: null })
        const result = await hostCommand(commands.quote, buildPayload(false))
        if (!aliveRef.current) return
        if (result.ok) patch({ quoteBusy: false, quote: result.data, formError: null })
        else patch({ quoteBusy: false, formError: result })
      }

      async function generate() {
        if (state.generateBusy || state.quoteBusy) return
        // API Key is required (same as web); the button is disabled without
        // one, and this local guard also covers keyboard/programmatic calls.
        if (!apiKeys.selectedId) {
          patch({ formError: { key: 'studioApiKeyRequired' } })
          return
        }
        const invalid = validateForm(true)
        if (invalid) {
          patch({ formError: invalid })
          return
        }
        patch(current => ({
          generateBusy: true,
          imageProgress: family === 'image' ? 10 : current.imageProgress,
          task: family === 'image' ? null : current.task,
          formError: null,
          taskError: null,
          cancelError: null,
          copied: false,
        }))
        const result = await hostCommand(commands.generate, buildPayload(true))
        if (!aliveRef.current) return
        if (!result.ok) {
          patch({ generateBusy: false, imageProgress: 0, formError: result })
          return
        }
        // A submitted request clears the saved draft (the form stays as-is).
        clearStudioDraft(family)
        dirtyRef.current = false
        setState(current => ({
          ...current,
          generateBusy: false,
          imageProgress: 0,
          formError: null,
          task: result.data,
          pollAttempts: 0,
          pollTick: current.pollTick + 1,
          pollStopped: false,
          draftRestored: false,
          draftCleared: false,
          copied: false,
        }))
      }

      async function pollTask(manual) {
        const task = state.task
        if (!task || !task.task_id || !commands.task || task.historyReplay === true) return
        const request = { task_id: task.task_id }
        if (manual) patch({ pollAttempts: 0, taskError: null })
        const result = await hostCommand(commands.task, request)
        if (!aliveRef.current) return
        setState(current => {
          const next = { ...current, pollTick: current.pollTick + 1 }
          if (result.ok) {
            next.task = { ...current.task, ...result.data }
            next.taskError = null
            next.pollAttempts = 0
            next.pollStopped = false
            return next
          }
          next.taskError = result
          const code = asString(result.code)
          if (code === 'not_signed_in' || code === 'scope_required') next.pollStopped = true
          else if (!manual) next.pollAttempts = current.pollAttempts + 1
          return next
        })
      }

      async function cancelTask() {
        const task = state.task
        if (!task || state.cancelBusy || !commands.cancel || task.historyReplay === true) return
        patch({ cancelBusy: true, cancelError: null })
        const result = await hostCommand(commands.cancel, { task_id: task.task_id })
        if (!aliveRef.current) return
        if (!result.ok) {
          patch({ cancelBusy: false, cancelError: result })
          return
        }
        setState(current => {
          const next = {
            ...current,
            cancelBusy: false,
            cancelError: null,
            task: { ...current.task, ...result.data },
            pollTick: current.pollTick + 1,
          }
          next.pollStopped = !studioInFlight(next.task ? next.task.status : undefined)
          return next
        })
      }

      async function submitFinal() {
        if (!commands.final || state.finalBusy) return
        if (!apiKeys.selectedId) {
          patch({ formError: { key: 'studioApiKeyRequired' } })
          return
        }
        const draftTaskId = String(
          state.form.draftTaskId === undefined || state.form.draftTaskId === null ? '' : state.form.draftTaskId,
        ).trim()
        if (draftTaskId.length === 0) {
          patch({ formError: { key: 'studioInvalidDraftTaskId' } })
          return
        }
        patch({ finalBusy: true, formError: null, taskError: null, cancelError: null, copied: false })
        const result = await hostCommand(commands.final, { draft_task_id: draftTaskId, apiKeyId: apiKeys.selectedId })
        if (!aliveRef.current) return
        if (!result.ok) {
          patch({ finalBusy: false, formError: result })
          return
        }
        patch({
          finalBusy: false,
          task: result.data,
          pollAttempts: 0,
          pollTick: state.pollTick + 1,
          pollStopped: false,
        })
      }

      /** Read-only replay of a history row into the result pane (no new submit). */
      function showHistoryTask(task) {
        if (!task) return
        setState(current => ({
          ...current,
          task: { ...asRecord(task), historyReplay: true },
          taskError: null,
          cancelBusy: false,
          cancelError: null,
          finalBusy: false,
          copied: false,
          formError: null,
          pollAttempts: 0,
          pollTick: current.pollTick + 1,
          pollStopped: true,
        }))
      }

      /** Clear the stored draft and reset the form to the current model defaults. */
      function clearDraft() {
        clearStudioDraft(family)
        dirtyRef.current = false
        setState(current => {
          const model = modelFor(current.form.modelId) || (models && models[0])
          return {
            ...current,
            form: defaultStudioForm(model || null, family),
            formError: null,
            quote: null,
            dropped: null,
            draftRestored: false,
            draftCleared: true,
          }
        })
      }

      function dismissDropped() {
        patch({ dropped: null })
      }

      function openLink(url) {
        studioOpenUrl(url)
      }

      async function copyLink(url) {
        await studioCopyUrl(url)
        if (aliveRef.current) patch({ copied: true })
      }

      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])

      // Hydrate the tab's local draft once per family, then reconcile against
      // capability changes when the model list reloads.
      useEffect(() => {
        if (!models || models.length === 0) return
        setState(current => {
          if (current.draftFamily !== family) {
            const hydrated = hydrateStudioForm(family, models, current.form)
            if (!hydrated) return current
            dirtyRef.current = false
            return {
              ...current,
              form: hydrated.form,
              draftFamily: family,
              draftRestored: Boolean(hydrated.draft),
              draftCleared: false,
              dropped: null,
              formError: null,
              quote: null,
              quoteBusy: false,
              generateBusy: false,
              task: null,
              taskError: null,
              cancelBusy: false,
              cancelError: null,
              finalBusy: false,
              advancedOpen: false,
              pollAttempts: 0,
              pollTick: current.pollTick + 1,
              pollStopped: true,
              copied: false,
            }
          }
          const keep = models.find(item => item.id === current.form.modelId)
          if (!keep) {
            const switched = switchStudioModel(current.form, models[0], family)
            return {
              ...current,
              form: switched.form,
              dropped: switched.dropped.length > 0 ? switched.dropped : current.dropped,
              formError: null,
              quote: null,
              task: null,
              taskError: null,
              pollAttempts: 0,
              pollTick: current.pollTick + 1,
              pollStopped: true,
            }
          }
          const form = reconcileStudioForm(current.form, keep, family)
          if (JSON.stringify(form) === JSON.stringify(current.form)) return current
          return { ...current, form }
        })
      }, [models, family])

      // Persist user edits synchronously to the tab's local draft (no timers, so
      // the in-flight task poll remains the only timer in the panel).
      useEffect(() => {
        if (state.draftFamily !== family) return
        if (!dirtyRef.current) return
        writeStudioDraft(family, state.form)
      }, [state.form, state.draftFamily, family])

      // Poll only while the panel is mounted, the task is in flight and the family
      // exposes a task command (image generation is synchronous and never polls).
      const taskId = state.task ? state.task.task_id : null
      const taskStatus = state.task ? state.task.status : null
      const taskReplay = Boolean(state.task && state.task.historyReplay === true)
      const pollKey = state.pollTick
      const pollStopped = state.pollStopped
      useEffect(() => {
        if (!allowed || !commands.task || !taskId || pollStopped || taskReplay || !studioInFlight(taskStatus)) {
          return undefined
        }
        if (typeof win === 'undefined' || typeof win.setTimeout !== 'function') return undefined
        const timer = win.setTimeout(() => {
          void pollTask(false)
        }, studioPollDelay(state.pollAttempts))
        return () => {
          if (typeof win.clearTimeout === 'function') win.clearTimeout(timer)
        }
      }, [allowed, taskId, taskStatus, pollKey, pollStopped, taskReplay])

      // The image endpoint is synchronous: advance a bounded progress bar while
      // the request is in flight and clear it as soon as the request settles.
      const imageGenerating = family === 'image' && state.generateBusy === true
      const imageProgress = state.imageProgress
      useEffect(() => {
        if (!imageGenerating) return undefined
        if (typeof win === 'undefined' || typeof win.setTimeout !== 'function') return undefined
        const timer = win.setTimeout(() => {
          if (!aliveRef.current) return
          setState(current =>
            current.generateBusy ? { ...current, imageProgress: studioNextImageProgress(current.imageProgress) } : current,
          )
        }, 240)
        return () => {
          if (typeof win.clearTimeout === 'function') win.clearTimeout(timer)
        }
      }, [imageGenerating, imageProgress])

      // Button disabled rule mirrors web canSubmitGeneration: model + selected
      // API Key + valid form. generate() keeps the same local guard as backup.
      const canSubmit = Boolean(selectedModel()) && apiKeys.selectedId > 0 && validateForm(true) === null

      return {
        model: state,
        access,
        apiKeys,
        selectModel,
        selectApiKey,
        setField,
        setImageRatio,
        setImageSize,
        addReferences,
        removeReference,
        setMode,
        addMedia,
        updateMedia,
        removeMedia,
        setAdvanced,
        estimate,
        generate,
        canSubmit,
        refreshTask: () => pollTask(true),
        cancelTask,
        submitFinal,
        showHistoryTask,
        clearDraft,
        dismissDropped,
        openLink,
        copyLink,
      }
    }

/** Read the account projection once, for the detail page Studio row. */
    function useStatusReader() {
      const [status, setStatus] = useState(null)
      const aliveRef = useRef(true)
      useEffect(() => {
        aliveRef.current = true
        void (async () => {
          const result = await hostCommand('status', {})
          if (!aliveRef.current) return
          setStatus(result.ok ? result.data : null)
        })()
        return () => {
          aliveRef.current = false
        }
      }, [])
      return status
    }

    function helpTipIcon() {
      return h(
        'svg',
        {
          className: 'cxts-hub-help-icon',
          viewBox: '0 0 16 16',
          width: 16,
          height: 16,
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('circle', { cx: 8, cy: 8, r: 7.25, className: 'cxts-hub-help-circle' }),
        h('path', { d: 'M5.9 6.05a2.15 2.15 0 1 1 3.45 1.7c-.8.58-1.2 1-1.2 1.95', className: 'cxts-hub-help-mark' }),
        h('circle', { cx: 8, cy: 11.85, r: 0.9, className: 'cxts-hub-help-dot' }),
      )
    }

    /**
     * Interactive help popover for usage balance cards (matches the web
     * Usage page's MUI Tooltip): hovering stays open while moving into the
     * tooltip, remains visible for the configured leaveDelay (3000ms for
     * 充值余额, 1200ms for gift), and supports clickable links inside it.
     */
    function InteractiveHelpTip(props) {
      const text = asString(props && props.text) || ''
      const content = props && props.content !== undefined && props.content !== null ? props.content : text
      const leaveDelay = Number.isFinite(Number(props && props.leaveDelay)) ? Math.max(0, Number(props.leaveDelay)) : 1200
      const [open, setOpen] = useState(false)
      const timerRef = useRef(null)
      function clearTimer() {
        const timer = timerRef.current
        if (timer === null || timer === undefined) return
        timerRef.current = null
        if (win && typeof win.clearTimeout === 'function') win.clearTimeout(timer)
        else if (typeof clearTimeout === 'function') clearTimeout(timer)
      }
      function openTip() {
        clearTimer()
        setOpen(true)
      }
      function scheduleClose() {
        clearTimer()
        const close = () => {
          timerRef.current = null
          setOpen(false)
        }
        timerRef.current =
          win && typeof win.setTimeout === 'function' ? win.setTimeout(close, leaveDelay) : setTimeout(close, leaveDelay)
      }
      useEffect(() => clearTimer, [])
      return h(
        'span',
        { className: 'cxts-hub-help-anchor' },
        h(
          'span',
          {
            className: 'cxts-hub-help cxts-hub-help--interactive',
            role: 'img',
            tabIndex: 0,
            'aria-label': text,
            'data-tip': text,
            onMouseEnter: openTip,
            onMouseLeave: scheduleClose,
            onFocus: openTip,
            onBlur: scheduleClose,
            onClick: event => {
              if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
              openTip()
            },
          },
          helpTipIcon(),
        ),
        open
          ? h(
              'span',
              {
                className: 'cxts-hub-help-popover',
                role: 'tooltip',
                onMouseEnter: openTip,
                onMouseLeave: scheduleClose,
              },
              content,
            )
          : null,
      )
    }

    /** Small question-mark help affordance; the full hint appears on hover/focus. */
    function HelpTip(props) {
      const text = asString(props && props.text)
      if (props && props.interactive === true) {
        return h(InteractiveHelpTip, {
          text,
          content: props.content,
          leaveDelay: props.leaveDelay,
        })
      }
      if (!text) return null
      return h(
        'span',
        {
          className: 'cxts-hub-help',
          role: 'img',
          tabIndex: 0,
          'aria-label': text,
          'data-tip': text,
        },
        helpTipIcon(),
      )
    }

    /** Web usage balance tooltip text with a clickable platform docs link (/docs/45). */
    function usageBalanceHelpContent(t, apiBaseValue) {
      const base = (asString(apiBaseValue) || 'https://www.cxts.top').replace(/\/+$/, '')
      return [
        t('usageBalanceHelpPrefix'),
        h(
          'a',
          {
            key: 'usage-docs',
            className: 'cxts-hub-help-link',
            href: base + '/docs/45',
            target: '_blank',
            rel: 'noopener noreferrer',
          },
          t('usageBalanceHelpLink'),
        ),
        t('usageBalanceHelpSuffix'),
      ]
    }

    function StudioField(label, control, hint, options) {
      const opts = asRecord(options)
      const labelNode = h(
        'span',
        { className: 'cxts-hub-field-label-row' },
        h('span', { className: 'cxts-hub-field-label' }, label),
        hint ? HelpTip({ text: hint }) : null,
      )
      const helper = asString(opts.helper)
      const helperNode = helper ? h('span', { className: 'cxts-hub-field-helper' }, helper) : null
      if (opts.group === true) {
        return h(
          'div',
          { className: 'cxts-hub-field', role: 'group', 'aria-label': asString(label) || undefined },
          labelNode,
          control,
          helperNode,
        )
      }
      return h(
        'label',
        { className: 'cxts-hub-field' },
        labelNode,
        control,
        helperNode,
      )
    }

    function StudioOption(value, label) {
      return h('option', { key: value, value }, label === undefined ? value : label)
    }

    /**
     * React custom select (no native <select> popup): a button opens a themed
     * listbox of options. A hidden input keeps the field name/value/onChange
     * contract for forms and tests; all visual interaction is React state.
     */
    function ConsoleSelect(props) {
      const options = asArray(props.options).map(option => {
        if (typeof option === 'string') return { value: option, label: option }
        const item = asRecord(option)
        return { value: asString(item.value), label: asString(item.label) || asString(item.value) }
      })
      const value = asString(props.value)
      const name = asString(props.name)
      const disabled = props.disabled === true
      const compact = props.compact === true
      const [open, setOpen] = useState(false)
      const rootRef = useRef(null)
      useEffect(() => {
        if (!open) return undefined
        if (typeof win === 'undefined' || !win || typeof win.addEventListener !== 'function') return undefined
        const onPointerDown = event => {
          const root = rootRef.current
          if (root && event && event.target && typeof root.contains === 'function' && !root.contains(event.target)) {
            setOpen(false)
          }
        }
        win.addEventListener('mousedown', onPointerDown)
        return () => {
          if (typeof win.removeEventListener === 'function') win.removeEventListener('mousedown', onPointerDown)
        }
      }, [open])
      const placeholder = asString(props.placeholder)
      const leading = asString(props.leading)
      const selected =
        options.find(option => option.value === value) ||
        (placeholder ? { value: '', label: placeholder } : options[0] || { value: '', label: '' })
      function choose(nextValue) {
        setOpen(false)
        if (typeof props.onChange === 'function') props.onChange(nextValue)
      }
      return h(
        'div',
        {
          className:
            'cxts-hub-select-field' +
            (compact ? ' cxts-hub-select-field--compact' : '') +
            (props.className ? ' ' + asString(props.className) : ''),
          ref: rootRef,
        },
        h(
          'button',
          {
            type: 'button',
            name: name + '-button',
            className: 'cxts-hub-select-button',
            disabled,
            'aria-haspopup': 'listbox',
            'aria-expanded': open ? 'true' : 'false',
            'aria-label': asString(props.label) || undefined,
            onClick: () => {
              if (!disabled) setOpen(current => !current)
            },
            onKeyDown: event => {
              if (event && event.key === 'Escape') setOpen(false)
            },
          },
          leading ? h('span', { className: 'cxts-hub-select-prefix' }, leading) : null,
          h('span', { className: 'cxts-hub-select-value' }, selected.label),
          h('span', { className: 'cxts-hub-select-caret', 'aria-hidden': 'true' }, '\u25be'),
        ),
        h('input', {
          type: 'hidden',
          name,
          value,
          disabled,
          'aria-hidden': 'true',
          onChange: event => {
            if (typeof props.onChange === 'function') {
              props.onChange(String(event && event.target ? event.target.value : ''))
            }
          },
        }),
        open
          ? h(
              'div',
              {
                className: 'cxts-hub-select-menu',
                role: 'listbox',
                'aria-label': asString(props.label) || undefined,
                onKeyDown: event => {
                  if (event && event.key === 'Escape') setOpen(false)
                },
              },
              options.map(option =>
                h(
                  'button',
                  {
                    key: option.value,
                    type: 'button',
                    name: name + '-option-' + option.value,
                    'data-option-value': option.value,
                    role: 'option',
                    'aria-selected': option.value === value ? 'true' : 'false',
                    className: 'cxts-hub-select-option' + (option.value === value ? ' is-active' : ''),
                    onClick: () => choose(option.value),
                  },
                  option.label,
                ),
              ),
            )
          : null,
      )
    }

    /**
     * Playground-style choice buttons (segmented or grid): one React radio
     * group per field, with keyboard-accessible buttons and explicit checked
     * state, used for mode / duration / resolution / ratio / output format.
     */
    function StudioOptionGroup(props) {
      const options = asArray(props.options)
      const value = asString(props.value)
      const name = asString(props.name) || 'studioOption'
      const segmented = props.segmented === true
      return h(
        'div',
        {
          className: 'cxts-hub-studio-options' + (segmented ? ' cxts-hub-studio-options--segmented' : ''),
          role: 'radiogroup',
          'aria-label': asString(props.label) || undefined,
        },
        options.map(option => {
          const item = asRecord(option)
          const optionValue = asString(item.value)
          const active = optionValue === value
          return h(
            'button',
            {
              key: optionValue,
              type: 'button',
              role: 'radio',
              name: name + '-' + optionValue,
              'data-option': optionValue,
              'aria-checked': active ? 'true' : 'false',
              className: 'cxts-hub-studio-option' + (active ? ' is-active' : ''),
              onClick: () => {
                if (typeof props.onChange === 'function') props.onChange(optionValue)
              },
            },
            asString(item.label) || optionValue,
          )
        }),
      )
    }

    /** Localized label for a catalogued media type (fallback: the raw value). */
    function studioMediaTypeLabel(t, value) {
      const key = STUDIO_MEDIA_TYPE_KEYS[value]
      return key ? t(key) : value
    }

    /* ------------------------------------------------------------------ */
    /* Reference upload helpers (browser only; no network, no storage)     */
    /* ------------------------------------------------------------------ */

    function studioReadFileAsText(file) {
      return new Promise((resolve, reject) => {
        try {
          const Reader = win && typeof win.FileReader === 'function' ? win.FileReader : typeof FileReader === 'function' ? FileReader : undefined
          if (!Reader) {
            reject(new Error('read_unavailable'))
            return
          }
          const reader = new Reader()
          reader.onload = () => resolve(String(reader.result || ''))
          reader.onerror = () => reject(new Error('read_failed'))
          reader.readAsDataURL(file)
        } catch {
          reject(new Error('read_failed'))
        }
      })
    }

    function studioMeasureImage(dataUrl) {
      return new Promise(resolve => {
        try {
          const ImageCtor = win && typeof win.Image === 'function' ? win.Image : typeof Image === 'function' ? Image : undefined
          if (!ImageCtor) {
            resolve({ width: 0, height: 0 })
            return
          }
          const image = new ImageCtor()
          image.onload = () => resolve({ width: image.naturalWidth || 0, height: image.naturalHeight || 0 })
          image.onerror = () => resolve({ width: 0, height: 0 })
          image.src = dataUrl
        } catch {
          resolve({ width: 0, height: 0 })
        }
      })
    }

    /** Validate + convert picked/pasted files into reference records (data URLs). */
    async function studioAcceptReferenceFiles(t, files, remaining, max) {
      const list = asArray(files)
      const accepted = []
      let error = ''
      for (const file of list) {
        if (!file) continue
        if (accepted.length >= remaining) {
          error = studioFormat(t, 'studioRefErrorMax', { max })
          break
        }
        const name = asString(file.name) || 'image'
        const mime = asString(file.type) || ''
        if (!STUDIO_REF_MIME_TYPES.includes(mime)) {
          error = studioFormat(t, 'studioRefErrorFormat', { name })
          continue
        }
        if (typeof file.size === 'number' && file.size > STUDIO_REF_MAX_BYTES) {
          error = studioFormat(t, 'studioRefErrorSize', { name })
          continue
        }
        try {
          const dataUrl = await studioReadFileAsText(file)
          if (!isDataImageUrl(dataUrl)) {
            error = t('studioRefErrorRead')
            continue
          }
          const measured = await studioMeasureImage(dataUrl)
          if (measured.width > STUDIO_REF_MAX_EDGE || measured.height > STUDIO_REF_MAX_EDGE) {
            error = studioFormat(t, 'studioRefErrorResolution', {
              name,
              width: measured.width,
              height: measured.height,
            })
            continue
          }
          accepted.push({
            url: dataUrl,
            name,
            size: typeof file.size === 'number' ? file.size : 0,
            width: measured.width,
            height: measured.height,
            mime,
            local: true,
          })
        } catch {
          error = t('studioRefErrorRead')
        }
      }
      return { accepted, error }
    }

    function studioFilesFromClipboardEvent(event) {
      const items = event && event.clipboardData ? asArray(event.clipboardData.items) : []
      const files = []
      for (const item of items) {
        if (!item || item.kind !== 'file') continue
        const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null
        if (file) files.push(file)
      }
      return files
    }

    async function studioReadClipboardImageFiles() {
      const files = []
      try {
        const clipboard = win && win.navigator ? win.navigator.clipboard : undefined
        if (!clipboard || typeof clipboard.read !== 'function') return files
        const items = await clipboard.read()
        for (const item of asArray(items)) {
          const types = asArray(item && item.types)
          for (const type of types) {
            if (!STUDIO_REF_MIME_TYPES.includes(type)) continue
            const blob = await item.getType(type)
            if (blob) {
              const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'
              files.push({ name: 'clipboard.' + ext, type: blob.type || type, size: blob.size || 0, blob })
            }
          }
        }
        // readAsDataURL accepts Blob; FileReader only needs the blob itself.
        return files.map(item => item.blob || item)
      } catch {
        return []
      }
    }

    /** Playground-style reference image picker (upload / drag / paste / URL). */
    function StudioReferenceImages(props) {
      const t = props.t
      const list = asArray(props.value)
      const max = Math.max(0, Math.floor(asNumber(props.max) || 0))
      const remaining = Math.max(0, max - list.length)
      const inputRef = useRef(null)
      const [dragOver, setDragOver] = useState(false)
      const [urlMode, setUrlMode] = useState(false)
      const [urlDraft, setUrlDraft] = useState('')
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)

      async function acceptFiles(fileList) {
        const files = asArray(fileList)
        if (files.length === 0 || typeof props.onAdd !== 'function') return
        setError('')
        setBusy(true)
        try {
          const result = await studioAcceptReferenceFiles(t, files, remaining, max)
          if (result.accepted.length > 0) props.onAdd(result.accepted)
          if (result.error) setError(result.error)
        } finally {
          setBusy(false)
        }
      }

      function openPicker() {
        if (remaining <= 0) {
          setError(studioFormat(t, 'studioRefErrorLimit', { max }))
          return
        }
        try {
          if (inputRef.current && typeof inputRef.current.click === 'function') inputRef.current.click()
        } catch {
          // The hidden input may be unavailable in a non-browser preview.
        }
      }

      function addUrl() {
        const url = urlDraft.trim()
        if (url.length === 0) return
        if (!isHttpUrl(url) || url.length > 4096) {
          setError(t('studioRefErrorUrl'))
          return
        }
        if (remaining <= 0) {
          setError(studioFormat(t, 'studioRefErrorLimit', { max }))
          return
        }
        setError('')
        setUrlDraft('')
        if (typeof props.onAdd === 'function') {
          props.onAdd([{ url, name: url, size: null, width: null, height: null, mime: '', local: false }])
        }
      }

      function onPaste(event) {
        const files = studioFilesFromClipboardEvent(event)
        if (files.length === 0) return
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        void acceptFiles(files)
      }

      const dropzone =
        remaining > 0
          ? h(
              'button',
              {
                type: 'button',
                name: 'studioRefDrop',
                className: 'cxts-hub-dropzone' + (dragOver ? ' is-over' : '') + (busy ? ' is-busy' : ''),
                onClick: openPicker,
                onDragOver: event => {
                  if (event && typeof event.preventDefault === 'function') event.preventDefault()
                  setDragOver(true)
                },
                onDragLeave: () => setDragOver(false),
                onDrop: event => {
                  if (event && typeof event.preventDefault === 'function') event.preventDefault()
                  if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                  setDragOver(false)
                  const files = event && event.dataTransfer && event.dataTransfer.files ? Array.from(event.dataTransfer.files) : []
                  if (files.length > 0) void acceptFiles(files)
                },
                onPaste: event => {
                  if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                  onPaste(event)
                },
              },
              h(
                'span',
                { className: 'cxts-hub-dropzone-icon', 'aria-hidden': 'true' },
                h(
                  'svg',
                  { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' },
                  h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5 }),
                  h('circle', { cx: 8.5, cy: 9.5, r: 1.5 }),
                  h('path', { d: 'M4 17l4.6-4.6 3.4 3.4 3-2.8L20 17' }),
                ),
              ),
              h('span', { className: 'cxts-hub-dropzone-title' }, t('studioRefDrop')),
              h('span', { className: 'cxts-hub-dropzone-hint' }, t('studioRefHint')),
            )
          : null

      const thumbs =
        list.length > 0
          ? h(
              'div',
              { className: 'cxts-hub-ref-grid' },
              list.map((item, index) => {
                const url = asString(asRecord(item).url)
                return h(
                  'div',
                  { className: 'cxts-hub-ref-thumb', key: 'studio-ref-' + index },
                  url
                    ? h('img', {
                        className: 'cxts-hub-ref-img',
                        src: url,
                        alt: studioFormat(t, 'studioRefAlt', { index: index + 1 }),
                        loading: 'lazy',
                      })
                    : null,
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'cxts-hub-ref-remove',
                      name: 'studioRefRemove',
                      title: studioFormat(t, 'studioRefRemove', { index: index + 1 }),
                      'aria-label': studioFormat(t, 'studioRefRemove', { index: index + 1 }),
                      onClick: () => {
                        if (typeof props.onRemove === 'function') props.onRemove(index)
                      },
                    },
                    '\u00d7',
                  ),
                )
              }),
            )
          : null

      return h(
        'div',
        { className: 'cxts-hub-ref', onPaste },
        thumbs,
        dropzone,
        h(
          'input',
          {
            type: 'file',
            name: 'studioRefFile',
            ref: inputRef,
            multiple: true,
            accept: STUDIO_REF_ACCEPT,
            className: 'cxts-hub-hidden-file',
            onChange: event => {
              const target = event && event.target ? event.target : null
              const files = target && target.files ? Array.from(target.files) : []
              if (target) target.value = ''
              if (files.length > 0) void acceptFiles(files)
            },
          },
        ),
        urlMode
          ? h(
              'div',
              { className: 'cxts-hub-inline-row' },
              h('input', {
                type: 'url',
                name: 'studioRefUrl',
                className: 'cxts-hub-input',
                value: urlDraft,
                placeholder: t('studioRefUrlPlaceholder'),
                spellCheck: false,
                onChange: event => setUrlDraft(String(event.target.value)),
                onKeyDown: event => {
                  if (event && event.key === 'Enter') {
                    if (typeof event.preventDefault === 'function') event.preventDefault()
                    addUrl()
                  }
                },
              }),
              actionButton(
                {
                  variant: 'primary',
                  name: 'studioRefUrlAdd',
                  disabled: busy || urlDraft.trim().length === 0,
                  onClick: addUrl,
                },
                t('studioRefUrlAdd'),
              ),
            )
          : actionButton(
              {
                variant: 'ghost',
                name: 'studioRefUrlToggle',
                disabled: remaining <= 0,
                onClick: () => setUrlMode(true),
              },
              t('studioRefUrlToggle'),
            ),
        error ? h('span', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, error) : null,
        props.note ? h('p', { className: 'cxts-hub-hint cxts-hub-ref-note', 'data-ref-note': 'true' }, asString(props.note)) : null,
      )
    }

    /** One video media row: URL input or uploaded image + upload/paste actions. */
    function StudioMediaRow(props) {
      const t = props.t
      const controller = props.controller
      const row = props.row
      const types = asArray(props.types)
      const index = props.index
      const inputRef = useRef(null)
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)
      const [dragOver, setDragOver] = useState(false)
      const isImageType = STUDIO_IMAGE_MEDIA_TYPES.includes(row.type)
      const uploaded = isDataImageUrl(row.url)

      async function acceptFiles(fileList) {
        const files = asArray(fileList)
        if (files.length === 0) return
        setError('')
        setBusy(true)
        try {
          const result = await studioAcceptReferenceFiles(t, files, 1, 1)
          if (result.accepted.length > 0) controller.updateMedia(index, 'url', result.accepted[0].url)
          if (result.error) setError(result.error)
        } finally {
          setBusy(false)
        }
      }

      async function pasteFromClipboard() {
        setError('')
        const files = await studioReadClipboardImageFiles()
        if (files.length === 0) {
          setError(t('studioRefPasteUnavailable'))
          return
        }
        await acceptFiles(files)
      }

      const children = [
        h(
          ConsoleSelect,
          {
            name: 'studioMediaType',
            value: row.type,
            options: types.map(value => ({ value, label: studioMediaTypeLabel(t, value) })),
            onChange: value => controller.updateMedia(index, 'type', value),
          },
        ),
      ]
      if (uploaded) {
        children.push(
          h(
            'span',
            { className: 'cxts-hub-media-uploaded' },
            h('img', { className: 'cxts-hub-media-thumb', src: row.url, alt: t('studioMediaImageUploaded'), loading: 'lazy' }),
            h('span', { className: 'cxts-hub-hint' }, t('studioRefUploaded')),
            actionButton(
              { variant: 'ghost', name: 'studioMediaClear', onClick: () => controller.updateMedia(index, 'url', '') },
              t('studioRefRemoveImage'),
            ),
          ),
        )
      } else {
        children.push(
          h('input', {
            type: 'url',
            className: 'cxts-hub-input cxts-hub-media-url',
            name: 'studioMediaUrl',
            value: row.url,
            placeholder: t('studioMediaUrlPlaceholder'),
            spellCheck: false,
            onChange: event => controller.updateMedia(index, 'url', String(event.target.value)),
          }),
        )
      }
      if (isImageType) {
        children.push(
          h('input', {
            key: 'media-file',
            type: 'file',
            name: 'studioMediaFile',
            ref: inputRef,
            accept: STUDIO_REF_ACCEPT,
            className: 'cxts-hub-hidden-file',
            onChange: event => {
              const target = event && event.target ? event.target : null
              const files = target && target.files ? Array.from(target.files) : []
              if (target) target.value = ''
              if (files.length > 0) void acceptFiles(files)
            },
          }),
          actionButton(
            {
              key: 'media-upload',
              variant: 'ghost',
              name: 'studioMediaUpload',
              disabled: busy,
              onClick: () => {
                try {
                  if (inputRef.current && typeof inputRef.current.click === 'function') inputRef.current.click()
                } catch {
                  // Hidden input unavailable in a non-browser preview.
                }
              },
            },
            t('studioRefUpload'),
          ),
          actionButton(
            {
              key: 'media-paste',
              variant: 'ghost',
              name: 'studioMediaPaste',
              disabled: busy,
              onClick: () => {
                void pasteFromClipboard()
              },
            },
            t('studioRefPaste'),
          ),
        )
      }
      children.push(
        h(
          'button',
          {
            key: 'media-remove',
            type: 'button',
            className: 'cxts-hub-btn cxts-hub-media-remove',
            title: t('studioMediaRemove'),
            onClick: () => controller.removeMedia(index),
          },
          t('studioMediaRemove'),
        ),
      )
      if (error) {
        children.push(h('span', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, error))
      }

      return h(
        'div',
        {
          className: 'cxts-hub-media-row' + (dragOver ? ' is-over' : '') + (uploaded ? ' cxts-hub-media-row--uploaded' : ''),
          key: 'studio-media-' + index,
          onPaste: event => {
            if (!isImageType) return
            const files = studioFilesFromClipboardEvent(event)
            if (files.length === 0) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
            void acceptFiles(files)
          },
          onDragOver: event => {
            if (!isImageType) return
            if (event && typeof event.preventDefault === 'function') event.preventDefault()
            setDragOver(true)
          },
          onDragLeave: () => setDragOver(false),
          onDrop: event => {
            if (!isImageType) return
            if (event && typeof event.preventDefault === 'function') event.preventDefault()
            setDragOver(false)
            const files = event && event.dataTransfer && event.dataTransfer.files ? Array.from(event.dataTransfer.files) : []
            if (files.length > 0) void acceptFiles(files)
          },
        },
        children,
      )
    }

    function StudioMediaEditor(props) {
      const t = props.t
      const controller = props.controller
      const media = asArray(props.media)
      const types = asArray(props.types)
      const rows = media.map((item, index) =>
        h(StudioMediaRow, { key: 'studio-media-row-' + index, t, controller, row: item, types, index }),
      )
      return h(
        'div',
        { className: 'cxts-hub-media' },
        rows.length > 0 ? rows : h('span', { className: 'cxts-hub-hint' }, t('studioMediaEmpty')),
        h(
          'div',
          { className: 'cxts-hub-actions' },
          actionButton(
            { name: 'studioMediaAdd', onClick: () => controller.addMedia(asString(props.addType) || 'reference_video') },
            t('studioMediaAdd'),
          ),
        ),
      )
    }

    function StudioBillingNotice(props) {
      const t = props.t
      const detailUrl = asString(props.detailUrl)
      const link = detailUrl
        ? h(
            'a',
            {
              className: 'cxts-hub-billing-link',
              href: detailUrl,
              target: '_blank',
              rel: 'noreferrer',
            },
            t('studioBillingNoticeDetail'),
          )
        : h('span', { className: 'cxts-hub-billing-link cxts-hub-billing-link--plain' }, t('studioBillingNoticeDetail'))
      return h(
        'p',
        { className: 'cxts-hub-billing-notice', 'data-billing-notice': 'true' },
        h('span', {}, t('studioBillingNotice')),
        link,
      )
    }

    function StudioGeneratingPanel(props) {
      const t = props.t
      const progress = Math.max(0, Math.min(100, Math.round(asNumber(props.progress) || 0)))
      return h(
        'div',
        { className: 'cxts-hub-generating', 'data-generating-image': 'true' },
            spinnerIcon(32),
        h('p', { className: 'cxts-hub-generating-label', role: 'status', 'aria-live': 'polite' }, t('studioGeneratingImage')),
        h(
          'div',
          {
            className: 'cxts-hub-progress',
            role: 'progressbar',
            'aria-valuemin': '0',
            'aria-valuemax': '100',
            'aria-valuenow': String(progress),
            'aria-label': t('studioGeneratingImage'),
          },
          h('span', { className: 'cxts-hub-progress-bar', style: { width: progress + '%' } }),
        ),
        h('span', { className: 'cxts-hub-hint', 'aria-hidden': 'true' }, progress + '%'),
      )
    }

    function StudioLightbox(props) {
      const url = asString(props.url)
      const closeRef = useRef(null)
      useEffect(() => {
        if (!url) return undefined
        const onKeyDown = event => {
          if (event && event.key === 'Escape' && typeof props.onClose === 'function') props.onClose()
        }
        if (typeof win !== 'undefined' && win && typeof win.addEventListener === 'function') {
          win.addEventListener('keydown', onKeyDown)
        }
        try {
          if (closeRef.current && typeof closeRef.current.focus === 'function') closeRef.current.focus()
        } catch {
          // Focus management is best-effort in non-browser previews.
        }
        return () => {
          if (typeof win !== 'undefined' && win && typeof win.removeEventListener === 'function') {
            win.removeEventListener('keydown', onKeyDown)
          }
        }
      }, [url])
      if (!url) return null
      const close = event => {
        if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
        if (typeof props.onClose === 'function') props.onClose()
      }
      return h(
        'div',
        {
          className: 'cxts-hub-lightbox',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': asString(props.label) || 'preview',
          onClick: close,
        },
        h(
          'button',
          {
            type: 'button',
            name: 'studioImagePreviewClose',
            ref: closeRef,
            className: 'cxts-hub-lightbox-close',
            'aria-label': asString(props.closeLabel) || 'close',
            onClick: close,
          },
          '\u00d7',
        ),
        h(
          'img',
          {
            className: 'cxts-hub-lightbox-img',
            src: url,
            alt: asString(props.alt) || '',
            onClick: event => {
              if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
            },
          },
        ),
      )
    }

    function StudioQuoteBlock(props) {
      const t = props.t
      const quote = props.quote
      const rows = [
        Row({ label: t('studioQuoteTier'), value: asString(quote.tier_name) || '—' }),
        Row({
          label: t('studioQuoteUnitPrice'),
          value: asString(quote.unit_price_display) || '\u2014',
          mono: true,
        }),
        Row({
          label: t('studioQuoteUnits'),
          value:
            (quote.estimated_units === undefined || quote.estimated_units === null ? '—' : String(quote.estimated_units)) +
            (asString(quote.unit_label) ? ' ' + asString(quote.unit_label) : ''),
          mono: true,
        }),
      ]
      // 图片输入展示串由服务端渲染（免费 / 免费（前 N 张免费） / ¥x（前 N 张免费；…）），前端只展示字符串。
      const imageInputDisplay = asString(quote.image_input_display)
      if (imageInputDisplay) {
        rows.push(Row({ label: t('studioQuoteImage'), value: imageInputDisplay }))
      } else {
        const imageCount = asNumber(quote.image_count)
        const inputTotalDisplay = asString(quote.input_total_display)
        const inputUnitDisplay = asString(quote.input_unit_price_display)
        if ((imageCount !== undefined && imageCount > 0) || inputTotalDisplay) {
          if (imageCount !== undefined && imageCount > 0) {
            rows.push(Row({ label: t('studioQuoteImageCount'), value: String(imageCount), mono: true }))
          }
          if (inputUnitDisplay) {
            rows.push(Row({ label: t('studioQuoteInputUnit'), value: inputUnitDisplay, mono: true }))
          }
          if (inputTotalDisplay) {
            rows.push(Row({ label: t('studioQuoteInputTotal'), value: inputTotalDisplay, mono: true }))
          }
        }
      }
      return h(
        'div',
        { className: 'cxts-hub-quote' },
        h(
          'div',
          { className: 'cxts-hub-card-head' },
          h('span', { className: 'cxts-hub-card-title' }, t('studioQuoteLabel')),
          badge(
            { tone: 'ok' },
            t('studioQuoteTotal') + ' ' + (asString(quote.estimated_total_display) || '\u2014'),
          ),
        ),
        h('div', { className: 'cxts-hub-rows' }, rows),
        asString(quote.note) ? h('p', { className: 'cxts-hub-hint' }, t('studioQuoteNoteLabel') + ': ' + asString(quote.note)) : null,
      )
    }

    function StudioTaskBlock(props) {
      const t = props.t
      const controller = props.controller
      const task = props.task
      const caps = props.caps || {}
      const [previewUrl, setPreviewUrl] = useState('')
      const cancelable = caps.cancel === true
      const replay = task.historyReplay === true
      const status = asString(task.status) || 'unknown'
      const videoUrl = asString(task.video_url)
      const images = asArray(task.images).filter(value => typeof value === 'string' && isHttpUrl(value))
      const errorText = studioTaskErrorText(task.error)
      const rows = [Row({ label: t('studioTaskId'), value: task.task_id, mono: true })]
      if (asString(task.model)) rows.push(Row({ label: t('studioTaskModel'), value: task.model, mono: true }))
      if (asString(task.size)) rows.push(Row({ label: t('studioTaskSize'), value: task.size, mono: true }))
      if (asNumber(task.n) !== undefined) rows.push(Row({ label: t('studioTaskCount'), value: String(task.n), mono: true }))
      rows.push(Row({ label: t('studioCreatedAt'), value: formatMoment(task.created_at) }))
      if (task.progress !== undefined && task.progress !== null) {
        rows.push(Row({ label: t('studioProgress'), value: String(Math.round(asNumber(task.progress) || 0)) + ' %', mono: true }))
      }
      if (asString(task.finished_at)) rows.push(Row({ label: t('studioFinishedAt'), value: formatMoment(task.finished_at) }))
      if (status === 'failed' && errorText) {
        rows.push(Row({ label: t('studioFailureLabel'), value: errorText }))
      }
      if (status === 'succeeded' && videoUrl) {
        rows.push(Row({ label: t('studioVideoUrlLabel'), value: videoUrl, mono: true }))
      }

      const notices = []
      if (replay) {
        notices.push(h('p', { className: 'cxts-hub-hint cxts-hub-history-replay', role: 'status' }, t('studioHistoryReplay')))
      }
      if (status === 'succeeded') {
        if (videoUrl) {
          notices.push(
            h('p', { className: 'cxts-hub-hint', role: 'status' }, t('studioSucceededHint') + ' ' + t('studioResultHint')),
          )
        } else if (images.length > 0) {
          notices.push(h('p', { className: 'cxts-hub-hint', role: 'status' }, t('studioImageResultHint')))
        } else {
          notices.push(h('p', { className: 'cxts-hub-notice', role: 'status' }, t('studioImageMissing')))
        }
      } else if (status === 'failed') {
        if (!errorText) {
          notices.push(
            h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, t('studioFailureLabel') + ': ' + t('errorStudioUpstream')),
          )
        }
      } else if (status === 'cancelled') {
        notices.push(h('p', { className: 'cxts-hub-hint', role: 'status' }, t('studioCancelledHint')))
      } else if (!replay) {
        notices.push(h('p', { className: 'cxts-hub-hint', role: 'status' }, t('studioPollHint')))
      }
      if (props.taskError) {
        notices.push(
          h(
            'p',
            { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
            t('studioTaskError') + ' ' + describeFailure(t, props.taskError),
          ),
        )
      }
      if (props.cancelError) {
        notices.push(
          h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, props.cancelError)),
        )
      }

      const actions = []
      if (!replay) actions.push(actionButton({ name: 'studioRefreshTask', onClick: controller.refreshTask }, t('studioRefreshTask')))
      if (studioInFlight(status) && !replay) {
        if (cancelable) {
          actions.push(
            actionButton(
              {
                variant: 'danger',
                name: 'studioCancelTask',
                disabled: props.cancelBusy,
                onClick: controller.cancelTask,
              },
              props.cancelBusy ? t('studioCancelling') : t('studioCancelTask'),
            ),
          )
        } else {
          actions.push(
            actionButton({ variant: 'danger', name: 'studioCancelTask', disabled: true, title: t('studioCancelUnsupported') }, t('studioCancelTask')),
          )
        }
      }
      if (status === 'succeeded' && videoUrl) {
        actions.push(
          actionButton({ variant: 'primary', name: 'studioOpenVideo', onClick: () => controller.openLink(videoUrl) }, t('studioOpenVideo')),
          h(
            'a',
            {
              className: 'cxts-hub-btn',
              key: 'studio-download-video',
              href: videoUrl,
              target: '_blank',
              rel: 'noreferrer',
              download: '',
            },
            t('studioDownloadVideo'),
          ),
          actionButton({ name: 'studioCopyVideoLink', onClick: () => controller.copyLink(videoUrl) }, t('studioCopyLink')),
        )
      }
      if (props.copied && status === 'succeeded') actions.push(badge({ tone: 'ok' }, t('studioCopied')))

      const imageRows = []
      if (status === 'succeeded' && images.length > 0) {
        for (let index = 0; index < images.length; index += 1) {
          const url = images[index]
          imageRows.push(
            h(
              'div',
              { className: 'cxts-hub-image-row cxts-hub-result-image-card', key: 'studio-image-' + index },
              h(
                'button',
                {
                  type: 'button',
                  name: 'studioImagePreview',
                  className: 'cxts-hub-result-image-button',
                  'aria-label': studioFormat(t, 'studioImagePreviewLabel', { index: index + 1 }),
                  onClick: () => setPreviewUrl(url),
                },
                h('img', {
                  className: 'cxts-hub-result-image',
                  src: url,
                  alt: studioFormat(t, 'studioImageAltIndex', { index: index + 1 }),
                  loading: 'lazy',
                }),
              ),
              h(
                'div',
                { className: 'cxts-hub-actions' },
                actionButton({ variant: 'primary', name: 'studioOpenImage', onClick: () => controller.openLink(url) }, t('studioOpenImage')),
                actionButton({ name: 'studioImagePreviewAction', onClick: () => setPreviewUrl(url) }, t('studioImagePreview')),
                h(
                  'a',
                  {
                    className: 'cxts-hub-btn',
                    key: 'studio-download-image',
                    href: url,
                    target: '_blank',
                    rel: 'noreferrer',
                    download: '',
                  },
                  t('studioDownloadImage'),
                ),
                actionButton({ name: 'studioCopyImageLink', onClick: () => controller.copyLink(url) }, t('studioCopyLink')),
              ),
            ),
          )
        }
      }

      return h(
        'div',
        { className: 'cxts-hub-task' + (replay ? ' cxts-hub-task--replay' : '') },
        h(
          'div',
          { className: 'cxts-hub-task-head' },
          h('span', { className: 'cxts-hub-card-title' }, t('studioTaskLabel')),
          badge({ tone: studioStatusTone(status) }, studioStatusLabel(t, status)),
        ),
        h('div', { className: 'cxts-hub-rows' }, rows),
        notices,
        imageRows.length > 0 ? h('div', { className: 'cxts-hub-images cxts-hub-result-grid' }, imageRows) : null,
        actions.length > 0 ? h('div', { className: 'cxts-hub-actions' }, actions) : null,
        h(StudioLightbox, {
          key: 'studio-lightbox',
          url: previewUrl,
          onClose: () => setPreviewUrl(''),
          label: t('studioImageAlt'),
          closeLabel: t('studioHistoryClose'),
          alt: t('studioImageAlt'),
        }),
      )
    }

    /** One tab's form/quote/result panel: left params + right result (Playground layout). */
    function StudioPanel(props) {
      const t = props.t
      const controller = props.controller
      const family = props.family
      const models = asArray(props.models)
      const state = controller.model
      const form = state.form || defaultStudioForm(null, family)
      const selected = models.find(item => item.id === form.modelId) || models[0]
      const caps = selected ? selected.caps : {}
      const media = asArray(form.media)
      const imageTab = family === 'image'
      const maxRefs = studioReferenceMax(selected, family)
      const ratioOptions = studioImageRatioOptions(selected)
      const outputFormats = studioImageOutputFormats(selected)
      const imageMode = !imageTab && Boolean(caps.media && caps.media.image_input && form.mode === 'image2video')
      const durationOptions = imageTab ? [] : studioDurationOptions(caps)

      // API Key selector (same web playground logic): shown first in the param
      // sidebar; hidden while the list loads; disabled placeholder + 去添加 link
      // when no enabled key exists; placeholder 选择 API Key when cached key is stale.
      const apiKeyState = controller.apiKeys || { keys: [], status: 'loading', selectedId: 0 }
      const apiKeyList = asArray(apiKeyState.keys)
      let apiKeyControl = null
      if (apiKeyState.status !== 'loading' && apiKeyState.status !== 'locked') {
        if (apiKeyList.length > 0) {
          apiKeyControl = StudioField(
            t('studioApiKeyLabel'),
            h(ConsoleSelect, {
              name: 'studioApiKey',
              value: apiKeyState.selectedId ? String(apiKeyState.selectedId) : '',
              label: t('studioApiKeyLabel'),
              placeholder: t('studioApiKeyPlaceholder'),
              options: apiKeyList.map(item => ({ value: String(item.id), label: studioApiKeyOptionLabel(item) })),
              onChange: value => controller.selectApiKey(value),
            }),
          )
        } else {
          const loadError = apiKeyState.status === 'error'
          apiKeyControl = h(
            'div',
            { className: 'cxts-hub-field cxts-hub-studio-apikey' },
            h(
              'span',
              { className: 'cxts-hub-field-label-row' },
              h('span', { className: 'cxts-hub-field-label' }, t('studioApiKeyLabel')),
            ),
            h(ConsoleSelect, {
              name: 'studioApiKey',
              value: '',
              label: t('studioApiKeyLabel'),
              placeholder: loadError ? t('studioApiKeyUnavailable') : t('studioApiKeyEmpty'),
              options: [],
              disabled: true,
            }),
            actionButton(
              { variant: 'ghost', name: 'studioApiKeyAdd', onClick: () => controller.apiKeys && controller.apiKeys.requestCreate() },
              t('studioApiKeyAdd'),
            ),
            loadError ? h('span', { className: 'cxts-hub-field-helper' }, t('studioApiKeyLoadError')) : null,
          )
        }
      }

      const notices = []
      if (state.formError) {
        notices.push(
          h(
            'p',
            { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert', key: 'studio-form-error' },
            state.formError && state.formError.key ? t(state.formError.key) : describeFailure(t, state.formError),
          ),
        )
      }
      if (state.dropped && state.dropped.length > 0) {
        notices.push(
          h(
            'div',
            { className: 'cxts-hub-dropped', role: 'status', key: 'studio-dropped' },
            h(
              'span',
              {},
              t('studioDroppedPrefix') + state.dropped.map(key => t(key)).join(' / ') + t('studioDroppedSuffix'),
            ),
            actionButton({ variant: 'ghost', name: 'studioDroppedDismiss', onClick: controller.dismissDropped }, t('studioDroppedDismiss')),
          ),
        )
      }

      const modelControl = StudioField(
        t('studioModelLabel'),
        h(
          ConsoleSelect,
          {
            name: 'studioModel',
            value: form.modelId,
            label: t('studioModelLabel'),
            options: models.map(item => ({ value: item.id, label: item.name })),
            onChange: value => controller.selectModel(value),
          },
        ),
      )

      const modeControl =
        !imageTab && caps.media && caps.media.image_input
          ? StudioField(
              t('studioModeLabel'),
              h(StudioOptionGroup, {
                label: t('studioModeLabel'),
                name: 'studioMode',
                segmented: true,
                options: [
                  { value: 'text2video', label: t('studioModeText') },
                  { value: 'image2video', label: t('studioModeImage') },
                ],
                value: form.mode === 'image2video' ? 'image2video' : 'text2video',
                onChange: value => controller.setMode(value),
              }),
              null,
              { group: true },
            )
          : null

      const referenceControl =
        imageTab && maxRefs > 0
          ? StudioField(
              studioFormat(t, 'studioImageRefLabel', { max: maxRefs }),
              h(StudioReferenceImages, {
                t,
                value: form.references,
                max: maxRefs,
                onAdd: controller.addReferences,
                onRemove: controller.removeReference,
              }),
              null,
              { group: true },
            )
          : null

      const videoReferenceControl =
        !imageTab && imageMode && maxRefs > 0
          ? StudioField(
              studioFormat(t, 'studioVideoRefLabel', { max: maxRefs }),
              h(StudioReferenceImages, {
                t,
                value: form.references,
                max: maxRefs,
                onAdd: controller.addReferences,
                onRemove: controller.removeReference,
              }),
              null,
              { group: true },
            )
          : null

      const promptControl = StudioField(
        imageTab ? t('studioImagePromptLabel') : t('studioVideoPromptLabel'),
        h('textarea', {
          className: 'cxts-hub-input cxts-hub-textarea',
          name: 'studioPrompt',
          rows: 4,
          value: form.prompt,
          placeholder: imageTab ? t('studioImagePromptPlaceholder') : t('studioVideoPromptPlaceholder'),
          onChange: event => controller.setField('prompt', String(event.target.value)),
        }),
      )

      const negativeControl =
        caps.negative === true
          ? StudioField(
              imageTab ? t('studioNegativeLabel') : t('studioVideoNegativeLabel'),
              h('textarea', {
                className: 'cxts-hub-input cxts-hub-textarea',
                name: 'studioNegativePrompt',
                rows: 2,
                value: form.negativePrompt,
                placeholder: t('studioNegativePlaceholder'),
                onChange: event => controller.setField('negativePrompt', String(event.target.value)),
              }),
            )
          : null

      const durationControl =
        !imageTab && durationOptions.length > 0
          ? StudioField(
              t('studioDurationLabel'),
              h(StudioOptionGroup, {
                label: t('studioDurationLabel'),
                name: 'studioDuration',
                options: durationOptions,
                value: String(form.duration === undefined || form.duration === null ? '' : form.duration),
                onChange: value => controller.setField('duration', Number(value)),
              }),
              null,
              {
                group: true,
                helper: studioFormat(t, 'studioDurationRange', {
                  min: caps.duration.min,
                  max: caps.duration.max,
                }),
              },
            )
          : null

      const resolutionControl =
        !imageTab && Array.isArray(caps.resolution) && caps.resolution.length > 0
          ? StudioField(
              t('studioResolutionLabel'),
              h(StudioOptionGroup, {
                label: t('studioResolutionLabel'),
                name: 'studioResolution',
                options: caps.resolution.map(value => ({ value, label: value })),
                value: form.resolution,
                onChange: value => controller.setField('resolution', value),
              }),
              null,
              { group: true },
            )
          : null

      const videoRatioChoices =
        !imageTab && caps.ratio
          ? caps.ratio.options.map(value => ({ value, label: value })).concat(
              caps.ratio.adaptive && media.length > 0 ? [{ value: 'adaptive', label: t('studioRatioAdaptive') }] : [],
            )
          : []
      const videoRatioControl =
        videoRatioChoices.length > 0
          ? StudioField(
              t('studioRatioLabel'),
              h(StudioOptionGroup, {
                label: t('studioRatioLabel'),
                name: 'studioRatio',
                options: videoRatioChoices,
                value: form.ratio,
                onChange: value => controller.setField('ratio', value),
              }),
              null,
              {
                group: true,
                helper: caps.ratio.adaptive && form.mode === 'image2video' ? t('studioRatioAdaptiveHint') : '',
              },
            )
          : null

      const imageRatioControl =
        imageTab && ratioOptions.length > 0
          ? StudioField(
              t('studioImageRatioLabel'),
              h(StudioOptionGroup, {
                label: t('studioImageRatioLabel'),
                name: 'studioImageRatio',
                options: ratioOptions.map(option => ({ value: option.value, label: option.value })),
                value: form.ratio,
                onChange: value => controller.setImageRatio(value),
              }),
              null,
              { group: true },
            )
          : null

      const outputFormatControl =
        imageTab && outputFormats.length > 0
          ? StudioField(
              t('studioOutputFormatLabel'),
              h(StudioOptionGroup, {
                label: t('studioOutputFormatLabel'),
                name: 'studioOutputFormat',
                options: outputFormats.map(option => ({
                  value: option.value,
                  label: option.value === 'default' ? t('studioOutputFormatDefault') : option.label || option.value,
                })),
                value: form.outputFormat,
                onChange: value => controller.setField('outputFormat', value),
              }),
              null,
              { group: true },
            )
          : null

      const seedValue = form.seed === undefined || form.seed === null ? '' : String(form.seed)
      const seedControl =
        caps.seed === true
          ? StudioField(
              imageTab ? t('studioSeedImageLabel') : t('studioSeedLabel'),
              h('input', {
                type: 'text',
                inputMode: 'numeric',
                className: 'cxts-hub-input',
                name: 'studioSeed',
                value: seedValue,
                placeholder: t('studioSeedPlaceholder'),
                spellCheck: false,
                onChange: event => controller.setField('seed', String(event.target.value)),
              }),
            )
          : null

      const submitControl = h(
        'div',
        { className: 'cxts-hub-studio-submit', key: 'studio-submit' },
        actionButton(
          {
            variant: 'primary',
            name: 'studioGenerate',
            disabled: state.generateBusy || state.quoteBusy || !apiKeyState.selectedId || controller.canSubmit !== true,
            onClick: controller.generate,
          },
          state.generateBusy ? t('studioGenerateBusy') : t('studioGenerateAction'),
        ),
      )

      const leftChildren = [apiKeyControl].concat(notices).concat(
        imageTab
          ? [modelControl, referenceControl, promptControl, negativeControl, imageRatioControl, outputFormatControl, seedControl, submitControl].filter(Boolean)
          : [modeControl, modelControl, videoReferenceControl, promptControl, negativeControl, durationControl, resolutionControl, videoRatioControl, seedControl, submitControl].filter(Boolean),
      ).filter(Boolean)
      const left = h('div', { className: 'cxts-hub-studio-params' }, ...leftChildren)

      const resultChildren = [
        h(StudioBillingNotice, { key: 'studio-billing', t, detailUrl: selected ? selected.detailUrl : '' }),
      ]
      if (imageTab && state.generateBusy) {
        resultChildren.push(h(StudioGeneratingPanel, { key: 'studio-generating', t, progress: state.imageProgress }))
      } else if (state.task) {
        resultChildren.push(
          h(StudioTaskBlock, {
            key: 'studio-task',
            t,
            controller,
            task: state.task,
            caps,
            cancelBusy: state.cancelBusy,
            cancelError: state.cancelError,
            taskError: state.taskError,
            copied: state.copied,
          }),
        )
      } else {
        resultChildren.push(
          h(
            'div',
            { className: 'cxts-hub-result-empty', key: 'studio-empty' },
            h(
              'span',
              { className: 'cxts-hub-result-empty-icon', 'aria-hidden': 'true' },
              h(
                'svg',
                { viewBox: '0 0 24 24', width: 28, height: 28, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' },
                h('path', {
                  d: imageTab
                    ? 'M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z M4 16l4.5-4.5 3.2 3.2 2.8-2.6L20 17.5 M8.5 9.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0z'
                    : 'M5.5 6.5h9a2 2 0 0 1 2 1.8v7.4a2 2 0 0 1-2 1.8h-9a2 2 0 0 1-2-1.8V8.3a2 2 0 0 1 2-1.8z M16.5 10.5l4.5-2.5v8l-4.5-2.5z',
                }),
              ),
            ),
            h('p', { className: 'cxts-hub-result-empty-title' }, imageTab ? t('studioEmptyTitleImage') : t('studioEmptyTitleVideo')),
            h('p', { className: 'cxts-hub-result-empty-hint' }, t('studioEmptyHint')),
          ),
        )
      }

      return h(
        'div',
        { className: 'cxts-hub-studio-layout' },
        left,
        h('div', { className: 'cxts-hub-studio-result' }, ...resultChildren),
      )
    }

    /* ------------------------------------------------------------------ */
    /* History drawer: last 24h only, newest first, read-only replay       */
    /* ------------------------------------------------------------------ */

    function useStudioHistory(t, family, allowed, open) {
      const commands = STUDIO_FAMILY_COMMANDS[family] || STUDIO_FAMILY_COMMANDS.video
      const [state, setState] = useState({ status: 'idle', rows: [], error: null, unavailable: false, reloadTick: 0 })
      const aliveRef = useRef(true)
      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])
      const reloadTick = state.reloadTick
      useEffect(() => {
        if (!open) {
          setState(current =>
            current.status === 'idle' && current.rows.length === 0
              ? current
              : { ...current, status: 'idle', rows: [], error: null, unavailable: false },
          )
          return undefined
        }
        if (!allowed || !commands.tasks) {
          setState(current => ({ ...current, status: 'unavailable', rows: [], error: null, unavailable: true }))
          return undefined
        }
        let cancelled = false
        setState(current => ({ ...current, status: 'loading', error: null, unavailable: false }))
        void (async () => {
          const result = await hostCommand(commands.tasks, {})
          if (cancelled || !aliveRef.current) return
          if (!result.ok) {
            const code = asString(result.code) || ''
            if (
              code === 'host_unavailable' ||
              code === 'unknown_command' ||
              code === 'unknown_action' ||
              code === 'not_found' ||
              code === 'command_not_found' ||
              code === 'method_not_allowed'
            ) {
              setState(current => ({ ...current, status: 'unavailable', rows: [], error: null, unavailable: true }))
              return
            }
            setState(current => ({ ...current, status: 'error', rows: [], error: result, unavailable: false }))
            return
          }
          const rows = normalizeStudioHistoryTasks(family, result.data)
          setState(current => ({ ...current, status: 'ready', rows, error: null, unavailable: false }))
        })()
        return () => {
          cancelled = true
        }
      }, [open, allowed, family, reloadTick])
      function refresh() {
        setState(current => ({ ...current, reloadTick: current.reloadTick + 1 }))
      }
      return { status: state.status, rows: state.rows, error: state.error, unavailable: state.unavailable, refresh }
    }

    function StudioHistoryPrompt(props) {
      const t = props.t
      const prompt = asString(props.prompt)
      const [needsToggle, setNeedsToggle] = useState(() => studioPromptNeedsToggle(prompt))
      const [expanded, setExpanded] = useState(false)
      const measureRef = useRef(null)
      useEffect(() => {
        setExpanded(false)
        setNeedsToggle(studioPromptNeedsToggle(prompt))
        try {
          const node = measureRef.current
          if (!node || typeof win === 'undefined' || typeof win.getComputedStyle !== 'function') return
          const computed = win.getComputedStyle(node)
          const lineHeight = Number.parseFloat(computed && computed.lineHeight)
          if (Number.isFinite(lineHeight) && lineHeight > 0 && typeof node.scrollHeight === 'number') {
            setNeedsToggle(node.scrollHeight / lineHeight > 3.05)
          }
        } catch {
          // Layout measurement is best-effort; the text estimate stays as fallback.
        }
      }, [prompt])
      if (!prompt) return null
      return h(
        'div',
        { className: 'cxts-hub-history-prompt-area' },
        h(
          'div',
          { className: 'cxts-hub-history-prompt-row' },
          h(
            'div',
            { className: 'cxts-hub-history-prompt-clamp' },
            h('p', { className: 'cxts-hub-history-prompt cxts-hub-history-prompt--clamp' }, prompt),
            h(
              'p',
              { className: 'cxts-hub-history-prompt-measure', 'aria-hidden': 'true', ref: measureRef },
              prompt,
            ),
          ),
          needsToggle
            ? h(
                'button',
                {
                  type: 'button',
                  name: 'studioHistoryPromptToggle',
                  className: 'cxts-hub-history-prompt-toggle',
                  'aria-expanded': expanded ? 'true' : 'false',
                  onClick: () => setExpanded(value => !value),
                },
                expanded ? t('studioHistoryPromptCollapse') : t('studioHistoryPromptExpand'),
              )
            : null,
        ),
        expanded && needsToggle
          ? h('p', { className: 'cxts-hub-history-prompt-full' }, prompt)
          : null,
      )
    }

    function StudioHistoryCard(props) {
      const t = props.t
      const family = props.family
      const row = props.row
      const inProgress = row.inProgress === true || studioInFlight(asString(row.status))
      const image = family === 'image' && row.images.length > 0 ? row.images[0] : ''
      const video = family === 'video' ? row.videoUrl : ''
      const mediaUrl = image || video
      const hasMedia = Boolean(mediaUrl) && !inProgress
      return h(
        'div',
        { className: 'cxts-hub-history-card' },
        h(
          'div',
          { className: 'cxts-hub-history-thumb' },
          image && !inProgress
            ? h('img', { className: 'cxts-hub-history-img', src: image, alt: t('studioHistoryThumb'), loading: 'lazy' })
            : h('span', { className: 'cxts-hub-history-kind' }, family === 'video' ? t('studioTabVideo') : t('studioTabImage')),
        ),
        h(
          'div',
          { className: 'cxts-hub-history-main' },
          h(
            'div',
            { className: 'cxts-hub-history-head' },
            h('span', { className: 'cxts-hub-history-model' }, row.model || t('studioHistoryUnknownModel')),
            badge({ tone: inProgress ? 'pending' : studioStatusTone(row.status) }, inProgress ? t('studioStatusRunning') : studioStatusLabel(t, row.status)),
          ),
          h('span', { className: 'cxts-hub-history-time' }, formatMoment(row.createdRaw)),
          row.prompt ? h(StudioHistoryPrompt, { t, prompt: row.prompt }) : null,
          inProgress
            ? h('p', { className: 'cxts-hub-history-in-progress' }, t('studioHistoryInProgressHint'))
            : h(
            'div',
            { className: 'cxts-hub-actions cxts-hub-history-actions' },
            actionButton(
              {
                variant: 'primary',
                name: 'studioHistoryView',
                disabled: !hasMedia,
                onClick: () => {
                  if (typeof props.onPreview === 'function') props.onPreview(row)
                },
              },
              t('studioHistoryView'),
            ),
            hasMedia
              ? actionButton(
                  {
                    name: 'studioHistoryOpen',
                    onClick: () => {
                      if (typeof props.onOpen === 'function') props.onOpen(mediaUrl)
                    },
                  },
                  t('studioHistoryOpen'),
                )
              : null,
            hasMedia
              ? h(
                  'a',
                  {
                    className: 'cxts-hub-btn',
                    href: mediaUrl,
                    download: '',
                    target: '_blank',
                    rel: 'noreferrer',
                  },
                  t('studioHistoryDownload'),
                )
              : null,
            hasMedia
              ? actionButton(
                  {
                    name: 'studioHistoryCopy',
                    onClick: () => {
                      if (typeof props.onCopy === 'function') props.onCopy(mediaUrl, row.taskId)
                    },
                  },
                  t('studioCopyLink'),
                )
              : null,
            props.copied ? badge({ tone: 'ok' }, t('studioCopied')) : null,
            ),
        ),
      )
    }

    function StudioHistoryDrawer(props) {
      const t = props.t
      const family = props.family
      const history = props.history
      const commands = STUDIO_FAMILY_COMMANDS[family] || STUDIO_FAMILY_COMMANDS.video
      const [copiedId, setCopiedId] = useState('')
      const title = family === 'video' ? t('studioHistoryVideoTitle') : t('studioHistoryImageTitle')

      async function copy(url, id) {
        await studioCopyUrl(url)
        setCopiedId(id || '')
      }

      const rows = studioMergeHistoryRows(history.rows, props.activeRow)
      const cards = rows.map(row =>
        h(StudioHistoryCard, {
          key: row.taskId || row.localKey || 'studio-history-row',
          t,
          family,
          row,
          copied: copiedId === row.taskId,
          onPreview: props.onPreview,
          onOpen: url => studioOpenUrl(url),
          onCopy: copy,
        }),
      )

      return h(
        'div',
        {
          className: 'cxts-hub-drawer-backdrop',
          role: 'presentation',
          onClick: props.onClose,
        },
        h(
          'aside',
          {
            className: 'cxts-hub-drawer',
            role: 'dialog',
            'aria-label': title,
            onClick: event => {
              if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
            },
          },
          h(
            'div',
            { className: 'cxts-hub-drawer-head' },
            h('h2', { className: 'cxts-hub-drawer-title' }, title),
            h(
              'div',
              { className: 'cxts-hub-drawer-actions' },
              actionButton(
                {
                  variant: 'ghost',
                  name: 'studioHistoryRefresh',
                  disabled: history.status === 'loading',
                  onClick: history.refresh,
                },
                t('studioHistoryRefresh'),
              ),
              actionButton({ variant: 'ghost', name: 'studioHistoryClose', onClick: props.onClose }, t('studioHistoryClose')),
            ),
          ),
          h('div', { className: 'cxts-hub-history-hint' }, t('studioHistoryHint')),
          h(
            'div',
            { className: 'cxts-hub-history-list' },
            history.status === 'loading'
              ? h(
                  'div',
                  { className: 'cxts-hub-history-empty cxts-hub-loading-inline' },
                  spinnerIcon(14),
                  t('studioHistoryLoading'),
                )
              : null,
            history.status === 'unavailable'
              ? h(
                  'div',
                  { className: 'cxts-hub-history-empty cxts-hub-history-empty--warn' },
                  studioFormat(t, 'studioHistoryUnavailable', { command: commands.tasks || '' }),
                )
              : null,
            history.status === 'error'
              ? h(
                  'div',
                  { className: 'cxts-hub-history-empty cxts-hub-history-empty--error' },
                  h('span', {}, describeFailure(t, history.error)),
                  actionButton({ variant: 'ghost', name: 'studioHistoryRetry', onClick: history.refresh }, t('studioHistoryRetry')),
                )
              : null,
            history.status === 'ready' && rows.length === 0
              ? h('div', { className: 'cxts-hub-history-empty' }, t('studioHistoryEmpty'))
              : null,
            cards,
          ),
        ),
      )
    }

    const STUDIO_TAB_KEYS = { video: 'studioTabVideo', image: 'studioTabImage' }

    /**
     * Hub Studio section: one header (title + History on one row) + one segmented
     * tab bar (metadata-driven: a tab renders only if the Host catalogued models
     * for it), then the shared Playground-style panel and the history drawer.
     */
    function StudioSection(props) {
      const t = props.t
      const status = props.status
      const access = studioReadiness(t, status)
      const catalog = useStudioModels(t, status)
      const [activeTabId, setActiveTabId] = useState('')
      const [historyOpen, setHistoryOpen] = useState(false)
      const tabs = catalog.tabs
      const active = tabs.find(tab => tab.id === activeTabId) || tabs[0]
      const family = active ? active.id : 'video'
      const models = active ? active.models : []
      const controller = useStudioController(t, status, family, models)
      const history = useStudioHistory(t, family, access.allowed, historyOpen)
      const activeRow = studioActiveHistoryRow(family, controller.model)
      const activeTaskId =
        family === 'image' && controller.model.task && controller.model.task.historyReplay !== true
          ? asString(controller.model.task.task_id)
          : ''
      useEffect(() => {
        if (!activeTaskId || controller.model.generateBusy) return
        history.refresh()
      }, [activeTaskId, controller.model.generateBusy])

      const historyButton = actionButton(
        {
          variant: 'ghost',
          name: 'studioHistoryButton',
          disabled: !access.allowed,
          title: access.allowed ? undefined : access.reason,
          onClick: () => {
            if (access.allowed) setHistoryOpen(true)
          },
        },
        t('studioHistoryButton'),
      )

      const header = h(
        'div',
        { className: 'cxts-hub-studio-head' },
        h(
          'div',
          { className: 'cxts-hub-studio-head-main' },
          h('h3', { className: 'cxts-hub-studio-title' }, t('studioSection')),
          h(
            'span',
            { className: 'cxts-hub-card-head-extra' },
            badge({ tone: access.tone }, access.value),
            catalog.loading ? badge({ tone: 'muted' }, t('studioBadgeLoading')) : null,
          ),
        ),
        historyButton,
      )

      if (!access.allowed) {
        const gateLabel = asString(access.value) || t('gateSignIn')
        return h(
          'section',
          { className: 'cxts-hub-card cxts-hub-studio', id: 'cxts-hub-studio' },
          header,
          h('p', { className: 'cxts-hub-hint' }, access.reason),
          h(
            'div',
            { className: 'cxts-hub-actions' },
            actionButton({ disabled: true, title: access.reason }, gateLabel),
          ),
        )
      }

      const notices = []
      if (catalog.error) {
        notices.push(
          h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, catalog.error)),
        )
      }

      if (tabs.length === 0) {
        return h(
          'section',
          { className: 'cxts-hub-card cxts-hub-studio', id: 'cxts-hub-studio' },
          header,
          h('p', { className: 'cxts-hub-hint' }, access.reason),
          catalog.loading
            ? h(
                'p',
                { className: 'cxts-hub-hint cxts-hub-loading-inline' },
                spinnerIcon(14),
                t('studioHintLoading'),
              )
            : h('p', { className: 'cxts-hub-hint' }, t('studioNoModels')),
          notices,
          h(
            'div',
            { className: 'cxts-hub-actions' },
            actionButton({ onClick: catalog.reload, disabled: catalog.loading }, t('studioRefreshModels')),
          ),
        )
      }

      const tabButtons = tabs.map(tab => {
        const isActive = active && tab.id === active.id
        const labelKey = STUDIO_TAB_KEYS[tab.id]
        return h(
          'button',
          {
            key: tab.id,
            type: 'button',
            role: 'tab',
            name: 'studioTab-' + tab.id,
            className: 'cxts-hub-tab' + (isActive ? ' cxts-hub-tab--active' : ''),
            'aria-selected': isActive ? 'true' : 'false',
            onClick: () => setActiveTabId(tab.id),
          },
          labelKey ? t(labelKey) : tab.name,
        )
      })

      const drawer = historyOpen
        ? h(StudioHistoryDrawer, {
            t,
            family,
            history,
            activeRow,
            onClose: () => setHistoryOpen(false),
            onPreview: row => {
              // Replay the history row into the result pane only: no new submit, no billing.
              controller.showHistoryTask(studioHistoryTask(row))
              setHistoryOpen(false)
              openStudioPanel()
            },
          })
        : null

      return h(
        'section',
        { className: 'cxts-hub-card cxts-hub-studio', id: 'cxts-hub-studio' },
        header,
        h('p', { className: 'cxts-hub-hint' }, access.reason),
        notices,
        h('div', { className: 'cxts-hub-tabs cxts-hub-tabs--segmented', role: 'tablist', 'aria-label': t('studioSection') }, tabButtons),
        h(
          'div',
          { className: 'cxts-hub-playground' },
          h(StudioPanel, {
            key: active ? active.id : 'none',
            t,
            controller,
            family: active ? active.id : 'video',
            models: active ? active.models : [],
          }),
        ),
        drawer,
      )
    }

function Badge(props) {
      const tone = props.tone ? ' cxts-hub-badge--' + props.tone : ''
      return h('span', { className: 'cxts-hub-badge' + tone }, props.children)
    }

    /** Direct-call helpers for places that build one element outside an h() call. */
    function badge(props, label) {
      return h(Badge, props, label)
    }

    function actionButton(props, label) {
      return h(ActionButton, props, label)
    }    function Row(props) {
      return h(
        'div',
        { className: 'cxts-hub-row' },
        h('span', { className: 'cxts-hub-row-label' }, props.label),
        h(
          'span',
          { className: 'cxts-hub-row-value' + (props.mono ? ' cxts-hub-row-value--mono' : '') },
          props.children !== undefined ? props.children : props.value,
        ),
      )
    }

    function ActionButton(props) {
      const className =
        'cxts-hub-btn' + (props.variant ? ' cxts-hub-btn--' + props.variant : '')
      return h(
        'button',
        {
          type: 'button',
          name: props.name,
          className,
          disabled: props.disabled === true,
          title: props.title,
          'aria-label': props.ariaLabel,
          onClick: props.disabled === true ? undefined : props.onClick,
        },
        props.children,
      )
    }

    function TabButton(props) {
      const active = props.active === true
      return h(
        'button',
        {
          type: 'button',
          role: 'tab',
          'aria-selected': active ? 'true' : 'false',
          className: 'cxts-hub-tab' + (active ? ' cxts-hub-tab--active' : ''),
          disabled: props.disabled === true,
          onClick: props.disabled === true ? undefined : props.onClick,
        },
        props.children,
      )
    }

    function ScopeChips(t, scopes, granted) {
      const chips = SCOPE_KEYS.map(entry => {
        const enabled = !granted || scopes.includes(entry[0])
        return h(
          'span',
          {
            key: entry[0],
            className: 'cxts-hub-chip' + (enabled && granted ? ' cxts-hub-chip--ok' : ''),
            title: t(entry[1]),
          },
          entry[0],
        )
      })
      return h('span', { className: 'cxts-hub-chips' }, chips)
    }

    function NoticeLine(t, notice, isError) {
      const text = describeNotice(t, notice)
      if (!text) return null
      return h('p', { className: 'cxts-hub-notice' + (isError ? ' cxts-hub-notice--error' : ''), role: 'status' }, text)
    }

    function FormField(label, input) {
      return h(
        'label',
        { className: 'cxts-hub-field' },
        h('span', { className: 'cxts-hub-field-label' }, label),
        input,
      )
    }

    function AccountCard(props) {
      const t = props.t
      const controller = props.controller
      const model = controller.model
      const status = model.status
      const busy = model.busy
      const phase = status ? status.phase : model.loading ? 'loading' : 'error'
      const [apiKey, setApiKey] = useState('')
      const [identifier, setIdentifier] = useState('')
      const [formError, setFormError] = useState(null)
      const badge = accountBadge(t, status)

      function updateApiKey(event) {
        setApiKey(event && event.target ? String(event.target.value) : '')
        setFormError(null)
      }

      function updateIdentifier(event) {
        setIdentifier(event && event.target ? String(event.target.value) : '')
        setFormError(null)
      }

      async function submitLogin() {
        if (busy === 'login') return
        const id = identifier.trim()
        if (id.length === 0) {
          setFormError({ code: 'missing_identifier' })
          return
        }
        const key = apiKey.trim()
        if (key.length === 0) {
          setFormError({ code: 'missing_api_key' })
          return
        }
        const result = await controller.loginKey(id, key)
        if (result && result.ok) {
          // Drop both credentials from component state as soon as the Host accepted them.
          setApiKey('')
          setIdentifier('')
          setFormError(null)
        }
      }

      const rows = []
      const hints = []
      const notices = []

      if (phase === 'loading' || phase === 'disabled' || phase === 'unavailable' || phase === 'error') {
        const hintKey =
          phase === 'loading'
            ? 'accountHintLoading'
            : phase === 'disabled'
              ? 'accountHintDisabled'
              : phase === 'unavailable'
                ? 'accountHintUnavailable'
                : 'accountHintError'
        hints.push(h('p', { className: 'cxts-hub-hint' }, t(hintKey)))
        const notice = status ? status.notice : null
        notices.push(NoticeLine(t, notice, phase !== 'loading'))
        if (model.error) {
          notices.push(h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, model.error)))
        }
        if (phase !== 'loading') {
          return h(
            'section',
            { className: 'cxts-hub-card' },
            h(
              'div',
              { className: 'cxts-hub-card-head' },
              h('h4', { className: 'cxts-hub-card-title' }, t('accountSection')),
              h(Badge, { tone: badge[1] }, badge[0]),
            ),
            hints,
            notices,
            rows.length > 0 ? h('div', { className: 'cxts-hub-rows' }, rows) : null,
            h('div', { className: 'cxts-hub-actions' }, h(ActionButton, { onClick: controller.reload }, t('refreshStatus'))),
          )
        }
      } else if (phase === 'signedIn') {
        notices.push(NoticeLine(t, status.notice, false))
        if (model.warning) {
          notices.push(h('p', { className: 'cxts-hub-notice', role: 'status' }, t('noticeLogoutWarning')))
        }
        if (model.error) {
          notices.push(h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, model.error)))
        }
        rows.push(
          Row({
            label: t('signedUser'),
            value:
              status.user && asString(status.user.username)
                ? status.user.username
                : t('signedUserUnavailable'),
          }),
          Row({ label: t('signedRole'), value: `${roleLabel(t, status)}${status.role !== null ? ` · ${status.role}` : ''}` }),
        )
        return h(
          'section',
          { className: 'cxts-hub-card' },
          h(
            'div',
            { className: 'cxts-hub-card-head' },
            h('h4', { className: 'cxts-hub-card-title' }, t('accountSection'), HelpTip({ text: t('accountHintSignedIn') })),
            h(Badge, { tone: badge[1] }, badge[0]),
          ),
          hints,
          notices,
          h('div', { className: 'cxts-hub-rows' }, rows),
          h(
            'div',
            { className: 'cxts-hub-actions' },
            h(ActionButton, {
              disabled: busy === 'refresh',
              onClick: controller.refreshProfile,
            }, busy === 'refresh' ? t('refreshingStatus') : t('refreshStatus')),
            h(ActionButton, { variant: 'danger', disabled: busy === 'logout', onClick: controller.logout }, busy === 'logout' ? t('loggingOut') : t('logout')),
          ),
        )
      } else {
        // phase === 'signedOut' or 'expired': one account-name + API-key form.
        const expired = phase === 'expired'
        hints.push(
          h('p', { className: 'cxts-hub-hint' }, expired ? t('accountHintExpired') : t('loginMethodsHint')),
        )
        notices.push(NoticeLine(t, status && status.notice, expired))
        if (model.warning) {
          notices.push(h('p', { className: 'cxts-hub-notice', role: 'status' }, t('noticeLogoutWarning')))
        }
        if (model.error) {
          notices.push(h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, model.error)))
        }
        if (formError) {
          notices.push(h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, formError)))
        }
        if (model.autoLogin && model.autoLogin.attempted === true && model.autoLogin.ok === false) {
          const detail = describeFailure(t, { code: model.autoLogin.code })
          notices.push(
            h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'status' },
              t('noticeAutoLoginFallback') + (detail && detail !== t('errorGeneric') ? ' ' + detail : ''),
            ),
          )
        } else if (model.autoLogin && model.autoLogin.code === 'suppressed') {
          const reason = asString(model.autoLogin.reason)
          const detail = reason && reason !== 'logout' ? describeFailure(t, { code: reason }) : ''
          notices.push(
            h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'status' },
              t('noticeAutoLoginSuppressed') + (detail && detail !== t('errorGeneric') ? ' ' + detail : ''),
            ),
          )
        } else if (model.autoLogin && model.autoLogin.code === 'no_provider_key') {
          notices.push(h('p', { className: 'cxts-hub-notice', role: 'status' }, t('noticeAutoLoginNoKey')))
        }

        const loginDisabled = busy === 'login' || (status && status.accountEnabled === false)
        const form = h(
          'div',
          { className: 'cxts-hub-form' },
          FormField(
            t('loginIdentifierLabel'),
            h('input', {
              type: 'text',
              name: 'identifier',
              className: 'cxts-hub-input',
              value: identifier,
              placeholder: t('loginIdentifierPlaceholder'),
              autoComplete: 'username',
              spellCheck: false,
              disabled: loginDisabled,
              onChange: updateIdentifier,
            }),
          ),
          FormField(
            t('loginKeyLabel'),
            h('input', {
              type: 'password',
              name: 'apiKey',
              className: 'cxts-hub-input',
              value: apiKey,
              placeholder: t('loginKeyPlaceholder'),
              autoComplete: 'off',
              spellCheck: false,
              disabled: loginDisabled,
              onChange: updateApiKey,
            }),
          ),
        )

        const actions = [
          h(
            ActionButton,
            {
              variant: 'primary',
              name: 'loginSubmit',
              disabled: Boolean(loginDisabled),
              onClick: submitLogin,
            },
            busy === 'login' ? t('loginBusy') : expired ? t('relogin') : t('loginAction'),
          ),
          h(ActionButton, { onClick: controller.reload }, t('refreshStatus')),
        ]
        if (expired) {
          actions.push(
            h(ActionButton, { variant: 'danger', disabled: busy === 'logout', onClick: controller.logout }, t('logout')),
          )
        }
        if (model.autoLogin && (model.autoLogin.attempted === true || model.autoLogin.code === 'suppressed')) {
          actions.push(
            h(
              ActionButton,
              {
                name: 'autoLoginRetry',
                disabled: busy === 'login' || busy === 'logout',
                onClick: controller.retryAutoLogin,
              },
              t('retryAutoLogin'),
            ),
          )
        }

        return h(
          'section',
          { className: 'cxts-hub-card' },
          h(
            'div',
            { className: 'cxts-hub-card-head' },
            h('h4', { className: 'cxts-hub-card-title' }, t('accountSection'), HelpTip({ text: t('loginSecurityNote') })),
            h(Badge, { tone: badge[1] }, badge[0]),
          ),
          hints,
          notices,
          form,
          h('div', { className: 'cxts-hub-actions' }, actions),
        )
      }

      return h(
        'section',
        { className: 'cxts-hub-card' },
        h(
          'div',
          { className: 'cxts-hub-card-head' },
          h('h4', { className: 'cxts-hub-card-title' }, t('accountSection')),
          h(Badge, { tone: badge[1] }, badge[0]),
        ),
        hints,
        notices,
        rows.length > 0 ? h('div', { className: 'cxts-hub-rows' }, rows) : null,
      )
    }

    function CatalogCard(props) {
      const t = props.t
      const store = props.console
      const state = props.consoleState || CONSOLE_FALLBACK_STATE
      const settings = state.settings || {}
      const enabled = state.settings ? settings.catalogEnabled !== false : true
      const busy = state.loading === true || Boolean(state.pendingKeys && state.pendingKeys.catalogEnabled) || state.savingKey === 'catalogEnabled'

      async function toggle() {
        if (busy) return
        if (!store || typeof store.saveSetting !== 'function') return
        await store.saveSetting('catalogEnabled', !enabled)
      }

      return h(
        'section',
        { className: 'cxts-hub-card' },
        h(
          'div',
          { className: 'cxts-hub-card-head' },
          h(
            'div',
            { className: 'cxts-hub-card-title-row' },
            h('h4', { className: 'cxts-hub-card-title' }, t('catalogSection')),
            HelpTip({ text: t('catalogSwitchHint') }),
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              name: 'catalogSyncSwitch',
              className: 'cxts-hub-console-switch',
              'aria-checked': enabled ? 'true' : 'false',
              'aria-label': t('catalogSwitch'),
              disabled: busy,
              onClick: toggle,
            },
            h(
              'span',
              { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
              h('span', { className: 'cxts-hub-console-switch-knob' }),
            ),
            h('span', { className: 'cxts-hub-console-switch-label' }, enabled ? t('catalogEnabled') : t('catalogDisabled')),
          ),
        ),
        state.saveError
          ? h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
              describeFailure(t, state.saveError, CONSOLE_SAVE_ERROR_KEYS),
            )
          : null,
      )
    }

    function FeatureToggleCard(props) {
      const t = props.t
      const store = props.console
      const state = props.consoleState || CONSOLE_FALLBACK_STATE
      const settings = state.settings
      const loadingSettings = state.loading === true
      const features = [
        {
          key: 'showModelDiscount',
          name: 'featureModelDiscountToggle',
          title: t('featureModelDiscountTitle'),
          hint: t('featureModelDiscountHint'),
        },
        {
          key: 'showComposerAccount',
          name: 'featureComposerAccountToggle',
          title: t('featureComposerAccountTitle'),
          hint: t('featureComposerAccountHint'),
        },
      ]
      async function toggle(key, enabled) {
        if (loadingSettings || (state.pendingKeys && state.pendingKeys[key]) || state.savingKey === key) return
        if (!store || typeof store.saveSetting !== 'function') return
        await store.saveSetting(key, !enabled)
      }
      return h(
        'section',
        { className: 'cxts-hub-card' },
        h(
          'div',
          { className: 'cxts-hub-card-head' },
          h('h4', { className: 'cxts-hub-card-title' }, t('advancedFeaturesTitle')),
        ),
        ...features.map(feature => {
          const enabled = settings ? settings[feature.key] !== false : true
          const featureBusy = loadingSettings || Boolean(state.pendingKeys && state.pendingKeys[feature.key]) || state.savingKey === feature.key
          return h(
            'div',
            { className: 'cxts-hub-row', key: feature.key },
            h(
              'span',
              { className: 'cxts-hub-row-label cxts-hub-setting-label' },
              h('span', { className: 'cxts-hub-switch-title' }, feature.title),
              HelpTip({ text: feature.hint }),
            ),
            h(
              'button',
              {
                type: 'button',
                role: 'switch',
                name: feature.name,
                className: 'cxts-hub-console-switch',
                'aria-checked': enabled ? 'true' : 'false',
                'aria-label': feature.title,
                disabled: featureBusy,
                onClick: () => toggle(feature.key, enabled),
              },
              h(
                'span',
                { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
                h('span', { className: 'cxts-hub-console-switch-knob' }),
              ),
              h('span', { className: 'cxts-hub-console-switch-label' }, enabled ? t('appearanceOn') : t('appearanceOff')),
            ),
          )
        }),
        state.saveError
          ? h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
              describeFailure(t, state.saveError, CONSOLE_SAVE_ERROR_KEYS),
            )
          : null,
      )
    }

    function HubSettingsPanel(props) {
      const t = pickT(props, key => key)
      const store = props && props.console
      const consoleState = useConsoleStore(store)
      return h(
        'div',
        { className: 'cxts-hub-panel cxts-hub-settings-stack' },
        h(
          'div',
          { className: 'cxts-hub-lead' },
          h('h3', { className: 'cxts-hub-title' }, t('hubTitle')),
          h('p', { className: 'cxts-hub-sub' }, t('hubSubtitle')),
        ),
        h(
          'div',
          { className: 'cxts-hub-settings-cards' },
          h(SidebarEntryCard, {
            t,
            console: store,
            consoleState,
            leavePanel: false,
            switchName: 'settingsSidebarEntry',
          }),
          h(CatalogCard, { t, console: store, consoleState }),
          h(FeatureToggleCard, { t, console: store, consoleState }),
        ),
        h(
          'div',
          { className: 'cxts-hub-actions' },
          actionButton(
            {
              variant: 'primary',
              name: 'settingsOpenConsole',
              onClick: () => {
                if (store && typeof store.openConsoleTab === 'function') store.openConsoleTab('overview')
              },
            },
            t('settingsOpenConsole'),
          ),
        ),
      )
    }

    function DetailBody(props) {
      const t = props.t
      const subject = props.subject
      const status = useStatusReader()
      const studio = studioReadiness(t, status)
      const version =
        subject.pkg && typeof subject.pkg.version === 'string' && subject.pkg.version.length > 0
          ? subject.pkg.version
          : PLUGIN_VERSION
      const chips = SCOPE_KEYS.map(entry => h('span', { className: 'cxts-hub-chip', key: entry[0] }, entry[0]))
      return h(
        'section',
        { className: 'cxts-hub-detail' },
        h(
          'div',
          { className: 'cxts-hub-detail-head' },
          h('h4', { className: 'cxts-hub-card-title' }, t('detailTitle')),
          h(Badge, { tone: studio.tone }, t('detailBadge')),
        ),
        h(
          'div',
          { className: 'cxts-hub-rows' },
          Row({ label: t('moduleCatalog'), value: t('moduleCatalogValue') }),
          Row({ label: t('detailAccountLabel'), value: t('detailAccountValue') }),
          Row({ label: t('detailMethodsLabel'), value: t('detailMethodsValue') }),
          Row({ label: t('detailLoginLabel'), value: t('detailLoginValue') }),
          Row({ label: t('moduleStudio'), value: studio.value }),
          Row({ label: t('moduleOps'), value: t('moduleOpsValue') }),
          Row({ label: t('detailWhere'), value: t('detailWhereValue') }),
          h(
            'div',
            { className: 'cxts-hub-row' },
            h('span', { className: 'cxts-hub-row-label' }, t('scopesLabel')),
            h('span', { className: 'cxts-hub-chips' }, chips),
          ),
          Row({ label: t('versionLabel'), value: version, mono: true }),
        ),
        h('p', { className: 'cxts-hub-hint' }, t('detailHint')),
      )
    }

    function HubDetailSection(props) {
      const t = pickT(props, key => key)
      const subject = props && props.subject
      if (!subject || subject.kind !== 'bundle' || !subject.pkg || subject.pkg.name !== PACKAGE_NAME) return null
      return h(DetailBody, { t, subject })
    }

    /* ------------------------------------------------------------------ */
    /* Console page: sidebar entry + 8-tab workbench shell (0.9.2 layout)   */
    /* ------------------------------------------------------------------ */

    const CONSOLE_TAB_KEY = 'cxts.console.tab'
    const CONSOLE_TAB_IDS = ['overview', 'image', 'video', 'usage', 'account', 'models', 'appearance', 'about']
    const CONSOLE_TAB_LABEL_KEYS = {
      overview: 'consoleTabOverview',
      image: 'consoleTabImage',
      video: 'consoleTabVideo',
      usage: 'consoleTabUsage',
      account: 'consoleTabAccount',
      models: 'consoleTabModels',
      appearance: 'consoleTabAppearance',
      about: 'consoleTabAbout',
    }
    const CONSOLE_STATUS_KEYS = {
      loading: ['consoleStatusLoading', 'muted'],
      signedIn: ['consoleStatusEnabled', 'ok'],
      signedOut: ['consoleStatusSignedOut', 'muted'],
      expired: ['consoleStatusExpired', 'danger'],
      disabled: ['consoleStatusUnavailable', 'danger'],
      unavailable: ['consoleStatusUnavailable', 'danger'],
      error: ['consoleStatusError', 'danger'],
    }
    const CONSOLE_SAVE_ERROR_KEYS = {
      invalid_request: 'errorConsoleSaveInvalid',
      hub_row_unavailable: 'errorConsoleSaveRow',
      config_editor_unavailable: 'errorConsoleSaveUnavailable',
      config_write_failed: 'errorConsoleSaveFailed',
    }
    const MODELS_SAVE_ERROR_KEYS = {
      invalid_request: 'errorModelsSaveInvalid',
      hub_row_unavailable: 'errorModelsSaveRow',
      config_editor_unavailable: 'errorModelsSaveUnavailable',
      config_write_failed: 'errorModelsSaveFailed',
    }
    const MODELS_SYNC_ERROR_KEYS = {
      catalog_disabled: 'errorModelsCatalogDisabled',
      catalog_unavailable: 'errorModelsSyncFailed',
      catalog_sync_failed: 'errorModelsSyncFailed',
      sync_failed: 'errorModelsSyncFailed',
    }
    const CONSOLE_FALLBACK_STATE = {
      settings: null,
      loading: false,
      error: null,
      saving: false,
      savingKey: null,
      pendingKeys: {},
      saveError: null,
      slotAvailable: false,
      registered: false,
      registrationError: null,
    }

    /** Read the remembered console tab from the guarded browser store (no credentials). */
    function readConsoleTab() {
      try {
        const store = studioDraftStore()
        if (!store) return 'overview'
        const raw = store.getItem(CONSOLE_TAB_KEY)
        return CONSOLE_TAB_IDS.includes(raw) ? raw : 'overview'
      } catch {
        return 'overview'
      }
    }

    function writeConsoleTab(tab) {
      if (!CONSOLE_TAB_IDS.includes(tab)) return
      try {
        const store = studioDraftStore()
        if (store) store.setItem(CONSOLE_TAB_KEY, tab)
      } catch {
        // Remembering the active tab is best-effort only.
      }
    }

    /** The Host may return the settings flat in `data` or nested under `data.settings`. */
    function readConsoleSettingsPayload(data) {
      const source = asRecord(data)
      const nested = asRecord(source.settings)
      return Object.keys(nested).length > 0 ? nested : source
    }

    function normalizeModelVisibility(raw) {
      const source = asRecord(raw)
      const result = {}
      for (const key of Object.keys(source)) {
        if (!key || key.length > 200 || key === '__proto__' || key === 'constructor' || key === 'prototype') continue
        if (source[key] === true || source[key] === false) result[key] = source[key]
      }
      return result
    }

    /** Persisted chat-model display order (safe, unique model ids). */
    function normalizeModelOrder(raw) {
      if (!Array.isArray(raw)) return []
      const order = []
      const seen = new Set()
      for (const item of raw) {
        const id = asString(item)
        if (!id || id.length > 128 || seen.has(id)) continue
        seen.add(id)
        order.push(id)
        if (order.length >= 128) break
      }
      return order
    }

    /** Narrow, secret-free auto-login diagnostics projection (console-settings). */
    function normalizeAutoLoginRuntime(raw) {
      const source = asRecord(raw)
      const boolOrUndefined = value => (value === true ? true : value === false ? false : undefined)
      return {
        strategyVersion: asNumber(source.strategyVersion),
        autoLoginStrategyVersion: asNumber(source.autoLoginStrategyVersion),
        identifierSource: asString(source.identifierSource) || '',
        keyConfigured: boolOrUndefined(source.keyConfigured),
        keySource: asString(source.keySource) || '',
        keyFingerprintPrefix: asString(source.keyFingerprintPrefix) || '',
        suppressed: boolOrUndefined(source.suppressed),
        suppressionReason: asString(source.suppressionReason) || '',
        suppressionIgnored: boolOrUndefined(source.suppressionIgnored),
        lastOutcome: asString(source.lastOutcome) || '',
        lastCode: asString(source.lastCode) || '',
        lastAttemptAt: asNumber(source.lastAttemptAt),
        lastSuppressionWritten: boolOrUndefined(source.lastSuppressionWritten),
        identifierHashPrefix: asString(source.identifierHashPrefix) || '',
      }
    }

    /** Narrow projection of the read-only console-settings command (no credentials). */
    function normalizeConsoleSettings(raw) {
      const source = asRecord(raw)
      const account = asRecord(source.account)
      const runtime = asRecord(source.runtime)
      const boolOrUndefined = value => (value === true ? true : value === false ? false : undefined)
      const intervalHours = asNumber(source.intervalHours)
      const requestTimeoutMs = asNumber(account.requestTimeoutMs)
      return {
        sidebarEntry: source.sidebarEntry !== false,
        catalogEnabled: source.catalogEnabled !== false,
        showModelDiscount: source.showModelDiscount !== false,
        showComposerAccount: source.showComposerAccount !== false,
        catalogUrl: asString(source.catalogUrl) || '',
        provider: asString(source.provider) || '',
        intervalHours: intervalHours === undefined ? undefined : intervalHours,
        syncOnSessionCreated: boolOrUndefined(source.syncOnSessionCreated),
        apiBase: asString(source.apiBase) || '',
        modelVisibility: normalizeModelVisibility(source.modelVisibility),
        modelOrder: normalizeModelOrder(source.modelOrder),
        account: {
          scopes: asArray(account.scopes).filter(value => typeof value === 'string' && value.trim().length > 0),
          autoRefresh: boolOrUndefined(account.autoRefresh),
          requestTimeoutMs: requestTimeoutMs === undefined ? undefined : requestTimeoutMs,
          deviceName: asString(account.deviceName) || '',
        },
        runtime: {
          pluginVersion: asString(runtime.pluginVersion) || '',
          enginesDsh: asString(runtime.enginesDsh) || '',
          configEditorAvailable: boolOrUndefined(runtime.configEditorAvailable),
          lastSyncError: asString(runtime.lastSyncError) || null,
          autoLogin: normalizeAutoLoginRuntime(runtime.autoLogin),
        },
      }
    }

    function consoleStatusInfo(t, status, loading) {
      let phase
      if (status && asString(status.phase)) phase = asString(status.phase)
      else if (loading) phase = 'loading'
      else if (status) phase = 'signedOut'
      else phase = 'error'
      const entry = CONSOLE_STATUS_KEYS[phase] || CONSOLE_STATUS_KEYS.signedOut
      return { phase, label: t(entry[0]), tone: entry[1] }
    }

    function consoleSlotState(t, consoleState) {
      const state = asRecord(consoleState)
      if (!state.slotAvailable) return { label: t('aboutSlotUnsupported'), tone: 'pending', code: 'unsupported' }
      if (state.registered) return { label: t('aboutSlotRegistered'), tone: 'ok', code: 'registered' }
      return { label: t('aboutSlotUnregistered'), tone: 'muted', code: 'unregistered' }
    }

    function consoleModelCounts(catalog) {
      const counts = { video: 0, image: 0 }
      for (const item of asArray(catalog && catalog.tabs)) {
        const tab = asRecord(item)
        const id = asString(tab.id)
        if (id === 'video' || id === 'image') counts[id] = asArray(tab.models).length
      }
      return counts
    }

    /** Read-only capability projection for the Models tab (no prices, no toggles). */
    function studioCapabilitySummary(t, model) {
      const caps = model && model.caps ? model.caps : {}
      const parts = []
      if (Array.isArray(caps.resolution) && caps.resolution.length > 0) {
        parts.push(t('studioResolutionLabel') + ': ' + caps.resolution.join(' / '))
      }
      if (caps.duration) {
        parts.push(t('studioDurationLabel') + ': ' + caps.duration.min + '\u2013' + caps.duration.max + ' s')
      }
      if (caps.ratio && caps.ratio.options.length > 0) {
        parts.push(t('studioRatioLabel') + ': ' + caps.ratio.options.join(' / '))
      }
      if (caps.size && caps.size.options.length > 0) {
        parts.push(t('studioImageSizeLabel') + ': ' + caps.size.options.join(' / '))
      }
      if (caps.multiple) {
        parts.push(t('studioImageCountLabel') + ': ' + caps.multiple.min + '\u2013' + caps.multiple.max)
      }
      if (caps.media && caps.media.types.length > 0) {
        parts.push(t('studioMediaLabel') + ': ' + caps.media.types.map(value => studioMediaTypeLabel(t, value)).join(' / '))
      }
      const flags = []
      if (caps.draft) flags.push(t('modelsCapDraft'))
      if (caps.cancel) flags.push(t('modelsCapCancel'))
      if (caps.final) flags.push(t('modelsCapFinal'))
      if (caps.negative) flags.push(t('modelsCapNegative'))
      if (caps.seed) flags.push(t('modelsCapSeed'))
      if (caps.watermark) flags.push(t('modelsCapWatermark'))
      return { parts, flags }
    }

    /** Copy plain text through the browser clipboard API; never logs or persists it. */
    async function consoleCopyText(text) {
      try {
        if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.writeText === 'function') {
          await win.navigator.clipboard.writeText(String(text))
          return true
        }
      } catch {
        // Clipboard access is best-effort.
      }
      return false
    }

    function consoleRuntimeView(t, consoleState) {
      const runtime = asRecord(consoleState && consoleState.settings && consoleState.settings.runtime)
      return {
        version: asString(runtime.pluginVersion) || PLUGIN_VERSION,
        engines: asString(runtime.enginesDsh) || ENGINES_DSH,
        configEditor:
          runtime.configEditorAvailable === true
            ? t('aboutRuntimeAvailable')
            : runtime.configEditorAvailable === false
              ? t('aboutRuntimeUnavailable')
              : '\u2014',
        lastSyncError: asString(runtime.lastSyncError) || '\u2014',
      }
    }

    function buildConsoleDiagnostics(t, info) {
      const controller = info.controller
      const status = info.status
      const catalog = info.catalog
      const consoleState = info.consoleState || CONSOLE_FALLBACK_STATE
      const model = controller && controller.model ? controller.model : {}
      const phase = status ? asString(status.phase) || 'signedOut' : model.loading ? 'loading' : 'error'
      const username = status && status.user ? asString(status.user.username) || '' : ''
      const role = status && (status.phase === 'signedIn' || asString(status.roleKind)) ? roleLabel(t, status) : '\u2014'
      const scopes = status ? asArray(status.scopes) : []
      const scopeText = scopes.length > 0 ? scopes.join(', ') : '\u2014'
      const slot = consoleSlotState(t, consoleState)
      const sidebarText = consoleState.settings
        ? consoleState.settings.sidebarEntry === false
          ? t('aboutSidebarEntryOff')
          : t('aboutSidebarEntryOn')
        : '\u2014'
      let configText = t('aboutConfigOk')
      if (consoleState.loading && !consoleState.settings) configText = t('aboutConfigLoading')
      else if (consoleState.error) {
        configText = studioFormat(t, 'aboutConfigError', { code: asString(consoleState.error.code) || 'error' })
      }
      let modelsText = '\u2014'
      if (catalog && catalog.loading) modelsText = t('aboutModelsLoading')
      else if (catalog && catalog.error) modelsText = t('aboutModelsError')
      else if (catalog) {
        const readiness = studioReadiness(t, status)
        const counts = consoleModelCounts(catalog)
        modelsText = studioFormat(t, 'aboutModelsCount', counts)
        if (!readiness.allowed) modelsText = modelsText + ' \u00b7 ' + readiness.value
      }
      const runtime = consoleRuntimeView(t, consoleState)
      return [
        t('versionLabel') + ': ' + runtime.version,
        t('aboutPackage') + ': ' + PACKAGE_NAME,
        t('aboutHost') + ': ' + t('aboutHostValue'),
        t('aboutCompat') + ': ' + runtime.engines + ' (' + VERIFIED_DSH + ')',
        t('aboutRuntimeConfigEditor') + ': ' + runtime.configEditor,
        t('aboutRuntimeLastSync') + ': ' + runtime.lastSyncError,
        t('aboutSidebarEntry') + ': ' + sidebarText,
        t('aboutSlotStatus') + ': ' + slot.label,
        t('aboutConfig') + ': ' + configText,
        t('aboutAccountPhase') + ': ' + phase,
        t('aboutAccountUser') + ': ' + (username || '\u2014'),
        t('aboutAccountRole') + ': ' + role,
        t('aboutAccountScopes') + ': ' + scopeText,
        t('aboutModels') + ': ' + modelsText,
        t('aboutOpenedAt') + ': ' + (asString(model.openedAt) || '—'),
        t('aboutLastRefresh') + ': ' + (asString(model.lastRefreshAt) || '—'),
        t('aboutDiagAutoLogin') + ': ' + autoLoginDiagnosticText(controller, consoleState),
      ].join('\n')
    }

    function useConsoleStore(store) {
      const read = () => {
        if (store && typeof store.getState === 'function') {
          try {
            return store.getState()
          } catch {
            return CONSOLE_FALLBACK_STATE
          }
        }
        return CONSOLE_FALLBACK_STATE
      }
      const [state, setState] = useState(read)
      useEffect(() => {
        if (!store || typeof store.subscribe !== 'function') return undefined
        setState(read())
        return store.subscribe(() => setState(read()))
      }, [store])
      return state
    }

    /**
     * Dynamic slot owner: reads console-settings, registers/unregisters the
     * sidebar entry + main page pair, and persists sidebarEntry through the Host.
     */
    function createConsoleController(ctx, bound) {
      let state = { ...CONSOLE_FALLBACK_STATE, loading: true }
      const listeners = new Set()
      let disposed = false
      let disposeSlots = null
      let slotInjectDisposeSidebar = null
      let slotInjectDisposeMain = null
      let sidebarSlotActive = false
      let mainSlotActive = false
      let layoutService = null
      let started = false

      function getState() {
        return state
      }

      function notify() {
        if (disposed) return
        for (const listener of Array.from(listeners)) {
          try {
            listener()
          } catch {
            // A subscriber failure must not break slot management.
          }
        }
      }

      function update(patch) {
        state = { ...state, ...(patch || {}) }
        notify()
      }

      function subscribe(listener) {
        if (typeof listener !== 'function') return () => {}
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      }

      function resolveLayout() {
        if (layoutService) return layoutService
        try {
          if (ctx && ctx.layout) return ctx.layout
        } catch {
          // Accessing an uninjected service may throw; layout is optional.
        }
        return undefined
      }

      function leaveConsole() {
        const layout = resolveLayout()
        if (layout && typeof layout.selectPanel === 'function') {
          try {
            layout.selectPanel('conversation')
          } catch {
            // Leaving the panel is best-effort; slot removal still proceeds.
          }
        }
      }

      function flushSlots() {
        if (typeof disposeSlots !== 'function') return
        const dispose = disposeSlots
        disposeSlots = null
        try {
          dispose()
        } catch {
          // Unregistering a collapsed slot is idempotent.
        }
      }

      function entryEnabled() {
        return state.settings ? state.settings.sidebarEntry !== false : true
      }

      function syncSlots() {
        const available = sidebarSlotActive && mainSlotActive
        if (state.slotAvailable !== available) update({ slotAvailable: available })
        if (available && entryEnabled()) installSlots()
        else releaseSlots()
      }

      function installSlots() {
        if (disposed || !sidebarSlotActive || !mainSlotActive || !entryEnabled() || disposeSlots) return
        const disposers = []
        try {
          const disposeMain = ctx.slots.register(
            {
              name: 'main',
              key: 'cxts-hub',
              locale: NS,
              inject: () => ({ t: bound, console: controller }),
            },
            props =>
              h(
                HubErrorBoundary,
                { t: pickT(props, bound), surface: 'main' },
                h(ConsolePage, props),
              ),
          )
          if (typeof disposeMain === 'function') disposers.push(disposeMain)
          const disposeSidebar = ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: 'cxts-hub',
              order: 3,
              label: () => bound('hubTitle'),
              locale: NS,
              inject: () => ({ t: bound }),
            },
            ConsoleSidebarIcon,
          )
          if (typeof disposeSidebar === 'function') disposers.push(disposeSidebar)
          disposeSlots = () => {
            for (const dispose of disposers.splice(0).reverse()) {
              try {
                dispose()
              } catch {
                // Best-effort unregister.
              }
            }
          }
          update({ registered: true, registrationError: null })
        } catch {
          for (const dispose of disposers.splice(0).reverse()) {
            try {
              dispose()
            } catch {
              // Best-effort rollback.
            }
          }
          update({ registered: false, registrationError: { code: 'console_registration_failed' } })
        }
      }

      function releaseSlots() {
        const wasRegistered = state.registered
        flushSlots()
        if (wasRegistered || state.registered) update({ registered: false })
      }

      async function loadSettings() {
        update({ loading: true, error: null })
        const result = await hostCommand('console-settings', {})
        if (disposed) return result
        if (!result.ok) {
          const fallback = state.settings || normalizeConsoleSettings({})
          update({ settings: fallback, loading: false, error: result })
          if (entryEnabled()) installSlots()
          else releaseSlots()
          return result
        }
        const settings = normalizeConsoleSettings(readConsoleSettingsPayload(result.data))
        update({ settings, loading: false, error: null })
        if (settings.sidebarEntry === false) releaseSlots()
        else installSlots()
        return result
      }

      async function saveSidebarEntry(next, options) {
        if (state.saving) return { ok: false, error: { code: 'busy' } }
        const wanted = next === true
        const leavePanel = !options || options.leavePanel !== false
        update({ saving: true, savingKey: 'sidebarEntry', saveError: null })
        const result = await hostCommand('console-save-settings', { sidebarEntry: wanted })
        if (disposed) return result
        if (!result.ok) {
          update({ saving: false, savingKey: null, saveError: result })
          return { ok: false, error: result }
        }
        const raw = asRecord(readConsoleSettingsPayload(result.data))
        const merged = {
          ...(state.settings || normalizeConsoleSettings({})),
          ...raw,
          sidebarEntry: raw.sidebarEntry === true || raw.sidebarEntry === false ? raw.sidebarEntry : wanted,
          account: {
            ...((state.settings && state.settings.account) || {}),
            ...asRecord(raw.account),
          },
        }
        const settings = normalizeConsoleSettings(merged)
        update({ settings, saving: false, savingKey: null, saveError: null })
        if (settings.sidebarEntry !== false) {
          installSlots()
        } else {
          if (leavePanel) leaveConsole()
          releaseSlots()
        }
        return { ok: true, settings }
      }

      async function saveModelVisibility(modelId, enabled) {
        const id = asString(modelId)
        if (!id || id.length > 200) return { ok: false, error: { code: 'invalid_request' } }
        if (state.saving) return { ok: false, error: { code: 'busy' } }
        update({ saving: true, savingKey: 'modelVisibility:' + id, saveError: null })
        const result = await hostCommand('console-save-settings', { modelVisibility: { [id]: enabled === true } })
        if (disposed) return result
        if (!result.ok) {
          update({ saving: false, savingKey: null, saveError: result })
          return { ok: false, error: result }
        }
        const raw = asRecord(readConsoleSettingsPayload(result.data))
        const currentVisibility = state.settings ? state.settings.modelVisibility || {} : {}
        let nextVisibility
        if (raw.modelVisibility !== undefined) {
          nextVisibility = { ...currentVisibility, ...normalizeModelVisibility(raw.modelVisibility) }
          if (!Object.prototype.hasOwnProperty.call(nextVisibility, id)) nextVisibility[id] = enabled === true
        } else {
          nextVisibility = { ...currentVisibility, [id]: enabled === true }
        }
        const merged = {
          ...(state.settings || normalizeConsoleSettings({})),
          ...raw,
          modelVisibility: nextVisibility,
          account: {
            ...((state.settings && state.settings.account) || {}),
            ...asRecord(raw.account),
          },
        }
        const settings = normalizeConsoleSettings(merged)
        update({ settings, saving: false, savingKey: null, saveError: null })
        return { ok: true, settings }
      }

      /** Save one boolean console setting (catalogEnabled / showModelDiscount / showComposerAccount). */
      async function saveSetting(key, enabled) {
        const allowed = ['catalogEnabled', 'showModelDiscount', 'showComposerAccount']
        if (!allowed.includes(key)) return { ok: false, error: { code: 'invalid_request' } }
        if (state.pendingKeys && state.pendingKeys[key]) return { ok: false, error: { code: 'busy' } }
        const wanted = enabled === true
        update({ saving: true, savingKey: key, pendingKeys: { ...(state.pendingKeys || {}), [key]: true }, saveError: null })
        const result = await hostCommand('console-save-settings', { [key]: wanted })
        if (disposed) return result
        const remaining = { ...(state.pendingKeys || {}) }
        delete remaining[key]
        if (!result.ok) {
          update({ saving: Object.keys(remaining).length > 0, savingKey: Object.keys(remaining)[0] || null, pendingKeys: remaining, saveError: result })
          return { ok: false, error: result }
        }
        const raw = asRecord(readConsoleSettingsPayload(result.data))
        const currentSettings = state.settings || normalizeConsoleSettings({})
        const merged = {
          ...currentSettings,
          ...raw,
          [key]: raw[key] === true || raw[key] === false ? raw[key] : wanted,
          account: {
            ...((state.settings && state.settings.account) || {}),
            ...asRecord(raw.account),
          },
        }
        // 并发保存不同开关时，保留其它仍在保存中的开关的乐观值，避免较早响应覆盖较新状态。
        for (const pendingKey of Object.keys(remaining)) {
          if (Object.prototype.hasOwnProperty.call(currentSettings, pendingKey)) merged[pendingKey] = currentSettings[pendingKey]
        }
        const settings = normalizeConsoleSettings(merged)
        update({ settings, saving: Object.keys(remaining).length > 0, savingKey: Object.keys(remaining)[0] || null, pendingKeys: remaining, saveError: null })
        return { ok: true, settings }
      }

      /** Persist the chat-model display order (empty array restores catalog order). */
      async function saveModelOrder(order) {
        if (state.saving) return { ok: false, error: { code: 'busy' } }
        const nextOrder = normalizeModelOrder(order)
        update({ saving: true, savingKey: 'modelOrder', saveError: null })
        const result = await hostCommand('console-save-settings', { modelOrder: nextOrder })
        if (disposed) return result
        if (!result.ok) {
          update({ saving: false, savingKey: null, saveError: result })
          return { ok: false, error: result }
        }
        const raw = asRecord(readConsoleSettingsPayload(result.data))
        const merged = {
          ...(state.settings || normalizeConsoleSettings({})),
          ...raw,
          modelOrder: Array.isArray(raw.modelOrder) ? normalizeModelOrder(raw.modelOrder) : nextOrder,
          account: {
            ...((state.settings && state.settings.account) || {}),
            ...asRecord(raw.account),
          },
        }
        const settings = normalizeConsoleSettings(merged)
        update({ settings, saving: false, savingKey: null, saveError: null })
        return { ok: true, settings }
      }

      /** Open the full console at a specific tab (used by the composer popover). */
      function openConsoleTab(tab) {
        const id = CONSOLE_TAB_IDS.includes(tab) ? tab : 'overview'
        try {
          writeConsoleTab(id)
        } catch {
          // Persisting the tab is best-effort.
        }
        try {
          if (win && typeof win.dispatchEvent === 'function') {
            const EventCtor = typeof win.Event === 'function' ? win.Event : typeof Event === 'function' ? Event : undefined
            if (EventCtor) win.dispatchEvent(new EventCtor('cxts-hub-console-tab'))
          }
        } catch {
          // Cross-window event dispatch is best-effort.
        }
        const layout = resolveLayout()
        if (layout && typeof layout.selectPanel === 'function') {
          try {
            layout.selectPanel('cxts-hub')
          } catch {
            // Navigation is best-effort.
          }
        }
      }

      function start() {
        if (started) return
        started = true
        disposed = false
        if (ctx && typeof ctx.inject === 'function') {
          try {
            ctx.inject(['layout'], sub => {
              if (!disposed) layoutService = sub && sub.layout ? sub.layout : null
            })
          } catch {
            // Layout is optional; leaving the panel falls back to a no-op.
          }
        }
        try {
          slotInjectDisposeSidebar = ctx.slots.inject('sidebar.panellist', () => {
            sidebarSlotActive = true
            syncSlots()
            return () => {
              sidebarSlotActive = false
              syncSlots()
            }
          })
          slotInjectDisposeMain = ctx.slots.inject('main', () => {
            mainSlotActive = true
            syncSlots()
            return () => {
              mainSlotActive = false
              syncSlots()
            }
          })
        } catch {
          update({ slotAvailable: false, registrationError: { code: 'sidebar_slot_unavailable' } })
        }
        void loadSettings()
      }

      function stop() {
        disposed = true
        listeners.clear()
        const disposers = [slotInjectDisposeSidebar, slotInjectDisposeMain]
        slotInjectDisposeSidebar = null
        slotInjectDisposeMain = null
        for (const dispose of disposers) {
          if (typeof dispose !== 'function') continue
          try {
            dispose()
          } catch {
            // Best-effort cleanup.
          }
        }
        sidebarSlotActive = false
        mainSlotActive = false
        flushSlots()
        if (state.registered || state.slotAvailable) {
          state = { ...state, registered: false, slotAvailable: false }
        }
        layoutService = null
        started = false
      }

      const controller = {
        getState,
        subscribe,
        reload: loadSettings,
        saveSidebarEntry,
        saveModelVisibility,
        saveModelOrder,
        saveSetting,
        openConsoleTab,
      }

      return { controller, start, stop }
    }

    /**
     * Resolve the active host color scheme through the slot's optional
     * `useTheme` hook. Missing/older hosts fall back to light; never throws.
     */
    function useConsoleColorScheme(useTheme) {
      if (typeof useTheme !== 'function') return 'light'
      try {
        const scheme = useTheme(snapshot =>
          snapshot && snapshot.active && snapshot.active.colorScheme === 'dark' ? 'dark' : 'light',
        )
        return scheme === 'dark' ? 'dark' : 'light'
      } catch {
        return 'light'
      }
    }

    /**
     * Official CxTS platform symbol (web/src/assets/images/cxts-symbol.svg and
     * cxts-symbol-dark.svg), shared by the sidebar icon, console header,
     * appearance swatch and About brand block. Inline SVG with the official
     * 2:1 aspect ratio (viewBox 50 50 600 300), light/dark variants selected
     * from the host color scheme.
     */
    function HubMark(props) {
      const source = props || {}
      const size = typeof source.size === 'number' && source.size > 0 ? source.size : 24
      const active = source.active === true
      const dark = source.colorScheme === 'dark'
      const width = typeof source.width === 'number' && source.width > 0 ? source.width : size
      const height = source.square === true ? size : Math.max(1, Math.round(width / 2))
      const copperId = 'cxtsHubCopperSymbol'
      return h(
        'svg',
        {
          xmlns: 'http://www.w3.org/2000/svg',
          viewBox: HUB_SYMBOL_VIEWBOX,
          width,
          height,
          preserveAspectRatio: 'xMidYMid meet',
          'aria-hidden': 'true',
          focusable: 'false',
          className: 'cxts-hub-console-mark-svg' + (dark ? ' cxts-hub-console-mark-svg--dark' : ' cxts-hub-console-mark-svg--light'),
          'data-symbol-variant': dark ? 'dark' : 'light',
          style: { display: 'block', opacity: active ? 1 : 0.72 },
        },
        dark
          ? h(
              'defs',
              { key: 'defs' },
              h(
                'linearGradient',
                { id: copperId, x1: '0', y1: '1', x2: '1', y2: '0' },
                h('stop', { offset: '0', stopColor: '#FFD9A7' }),
                h('stop', { offset: '0.24', stopColor: '#FFAA62' }),
                h('stop', { offset: '0.54', stopColor: '#C34F20' }),
                h('stop', { offset: '0.79', stopColor: '#FF8A4B' }),
                h('stop', { offset: '1', stopColor: '#FFE2AE' }),
              ),
            )
          : null,
        h(
          'g',
          { key: 'mark', transform: 'translate(50 50)' },
          h('path', {
            d: 'M 365 0 L 311 83 L 178 83 C 126 83 88 113 88 151 C 88 189 126 220 178 220 L 304 220 L 252 300 L 155 300 C 66 300 0 235 0 151 C 0 65 69 0 155 0 Z',
            fill: dark ? '#FFFFFF' : '#1F2329',
          }),
          h('path', {
            d: 'M 283 300 L 468 24 Q 484 0 511 0 L 600 0 L 421 276 Q 406 300 377 300 Z',
            fill: dark ? 'url(#' + copperId + ')' : '#FF8A4B',
          }),
          h('circle', { cx: 496, cy: 265, r: 26, fill: '#FF8A4B' }),
          h('circle', { cx: 568, cy: 265, r: 26, fill: '#7D8CA3' }),
        ),
      )
    }

    function ConsoleSidebarIcon(props) {
      const rawSize = props && props.size
      const size = typeof rawSize === 'number' && rawSize > 0 ? rawSize : 20
      const colorScheme = useConsoleColorScheme(props && props.useTheme)
      return HubMark({ size, square: true, active: props && props.active === true, colorScheme })
    }

    /* ------------------------------------------------------------------ */
    /* DSH composer integrations: model discount badge + account balances  */
    /* ------------------------------------------------------------------ */

    const MODEL_DISCOUNT_TTL_MS = 5 * 60 * 1000
    let modelDiscountCache = { map: {}, fetchedAt: 0, promise: null }

    /**
     * Read the public chat-model discount strings (`pricing.discount`) from the
     * Host's guest-readable `console-models` projection. Display data only: the
     * server owns the amount strings and this map keeps them byte-identical.
     */
    function loadModelDiscounts() {
      const now = Date.now()
      if (now - modelDiscountCache.fetchedAt < MODEL_DISCOUNT_TTL_MS) return Promise.resolve(modelDiscountCache.map)
      if (modelDiscountCache.promise) return modelDiscountCache.promise
      const promise = hostCommand('console-models', {})
        .then(result => {
          if (result.ok) {
            const map = {}
            for (const item of asArray(asRecord(result.data).chat_models)) {
              const model = asRecord(item)
              const pricing = asRecord(model.pricing)
              const id = asString(model.id)
              const discount = asString(pricing.discount)
              if (id && discount && pricing.configured !== false) map[id] = discount
            }
            modelDiscountCache = { map, fetchedAt: Date.now(), promise: null }
          } else {
            modelDiscountCache = { ...modelDiscountCache, fetchedAt: Date.now(), promise: null }
          }
          return modelDiscountCache.map
        })
        .catch(() => {
          modelDiscountCache = { ...modelDiscountCache, fetchedAt: Date.now(), promise: null }
          return modelDiscountCache.map
        })
      modelDiscountCache = { ...modelDiscountCache, promise }
      return promise
    }

    function useModelDiscounts() {
      const [map, setMap] = useState(() => modelDiscountCache.map)
      useEffect(() => {
        let alive = true
        void loadModelDiscounts().then(next => {
          if (alive) setMap(next)
        })
        return () => {
          alive = false
        }
      }, [])
      return map
    }

    function modelBadgeText(text, activeLocale) {
      if (typeof text === 'string') return text
      const source = asRecord(text)
      const locale = asString(activeLocale) || 'zh'
      for (const key of [locale, locale.split('-')[0], 'zh', 'en']) {
        const value = asString(source[key])
        if (value) return value
      }
      return ''
    }

    /**
     * Single-occupant `conversation.input.model.label` contribution.
     *
     * DSH 0.2.2+ hands every provider's catalog `model.badge` to whichever
     * contribution holds this slot, so Go rows keep their published multiplier
     * even while this plugin renders the picker. For CxTS rows we add the
     * platform discount (from the guest-readable public models projection) on
     * the right; turning `showModelDiscount` off restores the plain catalog
     * label (including any provider-published badge).
     */
    function HubModelLabel(props) {
      const t = pickT(props, key => key)
      const state = useConsoleStore(props.console)
      const settings = state.settings || {}
      const providerId = asString(props.provider && props.provider.id)
      const model = asRecord(props.model)
      const modelId = asString(model.id)
      const modelName = asString(model.name) || modelId
      const placement = asString(props.placement) || 'option'
      const showDiscount = settings.showModelDiscount !== false
      const discounts = useModelDiscounts()
      const cxtsProvider = asString(settings.provider) || DEFAULT_PROVIDER
      const isCxts = providerId === 'cxts' || (cxtsProvider && providerId === cxtsProvider)
      const discount = isCxts && showDiscount && modelId ? asString(discounts[modelId]) : undefined
      const activeLocale = props.locale && typeof props.locale.getLocale === 'function'
        ? asString(asRecord(props.locale.getLocale()).active)
        : 'zh'
      const catalogBadge = asRecord(model.badge)
      const catalogText = modelBadgeText(catalogBadge.text, activeLocale)
      const badgeTone = ['neutral', 'info', 'success', 'warning'].includes(asString(catalogBadge.tone))
        ? asString(catalogBadge.tone)
        : 'neutral'
      const discountText = discount ? studioFormat(t, 'modelDiscountBadge', { discount }) : ''
      // The provider-published catalog badge wins when present; our discount
      // badge is only added for CxTS rows that do not already carry one.
      const rightBadge = catalogText
        ? { text: catalogText, tone: badgeTone, kind: 'catalog' }
        : discountText
          ? { text: discountText, tone: 'neutral', kind: 'discount' }
          : undefined
      const badgeNode = rightBadge
        ? h(
            'span',
            {
              key: 'badge',
              className: 'cxts-hub-model-label-badge cxts-hub-model-label-badge--' + rightBadge.tone,
              'data-model-badge': rightBadge.kind,
            },
            rightBadge.text,
          )
        : null
      if (placement === 'trigger') {
        return h(
          'span',
          { className: 'cxts-hub-model-label cxts-hub-model-label--trigger' },
          badgeNode,
          h('span', { key: 'name', className: 'cxts-hub-model-label-name' }, modelName),
        )
      }
      if (placement === 'option') {
        return h(
          'span',
          { className: 'cxts-hub-model-label cxts-hub-model-label--option' },
          h('span', { key: 'name', className: 'cxts-hub-model-label-name' }, modelName),
          badgeNode,
        )
      }
      return h(
        'span',
        { className: 'cxts-hub-model-label cxts-hub-model-label--menu' },
        h('span', { key: 'name', className: 'cxts-hub-model-label-name' }, modelName),
        badgeNode,
      )
    }

    /** Read the live per-session model directory snapshot when the service is available. */
    function useModelDirectorySnapshot(directoryStore) {
      const read = () => {
        try {
          if (!directoryStore || typeof directoryStore.getSnapshot !== 'function') {
            return { current: null, groups: [] }
          }
          const snapshot = directoryStore.getSnapshot()
          return asRecord(snapshot)
        } catch {
          return { current: null, groups: [] }
        }
      }
      const [snapshot, setSnapshot] = useState(read)
      useEffect(() => {
        if (!directoryStore || typeof directoryStore.subscribe !== 'function') {
          setSnapshot(read())
          return undefined
        }
        let alive = true
        const update = () => {
          if (alive) setSnapshot(read())
        }
        update()
        const unsubscribe = directoryStore.subscribe(update)
        return () => {
          alive = false
          if (typeof unsubscribe === 'function') unsubscribe()
        }
      }, [directoryStore])
      return snapshot
    }

    function directoryModelName(snapshot, providerId, modelId) {
      const target = asString(modelId)
      if (!target) return ''
      const groups = asArray(asRecord(snapshot).groups).map(asRecord)
      const matches = group => {
        const groupProvider = asString(group.id)
        if (providerId && groupProvider && groupProvider !== providerId) return false
        return asArray(group.models).some(item => asString(asRecord(item).id) === target)
      }
      const ordered = groups.filter(matches)
      for (const group of ordered) {
        for (const item of asArray(group.models)) {
          const model = asRecord(item)
          if (asString(model.id) === target) return asString(model.name) || target
        }
      }
      return target
    }

    /** Display-only count formatting for popover stats (amounts keep server strings). */
    function formatStatCount(value) {
      const number = asNumber(value)
      if (number === undefined) return '\u2014'
      try {
        return Math.trunc(number).toLocaleString('en-US')
      } catch {
        return String(Math.trunc(number))
      }
    }

    /**
     * `conversation.input.right` list entry: compact account pill.
     *
     * Visible only while the selected conversation model belongs to the CxTS
     * provider (settings.provider, default 'cxts') and `showComposerAccount` is
     * on. The pill follows the OpenCode Go slot's visual language: status dot
     * (green when the live host data is reachable), recharge balance, optional
     * positive gift balance, separator dot, account name. Clicking opens a
     * portaled stats popover with platform balances + today's usage and a
     * 峰/闲 chip when the current model uses time-of-day pricing.
     */
    function ComposerAccountBadge(props) {
      if (props && props.directoryStore) return h(ComposerAccountBadgeDirectory, props)
      return h(ComposerAccountBadgeProjection, props)
    }

    function ComposerAccountBadgeDirectory(props) {
      const snapshot = useModelDirectorySnapshot(props.directoryStore)
      const current = asRecord(asRecord(snapshot).current)
      const selectedProvider = asString(current.provider) || ''
      const selectedModelId = asString(current.model) || ''
      return h(ComposerAccountBadgeView, {
        ...props,
        selectedProvider,
        selectedModelId,
        selectedModelName: directoryModelName(snapshot, selectedProvider, selectedModelId),
      })
    }

    function ComposerAccountBadgeProjection(props) {
      const useProjection = props && props.useProjection
      const projection = typeof useProjection === 'function' ? useProjection('modelSelection') : null
      const selection = asRecord(asRecord(asRecord(projection).next) || asRecord(asRecord(projection).lastUsed))
      const selectedProvider = asString(selection.provider) || ''
      const selectedModelId = asString(selection.model) || ''
      return h(ComposerAccountBadgeView, {
        ...props,
        selectedProvider,
        selectedModelId,
        selectedModelName: selectedModelId,
      })
    }

    function ComposerAccountBadgeView(props) {
      const t = pickT(props, key => key)
      const state = useConsoleStore(props.console)
      const settings = state.settings || {}
      const enabled = settings.showComposerAccount !== false
      const providerId = asString(settings.provider) || DEFAULT_PROVIDER
      const selectedProvider = asString(props.selectedProvider) || ''
      const modelId = asString(props.selectedModelId) || ''
      const modelName = asString(props.selectedModelName) || modelId
      const isCxts = selectedProvider !== '' && selectedProvider === providerId
      const [data, setData] = useState({
        status: null,
        statusError: false,
        overview: null,
        overviewError: false,
        pricing: null,
      })
      const [open, setOpen] = useState(false)
      const [position, setPosition] = useState(null)
      const [reloadTick, setReloadTick] = useState(0)
      const triggerRef = useRef(null)
      const panelRef = useRef(null)
      const Portal =
        props && typeof props.useDocumentPortal === 'function' ? props.useDocumentPortal() : null

      useEffect(() => {
        if (!enabled || !isCxts) {
          setOpen(false)
          return undefined
        }
        let alive = true
        let timer
        let inFlight = false
        async function loadNow() {
          const statusResult = await hostCommand('status', {})
          if (!alive) return
          if (!statusResult.ok) {
            setData({ status: null, statusError: true, overview: null, overviewError: false, pricing: null })
            return
          }
          const status = asRecord(statusResult.data)
          if (asString(status.phase) !== 'signedIn') {
            setData({ status, statusError: false, overview: null, overviewError: false, pricing: null })
            return
          }
          const overviewResult = await hostCommand('console-overview', { days: 1 })
          if (!alive) return
          let pricingResult = null
          try {
            pricingResult = await hostCommand('console-pricing', {})
          } catch {
            pricingResult = null
          }
          if (!alive) return
          setData({
            status,
            statusError: false,
            overview: overviewResult.ok ? asRecord(overviewResult.data) : null,
            overviewError: !overviewResult.ok,
            pricing: pricingResult && pricingResult.ok ? asRecord(pricingResult.data) : null,
          })
        }
        // 对齐 OpenCode Go 额度胶囊：仅在前台可见时读取；后台隐藏暂停，恢复可见/聚焦/账号变化/手动刷新立即读取；
        // 同一时间最多一个请求，避免慢请求叠加或旧响应覆盖。
        async function load() {
          if (inFlight) return
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          inFlight = true
          try {
            await loadNow()
          } finally {
            inFlight = false
          }
        }
        void load()
        const onRefresh = () => {
          void load()
        }
        if (win && typeof win.addEventListener === 'function') {
          win.addEventListener('cxts-hub-account-changed', onRefresh)
          win.addEventListener('focus', onRefresh)
          win.addEventListener('visibilitychange', onRefresh)
        }
        if (win && typeof win.setInterval === 'function') timer = win.setInterval(() => void load(), 60_000)
        return () => {
          alive = false
          if (win && typeof win.removeEventListener === 'function') {
            win.removeEventListener('cxts-hub-account-changed', onRefresh)
            win.removeEventListener('focus', onRefresh)
            win.removeEventListener('visibilitychange', onRefresh)
          }
          if (timer !== undefined && win && typeof win.clearInterval === 'function') win.clearInterval(timer)
        }
      }, [enabled, isCxts, reloadTick])

      useEffect(() => {
        if (!open) return undefined
        const targetInside = (root, event) => {
          const target = event && event.target
          return Boolean(root && target && typeof root.contains === 'function' && root.contains(target))
        }
        const onPointerDown = event => {
          if (targetInside(triggerRef.current, event) || targetInside(panelRef.current, event)) return
          setOpen(false)
        }
        const onKeyDown = event => {
          if (event && event.key === 'Escape') setOpen(false)
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('mousedown', onPointerDown, true)
        }
        if (win && typeof win.addEventListener === 'function') win.addEventListener('keydown', onKeyDown)
        return () => {
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('mousedown', onPointerDown, true)
          }
          if (win && typeof win.removeEventListener === 'function') win.removeEventListener('keydown', onKeyDown)
        }
      }, [open])

      if (!enabled || !isCxts) return null
      if (!data.status && !data.statusError) return null
      const status = asRecord(data.status)
      if (!data.statusError && asString(status.phase) !== 'signedIn') return null

      const statusUser = asRecord(status.user)
      const overview = asRecord(data.overview)
      const overviewUser = asRecord(overview.user)
      const balance = asRecord(overview.balance)
      const today = asRecord(overview.today)
      const accountName =
        asString(statusUser.username) ||
        asString(statusUser.email) ||
        asString(overviewUser.username) ||
        ''
      const recharge = asNumber(balance.quota_cny)
      const gift = asNumber(balance.gift_quota_cny)
      const loadError = Boolean(data.statusError || data.overviewError)
      const connected = Boolean(data.overview) && !loadError
      const pricingModels = asRecord(asRecord(data.pricing).models)
      const tierInfo = asRecord(pricingModels[modelId])
      const tier = asString(tierInfo.tier)
      const tierLabel = tier === 'peak' ? t('timeTierPeakShort') : tier === 'off_peak' ? t('timeTierOffPeakShort') : ''
      const tierTitle = tier === 'peak' ? t('timeTierPeakHint') : tier === 'off_peak' ? t('timeTierOffPeakHint') : ''
      const dotClass = loadError
        ? 'cxts-hub-account-dot cxts-hub-account-dot--warn'
        : connected
          ? 'cxts-hub-account-dot'
          : 'cxts-hub-account-dot cxts-hub-account-dot--loading'

      const pillParts = [
        h('span', { key: 'dot', className: dotClass, 'aria-hidden': 'true' }),
      ]
      if (recharge !== undefined) {
        pillParts.push(
          h(
            'span',
            { key: 'recharge', className: 'cxts-hub-account-pill-balance' },
            t('composerBalanceRecharge') + ' ' + consoleFormatUsageCardCny(recharge),
          ),
        )
      }
      if (gift !== undefined && gift > 0) {
        pillParts.push(
          h(
            'span',
            { key: 'gift', className: 'cxts-hub-account-pill-balance' },
            t('composerBalanceGift') + ' ' + consoleFormatUsageCardCny(gift),
          ),
        )
      }
      pillParts.push(h('span', { key: 'sep', className: 'cxts-hub-account-sep', 'aria-hidden': 'true' }))
      pillParts.push(
        h(
          'span',
          { key: 'name', className: 'cxts-hub-account-pill-name' },
          accountName || (loadError ? t('composerAccountUnavailable') : t('composerAccountFallback')),
        ),
      )

      function toggleOpen(event) {
        if (open) {
          setOpen(false)
          return
        }
        const rect =
          event && event.currentTarget && typeof event.currentTarget.getBoundingClientRect === 'function'
            ? event.currentTarget.getBoundingClientRect()
            : null
        if (rect && win) {
          const viewportWidth = asNumber(win.innerWidth) || 1024
          const viewportHeight = asNumber(win.innerHeight) || 768
          const width = 300
          const left = Math.max(8, Math.min(rect.left, Math.max(8, viewportWidth - width - 8)))
          const bottom = Math.max(8, viewportHeight - rect.top + 8)
          setPosition({ left, bottom })
        }
        setOpen(true)
        setReloadTick(value => value + 1)
      }

      const errorNotice = loadError
        ? h(
            'p',
            { className: 'cxts-hub-account-pop-error', role: 'alert' },
            data.statusError ? t('composerStatusError') : t('composerOverviewError'),
          )
        : null
      const modelRow = modelId
        ? h(
            'div',
            { className: 'cxts-hub-account-pop-model' },
            h('span', { className: 'cxts-hub-account-pop-model-label' }, t('composerCurrentModel')),
            h('span', { className: 'cxts-hub-account-pop-model-name' }, modelName || modelId),
            tierLabel
              ? h(
                  'span',
                  {
                    className: 'cxts-hub-account-tier cxts-hub-account-tier--' + (tier === 'peak' ? 'peak' : 'off-peak'),
                    title: tierTitle,
                  },
                  tierLabel,
                )
              : null,
          )
        : null
      const stats = loadError
        ? null
        : h(
            'div',
            { className: 'cxts-hub-account-pop-stats' },
            h(
              'div',
              { className: 'cxts-hub-account-pop-cell' },
              h('span', { className: 'cxts-hub-account-pop-cell-label' }, t('overviewBalanceAvailable')),
              h('span', { className: 'cxts-hub-account-pop-cell-value' }, consoleFormatUsageCardCny(balance.available_cny)),
            ),
            h(
              'div',
              { className: 'cxts-hub-account-pop-cell' },
              h('span', { className: 'cxts-hub-account-pop-cell-label' }, t('overviewKpiCost')),
              h('span', { className: 'cxts-hub-account-pop-cell-value' }, consoleAmount(today.amount_cny)),
            ),
            h(
              'div',
              { className: 'cxts-hub-account-pop-cell' },
              h('span', { className: 'cxts-hub-account-pop-cell-label' }, t('overviewKpiRequests')),
              h('span', { className: 'cxts-hub-account-pop-cell-value' }, formatStatCount(today.requests)),
            ),
            h(
              'div',
              { className: 'cxts-hub-account-pop-cell' },
              h('span', { className: 'cxts-hub-account-pop-cell-label' }, t('overviewKpiTokens')),
              h('span', { className: 'cxts-hub-account-pop-cell-value' }, formatStatCount(today.total_tokens)),
            ),
          )
      const popover = h(
        'div',
        {
          ref: panelRef,
          className: 'cxts-hub-account-popover',
          role: 'dialog',
          'aria-label': t('composerAccountPopoverTitle'),
          style: position
            ? { left: position.left + 'px', bottom: position.bottom + 'px' }
            : { left: '8px', bottom: '80px' },
          onClick: event => {
            if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
          },
        },
        h(
          'div',
          { className: 'cxts-hub-account-pop-head' },
          h('span', { className: dotClass, 'aria-hidden': 'true' }),
          h(
            'div',
            { className: 'cxts-hub-account-pop-id' },
            h(
              'span',
              { className: 'cxts-hub-account-pop-name' },
              accountName || t('composerAccountFallback'),
            ),
            h(
              'span',
              { className: 'cxts-hub-account-pop-state' },
              connected ? t('composerConnected') : loadError ? t('composerDisconnected') : t('composerConnecting'),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              name: 'composerAccountRefresh',
              className: 'cxts-hub-account-pop-icon',
              title: t('composerRefresh'),
              'aria-label': t('composerRefresh'),
              onClick: () => setReloadTick(value => value + 1),
            },
            '\u21bb',
          ),
        ),
        modelRow,
        errorNotice,
        stats,
        h(
          'div',
          { className: 'cxts-hub-account-pop-footer' },
          h(
            'button',
            {
              type: 'button',
              name: 'composerAccountUsage',
              className: 'cxts-hub-account-pop-usage',
              onClick: () => {
                setOpen(false)
                try {
                  if (props.console && typeof props.console.openConsoleTab === 'function') {
                    props.console.openConsoleTab('usage')
                  }
                } catch {
                  // Navigation is best-effort.
                }
              },
            },
            t('composerOpenUsage') + ' \u2192',
          ),
        ),
      )

      return h(
        'span',
        { className: 'cxts-hub-composer-account-wrap' },
        h(
          'button',
          {
            ref: triggerRef,
            type: 'button',
            name: 'composerAccountBadge',
            className: 'cxts-hub-account-pill',
            'data-account-badge': 'true',
            'aria-haspopup': 'dialog',
            'aria-expanded': open ? 'true' : 'false',
            'aria-label': t('composerAccountPopoverTitle'),
            onClick: toggleOpen,
          },
          pillParts,
        ),
        open ? (Portal ? h(Portal, { onKeyDown: event => { if (event && event.key === 'Escape') setOpen(false) } }, popover) : popover) : null,
      )
    }

    /* ------------------------------------------------------------------ */
    /* Phase B console data helpers (overview / usage / models)           */
    /* ------------------------------------------------------------------ */

    /**
     * Read one Host console command for the signed-in session. A new
     * `payloadKey` (for example the selected usage range) or `reloadTick`
     * starts a fresh read; late responses from a stale request are ignored.
     * Only Host commands are called here (never a backend endpoint).
     */
    function useConsoleHostData(allowed, action, payload, payloadKey) {
      const [state, setState] = useState({ data: null, loading: false, error: null, reloadTick: 0 })
      const aliveRef = useRef(true)
      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])
      const reloadTick = state.reloadTick
      useEffect(() => {
        if (!allowed) {
          setState(current => {
            if (current.data === null && current.loading === false && current.error === null) return current
            return { ...current, data: null, loading: false, error: null }
          })
          return undefined
        }
        let cancelled = false
        setState(current => ({ ...current, data: null, loading: true, error: null }))
        void (async () => {
          const result = await hostCommand(action, payload || {})
          if (cancelled || !aliveRef.current) return
          if (result.ok) {
            setState(current => ({ ...current, data: result.data, loading: false, error: null }))
          } else {
            setState(current => ({ ...current, data: null, loading: false, error: result }))
          }
        })()
        return () => {
          cancelled = true
        }
      }, [allowed, action, payloadKey, reloadTick])
      function reload() {
        setState(current => ({ ...current, reloadTick: current.reloadTick + 1 }))
      }
      return { data: state.data, loading: state.loading, error: state.error, reload, allowed: allowed === true }
    }

    /** Render a server-provided scalar verbatim (no arithmetic, no guessing). */
    function consoleServerValue(value) {
      if (value === undefined || value === null || value === '') return '\u2014'
      if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '\u2014'
      if (typeof value === 'string') return value
      return '\u2014'
    }

    /** Display a server-provided CNY amount without rounding or recomputing it. */
    function consoleAmount(value) {
      if (value === undefined || value === null || value === '') return '\u2014'
      if (typeof value === 'number') return Number.isFinite(value) ? '\u00a5' + String(value) : '\u2014'
      if (typeof value === 'string') return value.startsWith('\u00a5') ? value : '\u00a5' + value
      return '\u2014'
    }

    /** CNY display matching the platform usage page (up to 6 decimals, min 2 when >= 0.01). */
    function consoleFormatCny(value) {
      if (value === undefined || value === null || value === '') return '\u2014'
      const amount = Number(value)
      if (!Number.isFinite(amount)) return '\u2014'
      let text
      if (amount === 0) {
        text = '0.00'
      } else {
        const absolute = Math.abs(amount)
        let trimmed = absolute.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
        if (trimmed === '0') trimmed = '0.00'
        const parts = trimmed.split('.')
        const integer = Number(parts[0]).toLocaleString('en-US')
        trimmed = parts.length > 1 ? integer + '.' + parts[1] : integer
        if (absolute >= 0.01) {
          const split = trimmed.split('.')
          const fraction = split[1] || ''
          if (fraction.length === 0) trimmed = split[0] + '.00'
          else if (fraction.length === 1) trimmed = split[0] + '.' + fraction + '0'
        }
        text = (amount < 0 ? '-' : '') + trimmed
      }
      return text.startsWith('-') ? '-\u00a5' + text.slice(1) : '\u00a5' + text
    }

    /** Top asset-card amount display (platform usage page): 0 -> 0.00; >=0.01 truncates to 2 decimals. */
    function consoleFormatUsageCardCny(value) {
      if (value === undefined || value === null || value === '') return '\u2014'
      const amount = Number(value)
      if (!Number.isFinite(amount)) return '\u2014'
      if (amount === 0) return '\u00a50.00'
      const absolute = Math.abs(amount)
      let text
      if (absolute >= 0.01) {
        const fixed = absolute.toFixed(6)
        const dot = fixed.indexOf('.')
        text = fixed.slice(0, dot + 3)
      } else {
        text = absolute.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
      }
      return (amount < 0 ? '-' : '') + '\u00a5' + text
    }

    /*
     * Usage model statistics units, synced with the platform usage page:
     * - per-second video models (MiniMax-H3 / wan3.0-video) -> "秒" + daily seconds area;
     * - per-image models (qwen-image-3.0 / qwen-image-3.0-pro) -> "张" + daily count area,
     *   converting relay's equivalent prompt tokens at 1 image ≈ 1,000 tokens;
     * - seedance video-token models (internal names + published doubao-seedance-* IDs)
     *   -> "Tokens" showing completion/output only, never fabricating input/cache.
     */
    const CONSOLE_SECONDS_MODEL_NAMES = ['MiniMax-H3', 'wan3.0-video']
    const CONSOLE_IMAGE_MODEL_NAMES = ['qwen-image-3.0', 'qwen-image-3.0-pro']
    const CONSOLE_VIDEO_OUTPUT_MODEL_NAMES = [
      'seedance2.0',
      'seedance2.5',
      'doubao-seedance-2-0-mini-260615',
      'doubao-seedance-2-0-fast-260128',
      'doubao-seedance-2-0-260128',
      'doubao-seedance-2-5-260628',
    ]
    const CONSOLE_SECONDS_CHART_COLOR = '#8B5CF6'
    const CONSOLE_IMAGES_CHART_COLOR = '#10B981'
    const CONSOLE_MODEL_REQUEST_CHART_COLOR = '#3B82F6'

    function consoleUsageModelName(value) {
      return asString(value).trim()
    }

    function consoleIsSecondsBilledModel(value) {
      return CONSOLE_SECONDS_MODEL_NAMES.includes(consoleUsageModelName(value))
    }

    function consoleIsImageBilledModel(value) {
      return CONSOLE_IMAGE_MODEL_NAMES.includes(consoleUsageModelName(value))
    }

    function consoleIsVideoOutputOnlyModel(value) {
      const name = consoleUsageModelName(value)
      return CONSOLE_VIDEO_OUTPUT_MODEL_NAMES.includes(name) || name.startsWith('doubao-seedance-')
    }

    /** Relay records per_image usage as ~1,000 equivalent prompt tokens per image. */
    function consoleImageCountFromPromptTokens(modelName, promptTokens) {
      if (!consoleIsImageBilledModel(modelName)) return 0
      const tokens = asNumber(promptTokens) || 0
      return Math.max(0, Math.round(tokens / 1000))
    }

    function consoleUsageNewBucket() {
      return {
        requests: 0,
        prompt_tokens: 0,
        cached_tokens: 0,
        completion_tokens: 0,
        total_tokens: 0,
        amount_cny: 0,
        seconds: 0,
      }
    }

    function consoleUsageAccumulate(bucket, row) {
      const source = asRecord(row)
      const prompt = asNumber(source.prompt_tokens) || 0
      const completion = asNumber(source.completion_tokens) || 0
      const total = asNumber(source.total_tokens)
      bucket.requests += asNumber(source.requests) || 0
      bucket.prompt_tokens += prompt
      bucket.cached_tokens += asNumber(source.cached_tokens) || 0
      bucket.completion_tokens += completion
      bucket.total_tokens += total !== undefined ? total : prompt + completion
      bucket.amount_cny += asNumber(source.amount_cny) || 0
      bucket.seconds += asNumber(source.seconds) || 0
      return bucket
    }

    /**
     * Derive the usage view for one API Key from the API-key × model × day
     * rows. Selecting a key filters KPIs, model blocks and the model-dimension
     * spend chart; choosing "全部" keeps the server's all-key model aggregates
     * (including historical rows without a key name).
     */
    function consoleUsageViewFromTokenModels(data, tokenModels, key) {
      const source = asRecord(data)
      const dates = asArray(source.daily)
        .map(item => asString(asRecord(item).date) || '')
        .filter(Boolean)
      const dailyMap = new Map()
      for (const date of dates) dailyMap.set(date, consoleUsageNewBucket())
      const modelMap = new Map()
      const dailyModelMap = new Map()
      const totals = consoleUsageNewBucket()
      for (const raw of asArray(tokenModels)) {
        const row = asRecord(raw)
        if (asString(row.token_name) !== key) continue
        const date = asString(row.date) || ''
        const model = asString(row.model) || ''
        if (!date || !model) continue
        if (!dailyMap.has(date)) dailyMap.set(date, consoleUsageNewBucket())
        consoleUsageAccumulate(dailyMap.get(date), row)
        consoleUsageAccumulate(totals, row)
        if (!modelMap.has(model)) modelMap.set(model, consoleUsageNewBucket())
        consoleUsageAccumulate(modelMap.get(model), row)
        const dayKey = date + '\u0000' + model
        if (!dailyModelMap.has(dayKey)) dailyModelMap.set(dayKey, { date, model, ...consoleUsageNewBucket() })
        consoleUsageAccumulate(dailyModelMap.get(dayKey), row)
      }
      const daily = [...dailyMap.entries()]
        .sort((left, right) => left[0].localeCompare(right[0]))
        .map(([date, bucket]) => ({ date, ...bucket }))
      const models = [...modelMap.entries()]
        .map(([model, bucket]) => ({ model, ...bucket }))
        .sort((left, right) => {
          if (left.amount_cny !== right.amount_cny) return right.amount_cny - left.amount_cny
          if (left.requests !== right.requests) return right.requests - left.requests
          return left.model.localeCompare(right.model)
        })
      const dailyModels = [...dailyModelMap.values()].sort((left, right) => {
        if (left.date !== right.date) return left.date.localeCompare(right.date)
        return left.model.localeCompare(right.model)
      })
      return { totals, daily, models, daily_models: dailyModels }
    }

    /** Searchable API Key picker (mirrors the platform usage page's picker). */
    function UsageKeyPicker(props) {
      const t = props.t
      const value = asString(props.value) || 'all'
      const options = asArray(props.options)
      const [open, setOpen] = useState(false)
      const [query, setQuery] = useState('')
      const rootRef = useRef(null)
      useEffect(() => {
        if (!open) return undefined
        if (typeof win === 'undefined' || !win || typeof win.addEventListener !== 'function') return undefined
        const onPointerDown = event => {
          const root = rootRef.current
          if (root && event && event.target && typeof root.contains === 'function' && !root.contains(event.target)) {
            setOpen(false)
          }
        }
        win.addEventListener('mousedown', onPointerDown)
        return () => {
          if (typeof win.removeEventListener === 'function') win.removeEventListener('mousedown', onPointerDown)
        }
      }, [open])
      const keyword = query.trim().toLowerCase()
      const filtered = keyword ? options.filter(name => name.toLowerCase().includes(keyword)) : options
      const selectedLabel = value === 'all' ? t('usageKeyAll') : value
      return h(
        'div',
        { className: 'cxts-hub-usage-key-picker', ref: rootRef },
        h(
          'button',
          {
            type: 'button',
            name: 'usageKeyPickerButton',
            className: 'cxts-hub-usage-filter-pill cxts-hub-usage-key-button',
            'aria-haspopup': 'dialog',
            'aria-expanded': open ? 'true' : 'false',
            'aria-label': t('usageKeyFilterLabel'),
            onClick: () => setOpen(current => !current),
            onKeyDown: event => {
              if (event && event.key === 'Escape') setOpen(false)
            },
          },
          h('span', { className: 'cxts-hub-usage-filter-label' }, 'API Key'),
          h('span', { className: 'cxts-hub-usage-key-selected' }, selectedLabel),
          h('span', { className: 'cxts-hub-usage-key-caret', 'aria-hidden': 'true' }, '\u25be'),
        ),
        open
          ? h(
              'div',
              { className: 'cxts-hub-usage-key-menu', role: 'dialog', 'aria-label': t('usageKeyFilterLabel') },
              h('input', {
                type: 'search',
                name: 'usageKeySearch',
                className: 'cxts-hub-usage-key-search',
                value: query,
                placeholder: t('usageKeySearchPlaceholder'),
                'aria-label': t('usageKeySearchPlaceholder'),
                autoFocus: true,
                onChange: event => setQuery(String(event && event.target ? event.target.value : '')),
              }),
              h(
                'div',
                { className: 'cxts-hub-usage-key-options', role: 'listbox' },
                h(
                  'button',
                  {
                    type: 'button',
                    name: 'usageKeyOption-all',
                    'data-usage-key': 'all',
                    role: 'option',
                    'aria-selected': value === 'all' ? 'true' : 'false',
                    className: 'cxts-hub-usage-key-option' + (value === 'all' ? ' is-active' : ''),
                    onClick: () => {
                      props.onChange('all')
                      setOpen(false)
                      setQuery('')
                    },
                  },
                  t('usageKeyAll'),
                ),
                filtered.map(name =>
                  h(
                    'button',
                    {
                      key: name,
                      type: 'button',
                      name: 'usageKeyOption-' + name,
                      'data-usage-key': name,
                      role: 'option',
                      'aria-selected': value === name ? 'true' : 'false',
                      className: 'cxts-hub-usage-key-option' + (value === name ? ' is-active' : ''),
                      onClick: () => {
                        props.onChange(name)
                        setOpen(false)
                        setQuery('')
                      },
                    },
                    name,
                  ),
                ),
              ),
              filtered.length === 0
                ? h('p', { className: 'cxts-hub-usage-key-empty' }, t('usageKeyNoMatch'))
                : null,
            )
          : null,
      )
    }

    /** Compact CNY axis label without the currency symbol (like the usage page chart). */
    function consoleAxisAmount(value) {
      const amount = Number(value)
      if (!Number.isFinite(amount)) return ''
      const sign = amount < 0 ? '-' : ''
      const absolute = Math.abs(amount)
      const trim = text => text.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
      if (absolute >= 1000000) return sign + trim((absolute / 1000000).toFixed(1)) + 'M'
      if (absolute >= 1000) return sign + trim((absolute / 1000).toFixed(1)) + 'k'
      return sign + trim(absolute.toFixed(2))
    }

    /** Trim floating-point noise on price display (no rounding past 6 decimals). */
    function consolePriceNumber(value) {
      if (value === undefined || value === null || value === '') return '\u2014'
      const number = asNumber(value)
      if (number === undefined) return '\u2014'
      return String(Number(number.toFixed(6)))
    }

    function consolePriceText(value) {
      if (value === undefined || value === null || value === '') return '\u2014'
      const number = asNumber(value)
      return number === undefined ? '\u2014' : '\u00a5' + consolePriceNumber(number)
    }

    function consoleClockTime(date) {
      const now = date instanceof Date ? date : new Date()
      const pad = number => String(number).padStart(2, '0')
      return pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())
    }

    /** Public web base URL for external links (settings apiBase, http(s) only). */
    function consoleApiBase(consoleState) {
      const settings = asRecord(asRecord(consoleState).settings)
      const raw = asString(settings.apiBase) || 'https://www.cxts.top'
      return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : 'https://www.cxts.top'
    }

    function consoleDirectoryName(directoryData, modelId) {
      const data = asRecord(directoryData)
      const id = asString(modelId) || ''
      if (!id) return ''
      for (const list of [data.chat_models, data.video_models, data.image_models]) {
        for (const item of asArray(list)) {
          const model = asRecord(item)
          if (asString(model.id) === id) return asString(model.name) || id
        }
      }
      return id
    }

    function consoleWeekdayText(t, days) {
      const list = asArray(days)
        .map(Number)
        .filter(day => Number.isInteger(day) && day >= 1 && day <= 7)
      if (list.length === 0) return '\u2014'
      if (list.length === 7) return t('modelsWeekdayEveryDay')
      const labels = ['modelsWeekday1', 'modelsWeekday2', 'modelsWeekday3', 'modelsWeekday4', 'modelsWeekday5', 'modelsWeekday6', 'modelsWeekday7']
      return list.map(day => t(labels[day - 1])).join(t('modelsWeekdayJoin'))
    }

    function consoleTimeScheduleText(t, schedule) {
      const source = asRecord(schedule)
      const nonNegative = value => {
        const number = asNumber(value)
        return number !== undefined && number >= 0 ? number : undefined
      }
      const windows = asArray(source.peak_windows)
        .map(item => {
          const window = asRecord(item)
          const start = nonNegative(window.start_minute)
          const end = nonNegative(window.end_minute)
          if (start === undefined || end === undefined) return ''
          const clock = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
          return clock(start) + '\u2013' + clock(end)
        })
        .filter(Boolean)
      const windowsText = windows.length > 0 ? windows.join(t('modelsWeekdayJoin')) : '\u2014'
      const timezone = asString(source.timezone) || 'Asia/Shanghai'
      return studioFormat(t, 'modelsPeakSchedule', {
        days: consoleWeekdayText(t, source.peak_weekdays),
        windows: windowsText,
        timezone,
      })
    }

    /**
     * Peak / off-peak platform prices for a timed chat model. The published
     * platform price is the peak base; the off-peak platform price scales by
     * off_peak.input / peak.input (same rule as the platform pricing page).
     */
    function consoleTimedTierPricing(model, info) {
      const pricing = asRecord(model && model.pricing)
      const platformBase =
        pricing.platform === null || pricing.platform === undefined ? null : asRecord(pricing.platform)
      const peakOfficial = asRecord(info && info.peak)
      const offOfficial = asRecord(info && info.off_peak)
      const peakInput = asNumber(peakOfficial.input)
      const offInput = asNumber(offOfficial.input)
      const offScale = peakInput !== undefined && peakInput > 0 && offInput !== undefined ? offInput / peakInput : 1
      const scale = source =>
        source === null || source === undefined
          ? null
          : {
              input: asNumber(source.input) !== undefined ? asNumber(source.input) * offScale : undefined,
              cached_input:
                asNumber(source.cached_input) !== undefined ? asNumber(source.cached_input) * offScale : undefined,
              output: asNumber(source.output) !== undefined ? asNumber(source.output) * offScale : undefined,
            }
      return {
        peakOfficial,
        offOfficial,
        peakPlatform: platformBase === null ? peakOfficial : platformBase,
        offPlatform: platformBase === null ? offOfficial : scale(platformBase),
      }
    }

    /** One compact peak/off-peak platform price line (used in the model list). */
    function consoleTimedPriceLine(t, tier, prices) {
      return (
        tier +
        ' ' +
        t('modelsPriceInput') +
        ' ' +
        consolePriceText(prices && prices.input) +
        ' \u00b7 ' +
        t('modelsPriceCachedInput') +
        ' ' +
        consolePriceText(prices && prices.cached_input) +
        ' \u00b7 ' +
        t('modelsPriceOutput') +
        ' ' +
        consolePriceText(prices && prices.output)
      )
    }

    /**
     * Cache hit rate displayed from real server token fields. Prefer a
     * server-provided rate when present; otherwise derive cached / prompt.
     */
    function consoleCacheHitRate(record) {
      const source = asRecord(record)
      const directPct = asNumber(source.cache_hit_rate_pct)
      if (directPct !== undefined) return directPct.toFixed(1) + '%'
      const directRate = asNumber(source.cache_hit_rate)
      if (directRate !== undefined) return (directRate * 100).toFixed(1) + '%'
      const prompt = asNumber(source.prompt_tokens)
      const cached = asNumber(source.cached_tokens)
      if (prompt !== undefined && prompt > 0 && cached !== undefined) return ((cached / prompt) * 100).toFixed(1) + '%'
      return '\u2014'
    }

    function consoleSyncCount(value) {
      if (Array.isArray(value)) return String(value.length)
      const numeric = asNumber(value)
      return numeric === undefined ? '\u2014' : String(numeric)
    }

    function consoleShortDate(value) {
      const text = asString(value) || ''
      if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(5, 7) + '/' + text.slice(8, 10)
      return text || '\u2014'
    }

    function consoleCompactNumber(value) {
      const amount = asNumber(value)
      if (amount === undefined) return '0'
      const abs = Math.abs(amount)
      if (abs >= 1e9) return (amount / 1e9).toFixed(1).replace(/\.0$/, '') + 'B'
      if (abs >= 1e6) return (amount / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
      if (abs >= 1e3) return (amount / 1e3).toFixed(1).replace(/\.0$/, '') + 'k'
      return String(Math.round(amount))
    }

    function consoleLabelList(raw) {
      const out = []
      for (const item of asArray(raw)) {
        if (typeof item === 'string' && item.trim().length > 0) {
          out.push(item.trim())
          continue
        }
        if (item && typeof item === 'object') {
          const entry = asRecord(item)
          const label = asString(entry.label) || asString(entry.name) || asString(entry.id) || asString(entry.value) || asString(entry.effort)
          if (label) out.push(label)
        }
      }
      return out
    }

    function consolePricingUnit(pricing) {
      const source = asRecord(pricing)
      const currency = asString(source.currency)
      const unit = asString(source.unit)
      const parts = []
      if (currency) parts.push(currency)
      if (unit) parts.push(unit)
      return parts.length > 0 ? parts.join(' \u00b7 ') : '\u2014'
    }

    /** Read-only capability summary for raw catalog-shaped video/image metadata. */
    function consoleRawCapabilitySummary(t, source) {
      const input = asRecord(source)
      const parts = []
      const resolutions = asArray(input.resolutions).filter(value => typeof value === 'string' && value.length > 0)
      if (resolutions.length > 0) parts.push(t('studioResolutionLabel') + ': ' + resolutions.join(' / '))
      const duration = asRecord(input.duration_seconds || input.duration)
      const durationMin = asNumber(duration.min)
      const durationMax = asNumber(duration.max)
      if (durationMin !== undefined && durationMax !== undefined) {
        parts.push(t('studioDurationLabel') + ': ' + durationMin + '\u2013' + durationMax + ' s')
      }
      const ratioValues = []
      for (const item of asArray(input.ratios)) {
        if (typeof item === 'string' && item.length > 0) {
          ratioValues.push(item)
        } else {
          const entry = asRecord(item)
          if (entry.supported === false) continue
          const value = asString(entry.value)
          if (value) ratioValues.push(value)
        }
      }
      if (ratioValues.length > 0) parts.push(t('studioRatioLabel') + ': ' + ratioValues.join(' / '))
      const sizes = asArray(input.sizes || input.size_options || input.image_sizes).filter(value => typeof value === 'string' && value.length > 0)
      if (sizes.length > 0) parts.push(t('studioImageSizeLabel') + ': ' + sizes.join(' / '))
      const countMax = asNumber(input.max_images !== undefined ? input.max_images : input.max_reference_images)
      if (countMax !== undefined && countMax > 0) {
        parts.push(t('studioImageCountLabel') + ': 1\u2013' + countMax)
      }
      const mediaTypes = asArray(input.media_types).filter(value => typeof value === 'string' && value.length > 0)
      if (mediaTypes.length > 0) {
        parts.push(t('studioMediaLabel') + ': ' + mediaTypes.map(value => studioMediaTypeLabel(t, value)).join(' / '))
      }
      const flags = []
      if (input.supports_draft === true || input.draft === true) flags.push(t('modelsCapDraft'))
      if (input.supports_cancel === true || input.cancel === true) flags.push(t('modelsCapCancel'))
      if (input.supports_final === true || input.final) flags.push(t('modelsCapFinal'))
      if (input.supports_negative_prompt === true || input.negative === true) flags.push(t('modelsCapNegative'))
      if (input.supports_seed === true || input.seed === true) flags.push(t('modelsCapSeed'))
      if (input.supports_watermark === true || input.watermark === true) flags.push(t('modelsCapWatermark'))
      return { parts, flags }
    }

    function consoleModelCapabilitySummary(t, model) {
      const rawCaps = asRecord(model && model.capabilities)
      const normalized = normalizeStudioCapabilities(rawCaps)
      if (normalized) return studioCapabilitySummary(t, { caps: normalized })
      const fallbackSource = Object.keys(rawCaps).length > 0 ? rawCaps : asRecord(model)
      return consoleRawCapabilitySummary(t, fallbackSource)
    }

    /** Small asset-style metric card shared by Overview (用量) and the Usage tab. */
    function UsageAssetCard(props) {
      const help = asString(props && props.help)
      const caption = asString(props && props.caption)
      return h(
        'div',
        {
          className:
            'cxts-hub-usage-asset-card' +
            (props && props.wide ? ' cxts-hub-usage-asset-card--wide' : ''),
          'data-usage-asset': asString(props && props.kind) || undefined,
        },
        h(
          'div',
          { className: 'cxts-hub-usage-asset-head' },
          h('span', { className: 'cxts-hub-usage-asset-label' }, props && props.label ? props.label : ''),
          help
            ? HelpTip({
                text: help,
                content: props && props.helpContent,
                interactive: props && props.helpInteractive === true,
                leaveDelay: props && props.leaveDelay,
              })
            : null,
        ),
        h(
          'div',
          { className: 'cxts-hub-usage-asset-body' },
          h('span', { className: 'cxts-hub-usage-asset-value' }, props && props.value !== undefined ? props.value : '\u2014'),
          props && props.action ? props.action : null,
        ),
        caption ? h('p', { className: 'cxts-hub-usage-asset-caption' }, caption) : null,
      )
    }

    const CONSOLE_SPEND_COLORS = Object.freeze([
      '#FF8A4B',
      '#B34A17',
      '#FFC892',
      '#8F390F',
      '#7D8CA3',
      '#E8B29C',
      '#C97A54',
      '#F2A65A',
      '#9C5636',
      '#8C7B70',
    ])

    function consoleNiceAxisStep(value) {
      if (!(value > 0)) return 0.01
      const exponent = Math.pow(10, Math.floor(Math.log10(value)))
      const fraction = value / exponent
      const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10
      return nice * exponent
    }

    function consoleNiceAxisMax(maxValue) {
      if (!(maxValue > 0)) return 0.01
      const step = consoleNiceAxisStep(maxValue / 4)
      return Number((Math.ceil((maxValue * 1.2) / step) * step).toFixed(10))
    }

    /**
     * Pure-SVG daily bar chart (single series or stacked segments) with hover /
     * focus popup. Used for Overview spend bars, Usage spend trend and the two
     * per-model request/token charts.
     */
    function consoleChartTicks(unit, maxValue) {
      const value = Math.max(0, Number.isFinite(maxValue) ? maxValue : 0)
      if (unit === 'count') {
        if (value <= 0) return { axisMax: 1, ticks: [0, 1] }
        const step = value <= 4 ? 1 : Math.max(1, consoleNiceAxisStep(value / 4))
        const axisMax = Math.ceil(value / step) * step
        const ticks = []
        for (let tick = 0; tick <= axisMax + 1e-9; tick += step) ticks.push(Math.round(tick))
        return { axisMax, ticks }
      }
      if (value <= 0) return { axisMax: 1, ticks: [0, 0.25, 0.5, 0.75, 1] }
      const step = consoleNiceAxisStep(value / 4)
      const axisMax = Number((Math.ceil(value / step) * step).toFixed(10))
      const ticks = []
      for (let tick = 0; tick <= axisMax + 1e-9; tick += step) ticks.push(Number(tick.toFixed(10)))
      return { axisMax, ticks }
    }

    /**
     * Smooth (arc) path through the data points: Catmull-Rom control points
     * clamped vertically to each segment so the curve never dips below the
     * axis or overshoots a peak.
     */
    function consoleSmoothLinePath(points) {
      if (!Array.isArray(points) || points.length === 0) return ''
      if (points.length === 1) return 'M' + points[0].x + ',' + points[0].y
      let path = 'M' + points[0].x + ',' + points[0].y
      for (let index = 0; index < points.length - 1; index += 1) {
        const p0 = points[index - 1] || points[index]
        const p1 = points[index]
        const p2 = points[index + 1]
        const p3 = points[index + 2] || p2
        const cp1x = p1.x + (p2.x - p0.x) / 6
        const cp1y = p1.y + (p2.y - p0.y) / 6
        const cp2x = p2.x - (p3.x - p1.x) / 6
        const cp2y = p2.y - (p3.y - p1.y) / 6
        const low = Math.min(p1.y, p2.y)
        const high = Math.max(p1.y, p2.y)
        const y1 = Math.max(low, Math.min(high, cp1y))
        const y2 = Math.max(low, Math.min(high, cp2y))
        path += ' C' + cp1x + ',' + y1 + ' ' + cp2x + ',' + y2 + ' ' + p2.x + ',' + p2.y
      }
      return path
    }

    /**
     * Pure-SVG chart with shared hover/focus tooltip:
     * - `shape: 'bar'` (default): single/stacked daily bars (spend, tokens);
     * - `shape: 'area'`: orange line + gradient area (API request counts).
     * Hovering/focusing any day column moves a dashed crosshair, follows the
     * pointer with a white popup, and works for zero-value days too.
     */
    function SpendBarChart(props) {
      const t = props.t
      const rows = asArray(props.rows)
      const unit = props.unit === 'count' ? 'count' : 'money'
      const compact = props.compact === true
      const shape = props.shape === 'area' ? 'area' : 'bar'
      const width = compact ? 480 : 960
      const height = compact ? 250 : 280
      const left = compact ? 44 : 54
      const right = 14
      const top = 14
      const bottom = 28
      const plotW = width - left - right
      const plotH = height - top - bottom
      const chartRef = useRef(null)
      const [active, setActive] = useState(-1)
      const [tipPos, setTipPos] = useState(null)
      const formatValue = unit === 'money' ? consoleFormatCny : formatStatCount
      const formatAxis = unit === 'money' ? consoleAxisAmount : consoleCompactNumber
      const valueSuffix = asString(props.suffix)
      const formatTooltipValue = value => {
        const text = formatValue(value)
        return valueSuffix ? text + ' ' + valueSuffix : text
      }
      const values = rows.map(row => {
        const amount = asNumber(row.value)
        return amount === undefined ? 0 : amount
      })
      const maxValue = Math.max(0, ...values)
      const scale = consoleChartTicks(unit, maxValue)
      const axisMax = scale.axisMax
      const ticks = scale.ticks
      const count = rows.length
      const step = plotW / Math.max(1, count)
      const barW = Math.max(3, Math.min(44, step * 0.58))
      const yAt = value => top + plotH - (Math.max(0, Math.min(axisMax, value)) / axisMax) * plotH
      const labelEvery = count > 14 ? Math.ceil((count - 1) / 3) : 1
      const activeRow = active >= 0 && active < count ? rows[active] : null
      const activeCenter = activeRow === null ? 0 : left + step * active + step / 2
      const fallbackLeft = Math.max(140, Math.min(width - 140, activeCenter)) / width * 100
      const primaryColor = asString(props.color) || CONSOLE_SPEND_COLORS[0]
      const gradientId = 'cxts-hub-spend-grad-' + (asString(props.chartId) || 'chart').replace(/[^a-zA-Z0-9_-]/g, '-')

      function activate(index, event) {
        setActive(index)
        const host = chartRef.current
        const source = event && typeof event === 'object' ? event : null
        if (
          host &&
          typeof host.getBoundingClientRect === 'function' &&
          source &&
          typeof source.clientX === 'number' &&
          typeof source.clientY === 'number'
        ) {
          const rect = host.getBoundingClientRect()
          const boxWidth = rect.width || 1
          const boxHeight = rect.height || 1
          const tipWidth = 280
          const tipHeight = shape === 'area' ? 110 : Math.max(130, 80 + 34 * Math.max(1, asArray(asRecord(rows[index]).segments).length))
          const pointerX = source.clientX - rect.left
          const pointerY = source.clientY - rect.top
          let tipLeft = pointerX + 14
          let tipTop = pointerY + 14
          if (tipLeft + tipWidth > boxWidth - 8) tipLeft = pointerX - tipWidth - 14
          if (tipTop + tipHeight > boxHeight - 8) tipTop = pointerY - tipHeight - 14
          setTipPos({ left: Math.round(Math.max(8, tipLeft)), top: Math.round(Math.max(8, tipTop)) })
        } else {
          setTipPos(null)
        }
      }

      function clearActive() {
        setActive(-1)
        setTipPos(null)
      }

      const children = []
      if (shape === 'area') {
        children.push(
          h(
            'defs',
            { key: 'defs' },
            h(
              'linearGradient',
              { id: gradientId, x1: '0', y1: '0', x2: '0', y2: '1' },
              h('stop', { offset: '0%', stopColor: primaryColor, stopOpacity: '0.28' }),
              h('stop', { offset: '100%', stopColor: primaryColor, stopOpacity: '0.02' }),
            ),
          ),
        )
      }
      for (const tick of ticks) {
        const y = yAt(tick)
        children.push(
          h('line', { key: 'grid-' + tick, x1: left, x2: left + plotW, y1: y, y2: y, className: 'cxts-hub-console-chart-grid' }),
          h(
            'text',
            { key: 'ylab-' + tick, x: left - 8, y: y + 4, textAnchor: 'end', className: 'cxts-hub-console-chart-axis' },
            formatAxis(tick),
          ),
        )
      }
      if (shape === 'bar') {
        rows.forEach((row, index) => {
          const x = left + step * index + (step - barW) / 2
          const rawSegments = asArray(row.segments)
          const segments =
            rawSegments.length > 0
              ? rawSegments.map((item, segIndex) => {
                  const segment = asRecord(item)
                  return {
                    name: asString(segment.name) || String(segIndex + 1),
                    value: asNumber(segment.value) || 0,
                    color: asString(segment.color) || CONSOLE_SPEND_COLORS[segIndex % CONSOLE_SPEND_COLORS.length],
                  }
                })
              : [{ name: '', value: asNumber(row.value) || 0, color: asString(row.color) || CONSOLE_SPEND_COLORS[0] }]
          let cursor = top + plotH
          for (const segment of segments) {
            if (!(segment.value > 0)) continue
            const barHeight = (segment.value / axisMax) * plotH
            if (!(barHeight > 0)) continue
            cursor -= barHeight
            children.push(
              h('rect', {
                key: 'bar-' + index + '-' + segment.name,
                x,
                y: cursor,
                width: barW,
                height: Math.max(0.5, barHeight),
                rx: 2,
                fill: segment.color,
                className: 'cxts-hub-spend-bar' + (active === index ? ' cxts-hub-spend-bar--active' : ''),
                'data-date': row.date || '',
                'data-series': segment.name,
                'data-value': String(segment.value),
              }),
            )
          }
        })
      } else {
        const points = rows.map((row, index) => ({
          x: left + step * index + step / 2,
          y: yAt(values[index]),
        }))
        if (points.length > 0) {
          const linePath = consoleSmoothLinePath(points)
          const baseY = top + plotH
          const areaPath =
            linePath +
            ' L' +
            points[points.length - 1].x +
            ',' +
            baseY +
            ' L' +
            points[0].x +
            ',' +
            baseY +
            ' Z'
          children.push(
            h('path', { key: 'area', d: areaPath, fill: 'url(#' + gradientId + ')', className: 'cxts-hub-spend-area' }),
            h('path', {
              key: 'line',
              d: linePath,
              fill: 'none',
              stroke: primaryColor,
              strokeWidth: 2,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
              className: 'cxts-hub-spend-line',
            }),
          )
          if (active >= 0 && active < points.length) {
            children.push(
              h('circle', {
                key: 'active-marker',
                cx: points[active].x,
                cy: points[active].y,
                r: 4,
                fill: primaryColor,
                className: 'cxts-hub-spend-marker',
              }),
            )
          }
        }
      }
      rows.forEach((row, index) => {
        if (index % labelEvery === 0 || index === count - 1) {
          const center = left + step * index + step / 2
          children.push(
            h(
              'text',
              { key: 'xlab-' + index, x: center, y: height - 8, textAnchor: 'middle', className: 'cxts-hub-console-chart-axis' },
              row.label || consoleShortDate(row.date),
            ),
          )
        }
      })
      if (active >= 0 && active < count) {
        const center = left + step * active + step / 2
        children.push(
          h('line', {
            key: 'crosshair',
            x1: center,
            x2: center,
            y1: top,
            y2: top + plotH,
            className: 'cxts-hub-spend-crosshair',
          }),
        )
      }
      rows.forEach((row, index) => {
        children.push(
          h('rect', {
            key: 'hit-' + index,
            x: left + step * index,
            y: top,
            width: Math.max(1, step),
            height: plotH,
            fill: 'transparent',
            pointerEvents: 'all',
            className: 'cxts-hub-spend-hit',
            'data-spend-index': String(index),
            'data-spend-date': row.date || '',
            tabIndex: 0,
            'aria-label': (row.date || '') + ' ' + formatValue(asNumber(row.value) || 0),
            onMouseEnter: event => activate(index, event),
            onMouseMove: event => activate(index, event),
            onFocus: () => activate(index, null),
            onBlur: () => clearActive(),
          }),
        )
      })

      let tooltip = null
      if (activeRow !== null) {
        const style = tipPos
          ? { left: tipPos.left + 'px', top: tipPos.top + 'px' }
          : { left: fallbackLeft + '%', top: '8px', transform: 'translateX(-50%)' }
        if (shape === 'area') {
          tooltip = h(
            'div',
            {
              className: 'cxts-hub-spend-tip',
              role: 'tooltip',
              'data-spend-tip': 'true',
              'data-tip-kind': 'area',
              'data-spend-date': activeRow.date || '',
              style,
            },
            h(
              'div',
              { className: 'cxts-hub-spend-tip-head' },
              h('span', { className: 'cxts-hub-spend-tip-date' }, activeRow.date || ''),
            ),
            h(
              'div',
              { className: 'cxts-hub-spend-tip-rows' },
              h(
                'div',
                { className: 'cxts-hub-spend-tip-row' },
                h(
                  'span',
                  { className: 'cxts-hub-spend-tip-name' },
                  h('i', { className: 'cxts-hub-spend-tip-swatch', style: { background: primaryColor }, 'aria-hidden': 'true' }),
                  asString(props.seriesLabel) || t('usageKpiRequests'),
                ),
                h('span', { className: 'cxts-hub-spend-tip-value' }, formatTooltipValue(asNumber(activeRow.value) || 0)),
              ),
            ),
          )
        } else {
          tooltip = h(
            'div',
            {
              className: 'cxts-hub-spend-tip',
              role: 'tooltip',
              'data-spend-tip': 'true',
              'data-tip-kind': 'bar',
              'data-spend-date': activeRow.date || '',
              style,
            },
            h(
              'div',
              { className: 'cxts-hub-spend-tip-head' },
              h('span', { className: 'cxts-hub-spend-tip-date' }, activeRow.date || ''),
              h('span', { className: 'cxts-hub-spend-tip-total' }, formatValue(asNumber(activeRow.value) || 0)),
            ),
            asArray(activeRow.segments).length > 0
              ? h(
                  'div',
                  { className: 'cxts-hub-spend-tip-rows' },
                  asArray(activeRow.segments)
                    .map(item => asRecord(item))
                    .filter(segment => (asNumber(segment.value) || 0) > 0)
                    .map((segment, index) => {
                      const color = asString(segment.color) || CONSOLE_SPEND_COLORS[index % CONSOLE_SPEND_COLORS.length]
                      return h(
                        'div',
                        { className: 'cxts-hub-spend-tip-row', key: (asString(segment.name) || String(index)) + ':' + index },
                        h(
                          'span',
                          { className: 'cxts-hub-spend-tip-name' },
                          h('i', { className: 'cxts-hub-spend-tip-swatch', style: { background: color }, 'aria-hidden': 'true' }),
                          asString(segment.name) || '',
                        ),
                        h('span', { className: 'cxts-hub-spend-tip-value' }, formatValue(asNumber(segment.value) || 0)),
                      )
                    }),
                )
              : null,
            activeRow.meta ? h('div', { className: 'cxts-hub-spend-tip-meta' }, activeRow.meta) : null,
          )
        }
      }

      return h(
        'div',
        {
          ref: chartRef,
          className:
            'cxts-hub-console-chart cxts-hub-spend-chart' +
            (compact ? ' cxts-hub-spend-chart--compact' : '') +
            (shape === 'area' ? ' cxts-hub-spend-chart--area' : ''),
          onMouseLeave: clearActive,
          'data-spend-chart': asString(props.chartId) || 'spend',
        },
        h(
          'svg',
          {
            viewBox: '0 0 ' + width + ' ' + height,
            className: 'cxts-hub-spend-chart-svg',
            role: 'img',
            'aria-label': asString(props.label) || '',
            'data-chart': asString(props.chartId) || 'spend-bars',
            'data-chart-kind': shape,
            'data-points': String(count),
          },
          children,
        ),
        tooltip,
      )
    }

    /** 圆形旋转加载图标：使用标准 24x24 圆弧 SVG 图标配合旋转动画，不依赖布局或椭圆边框。 */
    function spinnerIcon(size, options) {
      const opts = options || {}
      return h(
        'span',
        {
          className: 'cxts-hub-spinner',
          role: opts.role,
          'aria-label': opts.label,
          'aria-hidden': opts.label ? undefined : 'true',
          style: { width: size || 16, height: size || 16 },
        },
        h(
          'svg',
          { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
          h('path', { d: 'M21 12a9 9 0 1 1-6.219-8.56' }),
        ),
      )
    }

    function ConsoleEmptyState(props) {
      const plain = props.plain === true
      return h(
        'div',
        { className: 'cxts-hub-console-empty' + (plain ? ' cxts-hub-console-empty--plain' : '') },
        plain
          ? props.loading === true
            ? spinnerIcon(20, { role: 'status', label: props.title || 'loading' })
            : null
          : props.loading === true
            ? spinnerIcon(20, { role: 'status', label: props.title || 'loading' })
            : h('span', { className: 'cxts-hub-console-empty-mark', 'aria-hidden': 'true' }, props.mark || '\u2014'),
        props.title ? h('p', { className: 'cxts-hub-console-empty-title' }, props.title) : null,
        props.hint ? h('p', { className: 'cxts-hub-hint' }, props.hint) : null,
        props.children || null,
      )
    }

    function ConsoleKv(props) {
      return h(
        'div',
        { className: 'cxts-hub-console-kv' },
        h('span', { className: 'cxts-hub-console-kv-label' }, props.label),
        h(
          'span',
          { className: 'cxts-hub-console-kv-value' + (props.mono ? ' cxts-hub-console-kv-value--mono' : '') },
          props.children !== undefined ? props.children : props.value,
        ),
      )
    }

    function ConsoleChartLegend(props) {
      const t = props.t
      const items = asArray(props.items)
      return h(
        'div',
        { className: 'cxts-hub-console-chart-legend' },
        items.map(item =>
          h(
            'span',
            { key: item.key, className: 'cxts-hub-console-legend-item' },
            h('span', {
              className: 'cxts-hub-console-legend-swatch cxts-hub-console-legend-swatch--' + item.key,
              'aria-hidden': 'true',
            }),
            t(item.labelKey),
          ),
        ),
      )
    }

    /** Pure-SVG 7-day token trend (total_tokens per server series row). */
    function ConsoleTrendChart(props) {
      const t = props.t
      const rows = asArray(props.rows)
      const width = 640
      const height = 220
      const left = 46
      const right = 14
      const top = 16
      const bottom = 32
      const plotW = width - left - right
      const plotH = height - top - bottom
      const values = rows.map(row => asNumber(row.total) || 0)
      const maxValue = Math.max(1, ...values)
      const count = rows.length
      const xAt = index => (count <= 1 ? left + plotW / 2 : left + (plotW * index) / (count - 1))
      const yAt = value => top + plotH - (Math.max(0, Math.min(maxValue, value)) / maxValue) * plotH
      const areaPath =
        count > 0
          ? 'M' +
            xAt(0) +
            ',' +
            yAt(values[0]) +
            ' ' +
            rows.map((row, index) => 'L' + xAt(index) + ',' + yAt(values[index])).join(' ') +
            ' L' +
            xAt(count - 1) +
            ',' +
            (top + plotH) +
            ' L' +
            xAt(0) +
            ',' +
            (top + plotH) +
            ' Z'
          : ''
      const labelEvery = Math.max(1, Math.ceil(count / 7))
      const ticks = [0, 0.25, 0.5, 0.75, 1]
      const children = [h('title', { key: 'title' }, t('overviewTrendChartLabel'))]
      for (const tick of ticks) {
        const y = yAt(maxValue * tick)
        children.push(
          h('line', { key: 'grid-' + tick, x1: left, x2: left + plotW, y1: y, y2: y, className: 'cxts-hub-console-chart-grid' }),
          h(
            'text',
            { key: 'ylab-' + tick, x: left - 6, y: y + 3, textAnchor: 'end', className: 'cxts-hub-console-chart-axis' },
            consoleCompactNumber(maxValue * tick),
          ),
        )
      }
      if (areaPath) children.push(h('path', { key: 'area', d: areaPath, className: 'cxts-hub-console-chart-area' }))
      if (count > 1) {
        children.push(
          h(
            'path',
            {
              key: 'line',
              d: 'M' + rows.map((row, index) => xAt(index) + ',' + yAt(values[index])).join(' L'),
              className: 'cxts-hub-console-chart-line',
            },
          ),
        )
      }
      rows.forEach((row, index) => {
        if (index % labelEvery === 0 || index === count - 1) {
          children.push(
            h(
              'text',
              { key: 'xlab-' + index, x: xAt(index), y: height - 10, textAnchor: 'middle', className: 'cxts-hub-console-chart-axis' },
              row.label,
            ),
          )
        }
        children.push(
          h('circle', {
            key: 'dot-' + index,
            cx: xAt(index),
            cy: yAt(values[index]),
            r: 3.5,
            className: 'cxts-hub-console-chart-dot',
            'data-date': row.date || '',
            'data-total': String(values[index]),
          }),
        )
      })
      return h(
        'div',
        { className: 'cxts-hub-console-chart' },
        h(
          'svg',
          {
            viewBox: '0 0 ' + width + ' ' + height,
            className: 'cxts-hub-console-chart-svg',
            role: 'img',
            'aria-label': t('overviewTrendChartLabel'),
            'data-chart': 'overview-trend',
            'data-points': String(count),
          },
          children,
        ),
      )
    }

    /** Pure-SVG stacked daily bars: input / cached / output tokens. */
    function ConsoleStackedBars(props) {
      const t = props.t
      const rows = asArray(props.rows)
      const width = 640
      const height = 220
      const left = 46
      const right = 14
      const top = 16
      const bottom = 32
      const plotW = width - left - right
      const plotH = height - top - bottom
      const totals = rows.map(row => (asNumber(row.input) || 0) + (asNumber(row.cached) || 0) + (asNumber(row.output) || 0))
      const maxValue = Math.max(1, ...totals)
      const count = rows.length
      const step = plotW / Math.max(1, count)
      const barW = Math.max(2, Math.min(28, step * 0.62))
      const labelEvery = Math.max(1, Math.ceil(count / (count <= 7 ? 7 : 10)))
      const ticks = [0, 0.25, 0.5, 0.75, 1]
      const yAt = value => top + plotH - (Math.max(0, Math.min(maxValue, value)) / maxValue) * plotH
      const children = [h('title', { key: 'title' }, t('usageChartLabel'))]
      for (const tick of ticks) {
        const y = yAt(maxValue * tick)
        children.push(
          h('line', { key: 'grid-' + tick, x1: left, x2: left + plotW, y1: y, y2: y, className: 'cxts-hub-console-chart-grid' }),
          h(
            'text',
            { key: 'ylab-' + tick, x: left - 6, y: y + 3, textAnchor: 'end', className: 'cxts-hub-console-chart-axis' },
            consoleCompactNumber(maxValue * tick),
          ),
        )
      }
      rows.forEach((row, index) => {
        const x = left + step * index + (step - barW) / 2
        const segments = [
          ['input', asNumber(row.input) || 0],
          ['cached', asNumber(row.cached) || 0],
          ['output', asNumber(row.output) || 0],
        ]
        let cursorY = top + plotH
        for (const segment of segments) {
          const series = segment[0]
          const value = segment[1]
          if (value <= 0) continue
          const barHeight = (value / maxValue) * plotH
          const y = cursorY - barHeight
          cursorY = y
          children.push(
            h('rect', {
              key: 'bar-' + index + '-' + series,
              x,
              y,
              width: barW,
              height: Math.max(0.5, barHeight),
              className: 'cxts-hub-console-chart-bar cxts-hub-console-chart-bar--' + series,
              'data-date': row.date || '',
              'data-series': series,
              'data-value': String(value),
            }),
          )
        }
        if (index % labelEvery === 0 || index === count - 1) {
          children.push(
            h(
              'text',
              { key: 'xlab-' + index, x: x + barW / 2, y: height - 10, textAnchor: 'middle', className: 'cxts-hub-console-chart-axis' },
              row.label,
            ),
          )
        }
      })
      return h(
        'div',
        { className: 'cxts-hub-console-chart' },
        h(
          'svg',
          {
            viewBox: '0 0 ' + width + ' ' + height,
            className: 'cxts-hub-console-chart-svg',
            role: 'img',
            'aria-label': t('usageChartLabel'),
            'data-chart': 'usage-daily',
            'data-points': String(count),
          },
          children,
        ),
      )
    }


    // ---- Usage export (aligned with web Usage/usageExport.mjs) ----------------
    // CSVs follow the fixed platform/DeepSeek export schema, whose headers and
    // type labels stay Chinese in both UI locales; they are kept as unicode
    // escapes here so component code holds no Chinese literals.
    function consoleCsvCell(value) {
      const text = String(value === undefined || value === null ? '' : value)
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
    }

    function consoleCsv(header, rows) {
      return '\uFEFF' + [header, ...rows].map(row => row.map(consoleCsvCell).join(',')).join('\r\n') + '\r\n'
    }

    function consoleCsvFixed(value, digits = 16) {
      const number = Number(value)
      if (!Number.isFinite(number)) return (0).toFixed(digits)
      if (number === 0) return '0.00'
      return number.toFixed(digits)
    }

    function consoleUsageShiftDate(dateString, deltaDays) {
      const parts = String(dateString || '').split('-').map(Number)
      if (parts.length !== 3 || parts.some(part => !Number.isFinite(part))) return String(dateString || '')
      const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      date.setUTCDate(date.getUTCDate() + Number(deltaDays || 0))
      const pad = value => String(value).padStart(2, '0')
      return String(date.getUTCFullYear()) + '-' + pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate())
    }

    function consoleUsageCsvTypeLabel(type) {
      const labels = {
        request_count: '\u8bf7\u6c42\u6b21\u6570',
        input_cache_hit_tokens: '\u8f93\u5165\uff08\u547d\u4e2d\u7f13\u5b58\uff09',
        input_cache_miss_tokens: '\u8f93\u5165\uff08\u672a\u547d\u4e2d\u7f13\u5b58\uff09',
        output_tokens: '\u8f93\u51fa',
        seconds: '\u79d2\u6570',
      }
      return labels[type] || type
    }

    function consoleUsageBoundaries(date) {
      const raw = String(date || '')
      const hourMatch = /^(\d{4}-\d{2}-\d{2}) (\d{2}):00$/.exec(raw)
      if (hourMatch) {
        const hour = Number(hourMatch[2])
        const nextDay = hour === 23
        return {
          start: raw + ':00',
          end: (nextDay ? consoleUsageShiftDate(hourMatch[1], 1) : hourMatch[1]) + ' ' + (nextDay ? '00' : String(hour + 1).padStart(2, '0')) + ':00:00',
        }
      }
      return { start: raw + ' 00:00:00', end: consoleUsageShiftDate(raw, 1) + ' 00:00:00' }
    }

    function consoleUsageDisplayModel(model, modelNameMap) {
      const display = modelNameMap && typeof modelNameMap.get === 'function' ? modelNameMap.get(model) : ''
      return String(display || model || '').trim() || model
    }

    function consoleUsageExportRows(data, tokenModels, dailyModels, selectedKey) {
      const wanted = asString(selectedKey) || 'all'
      const tokenRows = []
      for (const raw of asArray(tokenModels)) {
        const row = asRecord(raw)
        const tokenName = asString(row.token_name) || ''
        if (wanted !== 'all' && tokenName !== wanted) continue
        const date = asString(row.date) || ''
        const modelName = asString(row.model) || ''
        if (!date || !modelName) continue
        const promptTokens = asNumber(row.prompt_tokens) || 0
        const completionTokens = asNumber(row.completion_tokens) || 0
        tokenRows.push({
          date,
          tokenName,
          modelName,
          requests: asNumber(row.requests) || 0,
          promptTokens,
          completionTokens,
          cachedTokens: asNumber(row.cached_tokens) || 0,
          tokens: asNumber(row.total_tokens) !== undefined ? asNumber(row.total_tokens) : promptTokens + completionTokens,
          inputPriceCny: asNumber(row.input_price_cny),
          cachedPriceCny: asNumber(row.cached_price_cny),
          outputPriceCny: asNumber(row.output_price_cny),
          seconds: asNumber(row.seconds) || 0,
          cashCny: asNumber(row.cash_cny),
          giftCny: asNumber(row.gift_cny),
          totalCny: asNumber(row.amount_cny) || 0,
        })
      }
      if (tokenRows.length > 0) return tokenRows
      const modelRows = []
      for (const raw of asArray(dailyModels)) {
        const row = asRecord(raw)
        const date = asString(row.date) || ''
        const modelName = asString(row.model) || ''
        if (!date || !modelName) continue
        const promptTokens = asNumber(row.prompt_tokens) || 0
        const completionTokens = asNumber(row.completion_tokens) || 0
        modelRows.push({
          date,
          modelName,
          requests: asNumber(row.requests) || 0,
          promptTokens,
          completionTokens,
          cachedTokens: asNumber(row.cached_tokens) || 0,
          tokens: asNumber(row.total_tokens) !== undefined ? asNumber(row.total_tokens) : promptTokens + completionTokens,
          seconds: asNumber(row.seconds) || 0,
          cashCny: asNumber(row.cash_cny),
          giftCny: asNumber(row.gift_cny),
          totalCny: asNumber(row.amount_cny) || 0,
        })
      }
      return modelRows
    }

    // Port of web Usage/usageExport.mjs buildOfficialUsageCsvFiles (daily fallback
    // path, also used by the web page whenever cache split or video seconds are
    // present). Cost CSV: date x model with cash/gift/total. Amount CSV: date x
    // model x API Key x type with unit price and quantity, including seconds rows.
    function buildOfficialUsageCsvFiles(props) {
      const source = asArray(props && props.rows)
      const userId = props && props.userId !== undefined && props.userId !== null ? props.userId : ''
      const maskedKeyByName = props && props.maskedKeyByName
      const modelDisplayNameByName = props && props.modelDisplayNameByName
      const costMap = new Map()
      const amountRows = []
      const costHeaderBase = ['\u7528\u6237ID', '\u5f00\u59cb\u65f6\u95f4', '\u7ed3\u675f\u65f6\u95f4', '\u6a21\u578b', '\u6a21\u578b\u540d\u79f0']
      const amountHeader = ['\u7528\u6237ID', '\u5f00\u59cb\u65f6\u95f4', '\u7ed3\u675f\u65f6\u95f4', '\u6a21\u578b', '\u6a21\u578b\u540d\u79f0', 'API Key \u540d\u79f0', 'API Key', '\u7c7b\u578b', '\u5355\u4ef7', '\u6570\u91cf']
      for (const row of source) {
        const date = String(row && row.date || '')
        if (!/^\d{4}-\d{2}-\d{2}( \d{2}:00)?$/.test(date)) continue
        const model = String(row && row.modelName || '').trim() || '\u672a\u547d\u540d\u6a21\u578b'
        const displayModel = consoleUsageDisplayModel(model, modelDisplayNameByName)
        const tokenName = String(row && row.tokenName || '').trim() || '\u672a\u547d\u540d API Key'
        const tokens = Number(row && row.tokens) || 0
        const total = Number(row && row.totalCny) || 0
        const cashRaw = Number(row && row.cashCny)
        const giftRaw = Number(row && row.giftCny)
        const cash = Number.isFinite(cashRaw) ? cashRaw : total
        const gift = Number.isFinite(giftRaw) ? giftRaw : 0
        const seconds = Number(row && row.seconds) || 0
        const boundary = consoleUsageBoundaries(date)
        if (cash > 0 || gift > 0) {
          const key = date + '|' + model
          const existing = costMap.get(key) || { date, model, displayModel, start: boundary.start, end: boundary.end, cash: 0, gift: 0 }
          existing.cash += cash
          existing.gift += gift
          costMap.set(key, existing)
        }
        const prompt = Number(row && row.promptTokens) || 0
        const completion = Number(row && row.completionTokens) || 0
        const cached = Number(row && row.cachedTokens) || 0
        const inputHit = Math.min(Math.max(cached, 0), Math.max(prompt, 0))
        const inputMiss = prompt > 0 ? Math.max(0, prompt - inputHit) : tokens
        const outputTokens = completion
        const tokenTotal = inputHit + inputMiss + outputTokens
        const blendedPrice = tokenTotal > 0 ? total / tokenTotal : 0
        const inputPrice = Number(row && row.inputPriceCny) > 0 ? Number(row.inputPriceCny) : blendedPrice
        const cachedPrice = Number(row && row.cachedPriceCny) > 0 ? Number(row.cachedPriceCny) : blendedPrice
        const outputPrice = Number(row && row.outputPriceCny) > 0 ? Number(row.outputPriceCny) : blendedPrice
        const maskedKey = maskedKeyByName && typeof maskedKeyByName.get === 'function' ? maskedKeyByName.get(tokenName) || '' : ''
        const pushTokenRow = (type, amount, price) => {
          if (!(amount > 0)) return
          amountRows.push([userId, boundary.start, boundary.end, model, displayModel, tokenName, maskedKey, consoleUsageCsvTypeLabel(type), consoleCsvFixed(price), amount])
        }
        amountRows.push([userId, boundary.start, boundary.end, model, displayModel, tokenName, maskedKey, consoleUsageCsvTypeLabel('request_count'), '', Number(row && row.requests) || 0])
        pushTokenRow('input_cache_hit_tokens', inputHit, cachedPrice)
        pushTokenRow('input_cache_miss_tokens', inputMiss, inputPrice)
        pushTokenRow('output_tokens', outputTokens, outputPrice)
        if (seconds > 0) {
          amountRows.push([userId, boundary.start, boundary.end, model, displayModel, tokenName, maskedKey, consoleUsageCsvTypeLabel('seconds'), total > 0 ? consoleCsvFixed(total / seconds) : '', seconds])
        }
      }
      const costRows = [...costMap.values()].sort((left, right) => left.date.localeCompare(right.date) || left.model.localeCompare(right.model))
      const hasGift = costRows.some(row => Number(row.gift) > 0)
      const costHeader = hasGift
        ? [...costHeaderBase, '\u73b0\u91d1\u5b9e\u4ed8', '\u8d60\u9001\u4f59\u989d', '\u6d88\u8d39\u5408\u8ba1']
        : [...costHeaderBase, '\u6d88\u8d39\u91d1\u989d']
      const costLines = costRows.map(row => {
        const base = [userId, row.start, row.end, row.model, row.displayModel]
        const total = Number(row.cash) + Number(row.gift)
        return hasGift
          ? [...base, consoleCsvFixed(row.cash), consoleCsvFixed(row.gift), consoleCsvFixed(total)]
          : [...base, consoleCsvFixed(total)]
      })
      return { costCsv: consoleCsv(costHeader, costLines), amountCsv: consoleCsv(amountHeader, amountRows) }
    }

    function consoleUtf8Bytes(text) {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(text))
      const encoded = unescape(encodeURIComponent(String(text)))
      const bytes = new Uint8Array(encoded.length)
      for (let index = 0; index < encoded.length; index += 1) bytes[index] = encoded.charCodeAt(index)
      return bytes
    }

    const CONSOLE_ZIP_CRC_TABLE = (() => {
      const table = new Uint32Array(256)
      for (let index = 0; index < 256; index += 1) {
        let value = index
        for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
        table[index] = value >>> 0
      }
      return table
    })()

    function consoleZipCrc32(bytes) {
      let crc = 0xffffffff
      for (let index = 0; index < bytes.length; index += 1) crc = CONSOLE_ZIP_CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8)
      return (crc ^ 0xffffffff) >>> 0
    }

    function consoleZipU16(value) { return [value & 0xff, (value >>> 8) & 0xff] }
    function consoleZipU32(value) { return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff] }
    function consoleZipConcat(parts) {
      const total = parts.reduce((sum, part) => sum + part.length, 0)
      const out = new Uint8Array(total)
      let offset = 0
      for (const part of parts) { out.set(part, offset); offset += part.length }
      return out
    }

    /** Minimal store-only ZIP (UTF-8 names), matching web buildZip for cost/amount CSVs. */
    function consoleBuildZip(files) {
      const encoder = consoleUtf8Bytes
      const entries = asArray(files).map(file => {
        const name = encoder(file.name)
        const data = encoder(file.content)
        return { name, data, crc: consoleZipCrc32(data) }
      })
      const localParts = []
      const centralParts = []
      let offset = 0
      for (const entry of entries) {
        const local = new Uint8Array(30 + entry.name.length + entry.data.length)
        local.set([0x50, 0x4b, 0x03, 0x04], 0)
        local.set(consoleZipU16(20), 4)
        local.set(consoleZipU16(0x0800), 6)
        local.set(consoleZipU16(0), 8)
        local.set(consoleZipU16(0), 10)
        local.set(consoleZipU16(0), 12)
        local.set(consoleZipU32(entry.crc), 14)
        local.set(consoleZipU32(entry.data.length), 18)
        local.set(consoleZipU32(entry.data.length), 22)
        local.set(consoleZipU16(entry.name.length), 26)
        local.set(consoleZipU16(0), 28)
        local.set(entry.name, 30)
        local.set(entry.data, 30 + entry.name.length)
        localParts.push(local)
        const central = new Uint8Array(46 + entry.name.length)
        central.set([0x50, 0x4b, 0x01, 0x02], 0)
        central.set(consoleZipU16(20), 4)
        central.set(consoleZipU16(20), 6)
        central.set(consoleZipU16(0x0800), 8)
        central.set(consoleZipU16(0), 10)
        central.set(consoleZipU16(0), 12)
        central.set(consoleZipU16(0), 14)
        central.set(consoleZipU32(entry.crc), 16)
        central.set(consoleZipU32(entry.data.length), 20)
        central.set(consoleZipU32(entry.data.length), 24)
        central.set(consoleZipU16(entry.name.length), 28)
        central.set(consoleZipU16(0), 30)
        central.set(consoleZipU16(0), 32)
        central.set(consoleZipU16(0), 34)
        central.set(consoleZipU16(0), 36)
        central.set(consoleZipU32(0), 38)
        central.set(consoleZipU32(offset), 42)
        central.set(entry.name, 46)
        centralParts.push(central)
        offset += local.length
      }
      const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
      const end = new Uint8Array(22)
      end.set([0x50, 0x4b, 0x05, 0x06], 0)
      end.set(consoleZipU16(0), 4)
      end.set(consoleZipU16(0), 6)
      end.set(consoleZipU16(entries.length), 8)
      end.set(consoleZipU16(entries.length), 10)
      end.set(consoleZipU32(centralSize), 12)
      end.set(consoleZipU32(offset), 16)
      end.set(consoleZipU16(0), 20)
      return consoleZipConcat([...localParts, ...centralParts, end])
    }

    function consoleBuildUsageExportZipFilename(startDate, endDate) {
      return 'usage_data_' + startDate + '_' + endDate + '.zip'
    }

    /** Download raw bytes through a Blob URL; never appends anything to the page body. */
    function consoleDownloadBytesFile(filename, bytes, mime) {
      try {
        const BlobCtor = (win && win.Blob) || (typeof Blob !== 'undefined' ? Blob : undefined)
        const UrlCtor = (win && (win.URL || win.webkitURL)) || (typeof URL !== 'undefined' ? URL : undefined)
        const doc = (win && win.document) || (typeof document !== 'undefined' ? document : undefined)
        if (!BlobCtor || !UrlCtor || typeof UrlCtor.createObjectURL !== 'function' || !doc || typeof doc.createElement !== 'function') return false
        const blob = new BlobCtor([bytes], { type: mime || 'application/octet-stream' })
        const url = UrlCtor.createObjectURL(blob)
        const link = doc.createElement('a')
        link.href = url
        link.download = filename
        link.rel = 'noopener'
        link.style.display = 'none'
        if (typeof link.click !== 'function') {
          if (typeof UrlCtor.revokeObjectURL === 'function') UrlCtor.revokeObjectURL(url)
          return false
        }
        link.click()
        if (typeof UrlCtor.revokeObjectURL === 'function') {
          try { UrlCtor.revokeObjectURL(url) } catch { /* best-effort */ }
        }
        return true
      } catch {
        return false
      }
    }

    function consoleChipList(values) {
      const list = asArray(values).filter(value => value !== undefined && value !== null && String(value).length > 0)
      if (list.length === 0) return '\u2014'
      return h(
        'span',
        { className: 'cxts-hub-console-chips' },
        list.map((value, index) => h('span', { key: index + ':' + String(value), className: 'cxts-hub-chip' }, String(value))),
      )
    }

    function OverviewTab(props) {
      const t = props.t
      const controller = props.controller
      const status = props.status
      const catalog = props.catalog
      const store = props.console
      const consoleState = props.consoleState || CONSOLE_FALLBACK_STATE
      const onNavigate = typeof props.onNavigate === 'function' ? props.onNavigate : () => {}
      const model = controller.model
      const phase = status ? asString(status.phase) || 'signedOut' : model.loading ? 'loading' : 'error'
      const signedIn = phase === 'signedIn'
      const expired = phase === 'expired'
      const account = accountBadge(t, status)
      const busy = model.busy
      const overview = useConsoleHostData(signedIn, 'console-overview', { days: 7 }, 'overview')
      const data = asRecord(overview.data)
      const today = asRecord(data.today)
      const balance = asRecord(data.balance)
      const overviewUser = asRecord(data.user)
      const series = asArray(data.series).map(item => asRecord(item))
      const overviewReady = signedIn && Boolean(overview.data)
      const overviewLoading = signedIn && overview.loading && !overview.data
      const username = signedIn
        ? (status && status.user && asString(status.user.username)) || asString(overviewUser.username) || ''
        : ''
      const initial = username ? username.slice(0, 1).toUpperCase() : '\u2014'
      const trendRows = series.map(item => ({
        date: asString(item.date) || '',
        label: consoleShortDate(item.date),
        value: asNumber(item.amount_cny) || 0,
        meta:
          studioFormat(t, 'overviewTrendMetaRequests', { count: formatStatCount(item.requests) }) +
          ' \u00b7 ' +
          studioFormat(t, 'overviewTrendMetaTokens', { count: formatStatCount(item.total_tokens) }),
      }))
      const totalSpend = trendRows.reduce((sum, row) => sum + row.value, 0)

      const kpiCards = [
        ['overviewKpiRequests', overviewReady ? formatStatCount(today.requests) : '\u2014', ''],
        ['overviewKpiTokens', overviewReady ? formatStatCount(today.total_tokens) : '\u2014', ''],
        ['overviewKpiCacheHit', overviewReady ? consoleCacheHitRate(today) : '\u2014', 'overviewKpiCacheFormula'],
        ['overviewKpiCost', overviewReady ? consoleFormatCny(today.amount_cny) : '\u2014', ''],
      ].map(item =>
        h(
          'div',
          { key: item[0], className: 'cxts-hub-console-kpi' },
          h(
            'span',
            { className: 'cxts-hub-console-kpi-label' },
            t(item[0]),
            item[2] ? HelpTip({ text: t(item[2]) }) : null,
          ),
          h('span', { className: 'cxts-hub-console-kpi-value' }, item[1]),
        ),
      )

      const accountRows = []
      if (signedIn) {
        accountRows.push(
          Row({ label: t('signedUser'), value: username || t('signedUserUnavailable') }),
          Row({ label: t('signedRole'), value: roleLabel(t, status) }),
        )
      }
      const accountNotices = []
      if (model.error) {
        accountNotices.push(
          h('p', { key: 'error', className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, describeFailure(t, model.error)),
        )
      }
      if (signedIn && status && status.notice) {
        const noticeText = describeNotice(t, status.notice)
        if (noticeText) accountNotices.push(h('p', { key: 'notice', className: 'cxts-hub-notice', role: 'status' }, noticeText))
      }
      if (expired && status && status.notice) {
        const noticeText = describeNotice(t, status.notice)
        if (noticeText) {
          accountNotices.push(
            h('p', { key: 'notice', className: 'cxts-hub-notice cxts-hub-notice--error', role: 'status' }, noticeText),
          )
        }
      }
      if (model.warning) {
        accountNotices.push(h('p', { key: 'warning', className: 'cxts-hub-notice', role: 'status' }, t('noticeLogoutWarning')))
      }
      let accountHint = null
      if (phase === 'loading') accountHint = t('accountHintLoading')
      else if (phase === 'signedOut') accountHint = t('overviewAccountSignedOut')
      else if (phase === 'expired') accountHint = t('accountHintExpired')
      else if (phase === 'disabled') accountHint = t('accountHintDisabled')
      else if (phase === 'unavailable') accountHint = t('accountHintUnavailable')
      else if (phase === 'error') accountHint = t('accountHintError')

      const accountActions = [
        actionButton(
          {
            name: 'overviewRefreshStatus',
            disabled: Boolean(busy),
            onClick: () => {
              if (busy) return
              if (signedIn) controller.refreshProfile()
              else controller.reload()
            },
          },
          busy === 'refresh' ? t('refreshingStatus') : t('refreshStatus'),
        ),
      ]
      if (signedIn || expired) {
        accountActions.push(
          actionButton(
            { variant: 'danger', name: 'overviewLogout', disabled: busy === 'logout', onClick: controller.logout },
            busy === 'logout' ? t('loggingOut') : t('logout'),
          ),
        )
      }
      if (!signedIn) {
        accountActions.push(
          actionButton({ variant: 'primary', name: 'overviewGoLogin', onClick: () => onNavigate('account') }, t('overviewGoLogin')),
        )
      }

      const accountCard = h(
        'section',
        { className: 'cxts-hub-console-card' },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('overviewAccountTitle')),
          h(Badge, { tone: account[1] }, account[0]),
        ),
        h(
          'div',
          { className: 'cxts-hub-console-account-identity' },
          h(
            'span',
            { className: 'cxts-hub-console-avatar', 'aria-hidden': 'true' },
            h(
              'svg',
              {
                className: 'cxts-hub-console-avatar-svg',
                viewBox: '0 0 38 38',
                width: 38,
                height: 38,
                'aria-hidden': 'true',
                focusable: 'false',
              },
              h('circle', { cx: 19, cy: 19, r: 18.5, className: 'cxts-hub-console-avatar-bg' }),
              h('text', { x: 19, y: 24.2, textAnchor: 'middle', className: 'cxts-hub-console-avatar-text' }, initial),
            ),
          ),
          h(
            'div',
            { className: 'cxts-hub-console-account-meta' },
            h('div', { className: 'cxts-hub-console-account-name' }, signedIn && username ? username : account[0]),
            h(
              'div',
              { className: 'cxts-hub-console-account-sub' },
              signedIn ? t('overviewPermanentLoginHint') : t('accountSection'),
            ),
          ),
        ),
        accountHint ? h('p', { className: 'cxts-hub-hint' }, accountHint) : null,
        accountNotices.length > 0 ? h('div', { className: 'cxts-hub-console-notices' }, accountNotices) : null,
        accountRows.length > 0 ? h('div', { className: 'cxts-hub-rows' }, accountRows) : null,
        h('div', { className: 'cxts-hub-actions' }, accountActions),
      )

      const giftValue = asNumber(balance.gift_quota_cny)
      const giftVisible = giftValue !== undefined && giftValue > 0
      const giftExpiry = formatMoment(balance.gift_quota_expires_at)
      const usageAssets = [
        h(UsageAssetCard, {
          key: 'quota',
          kind: 'quota',
          label: t('overviewBalanceQuota'),
          help: t('usageBalanceHelp'),
          helpInteractive: true,
          leaveDelay: 3000,
          helpContent: usageBalanceHelpContent(t, consoleApiBase(consoleState)),
          value: overviewReady ? consoleFormatUsageCardCny(balance.quota_cny) : '\u2014',
        }),
        h(UsageAssetCard, {
          key: 'used',
          kind: 'total-spend',
          label: t('overviewBalanceUsed'),
          value: overviewReady ? consoleFormatUsageCardCny(balance.used_quota_cny) : '\u2014',
        }),
      ]
      if (giftVisible) {
        usageAssets.push(
          h(UsageAssetCard, {
            key: 'gift',
            kind: 'gift',
            label: t('overviewBalanceGift'),
            help: t('usageGiftHelp'),
            helpInteractive: true,
            leaveDelay: 1200,
            value: overviewReady ? consoleFormatUsageCardCny(balance.gift_quota_cny) : '\u2014',
            caption: giftExpiry !== '\u2014' ? studioFormat(t, 'usageGiftExpiry', { date: giftExpiry }) : '',
          }),
        )
      }
      const usageCard = h(
        'section',
        { className: 'cxts-hub-console-card cxts-hub-usage-card' },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('overviewBalanceTitle')),
          actionButton({ variant: 'ghost', name: 'overviewUsageDetails', onClick: () => onNavigate('usage') }, t('overviewTrendDetails')),
        ),
        h(
          'div',
          { className: 'cxts-hub-usage-assets-grid' + (giftVisible ? ' cxts-hub-usage-assets-grid--three' : '') },
          usageAssets,
        ),
        !signedIn ? h('p', { className: 'cxts-hub-hint' }, t('overviewSignedOutBalance')) : null,
        overviewLoading
          ? h(
              'p',
              { className: 'cxts-hub-hint cxts-hub-loading-inline', role: 'status' },
              spinnerIcon(14),
              t('overviewLoading'),
            )
          : null,
      )

      const serviceBusy = key => consoleState.loading === true || Boolean(consoleState.pendingKeys && consoleState.pendingKeys[key]) || consoleState.savingKey === key
      const serviceEnabled = key => (consoleState.settings ? consoleState.settings[key] !== false : true)
      async function toggleServiceSetting(key) {
        if (serviceBusy(key)) return
        if (!store || typeof store.saveSetting !== 'function') return
        await store.saveSetting(key, !serviceEnabled(key))
      }
      const serviceSwitches = [
        {
          key: 'catalogEnabled',
          name: 'overviewCatalogSyncSwitch',
          title: t('catalogSection'),
          hint: t('catalogSwitchHint'),
          description: t('overviewServiceCatalogDesc'),
        },
        {
          key: 'showModelDiscount',
          name: 'overviewFeatureModelDiscountToggle',
          title: t('featureModelDiscountTitle'),
          hint: t('featureModelDiscountHint'),
          description: t('overviewServiceDiscountDesc'),
        },
        {
          key: 'showComposerAccount',
          name: 'overviewFeatureComposerAccountToggle',
          title: t('featureComposerAccountTitle'),
          hint: t('featureComposerAccountHint'),
          description: t('overviewServiceComposerDesc'),
        },
      ]
      const serviceRows = serviceSwitches.map(item => {
        const enabled = serviceEnabled(item.key)
        return h(
          'div',
          { key: item.key, className: 'cxts-hub-overview-service-row' },
          h(
            'div',
            { className: 'cxts-hub-overview-service-copy' },
            h(
              'div',
              { className: 'cxts-hub-overview-service-title' },
              item.title,
              HelpTip({ text: item.hint }),
            ),
            h('p', { className: 'cxts-hub-overview-service-desc' }, item.description),
          ),
          h(
            'button',
            {
              type: 'button',
              role: 'switch',
              name: item.name,
              className: 'cxts-hub-console-switch',
              'aria-checked': enabled ? 'true' : 'false',
              'aria-label': item.title,
              disabled: serviceBusy(item.key),
              onClick: () => toggleServiceSetting(item.key),
            },
            h(
              'span',
              { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
              h('span', { className: 'cxts-hub-console-switch-knob' }),
            ),
            h('span', { className: 'cxts-hub-console-switch-label' }, enabled ? t('appearanceOn') : t('appearanceOff')),
          ),
        )
      })
      const serviceCard = h(
        'section',
        { className: 'cxts-hub-console-card cxts-hub-overview-service-card' },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('overviewServiceTitle')),
        ),
        h('div', { className: 'cxts-hub-overview-service-list' }, serviceRows),
        consoleState.saveError
          ? h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
              describeFailure(t, consoleState.saveError, CONSOLE_SAVE_ERROR_KEYS),
            )
          : null,
        consoleState.error
          ? h(
              'p',
              { className: 'cxts-hub-notice', role: 'status' },
              t('overviewSettingsFallback') + ' ' + describeFailure(t, consoleState.error),
            )
          : null,
      )

      const updatedAt = data.updated_at
      const overviewToolbar = h(
        'div',
        { className: 'cxts-hub-console-toolbar' },
        h(
          'p',
          { className: 'cxts-hub-console-meta' },
          overviewLoading
            ? t('overviewLoading')
            : signedIn
              ? updatedAt !== undefined && updatedAt !== null && updatedAt !== ''
                ? t('overviewUpdatedAt') + ' ' + formatMoment(updatedAt)
                : ''
              : t('overviewSignedOutKpi'),
        ),
        h(
          'div',
          { className: 'cxts-hub-console-toolbar-actions' },
          signedIn
            ? actionButton(
                { variant: 'ghost', name: 'overviewRefresh', disabled: overview.loading, onClick: overview.reload },
                overview.loading ? t('overviewRefreshing') : t('overviewRefresh'),
              )
            : null,
        ),
      )

      let trendBody
      if (!signedIn) {
        trendBody = h(ConsoleEmptyState, { title: t('overviewSignedOutTrend') })
      } else if (overview.error) {
        trendBody = h(
          'div',
          { className: 'cxts-hub-console-inline-alert', role: 'alert' },
          h('p', { className: 'cxts-hub-notice cxts-hub-notice--error' }, t('overviewLoadError') + ' ' + describeFailure(t, overview.error)),
          actionButton({ variant: 'ghost', name: 'overviewRetry', onClick: overview.reload }, t('overviewRetry')),
        )
      } else if (overviewLoading) {
        trendBody = h(ConsoleEmptyState, { loading: true, title: t('overviewLoading') })
      } else if (trendRows.length === 0) {
    trendBody = h(ConsoleEmptyState, { plain: true, title: t('commonNoData') })
      } else {
        trendBody = h(
          'div',
          { className: 'cxts-hub-console-chart-wrap' },
          h(SpendBarChart, {
            t,
            rows: trendRows,
            unit: 'money',
            chartId: 'overview-spend',
            label: t('overviewTrendChartLabel'),
          }),
        )
      }
      const trendCard = h(
        'section',
        { className: 'cxts-hub-console-card cxts-hub-usage-trend-card' },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h(
            'div',
            { className: 'cxts-hub-console-card-heading cxts-hub-spend-heading' },
            h('h2', { className: 'cxts-hub-console-card-title' }, t('overviewTrendTitle')),
            h(
              'p',
              { className: 'cxts-hub-console-card-sub cxts-hub-spend-total' },
              t('usageKpiCost') + ' ' + (trendRows.length > 0 ? consoleFormatCny(totalSpend) : '\u2014'),
            ),
          ),
          actionButton({ variant: 'ghost', name: 'overviewTrendDetails', onClick: () => onNavigate('usage') }, t('overviewTrendDetails')),
        ),
        trendBody,
      )

      return h(
        'div',
        { className: 'cxts-hub-console-stack' },
        h('div', { className: 'cxts-hub-console-kpis' }, kpiCards),
        overviewToolbar,
        h(
          'div',
          { className: 'cxts-hub-console-overview-grid' },
          h('div', { className: 'cxts-hub-console-col' }, accountCard),
          h('div', { className: 'cxts-hub-console-col' }, usageCard),
        ),
        serviceCard,
        trendCard,
      )
    }

    function UsageTab(props) {
      const t = props.t
      const status = props.status
      const consoleState = props.consoleState || CONSOLE_FALLBACK_STATE
      const onOpenAccount = typeof props.onOpenAccount === 'function' ? props.onOpenAccount : () => {}
      const signedIn = Boolean(status && status.phase === 'signedIn')
      const [days, setDays] = useState(30)
      const [selectedKey, setSelectedKey] = useState('all')
      const [chartDimension, setChartDimension] = useState('model')
      const [exportState, setExportState] = useState('')
      const usage = useConsoleHostData(signedIn, 'console-usage', { days }, days)
      const balanceQuery = useConsoleHostData(signedIn, 'console-overview', { days: 1 }, 'usage-balance')
      const directoryQuery = useConsoleHostData(signedIn, 'console-models', {}, 'usage-directory')
      const data = asRecord(usage.data)
      const rawTotals = asRecord(data.totals)
      const rawDaily = asArray(data.daily).map(item => asRecord(item))
      const rawModels = asArray(data.models).map(item => asRecord(item))
      const rawDailyModels = asArray(data.daily_models).map(item => asRecord(item))
      const tokenModels = asArray(data.token_models).map(item => asRecord(item))
      const apiKeys = (() => {
        const names = new Set()
        for (const raw of asArray(data.api_keys)) {
          const name = asString(raw).trim()
          if (name) names.add(name)
        }
        for (const row of tokenModels) {
          const name = asString(row.token_name).trim()
          if (name) names.add(name)
        }
        const used = new Set(tokenModels.map(row => asString(row.token_name).trim()).filter(Boolean))
        return [...names].sort((left, right) => {
          const leftUsage = used.has(left) ? 0 : 1
          const rightUsage = used.has(right) ? 0 : 1
          return leftUsage - rightUsage || left.localeCompare(right, 'zh-CN')
        })
      })()
      const filteredUsage =
        selectedKey === 'all' ? null : consoleUsageViewFromTokenModels(data, tokenModels, selectedKey)
      const totals = filteredUsage ? asRecord(filteredUsage.totals) : rawTotals
      const daily = filteredUsage ? asArray(filteredUsage.daily).map(item => asRecord(item)) : rawDaily
      const models = filteredUsage ? asArray(filteredUsage.models).map(item => asRecord(item)) : rawModels
      const dailyModels = filteredUsage
        ? asArray(filteredUsage.daily_models).map(item => asRecord(item))
        : rawDailyModels
      const balanceData = asRecord(balanceQuery.data)
      const balance = asRecord(balanceData.balance)
      const directoryData = asRecord(directoryQuery.data)
      const usageModelNameMap = (() => {
        const map = new Map()
        for (const list of [directoryData.chat_models, directoryData.video_models, directoryData.image_models]) {
          for (const raw of asArray(list)) {
            const item = asRecord(raw)
            const id = asString(item.id) || ''
            const name = asString(item.name) || ''
            if (id && name && !map.has(id)) map.set(id, name)
          }
        }
        return map
      })()
      const loaded = signedIn && Boolean(usage.data) && !usage.loading && !usage.error
      const balanceReady = signedIn && Boolean(balanceQuery.data) && !balanceQuery.loading && !balanceQuery.error
      const dates = daily.map(item => asString(item.date) || '').filter(Boolean)
      const chartDates = dates.length > 0 ? dates : Array.from(new Set(dailyModels.map(item => asString(item.date) || '').filter(Boolean))).sort()
      const displayName = modelId => consoleDirectoryName(directoryData, modelId) || modelId || '\u2014'
      const modelColorOrder = []
      for (const item of [...models, ...dailyModels]) {
        const id = asString(item.model) || ''
        if (id && !modelColorOrder.includes(id)) modelColorOrder.push(id)
      }
      const colorForModel = id => CONSOLE_SPEND_COLORS[Math.max(0, modelColorOrder.indexOf(id)) % CONSOLE_SPEND_COLORS.length]
      const segmentsByDate = new Map()
      for (const entry of dailyModels) {
        const date = asString(entry.date) || ''
        const model = asString(entry.model) || ''
        const amount = asNumber(entry.amount_cny) || 0
        if (!date || !model || !(amount > 0)) continue
        const list = segmentsByDate.get(date) || []
        list.push({ name: displayName(model), value: amount, color: colorForModel(model) })
        segmentsByDate.set(date, list)
      }
      const keyColorOrder = []
      const keySegmentsByDate = new Map()
      for (const entry of tokenModels) {
        const tokenName = asString(entry.token_name).trim()
        if (!tokenName) continue
        if (selectedKey !== 'all' && tokenName !== selectedKey) continue
        if (!keyColorOrder.includes(tokenName)) keyColorOrder.push(tokenName)
        const date = asString(entry.date) || ''
        const amount = asNumber(entry.amount_cny) || 0
        if (!date || !(amount > 0)) continue
        const list = keySegmentsByDate.get(date) || []
        list.push({
          name: tokenName,
          value: amount,
          color: CONSOLE_SPEND_COLORS[Math.max(0, keyColorOrder.indexOf(tokenName)) % CONSOLE_SPEND_COLORS.length],
        })
        keySegmentsByDate.set(date, list)
      }
      const trendRows = chartDates.map(date => {
        const dailyRow = daily.find(item => (asString(item.date) || '') === date) || {}
        if (chartDimension === 'apiKey') {
          const segments = keySegmentsByDate.get(date) || []
          const value = segments.reduce((sum, segment) => sum + segment.value, 0)
          return { date, label: consoleShortDate(date), value, segments }
        }
        const amount = asNumber(dailyRow.amount_cny) || 0
        let segments = segmentsByDate.get(date) || []
        const segmentSum = segments.reduce((sum, segment) => sum + segment.value, 0)
        if (segments.length > 0 && amount - segmentSum > 0.000001) {
          segments = [...segments, { name: t('usageOtherSegment'), value: amount - segmentSum, color: '#C9B9A8' }]
        }
        return { date, label: consoleShortDate(date), value: amount, segments }
      })
      const chartHasData = trendRows.some(row => row.value > 0)
      const hasUsage = loaded && ((asNumber(totals.requests) || 0) > 0 || models.length > 0 || chartHasData)
      const rangeOptions = [
        [1, 'usageRange1'],
        [7, 'usageRange7'],
        [30, 'usageRange30'],
        [90, 'usageRange90'],
      ]

      function changeRange(value) {
        if (value === days) return
        setDays(value)
        setExportState('')
      }
      function changeApiKey(value) {
        setSelectedKey(asString(value) || 'all')
        setExportState('')
      }
      function reloadUsage() {
        if (!signedIn) return
        setExportState('')
        usage.reload()
      }
      async function exportCsv() {
        if (!loaded || dailyModels.length === 0) return
        setExportState('')
        try {
          // Refresh key masks at export time (same name -> masked key mapping as
          // the web usage page's /api/token/ load); waiting for it avoids a stale
          // empty mapping on the first click. Failure falls back to blank masks.
          const maskedKeyByName = new Map()
          try {
            const keysResult = await hostCommand('studio-api-keys', {})
            if (keysResult.ok) {
              for (const raw of asArray(asRecord(keysResult.data).data)) {
                const item = asRecord(raw)
                const name = asString(item.name) || ''
                const key = asString(item.key) || ''
                if (name && !maskedKeyByName.has(name)) maskedKeyByName.set(name, key)
              }
            }
          } catch {
            // Mask mapping is best-effort, mirroring the web usage page.
          }
          const exportRows = consoleUsageExportRows(data, tokenModels, rawDailyModels, selectedKey)
          const balanceUser = asRecord(balanceData.user)
          const statusUser = asRecord(status && status.user)
          const userId = balanceUser.id !== undefined ? balanceUser.id : statusUser.id !== undefined ? statusUser.id : ''
          const files = buildOfficialUsageCsvFiles({
            rows: exportRows,
            userId,
            maskedKeyByName,
            modelDisplayNameByName: usageModelNameMap,
          })
          const period = asRecord(data.period)
          const dayDates = asArray(data.daily)
            .map(item => asString(asRecord(item).date) || '')
            .filter(Boolean)
            .sort()
          const startDate = asString(period.start) || dayDates[0] || ''
          const endDate = asString(period.end) || dayDates[dayDates.length - 1] || ''
          const zip = consoleBuildZip([
            { name: 'cost-' + startDate + '_' + endDate + '.csv', content: files.costCsv },
            { name: 'amount-' + startDate + '_' + endDate + '.csv', content: files.amountCsv },
          ])
          const ok = consoleDownloadBytesFile(consoleBuildUsageExportZipFilename(startDate, endDate), zip, 'application/zip')
          setExportState(ok ? 'done' : 'failed')
        } catch {
          setExportState('failed')
        }
      }

      const apiBase = consoleApiBase(consoleState)
      const giftValue = asNumber(balance.gift_quota_cny)
      const giftVisible = giftValue !== undefined && giftValue > 0
      const giftExpiry = formatMoment(balance.gift_quota_expires_at)
      const topupLink = h(
        'a',
        {
          className: 'cxts-hub-usage-topup',
          href: apiBase + '/panel/topup',
          target: '_blank',
          rel: 'noopener noreferrer',
          'data-usage-link': 'topup',
        },
        t('usageTopup'),
      )
      const assetCards = [
        h(UsageAssetCard, {
          key: 'quota',
          kind: 'quota',
          label: t('overviewBalanceQuota'),
          help: t('usageBalanceHelp'),
          helpInteractive: true,
          leaveDelay: 3000,
          helpContent: usageBalanceHelpContent(t, apiBase),
          value: balanceReady ? consoleFormatUsageCardCny(balance.quota_cny) : '\u2014',
          action: topupLink,
        }),
        h(UsageAssetCard, {
          key: 'used',
          kind: 'total-spend',
          label: t('overviewBalanceUsed'),
          value: balanceReady ? consoleFormatUsageCardCny(balance.used_quota_cny) : '\u2014',
        }),
      ]
      if (giftVisible) {
        assetCards.push(
          h(UsageAssetCard, {
            key: 'gift',
            kind: 'gift',
            label: t('overviewBalanceGift'),
            help: t('usageGiftHelp'),
            helpInteractive: true,
            leaveDelay: 1200,
            value: balanceReady ? consoleFormatUsageCardCny(balance.gift_quota_cny) : '\u2014',
            caption: giftExpiry !== '\u2014' ? studioFormat(t, 'usageGiftExpiry', { date: giftExpiry }) : '',
          }),
        )
      }

      const rangeSelect = h(ConsoleSelect, {
        name: 'usageRange',
        compact: true,
        className: 'cxts-hub-usage-range-select-field',
        leading: t('usageRangeGroupLabel'),
        label: t('usageRangeGroupLabel'),
        value: String(days),
        disabled: !signedIn,
        options: rangeOptions.map(option => ({ value: String(option[0]), label: t(option[1]) })),
        onChange: value => {
          const next = Number(value)
          if (Number.isFinite(next)) changeRange(next)
        },
      })
      const updatedAt = data.updated_at
      const exportNotice =
        exportState === 'done'
          ? h('p', { className: 'cxts-hub-console-copy-status', role: 'status' }, t('usageCsvExported'))
          : exportState === 'failed'
            ? h('p', { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' }, t('usageCsvFailed'))
            : null
      const filterRow = h(
        'div',
        { className: 'cxts-hub-usage-filter-row' },
        h(
          'div',
          { className: 'cxts-hub-usage-filter-left' },
          rangeSelect,
          h(UsageKeyPicker, {
            t,
            value: selectedKey,
            options: apiKeys,
            onChange: changeApiKey,
          }),
          rangeSelect ? h('span', { className: 'cxts-hub-usage-filter-note' }, t('usageTimezoneNote')) : null,
        ),
        h(
          'div',
          { className: 'cxts-hub-usage-filter-actions' },
          loaded && updatedAt !== undefined && updatedAt !== null && updatedAt !== ''
            ? h('span', { className: 'cxts-hub-console-meta' }, t('usageUpdatedAt') + ' ' + formatMoment(updatedAt))
            : null,
          actionButton(
            { variant: 'ghost', name: 'usageRefresh', disabled: usage.loading || !signedIn, onClick: reloadUsage },
            t('usageRefresh'),
          ),
          actionButton(
            {
              variant: 'primary',
              name: 'usageExportCsv',
              className: 'cxts-hub-usage-export-btn',
              disabled: !loaded || dailyModels.length === 0,
              onClick: exportCsv,
            },
            t('usageExportCsv'),
          ),
        ),
      )

      const kpiCards = [
        h(UsageAssetCard, {
          key: 'amount',
          kind: 'period-amount',
          label: t('usageKpiCost'),
          value: loaded ? consoleFormatCny(totals.amount_cny) : '\u2014',
        }),
        h(UsageAssetCard, {
          key: 'requests',
          kind: 'period-requests',
          label: t('usageKpiRequests'),
          value: loaded ? formatStatCount(totals.requests) : '\u2014',
        }),
        h(UsageAssetCard, {
          key: 'tokens',
          kind: 'period-tokens',
          label: t('usageKpiTokens'),
          value: loaded ? formatStatCount(totals.total_tokens) : '\u2014',
        }),
      ]
      const trendCard = h(
        'section',
        { className: 'cxts-hub-usage-chart-card cxts-hub-usage-trend-card' },
        h(
          'div',
          { className: 'cxts-hub-usage-chart-head' },
          h(
            'div',
            { className: 'cxts-hub-usage-chart-title-row' },
            h('span', { className: 'cxts-hub-usage-chart-title' }, t('usageChartTitle')),
            h(
              'span',
              { className: 'cxts-hub-usage-chart-total' },
              loaded
                ? consoleFormatCny(
                    chartDimension === 'apiKey'
                      ? trendRows.reduce((sum, row) => sum + row.value, 0)
                      : totals.amount_cny,
                  )
                : '\u2014',
            ),
          ),
          h(
            'div',
            { className: 'cxts-hub-usage-dimension-tabs', role: 'tablist', 'aria-label': t('usageChartTitle') },
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                name: 'usageTrendDimension-model',
                'aria-selected': chartDimension === 'model' ? 'true' : 'false',
                className: 'cxts-hub-usage-dimension-tab' + (chartDimension === 'model' ? ' is-active' : ''),
                onClick: () => setChartDimension('model'),
              },
              t('usageTrendByModel'),
            ),
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                name: 'usageTrendDimension-apiKey',
                'aria-selected': chartDimension === 'apiKey' ? 'true' : 'false',
                className: 'cxts-hub-usage-dimension-tab' + (chartDimension === 'apiKey' ? ' is-active' : ''),
                onClick: () => setChartDimension('apiKey'),
              },
              t('usageTrendByApiKey'),
            ),
          ),
        ),
        chartHasData
          ? h(SpendBarChart, {
              t,
              rows: trendRows,
              unit: 'money',
              chartId: 'usage-spend',
              label: t('usageChartLabel'),
            })
          : h(ConsoleEmptyState, { plain: true, title: t('commonNoData') }),
      )

      const modelBlocks =
        loaded && models.length > 0
          ? h(
              'div',
              { className: 'cxts-hub-usage-models' },
              models.map((modelRow, index) => {
                const modelId = asString(modelRow.model) || ''
                const name = displayName(modelId)
                const secondsModel = consoleIsSecondsBilledModel(modelId)
                const imageModel = consoleIsImageBilledModel(modelId)
                const outputOnlyModel = consoleIsVideoOutputOnlyModel(modelId)
                const modelDaily = new Map(
                  dailyModels
                    .filter(entry => (asString(entry.model) || '') === modelId)
                    .map(entry => [asString(entry.date) || '', entry]),
                )
                const hasModelDaily = modelDaily.size > 0
                const dailyEntry = date => asRecord(modelDaily.get(date) || {})
                const requestRows = chartDates.map(date => {
                  const entry = dailyEntry(date)
                  return { date, label: consoleShortDate(date), value: asNumber(entry.requests) || 0 }
                })

                let rightTitle = t('usageKpiTokens')
                let rightValue = formatStatCount(modelRow.total_tokens)
                let rightChartProps = null

                if (secondsModel) {
                  // Per-second video (MiniMax-H3 / wan3.0-video): right card is "秒" + daily seconds area.
                  const secondsRows = chartDates.map(date => {
                    const entry = dailyEntry(date)
                    return { date, label: consoleShortDate(date), value: asNumber(entry.seconds) || 0 }
                  })
                  let totalSeconds = asNumber(modelRow.seconds)
                  if (totalSeconds === undefined) {
                    totalSeconds = hasModelDaily ? secondsRows.reduce((sum, row) => sum + row.value, 0) : 0
                  }
                  rightTitle = t('usageKpiSeconds')
                  rightValue = formatStatCount(totalSeconds)
                  rightChartProps = {
                    t,
                    rows: secondsRows,
                    unit: 'count',
                    compact: true,
                    shape: 'area',
                    color: CONSOLE_SECONDS_CHART_COLOR,
                    suffix: t('usageKpiSeconds'),
                    seriesLabel: t('usageKpiSeconds'),
                    chartId: 'model-' + index + '-seconds',
                    label: name + ' ' + t('usageKpiSeconds'),
                  }
                } else if (imageModel) {
                  // Per-image model (qwen-image-3.0 / pro): right card is "张" + daily
                  // image-count area; relay stores ~1,000 equivalent prompt tokens per image.
                  const imageRows = chartDates.map(date => {
                    const entry = dailyEntry(date)
                    const explicit = asNumber(entry.images)
                    return {
                      date,
                      label: consoleShortDate(date),
                      value: explicit !== undefined ? explicit : consoleImageCountFromPromptTokens(modelId, entry.prompt_tokens),
                    }
                  })
                  let totalImages = asNumber(modelRow.images)
                  if (totalImages === undefined) {
                    totalImages = hasModelDaily
                      ? imageRows.reduce((sum, row) => sum + row.value, 0)
                      : consoleImageCountFromPromptTokens(modelId, modelRow.prompt_tokens)
                  }
                  rightTitle = t('usageKpiImages')
                  rightValue = formatStatCount(totalImages)
                  rightChartProps = {
                    t,
                    rows: imageRows,
                    unit: 'count',
                    compact: true,
                    shape: 'area',
                    color: CONSOLE_IMAGES_CHART_COLOR,
                    suffix: t('usageKpiImages'),
                    seriesLabel: t('usageKpiImages'),
                    chartId: 'model-' + index + '-images',
                    label: name + ' ' + t('usageKpiImages'),
                  }
                } else if (outputOnlyModel) {
                  // Seedance video-token models: completion/output tokens only; never
                  // invent input or cached segments (even if legacy rows carry fields).
                  const outputRows = chartDates.map(date => {
                    const entry = dailyEntry(date)
                    const value = asNumber(entry.completion_tokens) || 0
                    return {
                      date,
                      label: consoleShortDate(date),
                      value,
                      segments: [{ name: t('usageLegendOutput'), value, color: CONSOLE_SPEND_COLORS[1] }],
                    }
                  })
                  let totalOutput = asNumber(modelRow.completion_tokens)
                  if (totalOutput === undefined) {
                    totalOutput = hasModelDaily
                      ? outputRows.reduce((sum, row) => sum + row.value, 0)
                      : asNumber(modelRow.total_tokens) || 0
                  }
                  rightTitle = t('usageKpiTokens')
                  rightValue = formatStatCount(totalOutput)
                  rightChartProps = {
                    t,
                    rows: outputRows,
                    unit: 'count',
                    compact: true,
                    chartId: 'model-' + index + '-output',
                    label: name + ' ' + t('usageKpiTokens'),
                  }
                } else {
                  const tokenRows = chartDates.map(date => {
                    const entry = dailyEntry(date)
                    const prompt = asNumber(entry.prompt_tokens) || 0
                    const cached = asNumber(entry.cached_tokens) || 0
                    const completion = asNumber(entry.completion_tokens) || 0
                    const total = asNumber(entry.total_tokens)
                    return {
                      date,
                      label: consoleShortDate(date),
                      value: total !== undefined ? total : prompt + completion,
                      segments: [
                        { name: t('usageLegendInput'), value: prompt, color: CONSOLE_SPEND_COLORS[0] },
                        { name: t('usageLegendCached'), value: cached, color: CONSOLE_SPEND_COLORS[2] },
                        { name: t('usageLegendOutput'), value: completion, color: CONSOLE_SPEND_COLORS[1] },
                      ],
                    }
                  })
                  rightChartProps = {
                    t,
                    rows: tokenRows,
                    unit: 'count',
                    compact: true,
                    chartId: 'model-' + index + '-tokens',
                    label: name + ' ' + t('usageKpiTokens'),
                  }
                }

                const usageUnit = secondsModel ? 'seconds' : imageModel ? 'images' : outputOnlyModel ? 'output' : 'tokens'
                return h(
                  'section',
                  {
                    key: modelId + ':' + index,
                    className: 'cxts-hub-usage-model-block',
                    'data-usage-model': modelId,
                    'data-usage-unit': usageUnit,
                  },
                  h(
                    'div',
                    { className: 'cxts-hub-usage-model-head' },
                    h('h3', { className: 'cxts-hub-usage-model-name' }, name),
                  ),
                  h(
                    'div',
                    { className: 'cxts-hub-usage-model-grid' },
                    h(
                      'div',
                      { className: 'cxts-hub-usage-chart-card cxts-hub-usage-model-card' },
                      h(
                        'div',
                        { className: 'cxts-hub-usage-chart-head' },
                        h('span', { className: 'cxts-hub-usage-chart-title' }, t('usageKpiRequests')),
                        h('span', { className: 'cxts-hub-usage-chart-total' }, formatStatCount(modelRow.requests)),
                      ),
                      h(SpendBarChart, {
                        t,
                        rows: requestRows,
                        unit: 'count',
                        chartId: 'model-' + index + '-requests',
                        compact: true,
                        shape: 'area',
                        color: CONSOLE_MODEL_REQUEST_CHART_COLOR,
                        seriesLabel: t('usageModelRequestsSeries'),
                        label: name + ' ' + t('usageKpiRequests'),
                      }),
                    ),
                    h(
                      'div',
                      {
                        className: 'cxts-hub-usage-chart-card cxts-hub-usage-model-card',
                        'data-usage-right-card': usageUnit,
                      },
                      h(
                        'div',
                        { className: 'cxts-hub-usage-chart-head' },
                        h('span', { className: 'cxts-hub-usage-chart-title' }, rightTitle),
                        h('span', { className: 'cxts-hub-usage-chart-total' }, rightValue),
                      ),
                      h(SpendBarChart, rightChartProps),
                    ),
                  ),
                )
              }),
            )
          : null

      let statusBody = null
      if (!signedIn) {
        statusBody = h(
          'div',
          { className: 'cxts-hub-usage-status' },
          h(
            ConsoleEmptyState,
            { title: t('usageNeedSignIn'), hint: t('usageGuestHint') },
            h(
              'div',
              { className: 'cxts-hub-actions' },
              actionButton({ variant: 'primary', name: 'usageGoAccount', onClick: onOpenAccount }, t('overviewGoLogin')),
            ),
          ),
        )
      } else if (usage.error && !usage.data) {
        statusBody = h(
          'div',
          { className: 'cxts-hub-console-inline-alert', role: 'alert' },
          h('p', { className: 'cxts-hub-notice cxts-hub-notice--error' }, t('usageLoadError') + ' ' + describeFailure(t, usage.error)),
          actionButton({ variant: 'ghost', name: 'usageRetry', onClick: reloadUsage }, t('usageRetry')),
        )
      } else if (usage.loading && !usage.data) {
        statusBody = h(ConsoleEmptyState, { loading: true, title: t('usageLoading') })
      } else if (loaded && !hasUsage) {
        statusBody = h(ConsoleEmptyState, { plain: true, title: t('commonNoData') })
      } else {
        statusBody = h(
          'div',
          { className: 'cxts-hub-usage-content' },
          h('div', { className: 'cxts-hub-usage-kpis-grid' }, kpiCards),
          trendCard,
          modelBlocks,
        )
      }

      return h(
        'div',
        { className: 'cxts-hub-console-stack cxts-hub-usage-page' },
        h(
          'div',
          { className: 'cxts-hub-usage-assets-grid cxts-hub-usage-page-assets' + (giftVisible ? ' cxts-hub-usage-assets-grid--three' : '') },
          assetCards,
        ),
        h('hr', { className: 'cxts-hub-usage-divider' }),
        filterRow,
        exportNotice,
        statusBody,
      )
    }

    function ModelsTab(props) {
      const t = props.t
      const status = props.status
      const store = props.console
      const consoleState = props.consoleState || CONSOLE_FALLBACK_STATE
      const onOpenAccount = typeof props.onOpenAccount === 'function' ? props.onOpenAccount : () => {}
      const signedIn = Boolean(status && status.phase === 'signedIn')
      const catalogDisabled = Boolean(consoleState.settings && consoleState.settings.catalogEnabled === false)
      // Public catalog data: guests can read models/pricing and adjust chat
      // model visibility + catalog sync without signing in (0.8.1).
      const modelsQuery = useConsoleHostData(true, 'console-models', {}, 'models')
      const pricingQuery = useConsoleHostData(true, 'console-pricing', {}, 'models-pricing')
      const aliveRef = useRef(true)
      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])
      const [query, setQuery] = useState('')
      const [typeFilter, setTypeFilter] = useState('all')
      const [visibilityFilter, setVisibilityFilter] = useState('all')
      const [selectedId, setSelectedId] = useState('')
      const [visibilitySavingId, setVisibilitySavingId] = useState('')
      const [visibilityError, setVisibilityError] = useState(null)
      const [syncState, setSyncState] = useState({ status: 'idle', data: null, error: null })
      const [draggingId, setDraggingId] = useState('')
      const [dragOverId, setDragOverId] = useState('')
      const [orderSaving, setOrderSaving] = useState(false)
      const [catalogSaving, setCatalogSaving] = useState(false)

      const data = asRecord(modelsQuery.data)
      const pricingState = asRecord(pricingQuery.data)
      const pricingById = asRecord(pricingState.models)
      const savedOrder = normalizeModelOrder(consoleState.settings && consoleState.settings.modelOrder)
      const orderRank = new Map(savedOrder.map((id, index) => [id, index]))
      const chatModels = asArray(data.chat_models)
        .map(item => ({ ...asRecord(item), family: 'chat' }))
        .map((model, index) => ({ model, index }))
        .sort((left, right) => {
          const leftRank = orderRank.has(left.model.id) ? orderRank.get(left.model.id) : Number.MAX_SAFE_INTEGER
          const rightRank = orderRank.has(right.model.id) ? orderRank.get(right.model.id) : Number.MAX_SAFE_INTEGER
          return leftRank - rightRank || left.index - right.index
        })
        .map(entry => entry.model)
      const videoModels = asArray(data.video_models).map(item => ({ ...asRecord(item), family: 'video' }))
      const imageModels = asArray(data.image_models).map(item => ({ ...asRecord(item), family: 'image' }))
      const allModels = [...chatModels, ...videoModels, ...imageModels]
      const provider = asRecord(data.provider)
      const providerText = [asString(provider.display_name), asString(provider.id)].filter(Boolean).join(' \u00b7 ') || '\u2014'
      const releaseId = asString(data.release_id)
      const modelsUpdatedAt = data.updated_at
      const visibility = consoleState.settings ? asRecord(consoleState.settings.modelVisibility) : {}
      const settingsPending = consoleState.loading === true && !consoleState.settings
      const loaded = Boolean(modelsQuery.data) && !modelsQuery.loading && !modelsQuery.error
      const enabledFor = model => (model && model.family === 'chat' ? visibility[model.id] !== false : true)
      const normalizedQuery = query.trim().toLowerCase()
      const filteredModels = allModels.filter(model => {
        if (typeFilter !== 'all' && model.family !== typeFilter) return false
        if (normalizedQuery) {
          const id = (asString(model.id) || '').toLowerCase()
          const name = (asString(model.name) || '').toLowerCase()
          if (!id.includes(normalizedQuery) && !name.includes(normalizedQuery)) return false
        }
        if (visibilityFilter === 'enabled' && !enabledFor(model)) return false
        if (visibilityFilter === 'disabled' && (model.family !== 'chat' || enabledFor(model))) return false
        return true
      })
      const selectedModel = filteredModels.find(model => asString(model.id) === selectedId) || filteredModels[0] || null

      async function runCatalogSync() {
        setSyncState({ status: 'loading', data: null, error: null })
        const result = await hostCommand('console-sync-catalog', {})
        if (!aliveRef.current) return result
        if (result.ok) setSyncState({ status: 'ok', data: result.data, error: null })
        else setSyncState({ status: 'error', data: null, error: result })
        return result
      }
      async function toggleCatalog() {
        if (catalogSaving || settingsPending || !store || typeof store.saveSetting !== 'function') return
        setCatalogSaving(true)
        try {
          await store.saveSetting('catalogEnabled', catalogDisabled)
        } finally {
          if (aliveRef.current) setCatalogSaving(false)
        }
      }
      async function toggleModel(model) {
        if (visibilitySavingId || settingsPending) return
        const id = asString(model && model.id)
        if (!id) return
        if (!store || typeof store.saveModelVisibility !== 'function') {
          setVisibilityError({ code: 'host_unavailable' })
          return
        }
        setVisibilityError(null)
        setVisibilitySavingId(id)
        const result = await store.saveModelVisibility(id, !enabledFor(model))
        if (!aliveRef.current) return
        if (!result || !result.ok) {
          setVisibilityError(result && result.error ? result.error : { code: 'models_save_failed' })
          setVisibilitySavingId('')
          return
        }
        await runCatalogSync()
        if (!aliveRef.current) return
        setVisibilitySavingId('')
      }
      function reloadModels() {
        setVisibilityError(null)
        setSyncState({ status: 'idle', data: null, error: null })
        modelsQuery.reload()
      }
      function startSync() {
        if (syncState.status === 'loading' || visibilitySavingId) return
        void runCatalogSync()
      }

      const orderBusy = orderSaving || Boolean(visibilitySavingId) || settingsPending

      async function persistModelOrder(nextOrder) {
        if (orderBusy) return
        if (!store || typeof store.saveModelOrder !== 'function') {
          setVisibilityError({ code: 'host_unavailable' })
          return
        }
        setVisibilityError(null)
        setOrderSaving(true)
        const result = await store.saveModelOrder(nextOrder)
        if (!aliveRef.current) return
        if (!result || !result.ok) {
          setVisibilityError(result && result.error ? result.error : { code: 'models_order_save_failed' })
          setOrderSaving(false)
          return
        }
        await runCatalogSync()
        if (!aliveRef.current) return
        setOrderSaving(false)
      }

      function moveModel(fromId, toId) {
        if (!fromId || !toId || fromId === toId || orderBusy) return
        const allIds = chatModels.map(model => asString(model.id)).filter(Boolean)
        const fromIndex = allIds.indexOf(fromId)
        const toIndex = allIds.indexOf(toId)
        if (fromIndex < 0 || toIndex < 0) return
        const next = allIds.slice()
        const [moved] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, moved)
        if (next.join('\u0000') === allIds.join('\u0000')) return
        void persistModelOrder(next)
      }

      function moveModelByStep(id, step) {
        if (orderBusy) return
        const allIds = chatModels.map(model => asString(model.id)).filter(Boolean)
        const index = allIds.indexOf(id)
        const target = index + step
        if (index < 0 || target < 0 || target >= allIds.length) return
        moveModel(id, allIds[target])
      }

      function resetModelOrder() {
        if (orderBusy || savedOrder.length === 0) return
        void persistModelOrder([])
      }

      const syncData = asRecord(syncState.data)
      const syncNotices = []
      if (visibilityError) {
        syncNotices.push(
          h(
            'p',
            { key: 'visibility-error', className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
            t('modelsVisibilitySaveFailed') + ' ' + describeFailure(t, visibilityError, MODELS_SAVE_ERROR_KEYS),
          ),
        )
      }
      if (syncState.status === 'ok') {
        const videoCount = syncData.videoModels !== undefined ? syncData.videoModels : syncData.video_models
        const imageCount = syncData.imageModels !== undefined ? syncData.imageModels : syncData.image_models
        syncNotices.push(
          h(
            'p',
            { key: 'sync-ok', className: 'cxts-hub-console-copy-status', role: 'status' },
            studioFormat(t, 'modelsSyncDone', {
              chat: consoleSyncCount(syncData.models),
              video: consoleSyncCount(videoCount),
              image: consoleSyncCount(imageCount),
            }),
          ),
        )
      } else if (syncState.status === 'error') {
        syncNotices.push(
          h(
            'p',
            { key: 'sync-error', className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
            t('modelsSyncFailed') + ' ' + describeFailure(t, syncState.error, MODELS_SYNC_ERROR_KEYS),
          ),
        )
      }

      const header = h(
        'div',
        { className: 'cxts-hub-console-card-head' },
        h(
          'div',
          { className: 'cxts-hub-console-card-heading' },
          h(
            'h2',
            { className: 'cxts-hub-console-card-title' },
            t('consoleTabModels'),
            HelpTip({ text: t('modelsGuestNote') + ' ' + t('modelsVisibilityHint') }),
          ),
          h('p', { className: 'cxts-hub-console-card-sub' }, t('modelsHintPhaseB')),
          loaded
            ? h(
                'span',
                { className: 'cxts-hub-console-meta' },
                studioFormat(t, 'modelsCounts', {
                  chat: chatModels.length,
                  video: videoModels.length,
                  image: imageModels.length,
                }),
              )
            : null,
        ),
        h(
          'div',
          { className: 'cxts-hub-console-card-head-actions' },
          orderSaving ? badge({ tone: 'muted' }, t('modelsOrderSaving')) : null,
          visibilitySavingId ? badge({ tone: 'muted' }, t('appearanceSaving')) : null,
          modelsQuery.loading ? badge({ tone: 'muted' }, t('studioBadgeLoading')) : null,
          chatModels.length > 1
            ? actionButton(
                {
                  variant: 'ghost',
                  name: 'modelsResetOrder',
                  disabled: savedOrder.length === 0 || orderBusy,
                  onClick: resetModelOrder,
                },
                t('modelsResetOrder'),
              )
            : null,
          actionButton(
            { variant: 'ghost', name: 'modelsReload', disabled: modelsQuery.loading, onClick: reloadModels },
            t('modelsReload'),
          ),
          actionButton(
            {
              variant: 'secondary',
              name: 'modelsSyncCatalog',
              disabled: syncState.status === 'loading' || Boolean(visibilitySavingId) || catalogDisabled,
              title: catalogDisabled ? t('catalogDisabled') : undefined,
              onClick: startSync,
            },
            syncState.status === 'loading' ? t('modelsSyncing') : t('modelsSyncCatalog'),
          ),
        ),
      )

      const catalogBusy =
        catalogSaving || settingsPending || consoleState.saving === true || consoleState.loading === true
      const catalogControl = h(
        'div',
        { className: 'cxts-hub-console-sync-row' },
        h(
          'div',
          { className: 'cxts-hub-console-sync-copy' },
          h('span', { className: 'cxts-hub-console-sync-title' }, t('catalogSection')),
          HelpTip({ text: t('catalogSwitchHint') }),
        ),
        h(
          'button',
          {
            type: 'button',
            role: 'switch',
            name: 'catalogSyncSwitch',
            className: 'cxts-hub-console-switch',
            'aria-checked': catalogDisabled ? 'false' : 'true',
            'aria-label': t('catalogSwitch'),
            disabled: catalogBusy,
            onClick: toggleCatalog,
          },
          h(
            'span',
            { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
            h('span', { className: 'cxts-hub-console-switch-knob' }),
          ),
          h(
            'span',
            { className: 'cxts-hub-console-switch-label' },
            catalogDisabled ? t('catalogDisabled') : t('catalogEnabled'),
          ),
        ),
      )
      const catalogNotice = consoleState.saveError
        ? h(
            'p',
            { className: 'cxts-hub-console-inline-alert', role: 'alert' },
            describeFailure(t, consoleState.saveError, CONSOLE_SAVE_ERROR_KEYS),
          )
        : null

      if (modelsQuery.loading && !modelsQuery.data) {
        return h(
          'div',
          { className: 'cxts-hub-console-stack' },
          h(
            'section',
            { className: 'cxts-hub-console-card' },
            header,
            catalogControl,
            catalogNotice,
            h(ConsoleEmptyState, { loading: true, title: t('modelsLoading') }),
          ),
        )
      }

      if (modelsQuery.error && !modelsQuery.data) {
        return h(
          'div',
          { className: 'cxts-hub-console-stack' },
          h(
            'section',
            { className: 'cxts-hub-console-card' },
            header,
            catalogControl,
            catalogNotice,
            h(
              'div',
              { className: 'cxts-hub-console-inline-alert', role: 'alert' },
              h('p', { className: 'cxts-hub-notice cxts-hub-notice--error' }, t('modelsLoadError') + ' ' + describeFailure(t, modelsQuery.error)),
              actionButton({ variant: 'ghost', name: 'modelsRetry', onClick: reloadModels }, t('modelsRetry')),
            ),
          ),
        )
      }

      if (allModels.length === 0) {
        return h(
          'div',
          { className: 'cxts-hub-console-stack' },
          h(
            'section',
            { className: 'cxts-hub-console-card' },
            header,
            catalogControl,
            catalogNotice,
            syncNotices,
            h(ConsoleEmptyState, { plain: true, title: t('commonNoData') }),
          ),
        )
      }

      const typeOptions = [
        ['all', 'modelsTypeAll'],
        ['chat', 'modelsTypeChat'],
        ['video', 'modelsTypeVideo'],
        ['image', 'modelsTypeImage'],
      ]
      const visibilityOptions = [
        ['all', 'modelsVisibilityAll'],
        ['enabled', 'modelsVisibilityEnabled'],
        ['disabled', 'modelsVisibilityDisabled'],
      ]
      const typeGroup = h(
        'div',
        { className: 'cxts-hub-console-segmented', role: 'group', 'aria-label': t('modelsFilterTypeLabel') },
        typeOptions.map(item =>
          h(
            'button',
            {
              key: item[0],
              type: 'button',
              name: 'modelsType-' + item[0],
              className: 'cxts-hub-console-segment' + (typeFilter === item[0] ? ' cxts-hub-console-segment--active' : ''),
              'aria-pressed': typeFilter === item[0] ? 'true' : 'false',
              'data-filter': item[0],
              onClick: () => setTypeFilter(item[0]),
            },
            t(item[1]),
          ),
        ),
      )
      const visibilityGroup = h(
        'div',
        { className: 'cxts-hub-console-segmented', role: 'group', 'aria-label': t('modelsFilterVisibilityLabel') },
        visibilityOptions.map(item =>
          h(
            'button',
            {
              key: item[0],
              type: 'button',
              name: 'modelsVisibility-' + item[0],
              className: 'cxts-hub-console-segment' + (visibilityFilter === item[0] ? ' cxts-hub-console-segment--active' : ''),
              'aria-pressed': visibilityFilter === item[0] ? 'true' : 'false',
              'data-filter': item[0],
              onClick: () => setVisibilityFilter(item[0]),
            },
            t(item[1]),
          ),
        ),
      )
      const filterBar = h(
        'div',
        { className: 'cxts-hub-console-filters' },
        h(
          'label',
          { className: 'cxts-hub-console-filter cxts-hub-console-filter--search' },
          h('span', { className: 'cxts-hub-console-filter-label' }, t('modelsSearchLabel')),
          h('input', {
            type: 'search',
            name: 'modelsSearch',
            className: 'cxts-hub-console-input',
            value: query,
            placeholder: t('modelsSearchPlaceholder'),
            autoComplete: 'off',
            spellCheck: false,
            onChange: event => setQuery(String(event && event.target ? event.target.value : '')),
          }),
        ),
        h('div', { className: 'cxts-hub-console-filter' }, h('span', { className: 'cxts-hub-console-filter-label' }, t('modelsFilterTypeLabel')), typeGroup),
        h(
          'div',
          { className: 'cxts-hub-console-filter' },
          h('span', { className: 'cxts-hub-console-filter-label' }, t('modelsFilterVisibilityLabel')),
          visibilityGroup,
        ),
      )

      function renderCapabilitiesSection(model) {
        let content
        if (model.family === 'chat') {
          const modalities = consoleLabelList(model.input_modalities)
          const efforts = consoleLabelList(model.reasoning_efforts)
          content = h(
            'div',
            { className: 'cxts-hub-console-kv-list' },
            h(ConsoleKv, { label: t('modelsContextWindow'), value: consoleServerValue(model.context_window), mono: true }),
            h(ConsoleKv, { label: t('modelsMaxOutputTokens'), value: consoleServerValue(model.max_output_tokens), mono: true }),
            h(ConsoleKv, { label: t('modelsInputModalities'), children: consoleChipList(modalities) }),
            h(ConsoleKv, { label: t('modelsReasoningEfforts'), children: consoleChipList(efforts) }),
          )
        } else {
          const summary = consoleModelCapabilitySummary(t, model)
          const chips = asArray(summary.parts).concat(asArray(summary.flags))
          content = h(
            'div',
            { className: 'cxts-hub-console-kv-list' },
            asNumber(model.max_duration_seconds) > 0
              ? h(ConsoleKv, { label: t('modelsMaxDuration'), value: consoleServerValue(model.max_duration_seconds), mono: true })
              : null,
            chips.length > 0
              ? h(ConsoleKv, { label: t('modelsCapabilities'), children: consoleChipList(chips) })
              : h('p', { className: 'cxts-hub-hint' }, t('modelsCapabilitiesUnavailable')),
          )
        }
        return h(
          'div',
          { className: 'cxts-hub-console-detail-section' },
          h('h4', { className: 'cxts-hub-console-detail-title' }, t('modelsCapabilities')),
          content,
        )
      }

      function renderTimedPriceSection(model) {
        const id = asString(model && model.id) || ''
        const info = asRecord(pricingById[id])
        if (info.timed !== true || !info.schedule) return null
        const pricing = asRecord(model.pricing)
        const tierPricing = consoleTimedTierPricing(model, info)
        const peakBase = tierPricing.peakOfficial
        const offBase = tierPricing.offOfficial
        const tiers = [
          {
            key: 'peak',
            label: t('modelsPricePeak'),
            current: info.tier === 'peak',
            official: peakBase,
            prices: tierPricing.peakPlatform,
          },
          {
            key: 'off_peak',
            label: t('modelsPriceOffPeak'),
            current: info.tier === 'off_peak',
            official: offBase,
            prices: tierPricing.offPlatform,
          },
        ]
        return h(
          'div',
          { className: 'cxts-hub-console-detail-section', 'data-timed-pricing': 'true' },
          h(
            'div',
            { className: 'cxts-hub-console-detail-title-row' },
            h('h4', { className: 'cxts-hub-console-detail-title' }, t('modelsPricingTitle')),
            badge({ tone: 'muted' }, t('modelsTimedChip')),
          ),
          h(
            'p',
            { className: 'cxts-hub-console-timed-note', 'data-timed-billing-note': 'true' },
            studioFormat(t, 'modelsPeakValleyNote', {
              current: info.tier === 'peak' ? t('modelsPricePeak') : t('modelsPriceOffPeak'),
            }),
          ),
          h(
            'div',
            { className: 'cxts-hub-console-kv-list' },
            h(ConsoleKv, { label: t('modelsPriceUnit'), value: consolePricingUnit(pricing), mono: true }),
            h(ConsoleKv, {
              label: t('modelsPriceDiscount'),
              value: consoleServerValue(asString(pricing.discount) !== undefined ? pricing.discount : pricing.discount_bp),
              mono: true,
            }),
          ),
          h(
            'div',
            { className: 'cxts-hub-console-tier-grid' },
            tiers.map(tier =>
              h(
                'div',
                {
                  key: tier.key,
                  className: 'cxts-hub-console-tier-card' + (tier.current ? ' cxts-hub-console-tier-card--current' : ''),
                  'data-price-tier': tier.key,
                  'data-current-tier': tier.current ? 'true' : 'false',
                },
                h(
                  'div',
                  { className: 'cxts-hub-console-tier-head' },
                  h('span', { className: 'cxts-hub-console-tier-label' }, tier.label),
                  tier.current ? badge({ tone: 'ok' }, t('modelsPriceCurrent')) : null,
                ),
                h(
                  'div',
                  { className: 'cxts-hub-console-kv-list' },
                  h(ConsoleKv, {
                    label: t('modelsPriceInput'),
                    value: consolePriceText(tier.prices && tier.prices.input),
                    mono: true,
                  }),
                  h(ConsoleKv, {
                    label: t('modelsPriceCachedInput'),
                    value: consolePriceText(tier.prices && tier.prices.cached_input),
                    mono: true,
                  }),
                  h(ConsoleKv, {
                    label: t('modelsPriceOutput'),
                    value: consolePriceText(tier.prices && tier.prices.output),
                    mono: true,
                  }),
                ),
                h(
                  'p',
                  { className: 'cxts-hub-console-tier-official' },
                  studioFormat(t, 'modelsOfficialTierLine', {
                    input: consolePriceNumber(tier.official && tier.official.input),
                    cached: consolePriceNumber(tier.official && tier.official.cached_input),
                    output: consolePriceNumber(tier.official && tier.official.output),
                  }),
                ),
              ),
            ),
          ),
          h(
            'p',
            { className: 'cxts-hub-hint' },
            consoleTimeScheduleText(t, info.schedule) +
              (info.schedule && info.schedule.has_holidays === true ? ' \u00b7 ' + t('modelsHolidayOffPeak') : ''),
          ),
        )
      }

      function renderPricingSection(model) {
        if (model.family === 'chat') {
          const timed = renderTimedPriceSection(model)
          if (timed) return timed
          const pricing = asRecord(model.pricing)
          const configured = pricing.configured !== false
          const official = asRecord(pricing.official)
          const platform = pricing.platform === null || pricing.platform === undefined ? null : asRecord(pricing.platform)
          const priceKeys = [
            ['modelsPriceInput', 'input'],
            ['modelsPriceCachedInput', 'cached_input'],
            ['modelsPriceOutput', 'output'],
          ]
          return h(
            'div',
            { className: 'cxts-hub-console-detail-section' },
            h(
              'div',
              { className: 'cxts-hub-console-detail-title-row' },
              h('h4', { className: 'cxts-hub-console-detail-title' }, t('modelsPricingTitle')),
              configured ? null : badge({ tone: 'pending' }, t('modelsPricingUnconfigured')),
            ),
            h(
              'div',
              { className: 'cxts-hub-console-kv-list' },
              h(ConsoleKv, { label: t('modelsPriceUnit'), value: consolePricingUnit(pricing), mono: true }),
              h(ConsoleKv, {
                label: t('modelsPriceDiscount'),
                value: consoleServerValue(asString(pricing.discount) !== undefined ? pricing.discount : pricing.discount_bp),
                mono: true,
              }),
            ),
            h(
              'div',
              { className: 'cxts-hub-console-price-block' },
              h('div', { className: 'cxts-hub-console-price-title' }, t('modelsOfficialPrice')),
              h(
                'div',
                { className: 'cxts-hub-console-kv-list' },
                priceKeys.map(item =>
                  h(ConsoleKv, { key: item[1], label: t(item[0]), value: consoleServerValue(official[item[1]]), mono: true }),
                ),
              ),
            ),
            h(
              'div',
              { className: 'cxts-hub-console-price-block' },
              h('div', { className: 'cxts-hub-console-price-title' }, t('modelsPlatformPrice')),
              platform === null
                ? h('p', { className: 'cxts-hub-hint' }, t('modelsPricingUnconfigured'))
                : h(
                    'div',
                    { className: 'cxts-hub-console-kv-list' },
                    priceKeys.map(item =>
                      h(ConsoleKv, { key: item[1], label: t(item[0]), value: consoleServerValue(platform[item[1]]), mono: true }),
                    ),
                  ),
            ),
          )
        }
        const tiers = asArray(model.tiers).map(item => asRecord(item))
        const unitText = asString(model.unit_label) || asString(model.unit) || '\u2014'
        const pricingHead = h(
          'div',
          { className: 'cxts-hub-console-detail-title-row' },
          h('h4', { className: 'cxts-hub-console-detail-title' }, t('modelsPricingTitle')),
          badge({ tone: 'muted' }, t('modelsReadOnly')),
        )
        if (tiers.length === 0) {
          return h(
            'div',
            { className: 'cxts-hub-console-detail-section' },
            pricingHead,
            h(ConsoleKv, { label: t('modelsPriceUnit'), value: unitText, mono: true }),
            h(ConsoleEmptyState, { plain: true, title: t('commonNoData') }),
          )
        }
        return h(
          'div',
          { className: 'cxts-hub-console-detail-section' },
          pricingHead,
          h('div', { className: 'cxts-hub-console-kv-list' }, h(ConsoleKv, { label: t('modelsPriceUnit'), value: unitText, mono: true })),
          h(
            'div',
            { className: 'cxts-hub-console-table-wrap' },
            h(
              'table',
              { className: 'cxts-hub-console-table' },
              h(
                'thead',
                {},
                h(
                  'tr',
                  {},
                  h('th', { scope: 'col' }, t('modelsTierName')),
                  h('th', { scope: 'col' }, t('modelsPriceUnit')),
                  h('th', { scope: 'col', className: 'cxts-hub-console-num' }, t('modelsTierListPrice')),
                  h('th', { scope: 'col', className: 'cxts-hub-console-num' }, t('modelsTierSellerPrice')),
                  h('th', { scope: 'col', className: 'cxts-hub-console-num' }, t('modelsTierAmountDisplay')),
                  h('th', { scope: 'col', className: 'cxts-hub-console-num' }, t('modelsPriceDiscount')),
                ),
              ),
              h(
                'tbody',
                {},
                tiers.map((tier, index) => {
                  const keysText = asArray(tier.keys)
                    .filter(value => typeof value === 'string' && value.length > 0)
                    .join(' / ')
                  const tierName = asString(tier.name) || asString(tier.key) || '\u2014'
                  return h(
                    'tr',
                    { key: (asString(tier.key) || 'tier') + ':' + index },
                    h('td', {}, tierName, keysText ? h('span', { className: 'cxts-hub-console-tier-keys' }, keysText) : null),
                    h('td', {}, asString(tier.unit_label) || asString(tier.unit) || unitText),
                    h('td', { className: 'cxts-hub-console-num' }, consoleServerValue(tier.list_price_cny)),
                    h('td', { className: 'cxts-hub-console-num' }, consoleServerValue(tier.seller_price_cny)),
                    h('td', { className: 'cxts-hub-console-num' }, consoleServerValue(tier.amount_display)),
                    h('td', { className: 'cxts-hub-console-num' }, consoleServerValue(tier.discount)),
                  )
                }),
              ),
            ),
          ),
        )
      }

      let detailBlock
      if (!selectedModel) {
        detailBlock = h(ConsoleEmptyState, { plain: true, title: t('commonNoData') })
      } else {
        const id = asString(selectedModel.id) || ''
        const enabled = enabledFor(selectedModel)
        detailBlock = h(
          'aside',
          { className: 'cxts-hub-console-model-detail', 'data-model-detail': id, 'data-family': selectedModel.family },
          h(
            'div',
            { className: 'cxts-hub-console-detail-head' },
            h(
              'div',
              { className: 'cxts-hub-console-detail-heading' },
              h('h3', { className: 'cxts-hub-console-detail-name' }, asString(selectedModel.name) || id),
              h(
                'div',
                { className: 'cxts-hub-console-model-row-meta' },
                h(
                  'span',
                  { className: 'cxts-hub-console-model-family' },
                  selectedModel.family === 'chat'
                    ? t('modelsTypeChat')
                    : selectedModel.family === 'video'
                      ? t('modelsTypeVideo')
                      : t('modelsTypeImage'),
                ),
                h('span', { className: 'cxts-hub-console-model-row-id' }, id),
              ),
            ),
            selectedModel.family === 'chat'
              ? badge({ tone: enabled ? 'ok' : 'muted' }, enabled ? t('modelsVisibilityEnabled') : t('modelsVisibilityDisabled'))
              : badge({ tone: 'muted' }, t('modelsReadOnly')),
          ),
          renderCapabilitiesSection(selectedModel),
          renderPricingSection(selectedModel),
        )
      }

      const listBlock =
        filteredModels.length === 0
          ? h(ConsoleEmptyState, { plain: true, title: t('commonNoData') })
          : h(
              'div',
              { className: 'cxts-hub-console-models-list', role: 'list' },
              filteredModels.map(model => {
                const id = asString(model.id) || ''
                const selected = Boolean(selectedModel && asString(selectedModel.id) === id)
                const enabled = enabledFor(model)
                const chat = model.family === 'chat'
                const timingInfo = chat ? asRecord(pricingById[id]) : null
                const timingPrices =
                  timingInfo && timingInfo.timed === true && timingInfo.schedule
                    ? consoleTimedTierPricing(model, timingInfo)
                    : null
                const canDrag = chat && !orderBusy && chatModels.length > 1
                const rowClassName =
                  'cxts-hub-console-model-row' +
                  (selected ? ' cxts-hub-console-model-row--selected' : '') +
                  (draggingId === id ? ' cxts-hub-console-model-row--dragging' : '') +
                  (draggingId && draggingId !== id && dragOverId === id ? ' cxts-hub-console-model-row--drag-over' : '')
                return h(
                  'div',
                  {
                    key: id,
                    className: rowClassName,
                    role: 'listitem',
                    'data-model-id': id,
                    'data-family': model.family,
                    onDragOver: event => {
                      if (!chat || !draggingId || draggingId === id) return
                      if (event && typeof event.preventDefault === 'function') event.preventDefault()
                      if (event && event.dataTransfer) {
                        try {
                          event.dataTransfer.dropEffect = 'move'
                        } catch {
                          // Drag feedback is best-effort.
                        }
                      }
                      setDragOverId(current => (current === id ? current : id))
                    },
                    onDragLeave: () => {
                      if (dragOverId === id) setDragOverId('')
                    },
                    onDrop: event => {
                      if (event && typeof event.preventDefault === 'function') event.preventDefault()
                      const fromId = draggingId
                      setDraggingId('')
                      setDragOverId('')
                      if (chat && fromId && fromId !== id) moveModel(fromId, id)
                    },
                  },
                  chat
                    ? h(
                        'span',
                        {
                          className: 'cxts-hub-console-model-drag',
                          role: 'button',
                          tabIndex: canDrag ? 0 : -1,
                          draggable: canDrag,
                          title: t('modelsDragHandle'),
                          'aria-label': studioFormat(t, 'modelsDragHandleLabel', { name: asString(model.name) || id }),
                          'data-drag-handle': id,
                          onClick: event => {
                            if (event && typeof event.preventDefault === 'function') event.preventDefault()
                          },
                          onDragStart: event => {
                            if (!canDrag) return
                            setDraggingId(id)
                            if (event && event.dataTransfer) {
                              try {
                                event.dataTransfer.effectAllowed = 'move'
                                event.dataTransfer.setData('text/plain', id)
                              } catch {
                                // Some environments restrict dataTransfer writes.
                              }
                            }
                          },
                          onDragEnd: () => {
                            setDraggingId('')
                            setDragOverId('')
                          },
                          onKeyDown: event => {
                            if (!event) return
                            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                            if (typeof event.preventDefault === 'function') event.preventDefault()
                            moveModelByStep(id, event.key === 'ArrowUp' ? -1 : 1)
                          },
                        },
                        '\u22ee\u22ee',
                      )
                    : null,
                  h(
                    'button',
                    {
                      type: 'button',
                      name: 'modelsSelect-' + id,
                      className: 'cxts-hub-console-model-row-main',
                      'aria-pressed': selected ? 'true' : 'false',
                      onClick: () => setSelectedId(id),
                    },
                    h('span', { className: 'cxts-hub-console-model-row-name' }, asString(model.name) || id),
                      h(
                        'span',
                        { className: 'cxts-hub-console-model-row-meta' },
                      h(
                        'span',
                        { className: 'cxts-hub-console-model-family' },
                        model.family === 'chat'
                          ? t('modelsTypeChat')
                          : model.family === 'video'
                            ? t('modelsTypeVideo')
                            : t('modelsTypeImage'),
                      ),
                    ),
                    timingPrices
                      ? h(
                          'span',
                          { className: 'cxts-hub-console-model-row-timed', 'data-timed-row': id },
                          h('span', { className: 'cxts-hub-console-timing-chip' }, t('modelsTimedChip')),
                          h(
                            'span',
                            { className: 'cxts-hub-console-timing-line' },
                            consoleTimedPriceLine(t, t('modelsPricePeak'), timingPrices.peakPlatform),
                          ),
                          h(
                            'span',
                            { className: 'cxts-hub-console-timing-line' },
                            consoleTimedPriceLine(t, t('modelsPriceOffPeak'), timingPrices.offPlatform),
                          ),
                        )
                      : null,
                  ),
                  chat
                    ? h(
                        'button',
                        {
                          type: 'button',
                          role: 'switch',
                          name: 'modelsToggle-' + id,
                          className: 'cxts-hub-console-switch',
                          'aria-checked': enabled ? 'true' : 'false',
                          'aria-label': studioFormat(t, 'modelsVisibilitySwitchLabel', { name: asString(model.name) || id }),
                          'data-model-id': id,
                          disabled: Boolean(visibilitySavingId) || settingsPending || orderSaving,
                          onClick: () => {
                            void toggleModel(model)
                          },
                        },
                        h(
                          'span',
                          { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
                          h('span', { className: 'cxts-hub-console-switch-knob' }),
                        ),
                        h(
                          'span',
                          { className: 'cxts-hub-console-switch-label' },
                          enabled ? t('modelsVisibilityEnabled') : t('modelsVisibilityDisabled'),
                        ),
                      )
                    : badge({ tone: 'muted' }, t('modelsReadOnly')),
                )
              }),
            )

      return h(
        'div',
        { className: 'cxts-hub-console-stack' },
        h(
          'section',
          { className: 'cxts-hub-console-card' },
          header,
          catalogControl,
          catalogNotice,
          syncNotices,
          filterBar,
          h('div', { className: 'cxts-hub-console-models-layout' }, listBlock, detailBlock),
        ),
      )
    }

    function AccountTab(props) {
      return h(AccountCard, { t: props.t, controller: props.controller })
    }

    function SidebarEntryCard(props) {
      const t = props.t
      const store = props.console
      const state = props.consoleState || CONSOLE_FALLBACK_STATE
      const leavePanel = props.leavePanel !== false
      const context = leavePanel ? 'console' : 'settings'
      const switchName = asString(props.switchName) || 'appearanceSidebarEntry'
      const settings = state.settings
      const enabled = settings ? settings.sidebarEntry !== false : true
      const unsupported = !state.slotAvailable
      const busy = state.loading === true || Boolean(state.pendingKeys && state.pendingKeys.sidebarEntry) || state.savingKey === 'sidebarEntry'
      const disabled = busy || unsupported
      const title = studioFormat(t, 'appearanceSidebarLabel', { title: t('hubTitle') })

      async function toggle() {
        if (disabled) return
        if (!store || typeof store.saveSidebarEntry !== 'function') return
        await store.saveSidebarEntry(!enabled, { leavePanel })
      }

      const switchButton = h(
        'button',
        {
          type: 'button',
          role: 'switch',
          name: switchName,
          className: 'cxts-hub-console-switch',
          'aria-checked': enabled ? 'true' : 'false',
          'aria-label': title,
          'data-sidebar-entry': enabled ? 'on' : 'off',
          disabled,
          onClick: toggle,
        },
        h(
          'span',
          { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
          h('span', { className: 'cxts-hub-console-switch-knob' }),
        ),
        h('span', { className: 'cxts-hub-console-switch-label' }, enabled ? t('appearanceOn') : t('appearanceOff')),
      )

      return h(
        'section',
        { className: 'cxts-hub-console-card', 'data-sidebar-entry-card': context },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('appearanceSidebarTitle')),
          unsupported ? badge({ tone: 'pending' }, t('aboutSlotUnsupported')) : null,
        ),
        h(
          'div',
          { className: 'cxts-hub-console-switch-row' },
          h(
            'div',
            { className: 'cxts-hub-console-switch-copy' },
            h('div', { className: 'cxts-hub-console-switch-title' }, title),
            leavePanel ? h('p', { className: 'cxts-hub-hint' }, t('appearanceSidebarHint')) : null,
          ),
          switchButton,
        ),
        unsupported ? h('p', { className: 'cxts-hub-console-note' }, t('appearanceSidebarUnsupported')) : null,
        state.saveError
          ? h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
              describeFailure(t, state.saveError, CONSOLE_SAVE_ERROR_KEYS),
            )
          : null,
      )
    }

    function AppearanceTab(props) {
      const t = props.t
      const colorScheme = props.colorScheme === 'dark' ? 'dark' : 'light'
      const themeCard = h(
        'section',
        { className: 'cxts-hub-console-card' },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('appearanceThemeTitle')),
          badge({ tone: 'ok' }, t('appearanceThemeCurrent')),
        ),
        h(
          'div',
          { className: 'cxts-hub-console-theme' },
          h('span', { className: 'cxts-hub-console-theme-swatch' }, h(HubMark, { width: 30, active: true, colorScheme })),
          h(
            'div',
            { className: 'cxts-hub-console-theme-info' },
            h(
              'div',
              { className: 'cxts-hub-console-theme-name' },
              h('span', { className: 'cxts-hub-console-theme-native' }, t('appearanceThemeNative')),
            ),
            h('p', { className: 'cxts-hub-hint' }, t('appearanceThemeHint')),
          ),
        ),
      )

      return h(
        'div',
        { className: 'cxts-hub-console-stack' },
        themeCard,
        h(SidebarEntryCard, {
          t,
          console: props.console,
          consoleState: props.consoleState,
          leavePanel: true,
          switchName: 'appearanceSidebarEntry',
        }),
        h(ComposerEnhancementCard, {
          t,
          console: props.console,
          consoleState: props.consoleState,
        }),
      )
    }

    function ComposerEnhancementCard(props) {
      const t = props.t
      const store = props.console
      const state = props.consoleState || CONSOLE_FALLBACK_STATE
      const settings = state.settings
      const loadingSettings = state.loading === true
      const features = [
        {
          key: 'showModelDiscount',
          name: 'featureModelDiscountToggle',
          title: t('featureModelDiscountTitle'),
          hint: t('featureModelDiscountHint'),
        },
        {
          key: 'showComposerAccount',
          name: 'featureComposerAccountToggle',
          title: t('featureComposerAccountTitle'),
          hint: t('featureComposerAccountHint'),
        },
      ]
      async function toggle(key, enabled) {
        if (loadingSettings || (state.pendingKeys && state.pendingKeys[key]) || state.savingKey === key) return
        if (!store || typeof store.saveSetting !== 'function') return
        await store.saveSetting(key, !enabled)
      }
      return h(
        'section',
        { className: 'cxts-hub-console-card', 'data-composer-enhancements': 'true' },
        h(
          'div',
          { className: 'cxts-hub-console-card-head' },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('advancedFeaturesTitle')),
        ),
        ...features.map((feature, index) => {
          const enabled = settings ? settings[feature.key] !== false : true
          const featureBusy = loadingSettings || Boolean(state.pendingKeys && state.pendingKeys[feature.key]) || state.savingKey === feature.key
          return h(
            'div',
            {
              key: feature.key,
              className:
                'cxts-hub-console-switch-row cxts-hub-console-feature-row' +
                (index === 0 ? ' cxts-hub-console-feature-row--first' : ''),
            },
            h(
              'div',
              { className: 'cxts-hub-console-switch-copy' },
              h(
                'div',
                { className: 'cxts-hub-console-switch-title cxts-hub-setting-label' },
                feature.title,
                HelpTip({ text: feature.hint }),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                role: 'switch',
                name: feature.name,
                className: 'cxts-hub-console-switch',
                'aria-checked': enabled ? 'true' : 'false',
                'aria-label': feature.title,
                disabled: featureBusy,
                onClick: () => toggle(feature.key, enabled),
              },
              h(
                'span',
                { className: 'cxts-hub-console-switch-track', 'aria-hidden': 'true' },
                h('span', { className: 'cxts-hub-console-switch-knob' }),
              ),
              h('span', { className: 'cxts-hub-console-switch-label' }, enabled ? t('appearanceOn') : t('appearanceOff')),
            ),
          )
        }),
        state.saveError
          ? h(
              'p',
              { className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
              describeFailure(t, state.saveError, CONSOLE_SAVE_ERROR_KEYS),
            )
          : null,
      )
    }

    function AboutTab(props) {
      const t = props.t
      const status = props.status
      const colorScheme = props.colorScheme === 'dark' ? 'dark' : 'light'
      const consoleState = props.consoleState || CONSOLE_FALLBACK_STATE
      const settings = consoleState.settings || {}
      const controller = props.controller
      const statusInfo = consoleStatusInfo(t, status, controller && controller.model ? controller.model.loading : false)
      const signedIn = Boolean(status && status.phase === 'signedIn')
      const sidebarEntry = consoleState.settings ? settings.sidebarEntry !== false : true
      const catalogEnabled = settings.catalogEnabled !== false
      const discountEnabled = settings.showModelDiscount !== false
      const composerAccountEnabled = settings.showComposerAccount !== false
      const apiBase = consoleApiBase(consoleState)
      const controllerModel = controller && controller.model ? controller.model : {}
      const openedAt = asString(controllerModel.openedAt) || '—'
      const lastRefreshAt = asString(controllerModel.lastRefreshAt) || '—'
      const autoLoginText = autoLoginDiagnosticText(controller, consoleState)
      const [copyState, setCopyState] = useState('')

      const diagnosticsText = [
        t('hubTitle') + ' ' + t('aboutDiagnosticsTitle'),
        t('versionLabel') + ': v' + PLUGIN_VERSION,
        t('aboutPackage') + ': ' + PACKAGE_NAME,
        t('aboutHost') + ': ' + ENGINES_DSH,
        t('aboutEntry') + ': ' + (sidebarEntry ? t('aboutEntryShown') : t('aboutEntryHidden')),
        t('aboutDiagCatalog') + ': ' + (catalogEnabled ? t('catalogEnabled') : t('catalogDisabled')),
        t('aboutDiagDiscount') + ': ' + (discountEnabled ? t('appearanceOn') : t('appearanceOff')),
        t('aboutDiagComposer') + ': ' + (composerAccountEnabled ? t('appearanceOn') : t('appearanceOff')),
        t('accountSection') + ': ' + (signedIn ? t('aboutSignedIn') : t('aboutSignedOut')),
        t('aboutOpenedAt') + ': ' + openedAt,
        t('aboutLastRefresh') + ': ' + lastRefreshAt,
        t('aboutDiagAutoLogin') + ': ' + autoLoginText,
      ].join('\n')

      async function copyDiagnostics() {
        setCopyState('')
        const copied = await consoleCopyText(diagnosticsText)
        setCopyState(copied ? 'copied' : 'failed')
      }

      const statusBadge = h(Badge, { tone: statusInfo.tone === 'ok' ? 'ok' : statusInfo.tone === 'danger' ? 'danger' : 'muted' }, statusInfo.label)
      const switchBadge = enabled =>
        h(Badge, { tone: enabled ? 'ok' : 'muted' }, enabled ? t('appearanceOn') : t('appearanceOff'))
      const accountBadgeNode = h(
        Badge,
        { tone: signedIn ? 'ok' : 'muted' },
        signedIn ? t('aboutSignedIn') : t('aboutSignedOut'),
      )

      const aboutCard = h(
        'section',
        { className: 'cxts-hub-about-card', 'data-about-card': 'about' },
        h(
          'div',
          { className: 'cxts-hub-about-card-head' },
          h(
            'div',
            { className: 'cxts-hub-about-title-lead' },
            h('span', { className: 'cxts-hub-about-mark', 'aria-hidden': 'true' }, h(HubMark, { width: 16, active: true, colorScheme })),
            h('h2', { className: 'cxts-hub-about-card-title' }, t('aboutCardTitle')),
          ),
          h('span', { className: 'cxts-hub-about-version-badge' }, 'v' + PLUGIN_VERSION),
        ),
        h(
          'div',
          { className: 'cxts-hub-rows cxts-hub-about-rows' },
          Row({ label: t('aboutPackage'), value: PACKAGE_NAME, mono: true }),
          Row({ label: t('aboutHost'), value: ENGINES_DSH, mono: true }),
          Row({ label: t('aboutEntry'), value: sidebarEntry ? t('aboutEntryShown') : t('aboutEntryHidden') }),
          Row({ label: t('aboutBuild'), value: t('aboutBuildValue') }),
        ),
        h('div', { className: 'cxts-hub-about-divider' }),
        h(
          'div',
          { className: 'cxts-hub-about-links' },
          [
            ['models', apiBase + '/models', t('aboutLinkModels')],
            ['help', apiBase + '/help', t('aboutLinkHelp')],
            ['usage', apiBase + '/panel/usage', t('aboutLinkUsage')],
          ].map(item =>
            h(
              'a',
              {
                key: item[0],
                className: 'cxts-hub-about-link',
                href: item[1],
                target: '_blank',
                rel: 'noopener noreferrer',
                'data-about-link': item[0],
              },
              item[2],
              h('span', { className: 'cxts-hub-about-link-arrow', 'aria-hidden': 'true' }, '\u2197'),
            ),
          ),
        ),
      )

      const diagCard = h(
        'section',
        { className: 'cxts-hub-about-card', 'data-about-card': 'diagnostics' },
        h(
          'div',
          { className: 'cxts-hub-about-card-head' },
          h('h2', { className: 'cxts-hub-about-card-title' }, t('aboutDiagnosticsTitle')),
        ),
        h(
          'div',
          { className: 'cxts-hub-rows cxts-hub-about-rows' },
          Row({ label: t('hubTitle'), children: statusBadge }),
          Row({ label: t('aboutDiagCatalog'), children: switchBadge(catalogEnabled) }),
          Row({ label: t('aboutDiagDiscount'), children: switchBadge(discountEnabled) }),
          Row({ label: t('aboutDiagComposer'), children: switchBadge(composerAccountEnabled) }),
          Row({ label: t('accountSection'), children: accountBadgeNode }),
          Row({ label: t('aboutOpenedAt'), value: openedAt, mono: true }),
          Row({ label: t('aboutLastRefresh'), value: lastRefreshAt, mono: true }),
          Row({ label: t('aboutDiagAutoLogin'), value: autoLoginText, mono: true }),
        ),
        h('div', { className: 'cxts-hub-about-divider' }),
        h(
          'div',
          { className: 'cxts-hub-about-diag-foot' },
          h('p', { className: 'cxts-hub-about-diag-hint' }, t('aboutDiagnosticsHint')),
          h(
            'button',
            {
              type: 'button',
              name: 'aboutCopyDiagnostics',
              className: 'cxts-hub-about-copy',
              onClick: copyDiagnostics,
            },
            copyState === 'copied'
              ? t('aboutCopied')
              : copyState === 'failed'
                ? t('aboutCopyFailed')
                : t('aboutCopyDiagnostics'),
          ),
        ),
      )

      return h('div', { className: 'cxts-hub-about-grid' }, aboutCard, diagCard)
    }

    function StudioFamilyTab(props) {
      const t = props.t
      const status = props.status
      const family = props.family === 'image' ? 'image' : 'video'
      const catalog = props.catalog || { tabs: [], loading: false, error: null, reload: () => {} }
      const access = studioReadiness(t, status)
      const [historyOpen, setHistoryOpen] = useState(false)
      const tabs = asArray(catalog.tabs)
      const active = tabs.find(tab => tab && tab.id === family)
      const models = active ? asArray(active.models) : []
      const controller = useStudioController(t, status, family, models)
      const history = useStudioHistory(t, family, access.allowed, historyOpen)
      const activeRow = studioActiveHistoryRow(family, controller.model)
      const activeTaskId =
        family === 'image' && controller.model.task && controller.model.task.historyReplay !== true
          ? asString(controller.model.task.task_id)
          : ''
      useEffect(() => {
        if (!activeTaskId || controller.model.generateBusy) return
        history.refresh()
      }, [activeTaskId, controller.model.generateBusy])
      const title = family === 'image' ? t('consoleTabImage') : t('consoleTabVideo')

      const historyButton = h(
        'button',
        {
          type: 'button',
          name: 'studioHistoryButton',
          className: 'cxts-hub-studio-history',
          disabled: !access.allowed,
          title: access.allowed ? undefined : access.reason,
          onClick: () => {
            if (access.allowed) setHistoryOpen(true)
          },
        },
        h(
          'svg',
          {
            viewBox: '0 0 24 24',
            width: 16,
            height: 16,
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 1.7,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            'aria-hidden': 'true',
          },
          h('path', { d: 'M12 7.5V12l3 1.8 M3.8 12a8.2 8.2 0 1 0 2.3-5.7L3.8 8.6 M3.8 4.6v4h4' }),
        ),
        t('studioHistoryButton'),
      )
      const header = h(
        'div',
        { className: 'cxts-hub-studio-head' },
        h('h3', { className: 'cxts-hub-studio-title' }, title),
        historyButton,
      )

      if (!access.allowed) {
        const gateLabel = asString(access.value) || t('gateSignIn')
        const gateActions = [
          actionButton({ name: 'studioGateAction', disabled: true, title: access.reason }, gateLabel),
        ]
        if (typeof props.onOpenAccount === 'function') {
          gateActions.push(
            actionButton({ variant: 'primary', name: 'studioGoAccount', onClick: props.onOpenAccount }, t('overviewGoLogin')),
          )
        }
        return h(
          'div',
          { className: 'cxts-hub-console-stack cxts-hub-studio-tab', id: 'cxts-hub-studio', 'data-family': family },
          header,
          h(
            'div',
            { className: 'cxts-hub-card cxts-hub-studio-gate' },
            h('p', { className: 'cxts-hub-hint' }, access.reason),
            h('div', { className: 'cxts-hub-actions' }, gateActions),
          ),
        )
      }

      const notices = []
      if (catalog.error) {
        notices.push(
          h(
            'p',
            { key: 'error', className: 'cxts-hub-notice cxts-hub-notice--error', role: 'alert' },
            describeFailure(t, catalog.error),
          ),
        )
      }

      if (models.length === 0) {
        return h(
          'div',
          { className: 'cxts-hub-console-stack cxts-hub-studio-tab', id: 'cxts-hub-studio', 'data-family': family },
          header,
          h(
            'div',
            { className: 'cxts-hub-card cxts-hub-studio-gate' },
            h(
              'p',
              { className: 'cxts-hub-hint' },
              catalog.loading ? t('studioHintLoading') : t('studioNoModels'),
            ),
            notices,
            h(
              'div',
              { className: 'cxts-hub-actions' },
              actionButton({ name: 'studioRefreshModels', onClick: catalog.reload, disabled: catalog.loading }, t('studioRefreshModels')),
            ),
          ),
        )
      }

      const drawer = historyOpen
        ? h(StudioHistoryDrawer, {
            t,
            family,
            history,
            activeRow,
            onClose: () => setHistoryOpen(false),
            onPreview: row => {
              controller.showHistoryTask(studioHistoryTask(row))
              setHistoryOpen(false)
              openStudioPanel()
            },
          })
        : null

      return h(
        'div',
        { className: 'cxts-hub-console-stack cxts-hub-studio-tab', id: 'cxts-hub-studio', 'data-family': family },
        header,
        notices,
        h(
          'div',
          { className: 'cxts-hub-playground' },
          h(StudioPanel, { key: family, t, controller, family, models }),
        ),
        drawer,
      )
    }

    function ConsolePage(props) {
      const t = pickT(props, key => key)
      const controller = useAccountController()
      const status = controller.model.status
      const catalog = useStudioModels(t, status)
      const store = props && props.console
      const consoleState = useConsoleStore(store)
      const colorScheme = useConsoleColorScheme(props && props.useTheme)
      const [tab, setTab] = useState(readConsoleTab)
      const currentTab = CONSOLE_TAB_IDS.includes(tab) ? tab : 'overview'
      const statusInfo = consoleStatusInfo(t, status, controller.model.loading)
      useEffect(() => {
        if (typeof win === 'undefined' || !win || typeof win.addEventListener !== 'function') return undefined
        const syncTab = () => {
          const next = readConsoleTab()
          if (CONSOLE_TAB_IDS.includes(next)) setTab(next)
        }
        win.addEventListener('cxts-hub-console-tab', syncTab)
        return () => {
          if (typeof win.removeEventListener === 'function') win.removeEventListener('cxts-hub-console-tab', syncTab)
        }
      }, [])

      function selectTab(next) {
        if (!CONSOLE_TAB_IDS.includes(next)) return
        setTab(next)
        writeConsoleTab(next)
      }

      const tabButtons = CONSOLE_TAB_IDS.map(id => {
        const active = id === currentTab
        return h(
          'button',
          {
            key: id,
            type: 'button',
            role: 'tab',
            id: 'cxts-hub-console-tab-' + id,
            name: 'consoleTab-' + id,
            className: 'cxts-hub-console-tab' + (active ? ' cxts-hub-console-tab--active' : ''),
            'aria-selected': active ? 'true' : 'false',
            'aria-controls': 'cxts-hub-console-panel',
            'data-tab': id,
            tabIndex: active ? 0 : -1,
            onClick: () => selectTab(id),
            onKeyDown: event => {
              if (!event || typeof event.key !== 'string') return
              const currentIndex = CONSOLE_TAB_IDS.indexOf(currentTab)
              let nextIndex = currentIndex
              if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % CONSOLE_TAB_IDS.length
              else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + CONSOLE_TAB_IDS.length) % CONSOLE_TAB_IDS.length
              else if (event.key === 'Home') nextIndex = 0
              else if (event.key === 'End') nextIndex = CONSOLE_TAB_IDS.length - 1
              else return
              if (typeof event.preventDefault === 'function') event.preventDefault()
              const nextId = CONSOLE_TAB_IDS[nextIndex]
              selectTab(nextId)
              try {
                if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
                  const node = document.getElementById('cxts-hub-console-tab-' + nextId)
                  if (node && typeof node.focus === 'function') node.focus()
                }
              } catch {
                // Focus management is best-effort; the tab still switches.
              }
            },
          },
          t(CONSOLE_TAB_LABEL_KEYS[id]),
        )
      })

      let body
      if (currentTab === 'overview') {
        body = h(OverviewTab, { t, controller, status, catalog, console: store, consoleState, onNavigate: selectTab })
      } else if (currentTab === 'image' || currentTab === 'video') {
        body = h(StudioFamilyTab, { t, status, family: currentTab, catalog, onOpenAccount: () => selectTab('account') })
      } else if (currentTab === 'usage') {
        body = h(UsageTab, { t, status, console: store, consoleState, onOpenAccount: () => selectTab('account') })
      } else if (currentTab === 'account') {
        body = h(AccountTab, { t, controller })
      } else if (currentTab === 'models') {
        body = h(ModelsTab, { t, status, console: store, consoleState, onOpenAccount: () => selectTab('account') })
      } else if (currentTab === 'appearance') {
        body = h(AppearanceTab, { t, console: store, consoleState, colorScheme })
      } else {
        body = h(AboutTab, { t, controller, status, catalog, consoleState, colorScheme })
      }

      return h(
        'div',
        { className: 'cxts-hub-console', 'data-cxts-hub-console': 'true' },
        h(
          'header',
          { className: 'cxts-hub-console-header' },
          h(
            'div',
            { className: 'cxts-hub-console-brand' },
            h('span', { className: 'cxts-hub-console-mark' }, h(HubMark, { width: 34, active: true, colorScheme })),
            h(
              'div',
              { className: 'cxts-hub-console-brand-text' },
              h('h1', { className: 'cxts-hub-console-title' }, t('hubTitle')),
              h('p', { className: 'cxts-hub-console-subtitle' }, t('consoleSubtitle')),
            ),
          ),
          h(
            'span',
            {
              className: 'cxts-hub-console-status cxts-hub-console-status--' + statusInfo.tone,
              'data-status': statusInfo.phase,
              role: 'status',
            },
            h('span', { className: 'cxts-hub-console-status-dot', 'aria-hidden': 'true' }),
            statusInfo.label,
          ),
        ),
        h(
          'div',
          { className: 'cxts-hub-console-tabs-wrap' },
          h(
            'div',
            { className: 'cxts-hub-console-tabs', role: 'tablist', 'aria-label': t('consoleTabsLabel') },
            tabButtons,
          ),
        ),
        h(
          'div',
          {
            className: 'cxts-hub-console-body',
            role: 'tabpanel',
            id: 'cxts-hub-console-panel',
            'aria-labelledby': 'cxts-hub-console-tab-' + currentTab,
            'data-tab': currentTab,
          },
          body,
        ),
      )
    }

    /**
     * Render-error fallback for every surface this bundle registers. Keeps the
     * slot readable (never blank) with version/compat facts and a retry action;
     * it deliberately does not log (no console.*) or touch document.body.
     */
    class HubErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
        this.retry = this.retry.bind(this)
      }

      static getDerivedStateFromError() {
        return { failed: true }
      }

      componentDidCatch() {
        // The fallback UI below is the entire diagnostic surface (no logging).
      }

      retry() {
        this.setState({ failed: false })
      }

      render() {
        if (!this.state.failed) return this.props.children
        const t = typeof this.props.t === 'function' ? this.props.t : key => key
        const message = studioFormat(t, 'compatErrorHint', {
          version: PLUGIN_VERSION,
          compat: ENGINES_DSH,
          verified: VERIFIED_DSH,
        }) || ('Plugin ' + PLUGIN_VERSION + ' · DSH ' + ENGINES_DSH + ' (verified ' + VERIFIED_DSH + ')')
        return h(
          'section',
          {
            className: 'cxts-hub-console-card cxts-hub-compat-fallback',
            role: 'alert',
            'data-cxts-hub-error-boundary': this.props.surface || 'surface',
          },
          h('h2', { className: 'cxts-hub-console-card-title' }, t('compatErrorTitle')),
          h('p', { className: 'cxts-hub-notice cxts-hub-notice--error' }, message),
          h(
            'button',
            {
              type: 'button',
              name: 'compatErrorRetry',
              className: 'cxts-hub-btn cxts-hub-btn--primary',
              onClick: this.retry,
            },
            t('compatErrorRetry'),
          ),
        )
      }
    }

    function installStyles() {
      if (typeof document === 'undefined') return undefined
      const stale = document.getElementById(STYLE_ID)
      if (stale) stale.remove()
      const tag = document.createElement('style')
      tag.id = STYLE_ID
      tag.dataset.plugin = PACKAGE_NAME
      tag.textContent = CSS
      document.head.appendChild(tag)
      return () => {
        tag.remove()
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'cxts-hub: dictionaries')
        const bound = ctx.locale.bind(NS)
        ctx.effect(installStyles, 'cxts-hub: styles')

        const consoleOwner = createConsoleController(ctx, bound)
        ctx.effect(() => {
          consoleOwner.start()
          return () => {
            consoleOwner.stop()
          }
        }, 'cxts-hub: console sidebar entry')

        const settingsPage = props => {
          const t = pickT(props, bound)
          return h(
            HubErrorBoundary,
            { t, surface: 'settings' },
            h(HubSettingsPanel, {
              ...(props || {}),
              t,
              console: (props && props.console) || consoleOwner.controller,
            }),
          )
        }
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register(
            {
              name: 'plugins.bundle.config',
              key: PACKAGE_NAME,
              locale: NS,
              inject: () => ({ t: bound, console: consoleOwner.controller }),
            },
            settingsPage,
          ),
        )

        // The plugin page now relies on the concise detail document rendered
        // by DSH itself; keep the historical slot registration as an empty
        // no-op so older hosts/tests still see a stable shape without noise.
        const detailSection = () => null
        ctx.slots.inject('plugins.detail.section', () =>
          ctx.slots.register(
            {
              name: 'plugins.detail.section',
              id: 'cxts-hub-status',
              order: 90,
              locale: NS,
              inject: () => ({ t: bound }),
            },
            detailSection,
          ),
        )

        // Optional DSH composer integrations. Both are gated at runtime by the
        // console settings (showModelDiscount / showComposerAccount); the
        // model-label contribution also preserves any provider-published
        // catalog badge (for example another provider's multiplier).
        ctx.slots.inject('conversation.input.model.label', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.model.label',
              priority: 130,
              inject: () => ({ t: bound, console: consoleOwner.controller, locale: ctx.locale }),
            },
            HubModelLabel,
          ),
        )
        // The account pill needs the selected model's provider. Read the
        // per-session directory owned by DSH's model-selection plugin, falling
        // back to the session's modelSelection projection if that service is
        // unavailable.
        const registerComposerSlot = (hostSlots, directories) =>
          hostSlots.inject('conversation.input.right', () =>
            hostSlots.register(
              {
                name: 'conversation.input.right',
                id: 'cxts-hub-account',
                order: 1001,
                locale: NS,
                inject: sessionId => {
                  let directoryStore = null
                  const rawSession = asString(sessionId) || asString(asRecord(sessionId).sessionId) || ''
                  try {
                    if (directories && typeof directories.directoryFor === 'function' && rawSession) {
                      directoryStore = directories.directoryFor(rawSession).store || null
                    }
                  } catch {
                    directoryStore = null
                  }
                  return { t: bound, console: consoleOwner.controller, directoryStore }
                },
              },
              ComposerAccountBadge,
            ),
          )
        if (ctx && typeof ctx.inject === 'function') {
          ctx.inject(['modelDirectories'], scope => {
            const directories = scope && scope.modelDirectories ? scope.modelDirectories : null
            const hostSlots = scope && scope.slots ? scope.slots : ctx.slots
            registerComposerSlot(hostSlots, directories)
          })
        } else {
          registerComposerSlot(ctx.slots, null)
        }
      },
    }
  },
})
