/**
 * CxTS Hub / 创想通算工作台 — Host half (H2c).
 *
 * H2c keeps the H1 catalog sync untouched and keeps the H2 Account module,
 * whose only sign-in method is **account name + API Key**: the settings page
 * submits the account name (username or e-mail) and the CxTS API key through
 * an owner-only Host command; the Host proxies `POST /api/plugin/login/key`
 * with `{ identifier, api_key, device_name, scope }` and never echoes the key
 * back. The backend verifies that the account name belongs to the API key.
 *
 * The old code-based sign-in UI and the legacy second sign-in Host command
 * have been removed. The backend still exposes those endpoints, but this
 * bundle neither registers such commands nor renders any related UI.
 *
 * Security boundary (unchanged from H2):
 * - tokens are stored through `ctx.credentials` as one durable `grant` record
 *   under `cxts-hub/account`; tokens never enter the plugin row config, never
 *   enter a Client response, and never enter a log line;
 * - the API key exists only inside one Host command request, is forwarded to
 *   the backend, and is never logged or persisted;
 * - the settings page talks to the Host through authenticated exact Fetch
 *   commands on the DSH web carrier (`/api/cxts-hub/...`). Each command is
 *   owner-only and returns a *projection* of the account state: user, role,
 *   granted scopes, device name, sign-in method, token timestamps and explicit
 *   signedOut/expired/error statuses.
 *
 * The catalog module still only rewrites `providers.<provider>.models` of the
 * native `llm-pi-ai` route; video and image models are never written there.
 * Hub Studio (2026-12-10, [L-137]; two tabs 2026-12-12, [L-150]; Playground
 * parity 2026-12-13, [L-149]) adds fixed commands on the same owner-only route
 * prefix:
 *
 * - `studio-models` returns one capability projection for **every** tab the
 *   catalog offers (video `video_models` + image `image_models`), so the settings
 *   page renders both tabs from a single metadata read;
 * - `video-quote` / `video-generate` / `video-task` / `video-cancel` /
 *   `video-final` / `video-tasks` are thin Host-side proxies to
 *   `/api/plugin/video/*` (`video-tasks` lists the signed-in user's own recent
 *   videos: last 24h, newest first, at most 20, same window as the Playground);
 * - `image-quote` / `image-generate` / `image-task` / `image-tasks` are thin
 *   Host-side proxies to `/api/plugin/image/*` (`image-tasks` asks the backend
 *   for `?hours=24` so the plugin history matches the Playground's 24h window).
 *
 * L-149 media rules: a model's media types are **catalog metadata** derived from
 * the billing profile (`supports_image_input` ⇐ an `image_input` price exists;
 * `supports_video_input` ⇐ a `<resolution>_with_video_input` tier exists), so the
 * page never offers media the backend would reject. Image-to-video requests may
 * omit the prompt (backend: "prompt 与 media 至少提供一个"); text-to-video still
 * requires one. Image sizes carry the server-judged pixel tier (`1k` / `2k`) so
 * the page prints it verbatim without any arithmetic.
 *
 * Every command has a strict input whitelist and fail-closed validation (model
 * from the catalog, size / resolution exactly as the catalog lists it, duration
 * / count in range, ratio from the catalogued set, media `{type,url}` with an
 * http(s) URL or a bounded `data:image` upload, task ids matching a safe
 * pattern) and maps backend `{success:false,code,...}` envelopes to
 * `{code,message}` errors. There is no generic HTTP proxy. Operations (Ops)
 * remains a placeholder.
 *
 * Playground parity (2026-12-15, 0.6.0):
 * - `image-generate` forwards the optional Playground image parameters
 *   `ratio / output_format / negative_prompt / seed / image[]` only after
 *   validating each against the catalogued capability (unknown or malformed
 *   values return a structured error instead of being silently dropped);
 * - `image` references accept http(s) links or `data:image/(png|jpeg|webp);base64`
 *   (at most 9, single decoded image ≤5MB, URL ≤8MB); `image-quote` forwards
 *   `ratio` and the reference count (`image_count`);
 * - video image media (`first_image / last_image / reference_image`) accept the
 *   same bounded `data:image` uploads (`reference_video` stays http(s)-only);
 * - request bodies are bounded: the DSH web carrier buffers up to 300MB by
 *   default, and this Host additionally rejects a declared `content-length`
 *   above `HOST_REQUEST_MAX_BYTES` (64MB) / an oversized raw body, which is
 *   enough for 9 × 5MB reference images while bounding per-command memory.
 *
 * Console settings (Phase A, 0.7.0, 2026-12-17):
 * - the row config carries `sidebarEntry` (default true; only an explicit
 *   `false` hides the left sidebar entry, non-boolean values fall back to the
 *   default), normalized by `normalizeConsoleConfig`;
 * - `console-settings` is a read-only owner-only projection of the row:
 *   `sidebarEntry`, `catalogUrl`, `provider`, `intervalHours`,
 *   `syncOnSessionCreated`, `apiBase` and
 *   `account.{scopes,autoRefresh,requestTimeoutMs,deviceName}` — never any
 *   token or API key;
 * - `console-save-settings` accepts only the whitelisted keys below, rewrites
 *   only those keys of this row through `ctx.configEditor.edit(ctx.fiber.entry,
 *   ...)`, and returns the updated projection plus `changed`; failures map to
 *   `invalid_request` / `hub_row_unavailable` / `config_editor_unavailable` /
 *   `config_write_failed`.
 *
 * Console data (Phase B, 0.8.0; 0.8.1 guest models, 2026-12-17):
 * - `console-overview` / `console-usage` (body `{days?}`, 1/7/30/90, default 7)
 *   are owner-only read-only proxies to `GET /api/plugin/overview?days=N` and
 *   `/api/plugin/usage?days=N` with the Host-held access token; they require a
 *   signed-in account but not `video:write`, pass backend errors through
 *   (`not_signed_in` for revoked/expired tokens) and never return the token;
 * - `console-models` (empty body) is a guest-readable proxy to the PUBLIC
 *   `GET /api/plugin/models` (0.8.1): it performs no sign-in check, reads no
 *   credential and sends no Authorization header;
 * - `console-sync-catalog` (empty body) runs the scheduler's `syncOnce` from the
 *   live row config and returns `{changed, models, videoModels, imageModels}`;
 *   a disabled catalog / failed fetch returns a structured `catalog_disabled` /
 *   `catalog_unavailable` error;
 * - `modelVisibility` (row config map, missing = enabled, only an explicit
 *   `false` hides a chat model; dangerous keys and non-booleans are dropped on
 *   read and rejected on save) filters what `syncOnce` writes into `llm-pi-ai`;
 *   an empty `chat_models` keeps the current provider list, an all-disabled
 *   catalog writes `[]`, and video/image models still never enter the provider;
 * - `console-save-settings` now accepts `{sidebarEntry?: boolean,
 *   modelVisibility?: {modelId: boolean}}` with at least one field; a partial
 *   `modelVisibility` patch merges into the existing map and only the supplied
 *   whitelisted keys are rewritten (unknown keys, dangerous model ids,
 *   non-boolean flags and maps over 256 entries return `invalid_request`; the
 *   other errors stay `hub_row_unavailable` / `config_editor_unavailable` /
 *   `config_write_failed`);
 * - `console-settings` additionally returns `modelVisibility` and a secret-free
 *   `runtime` block (`pluginVersion`, `enginesDsh`, `configEditorAvailable`,
 *   `lastSyncError`);
 * - DSH compatibility (0.8.1): `configEditor` is a SOFT dependency (`inject`
 *   is empty) — status/login/console read-only/guest models still work when
 *   the service is absent or renamed, writes/sync report the structured
 *   `config_editor_unavailable` / `lastSyncError` instead of crashing or
 *   producing an unhandled rejection.
 *
 * Legacy migration was removed in 0.9.0: no @cxts/dsh-model-sync installs
 * remain, so the Host no longer registers `migrate-legacy` and never reads or
 * disables another plugin row.
 */

const DEFAULT_CATALOG_URL = 'https://www.cxts.top/api/dsh/catalog'
const DEFAULT_PROVIDER = 'cxts'
const DEFAULT_INTERVAL_HOURS = 6
const DEFAULT_FETCH_TIMEOUT_MS = 15_000
/** 与 llm-pi-ai provider 的 apiKeyEnv 对齐；登录成功后把账号 API Key 存入 DSH 凭据库，模型请求可直接认证。 */
const PROVIDER_API_KEY_REF = 'CXTS_API_KEY'
const LOG_PREFIX = 'cxts-hub:'
const LLM_PI_AI_PACKAGE = '@deepseek-ai/dsh-llm-pi-ai'
/** Default CxTS plugin API origin (the deployed production backend). */
export const DEFAULT_API_BASE = 'https://www.cxts.top'
/** The full scope universe the backend can grant (H2). */
export const ACCOUNT_SCOPES = Object.freeze(['catalog:read', 'video:write', 'admin:read', 'admin:write'])
/**
 * Scopes requested by default. `admin:*` is deliberately not requested by
 * default: API-key sign-in cannot receive an admin scope (the backend only
 * allows `catalog:read` and `video:write` for API-key logins and rejects admin
 * scopes). Keep the default scopes unless the backend explicitly supports more.
 */
export const DEFAULT_ACCOUNT_SCOPES = Object.freeze(['catalog:read', 'video:write'])
/** Durable credentials record key (`<scope>/<id>` grammar of dsh-credentials). */
export const ACCOUNT_RECORD_KEY = 'cxts-hub/account'
/** Non-secret auto-login suppression record key (never contains an API key). */
export const AUTO_LOGIN_RECORD_KEY = 'cxts-hub/auto-login'
/** Exact Fetch command prefix used by the settings page. */
export const HOST_ROUTE_PREFIX = '/api/cxts-hub/'
/** Sign-in method -> CxTS backend endpoint. The only sign-in method is account name + API Key. */
export const LOGIN_METHODS = Object.freeze({
  key: '/api/plugin/login/key',
})
/** Host-only key-owner sign-in used by automatic login (no portal username). */
export const AUTO_LOGIN_METHOD = '/api/plugin/login/auto'
/** Version of the automatic-login strategy embedded in suppression records. */
export const AUTO_LOGIN_STRATEGY_VERSION = 2
/**
 * Auto-login failures that must not be retried until the Host-held provider key
 * (or apiBase) changes or the user signs in manually. Transient network/server
 * failures are intentionally absent so the page can retry later.
 */
const AUTO_LOGIN_SUPPRESS_CODES = new Set([
  'invalid_api_key',
  'api_key_expired',
  'api_key_disabled',
  'account_disabled',
  'account_merged',
  'account_access_denied',
])
/** Version reported to the settings page and the detail section. */
export const PLUGIN_VERSION = '1.1.10'
/** Declared DSH compatibility range (must match package.json engines.dsh). */
export const ENGINES_DSH = '>=0.3.0-rc.2'

/**
 * Fixed Hub Studio command actions (2026-12-10, [L-137]).
 *
 * `video-*` are the historical per-video-model proxies; they stay registered
 * (contract stability) while the settings page now speaks the unified
 * `studio-models` metadata command plus the per-family business commands below.
 */
export const VIDEO_ACTIONS = Object.freeze({
  models: 'video-models',
  quote: 'video-quote',
  generate: 'video-generate',
  task: 'video-task',
  cancel: 'video-cancel',
  final: 'video-final',
  tasks: 'video-tasks',
})

/**
 * Unified Studio metadata action (L-150): one owner-only read that returns the
 * capability block for **every** tab (video + image) the catalog currently
 * offers. The Client renders both tabs from this single projection; the only
 * per-family difference on the wire is the command names (see
 * `STUDIO_FAMILY_COMMANDS` in client.js).
 */
export const STUDIO_ACTIONS = Object.freeze({
  models: 'studio-models',
  apiKeys: 'studio-api-keys',
})

/** Fixed image business actions (L-150), all thin proxies over /api/plugin/image/*. */
export const IMAGE_ACTIONS = Object.freeze({
  quote: 'image-quote',
  generate: 'image-generate',
  task: 'image-task',
  tasks: 'image-tasks',
})

/**
 * Fixed Console commands (Phase A 0.7.0 settings; Phase B 0.8.0 data):
 * settings read/save, read-only overview/usage/models proxies and the manual
 * catalog sync. Every one is an owner-only exact Fetch POST JSON command.
 */
export const CONSOLE_ACTIONS = Object.freeze({
  settings: 'console-settings',
  saveSettings: 'console-save-settings',
  overview: 'console-overview',
  usage: 'console-usage',
  models: 'console-models',
  pricing: 'console-pricing',
  syncCatalog: 'console-sync-catalog',
})

/** Media item types accepted from the Client (backend `aigcvideo.MediaItem.Type`). */
export const VIDEO_MEDIA_TYPES = Object.freeze(['first_image', 'last_image', 'reference_image', 'reference_video'])
/**
 * Image media types (L-149): these are the ones counted as "image input" by the
 * backend billing (`CountVideoImageInputs`) and therefore the ones gated by
 * `supports_image_input` / `max_image_inputs`.
 */
export const VIDEO_IMAGE_MEDIA_TYPES = Object.freeze(['first_image', 'last_image', 'reference_image'])
/** Requested aspect ratios the backend accepts; `adaptive` is handled separately. */
export const VIDEO_RATIOS = Object.freeze(['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'])
/** Task lifecycle states of the video API. */
export const VIDEO_TASK_STATUSES = Object.freeze(['queued', 'running', 'succeeded', 'failed', 'cancelled'])
/** `POST /api/plugin/video/tasks` (draft -> final) is fixed to this model/resolution. */
export const VIDEO_FINAL_MODEL = 'seedance2.5'
/** Resolution of a seedance2.5 final render (fixed by the backend contract). */
export const VIDEO_FINAL_RESOLUTION = '1080p'

/** Max media items per request; seedance2.5 accepts up to 30 reference images. */
const VIDEO_MEDIA_MAX = 32
/** Max prompt length accepted before forwarding to the backend. */
const VIDEO_PROMPT_MAX = 4000
/** Task ids are opaque backend tokens: safe path segment only, no traversal. */
const VIDEO_TASK_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/
/** How long a fetched video capability snapshot is reused before re-reading the catalog. */
const VIDEO_CATALOG_TTL_MS = 300_000
/** Max characters of an http(s) media / reference URL accepted before forwarding. */
const MEDIA_HTTP_URL_MAX = 4096
/** `data:image` uploads accepted for image references and video image media (Playground parity). */
export const IMAGE_REFERENCE_MAX = 9
/** Max decoded bytes of one reference image (5MB original, same as the Playground uploader). */
const DATA_IMAGE_MAX_BYTES = 5 * 1024 * 1024
/** Max length of one `data:image/...;base64,...` URL (5MB original ≈ 6.99MB encoded, with slack). */
const DATA_IMAGE_URL_MAX = 8 * 1024 * 1024
/** Max characters of an image `negative_prompt` (backend `pluginImageNegativePromptMax`). */
const IMAGE_NEGATIVE_PROMPT_MAX = 1000
/** Max image `seed` (backend `seed?: int64`, non-negative). */
const IMAGE_SEED_MAX = 2147483647
/**
 * Cap on one Host command request body (64MiB). Enough for 9 × 5MB reference
 * images (~63MB base64) plus the JSON envelope; the DSH carrier itself caps a
 * buffered route at 300MB, so this is the plugin-side abuse guard, not a
 * protocol limit.
 */
export const HOST_REQUEST_MAX_BYTES = 64 * 1024 * 1024

/** Image task lifecycle states (synchronous images only ever end `succeeded`). */
export const IMAGE_TASK_STATUSES = Object.freeze(['queued', 'running', 'succeeded', 'failed', 'cancelled'])
/** Image `n` is clamped by the backend to [1, 64]; the Host accepts at most this. */
const IMAGE_COUNT_MAX = 64
/** Image prompt length accepted before forwarding to the backend. */
const IMAGE_PROMPT_MAX = 4000
/** Image sizes are `widthxheight` (lowercase x) as catalogued. */
const IMAGE_SIZE_PATTERN = /^\d{1,5}x\d{1,5}$/
/** Image capability snapshots share the video TTL. */
const IMAGE_CATALOG_TTL_MS = 300_000

const DEFAULT_ACCOUNT_TIMEOUT_MS = 15_000
const TOKEN_REFRESH_MARGIN_SECONDS = 30
const DEFAULT_ACCESS_TTL_SECONDS = 3600
const DEFAULT_REFRESH_TTL_SECONDS = 30 * 24 * 3600

/** Console overview/usage window sizes (days) accepted from the Client. */
const CONSOLE_DAYS = Object.freeze([1, 7, 30, 90])
const DEFAULT_CONSOLE_DAYS = 7
/** Read-only CxTS plugin endpoints proxied by the console commands (GET + Host token). */
const CONSOLE_BACKEND_PATHS = Object.freeze({
  overview: '/api/plugin/overview',
  usage: '/api/plugin/usage',
  models: '/api/plugin/models',
  prices: '/api/prices?type=db',
})
/** Safe model id grammar for `modelVisibility` keys (catalogues may use `/`). */
const MODEL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/
/** Cap on one `modelVisibility` map (config projection and save requests). */
const MODEL_VISIBILITY_MAX_ENTRIES = 256
/** Cap on the persisted chat-model display order. */
const MODEL_ORDER_MAX_ENTRIES = 128
/** Explicit prototype-pollution keys that are never accepted as model ids. */
const UNSAFE_MODEL_KEYS = Object.freeze(['__proto__', 'constructor', 'prototype'])

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function hasOwn(record, key) {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function asString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

function asPositiveInt(value) {
  return Number.isInteger(value) && value > 0 ? value : undefined
}

function asNonNegativeNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

function asBoolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000)
}

/* ------------------------------------------------------------------ */
/* Catalog (H1 behaviour, kept by reference for H2c)                   */
/* ------------------------------------------------------------------ */

/** A model id that is safe to use as an own key of the visibility map. */
function isSafeModelId(value) {
  return (
    typeof value === 'string' &&
    MODEL_ID_PATTERN.test(value) &&
    !UNSAFE_MODEL_KEYS.includes(value) &&
    !(value in Object.prototype)
  )
}

/**
 * Sanitize the row's `modelVisibility` map: keep only safe model ids mapped to
 * booleans, drop dangerous keys / non-booleans and cap the entry count. A
 * missing model (or a non-boolean entry) is enabled by default; only an
 * explicit `false` hides a chat model. `console-save-settings` validates the
 * input strictly instead of silently dropping bad entries.
 */
function normalizeModelVisibility(value) {
  const source = asRecord(value)
  const visibility = {}
  let count = 0
  for (const key of Object.keys(source)) {
    if (count >= MODEL_VISIBILITY_MAX_ENTRIES) break
    if (!isSafeModelId(key)) continue
    if (typeof source[key] !== 'boolean') continue
    visibility[key] = source[key]
    count += 1
  }
  return visibility
}

/** Apply the `modelVisibility` map to the catalogued chat models (chat only). */
function visibleCatalogModels(models, visibility) {
  const map = normalizeModelVisibility(visibility)
  return models.filter(model => map[model.id] !== false)
}

/**
 * Strict whitelist validation for a `console-save-settings` `modelVisibility`
 * patch. Rejects non-objects/arrays, dangerous or malformed model ids,
 * non-boolean flags and oversized maps; messages never echo the input. An
 * empty map is a valid no-op patch (the top-level "at least one field" rule is
 * enforced by the caller).
 */
function validateModelVisibilityPatch(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { error: { code: 'invalid_request', message: 'modelVisibility 必须是 {模型ID: 布尔值} 对象' } }
  }
  const keys = Object.keys(value)
  if (keys.length > MODEL_VISIBILITY_MAX_ENTRIES) {
    return { error: { code: 'invalid_request', message: `modelVisibility 最多 ${MODEL_VISIBILITY_MAX_ENTRIES} 项` } }
  }
  const patch = {}
  for (const key of keys) {
    if (!isSafeModelId(key)) {
      return { error: { code: 'invalid_request', message: 'modelVisibility 包含不支持的模型 ID' } }
    }
    const flag = value[key]
    if (typeof flag !== 'boolean') {
      return { error: { code: 'invalid_request', message: 'modelVisibility 的模型开关必须是布尔值' } }
    }
    patch[key] = flag
  }
  return { patch }
}

/** Persisted chat-model display order (safe, unique, bounded model ids). */
function normalizeModelOrder(value) {
  if (!Array.isArray(value)) return []
  const order = []
  const seen = new Set()
  for (const item of value) {
    const id = asString(item)
    if (!id || !isSafeModelId(id) || seen.has(id)) continue
    seen.add(id)
    order.push(id)
    if (order.length >= MODEL_ORDER_MAX_ENTRIES) break
  }
  return order
}

/** Strict validation for a `console-save-settings` `modelOrder` array. */
function validateModelOrder(value) {
  if (!Array.isArray(value)) {
    return { error: { code: 'invalid_request', message: 'modelOrder 必须是模型 ID 数组' } }
  }
  if (value.length > MODEL_ORDER_MAX_ENTRIES) {
    return { error: { code: 'invalid_request', message: `modelOrder 最多 ${MODEL_ORDER_MAX_ENTRIES} 项` } }
  }
  const order = []
  const seen = new Set()
  for (const item of value) {
    const id = asString(item)
    if (!id || !isSafeModelId(id)) {
      return { error: { code: 'invalid_request', message: 'modelOrder 包含不支持的模型 ID' } }
    }
    if (seen.has(id)) continue
    seen.add(id)
    order.push(id)
  }
  return { order }
}

