/**
 * 本机持久化：$DSH_HOME/english-workbench/state.json。
 *
 * 数据全部是用户自己的资料（精读文章、作文与批改报告、积累单位、默写记录），
 * 用一份 JSON 存盘；桌面端与 Web 端读的是同一个文件，所以每次读写前都按 mtime
 * 判断是否需要重新读取，避免另一个进程刚写的内容被覆盖。
 */
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { normalizeState } from './state.js'

/** DSH 主目录；没有设置 DSH_HOME 时退回 ~/.dsh。 */
export function dshHome(env = process.env) {
  return env.DSH_HOME || join(homedir(), '.dsh')
}

/** 工作台数据目录（存在这里的内容不会被卸载插件删掉）。 */
export function workbenchRoot(env = process.env) {
  return join(dshHome(env), 'english-workbench')
}

export class Store {
  constructor(root = workbenchRoot()) {
    this.root = root
    this.file = join(root, 'state.json')
    this.state = null
    this.mtimeMs = 0
    this.queue = Promise.resolve()
  }

  /** 串行执行，保证同一进程内的读改写不互相覆盖。 */
  run(task) {
    const next = this.queue.then(task, task)
    this.queue = next.catch(() => {})
    return next
  }

  async refresh() {
    await mkdir(this.root, { recursive: true })
    let info = null
    try {
      info = await stat(this.file)
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
    if (!info) {
      this.state = normalizeState(undefined)
      await this.persist()
      return
    }
    if (this.state !== null && info.mtimeMs === this.mtimeMs) return
    let raw = null
    try {
      raw = JSON.parse(await readFile(this.file, 'utf8'))
    } catch {
      // 文件损坏时保留一份备份，然后从空状态继续，不让工作台彻底打不开
      try {
        await rename(this.file, `${this.file}.broken-${Date.now()}`)
      } catch {
        /* ignore */
      }
    }
    this.state = normalizeState(raw)
    this.mtimeMs = info.mtimeMs
  }

  async persist() {
    const tmp = `${this.file}.${process.pid}.tmp`
    await writeFile(tmp, JSON.stringify(this.state))
    await rename(tmp, this.file)
    this.mtimeMs = (await stat(this.file)).mtimeMs
  }

  /** 读一份状态；返回的是仓库内部对象，调用方不要就地修改。 */
  read() {
    return this.run(async () => {
      await this.refresh()
      return this.state
    })
  }

  /**
   * 读改写一步完成。
   * @param {(state: object) => any} mutate 就地修改状态，返回值原样交给调用方。
   */
  mutate(mutate) {
    return this.run(async () => {
      await this.refresh()
      const result = await mutate(this.state)
      await this.persist()
      return result
    })
  }
}
