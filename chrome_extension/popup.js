'use strict';

const defaults = { inicio: true, navigation: true, spreadsheet: true, scale: true, warnings: true, menus: true, messages: true, observationGrades: true, observationComments: true, evaluationSelection: true, documentSearch: true };
const controls = Array.from(document.querySelectorAll('[data-feature]'));
const status = document.querySelector('#status');

function showStatus(message, error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
}

async function initialize() {
    try {
        const { features = {} } = await chrome.storage.local.get('features');
        for (const control of controls) {
            control.checked = features[control.dataset.feature] ?? defaults[control.dataset.feature];
            control.disabled = false;
        }
        showStatus('Recarga Séneca para aplicar los cambios.');
    } catch (error) {
        showStatus('No se pudieron cargar los ajustes: ' + error.message, true);
    }
}

for (const control of controls) {
    control.addEventListener('change', async () => {
        const enabled = control.checked;
        control.disabled = true;
        try {
            const result = await chrome.runtime.sendMessage({ type: 'set-feature', id: control.dataset.feature, enabled });
            if (!result?.ok) throw new Error(result?.error || 'No se pudo actualizar la función.');
            showStatus('Recarga Séneca para aplicar los cambios.');
        } catch (error) {
            control.checked = !enabled;
            showStatus('No se pudo guardar el ajuste: ' + error.message, true);
        } finally {
            control.disabled = false;
        }
    });
}

initialize();