# College English Teacher

面向大学生的英语学习工作台，由 **DeepSeek Harness 插件** 和 **english-coach skill** 两部分组成。

![工作台预览](plugin/docs/preview.svg)

## 功能

这个仓库把「精读」「作文 / 翻译」「积累」和「小助手」放在同一个本机工作台里：

- **精读**
  - 新建无文件文章，或上传 `docx` / `txt` / `pdf` 提取文字
  - 记录标题、来源、日期和可选备注
  - 原文支持四色高亮、加粗、下划线、文字边框
  - 选中文字按 `Ctrl+P`，或点「写笔记」，在右侧虚线笔记栏记录
  - 点「下一步：整理表达」，可在原文中选中表达并直接填入，也可手动输入
  - 词组与地道表达按「文章名 / 来源 / 日期」进入积累
- **作文**
  - 考研（20 分）、四级 / 六级（15 分）
  - 填写作文要求与正文，批改前会先查“手滑拼写”：像 is 打成 us 这类离谱误触会先询问；确认后生成修正版本再批改，语法错误不询问
  - 美式/英式拼写都算正确：practice / practise、color / colour、organize / organise 等不扣分，也不要求区分 practice 的名词/动词写法
  - 调用本机 `english-coach` 批改
  - 完整结果返回后响铃并弹出报告：分数、档位、分项得分、严重 / 中等 / 轻微错误数量、逐处修改、优化全文、好词好句
  - 报告里的好词好句可以逐条勾选；修改过正文后，点「按当前版本重新提取」，模型会按最新一版重新找词组，再收入积累
  - 模型给的优化全文 / 参考译文可以直接用鼠标选中一段，点「把选中文字加入好词好句」，补中文意思后单独收入积累
  - 基于原稿继续修改，保存后自动对比前后差异
- **翻译**
  - 位于「作文」部分，可在「作文 / 翻译」之间切换
  - 考研（10 分）、四级 / 六级（15 分）
  - 支持中译英、英译中
  - 按 `english-coach` 的翻译细则逐句评分：每句 0–2 分，报告显示逐句得分、评分点、你的译文和点评
  - 总分由逐句分按考试满分折算，避免前后矛盾
  - 同样支持继续修改、自动对比和收入积累
- **积累**
  - 一处展示全部「积累单位」
  - 按时间（7 / 30 / 90 天）与来源筛选
  - 勾选若干条进行默写，标点与大小写不敏感
  - 作文、翻译与报告归档在这里，可跳回原文
- **小助手**
  - 右上角打开右侧对话栏，直接调用 Harness 当前模型
  - 可带入正在看的精读、作文或翻译作为上下文
  - 适合问词汇、长难句、作文思路、翻译取舍，也可追问刚生成的批改报告
  - 对话保存在本机状态文件里，可清空

所有文章、作文、翻译、批改报告、积累单位与默写记录都保存在本机：

```text
$DSH_HOME/english-workbench/state.json
```

Windows 默认是：

```text
C:\Users\<你>\.dsh\english-workbench\state.json
```

## 目录结构

```text
.
├─ plugin/                    # DSH 插件（Host + Client 双半片）
│  ├─ index.js                # 本机路由、JSON 存储、english-coach 批改
│  ├─ client.js               # 工作台页面与交互
│  ├─ lib/                    # 状态、存储、取字、批改
│  ├─ cordis.patch.yml        # bundle 插入行
│  ├─ locale/                 # 插件详情页文案
│  ├─ docs/                   # 预览图与详情
│  └─ scripts/                # 构建校验、自测、渲染冒烟
└─ skills/
   └─ english-coach/          # 批改与英语教学 skill
      ├─ SKILL.md
      ├─ references/          # 评分细则、写作/阅读/词汇方法
      ├─ data/                # 词表、词组与扩展数据
      └─ scripts/             # lookup.py 等
```

## 安装

### 1. 准备

- 已安装 DeepSeek Harness Desktop
- Harness 里已连接一个可用模型
- 本机有 Python（只有 `english-coach` 的查词脚本需要；批改本身不需要）

### 2. 安装 english-coach skill

把仓库里的 `skills/english-coach` 整个目录复制到 DSH 的用户技能目录：

