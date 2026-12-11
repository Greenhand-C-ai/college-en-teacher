/**
 * 纯函数自测：存储、取字（txt/docx/pdf）、状态操作。
 * 不接触 profile、不装插件、不访问网络。
 *
 *   node scripts/selftest.mjs
 */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyTypoCorrections } from '../index.js'
import { contentStreamToText, docxToText, extractText, pdfToText, readZipEntries } from '../lib/extract.js'
import { extractJson } from '../lib/grade.js'
import { filterSpellingVariantErrors, isKnownVariant, isVariantPair } from '../lib/spelling.js'
import { findTypoCandidates } from '../lib/typo.js'
import {
  accumulateArticle,
  accumulateEssay,
  addAssistantMessage,
  addEssayUnit,
  addEssayVersion,
  addUnit,
  attachReport,
  clearAssistant,
  normalizeReport,
  normalizeState,
  removeArticle,
  removeEssay,
  removeUnit,
  saveArticle,
  saveDictation,
  saveEssay,
  severityCounts,
} from '../lib/state.js'
import { Store } from '../lib/store.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const checks = []

function check(name, run) {
  try {
    run()
    checks.push({ name, ok: true })
  } catch (err) {
    checks.push({ name, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}

async function checkAsync(name, run) {
  try {
    await run()
    checks.push({ name, ok: true })
  } catch (err) {
    checks.push({ name, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}

/* --------------------------- 内存里的测试用文件 --------------------------- */

/** 造一个只存储（不压缩）的 zip，用来当 docx 样本。 */
function buildZip(entries) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const [name, content] of entries) {
    const nameBuffer = Buffer.from(name, 'utf8')
    const body = Buffer.from(content, 'utf8')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(body.length, 22)
    local.writeUInt16LE(nameBuffer.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt32LE(body.length, 20)
    central.writeUInt32LE(body.length, 24)
    central.writeUInt16LE(nameBuffer.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, nameBuffer, body)
    centrals.push(central, nameBuffer)
    offset += 30 + nameBuffer.length + body.length
  }
  const directory = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(directory.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, eocd])
}

const DOCX_XML = `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:r><w:t>Reading slowly is a habit worth building.</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">It </w:t></w:r><w:r><w:t>changes how you think.</w:t></w:r></w:p>
<w:p><w:r><w:tab/><w:t>Indented line</w:t></w:r></w:p>
<w:p><w:r><w:t>Tom &amp; Jerry &lt;3</w:t></w:r></w:p>
</w:body></w:document>`

const PDF = `%PDF-1.4
1 0 obj
<< /Type /Page /Contents 2 0 R >>
endobj
2 0 obj
<< /Length 120 >>
stream
BT
/F1 12 Tf
72 720 Td
(Reading slowly is a habit.) Tj
0 -18 Td
[(It) -320 (changes) -320 (how) -320 (you) -320 (think.)] TJ
ET
endstream
endobj
trailer
<< /Root 1 0 R >>
%%EOF
`

/* -------------------------------- 取字 -------------------------------- */

check('zip 读取：只存储的 docx', () => {
  const zip = buildZip([['word/document.xml', DOCX_XML]])
  const entries = readZipEntries(zip)
  assert.equal(entries.length, 1)
  assert.ok(entries[0].data.toString('utf8').includes('Reading slowly'))
})

check('docx 取字：段落 / 制表位 / 实体', () => {
  const text = docxToText(buildZip([['word/document.xml', DOCX_XML]]))
  assert.match(text, /Reading slowly is a habit worth building\.\n/)
  assert.match(text, /It changes how you think\./)
  assert.match(text, /\tIndented line/)
  assert.match(text, /Tom & Jerry <3/)
})

check('PDF 内容流：Tj 与 TJ 的空格', () => {
  const text = contentStreamToText('BT /F1 12 Tf 72 720 Td (Reading slowly is a habit.) Tj ET')
  assert.match(text, /Reading slowly is a habit\./)
  const tj = contentStreamToText('BT [(It) -320 (changes) -320 (how)] TJ ET')
  assert.equal(tj.trim(), 'It changes how')
  // 小负数是字距微调，不能变成空格
  const kern = contentStreamToText('BT [(Read) -20 (ing)] TJ ET')
  assert.equal(kern.trim(), 'Reading')
})

check('PDF 整体取字', () => {
  const text = pdfToText(Buffer.from(PDF, 'latin1'))
  assert.match(text, /Reading slowly is a habit\./)
  assert.match(text, /It changes how you think\./)
})

check('txt 取字：UTF-8 与 BOM', () => {
  const plain = extractText('note.txt', Buffer.from('# Title\n\nBody text', 'utf8'))
  assert.equal(plain.text, '# Title\n\nBody text')
  const bom = extractText('note.txt', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('中文内容', 'utf8')]))
  assert.equal(bom.text, '中文内容')
})

check('不支持的类型会报错', () => {
  assert.throws(() => extractText('a.doc', Buffer.from('x')), /只支持 docx、txt、pdf/)
})

check('扫描版 PDF 会明确报错而不是返回空', () => {
  assert.throws(() => extractText('scan.pdf', Buffer.from('%PDF-1.4\nnothing here\n%%EOF')), /取不到文字/)
})

/* ------------------------------ 状态操作 ------------------------------ */

const sampleArticle = () => ({
  title: 'The Art of Slow Reading',
  source: 'The Economist',
  date: '2026-03-01',
  note: '精读目标：段落结构',
  text: 'Reading slowly is a habit worth building. It changes how you think.',
  marks: [
    { type: 'highlight', start: 20, end: 30, color: 9 },
    { type: 'bold', start: 40, end: 10 },
    { type: 'box', start: 5, end: 5 },
  ],
  notes: [
    { text: '这句是主旨句', quote: 'Reading slowly', start: 0, end: 14 },
    { text: '   ', quote: '', start: 0, end: 0 },
  ],
  phrases: [
    { text: 'a habit worth building', meaning: '值得养成的习惯', kind: 'expression' },
    { text: '   ', meaning: '空的会被丢掉' },
  ],
})

check('normalizeState：空数据也有完整结构', () => {
  const state = normalizeState(undefined)
  assert.deepEqual(state.articles, [])
  assert.deepEqual(state.essays, [])
  assert.deepEqual(state.units, [])
  assert.deepEqual(state.dictations, [])
})

check('精读：保存会收紧坐标并丢掉空笔记/空词组', () => {
  const state = normalizeState(undefined)
  const article = saveArticle(state, sampleArticle())
  assert.equal(state.articles.length, 1)
  // color 9 被夹到 3
  assert.equal(article.marks.find((mark) => mark.type === 'highlight').color, 3)
  // 起止颠倒的标记被摆正
  const bold = article.marks.find((mark) => mark.type === 'bold')
  assert.equal(bold.start, 10)
  assert.equal(bold.end, 40)
  // 零长度的边框被丢掉
  assert.equal(article.marks.filter((mark) => mark.type === 'box').length, 0)
  // 空笔记、空词组被丢掉
  assert.equal(article.notes.length, 1)
  assert.equal(article.phrases.length, 1)
})

check('精读：收入积累带文章名/来源/日期标签，且不会重复', () => {
  const state = normalizeState(undefined)
  const article = saveArticle(state, sampleArticle())
  const first = accumulateArticle(state, article.id)
  assert.equal(first.added, 1)
  assert.equal(state.units.length, 1)
  const unit = state.units[0]
  assert.equal(unit.sourceKind, 'reading')
  assert.equal(unit.sourceId, article.id)
  assert.equal(unit.sourceName, 'The Art of Slow Reading')
  assert.equal(unit.sourceDetail, 'The Economist')
  assert.equal(unit.date, '2026-03-01')
  assert.equal(unit.kind, 'expression')
  const second = accumulateArticle(state, article.id)
  assert.equal(second.added, 0)
  assert.equal(state.units.length, 1)
})

check('精读：没有词组时不许收入积累', () => {
  const state = normalizeState(undefined)
  const article = saveArticle(state, { ...sampleArticle(), phrases: [] })
  assert.throws(() => accumulateArticle(state, article.id), /还没有整理词组/)
})

check('精读：删除文章会一起收走它带进积累的条目', () => {
  const state = normalizeState(undefined)
  const article = saveArticle(state, sampleArticle())
  accumulateArticle(state, article.id)
  addUnit(state, { kind: 'phrase', text: 'take on', meaning: '承担', sourceKind: 'reading', sourceId: 'other' })
  removeArticle(state, article.id)
  assert.equal(state.articles.length, 0)
  assert.equal(state.units.length, 1)
  assert.equal(state.units[0].text, 'take on')
})

check('作文：新建 → 加版本 → 挂报告', () => {
  const state = normalizeState(undefined)
  const essay = saveEssay(state, { exam: 'cet6', prompt: 'Write about reading.', text: 'Reading is good.' })
  assert.equal(essay.versions.length, 1)
  assert.equal(essay.exam, 'cet6')
  const version = addEssayVersion(state, essay.id, 'Reading is really good.')
  assert.equal(essay.versions.length, 2)
  assert.equal(version.text, 'Reading is really good.')
  const report = attachReport(state, essay.id, {
    versionId: version.id,
    model: 'test-model',
    score: { value: 12.5, max: 15, band: '第四档' },
    dimensions: [{ key: 'content', label: '内容', score: 5, max: 7, comment: '清楚' }],
    errors: [
      { severity: 'major', original: 'is good', correction: 'works well', reason: '用词太泛' },
      { severity: 'moderate', original: 'really', correction: 'especially', reason: '语气' },
      { severity: 'minor', original: 'Reading', correction: 'reading', reason: '大小写' },
      { severity: 'nonsense', original: 'x', correction: 'y' },
    ],
    summary: '整体可读',
    phrases: [{ text: 'a habit worth building', meaning: '值得养成的习惯', kind: 'phrase' }],
  })
  assert.equal(report.score.value, 12.5)
  assert.equal(report.score.max, 15)
  // 不认识的严重程度降级成轻微
  assert.deepEqual(severityCounts(report), { major: 1, moderate: 1, minor: 2 })
  assert.equal(essay.reports.length, 1)
})

check('作文：报告分数会被夹在满分内', () => {
  const report = normalizeReport({ score: { value: 99, max: 15 }, errors: [] })
  assert.equal(report.score.value, 15)
})

check('作文：字数与格式说明会被保留', () => {
  const report = normalizeReport({ score: { value: 12, max: 15 }, wordCount: 163.4, wordNote: '字数达标' })
  assert.equal(report.wordCount, 163)
  assert.equal(report.wordNote, '字数达标')
  assert.equal(normalizeReport({}).wordCount, null)
})

check('作文：收入积累生成归档条目 + 好词好句，且不重复', () => {
  const state = normalizeState(undefined)
  const essay = saveEssay(state, { exam: 'kaoyan', title: 'Reading essay', prompt: 'Task', text: 'Reading is good.' })
  const report = attachReport(state, essay.id, {
    versionId: essay.versions[0].id,
    score: { value: 14, max: 20 },
    errors: [{ severity: 'minor', original: 'good', correction: 'valuable', reason: '更准确' }],
    phrases: [{ text: 'pay off', meaning: '有回报', kind: 'phrase' }],
  })
  const first = accumulateEssay(state, essay.id, report.id)
  assert.equal(first.added, 2)
  assert.equal(state.units.filter((unit) => unit.kind === 'essay').length, 1)
  assert.equal(state.units.find((unit) => unit.kind === 'essay').score.max, 20)
  assert.equal(state.units.find((unit) => unit.kind === 'phrase').sourceDetail, '考研')
  const second = accumulateEssay(state, essay.id, report.id)
  assert.equal(second.added, 0)
})

check('作文：删除会收走它的积累条目', () => {
  const state = normalizeState(undefined)
  const essay = saveEssay(state, { exam: 'cet4', prompt: 'p', text: 't' })
  const report = attachReport(state, essay.id, { versionId: essay.versions[0].id, score: { value: 9, max: 15 }, phrases: [{ text: 'a b', kind: 'phrase' }] })
  accumulateEssay(state, essay.id, report.id)
  removeEssay(state, essay.id)
  assert.equal(state.units.length, 0)
})

check('翻译：保存方向/原文，逐句分折算总分并进入积累', () => {
  const state = normalizeState(undefined)
  const essay = saveEssay(state, {
    kind: 'translation',
    exam: 'cet6',
    direction: 'zh-en',
    title: '节日翻译',
    sourceText: '春节是家人团聚的节日。',
    text: 'The Spring Festival is a time for family reunion.',
  })
  assert.equal(essay.kind, 'translation')
  assert.equal(essay.direction, 'zh-en')
  assert.equal(essay.sourceText, '春节是家人团聚的节日。')
  const report = attachReport(state, essay.id, {
    kind: 'translation',
    versionId: essay.versions[0].id,
    score: { value: 99, max: 15 },
    sentences: [
      { source: '春节是家人团聚的节日。', translation: 'The Spring Festival is a time for family reunion.', score: 1.5, max: 2, points: ['节日', '团聚'] },
      { source: '家人无论多远都会回家。', translation: 'Family members go home.', score: 2, max: 2, points: ['无论多远', '回家'] },
    ],
    phrases: [{ text: 'a time for family reunion', meaning: '家人团聚的时刻', kind: 'expression' }],
  })
  assert.equal(report.kind, 'translation')
  assert.equal(report.score.value, 13)
  assert.equal(report.sentences.length, 2)
  const first = accumulateEssay(state, essay.id, report.id)
  assert.equal(first.added, 2)
  assert.equal(state.units.find((unit) => unit.kind === 'essay').sourceDetail, '六级翻译')
  assert.equal(state.units.find((unit) => unit.kind === 'expression').sourceName, '节日翻译')
})

check('批改 JSON：容忍前后说明、内部引号、漏逗号和末尾逗号', () => {
  const text = '{"score":12,"strengths":["A" "B"],"errors":[{"original":"He said "hello" to me."}],}\n\n以上是批改结果。'
  const parsed = extractJson(text)
  assert.equal(parsed.score, 12)
  assert.deepEqual(parsed.strengths, ['A', 'B'])
  assert.equal(parsed.errors[0].original, 'He said "hello" to me.')
  const fenced = extractJson('```json\n{"score": 8, "errors": []}\n```')
  assert.equal(fenced.score, 8)
})

check('美英拼写：practice/practise 不算错，也不进手滑预检', () => {
  assert.equal(isKnownVariant('practise'), true)
  assert.equal(isVariantPair('practice', 'practise'), true)
  assert.equal(isVariantPair('practices', 'practises'), true)
  assert.equal(isVariantPair('color', 'colour'), true)
  assert.equal(isVariantPair('practice', 'practices'), false)
  assert.equal(findTypoCandidates('I practise every day.').length, 0)
  const report = normalizeReport({
    score: { value: 10, max: 15 },
    errors: [
      { severity: 'minor', original: 'practice', correction: 'practise', reason: '拼写' },
      { severity: 'minor', original: 'color', correction: 'colour', reason: '拼写' },
      { severity: 'major', original: 'is', correction: 'are', reason: '主谓一致' },
      { severity: 'minor', original: 'practice', correction: 'practices', reason: '单复数' },
    ],
  })
  const filtered = filterSpellingVariantErrors(report)
  assert.equal(filtered.errors.length, 2)
  assert.equal(filtered.errors.some((item) => item.original === 'is'), true)
  assert.equal(filtered.errors.some((item) => item.original === 'practice' && item.correction === 'practices'), true)
})

check('手滑拼写：只生成候选，确认后按范围修正', () => {
  const candidates = findTypoCandidates('It us important. Contact us. I have teh book.')
  const us = candidates.filter((item) => item.original === 'us')
  assert.equal(us.length, 2)
  assert.equal(us[0].suggestions.includes('is'), true)
  assert.equal(candidates.some((item) => item.original === 'teh' && item.suggestions.includes('the')), true)
  assert.equal(findTypoCandidates('He are happy.').length, 0)
  const fixed = applyTypoCorrections('It us important. Contact us.', [
    { original: 'us', correction: 'is', start: 3, end: 5 },
  ])
  assert.equal(fixed.text, 'It is important. Contact us.')
  assert.equal(fixed.applied.length, 1)
})

check('小助手消息持久化，且积累可按当前版本词组覆盖', () => {
  const state = normalizeState(undefined)
  addAssistantMessage(state, 'user', '这句话怎么拆？')
  addAssistantMessage(state, 'assistant', '先找主句。')
  assert.equal(state.assistant.messages.length, 2)
  assert.equal(state.assistant.messages[1].role, 'assistant')
  const essay = saveEssay(state, { exam: 'cet6', prompt: 'Task', text: 'Reading is good.' })
  const report = attachReport(state, essay.id, {
    versionId: essay.versions[0].id,
    score: { value: 10, max: 15 },
    phrases: [{ text: 'old phrase', meaning: '旧词组' }],
  })
  accumulateEssay(state, essay.id, report.id, [
    { text: 'a habit worth building', meaning: '值得养成的习惯', kind: 'expression' },
  ])
  assert.equal(state.units.some((unit) => unit.text === 'old phrase'), false)
  assert.equal(state.units.some((unit) => unit.text === 'a habit worth building'), true)
  const picked = addEssayUnit(state, essay.id, report.id, {
    text: 'a quiet place to think',
    meaning: '一个可以安静思考的地方',
    kind: 'phrase',
  })
  assert.equal(picked.added, 1)
  assert.equal(picked.unit.sourceDetail, '六级')
  const again = addEssayUnit(state, essay.id, report.id, { text: 'a quiet place to think' })
  assert.equal(again.added, 0)
  clearAssistant(state)
  assert.equal(state.assistant.messages.length, 0)
})

check('积累单位：增删与默写记录', () => {
  const state = normalizeState(undefined)
  const unit = addUnit(state, { kind: 'phrase', text: 'in terms of', meaning: '就……而言' })
  assert.equal(state.units.length, 1)
  const record = saveDictation(state, {
    unitIds: [unit.id],
    results: [{ unitId: unit.id, text: unit.text, answer: 'in terms of', ok: true }],
  })
  assert.equal(record.correct, 1)
  assert.equal(record.total, 1)
  assert.equal(removeUnit(state, unit.id), true)
  assert.equal(state.units.length, 0)
})

/* -------------------------------- 存储 -------------------------------- */

const directory = await mkdtemp(join(tmpdir(), 'ew-selftest-'))
await checkAsync('存储：写入后新实例能读回，坏文件会备份', async () => {
  const root = join(directory, 'store')
  const store = new Store(root)
  const article = await store.mutate((state) => saveArticle(state, sampleArticle()))
  const reopened = new Store(root)
  const state = await reopened.read()
  assert.equal(state.articles.length, 1)
  assert.equal(state.articles[0].id, article.id)
  await writeFile(join(root, 'state.json'), '{ broken json', 'utf8')
  const recovered = new Store(root)
  const empty = await recovered.read()
  assert.equal(empty.articles.length, 0)
  const saved = await recovered.mutate((next) => saveArticle(next, { ...sampleArticle(), title: 'After recovery' }))
  assert.equal(saved.title, 'After recovery')
  const raw = JSON.parse(await readFile(join(root, 'state.json'), 'utf8'))
  assert.equal(raw.articles.length, 1)
})
await rm(directory, { recursive: true, force: true })

/* -------------------------------- 汇总 -------------------------------- */

let failed = 0
for (const result of checks) {
  if (result.ok) {
    console.log(`  ✓ ${result.name}`)
  } else {
    failed += 1
    console.error(`  ✗ ${result.name}\n    ${result.error}`)
  }
}

const packageJson = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'))
console.log(`\n${failed === 0 ? '✓' : '✗'} 自测 ${checks.length - failed}/${checks.length} 通过（${packageJson.name}@${packageJson.version}）`)
if (failed > 0) process.exit(1)
