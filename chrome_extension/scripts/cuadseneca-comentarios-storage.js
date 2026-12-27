'use strict';

// Helper de mundo ISOLATED: lee los comentarios personalizados guardados por el
// usuario en las opciones de la extensión y los publica en la página para que el
// userscript de planilla (mundo MAIN, sin acceso a chrome.storage) los use.
const CUAD_COMENTARIOS_STORAGE_KEY = 'cuadseneca-comentarios-evaluacion';

function cuadPublicarComentarios() {
    chrome.storage.local.get(CUAD_COMENTARIOS_STORAGE_KEY).then(result => {
        window.postMessage({
            source: 'cuadseneca-comentarios',
            datos: result[CUAD_COMENTARIOS_STORAGE_KEY] || null
        }, window.location.origin);
    }).catch(() => { /* sin acción */ });
}

cuadPublicarComentarios();

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[CUAD_COMENTARIOS_STORAGE_KEY]) cuadPublicarComentarios();
});
