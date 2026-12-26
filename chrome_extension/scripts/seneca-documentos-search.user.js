// ==UserScript==
// @name         Séneca - Buscador rápido de Documentos
// @namespace    cuadseneca-documentos-search
// @version      1.0.0
// @description  Agiliza la búsqueda y navegación en el árbol de Documentos de Séneca con lista plana, filtros, fijados y recientes.
// @match        https://seneca.juntadeandalucia.es/*
// @match        https://www.juntadeandalucia.es/educacion/seneca/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const PINS_KEY = 'cuadseneca_docs_pins_v1';
    const RECENT_KEY = 'cuadseneca_docs_recent_v1';
    const MAX_RECENT = 6;

    const style = document.createElement('style');
    style.textContent = `
        .cuadseneca-docs-hidden { display: none !important; }
        .cuadseneca-docs-panel {
            margin: 0 0 12px 0;
            padding: 12px 14px;
            background: #f6f9fb;
            border: 1px solid #cfdbe3;
            border-radius: 6px;
            font-family: inherit;
        }
        .cuadseneca-docs-top {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            align-items: center;
        }
        .cuadseneca-docs-search-wrap {
            position: relative;
            flex: 1 1 280px;
            display: flex;
            align-items: center;
        }
        .cuadseneca-docs-search {
            width: 100%;
            height: 36px;
            padding: 6px 68px 6px 12px;
            border: 1px solid #9fb3c0;
            border-radius: 4px;
            background: #fff;
            color: #1c2d37;
            font-size: 14px;
        }
        .cuadseneca-docs-search:focus {
            outline: 2px solid #175c78;
            outline-offset: 1px;
            border-color: #175c78;
        }
        .cuadseneca-docs-clear {
            position: absolute;
            right: 8px;
            border: none;
            background: #e4ecf1;
            color: #233942;
            border-radius: 3px;
            padding: 2px 7px;
            font-size: 12px;
            cursor: pointer;
            display: none;
        }
        .cuadseneca-docs-clear.visible { display: inline-block; }
        .cuadseneca-docs-count {
            font-size: 12px;
            font-weight: 600;
            color: #465d6b;
            white-space: nowrap;
        }
        .cuadseneca-docs-btn {
            min-height: 34px;
            padding: 5px 11px;
            border: 1px solid #6a7c87;
            border-radius: 4px;
            background: #fff;
            color: #233942;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }
        .cuadseneca-docs-btn[aria-pressed="true"] {
            background: #175c78;
            border-color: #175c78;
            color: #fff;
        }
        .cuadseneca-docs-filters {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            margin-top: 10px;
            align-items: center;
        }
        .cuadseneca-docs-chip {
            padding: 3px 9px;
            border: 1px solid #b8c7d1;
            border-radius: 999px;
            background: #fff;
            color: #2c4350;
            font-size: 12px;
            cursor: pointer;
        }
        .cuadseneca-docs-chip[aria-pressed="true"] {
            background: #175c78;
            border-color: #175c78;
            color: #fff;
            font-weight: 600;
        }
        .cuadseneca-docs-sep {
            width: 1px;
            height: 18px;
            background: #cfdbe3;
            margin: 0 2px;
        }
        .cuadseneca-docs-quick {
            margin-top: 10px;
            padding-top: 8px;
            border-top: 1px solid #dce6ec;
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        .cuadseneca-docs-quick-row {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            align-items: center;
        }
        .cuadseneca-docs-quick-label {
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.03em;
            color: #536b79;
            margin-right: 4px;
        }
        .cuadseneca-docs-quick-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 3px 8px;
            border: 1px solid #c3d2dc;
            border-radius: 4px;
            background: #fff;
            color: #1d323d;
            font-size: 12px;
            cursor: pointer;
            max-width: 280px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .cuadseneca-docs-quick-pill:hover {
            border-color: #175c78;
            background: #eef5f9;
        }
        .cuadseneca-docs-list {
            list-style: none;
            margin: 0;
            padding: 0;
            border: 1px solid #d5e0e7;
            border-radius: 6px;
            background: #fff;
            max-height: 68vh;
            overflow-y: auto;
        }
        .cuadseneca-docs-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 9px 12px;
            border-bottom: 1px solid #edf2f5;
            cursor: pointer;
        }
        .cuadseneca-docs-item:last-child { border-bottom: none; }
        .cuadseneca-docs-item:hover,
        .cuadseneca-docs-item.active {
            background: #eaf3f8;
        }
        .cuadseneca-docs-item-main {
            min-width: 0;
            flex: 1 1 auto;
        }
        .cuadseneca-docs-item-title {
            font-size: 13.5px;
            font-weight: 600;
            color: #172b36;
            line-height: 1.35;
        }
        .cuadseneca-docs-item-title mark {
            background: #ffe58f;
            color: inherit;
            padding: 0 2px;
            border-radius: 2px;
        }
        .cuadseneca-docs-item-path {
            font-size: 11.5px;
            color: #5b7280;
            margin-top: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .cuadseneca-docs-item-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-shrink: 0;
        }
        .cuadseneca-docs-badge {
            font-size: 11px;
            font-weight: 700;
            padding: 2px 7px;
            border-radius: 3px;
            text-transform: uppercase;
        }
        .cuadseneca-docs-badge.form { background: #e1f0f7; color: #0f4c68; }
        .cuadseneca-docs-badge.pdf { background: #fbe9e7; color: #a6261b; }
        .cuadseneca-docs-pin {
            border: 1px solid #cfdbe3;
            background: #fff;
            color: #6b7f8c;
            border-radius: 4px;
            width: 28px;
            height: 28px;
            font-size: 15px;
            line-height: 1;
            cursor: pointer;
        }
        .cuadseneca-docs-pin[aria-pressed="true"] {
            color: #c97a00;
            border-color: #e6b85c;
            background: #fff9eb;
        }
        .cuadseneca-docs-empty {
            padding: 22px 14px;
            text-align: center;
            color: #5a707e;
            font-size: 13px;
        }
    `;
    document.head.appendChild(style);

    function normalize(text) {
        return (text || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function readList(key) {
        try {
            const parsed = JSON.parse(localStorage.getItem(key) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function writeList(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // Ignore storage quota errors
        }
    }

    function collectItems(rootTree) {
        const items = [];
        const categories = [];
        const categorySet = new Set();

        function walk(ul, path) {
            for (const li of ul.children) {
                if (li.tagName !== 'LI' || li.id === 'collapsarItemsArbol') continue;
                const labelDiv = li.querySelector(':scope > div');
                const title = (labelDiv?.textContent || '').replace(/\s+/g, ' ').trim();
                const childUl = li.querySelector(':scope > ul');

                if (li.classList.contains('hasSubmenu') && childUl) {
                    walk(childUl, title ? [...path, title] : path);
                } else if (labelDiv && title) {
                    const category = path[0] || 'Otros';
                    if (!categorySet.has(category)) {
                        categorySet.add(category);
                        categories.push(category);
                    }
                    const iconAttr = labelDiv.getAttribute('data-option-icon') || '';
                    const onclickAttr = labelDiv.getAttribute('onclick') || '';
                    const isPdf = iconAttr.includes('pdf') || onclickAttr.includes('llamadaDirectaDocumento');
                    items.push({
                        id: li.id || `doc_${items.length}`,
                        title,
                        path,
                        pathText: path.join(' › '),
                        category,
                        type: isPdf ? 'pdf' : 'form',
                        normTitle: normalize(title),
                        normAll: normalize(`${title} ${path.join(' ')}`),
                        target: labelDiv
                    });
                }
            }
        }

        walk(rootTree, []);
        return { items, categories };
    }

    function appendHighlightedText(container, text, tokens) {
        if (!tokens.length) {
            container.textContent = text;
            return;
        }
        const norm = normalize(text);
        const ranges = [];
        for (const token of tokens) {
            let start = 0;
            while (token && (start = norm.indexOf(token, start)) !== -1) {
                ranges.push([start, start + token.length]);
                start += token.length;
            }
        }
        if (!ranges.length) {
            container.textContent = text;
            return;
        }
        ranges.sort((a, b) => a[0] - b[0]);
        const merged = [];
        for (const r of ranges) {
            if (!merged.length || r[0] > merged[merged.length - 1][1]) {
                merged.push([...r]);
            } else {
                merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]);
            }
        }
        let cursor = 0;
        for (const [s, e] of merged) {
            if (s > cursor) container.appendChild(document.createTextNode(text.slice(cursor, s)));
            const mark = document.createElement('mark');
            mark.textContent = text.slice(s, e);
            container.appendChild(mark);
            cursor = e;
        }
        if (cursor < text.length) container.appendChild(document.createTextNode(text.slice(cursor)));
    }

    function initContainer(container) {
        if (container.dataset.cuadsenecaDocs === '1') return;
        const rootTree = container.querySelector('ul.raiz');
        if (!rootTree) return;

        const { items, categories } = collectItems(rootTree);
        if (!items.length) return;
        container.dataset.cuadsenecaDocs = '1';

        const byId = new Map(items.map(item => [item.id, item]));
        const nativeSearch = container.querySelector('.buscador');
        if (nativeSearch) nativeSearch.classList.add('cuadseneca-docs-hidden');

        const state = {
            query: '',
            type: 'all',
            category: 'all',
            flatForced: false,
            activeIndex: -1
        };

        const panel = document.createElement('div');
        panel.className = 'cuadseneca-docs-panel';

        const topRow = document.createElement('div');
        topRow.className = 'cuadseneca-docs-top';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'cuadseneca-docs-search-wrap';

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'cuadseneca-docs-search';
        searchInput.placeholder = 'Buscar documento o formulario por nombre o carpeta (Ctrl+K)…';
        searchInput.setAttribute('aria-label', 'Buscar documentos');

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'cuadseneca-docs-clear';
        clearBtn.textContent = 'Limpiar';

        searchWrap.append(searchInput, clearBtn);

        const countSpan = document.createElement('span');
        countSpan.className = 'cuadseneca-docs-count';

        const viewToggleBtn = document.createElement('button');
        viewToggleBtn.type = 'button';
        viewToggleBtn.className = 'cuadseneca-docs-btn';
        viewToggleBtn.textContent = 'Vista plana';
        viewToggleBtn.setAttribute('aria-pressed', 'false');

        topRow.append(searchWrap, countSpan, viewToggleBtn);

        const filtersRow = document.createElement('div');
        filtersRow.className = 'cuadseneca-docs-filters';

        const typeCounts = {
            all: items.length,
            form: items.filter(i => i.type === 'form').length,
            pdf: items.filter(i => i.type === 'pdf').length
        };

        const typeChips = [];
        for (const [val, label] of [
            ['all', `Todos (${typeCounts.all})`],
            ['form', `Formularios (${typeCounts.form})`],
            ['pdf', `PDFs (${typeCounts.pdf})`]
        ]) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cuadseneca-docs-chip';
            btn.textContent = label;
            btn.dataset.type = val;
            btn.setAttribute('aria-pressed', String(val === 'all'));
            btn.addEventListener('click', () => {
                state.type = val;
                state.activeIndex = -1;
                render();
            });
            typeChips.push(btn);
            filtersRow.appendChild(btn);
        }

        const sep = document.createElement('span');
        sep.className = 'cuadseneca-docs-sep';
        filtersRow.appendChild(sep);

        const catChips = [];
        for (const [val, label] of [['all', 'Todas las áreas'], ...categories.map(c => [c, c])]) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cuadseneca-docs-chip';
            btn.textContent = label;
            btn.dataset.category = val;
            btn.setAttribute('aria-pressed', String(val === 'all'));
            btn.addEventListener('click', () => {
                state.category = val;
                state.activeIndex = -1;
                render();
            });
            catChips.push(btn);
            filtersRow.appendChild(btn);
        }

        const quickBox = document.createElement('div');
        quickBox.className = 'cuadseneca-docs-quick';

        panel.append(topRow, filtersRow, quickBox);

        const listEl = document.createElement('ul');
        listEl.className = 'cuadseneca-docs-list cuadseneca-docs-hidden';
        listEl.setAttribute('role', 'listbox');

        container.insertBefore(panel, rootTree);
        container.insertBefore(listEl, rootTree);

        function adjustTopOffset() {
            const botonera = document.querySelector('.content-header-botonera');
            if (!botonera) return;
            panel.style.marginTop = '0px';
            const overlap = botonera.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
            if (overlap > -8) {
                panel.style.marginTop = `${Math.ceil(overlap + 10)}px`;
            }
        }
        adjustTopOffset();
        window.addEventListener('resize', adjustTopOffset);

        function openItem(item) {
            const recent = readList(RECENT_KEY).filter(id => id !== item.id);
            recent.unshift(item.id);
            writeList(RECENT_KEY, recent.slice(0, MAX_RECENT));
            renderQuick();
            item.target.click();
        }

        function togglePin(id) {
            const pins = readList(PINS_KEY);
            const next = pins.includes(id) ? pins.filter(p => p !== id) : [id, ...pins];
            writeList(PINS_KEY, next);
            render();
        }

        function renderQuick() {
            quickBox.textContent = '';
            const pins = readList(PINS_KEY).map(id => byId.get(id)).filter(Boolean);
            const recent = readList(RECENT_KEY).map(id => byId.get(id)).filter(Boolean);

            if (!pins.length && !recent.length) {
                quickBox.classList.add('cuadseneca-docs-hidden');
                return;
            }
            quickBox.classList.remove('cuadseneca-docs-hidden');

            const addRow = (label, list, prefix) => {
                if (!list.length) return;
                const row = document.createElement('div');
                row.className = 'cuadseneca-docs-quick-row';
                const lbl = document.createElement('span');
                lbl.className = 'cuadseneca-docs-quick-label';
                lbl.textContent = label;
                row.appendChild(lbl);
                for (const item of list) {
                    const pill = document.createElement('button');
                    pill.type = 'button';
                    pill.className = 'cuadseneca-docs-quick-pill';
                    pill.title = `${item.title}\n${item.pathText}`;
                    pill.textContent = `${prefix}${item.title}`;
                    pill.addEventListener('click', () => openItem(item));
                    row.appendChild(pill);
                }
                quickBox.appendChild(row);
            };

            addRow('Fijados:', pins, '★ ');
            addRow('Recientes:', recent, '');
        }

        let currentMatches = [];

        function render() {
            const tokens = normalize(state.query).split(' ').filter(Boolean);
            const showFlat = state.flatForced || tokens.length > 0 || state.type !== 'all' || state.category !== 'all';

            clearBtn.classList.toggle('visible', state.query.length > 0);
            viewToggleBtn.setAttribute('aria-pressed', String(showFlat));
            viewToggleBtn.textContent = showFlat ? 'Ver árbol' : 'Vista plana';

            for (const b of typeChips) b.setAttribute('aria-pressed', String(b.dataset.type === state.type));
            for (const b of catChips) b.setAttribute('aria-pressed', String(b.dataset.category === state.category));

            renderQuick();

            if (!showFlat) {
                listEl.classList.add('cuadseneca-docs-hidden');
                rootTree.classList.remove('cuadseneca-docs-hidden');
                countSpan.textContent = `${items.length} documentos`;
                currentMatches = [];
                return;
            }

            const pinsSet = new Set(readList(PINS_KEY));
            currentMatches = items.filter(item => {
                if (state.type !== 'all' && item.type !== state.type) return false;
                if (state.category !== 'all' && item.category !== state.category) return false;
                return tokens.every(t => item.normAll.includes(t));
            });

            if (tokens.length) {
                currentMatches.sort((a, b) => {
                    const aTitle = tokens.every(t => a.normTitle.includes(t)) ? 0 : 1;
                    const bTitle = tokens.every(t => b.normTitle.includes(t)) ? 0 : 1;
                    return aTitle - bTitle;
                });
            }

            rootTree.classList.add('cuadseneca-docs-hidden');
            listEl.classList.remove('cuadseneca-docs-hidden');
            countSpan.textContent = `${currentMatches.length} de ${items.length}`;

            listEl.textContent = '';
            if (!currentMatches.length) {
                const empty = document.createElement('li');
                empty.className = 'cuadseneca-docs-empty';
                empty.textContent = 'No se encontraron documentos con esos criterios.';
                listEl.appendChild(empty);
                return;
            }

            if (state.activeIndex >= currentMatches.length) state.activeIndex = 0;

            const frag = document.createDocumentFragment();
            currentMatches.forEach((item, idx) => {
                const li = document.createElement('li');
                li.className = 'cuadseneca-docs-item' + (idx === state.activeIndex ? ' active' : '');
                li.setAttribute('role', 'option');
                li.setAttribute('aria-selected', String(idx === state.activeIndex));

                const main = document.createElement('div');
                main.className = 'cuadseneca-docs-item-main';

                const titleEl = document.createElement('div');
                titleEl.className = 'cuadseneca-docs-item-title';
                appendHighlightedText(titleEl, item.title, tokens);

                const pathEl = document.createElement('div');
                pathEl.className = 'cuadseneca-docs-item-path';
                appendHighlightedText(pathEl, item.pathText, tokens);

                main.append(titleEl, pathEl);

                const actions = document.createElement('div');
                actions.className = 'cuadseneca-docs-item-actions';

                const badge = document.createElement('span');
                badge.className = `cuadseneca-docs-badge ${item.type}`;
                badge.textContent = item.type === 'pdf' ? 'PDF' : 'Formulario';

                const pinBtn = document.createElement('button');
                pinBtn.type = 'button';
                pinBtn.className = 'cuadseneca-docs-pin';
                const pinned = pinsSet.has(item.id);
                pinBtn.setAttribute('aria-pressed', String(pinned));
                pinBtn.title = pinned ? 'Quitar de fijados' : 'Fijar documento';
                pinBtn.textContent = pinned ? '★' : '☆';
                pinBtn.addEventListener('click', e => {
                    e.stopPropagation();
                    togglePin(item.id);
                });

                actions.append(badge, pinBtn);
                li.append(main, actions);
                li.addEventListener('click', () => openItem(item));
                frag.appendChild(li);
            });
            listEl.appendChild(frag);
        }

        searchInput.addEventListener('input', () => {
            state.query = searchInput.value;
            state.activeIndex = state.query ? 0 : -1;
            render();
        });

        searchInput.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                state.query = '';
                searchInput.value = '';
                state.activeIndex = -1;
                render();
            } else if (e.key === 'ArrowDown' && currentMatches.length) {
                e.preventDefault();
                state.activeIndex = Math.min(state.activeIndex + 1, currentMatches.length - 1);
                render();
                listEl.children[state.activeIndex]?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp' && currentMatches.length) {
                e.preventDefault();
                state.activeIndex = Math.max(state.activeIndex - 1, 0);
                render();
                listEl.children[state.activeIndex]?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter' && currentMatches.length) {
                const idx = state.activeIndex >= 0 ? state.activeIndex : 0;
                if (currentMatches[idx]) {
                    e.preventDefault();
                    openItem(currentMatches[idx]);
                }
            }
        });

        clearBtn.addEventListener('click', () => {
            state.query = '';
            searchInput.value = '';
            state.activeIndex = -1;
            searchInput.focus();
            render();
        });

        viewToggleBtn.addEventListener('click', () => {
            const currentlyFlat = state.flatForced || Boolean(state.query) || state.type !== 'all' || state.category !== 'all';
            if (currentlyFlat) {
                state.flatForced = false;
                state.query = '';
                searchInput.value = '';
                state.type = 'all';
                state.category = 'all';
                state.activeIndex = -1;
            } else {
                state.flatForced = true;
            }
            render();
        });

        document.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                if (!document.body.contains(searchInput)) return;
                e.preventDefault();
                searchInput.focus();
                searchInput.select();
            }
        });

        render();
    }

    function scan() {
        document.querySelectorAll('.arbolMultinivel-SNC').forEach(initContainer);
    }

    scan();
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
