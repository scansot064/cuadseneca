// ==UserScript==
// @name         Séneca - Mensajes más claros
// @namespace    cuadseneca-mensajes-usabilidad
// @version      1.0.0
// @description  Muestra los grupos de mensajes y aclara la acción para marcar como leídos.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const style = document.createElement('style');
    style.textContent = `
        #filtroBonito.cuadseneca-message-filters { display: inline-flex; flex-wrap: wrap; gap: 3px; max-width: 100%; }
        #filtroBonito .cuadseneca-native-group { display: none; }
        .cuadseneca-message-groups { display: inline-flex; flex-wrap: wrap; gap: 3px; }
        .cuadseneca-message-groups button {
            min-height: 32px; padding: 4px 9px; border: 1px solid #6a7c87;
            border-radius: 3px; background: #fff; color: #233942; font: inherit; font-weight: 600; cursor: pointer;
        }
        .cuadseneca-message-groups button[aria-pressed="true"] { background: #175c78; border-color: #175c78; color: #fff; }
        .cuadseneca-message-groups button:focus-visible { outline: 2px solid #cb6900; outline-offset: 2px; }
        #id_Marcar_como_leido_seleccionados a { position: relative; }
        #id_Marcar_como_leido_seleccionados .cuadseneca-read-check {
            position: absolute; right: 6px; bottom: 6px; font-size: 11px;
            color: #176f45; background: #fff; border-radius: 50%;
        }
    `;
    document.head.appendChild(style);

    function update() {
        const toolbar = document.querySelector('#filtroBonito');
        const groupToggle = toolbar?.querySelector('[data-filter="grupo"]');
        const nativeGroup = groupToggle?.parentElement;
        const nativeButtons = nativeGroup?.querySelectorAll('[data_value]');
        const groupSelect = document.querySelector('#RECIBIDO_COMO');

        if (toolbar && nativeGroup && nativeButtons?.length && groupSelect) {
            let groups = toolbar.querySelector('.cuadseneca-message-groups');
            if (!groups) {
                groups = document.createElement('div');
                groups.className = 'cuadseneca-message-groups';
                groups.setAttribute('role', 'group');
                groups.setAttribute('aria-label', 'Grupo de mensajes');
                for (const [value, label] of [['T', 'TODOS'], ['N', 'SÉNECA'], ['S', 'PASEN']]) {
                    const nativeButton = nativeGroup.querySelector(`button[data_value="${value}"]`);
                    if (!nativeButton) continue;
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.dataset.value = value;
                    button.textContent = label;
                    button.addEventListener('click', () => nativeButton.click());
                    groups.appendChild(button);
                }
                if (groups.children.length === 3) {
                    toolbar.appendChild(groups);
                    toolbar.classList.add('cuadseneca-message-filters');
                    nativeGroup.classList.add('cuadseneca-native-group');
                }
            }
            for (const button of groups.querySelectorAll('button')) {
                const pressed = String(button.dataset.value === groupSelect.value);
                if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
            }
        }

        const markLink = document.querySelector('#id_Marcar_como_leido_seleccionados a');
        const markIcon = markLink?.querySelector('i');
        if (markIcon && !markLink.querySelector('.cuadseneca-read-check')) {
            markIcon.classList.remove('fa-envelope-open');
            markIcon.classList.add('fa-book-open');
            const check = document.createElement('i');
            check.className = 'fas fa-check-circle cuadseneca-read-check';
            check.setAttribute('aria-hidden', 'true');
            markLink.appendChild(check);
            markLink.setAttribute('aria-label', 'Marcar seleccionados como leídos');
        }
    }

    let updateScheduled = false;
    const observer = new MutationObserver(() => {
        if (updateScheduled) return;
        updateScheduled = true;
        requestAnimationFrame(() => {
            updateScheduled = false;
            update();
        });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'selected'] });
    update();
}());