/**
 * 构建校验：这个包不需要打包（Client 半片是可直接加载的普通 JavaScript），
 * 但每个运行时入口、清单声明、文案键都要在这里过一遍，避免装上去才发现缺文件。
 *
 *   node scripts/build.mjs
 */
import { execFileSync } from 'node:child_process'
import { readFile, stat } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const notes = []

const fail = (message) => failures.push(message)
const note = (message) => notes.push(message)

async function readText(path) {
  return await readFile(path, 'utf8')
}

async function sizeOf(path) {
  try {
    const info = await stat(path)
    return info.isFile() ? info.size : -1
  } catch {
    return -1
  }
}

/* ------------------------------- package.json ------------------------------ */

const manifest = JSON.parse(await readText(join(ROOT, 'package.json')))

if (!manifest.name || !manifest.name.startsWith('@dsh-local/view-')) fail('package.json: name 不是保留的包名')
if (manifest.name !== '@dsh-local/view-e93d77d5-ce15-431c-ab0a-2ee629090452') {
  fail(`package.json: name 必须是保留名，实际是 ${manifest.name}`)
}
if (!manifest.version) fail('package.json: 缺少 version')
if (manifest.dsh?.bundle?.patch !== './cordis.patch.yml') fail('package.json: dsh.bundle.patch 必须是 ./cordis.patch.yml')
if (manifest.dsh?.client?.platform !== 'web') fail('package.json: dsh.client.platform 必须是 web')
if (manifest.dsh?.client?.immediately !== true) fail('package.json: dsh.client.immediately 必须是 true')
if (manifest.type !== 'module') fail('package.json: type 必须是 module')

const requiredExports = ['.', './client', './locale/*.json', './icon']
for (const key of requiredExports) {
  if (!manifest.exports?.[key]) fail(`package.json: exports 缺少 ${key}`)
}

const runtimeFiles = ['index.js', 'client.js', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'docs/DETAIL.md', 'docs/preview.svg']
for (const path of runtimeFiles) {
  if ((await sizeOf(join(ROOT, path))) < 0) fail(`缺少运行时文件：${path}`)
  if (!(manifest.files ?? []).some((entry) => path === entry || path.startsWith(`${entry}/`))) {
    fail(`package.json files 没有覆盖 ${path}`)
  }
}

/* -------------------------------- 补丁文件 --------------------------------- */

const patch = await readText(join(ROOT, 'cordis.patch.yml'))
if (/!!|\*[a-zA-Z]|&[a-zA-Z]|<</.test(patch)) fail('cordis.patch.yml: 不能使用标签、别名或合并键')
const patchLines = patch.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith('#'))
if (patchLines[0]?.trim() !== '- insert:') fail('cordis.patch.yml: 顶层必须是 - insert:')
const ids = []
const names = []
for (const line of patchLines.slice(1)) {
  const idMatch = /^\s+-\s+id:\s*'?"?([^'"]+)'?"?\s*$/.exec(line)
  if (idMatch) {
    ids.push(idMatch[1])
    continue
  }
  const nameMatch = /^\s+name:\s*'?"?([^'"]+)'?"?\s*$/.exec(line)
  if (nameMatch) {
    names.push(nameMatch[1])
    continue
  }
  if (/^\s+config:/.test(line)) continue
  fail(`cordis.patch.yml: 认不出的行：${line}`)
}
if (ids.length === 0) fail('cordis.patch.yml: 没有插入任何插件行')
for (const id of ids) {
  if (!id.startsWith(`${manifest.name}:`)) fail(`插入行 id 必须以「包名:」开头：${id}`)
}
for (const name of names) {
  if (name !== manifest.name) fail(`插入行的模块名必须是本包：${name}`)
}

/* --------------------------------- 文案 ----------------------------------- */

const locales = {}
for (const [id, file] of [['zh', 'locale/zh.json'], ['en', 'locale/en.json']]) {
  const body = JSON.parse(await readText(join(ROOT, file)))
  locales[id] = body
  if (!body.meta?.title) fail(`${file}: 缺少 meta.title`)
  if (!body.meta?.description) fail(`${file}: 缺少 meta.description`)
  if (body.meta?.detail) {
    const detail = body.meta.detail
    if (!detail.endsWith('.md') && !detail.endsWith('.markdown')) fail(`${file}: meta.detail 必须是 .md`)
    if ((await sizeOf(join(ROOT, detail))) < 0) fail(`${file}: meta.detail 指向的文件不存在：${detail}`)
  }
}

/* ------------------------------ 运行时文件 --------------------------------- */

const jsFiles = ['index.js', 'client.js', 'lib/store.js', 'lib/state.js', 'lib/extract.js', 'lib/grade.js', 'lib/assistant.js', 'lib/typo.js', 'lib/spelling.js', 'scripts/build.mjs', 'scripts/selftest.mjs']
for (const file of jsFiles) {
  if ((await sizeOf(join(ROOT, file))) < 0) {
    fail(`缺少文件：${file}`)
    continue
  }
  try {
    execFileSync(process.execPath, ['--check', join(ROOT, file)], { stdio: 'pipe' })
  } catch (err) {
    fail(`${file} 语法检查失败：${String(err.stderr ?? err.message).split('\n').slice(0, 4).join(' ')}`)
  }
}

