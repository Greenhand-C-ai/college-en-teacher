/**
 * 美式 / 英式拼写差异。
 *
 * 四六级、考研作文按考试通行标准即可：practice / practise、color / colour、
 * organize / organise 都算对，不因拼写变体扣分，也不要求区分 practice 的名词/动词写法。
 * 这里既给模型提示词用，也在结果落地前过滤掉误报的“拼写错误”。
 */

const PAIRS = [
  ['practice', 'practise'],
  ['color', 'colour'],
  ['flavor', 'flavour'],
  ['favor', 'favour'],
  ['honor', 'honour'],
  ['humor', 'humour'],
  ['labor', 'labour'],
  ['neighbor', 'neighbour'],
  ['behavior', 'behaviour'],
  ['harbor', 'harbour'],
  ['rumor', 'rumour'],
  ['armor', 'armour'],
  ['vapor', 'vapour'],
  ['splendor', 'splendour'],
  ['tumor', 'tumour'],
  ['analyze', 'analyse'],
  ['organize', 'organise'],
  ['realize', 'realise'],
  ['recognize', 'recognise'],
  ['apologize', 'apologise'],
  ['criticize', 'criticise'],
  ['emphasize', 'emphasise'],
  ['summarize', 'summarise'],
  ['memorize', 'memorise'],
  ['specialize', 'specialise'],
  ['standardize', 'standardise'],
  ['center', 'centre'],
  ['meter', 'metre'],
  ['theater', 'theatre'],
  ['liter', 'litre'],
  ['fiber', 'fibre'],
  ['defense', 'defence'],
  ['offense', 'offence'],
  ['license', 'licence'],
  ['pretense', 'pretence'],
  ['traveled', 'travelled'],
  ['traveling', 'travelling'],
  ['traveler', 'traveller'],
  ['canceled', 'cancelled'],
  ['canceling', 'cancelling'],
  ['modeled', 'modelled'],
  ['modeling', 'modelling'],
  ['labeled', 'labelled'],
  ['labeling', 'labelling'],
  ['fulfill', 'fulfil'],
  ['enroll', 'enrol'],
  ['enrollment', 'enrolment'],
  ['skillful', 'skilful'],
  ['wilful', 'willful'],
  ['aging', 'ageing'],
  ['judgment', 'judgement'],
  ['acknowledgment', 'acknowledgement'],
  ['catalog', 'catalogue'],
  ['dialog', 'dialogue'],
  ['analog', 'analogue'],
  ['grey', 'gray'],
  ['aluminum', 'aluminium'],
  ['skeptical', 'sceptical'],
  ['jewelry', 'jewellery'],
  ['mold', 'mould'],
  ['smolder', 'smoulder'],
  ['plow', 'plough'],
  ['sulfur', 'sulphur'],
]

const VARIANT_FORMS = new Map()

function addForms(word, key) {
  const add = (form, suffix) => {
    if (!VARIANT_FORMS.has(form)) VARIANT_FORMS.set(form, `${key}|${suffix}`)
  }
  add(word, '')
  add(`${word}s`, 's')
  add(`${word}es`, 'es')
  add(`${word}ed`, 'ed')
  add(`${word}ing`, 'ing')
  if (word.endsWith('e')) {
    add(`${word}d`, 'ed')
    add(`${word.slice(0, -1)}ing`, 'ing')
  }
  if (word.endsWith('y')) {
    add(`${word.slice(0, -1)}ies`, 'ies')
    add(`${word.slice(0, -1)}ied`, 'ied')
  }
}

for (const [american, british] of PAIRS) {
  addForms(american, american)
  addForms(british, american)
}

function tokens(text) {
  return String(text ?? '').toLowerCase().match(/[a-z]+(?:'[a-z]+)?/gu) ?? []
}

function normalizedTokens(text) {
  return tokens(text).map((token) => VARIANT_FORMS.get(token) ?? token)
}

/** 这个词是不是已知的美英拼写变体。 */
export function isKnownVariant(word) {
  return VARIANT_FORMS.has(String(word ?? '').toLowerCase())
}

/**
 * 两段文字是否只差在美英拼写。
 * 例如 practice / practise 为 true；practice / practices 为 false（那是单复数问题）。
 */
export function isVariantPair(left, right) {
  const leftTokens = tokens(left)
  const rightTokens = tokens(right)
  if (!leftTokens.length || leftTokens.length !== rightTokens.length) return false
  const leftKeys = normalizedTokens(left)
  const rightKeys = normalizedTokens(right)
  if (leftKeys.some((key, index) => key !== rightKeys[index])) return false
  return leftTokens.some((token, index) => token !== rightTokens[index])
}

/** 删除模型误报的“美英拼写差异”错误。 */
export function filterSpellingVariantErrors(report) {
  if (!report || !Array.isArray(report.errors)) return report
  return {
    ...report,
    errors: report.errors.filter((error) => !isVariantPair(error?.original, error?.correction)),
  }
}
