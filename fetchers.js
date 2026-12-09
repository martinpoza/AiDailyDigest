import fs from "node:fs";
import Parser from "rss-parser";   // the library we just installed

const parser = new Parser();       // create one RSS reader we can reuse

// Downloads an RSS feed and returns its newest articles as a clean list:
// [{ title, content, url, date }, ...]
export async function fetchRSS(url, maxItems = 5) {
  // 1. Download the feed. Give up after 20 seconds (20000 milliseconds).
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    throw new Error(`the website answered with error ${response.status}`);
  }

  // 2. Turn the XML text into a JavaScript object.
  const xml = await response.text();
  const feed = await parser.parseString(xml);

  // 3. Keep the newest articles and only the 4 fields we care about.
  return feed.items.slice(0, maxItems).map((item) => ({
    title: item.title ?? "(no title)",
    content: item.contentSnippet ?? item.content ?? "",
    url: item.link ?? "",
    date: item.isoDate ?? "",
  }));
}

// The weather service describes the weather with numbers (WMO codes).
// This dictionary translates each number into words: WEATHER_WORDS[61] -> "light rain"
const WEATHER_WORDS = {
  0: "clear sky", 1: "mostly clear", 2: "partly cloudy", 3: "overcast",
  45: "fog", 48: "freezing fog",
  51: "light drizzle", 53: "drizzle", 55: "heavy drizzle",
  56: "freezing drizzle", 57: "heavy freezing drizzle",
  61: "light rain", 63: "rain", 65: "heavy rain",
  66: "freezing rain", 67: "heavy freezing rain",
  71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains",
  80: "light showers", 81: "showers", 82: "violent showers",
  85: "snow showers", 86: "heavy snow showers",
  95: "thunderstorm", 96: "thunderstorm with hail", 99: "thunderstorm with heavy hail",
};

// Only run this part when the file is started directly (npm run fetch).
if (import.meta.main) {
  // Read our list of sources.
  const sources = JSON.parse(fs.readFileSync("sources.json", "utf8"));

  for (const source of sources) {
    console.log(`\n=== ${source.name} ===`);
    try {
      const items = await fetchRSS(source.url, source.maxItems);
      items.forEach((item, index) => {
        console.log(`${index + 1}. ${item.title}`);
        console.log(`   ${item.content.slice(0, 120)}`);   // first 120 characters
      });
    } catch (error) {
      // One broken source must not stop the others.
      console.log(`⚠️  Could not read this source: ${error.message}`);
    }
  }
}