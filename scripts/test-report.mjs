import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const result = spawnSync(process.execPath, ['--experimental-test-coverage', '--test', 'backend/test/core.test.js', 'backend/test/http.test.js', 'backend/test/express.test.js', 'frontend/test/api.test.js'], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
const output = (result.stdout || '') + (result.stderr || '');
process.stdout.write(output);
mkdirSync('docs', { recursive: true });
writeFileSync('docs/test-report.txt', `Eventory automated test report\nGenerated: ${new Date().toISOString()}\nNode: ${process.version}\nCommand: node --experimental-test-coverage --test (backend and frontend tests)\nExit status: ${result.status}\n\n${output}`);
if (result.error)
    console.error(result.error);
process.exitCode = result.status ?? 1;