function normalizeCatalogConfig(config) {
  const source = asRecord(config)
  const catalog = asRecord(source.catalog)
  // Console settings live at the top level; a legacy nested `catalog` block is
  // read as a fallback only when the flat key is absent.
  const visibility = hasOwn(source, 'modelVisibility') ? source.modelVisibility : catalog.modelVisibility
  return {
    // A nested `catalog` block wins over the flat keys so an existing row can
    // be copied unchanged and `console-save-settings` can flip the switch back
    // on even when the manifest also carries the flat default.
    enabled: hasOwn(catalog, 'enabled') ? catalog.enabled !== false : source.catalogEnabled !== false,
    url: asString(catalog.catalogUrl) ?? asString(source.catalogUrl) ?? DEFAULT_CATALOG_URL,
    provider: asString(catalog.provider) ?? asString(source.provider) ?? DEFAULT_PROVIDER,
    intervalHours:
      asNonNegativeNumber(catalog.intervalHours) ?? asNonNegativeNumber(source.intervalHours) ?? DEFAULT_INTERVAL_HOURS,
    syncOnSessionCreated: catalog.syncOnSessionCreated !== false && source.syncOnSessionCreated !== false,
    modelVisibility: normalizeModelVisibility(visibility),
    modelOrder: normalizeModelOrder(hasOwn(source, 'modelOrder') ? source.modelOrder : catalog.modelOrder),
  }
}

/** Map the capability catalog into the `llm-pi-ai` provider model shape. */
function catalogModels(catalog, modelOrder) {
  if (!catalog || !Array.isArray(catalog.chat_models)) return []
  const models = []
  for (const item of catalog.chat_models) {
    if (!item || typeof item.id !== 'string' || item.id.length === 0) continue
    const model = {
      id: item.id,
      name: typeof item.name === 'string' && item.name.length > 0 ? item.name : item.id,
    }
    const contextWindow = asPositiveInt(item.context_window)
    const maxTokens = asPositiveInt(item.max_output_tokens)
    if (contextWindow !== undefined) model.contextWindow = contextWindow
    if (maxTokens !== undefined) model.maxTokens = maxTokens
    if (Array.isArray(item.input_modalities) && item.input_modalities.length > 0) {
      const inputs = item.input_modalities.filter(value => value === 'text' || value === 'image')
      // Skip an empty result instead of writing `input: []` into the native schema.
      if (inputs.length > 0) model.input = inputs
    }
    const efforts = Array.isArray(item.reasoning_efforts)
      ? item.reasoning_efforts.filter(value => typeof value === 'string' && value.length > 0)
      : []
    model.reasoningEfforts = efforts.length > 0 ? Object.fromEntries(efforts.map(value => [value, value])) : false
    models.push(model)
  }
  const order = normalizeModelOrder(modelOrder)
  if (order.length === 0) return models
  const rank = new Map(order.map((id, index) => [id, index]))
  return models
    .map((model, index) => ({ model, index }))
    .sort((left, right) => {
      const leftRank = rank.has(left.model.id) ? rank.get(left.model.id) : Number.MAX_SAFE_INTEGER
      const rightRank = rank.has(right.model.id) ? rank.get(right.model.id) : Number.MAX_SAFE_INTEGER
      return leftRank - rightRank || left.index - right.index
    })
    .map(entry => entry.model)
}

/** The native `llm-pi-ai` row whose `providers.cxts.models` list this module owns. */
function findProviderEntry(ctx) {
  const editor = configEditorOf(ctx)
  if (!editor || typeof editor.entries !== 'function') return undefined
  return editor.entries().find(entry => entry?.options?.name === LLM_PI_AI_PACKAGE)
}

function providerModelsOf(entry, provider) {
  const config = asRecord(entry?.options?.config)
  return asRecord(asRecord(config.providers)[provider]).models
}

/** Compare provider model lists semantically (ignore object key order / undefined defaults). */
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .filter(key => value[key] !== undefined)
      .sort()
      .reduce((result, key) => {
        result[key] = canonicalize(value[key])
        return result
      }, {})
  }
  return value
}

function providerModelsEqual(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return false
  try {
    return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right))
  } catch {
    return false
  }
}

function defaultCxtsProvider() {
  return {
    displayName: '创想通算',
    apiKeyEnv: PROVIDER_API_KEY_REF,
    api: 'openai-completions',
    baseURL: 'https://www.cxts.top/v1',
    compat: { thinkingFormat: 'deepseek', supportsReasoningEffort: true },
  }
}

async function fetchCatalog(url, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`catalog HTTP ${response.status}`)
    const body = await response.json()
    if (body?.schema !== 1) throw new Error('unsupported catalog schema')
    return body
  } finally {
    clearTimeout(timer)
  }
}

/** Fetch the catalog once and write its chat models into the native provider row. */
async function syncOnce(ctx, catalogConfig, runtime) {
  const catalog = await fetchCatalog(catalogConfig.url)
  if (runtime) rememberVideoCatalog(runtime, catalog)
  const videoModels = Array.isArray(catalog.video_models) ? catalog.video_models : []
  const imageModels = Array.isArray(catalog.image_models) ? catalog.image_models : []
  const counts = { videoModels: videoModels.length, imageModels: imageModels.length }
  const chatModels = Array.isArray(catalog.chat_models) ? catalog.chat_models : []
  if (chatModels.length === 0) {
    ctx.logger?.warn?.(`${LOG_PREFIX} the catalog returned no chat models; keeping the current provider models`)
    return { changed: false, models: 0, ...counts }
  }

  if (videoModels.length > 0) {
    ctx.logger?.info?.(
      `${LOG_PREFIX} the catalog lists ${videoModels.length} video model(s); they stay out of the chat model picker until Hub Studio (H2)`,
    )
  }

  const candidates = catalogModels(catalog, catalogConfig.modelOrder)
  if (candidates.length === 0) {
    ctx.logger?.warn?.(`${LOG_PREFIX} the catalog has no usable chat models; keeping the current provider models`)
    return { changed: false, models: 0, ...counts }
  }
  // Visibility is applied only after the catalog emptiness check: an empty (or
  // unusable) catalog keeps the current provider list, while a non-empty
  // catalog whose every model is explicitly disabled writes `[]` (all off).
  const models = visibleCatalogModels(candidates, catalogConfig.modelVisibility)
  if (models.length === 0) {
    ctx.logger?.info?.(`${LOG_PREFIX} every chat model is disabled by modelVisibility; writing an empty model list`)
  }

  const editor = configEditorOf(ctx)
  if (!editor) {
    ctx.logger?.warn?.(`${LOG_PREFIX} configEditor is unavailable; the model list was not written`)
    if (runtime) runtime.lastSyncError = 'config_editor_unavailable'
    return { changed: false, models: 0, ...counts }
  }

  const entry = findProviderEntry(ctx)
  if (!entry) {
    ctx.logger?.warn?.(`${LOG_PREFIX} no addressable ${LLM_PI_AI_PACKAGE} row; the model list was not written`)
    if (runtime) runtime.lastSyncError = 'provider_row_unavailable'
    return { changed: false, models: 0, ...counts }
  }

  // Skip an identical write so the provider row is not reloaded every tick.
  if (providerModelsEqual(providerModelsOf(entry, catalogConfig.provider), models)) {
    if (runtime) runtime.lastSyncError = null
    return { changed: false, models: models.length, ...counts }
  }

  let changed = false
  try {
    await editor.edit(entry, current => {
      const config = asRecord(current)
      const providers = asRecord(config.providers)
      const existing = asRecord(providers[catalogConfig.provider])
      if (providerModelsEqual(existing.models, models)) return current
      changed = true
      // 从未添加过该提供商时写入完整可用的 provider 配置，避免只写 models 被配置校验拒绝。
      const providerBase = Object.keys(existing).length > 0 ? existing : defaultCxtsProvider()
      return {
        ...config,
        providers: {
          ...providers,
          [catalogConfig.provider]: {
            ...providerBase,
            models,
          },
        },
      }
    })
  } catch (error) {
    // 配置可能已被其他热更新/规范化写成目标模型列表：按语义复核，已一致则视为成功。
    const fresh = findProviderEntry(ctx)
    if (fresh && providerModelsEqual(providerModelsOf(fresh, catalogConfig.provider), models)) {
      if (runtime) runtime.lastSyncError = null
      return { changed: false, models: models.length, ...counts }
    }
    throw error
  }
  if (runtime) runtime.lastSyncError = null
  return { changed, models: models.length, ...counts }
}

function scheduleCatalog(ctx, catalog, runtime) {
  if (!catalog.enabled) {
    ctx.logger?.info?.(`${LOG_PREFIX} catalog sync is disabled by its row config`)
    return
  }

  let cancelled = false
  let timer
  const run = async () => {
    try {
      const result = await syncOnce(ctx, catalog, runtime)
      if (!cancelled && result.changed) {
        ctx.logger?.info?.(`${LOG_PREFIX} synced ${result.models} chat models into provider "${catalog.provider}"`)
      }
    } catch (error) {
      if (cancelled) return
      const message = error instanceof Error ? error.message : String(error)
      if (runtime) runtime.lastSyncError = sanitizeSyncError(message)
      ctx.logger?.warn?.(`${LOG_PREFIX} catalog sync failed: ${message}`)
    }
  }

  ctx.effect(() => {
    // Do not edit the profile during plugin activation: activation runs inside
    // the loader's HMR transaction, and configEditor.edit() would nest it.
    // A session creation and the periodic tick are ordinary runtime events.
    let offSession
    if (catalog.syncOnSessionCreated && typeof ctx.on === 'function') {
      offSession = ctx.on('session/created', () => {
        if (!cancelled) void run()
      })
    }
    if (catalog.intervalHours > 0) {
      timer = setInterval(() => {
        if (!cancelled) void run()
      }, catalog.intervalHours * 3_600_000)
      timer?.unref?.()
    }
    return () => {
      cancelled = true
      if (timer !== undefined) clearInterval(timer)
      if (typeof offSession === 'function') offSession()
    }
  }, 'cxts-hub: catalog sync schedule')
}

/* ------------------------------------------------------------------ */
/* Hub Studio: video capability catalog (video_models)                 */
/* ------------------------------------------------------------------ */

/**
 * Normalize one catalog `video_models` entry into the projection the Client
 * consumes. Only known capability fields are copied: an unexpected field from
 * the catalog (or from a future backend) never reaches the settings page.
 *
 * Media capabilities (L-149, 图生视频) are **metadata-driven**: the backend only
 * advertises the media types it can actually bill (`supports_image_input` =
 * the model has an `image_input` price, otherwise the relay rejects image
 * requests with 400; `supports_video_input` = a `_with_video_input` tier
 * exists). A backend without these fields is treated as the legacy L-150 shape
 * (all four types accepted) so a newer plugin still works against an older
 * deployment.
 */
function normalizeVideoModel(item) {
  const source = asRecord(item)
  const id = asString(source.id)
  if (!id) return undefined
  const resolutions = (Array.isArray(source.resolutions) ? source.resolutions : [])
    .map(value => (typeof value === 'string' ? value : undefined))
    .filter(value => typeof value === 'string' && value.length > 0 && value.length <= 32)
  // A model without a usable resolution list cannot be rendered as a form.
  if (resolutions.length === 0) return undefined
  const duration = asRecord(source.duration_seconds)
  const min = asNonNegativeNumber(duration.min)
  const max = asNonNegativeNumber(duration.max)
  if (min === undefined || max === undefined || max < min) return undefined
  const ratios = (Array.isArray(source.ratios) ? source.ratios : []).filter(
    value => typeof value === 'string' && VIDEO_RATIOS.includes(value),
  )
  // Media metadata: the new backend always sends `media_types` (possibly []).
  // Absent array ⇒ legacy backend: keep the historical "all four types" shape.
  const mediaMetadataPresent = Array.isArray(source.media_types)
  const mediaTypes = mediaMetadataPresent
    ? source.media_types.filter(value => typeof value === 'string' && VIDEO_MEDIA_TYPES.includes(value))
    : [...VIDEO_MEDIA_TYPES]
  const supportsImageInput = mediaMetadataPresent ? source.supports_image_input === true : true
  const supportsVideoInput = mediaMetadataPresent ? source.supports_video_input === true : true
  const maxImageInputs = mediaMetadataPresent
    ? Math.max(0, Math.floor(asNonNegativeNumber(source.max_image_inputs) ?? 0))
    : VIDEO_MEDIA_MAX
  const seenMedia = new Set()
  const uniqueMediaTypes = mediaTypes.filter(type => (seenMedia.has(type) ? false : seenMedia.add(type)))
  const model = {
    id,
    name: asString(source.name) ?? id,
    resolutions,
    duration_seconds: { min: Math.floor(min), max: Math.floor(max) },
    ratios: ratios.length > 0 ? [...new Set(ratios)] : [...VIDEO_RATIOS],
    adaptive_ratio: source.adaptive_ratio === true,
    supports_draft: source.supports_draft === true,
    supports_cancel: source.supports_cancel === true,
    media_types: uniqueMediaTypes,
    supports_image_input: supportsImageInput,
    supports_video_input: supportsVideoInput,
    max_image_inputs: maxImageInputs,
  }
  const draftToFinal = asRecord(source.draft_to_final)
  if (model.supports_draft && draftToFinal.supported === true) {
    const finalResolution = asString(draftToFinal.final_resolution)
    if (finalResolution !== undefined) {
      model.draft_to_final = { supported: true, final_resolution: finalResolution }
    }
  }
  return model
}

/** Normalize the catalog note block that explains the video capability rules. */
function normalizeVideoNotes(catalog) {
  const notes = asRecord(asRecord(catalog).video_model_notes)
  return {
    resolution_case_sensitive: notes.resolution_case_sensitive !== false,
    adaptive_ratio_requires_media: notes.adaptive_ratio_requires_media !== false,
    prices_excluded: notes.prices_excluded !== false,
  }
}

/** Project the catalog into the video capability snapshot the Studio panel reads. */
function normalizeVideoCatalog(catalog) {
  const source = Array.isArray(asRecord(catalog).video_models) ? catalog.video_models : []
  const models = []
  const seen = new Set()
  for (const item of source) {
    const model = normalizeVideoModel(item)
    if (!model || seen.has(model.id)) continue
    seen.add(model.id)
    models.push(model)
  }
  return { models, notes: normalizeVideoNotes(catalog) }
}

/** Store a freshly fetched catalog in the runtime video cache (and the image cache). */
function rememberVideoCatalog(runtime, catalog) {
  if (!runtime || !runtime.video) return
  const snapshot = normalizeVideoCatalog(catalog)
  runtime.video.models = snapshot.models
  runtime.video.notes = snapshot.notes
  runtime.video.fetchedAt = Date.now()
  // One catalog read feeds both Studio tabs; a cold video read must not make the
  // image tab fetch the same document again.
  if (runtime.image) {
    const imageSnapshot = normalizeImageCatalog(catalog)
    runtime.image.models = imageSnapshot.models
    runtime.image.notes = imageSnapshot.notes
    runtime.image.fetchedAt = runtime.video.fetchedAt
  }
}

function emptyVideoRuntime(catalogConfig) {
  return {
    catalogConfig,
    video: { models: [], notes: normalizeVideoNotes({}), fetchedAt: 0 },
    image: { models: [], notes: normalizeImageNotes({}), fetchedAt: 0 },
  }
}

/**
 * Read the video capability snapshot. A successful catalog sync populates the
 * cache; a cold cache (or a panel opened before the first sync) triggers one
 * catalog read. A failed refresh falls back to the last snapshot, and only a
 * Host that never read the catalog returns `catalog_unavailable`.
 */
async function loadVideoCatalog(ctx, runtime) {
  const cache = runtime.video
  const now = Date.now()
  if (cache.fetchedAt > 0 && now - cache.fetchedAt < VIDEO_CATALOG_TTL_MS) {
    return { ok: true, models: cache.models, notes: cache.notes, cached: true }
  }
  try {
    const catalog = await fetchCatalog(runtime.catalogConfig.url)
    rememberVideoCatalog(runtime, catalog)
    return { ok: true, models: cache.models, notes: cache.notes, cached: false }
  } catch (error) {
    if (cache.fetchedAt > 0) return { ok: true, models: cache.models, notes: cache.notes, cached: true, stale: true }
    const message = error instanceof Error ? error.message : String(error)
    ctx.logger?.warn?.(`${LOG_PREFIX} video catalog read failed: ${message}`)
    return {
      ok: false,
      error: { code: 'catalog_unavailable', message: '无法读取创想通算模型目录，视频模型暂不可用' },
    }
  }
}

/* ------------------------------------------------------------------ */
/* Hub Studio: image capability catalog (image_models)                 */
/* ------------------------------------------------------------------ */

/**
 * Normalize one catalog `image_models` entry into the projection the Client
 * consumes. A model without a usable size list cannot be rendered as a form
 * and is dropped; every other field is copied only when it is sane.
 */
function normalizeImageModel(item) {
  const source = asRecord(item)
  const id = asString(source.id)
  if (!id) return undefined
  const sizes = (Array.isArray(source.sizes) ? source.sizes : []).filter(
    value => typeof value === 'string' && IMAGE_SIZE_PATTERN.test(value),
  )
  if (sizes.length === 0) return undefined
  const uniqueSizes = [...new Set(sizes)]
  const preferred = asString(source.default_size)
  const billing = asRecord(source.billing)
  const maxImagesRaw = asPositiveInt(source.max_images) ?? 1
  const maxImages = Math.min(IMAGE_COUNT_MAX, Math.max(1, Math.floor(maxImagesRaw)))
  // Pixel tier per size (L-149): the backend judges `1k` / `2k` from the requested
  // size and the pricing threshold. The page only displays this server-side key
  // and never does the pixel math itself (that would drift from the real charge).
  const sizeTiers = {}
  for (const tier of Array.isArray(source.size_tiers) ? source.size_tiers : []) {
    const entry = asRecord(tier)
    const size = asString(entry.size)
    const tierKey = asString(entry.tier_key)
    if (!size || !tierKey || !uniqueSizes.includes(size) || tierKey.length > 16) continue
    sizeTiers[size] = tierKey
  }
  // L-149 image parameters: ratio -> measured size mapping, output formats,
  // reference-image cap and the two optional parameters. Everything is copied
  // from the catalog only (an older backend simply yields empty/zero here, and
  // the Client hides the corresponding field instead of sending it).
  const ratios = []
  for (const rawRatio of Array.isArray(source.ratios) ? source.ratios : []) {
    if (typeof rawRatio === 'string') {
      const value = asString(rawRatio)
      if (value && value.length <= 32) ratios.push({ value, size: '', supported: false })
      continue
    }
    const entry = asRecord(rawRatio)
    const value = asString(entry.value)
    if (!value || value.length > 32) continue
    const mappedSize = asString(entry.size)
    const size = mappedSize && IMAGE_SIZE_PATTERN.test(mappedSize) && uniqueSizes.includes(mappedSize) ? mappedSize : ''
    const note = asString(entry.note)
    const option = { value, size, supported: entry.supported !== false && size.length > 0 }
    if (note) option.note = note
    ratios.push(option)
  }
  const ratioDefaultRaw = asString(source.ratio_default)
  const ratioDefault =
    ratios.find(option => option.value === ratioDefaultRaw && option.supported)?.value ??
    ratios.find(option => option.supported)?.value ??
    ''
  const outputFormats = []
  for (const rawFormat of Array.isArray(source.output_formats) ? source.output_formats : []) {
    const entry = asRecord(rawFormat)
    const value = asString(entry.value)
    if (!value || value.length > 16 || !/^[a-z0-9_]+$/.test(value)) continue
    if (outputFormats.some(option => option.value === value)) continue
    outputFormats.push({
      value,
      label: asString(entry.label) ?? value,
      supported: entry.supported !== false,
    })
  }
  const outputFormatDefaultRaw = asString(source.output_format_default)
  const outputFormatDefault =
    outputFormats.find(option => option.value === outputFormatDefaultRaw && option.supported)?.value ??
    outputFormats.find(option => option.supported)?.value ??
    ''
  const maxReferenceRaw = Math.floor(asNonNegativeNumber(source.max_reference_images) ?? 0)
  const maxReferenceImages = Math.max(0, Math.min(IMAGE_REFERENCE_MAX, maxReferenceRaw))
  return {
    id,
    name: asString(source.name) ?? id,
    sizes: uniqueSizes,
    default_size: preferred !== undefined && uniqueSizes.includes(preferred) ? preferred : uniqueSizes[0],
    supports_multiple: source.supports_multiple === true && maxImages > 1,
    max_images: maxImages,
    size_tiers: sizeTiers,
    billing: {
      unit: asString(billing.unit) ?? 'per_image',
      unit_label: asString(billing.unit_label) ?? '',
      tier_mode: asString(billing.tier_mode) ?? 'flat',
      high_tier_pixels: asNonNegativeNumber(billing.high_tier_pixels) ?? 0,
      note: asString(billing.note) ?? null,
    },
    ratios,
    ratio_default: ratioDefault,
    output_formats: outputFormats,
    output_format_default: outputFormatDefault,
    max_reference_images: maxReferenceImages,
    supports_negative_prompt: source.supports_negative_prompt === true,
    supports_seed: source.supports_seed === true,
  }
}

