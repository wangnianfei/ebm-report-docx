# -*- coding: utf-8 -*-
"""
flowchart.py — 渲染"双路径临床诊疗"流程图为 PNG。
用法:
    python scripts/flowchart.py --content report_content.json --out flowchart.png
读取 content["flowchart"]；若不存在则跳过（退出码 0，不报错）。

flowchart 字段示例见 examples/sample_content.json。
关键设计:
  - 中文字体按 .ttc 文件路径直接绑定 FontProperties(fname=...)，
    避免 matplotlib 用 family 名查找 .ttc 失败导致满屏方块。
  - 路径 A/B 步骤数可变，纵向自动布局。
"""
import argparse, json, os, subprocess, sys

# 自举：若当前 python 无 matplotlib 但技能目录存在 .venv，则切到 .venv 再运行。
def _ensure_venv():
    try:
        import matplotlib  # noqa: F401
        return
    except ImportError:
        pass
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for cand in (os.path.join(here, ".venv", "bin", "python"),
                 os.path.join(here, ".venv", "Scripts", "python.exe")):
        if os.path.exists(cand) and os.path.realpath(cand) != os.path.realpath(sys.executable):
            os.execv(cand, [cand] + sys.argv)
_ensure_venv()

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from matplotlib.font_manager import FontProperties

