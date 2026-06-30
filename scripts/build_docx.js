/**
 * build_docx.js — 把 content JSON 渲染为正式中文 DOCX。
 * 用法:
 *   node scripts/build_docx.js --content report_content.json --out report.docx [--img flowchart.png]
 *
 * 内容模型见 examples/sample_content.json。支持的 block.type:
 *   para | h2 | bullets | numbers | keyvalue | table | callout | code | image
 * 末尾可选 references（渲染为带 DOI 超链接的表格）。
 *
 * 排版铁律(来自 docx skill):
 *   A4 显式设页 / 标题用 exact id 覆盖 / 列表用 numbering.config /
 *   表格双宽度 + cantSplit:true / ShadingType.CLEAR / DOI 用 ExternalHyperlink /
 *   页眉页脚用 PageNumber。
 */
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  Header, Footer, AlignmentType, LevelFormat, ExternalHyperlink, HeadingLevel,
  BorderStyle, WidthType, ShadingType, VerticalAlign, PageNumber, PageBreak
} = require("docx");

// ---------- args ----------
function arg(name, def) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const CONTENT = arg("content", "report_content.json");
const OUT = arg("out", "report.docx");
const IMG = arg("img", null);
const content = JSON.parse(fs.readFileSync(CONTENT, "utf-8"));
const meta = content.meta || {};

// ---------- design tokens ----------
const FONT = meta.body_font || "PingFang SC";
const MONO = meta.mono_font || "Courier New";
const NAVY = "1F4E79", BLUE = "2E75B6", RED = "9E1B32", GREY = "595959";
const LIGHTBLUE = "DCE6F1", ROWALT = "F2F6FB", CODEBG = "F2F3F5", HEADERFILL = "1F4E79";
const PAGE = (meta.page || "A4").toUpperCase();
const PG = PAGE === "LETTER" ? { w: 12240, h: 15840 } : { w: 11906, h: 16838 };
const CONTENT_W = PG.w - 2880; // 1" margins

const bd = { style: BorderStyle.SINGLE, size: 1, color: "BFBFBF" };
const cellBorders = { top: bd, bottom: bd, left: bd, right: bd };

function t(text, o = {}) { return new TextRun({ text: String(text), font: FONT, size: 21, ...o }); }