/** Normalize the catalog note block that explains the image capability rules. */
function normalizeImageNotes(catalog) {
  const notes = asRecord(asRecord(catalog).image_model_notes)
  return {
    sync_generation: notes.sync_generation !== false,
    multiple_images: notes.multiple_images !== false,
    pixel_tiers: notes.pixel_tiers !== false,
    prices_excluded: notes.prices_excluded !== false,
  }
}

/** Project the catalog into the image capability snapshot the Studio panel reads. */
function normalizeImageCatalog(catalog) {
  const source = Array.isArray(asRecord(catalog).image_models) ? catalog.image_models : []
  const models = []
  const seen = new Set()
  for (const item of source) {
    const model = normalizeImageModel(item)
    if (!model || seen.has(model.id)) continue
    seen.add(model.id)
    models.push(model)
  }
  return { models, notes: normalizeImageNotes(catalog) }
}

/** Store a freshly fetched catalog in the runtime image cache. */
function rememberImageCatalog(runtime, catalog) {
  if (!runtime || !runtime.image) return
  const snapshot = normalizeImageCatalog(catalog)
  runtime.image.models = snapshot.models
  runtime.image.notes = snapshot.notes
  runtime.image.fetchedAt = Date.now()
}

/**
 * Read the image capability snapshot (same cache/fallback rules as the video
 * one): a failed refresh falls back to the last snapshot; only a Host that never
 * read the catalog returns `catalog_unavailable`.
 */
async function loadImageCatalog(ctx, runtime) {
  const cache = runtime.image
  if (!cache) {
    return { ok: false, error: { code: 'catalog_unavailable', message: '无法读取创想通算模型目录，图片模型暂不可用' } }
  }
  const now = Date.now()
  if (cache.fetchedAt > 0 && now - cache.fetchedAt < IMAGE_CATALOG_TTL_MS) {
    return { ok: true, models: cache.models, notes: cache.notes, cached: true }
  }
  try {
    const catalog = await fetchCatalog(runtime.catalogConfig.url)
    rememberVideoCatalog(runtime, catalog)
    rememberImageCatalog(runtime, catalog)
    return { ok: true, models: cache.models, notes: cache.notes, cached: false }
  } catch (error) {
    if (cache.fetchedAt > 0) return { ok: true, models: cache.models, notes: cache.notes, cached: true, stale: true }
    const message = error instanceof Error ? error.message : String(error)
    ctx.logger?.warn?.(`${LOG_PREFIX} image catalog read failed: ${message}`)
    return {
      ok: false,
      error: { code: 'catalog_unavailable', message: '无法读取创想通算模型目录，图片模型暂不可用' },
    }
  }
}

/* ------------------------------------------------------------------ */
/* Hub Studio: one capability projection shared by every tab            */
/* ------------------------------------------------------------------ */

/**
 * Project a normalized video model into the tab-agnostic capability blocks.
 *
 * The Client renders a field only if its block exists, so this shape is the
 * single place that decides "video has resolution/duration/ratio/media" — the
 * renderer never special-cases a model id or a family.
 *
 * `media` is `null` for models without any billable media type (e.g. the
 * DashScope/秒族 model): the panel then renders a pure text-to-video form and
 * the Host rejects media for it. `media.image_input` decides whether the
 * 文生视频/图生视频 mode switch appears at all.
 */
function studioVideoCapabilities(model) {
  const mediaTypes = Array.isArray(model.media_types) ? model.media_types : []
  const media =
    mediaTypes.length > 0
      ? {
          types: [...mediaTypes],
          image_input: model.supports_image_input === true,
          video_input: model.supports_video_input === true,
          max_images: model.max_image_inputs > 0 ? model.max_image_inputs : 0,
        }
      : null
  return {
    resolution: { options: [...model.resolutions] },
    duration: { min: model.duration_seconds.min, max: model.duration_seconds.max },
    ratio: { options: [...model.ratios], adaptive: model.adaptive_ratio === true },
    media,
    draft: model.supports_draft === true,
    cancel: model.supports_cancel === true,
    watermark: true,
    seed: true,
    final: model.draft_to_final ? { resolution: model.draft_to_final.final_resolution } : null,
  }
}

/** Project a normalized image model into the same tab-agnostic capability blocks. */
function studioImageCapabilities(model) {
  return {
    size: { options: [...model.sizes], default: model.default_size, tiers: { ...model.size_tiers } },
    multiple: { min: 1, max: model.max_images },
    ratio:
      model.ratios.length > 0
        ? {
            options: model.ratios.map(option => ({
              value: option.value,
              size: option.size,
              supported: option.supported,
              ...(option.note ? { note: option.note } : {}),
            })),
            default: model.ratio_default,
          }
        : null,
    output_format:
      model.output_formats.length > 0
        ? {
            options: model.output_formats.map(option => ({ ...option })),
            default: model.output_format_default,
          }
        : null,
    negative: model.supports_negative_prompt === true,
    seed: model.supports_seed === true,
    reference: model.max_reference_images > 0 ? { max_images: model.max_reference_images } : null,
    draft: false,
    cancel: false,
    watermark: false,
    final: null,
  }
}

/** Build the unified `studio-models` payload (tabs + capability-driven models). */
async function runStudioModels(ctx, runtime, config) {
  const video = await loadVideoCatalog(ctx, runtime)
  const image = await loadImageCatalog(ctx, runtime)
  let detailOrigin = ''
  try {
    detailOrigin = new URL(normalizeCatalogConfig(hubConfigOf(ctx, config)).url).origin
  } catch {
    detailOrigin = ''
  }
  const detailUrl = id => (detailOrigin ? `${detailOrigin}/models/${encodeURIComponent('live:' + id)}` : '')
  const tabs = []
  if (video.ok && video.models.length > 0) {
    tabs.push({
      id: 'video',
      models: video.models.map(model => ({
        id: model.id,
        name: model.name,
        detail_url: detailUrl(model.id),
        capabilities: studioVideoCapabilities(model),
      })),
    })
  }
  if (image.ok && image.models.length > 0) {
    tabs.push({
      id: 'image',
      models: image.models.map(model => ({
        id: model.id,
        name: model.name,
        detail_url: detailUrl(model.id),
        capabilities: studioImageCapabilities(model),
      })),
    })
  }
  if (tabs.length > 0) return { ok: true, data: { tabs } }
  const failure = !video.ok ? video.error : image.error
  return {
    ok: false,
    error: failure ?? { code: 'catalog_unavailable', message: '无法读取创想通算模型目录，生成模型暂不可用' },
  }
}

/**
 * Studio API Key list (1.1.0): read the signed-in user's own tokens from the
 * fixed `/api/plugin/api-keys` endpoint. The backend masks every key; this
 * Host projection only forwards `{id, name, key(masked), status}` so the
 * Client can mirror the web playground's enabled-key dropdown without ever
 * receiving a raw API key. The manage URL points at the website API-key page
 * for the "去添加 →" action when no usable key exists.
 */
async function runStudioApiKeys(ctx, account, runtime) {
  const session = await resolveVideoSession(ctx, account, runtime, '生成')
  if (session.error) return { ok: false, error: session.error }
  const result = await callBackend(account, '/api/plugin/api-keys', { method: 'GET', token: session.token })
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const source = asRecord(result.data)
  const rows = []
  for (const item of Array.isArray(source.data) ? source.data : []) {
    const row = asRecord(item)
    const rawId = asNonNegativeNumber(row.id)
    if (rawId === undefined || !Number.isInteger(rawId) || rawId <= 0) continue
    rows.push({
      id: rawId,
      name: asString(row.name) ?? '',
      key: studioMaskedApiKey(row.key),
      status: asNonNegativeNumber(row.status) ?? 0,
    })
  }
  const apiBase = asString(account.apiBaseValue) || ''
  const manageUrl = apiBase.replace(/\/+$/, '') + '/panel/api-keys'
  return {
    ok: true,
    data: {
      total_count: asNonNegativeNumber(source.total_count) ?? rows.length,
      data: rows,
      manage_url: manageUrl,
    },
  }
}

/** Server-side-equivalent display mask; an already-masked key is never re-masked. */
function studioMaskedApiKey(value) {
  const raw = asString(value) ?? ''
  if (!raw) return ''
  if (raw.includes('****')) return raw
  const text = raw.startsWith('sk-') ? raw : 'sk-' + raw
  if (text.length <= 12) return text.slice(0, 3) + '****'
  return text.slice(0, 6) + '****' + text.slice(-6)
}

/**
 * Validate optional `apiKeyId` (or snake_case `api_key_id`) before forwarding
 * it as the backend's billing subject. Omitted/0 means "not selected" and is
 * forwarded as absent so the backend returns its canonical required error.
 */
function readStudioApiKeyId(source) {
  const record = asRecord(source)
  for (const raw of [record.apiKeyId, record.api_key_id]) {
    if (raw === undefined || raw === null || raw === '' || raw === 0 || raw === '0') continue
    const id = typeof raw === 'number' ? raw : Number(raw)
    if (!Number.isInteger(id) || id <= 0) {
      return { error: { code: 'playground_api_key_invalid', message: 'api_key_id 必须是正整数' } }
    }
    return { id }
  }
  return { id: undefined }
}


/**
 * Read a service without the `inject` requirement. Cordis's `ctx.get(name)`
 * returns `undefined` when the service is not provided in this profile (for
 * example `pluginManager` in a non-profile/headless composition) and does not
 * throw for a missing service (`@deepseek-ai/cordis` ReflectService.get).
 */
function optionalService(ctx, name) {
  try {
    return typeof ctx?.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

/** The config editor service (injected for the catalog module, or read directly). */
function configEditorOf(ctx) {
  const editor = optionalService(ctx, 'configEditor')
  if (editor && typeof editor.edit === 'function') return editor
  const direct = ctx?.configEditor
  return direct && typeof direct.edit === 'function' ? direct : undefined
}

/** Keep the last sync failure short and secret-free (first line, bounded length). */
function sanitizeSyncError(message) {
  const text = typeof message === 'string' ? message : String(message ?? '')
  const line = text.split(/\r?\n/)[0].slice(0, 160)
  return line || 'sync_failed'
}

/* ------------------------------------------------------------------ */
/* Account configuration                                               */
/* ------------------------------------------------------------------ */

function normalizeApiBase(value) {
  const raw = asString(value) ?? DEFAULT_API_BASE
  let url
  try {
    url = new URL(raw)
  } catch {
    return { error: 'api_base_invalid', hint: `apiBase 不是合法的 URL：${raw}` }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { error: 'api_base_invalid', hint: 'apiBase 只支持 http:// 或 https://' }
  }
  if (url.username || url.password) {
    return { error: 'api_base_invalid', hint: 'apiBase 不能携带用户名或密码' }
  }
  if (url.pathname !== '/' || url.search.length > 0 || url.hash.length > 0) {
    return { error: 'api_base_invalid', hint: 'apiBase 只能是源地址（协议 + 主机 + 端口），不能带路径、查询或片段' }
  }
  return { value: url.origin }
}

function normalizeScopeList(value, fallback) {
  const raw = Array.isArray(value)
    ? value.filter(item => typeof item === 'string').map(item => item.trim())
    : typeof value === 'string'
      ? value.split(/\s+/).filter(Boolean)
      : []
  const supported = raw.filter(item => ACCOUNT_SCOPES.includes(item))
  if (supported.length === 0) return [...fallback]
  return [...new Set(supported)]
}

function normalizeAccountConfig(config) {
  const source = asRecord(config)
  const account = asRecord(source.account)
  const apiBase = normalizeApiBase(
    asString(account.apiBase) ?? asString(source.apiBase) ?? DEFAULT_API_BASE,
  )
  const scopes = normalizeScopeList(
    account.scopes,
    asBoolean(account.requestAdminScopes, false) ? [...ACCOUNT_SCOPES] : [...DEFAULT_ACCOUNT_SCOPES],
  )
  const timeout = asPositiveInt(account.requestTimeoutMs) ?? DEFAULT_ACCOUNT_TIMEOUT_MS
  return {
    enabled: account.enabled !== false,
    apiBaseValue: apiBase.value ?? DEFAULT_API_BASE,
    apiBaseError: apiBase.error,
    apiBaseHint: apiBase.hint,
    scopes,
    deviceName: asString(account.deviceName) ?? '',
    autoRefresh: account.autoRefresh !== false,
    requestTimeoutMs: Math.min(60_000, Math.max(1_000, timeout)),
  }
}

/**
 * Normalize the Console (settings page) row config.
 *
 * `sidebarEntry` defaults to `true` (the owner wants the left sidebar entry
 * visible immediately after install); only an explicit `false` turns it off,
 * and any non-boolean value falls back to the default.
 */
function normalizeConsoleConfig(config) {
  const source = asRecord(config)
  return {
    sidebarEntry: source.sidebarEntry !== false,
    showModelDiscount: source.showModelDiscount !== false,
    showComposerAccount: source.showComposerAccount !== false,
  }
}

/**
 * Read the row config the console commands should project: the live plugin
 * row when Cordis exposes `ctx.fiber.entry`, otherwise the config snapshot
 * passed to `apply` (e.g. a non-profile/headless composition).
 */
function hubConfigOf(ctx, fallbackConfig) {
  const live = ctx?.fiber?.entry?.options?.config
  return live !== undefined && live !== null ? asRecord(live) : asRecord(fallbackConfig)
}

/**
 * Build the secret-free console settings projection (`console-settings` /
 * `console-save-settings` data). Tokens stay in the credentials record; the
 * login API key never enters the row config, so nothing sensitive can be
 * projected here.
 */
function consoleRuntimeDiagnostics(ctx, runtime) {
  return {
    pluginVersion: PLUGIN_VERSION,
    enginesDsh: ENGINES_DSH,
    configEditorAvailable: Boolean(configEditorOf(ctx)),
    lastSyncError: asString(runtime?.lastSyncError) ?? null,
  }
}

function consoleSettingsFromConfig(config, runtime, ctx) {
  const source = asRecord(config)
  const catalog = normalizeCatalogConfig(source)
  const account = normalizeAccountConfig(source)
  const consoleConfig = normalizeConsoleConfig(source)
  return {
    sidebarEntry: consoleConfig.sidebarEntry,
    catalogEnabled: catalog.enabled,
    showModelDiscount: consoleConfig.showModelDiscount,
    showComposerAccount: consoleConfig.showComposerAccount,
    modelVisibility: { ...catalog.modelVisibility },
    modelOrder: [...catalog.modelOrder],
    catalogUrl: catalog.url,
    provider: catalog.provider,
    intervalHours: catalog.intervalHours,
    syncOnSessionCreated: catalog.syncOnSessionCreated,
    apiBase: account.apiBaseValue,
    account: {
      scopes: [...account.scopes],
      autoRefresh: account.autoRefresh,
      requestTimeoutMs: account.requestTimeoutMs,
      deviceName: account.deviceName,
    },
    runtime: consoleRuntimeDiagnostics(ctx, runtime),
  }
}

/**
 * `POST /api/cxts-hub/console-save-settings` (owner-only exact Fetch command).
 *
 * Strict whitelist: `{ sidebarEntry?, catalogEnabled?, showModelDiscount?,
 * showComposerAccount?, modelVisibility?, modelOrder? }` with at least one
 * field; unknown keys are rejected without echoing them. A `modelVisibility`
 * patch is merged into the existing map and a `modelOrder` array replaces the
 * persisted order; only the whitelisted keys supplied are rewritten on this
 * plugin's own row (through the config editor); every other key is preserved. Returns the
 * updated projection plus `changed`, or a structured error with
 * `invalid_request` / `config_editor_unavailable` / `hub_row_unavailable` /
 * `config_write_failed` (never the request body, tokens or API keys).
 */
async function saveConsoleSettings(ctx, config, runtime, body) {
  const input = asRecord(body)
  const BOOLEAN_SETTINGS = ['sidebarEntry', 'catalogEnabled', 'showModelDiscount', 'showComposerAccount']
  for (const key of Object.keys(input)) {
    if (!BOOLEAN_SETTINGS.includes(key) && key !== 'modelVisibility' && key !== 'modelOrder') {
      return {
        ok: false,
        error: {
          code: 'invalid_request',
          message: 'console-save-settings 只接受 sidebarEntry / catalogEnabled / showModelDiscount / showComposerAccount / modelVisibility / modelOrder 设置项',
        },
      }
    }
  }
  const booleans = {}
  for (const key of BOOLEAN_SETTINGS) {
    if (!hasOwn(input, key)) continue
    if (typeof input[key] !== 'boolean') {
      return { ok: false, error: { code: 'invalid_request', message: `${key} 必须是布尔值` } }
    }
    booleans[key] = input[key]
  }
  const hasVisibility = hasOwn(input, 'modelVisibility')
  const hasOrder = hasOwn(input, 'modelOrder')
  if (Object.keys(booleans).length === 0 && !hasVisibility && !hasOrder) {
    return {
      ok: false,
      error: { code: 'invalid_request', message: 'console-save-settings 至少需要一个设置项' },
    }
  }
  let visibilityPatch
  if (hasVisibility) {
    const checked = validateModelVisibilityPatch(input.modelVisibility)
    if (checked.error) return { ok: false, error: checked.error }
    visibilityPatch = checked.patch
  }
  let orderValue
  if (hasOrder) {
    const checked = validateModelOrder(input.modelOrder)
    if (checked.error) return { ok: false, error: checked.error }
    orderValue = checked.order
  }

  const editor = configEditorOf(ctx)
  if (!editor) {
    return {
      ok: false,
      error: { code: 'config_editor_unavailable', message: 'DSH configEditor 不可用，工作台设置未保存' },
    }
  }
  const entry = ctx?.fiber?.entry
  if (!entry) {
    return {
      ok: false,
      error: { code: 'hub_row_unavailable', message: '无法定位 cxts-hub 行，工作台设置未保存' },
    }
  }

  const beforeConfig = hubConfigOf(ctx, config)
  const beforeConsole = normalizeConsoleConfig(beforeConfig)
  const beforeCatalog = normalizeCatalogConfig(beforeConfig)
  const beforeVisibility = normalizeModelVisibility(beforeConfig.modelVisibility)
  const beforeOrder = normalizeCatalogConfig(beforeConfig).modelOrder
  const beforeValues = {
    sidebarEntry: beforeConsole.sidebarEntry,
    catalogEnabled: beforeCatalog.enabled,
    showModelDiscount: beforeConsole.showModelDiscount,
    showComposerAccount: beforeConsole.showComposerAccount,
  }
  const changedBooleans = BOOLEAN_SETTINGS.filter(key => hasOwn(booleans, key) && beforeValues[key] !== booleans[key])
  const visibilityChanged =
    hasVisibility && Object.keys(visibilityPatch).some(key => beforeVisibility[key] !== visibilityPatch[key])
  const orderChanged =
    hasOrder && JSON.stringify(beforeOrder) !== JSON.stringify(orderValue)
  if (changedBooleans.length === 0 && !visibilityChanged && !orderChanged) {
    return { ok: true, data: { ...consoleSettingsFromConfig(beforeConfig, runtime, ctx), changed: false } }
  }
  const mergedVisibility = hasVisibility ? { ...beforeVisibility, ...visibilityPatch } : beforeVisibility

  try {
    await editor.edit(entry, candidate => {
      const next = { ...asRecord(candidate) }
      for (const key of changedBooleans) {
        if (key === 'catalogEnabled') {
          next.catalog = { ...asRecord(next.catalog), enabled: booleans.catalogEnabled }
        } else {
          next[key] = booleans[key]
        }
      }
      if (visibilityChanged) {
        next.modelVisibility = { ...normalizeModelVisibility(next.modelVisibility), ...visibilityPatch }
      }
      if (orderChanged) next.modelOrder = [...orderValue]
      return next
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return {
      ok: false,
      error: { code: 'config_write_failed', message: `保存工作台设置失败：${message}` },
    }
  }
  // The edit makes DSH persist the row (and may restart this plugin), so build
  // the response from the candidate we just wrote rather than a stale snapshot.
  const afterConfig = { ...asRecord(entry?.options?.config ?? beforeConfig) }
  for (const key of changedBooleans) {
    if (key === 'catalogEnabled') {
      afterConfig.catalog = { ...asRecord(afterConfig.catalog), enabled: booleans.catalogEnabled }
    } else {
      afterConfig[key] = booleans[key]
    }
  }
  if (visibilityChanged) afterConfig.modelVisibility = mergedVisibility
  if (orderChanged) afterConfig.modelOrder = [...orderValue]
  return { ok: true, data: { ...consoleSettingsFromConfig(afterConfig, runtime, ctx), changed: true } }
}

function defaultDeviceName() {
  const host =
    (typeof process !== 'undefined' && (process.env?.COMPUTERNAME || process.env?.HOSTNAME)) || 'device'
  const name = `DSH (${String(host)})`
  return name.length > 64 ? name.slice(0, 64) : name
}

function splitScopes(scope) {
  return asString(scope) ? asString(scope).split(/\s+/).filter(Boolean) : []
}

function capabilitiesFor(scopes) {
  const granted = new Set(scopes)
  return {
    catalog: true,
    video: granted.has('video:write'),
    adminRead: granted.has('admin:read'),
    adminWrite: granted.has('admin:write'),
  }
}

/** Local role taxonomy of the CxTS backend (1 user, 10 admin, 100 root). */
function roleKind(role) {
  const value = asNonNegativeNumber(role)
  if (value === undefined) return 'unknown'
  if (value >= 100) return 'root'
  if (value >= 10) return 'admin'
  if (value >= 1) return 'user'
  return 'unknown'
}

/* ------------------------------------------------------------------ */
/* Credentials storage (tokens stay on the Host)                       */
/* ------------------------------------------------------------------ */

function credentialsOf(ctx) {
  try {
    const service = typeof ctx.get === 'function' ? ctx.get('credentials') : undefined
    return service && typeof service.readRecord === 'function' ? service : undefined
  } catch {
    return undefined
  }
}

async function readAccountRecord(ctx) {
  const credentials = credentialsOf(ctx)
  if (!credentials) return { error: 'credentials_unavailable' }
  try {
    const record = await credentials.readRecord(ACCOUNT_RECORD_KEY)
    if (!record || typeof record !== 'object') return { payload: undefined }
    if (record.kind !== 'grant') return { payload: undefined }
    return { payload: asRecord(record.payload) }
  } catch {
    return { error: 'credentials_error' }
  }
}

async function writeAccountRecord(ctx, payload) {
  const credentials = credentialsOf(ctx)
  if (!credentials) return { ok: false, error: 'credentials_unavailable' }
  try {
    await credentials.modifyRecord(ACCOUNT_RECORD_KEY, async () => ({ kind: 'grant', payload }))
    return { ok: true }
  } catch {
    return { ok: false, error: 'credentials_error' }
  }
}

/**
 * Read-decide-replace one record under the credentials write lock. The
 * expected refresh token guards against overwriting a token another writer
 * rotated between our network round trip and this write.
 */
async function replaceAccountRecord(ctx, expectedRefreshToken, payload) {
  const credentials = credentialsOf(ctx)
  if (!credentials) return { ok: false, error: 'credentials_unavailable' }
  let result
  try {
    await credentials.modifyRecord(ACCOUNT_RECORD_KEY, async current => {
      const currentPayload = asRecord(asRecord(current).payload)
      const currentRefresh = asString(currentPayload.refreshToken)
      if (currentRefresh && expectedRefreshToken && currentRefresh !== expectedRefreshToken) {
        result = currentPayload
        return current
      }
      result = payload
      return { kind: 'grant', payload }
    })
    return { ok: true, payload: result ?? payload }
  } catch {
    return { ok: false, error: 'credentials_error' }
  }
}

async function deleteAccountRecord(ctx) {
  const credentials = credentialsOf(ctx)
  if (!credentials) return { ok: false, error: 'credentials_unavailable' }
  try {
    await credentials.deleteRecord(ACCOUNT_RECORD_KEY)
    return { ok: true }
  } catch {
    return { ok: false, error: 'credentials_error' }
  }
}

/**
 * 把登录用的 CxTS API Key 写入 DSH 凭据库中 provider 引用的凭据名（如 CXTS_API_KEY）。
 * 仅保存在 DSH 本机凭据库，不写 profile 配置/日志；失败不阻断登录。
 */
async function storeProviderAPIKey(ctx, apiKey) {
  const value = typeof apiKey === 'string' ? apiKey.trim() : ''
  if (!value) return false
  const credentials = credentialsOf(ctx)
  if (!credentials || typeof credentials.set !== 'function') return false
  try {
    await credentials.set(PROVIDER_API_KEY_REF, value)
    return true
  } catch {
    return false
  }
}

/**
 * Read the provider API key from the DSH credential store on the Host only.
 * The value never enters the row config, a log line, a Host response or the
 * browser. Empty values mean the key is not configured.
 */
async function resolveProviderAPIKeyInfo(ctx) {
  try {
    const credentials = typeof ctx.get === 'function' ? ctx.get('credentials') : undefined
    if (!credentials || typeof credentials.resolve !== 'function') return undefined
    const resolved = await credentials.resolve(PROVIDER_API_KEY_REF)
    const value =
      typeof resolved === 'string'
        ? resolved
        : resolved && typeof resolved === 'object' && typeof resolved.value === 'string'
          ? resolved.value
          : undefined
    const trimmed = typeof value === 'string' ? value.trim() : ''
    if (!trimmed) return undefined
    const rawSource =
      resolved && typeof resolved === 'object' && typeof resolved.source === 'string' ? resolved.source.trim() : ''
    const source =
      rawSource === 'file' ? 'file' : rawSource === 'env' || rawSource.endsWith('-env') ? 'env' : rawSource.slice(0, 24) || 'unknown'
    return { key: trimmed, source }
  } catch {
    return undefined
  }
}

async function resolveProviderAPIKey(ctx) {
  const info = await resolveProviderAPIKeyInfo(ctx)
  return info ? info.key : undefined
}

/**
 * Non-reversible change detector for the Host-held provider key. It is only
 * stored inside the Host credentials record so auto-login can tell whether a
 * previous explicit logout/invalid-key suppression still applies to this key.
 * The fingerprint is never returned by any command or written to a log.
 */
async function providerKeyFingerprint(value) {
  const text = typeof value === 'string' ? value : ''
  if (!text) return ''
  try {
    const subtle = globalThis.crypto && globalThis.crypto.subtle
    if (subtle && typeof subtle.digest === 'function' && typeof TextEncoder === 'function') {
      const digest = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(text)))
      return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
    }
  } catch {
    // Fall back to the deterministic local tag below when WebCrypto is absent.
  }
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  return `local-${hash.toString(16).padStart(8, '0')}-${text.length}`
}

/** Read the Host-only auto-login suppression marker; never exposes a key. */
async function readAutoLoginSuppression(ctx) {
  const credentials = credentialsOf(ctx)
  if (!credentials || typeof credentials.readRecord !== 'function') return null
  try {
    const record = await credentials.readRecord(AUTO_LOGIN_RECORD_KEY)
    if (!record || typeof record !== 'object' || record.kind !== 'grant') return null
    const payload = asRecord(record.payload)
    if (payload.suppressed !== true) return null
    return {
      fingerprint: asString(payload.keyFingerprint) ?? '',
      apiBase: asString(payload.apiBase) ?? '',
      reason: asString(payload.reason) ?? 'suppressed',
      strategyVersion: asNonNegativeNumber(payload.strategyVersion) ?? 1,
      identifierSource: asString(payload.identifierSource) ?? '',
    }
  } catch {
    return null
  }
}

/**
 * Explicit logout suppression survives strategy upgrades and only stops when
 * the key/apiBase changes or the user explicitly retries/logs in. Failure
 * suppressions are versioned so a stale 1.1.9 invalid_credentials record can
 * never block the 1.1.10 key-owner strategy.
 */
function suppressionApplies(suppressed, fingerprint, apiBase) {
  if (!suppressed || suppressed.fingerprint !== fingerprint || suppressed.apiBase !== apiBase) return false
  if (suppressed.reason === 'logout') return true
  return suppressed.strategyVersion === AUTO_LOGIN_STRATEGY_VERSION
}

/**
 * Suppress automatic retries after an explicit logout or a terminal key
 * failure. The record carries only a one-way fingerprint, apiBase and a stable
 * reason code — never the API key, an account name or a token.
 */
async function writeAutoLoginSuppression(ctx, account, keyFingerprint, reason, identifierSource = 'api-key-owner') {
  const credentials = credentialsOf(ctx)
  if (!credentials || typeof credentials.modifyRecord !== 'function') return false
  try {
    await credentials.modifyRecord(AUTO_LOGIN_RECORD_KEY, async () => ({
      kind: 'grant',
      payload: {
        schema: 1,
        suppressed: true,
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
        keyFingerprint,
        apiBase: account.apiBaseValue,
        reason,
        identifierSource,
        updatedAt: nowSeconds(),
      },
    }))
    return true
  } catch {
    return false
  }
}

/** Manual sign-in, a successful auto sign-in or a newer key clears suppression. */
async function clearAutoLoginSuppression(ctx) {
  const credentials = credentialsOf(ctx)
  if (!credentials || typeof credentials.deleteRecord !== 'function') return false
  try {
    await credentials.deleteRecord(AUTO_LOGIN_RECORD_KEY)
    return true
  } catch {
    return false
  }
}

function emptyAutoLoginRuntimeState() {
  return {
    lastOutcome: '',
    lastCode: '',
    lastAttemptAt: null,
    lastSuppressionWritten: false,
    keySource: '',
    keyFingerprintPrefix: '',
    identifierSource: 'api-key-owner',
    identifierHashPrefix: '',
  }
}

function recordAutoLoginRuntime(runtime, patch) {
  if (!runtime || typeof runtime !== 'object') return
  const current = asRecord(runtime.autoLogin)
  runtime.autoLogin = { ...emptyAutoLoginRuntimeState(), ...current, ...asRecord(patch) }
}

async function buildAutoLoginDiagnostics(ctx, account, runtime) {
  const keyInfo = await resolveProviderAPIKeyInfo(ctx)
  const keyFingerprint = keyInfo ? await providerKeyFingerprint(keyInfo.key) : ''
  const storedSuppression = await readAutoLoginSuppression(ctx)
  const activeSuppression = keyInfo ? suppressionApplies(storedSuppression, keyFingerprint, account.apiBaseValue) : false
  const state = asRecord(runtime && runtime.autoLogin)
  return {
    strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
    autoLoginStrategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
    identifierSource: asString(state.identifierSource) ?? 'api-key-owner',
    keyConfigured: Boolean(keyInfo),
    keySource: keyInfo ? keyInfo.source : '',
    keyFingerprintPrefix: keyFingerprint ? keyFingerprint.slice(0, 8) : '',
    suppressed: Boolean(activeSuppression),
    suppressionReason: activeSuppression ? storedSuppression.reason : '',
    suppressionIgnored: Boolean(storedSuppression && !activeSuppression),
    lastOutcome: asString(state.lastOutcome) ?? '',
    lastCode: asString(state.lastCode) ?? '',
    lastAttemptAt: asNonNegativeNumber(state.lastAttemptAt) ?? null,
    lastSuppressionWritten: state.lastSuppressionWritten === true,
    identifierHashPrefix: asString(state.identifierHashPrefix) ?? '',
  }
}

function autoLoginLogText(fields) {
  const parts = ['auto_login']
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === '') continue
    parts.push(`${key}=${typeof value === 'boolean' ? String(value) : String(value)}`)
  }
  return parts.join(' ')
}

