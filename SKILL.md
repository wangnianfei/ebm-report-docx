---
name: ebm-report-docx
description: >
  生成中文循证医学报告并排版为正式 DOCX（含病例摘要表、推荐治疗路线流程图、
  分层路线表、关键决策要点、参考文献表与可点击 DOI、页眉页脚页码）。当用户要
  "循证报告 / EBM / 诊疗方案 / 医学综述 / 带流程图的临床报告 / 把临床问题做成 Word"
  时使用。可配合 PubMed MCP 检索证据。同一 SKILL.md 在 Claude Code 与 OpenClaw 通用。
---

# 循证报告 → DOCX 流水线（ebm-report-docx）

把一个临床/医学问题，做成"先检索证据 → 综合成结论先行的报告 → 配一张治疗路线流程图 → 排版为正式中文 DOCX → 逐页质检"的成品。

## 何时使用
用户希望把某个临床问题/诊疗决策，产出**带证据引用与正式排版**的 Word 报告（通常还要一张治疗路线流程图与参考文献表）。

## 总流程（务必按序执行）

1. **检索证据**
   - 优先用 **PubMed MCP**（`search_articles` → 取 PMID，`get_article_metadata` → 取 DOI/摘要/期刊）。
   - 把临床问题**拆成多条正交查询**分别检索（如：复发挽救 / 大剂量化疗 / 难治方案 / 免疫 / 转移处理），不要一条长 query。
   - query 太多 `AND` 返回 0 条时，**立即删词换更宽关键词重试**。
   - PubMed 覆盖不到的（最新试验状态、指南动态）用 web 搜索补。
   - **每条引用保留 DOI；全部改写转述，绝不照抄摘要原文（版权）。**

2. **综合写作**：按 `references/report-template.md` 的骨架组织内容（**结论先行**：核心推荐 → 证据详解 → 局部/支持 → 分层路线表 → 决策要点 → 局限性 → 文献表）。把内容落成一个 `report_content.json`（schema 见 `examples/sample_content.json`）。

3. **生成流程图**（可选但推荐）：
   ```bash
   python scripts/flowchart.py --content report_content.json --out flowchart.png
   ```
   中文字体由脚本按 `.ttc` 文件路径自动绑定（避免方块）。在 `report_content.json` 里放一个 `{"type":"image","path":"flowchart.png",...}` 块引用它。

4. **生成 DOCX**：
   ```bash
   node scripts/build_docx.js --content report_content.json --out report.docx
   ```
   正文默认字体 `PingFang SC`（meta.body_font 可改）。表格自动双宽度 + `cantSplit`，DOI 自动转超链接。

5. **质检（不可省，质量主要来自这一步）**：
   ```bash
   bash scripts/qc.sh report.docx
   ```
   它会校验 XML、转 PDF、逐页转 JPG。**然后逐页 view 这些 JPG 自检**：①中文无方块 ②表格不跨页断行 ③DOI 完整 ④流程图清晰 ⑤页眉页脚正常。发现问题就改 `report_content.json` 或脚本，重跑 4–5。

6. 通过后把 `report.docx` 交付用户。

## 输入约定
- 唯一输入是 `report_content.json`（见 `examples/sample_content.json`）。
- block 类型：`para | h2 | bullets | numbers | keyvalue | table | callout | code | image`。
- 行内可用 `**加粗**` 与 `` `等宽` ``。
- `references` 数组渲染为带 DOI 超链接的表格。

## 依赖
首次使用先跑 `bash setup.sh`（装 docx-js / matplotlib / LibreOffice / poppler / Noto CJK 字体）。

## 参考文件
- `references/report-template.md` — 报告骨架与各节写法。
- `references/design-tokens.md` — 配色、字体、页面常量（要改风格看这里）。
- `examples/sample_content.json` — 可直接跑通的完整示例（NGGCT 报告精简版）。

## 配套 MCP
本技能可作为插件携带 PubMed MCP（见 `.claude-plugin/plugin.json`）。Claude Code 也可手动接：
```bash
claude mcp add --transport http pubmed https://pubmed.mcp.claude.com/mcp --scope user
```
