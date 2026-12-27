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

const commentDataPath = path.join(rootDir, 'data', 'comentarios_evaluacion.json');
const planillaScriptPath = path.join(rootDir, 'seneca-observaciones-planilla.user.js');
const DATA_START = '    // <cuadseneca:comentarios-evaluacion>';
const DATA_END = '    // </cuadseneca:comentarios-evaluacion>';

function injectCommentData() {
    if (!fs.existsSync(commentDataPath)) return;
    const data = JSON.parse(fs.readFileSync(commentDataPath, 'utf8'));
    if (!Array.isArray(data)) {
        throw new Error('data/comentarios_evaluacion.json must contain an array of categories');
    }
    const source = fs.readFileSync(planillaScriptPath, 'utf8');
    const start = source.indexOf(DATA_START);
    const end = source.indexOf(DATA_END);
    if (start < 0 || end < 0 || end < start) {
        throw new Error('Comment data markers not found in seneca-observaciones-planilla.user.js');
    }
    const json = JSON.stringify(data, null, 4).split('\n').join('\n    ');
    const block = `${DATA_START}\n    const COMENTARIOS_EVALUACION = ${json};\n${DATA_END}`;
    const updated = source.slice(0, start) + block + source.slice(end + DATA_END.length);
    if (updated !== source) {
        fs.writeFileSync(planillaScriptPath, updated);
        console.log('Embedded data/comentarios_evaluacion.json into seneca-observaciones-planilla.user.js');
    }
}

function copyCommentDataToExtension() {
    if (!fs.existsSync(commentDataPath)) return;
    fs.copyFileSync(commentDataPath, path.join(extDir, 'comentarios_evaluacion.json'));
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

    const entries = ['manifest.json', 'background.js', 'popup.html', 'popup.css', 'popup.js', 'info.html', 'info.js', 'comentarios_evaluacion.json', 'icons', 'scripts'];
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

injectCommentData();
copyCommentDataToExtension();
syncScripts();
if (process.argv.includes('--zip')) {
    buildZip();
}
