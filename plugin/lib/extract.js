/**
 * 上传文件取文字：txt / docx / pdf。
 *
 * 只用 Node 自带能力，不装依赖：
 * - txt：UTF-8 / UTF-16（带 BOM）/ GBK 兜底
 * - docx：自己读 zip 中央目录，用 zlib 解压 word/document.xml，再按段落取文本
 * - pdf：扫所有压缩流，还原内容流里的 Tj/TJ 文本指令（尽力而为，扫描件取不到字）
 */
import { inflateRawSync, inflateSync } from 'node:zlib'

const MAX_TEXT = 2_000_000

/* ------------------------------ 压缩包（zip） ------------------------------ */

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const LOCAL_SIGNATURE = 0x04034b50

function findEndOfCentralDirectory(buffer) {
  const lowest = Math.max(0, buffer.length - 65_557)
  for (let offset = buffer.length - 22; offset >= lowest; offset -= 1) {
    if (buffer.readUInt32LE(offset) === EOCD_SIGNATURE) return offset
  }
  return -1
}

/**
 * 读出 zip 里的全部条目。
 * @returns {Array<{name: string, data: Buffer}>}
 */
export function readZipEntries(buffer) {
  const eocd = findEndOfCentralDirectory(buffer)
  if (eocd < 0) throw new Error('这个文件不是有效的 docx（找不到压缩包目录）')
  const total = buffer.readUInt16LE(eocd + 10)
  const directoryOffset = buffer.readUInt32LE(eocd + 16)
  if (total === 0xffff || directoryOffset === 0xffffffff) throw new Error('暂不支持 ZIP64 格式的 docx')
  const entries = []
  let cursor = directoryOffset
  for (let index = 0; index < total; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== CENTRAL_SIGNATURE) break
    const method = buffer.readUInt16LE(cursor + 10)
    const compressedSize = buffer.readUInt32LE(cursor + 20)
    const nameLength = buffer.readUInt16LE(cursor + 28)
    const extraLength = buffer.readUInt16LE(cursor + 30)
    const commentLength = buffer.readUInt16LE(cursor + 32)
    const localOffset = buffer.readUInt32LE(cursor + 42)
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLength)
    cursor += 46 + nameLength + extraLength + commentLength
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== LOCAL_SIGNATURE) continue
    const localNameLength = buffer.readUInt16LE(localOffset + 26)
    const localExtraLength = buffer.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    const raw = buffer.subarray(dataStart, dataStart + compressedSize)
    let data
    if (method === 0) data = raw
    else if (method === 8) data = inflateRawSync(raw)
    else continue
    entries.push({ name, data })
  }
  return entries
}

const XML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

/** 解掉 XML 实体；数字实体（包括中文标点）也还原。 */
export function decodeXmlEntities(text) {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? Number.parseInt(body.slice(2), 16) : Number(body.slice(1))
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : match
    }
    const mapped = XML_ENTITIES[body.toLowerCase()]
    return mapped === undefined ? match : mapped
  })
}

function tidy(raw) {
  const normalized = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
  return normalized.trim().slice(0, MAX_TEXT)
}

/** docx 的正文在 word/document.xml 里：按 w:t 取文字，按段落/换行/制表位排版。 */
export function docxToText(buffer) {
  const entries = readZipEntries(buffer)
  const document = entries.find((entry) => entry.name === 'word/document.xml')
  if (!document) throw new Error('这个 docx 里没有正文（word/document.xml）')
  const xml = document.data.toString('utf8')
  const pieces = []
  const pattern = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>|<\/w:p>/g
  let match = pattern.exec(xml)
  while (match !== null) {
    if (match[1] !== undefined) pieces.push(decodeXmlEntities(match[1]))
    else if (match[0].charAt(1) === '/') pieces.push('\n')
    else if (match[0].startsWith('<w:br')) pieces.push('\n')
    else pieces.push('\t')
    match = pattern.exec(xml)
  }
  return tidy(pieces.join(''))
}

/* --------------------------------- PDF ----------------------------------- */

function decodePdfString(raw) {
  let out = ''
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index]
    if (char !== '\\') {
      out += char
      continue
    }
    const next = raw[index + 1]
    index += 1
    if (next === undefined) break
    if (next === 'n') out += '\n'
    else if (next === 'r') out += '\r'
    else if (next === 't') out += '\t'
    else if (next === 'b') out += '\b'
    else if (next === 'f') out += '\f'
    else if (next === '\n') out += ''
    else if (next === '\r') {
      if (raw[index + 1] === '\n') index += 1
    } else if (next >= '0' && next <= '7') {
      let octal = next
      while (octal.length < 3 && raw[index + 1] >= '0' && raw[index + 1] <= '7') {
        octal += raw[index + 1]
        index += 1
      }
      out += String.fromCharCode(Number.parseInt(octal, 8))
    } else out += next
  }
  return out
}

function decodeHexString(raw) {
  const hex = raw.replace(/[^0-9a-fA-F]/g, '')
  let out = ''
  for (let index = 0; index + 1 < hex.length; index += 2) {
    out += String.fromCharCode(Number.parseInt(hex.slice(index, index + 2), 16))
  }
  return out
}

