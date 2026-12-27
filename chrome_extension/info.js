'use strict';

const CUAD_STORAGE_KEY = 'cuadseneca-comentarios-evaluacion';
const textarea = document.querySelector('#comentarios-json');
const status = document.querySelector('#comentarios-status');
const guardarButton = document.querySelector('#comentarios-guardar');
const restaurarButton = document.querySelector('#comentarios-restaurar');
let valoresPorDefecto = null;

function mostrarEstado(mensaje, error = false) {
    status.textContent = mensaje;
    status.classList.toggle('error', error);
}

function esListaValida(datos) {
    return Array.isArray(datos) && datos.every(categoria =>
        categoria && typeof categoria === 'object' &&
        Array.isArray(categoria.opciones) &&
        categoria.opciones.every(item =>
            item && typeof item === 'object' &&
            String(item.etiqueta ?? '').trim() !== '' &&
            String(item.texto ?? '') !== ''
        )
    );
}

async function initialize() {
    try {
        const response = await fetch(chrome.runtime.getURL('comentarios_evaluacion.json'));
        if (!response.ok) throw new Error('No se pudo cargar la lista por defecto.');
        valoresPorDefecto = await response.json();
        const guardados = await chrome.storage.local.get(CUAD_STORAGE_KEY);
        textarea.value = JSON.stringify(guardados[CUAD_STORAGE_KEY] || valoresPorDefecto, null, 2);
        mostrarEstado('Edita categorías, títulos y textos, y pulsa Guardar. Se guarda solo en este navegador.');
    } catch (error) {
        textarea.disabled = true;
        guardarButton.disabled = true;
        mostrarEstado('No se pudieron cargar los comentarios: ' + error.message, true);
    }
}

guardarButton.addEventListener('click', async () => {
    let datos;
    try {
        datos = JSON.parse(textarea.value);
    } catch (error) {
        mostrarEstado('JSON no válido: ' + error.message, true);
        return;
    }
    if (!esListaValida(datos)) {
        mostrarEstado('Formato no válido: se espera un array de categorías con opciones que tengan etiqueta y texto.', true);
        return;
    }
    try {
        await chrome.storage.local.set({ [CUAD_STORAGE_KEY]: datos });
        mostrarEstado('Comentarios guardados. Recarga Séneca si el desplegable no se actualiza.');
    } catch (error) {
        mostrarEstado('No se pudieron guardar: ' + error.message, true);
    }
});

restaurarButton.addEventListener('click', async () => {
    try {
        await chrome.storage.local.remove(CUAD_STORAGE_KEY);
        if (valoresPorDefecto) textarea.value = JSON.stringify(valoresPorDefecto, null, 2);
        mostrarEstado('Lista por defecto restaurada. Recarga Séneca si el desplegable no se actualiza.');
    } catch (error) {
        mostrarEstado('No se pudieron restaurar: ' + error.message, true);
    }
});

initialize();
