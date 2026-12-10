/**
 * 渲染冒烟测试：不装插件、不开浏览器，用最小 React 替身把每个界面组件跑一遍渲染。
 * 目的只有一个——确认这些组件在真实数据形状下不会抛错（抛错会让整个槽位变空白）。
 *
 *   node scripts/smoke.mjs
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = await readFile(join(ROOT, 'client.js'), 'utf8')

/* --------------------------- 最小 React 替身 --------------------------- */

let currentInstance = null
const hookStore = new Map()
/** 指定某个组件这一次渲染时 useState 的初值，用来覆盖界面里的各种模式。 */
let pendingOverrides = {}

function createElement(type, props, ...children) {
  const next = { ...(props ?? {}) }
  if (children.length === 1) next.children = children[0]
  else if (children.length > 1) next.children = children
  return { type, props: next }
}

function useState(initial) {
  const instance = currentInstance
  if (!instance) throw new Error('useState 必须在组件里调用')
  const index = instance.index
  instance.index += 1
  if (!Array.from(instance.hooks.keys()).includes(index)) {
    const override = instance.overrides[index]
    instance.hooks.set(index, override === undefined ? (typeof initial === 'function' ? initial() : initial) : override)
  }
  return [instance.hooks.get(index), () => undefined]
}

function useMemo(factory) {
  return factory()
}

function useCallback(fn) {
  return fn
}

function useRef(initial) {
  const instance = currentInstance
  const index = instance.index
  instance.index += 1
  if (!instance.hooks.has(index)) instance.hooks.set(index, { current: initial })
  return instance.hooks.get(index)
}

function useEffect() {
  // 副作用在冒烟测试里不执行：只验证渲染路径
}

const fakeReact = { createElement, useState, useMemo, useCallback, useRef, useEffect }

/* ------------------------------ 渲染实现 ------------------------------ */

const rendered = { components: 0, errors: [] }

function render(node, path) {
  if (node === null || node === undefined || typeof node === 'boolean') return
  if (typeof node === 'string' || typeof node === 'number') return
  if (Array.isArray(node)) {
    node.forEach((child, index) => render(child, `${path}.${index}`))
    return
  }
  if (typeof node !== 'object' || typeof node.type === 'undefined') return
  const { type, props } = node
  if (typeof type === 'function') {
    const label = type.name || 'anonymous'
    const key = `${path}:${label}`
    if (!hookStore.has(key)) hookStore.set(key, new Map())
    const previous = currentInstance
    currentInstance = { hooks: hookStore.get(key), index: 0, label, overrides: pendingOverrides[label] ?? {} }
    let output
    try {
      output = type(props ?? {})
      rendered.components += 1
    } catch (err) {
      rendered.errors.push(`${path} → ${label}: ${err instanceof Error ? err.message : String(err)}`)
      output = null
    } finally {
      currentInstance = previous
    }
    render(output, path)
    return
  }
  render(props?.children, path)
}

/* ------------------------- 载入 client.js 并取组件 ------------------------- */

let captured = null
const fakeWindow = {
  __ModuleLoader__: {
    load(definition) {
      captured = definition
    },
  },
}

// eslint-disable-next-line no-new-func
const run = new Function('window', 'console', `${source}\n`)
run(fakeWindow, { log() {}, error() {}, warn() {} })

assert.ok(captured, 'client.js 没有调用 window.__ModuleLoader__.load')
assert.equal(
  captured.id,
  '@dsh-local/view-e93d77d5-ce15-431c-ab0a-2ee629090452',
  'factory id 必须等于包名',
)

const requireStub = (name) => {
  if (name === 'react') return fakeReact
  throw new Error(`unexpected require: ${name}`)
}

const app = captured.factory(requireStub)
assert.ok(app && typeof app.apply === 'function', 'factory 必须返回带 apply 的插件对象')

/* --------------------------- 模拟 Client 上下文 --------------------------- */

