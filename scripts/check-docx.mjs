// Checks the methodology .docx: required headings in the brief's order and current numbers.
//   node scripts/check-docx.mjs
import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { readJson } from "./lib/net.mjs";

const REQUIRED = ["Approach", "Data sourcing", "Email-finding method", "Matching and personalisation", "Tools and AI used", "Tech stack and architecture", "Costs", "Limitations and trade-offs", "Beyond the product"];

const zip = unzipSync(new Uint8Array(readFileSync("docs/Overlap-Methodology.docx")));
const xml = strFromU8(zip["word/document.xml"]);
const paragraphs = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => m[0]);
const textOf = (p) => [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join("");
const headings = paragraphs.filter((p) => /<w:pStyle w:val="Heading\d"/.test(p)).map(textOf);
const text = paragraphs.map(textOf).join("\n");

const positions = REQUIRED.map((h) => headings.findIndex((x) => x.replace(/^\d+\.\s*/, "").startsWith(h)));
const db = await readJson("src/data/db.json");
const b = db.stats.email.best;
const confirmed = b.verified + b.published;

const checks = [
  ["all nine required headings present", positions.every((i) => i >= 0)],
  ["headings in the brief's order", positions.every((p, i) => i === 0 || p > positions[i - 1])],
  [`states ${confirmed} of the 94 confirmed`, text.includes(`${confirmed} of the 94`)],
  [`states ${b.likely} likely`, text.includes(`${b.likely} more fit`)],
  ["no stale 39-of-94 claim", !/\b39 of (the )?94\b/.test(text)],
];
console.log("headings:", headings.filter((h) => /^\d+\./.test(h)).join(" | "));
for (const [name, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
console.log(`${text.split(/\s+/).length} words`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