/**
 * A credential reference update clears failure suppressions (including a
 * re-save of the same Key). Explicit logout suppression is preserved for the
 * same Key/apiBase and cleared only when the Key actually changes.
 */
async function handleProviderKeyUpdated(ctx, runtime) {
  const keyInfo = await resolveProviderAPIKeyInfo(ctx)
  const fingerprint = keyInfo ? await providerKeyFingerprint(keyInfo.key) : ''
  const suppressed = await readAutoLoginSuppression(ctx)
  if (!suppressed) return
  if (suppressed.reason === 'logout' && (!fingerprint || suppressed.fingerprint === fingerprint)) return
  const cleared = await clearAutoLoginSuppression(ctx)
  if (cleared) {
    ctx.logger?.info?.(
      autoLoginLogText({
        outcome: 'suppression_cleared',
        reason: 'credential_updated',
        previousReason: suppressed.reason,
        keyFingerprintPrefix: fingerprint ? fingerprint.slice(0, 8) : '',
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
      }),
    )
  }
}

/* ------------------------------------------------------------------ */
/* Backend HTTP client                                                 */
/* ------------------------------------------------------------------ */

/**
 * Call one CxTS plugin API endpoint. Success requires the backend envelope
 * `{ success: true, data }`; every failure returns the stable machine code.
 * Request bodies (which may carry the login API key) and authorization headers
 * are never logged or echoed.
 */
