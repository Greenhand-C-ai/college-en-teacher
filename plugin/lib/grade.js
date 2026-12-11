/**
 * 调用本机安装的 english-coach 批改作文。
 *
 * 做法：用 Host 的 `skills` 服务读出 english-coach 的正文与它的评分细则
 * （references/writing-grading.md，技能自带的资源目录），拼成系统提示，再用
 * `llm` 服务按 Harness 当前默认模型跑一次，把结果收敛成工作台能直接渲染的报告。
 * 这样批改标准始终来自本机这份技能，插件自己不另立一套。
 */
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { filterSpellingVariantErrors } from './spelling.js'
import { EXAMS, TRANSLATION_DIRECTIONS, TRANSLATION_EXAMS, normalizeReport } from './state.js'

const RUBRIC_LIMIT = 24_000
const PLUGIN_SESSION_ID = `dsh-english-workbench-${randomUUID()}`

/**
 * 从本机技能目录直接读 english-coach。
 *
 * 工作台是 Host 插件，挂在全局层；而 english-coach 往往由用户技能目录提供、
 * 在当前 Agent 的 scope 里才可见。`ctx.skills.get()` 因此在全局层拿不到它。
 * 这里在注册表取不到时按 DSH 的标准技能根目录回退，保证批改仍使用同一份技能正文
 * 和 references/writing-grading.md 评分细则。
 */
async function loadCoachFromDisk() {
  const roots = new Set()
  if (process.env.DSH_HOME) roots.add(join(process.env.DSH_HOME, 'skills'))
  if (process.env.DSH_AGENTS_HOME) roots.add(join(process.env.DSH_AGENTS_HOME, 'skills'))
  if (process.env.USERPROFILE) {
    roots.add(join(process.env.USERPROFILE, '.dsh', 'skills'))
    roots.add(join(process.env.USERPROFILE, '.agents', 'skills'))
  }
  for (const root of roots) {
    const dir = join(root, 'english-coach')
    try {
      const content = await readFile(join(dir, 'SKILL.md'), 'utf8')
      if (!content.trim()) continue
      return {
        name: 'english-coach',
        content,
        resourceBase: { kind: 'directory', path: dir },
      }
    } catch {
      /* 这个根目录没有这份技能，继续找下一个 */
    }
  }
  return null
}

/** 读出 english-coach；注册表可见时优先用注册表，否则回退到标准技能目录。 */
export async function loadCoach(ctx) {
  const skills = ctx.get('skills')
  if (skills && typeof skills.get === 'function') {
    try {
      const skill = await skills.get('english-coach', { cwd: process.cwd() })
      if (skill) {
        return {
          name: String(skill.name ?? 'english-coach'),
          content: String(skill.content ?? ''),
          resourceBase: skill.resourceBase,
        }
      }
    } catch {
      /* Host 全局层看不到 Agent scope 的技能时，走下面的磁盘回退 */
    }
  }
  return await loadCoachFromDisk()
}

async function loadRubric(coach) {
  const base = coach?.resourceBase
  if (!base || base.kind !== 'directory' || !base.path) return ''
  try {
    const raw = await readFile(join(base.path, 'references', 'writing-grading.md'), 'utf8')
    return raw.slice(0, RUBRIC_LIMIT)
  } catch {
    return ''
  }
}

/** 当前可用模型：优先 Harness 的默认模型选择，其次目录里的第一个可用模型。 */
export async function resolveRoute(ctx) {
  try {
    const selection = ctx.get('agentDefaultModel')?.currentSelection?.()
    if (selection?.provider && selection?.model) return { provider: selection.provider, model: selection.model }
  } catch {
    /* 没有默认模型服务时继续往下找 */
  }
  const llm = ctx.get('llm')
  if (!llm) return null
  try {
    const providers = await llm.listProviders()
    for (const provider of providers) {
      const models = await llm.listModels(provider.id)
      const first = models.find((model) => model?.id)
      if (first) return { provider: provider.id, model: first.id, label: first.name || first.id }
    }
  } catch {
    return null
  }
  return null
}