# ---------- 字体定位（跨平台）----------
def find_cjk_font():
    candidates = [
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",   # Debian/Ubuntu
        "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc",
        "/System/Library/Fonts/PingFang.ttc",                       # macOS
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    # 退路: 用 fc-match 解析
    for name in ("Noto Sans CJK SC", "PingFang SC", "Source Han Sans SC", "WenQuanYi Zen Hei"):
        try:
            out = subprocess.run(["fc-match", "-f", "%{file}", name],
                                 capture_output=True, text=True, timeout=5)
            if out.returncode == 0 and out.stdout.strip() and os.path.exists(out.stdout.strip()):
                return out.stdout.strip()
        except Exception:
            pass
    return None

FONT_PATH = find_cjk_font()
FP = FontProperties(fname=FONT_PATH) if FONT_PATH else FontProperties()

# ---------- 配色 ----------
C = dict(TOP="#1F4E79", DEC="#C45911", A="#2E75B6", B="#7F7F7F",
         LOCAL="#548235", NOTE="#9E1B32", CROSS="#7030A0", HDCT="#2E75B6")
KIND_COLOR = {"chemo": C["A"], "hdct": C["HDCT"], "local": C["LOCAL"], "b": C["B"]}
KIND_FACE  = {"chemo": "#DEEAF6", "hdct": "#DEEAF6", "local": "#E2EFDA", "b": "#EDEDED"}
KIND_TEXT  = {"chemo": "#1F4E79", "hdct": "#1F4E79", "local": "#375623", "b": "#404040"}

def render(fc, out_path):
    pa = fc.get("path_a", {}); pb = fc.get("path_b", {})
    a_steps = pa.get("steps", []); b_steps = pb.get("steps", [])
    n = max(len(a_steps), len(b_steps), 1)

    # 画布高度随步骤数自适应
    fig_h = 6.6 + 1.55 * n
    fig, ax = plt.subplots(figsize=(9.2, fig_h), dpi=200)
    H = 100 * fig_h / 9.2  # 维持等比坐标
    ax.set_xlim(0, 100); ax.set_ylim(0, H); ax.axis("off")

    def text(x, y, s, color, fs, bold=True):
        ax.text(x, y, s, ha="center", va="center", color=color, fontsize=fs,
                fontproperties=FP, fontweight="bold" if bold else "normal",
                zorder=3, linespacing=1.45)

    def box(x, y, w, h, s, fill, fc_="white", fs=10.5, bold=True, edge=None, rad=2.2):
        ax.add_patch(FancyBboxPatch((x-w/2, y-h/2), w, h,
                     boxstyle=f"round,pad=0.3,rounding_size={rad}", linewidth=1.6,
                     edgecolor=edge or fill, facecolor=fill, zorder=2))
        text(x, y, s, fc_, fs, bold)

    def diamond(x, y, w, h, s, fill, fs=10.5):
        ax.add_patch(mpatches.Polygon([(x, y+h/2), (x+w/2, y), (x, y-h/2), (x-w/2, y)],
                     closed=True, linewidth=1.6, edgecolor=fill, facecolor=fill, zorder=2))
        text(x, y, s, "white", fs, True)

    def arrow(x1, y1, x2, y2, color="#404040", lw=1.8, ls="-"):
        ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>",
                     mutation_scale=16, linewidth=lw, color=color, linestyle=ls,
                     shrinkA=2, shrinkB=2, zorder=1))

    def label(x, y, s, color, fs=9.5):
        ax.text(x, y, s, ha="center", va="center", color=color, fontsize=fs,
                fontproperties=FP, fontweight="bold", zorder=4,
                bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="none", alpha=0.9))

    y = H - 4
    if fc.get("title"):
        text(50, y, fc["title"], C["TOP"], 13.5); y -= 5.5
    if fc.get("top"):
        box(50, y, 74, 7.5, fc["top"], C["TOP"], fs=10.5); y -= 7.0
        arrow(50, y+3.3, 50, y); 
    if fc.get("assessment"):
        y -= 1.2
        box(50, y, 80, 6.8, fc["assessment"], "#DCE6F1", "#1F4E79", 9.3, False, "#9DB8D6")
        y -= 6.6; arrow(50, y+3.0, 50, y-1)

    # decision diamond
    y -= 7
    box_decision_y = y
    diamond(50, y, 40, 11, fc.get("decision", ""), C["DEC"], 10.5)
    arrow(30, y, 16, y, color=C["A"]); label(23, y+2.5, fc.get("yes_label", "是"), C["A"])
    arrow(70, y, 84, y, color=C["B"]); label(77, y+2.5, fc.get("no_label", "否"), C["B"])

    # path headers
    y -= 9
    AX, BX = 25, 75
    box(AX, y, 40, 7.2, pa.get("title", "路径 A"), C["A"], fs=11.5)
    box(BX, y, 40, 7.2, pb.get("title", "路径 B"), C["B"], fs=11.5)
    arrow(AX, y-3.6, AX, y-6.2, color=C["A"])
    arrow(BX, y-3.6, BX, y-6.2, color=C["B"])

    # steps (variable count)
    step_h = 9.4; gap = 12.2
    sy = y - 6.2 - step_h/2
    a_y_last = b_y_last = sy
    for i in range(n):
        if i < len(a_steps):
            st = a_steps[i]
            kind = st.get("kind", "chemo")
            box(AX, sy, 44, step_h, st.get("text", ""), KIND_FACE.get(kind, "#DEEAF6"),
                KIND_TEXT.get(kind, "#1F4E79"), 9.5, True, KIND_COLOR.get(kind, C["A"]))
            if i < len(a_steps) - 1:
                nxt_kind = a_steps[i+1].get("kind", "chemo")
                arrow(AX, sy-step_h/2, AX, sy-gap+step_h/2, color=KIND_COLOR.get(nxt_kind, C["A"]))
            a_y_last = sy
        if i < len(b_steps):
            st = b_steps[i]
            txt = st.get("text", "") if isinstance(st, dict) else str(st)
            box(BX, sy, 44, step_h, txt, "#EDEDED", "#404040", 9.5, True, C["B"])
            if i < len(b_steps) - 1:
                arrow(BX, sy-step_h/2, BX, sy-gap+step_h/2, color=C["B"], ls="--")
            b_y_last = sy
        sy -= gap

    # converge to cross-cutting bar
    conv_y = min(a_y_last, b_y_last) - step_h/2 - 5.5
    arrow(AX, a_y_last-step_h/2, 42, conv_y+3, color="#808080")
    arrow(BX, b_y_last-step_h/2, 58, conv_y+3, color="#808080")

    cy = conv_y
    if fc.get("crosscutting"):
        box(50, cy, 88, 6.6, fc["crosscutting"], C["CROSS"], fs=10.2); cy -= 6.9
        arrow(50, cy+3.2, 50, cy, color=C["NOTE"])
    if fc.get("not_recommended"):
        cy -= 1.0
        box(50, cy, 88, 7.2, fc["not_recommended"], "#F8E1E4", C["NOTE"], 9.6, True, C["NOTE"])
        cy -= 7.0
    if fc.get("prognosis"):
        cy -= 1.0
        box(50, cy, 88, 5.8, fc["prognosis"], "#FFF2CC", "#7F6000", 9.2, False, "#D6B656")
        cy -= 5.8
    if fc.get("disclaimer"):
        cy -= 2.0
        ax.text(50, cy, fc["disclaimer"], ha="center", va="center", fontsize=8.6,
                fontproperties=FP, color="#595959", style="italic"); cy -= 2.0

    # legend
    legend = fc.get("legend")
    if legend:
        cy -= 3.0
        legend_color = {"A": C["A"], "LOCAL": C["LOCAL"], "B": C["B"],
                        "CROSS": C["CROSS"], "NOTE": C["NOTE"]}
        m = len(legend); span = 84; x0 = 8
        for i, item in enumerate(legend):
            lbl, key = item[0], item[1]
            cx = x0 + span * i / max(m-1, 1)
            ax.add_patch(mpatches.FancyBboxPatch((cx-1.4, cy-1.0), 2.8, 2.0,
                         boxstyle="round,pad=0.1,rounding_size=0.6",
                         facecolor=legend_color.get(key, "#888"),
                         edgecolor=legend_color.get(key, "#888"), zorder=3))
            ax.text(cx, cy-3.2, lbl, ha="center", va="center", fontsize=8.4,
                    fontproperties=FP, color="#404040", zorder=3)

    plt.subplots_adjust(left=0.01, right=0.99, top=0.99, bottom=0.01)
    plt.savefig(out_path, dpi=200, bbox_inches="tight", facecolor="white", pad_inches=0.15)
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--content", required=True)
    ap.add_argument("--out", default="flowchart.png")
    args = ap.parse_args()

    with open(args.content, encoding="utf-8") as f:
        content = json.load(f)
    fc = content.get("flowchart")
    if not fc:
        print("[flowchart] content 无 flowchart 字段，跳过。")
        return
    if FONT_PATH is None:
        print("[flowchart] 警告: 未找到中文字体，CJK 可能渲染为方块。", file=sys.stderr)
    render(fc, args.out)
    print(f"[flowchart] 已生成 {args.out}（字体: {FONT_PATH}）")


if __name__ == "__main__":
    main()