async function callBackend(account, path, options = {}) {
  if (account.apiBaseError) {
    return { ok: false, error: { code: 'api_base_invalid', message: account.apiBaseHint } }
  }
  const method = options.method ?? 'POST'
  const hasBody = method !== 'GET' && method !== 'HEAD'
  const headers = { accept: 'application/json' }
  if (hasBody) headers['content-type'] = 'application/json'
  if (options.token) headers.authorization = `Bearer ${options.token}`

  const controller = typeof AbortController === 'function' ? new AbortController() : undefined
  const timer = controller ? setTimeout(() => controller.abort(), account.requestTimeoutMs) : undefined
  try {
    const response = await fetch(account.apiBaseValue + path, {
      method,
      headers,
      body: hasBody ? JSON.stringify(options.body ?? {}) : undefined,
      signal: controller?.signal,
      cache: 'no-store',
    })
    let text
    try {
      text = await response.text()
    } catch {
      return { ok: false, status: response.status, error: { code: 'invalid_response', message: '读取创想通算响应失败' } }
    }
    let body
    try {
      body = text.length > 0 ? JSON.parse(text) : {}
    } catch {
      // A 404 without a plugin envelope is a deployment problem (no H2/H2c
      // plugin API at apiBase), not a business error.
      if (response.status === 404) {
        return {
          ok: false,
          status: 404,
          error: { code: 'api_unavailable', message: '创想通算插件接口不可用（HTTP 404），请确认 apiBase 已部署 H2 后端' },
        }
      }
      return { ok: false, status: response.status, error: { code: 'invalid_response', message: '创想通算返回了无法解析的响应' } }
    }
    const envelope = asRecord(body)
    if (envelope.success === true) return { ok: true, status: response.status, data: envelope.data }
    // A 404 that *does* carry the plugin error envelope is a real business
    // answer (for example `task_not_found` from GET /api/plugin/video/tasks/:id),
    // so the stable backend code wins over the generic deployment error.
    const code =
      asString(envelope.code) ??
      (response.status === 404
        ? 'api_unavailable'
        : response.status === 429
          ? 'too_many_requests'
          : response.status >= 500
            ? 'server_error'
            : 'request_failed')
    const message = asString(envelope.message) ?? `HTTP ${response.status}`
    return { ok: false, status: response.status, error: { code, message } }
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error)
    if (/abort|timeout/i.test(raw)) {
      return { ok: false, error: { code: 'timeout', message: '连接创想通算超时，请稍后重试' } }
    }
    return { ok: false, error: { code: 'network_error', message: '无法连接创想通算服务，请检查 apiBase 与服务状态' } }
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/* ------------------------------------------------------------------ */
/* Status projection                                                   */
/* ------------------------------------------------------------------ */

function publicBase(ctx, account, runtime) {
  return {
    apiBase: account.apiBaseValue,
    accountEnabled: account.enabled,
    credentialsAvailable: Boolean(credentialsOf(ctx)),
    hostCommandAvailable: runtime.routesRegistered > 0,
    requestedScopes: [...account.scopes],
    deviceName: account.deviceName || defaultDeviceName(),
    autoRefresh: account.autoRefresh,
    loginMethods: Object.keys(LOGIN_METHODS),
    capabilities: capabilitiesFor([]),
    phase: 'signedOut',
    authMethod: null,
    notice: null,
  }
}

function signedInFields(payload) {
  const scopes = normalizeScopeList(payload.scopes ?? payload.scope, [])
  const singleScope = asString(payload.scope) ?? scopes.join(' ')
  const user = asRecord(payload.user)
  const userId = asNonNegativeNumber(user.id)
  const authMethod = asString(payload.authMethod)
  return {
    user: userId === undefined && !asString(user.username) ? null : {
      id: userId === undefined ? null : userId,
      username: asString(user.username) ?? '',
    },
    role: asNonNegativeNumber(payload.role) ?? null,
    roleKind: roleKind(payload.role),
    scope: singleScope,
    scopes,
    deviceName: asString(payload.deviceName) ?? null,
    authMethod: authMethod === 'key' || authMethod === 'password' ? authMethod : null,
    tokenExpiresAt: asNonNegativeNumber(payload.expiresAt) ?? null,
    refreshExpiresAt: asNonNegativeNumber(payload.refreshExpiresAt) ?? null,
    signedInAt: asNonNegativeNumber(payload.signedInAt) ?? null,
    capabilities: capabilitiesFor(scopes),
  }
}

async function buildStatus(ctx, account, runtime, options = {}) {
  const base = publicBase(ctx, account, runtime)

  if (!account.enabled) {
    return { ...base, phase: 'disabled', notice: { code: 'account_disabled', message: '账号模块已关闭（account.enabled=false）' } }
  }
  if (account.apiBaseError) {
    return { ...base, phase: 'error', notice: { code: 'api_base_invalid', message: account.apiBaseHint } }
  }
  if (!base.credentialsAvailable) {
    return { ...base, phase: 'unavailable', notice: { code: 'credentials_unavailable', message: 'DSH 凭据存储不可用' } }
  }

  const read = await readAccountRecord(ctx)
  if (read.error) {
    return { ...base, phase: 'error', notice: { code: read.error, message: '读取 DSH 凭据记录失败' } }
  }
  const payload = read.payload
  if (!payload) return { ...base, phase: 'signedOut', notice: null }

  const storedApiBase = asString(payload.apiBase)
  if (storedApiBase && storedApiBase !== account.apiBaseValue) {
    return { ...base, phase: 'signedOut', notice: { code: 'api_base_changed', message: 'apiBase 已变更，请重新登录' } }
  }

  let active = payload
  const expiresAt = asNonNegativeNumber(active.expiresAt) ?? 0
  const refreshExpiresAt = asNonNegativeNumber(active.refreshExpiresAt) ?? 0
  const tokenExpired = expiresAt <= nowSeconds() + TOKEN_REFRESH_MARGIN_SECONDS

  if (tokenExpired && options.allowRefresh !== false) {
    if (!account.autoRefresh || refreshExpiresAt <= nowSeconds()) {
      if (refreshExpiresAt > 0 && refreshExpiresAt <= nowSeconds()) await deleteAccountRecord(ctx)
      return {
        ...base,
        phase: 'expired',
        notice: { code: 'token_expired', message: '登录已过期，请重新登录' },
      }
    }
    const refreshed = await refreshTokens(ctx, account, active)
    if (!refreshed.ok) {
      const code = refreshed.error.code
      if (code === 'invalid_grant' || code === 'token_revoked' || code === 'token_expired') {
        await deleteAccountRecord(ctx)
        return { ...base, phase: 'expired', notice: { code: 'token_expired', message: '登录已过期，请重新登录' } }
      }
      return {
        ...base,
        phase: 'expired',
        notice: { code: 'refresh_failed', message: refreshed.error.message ?? '刷新登录令牌失败，请稍后重试' },
      }
    }
    active = refreshed.payload
  } else if (tokenExpired) {
    return { ...base, phase: 'expired', notice: { code: 'token_expired', message: '登录已过期，请重新登录' } }
  }

  const notice = options.notice ? { ...options.notice } : null
  return { ...base, phase: 'signedIn', ...signedInFields(active), notice }
}

/* ------------------------------------------------------------------ */
/* Token refresh                                                       */
/* ------------------------------------------------------------------ */

async function refreshTokens(ctx, account, payload) {
  const oldRefresh = asString(payload.refreshToken)
  if (!oldRefresh) return { ok: false, error: { code: 'invalid_grant', message: '缺少 refresh token，请重新登录' } }

  const result = await callBackend(account, '/api/plugin/token/refresh', {
    method: 'POST',
    body: { refresh_token: oldRefresh },
  })
  if (!result.ok) return { ok: false, error: result.error }

  const pair = asRecord(result.data)
  const accessToken = asString(pair.access_token)
  const refreshToken = asString(pair.refresh_token)
  if (!accessToken || !refreshToken) {
    return { ok: false, error: { code: 'invalid_response', message: '创想通算刷新响应缺少令牌' } }
  }
  const issuedAt = nowSeconds()
  const scope = asString(pair.scope) ?? asString(payload.scope) ?? ''
  const next = {
    ...payload,
    schema: 1,
    apiBase: account.apiBaseValue,
    accessToken,
    refreshToken,
    tokenType: asString(pair.token_type) ?? asString(payload.tokenType) ?? 'Bearer',
    scope,
    scopes: splitScopes(scope),
    deviceName: asString(pair.device_name) ?? asString(payload.deviceName) ?? '',
    expiresAt:
      asNonNegativeNumber(pair.expires_at) ?? issuedAt + (asNonNegativeNumber(pair.expires_in) ?? DEFAULT_ACCESS_TTL_SECONDS),
    refreshExpiresAt:
      asNonNegativeNumber(pair.refresh_expires_at) ??
      issuedAt + (asNonNegativeNumber(pair.refresh_expires_in) ?? DEFAULT_REFRESH_TTL_SECONDS),
    updatedAt: issuedAt,
  }
  const replaced = await replaceAccountRecord(ctx, oldRefresh, next)
  if (!replaced.ok) return { ok: false, error: { code: replaced.error, message: '保存刷新后的令牌失败' } }
  return { ok: true, payload: replaced.payload }
}

/** Read `GET /api/plugin/me` with the Host-held access token. */
async function fetchPluginProfile(account, accessToken) {
  const result = await callBackend(account, '/api/plugin/me', { method: 'GET', token: accessToken })
  if (!result.ok) return { ok: false, error: result.error }
  const data = asRecord(result.data)
  const user = asRecord(data.user)
  return {
    ok: true,
    profile: {
      user: {
        id: asNonNegativeNumber(user.id) ?? null,
        username: asString(user.username) ?? '',
      },
      role: asNonNegativeNumber(data.role) ?? null,
      scope: asString(data.scope) ?? '',
      scopes: Array.isArray(data.scopes)
        ? data.scopes.filter(item => typeof item === 'string')
        : splitScopes(data.scope),
      deviceName: asString(data.device_name) ?? '',
    },
  }
}

async function storeProfile(ctx, payload, profile) {
  const refreshToken = asString(payload.refreshToken)
  const next = {
    ...payload,
    user: profile.user,
    role: profile.role,
    scope: profile.scope || asString(payload.scope) || '',
    scopes: profile.scopes.length > 0 ? profile.scopes : splitScopes(payload.scope),
    deviceName: profile.deviceName || asString(payload.deviceName) || '',
    updatedAt: nowSeconds(),
  }
  const replaced = await replaceAccountRecord(ctx, refreshToken, next)
  if (!replaced.ok) return { ok: false, error: replaced.error }
  return { ok: true, payload: replaced.payload }
}

/* ------------------------------------------------------------------ */
/* Sign-in (account name + API Key)                                    */
/* ------------------------------------------------------------------ */

/**
 * Validate the command payload for the only sign-in method (account name +
 * API key). Only field presence is checked here; the backend decides whether
 * the API key is valid and belongs to the named account. The account name
 * accepts a username or e-mail; both fields are trimmed.
 */
function readLoginInput(body) {
  const source = asRecord(body)
  const identifier = asString(source.identifier)
  if (!identifier) return { error: { code: 'missing_identifier', message: '请输入账号名称（用户名或邮箱）' } }
  const apiKey = asString(source.apiKey) ?? asString(source.api_key)
  if (!apiKey) return { error: { code: 'missing_api_key', message: '请输入 CxTS API Key' } }
  return { identifier, apiKey }
}

/**
 * Backend sign-in failures keep their stable code so the page can distinguish
 * a wrong account name or API key (`invalid_credentials`), an invalid /
 * expired / disabled API key (`invalid_api_key` / `api_key_expired` /
 * `api_key_disabled`), permission and rate-limit errors. `forbidden` is mapped
 * to `permission_denied`; every other code is passed through unchanged. The
 * message never contains the API key.
 */
function adaptLoginError(error) {
  const source = asRecord(error)
  const code = asString(source.code) ?? 'request_failed'
  const message = asString(source.message) ?? ''
  if (code === 'forbidden') return { code: 'permission_denied', message }
  return { code, message }
}

/**
 * Persist a key-based sign-in result and the provider API key. Shared by the
 * manual account-name + API-key flow and the Host-only key-owner auto-login.
 * It never logs the API key or token values.
 */
async function completeKeySignIn(ctx, account, options = {}) {
  const pair = asRecord(options.data)
  const accessToken = asString(pair.access_token)
  const refreshToken = asString(pair.refresh_token)
  if (!accessToken || !refreshToken) {
    ctx.logger?.warn?.(`${LOG_PREFIX} key sign-in response did not contain a token pair`)
    return { ok: false, error: { code: 'invalid_response', message: '创想通算登录响应缺少令牌' } }
  }
  const issuedAt = nowSeconds()
  const scopeValue = asString(pair.scope) ?? asString(options.requestedScope) ?? ''
  let user = null
  let role = null
  const profileResult = await fetchPluginProfile(account, accessToken)
  if (profileResult.ok) {
    user = profileResult.profile.user
    role = profileResult.profile.role
  } else {
    ctx.logger?.warn?.(`${LOG_PREFIX} profile read failed after key sign-in: ${profileResult.error.code}`)
  }
  const payload = {
    schema: 1,
    apiBase: account.apiBaseValue,
    authMethod: 'key',
    accessToken,
    refreshToken,
    tokenType: asString(pair.token_type) ?? 'Bearer',
    scope: scopeValue,
    scopes: splitScopes(scopeValue),
    deviceName: asString(pair.device_name) ?? asString(options.deviceName) ?? '',
    user,
    role,
    expiresAt:
      asNonNegativeNumber(pair.expires_at) ?? issuedAt + (asNonNegativeNumber(pair.expires_in) ?? DEFAULT_ACCESS_TTL_SECONDS),
    refreshExpiresAt:
      asNonNegativeNumber(pair.refresh_expires_at) ??
      issuedAt + (asNonNegativeNumber(pair.refresh_expires_in) ?? DEFAULT_REFRESH_TTL_SECONDS),
    signedInAt: issuedAt,
    updatedAt: issuedAt,
  }
  const stored = await writeAccountRecord(ctx, payload)
  if (!stored.ok) {
    ctx.logger?.error?.(`${LOG_PREFIX} failed to save the signed-in token record: ${stored.error}`)
    return { ok: false, error: { code: stored.error, message: '无法把登录令牌写入 DSH 凭据存储' } }
  }
  const apiKey = asString(options.apiKey)
  if (apiKey) {
    // 登录用的账号 API Key 同步写入 DSH 凭据库，供 llm-pi-ai 的 cxts provider（apiKeyEnv=CXTS_API_KEY）直接认证；
    // 不写入 profile 配置或日志，避免用户在设置页重复粘贴。
    const providerKeySaved = await storeProviderAPIKey(ctx, apiKey)
    if (!providerKeySaved) {
      ctx.logger?.warn?.(`${LOG_PREFIX} signed in, but the provider API key credential could not be stored`)
    }
  }
  // A successful manual or automatic sign-in clears any previous logout or
  // invalid-key suppression for the current key.
  await clearAutoLoginSuppression(ctx)
  return { ok: true, payload, scopeValue, profileOk: profileResult.ok }
}

async function performLoginWith(ctx, account, runtime, body) {
  if (!account.enabled) {
    return { ok: false, error: { code: 'account_disabled', message: '账号模块已关闭（account.enabled=false）' } }
  }
  if (account.apiBaseError) {
    return { ok: false, error: { code: 'api_base_invalid', message: account.apiBaseHint } }
  }
  if (!credentialsOf(ctx)) {
    return { ok: false, error: { code: 'credentials_unavailable', message: 'DSH 凭据存储不可用，无法保存登录令牌' } }
  }

  // Already signed in: keep the current session instead of replacing it.
  const current = await buildStatus(ctx, account, runtime)
  if (current.phase === 'signedIn') return { ok: true, data: current }
  if (current.phase === 'disabled' || current.phase === 'unavailable') {
    return { ok: false, error: { code: current.notice?.code ?? 'account_disabled', message: current.notice?.message ?? '账号模块不可用' } }
  }

  const input = readLoginInput(body)
  if (input.error) return { ok: false, error: input.error }

  const scope = account.scopes.join(' ')
  const deviceName = account.deviceName || defaultDeviceName()
  // The account name and API key exist only in this request body. The backend
  // checks that the API key belongs to the named account (username or e-mail).
  const requestBody = {
    identifier: input.identifier,
    api_key: input.apiKey,
    device_name: deviceName,
    scope,
  }

  const result = await callBackend(account, LOGIN_METHODS.key, { method: 'POST', body: requestBody })
  if (!result.ok) {
    const failure = adaptLoginError(result.error)
    // Never log the request body, the API key or the account name.
    ctx.logger?.warn?.(`${LOG_PREFIX} key sign-in failed: ${failure.code}`)
    return { ok: false, error: failure }
  }

  const completed = await completeKeySignIn(ctx, account, {
    data: result.data,
    apiKey: input.apiKey,
    requestedScope: scope,
    deviceName,
  })
  if (!completed.ok) return completed

  // Log only the stable outcome; the submitted account name and API key are
  // never written to a log line.
  ctx.logger?.info?.(
    `${LOG_PREFIX} key sign-in succeeded (role: ${roleKind(completed.payload.role)}, scope: ${completed.scopeValue})`,
  )
  const status = await buildStatus(ctx, account, runtime, {
    notice: completed.profileOk
      ? null
      : { code: 'profile_unavailable', message: '已登录，但读取用户信息失败' },
  })
  return { ok: true, data: status }
}

/**
 * Serialize manual (`login/key`) and automatic sign-in attempts. The second
 * waiter re-reads status and becomes a no-op when the first attempt succeeded,
 * so concurrent tabs, the brand onboarding helper and an automatic attempt
 * cannot mint duplicate sessions.
 */
async function loginWith(ctx, account, runtime, body) {
  const previous = runtime.loginInFlight || Promise.resolve()
  const current = previous
    .catch(() => undefined)
    .then(() => performLoginWith(ctx, account, runtime, body))
  runtime.loginInFlight = current
  try {
    return await current
  } finally {
    if (runtime.loginInFlight === current) runtime.loginInFlight = null
  }
}

/**
 * The automatic sign-in command body never carries an API key. The 1.1.10
 * client sends `{}` (or `{retry:true}` from the explicit retry action); the
 * optional legacy `identifier` is accepted for a 1.1.9 client but ignored
 * because the backend resolves the account from the Host-held key itself.
 */
function readAutoLoginInput(body) {
  const source = asRecord(body)
  if (Object.keys(source).some(key => key !== 'identifier' && key !== 'retry')) {
    return {
      error: {
        code: 'invalid_request',
        message: 'auto-login 只接受可选的 retry；API Key 仅从 Host 凭据库读取',
      },
    }
  }
  if (Object.prototype.hasOwnProperty.call(source, 'retry') && typeof source.retry !== 'boolean') {
    return { error: { code: 'invalid_request', message: 'auto-login retry 必须是布尔值' } }
  }
  return { retry: source.retry === true }
}

async function performAutoLoginWithProviderKey(ctx, account, runtime, body) {
  const input = readAutoLoginInput(body)
  if (input.error) return { ok: false, error: input.error }

  const current = await buildStatus(ctx, account, runtime)
  if (current.phase === 'signedIn') {
    recordAutoLoginRuntime(runtime, { lastOutcome: 'skipped', lastCode: 'already_signed_in', lastSuppressionWritten: false })
    return {
      ok: true,
      data: { ...current, autoLogin: { attempted: false, ok: true, code: 'already_signed_in' } },
    }
  }
  if (current.phase === 'disabled' || current.phase === 'unavailable' || current.phase === 'error') {
    const code = current.notice?.code || current.phase
    recordAutoLoginRuntime(runtime, {
      lastOutcome: 'failed',
      lastCode: code,
      lastAttemptAt: nowSeconds(),
      lastSuppressionWritten: false,
    })
    ctx.logger?.warn?.(
      autoLoginLogText({
        outcome: 'failed',
        code,
        apiBase: account.apiBaseValue,
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
        suppressionWritten: false,
      }),
    )
    return {
      ok: true,
      data: { ...current, autoLogin: { attempted: false, ok: false, code, retryable: false } },
    }
  }

  const keyInfo = await resolveProviderAPIKeyInfo(ctx)
  if (!keyInfo) {
    recordAutoLoginRuntime(runtime, {
      lastOutcome: 'no_key',
      lastCode: 'no_provider_key',
      lastAttemptAt: nowSeconds(),
      lastSuppressionWritten: false,
      keySource: '',
      keyFingerprintPrefix: '',
      identifierSource: 'api-key-owner',
      identifierHashPrefix: '',
    })
    ctx.logger?.warn?.(
      autoLoginLogText({
        outcome: 'no_key',
        apiBase: account.apiBaseValue,
        keyConfigured: false,
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
      }),
    )
    return {
      ok: true,
      data: { ...current, autoLogin: { attempted: false, ok: false, code: 'no_provider_key', retryable: false } },
    }
  }

  const fingerprint = await providerKeyFingerprint(keyInfo.key)
  const keyFingerprintPrefix = fingerprint.slice(0, 8)
  const storedSuppression = await readAutoLoginSuppression(ctx)
  const activeSuppression = suppressionApplies(storedSuppression, fingerprint, account.apiBaseValue)
  if (activeSuppression && !input.retry) {
    recordAutoLoginRuntime(runtime, {
      lastOutcome: 'suppressed',
      lastCode: 'suppressed',
      lastAttemptAt: nowSeconds(),
      lastSuppressionWritten: true,
      keySource: keyInfo.source,
      keyFingerprintPrefix,
      identifierSource: 'api-key-owner',
      identifierHashPrefix: '',
    })
    ctx.logger?.info?.(
      autoLoginLogText({
        outcome: 'suppressed',
        code: 'suppressed',
        reason: storedSuppression.reason,
        apiBase: account.apiBaseValue,
        keySource: keyInfo.source,
        keyFingerprintPrefix,
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
        suppressionWritten: true,
        identifierSource: 'api-key-owner',
      }),
    )
    return {
      ok: true,
      data: {
        ...current,
        autoLogin: {
          attempted: false,
          ok: false,
          code: 'suppressed',
          reason: storedSuppression.reason,
          suppressed: true,
          suppressionWritten: true,
          retryable: true,
        },
      },
    }
  }
  // Explicit user retry clears the suppression (including an old logout
  // suppression) and attempts key-owner login again.
  if (activeSuppression && input.retry) await clearAutoLoginSuppression(ctx)

  const scope = account.scopes.join(' ')
  const deviceName = account.deviceName || defaultDeviceName()
  const requestBody = { api_key: keyInfo.key, device_name: deviceName, scope }
  const result = await callBackend(account, AUTO_LOGIN_METHOD, { method: 'POST', body: requestBody })
  if (!result.ok) {
    const failure = adaptLoginError(result.error)
    const terminal = AUTO_LOGIN_SUPPRESS_CODES.has(failure.code)
    const suppressionWritten = terminal
      ? await writeAutoLoginSuppression(ctx, account, fingerprint, failure.code, 'api-key-owner')
      : false
    recordAutoLoginRuntime(runtime, {
      lastOutcome: 'failed',
      lastCode: failure.code,
      lastAttemptAt: nowSeconds(),
      lastSuppressionWritten: suppressionWritten,
      keySource: keyInfo.source,
      keyFingerprintPrefix,
      identifierSource: 'api-key-owner',
      identifierHashPrefix: '',
    })
    ctx.logger?.warn?.(
      autoLoginLogText({
        outcome: 'failed',
        code: failure.code,
        apiBase: account.apiBaseValue,
        keySource: keyInfo.source,
        keyFingerprintPrefix,
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
        suppressionWritten,
        retry: input.retry,
      }),
    )
    const status = await buildStatus(ctx, account, runtime, { allowRefresh: false })
    return {
      ok: true,
      data: {
        ...status,
        autoLogin: {
          attempted: true,
          ok: false,
          code: failure.code,
          suppressed: terminal,
          suppressionWritten,
          retryable: true,
        },
      },
    }
  }

  const completed = await completeKeySignIn(ctx, account, {
    data: result.data,
    apiKey: keyInfo.key,
    requestedScope: scope,
    deviceName,
  })
  if (!completed.ok) {
    const code = completed.error?.code || 'login_failed'
    recordAutoLoginRuntime(runtime, {
      lastOutcome: 'failed',
      lastCode: code,
      lastAttemptAt: nowSeconds(),
      lastSuppressionWritten: false,
      keySource: keyInfo.source,
      keyFingerprintPrefix,
      identifierSource: 'api-key-owner',
      identifierHashPrefix: '',
    })
    ctx.logger?.warn?.(
      autoLoginLogText({
        outcome: 'failed',
        code,
        apiBase: account.apiBaseValue,
        keySource: keyInfo.source,
        keyFingerprintPrefix,
        strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
        suppressionWritten: false,
      }),
    )
    const status = await buildStatus(ctx, account, runtime, { allowRefresh: false })
    return {
      ok: true,
      data: {
        ...status,
        autoLogin: { attempted: true, ok: false, code, suppressed: false, suppressionWritten: false, retryable: true },
      },
    }
  }

  const username = asString(asRecord(completed.payload.user).username) || ''
  const identifierHashPrefix = username ? (await providerKeyFingerprint(username)).slice(0, 8) : ''
  recordAutoLoginRuntime(runtime, {
    lastOutcome: 'success',
    lastCode: 'ok',
    lastAttemptAt: nowSeconds(),
    lastSuppressionWritten: false,
    keySource: keyInfo.source,
    keyFingerprintPrefix,
    identifierSource: 'api-key-owner',
    identifierHashPrefix,
  })
  ctx.logger?.info?.(
    autoLoginLogText({
      outcome: 'success',
      apiBase: account.apiBaseValue,
      keySource: keyInfo.source,
      keyFingerprintPrefix,
      strategyVersion: AUTO_LOGIN_STRATEGY_VERSION,
      suppressionWritten: false,
      identifierSource: 'api-key-owner',
      identifierHashPrefix,
    }),
  )
  const status = await buildStatus(ctx, account, runtime, {
    notice: completed.profileOk
      ? null
      : { code: 'profile_unavailable', message: '已登录，但读取用户信息失败' },
  })
  return {
    ok: true,
    data: { ...status, autoLogin: { attempted: true, ok: true, code: 'ok', retryable: false } },
  }
}

/**
 * Single-flight wrapper for automatic sign-in. Concurrent callers share one
 * queue and each re-checks the account status/suppression before touching the
 * backend, so repeated mounts or tabs never create duplicate sessions.
 */
async function autoLoginWithProviderKey(ctx, account, runtime, body) {
  const previous = runtime.autoLoginInFlight || Promise.resolve()
  const current = previous
    .catch(() => undefined)
    .then(() => performAutoLoginWithProviderKey(ctx, account, runtime, body))
  runtime.autoLoginInFlight = current
  try {
    return await current
  } finally {
    if (runtime.autoLoginInFlight === current) runtime.autoLoginInFlight = null
  }
}

async function logoutAccount(ctx, account, runtime) {
  const read = await readAccountRecord(ctx)
  let remoteRevoked = false
  let warning = null
  const payload = read.payload
  const accessToken = payload ? asString(payload.accessToken) : undefined
  const method = payload ? asString(payload.authMethod) : undefined

  if (payload && accessToken && !account.apiBaseError) {
    const result = await callBackend(account, '/api/plugin/token/revoke', {
      method: 'POST',
      token: accessToken,
      body: {},
    })
    if (result.ok) {
      remoteRevoked = true
    } else if (['invalid_token', 'token_revoked', 'token_expired'].includes(result.error.code)) {
      // The token is already unusable remotely; local removal is still correct.
      remoteRevoked = true
    } else {
      warning = { code: 'revoke_failed', message: result.error.message ?? '远端撤销失败，已在本地退出' }
      ctx.logger?.warn?.(`${LOG_PREFIX} token revoke failed: ${result.error.code}`)
    }
  }

  const deleted = await deleteAccountRecord(ctx)
  if (!deleted.ok && deleted.error !== 'credentials_unavailable') {
    warning = warning ?? { code: 'credentials_error', message: '本地登录记录删除失败' }
    ctx.logger?.warn?.(`${LOG_PREFIX} failed to delete the account record: ${deleted.error}`)
  }
  // Explicit logout suppresses automatic sign-in for the current provider key.
  // A later key update (fingerprint change), apiBase change, or manual sign-in
  // clears/replaces this marker.
  try {
    const key = await resolveProviderAPIKey(ctx)
    const fingerprint = await providerKeyFingerprint(key || '')
    await writeAutoLoginSuppression(ctx, account, fingerprint, 'logout')
    recordAutoLoginRuntime(runtime, {
      lastOutcome: 'suppressed',
      lastCode: 'suppressed',
      lastAttemptAt: nowSeconds(),
      lastSuppressionWritten: true,
      keyFingerprintPrefix: fingerprint ? fingerprint.slice(0, 8) : '',
    })
  } catch {
    // Suppression is best-effort; sign-out still succeeds if storage is unavailable.
  }
  ctx.logger?.info?.(
    `${LOG_PREFIX} account signed out (method: ${method === 'key' || method === 'password' ? method : 'unknown'}, ` +
      `remote revoke: ${remoteRevoked ? 'ok' : 'not confirmed'})`,
  )

  const status = await buildStatus(ctx, account, runtime)
  return { ok: true, data: { ...status, logout: { remoteRevoked, warning } } }
}

async function refreshAccount(ctx, account, runtime) {
  const status = await buildStatus(ctx, account, runtime)
  if (status.phase !== 'signedIn') return { ok: true, data: status }
  const read = await readAccountRecord(ctx)
  const payload = read.payload
  if (!payload) return { ok: true, data: await buildStatus(ctx, account, runtime) }

  const refreshed = await refreshTokens(ctx, account, payload)
  if (refreshed.ok) return { ok: true, data: await buildStatus(ctx, account, runtime) }
  const code = refreshed.error.code
  if (code === 'invalid_grant' || code === 'token_revoked' || code === 'token_expired') {
    await deleteAccountRecord(ctx)
    const fallback = await buildStatus(ctx, account, runtime, { allowRefresh: false })
    return {
      ok: true,
      data: { ...fallback, phase: 'expired', notice: { code: 'token_expired', message: '登录已过期，请重新登录' } },
    }
  }
  const fallback = await buildStatus(ctx, account, runtime, { allowRefresh: false })
  return {
    ok: true,
    data: { ...fallback, notice: { code: 'refresh_failed', message: refreshed.error.message ?? '刷新登录令牌失败' } },
  }
}

async function refreshProfile(ctx, account, runtime) {
  const status = await buildStatus(ctx, account, runtime)
  if (status.phase !== 'signedIn') return { ok: true, data: status }
  const read = await readAccountRecord(ctx)
  const payload = read.payload
  const accessToken = payload ? asString(payload.accessToken) : undefined
  if (!payload || !accessToken) return { ok: true, data: status }

  const profileResult = await fetchPluginProfile(account, accessToken)
  if (!profileResult.ok) {
    const code = profileResult.error.code
    if (code === 'invalid_token' || code === 'token_expired' || code === 'token_revoked') {
      const refreshed = await refreshTokens(ctx, account, payload)
      if (refreshed.ok) {
        const retried = await fetchPluginProfile(account, asString(refreshed.payload.accessToken) ?? '')
        if (retried.ok) {
          await storeProfile(ctx, refreshed.payload, retried.profile)
          return { ok: true, data: await buildStatus(ctx, account, runtime) }
        }
      }
      await deleteAccountRecord(ctx)
      const fallback = await buildStatus(ctx, account, runtime, { allowRefresh: false })
      return {
        ok: true,
        data: { ...fallback, phase: 'expired', notice: { code: 'token_expired', message: '登录已过期，请重新登录' } },
      }
    }
    return {
      ok: true,
      data: { ...status, notice: { code: 'profile_unavailable', message: profileResult.error.message ?? '读取用户信息失败' } },
    }
  }

  const stored = await storeProfile(ctx, payload, profileResult.profile)
  if (!stored.ok) {
    return { ok: true, data: { ...status, notice: { code: stored.error, message: '保存用户信息失败' } } }
  }
  return { ok: true, data: await buildStatus(ctx, account, runtime) }
}

/* ------------------------------------------------------------------ */
/* Hub Studio: video commands (thin proxies with an input whitelist)    */
/* ------------------------------------------------------------------ */

/** True for an absolute http(s) URL without embedded credentials. */
function isHttpUrl(value) {
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    if (parsed.username || parsed.password) return false
    return parsed.hostname.length > 0
  } catch {
    return false
  }
}

