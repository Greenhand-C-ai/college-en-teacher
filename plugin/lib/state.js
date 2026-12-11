/**
 * 工作台的数据形状与纯函数操作。
 *
 * 这里的函数只改传入的对象，不碰文件系统、不碰网络，方便单测：
 * - 精读：articles（原文 + 标记 + 笔记 + 词组）
 * - 作文：essays（多版正文 + 批改报告）
 * - 积累：units（词组、地道表达、好词好句，以及作文/报告归档条目）
 * - 默写：dictations（一次默写的选题与作答结果，长期回看）
 */

export const STATE_VERSION = 1

/** 三种考试与各自的写作满分（考研大作文 20 分，四六级写作按 15 分制）。 */
export const EXAMS = {
  kaoyan: { key: 'kaoyan', max: 20, label: '考研', labelEn: 'Postgraduate exam' },
  cet4: { key: 'cet4', max: 15, label: '四级', labelEn: 'CET-4' },
  cet6: { key: 'cet6', max: 15, label: '六级', labelEn: 'CET-6' },
}

/** 翻译按考试单独给满分：考研英语一 10 分，四六级段落翻译 15 分。 */
export const TRANSLATION_EXAMS = {
  kaoyan: { key: 'kaoyan', max: 10, label: '考研', labelEn: 'Postgraduate exam' },
  cet4: { key: 'cet4', max: 15, label: '四级', labelEn: 'CET-4' },
  cet6: { key: 'cet6', max: 15, label: '六级', labelEn: 'CET-6' },
}

/** 翻译方向。中译英和英译中的评分点不同，批改提示里必须写清。 */
export const TRANSLATION_DIRECTIONS = {
  'zh-en': { key: 'zh-en', label: '中译英', labelEn: 'Chinese → English' },
  'en-zh': { key: 'en-zh', label: '英译中', labelEn: 'English → Chinese' },
}

export const MARK_TYPES = ['highlight', 'bold', 'underline', 'box']
export const UNIT_KINDS = ['phrase', 'expression', 'sentence', 'essay']
export const SEVERITIES = ['major', 'moderate', 'minor']

/** 高亮可选的四档颜色（下标存进 marks.color）。 */
export const HIGHLIGHT_COLORS = 4

let sequence = 0

