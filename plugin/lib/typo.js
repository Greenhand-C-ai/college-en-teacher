/**
 * 手滑拼写预检。
 *
 * 只找“按键误触/手滑”这一类离谱拼写（is → us、the → teh、their → thier），
 * 不碰语法、时态、单复数、冠词、搭配、用词和标点。
 * 先用本地规则缩小候选，再让模型结合上下文确认，避免“contact us”被误报。
 */
import { callModel, extractJson } from './grade.js'
import { isKnownVariant } from './spelling.js'

const COMMON_WORDS = new Set(
  `a about above after again against all almost along already also although always am among an and another any are around as at away be because become been before being below between both but by can cannot could did do does doing down during each either else enough even ever every few first for from further get got had has have having he her here hers herself him himself his how however i if in into is it its itself just last least less let like made make many may me might more most much must my myself near need never new next no nor not now of off often on once one only or other our ours ourselves out over own perhaps quite rather really same she should since so some sometimes still such than that the their theirs them themselves then there these they thing this those though through thus to too toward under until up upon us very was we well were what when where whether which while who whom why will with within without would you your yours yourself yourselves`
    .split(/\s+/u)
    .filter(Boolean),
)

const QWERTY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

function keyPositions() {
  const positions = new Map()
  QWERTY_ROWS.forEach((row, rowIndex) => {
    Array.from(row).forEach((key, column) => positions.set(key, { row: rowIndex, column }))
  })
  return positions
}

const KEY_POSITIONS = keyPositions()

/** 两个键是否相邻：同一行左右一格，或上下行斜一格。 */
function nearbyKey(left, right) {
  const a = KEY_POSITIONS.get(left)
  const b = KEY_POSITIONS.get(right)
  if (!a || !b) return false
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.column - b.column) <= 1 && a.row !== b.row || (a.row === b.row && Math.abs(a.column - b.column) === 1)
}

function contextOf(text, start, end) {
  return `${text.slice(Math.max(0, start - 60), start)}【${text.slice(start, end)}】${text.slice(end, Math.min(text.length, end + 60))}`
}

function substitutionSuggestions(word) {
  const suggestions = []
  for (let index = 0; index < word.length; index += 1) {
    const original = word[index]
    for (const key of KEY_POSITIONS.keys()) {
      if (key === original || !nearbyKey(original, key)) continue
      const candidate = `${word.slice(0, index)}${key}${word.slice(index + 1)}`
      if (COMMON_WORDS.has(candidate)) suggestions.push(candidate)
    }
  }
  return suggestions
}

function transpositionSuggestions(word) {
  const suggestions = []
  for (let index = 0; index < word.length - 1; index += 1) {
    if (word[index] === word[index + 1]) continue
    const candidate = `${word.slice(0, index)}${word[index + 1]}${word[index]}${word.slice(index + 2)}`
    if (COMMON_WORDS.has(candidate)) suggestions.push(candidate)
  }
  return suggestions
}

/**
 * 本地候选：只给出“可能是哪个常见词”，是否真的手滑交给模型按上下文判断。
 * 常见词之间的普通替换不报，避免把 form / from 这种正常选词当成拼写错误；
 * 例外是 us / is 这种两三个字母的虚词手滑。
 */
export function findTypoCandidates(text) {
  const source = String(text ?? '')
  const candidates = []
  const seen = new Set()
  const wordPattern = /[A-Za-z]+(?:'[A-Za-z]+)?/gu
  for (const match of source.matchAll(wordPattern)) {
    const word = match[0]
    const start = match.index ?? 0
    const end = start + word.length
    if (word.length < 2 || word.length > 15) continue
    if (word !== word.toLowerCase()) continue
    if (isKnownVariant(word)) continue
    if (seen.has(`${start}:${word}`)) continue
    seen.add(`${start}:${word}`)
    const commonToken = COMMON_WORDS.has(word)
    let suggestions = substitutionSuggestions(word)
    if (!commonToken) suggestions = suggestions.concat(transpositionSuggestions(word))
    if (!commonToken && suggestions.length === 0) suggestions = transpositionSuggestions(word)
    suggestions = Array.from(new Set(suggestions)).slice(0, 3)
    if (!suggestions.length) continue
    candidates.push({
      original: word,
      start,
      end,
      suggestions,
      context: contextOf(source, start, end),
    })
    if (candidates.length >= 24) break
  }
  return candidates
}

const SYSTEM = `你是英语作文的“手滑拼写”预检器。只报告按键误触造成的拼写错误，不报告语法、时态、单复数、冠词、介词、搭配、词性、语序、用词、标点和大小写。
判断标准：
- 只有当你非常确定这是手滑打错时才报告。
- 候选词在句子里说得通，就不要报告。例如 contact us 里的 us 是正确的。
- 典型例子：It us important → is；teh → the；thier → their；recieve → receive。
- 语法错误一律不报告，即使它明显不对。
- 不要报告美式/英式拼写差异：practice / practise、color / colour、organize / organise、center / centre 等都属于可接受写法。
只输出 JSON：{"typos":[{"original":"us","correction":"is","start":数字,"reason":"中文一句话"}]}
start 必须使用候选列表里的 start。没有确定的手滑就返回 {"typos":[]}。`

/**
 * 用模型确认本地候选里哪些真的是手滑。
 * @returns {Promise<Array<{original:string, correction:string, start:number, end:number, context:string, reason:string}>>}
 */
export async function detectTypos(ctx, { text, candidates, signal }) {
  if (!candidates.length) return []
  const user = `原文：
${String(text ?? '').slice(0, 14_000)}

候选手滑词：
${JSON.stringify(candidates.map(({ original, start, end, suggestions, context }) => ({
    original,
    start,
    end,
    suggestions,
    context,
  })), null, 2)}`
  const result = await callModel(ctx, { system: SYSTEM, user, maxTokens: 900, signal })
  const parsed = extractJson(result.text)
  const rows = Array.isArray(parsed?.typos) ? parsed.typos : []
  const findings = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const original = String(row.original ?? '').trim()
    const correction = String(row.correction ?? '').trim()
    if (!original || !correction) continue
    const start = Number(row.start)
    const candidate = candidates.find(
      (item) => item.original === original && (!Number.isFinite(start) || item.start === start),
    ) ?? candidates.find((item) => item.original === original)
    if (!candidate || !candidate.suggestions.includes(correction)) continue
    if (findings.some((item) => item.start === candidate.start)) continue
    findings.push({
      original: candidate.original,
      correction,
      start: candidate.start,
      end: candidate.end,
      context: candidate.context,
      reason: String(row.reason ?? '').slice(0, 500),
    })
    if (findings.length >= 8) break
  }
  return findings
}