/** 跑一次模型，返回完整文本。 */
export async function callModel(ctx, { system, user, maxTokens, signal }) {
  const llm = ctx.get('llm')
  if (!llm) throw new Error('当前没有可用的模型连接')
  const route = await resolveRoute(ctx)
  if (!route) throw new Error('Harness 里没有可用的模型，请先在设置里接上模型')
  const call = await llm.prepareCall({ provider: route.provider, model: route.model, maxTokens }, signal)
  let text = ''
  for await (const chunk of call.stream({
    ...call.config,
    system,
    messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
    sessionId: PLUGIN_SESSION_ID,
    signal,
  })) {
    if (chunk.type === 'text-delta') text += chunk.text
    else if (chunk.type === 'finish' && (chunk.reason?.kind === 'error' || chunk.reason?.kind === 'aborted')) {
      throw new Error(chunk.reason.failure?.message || '模型调用失败')
    }
  }
  if (!text.trim()) throw new Error('模型没有返回内容')
  return { text, model: call.config.model }
}

/**
 * 从模型输出里取出第一个完整的 JSON 对象/数组。
 *
 * 不能简单用 `lastIndexOf('}')`：模型经常在 JSON 后面补一段中文说明，
 * 末尾的括号会把说明文字一起切进来，报错位置看起来像 JSON 内部坏了。
 * 这里用括号栈扫描，遇到字符串里的括号就跳过。
 */
