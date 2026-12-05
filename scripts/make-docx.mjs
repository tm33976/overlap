// Converts docs/METHODOLOGY.md into a .docx that imports cleanly into Google
// Docs (Drive -> Upload -> Open with Google Docs). Handles the Markdown this
// doc uses: headings, paragraphs, bold, inline code, links, bullet and
// numbered lists, tables and fenced code blocks.
//   node scripts/make-docx.mjs
import { readFile, writeFile } from "node:fs/promises";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

const md = await readFile("docs/METHODOLOGY.md", "utf8");
const FONT = "Arial";

function inline(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+|\*[^*]+\*)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, ...base }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), bold: true, font: FONT, ...base }));
    else if (t.startsWith("`")) out.push(new TextRun({ text: t.slice(1, -1), font: "Consolas", ...base }));
    else if (t.startsWith("[")) {
      const [, label, url] = t.match(/\[([^\]]+)\]\(([^)]+)\)/);
      out.push(new ExternalHyperlink({ link: url, children: [new TextRun({ text: label, style: "Hyperlink", font: FONT, ...base })] }));
    } else if (t.startsWith("http")) out.push(new ExternalHyperlink({ link: t, children: [new TextRun({ text: t, style: "Hyperlink", font: FONT, ...base })] }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, font: FONT, ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, ...base }));
  return out;
}

const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: "D9DEE7" };

function table(rows) {
  const parsed = rows.filter((r) => !/^\|\s*-/.test(r)).map((r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  const cols = parsed[0].length;
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: parsed.map(
      (cells, i) =>
        new TableRow({
          tableHeader: i === 0,
          children: cells.map(
            (c) =>
              new TableCell({
                width: { size: Math.floor(100 / cols), type: WidthType.PERCENTAGE },
                borders: { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder },
                shading: i === 0 ? { type: ShadingType.CLEAR, fill: "EEF3FF", color: "auto" } : undefined,
                margins: { top: 60, bottom: 60, left: 100, right: 100 },
                children: [new Paragraph({ children: inline(c, { size: 18, bold: i === 0 ? true : undefined }) })],
              }),
          ),
        }),
    ),
  });
}

const children = [];
const lines = md.split(/\r?\n/);
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim()) continue;
  if (line.startsWith("```")) {
    const block = [];
    while (++i < lines.length && !lines[i].startsWith("```")) block.push(lines[i]);
    for (const b of block) children.push(new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: b || " ", font: "Consolas", size: 17 })] }));
    children.push(new Paragraph({ text: "" }));
    continue;
  }
  if (line.startsWith("|")) {
    const rows = [];
    while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
    i--;
    children.push(table(rows), new Paragraph({ text: "" }));
    continue;
  }
  const h = line.match(/^(#{1,3})\s+(.*)$/);
  if (h) {
    const level = [HeadingLevel.TITLE, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2][h[1].length - 1];
    children.push(new Paragraph({ heading: level, spacing: { before: h[1].length === 1 ? 0 : 280, after: 120 }, children: [new TextRun({ text: h[2], font: FONT })] }));
    continue;
  }
  const bullet = line.match(/^(\s*)-\s+(.*)$/);
  if (bullet) {
    children.push(new Paragraph({ bullet: { level: bullet[1].length >= 2 ? 1 : 0 }, spacing: { after: 60 }, children: inline(bullet[2]) }));
    continue;
  }
  const num = line.match(/^(\s*)\d+\.\s+(.*)$/);
  if (num) {
    children.push(new Paragraph({ numbering: { reference: "numbers", level: 0 }, spacing: { after: 60 }, children: inline(num[2]) }));
    continue;
  }
  children.push(new Paragraph({ spacing: { after: 140 }, alignment: AlignmentType.LEFT, children: inline(line) }));
}

const doc = new Document({
  creator: "Tushar Mishra",
  title: "Overlap: methodology",
  styles: { default: { document: { run: { font: FONT, size: 21 } } } },
  numbering: { config: [{ reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.START }] }] },
  sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } }, children }],
});

await writeFile("docs/Overlap-Methodology.docx", await Packer.toBuffer(doc));
console.log("Wrote docs/Overlap-Methodology.docx");
