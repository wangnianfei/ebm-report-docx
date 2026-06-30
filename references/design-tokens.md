# 设计常量（design-tokens.md）

改风格只动这里对应的值（脚本顶部常量）。

## 颜色（hex，不带 #）
| 角色 | 值 | 用途 |
|---|---|---|
| NAVY | 1F4E79 | 主标题、H1、病例表表头 |
| BLUE | 2E75B6 | H2、强调线、流程图治愈路径 |
| RED | 9E1B32 | 警示、不推荐项 |
| GREEN | 548235 / 375623 | 流程图局部巩固 |
| GREY | 595959 | 辅助文字、页眉页脚 |
| LIGHTBLUE | DCE6F1 | keyvalue 左列底色 |
| ROWALT | F2F6FB | 表格隔行底色 |
| CODEBG | F2F3F5 | 代码块底色 |
| HEADERFILL | 1F4E79 | 表头底色 |
| CROSS | 7030A0 | 流程图"贯穿措施"条 |

## 字体
- 正文 CJK：`PingFang SC`（macOS 原生；Windows 由 Word 自动替换）。改 `meta.body_font`。
- 等宽（代码块/行内代码）：`Courier New`。改 `meta.mono_font`。
- 流程图 CJK：脚本按 `.ttc` 路径绑定，候选含 Noto Sans CJK SC / PingFang / Source Han / 文泉驿。

## 页面
- 默认 A4（11906 × 16838 DXA）；`meta.page="letter"` 切美式 Letter。
- 页边距 1 英寸（1440 DXA）；正文宽 = 页宽 − 2880。

## 字号（docx 半磅；size:21 = 10.5pt）
- 正文 21；H1 28；H2 23；表格 19；页眉页脚 16；主标题 32。

## 表格铁律
- `width` 与每个 cell `width` 都设；`columnWidths` 之和 = 表宽。
- 隔行底色用 `ShadingType.CLEAR`（不是 SOLID）。
- 所有行 `cantSplit:true` 防跨页断行。

## 流程图布局
- 坐标系 0–100 宽；高度随路径步骤数自适应（`fig_h = 6.6 + 1.55 × n`）。
- 步骤色由 `kind` 决定：chemo/hdct=蓝，local=绿，路径B=灰。