/** 稳定的本地 id：时间戳 + 进程内序号，不依赖数据库。 */
export function newId(prefix = 'id') {
  sequence = (sequence + 1) % 1_000_000
  const stamp = Date.now().toString(36)
  const noise = Math.random().toString(36).slice(2, 6)
  return `${prefix}_${stamp}${sequence.toString(36)}${noise}`
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const asString = (value, fallback = '') => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback)
const asArray = (value) => (Array.isArray(value) ? value : [])
const asDate = (value, fallback = '') => {
  const text = asString(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  return fallback
}
const asIso = (value) => {
  const text = asString(value).trim()
  if (!text) return new Date().toISOString()
  const time = Date.parse(text)
  return Number.isFinite(time) ? new Date(time).toISOString() : new Date().toISOString()
}
const clampInt = (value, min, max, fallback) => {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

/** 当前本地日期，写成 YYYY-MM-DD。 */
export function today() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/* -------------------------------------------------------------------------- */
/* 归一化                                                                      */
/* -------------------------------------------------------------------------- */

function normalizeMark(mark, textLength) {
  if (!isObject(mark)) return null
  const type = MARK_TYPES.includes(mark.type) ? mark.type : 'highlight'
  let start = clampInt(mark.start, 0, textLength, 0)
  let end = clampInt(mark.end, 0, textLength, 0)
  if (start > end) [start, end] = [end, start]
  if (end <= start) return null
  return {
    id: asString(mark.id) || newId('mk'),
    type,
    start,
    end,
    ...(type === 'highlight' ? { color: clampInt(mark.color, 0, HIGHLIGHT_COLORS - 1, 0) } : {}),
  }
}

function normalizeNote(note, textLength) {
  if (!isObject(note)) return null
  const text = asString(note.text).trim()
  if (!text) return null
  let start = clampInt(note.start, 0, textLength, 0)
  let end = clampInt(note.end, 0, textLength, start)
  if (start > end) [start, end] = [end, start]
  return {
    id: asString(note.id) || newId('nt'),
    text,
    quote: asString(note.quote).slice(0, 2000),
    start,
    end,
    createdAt: asIso(note.createdAt),
  }
}

export function normalizePhrase(phrase) {
  if (!isObject(phrase)) return null
  const text = asString(phrase.text).trim()
  if (!text) return null
  const kind = phrase.kind === 'expression' ? 'expression' : 'phrase'
  return {
    id: asString(phrase.id) || newId('ph'),
    text: text.slice(0, 400),
    meaning: asString(phrase.meaning).trim().slice(0, 400),
    kind,
  }
}

function normalizeArticle(row) {
  if (!isObject(row)) return null
  const text = asString(row.text)
  const createdAt = asIso(row.createdAt)
  return {
    id: asString(row.id) || newId('ar'),
    title: asString(row.title).trim().slice(0, 200),
    source: asString(row.source).trim().slice(0, 200),
    date: asDate(row.date, today()),
    note: asString(row.note).slice(0, 4000),
    text,
    marks: asArray(row.marks).map((mark) => normalizeMark(mark, text.length)).filter(Boolean),
    notes: asArray(row.notes).map((note) => normalizeNote(note, text.length)).filter(Boolean),
    phrases: asArray(row.phrases).map(normalizePhrase).filter(Boolean),
    accumulatedAt: row.accumulatedAt ? asIso(row.accumulatedAt) : null,
    createdAt,
    updatedAt: asIso(row.updatedAt || createdAt),
  }
}

function normalizeDirection(value) {
  return TRANSLATION_DIRECTIONS[value] ? String(value) : 'zh-en'
}

/** 翻译批改的逐句记录：原文句、学生译文、该句得分与评分点。 */
function normalizeSentence(row) {
  if (!isObject(row)) return null
  const max = Number.isFinite(Number(row.max)) && Number(row.max) > 0 ? Number(row.max) : 2
  const score = Number.isFinite(Number(row.score)) ? Math.min(max, Math.max(0, Number(row.score))) : 0
  const source = asString(row.source).trim().slice(0, 2000)
  const translation = asString(row.translation ?? row.answer).trim().slice(0, 3000)
  if (!source && !translation) return null
  return {
    source,
    translation,
    score,
    max,
    points: asArray(row.points).map((item) => asString(item).trim().slice(0, 300)).filter(Boolean).slice(0, 8),
    comment: asString(row.comment).trim().slice(0, 800),
  }
}

function normalizeDimension(row) {
  if (isObject(row)) {
    return {
      key: asString(row.key, 'content') || 'content',
      label: asString(row.label).trim().slice(0, 40),
      score: Number.isFinite(Number(row.score)) ? Number(row.score) : 0,
      max: Number.isFinite(Number(row.max)) && Number(row.max) > 0 ? Number(row.max) : 0,
      comment: asString(row.comment).trim().slice(0, 600),
    }
  }
  return null
}

/** 一条错误：程度（严重/中等/轻微）+ 原文 + 改法 + 原因。 */
function normalizeError(row) {
  if (!isObject(row)) return null
  const severity = SEVERITIES.includes(row.severity) ? row.severity : 'minor'
  const original = asString(row.original).trim().slice(0, 600)
  const correction = asString(row.correction).trim().slice(0, 600)
  if (!original && !correction) return null
  return {
    severity,
    category: asString(row.category).trim().slice(0, 40) || '语言',
    original,
    correction,
    reason: asString(row.reason).trim().slice(0, 800),
  }
}

export function normalizeReport(row) {
  if (!isObject(row)) return null
  const kind = row.kind === 'translation' ? 'translation' : 'writing'
  const max = Number.isFinite(Number(row.score?.max)) && Number(row.score.max) > 0 ? Number(row.score.max) : 20
  let value = Number.isFinite(Number(row.score?.value)) ? Math.min(max, Math.max(0, Number(row.score.value))) : 0
  const sentences = asArray(row.sentences).map(normalizeSentence).filter(Boolean).slice(0, 30)
  // 翻译的逐句分是评分单位；总分由逐句得分按满分折算，避免报告前后矛盾。
  const sentenceMax = sentences.reduce((sum, sentence) => sum + sentence.max, 0)
  if (kind === 'translation' && sentenceMax > 0) {
    const sentenceScore = sentences.reduce((sum, sentence) => sum + sentence.score, 0)
    value = Math.round((sentenceScore / sentenceMax) * max * 2) / 2
  }
  return {
    id: asString(row.id) || newId('rp'),
    kind,
    direction: normalizeDirection(row.direction),
    versionId: asString(row.versionId),
    createdAt: asIso(row.createdAt),
    model: asString(row.model).trim().slice(0, 200),
    coach: asString(row.coach).trim().slice(0, 200) || 'english-coach',
    score: {
      value,
      max,
      band: asString(row.score?.band).trim().slice(0, 40),
      bandLabel: asString(row.score?.bandLabel).trim().slice(0, 120),
    },
    dimensions: asArray(row.dimensions).map(normalizeDimension).filter(Boolean).slice(0, 6),
    sentences,
    errors: asArray(row.errors).map(normalizeError).filter(Boolean).slice(0, 20),
    summary: asString(row.summary).trim().slice(0, 4000),
    strengths: asArray(row.strengths).map((item) => asString(item).trim().slice(0, 400)).filter(Boolean).slice(0, 8),
    wordCount: Number.isFinite(Number(row.wordCount)) ? Math.max(0, Math.round(Number(row.wordCount))) : null,
    wordNote: asString(row.wordNote).trim().slice(0, 800),
    nextFocus: asString(row.nextFocus).trim().slice(0, 800),
    improved: asString(row.improved).slice(0, 20000),
    phrases: asArray(row.phrases).map(normalizePhrase).filter(Boolean).slice(0, 12),
    typoFixes: asArray(row.typoFixes)
      .filter((item) => isObject(item) && asString(item.original).trim() && asString(item.correction).trim())
      .map((item) => ({
        original: asString(item.original).trim().slice(0, 80),
        correction: asString(item.correction).trim().slice(0, 80),
      }))
      .slice(0, 8),
  }
}

/** 各程度的错误数量，界面直接用来做醒目统计。 */
export function severityCounts(report) {
  const counts = { major: 0, moderate: 0, minor: 0 }
  for (const error of asArray(report?.errors)) {
    if (counts[error.severity] !== undefined) counts[error.severity] += 1
  }
  return counts
}

function normalizeEssay(row) {
  if (!isObject(row)) return null
  const exam = EXAMS[row.exam] ? row.exam : 'kaoyan'
  const createdAt = asIso(row.createdAt)
  const versions = asArray(row.versions)
    .filter((version) => isObject(version) && asString(version.text).trim())
    .map((version) => ({
      id: asString(version.id) || newId('vr'),
      text: asString(version.text),
      createdAt: asIso(version.createdAt),
      label: asString(version.label).trim().slice(0, 120),
    }))
  if (!versions.length) {
    const text = asString(row.text)
    if (!text.trim()) return null
    versions.push({ id: newId('vr'), text, createdAt, label: '' })
  }
  const reports = asArray(row.reports).map(normalizeReport).filter(Boolean)
  return {
    id: asString(row.id) || newId('es'),
    kind: row.kind === 'translation' ? 'translation' : 'writing',
    direction: normalizeDirection(row.direction),
    exam,
    title: asString(row.title).trim().slice(0, 200),
    prompt: asString(row.prompt).slice(0, 8000),
    sourceText: asString(row.sourceText).slice(0, 20000),
    versions,
    reports,
    accumulatedAt: row.accumulatedAt ? asIso(row.accumulatedAt) : null,
    createdAt,
    updatedAt: asIso(row.updatedAt || createdAt),
  }
}

function normalizeUnit(row) {
  if (!isObject(row)) return null
  const text = asString(row.text).trim()
  if (!text) return null
  const kind = UNIT_KINDS.includes(row.kind) ? row.kind : 'phrase'
  return {
    id: asString(row.id) || newId('un'),
    kind,
    text: text.slice(0, 4000),
    meaning: asString(row.meaning).trim().slice(0, 2000),
    example: asString(row.example).trim().slice(0, 2000),
    sourceKind: row.sourceKind === 'essay' ? 'essay' : 'reading',
    sourceId: asString(row.sourceId),
    sourceName: asString(row.sourceName).trim().slice(0, 200),
    sourceDetail: asString(row.sourceDetail).trim().slice(0, 200),
    date: asDate(row.date, today()),
    essayId: asString(row.essayId),
    reportId: asString(row.reportId),
    score: isObject(row.score) ? { value: Number(row.score.value) || 0, max: Number(row.score.max) || 0 } : null,
    createdAt: asIso(row.createdAt),
  }
}

function normalizeDictation(row) {
  if (!isObject(row)) return null
  const results = asArray(row.results)
    .filter((item) => isObject(item))
    .map((item) => ({
      unitId: asString(item.unitId),
      text: asString(item.text).slice(0, 4000),
      answer: asString(item.answer).slice(0, 4000),
      ok: item.ok === true,
    }))
  return {
    id: asString(row.id) || newId('dt'),
    at: asIso(row.at),
    unitIds: asArray(row.unitIds).map((id) => asString(id)).filter(Boolean),
    results,
    correct: results.filter((item) => item.ok).length,
    total: results.length,
  }
}

function normalizeAssistant(raw) {
  const source = isObject(raw) ? raw : {}
  const messages = asArray(source.messages)
    .filter((message) => isObject(message))
    .map((message) => ({
      id: asString(message.id) || newId('am'),
      role: message.role === 'assistant' ? 'assistant' : 'user',
      text: asString(message.text).slice(0, 12000),
      createdAt: asIso(message.createdAt),
    }))
    .filter((message) => message.text.trim())
    .slice(-100)
  return { messages }
}

/** 把任意来源（文件、旧版本、损坏内容）整理成当前状态形状。 */
export function normalizeState(raw) {
  const source = isObject(raw) ? raw : {}
  return {
    version: STATE_VERSION,
    articles: asArray(source.articles).map(normalizeArticle).filter(Boolean),
    essays: asArray(source.essays).map(normalizeEssay).filter(Boolean),
    units: asArray(source.units).map(normalizeUnit).filter(Boolean),
    dictations: asArray(source.dictations).map(normalizeDictation).filter(Boolean).slice(-200),
    assistant: normalizeAssistant(source.assistant),
  }
}

/* -------------------------------------------------------------------------- */
/* 精读                                                                        */
/* -------------------------------------------------------------------------- */

const articleKey = (article) => `${article.title}\u0000${article.source}\u0000${article.date}`

/** 新建或更新一篇文章；返回保存后的文章。 */
export function saveArticle(state, input) {
  const row = normalizeArticle(input)
  if (!row) throw new Error('文章内容无效')
  const now = new Date().toISOString()
  const existing = state.articles.find((article) => article.id === row.id)
  if (!existing) {
    const created = { ...row, createdAt: row.createdAt || now, updatedAt: now }
    state.articles.unshift(created)
    return created
  }
  // 标记与笔记的坐标是相对正文的；换了正文就只保留还在范围内的
  const textChanged = existing.text !== row.text
  existing.title = row.title
  existing.source = row.source
  existing.date = row.date
  existing.note = row.note
  existing.text = row.text
  existing.marks = row.marks
  existing.notes = row.notes
  existing.phrases = row.phrases
  existing.updatedAt = now
  if (textChanged) {
    existing.notes = existing.notes.filter((note) => note.end <= row.text.length)
  }
  return existing
}

export function removeArticle(state, id) {
  const index = state.articles.findIndex((article) => article.id === id)
  if (index < 0) return false
  state.articles.splice(index, 1)
  // 由这篇文章衍生的积累单位一起收走，避免留下点不开的条目
  state.units = state.units.filter((unit) => !(unit.sourceKind === 'reading' && unit.sourceId === id))
  return true
}

/** 把文章的词组与地道表达打上文章名/来源/日期标签放进积累。 */
export function accumulateArticle(state, articleId) {
  const article = state.articles.find((row) => row.id === articleId)
  if (!article) throw new Error('找不到这篇精读文章')
  if (!article.phrases.length) throw new Error('这篇文章还没有整理词组与地道表达')
  const tag = articleKey(article)
  const added = []
  for (const phrase of article.phrases) {
    const duplicated = state.units.some(
      (unit) => unit.sourceKind === 'reading' && unit.sourceId === article.id && unit.text.trim().toLowerCase() === phrase.text.trim().toLowerCase(),
    )
    if (duplicated) continue
    const unit = normalizeUnit({
      id: newId('un'),
      kind: phrase.kind === 'expression' ? 'expression' : 'phrase',
      text: phrase.text,
      meaning: phrase.meaning,
      sourceKind: 'reading',
      sourceId: article.id,
      sourceName: article.title,
      sourceDetail: article.source,
      date: article.date,
      createdAt: new Date().toISOString(),
    })
    state.units.unshift(unit)
    added.push(unit)
  }
  article.accumulatedAt = new Date().toISOString()
  return { added: added.length, article, tag }
}

/* -------------------------------------------------------------------------- */
/* 作文                                                                        */
/* -------------------------------------------------------------------------- */

export function saveEssay(state, input) {
  if (!isObject(input)) throw new Error('作文或翻译内容无效')
  const now = new Date().toISOString()
  const existing = input.id ? state.essays.find((essay) => essay.id === input.id) : null
  const kind = input.kind === 'translation' || (!input.kind && existing?.kind === 'translation') ? 'translation' : 'writing'
  const examTable = kind === 'translation' ? TRANSLATION_EXAMS : EXAMS
  const exam = examTable[input.exam] ? input.exam : existing?.exam ?? 'kaoyan'
  const direction = normalizeDirection(input.direction ?? existing?.direction)
  const prompt = asString(input.prompt ?? existing?.prompt).slice(0, 8000)
  const title = asString(input.title ?? existing?.title).trim().slice(0, 200)
  const sourceText = asString(input.sourceText ?? existing?.sourceText).slice(0, 20000)
  const text = asString(input.text ?? '')
  if (!existing) {
    if (!text.trim()) throw new Error(kind === 'translation' ? '还没有填写译文' : '还没有填写作文正文')
    if (kind === 'translation' && !sourceText.trim()) throw new Error('还没有填写翻译原文')
    const version = { id: newId('vr'), text, createdAt: now, label: '' }
    const essay = {
      id: asString(input.id) || newId('es'),
      kind,
      direction,
      exam,
      title,
      prompt,
      sourceText,
      versions: [version],
      reports: [],
      accumulatedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    state.essays.unshift(essay)
    return essay
  }
  existing.kind = kind
  existing.direction = direction
  existing.exam = exam
  if (input.prompt !== undefined) existing.prompt = prompt
  if (input.title !== undefined) existing.title = title
  if (input.sourceText !== undefined) existing.sourceText = sourceText
  if (text.trim()) {
    // 直接改第一篇：只有在没有报告时才允许就地覆盖，保住报告对应的版本坐标
    const first = existing.versions[0]
    if (existing.reports.length === 0) first.text = text
    else addEssayVersion(state, existing.id, text, { label: '' })
  }
  existing.updatedAt = now
  return existing
}

export function removeEssay(state, id) {
  const index = state.essays.findIndex((essay) => essay.id === id)
  if (index < 0) return false
  state.essays.splice(index, 1)
  state.units = state.units.filter((unit) => !(unit.sourceKind === 'essay' && (unit.sourceId === id || unit.essayId === id)))
  return true
}

/** 基于原文继续修改：追加一个新版本，旧的报告不动，便于前后对比。 */
export function addEssayVersion(state, essayId, text, { label = '' } = {}) {
  const essay = state.essays.find((row) => row.id === essayId)
  if (!essay) throw new Error('找不到这篇作文')
  const body = asString(text)
  if (!body.trim()) throw new Error('修改稿是空的')
  const version = { id: newId('vr'), text: body, createdAt: new Date().toISOString(), label: asString(label).slice(0, 120) }
  essay.versions.push(version)
  essay.updatedAt = version.createdAt
  return version
}

export function attachReport(state, essayId, report) {
  const essay = state.essays.find((row) => row.id === essayId)
  if (!essay) throw new Error('找不到这篇作文')
  const row = normalizeReport(report)
  if (!row) throw new Error('批改报告无效')
  essay.reports.unshift(row)
  essay.reports = essay.reports.slice(0, 30)
  essay.updatedAt = row.createdAt
  return row
}

/** 作文/翻译、报告与好词好句按精读同样的规则进入积累。 */
export function accumulateEssay(state, essayId, reportId, phraseOverride) {
  const essay = state.essays.find((row) => row.id === essayId)
  if (!essay) throw new Error('找不到这篇作文或翻译')
  const report = essay.reports.find((row) => row.id === reportId) ?? essay.reports[0]
  if (!report) throw new Error('这篇内容还没有批改报告')
  const override = Array.isArray(phraseOverride)
    ? phraseOverride.map(normalizePhrase).filter(Boolean).slice(0, 20)
    : null
  const kind = essay.kind === 'translation' ? 'translation' : 'writing'
  const exam = (kind === 'translation' ? TRANSLATION_EXAMS : EXAMS)[essay.exam]
    ?? (kind === 'translation' ? TRANSLATION_EXAMS : EXAMS).kaoyan
  const fallback = kind === 'translation' ? firstLine(essay.sourceText) : firstLine(essay.prompt)
  const sourceName = essay.title.trim() || fallback || `${exam.label}${kind === 'translation' ? '翻译' : '作文'}`
  const sourceDetail = kind === 'translation' ? `${exam.label}翻译` : exam.label
  const added = []
  const push = (unit) => {
    const duplicated = state.units.some(
      (row) => row.sourceKind === 'essay' && row.essayId === essay.id && row.text.trim().toLowerCase() === unit.text.trim().toLowerCase(),
    )
    if (duplicated) return
    const normalized = normalizeUnit(unit)
    state.units.unshift(normalized)
    added.push(normalized)
  }
  // 报告本身也留一条归档单位，点开能回到这篇作文
  push({
    id: newId('un'),
    kind: 'essay',
    text: sourceName,
    meaning: `${exam.label} · ${formatScore(report.score)}`,
    sourceKind: 'essay',
    sourceId: essay.id,
    sourceName,
    sourceDetail,
    date: today(),
    essayId: essay.id,
    reportId: report.id,
    score: { value: report.score.value, max: report.score.max },
    createdAt: new Date().toISOString(),
  })
  for (const phrase of override ?? report.phrases) {
    push({
      id: newId('un'),
      kind: phrase.kind,
      text: phrase.text,
      meaning: phrase.meaning,
      sourceKind: 'essay',
      sourceId: essay.id,
      sourceName,
      sourceDetail,
      date: today(),
      essayId: essay.id,
      reportId: report.id,
      createdAt: new Date().toISOString(),
    })
  }
  essay.accumulatedAt = new Date().toISOString()
  return { added: added.length }
}

/**
 * 从批改报告的范文里选一段文字，直接收入积累。
 * 与整篇「收入积累」不同，这里只加用户选中的那一条，但沿用同一套来源标签。
 */
export function addEssayUnit(state, essayId, reportId, input) {
  const essay = state.essays.find((row) => row.id === essayId)
  if (!essay) throw new Error('找不到这篇作文或翻译')
  const report = essay.reports.find((row) => row.id === reportId) ?? essay.reports[0]
  const text = asString(input?.text).trim()
  if (!text) throw new Error('先在范文中选中一段文字')
  const kind = essay.kind === 'translation' ? 'translation' : 'writing'
  const exam = (kind === 'translation' ? TRANSLATION_EXAMS : EXAMS)[essay.exam]
    ?? (kind === 'translation' ? TRANSLATION_EXAMS : EXAMS).kaoyan
  const fallback = kind === 'translation' ? firstLine(essay.sourceText) : firstLine(essay.prompt)
  const sourceName = essay.title.trim() || fallback || `${exam.label}${kind === 'translation' ? '翻译' : '作文'}`
  const sourceDetail = kind === 'translation' ? `${exam.label}翻译` : exam.label
  const duplicate = state.units.find(
    (unit) =>
      unit.sourceKind === 'essay'
      && unit.essayId === essay.id
      && unit.text.trim().toLowerCase() === text.toLowerCase(),
  )
  if (duplicate) return { added: 0, unit: duplicate }
  const unit = normalizeUnit({
    id: newId('un'),
    kind: ['phrase', 'expression', 'sentence'].includes(input?.kind) ? input.kind : 'sentence',
    text,
    meaning: input?.meaning,
    sourceKind: 'essay',
    sourceId: essay.id,
    sourceName,
    sourceDetail,
    date: today(),
    essayId: essay.id,
    reportId: report?.id ?? '',
    createdAt: new Date().toISOString(),
  })
  state.units.unshift(unit)
  return { added: 1, unit }
}

function firstLine(text) {
  return asString(text).split('\n').map((line) => line.trim()).find(Boolean)?.slice(0, 60) ?? ''
}

export function formatScore(score) {
  const value = Number(score?.value) || 0
  const max = Number(score?.max) || 0
  return max > 0 ? `${trimNumber(value)}/${max}` : `${trimNumber(value)} 分`
}

function trimNumber(value) {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10)
}

/* -------------------------------------------------------------------------- */
/* 积累与默写                                                                  */
/* -------------------------------------------------------------------------- */

export function addUnit(state, input) {
  const unit = normalizeUnit({ ...input, id: newId('un'), createdAt: new Date().toISOString() })
  if (!unit) throw new Error('积累单位无效')
  state.units.unshift(unit)
  return unit
}

export function removeUnit(state, id) {
  const index = state.units.findIndex((unit) => unit.id === id)
  if (index < 0) return false
  state.units.splice(index, 1)
  return true
}

export function saveDictation(state, input) {
  const row = normalizeDictation({ ...input, id: newId('dt'), at: new Date().toISOString() })
  if (!row) throw new Error('默写记录无效')
  state.dictations.push(row)
  state.dictations = state.dictations.slice(-200)
  return row
}

/* -------------------------------------------------------------------------- */
/* 小助手                                                                      */
/* -------------------------------------------------------------------------- */

export function addAssistantMessage(state, role, text) {
  const body = asString(text).trim()
  if (!body) throw new Error('小助手消息是空的')
  if (!state.assistant) state.assistant = { messages: [] }
  const message = {
    id: newId('am'),
    role: role === 'assistant' ? 'assistant' : 'user',
    text: body.slice(0, 12000),
    createdAt: new Date().toISOString(),
  }
  state.assistant.messages.push(message)
  state.assistant.messages = state.assistant.messages.slice(-100)
  return message
}

export function clearAssistant(state) {
  state.assistant = { messages: [] }
}