const DATA_IMAGE_PREFIX = /^data:image\/(png|jpeg|jpg|webp);base64,/i
const BASE64_PAYLOAD_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

/**
 * True for a bounded `data:image/(png|jpeg|jpg|webp);base64,...` upload:
 * MIME whitelist, legal base64, decoded size ≤5MB and URL length ≤8MB. This is
 * the same fail-closed shape the backend accepts (`aigcvideo.IsDataImageURL` /
 * `isPluginImageReferenceURL`), so an invalid value is never forwarded.
 */
function isDataImageUrl(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > DATA_IMAGE_URL_MAX) return false
  const match = DATA_IMAGE_PREFIX.exec(value)
  if (!match) return false
  const payload = value.slice(match[0].length)
  if (payload.length === 0 || payload.length % 4 !== 0 || !BASE64_PAYLOAD_PATTERN.test(payload)) return false
  let decoded = (payload.length / 4) * 3
  if (payload.endsWith('==')) decoded -= 2
  else if (payload.endsWith('=')) decoded -= 1
  return decoded <= DATA_IMAGE_MAX_BYTES
}

/**
 * Validate one reference-image URL: http(s) link (≤4096 chars) or a bounded
 * data:image upload. Returns the trimmed URL or undefined.
 */
function readImageReferenceUrl(value) {
  if (typeof value !== 'string') return undefined
  const url = value.trim()
  if (!url || url.length > DATA_IMAGE_URL_MAX) return undefined
  if (isHttpUrl(url)) return url.length <= MEDIA_HTTP_URL_MAX ? url : undefined
  return isDataImageUrl(url) ? url : undefined
}

/** Backend 401/token codes mean the Host session must be renewed by the page. */
const VIDEO_SESSION_CODES = Object.freeze(['invalid_token', 'token_expired', 'token_revoked', 'invalid_grant', 'unauthorized'])

/**
 * Map a backend failure (`{code,message}` from `callBackend`) into the Studio
 * error contract. Codes stay stable so the page can localize them; the raw
 * backend envelope is never returned to the Client.
 */
function adaptVideoError(error) {
  const source = asRecord(error)
  const rawCode = asString(source.code) ?? 'video_request_failed'
  const message = asString(source.message)
  if (VIDEO_SESSION_CODES.includes(rawCode)) {
    return { code: 'not_signed_in', message: message ?? '登录已失效，请重新登录创想通算账号' }
  }
  if (rawCode === 'api_unavailable') {
    return { code: 'catalog_unavailable', message: message ?? '创想通算视频接口不可用，请确认 apiBase 已部署视频后端' }
  }
  return { code: rawCode, message: message ?? '视频请求失败，请稍后重试' }
}

/**
 * Resolve the Host-held Studio session: the account must be signed in and the
 * stored token must carry `video:write` (the media-generation write scope shared
 * by video and image). `buildStatus()` also refreshes an about-to-expire access
 * token, so the command uses a current token.
 */
async function resolveVideoSession(ctx, account, runtime, purpose = '视频生成') {
  const status = await buildStatus(ctx, account, runtime)
  if (status.phase === 'disabled' || status.phase === 'unavailable' || status.phase === 'error') {
    return {
      error: { code: status.notice?.code ?? 'account_unavailable', message: status.notice?.message ?? '账号模块不可用' },
    }
  }
  if (status.phase !== 'signedIn') return { error: { code: 'not_signed_in', message: '请先登录创想通算账号' } }
  const scopes = status.scopes.length > 0 ? status.scopes : splitScopes(status.scope)
  if (!scopes.includes('video:write') && status.capabilities?.video !== true) {
    return {
      error: { code: 'scope_required', message: `当前登录未授予 video:write scope，暂时不能使用${purpose}` },
    }
  }
  const read = await readAccountRecord(ctx)
  const accessToken = asString(read.payload?.accessToken)
  if (!accessToken) return { error: { code: 'not_signed_in', message: '请先登录创想通算账号' } }
  return { token: accessToken }
}

/* ------------------------------------------------------------------ */
/* Console read-only backend proxies + manual catalog sync (0.8.0)     */
/* ------------------------------------------------------------------ */

/**
 * Resolve the Host-held read session for the console proxies: a signed-in
 * account with a stored access token is enough; unlike `resolveVideoSession`
 * these read-only commands do not require `video:write`. `buildStatus()`
 * refreshes an about-to-expire access token, so the proxy uses a current one.
 */
async function resolveReadSession(ctx, account, runtime) {
  const status = await buildStatus(ctx, account, runtime)
  if (status.phase === 'disabled' || status.phase === 'unavailable' || status.phase === 'error') {
    return {
      error: { code: status.notice?.code ?? 'account_unavailable', message: status.notice?.message ?? '账号模块不可用' },
    }
  }
  if (status.phase !== 'signedIn') return { error: { code: 'not_signed_in', message: '请先登录创想通算账号' } }
  const read = await readAccountRecord(ctx)
  const accessToken = asString(read.payload?.accessToken)
  if (!accessToken) return { error: { code: 'not_signed_in', message: '请先登录创想通算账号' } }
  return { token: accessToken }
}

/**
 * Map a backend failure for the read-only console proxies: revoked/expired
 * credentials become `not_signed_in`, every other stable code (`api_unavailable`,
 * `timeout`, `network_error`, ...) is passed through. The token is never part
 * of an error.
 */
function adaptConsoleReadError(error) {
  const source = asRecord(error)
  const rawCode = asString(source.code) ?? 'console_request_failed'
  const message = asString(source.message)
  if (VIDEO_SESSION_CODES.includes(rawCode)) {
    return { code: 'not_signed_in', message: message ?? '登录已失效，请重新登录创想通算账号' }
  }
  return { code: rawCode, message: message ?? '读取创想通算数据失败，请稍后重试' }
}

/** GET one read-only plugin endpoint (`overview` / `usage` / `models`) with the Host-held token. */
async function readConsoleBackend(ctx, account, runtime, path) {
  const session = await resolveReadSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const result = await callBackend(account, path, { method: 'GET', token: session.token })
  if (!result.ok) return { ok: false, error: adaptConsoleReadError(result.error) }
  return { ok: true, data: result.data }
}

/** Validate a `console-overview` / `console-usage` body: optional `days` in 1/7/30/90 and nothing else. */
function readConsoleDays(body) {
  const input = asRecord(body)
  for (const key of Object.keys(input)) {
    if (key !== 'days') {
      return { error: { code: 'invalid_request', message: '只接受 days 参数（1 / 7 / 30 / 90）' } }
    }
  }
  if (!hasOwn(input, 'days')) return { days: DEFAULT_CONSOLE_DAYS }
  const value = input.days
  if (typeof value !== 'number' || !Number.isInteger(value) || !CONSOLE_DAYS.includes(value)) {
    return { error: { code: 'invalid_request', message: 'days 只支持 1 / 7 / 30 / 90' } }
  }
  return { days: value }
}

/** The empty-body console commands accept `{}` only; unknown fields are rejected without echo. */
function readEmptyConsoleBody(action, body) {
  if (Object.keys(asRecord(body)).length > 0) {
    return { error: { code: 'invalid_request', message: `${action} 不接受请求体字段` } }
  }
  return {}
}

async function runConsoleOverview(ctx, account, runtime, body) {
  const days = readConsoleDays(body)
  if (days.error) return { ok: false, error: days.error }
  return readConsoleBackend(ctx, account, runtime, `${CONSOLE_BACKEND_PATHS.overview}?days=${days.days}`)
}

async function runConsoleUsage(ctx, account, runtime, body) {
  const days = readConsoleDays(body)
  if (days.error) return { ok: false, error: days.error }
  return readConsoleBackend(ctx, account, runtime, `${CONSOLE_BACKEND_PATHS.usage}?days=${days.days}`)
}

async function runConsoleModels(account, body) {
  const empty = readEmptyConsoleBody(CONSOLE_ACTIONS.models, body)
  if (empty.error) return { ok: false, error: empty.error }
  // Public read-only models directory (0.8.1): no sign-in check, no stored
  // credential and no Authorization header are involved.
  const result = await callBackend(account, CONSOLE_BACKEND_PATHS.models, { method: 'GET' })
  if (!result.ok) return { ok: false, error: adaptConsoleReadError(result.error) }
  return { ok: true, data: result.data }
}

/**
 * Resolve a model's current peak/off-peak tier from its published
 * `time_pricing` schedule using the same rules as the public pricing page:
 * the schedule's timezone, Monday=1..Sunday=7, configured peak windows and
 * holiday dates. Server (`/api/prices?type=db`) remains the source of truth
 * for the schedule; the Host only evaluates "now" against it.
 */
function resolveTimePricingSnapshot(timePricing, now = new Date()) {
  const schedule = asRecord(timePricing)
  const versions = Array.isArray(schedule.versions) ? schedule.versions : []
  const nowSeconds = Math.floor(now.getTime() / 1000)
  const version = versions
    .map(item => asRecord(item))
    .filter(item => {
      const effectiveAt = asNonNegativeNumber(item.effective_at)
      return effectiveAt !== undefined && effectiveAt <= nowSeconds && item.peak && item.off_peak
    })
    .sort((left, right) => asNonNegativeNumber(right.effective_at) - asNonNegativeNumber(left.effective_at))[0]
  if (!version) return null
  try {
    const timeZone = asString(version.timezone) || 'Asia/Shanghai'
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now)
    const weekdayName = parts.find(part => part.type === 'weekday')?.value
    const hour = Number(parts.find(part => part.type === 'hour')?.value) % 24
    const minute = Number(parts.find(part => part.type === 'minute')?.value)
    const weekday = { Sun: 7, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[weekdayName]
    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now)
    const minutes = hour * 60 + minute
    const peakWindows = Array.isArray(version.peak_windows) ? version.peak_windows : []
    const inPeakWindow = peakWindows.some(item => {
      const window = asRecord(item)
      const start = asNonNegativeNumber(window.start_minute)
      const end = asNonNegativeNumber(window.end_minute)
      return start !== undefined && end !== undefined && minutes >= start && minutes < end
    })
    const peakDays = Array.isArray(version.peak_weekdays) ? version.peak_weekdays.map(Number) : []
    const holidays = Array.isArray(version.holiday_dates) ? version.holiday_dates.map(String) : []
    const isPeakDay = weekday !== undefined && peakDays.includes(weekday) && !holidays.includes(localDate)
    return { tier: isPeakDay && inPeakWindow ? 'peak' : 'off_peak', version }
  } catch {
    return null
  }
}

/**
 * `console-pricing`: public read-only projection of current peak/off-peak
 * tiers for time-priced models. Reads the public prices endpoint; no auth or
 * credentials are involved. Each timed model also carries its public
 * peak/off-peak base prices and weekly peak-window schedule so the Client can
 * render time-of-day pricing; internal cost/margin fields are never projected.
 */
async function runConsolePricing(account, body) {
  const empty = readEmptyConsoleBody(CONSOLE_ACTIONS.pricing, body)
  if (empty.error) return { ok: false, error: empty.error }
  const result = await callBackend(account, CONSOLE_BACKEND_PATHS.prices, { method: 'GET' })
  if (!result.ok) return { ok: false, error: adaptConsoleReadError(result.error) }
  const rows = Array.isArray(result.data) ? result.data : []
  const models = {}
  const now = new Date()
  for (const row of rows) {
    const item = asRecord(row)
    const id = asString(item.model)
    if (!id || !isSafeModelId(id)) continue
    const snapshot = resolveTimePricingSnapshot(item.time_pricing, now)
    if (!snapshot || !isSafeModelId(id)) continue
    const version = snapshot.version
    const tierPrices = side => {
      const raw = asRecord(version[side])
      return {
        input: asNonNegativeNumber(raw.input) ?? null,
        cached_input: asNonNegativeNumber(raw.cached !== undefined ? raw.cached : raw.cached_input) ?? null,
        output: asNonNegativeNumber(raw.output) ?? null,
      }
    }
    const peak = tierPrices('peak')
    const offPeak = tierPrices('off_peak')
    if (peak.input === null || offPeak.input === null) continue
    const windows = (Array.isArray(version.peak_windows) ? version.peak_windows : [])
      .map(entry => {
        const window = asRecord(entry)
        const start = asNonNegativeNumber(window.start_minute)
        const end = asNonNegativeNumber(window.end_minute)
        return start !== undefined && end !== undefined ? { start_minute: start, end_minute: end } : null
      })
      .filter(Boolean)
    const weekdays = (Array.isArray(version.peak_weekdays) ? version.peak_weekdays : [])
      .map(Number)
      .filter(day => Number.isInteger(day) && day >= 1 && day <= 7)
    models[id] = {
      tier: snapshot.tier,
      timed: true,
      peak,
      off_peak: offPeak,
      schedule: {
        timezone: asString(version.timezone) || 'Asia/Shanghai',
        peak_weekdays: weekdays,
        peak_windows: windows,
        has_holidays: Array.isArray(version.holiday_dates) && version.holiday_dates.length > 0,
      },
    }
  }
  return { ok: true, data: { models, checked_at: now.toISOString() } }
}

/**
 * Manual catalog sync using the live row config and the scheduler's `syncOnce`
 * path (no media generation). Returns the written/visible chat model count plus
 * the catalog's video/image model counts; a disabled catalog or a failed fetch
 * is a structured error (`catalog_disabled` / `catalog_unavailable`).
 */
async function runConsoleSyncCatalog(ctx, runtime, config, body) {
  const empty = readEmptyConsoleBody(CONSOLE_ACTIONS.syncCatalog, body)
  if (empty.error) return { ok: false, error: empty.error }
  const catalogConfig = normalizeCatalogConfig(hubConfigOf(ctx, config))
  if (!catalogConfig.enabled) {
    return { ok: false, error: { code: 'catalog_disabled', message: '目录同步已关闭（catalog.enabled=false）' } }
  }
  let result
  try {
    result = await syncOnce(ctx, catalogConfig, runtime)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    ctx.logger?.warn?.(`${LOG_PREFIX} manual catalog sync failed: ${message}`)
    return {
      ok: false,
      error: { code: 'sync_internal_error', message: `目录同步失败：${sanitizeSyncError(message)}` },
    }
  }
  return {
    ok: true,
    data: {
      changed: result.changed === true,
      models: asNonNegativeNumber(result.models) ?? 0,
      videoModels: asNonNegativeNumber(result.videoModels) ?? 0,
      imageModels: asNonNegativeNumber(result.imageModels) ?? 0,
    },
  }
}

/** Read a boolean flag (`draft` / `watermark`); `undefined` means "not sent". */
function readVideoFlag(value, field) {
  if (value === undefined || value === null) return { flag: undefined }
  if (typeof value !== 'boolean') {
    return { error: { code: 'invalid_request', message: `${field} 必须是布尔值` } }
  }
  return { flag: value }
}

/**
 * Media item list: `{type,url}` only, type from the backend enum. Image media
 * (`first_image / last_image / reference_image`) accept an http(s) URL or a
 * bounded `data:image` upload (Playground parity: the video page uploads the
 * reference image as a data URL); `reference_video` remains http(s)-only.
 */
function readVideoMedia(value) {
  if (value === undefined || value === null) return { media: [] }
  if (!Array.isArray(value)) return { error: { code: 'invalid_media', message: 'media 必须是数组' } }
  if (value.length > VIDEO_MEDIA_MAX) {
    return { error: { code: 'invalid_media', message: `素材最多 ${VIDEO_MEDIA_MAX} 条` } }
  }
  const media = []
  for (const item of value) {
    const source = asRecord(item)
    const type = asString(source.type)
    const rawUrl = asString(source.url)
    if (!type || !VIDEO_MEDIA_TYPES.includes(type)) {
      return { error: { code: 'invalid_media', message: `素材类型只支持 ${VIDEO_MEDIA_TYPES.join(' / ')}` } }
    }
    if (!rawUrl) {
      return { error: { code: 'invalid_media', message: '素材 URL 不能为空' } }
    }
    let url
    if (VIDEO_IMAGE_MEDIA_TYPES.includes(type)) {
      if (isHttpUrl(rawUrl)) {
        if (rawUrl.length > MEDIA_HTTP_URL_MAX) {
          return { error: { code: 'invalid_media', message: `素材 URL 不能超过 ${MEDIA_HTTP_URL_MAX} 个字符` } }
        }
        url = rawUrl
      } else if (isDataImageUrl(rawUrl)) {
        url = rawUrl
      } else {
        return {
          error: {
            code: 'invalid_media',
            message: '图片素材 URL 必须是 http(s) 地址，或 data:image/(png|jpeg|webp);base64（单张 ≤5MB）',
          },
        }
      }
    } else {
      if (rawUrl.length > MEDIA_HTTP_URL_MAX || !isHttpUrl(rawUrl)) {
        return { error: { code: 'invalid_media', message: '参考视频的素材 URL 必须是 http(s) 地址' } }
      }
      url = rawUrl
    }
    media.push({ type, url })
  }
  return { media }
}

/**
 * Model-level media gate (L-149, 图生视频): the catalog states which media types
 * this model can actually bill, so rejecting unsupported media here turns a
 * late upstream 400 into a local, localized error.
 *
 * The rules mirror the backend exactly: image types require `supports_image_input`
 * (an `image_input` price exists) and count against `max_image_inputs`;
 * `reference_video` requires `supports_video_input` (a `_with_video_input` tier).
 */
function readVideoMediaForModel(media, spec) {
  const allowed = Array.isArray(spec.media_types) ? spec.media_types : [...VIDEO_MEDIA_TYPES]
  for (const item of media) {
    if (!allowed.includes(item.type)) {
      return {
        error: {
          code: 'video_media_unsupported',
          message: `${item.type} 不适用于 ${spec.id}（可用素材类型：${allowed.length > 0 ? allowed.join(' / ') : '无'}）`,
        },
      }
    }
  }
  const imageCount = media.filter(item => VIDEO_IMAGE_MEDIA_TYPES.includes(item.type)).length
  if (imageCount > 0) {
    if (spec.supports_image_input !== true) {
      return { error: { code: 'video_media_unsupported', message: `${spec.id} 不支持图片素材（图生视频）` } }
    }
    const maxImages = spec.max_image_inputs > 0 ? spec.max_image_inputs : 0
    if (maxImages > 0 && imageCount > maxImages) {
      return {
        error: {
          code: 'video_media_limit_exceeded',
          message: `图片素材最多 ${maxImages} 张，本次 ${imageCount} 张`,
        },
      }
    }
  }
  const hasVideoInput = media.some(item => item.type === 'reference_video')
  if (hasVideoInput && spec.supports_video_input !== true) {
    return { error: { code: 'video_media_unsupported', message: `${spec.id} 不支持参考视频` } }
  }
  return { media }
}

