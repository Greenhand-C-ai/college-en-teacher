/**
 * 大学英语学习工作台 —— Host 半片。
 *
 * 只做三件事：
 * 1. 把用户资料存在本机（$DSH_HOME/english-workbench/state.json）；
 * 2. 提供 /english-workbench/* 的本机接口，供工作台页面读写；
 * 3. 用本机的 english-coach 技能批改作文。
 *
 * 接口只接受本机（回环地址）的同源请求；不开放给远端，也不读写别人的数据。
 */
import { assistantReply, suggestPhrases } from './lib/assistant.js'
import { gradeEssay, loadCoach, resolveRoute } from './lib/grade.js'
import { extractText } from './lib/extract.js'
import {
  EXAMS,
  HIGHLIGHT_COLORS,
  MARK_TYPES,
  SEVERITIES,
  TRANSLATION_DIRECTIONS,
  TRANSLATION_EXAMS,
  UNIT_KINDS,
  accumulateArticle,
  accumulateEssay,
  addAssistantMessage,
  addEssayUnit,
  addEssayVersion,
  addUnit,
  attachReport,
  clearAssistant,
  removeArticle,
  removeEssay,
  removeUnit,
  saveArticle,
  saveDictation,
  saveEssay,
  severityCounts,
  today,
} from './lib/state.js'
import { Store } from './lib/store.js'

export const name = 'english-workbench'

/** 工作台需要 Web 服务的本机路由；模型与技能按需取，不硬依赖。 */
export const inject = ['webServer']

export const PREFIX = '/english-workbench'
const MAX_JSON = 12 * 1024 * 1024
const MAX_UPLOAD = 25 * 1024 * 1024

