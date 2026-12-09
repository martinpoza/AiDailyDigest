import fs from "node:fs";
import { askOllama } from "./ollama.js";
import { fetchSource } from "./fetchers.js";
import { summarizeSource } from "./summarize.js";

const MODEL = "llama3.1";

// Step 1: fetch + summarize every source.
// Returns a list of sections, skipping sources that had nothing or failed.
async function collectSummaries(sources) {
  const sections = [];
  for (const source of sources) {
    console.log(`\n=== ${source.name} ===`);
    try {
      const items = await fetchSource(source);
      const summary = await summarizeSource(source, items);
      if (summary === null) {
        console.log("(nothing worth reporting today)");
      } else {
        sections.push({
          name: source.name,
          type: source.type,
          city: source.city,             // only weather sources have these two,
          weather: items[0]?.weather,     // for the others they stay empty (undefined)
          summary,
          links: items.map((item) => item.url),
        });
      }
    } catch (error) {
      console.log(`⚠️  Could not use this source: ${error.message}`);
    }
  }
  return sections;
}

// Step 2: ONE AI call that writes the opening paragraph and the email subject, as JSON.
async function writeIntroAndSubject(sections) {
  const allSummaries = sections.map((s) => `## ${s.name}\n${s.summary}`).join("\n\n");

  const prompt = `Here are today's summaries for a daily digest:

${allSummaries}

Write two things and answer in JSON with exactly these keys:
- "intro": 2-3 sentences called "What changed today": the most important news across all sources. Specific, with names and numbers. No emojis.
- "subject": an email subject line, max 60 characters, specific (names, numbers), no emojis, no quotes.

Only use facts from the summaries above.`;

  console.log("\n=== Writing the intro and subject ===");
  const answer = await askOllama({ model: MODEL, prompt, format: "json" });
  const result = JSON.parse(answer);
  return {
    intro: String(result.intro ?? "").trim(),
    subject: String(result.subject ?? "AI Daily Digest").trim().slice(0, 60),
  };
}

// Step 3: put everything together as one Markdown text.
function buildMarkdown(date, intro, sections) {
  let markdown = `# AI Daily Digest: ${date}\n\n`;
  markdown += `## What changed today\n\n${intro}\n\n`;
  for (const section of sections) {
    markdown += `## ${section.name}\n\n${section.summary}\n\n`;
    if (section.type === "rss") {
      markdown += `Read more: ${section.links.join(" | ")}\n\n`;
    }
  }
  return markdown;
}

// The whole pipeline: collect, write intro + subject, build, save.
export async function makeDigest() {
  const sources = JSON.parse(fs.readFileSync("sources.json", "utf8"));
  const date = new Date().toISOString().slice(0, 10);   // like "2026-12-09"

  const sections = await collectSummaries(sources);
  if (sections.length === 0) {
    throw new Error("No source worked today, so there is no digest.");
  }

  const { intro, subject } = await writeIntroAndSubject(sections);
  const markdown = buildMarkdown(date, intro, sections);

  fs.mkdirSync("digests", { recursive: true });   // create the folder if it doesn't exist
  const filePath = `digests/${date}.md`;
  fs.writeFileSync(filePath, markdown);

  // Also save the raw data, so the email can be rebuilt later without running the AI again.
  const data = { date, subject, intro, sections };
  fs.writeFileSync(`digests/${date}.json`, JSON.stringify(data, null, 2));

  return { ...data, markdown, filePath };
}

// Only run this part when the file is started directly (npm run digest).
if (import.meta.main) {
  const start = Date.now();
  const { subject, filePath } = await makeDigest();
  const minutes = ((Date.now() - start) / 60000).toFixed(1);
  console.log(`\n✅ Digest saved to ${filePath} (${minutes} min)`);
  console.log(`📧 Subject: ${subject}`);
}