// ==UserScript==
// @name         Séneca - Avisos en cinta
// @namespace    seneca-avisos
// @version      1.0
// @description  Muestra la ventana Avisos como una cinta temporal.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const handled = new Set();

    function showRibbon(message) {
        const ribbon = document.createElement('div');
        ribbon.setAttribute('role', 'status');
        ribbon.textContent = message;

        Object.assign(ribbon.style, {
            position: 'fixed',
            bottom: '0',
            left: '0',
            right: '0',
            zIndex: '2147483647',
            padding: '12px 20px',
            background: '#26352f',
            color: '#fff',
            font: '14px/1.4 sans-serif',
            whiteSpace: 'pre-line',
            maxHeight: '30vh',
            overflowY: 'auto',
            boxShadow: '0 -2px 8px rgba(0,0,0,.25)'
        });

        document.body.appendChild(ribbon);
        setTimeout(() => ribbon.remove(), 3000);
    }

    function checkWarnings() {
        for (const modal of handled) {
            if (!modal.isConnected || !modal.classList.contains('show')) {
                handled.delete(modal);
            }
        }

        for (const content of document.querySelectorAll('.modal.show #ventanaAvisos')) {
            const modal = content.closest('.modal');
            const message = content.querySelector('#cuerpo_ventana_avisos_sistema')
                ?.innerText.trim();
            const close = modal.querySelector(
                '.modal-header button.close[data-dismiss="modal"]'
            );

            if (!message || !close || handled.has(modal)) continue;

            handled.add(modal);
            showRibbon(message);
            close.click();
        }
    }

    new MutationObserver(checkWarnings).observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['class']
    });

    checkWarnings();
})();