/** Integer seconds within the model's catalogued range. */
function readVideoDuration(value, spec) {  const duration = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isInteger(duration)) {
    return {
      error: {
        code: 'video_duration_out_of_range',
        message: `duration 必须是整数秒（${spec.duration_seconds.min}-${spec.duration_seconds.max}）`,
      },
    }
  }
  if (duration < spec.duration_seconds.min || duration > spec.duration_seconds.max) {
    return {
      error: {
        code: 'video_duration_out_of_range',
        message: `duration 超出 ${spec.id} 的范围（${spec.duration_seconds.min}-${spec.duration_seconds.max} 秒）`,
      },
    }
  }
  return { duration }
}

/** Resolution must be byte-identical to one the catalog lists (case-sensitive). */
function readVideoResolution(value, spec) {
  const resolution = asString(value)
  if (!resolution || !spec.resolutions.includes(resolution)) {
    return {
      error: {
        code: 'video_resolution_unsupported',
        message: `resolution 只支持 ${spec.resolutions.join(' / ')}（区分大小写）`,
      },
    }
  }
  return { resolution }
}

/**
 * Aspect ratio: one of the catalog ratios, or `adaptive` when the model allows
 * it *and* the request carries media (the backend enforces the same rule).
 */
function readVideoRatio(value, spec, media, required) {
  const ratio = asString(value)
  if (!ratio) {
    return required ? { error: { code: 'invalid_ratio', message: '请选择画幅' } } : { ratio: undefined }
  }
  if (ratio === 'adaptive') {
    if (!spec.adaptive_ratio) {
      return { error: { code: 'invalid_ratio', message: '当前模型不支持 adaptive 画幅' } }
    }
    if (media.length === 0) {
      return { error: { code: 'invalid_ratio', message: 'adaptive 只适用于带素材的请求，请指定具体比例' } }
    }
    return { ratio }
  }
  if (!VIDEO_RATIOS.includes(ratio) || !spec.ratios.includes(ratio)) {
    return { error: { code: 'invalid_ratio', message: `ratio 不在允许集合内（${spec.ratios.join(' / ')}）` } }
  }
  return { ratio }
}

/**
 * Prompt: required for text-to-video, optional for image-to-video (the backend
 * accepts "prompt 与 media 至少提供一个", same as the Playground page). An empty
 * prompt is dropped from the body rather than forwarded as `""`.
 */
function readVideoPrompt(value, required) {
  if (value === undefined || value === null) {
    if (!required) return { prompt: undefined }
    return { error: { code: 'invalid_prompt', message: '请输入提示词' } }
  }
  if (typeof value !== 'string') return { error: { code: 'invalid_prompt', message: '请输入提示词' } }
  const prompt = value.trim()
  if (prompt.length === 0) {
    if (!required) return { prompt: undefined }
    return { error: { code: 'invalid_prompt', message: '请输入提示词' } }
  }
  if (prompt.length > VIDEO_PROMPT_MAX) {
    return { error: { code: 'invalid_prompt', message: `提示词不能超过 ${VIDEO_PROMPT_MAX} 个字符` } }
  }
  return { prompt }
}

/** Optional integer seed (backend `seed?:int`). */
function readVideoSeed(value) {
  if (value === undefined || value === null || value === '') return { seed: undefined }
  const seed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) {
    return { error: { code: 'invalid_seed', message: 'seed 必须是 0-2147483647 的整数' } }
  }
  return { seed }
}

/** Opaque backend task id, restricted to a safe single path segment. */
function readVideoTaskId(value) {
  const taskId = asString(value)
  if (!taskId || taskId.length > 128 || taskId.includes('..') || !VIDEO_TASK_ID_PATTERN.test(taskId)) {
    return { error: { code: 'invalid_task_id', message: 'task_id 不合法（只能包含字母、数字与 . _ : -）' } }
  }
  return { taskId }
}

/** Resolve the requested model in the current capability snapshot. */
function readVideoModel(value, models) {
  const model = asString(value)
  if (!model) {
    return { error: { code: 'video_model_unsupported', message: `model 必填（${models.map(item => item.id).join(' / ')}）` } }
  }
  const spec = models.find(item => item.id === model)
  if (!spec) {
    return {
      error: { code: 'video_model_unsupported', message: `model 不在支持的视频模型内（${models.map(item => item.id).join(' / ')}）` },
    }
  }
  return { spec }
}

/**
 * Validate a quote/generate payload against the catalogued model spec and
 * build the exact backend request body (whitelist: unknown Client fields are
 * dropped, never forwarded).
 */
function readVideoRequest(kind, body, models) {
  const source = asRecord(body)
  const apiKey = readStudioApiKeyId(source)
  if (apiKey.error) return apiKey
  const modelResult = readVideoModel(source.model, models)
  if (modelResult.error) return modelResult
  const spec = modelResult.spec
  const resolutionResult = readVideoResolution(source.resolution, spec)
  if (resolutionResult.error) return resolutionResult
  const durationResult = readVideoDuration(source.duration, spec)
  if (durationResult.error) return durationResult
  const mediaResult = readVideoMedia(source.media)
  if (mediaResult.error) return mediaResult
  const mediaGate = readVideoMediaForModel(mediaResult.media, spec)
  if (mediaGate.error) return mediaGate
  const media = mediaGate.media
  const ratioResult = readVideoRatio(source.ratio, spec, media, kind === 'generate')
  if (ratioResult.error) return ratioResult
  const draftResult = readVideoFlag(source.draft, 'draft')
  if (draftResult.error) return draftResult
  if (draftResult.flag === true && !spec.supports_draft) {
    return { error: { code: 'draft_unsupported', message: 'draft（样片）只支持 seedance2.5' } }
  }

  const request = {
    model: spec.id,
    resolution: resolutionResult.resolution,
    duration: durationResult.duration,
  }
  if (ratioResult.ratio !== undefined) request.ratio = ratioResult.ratio
  if (media.length > 0) request.media = media
  if (draftResult.flag !== undefined) request.draft = draftResult.flag
  if (apiKey.id !== undefined) request.api_key_id = apiKey.id

  if (kind === 'generate') {
    // 文生视频必须给提示词；图生视频（带素材）可只给素材 —— 与后端
    // `prompt 与 media 至少提供一个` 及 Playground 的交互一致。
    const promptResult = readVideoPrompt(source.prompt, media.length === 0)
    if (promptResult.error) return promptResult
    if (promptResult.prompt !== undefined) request.prompt = promptResult.prompt
    const watermark = readVideoFlag(source.watermark, 'watermark')
    if (watermark.error) return watermark
    if (watermark.flag !== undefined) request.watermark = watermark.flag
    const seed = readVideoSeed(source.seed)
    if (seed.error) return seed
    if (seed.seed !== undefined) request.seed = seed.seed
  }
  return { request }
}

/** Task timestamps: keep unix seconds as a number and RFC3339 text as a string. */
function normalizeVideoMoment(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value
  return asString(value) ?? null
}

/** Backend `error` may be a string or an object; project it to readable text. */
function readVideoTaskError(value) {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim()
  const source = asRecord(value)
  return asString(source.message) ?? asString(source.error) ?? asString(source.code)
}

/**
 * Project a backend task into the Client contract. Only the documented fields
 * are copied, `status` is restricted to the lifecycle enum and `video_url` is
 * only kept when it is an absolute http(s) URL (never a script/data URL).
 */
function normalizeVideoTask(data) {
  const source = asRecord(data)
  const taskId = asString(source.task_id)
  if (!taskId || !VIDEO_TASK_ID_PATTERN.test(taskId)) return undefined
  const rawStatus = asString(source.status)
  const task = {
    task_id: taskId,
    model: asString(source.model) ?? null,
    status: VIDEO_TASK_STATUSES.includes(rawStatus) ? rawStatus : 'unknown',
    created_at: normalizeVideoMoment(source.created_at),
    finished_at: normalizeVideoMoment(source.finished_at),
  }
  const progress = asNonNegativeNumber(source.progress)
  if (progress !== undefined) task.progress = Math.max(0, Math.min(100, progress))
  if (task.status === 'succeeded') {
    const url = asString(source.video_url)
    if (url && isHttpUrl(url)) task.video_url = url
  }
  const error = readVideoTaskError(source.error)
  if (error) task.error = error
  const prompt = asString(source.prompt)
  if (prompt) task.prompt = prompt
  return task
}

/** Project the quote response; amounts stay numbers (the page formats them). */
function normalizeVideoQuote(data) {
  const source = asRecord(data)
  const tierName = asString(source.tier_name)
  const total = asNonNegativeNumber(source.estimated_total_cny)
  if (tierName === undefined || total === undefined) return undefined
  const quote = {
    model: asString(source.model) ?? null,
    resolution: asString(source.resolution) ?? null,
    duration: asNonNegativeNumber(source.duration) ?? null,
    ratio: asString(source.ratio) ?? null,
    unit: asString(source.unit) ?? null,
    unit_label: asString(source.unit_label) ?? null,
    tier_key: asString(source.tier_key) ?? null,
    tier_name: tierName,
    unit_price_cny: asNonNegativeNumber(source.unit_price_cny) ?? 0,
    estimated_units: asNonNegativeNumber(source.estimated_units) ?? 0,
    estimated_total_cny: total,
    estimate_kind: asString(source.estimate_kind) ?? 'upper_bound',
    image_input_cny: asNonNegativeNumber(source.image_input_cny) ?? 0,
    unit_price_display: asString(source.unit_price_display) ?? '',
    estimated_total_display: asString(source.estimated_total_display) ?? '',
    image_input_display: asString(source.image_input_display) ?? '',
    note: asString(source.note) ?? null,
  }
  // L-150 (1.1.0): when the selected API Key hits an activity, the backend
  // returns the same promo fields as the web playground quote; forward them
  // so both channels expose the same server-rendered price contract.
  if (source.promo_applied === true) {
    quote.promo_applied = true
    const rateBP = asNonNegativeNumber(source.promo_customer_pay_rate_bp)
    if (rateBP !== undefined) quote.promo_customer_pay_rate_bp = rateBP
    const label = asString(source.promo_discount_label)
    if (label) quote.promo_discount_label = label
    const listTotal = asNonNegativeNumber(source.list_total_cny)
    if (listTotal !== undefined) quote.list_total_cny = listTotal
    const listDisplay = asString(source.list_total_display)
    if (listDisplay) quote.list_total_display = listDisplay
  }
  return quote
}

async function runVideoModels(ctx, runtime) {
  const loaded = await loadVideoCatalog(ctx, runtime)
  if (!loaded.ok) return { ok: false, error: loaded.error }
  return { ok: true, data: { models: loaded.models, notes: loaded.notes } }
}

async function runVideoQuote(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const loaded = await loadVideoCatalog(ctx, runtime)
  if (!loaded.ok) return { ok: false, error: loaded.error }
  const parsed = readVideoRequest('quote', body, loaded.models)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(account, '/api/plugin/video/quote', {
    method: 'POST',
    token: session.token,
    body: parsed.request,
  })
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const quote = normalizeVideoQuote(result.data)
  if (!quote) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的报价' } }
  ctx.logger?.info?.(
    `${LOG_PREFIX} studio quote: model=${quote.model ?? '?'} resolution=${quote.resolution ?? '?'} ` +
      `duration=${quote.duration ?? '?'} tier=${quote.tier_name}`,
  )
  return { ok: true, data: quote }
}

async function runVideoGenerate(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const loaded = await loadVideoCatalog(ctx, runtime)
  if (!loaded.ok) return { ok: false, error: loaded.error }
  const parsed = readVideoRequest('generate', body, loaded.models)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(account, '/api/plugin/video/generate', {
    method: 'POST',
    token: session.token,
    body: parsed.request,
  })
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const task = normalizeVideoTask(result.data)
  if (!task) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的生成任务' } }
  // The prompt and the media URLs are user content: they never enter a log line.
  ctx.logger?.info?.(`${LOG_PREFIX} studio task submitted: task_id=${task.task_id} model=${task.model ?? '?'}`)
  return { ok: true, data: task }
}

async function runVideoTask(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const parsed = readVideoTaskId(asRecord(body).task_id)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(account, `/api/plugin/video/tasks/${encodeURIComponent(parsed.taskId)}`, {
    method: 'GET',
    token: session.token,
  })
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const task = normalizeVideoTask(result.data)
  if (!task) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的任务状态' } }
  return { ok: true, data: task }
}

async function runVideoCancel(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const parsed = readVideoTaskId(asRecord(body).task_id)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(
    account,
    `/api/plugin/video/tasks/${encodeURIComponent(parsed.taskId)}/cancel`,
    { method: 'POST', token: session.token },
  )
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const task = normalizeVideoTask(result.data)
  if (!task) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的取消结果' } }
  ctx.logger?.info?.(`${LOG_PREFIX} studio task cancel requested: task_id=${task.task_id} status=${task.status}`)
  return { ok: true, data: task }
}

async function runVideoFinal(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const loaded = await loadVideoCatalog(ctx, runtime)
  if (!loaded.ok) return { ok: false, error: loaded.error }
  const target = loaded.models.find(item => item.id === VIDEO_FINAL_MODEL && item.draft_to_final?.supported === true)
  if (!target) {
    return { ok: false, error: { code: 'draft_unsupported', message: '当前目录没有支持「样片 → 成片」的模型（seedance2.5）' } }
  }
  // The final call reuses the documented fixed contract: model + resolution are
  // Host constants, the Client only supplies the draft task id.
  const source = asRecord(body)
  const parsed = readVideoTaskId(source.draft_task_id)
  if (parsed.error) return { ok: false, error: parsed.error }
  const apiKey = readStudioApiKeyId(source)
  if (apiKey.error) return { ok: false, error: apiKey.error }
  const request = {
    model: VIDEO_FINAL_MODEL,
    resolution: target.draft_to_final.final_resolution || VIDEO_FINAL_RESOLUTION,
    draft_task_id: parsed.taskId,
  }
  if (apiKey.id !== undefined) request.api_key_id = apiKey.id
  const result = await callBackend(account, '/api/plugin/video/tasks', {
    method: 'POST',
    token: session.token,
    body: request,
  })
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const task = normalizeVideoTask(result.data)
  if (!task) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的成片任务' } }
  ctx.logger?.info?.(`${LOG_PREFIX} studio final submitted: task_id=${task.task_id} model=${task.model ?? '?'}`)
  return { ok: true, data: task }
}

/**
 * Recent video history for the signed-in user: the backend lists the user's own
 * `aigc_video` tasks from the last 24h, newest first, at most 20 (same window as
 * the Playground history drawer). The Host re-projects every row through
 * `normalizeVideoTask`, so only documented fields and http(s) video links leave
 * the Host.
 */
async function runVideoTasks(ctx, account, runtime) {
  const session = await resolveVideoSession(ctx, account, runtime)
  if (session.error) return { ok: false, error: session.error }
  const result = await callBackend(account, '/api/plugin/video/tasks', { method: 'GET', token: session.token })
  if (!result.ok) return { ok: false, error: adaptVideoError(result.error) }
  const data = asRecord(result.data)
  const tasks = []
  for (const item of Array.isArray(data.tasks) ? data.tasks : []) {
    const task = normalizeVideoTask(item)
    if (task) tasks.push(task)
  }
  const total = asNonNegativeNumber(data.total) ?? tasks.length
  return { ok: true, data: { tasks, total } }
}

/* ------------------------------------------------------------------ */
/* Hub Studio: image business commands (L-150)                         */
/* ------------------------------------------------------------------ */

/** Map a backend image failure into the Studio error contract (same codes as video). */
function adaptImageError(error) {
  const source = asRecord(error)
  const rawCode = asString(source.code) ?? 'image_request_failed'
  const message = asString(source.message)
  if (VIDEO_SESSION_CODES.includes(rawCode)) {
    return { code: 'not_signed_in', message: message ?? '登录已失效，请重新登录创想通算账号' }
  }
  if (rawCode === 'api_unavailable') {
    return { code: 'catalog_unavailable', message: message ?? '创想通算图片接口不可用，请确认 apiBase 已部署图片后端' }
  }
  return { code: rawCode, message: message ?? '图片请求失败，请稍后重试' }
}

/** Resolve the requested image model in the current image capability snapshot. */
function readImageModel(value, models) {
  const model = asString(value)
  if (!model) {
    return {
      error: { code: 'image_model_unsupported', message: `model 必填（${models.map(item => item.id).join(' / ')}）` },
    }
  }
  const spec = models.find(item => item.id === model)
  if (!spec) {
    return {
      error: { code: 'image_model_unsupported', message: `model 不在支持的图片模型内（${models.map(item => item.id).join(' / ')}）` },
    }
  }
  return { spec }
}

/** Size must be byte-identical to one the image catalog lists. */
function readImageSize(value, spec) {
  const size = asString(value)
  if (!size || !spec.sizes.includes(size)) {
    return { error: { code: 'image_size_unsupported', message: `size 只支持 ${spec.sizes.join(' / ')}` } }
  }
  return { size }
}

/** Image count (`n`): 1..min(catalog max_images, backend clamp). */
function readImageCount(value, spec) {
  if (value === undefined || value === null || value === '') return { count: 1 }
  if (typeof value !== 'number' && typeof value !== 'string') {
    return { error: { code: 'image_count_out_of_range', message: 'n 必须是整数' } }
  }
  const count = typeof value === 'number' ? value : Number(value)
  const max = Math.max(1, Math.min(IMAGE_COUNT_MAX, spec.max_images || 1))
  if (!Number.isInteger(count) || count < 1 || count > max) {
    return { error: { code: 'image_count_out_of_range', message: `n 必须是 1-${max} 的整数` } }
  }
  return { count }
}

/** Image prompt: required for generation and kept out of every log line. */
function readImagePrompt(value) {
  if (typeof value !== 'string') return { error: { code: 'invalid_prompt', message: '请输入提示词' } }
  const prompt = value.trim()
  if (prompt.length === 0) return { error: { code: 'invalid_prompt', message: '请输入提示词' } }
  if (prompt.length > IMAGE_PROMPT_MAX) {
    return { error: { code: 'invalid_prompt', message: `提示词不能超过 ${IMAGE_PROMPT_MAX} 个字符` } }
  }
  return { prompt }
}

/**
 * Image `ratio`: must be a catalogued ratio with a measured size and
 * `supported !== false`. A legacy catalog without ratio metadata rejects the
 * field (the Client hides it) instead of guessing a size.
 */
function readImageRatio(value, spec) {
  if (value === undefined || value === null || value === '') return { ratio: undefined, mappedSize: undefined }
  if (typeof value !== 'string') {
    return { error: { code: 'image_ratio_unsupported', message: 'ratio 必须是字符串' } }
  }
  const ratio = value.trim()
  if (!ratio) return { ratio: undefined, mappedSize: undefined }
  const options = Array.isArray(spec.ratios) ? spec.ratios : []
  if (options.length === 0) {
    return { error: { code: 'image_ratio_unsupported', message: `${spec.id} 当前目录没有比例元数据，请直接传 size` } }
  }
  const option = options.find(item => item.value === ratio)
  if (!option || option.supported === false || !option.size) {
    const supported = options.filter(item => item.supported).map(item => item.value)
    return {
      error: {
        code: 'image_ratio_unsupported',
        message: `ratio=${ratio} 在 ${spec.id} 上没有可用尺寸（可选：${supported.length > 0 ? supported.join(' / ') : '无'}）`,
      },
    }
  }
  return { ratio, mappedSize: option.size }
}

/** Image output format: `default` means "do not send the field"; others must be supported. */
function readImageOutputFormat(value, spec) {
  if (value === undefined || value === null || value === '') return { format: undefined }
  if (typeof value !== 'string') {
    return { error: { code: 'image_output_format_unsupported', message: 'output_format 必须是字符串' } }
  }
  const format = value.trim().toLowerCase()
  if (!format) return { format: undefined }
  if (format === 'default') return { format: undefined }
  const options = Array.isArray(spec.output_formats) ? spec.output_formats : []
  const option = options.find(item => item.value === format)
  if (!option || option.supported === false) {
    const supported = options.filter(item => item.supported).map(item => item.value)
    return {
      error: {
        code: 'image_output_format_unsupported',
        message: `output_format=${format} 不被 ${spec.id} 支持（可选：${supported.length > 0 ? supported.join(' / ') : '无'}）`,
      },
    }
  }
  return { format }
}

/** Optional image negative prompt: type/length checked, model support checked. */
function readImageNegativePrompt(value, spec) {
  if (value === undefined || value === null) return { negative: undefined }
  if (typeof value !== 'string') {
    return { error: { code: 'invalid_request', message: 'negative_prompt 必须是字符串' } }
  }
  const negative = value.trim()
  if (!negative) return { negative: undefined }
  if (spec.supports_negative_prompt !== true) {
    return { error: { code: 'image_param_unsupported', message: `negative_prompt 不被 ${spec.id} 支持` } }
  }
  if (negative.length > IMAGE_NEGATIVE_PROMPT_MAX) {
    return { error: { code: 'invalid_request', message: `negative_prompt 不能超过 ${IMAGE_NEGATIVE_PROMPT_MAX} 个字符` } }
  }
  return { negative }
}

