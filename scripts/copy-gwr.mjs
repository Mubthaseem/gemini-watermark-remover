import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const pkgDir = path.join(root, 'node_modules', '@pilio', 'gemini-watermark-remover');
const outDir = path.join(root, 'public', 'gwr');

fs.mkdirSync(outDir, { recursive: true });
fs.cpSync(path.join(pkgDir, 'src'), path.join(outDir, 'src'), { recursive: true });
fs.cpSync(path.join(pkgDir, 'dist'), path.join(outDir, 'dist'), { recursive: true });
console.log('Copied @pilio/gemini-watermark-remover src & dist to public/gwr/');
