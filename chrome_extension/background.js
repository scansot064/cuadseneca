'use strict';

const features = [
    { id: 'inicio', file: 'scripts/seneca-inicio.user.js', allFrames: false, defaultEnabled: true },
    { id: 'navigation', file: 'scripts/seneca-cuaderno-navigation.user.js', allFrames: true, defaultEnabled: true },
    { id: 'spreadsheet', file: 'scripts/seneca-grade-spreadsheet.user.js', allFrames: true, defaultEnabled: true },
    { id: 'scale', file: 'scripts/seneca-quarter-grade-scale.user.js', allFrames: true, defaultEnabled: true },
    { id: 'warnings', file: 'scripts/seneca-warning-ribbon.user.js', allFrames: false, defaultEnabled: true },
    { id: 'menus', file: 'scripts/seneca-menu-flyouts.user.js', allFrames: false, defaultEnabled: true },
    { id: 'messages', file: 'scripts/seneca-mensajes-usabilidad.user.js', allFrames: false, defaultEnabled: true },
    { id: 'observationGrades', file: 'scripts/seneca-observaciones-calificaciones.user.js', allFrames: false, defaultEnabled: true },
    { id: 'observationComments', file: 'scripts/seneca-observaciones-planilla.user.js', allFrames: false, defaultEnabled: true },
    { id: 'evaluationSelection', file: 'scripts/seneca-seleccion-evaluacion.user.js', allFrames: false, defaultEnabled: true },
    { id: 'documentSearch', file: 'scripts/seneca-documentos-search.user.js', allFrames: true, defaultEnabled: true }
];

let pending = Promise.resolve();

function enqueue(operation) {
    const result = pending.then(operation);
    pending = result.catch(error => console.error('Cuaderno Séneca:', error));
    return result;
}

async function syncScripts() {
    const settings = await chrome.storage.local.get('features');
    const enabled = settings.features || {};
    const registered = await chrome.scripting.getRegisteredContentScripts();
    const knownIds = new Set([...features.map(feature => feature.id), 'observationCommentsStorage']);
    const existing = registered.filter(script => knownIds.has(script.id)).map(script => script.id);
    if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: existing });
    const scripts = [];
    for (const feature of features) {
        if (!(enabled[feature.id] ?? feature.defaultEnabled)) continue;
        scripts.push({
            id: feature.id,
            matches: ['https://seneca.juntadeandalucia.es/*'],
            js: [feature.file],
            allFrames: feature.allFrames,
            runAt: 'document_idle',
            world: 'MAIN',
            persistAcrossSessions: true
        });
        if (feature.id === 'observationComments') {
            scripts.push({
                id: 'observationCommentsStorage',
                matches: ['https://seneca.juntadeandalucia.es/*'],
                js: ['scripts/cuadseneca-comentarios-storage.js'],
                allFrames: false,
                runAt: 'document_idle',
                persistAcrossSessions: true
            });
        }
    }
    if (scripts.length) await chrome.scripting.registerContentScripts(scripts);
    const suffix = scripts.length ? '-active' : '';
    await chrome.action.setIcon({
        path: { 16: `icons/icon-16${suffix}.png`, 32: `icons/icon-32${suffix}.png` }
    });
}

chrome.runtime.onInstalled.addListener(() => { enqueue(syncScripts); });
chrome.runtime.onStartup.addListener(() => { enqueue(syncScripts); });
enqueue(syncScripts);
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'set-feature') return false;
    if (!features.some(feature => feature.id === message.id) || typeof message.enabled !== 'boolean') {
        sendResponse({ ok: false, error: 'Opción no válida.' });
        return false;
    }
    enqueue(async () => {
        const settings = await chrome.storage.local.get('features');
        await chrome.storage.local.set({ features: { ...settings.features, [message.id]: message.enabled } });
        await syncScripts();
    }).then(() => sendResponse({ ok: true }), error => sendResponse({ ok: false, error: error.message }));
    return true;
});