```powershell
# 在仓库根目录执行
$dshHome = if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME '.dsh' }
$target = Join-Path $dshHome 'skills\english-coach'
New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
Copy-Item -Recurse -Force .\skills\english-coach $target
```

macOS / Linux：

```bash
mkdir -p "${DSH_HOME:-$HOME/.dsh}/skills"
cp -R skills/english-coach "${DSH_HOME:-$HOME/.dsh}/skills/"
```

安装后确认这个文件存在：

```text
$DSH_HOME/skills/english-coach/SKILL.md
```

### 3. 安装插件

在 DSH 中打开 **插件** 页面，点 **添加插件**，选择本仓库的 `plugin` 目录。

插件会作为本机 bundle 安装，并在左侧栏增加入口 **大学英语学习工作台**。

> 插件是 Host + Client 双半片：Host 注册 `/english-workbench/*` 本机接口，Client 把页面注册到主区域。
> 停用插件只会移除左侧入口和页面，不会删除 `$DSH_HOME/english-workbench/state.json`。

### 4. 打开

刷新页面，点左侧栏的 **大学英语学习工作台**。顶部三个标签：精读 / 作文 / 积累。

## 使用说明

### 精读

1. 点「新建精读」。
2. 填标题、来源、日期，备注可选。
3. 上传 `docx` / `txt` / `pdf`，或直接粘贴正文。
4. 保存后选中原文，使用高亮、加粗、下划线、文字边框。
5. 选中文字按 `Ctrl+P`，在右侧虚线栏写笔记。
6. 点「下一步：整理表达」，在原文中选中表达，点「填入选中文字」，补中文意思。
7. 点「收入积累」，按文章名 / 来源 / 日期打标签进入积累。

> PDF 只对文字版有效。扫描件取不到文字，请直接粘贴正文。

### 作文

1. 点「作文」标签，保持「作文」子标签。
2. 选考研 / 四级 / 六级，填作文要求与正文。
3. 点「交给 english-coach 批改」。
4. 完整结果返回后响铃并弹出报告。
5. 点「基于原文继续修改」，保存后自动进入前后差异对比。

### 翻译

1. 点「作文」标签，切到「翻译」子标签。
2. 选考试类型和翻译方向（中译英 / 英译中）。
3. 贴入原文，写下译文。
4. 点「交给 english-coach 批改翻译」。
5. 报告会先给总分与等级，再给逐句得分、评分点、你的译文和逐句点评。

### 积累

- 按时间与来源筛选。
- 勾选词组 / 地道表达 / 好词好句后点「开始默写」。
- 作文与报告归档条目用于回看，不参与默写。

## 开发

```bash
cd plugin

# 校验 manifest、补丁、locale、运行时入口与语法
node scripts/build.mjs

# 纯函数自测：存储、取字、状态操作、diff、翻译逐句分
node scripts/selftest.mjs

# 渲染冒烟：用 fake React 渲染每个组件与主要分支
node scripts/smoke.mjs
```

当前自测：`24/24`；渲染冒烟：`36/36`。

## 数据与隐私

- 所有资料都在本机 `$DSH_HOME/english-workbench/state.json`。
- 插件接口只接受回环地址的同源请求。
- 批改时，作文 / 翻译正文会发送给 Harness 当前配置的模型；不会经过本仓库的服务器。
- 仓库不包含任何 API Key、Token 或用户数据。

## 已知限制

- 批改需要 `english-coach` skill 和可用模型；缺一个时精读与积累仍可用。
- 扫描版 PDF 不能取字。
- 翻译总分由逐句分折算；如果模型给出的逐句分本身偏差较大，总分也会跟着偏。
- 插件包名保留了本机生成时的 `@dsh-local/view-...` 标识，这是 DSH 本地 bundle 的要求，不影响使用。

## License

插件代码采用 [MIT](LICENSE)。

`skills/english-coach/data` 中的词表与语料用于个人学习检索，版权归原词表 / 教材权利人所有。公开再分发或商用前，请自行确认授权；如果你是权利人并希望移除相关内容，请提 Issue。

详见 [NOTICE.md](NOTICE.md)。
