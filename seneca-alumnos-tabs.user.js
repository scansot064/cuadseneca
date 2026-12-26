// ==UserScript==
// @name         Séneca Mis alumnos y alumnas - Pestañas
// @namespace    colako-seneca-mejoras
// @version      0.1
// @description  Abre las vistas de cada estudiante en pestañas dentro de "Mis alumnos y alumnas" para mantener la lista y consultar varios perfiles a la vez.
// @match        https://seneca.juntadeandalucia.es/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // No ejecutar dentro de los iframes creados por este mismo script
  if (window !== window.top) return;

  const PREF_KEY = 'senecaAlumnosTabs_enabled';
  const ACTION_WINDOW_MS = 8000;
  const STUDENT_WINDOW_MS = 60000;
  const LAYOUT_ID = 'snc-at-layout';
  const PANEL_ID = 'snc-at-panel';
  const TAB_BAR_ID = 'snc-at-bar';
  const PANELS_ID = 'snc-at-panels';
  const TOGGLE_WRAP_ID = 'snc-at-toggle-wrap';
  const STYLE_ID = 'snc-at-styles';
  const FORM_TARGET_RESTORE_MS = 1500;

  let enabled = loadEnabled();
  let lastStudent = null; // { id, name, at } - solo en memoria
  let lastOption = null; // { label, at } - solo en memoria
  let tabs = []; // [{ id, title, iframe }]
  let activeTabId = null;
  let tabSeq = 1;
  let hooksInstalled = false;
  let observer = null;

  function log(...args) {
    console.log('[Alumnos-tabs]', ...args);
  }

  function loadEnabled() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      return raw === null ? true : raw === '1';
    } catch {
      return true;
    }
  }

  function saveEnabled(value) {
    try {
      localStorage.setItem(PREF_KEY, value ? '1' : '0');
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  function getPageContainer() {
    return document.querySelector('#contenedorPagina-SNC');
  }

  function getBodyContainer() {
    return document.querySelector('#contenedorCuerpo');
  }

  function getStudentCards() {
    return document.querySelectorAll('div.contenedor-foto-cuaderno[id^="ALUMNO_"]');
  }

  function hasStudentList() {
    return Boolean(
      getPageContainer() &&
      getBodyContainer() &&
      document.querySelector('input[name^="OpEmergente"]') &&
      getStudentCards().length > 0
    );
  }

  function safeUrlPath(raw) {
    try {
      const u = new URL(raw, location.origin);
      return u.pathname;
    } catch {
      return '';
    }
  }

  function isAccionesPost(method, url) {
    if (String(method || '').toUpperCase() !== 'POST') return false;
    const path = safeUrlPath(url);
    return path.startsWith('/acciones/') || path.includes('/acciones/');
  }

  function isRecentOptionClick() {
    return Boolean(lastOption && Date.now() - lastOption.at < ACTION_WINDOW_MS);
  }

  function getStudentFromTarget(target) {
    if (!target || typeof target.closest !== 'function') return null;
    const row = target.closest('tr.menuContextual');
    if (!row) return null;
    const card = row.querySelector('div.contenedor-foto-cuaderno[id^="ALUMNO_"]');
    if (!card) return null;
    const bold = card.querySelector('p b');
    const name = (bold ? bold.textContent : card.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      id: card.id || 'ALUMNO',
      name: name || 'Estudiante',
      at: Date.now()
    };
  }

  function truncate(text, max) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    return clean.slice(0, max - 1) + '…';
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${TOGGLE_WRAP_ID} {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 8px;
        padding: 4px 12px;
      }
      #${LAYOUT_ID} {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        width: 100%;
        box-sizing: border-box;
      }
      #${LAYOUT_ID} > #contenedorCuerpo {
        flex: 1 1 100%;
        min-width: 0;
        transition: flex-basis 0.15s ease;
      }
      #${LAYOUT_ID}.has-panel > #contenedorCuerpo {
        flex: 0 0 38%;
        min-width: 320px;
        max-width: 520px;
        max-height: calc(100vh - 140px);
        overflow: auto;
      }
      #${PANEL_ID} {
        display: none;
        flex: 1 1 0;
        min-width: 0;
        height: calc(100vh - 140px);
        flex-direction: column;
        background: #ffffff;
        border: 1px solid #cfd8dc;
        border-radius: 6px;
        overflow: hidden;
        position: sticky;
        top: 8px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
      }
      #${LAYOUT_ID}.has-panel > #${PANEL_ID} {
        display: flex;
      }
      #${TAB_BAR_ID} {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px 0 8px;
        background: #f4f6f8;
        border-bottom: 1px solid #cfd8dc;
        flex: 0 0 auto;
        overflow-x: auto;
      }
      .snc-at-tabs-scroll {
        display: flex;
        align-items: center;
        gap: 4px;
        flex: 1 1 auto;
        min-width: 0;
        overflow-x: auto;
      }
      .snc-at-tab {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        max-width: 230px;
        padding: 6px 10px;
        font-size: 12.5px;
        line-height: 1.2;
        color: #37474f;
        background: #e9eef2;
        border: 1px solid #cfd8dc;
        border-bottom: none;
        border-radius: 6px 6px 0 0;
        cursor: pointer;
        white-space: nowrap;
        user-select: none;
      }
      .snc-at-tab:hover {
        background: #dfe7ec;
      }
      .snc-at-tab.is-active {
        background: #ffffff;
        color: #0d47a1;
        font-weight: 600;
        border-color: #90a4ae;
        position: relative;
        top: 1px;
        padding-bottom: 7px;
      }
      .snc-at-tab-label {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .snc-at-tab.is-new {
        border-top: 2px solid #1976d2;
      }
      .snc-at-tab-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: #546e7a;
        font-size: 14px;
        line-height: 1;
        padding: 0;
        cursor: pointer;
      }
      .snc-at-tab-close:hover {
        background: rgba(0, 0, 0, 0.12);
        color: #b71c1c;
      }
      .snc-at-toggle, .snc-at-close-panel {
        flex: 0 0 auto;
        padding: 4px 10px;
        font-size: 12px;
        border-radius: 999px;
        border: 1px solid #90a4ae;
        background: #ffffff;
        color: #37474f;
        cursor: pointer;
        white-space: nowrap;
      }
      .snc-at-close-panel {
        margin-bottom: 5px;
      }
      .snc-at-toggle.is-on {
        background: #e8f5e9;
        border-color: #2e7d32;
        color: #1b5e20;
        font-weight: 600;
      }
      #${PANELS_ID} {
        flex: 1 1 auto;
        min-height: 0;
        width: 100%;
        position: relative;
        overflow: hidden;
      }
      .snc-at-pane {
        width: 100%;
        height: 100%;
        overflow: auto;
        background: #f8fafc;
        padding: 14px 16px;
        box-sizing: border-box;
        display: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        line-height: 1.4;
        color: #1f2937;
      }
      .snc-at-pane.is-active {
        display: block;
      }
      .snc-at-pane #cabeceraContenedorPagina-SNC,
      .snc-at-pane .content-header,
      .snc-at-pane .alert.validador {
        display: none !important;
      }
      .snc-at-pane .seccionForm-SNC {
        background: #ffffff;
        border: 1px solid #dbe2e8;
        border-radius: 6px;
        padding: 12px 14px;
        margin-bottom: 12px;
      }
      .snc-at-pane .row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px 14px;
        margin: 0 0 8px 0;
      }
      .snc-at-pane .celda-SNC,
      .snc-at-pane [class*="col-"] {
        flex: 1 1 180px;
        min-width: 0;
        max-width: 100%;
        padding: 0;
      }
      .snc-at-pane .form-group {
        margin-bottom: 6px;
      }
      .snc-at-pane label {
        display: block;
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
        margin-bottom: 3px;
      }
      .snc-at-pane input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]),
      .snc-at-pane select,
      .snc-at-pane textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 5px 8px;
        font-size: 12.5px;
        color: #1e293b;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 4px;
      }
      .snc-at-pane textarea {
        min-height: 60px;
        resize: vertical;
      }
      .snc-at-pane table {
        width: 100%;
        border-collapse: collapse;
        margin: 8px 0;
        background: #ffffff;
        font-size: 12.5px;
      }
      .snc-at-pane th,
      .snc-at-pane td {
        border: 1px solid #cbd5e1;
        padding: 6px 8px;
        text-align: left;
        vertical-align: top;
      }
      .snc-at-pane th {
        background: #e2e8f0;
        color: #0f172a;
        font-weight: 600;
      }
      .snc-at-pane tbody tr:nth-child(even) {
        background: #f8fafc;
      }
      .snc-at-pane img {
        max-width: 110px;
        height: auto;
        border-radius: 6px;
        border: 1px solid #cbd5e1;
      }
      .snc-at-pane .alert-warning {
        background: #fffbeb;
        border: 1px solid #fcd34d;
        border-radius: 4px;
        padding: 8px 10px;
        color: #78350f;
        margin-bottom: 10px;
      }
      .snc-at-pane h1, .snc-at-pane h2, .snc-at-pane h3, .snc-at-pane h4, .snc-at-pane h5, .snc-at-pane h6 {
        margin: 6px 0;
        color: #0f172a;
      }
      .snc-at-pane .snc-at-empty {
        color: #64748b;
        font-style: italic;
        padding: 16px 0;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureUI() {
    if (!hasStudentList()) return false;
    installJQueryAjaxHook();
    injectStyles();

    const page = getPageContainer();
    const body = getBodyContainer();

    let created = false;

    let toggleWrap = document.getElementById(TOGGLE_WRAP_ID);
    if (!toggleWrap) {
      created = true;
      toggleWrap = document.createElement('div');
      toggleWrap.id = TOGGLE_WRAP_ID;

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'snc-at-toggle';
      toggle.addEventListener('click', () => {
        enabled = !enabled;
        saveEnabled(enabled);
        renderTabs();
      });
      toggleWrap.appendChild(toggle);
      page.insertBefore(toggleWrap, body);
    }

    let layout = document.getElementById(LAYOUT_ID);
    if (!layout) {
      created = true;
      layout = document.createElement('div');
      layout.id = LAYOUT_ID;
      page.insertBefore(layout, body);
      layout.appendChild(body);
    } else if (body.parentElement !== layout) {
      layout.insertBefore(body, layout.firstChild);
    }

    let panel = document.getElementById(PANEL_ID);
    if (!panel) {
      created = true;
      panel = document.createElement('div');
      panel.id = PANEL_ID;

      const bar = document.createElement('div');
      bar.id = TAB_BAR_ID;
      bar.setAttribute('role', 'tablist');

      const scroll = document.createElement('div');
      scroll.className = 'snc-at-tabs-scroll';
      bar.appendChild(scroll);

      const closeAll = document.createElement('button');
      closeAll.type = 'button';
      closeAll.className = 'snc-at-close-panel';
      closeAll.textContent = 'Cerrar panel';
      closeAll.addEventListener('click', closeAllTabs);
      bar.appendChild(closeAll);

      const panels = document.createElement('div');
      panels.id = PANELS_ID;

      panel.appendChild(bar);
      panel.appendChild(panels);
      layout.appendChild(panel);
    }

    if (created) {
      renderTabs();
    }
    return true;
  }

  function renderTabs() {
    const toggle = document.querySelector(`#${TOGGLE_WRAP_ID} .snc-at-toggle`);
    if (toggle) {
      toggle.textContent = enabled ? 'Panel lateral: ON' : 'Panel lateral: OFF';
      toggle.classList.toggle('is-on', enabled);
      toggle.title = enabled
        ? 'Desactivar para usar el comportamiento normal de Séneca'
        : 'Activar para abrir estudiantes en el panel lateral';
    }

    const layout = document.getElementById(LAYOUT_ID);
    if (layout) {
      layout.classList.toggle('has-panel', tabs.length > 0);
    }

    const bar = document.getElementById(TAB_BAR_ID);
    if (!bar) return;
    const scroll = bar.querySelector('.snc-at-tabs-scroll');
    scroll.innerHTML = '';

    for (const tab of tabs) {
      scroll.appendChild(createTabElement(tab.id, tab.title, true, tab.isNew));
    }

    applyActivePanel();
  }

  function createTabElement(id, label, closable, isNew) {
    const el = document.createElement('div');
    el.className =
      'snc-at-tab' +
      (activeTabId === id ? ' is-active' : '') +
      (isNew && activeTabId !== id ? ' is-new' : '');
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-selected', String(activeTabId === id));
    el.title = label;

    const span = document.createElement('span');
    span.className = 'snc-at-tab-label';
    span.textContent = label;
    el.appendChild(span);

    el.addEventListener('click', (e) => {
      if (e.target.closest('.snc-at-tab-close')) return;
      activateTab(id);
    });

    if (closable) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'snc-at-tab-close';
      closeBtn.textContent = '×';
      closeBtn.title = 'Cerrar pestaña';
      closeBtn.setAttribute('aria-label', 'Cerrar pestaña');
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeTab(id);
      });
      el.appendChild(closeBtn);
    }

    return el;
  }

  function applyActivePanel() {
    for (const tab of tabs) {
      tab.pane.classList.toggle('is-active', tab.id === activeTabId);
    }
  }

  function activateTab(id) {
    activeTabId = id;
    const tab = tabs.find((t) => t.id === id);
    if (tab) tab.isNew = false;
    renderTabs();
  }

  function closeTab(id) {
    const idx = tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const [removed] = tabs.splice(idx, 1);
    removed.pane.remove();
    if (activeTabId === id) {
      const next = tabs[idx - 1] || tabs[idx];
      activeTabId = next ? next.id : null;
    }
    renderTabs();
  }

  function closeAllTabs() {
    for (const tab of tabs) {
      tab.pane.remove();
    }
    tabs = [];
    activeTabId = null;
    renderTabs();
  }

  function buildTabTitle() {
    const studentName =
      lastStudent && Date.now() - lastStudent.at < STUDENT_WINDOW_MS
        ? truncate(lastStudent.name, 22)
        : `Estudiante ${tabSeq}`;
    const opt =
      lastOption && Date.now() - lastOption.at < ACTION_WINDOW_MS
        ? truncate(lastOption.label, 18)
        : '';
    return opt ? `${studentName} · ${opt}` : studentName;
  }

  function createTabPane(explicitTitle, autoActivate = true) {
    ensureUI();
    const panels = document.getElementById(PANELS_ID);
    const id = `tab-${tabSeq++}`;
    const title = explicitTitle || buildTabTitle();

    const pane = document.createElement('div');
    pane.className = 'snc-at-pane';
    pane.dataset.sncTabId = id;

    panels.appendChild(pane);
    const tab = { id, title, pane, isNew: !autoActivate };
    tabs.push(tab);
    if (autoActivate) {
      activateTab(id);
    } else {
      renderTabs();
    }
    return tab;
  }

  function getSenecaBaseUrl() {
    // Inferir el prefijo real (normalmente https://seneca.juntadeandalucia.es/seneca/)
    const link = document.head.querySelector('link[rel="stylesheet"][href*="/include/"]');
    if (link && link.href) {
      const idx = link.href.indexOf('/include/');
      if (idx !== -1) {
        return link.href.slice(0, idx + 1);
      }
    }
    return `${location.origin}/seneca/`;
  }

  function resolveSenecaAssetUrl(raw, baseUrl) {
    if (!raw) return '';
    const trimmed = String(raw).trim();
    if (/^(data:|https?:|blob:|#)/i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/include/')) return `${location.origin}/seneca${trimmed}`;
    if (trimmed.startsWith('/')) return `${location.origin}${trimmed}`;
    return baseUrl + trimmed;
  }

  function renderCleanHtmlIntoPane(pane, html) {
    const baseUrl = getSenecaBaseUrl();
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(html || ''), 'text/html');

    // Quitar scripts, estilos externos y elementos que interfieren con la lista principal
    doc.querySelectorAll('script, style, link[rel="stylesheet"], noscript').forEach((el) => el.remove());

    // Preferir el contenido de #contenedorCuerpo o #contenedorPagina-SNC si existe
    const root =
      doc.querySelector('#contenedorCuerpo') ||
      doc.querySelector('#contenedorPagina-SNC') ||
      doc.body;

    // Resolver URLs de imágenes
    root.querySelectorAll('img[src]').forEach((img) => {
      const rawSrc = img.getAttribute('src');
      img.setAttribute('src', resolveSenecaAssetUrl(rawSrc, baseUrl));
    });

    // Evitar colisiones de id/for con el formulario de la página principal
    const suffix = `__${pane.dataset.sncTabId || Date.now()}`;
    const idMap = new Map();
    root.querySelectorAll('[id]').forEach((el) => {
      const oldId = el.id;
      if (!oldId) return;
      if (oldId === 'cabeceraContenedorPagina-SNC' || oldId === 'contenedorPagina-SNC' || oldId === 'contenedorCuerpo') {
        return;
      }
      const newId = oldId + suffix;
      idMap.set(oldId, newId);
      el.id = newId;
    });
    root.querySelectorAll('label[for]').forEach((lbl) => {
      const oldFor = lbl.getAttribute('for');
      if (idMap.has(oldFor)) {
        lbl.setAttribute('for', idMap.get(oldFor));
      }
    });

    // Evitar que los botones/formularios dentro de la vista clonada naveguen la página principal
    root.querySelectorAll('form').forEach((form) => {
      form.addEventListener('submit', (e) => e.preventDefault());
    });
    root.querySelectorAll('a[href^="javascript:"]').forEach((a) => {
      a.removeAttribute('href');
    });

    pane.innerHTML = '';
    const wrapper = document.createElement('div');
    while (root.firstChild) {
      wrapper.appendChild(root.firstChild);
    }

    const textLen = (wrapper.textContent || '').replace(/\s+/g, ' ').trim().length;
    const inputs = wrapper.querySelectorAll('input:not([type="hidden"]), select, textarea').length;
    const tables = wrapper.querySelectorAll('table').length;
    log('Panel renderizado:', pane.dataset.sncTabId, 'textLen:', textLen, 'inputs:', inputs, 'tables:', tables);

    if (textLen === 0 && inputs === 0 && tables === 0) {
      const empty = document.createElement('div');
      empty.className = 'snc-at-empty';
      empty.textContent = 'No se encontró contenido visible en esta respuesta.';
      pane.appendChild(empty);
    } else {
      pane.appendChild(wrapper);
    }
  }

  function openHtmlInTab(html, explicitTitle) {
    const tab = createTabPane(explicitTitle, true);
    renderCleanHtmlIntoPane(tab.pane, html);
    return tab;
  }

  function classifyResponse(xhr) {
    const contentType = (xhr.getResponseHeader('content-type') || '').toLowerCase();
    const text = typeof xhr.responseText === 'string' ? xhr.responseText.trim() : '';
    if (!text) return 'empty';
    if (contentType.includes('application/json') || /^[\[{]/.test(text)) return 'json';
    if (contentType.includes('text/html') || /^</.test(text)) return 'html';
    return 'other';
  }

  function installClickTracker() {
    document.addEventListener(
      'click',
      (e) => {
        if (!hasStudentList()) return;
        const target = e.target;

        // Ignorar clics dentro de nuestra propia barra de pestañas
        if (target && target.closest && target.closest(`#${TAB_BAR_ID}`)) return;

        // 1. Clic en una fila/celda de estudiante
        const student = getStudentFromTarget(target);
        if (student) {
          lastStudent = student;
          lastOption = null;
          return;
        }

        // 2. Clic en una opción después de haber elegido un estudiante
        if (lastStudent && Date.now() - lastStudent.at < STUDENT_WINDOW_MS) {
          const item =
            target && target.closest
              ? target.closest('a, button, li, [role="menuitem"], .dropdown-item, .menuContextual')
              : null;
          if (item && !item.closest('#Gen_Id_000001, table.tabla-SNC')) {
            const label = (item.textContent || '').replace(/\s+/g, ' ').trim();
            if (label) {
              lastOption = { label, at: Date.now() };
            }
          }
        }
      },
      true
    );
  }

  function installJQueryAjaxHook() {
    const $ = window.jQuery || window.$;
    if (!$ || typeof $.ajax !== 'function' || $.ajax.__sncAtPatched) return false;

    const origAjax = $.ajax.bind($);
    const patchedAjax = function (urlOrSettings, maybeSettings) {
      const settings =
        typeof urlOrSettings === 'string'
          ? Object.assign({}, maybeSettings, { url: urlOrSettings })
          : Object.assign({}, urlOrSettings);

      const method = settings.type || settings.method || 'GET';
      const url = settings.url || '';

      const shouldIntercept =
        enabled &&
        hasStudentList() &&
        isRecentOptionClick() &&
        isAccionesPost(method, url);

      if (!shouldIntercept) {
        return origAjax.apply(this, arguments);
      }

      const tabTitle = buildTabTitle();
      lastOption = null;
      log('Interceptando jQuery.ajax POST /acciones/[token] -> pestaña:', tabTitle);

      // Crear un Deferred falso que NO sustituya la página principal
      const fakeDfd = $.Deferred();
      const origComplete = settings.complete;

      // Ejecutar la petición real de forma asíncrona sin llamar a success()
      // de Séneca (que es quien reemplaza #contenedorPagina-SNC)
      const detached = Object.assign({}, settings, {
        async: true,
        success: undefined,
        error: undefined,
        complete: undefined,
        __sncAtDetached: true
      });

      const realXhr = origAjax(detached);

      realXhr.done((data, textStatus, jqXHR) => {
        const html = typeof data === 'string' ? data : jqXHR?.responseText || '';
        const ct = (jqXHR?.getResponseHeader?.('content-type') || '').toLowerCase();
        const isHtml = ct.includes('text/html') || /^\s*</.test(html);

        log(
          'Respuesta /acciones/[token]:',
          'status:', jqXHR?.status,
          'isHtml:', isHtml,
          'len:', html.length
        );

        if (isHtml && html.length > 0) {
          openHtmlInTab(html, tabTitle);
          // Desbloquear la cola interna de navegacion2.js sin reemplazar el DOM
          const noopXhr = {
            readyState: 4,
            status: 200,
            statusText: 'OK',
            responseText: '',
            getResponseHeader: () => ''
          };
          if (typeof origComplete === 'function') {
            try { origComplete.call(settings.context || settings, noopXhr, 'abort'); } catch {}
          }
          fakeDfd.rejectWith(settings.context || settings, [noopXhr, 'abort', 'snc-tab']);
        } else {
          // Si no es HTML, dejar pasar la respuesta original a Séneca
          if (typeof settings.success === 'function') {
            settings.success.call(settings.context || settings, data, textStatus, jqXHR);
          }
          if (typeof origComplete === 'function') {
            origComplete.call(settings.context || settings, jqXHR, textStatus);
          }
          fakeDfd.resolveWith(settings.context || settings, [data, textStatus, jqXHR]);
        }
      });

      realXhr.fail((jqXHR, textStatus, errorThrown) => {
        if (typeof settings.error === 'function') {
          settings.error.call(settings.context || settings, jqXHR, textStatus, errorThrown);
        }
        if (typeof origComplete === 'function') {
          origComplete.call(settings.context || settings, jqXHR, textStatus);
        }
        fakeDfd.rejectWith(settings.context || settings, [jqXHR, textStatus, errorThrown]);
      });

      return fakeDfd.promise(Object.assign({}, realXhr));
    };

    patchedAjax.__sncAtPatched = true;
    $.ajax = patchedAjax;
    log('Hook jQuery.ajax instalado');
    return true;
  }

  function installNetworkHooks() {
    if (hooksInstalled) return;
    hooksInstalled = true;

    if (!installJQueryAjaxHook()) {
      let tries = 0;
      const poll = setInterval(() => {
        tries += 1;
        if (installJQueryAjaxHook() || tries >= 100) {
          clearInterval(poll);
        }
      }, 100);
    }

    // 1. Hook XHR de respaldo (solo para peticiones no manejadas por jQuery.ajax)
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    const origAddEventListener = XMLHttpRequest.prototype.addEventListener;

    const metaMap = new WeakMap();

    XMLHttpRequest.prototype.open = function (method, url) {
      metaMap.set(this, { method, url, handled: false });
      return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.addEventListener = function (type, listener, options) {
      if (type === 'load' || type === 'loadend' || type === 'readystatechange') {
        const wrapped = function (evt) {
          const meta = metaMap.get(this);
          if (meta && meta.handled) return;
          if (typeof listener === 'function') return listener.call(this, evt);
          if (listener && typeof listener.handleEvent === 'function') {
            return listener.handleEvent(evt);
          }
        };
        return origAddEventListener.call(this, type, wrapped, options);
      }
      return origAddEventListener.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function () {
      const meta = metaMap.get(this);
      const shouldWatch =
        enabled &&
        hasStudentList() &&
        meta &&
        isAccionesPost(meta.method, meta.url) &&
        isRecentOptionClick();

      if (shouldWatch) {
        const xhr = this;
        const origOnReady = xhr.onreadystatechange;
        const origOnLoad = xhr.onload;
        const origOnLoadEnd = xhr.onloadend;
        let checked = false;

        const maybeIntercept = () => {
          if (checked || xhr.readyState !== 4) return false;
          checked = true;
          const kind = classifyResponse(xhr);
          const status = xhr.status;
          const ct = xhr.getResponseHeader('content-type') || 'unknown';
          const text = typeof xhr.responseText === 'string' ? xhr.responseText : '';
          log(
            'POST /acciones/[token]',
            'status:', status,
            'type:', ct,
            'kind:', kind,
            'len:', text.length,
            'hasScript:', /<script\b/i.test(text),
            'hasForm:', /<form\b/i.test(text),
            'hasTopLoc:', /\b(top|parent)\s*\.\s*location\b/i.test(text),
            'hasWinLoc:', /\b(window|document)\s*\.\s*location\b/i.test(text)
          );

          if (status >= 200 && status < 300 && kind === 'html') {
            meta.handled = true;
            openHtmlInTab(text);
            return true;
          }
          return false;
        };

        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            if (maybeIntercept()) return;
          }
          if (typeof origOnReady === 'function') {
            return origOnReady.apply(this, arguments);
          }
        };

        xhr.onload = function () {
          if (maybeIntercept()) return;
          if (typeof origOnLoad === 'function') {
            return origOnLoad.apply(this, arguments);
          }
        };

        xhr.onloadend = function () {
          if (meta.handled) return;
          if (typeof origOnLoadEnd === 'function') {
            return origOnLoadEnd.apply(this, arguments);
          }
        };
      }

      return origSend.apply(this, arguments);
    };

    // 2. Respaldo por si alguna opción envía FORMULARIO.submit() directamente
    const origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      if (enabled && hasStudentList() && this.name === 'FORMULARIO' && isRecentOptionClick()) {
        const form = this;
        const tab = createTabPane(undefined, true);
        const iframe = document.createElement('iframe');
        const iframeName = `snc-alumnos-tab-frame-${tab.id}`;
        iframe.name = iframeName;
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = 'none';
        tab.pane.style.padding = '0';
        tab.pane.appendChild(iframe);

        const prevTarget = form.getAttribute('target');
        form.setAttribute('target', iframeName);
        log('FORM submit redirigido a pestaña:', tab.id, 'target:', iframeName);
        lastOption = null;

        const restoreTarget = () => {
          if (form.getAttribute('target') === iframeName) {
            if (prevTarget === null) {
              form.removeAttribute('target');
            } else {
              form.setAttribute('target', prevTarget);
            }
          }
        };

        const timer = setTimeout(restoreTarget, FORM_TARGET_RESTORE_MS);
        iframe.addEventListener(
          'load',
          () => {
            clearTimeout(timer);
            restoreTarget();
          },
          { once: true }
        );

        return origSubmit.apply(form, arguments);
      }
      return origSubmit.apply(this, arguments);
    };
  }

  function startObserver() {
    if (observer) return;
    let timer = null;
    observer = new MutationObserver((mutations) => {
      // Ignorar mutaciones propias de nuestra barra/paneles
      const hasExternal = mutations.some((m) => {
        const t = m.target;
        if (!t || typeof t.closest !== 'function') return true;
        return !t.closest(`#${TAB_BAR_ID}, #${PANELS_ID}, #${TOGGLE_WRAP_ID}`);
      });
      if (!hasExternal) return;

      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (!hasStudentList()) return;
        const layout = document.getElementById(LAYOUT_ID);
        const panel = document.getElementById(PANEL_ID);
        if (!layout || !panel) {
          ensureUI();
        }
      }, 150);
    });
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  installClickTracker();
  installNetworkHooks();
  ensureUI();
  startObserver();
})();