// inline markup: **bold** 与 `code`
function runs(str, base = {}) {
  const out = []; const re = /\*\*([^*]+)\*\*|`([^`]+)`/g; let last = 0, m;
  str = String(str);
  while ((m = re.exec(str)) !== null) {
    if (m.index > last) out.push(t(str.slice(last, m.index), base));
    if (m[1] !== undefined) out.push(t(m[1], { bold: true, ...base }));
    else out.push(t(m[2], { font: MONO, size: 20, ...base }));
    last = re.lastIndex;
  }
  if (last < str.length) out.push(t(str.slice(last), base));
  return out.length ? out : [t("", base)];
}

const P = (str, o = {}) => new Paragraph({ children: runs(str), spacing: { after: 120, line: 300 }, alignment: AlignmentType.JUSTIFIED, ...o });

function H1(str) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 140 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: BLUE, space: 2 } },
    children: [t(str, { size: 28, bold: true, color: NAVY })],
  });
}
function H2(str) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 },
    children: [t(str, { size: 23, bold: true, color: BLUE })],
  });
}
const numItem = (str, ref) => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 80, line: 300 }, alignment: AlignmentType.JUSTIFIED, children: runs(str) });
const bulletItem = (str, lvl = 0) => new Paragraph({ numbering: { reference: "bullets", level: lvl }, spacing: { after: 70, line: 300 }, alignment: AlignmentType.JUSTIFIED, children: runs(str) });

function codeBlock(lines) {
  const paras = lines.map((ln, i) => new Paragraph({
    spacing: { after: i === lines.length - 1 ? 0 : 20, line: 264 },
    children: [new TextRun({ text: ln === "" ? " " : ln, font: MONO, size: 19 })],
  }));
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [CONTENT_W],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      borders: cellBorders, width: { size: CONTENT_W, type: WidthType.DXA },
      shading: { fill: CODEBG, type: ShadingType.CLEAR },
      margins: { top: 100, bottom: 100, left: 160, right: 140 }, children: paras,
    })] })],
  });
}

function calloutBlock(b) {
  const palette = {
    warn:   { bg: "FFF8E6", bar: "D6B656", title: "7F6000", text: "5F4B00" },
    info:   { bg: "DEEAF6", bar: BLUE,     title: NAVY,     text: "1F3864" },
    danger: { bg: "F8E1E4", bar: RED,      title: RED,      text: "5F1622" },
  };
  const c = palette[b.style || "warn"];
  const kids = [];
  if (b.title) kids.push(new Paragraph({ spacing: { after: 40 }, children: [t(b.title, { size: 20, bold: true, color: c.title })] }));
  kids.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 0, line: 290 }, children: runs(b.text, { color: c.text, size: 19 }) }));
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [CONTENT_W],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      borders: { top: { style: BorderStyle.SINGLE, size: 4, color: c.bar }, bottom: { style: BorderStyle.SINGLE, size: 4, color: c.bar }, left: { style: BorderStyle.SINGLE, size: 16, color: c.bar }, right: { style: BorderStyle.SINGLE, size: 4, color: c.bar } },
      width: { size: CONTENT_W, type: WidthType.DXA },
      shading: { fill: c.bg, type: ShadingType.CLEAR },
      margins: { top: 100, bottom: 100, left: 160, right: 140 }, children: kids,
    })] })],
  });
}

function genericTable(b) {
  const headers = b.headers || [];
  const cols = headers.length || (b.rows[0] ? b.rows[0].length : 1);
  let widths = b.widths;
  if (!widths || widths.length !== cols) {
    const each = Math.floor(CONTENT_W / cols); widths = Array(cols).fill(each);
    widths[cols - 1] = CONTENT_W - each * (cols - 1);
  }
  const rows = [];
  if (headers.length) {
    rows.push(new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) =>
      new TableCell({ borders: cellBorders, width: { size: widths[i], type: WidthType.DXA },
        shading: { fill: HEADERFILL, type: ShadingType.CLEAR },
        margins: { top: 70, bottom: 70, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER,
        children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [t(h, { size: 19, bold: true, color: "FFFFFF" })] })] })) }));
  }
  b.rows.forEach((r, ri) => {
    const fill = ri % 2 ? ROWALT : "FFFFFF";
    rows.push(new TableRow({ cantSplit: true, children: r.map((cellTxt, ci) =>
      new TableCell({ borders: cellBorders, width: { size: widths[ci], type: WidthType.DXA },
        shading: { fill, type: ShadingType.CLEAR },
        margins: { top: 60, bottom: 60, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER,
        children: [new Paragraph({ spacing: { after: 0, line: 270 }, children: runs(cellTxt, { size: 19 }) })] })) }));
  });
  return new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths, rows });
}

function keyvalueTable(b) {
  const kw = b.key_width || 2100, vw = CONTENT_W - kw;
  const rows = b.rows.map((r, i) => new TableRow({ cantSplit: true, children: [
    new TableCell({ borders: cellBorders, width: { size: kw, type: WidthType.DXA }, shading: { fill: LIGHTBLUE, type: ShadingType.CLEAR }, margins: { top: 60, bottom: 60, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER, children: [new Paragraph({ spacing: { after: 0 }, children: [t(r[0], { size: 19, bold: true })] })] }),
    new TableCell({ borders: cellBorders, width: { size: vw, type: WidthType.DXA }, shading: { fill: i % 2 ? ROWALT : "FFFFFF", type: ShadingType.CLEAR }, margins: { top: 60, bottom: 60, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER, children: [new Paragraph({ spacing: { after: 0, line: 270 }, children: runs(r[1], { size: 19 }) })] }),
  ] }));
  return new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [kw, vw], rows });
}

function resolveImagePath(b) {
  const path = require("path");
  const tried = [];
  const cands = [];
  // 1) --img 最高优先
  if (IMG) cands.push(IMG);
  // 2) 块自带 path（原样 = 相对 cwd）
  if (b.path) cands.push(b.path);
  // 3) 相对 content 文件所在目录、输出文件所在目录
  if (b.path && !path.isAbsolute(b.path)) {
    cands.push(path.join(path.dirname(CONTENT), b.path));
    cands.push(path.join(path.dirname(OUT), b.path));
    const base = path.basename(b.path);
    cands.push(path.join(process.cwd(), base));
    cands.push(path.join(path.dirname(CONTENT), base));
    cands.push(path.join(path.dirname(OUT), base));
    cands.push(path.join("/tmp", base)); // 常见：图先输出到 /tmp
  }
  for (const c of cands) {
    tried.push(c);
    try { if (c && fs.existsSync(c)) return { found: c, tried }; } catch {}
  }
  return { found: null, tried };
}

function imageBlock(b) {
  const { found, tried } = resolveImagePath(b);
  if (!found) {
    console.error(`[build_docx] 警告: 未找到流程图，已尝试: ${tried.join(" | ")}`);
    return P(`【图缺失：${b.path || IMG || "(未指定)"} — 请用 --img 指定，或把图放到与 ${require("path").basename(OUT)} 同目录】`, { alignment: AlignmentType.CENTER });
  }
  let w = b.width || 540, h = b.height;
  if (!h) {
    try {
      const buf = fs.readFileSync(found);
      if (buf.slice(0, 8).toString("hex") === "89504e470d0a1a0a") {
        const pw = buf.readUInt32BE(16), ph = buf.readUInt32BE(20);
        h = Math.round(w * ph / pw);
      } else { h = Math.round(w * 1.3); }
    } catch { h = Math.round(w * 1.3); }
  }
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 80 },
    children: [new ImageRun({ type: "png", data: fs.readFileSync(found),
      transformation: { width: w, height: h },
      altText: { title: b.caption || "图", description: b.caption || "figure", name: "figure" } })] });
}

function doiLink(doi) {
  return new ExternalHyperlink({ link: "https://doi.org/" + doi,
    children: [new TextRun({ text: doi, font: FONT, size: 18, color: "0563C1", underline: {} })] });
}

function referencesTable(refs) {
  const W = [560, 2200, 2000, CONTENT_W - 560 - 2200 - 2000 - 1600, 1600];
  const hdr = ["#", "第一作者", "期刊·年份", "主题 / 关键结论", "DOI"];
  const rows = [new TableRow({ tableHeader: true, cantSplit: true, children: hdr.map((h, i) =>
    new TableCell({ borders: cellBorders, width: { size: W[i], type: WidthType.DXA },
      shading: { fill: HEADERFILL, type: ShadingType.CLEAR }, margins: { top: 70, bottom: 70, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [t(h, { size: 19, bold: true, color: "FFFFFF" })] })] })) })];
  refs.forEach((r, i) => {
    const fill = i % 2 ? ROWALT : "FFFFFF";
    const mk = (val, ci, center) => new TableCell({ borders: cellBorders, width: { size: W[ci], type: WidthType.DXA }, shading: { fill, type: ShadingType.CLEAR }, margins: { top: 60, bottom: 60, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER, children: [new Paragraph({ alignment: center ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { after: 0, line: 260 }, children: runs(val, { size: 19 }) })] });
    rows.push(new TableRow({ cantSplit: true, children: [
      mk(String(r.num != null ? r.num : i + 1), 0, true),
      mk(r.authors || "", 1), mk(r.journal || "", 2), mk(r.topic || "", 3),
      new TableCell({ borders: cellBorders, width: { size: W[4], type: WidthType.DXA }, shading: { fill, type: ShadingType.CLEAR }, margins: { top: 60, bottom: 60, left: 110, right: 110 }, verticalAlign: VerticalAlign.CENTER, children: [new Paragraph({ spacing: { after: 0, line: 260 }, children: r.doi ? [doiLink(r.doi)] : [t("", { size: 18 })] })] }),
    ] }));
  });
  return new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: W, rows });
}

// ---------- block dispatch ----------
function renderBlock(b) {
  switch (b.type) {
    case "para":     return [P(b.text)];
    case "h2":       return [H2(b.text)];
    case "bullets":  return (b.items || []).map(it => typeof it === "string" ? bulletItem(it) : bulletItem(it.text, it.level || 0));
    case "numbers":  { const ref = "num_" + (b.ref || Math.random().toString(36).slice(2, 7)); numberingRefs.add(ref); return (b.items || []).map(it => numItem(typeof it === "string" ? it : it.text, ref)); }
    case "keyvalue": return [keyvalueTable(b)];
    case "table":    return [genericTable(b)];
    case "callout":  return [calloutBlock(b)];
    case "code":     return [codeBlock(b.lines || [])];
    case "image":    return [imageBlock(b)];
    default:         return [P(b.text || "")];
  }
}

const numberingRefs = new Set();
const children = [];

// ---------- 标题区 ----------
(meta.title_lines || []).forEach((ln, i) => children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: i === 0 ? 200 : 0, after: 60 }, children: [t(ln, { size: 32, bold: true, color: NAVY })] })));
if (meta.subtitle) children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [t(meta.subtitle, { size: 30, bold: true, color: BLUE })] }));
if (meta.subtitle_en) children.push(new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 6, color: BLUE, space: 4 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: BLUE, space: 4 } }, spacing: { after: 60, before: 40 }, children: [t(meta.subtitle_en, { size: 18, italics: true, color: GREY })] }));
const infoBits = [meta.source_line, meta.date ? ("编制日期：" + meta.date) : null].filter(Boolean).join("    |    ");
if (infoBits) children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 220 }, children: [t(infoBits, { size: 18, color: GREY })] }));

if (content.disclaimer) { children.push(calloutBlock({ style: "warn", title: "⚠ 重要说明", text: content.disclaimer })); children.push(new Paragraph({ spacing: { after: 120 }, children: [t("")] })); }

// ---------- 正文 ----------
(content.sections || []).forEach(sec => {
  if (sec.page_break) children.push(new Paragraph({ children: [new PageBreak()] }));
  if (sec.heading) children.push(H1(sec.heading));
  (sec.blocks || []).forEach(b => renderBlock(b).forEach(p => children.push(p)));
});

// ---------- 参考文献 ----------
if (content.references && content.references.length) {
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(H1(content.references_heading || "参考文献（附 DOI）"));
  if (content.references_note) children.push(new Paragraph({ spacing: { after: 100 }, children: [t(content.references_note, { size: 18, italics: true, color: GREY })] }));
  children.push(referencesTable(content.references));
}
if (content.footer_endmark !== false) children.push(new Paragraph({ spacing: { before: 160 }, alignment: AlignmentType.CENTER, children: [t("— 报告完 —", { size: 18, color: GREY })] }));

// ---------- numbering config ----------
const numberingConfig = [
  { reference: "bullets", levels: [
    { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 260 } } } },
    { level: 1, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 920, hanging: 260 } } } },
  ] },
];
numberingRefs.forEach(ref => numberingConfig.push({ reference: ref, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 300 } } } }] }));

const doc = new Document({
  creator: "ebm-report-docx",
  title: meta.subtitle || "循证报告",
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 28, bold: true, font: FONT, color: NAVY }, paragraph: { spacing: { before: 280, after: 140 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 23, bold: true, font: FONT, color: BLUE }, paragraph: { spacing: { before: 200, after: 100 }, outlineLevel: 1 } },
    ],
  },
  numbering: { config: numberingConfig },
  sections: [{
    properties: { page: { size: { width: PG.w, height: PG.h }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    headers: meta.header ? { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF", space: 2 } }, children: [t(meta.header, { size: 16, color: GREY })] })] }) } : undefined,
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF", space: 2 } }, children: [t("第 ", { size: 16, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: GREY }), t(" 页 / 共 ", { size: 16, color: GREY }), new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: GREY }), t(" 页" + (meta.footer_note ? "    |    " + meta.footer_note : ""), { size: 16, color: GREY })] })] }) },
    children,
  }],
});

Packer.toBuffer(doc).then(buf => { fs.writeFileSync(OUT, buf); console.log(`[build_docx] 已生成 ${OUT}（${buf.length} bytes）`); });
