// One secret for signing sessions and encrypting stored tokens.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
let s = process.env.SESSION_SECRET;
if (!s) {
  if (process.env.NODE_ENV === 'production') { console.error('SESSION_SECRET is required in production'); process.exit(1); }
  const f = path.join(__dirname, '..', 'data', '.secret'); fs.mkdirSync(path.dirname(f), { recursive: true });
  try { s = fs.readFileSync(f, 'utf8'); } catch { s = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, s, { mode: 0o600 }); }
}
export default s as string;
