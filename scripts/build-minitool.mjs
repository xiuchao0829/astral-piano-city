import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const projectRoot = process.cwd();
const outDir = path.join(projectRoot, 'dist-minitool');
const srcHtmlPath = path.join(projectRoot, 'index.html');
const dstHtmlPath = path.join(outDir, 'index.html');
const zipPath = path.join(projectRoot, 'astral-piano-city-minitool.zip');

if (!fs.existsSync(outDir)) {
  throw new Error('dist-minitool directory not found. Run vite build --config vite.minitool.config.js first.');
}

// 1. 生成符合小红书容器规范的离线 index.html（经典外置 defer 脚本 + 相对路径）
let html = fs.readFileSync(srcHtmlPath, 'utf8');
html = html.replace(
  /<link\s+rel="stylesheet"\s+href="\/src\/style\.css"\s*\/?>/,
  '<link rel="stylesheet" href="./style.css" />'
);
html = html.replace(
  /<script\s+type="module"\s+src="\/src\/main\.js"\s*><\/script>/,
  '<script defer src="./app.js"></script>'
);

if (html.includes('type="module"') || html.includes('/src/')) {
  throw new Error('Failed to rewrite index.html into classic offline minitool entry.');
}

fs.writeFileSync(dstHtmlPath, html, 'utf8');

// 2. 清理旧 zip 并从 dist-minitool 内部打包（确保 index.html 直接位于 zip 根目录）
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

execFileSync('zip', ['-r', zipPath, '.', '-x', '*.DS_Store', '*.map'], {
  cwd: outDir,
  stdio: 'inherit'
});

console.log(`Minitool ZIP created: ${zipPath}`);
