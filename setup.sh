#!/usr/bin/env bash
# setup.sh — 一次性安装依赖。在技能目录内运行：bash setup.sh
# 关键点：docx 必须【本地】安装（require 才找得到）；matplotlib 用【同一个 python3】安装。
set -e
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

echo "[setup] 本地安装 docx-js（生成 ./node_modules）..."
if command -v npm >/dev/null 2>&1; then
  npm install            # 读 package.json，本地装 docx —— 不要用 -g
else
  echo "[setup] 未找到 npm，请先安装 Node.js：https://nodejs.org （macOS: brew install node）" >&2
fi

echo "[setup] 用同一个 python3 安装 matplotlib / pillow ..."
PY="$(command -v python3 || command -v python || true)"
if [ -z "$PY" ]; then
  echo "[setup] 未找到 python3，请先安装（macOS: brew install python）" >&2
else
  if "$PY" -m pip install matplotlib pillow --break-system-packages 2>/dev/null \
     || "$PY" -m pip install matplotlib pillow 2>/dev/null; then
    echo "[setup] matplotlib 安装成功（解释器：$PY）"
  else
    echo "[setup] 直接 pip 失败（可能是 PEP668 externally-managed），改用本地虚拟环境 .venv ..."
    "$PY" -m venv .venv
    ./.venv/bin/pip install --upgrade pip >/dev/null
    ./.venv/bin/pip install matplotlib pillow
    echo "[setup] 已装进 .venv —— 画图请用： ./.venv/bin/python scripts/flowchart.py ..."
  fi
fi

OS="$(uname -s)"
if [ "$OS" = "Darwin" ]; then
  echo "[setup] macOS：安装 LibreOffice + poppler（中文字体 PingFang/Noto 系统自带）..."
  if command -v brew >/dev/null 2>&1; then
    brew list --cask libreoffice >/dev/null 2>&1 || brew install --cask libreoffice || true
    brew list poppler >/dev/null 2>&1 || brew install poppler || true
  else
    echo "[setup] 未检测到 Homebrew，请先安装：https://brew.sh"
  fi
else
  echo "[setup] Linux：安装 LibreOffice + poppler + Noto CJK 字体 ..."
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update -y && sudo apt-get install -y libreoffice poppler-utils fonts-noto-cjk
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y libreoffice poppler-utils google-noto-sans-cjk-fonts
  else
    echo "[setup] 未识别的包管理器，请手动安装 libreoffice / poppler-utils / noto-cjk 字体。"
  fi
fi

echo ""
echo "[setup] 完成。自检："
echo "  node -e \"require('docx');console.log('docx ok')\""
echo "  python3 -c \"import matplotlib;print('mpl ok')\"   # 若用了 .venv 则： ./.venv/bin/python -c \"import matplotlib\""
echo "  which soffice libreoffice pdftoppm"