export function apply(ctx, rawConfig) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  const gradeTimeoutMs = Number.isFinite(Number(config.gradeTimeoutMs)) ? Math.max(30_000, Number(config.gradeTimeoutMs)) : 300_000
  const store = new Store()
  const fence = makeFence()

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: PREFIX,
        handler: handle,
      }),
    `${name}: ${PREFIX} routes`,
  )

  /** 客户端轮询/刷新时拿到的完整快照。 */
  async function snapshot() {
    const state = await store.read()
    const coach = await loadCoach(ctx)
    let model = null
    try {
      const route = await resolveRoute(ctx)
      model = route ? { provider: route.provider, model: route.model, label: route.label ?? route.model } : null
    } catch {
      model = null
    }
    return {
      state,
      model,
      coach: { available: Boolean(coach), name: coach?.name ?? 'english-coach' },
      exams: EXAMS,
      translationExams: TRANSLATION_EXAMS,
      translationDirections: TRANSLATION_DIRECTIONS,
      severities: SEVERITIES,
      unitKinds: UNIT_KINDS,
      markTypes: MARK_TYPES,
      highlightColors: HIGHLIGHT_COLORS,
      storagePath: store.file,
      today: today(),
    }
  }

  async function handle(req, res) {
    const rejection = fence(req)
    if (rejection !== null) {
      sendJson(res, rejection, { error: 'refused' })
      return
    }
    const url = new URL(req.url || '/', 'http://local')
    const path = url.pathname.slice(PREFIX.length).replace(/\/+$/, '') || '/'
    const method = (req.method || 'GET').toUpperCase()
    try {
      if (method === 'GET' && path === '/state') {
        sendJson(res, 200, await snapshot())
        return
      }
      if (method === 'POST' && path === '/upload') {
        await handleUpload(req, res)
        return
      }
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'only GET /state and POST routes are supported' })
        return
      }
      const body = await readJson(req)
      const handlers = {
        '/article/save': saveArticleRoute,
        '/article/delete': removeArticleRoute,
        '/article/accumulate': accumulateArticleRoute,
        '/essay/save': saveEssayRoute,
        '/essay/delete': removeEssayRoute,
        '/essay/revision': revisionRoute,
        '/essay/grade': gradeRoute,
        '/essay/phrases': phrasesRoute,
        '/essay/unit': addEssayUnitRoute,
        '/essay/accumulate': accumulateEssayRoute,
        '/assistant/chat': assistantChatRoute,
        '/assistant/clear': assistantClearRoute,
        '/unit/add': addUnitRoute,
        '/unit/delete': removeUnitRoute,
        '/dictation/save': dictationRoute,
      }
      const handler = handlers[path]
      if (!handler) {
        sendJson(res, 404, { error: 'not found' })
        return
      }
      const payload = await handler(body, req)
      sendJson(res, 200, payload)
    } catch (err) {
      const status = Number.isInteger(err?.status) ? err.status : 500
      sendJson(res, status, { error: err instanceof Error ? err.message : String(err) })
    }
  }

  /* ------------------------------ 具体路由 ------------------------------ */

  async function saveArticleRoute(body) {
    const article = await store.mutate((state) => saveArticle(state, body?.article))
    return { state: (await store.read()), article }
  }

  async function removeArticleRoute(body) {
    const removed = await store.mutate((state) => removeArticle(state, String(body?.id ?? '')))
    return { state: await store.read(), removed }
  }

  async function accumulateArticleRoute(body) {
    const result = await store.mutate((state) => accumulateArticle(state, String(body?.id ?? '')))
    return { state: await store.read(), added: result.added }
  }

  async function saveEssayRoute(body) {
    const essay = await store.mutate((state) => saveEssay(state, body?.essay))
    return { state: await store.read(), essay }
  }

  async function removeEssayRoute(body) {
    const removed = await store.mutate((state) => removeEssay(state, String(body?.id ?? '')))
    return { state: await store.read(), removed }
  }

  async function revisionRoute(body) {
    const essayId = String(body?.id ?? '')
    const version = await store.mutate((state) =>
      addEssayVersion(state, essayId, body?.text, { label: body?.label ? String(body.label) : '' }),
    )
    return { state: await store.read(), version }
  }

  async function gradeRoute(body) {
    const essayId = String(body?.id ?? '')
    const snapshotState = await store.read()
    const essay = snapshotState.essays.find((row) => row.id === essayId)
    if (!essay) throw badRequest('找不到这篇作文')
    const versionId = String(body?.versionId ?? '')
    const version = essay.versions.find((row) => row.id === versionId) ?? essay.versions[essay.versions.length - 1]
    if (!version) throw badRequest('这篇作文还没有正文')
    const signal = AbortSignal.timeout(gradeTimeoutMs)
    const { report } = await gradeEssay(ctx, { essay, version, signal })
    const saved = await store.mutate((state) => attachReport(state, essayId, report))
    const state = await store.read()
    const nextEssay = state.essays.find((row) => row.id === essayId)
    return { state, report: saved, essay: nextEssay, counts: severityCounts(saved) }
  }

  async function phrasesRoute(body) {
    const essayId = String(body?.id ?? '')
    const snapshotState = await store.read()
    const essay = snapshotState.essays.find((row) => row.id === essayId)
    if (!essay) throw badRequest('找不到这篇作文或翻译')
    const versionId = String(body?.versionId ?? '')
    const version = essay.versions.find((row) => row.id === versionId) ?? essay.versions[essay.versions.length - 1]
    if (!version) throw badRequest('这篇内容还没有正文')
    const signal = AbortSignal.timeout(gradeTimeoutMs)
    const result = await suggestPhrases(ctx, { essay, version, signal })
    return { phrases: result.phrases, model: result.model, versionId: version.id }
  }

  async function accumulateEssayRoute(body) {
    const result = await store.mutate((state) =>
      accumulateEssay(
        state,
        String(body?.id ?? ''),
        String(body?.reportId ?? ''),
        Array.isArray(body?.phrases) ? body.phrases : undefined,
      ),
    )
    return { state: await store.read(), added: result.added }
  }

  async function addEssayUnitRoute(body) {
    const result = await store.mutate((state) =>
      addEssayUnit(
        state,
        String(body?.id ?? ''),
        String(body?.reportId ?? ''),
        body ?? {},
      ),
    )
    return { state: await store.read(), added: result.added, unit: result.unit }
  }

  async function assistantChatRoute(body) {
    const text = String(body?.text ?? '').trim()
    if (!text) throw badRequest('先输入问题')
    if (text.length > 8000) throw badRequest('这次输入太长了，请分段问')
    const snapshotState = await store.read()
    const result = await assistantReply(ctx, {
      state: snapshotState,
      text,
      refs: body?.context,
      signal: AbortSignal.timeout(Math.min(gradeTimeoutMs, 180_000)),
    })
    await store.mutate((state) => {
      addAssistantMessage(state, 'user', text)
      addAssistantMessage(state, 'assistant', result.reply)
    })
    return { state: await store.read(), reply: result.reply, model: result.model }
  }

  async function assistantClearRoute() {
    await store.mutate((state) => clearAssistant(state))
    return { state: await store.read() }
  }

  async function addUnitRoute(body) {
    const unit = await store.mutate((state) => addUnit(state, body?.unit ?? {}))
    return { state: await store.read(), unit }
  }

  async function removeUnitRoute(body) {
    const removed = await store.mutate((state) => removeUnit(state, String(body?.id ?? '')))
    return { state: await store.read(), removed }
  }

  async function dictationRoute(body) {
    const record = await store.mutate((state) =>
      saveDictation(state, {
        unitIds: body?.unitIds,
        results: body?.results,
      }),
    )
    return { state: await store.read(), record }
  }

  async function handleUpload(req, res) {
    const raw = String(req.headers['x-ew-filename'] ?? '')
    let fileName = ''
    try {
      fileName = decodeURIComponent(raw)
    } catch {
      fileName = raw
    }
    const buffer = await readBuffer(req, MAX_UPLOAD)
    if (!buffer.length) throw badRequest('文件是空的')
    const { text, warning } = extractText(fileName, buffer)
    if (!text.trim()) throw badRequest('这个文件里没有取到文字')
    sendJson(res, 200, { text, warning, fileName })
  }
}

