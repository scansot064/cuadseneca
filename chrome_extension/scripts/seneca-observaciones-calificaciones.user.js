// ==UserScript==
// @name         Séneca - Calificaciones en observaciones
// @namespace    cuadseneca-observaciones-calificaciones
// @version      1.0.0
// @description  Muestra en observaciones las calificaciones consultadas en la pestaña actual.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const storageKey = 'cuadseneca-observaciones-calificaciones-v1';
    const panelId = 'cuadseneca-observaciones-calificaciones';
    let lastTable = null;
    let lastSnapshot = '';
    let lastRender = '';
    let storageError = '';

    function normalizeName(value) {
        return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
    }

    function studentName(option) {
        const match = option.textContent.trim().match(/^(.*?)\s*-\s*\d{7}\s*$/);
        return match ? normalizeName(match[1]) : '';
    }

    function rowName(row) {
        const paragraph = row.cells[0]?.querySelector('p');
        const firstName = paragraph?.querySelector('b')?.textContent.trim();
        const surnames = paragraph && Array.from(paragraph.childNodes)
            .filter(node => node.nodeType === Node.TEXT_NODE)
            .map(node => node.textContent.trim()).filter(Boolean).join(' ');
        return firstName && surnames ? normalizeName(`${surnames}, ${firstName}`) : '';
    }

    function fieldValue(label) {
        const element = Array.from(document.querySelectorAll('label'))
            .find(item => item.textContent.trim() === `${label}:`);
        return element?.parentElement?.querySelector('span')?.textContent.trim() || '';
    }

    function readCache() {
        try {
            const value = sessionStorage.getItem(storageKey);
            return value ? JSON.parse(value) : null;
        } catch (error) {
            storageError = 'No se pudieron leer las calificaciones guardadas en esta pestaña.';
            console.error('[Cuaderno Séneca] No se pudo leer la caché de calificaciones:', error);
            return null;
        }
    }

    function writeCache(cache) {
        try {
            sessionStorage.setItem(storageKey, JSON.stringify(cache));
            storageError = '';
            return true;
        } catch (error) {
            storageError = 'No se pudieron guardar las calificaciones en esta pestaña.';
            console.error('[Cuaderno Séneca] No se pudo guardar la caché de calificaciones:', error);
            return false;
        }
    }

    function captureGrades(table, owner) {
        if (!table.classList.contains('modoRevision')) return;
        const year = fieldValue('Año académico');
        const unit = fieldValue('Unidad');
        const evaluation = fieldValue('Convocatoria');
        const header = table.tHead?.rows[0];
        if (!year || !unit || !evaluation || !header || !table.tBodies[0]?.rows.length) return;

        const legend = new Map(Array.from(document.querySelectorAll('#table-leyenda tbody tr'))
            .filter(row => row.cells.length >= 2)
            .map(row => [row.cells[0].textContent.trim(), row.cells[1].textContent.trim()]));
        const subjects = Array.from(header.cells).map(cell => {
            if (!cell.classList.contains('cabeceraTabla') || !cell.getClientRects().length) return '';
            const abbreviation = cell.textContent.trim().replace(/\s+/g, ' ');
            const description = legend.get(abbreviation.split(' ')[0]);
            return description ? `${description} (${abbreviation})` : abbreviation;
        });
        if (!subjects.some(Boolean)) return;
        const students = Array.from(table.tBodies[0].rows).map(row => ({
            name: rowName(row),
            grades: subjects.flatMap((subject, index) => {
                const cell = row.cells[index];
                const grade = cell?.textContent.trim();
                return subject && cell?.getClientRects().length && grade ? [{ subject, grade }] : [];
            })
        }));
        if (students.some(student => !student.name)) return;

        const snapshot = { year, unit, evaluation, students };
        const signature = JSON.stringify(snapshot);
        if (table === lastTable && signature === lastSnapshot) return;

        const existing = readCache();
        if (storageError) return;
        const groups = existing?.owner === owner && Array.isArray(existing.groups) ? existing.groups : [];
        const filtered = groups.filter(group => group.year !== year || group.unit !== unit);
        filtered.push({ ...snapshot, capturedAt: new Date().toISOString() });
        if (writeCache({ owner, groups: filtered })) {
            lastTable = table;
            lastSnapshot = signature;
        }
    }

    function findStudent(cache, owner, select) {
        const currentName = select.selectedOptions[0] && studentName(select.selectedOptions[0]);
        if (!currentName || !cache || cache.owner !== owner || !Array.isArray(cache.groups)) return null;
        if (Array.from(select.options).filter(option => studentName(option) === currentName).length !== 1) {
            return { ambiguous: true };
        }
        const matches = cache.groups.flatMap(group => group.students
            .filter(student => student.name === currentName)
            .map(student => ({ group, student })));
        return matches.length === 1 ? matches[0] : matches.length > 1 ? { ambiguous: true } : null;
    }

    function renderObservations(owner) {
        const select = document.querySelector('#COMBO_REGISTROS_');
        const table = document.querySelector('#_DHTML_TABLA_DINAMICA_LISTA_OBSERVACIONES');
        const container = table?.closest('.form-group');
        if (!select || !container) return;

        const cache = readCache();
        const match = findStudent(cache, owner, select);
        const signature = JSON.stringify({ owner, name: select.selectedOptions[0]?.textContent, match, storageError });
        let panel = document.getElementById(panelId);
        if (panel && signature === lastRender) return;
        if (!panel) {
            panel = document.createElement('section');
            panel.id = panelId;
            panel.setAttribute('aria-live', 'polite');
            panel.style.cssText = 'margin:1rem 0;padding:1rem;border:1px solid #b6d6c6;border-radius:4px;background:#f6faf8';
            container.after(panel);
        }
        panel.replaceChildren();

        const title = document.createElement('h3');
        title.textContent = 'Calificaciones actuales disponibles';
        title.style.fontSize = '1.1rem';
        panel.append(title);
        const message = document.createElement('p');
        if (storageError) {
            message.textContent = storageError;
        } else if (match?.ambiguous) {
            message.textContent = 'No se muestran calificaciones: el nombre coincide con más de un alumno o grupo.';
        } else if (!match) {
            message.textContent = 'Abre las calificaciones más recientes del grupo en esta pestaña para cargar las calificaciones del alumnado en las observaciones.';
        } else {
            const date = new Date(match.group.capturedAt).toLocaleString('es-ES');
            message.textContent = `${match.group.unit} · ${match.group.year} · ${match.group.evaluation} · Consultadas: ${date}`;
        }
        panel.append(message);

        if (match?.student) {
            const warning = document.createElement('p');
            warning.textContent = 'Coincidencia por nombre completo: comprueba la identidad del alumno y la fecha; las notas pueden haber cambiado.';
            panel.append(warning);
            if (match.student.grades.length) {
                const list = document.createElement('ul');
                for (const grade of match.student.grades) {
                    const item = document.createElement('li');
                    item.textContent = `${grade.subject}: ${grade.grade}`;
                    list.append(item);
                }
                panel.append(list);
            } else {
                const empty = document.createElement('p');
                empty.textContent = 'No había calificaciones visibles para este alumno en la consulta.';
                panel.append(empty);
            }
        }

        if (cache?.owner === owner && cache.groups?.length) {
            const clear = document.createElement('button');
            clear.type = 'button';
            clear.textContent = 'Borrar calificaciones de esta pestaña';
            clear.addEventListener('click', () => {
                try {
                    sessionStorage.removeItem(storageKey);
                    storageError = '';
                    lastTable = null;
                    lastSnapshot = '';
                    lastRender = '';
                    renderObservations(owner);
                } catch (error) {
                    storageError = 'No se pudieron borrar las calificaciones de esta pestaña.';
                    console.error('[Cuaderno Séneca] No se pudo borrar la caché de calificaciones:', error);
                    renderObservations(owner);
                }
            });
            panel.append(clear);
        }
        lastRender = signature;
    }

    function update() {
        const owner = document.querySelector('[aria-label="cambio de perfil"]')?.textContent.trim().replace(/\s+/g, ' ');
        if (!owner) return;
        const table = document.querySelector('#table-notas');
        if (table) captureGrades(table, owner);
        renderObservations(owner);
    }

    let scheduled = false;
    const observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            update();
        });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'selected'] });
    document.addEventListener('change', event => {
        if (event.target.id === 'COMBO_REGISTROS_') update();
    });
    update();
}());
