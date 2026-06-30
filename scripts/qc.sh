#!/usr/bin/env bash
# qc.sh — 文档质检循环：校验 → 转 PDF → 逐页转 JPG，供 agent 逐页 view 自检。
# 用法: bash scripts/qc.sh report.docx [out_dir]
set -euo pipefail

DOCX="${1:-report.docx}"
OUTDIR="${2:-qc_out}"
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ ! -f "$DOCX" ]; then echo "[qc] 找不到 $DOCX" >&2; exit 1; fi
mkdir -p "$OUTDIR"

# 1) 校验（优先用公开 docx skill 的 validate.py；找不到则跳过）
VALIDATE=""
for p in \
  "/mnt/skills/public/docx/scripts/office/validate.py" \
  "$SKILL_DIR/../docx/scripts/office/validate.py" \
  "$HOME/.claude/skills/docx/scripts/office/validate.py" \
  "$HOME/.openclaw/skills/docx/scripts/office/validate.py" ; do
  [ -f "$p" ] && VALIDATE="$p" && break
done
if [ -n "$VALIDATE" ]; then
  echo "[qc] 校验 DOCX ..."; python3 "$VALIDATE" "$DOCX" || { echo "[qc] 校验未通过" >&2; exit 2; }
else
  echo "[qc] 未找到 validate.py，跳过 XML 校验（建议安装公开 docx skill）。"
fi

# 2) 转 PDF
echo "[qc] 转 PDF ..."
SOFFICE=""
for p in \
  "/mnt/skills/public/docx/scripts/office/soffice.py" \
  "$HOME/.claude/skills/docx/scripts/office/soffice.py" ; do
  [ -f "$p" ] && SOFFICE="$p" && break
done
if [ -n "$SOFFICE" ]; then
  python3 "$SOFFICE" --headless --convert-to pdf --outdir "$OUTDIR" "$DOCX" >/dev/null
else
  soffice --headless --convert-to pdf --outdir "$OUTDIR" "$DOCX" >/dev/null 2>&1 \
    || libreoffice --headless --convert-to pdf --outdir "$OUTDIR" "$DOCX" >/dev/null 2>&1
fi

PDF="$OUTDIR/$(basename "${DOCX%.*}").pdf"
[ -f "$PDF" ] || { echo "[qc] PDF 生成失败" >&2; exit 3; }

# 3) 逐页转 JPG
echo "[qc] 逐页转 JPG ..."
pdftoppm -jpeg -r 90 "$PDF" "$OUTDIR/page" >/dev/null
echo "[qc] 完成。请逐页查看："
ls "$OUTDIR"/page-*.jpg
echo "[qc] 自检清单：① 中文无方块  ② 表格不跨页断行  ③ DOI 链接完整  ④ 流程图清晰  ⑤ 页眉页脚/页码正常"