const registrations = []
const target = { value: undefined }
const fakeCtx = {
  effect(fn) {
    const disposer = fn()
    return typeof disposer === 'function' ? disposer : () => undefined
  },
  on() {
    return () => undefined
  },
  get(name) {
    if (name === 'layout') {
      return {
        selectPanel(panel) {
          target.value = panel
        },
        panelInfo: { getSnapshot: () => ({ activePanelId: 'english-workbench' }) },
      }
    }
    return undefined
  },
  locale: {
    register() {
      return () => undefined
    },
    bind() {
      return (key) => key
    },
  },
  slots: {
    inject(key, callback) {
      assert.equal(typeof callback, 'function', 'slots.inject 需要回调')
      const dispose = callback()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
    register(options, component) {
      registrations.push({ options, component })
      return () => undefined
    },
  },
}

app.apply(fakeCtx)

assert.deepEqual(app.inject, ['slots', 'locale'], 'inject 只声明 slots 与 locale')
const main = registrations.find((row) => row.options.name === 'main')
const sidebar = registrations.find((row) => row.options.name === 'sidebar.panellist')
assert.ok(main, '没有注册 main 面板')
assert.equal(main.options.key, 'english-workbench')
assert.ok(sidebar, '没有注册 sidebar.panellist 入口')
assert.equal(sidebar.options.id, 'english-workbench')
assert.equal(typeof sidebar.options.label, 'function')
assert.equal(typeof sidebar.options.label(), 'string')

/* ------------------------------ 样本数据 ------------------------------ */

const article = {
  id: 'ar_1',
  title: 'The Art of Slow Reading',
  source: 'The Economist',
  date: '2026-03-01',
  note: '精读目标：段落结构',
  text: 'Reading slowly is a habit worth building.\nIt changes how you think.',
  marks: [
    { id: 'm1', type: 'highlight', start: 0, end: 14, color: 1 },
    { id: 'm2', type: 'bold', start: 8, end: 22 },
    { id: 'm3', type: 'underline', start: 15, end: 28 },
    { id: 'm4', type: 'box', start: 20, end: 36 },
  ],
  notes: [
    { id: 'n1', text: '主旨句', quote: 'Reading slowly', start: 0, end: 14, createdAt: '2026-03-02T08:00:00.000Z' },
  ],
  phrases: [
    { id: 'p1', text: 'worth building', meaning: '值得养成', kind: 'expression' },
    { id: 'p2', text: 'slow reading', meaning: '慢读', kind: 'phrase' },
  ],
  accumulatedAt: null,
  createdAt: '2026-03-01T08:00:00.000Z',
  updatedAt: '2026-03-02T08:00:00.000Z',
}

const emptyArticle = { ...article, id: 'ar_2', marks: [], notes: [], phrases: [], note: '' }

const report = {
  id: 'rp_1',
  versionId: 'vr_1',
  createdAt: '2026-03-03T08:00:00.000Z',
  model: 'deepseek-chat',
  coach: 'english-coach',
  score: { value: 12.5, max: 15, band: '第四档', bandLabel: '结构完整，语言基本准确' },
  dimensions: [
    { key: 'content', label: '内容', score: 5, max: 7, comment: '切题' },
    { key: 'structure', label: '结构', score: 4, max: 5, comment: '层次清楚' },
    { key: 'language', label: '语言', score: 3.5, max: 3, comment: '有少量错误' },
  ],
  errors: [
    { severity: 'major', category: '语法', original: 'Reading are good', correction: 'Reading is good', reason: '主谓一致' },
    { severity: 'moderate', category: '用词', original: 'very big', correction: 'significant', reason: '用词更准确' },
    { severity: 'minor', category: '格式', original: 'i think', correction: 'I think', reason: '大小写' },
  ],
  summary: '整体可读，注意主谓一致。',
  strengths: ['观点清楚'],
  wordCount: 138,
  wordNote: '字数达标（要求 150 词左右）；书信缺落款，扣 1 分。',
  nextFocus: '先练主谓一致。',
  improved: 'Reading is good.',
  phrases: [{ id: 'p3', text: 'pay off', meaning: '有回报', kind: 'phrase' }],
}

const essay = {
  id: 'es_1',
  exam: 'cet6',
  title: 'Reading essay',
  prompt: 'Write about the value of reading.',
  versions: [
    { id: 'vr_1', text: 'Reading are good. I think it pay off.', createdAt: '2026-03-03T08:00:00.000Z', label: '' },
    { id: 'vr_2', text: 'Reading is good. It pays off.', createdAt: '2026-03-04T08:00:00.000Z', label: '' },
  ],
  reports: [report],
  accumulatedAt: null,
  createdAt: '2026-03-03T08:00:00.000Z',
  updatedAt: '2026-03-04T08:00:00.000Z',
}

const bareEssay = {
  ...essay,
  id: 'es_2',
  reports: [],
  versions: [essay.versions[0]],
  title: '',
}

const units = [
  {
    id: 'un_1',
    kind: 'phrase',
    text: 'worth building',
    meaning: '值得养成',
    example: '',
    sourceKind: 'reading',
    sourceId: 'ar_1',
    sourceName: article.title,
    sourceDetail: article.source,
    date: '2026-03-01',
    essayId: '',
    reportId: '',
    score: null,
    createdAt: '2026-03-02T08:00:00.000Z',
  },
  {
    id: 'un_2',
    kind: 'essay',
    text: 'Reading essay',
    meaning: '六级 · 12.5/15',
    example: '',
    sourceKind: 'essay',
    sourceId: 'es_1',
    sourceName: 'Reading essay',
    sourceDetail: '六级',
    date: '2026-03-03',
    essayId: 'es_1',
    reportId: 'rp_1',
    score: { value: 12.5, max: 15 },
    createdAt: '2026-03-03T08:00:00.000Z',
  },
]

const data = {
  state: {
    version: 1,
    articles: [article, emptyArticle],
    essays: [essay, bareEssay],
    units,
    dictations: [{ id: 'dt_1', at: '2026-03-05T08:00:00.000Z', unitIds: ['un_1'], results: [], correct: 1, total: 1 }],
  },
  model: { provider: 'deepseek', model: 'deepseek-chat', label: 'deepseek-chat' },
  coach: { available: true, name: 'english-coach' },
  exams: {
    kaoyan: { key: 'kaoyan', max: 20, label: '考研' },
    cet4: { key: 'cet4', max: 15, label: '四级' },
    cet6: { key: 'cet6', max: 15, label: '六级' },
  },
  severities: ['major', 'moderate', 'minor'],
  unitKinds: ['phrase', 'expression', 'sentence', 'essay'],
  markTypes: ['highlight', 'bold', 'underline', 'box'],
  highlightColors: 4,
  storagePath: 'C:\\Users\\tester\\.dsh\\english-workbench\\state.json',
  today: '2026-03-05',
}

const noop = () => undefined
const call = async () => ({ state: data.state, added: 1, report, essay, version: essay.versions[1] })
const upload = async () => ({ text: 'uploaded text', warning: '' })
const say = noop

const cases = [
  ['WorkbenchIcon', { size: 18, active: true }],
  ['WorkbenchIcon', { size: 22, active: false }],
  ['ReadingTab', { data, call, upload, say }],
  ['ArticleForm', { initial: null, call, upload, say, onDone: noop, onCancel: noop }],
  ['ArticleForm', { initial: article, call, upload, say, onDone: noop, onCancel: noop }],
  ['ArticleView', { article, call, say, onEdit: noop, onBack: noop }],
  ['EssayTab', { data, call, say }],
  ['EssayTab', { data, call, say, initialOpen: 'es_1' }],
  ['EssayView', { essay, data, call, say, onBack: noop }],
  ['EssayView', { essay: bareEssay, data, call, say, onBack: noop }],
  ['AccumulationTab', { data, call, say, onOpenEssay: noop }],
  ['AccumulationTab', { data: { ...data, state: { ...data.state, units: [], dictations: [] } }, call, say, onOpenEssay: noop }],
  ['DictationDialog', { units: [units[0]], call, say, onClose: noop }],
  ['ReportDialog', { report, essay, call, say, onClose: noop }],
  ['DiffView', { before: essay.versions[0].text, after: essay.versions[1].text }],
  ['DiffView', { before: 'same', after: 'same' }],
  ['SeverityStats', { report }],
  ['Button', { children: 'ok' }],
  ['Tag', { children: 'tag', tone: 'brand' }],
  ['Empty', { text: 'nothing' }],
  // 覆盖内部模式的几组：待写笔记、新建/编辑/阅读、修改与对比、默写弹窗
  ['ArticleView（待写笔记）', { article, call, say, onEdit: noop, onBack: noop }, { ArticleView: { 0: { start: 0, end: 14, quote: 'Reading slowly', text: '主旨句' } } }],
  ['ArticleView（笔记定位）', { article, call, say, onEdit: noop, onBack: noop }, { ArticleView: { 1: { start: 0, end: 14 } } }],
  ['ReadingTab（新建）', { data, call, upload, say }, { ReadingTab: { 0: 'new' } }],
  ['ReadingTab（编辑）', { data, call, upload, say }, { ReadingTab: { 0: 'edit', 1: 'ar_1' } }],
  ['ReadingTab（阅读）', { data, call, upload, say }, { ReadingTab: { 0: 'view', 1: 'ar_1' } }],
  ['EssayTab（新建）', { data, call, say }, { EssayTab: { 0: 'new' } }],
  ['EssayTab（详情）', { data, call, say }, { EssayTab: { 0: 'view', 1: 'es_1' } }],
  ['EssayView（继续修改）', { essay, data, call, say, onBack: noop }, { EssayView: { 5: 'revise', 6: 'Reading is good.' } }],
  ['EssayView（对比差异）', { essay, data, call, say, onBack: noop }, { EssayView: { 5: 'compare' } }],
  ['AccumulationTab（默写）', { data, call, say, onOpenEssay: noop }, { AccumulationTab: { 2: ['un_1'], 3: true } }],
]

let failed = 0
/* --------------------------- 纯函数属性检查 --------------------------- */

const helpers = app.__internal
const propertyChecks = [
  ['buildSegments 覆盖全文且样式正确', () => {
    const text = 'Reading slowly is a habit worth building. It changes how you think.'
    const marks = [
      { type: 'highlight', start: 0, end: 20, color: 1 },
      { type: 'bold', start: 10, end: 30 },
      { type: 'underline', start: 25, end: 36 },
      { type: 'box', start: 5, end: 8 },
    ]
    const segments = helpers.buildSegments(text, marks, { start: 12, end: 40 })
    assert.equal(segments.map((segment) => segment.text).join(''), text, '切段后必须还是原文')
    for (const segment of segments) {
      const covered = (type) => marks.some((mark) => mark.type === type && mark.start <= segment.start && mark.end >= segment.end)
      assert.equal(Boolean(segment.bold), covered('bold'), `bold 判定不对：${segment.start}-${segment.end}`)
      assert.equal(Boolean(segment.underline), covered('underline'), `underline 判定不对：${segment.start}-${segment.end}`)
      assert.equal(Boolean(segment.box), covered('box'), `box 判定不对：${segment.start}-${segment.end}`)
      const focused = segment.start >= 12 && segment.end <= 40
      assert.equal(Boolean(segment.focused), focused, '焦点区域判定不对')
    }
    const highlighted = segments.filter((segment) => segment.color >= 0)
    assert.ok(highlighted.length > 0, '应该有高亮段')
    for (const segment of highlighted) {
      assert.ok(segment.start >= 0 && segment.end <= 20, `高亮跑出 0-20：${segment.start}-${segment.end}`)
      assert.equal(segment.color, 1, '高亮颜色应取标记里的 color')
    }
    // 0-20 之间的每个字符都必须被高亮覆盖到（可能被其它标记切成多段）
    const coveredUntil20 = highlighted.filter((segment) => segment.end <= 20).reduce((sum, segment) => sum + (segment.end - segment.start), 0)
    assert.equal(coveredUntil20, 20, '0-20 应全部有高亮')
  }],
  ['buildSegments 没有标记时原样返回', () => {
    const segments = helpers.buildSegments('abc\ndef', [], null)
    assert.equal(segments.length, 1)
    assert.equal(segments[0].text, 'abc\ndef')
    assert.equal(segments[0].color, -1)
  }],
  ['wordDiff 标出新增与删除', () => {
    const segments = helpers.wordDiff('a b c', 'a x c')
    assert.equal(segments.filter((row) => row.type === 'del').map((row) => row.text).join(''), 'b')
    assert.equal(segments.filter((row) => row.type === 'add').map((row) => row.text).join(''), 'x')
    const before = segments.filter((row) => row.type !== 'add').map((row) => row.text).join('')
    const after = segments.filter((row) => row.type !== 'del').map((row) => row.text).join('')
    assert.equal(before, 'a b c')
    assert.equal(after, 'a x c')
  }],
  ['wordDiff 相同文本只有 same', () => {
    const segments = helpers.wordDiff('same text', 'same text')
    assert.equal(segments.length, 1)
    assert.equal(segments[0].type, 'same')
  }],
  ['normalizeAnswer 忽略标点大小写', () => {
    assert.equal(helpers.normalizeAnswer('  Hello, World!  '), 'hello world')
    assert.equal(helpers.normalizeAnswer("It's a habit."), "it's a habit")
    assert.notEqual(helpers.normalizeAnswer('take on'), helpers.normalizeAnswer('take off'))
  }],
]

for (const [name, run] of propertyChecks) {
  try {
    run()
    console.log(`  ✓ ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  ✗ ${name}\n      ${err instanceof Error ? err.message : String(err)}`)
  }
}

for (const [name, props, overrides] of cases) {
  const component = app.__internal?.[name.split('（')[0]]
  if (typeof component !== 'function') {
    failed += 1
    console.error(`  ✗ 找不到组件 ${name}`)
    continue
  }
  rendered.errors.length = 0
  hookStore.clear()
  pendingOverrides = overrides ?? {}
  render({ type: component, props }, name)
  pendingOverrides = {}
  if (rendered.errors.length) {
    failed += 1
    console.error(`  ✗ ${name}`)
    for (const message of rendered.errors) console.error(`      ${message}`)
  } else {
    console.log(`  ✓ ${name}`)
  }
}

// Workbench 自己会先渲染「读取中」，确认这条路径也不炸
rendered.errors.length = 0
hookStore.clear()
render({ type: app.__internal.Workbench, props: {} }, 'Workbench')
if (rendered.errors.length) {
  failed += 1
  console.error('  ✗ Workbench')
  for (const message of rendered.errors) console.error(`      ${message}`)
} else {
  console.log(`  ✓ Workbench（读取中状态，共渲染 ${rendered.components} 个组件）`)
}

console.log(`\n${failed === 0 ? '✓' : '✗'} 渲染冒烟测试：${cases.length + propertyChecks.length + 1 - failed}/${cases.length + propertyChecks.length + 1} 组通过`)
if (failed > 0) process.exit(1)
