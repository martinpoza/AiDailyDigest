import fs from "node:fs";
import nodemailer from "nodemailer";
import { buildEmailHtml } from "./template.js";

// Reads the secrets from .env and checks they're all there.
function loadSettings() {
  if (!fs.existsSync(".env")) {
    throw new Error("The .env file is missing. Create it with GMAIL_USER, GMAIL_APP_PASSWORD and EMAIL_TO.");
  }
  process.loadEnvFile();   // puts the lines of .env into process.env

  const { GMAIL_USER, GMAIL_APP_PASSWORD, EMAIL_TO } = process.env;
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    throw new Error("GMAIL_USER or GMAIL_APP_PASSWORD is missing in the .env file.");
  }
  return { user: GMAIL_USER, password: GMAIL_APP_PASSWORD, to: EMAIL_TO || GMAIL_USER };
}

// Sends one email: a plain-text version (markdown) and the designed version (html).
export async function sendEmail(subject, markdown, html) {
  const settings = loadSettings();

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: settings.user, pass: settings.password },
  });

  await transporter.sendMail({
    from: `The Daily Digest <${settings.user}>`,
    to: settings.user,    // send it to yourself...
    bcc: settings.to,     // ...and a hidden copy to everyone in EMAIL_TO (they can't see each other)
    subject,
    text: markdown,       // plain version, for email apps that don't show HTML
    html,                 // the designed version
  });

  console.log(`📬 Email sent to ${settings.to}`);
}

// Test mode (npm run email): send the newest saved digest without running the AI again.
if (import.meta.main) {
  const files = fs.existsSync("digests")
    ? fs.readdirSync("digests").filter((name) => name.endsWith(".json")).sort()
    : [];

  if (files.length === 0) {
    console.log("No digest saved yet. Run: npm run digest");
  } else {
    const newest = files[files.length - 1];   // "2026-12-09.json"
    const data = JSON.parse(fs.readFileSync(`digests/${newest}`, "utf8"));
    const markdown = fs.readFileSync(`digests/${data.date}.md`, "utf8");
    await sendEmail(`Test: ${data.subject}`, markdown, buildEmailHtml(data));
  }
}
