// ==UserScript==
// @name         Séneca - Menús desplegables y búsqueda visible
// @namespace    cuadseneca-menu-flyouts
// @version      1.1.0
// @description  Abre los submenús al pasar el cursor y mantiene visible el buscador.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const sidebar = document.querySelector('#menuPrincipal-SNC');
    const search = document.querySelector('#searchInput');
    const searchButton = document.querySelector('#sidebar-buscar-btn');
    const searchPane = document.querySelector('#buscadorMenu');
    const header = sidebar?.querySelector('.nav-header');
    if (!sidebar || !search || !searchButton || !searchPane || !header) return;

    const style = document.createElement('style');
    style.textContent = `
        #cuadseneca-search {
            position: fixed; z-index: 20; background: #e8f1f5;
            padding: 7px 10px; box-sizing: border-box;
            border-bottom: 1px solid #b7cbd4;
        }
        #cuadseneca-search #searchInput { width: 100%; }
        #cuadseneca-search input { min-width: 0; border: 2px solid #237498; }
        #cuadseneca-search input:focus { border-color: #005579; box-shadow: 0 0 0 2px #9dc9d9; }
        #menuPrincipal-SNC .nav.tab-content > .tab-pane > h5 { transform: translateY(var(--cuadseneca-offset, 72px)); }
        #menuPrincipal-SNC .nav.tab-content > .tab-pane > ul.nav.flex-column { padding-top: calc(143px + var(--cuadseneca-offset, 72px)) !important; }
        @media (max-width: 767px) {
            #menuPrincipal-SNC .nav.tab-content > .tab-pane > ul.nav.flex-column { padding-top: calc(100px + var(--cuadseneca-offset, 72px)) !important; }
        }
        #menuPrincipal-SNC #resultbuscador { padding-top: var(--cuadseneca-offset, 72px); }
        #cuadseneca-branch-results:not([hidden]) { padding-top: var(--cuadseneca-offset, 72px); }
        #buscadorMenu.cuadseneca-has-branches #resultbuscador { padding-top: 0; }
        #buscadorMenu.cuadseneca-has-branches #resultbuscador .search-alert:has(.info-card) { display: none; }
        #cuadseneca-branch-results button {
            display: block; width: 100%; padding: 10px 12px; text-align: left;
            border: 0; border-bottom: 1px solid #d5e0e5; background: #fff;
            color: #172f3d; cursor: pointer; font: inherit;
        }
        #cuadseneca-branch-results button:hover, #cuadseneca-branch-results button:focus {
            background: #dceef3; outline: 2px solid #237498; outline-offset: -2px;
        }
        #cuadseneca-branch-results small { display: block; color: #526e7b; }
        .cuadseneca-flyout {
            position: fixed; z-index: 2147483000; width: min(290px, calc(100vw - 16px));
            max-height: calc(100vh - 16px); overflow-y: auto; background: #fff;
            border: 1px solid #b7cbd4; box-shadow: 0 4px 14px rgba(0,0,0,.24);
        }
        .cuadseneca-flyout button {
            display: flex; align-items: center; justify-content: space-between;
            width: 100%; min-height: 38px; padding: 9px 12px; text-align: left;
            border: 0; border-bottom: 1px solid #e1e6e8; background: #fff;
            color: #172f3d; font: inherit; cursor: pointer;
        }
        .cuadseneca-flyout button:hover, .cuadseneca-flyout button:focus,
        .cuadseneca-flyout button[aria-expanded="true"] { background: #dceef3; outline: 2px solid #237498; outline-offset: -2px; }
        .cuadseneca-flyout button span { margin-left: 12px; color: #237498; }
    `;
    document.head.appendChild(style);

    const searchBar = document.createElement('div');
    searchBar.id = 'cuadseneca-search';
    searchBar.appendChild(search);
    sidebar.appendChild(searchBar);
    const searchInput = search.querySelector('input');
    searchInput.placeholder = 'Buscar en los menús';
    searchInput.setAttribute('aria-label', 'Buscar en los menús');
    searchInput.addEventListener('focus', () => {
        if (!searchPane.classList.contains('active')) searchButton.click();
    });

    const branchResults = document.createElement('div');
    branchResults.id = 'cuadseneca-branch-results';
    branchResults.hidden = true;
    const nativeResults = searchPane.querySelector('#resultbuscador');
    if (nativeResults) {
        nativeResults.before(branchResults);

        const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        function updateBranchResults() {
            const terms = normalize(searchInput.value.trim()).split(/\s+/).filter(Boolean);
            branchResults.replaceChildren();
            if (terms.length) {
                for (const link of sidebar.querySelectorAll('.tab-pane:not(.menu-buscador):not(.menu-shortcut) li.submenu > a')) {
                    const title = link.textContent.trim();
                    if (!terms.every(term => normalize(title).includes(term))) continue;
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.textContent = title;
                    button.setAttribute('aria-haspopup', 'true');
                    button.setAttribute('aria-expanded', 'false');
                    const path = document.createElement('small');
                    const names = Array.from(link.parentElement.parentElement.closest('li.submenu')?.querySelectorAll(':scope > a') || [])
                        .map(parent => parent.textContent.trim());
                    const category = link.closest('.tab-pane')?.querySelector('h5')?.textContent.trim();
                    path.textContent = [category, ...names].filter(Boolean).join(' > ');
                    if (path.textContent) button.appendChild(path);
                    button.addEventListener('click', () => openBranch(link.parentElement, button, 0));
                    branchResults.appendChild(button);
                }
            }
            const hasMatches = branchResults.childElementCount > 0;
            branchResults.hidden = !hasMatches;
            searchPane.classList.toggle('cuadseneca-has-branches', hasMatches);
        }
        searchInput.addEventListener('input', updateBranchResults);
        search.querySelector('#clearSearch')?.addEventListener('click', updateBranchResults);
        updateBranchResults();
    }

    function positionSearch() {
        const bounds = header.getBoundingClientRect();
        const tabs = header.querySelector('.nav-tabs')?.getBoundingClientRect();
        const visible = sidebar.getBoundingClientRect().width > 100 && bounds.width > 100;
        searchBar.style.display = visible ? 'block' : 'none';
        searchBar.style.left = `${bounds.left}px`;
        searchBar.style.top = `${tabs?.bottom || bounds.bottom}px`;
        searchBar.style.width = `${bounds.width}px`;
        const heading = sidebar.querySelector('.nav.tab-content > .tab-pane.active > h5');
        if (visible && heading) {
            const originalTop = parseFloat(getComputedStyle(heading).top);
            if (Number.isFinite(originalTop)) {
                const offset = `${Math.max(0, searchBar.getBoundingClientRect().bottom - originalTop + 4)}px`;
                if (sidebar.style.getPropertyValue('--cuadseneca-offset') !== offset) {
                    sidebar.style.setProperty('--cuadseneca-offset', offset);
                }
            }
        }
    }
    positionSearch();
    window.addEventListener('resize', positionSearch);
    new MutationObserver(positionSearch).observe(sidebar, { attributes: true, attributeFilter: ['class', 'style'] });
    new ResizeObserver(positionSearch).observe(header);
    new ResizeObserver(positionSearch).observe(searchBar);

    const panels = [];
    let closeTimer;

    function closeFrom(depth) {
        while (panels.length > depth) {
            const panel = panels.pop();
            panel.owner?.setAttribute('aria-expanded', 'false');
            panel.remove();
        }
    }

    function scheduleClose() {
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => closeFrom(0), 250);
    }

    function openBranch(branch, anchor, depth) {
        const submenu = Array.from(branch.children).find(child => child.tagName === 'UL');
        if (!submenu) return;
        clearTimeout(closeTimer);
        if (panels[depth]?.branch === branch) return;
        closeFrom(depth);
        const panel = document.createElement('div');
        panel.className = 'cuadseneca-flyout';
        panel.branch = branch;
        panel.owner = anchor;
        panel.setAttribute('aria-label', anchor.textContent.trim());
        anchor.setAttribute('aria-expanded', 'true');

        for (const item of submenu.children) {
            const link = Array.from(item.children).find(child => child.tagName === 'A');
            if (!link) continue;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = link.textContent.trim();
            if (item.classList.contains('submenu')) {
                button.setAttribute('aria-expanded', 'false');
                button.setAttribute('aria-haspopup', 'true');
                const arrow = document.createElement('span');
                arrow.textContent = '›';
                arrow.setAttribute('aria-hidden', 'true');
                button.appendChild(arrow);
                button.addEventListener('pointerenter', () => openBranch(item, button, depth + 1));
                button.addEventListener('focus', () => openBranch(item, button, depth + 1));
                button.addEventListener('click', () => openBranch(item, button, depth + 1));
            } else {
                button.addEventListener('pointerenter', () => closeFrom(depth + 1));
                button.addEventListener('focus', () => closeFrom(depth + 1));
                button.addEventListener('click', () => {
                    link.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
                    link.click();
                    closeFrom(0);
                });
            }
            panel.appendChild(button);
        }
        panel.addEventListener('pointerenter', () => clearTimeout(closeTimer));
        panel.addEventListener('pointerleave', scheduleClose);
        document.body.appendChild(panel);
        panels.push(panel);
        const rect = anchor.getBoundingClientRect();
        const width = panel.getBoundingClientRect().width;
        const left = rect.right + width <= window.innerWidth ? rect.right : Math.max(8, rect.left - width);
        panel.style.left = `${left}px`;
        panel.style.top = `${Math.max(8, Math.min(rect.top, window.innerHeight - panel.offsetHeight - 8))}px`;
    }

    sidebar.addEventListener('pointerover', event => {
        const link = event.target.closest('li.submenu > a');
        if (link && sidebar.contains(link)) openBranch(link.parentElement, link, 0);
        else if (event.target.closest('.tab-pane .nav-item')) closeFrom(0);
    });
    sidebar.addEventListener('focusin', event => {
        const link = event.target.closest('li.submenu > a');
        if (link && sidebar.contains(link)) openBranch(link.parentElement, link, 0);
    });
    sidebar.addEventListener('click', event => {
        const link = event.target.closest('li.submenu > a');
        if (!link || !sidebar.contains(link)) return;
        event.preventDefault();
        event.stopPropagation();
        openBranch(link.parentElement, link, 0);
    }, true);
    sidebar.addEventListener('pointerenter', () => clearTimeout(closeTimer));
    sidebar.addEventListener('pointerleave', scheduleClose);
    document.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' && event.target.getAttribute('aria-expanded') === 'true') {
            const panel = panels.find(item => item.owner === event.target);
            if (panel) {
                event.preventDefault();
                panel.querySelector('button')?.focus();
            }
        } else if (event.key === 'ArrowLeft' && event.target.closest('.cuadseneca-flyout')) {
            const panel = event.target.closest('.cuadseneca-flyout');
            const owner = panel.owner;
            owner.focus();
            closeFrom(panels.indexOf(panel));
            event.preventDefault();
        } else if (event.key === 'Escape' && panels.length) {
            const owner = panels[0].owner;
            owner.focus();
            closeFrom(0);
        }
    });
    window.addEventListener('resize', () => closeFrom(0));
    window.addEventListener('scroll', event => {
        if (!event.target.closest?.('.cuadseneca-flyout')) closeFrom(0);
    }, true);
})();