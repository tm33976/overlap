// Turns an uploaded CV into plain text in the browser. Nothing is uploaded.

export type ExtractedCv = { text: string; links: string[]; fileName: string; pages: number };

type Item = { str: string; x: number; y: number; fontSize: number; hasEOL: boolean; width?: number };

export async function extractCvText(file: File): Promise<ExtractedCv> {
  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (name.endsWith(".pdf") || file.type === "application/pdf") return pdfToText(bytes, file.name);
  if (name.endsWith(".docx")) return docxToText(bytes, file.name);
  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
    return { text: new TextDecoder().decode(bytes), links: [], fileName: file.name, pages: 1 };
  }
  throw new Error("Please upload a PDF, DOCX or TXT file.");
}

// Rebuilds reading-order lines from positioned text items. Items on the same
// baseline join into one line; touching items join without a space, which
// keeps small-caps headings ("E" + "XPERIENCE") in one word.
export function itemsToLines(page: Item[]): string[] {
  const items = page.filter((i) => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Item[][] = [];
  for (const item of items) {
    const row = rows[rows.length - 1];
    const tolerance = Math.max(2, item.fontSize * 0.45);
    if (row && Math.abs(row[0].y - item.y) <= tolerance) row.push(item);
    else rows.push([item]);
  }
  return rows.map((row) => {
    let line = "";
    let prevEnd: number | null = null;
    let prevSize = 0;
    for (const i of row.sort((a, b) => a.x - b.x)) {
      const touching = prevEnd !== null && i.width !== undefined && i.x - prevEnd < Math.max(i.fontSize, prevSize) * 0.12;
      line += prevEnd === null || touching ? i.str : ` ${i.str}`;
      prevEnd = i.width !== undefined ? i.x + i.width : null;
      prevSize = i.fontSize;
    }
    return line.replace(/\s+/g, " ").trim();
  });
}

async function pdfToText(data: Uint8Array, fileName: string): Promise<ExtractedCv> {
  const { getDocumentProxy, extractTextItems, extractLinks } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  const { items, totalPages } = await extractTextItems(pdf);
  const lines = items.flatMap((page) => itemsToLines(page as Item[]));
  let links: string[] = [];
  try {
    links = (await extractLinks(pdf)).links.flat();
  } catch {
    // some PDFs have broken annotation tables; text is what matters
  }
  if (!lines.join("").trim()) {
    throw new Error("This PDF has no selectable text (it may be a scan). Paste your CV text instead.");
  }
  return { text: lines.join("\n"), links: [...new Set(links)], fileName, pages: totalPages };
}

async function docxToText(data: Uint8Array, fileName: string): Promise<ExtractedCv> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(data, {
    filter: (f) => f.name === "word/document.xml" || f.name === "word/_rels/document.xml.rels",
  });
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("That DOCX file looks empty or damaged.");
  const rels = files["word/_rels/document.xml.rels"] ? strFromU8(files["word/_rels/document.xml.rels"]) : "";
  return { text: docxXmlToText(strFromU8(xml)), links: docxLinks(rels), fileName, pages: 1 };
}

export function docxXmlToText(xml: string): string {
  return xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter((l, i, all) => l || all[i - 1])
    .join("\n");
}

function docxLinks(rels: string): string[] {
  const out = new Set<string>();
  for (const m of rels.matchAll(/Target="([^"]+)"[^>]*TargetMode="External"/g)) out.add(m[1]);
  return [...out];
}
