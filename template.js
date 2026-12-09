import { marked } from "marked";

// The look of the email, all in one place so it's easy to change.
const THEME = {
  page: "#0b0b0d",        // near black
  text: "#d8d4cb",        // warm off-white, like old paper under a lamp
  muted: "#7d7a73",       // quiet grey for small details
  accent: "#b39b6f",      // muted brass
  line: "#24242a",        // hairline dividers
  serif: "Georgia, 'Times New Roman', serif",
  sans: "'Helvetica Neue', Helvetica, Arial, sans-serif",
};

// Makes text safe to put inside HTML (so a "<" in a headline can't break the email).
function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// A small label in spaced capitals, used above every section.
function label(text) {
  return `<div style="font-family:${THEME.sans}; font-size:11px; letter-spacing:3px; text-transform:uppercase; color:${THEME.accent};">${escapeHtml(text)}</div>`;
}

// One city's weather: name, temperatures, description, rain.
function weatherColumn(section) {
  const w = section.weather;
  let details = `${w.chanceOfRain}% chance of rain`;
  if (w.rain > 0) details += ` · ${w.rain} mm`;
  if (w.snow > 0) details += ` · ${w.snow} cm snow`;

  return `
    <td style="width:50%; padding:0 12px; vertical-align:top;">
      ${label(section.city)}
      <div style="font-family:${THEME.serif}; font-size:34px; color:${THEME.text}; margin-top:10px;">
        ${Math.round(w.min)}°<span style="color:${THEME.muted};"> — </span>${Math.round(w.max)}°
      </div>
      <div style="font-family:${THEME.serif}; font-style:italic; font-size:15px; color:${THEME.text}; margin-top:6px;">${escapeHtml(w.description)}</div>
      <div style="font-family:${THEME.sans}; font-size:12px; color:${THEME.muted}; margin-top:6px;">${details}</div>
    </td>`;
}

// One news section: label, the AI summary, and links to the articles.
function newsSection(section) {
  const links = section.links
    .map((url, i) => `<a href="${escapeHtml(url)}" style="color:${THEME.muted}; text-decoration:underline;">${i + 1}</a>`)
    .join(" &nbsp; ");

  return `
    <div style="border-top:1px solid ${THEME.line}; padding:28px 12px 8px;">
      ${label(section.name)}
      <div class="summary" style="font-family:${THEME.serif}; font-size:16px; line-height:1.7; color:${THEME.text}; margin-top:6px;">
        ${marked.parse(section.summary)}
      </div>
      <div style="font-family:${THEME.sans}; font-size:11px; letter-spacing:1px; color:${THEME.muted}; margin-top:4px;">SOURCES &nbsp; ${links}</div>
    </div>`;
}

// Builds the whole email as one HTML page.
export function buildEmailHtml({ date, intro, sections }) {
  const niceDate = new Date(date).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });   // like "Wednesday 9 December 2026"

  const weatherSections = sections.filter((s) => s.type === "weather");
  const newsSections = sections.filter((s) => s.type !== "weather");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <style>
    .summary p { margin: 18px 0 6px; }
    .summary strong { font-weight: normal; font-size: 20px; line-height: 1.35; color: #ece8df; }
    .summary ul { margin: 6px 0 10px; padding-left: 18px; }
    .summary li { margin: 6px 0; color: ${THEME.text}; }
    .summary li::marker { color: ${THEME.accent}; }
  </style>
</head>
<body style="margin:0; padding:0; background:${THEME.page};">
  <div style="background:${THEME.page}; padding:40px 16px;">
    <div style="max-width:600px; margin:0 auto;">

      <div style="text-align:center; padding-bottom:28px; border-bottom:1px solid ${THEME.line};">
        <div style="font-family:${THEME.sans}; font-size:11px; letter-spacing:4px; text-transform:uppercase; color:${THEME.muted};">${niceDate}</div>
        <div style="font-family:${THEME.serif}; font-size:38px; color:${THEME.text}; margin-top:12px; letter-spacing:1px;">The Daily Digest</div>
        <div style="width:40px; height:1px; background:${THEME.accent}; margin:16px auto 0;"></div>
      </div>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 0;">
        <tr>${weatherSections.map(weatherColumn).join("")}</tr>
      </table>

      <div style="border-top:1px solid ${THEME.line}; padding:28px 12px;">
        ${label("What changed today")}
        <div style="font-family:${THEME.serif}; font-size:19px; line-height:1.6; color:#ece8df; margin-top:12px;">${escapeHtml(intro)}</div>
      </div>

      ${newsSections.map(newsSection).join("")}

      <div style="border-top:1px solid ${THEME.line}; margin-top:24px; padding-top:20px; text-align:center; font-family:${THEME.sans}; font-size:11px; letter-spacing:2px; text-transform:uppercase; color:${THEME.muted};">
        Written by a local AI · llama3.1 on Ollama
      </div>

    </div>
  </div>
</body>
</html>`;
}
