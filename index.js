import { makeDigest } from "./digest.js";
import { sendEmail } from "./email.js";
import { buildEmailHtml } from "./template.js";

// The full daily run: build the digest, design the email, send it.
const start = Date.now();
const digest = await makeDigest();
console.log(`\n✅ Digest saved to ${digest.filePath}`);

const html = buildEmailHtml(digest);
await sendEmail(digest.subject, digest.markdown, html);

const minutes = ((Date.now() - start) / 60000).toFixed(1);
console.log(`🎉 Done in ${minutes} min`);
