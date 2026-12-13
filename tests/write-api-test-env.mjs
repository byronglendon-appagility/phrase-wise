// Writes the fake allow-list the API emulator test uses. The file is gitignored (.env.*) and
// holds only made-up addresses, never the real allow-list.
import { writeFileSync } from 'node:fs';

writeFileSync(
  new URL('../functions/.env.demo-phrase-wise', import.meta.url),
  'ALLOWED_EMAILS=allowed@example.test\nALLOWED_DOMAINS=company.test\n'
);
console.log('Wrote functions/.env.demo-phrase-wise (fake test addresses)');
