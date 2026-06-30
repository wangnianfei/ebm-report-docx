# 循证报告骨架（report-template.md）

写作原则：**结论先行**、证据分级（RCT > 队列 > 个案 > 综述意见）、每个事实尽量挂 DOI、全部改写转述。
下列每一节对应 `report_content.json` 里的一个 `section`（`heading` + `blocks`）。

## 标题区（meta）
- `title_lines`：1–2 行主标题
- `subtitle`：副标题（如"全身治疗循证医学报告"）
- `source_line` / `date` / `header` / `footer_note`

## 重要说明（content.disclaimer）
一段免责声明：本报告为证据综合，供 MDT 与主管医师参考，方案剂量遵循所在中心，非个体化医嘱。渲染为 warn callout。

## 一、病例摘要
- `keyvalue` 表：病理类型 / 既往治疗 / 当前状态 / 已暴露药物 / 临床定位 / 核心难点
- 一段 `para` 预后定位（红字关键句可用 **加粗**）

## 二、核心推荐（结论先行）
- 若干 `h2` 分组（A 治愈意图 / B 姑息 / C 不推荐 / D 贯穿），每组下 `numbers` 或 `bullets`
- 把"首选方案、序贯方案、局部巩固"写清；不推荐项明确标注

## 三、推荐治疗路线流程图
- 一句 `para` 引导
- 一个 `image` 块引用 `flowchart.png`
- 对应 `content.flowchart`（top / assessment / decision / path_a / path_b / crosscutting / not_recommended / prognosis / legend）

## 四、证据详解
- 按疗法分 `h2` 小节（常规化疗 / 大剂量化疗+ASCR / 免疫 / 靶向…）
- 每条结论用 `bullets` 或 `para`，关键研究写"作者 年份"，正文不堆 DOI（DOI 进文献表）
- 阴性证据要写出来（如免疫单药无效）

## 五、局部与支持治疗
- `numbers`：局部放疗/SRS、转移灶处理、残留灶手术、支持/姑息

## 六、分层推荐路线
- `table`：列"临床情景 | 推荐路线"

## 七、关键临床决策要点
- `bullets`：标志物、难治定义、治疗适应性、剂量/毒性边界

## 八、局限性与说明
- `bullets`：证据等级局限、剂量须遵循中心、非个体化医嘱

## 参考文献（content.references）
数组，每项：`{num, authors, journal, topic, doi}`。渲染为表格，DOI 自动转可点击超链接。
`references_heading` / `references_note` 可选。
