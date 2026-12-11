/**
 * 大学英语学习工作台 —— Client 半片。
 *
 * 左侧栏加一个入口，点开把工作台注册到 `main` 槽位（不替换应用根节点、不读别的插件 DOM）。
 * 三个模块：
 * - 精读：原文多色高亮/加粗/下划线/文字边框，右侧虚线条记笔记（Ctrl+P），整理词组后收入积累
 * - 作文：选考试类型 + 作文要求 → 本机 english-coach 批改 → 响铃 + 报告 → 继续修改与前后对比
 * - 积累：按时间/来源筛选全部积累单位，勾选若干条默写
 *
 * 数据全部经本机接口 /english-workbench/* 存到 $DSH_HOME/english-workbench/state.json。
 * 文案走 Client locale 服务，样式只引用 --dsw-alias-* 主题 token。
 */
window.__ModuleLoader__.load({
  id: '@dsh-local/view-e93d77d5-ce15-431c-ab0a-2ee629090452',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'dsh-english-workbench'
    const PANEL_ID = 'english-workbench'
    const API = '/english-workbench'

    /* ------------------------------------------------------------------ */
    /* 文案                                                                */
    /* ------------------------------------------------------------------ */

    const TEXT = {
      zh: {
        'app.title': '大学英语学习工作台',
        'tab.reading': '精读',
        'tab.essay': '作文',
        'tab.accumulation': '积累',
        'shell.back': '回到对话',
        'shell.loading': '正在读取本机资料…',
        'shell.retry': '重试',
        'shell.loadFailed': '读取失败：{error}',
        'shell.model': '模型 {model}',
        'shell.noModel': '未连接模型',
        'shell.coachReady': 'english-coach 就绪',
        'shell.coachMissing': '未找到 english-coach',
        'shell.storage': '数据保存在本机：{path}',
        'shell.saved': '已保存',

        'assistant.title': '小助手',
        'assistant.open': '小助手',
        'assistant.close': '关闭小助手',
        'assistant.placeholder': '问词汇、长难句、作文思路、翻译取舍…',
        'assistant.send': '发送',
        'assistant.thinking': '思考中…',
        'assistant.clear': '清空',
        'assistant.clearConfirm': '清空小助手对话？',
        'assistant.empty': '我是你的英语学习小助手。可以问词汇、长难句、作文思路，也可以让我解释刚才的批改。',
        'assistant.context': '带入当前内容',
        'assistant.contextLabel': '当前：{label}',
        'assistant.needInput': '先输入问题',
        'assistant.error': '小助手出错了：{error}',
        'assistant.noModel': '未连接模型，暂时不能使用小助手。',

        'reading.count': '{count} 篇',
        'reading.new': '新建精读',
        'reading.upload': '上传 docx / txt / pdf',
        'reading.empty': '还没有精读文章。新建一篇，或上传 docx/txt/pdf 提取文字。',
        'reading.untitled': '未命名文章',
        'reading.noSource': '未填来源',
        'reading.open': '打开',
        'reading.delete': '删除',
        'reading.deleteConfirm': '删除这篇精读文章？它的笔记和带进积累的条目会一起删除。',
        'reading.uploadHint': '支持 docx、txt、pdf；PDF 只对文字版有效，扫描件请直接粘贴。',
        'reading.extracting': '正在提取文字…',
        'reading.extracted': '已提取 {count} 字，接着补标题、来源和日期。',
        'reading.notes': '{count} 条笔记',

        'form.title': '标题',
        'form.titlePlaceholder': '例如：The Art of Slow Reading',
        'form.source': '来源',
        'form.sourcePlaceholder': '例如：The Economist · 2026-03',
        'form.date': '日期',
        'form.note': '备注（可选）',
        'form.notePlaceholder': '为什么选这篇、要达到什么目标',
        'form.text': '正文',
        'form.textPlaceholder': '粘贴或输入原文；上传文件会自动填进来。',
        'form.save': '保存',
        'form.saving': '保存中…',
        'form.cancel': '取消',
        'form.required': '标题、来源和正文都要填',
        'form.editMeta': '编辑文章信息',
        'form.optional': '可选',
        'form.emptyFile': '没有文件，直接写',
        'form.pickFile': '选择文件',

        'view.marksHint': '选中原文里的文字：可以加标记，或按 Ctrl+P 在右侧写笔记。',
        'mark.highlight': '高亮',
        'mark.bold': '加粗',
        'mark.underline': '下划线',
        'mark.box': '文字边框',
        'mark.clear': '清除标记',
        'mark.none': '先在原文里选中一段文字',
        'note.title': '笔记',
        'note.add': '写笔记',
        'note.placeholder': '这句话为什么重要、怎么翻译、结构怎么拆…',
        'note.hint': '选中文字后点这里，或按 Ctrl+P',
        'note.quote': '摘录',
        'note.empty': '还没有笔记。选中原文里的一句话，按 Ctrl+P 开始。',
        'note.save': '保存笔记',
        'note.delete': '删除笔记',
        'note.general': '不针对具体句子',
        'phrase.title': '词组与地道表达',
        'phrase.hint': '在左边原文里选中表达，点「填入选中文字」；也可以直接打字，整理好后收入积累。',
        'phrase.next': '下一步：整理表达',
        'phrase.back': '返回阅读',
        'phrase.fillSelection': '填入选中文字',
        'phrase.noSelection': '先在左边原文里选中一段文字',
        'phrase.add': '添加',
        'phrase.text': '英文词组 / 表达',
        'phrase.meaning': '中文意思',
        'phrase.kind.phrase': '词组',
        'phrase.kind.expression': '地道表达',
        'phrase.empty': '还没有整理词组与地道表达',
        'accumulate': '收入积累',
        'accumulate.done': '已收入积累：{count} 条',
        'accumulate.nothing': '这篇文章还没有整理词组',
        'accumulate.unchanged': '标签已更新，这次没有新增条目',

        'essay.count': '{count} 篇',
        'essay.new': '新建作文',
        'essay.empty': '还没有作文。选考试类型、填作文要求，再交给 english-coach 批改。',
        'essay.exam': '考试类型',
        'essay.prompt': '作文要求',
        'essay.promptPlaceholder': '题目、图表描述、书信要求…',
        'essay.title': '作文名（可选）',
        'essay.titlePlaceholder': '不填就用作文要求的第一行',
        'essay.text': '作文正文',
        'essay.textPlaceholder': '把你的作文贴进来',
        'essay.grade': '交给 english-coach 批改',
        'essay.regrade': '再批改这一版',
        'essay.grading': '批改中…已用 {seconds} 秒',
        'essay.gradeHint': '完整结果生成后会响铃并弹出报告。',
        'essay.open': '打开',
        'essay.delete': '删除',
        'essay.deleteConfirm': '删除这篇作文与它的报告？带进积累的条目也会删除。',
        'essay.needPrompt': '先填写作文要求',
        'essay.needText': '先写作文正文',
        'essay.typo.checking': '检查拼写…',
        'essay.typo.title': '先确认一下拼写',
        'essay.typo.intro': '这些词看起来像手滑打错。勾选后会用正确拼写生成新版本再批改；语法问题不会在这里询问。',
        'essay.typo.original': '原文',
        'essay.typo.correction': '建议改为',
        'essay.typo.confirm': '按勾选修正并批改',
        'essay.typo.skip': '保留原文批改',
        'essay.typo.selected': '已选 {count} 处',
        'essay.typo.fixes': '已确认的拼写修正',
        'essay.typo.checkFailed': '拼写预检失败，已直接批改',
        'essay.versions': '版本',
        'essay.version.n': '第 {n} 版',
        'essay.version.original': '原文',
        'essay.version.current': '当前',
        'essay.reports': '批改报告',
        'essay.report.title': '批改报告',
        'essay.report.open': '看报告',
        'essay.report.score': '分数',
        'essay.report.band': '档位',
        'essay.report.errors': '错误统计',
        'essay.report.severity.major': '严重',
        'essay.report.severity.moderate': '中等',
        'essay.report.severity.minor': '轻微',
        'essay.report.dimensions': '分项得分',
        'essay.report.summary': '总评',
        'essay.report.strengths': '写得好的地方',
        'essay.report.mechanics': '字数与格式',
        'essay.report.nextFocus': '下一篇重点练',
        'essay.report.improved': '优化后的全文',
        'essay.report.detail': '逐处修改',
        'essay.report.phrases': '好词好句',
        'essay.report.phrases.refresh': '按当前版本重新提取',
        'essay.report.phrases.refreshing': '提取中…',
        'essay.report.phrases.old': '这份报告对应旧版本；可以先按当前第 {n} 版重新提取词组，再收入积累。',
        'essay.report.phrases.fromVersion': '词组来自第 {n} 版',
        'essay.report.phrases.none': '这次没有可积累的词组',
        'essay.report.phrases.selected': '已选 {count} 条',
        'essay.report.phrases.select': '选择要积累的词组',
        'essay.report.phrases.refreshFailed': '重新提取失败：{error}',
        'essay.report.selectHint': '在范文里选中文字，点右侧按钮加入积累。',
        'essay.report.selectAction': '把选中文字加入好词好句',
        'essay.report.selectNone': '先在范文中选中一段文字',
        'essay.report.selectSave': '收入积累',
        'essay.report.selectKind': '类型',
        'essay.report.meaningPlaceholder': '中文意思（可选）',
        'essay.report.selectedText': '已选中',
        'essay.report.close': '关闭',
        'essay.report.created': '{time} · {model}',
        'essay.report.coach': '批改标准：本机 english-coach',
        'essay.report.none': '还没有报告',
        'essay.accumulate': '作文与好词好句收入积累',
        'essay.revision': '基于原文继续修改',
        'essay.revision.hint': '左边是原文，右边直接改；保存后成为新版本，旧报告保留，方便对比。',
        'essay.translation.revision.hint': '左边是你的初稿，右边继续改；保存后自动对比前后差异，旧报告保留。',
        'essay.revision.save': '保存为新版本',
        'essay.revision.saved': '已保存新版本',
        'essay.revision.compared': '已保存新版本，下面是对比',
        'essay.compare': '对比前后差异',
        'essay.compare.from': '对比基准',
        'essay.compare.to': '对比对象',
        'essay.compare.added': '新增',
        'essay.compare.removed': '删除',
        'essay.compare.same': '没有差异',
        'essay.latest': '最新',
        'essay.noReport': '还没批改',
        'essay.kind.writing': '作文',
        'essay.kind.translation': '翻译',
        'essay.newTranslation': '新建翻译',
        'essay.emptyTranslation': '还没有翻译。选择考试和方向，贴入原文，再写下你的译文。',
        'essay.translation.prompt': '翻译要求',
        'essay.translation.direction': '翻译方向',
        'essay.translation.zhEn': '中译英',
        'essay.translation.enZh': '英译中',
        'essay.translation.source': '翻译原文',
        'essay.translation.sourcePlaceholder': '把要翻译的中文或英文原文贴进来',
        'essay.translation.needSource': '先填写翻译原文',
        'essay.translation.needText': '先写下你的译文',
        'essay.translation.text': '我的译文',
        'essay.translation.textPlaceholder': '写下你的译文',
        'essay.translation.grade': '交给 english-coach 批改翻译',
        'essay.translation.regrade': '再批改这一版',
        'essay.translation.gradeHint': '完整结果生成后会响铃并弹出逐句报告。',
        'essay.translation.accumulate': '译文与好词好句收入积累',
        'essay.translation.title': '翻译名（可选）',
        'essay.report.translationTitle': '翻译批改报告',
        'essay.report.sentences': '逐句得分',
        'essay.report.sentenceN': '第 {n} 句',
        'essay.report.studentTranslation': '你的译文',
        'essay.report.sourceSentence': '原句',
        'essay.report.points': '评分点',
        'essay.report.translationNotes': '扣分说明',
        'essay.report.reference': '参考译文',
        'essay.version.draft': '初稿',
        'essay.translation.tag': '翻译',

        'acc.empty': '还没有积累。精读整理词组、作文批改后都能进来。',
        'acc.count': '{count} 条',
        'acc.filter.time': '时间',
        'acc.filter.source': '来源',
        'acc.time.all': '全部时间',
        'acc.time.7': '最近 7 天',
        'acc.time.30': '最近 30 天',
        'acc.time.90': '最近 90 天',
        'acc.source.all': '全部来源',
        'acc.selected': '已勾选 {count} 条',
        'acc.dictate': '开始默写',
        'acc.dictateHint': '勾选词组、地道表达或好词好句后可以默写；作文与报告条目用来回看。',
        'acc.dictateNothing': '作文归档条目不能默写，请勾选词组、地道表达或好词好句。',
        'acc.kind.phrase': '词组',
        'acc.kind.expression': '地道表达',
        'acc.kind.sentence': '好词好句',
        'acc.kind.essay': '作文 / 报告',
        'acc.openEssay': '打开这篇作文',
        'acc.remove': '删除',
        'acc.tag': '{name} · {source} · {date}',
        'acc.noMeaning': '没有填中文意思',
        'acc.filteredNone': '这个筛选下没有内容',
        'acc.deleteConfirm': '删除这条积累？',
        'acc.history': '默写记录',
        'acc.history.row': '{date} · 对 {correct}/{total}',

        'dict.title': '默写',
        'dict.hint': '看中文意思，把英文写出来；标点与大小写不敏感。',
        'dict.progress': '第 {index} / {total} 条',
        'dict.meaning': '中文意思',
        'dict.answer': '写下英文',
        'dict.check': '检查',
        'dict.next': '下一条',
        'dict.finish': '完成',
        'dict.correct': '正确',
        'dict.wrong': '再看一眼',
        'dict.answerIs': '正确写法',
        'dict.result': '这次默写对了 {correct} / {total} 条',
        'dict.emptyAnswer': '先写点什么',
        'dict.exit': '退出默写',
        'dict.noRecord': '还没有默写记录',

        'common.cancel': '取消',
        'common.close': '关闭',
        'common.delete': '删除',
        'common.save': '保存',
        'common.error': '出错了：{error}',
        'common.working': '处理中…',
        'common.back': '返回列表',
        'common.confirm': '确定',
        'common.justNow': '刚刚',
      },
      en: {
        'app.title': 'College English workbench',
        'tab.reading': 'Reading',
        'tab.essay': 'Essays',
        'tab.accumulation': 'Collection',
        'shell.back': 'Back to chat',
        'shell.loading': 'Loading your local data…',
        'shell.retry': 'Retry',
        'shell.loadFailed': 'Could not load: {error}',
        'shell.model': 'Model {model}',
        'shell.noModel': 'No model connected',
        'shell.coachReady': 'english-coach ready',
        'shell.coachMissing': 'english-coach not found',
        'shell.storage': 'Saved on this computer: {path}',
        'shell.saved': 'Saved',

        'assistant.title': 'Study assistant',
        'assistant.open': 'Assistant',
        'assistant.close': 'Close assistant',
        'assistant.placeholder': 'Ask about vocabulary, long sentences, essay ideas, translation choices…',
        'assistant.send': 'Send',
        'assistant.thinking': 'Thinking…',
        'assistant.clear': 'Clear',
        'assistant.clearConfirm': 'Clear the assistant conversation?',
        'assistant.empty': 'I am your English study assistant. Ask about vocabulary, long sentences, essay ideas, or the feedback you just received.',
        'assistant.context': 'Include current content',
        'assistant.contextLabel': 'Current: {label}',
        'assistant.needInput': 'Type a question first',
        'assistant.error': 'Assistant error: {error}',
        'assistant.noModel': 'No model connected; the assistant is unavailable.',

        'reading.count': '{count} article(s)',
        'reading.new': 'New reading',
        'reading.upload': 'Upload docx / txt / pdf',
        'reading.empty': 'No articles yet. Create one, or upload a docx/txt/pdf to extract its text.',
        'reading.untitled': 'Untitled article',
        'reading.noSource': 'No source',
        'reading.open': 'Open',
        'reading.delete': 'Delete',
        'reading.deleteConfirm': 'Delete this article? Its notes and the collection entries it produced are removed too.',
        'reading.uploadHint': 'docx, txt and pdf are supported; PDF only works for text-based files, so paste scanned pages instead.',
        'reading.extracting': 'Extracting text…',
        'reading.extracted': 'Extracted {count} characters — add the title, source and date.',
        'reading.notes': '{count} note(s)',

        'form.title': 'Title',
        'form.titlePlaceholder': 'e.g. The Art of Slow Reading',
        'form.source': 'Source',
        'form.sourcePlaceholder': 'e.g. The Economist · 2026-03',
        'form.date': 'Date',
        'form.note': 'Note (optional)',
        'form.notePlaceholder': 'Why this piece, and what you want from it',
        'form.text': 'Text',
        'form.textPlaceholder': 'Paste the original text, or upload a file to fill it in.',
        'form.save': 'Save',
        'form.saving': 'Saving…',
        'form.cancel': 'Cancel',
        'form.required': 'Title, source and text are all required',
        'form.editMeta': 'Edit article info',
        'form.optional': 'optional',
        'form.emptyFile': 'Write without a file',
        'form.pickFile': 'Choose file',

        'view.marksHint': 'Select text in the article to mark it, or press Ctrl+P to write a note on the right.',
        'mark.highlight': 'Highlight',
        'mark.bold': 'Bold',
        'mark.underline': 'Underline',
        'mark.box': 'Text box',
        'mark.clear': 'Clear marks',
        'mark.none': 'Select some text in the article first',
        'note.title': 'Notes',
        'note.add': 'Write a note',
        'note.placeholder': 'Why this sentence matters, how to translate it, how it is built…',
        'note.hint': 'Select text and click here, or press Ctrl+P',
        'note.quote': 'Quote',
        'note.empty': 'No notes yet. Select a sentence and press Ctrl+P to start.',
        'note.save': 'Save note',
        'note.delete': 'Delete note',
        'note.general': 'Not tied to a sentence',
        'phrase.title': 'Phrases and idiomatic expressions',
        'phrase.hint': 'Select an expression in the article and choose “Use selected text”, or type it in; add them to the collection when done.',
        'phrase.next': 'Next: collect phrases',
        'phrase.back': 'Back to reading',
        'phrase.fillSelection': 'Use selected text',
        'phrase.noSelection': 'Select some text in the article first',
        'phrase.add': 'Add',
        'phrase.text': 'English phrase / expression',
        'phrase.meaning': 'Meaning in Chinese',
        'phrase.kind.phrase': 'Phrase',
        'phrase.kind.expression': 'Idiomatic expression',
        'phrase.empty': 'No phrases collected yet',
        'accumulate': 'Send to collection',
        'accumulate.done': 'Sent to collection: {count}',
        'accumulate.nothing': 'This article has no collected phrases yet',
        'accumulate.unchanged': 'Tags updated; nothing new this time',

        'essay.count': '{count} essay(s)',
        'essay.new': 'New essay',
        'essay.empty': 'No essays yet. Pick the exam type, write the requirements, then let english-coach grade it.',
        'essay.exam': 'Exam type',
        'essay.prompt': 'Writing task',
        'essay.promptPlaceholder': 'Topic, chart description, letter requirements…',
        'essay.title': 'Essay name (optional)',
        'essay.titlePlaceholder': 'Defaults to the first line of the task',
        'essay.text': 'Your essay',
        'essay.textPlaceholder': 'Paste your essay here',
        'essay.grade': 'Grade with english-coach',
        'essay.regrade': 'Grade this version again',
        'essay.grading': 'Grading… {seconds}s',
        'essay.gradeHint': 'When the full result is ready, a chime plays and the report opens.',
        'essay.open': 'Open',
        'essay.delete': 'Delete',
        'essay.deleteConfirm': 'Delete this essay and its reports? Collection entries are removed too.',
        'essay.needPrompt': 'Fill in the writing task first',
        'essay.needText': 'Write the essay first',
        'essay.typo.checking': 'Checking spelling…',
        'essay.typo.title': 'Confirm a possible typo',
        'essay.typo.intro': 'These look like slips of the keyboard. Checked items will be corrected in a new version before grading; grammar issues are not asked about here.',
        'essay.typo.original': 'Original',
        'essay.typo.correction': 'Suggested',
        'essay.typo.confirm': 'Correct checked items and grade',
        'essay.typo.skip': 'Keep original and grade',
        'essay.typo.selected': '{count} selected',
        'essay.typo.fixes': 'Confirmed spelling fixes',
        'essay.typo.checkFailed': 'Spelling pre-check failed; grading the original text.',
        'essay.versions': 'Versions',
        'essay.version.n': 'Version {n}',
        'essay.version.original': 'Original',
        'essay.version.current': 'Current',
        'essay.reports': 'Reports',
        'essay.report.title': 'Grading report',
        'essay.report.open': 'View report',
        'essay.report.score': 'Score',
        'essay.report.band': 'Band',
        'essay.report.errors': 'Error counts',
        'essay.report.severity.major': 'Major',
        'essay.report.severity.moderate': 'Moderate',
        'essay.report.severity.minor': 'Minor',
        'essay.report.dimensions': 'Dimensions',
        'essay.report.summary': 'Overall',
        'essay.report.strengths': 'What works',
        'essay.report.mechanics': 'Word count and format',
        'essay.report.nextFocus': 'Practise next',
        'essay.report.improved': 'Improved full text',
        'essay.report.detail': 'Line-by-line fixes',
        'essay.report.phrases': 'Useful phrases',
        'essay.report.phrases.refresh': 'Re-extract from current version',
        'essay.report.phrases.refreshing': 'Extracting…',
        'essay.report.phrases.old': 'This report belongs to an older version. Re-extract phrases from version {n} before collecting them.',
        'essay.report.phrases.fromVersion': 'Phrases from version {n}',
        'essay.report.phrases.none': 'No phrases to collect this time',
        'essay.report.phrases.selected': '{count} selected',
        'essay.report.phrases.select': 'Choose phrases to collect',
        'essay.report.phrases.refreshFailed': 'Could not re-extract: {error}',
        'essay.report.selectHint': 'Select text in the model version, then use the button to collect it.',
        'essay.report.selectAction': 'Collect selected text',
        'essay.report.selectNone': 'Select some text in the model version first',
        'essay.report.selectSave': 'Add to collection',
        'essay.report.selectKind': 'Type',
        'essay.report.meaningPlaceholder': 'Meaning in Chinese (optional)',
        'essay.report.selectedText': 'Selected',
        'essay.report.close': 'Close',
        'essay.report.created': '{time} · {model}',
        'essay.report.coach': 'Rubric: local english-coach',
        'essay.report.none': 'No report yet',
        'essay.accumulate': 'Send essay and phrases to collection',
        'essay.revision': 'Revise from the original',
        'essay.revision.hint': 'The original stays on the left; edit on the right. Saving adds a version and keeps the old reports for comparison.',
        'essay.translation.revision.hint': 'Your draft is on the left; edit on the right. Saving compares the versions and keeps older reports.',
        'essay.revision.save': 'Save as new version',
        'essay.revision.saved': 'New version saved',
        'essay.revision.compared': 'New version saved — comparison below',
        'essay.compare': 'Compare versions',
        'essay.compare.from': 'Compare from',
        'essay.compare.to': 'Compare with',
        'essay.compare.added': 'Added',
        'essay.compare.removed': 'Removed',
        'essay.compare.same': 'No differences',
        'essay.latest': 'Latest',
        'essay.noReport': 'Not graded',
        'essay.kind.writing': 'Writing',
        'essay.kind.translation': 'Translation',
        'essay.newTranslation': 'New translation',
        'essay.emptyTranslation': 'No translations yet. Pick an exam and direction, paste the source, then write your translation.',
        'essay.translation.prompt': 'Translation brief',
        'essay.translation.direction': 'Direction',
        'essay.translation.zhEn': 'Chinese → English',
        'essay.translation.enZh': 'English → Chinese',
        'essay.translation.source': 'Source text',
        'essay.translation.sourcePlaceholder': 'Paste the Chinese or English source text here',
        'essay.translation.needSource': 'Add the source text first',
        'essay.translation.needText': 'Write your translation first',
        'essay.translation.text': 'My translation',
        'essay.translation.textPlaceholder': 'Write your translation here',
        'essay.translation.grade': 'Ask english-coach to grade the translation',
        'essay.translation.regrade': 'Regrade this version',
        'essay.translation.gradeHint': 'A chime and a sentence-by-sentence report appear once the full result is ready.',
        'essay.translation.accumulate': 'Add translation and phrases to the collection',
        'essay.translation.title': 'Translation name (optional)',
        'essay.report.translationTitle': 'Translation report',
        'essay.report.sentences': 'Sentence-by-sentence',
        'essay.report.sentenceN': 'Sentence {n}',
        'essay.report.studentTranslation': 'Your translation',
        'essay.report.sourceSentence': 'Source',
        'essay.report.points': 'Scoring points',
        'essay.report.translationNotes': 'Score notes',
        'essay.report.reference': 'Reference translation',
        'essay.version.draft': 'Draft',
        'essay.translation.tag': 'Translation',

        'acc.empty': 'Nothing collected yet. Reading phrases and graded essays land here.',
        'acc.count': '{count} item(s)',
        'acc.filter.time': 'Time',
        'acc.filter.source': 'Source',
        'acc.time.all': 'All time',
        'acc.time.7': 'Last 7 days',
        'acc.time.30': 'Last 30 days',
        'acc.time.90': 'Last 90 days',
        'acc.source.all': 'All sources',
        'acc.selected': '{count} selected',
        'acc.dictate': 'Start dictation',
        'acc.dictateHint': 'Tick phrases, expressions or sentences to dictate them; essays and reports are for review only.',
        'acc.dictateNothing': 'Essay archive entries cannot be dictated. Tick phrases, expressions or sentences instead.',
        'acc.kind.phrase': 'Phrase',
        'acc.kind.expression': 'Expression',
        'acc.kind.sentence': 'Sentence',
        'acc.kind.essay': 'Essay / report',
        'acc.openEssay': 'Open this essay',
        'acc.remove': 'Delete',
        'acc.tag': '{name} · {source} · {date}',
        'acc.noMeaning': 'No Chinese meaning',
        'acc.filteredNone': 'Nothing matches this filter',
        'acc.deleteConfirm': 'Delete this collection item?',
        'acc.history': 'Dictation history',
        'acc.history.row': '{date} · {correct}/{total} correct',

        'dict.title': 'Dictation',
        'dict.hint': 'Read the Chinese meaning and write the English; punctuation and case are ignored.',
        'dict.progress': '{index} / {total}',
        'dict.meaning': 'Meaning',
        'dict.answer': 'Write the English',
        'dict.check': 'Check',
        'dict.next': 'Next',
        'dict.finish': 'Finish',
        'dict.correct': 'Correct',
        'dict.wrong': 'Almost — look again',
        'dict.answerIs': 'Correct answer',
        'dict.result': 'You got {correct} of {total} right',
        'dict.emptyAnswer': 'Write something first',
        'dict.exit': 'Leave dictation',
        'dict.noRecord': 'No dictation records yet',

        'common.cancel': 'Cancel',
        'common.close': 'Close',
        'common.delete': 'Delete',
        'common.save': 'Save',
        'common.error': 'Something went wrong: {error}',
        'common.working': 'Working…',
        'common.back': 'Back to list',
        'common.confirm': 'OK',
        'common.justNow': 'just now',
      },
    }

    let translate = (key) => key
    let onLocaleChange = null
    /** Client layout 服务（主导航）；没有时「回到对话」按钮就不出现动作。 */
    let layoutService = null

    /** 取一条文案并替换 {name} 占位符。 */
    function t(key, params) {
      const template = translate(key)
      if (params === undefined) return String(template)
      return String(template).replace(/\{(\w+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
      )
    }

    /* ------------------------------------------------------------------ */
    /* 小工具                                                              */
    /* ------------------------------------------------------------------ */

    const cx = (...values) => values.filter(Boolean).join(' ')

    function formatDate(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      const pad = (n) => String(n).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    function todayString() {
      const now = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    }

    function formatScore(score) {
      const value = Number(score?.value) || 0
      const max = Number(score?.max) || 0
      const shown = Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10)
      return max > 0 ? `${shown}/${max}` : shown
    }

    function countErrors(report) {
      const counts = { major: 0, moderate: 0, minor: 0 }
      for (const error of report?.errors ?? []) {
        if (counts[error.severity] !== undefined) counts[error.severity] += 1
      }
      return counts
    }

    /** 把文本切成可比对的词块（保留空白，diff 读起来才自然）。 */
    function tokenize(text) {
      return String(text ?? '').match(/\s+|[\p{L}\p{N}']+|[^\s\p{L}\p{N}']/gu) ?? []
    }

    /** 词级差异：same / add / del，界面据此标新增与删除。 */
    function wordDiff(before, after) {
      const left = tokenize(before)
      const right = tokenize(after)
      const rows = left.length + 1
      const columns = right.length + 1
      const table = new Uint32Array(rows * columns)
      for (let i = left.length - 1; i >= 0; i -= 1) {
        for (let j = right.length - 1; j >= 0; j -= 1) {
          table[i * columns + j] =
            left[i] === right[j]
              ? table[(i + 1) * columns + j + 1] + 1
              : Math.max(table[(i + 1) * columns + j], table[i * columns + j + 1])
        }
      }
      const segments = []
      const push = (type, text) => {
        const last = segments[segments.length - 1]
        if (last && last.type === type) last.text += text
        else segments.push({ type, text })
      }
      let i = 0
      let j = 0
      while (i < left.length && j < right.length) {
        if (left[i] === right[j]) {
          push('same', left[i])
          i += 1
          j += 1
        } else if (table[(i + 1) * columns + j] >= table[i * columns + j + 1]) {
          push('del', left[i])
          i += 1
        } else {
          push('add', right[j])
          j += 1
        }
      }
      while (i < left.length) {
        push('del', left[i])
        i += 1
      }
      while (j < right.length) {
        push('add', right[j])
        j += 1
      }
      return segments
    }

    /** 默写比对口径：忽略大小写、标点与多余空格。 */
    function normalizeAnswer(text) {
      return String(text ?? '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s']/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    }

    /** 完整结果出来时响一声：两个上行的短音，不需要音频文件。 */
    function createChime() {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return null
        const context = new Audio()
        if (context.state === 'suspended') void context.resume()
        return context
      } catch {
        return null
      }
    }

    function playChime(context) {
      if (!context) return
      try {
        const start = context.currentTime
        for (let index = 0; index < 2; index += 1) {
          const at = start + index * 0.17
          const oscillator = context.createOscillator()
          const gain = context.createGain()
          oscillator.type = 'sine'
          oscillator.frequency.value = index === 0 ? 880 : 1174.66
          gain.gain.setValueAtTime(0.0001, at)
          gain.gain.exponentialRampToValueAtTime(0.16, at + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
          oscillator.connect(gain)
          gain.connect(context.destination)
          oscillator.start(at)
          oscillator.stop(at + 0.55)
        }
      } catch {
        /* 浏览器不给声音就算了，报告照常弹出 */
      }
    }

    /** 从阅读区里取出选区对应的字符坐标。 */
    function readSelection(container) {
      if (!container) return null
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null
      const range = selection.getRangeAt(0)
      if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) return null
      const before = document.createRange()
      before.selectNodeContents(container)
      before.setEnd(range.startContainer, range.startOffset)
      const start = before.toString().length
      const length = range.toString().length
      if (length <= 0) return null
      return { start, end: start + length, text: range.toString() }
    }

    /* ------------------------------------------------------------------ */
    /* 数据访问                                                            */
    /* ------------------------------------------------------------------ */

    function useWorkbench() {
      const [data, setData] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')

      const load = useCallback(async () => {
        try {
          const response = await fetch(`${API}/state`, { headers: { accept: 'application/json' }, cache: 'no-store' })
          const payload = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`)
          setData(payload)
          setError('')
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }, [])

      useEffect(() => {
        void load()
      }, [load])

      const call = useCallback(async (path, body) => {
        const response = await fetch(`${API}${path}`, {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          body: JSON.stringify(body ?? {}),
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`)
        if (payload.state) {
          setData((current) => (current ? { ...current, state: payload.state } : current))
        }
        return payload
      }, [])

      const upload = useCallback(async (file) => {
        const response = await fetch(`${API}/upload`, {
          method: 'POST',
          headers: { accept: 'application/json', 'x-ew-filename': encodeURIComponent(file.name) },
          body: file,
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`)
        return payload
      }, [])

      const say = useCallback((message) => {
        setNotice(message)
      }, [])

      useEffect(() => {
        if (!notice) return undefined
        const timer = window.setTimeout(() => setNotice(''), 4000)
        return () => window.clearTimeout(timer)
      }, [notice])

      return { data, error, notice, load, call, upload, say }
    }

    /* ------------------------------------------------------------------ */
    /* 通用控件                                                            */
    /* ------------------------------------------------------------------ */

    function Button({ children, variant, size, ...rest }) {
      return h(
        'button',
        {
          type: 'button',
          ...rest,
          className: cx('ew-btn', variant ? `is-${variant}` : '', size ? `ew-btn--${size}` : '', rest.className),
        },
        children,
      )
    }

    function Field({ label, hint, children }) {
      return h(
        'label',
        { className: 'ew-field' },
        h('span', { className: 'ew-field-label' }, label, hint ? h('em', null, ` · ${hint}`) : null),
        children,
      )
    }

    function Dialog({ title, children, footer, onClose, wide }) {
      useEffect(() => {
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onClose])
      return h(
        'div',
        {
          className: 'ew-overlay',
          role: 'presentation',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) onClose()
          },
        },
        h(
          'div',
          { className: cx('ew-dialog', wide ? 'is-wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
          h(
            'header',
            { className: 'ew-dialog-head' },
            h('h2', { className: 'ew-dialog-title' }, title),
            h(
              Button,
              { className: 'ew-icon-btn', 'aria-label': t('common.close'), onClick: onClose },
              '×',
            ),
          ),
          h('div', { className: 'ew-dialog-body' }, children),
          footer ? h('footer', { className: 'ew-dialog-foot' }, footer) : null,
        ),
      )
    }

    function Empty({ text }) {
      return h('p', { className: 'ew-empty' }, text)
    }

    function Tag({ children, tone }) {
      return h('span', { className: cx('ew-tag', tone ? `is-${tone}` : '') }, children)
    }

    /* ------------------------------------------------------------------ */
    /* 精读：表单                                                          */
    /* ------------------------------------------------------------------ */

    function ArticleForm({ initial, call, upload, say, onDone, onCancel }) {
      const [form, setForm] = useState(() => ({
        id: initial?.id ?? '',
        title: initial?.title ?? '',
        source: initial?.source ?? '',
        date: initial?.date || todayString(),
        note: initial?.note ?? '',
        text: initial?.text ?? '',
        marks: initial?.marks ?? [],
        notes: initial?.notes ?? [],
        phrases: initial?.phrases ?? [],
      }))
      const [busy, setBusy] = useState(false)
      const [extracting, setExtracting] = useState(false)
      const [error, setError] = useState('')
      const fileRef = useRef(null)

      const update = (patch) => setForm((current) => ({ ...current, ...patch }))

      const pickFile = async (event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        setExtracting(true)
        setError('')
        try {
          const payload = await upload(file)
          setForm((current) => ({
            ...current,
            text: payload.text,
            title: current.title || file.name.replace(/\.[^.]+$/, ''),
          }))
          say(payload.warning ? `${t('reading.extracted', { count: payload.text.length })} ${payload.warning}` : t('reading.extracted', { count: payload.text.length }))
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setExtracting(false)
        }
      }

      const submit = async (event) => {
        event.preventDefault()
        if (!form.title.trim() || !form.source.trim() || !form.text.trim()) {
          setError(t('form.required'))
          return
        }
        setBusy(true)
        setError('')
        try {
          const payload = await call('/article/save', { article: form })
          onDone(payload.article)
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setBusy(false)
        }
      }

      return h(
        'form',
        { className: 'ew-page ew-form', onSubmit: submit },
        h(
          'div',
          { className: 'ew-form-head' },
          h('h2', { className: 'ew-page-title' }, initial ? t('form.editMeta') : t('reading.new')),
          h('span', { className: 'ew-grow' }),
          h(
            Button,
            { onClick: onCancel },
            t('form.cancel'),
          ),
        ),
        h(
          'div',
          { className: 'ew-form-grid' },
          h(Field, { label: t('form.title') }, h('input', {
            className: 'ew-input',
            value: form.title,
            placeholder: t('form.titlePlaceholder'),
            onChange: (event) => update({ title: event.target.value }),
          })),
          h(Field, { label: t('form.source') }, h('input', {
            className: 'ew-input',
            value: form.source,
            placeholder: t('form.sourcePlaceholder'),
            onChange: (event) => update({ source: event.target.value }),
          })),
          h(Field, { label: t('form.date') }, h('input', {
            className: 'ew-input',
            type: 'date',
            value: form.date,
            onChange: (event) => update({ date: event.target.value }),
          })),
        ),
        h(Field, { label: t('form.note'), hint: t('form.optional') }, h('textarea', {
          className: 'ew-textarea',
          rows: 2,
          value: form.note,
          placeholder: t('form.notePlaceholder'),
          onChange: (event) => update({ note: event.target.value }),
        })),
        h(
          'div',
          { className: 'ew-upload-row' },
          h(
            Button,
            { onClick: () => fileRef.current?.click(), disabled: extracting },
            extracting ? t('reading.extracting') : `📄 ${t('reading.upload')}`,
          ),
          h('input', {
            ref: fileRef,
            type: 'file',
            accept: '.txt,.md,.docx,.pdf',
            hidden: true,
            onChange: pickFile,
          }),
          h('span', { className: 'ew-muted' }, t('reading.uploadHint')),
        ),
        h(Field, { label: t('form.text') }, h('textarea', {
          className: 'ew-textarea ew-textarea--article',
          rows: 16,
          value: form.text,
          placeholder: t('form.textPlaceholder'),
          onChange: (event) => update({ text: event.target.value }),
        })),
        error ? h('p', { className: 'ew-alert' }, error) : null,
        h(
          'div',
          { className: 'ew-form-foot' },
          h(
            Button,
            { variant: 'primary', onClick: submit, disabled: busy },
            busy ? t('form.saving') : t('form.save'),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 精读：原文标记与笔记                                                */
    /* ------------------------------------------------------------------ */

    const HIGHLIGHT_CLASS = ['ew-hl-0', 'ew-hl-1', 'ew-hl-2', 'ew-hl-3']

    /** 按标记与高亮范围切段：每段的字符区间拿到覆盖它的全部样式。 */
    function buildSegments(text, marks, focusRange) {
      const points = new Set([0, text.length])
      for (const mark of marks) {
        points.add(Math.max(0, Math.min(text.length, mark.start)))
        points.add(Math.max(0, Math.min(text.length, mark.end)))
      }
      if (focusRange) {
        points.add(Math.max(0, Math.min(text.length, focusRange.start)))
        points.add(Math.max(0, Math.min(text.length, focusRange.end)))
      }
      const ordered = Array.from(points).sort((a, b) => a - b)
      const segments = []
      for (let index = 0; index < ordered.length - 1; index += 1) {
        const start = ordered[index]
        const end = ordered[index + 1]
        if (end <= start) continue
        const covering = marks.filter((mark) => mark.start <= start && mark.end >= end)
        const highlight = covering.find((mark) => mark.type === 'highlight')
        const focused = focusRange ? focusRange.start <= start && focusRange.end >= end : false
        segments.push({
          start,
          end,
          text: text.slice(start, end),
          bold: covering.some((mark) => mark.type === 'bold'),
          underline: covering.some((mark) => mark.type === 'underline'),
          box: covering.some((mark) => mark.type === 'box'),
          color: highlight ? Math.max(0, Math.min(3, Number(highlight.color) || 0)) : -1,
          focused,
        })
      }
      return segments
    }

    function ArticleView({ article, call, say, onEdit, onBack }) {
      const [pending, setPending] = useState(null)
      const [focusRange, setFocusRange] = useState(null)
      const [selection, setSelection] = useState(null)
      const [busy, setBusy] = useState('')
      const [phraseDraft, setPhraseDraft] = useState({ text: '', meaning: '', kind: 'phrase' })
      const [step, setStep] = useState('read')
      const [error, setError] = useState('')
      const textRef = useRef(null)
      const noteRef = useRef(null)
      const phraseInputRef = useRef(null)

      const segments = useMemo(
        () => buildSegments(article.text, article.marks, focusRange),
        [article.text, article.marks, focusRange],
      )

      const trackSelection = () => {
        const found = readSelection(textRef.current)
        setSelection(found ? { start: found.start, end: found.end, text: found.text } : null)
      }

      const saveArticle = async (patch, note) => {
        setBusy('save')
        setError('')
        try {
          await call('/article/save', { article: { ...article, ...patch } })
          if (note) say(note)
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setBusy('')
        }
      }

      const applyMark = (type) => {
        const range = readSelection(textRef.current)
        if (!range) {
          say(t('mark.none'))
          return
        }
        let marks = article.marks.slice()
        // 同一种标记再点一次就是取消；跨段落的部分重叠也一并收掉
        const same = marks.filter((mark) => mark.type === type && mark.start < range.end && mark.end > range.start)
        marks = same.length
          ? marks.filter((mark) => !same.includes(mark))
          : marks.concat({ type, start: range.start, end: range.end })
        void saveArticle({ marks })
      }

      const applyHighlight = (color) => {
        const range = readSelection(textRef.current)
        if (!range) {
          say(t('mark.none'))
          return
        }
        const overlapping = article.marks.filter(
          (mark) => mark.type === 'highlight' && mark.start < range.end && mark.end > range.start,
        )
        const onlyThis =
          overlapping.length === 1 &&
          overlapping[0].start === range.start &&
          overlapping[0].end === range.end &&
          Number(overlapping[0].color) === color
        let marks = article.marks.filter((mark) => !overlapping.includes(mark))
        if (!onlyThis) marks = marks.concat({ type: 'highlight', start: range.start, end: range.end, color })
        void saveArticle({ marks })
      }

      const clearMarks = () => {
        const range = readSelection(textRef.current)
        if (!range) {
          say(t('mark.none'))
          return
        }
        const marks = article.marks.filter((mark) => mark.end <= range.start || mark.start >= range.end)
        void saveArticle({ marks })
      }

      const startNote = (range) => {
        const target = range ?? readSelection(textRef.current)
        setPending({
          start: target?.start ?? 0,
          end: target?.end ?? 0,
          quote: target?.text ?? '',
          text: '',
        })
        window.setTimeout(() => noteRef.current?.focus(), 0)
      }

      useEffect(() => {
        const onKey = (event) => {
          if (!(event.ctrlKey || event.metaKey)) return
          if (String(event.key).toLowerCase() !== 'p') return
          const target = event.target
          if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
          const range = readSelection(textRef.current)
          if (!range) {
            say(t('mark.none'))
            return
          }
          event.preventDefault()
          event.stopPropagation()
          startNote(range)
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [article.id])

      const saveNote = async () => {
        if (!pending) return
        const text = pending.text.trim()
        if (!text) return
        const notes = article.notes.concat({
          text,
          quote: pending.quote,
          start: pending.start,
          end: pending.end,
        })
        setPending(null)
        await saveArticle({ notes }, t('shell.saved'))
      }

      const removeNote = async (id) => {
        await saveArticle({ notes: article.notes.filter((note) => note.id !== id) })
      }

      const showNote = (note) => {
        if (note.end <= note.start) {
          setFocusRange(null)
          return
        }
        setFocusRange({ start: note.start, end: note.end })
        window.setTimeout(() => setFocusRange(null), 2200)
      }

      const goPhraseStep = () => {
        setStep('phrases')
        window.setTimeout(() => phraseInputRef.current?.focus(), 0)
      }

      const fillFromSelection = () => {
        const range = readSelection(textRef.current)
        if (!range) {
          say(t('phrase.noSelection'))
          return
        }
        setPhraseDraft((current) => ({ ...current, text: range.text.trim() }))
        window.setTimeout(() => phraseInputRef.current?.focus(), 0)
      }

      const addPhrase = async () => {
        const text = phraseDraft.text.trim()
        if (!text) return
        const phrases = article.phrases.concat({ text, meaning: phraseDraft.meaning.trim(), kind: phraseDraft.kind })
        setPhraseDraft({ text: '', meaning: '', kind: phraseDraft.kind })
        await saveArticle({ phrases })
      }

      const removePhrase = async (index) => {
        const phrases = article.phrases.slice()
        phrases.splice(index, 1)
        await saveArticle({ phrases })
      }

      const accumulate = async () => {
        if (!article.phrases.length) {
          say(t('accumulate.nothing'))
          return
        }
        setBusy('accumulate')
        setError('')
        try {
          const payload = await call('/article/accumulate', { id: article.id })
          say(payload.added > 0 ? t('accumulate.done', { count: payload.added }) : t('accumulate.unchanged'))
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setBusy('')
        }
      }

      const noteColumn = h(
        'aside',
        { className: 'ew-notes', 'aria-label': t('note.title') },
        h(
          'div',
          { className: 'ew-notes-head' },
          h('h3', null, t('note.title')),
          h(
            Button,
            { size: 'sm', onClick: () => startNote(selection) },
            `✎ ${t('note.add')}`,
          ),
        ),
        h('p', { className: 'ew-hint' }, selection ? `${t('note.quote')}: “${selection.text.slice(0, 90)}”` : t('note.hint')),
        pending
          ? h(
              'div',
              { className: 'ew-note-pending' },
              pending.quote
                ? h('p', { className: 'ew-note-quote' }, `“${pending.quote.slice(0, 160)}”`)
                : h('p', { className: 'ew-muted' }, t('note.general')),
              h('textarea', {
                ref: noteRef,
                className: 'ew-textarea',
                rows: 5,
                value: pending.text,
                placeholder: t('note.placeholder'),
                onChange: (event) => setPending({ ...pending, text: event.target.value }),
                onKeyDown: (event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                    event.preventDefault()
                    void saveNote()
                  }
                },
              }),
              h(
                'div',
                { className: 'ew-row-end' },
                h(Button, { onClick: () => setPending(null) }, t('form.cancel')),
                h(Button, { variant: 'primary', onClick: saveNote }, t('note.save')),
              ),
            )
          : null,
        article.notes.length
          ? h(
              'ul',
              { className: 'ew-note-list' },
              article.notes
                .slice()
                .reverse()
                .map((note) =>
                  h(
                    'li',
                    { key: note.id, className: 'ew-note' },
                    note.quote
                      ? h('button', { type: 'button', className: 'ew-note-quote is-link', onClick: () => showNote(note) }, `“${note.quote.slice(0, 160)}”`)
                      : null,
                    h('p', { className: 'ew-note-text' }, note.text),
                    h(
                      'div',
                      { className: 'ew-note-meta' },
                      h('span', null, formatDate(note.createdAt)),
                      h(
                        'button',
                        { type: 'button', className: 'ew-link-btn', onClick: () => removeNote(note.id) },
                        t('note.delete'),
                      ),
                    ),
                  ),
                ),
            )
          : h(Empty, { text: t('note.empty') }),
      )

      return h(
        'div',
        { className: 'ew-page ew-article' },
        h(
          'div',
          { className: 'ew-article-head' },
          h(
            'div',
            { className: 'ew-article-title-row' },
            h(Button, { size: 'sm', onClick: onBack }, `← ${t('common.back')}`),
            h('h2', { className: 'ew-page-title' }, article.title || t('reading.untitled')),
            h('span', { className: 'ew-grow' }),
            h(Button, { size: 'sm', onClick: onEdit }, t('form.editMeta')),
            h(
              Button,
              { size: 'sm', onClick: step === 'read' ? goPhraseStep : () => setStep('read') },
              step === 'read' ? `→ ${t('phrase.next')}` : `← ${t('phrase.back')}`,
            ),
            h(
              Button,
              { size: 'sm', variant: 'primary', onClick: accumulate, disabled: busy === 'accumulate' },
              busy === 'accumulate' ? t('common.working') : t('accumulate'),
            ),
          ),
          h(
            'div',
            { className: 'ew-meta' },
            article.source ? h(Tag, null, article.source) : h(Tag, { tone: 'muted' }, t('reading.noSource')),
            h(Tag, { tone: 'muted' }, article.date),
            h(Tag, { tone: 'muted' }, t('reading.notes', { count: article.notes.length })),
          ),
          article.note ? h('p', { className: 'ew-article-note' }, article.note) : null,
        ),
        error ? h('p', { className: 'ew-alert' }, error) : null,
        h(
          'div',
          { className: 'ew-toolbar' },
          h('span', { className: 'ew-toolbar-label' }, t('mark.highlight')),
          [0, 1, 2, 3].map((color) =>
            h('button', {
              key: color,
              type: 'button',
              className: cx('ew-swatch', `ew-hl-${color}`),
              title: t('mark.highlight'),
              'aria-label': `${t('mark.highlight')} ${color + 1}`,
              onMouseDown: (event) => event.preventDefault(),
              onClick: () => applyHighlight(color),
            }),
          ),
          h('span', { className: 'ew-toolbar-sep' }),
          h('button', {
            type: 'button',
            className: 'ew-tool-btn',
            title: t('mark.bold'),
            onMouseDown: (event) => event.preventDefault(),
            onClick: () => applyMark('bold'),
          }, h('strong', null, 'B')),
          h('button', {
            type: 'button',
            className: 'ew-tool-btn',
            title: t('mark.underline'),
            onMouseDown: (event) => event.preventDefault(),
            onClick: () => applyMark('underline'),
          }, h('u', null, 'U')),
          h('button', {
            type: 'button',
            className: 'ew-tool-btn',
            title: t('mark.box'),
            onMouseDown: (event) => event.preventDefault(),
            onClick: () => applyMark('box'),
          }, h('span', { className: 'ew-tool-box' }, 'A')),
          h('span', { className: 'ew-toolbar-sep' }),
          h(
            Button,
            {
              size: 'sm',
              onMouseDown: (event) => event.preventDefault(),
              onClick: clearMarks,
            },
            t('mark.clear'),
          ),
          h(
            Button,
            {
              size: 'sm',
              variant: 'primary',
              onMouseDown: (event) => event.preventDefault(),
              onClick: () => startNote(selection),
            },
            `✎ ${t('note.add')}`,
          ),
          h('span', { className: 'ew-grow' }),
          h('span', { className: 'ew-hint' }, t('view.marksHint')),
        ),
        h(
          'div',
          { className: 'ew-split' },
          h(
            'section',
            { className: 'ew-reader-wrap' },
            h(
              'div',
              {
                className: 'ew-reader',
                ref: textRef,
                onMouseUp: trackSelection,
                onKeyUp: trackSelection,
              },
              segments.map((segment) =>
                h(
                  'span',
                  {
                    key: `${segment.start}-${segment.end}`,
                    className: cx(
                      segment.bold ? 'ew-mark-bold' : '',
                      segment.underline ? 'ew-mark-underline' : '',
                      segment.box ? 'ew-mark-box' : '',
                      segment.color >= 0 ? HIGHLIGHT_CLASS[segment.color] : '',
                      segment.focused ? 'ew-seg-focus' : '',
                    ),
                  },
                  segment.text,
                ),
              ),
            ),
            step === 'phrases'
              ? h(
              'section',
              { className: 'ew-phrases' },
              h(
                'div',
                { className: 'ew-section-head' },
                h('h3', null, t('phrase.title')),
                h('span', { className: 'ew-hint' }, t('phrase.hint')),
              ),
              article.phrases.length
                ? h(
                    'ul',
                    { className: 'ew-phrase-list' },
                    article.phrases.map((phrase, index) =>
                      h(
                        'li',
                        { key: `${phrase.text}-${index}`, className: 'ew-phrase' },
                        h(Tag, { tone: phrase.kind === 'expression' ? 'brand' : 'muted' },
                          phrase.kind === 'expression' ? t('phrase.kind.expression') : t('phrase.kind.phrase')),
                        h('span', { className: 'ew-phrase-text' }, phrase.text),
                        phrase.meaning ? h('span', { className: 'ew-phrase-meaning' }, phrase.meaning) : null,
                        h(
                          'button',
                          { type: 'button', className: 'ew-link-btn', onClick: () => removePhrase(index) },
                          t('common.delete'),
                        ),
                      ),
                    ),
                  )
                : h(Empty, { text: t('phrase.empty') }),
              h(
                'div',
                { className: 'ew-phrase-form' },
                h('input', {
                  ref: phraseInputRef,
                  className: 'ew-input',
                  value: phraseDraft.text,
                  placeholder: t('phrase.text'),
                  onChange: (event) => setPhraseDraft({ ...phraseDraft, text: event.target.value }),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void addPhrase()
                    }
                  },
                }),
                h('input', {
                  className: 'ew-input',
                  value: phraseDraft.meaning,
                  placeholder: t('phrase.meaning'),
                  onChange: (event) => setPhraseDraft({ ...phraseDraft, meaning: event.target.value }),
                }),
                h(
                  'select',
                  {
                    className: 'ew-select',
                    value: phraseDraft.kind,
                    onChange: (event) => setPhraseDraft({ ...phraseDraft, kind: event.target.value }),
                  },
                  h('option', { value: 'phrase' }, t('phrase.kind.phrase')),
                  h('option', { value: 'expression' }, t('phrase.kind.expression')),
                ),
                h(Button, { onClick: fillFromSelection }, t('phrase.fillSelection')),
                h(Button, { variant: 'primary', onClick: addPhrase }, t('phrase.add')),
              ),
            )
              : null,
          ),
          noteColumn,
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 精读：列表                                                          */
    /* ------------------------------------------------------------------ */

    function ReadingTab({ data, call, upload, say, onViewArticle }) {
      const [mode, setMode] = useState('list')
      const [current, setCurrent] = useState('')
      const [error, setError] = useState('')
      const articles = data.state.articles

      const openArticle = (id) => {
        setCurrent(id)
        setMode('view')
        onViewArticle?.(id)
      }

      if (mode === 'new') {
        return h(ArticleForm, {
          call,
          upload,
          say,
          onCancel: () => {
            setMode('list')
            onViewArticle?.(null)
          },
          onDone: (article) => {
            openArticle(article.id)
            say(t('shell.saved'))
          },
        })
      }

      if (mode === 'edit') {
        const article = articles.find((row) => row.id === current)
        if (!article) {
          return h(
            'div',
            { className: 'ew-page' },
            h(Empty, { text: t('reading.empty') }),
            h(Button, { onClick: () => setMode('list') }, t('common.back')),
          )
        }
        return h(ArticleForm, {
          initial: article,
          call,
          upload,
          say,
          onCancel: () => setMode('view'),
          onDone: (saved) => {
            setCurrent(saved.id)
            setMode('view')
            say(t('shell.saved'))
          },
        })
      }

      if (mode === 'view') {
        const article = articles.find((row) => row.id === current)
        if (!article) {
          return h(
            'div',
            { className: 'ew-page' },
            h(Empty, { text: t('reading.empty') }),
            h(Button, { onClick: () => setMode('list') }, t('common.back')),
          )
        }
        return h(ArticleView, {
          article,
          call,
          say,
          onBack: () => {
            setMode('list')
            onViewArticle?.(null)
          },
          onEdit: () => setMode('edit'),
        })
      }

      const remove = async (id) => {
        if (!window.confirm(t('reading.deleteConfirm'))) return
        try {
          await call('/article/delete', { id })
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }

      return h(
        'div',
        { className: 'ew-page' },
        h(
          'div',
          { className: 'ew-page-head' },
          h('h2', { className: 'ew-page-title' }, t('tab.reading')),
          h('span', { className: 'ew-muted' }, t('reading.count', { count: articles.length })),
          h('span', { className: 'ew-grow' }),
          h(
            Button,
            {
              variant: 'primary',
              onClick: () => {
                setMode('new')
                onViewArticle?.(null)
              },
            },
            `+ ${t('reading.new')}`,
          ),
        ),
        error ? h('p', { className: 'ew-alert' }, error) : null,
        articles.length
          ? h(
              'ul',
              { className: 'ew-card-list' },
              articles.map((article) =>
                h(
                  'li',
                  { key: article.id, className: 'ew-card' },
                  h(
                    'div',
                    { className: 'ew-card-main' },
                    h('h3', { className: 'ew-card-title' }, article.title || t('reading.untitled')),
                    h(
                      'div',
                      { className: 'ew-meta' },
                      h(Tag, null, article.source || t('reading.noSource')),
                      h(Tag, { tone: 'muted' }, article.date),
                      h(Tag, { tone: 'muted' }, t('reading.notes', { count: article.notes.length })),
                      article.phrases.length ? h(Tag, { tone: 'brand' }, `${t('phrase.title')} ${article.phrases.length}`) : null,
                    ),
                    article.note ? h('p', { className: 'ew-card-note' }, article.note) : null,
                  ),
                  h(
                    'div',
                    { className: 'ew-card-actions' },
                    h(Button, { size: 'sm', onClick: () => openArticle(article.id) }, t('reading.open')),
                    h(Button, { size: 'sm', variant: 'danger', onClick: () => remove(article.id) }, t('reading.delete')),
                  ),
                ),
              ),
            )
          : h(Empty, { text: t('reading.empty') }),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 作文：批改报告                                                      */
    /* ------------------------------------------------------------------ */

    function SeverityStats({ report }) {
      const counts = countErrors(report)
      const rows = [
        ['major', 'ew-sev-major'],
        ['moderate', 'ew-sev-moderate'],
        ['minor', 'ew-sev-minor'],
      ]
      return h(
        'div',
        { className: 'ew-sev-row' },
        rows.map(([severity, className]) =>
          h(
            'div',
            { key: severity, className: cx('ew-sev', className) },
            h('span', { className: 'ew-sev-count' }, String(counts[severity])),
            h('span', { className: 'ew-sev-label' }, t(`essay.report.severity.${severity}`)),
          ),
        ),
      )
    }

    function TypoDialog({ typos, onConfirm, onSkip, onClose }) {
      const [checked, setChecked] = useState(() => typos.map(() => true))
      const chosen = typos.filter((_, index) => checked[index])
      const footer = h(
        'div',
        { className: 'ew-row-end' },
        h('span', { className: 'ew-hint' }, t('essay.typo.selected', { count: chosen.length })),
        h(Button, { onClick: onSkip }, t('essay.typo.skip')),
        h(
          Button,
          { variant: 'primary', onClick: () => onConfirm(chosen), disabled: !chosen.length },
          t('essay.typo.confirm'),
        ),
      )
      return h(
        Dialog,
        { title: `⚠ ${t('essay.typo.title')}`, onClose, footer, wide: true },
        h('p', { className: 'ew-hint' }, t('essay.typo.intro')),
        h(
          'ul',
          { className: 'ew-typo-list' },
          typos.map((typo, index) =>
            h(
              'li',
              { key: `${typo.start}-${typo.original}`, className: 'ew-typo' },
              h('input', {
                type: 'checkbox',
                checked: Boolean(checked[index]),
                onChange: () =>
                  setChecked((rows) => rows.map((value, rowIndex) => (rowIndex === index ? !value : value))),
                'aria-label': typo.original,
              }),
              h(
                'div',
                { className: 'ew-typo-main' },
                h(
                  'p',
                  { className: 'ew-typo-change' },
                  h('span', { className: 'ew-typo-bad' }, typo.original),
                  h('span', { className: 'ew-typo-arrow' }, '→'),
                  h('span', { className: 'ew-typo-good' }, typo.correction),
                ),
                typo.context
                  ? h('p', { className: 'ew-typo-context' }, typo.context)
                  : null,
                typo.reason ? h('p', { className: 'ew-typo-reason' }, typo.reason) : null,
              ),
            ),
          ),
        ),
      )
    }

    function ReportDialog({ report, essay, call, say, onClose }) {
      const isTranslation = report.kind === 'translation'
      const latestVersion = essay.versions[essay.versions.length - 1]
      const latestVersionIndex = essay.versions.length
      const [accumulating, setAccumulating] = useState(false)
      const [error, setError] = useState('')
      const [refreshing, setRefreshing] = useState(false)
      const [phraseError, setPhraseError] = useState('')
      const [phraseVersion, setPhraseVersion] = useState(report.versionId || latestVersion?.id || '')
      const [selectionDraft, setSelectionDraft] = useState(null)
      const [selectionError, setSelectionError] = useState('')
      const [selectionBusy, setSelectionBusy] = useState(false)
      const improvedRef = useRef(null)
      const [phraseRows, setPhraseRows] = useState(() =>
        (report.phrases ?? []).map((phrase, index) => ({ ...phrase, key: phrase.id || `p-${index}`, selected: true })),
      )
      const phraseVersionIndex = Math.max(
        0,
        essay.versions.findIndex((row) => row.id === phraseVersion),
      )
      const selectedPhrases = phraseRows
        .filter((phrase) => phrase.selected)
        .map(({ key, selected, ...phrase }) => phrase)
      const reportIsOld = Boolean(report.versionId && latestVersion?.id && report.versionId !== latestVersion.id)

      const refreshPhrases = async () => {
        if (!latestVersion) return
        setRefreshing(true)
        setPhraseError('')
        try {
          const payload = await call('/essay/phrases', { id: essay.id, versionId: latestVersion.id })
          const rows = (payload.phrases ?? []).map((phrase, index) => ({
            ...phrase,
            key: phrase.id || `p-${Date.now()}-${index}`,
            selected: true,
          }))
          setPhraseRows(rows)
          setPhraseVersion(payload.versionId || latestVersion.id)
          say(t('essay.report.phrases.fromVersion', { n: latestVersionIndex }))
        } catch (err) {
          setPhraseError(t('essay.report.phrases.refreshFailed', { error: err instanceof Error ? err.message : String(err) }))
        } finally {
          setRefreshing(false)
        }
      }

      const accumulate = async () => {
        setAccumulating(true)
        setError('')
        try {
          const payload = await call('/essay/accumulate', {
            id: essay.id,
            reportId: report.id,
            phrases: selectedPhrases,
          })
          say(payload.added > 0 ? t('accumulate.done', { count: payload.added }) : t('accumulate.unchanged'))
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setAccumulating(false)
        }
      }

      const grabImprovedSelection = () => {
        const range = readSelection(improvedRef.current)
        if (!range) {
          setSelectionError(t('essay.report.selectNone'))
          return
        }
        const text = range.text.trim()
        if (!text) {
          setSelectionError(t('essay.report.selectNone'))
          return
        }
        setSelectionError('')
        setSelectionDraft({
          text,
          meaning: '',
          kind: /[.!?。！？]/u.test(text) || text.split(/\s+/u).length > 5 ? 'sentence' : 'phrase',
        })
      }

      const saveImprovedSelection = async () => {
        if (!selectionDraft) return
        setSelectionBusy(true)
        setSelectionError('')
        try {
          const payload = await call('/essay/unit', {
            id: essay.id,
            reportId: report.id,
            text: selectionDraft.text,
            meaning: selectionDraft.meaning,
            kind: selectionDraft.kind,
          })
          say(payload.added > 0 ? t('accumulate.done', { count: payload.added }) : t('accumulate.unchanged'))
          setSelectionDraft(null)
        } catch (err) {
          setSelectionError(err instanceof Error ? err.message : String(err))
        } finally {
          setSelectionBusy(false)
        }
      }
      const footer = h(
        'div',
        { className: 'ew-row-end' },
        error ? h('span', { className: 'ew-alert-inline' }, error) : null,
        h(Button, { onClick: onClose }, t('essay.report.close')),
        h(Button, { variant: 'primary', onClick: accumulate, disabled: accumulating }, t(isTranslation ? 'essay.translation.accumulate' : 'essay.accumulate')),
      )
      return h(
        Dialog,
        { title: t(isTranslation ? 'essay.report.translationTitle' : 'essay.report.title'), onClose, footer, wide: true },
        h(
          'div',
          { className: 'ew-report' },
          h(
            'div',
            { className: 'ew-report-top' },
            h(
              'div',
              { className: 'ew-score' },
              h('span', { className: 'ew-score-value' }, formatScore(report.score)),
              h('span', { className: 'ew-score-label' }, t('essay.report.score')),
            ),
            h(
              'div',
              { className: 'ew-band' },
              report.score.band ? h('strong', null, report.score.band) : null,
              report.score.bandLabel ? h('span', null, report.score.bandLabel) : null,
            ),
            h(
              'div',
              { className: 'ew-report-meta' },
              h('span', null, t('essay.report.created', { time: formatDate(report.createdAt), model: report.model || report.coach })),
              h('span', null, t('essay.report.coach')),
            ),
          ),
          report.typoFixes?.length
            ? h(
                'section',
                { className: 'ew-report-block' },
                h('h4', { className: 'ew-report-h' }, t('essay.typo.fixes')),
                h(
                  'ul',
                  { className: 'ew-bullets' },
                  report.typoFixes.map((item, index) =>
                    h('li', { key: index }, `${item.original} → ${item.correction}`),
                  ),
                ),
              )
            : null,
          h('h4', { className: 'ew-report-h' }, t('essay.report.errors')),
          h(SeverityStats, { report }),
          report.dimensions.length
            ? h(
                'div',
                { className: 'ew-dims' },
                report.dimensions.map((dimension) =>
                  h(
                    'div',
                    { key: `${dimension.key}-${dimension.label}`, className: 'ew-dim' },
                    h(
                      'div',
                      { className: 'ew-dim-head' },
                      h('span', null, dimension.label || dimension.key),
                      h('span', { className: 'ew-dim-score' }, `${dimension.score}/${dimension.max}`),
                    ),
                    h(
                      'div',
                      { className: 'ew-bar' },
                      h('i', {
                        style: { width: `${Math.max(0, Math.min(100, dimension.max > 0 ? (dimension.score / dimension.max) * 100 : 0))}%` },
                      }),
                    ),
                    dimension.comment ? h('p', { className: 'ew-dim-comment' }, dimension.comment) : null,
                  ),
                ),
              )
            : null,
          report.summary ? h('p', { className: 'ew-report-summary' }, report.summary) : null,
          isTranslation && report.sentences?.length
            ? h(
                'section',
                { className: 'ew-report-block' },
                h('h4', { className: 'ew-report-h' }, t('essay.report.sentences')),
                h(
                  'ul',
                  { className: 'ew-sentence-list' },
                  report.sentences.map((sentence, index) =>
                    h(
                      'li',
                      { key: index, className: 'ew-sentence' },
                      h(
                        'div',
                        { className: 'ew-sentence-head' },
                        h('span', { className: 'ew-sentence-no' }, t('essay.report.sentenceN', { n: index + 1 })),
                        h('span', { className: 'ew-sentence-score' }, `${sentence.score}/${sentence.max}`),
                      ),
                      sentence.source
                        ? h('p', { className: 'ew-sentence-source' }, sentence.source)
                        : null,
                      h(
                        'p',
                        { className: 'ew-sentence-answer' },
                        h('em', null, `${t('essay.report.studentTranslation')}: `),
                        sentence.translation || '—',
                      ),
                      sentence.points.length
                        ? h(
                            'div',
                            { className: 'ew-sentence-points' },
                            h('span', { className: 'ew-sentence-points-label' }, t('essay.report.points')),
                            sentence.points.map((point, pointIndex) =>
                              h('span', { key: pointIndex, className: 'ew-sentence-point' }, point),
                            ),
                          )
                        : null,
                      sentence.comment ? h('p', { className: 'ew-sentence-comment' }, sentence.comment) : null,
                    ),
                  ),
                ),
              )
            : null,
          report.strengths.length
            ? h(
                'section',
                { className: 'ew-report-block' },
                h('h4', { className: 'ew-report-h' }, t('essay.report.strengths')),
                h('ul', { className: 'ew-bullets' }, report.strengths.map((item, index) => h('li', { key: index }, item))),
              )
            : null,
          report.errors.length
            ? h(
                'section',
                { className: 'ew-report-block' },
                h('h4', { className: 'ew-report-h' }, t('essay.report.detail')),
                h(
                  'ul',
                  { className: 'ew-error-list' },
                  report.errors.map((item, index) =>
                    h(
                      'li',
                      { key: index, className: cx('ew-error', `is-${item.severity}`) },
                      h(
                        'div',
                        { className: 'ew-error-head' },
                        h('span', { className: cx('ew-dot', `is-${item.severity}`) }),
                        h('span', { className: 'ew-error-sev' }, t(`essay.report.severity.${item.severity}`)),
                        h('span', { className: 'ew-error-cat' }, item.category),
                      ),
                      item.original ? h('p', { className: 'ew-error-original' }, item.original) : null,
                      item.correction ? h('p', { className: 'ew-error-correction' }, `→ ${item.correction}`) : null,
                      item.reason ? h('p', { className: 'ew-error-reason' }, item.reason) : null,
                    ),
                  ),
                ),
              )
            : null,
          report.nextFocus
            ? h('section', { className: 'ew-report-block' },
                h('h4', { className: 'ew-report-h' }, t('essay.report.nextFocus')),
                h('p', { className: 'ew-next-focus' }, report.nextFocus),
              )
            : null,
          report.wordNote || report.wordCount
            ? h(
                'section',
                { className: 'ew-report-block' },
                h('h4', { className: 'ew-report-h' }, t(isTranslation ? 'essay.report.translationNotes' : 'essay.report.mechanics')),
                h(
                  'p',
                  { className: 'ew-mechanics' },
                  report.wordCount ? `${report.wordCount} words · ` : '',
                  report.wordNote || '',
                ),
              )
            : null,
          h(
            'section',
            { className: 'ew-report-block' },
            h(
              'div',
              { className: 'ew-phrase-head' },
              h('h4', { className: 'ew-report-h' }, t('essay.report.phrases')),
              h(
                Button,
                { size: 'sm', onClick: refreshPhrases, disabled: refreshing || !latestVersion },
                refreshing ? t('essay.report.phrases.refreshing') : t('essay.report.phrases.refresh'),
              ),
            ),
            reportIsOld
              ? h('p', { className: 'ew-hint' }, t('essay.report.phrases.old', { n: latestVersionIndex }))
              : null,
            phraseRows.length
              ? h(
                  'ul',
                  { className: 'ew-phrase-list' },
                  phraseRows.map((phrase, index) =>
                    h(
                      'label',
                      {
                        key: phrase.key || index,
                        className: cx('ew-phrase', 'ew-phrase-pick', phrase.selected ? 'is-picked' : ''),
                      },
                      h('input', {
                        type: 'checkbox',
                        checked: phrase.selected,
                        onChange: () =>
                          setPhraseRows((rows) =>
                            rows.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, selected: !row.selected } : row,
                            ),
                          ),
                        'aria-label': t('essay.report.phrases.select'),
                      }),
                      h('span', { className: 'ew-phrase-text' }, phrase.text),
                      phrase.meaning ? h('span', { className: 'ew-phrase-meaning' }, phrase.meaning) : null,
                    ),
                  ),
                )
              : h(Empty, { text: t('essay.report.phrases.none') }),
            h(
              'div',
              { className: 'ew-phrase-foot' },
              h('span', { className: 'ew-hint' }, t('essay.report.phrases.selected', { count: selectedPhrases.length })),
              phraseVersionIndex >= 0
                ? h('span', { className: 'ew-hint' }, t('essay.report.phrases.fromVersion', { n: phraseVersionIndex + 1 }))
                : null,
            ),
            phraseError ? h('p', { className: 'ew-alert' }, phraseError) : null,
          ),
          report.improved
            ? h(
                'details',
                { className: 'ew-report-block', open: true },
                h('summary', { className: 'ew-report-h' }, t(isTranslation ? 'essay.report.reference' : 'essay.report.improved')),
                h(
                  'div',
                  { className: 'ew-improved-tools' },
                  h('span', { className: 'ew-hint' }, t('essay.report.selectHint')),
                  h(
                    Button,
                    {
                      size: 'sm',
                      onMouseDown: (event) => event.preventDefault(),
                      onClick: grabImprovedSelection,
                    },
                    t('essay.report.selectAction'),
                  ),
                ),
                h('pre', { className: 'ew-improved', ref: improvedRef }, report.improved),
                selectionError ? h('p', { className: 'ew-alert' }, selectionError) : null,
                selectionDraft
                  ? h(
                      'div',
                      { className: 'ew-improved-pick' },
                      h(
                        'p',
                        { className: 'ew-improved-quote' },
                        h('strong', null, `${t('essay.report.selectedText')}：`),
                        selectionDraft.text,
                      ),
                      h(
                        'div',
                        { className: 'ew-improved-pick-fields' },
                        h('input', {
                          className: 'ew-input',
                          value: selectionDraft.meaning,
                          placeholder: t('essay.report.meaningPlaceholder'),
                          onChange: (event) =>
                            setSelectionDraft({ ...selectionDraft, meaning: event.target.value }),
                        }),
                        h(
                          'select',
                          {
                            className: 'ew-select',
                            value: selectionDraft.kind,
                            onChange: (event) =>
                              setSelectionDraft({ ...selectionDraft, kind: event.target.value }),
                            'aria-label': t('essay.report.selectKind'),
                          },
                          h('option', { value: 'phrase' }, t('phrase.kind.phrase')),
                          h('option', { value: 'expression' }, t('phrase.kind.expression')),
                          h('option', { value: 'sentence' }, t('acc.kind.sentence')),
                        ),
                        h(Button, { size: 'sm', onClick: () => setSelectionDraft(null) }, t('form.cancel')),
                        h(
                          Button,
                          { size: 'sm', variant: 'primary', onClick: saveImprovedSelection, disabled: selectionBusy },
                          selectionBusy ? t('common.working') : t('essay.report.selectSave'),
                        ),
                      ),
                    )
                  : null,
              )
            : null,
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 作文：差异对比                                                      */
    /* ------------------------------------------------------------------ */

    function DiffView({ before, after }) {
      const segments = useMemo(() => wordDiff(before, after), [before, after])
      const changed = segments.some((segment) => segment.type !== 'same')
      if (!changed) return h(Empty, { text: t('essay.compare.same') })
      return h(
        'div',
        { className: 'ew-diff' },
        h(
          'div',
          { className: 'ew-diff-legend' },
          h('span', { className: 'ew-diff-add' }, `+ ${t('essay.compare.added')}`),
          h('span', { className: 'ew-diff-del' }, `− ${t('essay.compare.removed')}`),
        ),
        h(
          'p',
          { className: 'ew-diff-body' },
          segments.map((segment, index) =>
            h(
              'span',
              {
                key: index,
                className:
                  segment.type === 'add' ? 'ew-diff-add' : segment.type === 'del' ? 'ew-diff-del' : undefined,
              },
              segment.text,
            ),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 作文：详情                                                          */
    /* ------------------------------------------------------------------ */

    function EssayView({ essay, data, call, say, onBack }) {
      const isTranslation = essay.kind === 'translation'
      const exams = isTranslation ? data.translationExams : data.exams
      const [versionIndex, setVersionIndex] = useState(Math.max(0, essay.versions.length - 1))
      const [openReport, setOpenReport] = useState('')
      const [grading, setGrading] = useState(false)
      const [checking, setChecking] = useState(false)
      const [typoPrompt, setTypoPrompt] = useState(null)
      const [elapsed, setElapsed] = useState(0)
      const [error, setError] = useState('')
      const [mode, setMode] = useState('read')
      const [revision, setRevision] = useState('')
      const [compareFrom, setCompareFrom] = useState(0)
      const [compareTo, setCompareTo] = useState(Math.max(0, essay.versions.length - 1))
      const chimeRef = useRef(null)

      const exam = exams?.[essay.exam] ?? { label: essay.exam, max: isTranslation ? 15 : 20 }
      const version = essay.versions[Math.min(versionIndex, essay.versions.length - 1)] ?? essay.versions[0]
      const latestReport = essay.reports[0] ?? null
      const shownReport = essay.reports.find((row) => row.id === openReport) ?? null
      const direction = data.translationDirections?.[essay.direction] ?? data.translationDirections?.['zh-en']
      const versionLabel = (index) =>
        index === 0
          ? t(isTranslation ? 'essay.version.draft' : 'essay.version.original')
          : t('essay.version.n', { n: index + 1 })

      useEffect(() => {
        if (!grading) return undefined
        const started = Date.now()
        setElapsed(0)
        const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 500)
        return () => window.clearInterval(timer)
      }, [grading])

      useEffect(() => {
        setVersionIndex(Math.max(0, essay.versions.length - 1))
        setCompareTo(Math.max(0, essay.versions.length - 1))
      }, [essay.id, essay.versions.length])

      const runGrade = async (corrections = []) => {
        setError('')
        setGrading(true)
        chimeRef.current = chimeRef.current ?? createChime()
        try {
          const payload = await call('/essay/grade', { id: essay.id, versionId: version.id, corrections })
          playChime(chimeRef.current)
          if (payload.report) setOpenReport(payload.report.id)
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        } finally {
          setGrading(false)
        }
      }

      const grade = async () => {
        if (!version) return
        setError('')
        setChecking(true)
        try {
          const precheck = await call('/essay/precheck', { id: essay.id, versionId: version.id })
          if (Array.isArray(precheck.typos) && precheck.typos.length) {
            setTypoPrompt(precheck.typos)
            return
          }
        } catch {
          say(t('essay.typo.checkFailed'))
        } finally {
          setChecking(false)
        }
        await runGrade([])
      }

      const saveRevision = async () => {
        if (!revision.trim()) return
        setError('')
        const from = essay.versions.length - 1
        try {
          await call('/essay/revision', { id: essay.id, text: revision })
          setCompareFrom(from)
          setCompareTo(from + 1)
          setMode('compare')
          setRevision('')
          say(t('essay.revision.compared'))
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }

      const remove = async () => {
        if (!window.confirm(t('essay.deleteConfirm'))) return
        try {
          await call('/essay/delete', { id: essay.id })
          onBack()
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }

      const head = h(
        'div',
        { className: 'ew-article-head' },
        h(
          'div',
          { className: 'ew-article-title-row' },
          h(Button, { size: 'sm', onClick: onBack }, `← ${t('common.back')}`),
          h('h2', { className: 'ew-page-title' }, essay.title || firstLine(isTranslation ? essay.sourceText : essay.prompt) || `${exam.label} ${t(isTranslation ? 'essay.kind.translation' : 'tab.essay')}`),
          h('span', { className: 'ew-grow' }),
          h(Button, { size: 'sm', variant: 'danger', onClick: remove }, t('essay.delete')),
        ),
        h(
          'div',
          { className: 'ew-meta' },
          isTranslation ? h(Tag, { tone: 'brand' }, t('essay.translation.tag')) : null,
          h(Tag, { tone: isTranslation ? 'muted' : 'brand' }, exam.label),
          isTranslation && direction ? h(Tag, { tone: 'muted' }, direction.label) : null,
          h(Tag, { tone: 'muted' }, formatDate(essay.createdAt)),
          latestReport ? h(Tag, { tone: 'success' }, `${t('essay.report.score')} ${formatScore(latestReport.score)}`) : h(Tag, { tone: 'muted' }, t('essay.noReport')),
          h(Tag, { tone: 'muted' }, `${t('essay.versions')} ${essay.versions.length}`),
        ),
      )

      const task = isTranslation
        ? h(
            'section',
            { className: 'ew-task' },
            h('h4', { className: 'ew-report-h' }, t('essay.translation.source')),
            h('pre', { className: 'ew-source-text' }, essay.sourceText),
            essay.prompt
              ? h(
                  'div',
                  { className: 'ew-task-extra' },
                  h('h4', { className: 'ew-report-h' }, t('essay.translation.prompt')),
                  h('p', null, essay.prompt),
                )
              : null,
          )
        : essay.prompt
          ? h(
              'section',
              { className: 'ew-task' },
              h('h4', { className: 'ew-report-h' }, t('essay.prompt')),
              h('p', null, essay.prompt),
            )
          : null

      const versions = h(
        'div',
        { className: 'ew-version-bar' },
        h('span', { className: 'ew-muted' }, t('essay.versions')),
        essay.versions.map((row, index) =>
          h(
            'button',
            {
              key: row.id,
              type: 'button',
              className: cx('ew-chip', index === versionIndex ? 'is-on' : ''),
              onClick: () => setVersionIndex(index),
            },
            versionLabel(index),
            index === essay.versions.length - 1 ? ` · ${t('essay.latest')}` : '',
          ),
        ),
      )

      const actions = h(
        'div',
        { className: 'ew-actions' },
        h(
          Button,
          { variant: 'primary', onClick: grade, disabled: grading || checking || !version },
          checking
            ? t('essay.typo.checking')
            : grading
              ? t('essay.grading', { seconds: elapsed })
              : latestReport
                ? t(isTranslation ? 'essay.translation.regrade' : 'essay.regrade')
                : t(isTranslation ? 'essay.translation.grade' : 'essay.grade'),
        ),
        h(
          Button,
          {
            onClick: () => {
              setRevision(version?.text ?? '')
              setMode('revise')
            },
            disabled: grading,
          },
          t('essay.revision'),
        ),
        h(Button, { onClick: () => setMode('compare'), disabled: grading || essay.versions.length < 2 }, t('essay.compare')),
        h('span', { className: 'ew-grow' }),
        latestReport
          ? h(Button, { onClick: () => setOpenReport(latestReport.id) }, t('essay.report.open'))
          : null,
      )

      const reportList = h(
        'aside',
        { className: 'ew-reports' },
        h('h3', { className: 'ew-section-title' }, t('essay.reports')),
        essay.reports.length
          ? h(
              'ul',
              { className: 'ew-report-list' },
              essay.reports.map((report) =>
                h(
                  'li',
                  { key: report.id, className: 'ew-report-item' },
                  h(
                    'button',
                    { type: 'button', className: 'ew-report-item-btn', onClick: () => setOpenReport(report.id) },
                    h('span', { className: 'ew-report-item-score' }, formatScore(report.score)),
                    h('span', { className: 'ew-report-item-meta' }, report.score.band || t('essay.report.band')),
                    h(SeverityStats, { report }),
                    h('span', { className: 'ew-report-item-time' }, formatDate(report.createdAt)),
                  ),
                ),
              ),
            )
          : h(Empty, { text: t('essay.report.none') }),
      )

      let body
      if (mode === 'revise') {
        body = h(
          'section',
          { className: 'ew-revise' },
          h('p', { className: 'ew-hint' }, t(isTranslation ? 'essay.translation.revision.hint' : 'essay.revision.hint')),
          h(
            'div',
            { className: 'ew-split is-even' },
            h(
              'div',
              { className: 'ew-pane' },
              h('h4', { className: 'ew-pane-title' }, versionLabel(0)),
              h('pre', { className: 'ew-pane-text' }, essay.versions[0]?.text ?? ''),
            ),
            h(
              'div',
              { className: 'ew-pane' },
              h('h4', { className: 'ew-pane-title' }, t('essay.version.current')),
              h('textarea', {
                className: 'ew-textarea ew-textarea--article',
                rows: 22,
                value: revision,
                onChange: (event) => setRevision(event.target.value),
              }),
            ),
          ),
          h(
            'div',
            { className: 'ew-row-end' },
            h(Button, { onClick: () => setMode('read') }, t('form.cancel')),
            h(Button, { variant: 'primary', onClick: saveRevision }, t('essay.revision.save')),
          ),
        )
      } else if (mode === 'compare') {
        body = h(
          'section',
          { className: 'ew-compare' },
          h(
            'div',
            { className: 'ew-compare-bar' },
            h('span', { className: 'ew-muted' }, t('essay.compare.from')),
            h(
              'select',
              {
                className: 'ew-select',
                value: compareFrom,
                onChange: (event) => setCompareFrom(Number(event.target.value)),
              },
              essay.versions.map((row, index) =>
                h('option', { key: row.id, value: index }, index === 0 ? t('essay.version.original') : t('essay.version.n', { n: index + 1 })),
              ),
            ),
            h('span', { className: 'ew-muted' }, t('essay.compare.to')),
            h(
              'select',
              {
                className: 'ew-select',
                value: compareTo,
                onChange: (event) => setCompareTo(Number(event.target.value)),
              },
              essay.versions.map((row, index) =>
                h('option', { key: row.id, value: index }, index === 0 ? t('essay.version.original') : t('essay.version.n', { n: index + 1 })),
              ),
            ),
            h('span', { className: 'ew-grow' }),
            h(Button, { onClick: () => setMode('read') }, t('common.back')),
          ),
          h(DiffView, {
            before: essay.versions[compareFrom]?.text ?? '',
            after: essay.versions[compareTo]?.text ?? '',
          }),
        )
      } else {
        body = h(
          'div',
          { className: 'ew-split' },
          h(
            'section',
            { className: 'ew-pane' },
            versions,
            h('pre', { className: 'ew-pane-text ew-essay-text' }, version?.text ?? ''),
            h('p', { className: 'ew-hint' }, t(isTranslation ? 'essay.translation.gradeHint' : 'essay.gradeHint')),
          ),
          reportList,
        )
      }

      return h(
        'div',
        { className: 'ew-page ew-essay' },
        head,
        error ? h('p', { className: 'ew-alert' }, error) : null,
        task,
        actions,
        body,
        typoPrompt
          ? h(TypoDialog, {
              typos: typoPrompt,
              onClose: () => setTypoPrompt(null),
              onSkip: () => {
                setTypoPrompt(null)
                void runGrade([])
              },
              onConfirm: (chosen) => {
                setTypoPrompt(null)
                void runGrade(chosen)
              },
            })
          : null,
        shownReport
          ? h(ReportDialog, {
              report: shownReport,
              essay,
              call,
              say,
              onClose: () => setOpenReport(''),
            })
          : null,
      )
    }

    function firstLine(text) {
      return String(text ?? '').split('\n').map((line) => line.trim()).find(Boolean) ?? ''
    }

    /* ------------------------------------------------------------------ */
    /* 作文：列表与新建                                                    */
    /* ------------------------------------------------------------------ */

    function EssayTab({ data, call, say, initialOpen, onOpened, onViewEssay }) {
      const [mode, setMode] = useState('list')
      const [current, setCurrent] = useState('')
      const [kind, setKind] = useState('writing')
      const [error, setError] = useState('')
      const allEssays = data.state.essays
      const essays = allEssays.filter((essay) => (essay.kind || 'writing') === kind)
      const [form, setForm] = useState({
        kind: 'writing',
        exam: 'kaoyan',
        direction: 'zh-en',
        prompt: '',
        title: '',
        sourceText: '',
        text: '',
      })

      // 从「积累」里点开某篇作文/翻译时，直接进它的详情
      useEffect(() => {
        if (!initialOpen) return
        const target = allEssays.find((row) => row.id === initialOpen)
        if (target?.kind === 'translation') setKind('translation')
        setCurrent(initialOpen)
        setMode('view')
        onViewEssay?.(initialOpen)
        onOpened?.()
      }, [initialOpen, onOpened])

      const openEssay = (id) => {
        setCurrent(id)
        setMode('view')
        onViewEssay?.(id)
      }

      const create = async () => {
        if (form.kind === 'writing' && !form.prompt.trim()) {
          setError(t('essay.needPrompt'))
          return
        }
        if (form.kind === 'translation' && !form.sourceText.trim()) {
          setError(t('essay.translation.needSource'))
          return
        }
        if (!form.text.trim()) {
          setError(t(form.kind === 'translation' ? 'essay.translation.needText' : 'essay.needText'))
          return
        }
        setError('')
        try {
          const payload = await call('/essay/save', { essay: form })
          setForm({ ...form, prompt: '', title: '', sourceText: '', text: '' })
          setKind(form.kind)
          openEssay(payload.essay.id)
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }

      const remove = async (id) => {
        if (!window.confirm(t('essay.deleteConfirm'))) return
        try {
          await call('/essay/delete', { id })
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }

      if (mode === 'view') {
        const essay = essays.find((row) => row.id === current)
        if (!essay) {
          return h(
            'div',
            { className: 'ew-page' },
            h(Empty, { text: t('essay.empty') }),
            h(Button, { onClick: () => setMode('list') }, t('common.back')),
          )
        }
        return h(EssayView, {
          essay,
          data,
          call,
          say,
          onBack: () => {
            setMode('list')
            onViewEssay?.(null)
          },
        })
      }

      if (mode === 'new') {
        const formExams = form.kind === 'translation' ? data.translationExams : data.exams
        const directions = data.translationDirections ?? {}
        return h(
          'form',
          {
            className: 'ew-page ew-form',
            onSubmit: (event) => {
              event.preventDefault()
              void create()
            },
          },
          h(
            'div',
            { className: 'ew-form-head' },
            h('h2', { className: 'ew-page-title' }, t(form.kind === 'translation' ? 'essay.newTranslation' : 'essay.new')),
            h('span', { className: 'ew-grow' }),
            h(Button, { onClick: () => setMode('list') }, t('form.cancel')),
          ),
          h(
            'div',
            { className: 'ew-kind-switch' },
            h(
              'button',
              {
                type: 'button',
                className: cx('ew-chip', form.kind === 'writing' ? 'is-on' : ''),
                onClick: () => setForm({ ...form, kind: 'writing' }),
              },
              t('essay.kind.writing'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: cx('ew-chip', form.kind === 'translation' ? 'is-on' : ''),
                onClick: () => setForm({ ...form, kind: 'translation' }),
              },
              t('essay.kind.translation'),
            ),
          ),
          h(
            'div',
            { className: 'ew-exam-row' },
            h('span', { className: 'ew-field-label' }, t('essay.exam')),
            Object.values(formExams ?? {}).map((entry) =>
              h(
                'button',
                {
                  key: entry.key,
                  type: 'button',
                  className: cx('ew-chip', form.exam === entry.key ? 'is-on' : ''),
                  onClick: () => setForm({ ...form, exam: entry.key }),
                },
                `${entry.label} · ${entry.max}`,
              ),
            ),
          ),
          form.kind === 'translation'
            ? h(
                'div',
                { className: 'ew-direction-row' },
                h('span', { className: 'ew-field-label' }, t('essay.translation.direction')),
                Object.values(directions).map((entry) =>
                  h(
                    'button',
                    {
                      key: entry.key,
                      type: 'button',
                      className: cx('ew-chip', form.direction === entry.key ? 'is-on' : ''),
                      onClick: () => setForm({ ...form, direction: entry.key }),
                    },
                    t(entry.key === 'zh-en' ? 'essay.translation.zhEn' : 'essay.translation.enZh'),
                  ),
                ),
              )
            : null,
          form.kind === 'translation'
            ? h(Field, { label: t('essay.translation.source') }, h('textarea', {
                className: 'ew-textarea ew-textarea--source',
                rows: 6,
                value: form.sourceText,
                placeholder: t('essay.translation.sourcePlaceholder'),
                onChange: (event) => setForm({ ...form, sourceText: event.target.value }),
              }))
            : h(Field, { label: t('essay.prompt') }, h('textarea', {
                className: 'ew-textarea',
                rows: 4,
                value: form.prompt,
                placeholder: t('essay.promptPlaceholder'),
                onChange: (event) => setForm({ ...form, prompt: event.target.value }),
              })),
          h(Field, { label: t(form.kind === 'translation' ? 'essay.translation.title' : 'essay.title'), hint: t('form.optional') }, h('input', {
            className: 'ew-input',
            value: form.title,
            placeholder: t('essay.titlePlaceholder'),
            onChange: (event) => setForm({ ...form, title: event.target.value }),
          })),
          h(Field, { label: t(form.kind === 'translation' ? 'essay.translation.text' : 'essay.text') }, h('textarea', {
            className: 'ew-textarea ew-textarea--article',
            rows: 16,
            value: form.text,
            placeholder: t(form.kind === 'translation' ? 'essay.translation.textPlaceholder' : 'essay.textPlaceholder'),
            onChange: (event) => setForm({ ...form, text: event.target.value }),
          })),
          error ? h('p', { className: 'ew-alert' }, error) : null,
          h('p', { className: 'ew-hint' }, t(form.kind === 'translation' ? 'essay.translation.gradeHint' : 'essay.gradeHint')),
          h(
            'div',
            { className: 'ew-form-foot' },
            h(Button, { variant: 'primary', onClick: create }, t('form.save')),
          ),
        )
      }

      return h(
        'div',
        { className: 'ew-page' },
        h(
          'div',
          { className: 'ew-page-head' },
          h('h2', { className: 'ew-page-title' }, t('tab.essay')),
          h(
            'div',
            { className: 'ew-kind-switch' },
            h(
              'button',
              {
                type: 'button',
                className: cx('ew-chip', kind === 'writing' ? 'is-on' : ''),
                onClick: () => setKind('writing'),
              },
              t('essay.kind.writing'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: cx('ew-chip', kind === 'translation' ? 'is-on' : ''),
                onClick: () => setKind('translation'),
              },
              t('essay.kind.translation'),
            ),
          ),
          h('span', { className: 'ew-muted' }, t('essay.count', { count: essays.length })),
          h('span', { className: 'ew-grow' }),
          h(
            Button,
            {
              variant: 'primary',
              onClick: () => {
                setForm((current) => ({ ...current, kind }))
                setMode('new')
                onViewEssay?.(null)
              },
            },
            `+ ${t(kind === 'translation' ? 'essay.newTranslation' : 'essay.new')}`,
          ),
        ),
        error ? h('p', { className: 'ew-alert' }, error) : null,
        essays.length
          ? h(
              'ul',
              { className: 'ew-card-list' },
              essays.map((essay) => {
                const isTranslation = essay.kind === 'translation'
                const exam = (isTranslation ? data.translationExams : data.exams)?.[essay.exam] ?? { label: essay.exam }
                const report = essay.reports[0] ?? null
                const direction = isTranslation
                  ? data.translationDirections?.[essay.direction] ?? data.translationDirections?.['zh-en']
                  : null
                return h(
                  'li',
                  { key: essay.id, className: 'ew-card' },
                  h(
                    'div',
                    { className: 'ew-card-main' },
                    h('h3', { className: 'ew-card-title' }, essay.title || firstLine(isTranslation ? essay.sourceText : essay.prompt) || `${exam.label} ${t(isTranslation ? 'essay.kind.translation' : 'tab.essay')}`),
                    h(
                      'div',
                      { className: 'ew-meta' },
                      isTranslation ? h(Tag, { tone: 'brand' }, t('essay.translation.tag')) : null,
                      h(Tag, { tone: isTranslation ? 'muted' : 'brand' }, exam.label),
                      direction ? h(Tag, { tone: 'muted' }, direction.label) : null,
                      report
                        ? h(Tag, { tone: 'success' }, `${t('essay.report.score')} ${formatScore(report.score)}`)
                        : h(Tag, { tone: 'muted' }, t('essay.noReport')),
                      h(Tag, { tone: 'muted' }, formatDate(essay.updatedAt)),
                    ),
                    report ? h(SeverityStats, { report }) : null,
                  ),
                  h(
                    'div',
                    { className: 'ew-card-actions' },
                    h(Button, { size: 'sm', onClick: () => openEssay(essay.id) }, t('essay.open')),
                    h(Button, { size: 'sm', variant: 'danger', onClick: () => remove(essay.id) }, t('essay.delete')),
                  ),
                )
              }),
            )
          : h(Empty, { text: t(kind === 'translation' ? 'essay.emptyTranslation' : 'essay.empty') }),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 积累 + 默写                                                         */
    /* ------------------------------------------------------------------ */

    function DictationDialog({ units, call, say, onClose }) {
      const [index, setIndex] = useState(0)
      const [answer, setAnswer] = useState('')
      const [checked, setChecked] = useState(null)
      const [results, setResults] = useState([])
      const [finished, setFinished] = useState(false)
      const unit = units[Math.min(index, units.length - 1)]

      const check = () => {
        if (!unit) return
        if (!answer.trim()) {
          say(t('dict.emptyAnswer'))
          return
        }
        const ok = normalizeAnswer(answer) === normalizeAnswer(unit.text)
        setChecked({ ok })
        setResults((current) => current.concat({ unitId: unit.id, text: unit.text, answer, ok }))
      }

      const next = async () => {
        setChecked(null)
        setAnswer('')
        if (index + 1 >= units.length) {
          setFinished(true)
          return
        }
        setIndex(index + 1)
      }

      useEffect(() => {
        if (!finished) return
        void call('/dictation/save', {
          unitIds: results.map((row) => row.unitId),
          results,
        }).catch(() => undefined)
      }, [finished])

      if (finished) {
        const correct = results.filter((row) => row.ok).length
        return h(
          Dialog,
          {
            title: t('dict.title'),
            onClose,
            footer: h(
              'div',
              { className: 'ew-row-end' },
              h(Button, { variant: 'primary', onClick: onClose }, t('dict.finish')),
            ),
          },
          h('p', { className: 'ew-dict-result' }, t('dict.result', { correct, total: results.length })),
          h(
            'ul',
            { className: 'ew-dict-review' },
            results.map((row, rowIndex) =>
              h(
                'li',
                { key: rowIndex, className: cx('ew-dict-row', row.ok ? 'is-ok' : 'is-bad') },
                h('span', { className: 'ew-dict-mark' }, row.ok ? '✓' : '×'),
                h('span', { className: 'ew-dict-text' }, row.text),
                row.ok ? null : h('span', { className: 'ew-dict-answer' }, row.answer || '—'),
              ),
            ),
          ),
        )
      }

      return h(
        Dialog,
        {
          title: t('dict.title'),
          onClose,
          footer: h(
            'div',
            { className: 'ew-row-end' },
            h(Button, { onClick: onClose }, t('dict.exit')),
            checked
              ? h(Button, { variant: 'primary', onClick: next }, index + 1 >= units.length ? t('dict.finish') : t('dict.next'))
              : h(Button, { variant: 'primary', onClick: check }, t('dict.check')),
          ),
        },
        h('p', { className: 'ew-hint' }, `${t('dict.hint')} · ${t('dict.progress', { index: index + 1, total: units.length })}`),
        h(
          'div',
          { className: 'ew-dict-card' },
          h('span', { className: 'ew-field-label' }, t('dict.meaning')),
          h('p', { className: 'ew-dict-meaning' }, unit?.meaning || t('acc.noMeaning')),
          h('span', { className: 'ew-field-label' }, t('dict.answer')),
          h('textarea', {
            className: 'ew-textarea',
            rows: 3,
            value: answer,
            placeholder: unit?.kind === 'sentence' ? '…' : t('dict.answer'),
            onChange: (event) => setAnswer(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                if (checked) void next()
                else check()
              }
            },
          }),
          checked
            ? h(
                'div',
                { className: cx('ew-dict-feedback', checked.ok ? 'is-ok' : 'is-bad') },
                h('strong', null, checked.ok ? `✓ ${t('dict.correct')}` : `× ${t('dict.wrong')}`),
                checked.ok ? null : h('p', null, `${t('dict.answerIs')}: ${unit?.text ?? ''}`),
              )
            : null,
        ),
      )
    }

    function AccumulationTab({ data, call, say, onOpenEssay }) {
      const [timeFilter, setTimeFilter] = useState('all')
      const [sourceFilter, setSourceFilter] = useState('all')
      const [picked, setPicked] = useState([])
      const [dictating, setDictating] = useState(false)
      const [error, setError] = useState('')
      const units = data.state.units
      const dictations = data.state.dictations

      const sources = useMemo(() => {
        const labels = new Set()
        for (const unit of units) {
          const source = (unit.sourceDetail || unit.sourceName || '').trim()
          if (source) labels.add(source)
        }
        return Array.from(labels).sort((left, right) => left.localeCompare(right, 'zh-Hans-CN'))
      }, [units])

      const visible = useMemo(() => {
        const now = Date.now()
        const dayLimit = timeFilter === '7' ? 7 : timeFilter === '30' ? 30 : timeFilter === '90' ? 90 : 0
        return units.filter((unit) => {
          const unitSource = (unit.sourceDetail || unit.sourceName || '').trim()
          if (sourceFilter !== 'all' && unitSource !== sourceFilter) return false
          if (!dayLimit) return true
          const time = Date.parse(`${unit.date}T00:00:00`)
          if (!Number.isFinite(time)) return true
          return now - time <= dayLimit * 86_400_000
        })
      }, [units, timeFilter, sourceFilter])

      const selectedUnits = units.filter((unit) => picked.includes(unit.id))
      const practiceUnits = selectedUnits.filter((unit) => unit.kind !== 'essay')
      const toggle = (id) => {
        setPicked((current) => (current.includes(id) ? current.filter((row) => row !== id) : current.concat(id)))
      }

      const removeUnit = async (id) => {
        if (!window.confirm(t('acc.deleteConfirm'))) return
        try {
          await call('/unit/delete', { id })
          setPicked((current) => current.filter((row) => row !== id))
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }

      const kindLabel = (kind) =>
        kind === 'expression'
          ? t('acc.kind.expression')
          : kind === 'sentence'
            ? t('acc.kind.sentence')
            : kind === 'essay'
              ? t('acc.kind.essay')
              : t('acc.kind.phrase')

      return h(
        'div',
        { className: 'ew-page' },
        h(
          'div',
          { className: 'ew-page-head' },
          h('h2', { className: 'ew-page-title' }, t('tab.accumulation')),
          h('span', { className: 'ew-muted' }, t('acc.count', { count: units.length })),
          h('span', { className: 'ew-grow' }),
          h(
            Button,
            {
              variant: 'primary',
              disabled: !practiceUnits.length,
              onClick: () => {
                if (!practiceUnits.length) {
                  say(t('acc.dictateNothing'))
                  return
                }
                setDictating(true)
              },
            },
            `${t('acc.dictate')}${practiceUnits.length ? ` · ${practiceUnits.length}` : ''}`,
          ),
        ),
        h(
          'div',
          { className: 'ew-filters' },
          h('span', { className: 'ew-muted' }, t('acc.filter.time')),
          h(
            'select',
            {
              className: 'ew-select',
              value: timeFilter,
              onChange: (event) => setTimeFilter(event.target.value),
            },
            h('option', { value: 'all' }, t('acc.time.all')),
            h('option', { value: '7' }, t('acc.time.7')),
            h('option', { value: '30' }, t('acc.time.30')),
            h('option', { value: '90' }, t('acc.time.90')),
          ),
          h('span', { className: 'ew-muted' }, t('acc.filter.source')),
          h(
            'select',
            {
              className: 'ew-select',
              value: sourceFilter,
              onChange: (event) => setSourceFilter(event.target.value),
            },
            h('option', { value: 'all' }, t('acc.source.all')),
            sources.map((source) => h('option', { key: source, value: source }, source)),
          ),
          h('span', { className: 'ew-grow' }),
          picked.length ? h('span', { className: 'ew-muted' }, t('acc.selected', { count: picked.length })) : null,
          picked.length
            ? h(Button, { size: 'sm', onClick: () => setPicked([]) }, t('form.cancel'))
            : null,
        ),
        h('p', { className: 'ew-hint' }, t('acc.dictateHint')),
        error ? h('p', { className: 'ew-alert' }, error) : null,
        units.length === 0
          ? h(Empty, { text: t('acc.empty') })
          : visible.length === 0
            ? h(Empty, { text: t('acc.filteredNone') })
            : h(
                'ul',
                { className: 'ew-unit-list' },
                visible.map((unit) =>
                  h(
                    'li',
                    { key: unit.id, className: cx('ew-unit', picked.includes(unit.id) ? 'is-picked' : '') },
                    h(
                      'label',
                      { className: 'ew-unit-check' },
                      unit.kind === 'essay'
                        ? h('span', { className: 'ew-unit-archive' }, '▤')
                        : h('input', {
                            type: 'checkbox',
                            checked: picked.includes(unit.id),
                            onChange: () => toggle(unit.id),
                            'aria-label': t('acc.dictate'),
                          }),
                    ),
                    h(
                      'div',
                      { className: 'ew-unit-main' },
                      h(
                        'div',
                        { className: 'ew-unit-head' },
                        h(Tag, { tone: unit.kind === 'essay' ? 'success' : unit.kind === 'sentence' ? 'brand' : 'muted' }, kindLabel(unit.kind)),
                        h('span', { className: 'ew-unit-text' }, unit.text),
                      ),
                      unit.meaning ? h('p', { className: 'ew-unit-meaning' }, unit.meaning) : null,
                      h(
                        'div',
                        { className: 'ew-unit-meta' },
                        h('span', null, t('acc.tag', {
                          name: unit.sourceName || '—',
                          source: unit.sourceDetail || '—',
                          date: unit.date,
                        })),
                        unit.kind === 'essay'
                          ? h(
                              'button',
                              {
                                type: 'button',
                                className: 'ew-link-btn',
                                onClick: () => onOpenEssay(unit.essayId),
                              },
                              t('acc.openEssay'),
                            )
                          : null,
                        h(
                          'button',
                          { type: 'button', className: 'ew-link-btn', onClick: () => removeUnit(unit.id) },
                          t('acc.remove'),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
        dictations.length
          ? h(
              'section',
              { className: 'ew-history' },
              h('h3', { className: 'ew-section-title' }, t('acc.history')),
              h(
                'ul',
                { className: 'ew-history-list' },
                dictations
                  .slice()
                  .reverse()
                  .slice(0, 10)
                  .map((record) =>
                    h(
                      'li',
                      { key: record.id, className: 'ew-history-row' },
                      t('acc.history.row', {
                        date: formatDate(record.at),
                        correct: record.correct,
                        total: record.total,
                      }),
                    ),
                  ),
              ),
            )
          : null,
        dictating && practiceUnits.length
          ? h(DictationDialog, {
              units: practiceUnits,
              call,
              say,
              onClose: () => {
                setDictating(false)
                setPicked([])
              },
            })
          : null,
      )
    }

    /* ------------------------------------------------------------------ */
    /* 小助手                                                              */
    /* ------------------------------------------------------------------ */

    function AssistantPanel({ open, onClose, data, call, say, context }) {
      const [input, setInput] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [includeContext, setIncludeContext] = useState(true)
      const scrollRef = useRef(null)
      const messages = data.state.assistant?.messages ?? []
      const article = context?.articleId
        ? data.state.articles.find((row) => row.id === context.articleId)
        : null
      const essay = context?.essayId
        ? data.state.essays.find((row) => row.id === context.essayId)
        : null
      const contextLabel = article?.title || essay?.title
        || (essay ? (essay.kind === 'translation' ? t('essay.kind.translation') : t('essay.kind.writing')) : '')

      useEffect(() => {
        if (!open) return
        const node = scrollRef.current
        if (node) node.scrollTop = node.scrollHeight
      }, [open, messages.length, busy])

      if (!open) return null

      const send = async () => {
        const text = input.trim()
        if (!text) {
          say(t('assistant.needInput'))
          return
        }
        if (!data.model) {
          setError(t('assistant.noModel'))
          return
        }
        setBusy(true)
        setError('')
        try {
          await call('/assistant/chat', {
            text,
            context: includeContext ? context : undefined,
          })
          setInput('')
        } catch (err) {
          setError(t('assistant.error', { error: err instanceof Error ? err.message : String(err) }))
        } finally {
          setBusy(false)
        }
      }

      const clear = async () => {
        if (!window.confirm(t('assistant.clearConfirm'))) return
        setBusy(true)
        setError('')
        try {
          await call('/assistant/clear', {})
        } catch (err) {
          setError(t('assistant.error', { error: err instanceof Error ? err.message : String(err) }))
        } finally {
          setBusy(false)
        }
      }

      return h(
        'aside',
        { className: 'ew-assistant', 'aria-label': t('assistant.title') },
        h(
          'div',
          { className: 'ew-assistant-head' },
          h('strong', null, `✦ ${t('assistant.title')}`),
          data.model ? h('span', { className: 'ew-assistant-model' }, data.model.label) : null,
          h('span', { className: 'ew-grow' }),
          messages.length ? h(Button, { size: 'sm', onClick: clear, disabled: busy }, t('assistant.clear')) : null,
          h('button', { type: 'button', className: 'ew-link-btn', onClick: onClose, 'aria-label': t('assistant.close') }, '×'),
        ),
        h(
          'div',
          { className: 'ew-assistant-body', ref: scrollRef },
          messages.length
            ? messages.map((message) =>
                h(
                  'div',
                  { key: message.id, className: cx('ew-msg', message.role === 'assistant' ? 'is-assistant' : 'is-user') },
                  h('p', { className: 'ew-msg-text' }, message.text),
                ),
              )
            : h('div', { className: 'ew-assistant-empty' }, t('assistant.empty')),
          busy ? h('div', { className: 'ew-msg is-assistant is-busy' }, t('assistant.thinking')) : null,
        ),
        h(
          'div',
          { className: 'ew-assistant-foot' },
          contextLabel
            ? h(
                'label',
                { className: 'ew-assistant-context' },
                h('input', {
                  type: 'checkbox',
                  checked: includeContext,
                  onChange: (event) => setIncludeContext(event.target.checked),
                }),
                t('assistant.context'),
                h('span', null, t('assistant.contextLabel', { label: contextLabel })),
              )
            : null,
          error ? h('p', { className: 'ew-alert' }, error) : null,
          h('textarea', {
            className: 'ew-textarea',
            rows: 2,
            value: input,
            placeholder: t('assistant.placeholder'),
            onChange: (event) => setInput(event.target.value),
            onKeyDown: (event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault()
                void send()
              }
            },
          }),
          h(
            'div',
            { className: 'ew-assistant-actions' },
            h('span', { className: 'ew-hint' }, 'Ctrl+Enter'),
            h(Button, { variant: 'primary', size: 'sm', onClick: send, disabled: busy }, t('assistant.send')),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 根组件                                                              */
    /* ------------------------------------------------------------------ */

    function Workbench() {
      const { data, error, notice, load, call, upload, say } = useWorkbench()
      const [tab, setTab] = useState('reading')
      const [openEssayId, setOpenEssayId] = useState('')
      const [activeArticleId, setActiveArticleId] = useState('')
      const [activeEssayId, setActiveEssayId] = useState('')
      const [assistantOpen, setAssistantOpen] = useState(false)
      const [, bumpLocale] = useState(0)

      useEffect(() => {
        if (typeof onLocaleChange !== 'function') return undefined
        const off = onLocaleChange(() => bumpLocale((value) => value + 1))
        return () => {
          try {
            off?.()
          } catch {
            /* ignore */
          }
        }
      }, [])

      const goConversation = useCallback(() => {
        try {
          layoutService?.selectPanel?.(null)
        } catch {
          /* 没有 layout 服务时保持当前页面 */
        }
      }, [])

      if (error && !data) {
        return h(
          'div',
          { className: 'ew-root' },
          h(Style),
          h(
            'div',
            { className: 'ew-page' },
            h('p', { className: 'ew-alert' }, t('shell.loadFailed', { error })),
            h(Button, { onClick: load }, t('shell.retry')),
          ),
        )
      }

      if (!data) {
        return h(
          'div',
          { className: 'ew-root' },
          h(Style),
          h('div', { className: 'ew-loading' }, t('shell.loading')),
        )
      }

      const openEssay = (essayId) => {
        setOpenEssayId(essayId)
        setTab('essay')
      }

      return h(
        'div',
        { className: 'ew-root' },
        h(Style),
        h(
          'header',
          { className: 'ew-top' },
          h('h1', { className: 'ew-title' }, t('app.title')),
          h(
            'nav',
            { className: 'ew-tabs', role: 'tablist', 'aria-label': t('app.title') },
            ['reading', 'essay', 'accumulation'].map((key) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  role: 'tab',
                  'aria-selected': tab === key,
                  className: cx('ew-tab', tab === key ? 'is-on' : ''),
                  onClick: () => setTab(key),
                },
                t(`tab.${key}`),
              ),
            ),
          ),
          h('span', { className: 'ew-grow' }),
          h(
            'span',
            { className: cx('ew-chip', data.model ? 'is-ok' : 'is-warn'), title: t('shell.model', { model: data.model?.label ?? '' }) },
            data.model ? t('shell.model', { model: data.model.label }) : t('shell.noModel'),
          ),
          h(
            'span',
            { className: cx('ew-chip', data.coach.available ? 'is-ok' : 'is-warn') },
            data.coach.available ? t('shell.coachReady') : t('shell.coachMissing'),
          ),
          h(
            Button,
            {
              size: 'sm',
              variant: assistantOpen ? 'primary' : undefined,
              onClick: () => setAssistantOpen((value) => !value),
            },
            `✦ ${t('assistant.open')}`,
          ),
          h(Button, { size: 'sm', onClick: goConversation }, `← ${t('shell.back')}`),
        ),
        h(
          'div',
          { className: 'ew-body' },
          h(
            'div',
            { className: 'ew-main' },
            tab === 'reading'
              ? h(ReadingTab, { data, call, upload, say, onViewArticle: setActiveArticleId })
              : tab === 'essay'
                ? h(EssayTab, {
                    data,
                    call,
                    say,
                    initialOpen: openEssayId,
                    onOpened: () => setOpenEssayId(''),
                    onViewEssay: setActiveEssayId,
                  })
                : h(AccumulationTab, { data, call, say, onOpenEssay: openEssay }),
          ),
          h(AssistantPanel, {
            open: assistantOpen,
            onClose: () => setAssistantOpen(false),
            data,
            call,
            say,
            context: {
              tab,
              articleId: tab === 'reading' ? activeArticleId : '',
              essayId: tab === 'essay' ? activeEssayId : '',
            },
          }),
        ),
        notice ? h('div', { className: 'ew-toast', role: 'status' }, notice) : null,
        error ? h('div', { className: 'ew-toast is-error', role: 'alert' }, t('common.error', { error })) : null,
        h(
          'footer',
          { className: 'ew-foot', title: data.storagePath },
          t('shell.storage', { path: data.storagePath }),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 样式                                                                */
    /* ------------------------------------------------------------------ */

    function Style() {
      return h('style', null, CSS)
    }

    const CSS = `
.ew-root{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.6;position:relative}
.ew-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 20px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.ew-title{font-size:15px;font-weight:600;margin:0;letter-spacing:.2px}
.ew-tabs{display:flex;gap:4px;padding:3px;border-radius:999px;background:var(--dsw-alias-bg-layer-2)}
.ew-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:5px 14px;border-radius:999px;cursor:pointer;font:inherit;font-weight:500}
.ew-tab:hover{background:var(--dsw-alias-interactive-bg-hover)}
.ew-tab.is-on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-soft)}
.ew-body{flex:1;min-height:0;display:flex;min-width:0}
.ew-main{flex:1;min-height:0;overflow:auto;min-width:0}
.ew-assistant{width:360px;flex:0 0 360px;min-height:0;display:flex;flex-direction:column;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.ew-assistant-head{display:flex;align-items:center;gap:8px;padding:11px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:13px}
.ew-assistant-model{font-size:10.5px;color:var(--dsw-alias-label-tertiary);padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2)}
.ew-assistant-body{flex:1;min-height:0;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px}
.ew-assistant-empty{font-size:12px;line-height:1.75;color:var(--dsw-alias-label-tertiary);padding:10px 4px}
.ew-msg{max-width:92%;padding:8px 10px;border-radius:11px;font-size:12.5px;line-height:1.7}
.ew-msg.is-assistant{align-self:flex-start;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
.ew-msg.is-user{align-self:flex-end;background:var(--dsw-alias-interactive-bg-hover-accent);border:1px solid var(--dsw-alias-brand-primary)}
.ew-msg.is-busy{color:var(--dsw-alias-label-tertiary)}
.ew-msg-text{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.ew-assistant-foot{display:flex;flex-direction:column;gap:7px;padding:10px 12px;border-top:1px solid var(--dsw-alias-border-l1)}
.ew-assistant-context{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.ew-assistant-context input{accent-color:var(--dsw-alias-brand-primary)}
.ew-assistant-actions{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ew-page{display:flex;flex-direction:column;gap:14px;padding:20px;max-width:1320px;margin:0 auto;width:100%;box-sizing:border-box}
.ew-page-head,.ew-form-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ew-page-title{font-size:17px;font-weight:600;margin:0}
.ew-grow{flex:1}
.ew-muted{color:var(--dsw-alias-label-secondary);font-size:12.5px}
.ew-hint{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.55;margin:0}
.ew-empty{color:var(--dsw-alias-label-tertiary);font-size:13px;padding:26px 0;text-align:center;margin:0}
.ew-alert{color:var(--dsw-alias-state-error-primary);font-size:12.5px;margin:0}
.ew-alert-inline{color:var(--dsw-alias-state-error-primary);font-size:12px;margin-right:8px}
.ew-row-end{display:flex;align-items:center;justify-content:flex-end;gap:8px}
.ew-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 13px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;cursor:pointer;transition:background .12s ease,border-color .12s ease}
.ew-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}
.ew-btn--sm{padding:4px 10px;font-size:12px;border-radius:7px}
.ew-btn.is-primary{background:var(--dsw-alias-button-primary-fill);border-color:transparent;color:var(--dsw-alias-label-primary-inverted);font-weight:600}
.ew-btn.is-primary:hover{background:var(--dsw-alias-button-primary-hover)}
.ew-btn.is-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent)}
.ew-btn.is-danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger)}
.ew-btn:disabled{opacity:.45;cursor:not-allowed}
.ew-icon-btn{width:30px;height:30px;padding:0;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);font-size:18px;line-height:1;cursor:pointer}
.ew-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}
.ew-input,.ew-textarea,.ew-select{width:100%;box-sizing:border-box;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;color:var(--dsw-alias-label-primary);padding:7px 10px;font:inherit;outline:none}
.ew-input:focus,.ew-textarea:focus,.ew-select:focus{border-color:var(--dsw-alias-brand-primary)}
.ew-select{max-width:220px}
.ew-textarea{resize:vertical;line-height:1.7}
.ew-textarea--article{min-height:220px;font-size:14px;line-height:1.85}
.ew-field{display:flex;flex-direction:column;gap:5px}
.ew-field-label{font-size:12px;color:var(--dsw-alias-label-secondary);font-weight:500}
.ew-field-label em{font-style:normal;color:var(--dsw-alias-label-tertiary);font-weight:400}
.ew-form{max-width:900px}
.ew-form-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1.4fr) minmax(0,1fr);gap:12px}
.ew-form-foot{display:flex;justify-content:flex-end;gap:8px}
.ew-upload-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ew-page .ew-upload-row .ew-muted{flex:1;min-width:200px}
.ew-card-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.ew-card{display:flex;align-items:flex-start;gap:14px;padding:13px 16px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.ew-card:hover{border-color:var(--dsw-alias-border-l2)}
.ew-card-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}
.ew-card-title{margin:0;font-size:14.5px;font-weight:600;overflow-wrap:anywhere}
.ew-card-note{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;overflow-wrap:anywhere}
.ew-card-actions{display:flex;gap:6px;flex-shrink:0}
.ew-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.ew-tag{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;font-size:11.5px;line-height:1.7;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border:1px solid transparent}
.ew-tag.is-muted{background:transparent;border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary)}
.ew-tag.is-brand{background:var(--dsw-alias-state-business-tertiary);color:var(--dsw-alias-brand-primary)}
.ew-tag.is-success{background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-state-success-primary)}
.ew-chip{appearance:none;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);padding:3px 11px;border-radius:999px;font:inherit;font-size:12px;cursor:pointer}
.ew-chip:hover{background:var(--dsw-alias-interactive-bg-hover)}
.ew-chip.is-on{background:var(--dsw-alias-brand-primary);border-color:transparent;color:var(--dsw-alias-label-primary-inverted);font-weight:600}
.ew-chip.is-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent)}
.ew-chip.is-warn{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent)}
.ew-article{max-width:none;padding:14px 18px 18px;gap:10px;min-height:100%;box-sizing:border-box}
.ew-article-head{display:flex;flex-direction:column;gap:7px}
.ew-article-title-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ew-article-note{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;padding:8px 12px;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.ew-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.ew-toolbar-label{font-size:11.5px;color:var(--dsw-alias-label-tertiary)}
.ew-toolbar-sep{width:1px;height:18px;background:var(--dsw-alias-border-l1);margin:0 3px}
.ew-swatch{width:22px;height:22px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2);cursor:pointer;padding:0}
.ew-swatch:hover{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.ew-tool-btn{width:28px;height:26px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer;font-size:13px}
.ew-tool-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}
.ew-tool-box{border:1px solid currentColor;border-radius:3px;padding:0 2px;font-size:11px;line-height:1.2}
.ew-split{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(280px,.6fr);gap:0;flex:1;min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.ew-split.is-even{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.ew-reader-wrap{display:flex;flex-direction:column;min-height:0;min-width:0;max-height:calc(100vh - 260px)}
.ew-reader{flex:1;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;padding:16px 22px;font-family:Georgia,"Times New Roman",Cambria,serif;font-size:15.5px;line-height:1.95;letter-spacing:.1px;color:var(--dsw-alias-label-primary)}
.ew-mark-bold{font-weight:700}
.ew-mark-underline{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px}
.ew-mark-box{border:1px solid var(--dsw-alias-border-l2);border-radius:4px;padding:0 2px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.ew-hl-0{background:rgba(255,208,0,.30)}
.ew-hl-1{background:rgba(72,196,132,.26)}
.ew-hl-2{background:rgba(82,156,255,.24)}
.ew-hl-3{background:rgba(255,128,182,.26)}
.ew-seg-focus{box-shadow:inset 0 -2px 0 var(--dsw-alias-brand-primary)}
.ew-notes{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-left:1px dashed var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);overflow:auto;max-height:calc(100vh - 260px)}
.ew-notes-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ew-notes-head h3{font-size:13px;margin:0;font-weight:600}
.ew-note-pending{display:flex;flex-direction:column;gap:7px;padding:10px;border-radius:10px;border:1px dashed var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}
.ew-note-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ew-note{display:flex;flex-direction:column;gap:5px;padding:9px 11px;border-radius:9px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}
.ew-note-quote{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary);font-style:italic;overflow-wrap:anywhere}
.ew-note-quote.is-link{appearance:none;text-align:left;background:transparent;border:0;padding:0;cursor:pointer;font:inherit;font-style:italic;color:var(--dsw-alias-link)}
.ew-note-text{margin:0;font-size:12.5px;white-space:pre-wrap;overflow-wrap:anywhere}
.ew-note-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.ew-link-btn{appearance:none;background:transparent;border:0;padding:0;color:var(--dsw-alias-link);font:inherit;font-size:11.5px;cursor:pointer}
.ew-link-btn:hover{text-decoration:underline}
.ew-phrases{display:flex;flex-direction:column;gap:9px;padding:14px 18px;border-top:1px solid var(--dsw-alias-border-l1);max-height:42vh;overflow:auto}
.ew-section-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.ew-section-head h3{margin:0;font-size:13px;font-weight:600}
.ew-section-title{margin:0 0 6px;font-size:13px;font-weight:600}
.ew-phrase-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.ew-phrase{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:6px 9px;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.ew-phrase-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ew-phrase-head .ew-report-h{margin:0}
.ew-phrase-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ew-phrase-pick{cursor:pointer;border:1px solid transparent}
.ew-phrase-pick.is-picked{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.ew-phrase-pick input{accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.ew-phrase-text{font-weight:600;font-size:12.5px;overflow-wrap:anywhere}
.ew-phrase-meaning{color:var(--dsw-alias-label-secondary);font-size:12px;overflow-wrap:anywhere}
.ew-phrase-form{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) 130px auto;gap:8px;align-items:center}
.ew-kind-switch,.ew-direction-row,.ew-exam-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.ew-task{display:flex;flex-direction:column;gap:5px;padding:10px 14px;border-radius:10px;background:var(--dsw-alias-bg-layer-2)}
.ew-task p{margin:0;font-size:12.5px;white-space:pre-wrap}
.ew-task-extra{display:flex;flex-direction:column;gap:4px;margin-top:4px}
.ew-source-text{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Georgia,"Times New Roman",Cambria,serif;font-size:13.5px;line-height:1.85;padding:9px 11px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);max-height:26vh;overflow:auto}
.ew-textarea--source{font-family:Georgia,"Times New Roman",Cambria,serif}
.ew-sentence-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ew-sentence{padding:10px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:5px}
.ew-sentence-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.ew-sentence-no{font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.ew-sentence-score{font-size:15px;font-weight:700;color:var(--dsw-alias-brand-primary);font-variant-numeric:tabular-nums}
.ew-sentence-source{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary);font-family:Georgia,"Times New Roman",Cambria,serif;overflow-wrap:anywhere}
.ew-sentence-answer{margin:0;font-size:12.5px;overflow-wrap:anywhere}
.ew-sentence-answer em{font-style:normal;color:var(--dsw-alias-label-tertiary);font-size:11px}
.ew-sentence-points{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.ew-sentence-points-label{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.ew-sentence-point{font-size:10.5px;padding:2px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-secondary)}
.ew-sentence-comment{margin:0;font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.6}
.ew-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ew-version-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:2px 0 8px}
.ew-pane{display:flex;flex-direction:column;gap:8px;padding:14px 16px;min-width:0}
.ew-pane-title{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary);font-weight:600}
.ew-pane-text{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.85;max-height:calc(100vh - 320px);overflow:auto}
.ew-essay-text{font-family:Georgia,"Times New Roman",Cambria,serif}
.ew-reports{border-left:1px dashed var(--dsw-alias-border-l2);padding:14px 16px;background:var(--dsw-alias-bg-layer-2);overflow:auto;max-height:calc(100vh - 240px)}
.ew-report-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ew-report-item-btn{appearance:none;width:100%;text-align:left;display:flex;flex-direction:column;gap:6px;padding:10px 11px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;cursor:pointer}
.ew-report-item-btn:hover{border-color:var(--dsw-alias-brand-primary)}
.ew-report-item-score{font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
.ew-report-item-meta{font-size:12px;color:var(--dsw-alias-label-secondary)}
.ew-report-item-time{font-size:11px;color:var(--dsw-alias-label-tertiary)}
.ew-sev-row{display:flex;gap:8px;flex-wrap:wrap}
.ew-sev{display:flex;align-items:baseline;gap:6px;padding:5px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.ew-sev-count{font-size:16px;font-weight:700;font-variant-numeric:tabular-nums}
.ew-sev-label{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.ew-sev-major .ew-sev-count{color:var(--dsw-alias-state-error-primary)}
.ew-sev-moderate .ew-sev-count{color:var(--dsw-alias-state-warn-primary)}
.ew-sev-minor .ew-sev-count{color:var(--dsw-alias-label-tertiary)}
.ew-overlay{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb, var(--dsw-alias-bg-base) 76%, transparent);backdrop-filter:blur(3px)}
.ew-dialog{display:flex;flex-direction:column;width:min(680px,100%);max-height:86vh;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:16px;box-shadow:var(--dsw-elevation-prominent);overflow:hidden}
.ew-dialog.is-wide{width:min(920px,100%)}
.ew-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 18px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.ew-dialog-title{margin:0;font-size:15px;font-weight:600}
.ew-dialog-body{padding:16px 18px;overflow:auto;display:flex;flex-direction:column;gap:10px}
.ew-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid var(--dsw-alias-border-l1)}
.ew-report{display:flex;flex-direction:column;gap:10px}
.ew-report-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:12px 14px;border-radius:12px;background:var(--dsw-alias-bg-layer-2)}
.ew-score{display:flex;flex-direction:column;align-items:flex-start}
.ew-score-value{font-size:30px;font-weight:750;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--dsw-alias-brand-primary)}
.ew-score-label{font-size:11px;color:var(--dsw-alias-label-tertiary)}
.ew-band{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--dsw-alias-label-secondary);max-width:340px}
.ew-band strong{font-size:13px;color:var(--dsw-alias-label-primary)}
.ew-report-meta{margin-left:auto;display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--dsw-alias-label-tertiary);text-align:right}
.ew-report-h{margin:6px 0 2px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.ew-report-block{display:flex;flex-direction:column;gap:6px}
.ew-report-summary{margin:0;font-size:13px;line-height:1.75}
.ew-dims{display:flex;flex-direction:column;gap:8px}
.ew-dim{display:flex;flex-direction:column;gap:4px}
.ew-dim-head{display:flex;align-items:baseline;justify-content:space-between;font-size:12px}
.ew-dim-score{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}
.ew-bar{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);overflow:hidden}
.ew-bar i{display:block;height:100%;border-radius:999px;background:var(--dsw-alias-brand-primary)}
.ew-dim-comment{margin:0;font-size:11.5px;color:var(--dsw-alias-label-tertiary)}
.ew-bullets{margin:0;padding-left:18px;font-size:12.5px;display:flex;flex-direction:column;gap:3px}
.ew-typo-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ew-typo{display:flex;align-items:flex-start;gap:10px;padding:9px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
.ew-typo input{margin-top:3px;accent-color:var(--dsw-alias-brand-primary)}
.ew-typo-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.ew-typo-change{display:flex;align-items:baseline;gap:7px;margin:0;font-size:13px;flex-wrap:wrap}
.ew-typo-bad{text-decoration:line-through;text-decoration-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-label-secondary)}
.ew-typo-arrow{color:var(--dsw-alias-label-tertiary)}
.ew-typo-good{font-weight:700;color:var(--dsw-alias-state-success-primary)}
.ew-typo-context{margin:0;font-size:11.5px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.ew-typo-reason{margin:0;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.ew-error-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ew-error{padding:9px 11px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:4px}
.ew-error.is-major{border-left:3px solid var(--dsw-alias-state-error-primary)}
.ew-error.is-moderate{border-left:3px solid var(--dsw-alias-state-warn-primary)}
.ew-error.is-minor{border-left:3px solid var(--dsw-alias-border-l2)}
.ew-error-head{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.ew-dot{width:6px;height:6px;border-radius:50%;display:inline-block;background:var(--dsw-alias-state-idle-primary)}
.ew-dot.is-major{background:var(--dsw-alias-state-error-primary)}
.ew-dot.is-moderate{background:var(--dsw-alias-state-warn-primary)}
.ew-error-sev{font-weight:600;color:var(--dsw-alias-label-secondary)}
.ew-error-original{margin:0;font-size:12.5px;text-decoration:line-through;text-decoration-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 70%, transparent);overflow-wrap:anywhere}
.ew-error-correction{margin:0;font-size:12.5px;color:var(--dsw-alias-state-success-primary);overflow-wrap:anywhere}
.ew-error-reason{margin:0;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.ew-next-focus{margin:0;font-size:12.5px;padding:8px 11px;border-radius:8px;background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-label-primary)}
.ew-mechanics{margin:0;font-size:12px;line-height:1.7;color:var(--dsw-alias-label-secondary);white-space:pre-wrap}
.ew-improved{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px;line-height:1.8;padding:10px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);max-height:320px;overflow:auto;user-select:text}
.ew-improved-tools{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ew-improved-pick{display:flex;flex-direction:column;gap:7px;padding:10px;border:1px dashed var(--dsw-alias-brand-primary);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
.ew-improved-quote{margin:0;font-size:12px;line-height:1.65;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary)}
.ew-improved-quote strong{color:var(--dsw-alias-label-primary)}
.ew-improved-pick-fields{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.ew-improved-pick-fields .ew-input{flex:1;min-width:160px}
details.ew-report-block>summary{cursor:pointer;list-style:none}
details.ew-report-block>summary::-webkit-details-marker{display:none}
details.ew-report-block>summary::before{content:'▸ ';color:var(--dsw-alias-label-tertiary)}
details[open].ew-report-block>summary::before{content:'▾ '}
.ew-revise{display:flex;flex-direction:column;gap:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;background:var(--dsw-alias-bg-layer-1)}
.ew-compare{display:flex;flex-direction:column;gap:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;background:var(--dsw-alias-bg-layer-1)}
.ew-compare-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ew-diff{display:flex;flex-direction:column;gap:8px}
.ew-diff-legend{display:flex;gap:12px;font-size:11.5px}
.ew-diff-body{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13.5px;line-height:1.9;font-family:Georgia,"Times New Roman",Cambria,serif;max-height:52vh;overflow:auto}
.ew-diff-add{color:var(--dsw-alias-state-success-primary);background:var(--dsw-alias-file-diff-added-bg);border-radius:3px}
.ew-diff-del{color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-file-diff-deleted-bg);border-radius:3px;text-decoration:line-through}
.ew-filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ew-filters .ew-select{max-width:220px}
.ew-unit-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ew-unit{display:flex;align-items:flex-start;gap:11px;padding:11px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-layer-1)}
.ew-unit.is-picked{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-hover-accent)}
.ew-unit-check{display:flex;align-items:center;padding-top:2px}
.ew-unit-check input{width:15px;height:15px;cursor:pointer;accent-color:var(--dsw-alias-brand-primary)}
.ew-unit-archive{color:var(--dsw-alias-label-tertiary);font-size:14px}
.ew-unit-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.ew-unit-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.ew-unit-text{font-size:13.5px;font-weight:600;overflow-wrap:anywhere}
.ew-unit-meaning{margin:0;font-size:12.5px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.ew-unit-meta{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.ew-history{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.ew-history-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.ew-dict-card{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:10px;background:var(--dsw-alias-bg-layer-2)}
.ew-dict-meaning{margin:0 0 4px;font-size:14px;font-weight:600}
.ew-dict-feedback{display:flex;flex-direction:column;gap:4px;font-size:12.5px;padding:8px 10px;border-radius:8px}
.ew-dict-feedback.is-ok{background:var(--dsw-alias-state-success-tertiary);color:var(--dsw-alias-state-success-primary)}
.ew-dict-feedback.is-bad{background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-label-primary)}
.ew-dict-feedback p{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
.ew-dict-result{margin:0;font-size:15px;font-weight:600}
.ew-dict-review{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:44vh;overflow:auto}
.ew-dict-row{display:flex;align-items:baseline;gap:8px;font-size:12.5px;padding:5px 8px;border-radius:7px;background:var(--dsw-alias-bg-layer-2)}
.ew-dict-mark{font-weight:700}
.ew-dict-row.is-ok .ew-dict-mark{color:var(--dsw-alias-state-success-primary)}
.ew-dict-row.is-bad .ew-dict-mark{color:var(--dsw-alias-state-error-primary)}
.ew-dict-text{flex:1;overflow-wrap:anywhere}
.ew-dict-answer{color:var(--dsw-alias-state-error-primary);font-size:11.5px;text-decoration:line-through}
.ew-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:90;padding:8px 16px;border-radius:999px;background:var(--dsw-alias-toast-bg);color:var(--dsw-alias-label-primary);font-size:12.5px;box-shadow:var(--dsw-elevation-prominent);border:1px solid var(--dsw-alias-border-l1)}
.ew-toast.is-error{color:var(--dsw-alias-state-error-primary);bottom:74px}
.ew-loading{padding:40px;text-align:center;color:var(--dsw-alias-label-secondary)}
.ew-foot{padding:6px 20px;border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary);font-size:11px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:1080px){
  .ew-split{grid-template-columns:minmax(0,1fr)}
  .ew-notes,.ew-reports{border-left:0;border-top:1px dashed var(--dsw-alias-border-l2)}
  .ew-form-grid{grid-template-columns:minmax(0,1fr)}
  .ew-phrase-form{grid-template-columns:minmax(0,1fr)}
  .ew-assistant{width:320px;flex-basis:320px}
}
@media (max-width:820px){
  .ew-body{flex-direction:column}
  .ew-assistant{width:auto;flex:0 0 46%;border-left:0;border-top:1px solid var(--dsw-alias-border-l1)}
}
`

    /* ------------------------------------------------------------------ */
    /* 注册                                                                */
    /* ------------------------------------------------------------------ */

    function WorkbenchIcon({ size, active }) {
      const edge = Number(size) > 0 ? Number(size) : 18
      return h(
        'svg',
        {
          width: edge,
          height: edge,
          viewBox: '0 0 24 24',
          'aria-hidden': true,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: active ? 2 : 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          style: { display: 'block' },
        },
        h('path', { d: 'M4.2 5.4c0-.7.6-1.3 1.3-1.3h4.6c1.1 0 2.1.6 2.4 1.6.3-1 1.3-1.6 2.4-1.6h3.6c.7 0 1.3.6 1.3 1.3v11.4c0 .7-.6 1.3-1.3 1.3h-3.9c-.9 0-1.6.5-1.9 1.1-.3-.6-1-1.1-1.9-1.1H5.5c-.7 0-1.3-.6-1.3-1.3z' }),
        h('path', { d: 'M12.4 5.9v12' }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        try {
          ctx.effect(() => ctx.locale.register(NS, TEXT), `${NS}: dictionary`)
          translate = ctx.locale.bind(NS)
        } catch {
          // locale 服务异常时退回内置词典，界面不至于满屏文案键
          const fallback = typeof navigator !== 'undefined' && String(navigator.language).toLowerCase().startsWith('en') ? TEXT.en : TEXT.zh
          translate = (key) => fallback[key] ?? TEXT.zh[key] ?? key
        }
        try {
          onLocaleChange = (listener) => ctx.on('locale/change', () => listener())
        } catch {
          onLocaleChange = null
        }
        layoutService = ctx.get('layout') ?? null

        ctx.effect(
          () => ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, Workbench)),
          `${NS}: main panel`,
        )
        ctx.effect(
          () =>
            ctx.slots.inject('sidebar.panellist', () =>
              ctx.slots.register(
                {
                  name: 'sidebar.panellist',
                  id: PANEL_ID,
                  order: 12,
                  label: () => t('app.title'),
                },
                WorkbenchIcon,
              ),
            ),
          `${NS}: sidebar entry`,
        )

        // 卸载时只剩自己占着主区才退回对话，别把用户正在看的别的页面顶掉
        ctx.effect(() => () => {
          try {
            const panelInfo = ctx.get('layout')?.panelInfo
            if (panelInfo?.getSnapshot?.().activePanelId === PANEL_ID) ctx.get('layout')?.selectPanel?.(null)
          } catch {
            /* ignore */
          }
        }, `${NS}: release main panel`)
      },

      // 离线冒烟测试用的内部组件入口（运行时不会被读取）
      __internal: {
        Workbench,
        WorkbenchIcon,
        ReadingTab,
        ArticleForm,
        ArticleView,
        EssayTab,
        EssayView,
        AccumulationTab,
        DictationDialog,
        ReportDialog,
        DiffView,
        SeverityStats,
        buildSegments,
        wordDiff,
        normalizeAnswer,
        Button,
        Tag,
        Empty,
        Dialog,
      },
    }
  },
})
