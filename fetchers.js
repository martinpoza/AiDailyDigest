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
// Gets today's forecast for a place and returns it as ONE item,
// in the same shape as the RSS articles: [{ title, content, url, date }]
export async function fetchWeather(latitude, longitude, city) {
  // Build the question, piece by piece. "+" glues texts together.
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${latitude}&longitude=${longitude}` +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,rain_sum,snowfall_sum" +
    "&timezone=auto&forecast_days=1";   // auto = the time zone of those coordinates

  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    throw new Error(`the weather service answered with error ${response.status}`);
  }
  const data = await response.json();
  const today = data.daily;

  // The API gives lists (one value per day). We asked for 1 day, so we take position [0].
  const weather = {
    description: WEATHER_WORDS[today.weather_code[0]] ?? "unknown weather",
    max: today.temperature_2m_max[0],
    min: today.temperature_2m_min[0],
    chanceOfRain: today.precipitation_probability_max[0],
    rain: today.rain_sum[0],
    snow: today.snowfall_sum[0],
    code: today.weather_code[0],   // the number itself, so the email design can use it
  };

  // Write it as a sentence. Rain and snow only appear if there is any.
  let text = `${weather.description}, ${weather.min}°C to ${weather.max}°C. ` +
    `Chance of rain: ${weather.chanceOfRain}%.`;
  if (weather.rain > 0) text += ` Rain: ${weather.rain} mm.`;
  if (weather.snow > 0) text += ` Snow: ${weather.snow} cm.`;

  // "weather" also hands over the raw numbers, so the email can show them in big letters.
  return [{ title: `Today in ${city}`, content: text, url: "https://open-meteo.com", date: today.time[0], weather }];
}
// Looks at a source's "type" and calls the right fetcher for it.
export async function fetchSource(source) {
  if (source.type === "rss") return fetchRSS(source.url, source.maxItems);
  if (source.type === "weather") return fetchWeather(source.latitude, source.longitude, source.city);
  throw new Error(`unknown source type "${source.type}"`);
}
// Only run this part when the file is started directly (npm run fetch).
if (import.meta.main) {
  // Read our list of sources.
  const sources = JSON.parse(fs.readFileSync("sources.json", "utf8"));

  for (const source of sources) {
    console.log(`\n=== ${source.name} ===`);
    try {
      const items = await fetchSource(source);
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