// Host 半片只能依赖 Node 内置模块和包内相对文件，不能悄悄引入第三方依赖
const hostSources = ['index.js', 'lib/store.js', 'lib/state.js', 'lib/extract.js', 'lib/grade.js', 'lib/assistant.js', 'lib/typo.js', 'lib/spelling.js']
for (const file of hostSources) {
  const source = await readText(join(ROOT, file))
  for (const match of source.matchAll(/(?:^|\n)\s*import\s[^'"]*['"]([^'"]+)['"]/g)) {
    const specifier = match[1]
    if (specifier.startsWith('node:') || specifier.startsWith('.')) continue
    fail(`${file}: 依赖了包外模块 ${specifier}`)
  }
}

/* ---------------------------- Client 文案键覆盖 ---------------------------- */

const client = await readText(join(ROOT, 'client.js'))
if (!client.includes('window.__ModuleLoader__.load(')) fail('client.js: 必须以 __ModuleLoader__.load 注册')
if (!client.includes(`id: '${manifest.name}'`)) fail('client.js: factory id 必须等于包名')

const textStart = client.indexOf('const TEXT = {')
const englishStart = client.indexOf('en: {', textStart)
const dictionaryEnd = client.indexOf('\n    let translate', englishStart)
if (textStart < 0 || englishStart < 0 || dictionaryEnd < 0) {
  fail('client.js: 找不到 TEXT 字典')
} else {
  const zhSection = client.slice(textStart, englishStart)
  const enSection = client.slice(englishStart, dictionaryEnd)
  const keysOf = (section) => new Set(Array.from(section.matchAll(/'([a-zA-Z][a-zA-Z0-9.]*)':/g)).map((match) => match[1]))
  const zhKeys = keysOf(zhSection)
  const enKeys = keysOf(enSection)
  for (const key of zhKeys) if (!enKeys.has(key)) fail(`client.js: en 文案缺少 ${key}`)
  for (const key of enKeys) if (!zhKeys.has(key)) fail(`client.js: zh 文案缺少 ${key}`)

  const used = new Set(Array.from(client.matchAll(/\bt\('([a-zA-Z][a-zA-Z0-9.]*)'/g)).map((match) => match[1]))
  // 模板拼接的键：列出所有实际会出现的组合
  for (const key of ['reading', 'essay', 'accumulation']) used.add(`tab.${key}`)
  for (const key of ['major', 'moderate', 'minor']) used.add(`essay.report.severity.${key}`)
  for (const key of used) {
    if (!zhKeys.has(key)) fail(`client.js: 用到未定义的文案键 ${key}`)
  }
  note(`client.js 文案键：zh ${zhKeys.size} 条，en ${enKeys.size} 条，代码引用 ${used.size} 条`)
}

/* --------------------------------- 资源 ----------------------------------- */

const icon = await readText(join(ROOT, 'icon.svg'))
if (!icon.trimStart().startsWith('<svg')) fail('icon.svg: 不是 SVG')
if (!/viewBox="0 0 36 36"/.test(icon)) note('icon.svg: 建议使用 36×36 视图（当前不是）')
if (/<script|<style|<foreignObject|<image/.test(icon)) fail('icon.svg: 不能包含脚本、样式、位图或 foreignObject')
const iconSize = await sizeOf(join(ROOT, 'icon.svg'))
if (iconSize > 256 * 1024) fail('icon.svg: 超过 256 KiB')

const preview = await readText(join(ROOT, 'docs/preview.svg'))
if (!preview.includes('width="640"') || !preview.includes('height="300"')) fail('docs/preview.svg: 必须是 640×300')
if (/<script|<style|<foreignObject|<text\b/.test(preview)) fail('docs/preview.svg: 不能包含脚本、样式、<text> 或 foreignObject')
if ((await sizeOf(join(ROOT, 'docs/preview.svg'))) > 1024 * 1024) fail('docs/preview.svg: 超过 1 MiB')

/* --------------------------------- 汇总 ----------------------------------- */

for (const message of notes) console.log(`· ${message}`)
if (failures.length) {
  console.error(`\n构建校验失败（${failures.length} 项）：`)
  for (const message of failures) console.error(`  ✗ ${message}`)
  process.exit(1)
}
const files = (await Promise.all(
  manifest.files.map(async (entry) => {
    const path = join(ROOT, entry)
    const size = await sizeOf(path)
    return size >= 0 ? `${entry} (${size} B)` : `${entry} (目录)`
  }),
))
console.log(`\n✓ 构建校验通过：${manifest.name}@${manifest.version}`)
console.log(`  插入行：${ids.join(', ')}`)
console.log(`  运行时入口：index.js, client.js`)
console.log(`  打包文件：${files.join('、')}`)
console.log(`  相对包根：${relative(process.cwd(), ROOT) || '.'}`)