/** Optional image seed: integer 0..2147483647, only on models that support it. */
function readImageSeed(value, spec) {
  if (value === undefined || value === null || value === '') return { seed: undefined }
  if (typeof value !== 'number' && typeof value !== 'string') {
    return { error: { code: 'invalid_seed', message: 'seed 必须是 0-2147483647 的整数' } }
  }
  const seed = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(seed) || seed < 0 || seed > IMAGE_SEED_MAX) {
    return { error: { code: 'invalid_seed', message: 'seed 必须是 0-2147483647 的整数' } }
  }
  if (spec.supports_seed !== true) {
    return { error: { code: 'image_param_unsupported', message: `seed 不被 ${spec.id} 支持` } }
  }
  return { seed }
}

/**
 * Reference images (`image[]`): http(s) links or bounded data:image uploads.
 * Count is capped by `min(9, catalog max_reference_images)`; a model without
 * reference capability rejects any image (fail-closed).
 */
function readImageReferences(value, spec) {
  if (value === undefined || value === null) return { images: [] }
  if (!Array.isArray(value)) {
    return { error: { code: 'image_reference_invalid', message: 'image 必须是数组' } }
  }
  if (value.length === 0) return { images: [] }
  const catalogMax = spec.max_reference_images > 0 ? spec.max_reference_images : 0
  const max = Math.min(IMAGE_REFERENCE_MAX, catalogMax)
  if (max <= 0) {
    return { error: { code: 'image_param_unsupported', message: `${spec.id} 不支持参考图片（图生图）` } }
  }
  if (value.length > max) {
    return { error: { code: 'image_reference_invalid', message: `参考图片最多 ${max} 张，本次 ${value.length} 张` } }
  }
  const images = []
  for (const item of value) {
    if (typeof item !== 'string') {
      return { error: { code: 'image_reference_invalid', message: '参考图片地址必须是字符串' } }
    }
    const url = readImageReferenceUrl(item)
    if (!url) {
      return {
        error: {
          code: 'image_reference_invalid',
          message: '参考图片只支持 http(s) 直链或 data:image/(png|jpeg|webp);base64（单张 ≤5MB）',
        },
      }
    }
    images.push(url)
  }
  return { images }
}

/**
 * Validate a quote/generate payload against the image capability spec and build
 * the exact backend body (whitelist: unknown Client fields are never forwarded).
 */
function readImageRequest(kind, body, models) {
  const source = asRecord(body)
  const apiKey = readStudioApiKeyId(source)
  if (apiKey.error) return apiKey
  const modelResult = readImageModel(source.model, models)
  if (modelResult.error) return modelResult
  const spec = modelResult.spec
  const ratioResult = readImageRatio(source.ratio, spec)
  if (ratioResult.error) return ratioResult
  let size
  if (ratioResult.ratio !== undefined) {
    const rawSize = source.size
    if (rawSize !== undefined && rawSize !== null && rawSize !== '') {
      if (typeof rawSize !== 'string') {
        return { error: { code: 'image_size_unsupported', message: 'size 必须是字符串' } }
      }
      if (rawSize.trim() !== ratioResult.mappedSize) {
        return {
          error: {
            code: 'image_ratio_unsupported',
            message: `ratio=${ratioResult.ratio} 映射的尺寸是 ${ratioResult.mappedSize}，与同时传入的 size 不一致`,
          },
        }
      }
    }
    size = ratioResult.mappedSize
  } else {
    const sizeResult = readImageSize(source.size, spec)
    if (sizeResult.error) return sizeResult
    size = sizeResult.size
  }
  const countResult = readImageCount(source.n, spec)
  if (countResult.error) return countResult
  const formatResult = readImageOutputFormat(source.output_format, spec)
  if (formatResult.error) return formatResult
  const negativeResult = readImageNegativePrompt(source.negative_prompt, spec)
  if (negativeResult.error) return negativeResult
  const seedResult = readImageSeed(source.seed, spec)
  if (seedResult.error) return seedResult
  const referencesResult = readImageReferences(source.image, spec)
  if (referencesResult.error) return referencesResult
  const images = referencesResult.images
  let quoteImageCount = images.length
  if (kind !== 'generate' && images.length === 0 && source.image_count !== undefined && source.image_count !== null) {
    const rawCount = typeof source.image_count === 'number' ? source.image_count : Number(source.image_count)
    const maxRefs = spec.max_reference_images > 0 ? Math.min(IMAGE_REFERENCE_MAX, spec.max_reference_images) : 0
    if (!Number.isInteger(rawCount) || rawCount < 0 || rawCount > maxRefs) {
      return {
        error: {
          code: 'image_reference_invalid',
          message: `image_count 必须在 0-${maxRefs} 之间（${spec.id} 单次最多 ${maxRefs} 张参考图）`,
        },
      }
    }
    quoteImageCount = rawCount
  }

  const request = { model: spec.id, size, n: countResult.count }
  if (apiKey.id !== undefined) request.api_key_id = apiKey.id
  if (ratioResult.ratio !== undefined) request.ratio = ratioResult.ratio
  if (formatResult.format !== undefined) request.output_format = formatResult.format
  if (negativeResult.negative !== undefined) request.negative_prompt = negativeResult.negative
  if (seedResult.seed !== undefined) request.seed = seedResult.seed
  if (kind === 'generate') {
    const promptResult = readImagePrompt(source.prompt)
    if (promptResult.error) return promptResult
    request.prompt = promptResult.prompt
    if (images.length > 0) request.image = images
  } else if (quoteImageCount > 0) {
    // The quote only bills the reference count (`image_count`); carrying the
    // full base64 payload to the read-only quote endpoint is wasteful.
    request.image_count = quoteImageCount
  }
  return { request }
}

/**
 * Project an image task/history row into the Client contract. Only http(s) image
 * URLs are kept; `b64_json` never reaches the Client.
 */
function normalizeImageTask(data) {
  const source = asRecord(data)
  const taskId = asString(source.task_id)
  if (!taskId || !VIDEO_TASK_ID_PATTERN.test(taskId)) return undefined
  const rawStatus = asString(source.status)
  const task = {
    task_id: taskId,
    model: asString(source.model) ?? null,
    status: IMAGE_TASK_STATUSES.includes(rawStatus) ? rawStatus : 'unknown',
    created_at: normalizeVideoMoment(source.created_at),
    finished_at: normalizeVideoMoment(source.finished_at),
  }
  const size = asString(source.size)
  if (size) task.size = size
  const count = asNonNegativeNumber(source.n)
  if (count !== undefined) task.n = Math.floor(count)
  const prompt = asString(source.prompt)
  if (prompt) task.prompt = prompt
  const images = []
  for (const item of Array.isArray(source.images) ? source.images : []) {
    const url = asString(item)
    if (url && isHttpUrl(url) && images.length < IMAGE_COUNT_MAX) images.push(url)
  }
  if (images.length > 0) task.images = images
  const usage = asRecord(source.usage)
  if (Object.keys(usage).length > 0) {
    task.usage = {
      image_count: asNonNegativeNumber(usage.image_count),
      width: asNonNegativeNumber(usage.width),
      height: asNonNegativeNumber(usage.height),
      image_type: asString(usage.image_type) ?? null,
    }
  }
  const error = readVideoTaskError(source.error)
  if (error) task.error = error
  return task
}

/** Project the image quote response (same amount contract as the video quote). */
function normalizeImageQuote(data) {
  const quote = normalizeVideoQuote(data)
  if (!quote) return undefined
  const source = asRecord(data)
  const size = asString(source.size)
  if (size) quote.size = size
  const count = asNonNegativeNumber(source.n)
  if (count !== undefined) quote.n = Math.floor(count)
  const inputUnitPrice = asNonNegativeNumber(source.input_unit_price_cny)
  const inputTotal = asNonNegativeNumber(source.input_total_cny)
  const imageCount = asNonNegativeNumber(source.image_count)
  if (imageCount !== undefined) quote.image_count = Math.floor(imageCount)
  if (inputUnitPrice !== undefined) quote.input_unit_price_cny = inputUnitPrice
  if (inputTotal !== undefined) quote.input_total_cny = inputTotal
  quote.input_unit_price_display = asString(source.input_unit_price_display) ?? ''
  quote.input_total_display = asString(source.input_total_display) ?? ''
  return quote
}

async function runImageQuote(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime, '图片生成')
  if (session.error) return { ok: false, error: session.error }
  const loaded = await loadImageCatalog(ctx, runtime)
  if (!loaded.ok) return { ok: false, error: loaded.error }
  const parsed = readImageRequest('quote', body, loaded.models)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(account, '/api/plugin/image/quote', {
    method: 'POST',
    token: session.token,
    body: parsed.request,
  })
  if (!result.ok) return { ok: false, error: adaptImageError(result.error) }
  const quote = normalizeImageQuote(result.data)
  if (!quote) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的图片报价' } }
  ctx.logger?.info?.(
    `${LOG_PREFIX} studio image quote: model=${quote.model ?? '?'} size=${parsed.request.size} ` +
      `n=${parsed.request.n} tier=${quote.tier_name}`,
  )
  return { ok: true, data: quote }
}

async function runImageGenerate(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime, '图片生成')
  if (session.error) return { ok: false, error: session.error }
  const loaded = await loadImageCatalog(ctx, runtime)
  if (!loaded.ok) return { ok: false, error: loaded.error }
  const parsed = readImageRequest('generate', body, loaded.models)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(account, '/api/plugin/image/generate', {
    method: 'POST',
    token: session.token,
    body: parsed.request,
  })
  if (!result.ok) return { ok: false, error: adaptImageError(result.error) }
  const task = normalizeImageTask(result.data)
  if (!task) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的出图结果' } }
  // The prompt is user content: it never enters a log line.
  ctx.logger?.info?.(`${LOG_PREFIX} studio image generated: task_id=${task.task_id} model=${task.model ?? '?'}`)
  return { ok: true, data: task }
}

async function runImageTask(ctx, account, runtime, body) {
  const session = await resolveVideoSession(ctx, account, runtime, '图片生成')
  if (session.error) return { ok: false, error: session.error }
  const parsed = readVideoTaskId(asRecord(body).task_id)
  if (parsed.error) return { ok: false, error: parsed.error }
  const result = await callBackend(account, `/api/plugin/image/tasks/${encodeURIComponent(parsed.taskId)}`, {
    method: 'GET',
    token: session.token,
  })
  if (!result.ok) return { ok: false, error: adaptImageError(result.error) }
  const task = normalizeImageTask(result.data)
  if (!task) return { ok: false, error: { code: 'invalid_response', message: '创想通算返回了无法解析的图片任务' } }
  return { ok: true, data: task }
}

async function runImageTasks(ctx, account, runtime) {
  const session = await resolveVideoSession(ctx, account, runtime, '图片生成')
  if (session.error) return { ok: false, error: session.error }
  // `hours=24`: the plugin panel's history matches the Playground's 24h window.
  // The backend keeps its old "no cutoff" default for callers that omit `hours`.
  const result = await callBackend(account, '/api/plugin/image/tasks?hours=24', { method: 'GET', token: session.token })
  if (!result.ok) return { ok: false, error: adaptImageError(result.error) }
  const data = asRecord(result.data)
  const tasks = []
  for (const item of Array.isArray(data.tasks) ? data.tasks : []) {
    const task = normalizeImageTask(item)
    if (task) tasks.push(task)
  }
  const total = asNonNegativeNumber(data.total) ?? tasks.length
  return { ok: true, data: { tasks, total } }
}

/* ------------------------------------------------------------------ */
/* Host commands (authenticated exact Fetch routes)                    */
/* ------------------------------------------------------------------ */

async function readCommandRequest(request) {
  if (request.method !== 'POST') {
    return { error: { ok: false, error: { code: 'method_not_allowed', message: 'only POST is accepted' } } }
  }
  const mediaType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (mediaType !== 'application/json') {
    return { error: { ok: false, error: { code: 'invalid_request', message: 'content-type must be application/json' } } }
  }
  // The DSH web carrier buffers a route body in memory (default cap 300MB). This
  // Host adds a tighter 64MB bound: 9 × 5MB reference images expand to ~63MB of
  // base64 JSON, so 64MB is enough for the documented worst case while limiting
  // per-command memory abuse. Reject by declared length first, then by the raw
  // body length (the Request body is already buffered by the carrier).
  const declaredLength = request.headers.get('content-length')
  if (declaredLength !== null && Number.isFinite(Number(declaredLength)) && Number(declaredLength) > HOST_REQUEST_MAX_BYTES) {
    return { error: { ok: false, error: { code: 'request_too_large', message: `request body exceeds ${HOST_REQUEST_MAX_BYTES} bytes` } } }
  }
  try {
    let body
    if (typeof request.text === 'function') {
      const text = await request.text()
      if (text.length > HOST_REQUEST_MAX_BYTES) {
        return { error: { ok: false, error: { code: 'request_too_large', message: `request body exceeds ${HOST_REQUEST_MAX_BYTES} bytes` } } }
      }
      body = JSON.parse(text)
    } else {
      body = await request.json()
    }
    return { body: body !== null && typeof body === 'object' && !Array.isArray(body) ? body : {} }
  } catch {
    return { error: { ok: false, error: { code: 'invalid_request', message: 'body is not JSON' } } }
  }
}

function jsonResponse(payload) {
  const text = JSON.stringify(payload)
  if (typeof Response === 'function' && typeof Response.json === 'function') {
    return Response.json(payload, { headers: { 'cache-control': 'no-store' } })
  }
  return new Response(text, {
    status: 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

function createAccountRoute(action, handler) {
  return {
    path: HOST_ROUTE_PREFIX + action,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const parsed = await readCommandRequest(request)
      if (parsed.error) return jsonResponse(parsed.error)
      try {
        return jsonResponse(await handler(parsed.body))
      } catch (error) {
        // Never include the request body (API key) or a token in this diagnostic.
        const message = error instanceof Error ? error.message : String(error)
        return jsonResponse({ ok: false, error: { code: 'internal_error', message } })
      }
    },
  }
}

function registerAccountCommands(ctx, account, runtime, config) {
  const handlers = {
    status: async () => ({ ok: true, data: await buildStatus(ctx, account, runtime) }),
    'login/key': body => loginWith(ctx, account, runtime, body),
    'auto-login': body => autoLoginWithProviderKey(ctx, account, runtime, body),
    refresh: () => refreshAccount(ctx, account, runtime),
    profile: () => refreshProfile(ctx, account, runtime),
    logout: () => logoutAccount(ctx, account, runtime),

    // Hub Studio: fixed, whitelisted proxies over the CxTS plugin video API.
    [VIDEO_ACTIONS.models]: () => runVideoModels(ctx, runtime),
    [VIDEO_ACTIONS.quote]: body => runVideoQuote(ctx, account, runtime, body),
    [VIDEO_ACTIONS.generate]: body => runVideoGenerate(ctx, account, runtime, body),
    [VIDEO_ACTIONS.task]: body => runVideoTask(ctx, account, runtime, body),
    [VIDEO_ACTIONS.cancel]: body => runVideoCancel(ctx, account, runtime, body),
    [VIDEO_ACTIONS.final]: body => runVideoFinal(ctx, account, runtime, body),
    [VIDEO_ACTIONS.tasks]: () => runVideoTasks(ctx, account, runtime),
    // Hub Studio unified metadata (video + image tabs, one projection) and image
    // business commands (L-150): fixed, whitelisted proxies over the CxTS plugin
    // image API; tokens never leave the Host.
    [STUDIO_ACTIONS.models]: () => runStudioModels(ctx, runtime, config),
    [STUDIO_ACTIONS.apiKeys]: () => runStudioApiKeys(ctx, account, runtime),
    [IMAGE_ACTIONS.quote]: body => runImageQuote(ctx, account, runtime, body),
    [IMAGE_ACTIONS.generate]: body => runImageGenerate(ctx, account, runtime, body),
    [IMAGE_ACTIONS.task]: body => runImageTask(ctx, account, runtime, body),
    [IMAGE_ACTIONS.tasks]: () => runImageTasks(ctx, account, runtime),
    // Console (Phase A 0.7.0 settings; Phase B 0.8.0 data): read/save the
    // secret-free row projection, read-only backend proxies (signed-in only,
    // no video:write required) and the manual catalog sync.
    [CONSOLE_ACTIONS.settings]: async () => {
      const data = consoleSettingsFromConfig(hubConfigOf(ctx, config), runtime, ctx)
      data.runtime = { ...asRecord(data.runtime), autoLogin: await buildAutoLoginDiagnostics(ctx, account, runtime) }
      return { ok: true, data }
    },
    [CONSOLE_ACTIONS.saveSettings]: body => saveConsoleSettings(ctx, config, runtime, body),
    [CONSOLE_ACTIONS.overview]: body => runConsoleOverview(ctx, account, runtime, body),
    [CONSOLE_ACTIONS.usage]: body => runConsoleUsage(ctx, account, runtime, body),
    [CONSOLE_ACTIONS.models]: body => runConsoleModels(account, body),
    [CONSOLE_ACTIONS.pricing]: body => runConsolePricing(account, body),
    [CONSOLE_ACTIONS.syncCatalog]: body => runConsoleSyncCatalog(ctx, runtime, config, body),
  }
  const routes = Object.entries(handlers).map(([action, handler]) => createAccountRoute(action, handler))

  const registerOn = scope => {
    const connection = scope.connection
    if (!connection || typeof connection.fetch?.register !== 'function') {
      ctx.logger?.warn?.(`${LOG_PREFIX} the DSH web connection service is unavailable; account commands are not registered`)
      return
    }
    for (const route of routes) {
      try {
        scope.effect(() => connection.fetch.register(route), `cxts-hub: ${route.path} command`)
        runtime.routesRegistered += 1
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        ctx.logger?.warn?.(`${LOG_PREFIX} failed to register ${route.path}: ${message}`)
      }
    }
    if (runtime.routesRegistered > 0) {
      ctx.logger?.info?.(
        `${LOG_PREFIX} Host commands are available under ${HOST_ROUTE_PREFIX} (owner-only; account tokens stay on the Host; ` +
          'Hub Studio video commands are fixed whitelisted proxies)',
      )
      ctx.logger?.info?.(`${LOG_PREFIX} Hub Studio commands are ready (${Object.values(VIDEO_ACTIONS).join(', ')}; ${Object.values(STUDIO_ACTIONS).join(', ')}; ${Object.values(IMAGE_ACTIONS).join(', ')})`)
      ctx.logger?.info?.(`${LOG_PREFIX} Console commands are ready (${Object.values(CONSOLE_ACTIONS).join(', ')})`)
    }
  }

  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection'], scope => {
      registerOn(scope)
    })
  } else if (typeof ctx.get === 'function' && ctx.get('connection')) {
    registerOn({ connection: ctx.get('connection'), effect: callback => ctx.effect(callback) })
  }
}

function announceAccountModule(ctx, account) {
  if (!account.enabled) {
    ctx.logger?.info?.(`${LOG_PREFIX} the Account module is disabled by its row config; no sign-in command is offered`)
    return
  }
  if (account.apiBaseError) {
    ctx.logger?.warn?.(`${LOG_PREFIX} Account apiBase is invalid: ${account.apiBaseHint}`)
  }
  ctx.logger?.info?.(
    `${LOG_PREFIX} the Account module is ready (apiBase: ${account.apiBaseValue}, scopes: ${account.scopes.join(', ')}, ` +
      'method: api-key (account name + API key)); tokens are stored in the DSH credentials record and never in the plugin ' +
      'config, logs, or Client responses',
  )
}

/* ------------------------------------------------------------------ */
/* Plugin entry                                                        */
/* ------------------------------------------------------------------ */

// 0.8.1 (DSH compatibility): configEditor is a SOFT dependency resolved via
// ctx.get('configEditor') at use time. The plugin still loads and serves
// status/login/console read-only/guest models if the service is absent or
// renamed; only config writes/sync report config_editor_unavailable.
export const inject = []

export function apply(ctx, config) {
  const source = asRecord(config)
  const pluginEnabled = source.enabled !== false
  const catalog = normalizeCatalogConfig(config)
  const account = normalizeAccountConfig(config)
  const runtime = {
    routesRegistered: 0,
    lastSyncError: null,
    loginInFlight: null,
    autoLoginInFlight: null,
    autoLogin: emptyAutoLoginRuntimeState(),
    ...emptyVideoRuntime(catalog),
  }

  if (!pluginEnabled) {
    ctx.logger?.info?.(`${LOG_PREFIX} the plugin is disabled by its row config; no catalog sync and no account command is offered`)
    return
  }

  announceAccountModule(ctx, account)
  registerAccountCommands(ctx, account, runtime, config)
  if (account.enabled && typeof ctx.on === 'function') {
    const dispose = ctx.on('credentials/reference-updated', ref => {
      if (ref === PROVIDER_API_KEY_REF) void handleProviderKeyUpdated(ctx, runtime)
    })
    if (typeof dispose === 'function' && typeof ctx.effect === 'function') {
      ctx.effect(() => dispose, 'cxts-hub: auto-login credential listener')
    }
  }
  scheduleCatalog(ctx, catalog, runtime)
}
