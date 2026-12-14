// Fails if any credential-shaped string is committed to the repo.
import { readdirSync, readFileSync, statSync } from 'node:fs';

const roots = ['js', 'supabase', 'scripts', '.github', 'css', 'integrations'];
const files = ['index.html', '_headers', 'package.json', 'README.md', 'AGENTS.md', 'DESIGN.md'];
for (const dir of roots) {
  const walk = p => {
    for (const name of readdirSync(p)) {
      const full = `${p}/${name}`;
      if (statSync(full).isDirectory()) walk(full); else files.push(full);
    }
  };
  walk(dir);
}

const patterns = [
  [/ghp_[A-Za-z0-9]{20,}/, 'GitHub classic token'],
  [/github_pat_[A-Za-z0-9_]{20,}/, 'GitHub fine-grained token'],
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/, 'JWT'],
  [/\b\d{8,10}:AA[A-Za-z0-9_-]{30,}/, 'Telegram bot token'],
  [/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'private key'],
  [/(SUPABASE_SERVICE_ROLE_KEY|GITHUB_TOKEN|TELEGRAM_BOT_TOKEN)\s*=\s*["'][^"'$]{8,}/, 'hardcoded secret assignment'],
];

let bad = 0;
for (const file of files) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { continue; }
  for (const [re, label] of patterns) {
    if (re.test(text)) { console.error(`SECRET in ${file}: ${label}`); bad++; }
  }
}
if (bad) process.exit(1);
console.log(`No secrets found in ${files.length} files.`);
