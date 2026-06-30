# ebm-report-docx

> Turn a clinical question into a finished deliverable: **search the evidence → synthesize a conclusion-first report → generate a treatment-pathway flowchart → typeset a polished Chinese DOCX → run a page-by-page QC pass.**
> The same `SKILL.md` works in **Claude Code** and **OpenClaw** without modification.

---

## What it does

- Splits the clinical question into sub-topic queries and searches **PubMed** (via the PubMed MCP), keeping a DOI for every reference and paraphrasing everything (no verbatim copying).
- Synthesizes the findings into a **conclusion-first** evidence report.
- Auto-generates a **two-pathway treatment flowchart** (variable number of steps per path; CJK text renders correctly).
- Typesets a **polished DOCX**: case-summary table, flowchart, tiered-pathway table, reference table with clickable DOIs, headers/footers with page numbers.
- Ships a built-in **QC loop** (render → PDF → page images) so you can eyeball every page before delivery.

---

## Prerequisites

| Dependency | Used for | Check |
|---|---|---|
| Node.js (with npm) | Run docx-js to build the Word file | `node -v` |
| Python 3 | Run matplotlib to draw the flowchart | `python3 --version` |
| LibreOffice | DOCX → PDF (QC) | `soffice --version` |
| Poppler | PDF → JPG (QC) | `pdftoppm -v` |
| CJK fonts | Chinese rendering | bundled on macOS; install Noto CJK on Linux |

> No Node/Python on macOS? `brew install node python`
> `setup.sh` handles the rest automatically (see below).

---

## Installation

### A. Claude Code

**macOS / Linux**
```bash
mkdir -p ~/.claude/skills
unzip -o ~/Downloads/ebm-report-docx.zip -d ~/.claude/skills/
rm -rf ~/.claude/skills/__MACOSX        # remove macOS unzip cruft (if any)

cd ~/.claude/skills/ebm-report-docx
chmod +x setup.sh scripts/qc.sh
bash setup.sh                            # one-time dependency install
```

**Windows (PowerShell)**
```powershell
New-Item -ItemType Directory -Force "$HOME\.claude\skills" | Out-Null
Expand-Archive -Force "$HOME\Downloads\ebm-report-docx.zip" "$HOME\.claude\skills\"
# Install deps manually: Node, Python, LibreOffice, poppler (e.g. via scoop/choco)
cd "$HOME\.claude\skills\ebm-report-docx"
npm install docx ; pip install matplotlib pillow
```

> Team sharing: drop the folder into a repo at `.claude/skills/ebm-report-docx/` and commit it; teammates get it on clone.

### B. OpenClaw

Same files, different directory:
```bash
mkdir -p ~/.openclaw/skills
unzip -o ~/Downloads/ebm-report-docx.zip -d ~/.openclaw/skills/
rm -rf ~/.openclaw/skills/__MACOSX
cd ~/.openclaw/skills/ebm-report-docx && chmod +x setup.sh scripts/qc.sh && bash setup.sh
```

> ⚠️ The path must be `…/skills/ebm-report-docx/SKILL.md` — **do not nest an extra folder**.
> After creating a new top-level `skills` directory, **restart the session** so it gets watched.

---

## Verify the install (run the bundled example)

```bash
cd ~/.claude/skills/ebm-report-docx        # or ~/.openclaw/skills/...

node -e "require('docx')" && python3 -c "import matplotlib" && echo deps-ok

python3 scripts/flowchart.py  --content examples/sample_content.json --out /tmp/flowchart.png
node    scripts/build_docx.js  --content examples/sample_content.json --out /tmp/report.docx --img /tmp/flowchart.png
bash    scripts/qc.sh /tmp/report.docx       # produces PDF + per-page JPGs
open /tmp/report.docx                         # macOS preview (Linux: xdg-open)
```

If `report.docx` opens cleanly — Chinese without tofu boxes, a crisp flowchart, clickable DOIs — you're set.

---

## Connect the PubMed MCP

**Manual (simplest, recommended)**
```bash
claude mcp add --transport http pubmed https://pubmed.mcp.claude.com/mcp --scope user
# Then run /mcp inside a session to authorize
```

