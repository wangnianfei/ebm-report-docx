# ebm-report-docx

> 把一个临床问题，做成「检索证据 → 结论先行的报告 → 治疗路线流程图 → 正式中文 DOCX → 逐页质检」的成品。
> 同一份 `SKILL.md` 在 **Claude Code** 与 **OpenClaw** 通用，无需修改。

---

## 它能做什么

- 按子主题拆分检索 **PubMed**（配合 PubMed MCP），每条引用保留 DOI、全部改写转述。
- 把内容综合成「结论先行」的循证报告。
- 自动生成一张**双路径治疗路线流程图**（路径步骤数可变，中文不乱码）。
- 排版为**正式中文 DOCX**：病例摘要表、流程图、分层路线表、参考文献表（DOI 可点击）、页眉页脚页码。
- 内置「渲染 → 转 PDF → 逐页转图」**质检循环**，便于逐页核对后再交付。

---

## 前置依赖

| 依赖 | 用途 | 检查命令 |
|---|---|---|
| Node.js（含 npm） | 运行 docx-js 生成 Word | `node -v` |
| Python 3 | 运行 matplotlib 画流程图 | `python3 --version` |
| LibreOffice | DOCX → PDF（质检用） | `soffice --version` |
| Poppler | PDF → JPG（质检用） | `pdftoppm -v` |
| CJK 字体 | 中文渲染 | macOS 自带；Linux 需 Noto CJK |

> macOS 没装 Node/Python：`brew install node python`
> 这些会被 `setup.sh` 自动处理（见下文），一般不必手动装。

---

## 安装

### A. Claude Code

**macOS / Linux**
```bash
mkdir -p ~/.claude/skills
unzip -o ~/Downloads/ebm-report-docx.zip -d ~/.claude/skills/
rm -rf ~/.claude/skills/__MACOSX        # 清掉 macOS 解压垃圾（若有）

cd ~/.claude/skills/ebm-report-docx
chmod +x setup.sh scripts/qc.sh
bash setup.sh                            # 一次性装依赖
```

**Windows（PowerShell）**
```powershell
New-Item -ItemType Directory -Force "$HOME\.claude\skills" | Out-Null
Expand-Archive -Force "$HOME\Downloads\ebm-report-docx.zip" "$HOME\.claude\skills\"
# 依赖手动装：Node、Python、LibreOffice、poppler（如用 scoop/choco 安装）
cd "$HOME\.claude\skills\ebm-report-docx"
npm install docx ; pip install matplotlib pillow
```

> 团队共享：把文件夹放到仓库内 `.claude/skills/ebm-report-docx/` 并提交 git，队友 clone 即得。

### B. OpenClaw

同一份文件，换目录即可：
```bash
mkdir -p ~/.openclaw/skills
unzip -o ~/Downloads/ebm-report-docx.zip -d ~/.openclaw/skills/
rm -rf ~/.openclaw/skills/__MACOSX
cd ~/.openclaw/skills/ebm-report-docx && chmod +x setup.sh scripts/qc.sh && bash setup.sh
```

> ⚠️ 路径必须是 `…/skills/ebm-report-docx/SKILL.md`，**不要多套一层文件夹**。
> 新建了顶层 `skills` 目录后，**重启一次会话**让它被监听。

---

## 验证安装（跑内置示例）

```bash
cd ~/.claude/skills/ebm-report-docx        # 或 ~/.openclaw/skills/...

node -e "require('docx')" && python3 -c "import matplotlib" && echo deps-ok

python3 scripts/flowchart.py  --content examples/sample_content.json --out /tmp/flowchart.png
node    scripts/build_docx.js  --content examples/sample_content.json --out /tmp/report.docx --img /tmp/flowchart.png
bash    scripts/qc.sh /tmp/report.docx       # 生成 PDF + 逐页 JPG
open /tmp/report.docx                         # macOS 打开预览（Linux: xdg-open）
```

看到 `report.docx` 正常、中文无方块、流程图清晰、DOI 可点击，即安装成功。

---

## 连接 PubMed MCP

**手动（最简单，推荐）**
```bash
claude mcp add --transport http pubmed https://pubmed.mcp.claude.com/mcp --scope user
# 进会话后用 /mcp 完成授权
```

