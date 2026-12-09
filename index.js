import { makeDigest } from "./digest.js";
import { sendEmail } from "./email.js";

// The full daily run: build the digest, then email it.
const start = Date.now();
const { subject, markdown, filePath } = await makeDigest();
console.log(`\n✅ Digest saved to ${filePath}`);

await sendEmail(subject, markdown);

const minutes = ((Date.now() - start) / 60000).toFixed(1);
console.log(`🎉 Done in ${minutes} min`);