**Or as a plugin**: `.claude-plugin/plugin.json` already declares this MCP server; enable it the way Claude Code loads plugins. In OpenClaw, add the same HTTP endpoint via its own connector config.

> Verify the endpoint against the PubMed MCP service actually available to you.

---

## Usage

- **Auto-trigger**: ask Claude to "turn this clinical question into an evidence-based Word report with a flowchart" — the description match fires the skill.
- **Explicit**: `/ebm-report-docx`.
- **Manual run**: prepare a `report_content.json` (schema in `examples/sample_content.json`), then:
  ```bash
  python3 scripts/flowchart.py --content report_content.json --out flowchart.png
  node    scripts/build_docx.js --content report_content.json --out report.docx
  bash    scripts/qc.sh report.docx
  ```

### Input: `report_content.json`
- Block types: `para` · `h2` · `bullets` · `numbers` · `keyvalue` · `table` · `callout` · `code` · `image`
- Inline markup: `**bold**` and `` `mono` ``
- A `references` array (`num/authors/journal/topic/doi`) renders as a table with clickable DOIs
- The `flowchart` field drives the figure (`top/assessment/decision/path_a/path_b/crosscutting/not_recommended/prognosis/legend`)

---

## Repository layout

```
ebm-report-docx/
├── SKILL.md                      # Entry point: trigger description + full pipeline + QC checklist
├── scripts/
│   ├── flowchart.py              # Two-pathway flowchart (binds the .ttc font by path; variable steps)
│   ├── build_docx.js             # docx-js generator (dual-width tables + cantSplit + DOI hyperlinks)
│   └── qc.sh                     # validate → PDF → JPG QC
├── references/
│   ├── report-template.md        # Report skeleton
│   └── design-tokens.md          # Colors / fonts / page constants
├── examples/sample_content.json  # Runnable end-to-end example
├── assets/                       # Optional: logo / header templates
├── setup.sh                      # One-time dependency install (macOS / Linux auto-branch)
├── .claude-plugin/plugin.json    # Plugin manifest (bundles the PubMed MCP)
└── README.md
```

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Skill never triggers | New top-level skills dir created but session not restarted; or an extra nested folder. Confirm `…/skills/ebm-report-docx/SKILL.md` exists |
| Flowchart shows tofu boxes for Chinese | Missing CJK font. Linux: `sudo apt-get install -y fonts-noto-cjk`; macOS ships them |
| `qc.sh` can't find validate.py | Also install Anthropic's public `docx` skill into `~/.claude/skills/` for sturdier validation; otherwise QC skips XML validation automatically |
| `soffice: command not found` | LibreOffice not installed. macOS: `brew install --cask libreoffice` (large download, be patient) |
| `【图缺失：flowchart.png】` placeholder | Flowchart and DOCX are in different dirs. Put the PNG next to the output (e.g. both `--out flowchart.png`), or pass `--img /path/flowchart.png` to build (auto-fallback search is built in) |
| `Cannot find module 'docx'` | docx was installed globally; `require` can't find it. Install **locally** in the skill dir: `cd ~/.claude/skills/ebm-report-docx && npm install` (the bundled `package.json` declares it) |
| `No module named 'matplotlib'` | `pip` and your `python3` differ. Use `python3 -m pip install matplotlib pillow --break-system-packages`; if it errors `externally-managed`, run `python3 -m venv .venv && .venv/bin/pip install matplotlib pillow` (flowchart.py auto-switches to `.venv`) |
| Different font on Windows | Body uses `PingFang SC`; Word substitutes a local CJK font automatically — readable, just different. Override via `meta.body_font` |

---

## Notes & disclaimer

- **Medical disclaimer**: output is an evidence synthesis and must be reviewed by a qualified professional; the report is **not** individualized medical advice.
- **Copyright**: references must be paraphrased and carry a DOI — never reproduce source abstracts verbatim.
- **Fonts**: DOCX body uses `PingFang SC` (cross-platform via Word substitution); the flowchart binds a CJK font by `.ttc` file path.
- **Never skip QC**: always run `qc.sh` and review every page before delivery (no tofu boxes / no rows split across pages / DOIs intact / flowchart legible / headers & footers correct).

---

## License

Choose and add a license (e.g. MIT) before publishing publicly.