**或作为插件**：包内 `.claude-plugin/plugin.json` 已内置该 MCP，按 Claude Code 的插件启用方式加载即可。OpenClaw 用其自身连接器配置加同一个 http 端点。

> 端点地址请按你实际可用的 PubMed MCP 服务核对。

---

## 使用

- **自动触发**：对 Claude 说「把这个临床问题做成带流程图的循证 Word 报告」，描述命中即触发。
- **显式调用**：`/ebm-report-docx`。
- **手动跑**：准备一个 `report_content.json`（schema 见 `examples/sample_content.json`），然后：
  ```bash
  python3 scripts/flowchart.py --content report_content.json --out flowchart.png
  node    scripts/build_docx.js --content report_content.json --out report.docx
  bash    scripts/qc.sh report.docx
  ```

### 输入：`report_content.json`
- 段落块类型：`para` · `h2` · `bullets` · `numbers` · `keyvalue` · `table` · `callout` · `code` · `image`
- 行内可用 `**加粗**` 与 `` `等宽` ``
- `references` 数组（`num/authors/journal/topic/doi`）自动渲染为带 DOI 超链接的表格
- `flowchart` 字段驱动流程图（`top/assessment/decision/path_a/path_b/crosscutting/not_recommended/prognosis/legend`）

---

## 目录结构

```
ebm-report-docx/
├── SKILL.md                      # 入口：触发描述 + 完整流水线 + 质检清单
├── scripts/
│   ├── flowchart.py              # 双路径流程图（.ttc 路径绑定字体，步骤数可变）
│   ├── build_docx.js             # docx-js 生成（双宽度表格 + cantSplit + DOI 超链接）
│   └── qc.sh                     # validate → PDF → JPG 质检
├── references/
│   ├── report-template.md        # 报告骨架
│   └── design-tokens.md          # 配色 / 字体 / 页面常量
├── examples/sample_content.json  # 可直接跑通的完整示例
├── assets/                       # 可选：logo / 页眉模板
├── setup.sh                      # 一次性装依赖（macOS / Linux 自动分支）
├── .claude-plugin/plugin.json    # 插件清单（内置 PubMed MCP）
└── README.md
```

---

## 常见问题

| 现象 | 原因 / 解决 |
|---|---|
| 技能不触发 | 新建顶层 skills 目录后未重启；或路径多套了一层。检查 `…/skills/ebm-report-docx/SKILL.md` 是否存在 |
| 流程图中文是方块 | 缺 CJK 字体。Linux：`sudo apt-get install -y fonts-noto-cjk`；macOS 自带无需装 |
| `qc.sh` 报找不到 validate.py | 建议把 Anthropic 公开的 `docx` skill 也放进 `~/.claude/skills/`，校验更稳；找不到时会自动跳过 XML 校验 |
| `soffice: command not found` | 未装 LibreOffice。macOS：`brew install --cask libreoffice`（下载较大，耐心等） |
| `【图缺失：flowchart.png】` | 流程图与 DOCX 不在同一目录。把图写进与产物同目录（如都用 `--out flowchart.png`），或 build 时加 `--img /路径/flowchart.png`（已支持自动回退查找） |
| `Cannot find module 'docx'` | docx 被装成了全局，require 找不到。进**技能目录**本地装：`cd ~/.claude/skills/ebm-report-docx && npm install`（包内已带 `package.json`） |
| `No module named 'matplotlib'` | pip 与 python3 不是同一个解释器。用 `python3 -m pip install matplotlib pillow --break-system-packages`；若报 externally-managed，则 `python3 -m venv .venv && .venv/bin/pip install matplotlib pillow`（脚本会自动切到 .venv 运行） |
| DOCX 在 Windows 上字体不同 | 正文用 `PingFang SC`，Windows 会由 Word 自动替换为本地中文字体，不影响阅读；如需指定可改 `meta.body_font` |

---

## 注意事项

- **医学免责**：本工具产出的是证据综合，须由专业人员复核；报告非个体化医嘱。
- **版权**：引用须改写转述并保留 DOI，不照抄原文摘要。
- **字体**：DOCX 正文 `PingFang SC`（跨平台靠 Word 替换）；流程图按 `.ttc` 文件路径绑定 CJK 字体。
- **质检不可省**：交付前务必跑 `qc.sh` 并逐页核对（中文无方块 / 表格不断行 / DOI 完整 / 流程图清晰 / 页眉页脚正常）。