/* -------------------------------- 工具函数 -------------------------------- */

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 })
}

function sendJson(res, status, body) {
  if (res.writableEnded) return
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBuffer(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('文件太大'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function readJson(req) {
  const raw = await readBuffer(req, MAX_JSON)
  if (!raw.length) return {}
  try {
    return JSON.parse(raw.toString('utf8'))
  } catch {
    throw badRequest('请求不是有效的 JSON')
  }
}

function isLoopbackHostname(host) {
  const value = String(host ?? '').toLowerCase()
  if (value === 'localhost' || value.endsWith('.localhost')) return true
  if (value === '::1' || value === '[::1]') return true
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value)
  if (match === null) return false
  if (Number(match[1]) !== 127) return false
  return [match[2], match[3], match[4]].every((part) => Number(part) <= 255)
}

/**
 * 只放行本机同源请求。工作台的数据在用户自己的电脑上，没有必要开放给远端；
 * 跨站请求一律拒绝，避免别的网页借浏览器读走这些资料。
 * @returns {number|null} 拒绝时的状态码
 */
function makeFence() {
  return (req) => {
    try {
      const headers = req.headers ?? {}
      let authority
      try {
        authority = new URL(`http://${String(headers.host ?? '')}`)
      } catch {
        return 403
      }
      if (!isLoopbackHostname(authority.hostname)) return 403
      if (String(headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site') return 403
      const origin = headers.origin
      if (typeof origin === 'string' && origin !== '' && origin !== 'null') {
        let parsed
        try {
          parsed = new URL(origin)
        } catch {
          return 403
        }
        if (parsed.host.toLowerCase() !== authority.host.toLowerCase()) return 403
      }
      return null
    } catch {
      return 403
    }
  }
}