function takeBalancedJson(text) {
  const start = text.search(/[{[]/)
  if (start < 0) return ''
  const stack = []
  let inString = false
  let escaped = false
  for (let index = start; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') stack.push('}')
    else if (char === '[') stack.push(']')
    else if (char === '}' || char === ']') {
      if (stack[stack.length - 1] !== char) continue
      stack.pop()
      if (stack.length === 0) return text.slice(start, index + 1)
    }
  }
  return ''
}

/**
 * 修复模型常见的 JSON 小毛病：
 * - 字符串里没转义的英文双引号
 * - 字符串里直接换行
 * - 数组/对象最后多一个逗号
 * - 数组元素之间漏逗号
 *
 * 只做“尽量救回来”的修复，不改变字段内容。
 */
export function repairModelJson(input) {
  const text = String(input ?? '').replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n')
  let out = ''
  let inString = false
  let escaped = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) {
        if ('"\\/bfnrt'.includes(char)) {
          out += char
          escaped = false
          continue
        }
        if (char === 'u' && /^[0-9a-fA-F]{4}$/u.test(text.slice(index + 1, index + 5))) {
          out += 'u'
          escaped = false
          continue
        }
        // 非法转义：把反斜杠本身转义，至少不让 JSON 解析器在这里停住
        out += `\\${char}`
        escaped = false
        continue
      }
      if (char === '\\') {
        out += '\\'
        escaped = true
        continue
      }
      if (char === '"') {
        let next = index + 1
        while (next < text.length && /\s/u.test(text[next])) next += 1
        const following = text[next]
        // 只有后面是结构符号时，这个引号才真的在收尾；否则它是正文里的引号。
        // 后面紧跟另一个字符串（漏逗号）也按收尾处理，交给外层补逗号。
        if (following === undefined || following === ':' || following === ',' || following === '}' || following === ']' || following === '"') {
          out += '"'
          inString = false
        } else {
          out += '\\"'
        }
        continue
      }
      if (char === '\n') {
        out += '\\n'
        continue
      }
      if (char === '\t') {
        out += '\\t'
        continue
      }
      if (char.charCodeAt(0) < 0x20) {
        out += `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
        continue
      }
      out += char
      continue
    }

    if (char === '"') {
      // 上一个有效字符如果是字符串收尾，说明这里漏了逗号
      let previous = out.length - 1
      while (previous >= 0 && /\s/u.test(out[previous])) previous -= 1
      if (previous >= 0 && out[previous] === '"') out += ','
      out += '"'
      inString = true
      continue
    }
    if (char === ',') {
      let next = index + 1
      while (next < text.length && /\s/u.test(text[next])) next += 1
      if (text[next] === '}' || text[next] === ']') continue
      out += ','
      continue
    }
    out += char
  }
  if (escaped) out += '\\'
  if (inString) out += '"'
  return out
}

/** 从模型输出里取 JSON：容忍代码块、前后说明文字和常见格式瑕疵。 */
export function extractJson(text) {
  const raw = String(text ?? '').replace(/^\uFEFF/u, '')
  const fenced = Array.from(raw.matchAll(/```[a-zA-Z0-9_-]*\s*([\s\S]*?)```/gu), (match) => match[1])
  const sources = fenced.length ? [...fenced, raw] : [raw]
  let lastError = null
  for (const source of sources) {
    const start = source.search(/[{[]/u)
    if (start < 0) continue
    const tail = source.slice(start)
    const repaired = repairModelJson(tail)
    const candidates = [
      takeBalancedJson(tail),
      takeBalancedJson(repaired),
      tail,
      repaired,
    ]
    for (const candidate of candidates) {
      if (!candidate) continue
      try {
        return JSON.parse(candidate)
      } catch (error) {
        lastError = error
      }
    }
  }
  throw new Error(`模型返回的 JSON 不合法：${lastError?.message ?? '没有找到 JSON 对象'}`)
}

function systemPrompt(coach, rubric, exam) {
  return `你是 DeepSeek Harness 里 english-coach 技能的批改引擎。下面先是 english-coach 的工作规范，再是它的评分细则；
严格按它批改，不要另立标准，也不要改写学生文章到面目全非。

<coach>
${coach.content}
</coach>

${rubric ? `<rubric>\n${rubric}\n</rubric>\n\n` : ''}<output>
只输出一个 JSON 对象，不要代码块、不要任何解释文字。字段与要求：
{
  "score": 数字，0 到 ${exam.max}，可以带 .5,
  "band": "档位，例如「第四档」（按评分细则的档位写法）",
  "bandLabel": "一句话说明这个档位意味着什么",
  "dimensions": [{"key":"content","label":"内容","score":数字,"max":数字,"comment":"一句话中文评语"}],
  "errors": [{"severity":"major|moderate|minor","category":"语法|用词|搭配|结构|格式|逻辑","original":"原文片段，一字不差，不超过 30 词","correction":"改成什么","reason":"为什么（中文，1~2 句）"}],
  "summary": "总评，2~3 句中文，先说水平再说下次怎么办",
  "strengths": ["写得好的地方，1~3 条中文"],
  "wordCount": 学生作文词数（数字）,
  "wordNote": "字数与格式的处理（中文）：字数够不够、格式缺什么、各扣多少分",
  "nextFocus": "下一篇重点练什么，一句话",
  "improved": "优化后的英文全文，保留学生原意与篇幅，只做必要修改",
  "phrases": [{"text":"值得直接背下来的英文好词好句","meaning":"中文意思","kind":"phrase|expression|sentence"}]
}
</output>

硬性要求：
- 分项 dimensions 用评分细则里的维度（一般是内容、结构、语言），score 加起来不超过 ${exam.max}。
- errors 最多 8 条，severity 三档都要如实使用：major（严重，明显扣分）、moderate（中等，影响表达）、minor（轻微，能改就更好）。同一类错误讲一次就够，其余可归为同一类。
- phrases 给 3~6 条，只挑能直接套用的词块和句型，不要生僻词炫技。
- improved 只做必要修改，不要重写成长篇范文。
- 字数与格式按评分细则第 1、3 步处理，写进 wordNote；这项扣分不要重复算进 errors。
- 美式/英式拼写都算正确：practice / practise、color / colour、organize / organise、center / centre 等不要当作错误，也不要因此扣分；四六级/考研作文不要求区分 practice 的名词/动词拼写。`
}

function userPrompt({ exam, prompt, text }) {
  return `考试类型：${exam.label}
评分口径：这次统一按 ${exam.max} 分制给分（${exam.key === 'kaoyan' ? '考研大作文 20 分制；如果学生写的是书信/通知这类小作文，仍按 20 分制等比例折算，并在 wordNote 里说明' : '四六级写作 15 分制'}）。
作文要求：${prompt?.trim() || '（学生没有填写具体要求，按最常见的题型判断）'}

学生作文：
${text}`
}

/**
 * 翻译批改的提示词。
 *
 * 评分必须落在 english-coach 的翻译细则上：以句为评分单位，每句 3~4 个评分点，
 * 每点 0.5~1 分，逐句 0~2 分。工作台再把逐句分按考试满分折算，避免出现
 * “逐句加起来 8 分、总分写 6 分”的矛盾。
 */
function translationSystemPrompt(coach, rubric, exam, direction) {
  return `你是 DeepSeek Harness 里 english-coach 技能的翻译批改引擎。下面先是 english-coach 的工作规范，再是它的评分细则；
严格按它批改，尤其按「翻译批改」一节：评分单位是句，不是篇。

<coach>
${coach.content}
</coach>

${rubric ? `<rubric>\n${rubric}\n</rubric>\n\n` : ''}<output>
只输出一个 JSON 对象，不要代码块、不要任何解释文字。字段与要求：
{
  "score": 数字，0 到 ${exam.max}，可以带 .5；必须与 sentences 的逐句得分汇总后按满分折算的结果一致,
  "band": "优秀|良好|合格|待提高（按逐句得分与整体完成度判断）",
  "bandLabel": "一句话说明这个等级意味着什么",
  "dimensions": [
    {"key":"accuracy","label":"准确","score":数字,"max":数字,"comment":"一句话中文评语"},
    {"key":"completeness","label":"完整","score":数字,"max":数字,"comment":"是否漏译、增译"},
    {"key":"fluency","label":"通顺","score":数字,"max":数字,"comment":"目标语是否自然"}
  ],
  "sentences": [
    {
      "source": "原文中对应的句子或信息单位，一字不差",
      "translation": "学生的译文，对应这一句；如果漏译就写空字符串",
      "score": 0|0.5|1|1.5|2,
      "max": 2,
      "points": ["该句的评分点 1", "评分点 2", "评分点 3"],
      "comment": "这一句为什么得这个分（中文，1~2 句）"
    }
  ],
  "errors": [{"severity":"major|moderate|minor","category":"漏译|误译|语法|搭配|表达|标点","original":"学生译文片段","correction":"改成什么","reason":"为什么（中文，1~2 句）"}],
  "summary": "总评，2~3 句中文：先说整体水平，再说最该改什么",
  "strengths": ["做得好的地方，1~3 条中文"],
  "wordNote": "扣分说明（中文）：逐句分怎么汇总、是否因漏译/人名/数字/标点扣分；没有额外扣分就写清楚",
  "nextFocus": "下一篇翻译重点练什么，一句话",
  "improved": "参考译文，保留原文信息，不添加解释",
  "phrases": [{"text":"值得背的表达","meaning":"中文意思","kind":"phrase|expression|sentence"}]
}
</output>

硬性要求：
- 翻译方向是「${direction.label}」。${direction.key === 'zh-en' ? '学生译文是英文，改法要给英文。' : '学生译文是中文，改法要给中文，同时保留英文原句里的关键表达。'}
- 先把原文切成 3~8 个信息单位；每个单位一行 sentences，score 只能是 0、0.5、1、1.5、2。
- 每句先列 2~4 个 points（评分点），再写 comment。不要只报错不列评分点。
- 漏译的句子必须保留在 sentences 里，score 给 0 或 0.5，并在 points 里指出漏掉的信息。
- score 是 ${exam.max} 分制总分，必须等于 sentences 得分总和 ÷ sentences 满分总和 × ${exam.max}，四舍五入到 0.5。
- dimensions 的 max 总和必须等于 ${exam.max}。
- errors 最多 8 条；same 类错误讲一次，其余归并。
- improved 是参考译文，不是讲解；不要把它写成作文。
- phrases 给 3~6 条，只挑能直接套用的词块和句型。
- 美式/英式拼写都算正确：practice / practise、color / colour、organize / organise 等不要当作错误，也不要因此扣分。`
}

function translationUserPrompt({ exam, direction, prompt, sourceText, text }) {
  return `考试类型：${exam.label}翻译（满分 ${exam.max}）
翻译方向：${direction.label}
翻译要求：${prompt?.trim() || '（学生没有填写额外要求，按该考试最常见的翻译题处理）'}

原文：
${sourceText}

学生译文：
${text}`
}

/**
 * 批改一次作文。
 * @returns {Promise<{report: object, model: string, coach: string}>}
 */
export async function gradeEssay(ctx, { essay, version, signal }) {
  const kind = essay.kind === 'translation' ? 'translation' : 'writing'
  const exam = (kind === 'translation' ? TRANSLATION_EXAMS : EXAMS)[essay.exam]
    ?? (kind === 'translation' ? TRANSLATION_EXAMS : EXAMS).kaoyan
  const direction = TRANSLATION_DIRECTIONS[essay.direction] ?? TRANSLATION_DIRECTIONS['zh-en']
  const coach = await loadCoach(ctx)
  if (!coach) {
    throw new Error('没有找到本机的 english-coach 技能，无法按它的标准批改。请确认这个技能已安装。')
  }
  const rubric = await loadRubric(coach)
  const system = kind === 'translation'
    ? translationSystemPrompt(coach, rubric, exam, direction)
    : systemPrompt(coach, rubric, exam)
  const user = kind === 'translation'
    ? translationUserPrompt({
        exam,
        direction,
        prompt: essay.prompt,
        sourceText: essay.sourceText,
        text: version.text,
      })
    : userPrompt({ exam, prompt: essay.prompt, text: version.text })
  let lastError = null
  let lastText = ''
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let asked = user
    if (attempt === 1) {
      asked = `${user}\n\n上一次的回答不是合法 JSON（${lastError?.message ?? '格式错误'}）。这次只输出一个 JSON 对象：
- 第一个字符必须是 {，最后一个字符必须是 }
- 数组元素之间必须有逗号
- 字符串内部不要出现英文双引号，需要引用时用「」
- 字符串内部不要直接换行
- 不要输出代码块，不要输出任何解释文字`
    } else if (attempt === 2) {
      asked = `下面是一次批改输出，它不是合法 JSON。请在不改变内容的前提下，把它修复成合法 JSON，只输出一个 JSON 对象，不要解释：
- 补上漏掉的逗号
- 给字符串内部未转义的英文双引号加反斜杠，或换成「」
- 把字符串内部的直接换行改成 \\n
- 去掉数组/对象末尾多余的逗号

<bad_json>
${lastText.slice(0, 18_000)}
</bad_json>`
    }
    const { text, model } = await callModel(ctx, { system, user: asked, maxTokens: 6000, signal })
    lastText = text
    try {
      const parsed = extractJson(text)
      const report = filterSpellingVariantErrors(normalizeReport({
        ...parsed,
        kind,
        direction: direction.key,
        score: {
          value: parsed?.score?.value ?? parsed?.score,
          max: parsed?.score?.max ?? exam.max,
          band: parsed?.band ?? parsed?.score?.band ?? '',
          bandLabel: parsed?.bandLabel ?? '',
        },
        versionId: version.id,
        createdAt: new Date().toISOString(),
        model,
        coach: coach.name,
      }))
      if (!report) throw new Error('批改结果为空')
      return { report, model, coach: coach.name }
    } catch (err) {
      lastError = err
    }
  }
  throw new Error(`批改结果解析失败：${lastError?.message ?? '未知原因'}`)
}