const TEXT_OPERATORS = new Set(['Tj', 'TJ'])
const SHOW_NEXT_LINE_OPERATORS = new Set(["'", '"'])
const BREAK_OPERATORS = new Set(['Td', 'TD', 'T*', 'ET'])
const OPERATOR_CHARS = /[A-Za-z*'"]/
const NUMBER_CHARS = /[-+0-9.]/

/** 从一段（已解压的）内容流里取出显示出来的文字。 */
export function contentStreamToText(stream) {
  let out = ''
  const pending = []
  let arrayDepth = 0
  let index = 0
  while (index < stream.length) {
    const char = stream[index]
    if (char === '(') {
      let depth = 1
      let cursor = index + 1
      const start = cursor
      let escaped = false
      while (cursor < stream.length && depth > 0) {
        const current = stream[cursor]
        if (escaped) escaped = false
        else if (current === '\\') escaped = true
        else if (current === '(') depth += 1
        else if (current === ')') {
          depth -= 1
          if (depth === 0) break
        }
        cursor += 1
      }
      pending.push(decodePdfString(stream.slice(start, cursor)))
      index = cursor + 1
      continue
    }
    if (char === '<' && stream[index + 1] !== '<') {
      const end = stream.indexOf('>', index)
      if (end < 0) break
      pending.push(decodeHexString(stream.slice(index + 1, end)))
      index = end + 1
      continue
    }
    if (char === '[') {
      arrayDepth += 1
      index += 1
      continue
    }
    if (char === ']') {
      arrayDepth = Math.max(0, arrayDepth - 1)
      index += 1
      continue
    }
    // TJ 数组里的负数表示往右挪一段，够大就是词与词之间的空格
    if (arrayDepth > 0 && NUMBER_CHARS.test(char)) {
      let cursor = index
      while (cursor < stream.length && NUMBER_CHARS.test(stream[cursor])) cursor += 1
      const value = Number(stream.slice(index, cursor))
      if (Number.isFinite(value) && value <= -200 && pending.length > 0) pending.push(' ')
      index = cursor
      continue
    }
    if (OPERATOR_CHARS.test(char)) {
      let cursor = index
      while (cursor < stream.length && OPERATOR_CHARS.test(stream[cursor])) cursor += 1
      const operator = stream.slice(index, cursor)
      if (TEXT_OPERATORS.has(operator)) {
        out += pending.join('')
        pending.length = 0
      } else if (SHOW_NEXT_LINE_OPERATORS.has(operator)) {
        // ' 和 " 都是「先换行再显示」，文字不能被丢掉
        if (out && !out.endsWith('\n')) out += '\n'
        out += pending.join('')
        pending.length = 0
      } else if (BREAK_OPERATORS.has(operator)) {
        pending.length = 0
        if (!out.endsWith('\n')) out += '\n'
      } else if (operator === 'BT') {
        pending.length = 0
      }
      index = cursor
      continue
    }
    index += 1
  }
  return out
}

function decodeStreamBytes(raw) {
  if (raw.length > 2 && raw[0] === 0x78) {
    try {
      return inflateSync(raw).toString('latin1')
    } catch {
      /* 继续试 raw deflate */
    }
  }
  try {
    return inflateRawSync(raw).toString('latin1')
  } catch {
    return raw.toString('latin1')
  }
}

/** 把 PDF 里所有内容流都扫一遍取文字；取不到就返回空串。 */
export function pdfToText(buffer) {
  const haystack = buffer.toString('latin1')
  const pieces = []
  let cursor = 0
  while (cursor < haystack.length) {
    const start = haystack.indexOf('stream', cursor)
    if (start < 0) break
    let dataStart = start + 'stream'.length
    if (haystack[dataStart] === '\r') dataStart += 1
    if (haystack[dataStart] === '\n') dataStart += 1
    const end = haystack.indexOf('endstream', dataStart)
    if (end < 0) break
    const raw = buffer.subarray(dataStart, end)
    if (raw.length > 0) {
      const stream = decodeStreamBytes(raw)
      if (stream.includes('Tj') || stream.includes('TJ')) pieces.push(contentStreamToText(stream))
    }
    cursor = end + 'endstream'.length
  }
  const text = pieces.join('\n')
  return tidy(text)
}

/* --------------------------------- 入口 ----------------------------------- */

/** 按扩展名分发。返回 {text, warning}，取不到字时抛错。 */
export function extractText(fileName, buffer) {
  const name = String(fileName ?? '')
  const ext = name.includes('.') ? name.toLowerCase().split('.').pop() : ''
  if (ext === 'txt' || ext === 'md' || ext === 'text') {
    return { text: tidy(decodePlainText(buffer)), warning: '' }
  }
  if (ext === 'docx') {
    const text = docxToText(buffer)
    if (text.length < 4) throw new Error('这份 docx 里几乎取不到文字，可能是纯图片排版；请直接粘贴正文。')
    return { text, warning: '' }
  }
  if (ext === 'pdf') {
    const text = pdfToText(buffer)
    if (text.length < 40) {
      throw new Error('这份 PDF 取不到文字（多半是扫描件或图片版）；请直接粘贴正文，或换成 txt/docx。')
    }
    return {
      text,
      warning: text.length < 400 ? 'PDF 取到的文字偏少，请对照原文检查有没有缺行。' : '',
    }
  }
  throw new Error('只支持 docx、txt、pdf 三种文件')
}

function decodePlainText(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) return buffer.subarray(2).toString('utf16le')
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.from(buffer.subarray(2))
    swapped.swap16()
    return swapped.toString('utf16le')
  }
  const body = buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf ? buffer.subarray(3) : buffer
  const utf8 = body.toString('utf8')
  const replacements = (utf8.match(/\ufffd/g) ?? []).length
  if (replacements / Math.max(1, utf8.length) > 0.02) {
    try {
      return new TextDecoder('gbk', { fatal: false }).decode(body)
    } catch {
      return utf8
    }
  }
  return utf8
}
