import fs from "node:fs";
import { askOllama } from "./ollama.js";
import { fetchSource } from "./fetchers.js";

const MODEL = "llama3.1";
const MAX_CHARS = 8000;   // never send the AI more than this much text

// Turns the list of articles into one block of text for the prompt.
function itemsToText(items) {
  const text = items
    .map((item) => `- ${item.title}\n  ${item.content}\n  Link: ${item.url}`)
    .join("\n\n");
  return text.slice(0, MAX_CHARS);
}

// The instructions we give the AI.
function buildPrompt(source, items) {
  return `You are summarizing one source for a daily digest. The reader is curious, smart and short on time.

Source: ${source.name}
Content:
${itemsToText(items)}

Pick the 2 most important items. For each one, write:
- 1 line headline in your own words, specific not vague
- 1-2 bullet points with the actual substance, names and numbers preserved

Rules:
- Start directly with the first headline. No introduction like "Here is the output".
- No "this article discusses..." and no filler like "interestingly" or "notably"
- Keep proper nouns and numbers exactly as written
- Only use facts that appear in the content above. Never add facts from your own memory.
- If the content is fluff with no real signal, output only the word: SKIP`;
}

// Removes things the AI adds even when told not to:
// an intro line like "Here are the items:" and stray "SKIP" lines.
function cleanSummary(text) {
  let lines = text.trim().split("\n");
  if (/^here (is|are)\b.*:\s*$/i.test(lines[0])) lines.shift();
  lines = lines.filter((line) => line.replaceAll("*", "").trim() !== "SKIP");
  return lines.join("\n").trim();
}

// Returns the summary text for one source, or null if there's nothing worth reporting.
export async function summarizeSource(source, items) {
  // The weather is already a finished sentence: no AI needed.
  if (source.type === "weather") {
    return items[0].content;
  }

  const answer = await askOllama({ model: MODEL, prompt: buildPrompt(source, items) });
  const summary = cleanSummary(answer);
  return summary === "" ? null : summary;
}

// Only run this part when the file is started directly (npm run summarize).
if (import.meta.main) {
  const sources = JSON.parse(fs.readFileSync("sources.json", "utf8"));

  for (const source of sources) {
    console.log(`\n=== ${source.name} ===`);
    try {
      const items = await fetchSource(source);
      const start = Date.now();
      const summary = await summarizeSource(source, items);
      const seconds = Math.round((Date.now() - start) / 1000);

      if (summary === null) {
        console.log(`(nothing relevant today: skipped, ${seconds}s)`);
      } else if (source.type === "weather") {
        console.log(summary);           // the AI didn't stream it, so print it ourselves
      } else {
        console.log(`(${seconds}s)`);   // the AI already showed its summary live
      }
    } catch (error) {
      console.log(`⚠️  Could not use this source: ${error.message}`);
    }
  }
}