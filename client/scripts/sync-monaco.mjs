import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, '..');
const srcDir = path.join(clientDir, 'node_modules', 'monaco-editor', 'min', 'vs');
const destDir = path.join(clientDir, 'public', 'monaco', 'vs');

if (!fs.existsSync(srcDir)) {
  console.warn('[sync-monaco] monaco-editor/min/vs not found. Run npm install inside client/ first.');
  process.exit(0);
}

fs.mkdirSync(path.dirname(destDir), { recursive: true });
fs.cpSync(srcDir, destDir, { recursive: true, force: true });
