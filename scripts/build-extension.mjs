#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const extDir = path.join(rootDir, 'chrome_extension');
const scriptsDir = path.join(extDir, 'scripts');
const manifestPath = path.join(extDir, 'manifest.json');
const backgroundPath = path.join(extDir, 'background.js');

function getConfiguredScripts() {
    const bgSource = fs.readFileSync(backgroundPath, 'utf8');
    const matches = [...bgSource.matchAll(/file:\s*['"]scripts\/([^'"]+\.user\.js)['"]/g)];
    return [...new Set(matches.map(m => m[1]))];
}

function syncScripts() {
    fs.mkdirSync(scriptsDir, { recursive: true });
    const files = getConfiguredScripts();
    if (!files.length) {
        throw new Error('No extension scripts found in chrome_extension/background.js');
    }
    for (const file of files) {
        const src = path.join(rootDir, file);
        const dest = path.join(scriptsDir, file);
        if (!fs.existsSync(src)) {
            throw new Error(`Missing source userscript: ${file}`);
        }
        fs.copyFileSync(src, dest);
    }
    console.log(`Synced ${files.length} userscripts from repo root into chrome_extension/scripts/`);
}

function buildZip() {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const distDir = path.join(rootDir, 'dist');
    const stageDir = path.join(distDir, 'stage');
    const zipName = `cuadseneca-chrome-extension-v${manifest.version}.zip`;
    const zipPath = path.join(distDir, zipName);

    fs.rmSync(stageDir, { recursive: true, force: true });
    fs.mkdirSync(stageDir, { recursive: true });

    const entries = ['manifest.json', 'background.js', 'popup.html', 'popup.css', 'popup.js', 'info.html', 'icons', 'scripts'];
    for (const entry of entries) {
        const src = path.join(extDir, entry);
        if (!fs.existsSync(src)) continue;
        fs.cpSync(src, path.join(stageDir, entry), {
            recursive: true,
            filter: p => path.basename(p) !== '.DS_Store'
        });
    }

    if (fs.existsSync(zipPath)) fs.rmSync(zipPath);
    execFileSync('zip', ['-rq', zipPath, '.'], { cwd: stageDir });
    fs.rmSync(stageDir, { recursive: true, force: true });
    console.log(`Built ${path.relative(rootDir, zipPath)}`);
    return zipPath;
}

syncScripts();
if (process.argv.includes('--zip')) {
    buildZip();
}
