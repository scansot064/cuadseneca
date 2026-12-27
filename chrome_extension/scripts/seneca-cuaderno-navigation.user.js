// ==UserScript==
// @name         Séneca Cuaderno de clase - Navegación mejorada
// @namespace    colako-seneca-mejoras
// @version      0.2.6
// @description  Pestañas para grupos con estilo Séneca, colapsado automático de los filtros tras cargar la clase + persistencia de la evaluación seleccionada al cambiar de grupo
// @match        https://seneca.juntadeandalucia.es/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STORAGE_KEY = 'senecaCuaderno_ultimaEvaluacion';
  const POLL_MS = 150;
  const POLL_TIMEOUT_MS = 8000;

  function log(...args) {
    console.log('[Cuaderno-mejoras]', ...args);
  }

  function getJQuery() {
    // El sitio carga jQuery; lo usamos si está disponible para disparar
    // 'change' de forma compatible con select2 y otros plugins.
    return window.jQuery || window.$ || null;
  }

  function fireChange(select) {
    const $ = getJQuery();
    if ($) {
      $(select).trigger('change');
    } else {
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function getSelects() {
    return {
      grupo: document.querySelector('select[name="X_GRUALUPROMAT"]'),
      evaluacion: document.querySelector('select[name="X_CONVCENTRO"]'),
      refrescarBtn: document.querySelector('#REFRESCAR, button[name="REFRESCAR"]'),
    };
  }

  function optionLabel(option) {
    return (option.textContent || '').trim();
  }

  function saveEvaluacionLabel(label) {
    if (!label) return;
    localStorage.setItem(STORAGE_KEY, label);
  }

  function loadEvaluacionLabel() {
    return localStorage.getItem(STORAGE_KEY);
  }

  function selectEvaluacionByLabel(select, label) {
    const match = Array.from(select.options).find(
      (o) => optionLabel(o) === label
    );
    if (!match) return false;
    if (select.value === match.value) return 'already'; // ya estaba correcta
    select.value = match.value;
    fireChange(select);
    return true;
  }

  // Estado de una restauración pendiente tras cambiar de grupo. En vez de
  // comprobar el <select> inmediatamente (Séneca puede tardar en terminar
  // su propia recarga AJAX, y comprobar demasiado pronto nos hace leer
  // datos todavía no actualizados), esperamos a que el DOM deje de
  // cambiar durante SETTLE_MS antes de evaluar nada.
  let pendingLabel = null;
  let armed = false;
  let armedSince = 0;
  let settleTimer = null;
  const SETTLE_MS = 300;

  function requestRestore() {
    const wanted = loadEvaluacionLabel();
    if (!wanted) return;
    pendingLabel = wanted;
    armed = true;
    armedSince = Date.now();
    log('Restauración armada, esperando a que el DOM se estabilice:', wanted);
    scheduleSettleCheck();
  }

  function scheduleSettleCheck() {
    if (!armed) return;
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = null;
      performRestoreCheck();
    }, SETTLE_MS);
  }

  function performRestoreCheck() {
    if (!armed) return;

    if (Date.now() - armedSince > POLL_TIMEOUT_MS) {
      log('Se agotó el tiempo esperando que el selector de evaluación se estabilizara.');
      armed = false;
      return;
    }

    const { evaluacion, refrescarBtn } = getSelects();
    if (!evaluacion) {
      scheduleSettleCheck(); // todavía no existe el selector, seguimos esperando
      return;
    }

    const hasRealOptions = Array.from(evaluacion.options).some(
      (o) => o.value !== '-1' && o.value !== ''
    );
    if (!hasRealOptions) {
      scheduleSettleCheck(); // aún sin opciones reales, seguimos esperando
      return;
    }

    const result = selectEvaluacionByLabel(evaluacion, pendingLabel);
    armed = false;

    if (result === false) {
      log('La evaluación "' + pendingLabel + '" no existe en este grupo.');
      return;
    }

    const label = pendingLabel;
    if (result === 'already') {
      log('La evaluación ya era "' + label + '"; pulsando Refrescar de todos modos.');
    } else {
      log('Evaluación restaurada:', label);
    }
    setTimeout(() => {
      if (refrescarBtn) {
        refrescarBtn.click();
        log('Refrescar pulsado automáticamente.');
      }
    }, 200);
  }

  function onGrupoChanged() {
    requestRestore();
  }

  function wireEvaluacionListener(evaluacionSelect) {
    if (evaluacionSelect.dataset.mejorasWired) return;
    evaluacionSelect.dataset.mejorasWired = '1';
    evaluacionSelect.addEventListener('change', () => {
      const opt = evaluacionSelect.options[evaluacionSelect.selectedIndex];
      const label = optionLabel(opt);
      if (opt.value !== '-1') {
        saveEvaluacionLabel(label);
        log('Evaluación guardada como preferida:', label);
      }
    });
  }

  // ---------- Estilo de las pestañas ----------

  // Solo presentación: no cambia la lógica de colocación, clics ni
  // restauración. aria-selected se actualiza en buildTabBar/highlightActiveTab
  // para poder distinguir la pestaña activa con CSS.
  function injectTabStyles() {
    if (document.getElementById('cuadseneca-cuaderno-tabs-estilos')) return;
    const style = document.createElement('style');
    style.id = 'cuadseneca-cuaderno-tabs-estilos';
    style.textContent = `
      #mejoras-tabs.cuadseneca-cuaderno-tabs { background:#f3f6f8 !important; border-bottom:1px solid #d5e0e7; padding:0.45rem 0.75rem 0 0.75rem; }
      #mejoras-tabs .cuadseneca-cuaderno-tab { background:transparent !important; color:#465c69 !important; border:1px solid transparent !important; border-bottom:none !important; border-radius:0.35rem 0.35rem 0 0 !important; font:600 13px/1.3 inherit !important; margin-bottom:-1px; }
      #mejoras-tabs .cuadseneca-cuaderno-tab:hover { background:#e6eef3 !important; color:#175c78 !important; }
      #mejoras-tabs .cuadseneca-cuaderno-tab[aria-selected="true"] { background:#fff !important; color:#175c78 !important; border-color:#d5e0e7 !important; border-bottom-color:#fff !important; }
    `;
    document.head.append(style);
  }

  // ---------- Colapsado de la barra de filtros ----------

  // Cuando la clase con calificaciones está cargada, la barra superior de
  // filtros (#Gen_Id_000000) se oculta automáticamente para ganar espacio
  // vertical. No se mueve ningún control nativo: solo display:none, así que
  // el formulario y sus manejadores siguen intactos. Un tirador fijo al lado
  // derecho permite volver a mostrarla (a la izquierda quedaba detrás del
  // menú lateral de Séneca).
  let colapsoAutoFiltros = true;

  function getSeccionFiltros() {
    return document.getElementById('Gen_Id_000000')
      || document.getElementById('C_ANNO')?.closest('.seccionForm-SNC')
      || null;
  }

  function hayDatosCargados() {
    const summary = document.querySelector('.pag-summary-info');
    if (summary) {
      const match = (summary.textContent || '').match(/Número total de registros:\s*(\d+)/i);
      if (match) return Number(match[1]) > 0;
    }
    return document.querySelectorAll('table.tabla-SNC tbody tr').length > 0;
  }

  // Séneca hace scroll en un div .os-viewport, no en la ventana. Al mostrar
  // los filtros centramos ese contenedor para que el menú quede a la vista
  // sin que el usuario tenga que hacer scroll manual.
  function centrarSeccion(seccion) {
    let scroller = seccion.closest('.os-viewport');
    if (!scroller) {
      let cur = seccion.parentElement;
      while (cur) {
        const cs = window.getComputedStyle(cur);
        if (/(auto|scroll)/.test(cs.overflowY) && cur.scrollHeight > cur.clientHeight) {
          scroller = cur;
          break;
        }
        cur = cur.parentElement;
      }
    }
    if (scroller) {
      const rect = seccion.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      const objetivo = scroller.scrollTop + (rect.top - scrollerRect.top) - (scroller.clientHeight - rect.height) / 2;
      scroller.scrollTop = Math.max(0, objetivo);
    } else {
      seccion.scrollIntoView({ block: 'center' });
    }
  }

  function actualizarTirador(tirador, seccion) {
    const visible = seccion.style.display !== 'none';
    tirador.style.display = 'block';
    tirador.title = visible ? 'Ocultar filtros del cuaderno' : 'Mostrar filtros del cuaderno';
    tirador.setAttribute('aria-label', tirador.title);
    tirador.setAttribute('aria-expanded', String(visible));
  }

  function crearTiradorFiltros() {
    let tirador = document.getElementById('cuadseneca-tirador-filtros');
    if (tirador) return tirador;
    tirador = document.createElement('button');
    tirador.type = 'button';
    tirador.id = 'cuadseneca-tirador-filtros';
    tirador.textContent = 'Filtros';
    tirador.style.cssText = 'position:fixed;right:0;top:150px;z-index:1050;display:none;writing-mode:vertical-rl;background:#2e556d;color:#fff;border:0;border-radius:0.3rem 0 0 0.3rem;padding:0.6rem 0.35rem;cursor:pointer;font-size:0.85rem;font-weight:600;';
    tirador.addEventListener('click', () => {
      const seccion = getSeccionFiltros();
      if (!seccion) return;
      const visible = seccion.style.display !== 'none';
      if (visible) {
        seccion.style.display = 'none'; // colapsado manual
      } else {
        seccion.style.display = '';
        centrarSeccion(seccion);
      }
      colapsoAutoFiltros = false; // decisión manual: no la altere hasta el próximo Refrescar
      actualizarTirador(tirador, seccion);
    });
    document.body.append(tirador);
    return tirador;
  }

  function wireRefrescarListener(refrescarBtn) {
    if (!refrescarBtn || refrescarBtn.dataset.mejorasRefreshWired) return;
    refrescarBtn.dataset.mejorasRefreshWired = '1';
    refrescarBtn.addEventListener('click', () => {
      // Tras un Refrescar, al volver a cargar los datos se colapsará de nuevo.
      colapsoAutoFiltros = true;
    });
  }

  function gestionarColapsoFiltros() {
    const seccion = getSeccionFiltros();
    if (!seccion) return;
    const tirador = crearTiradorFiltros();
    if (colapsoAutoFiltros && hayDatosCargados()) {
      seccion.style.display = 'none';
    }
    // El tirador permanece visible para mostrar/ocultar los filtros a mano.
    actualizarTirador(tirador, seccion);
  }

  // ---------- Pestañas para el selector de grupo ----------

  // Contenedor real donde vive "Número total de registros" (confirmado
  // por inspección): <div class="pag-summary-info ...">. Se usa como vía
  // rápida y precisa; la búsqueda por texto queda como reserva por si
  // Séneca cambiara esa clase en el futuro.
  function findRegistrosContainer() {
    return document.querySelector('.pag-summary-info');
  }

  function findRegistrosAnchor() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (/Número total de registros/i.test(node.textContent)) {
        return node.parentElement;
      }
    }
    return null;
  }

  function getGrupoLabel() {
    return document.querySelector('label[for="X_GRUALUPROMAT"]');
  }

  function placeTabBar(bar, grupoSelect) {
    const container = findRegistrosContainer();
    const label = getGrupoLabel();
    if (container) {
      container.prepend(bar);
      if (label) container.prepend(label);
      bar.style.visibility = 'visible';
      return;
    }
    const anchor = findRegistrosAnchor();
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(bar, anchor);
      if (label) anchor.parentNode.insertBefore(label, bar);
      bar.style.visibility = 'visible';
    } else {
      // Todavía no hay lista de alumnado cargada: colocación provisional
      // junto al select oculto, hasta que repositionTabBar() la mueva.
      // Se mantiene invisible un instante para evitar el "salto" visual;
      // si el ancla tarda demasiado en aparecer, se muestra igualmente.
      grupoSelect.insertAdjacentElement('beforebegin', bar);
      setTimeout(() => {
        bar.style.visibility = 'visible';
      }, 400);
    }
  }

  // Se llama en cada mutación del DOM para mover la barra de pestañas (y
  // la etiqueta "Alumnado de:") si la lista de alumnado se (re)carga
  // después de la colocación inicial.
  function repositionTabBar() {
    const bar = document.getElementById('mejoras-tabs');
    if (!bar) return;
    const label = getGrupoLabel();

    const container = findRegistrosContainer();
    if (container) {
      const correctlyPlaced =
        bar.parentElement === container &&
        (label
          ? bar.previousElementSibling === label && label.parentElement === container
          : container.firstElementChild === bar);
      if (correctlyPlaced) return;
      container.prepend(bar);
      if (label) container.prepend(label);
      bar.style.visibility = 'visible';
      return;
    }

    const anchor = findRegistrosAnchor();
    if (!anchor || !anchor.parentNode) return;
    const correctlyPlaced =
      bar.nextElementSibling === anchor && (!label || bar.previousElementSibling === label);
    if (correctlyPlaced) return;
    anchor.parentNode.insertBefore(bar, anchor);
    if (label) anchor.parentNode.insertBefore(label, bar);
    bar.style.visibility = 'visible';
  }

  // Referencia compartida y siempre actualizada al <select> de grupo real
  // (Séneca puede sustituirlo por un nodo nuevo en cada recarga del
  // formulario). Los clics en las pestañas leen esta variable en el
  // momento del clic, no una referencia capturada al crear la barra, para
  // poder reutilizar la misma barra sin reconstruirla.
  let currentGrupoSelect = null;

  function buildTabBar(grupoSelect) {
    if (document.getElementById('mejoras-tabs')) {
      document.getElementById('mejoras-tabs').remove();
    }

    const bar = document.createElement('div');
    bar.id = 'mejoras-tabs';
    bar.className = 'cuadseneca-cuaderno-tabs';
    bar.setAttribute('role', 'tablist');
    bar.style.display = 'flex';
    bar.style.flexWrap = 'wrap';
    bar.style.gap = '4px';
    bar.style.margin = '8px 0';
    bar.style.visibility = 'hidden';

    Array.from(grupoSelect.options).forEach((opt) => {
      if (opt.value === '-1') return; // opción en blanco, se omite
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'cuadseneca-cuaderno-tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(Boolean(opt.selected)));
      tab.textContent = optionLabel(opt);
      tab.dataset.value = opt.value;
      tab.style.padding = '6px 12px';
      tab.style.border = '1px solid #ccc';
      tab.style.borderBottom = 'none';
      tab.style.borderRadius = '6px 6px 0 0';
      tab.style.cursor = 'pointer';
      tab.style.background = opt.selected ? '#0d6efd' : '#f0f0f0';
      tab.style.color = opt.selected ? '#fff' : '#333';
      tab.addEventListener('click', () => {
        if (!currentGrupoSelect) return;
        currentGrupoSelect.value = opt.value;
        fireChange(currentGrupoSelect);
        highlightActiveTab(bar, opt.value);
        requestRestore();
      });
      bar.appendChild(tab);
    });

    placeTabBar(bar, grupoSelect);
  }

  function highlightActiveTab(bar, value) {
    Array.from(bar.children).forEach((tab) => {
      const active = tab.dataset.value === value;
      tab.style.background = active ? '#0d6efd' : '#f0f0f0';
      tab.style.color = active ? '#fff' : '#333';
      tab.setAttribute('aria-selected', String(active));
    });
  }

  // ---------- Inicialización / observación de la página ----------

  function trySetup() {
    const { grupo, evaluacion, refrescarBtn } = getSelects();
    if (!grupo || !evaluacion) return false;

    injectTabStyles();
    wireRefrescarListener(refrescarBtn);

    if (!grupo.dataset.mejorasWired) {
      grupo.dataset.mejorasWired = '1';
      grupo.addEventListener('change', onGrupoChanged);
      grupo.style.display = 'none';
      currentGrupoSelect = grupo;

      const existingBar = document.getElementById('mejoras-tabs');
      if (existingBar) {
        // El formulario se ha regenerado pero la barra ya existe y está
        // bien colocada: no la recreamos, solo la resincronizamos con el
        // nuevo <select> (evita el parpadeo de quitarla y reinsertarla).
        highlightActiveTab(existingBar, grupo.value);
      } else {
        buildTabBar(grupo);
      }
    } else {
      currentGrupoSelect = grupo;
    }
    wireEvaluacionListener(evaluacion);
    gestionarColapsoFiltros();
    return true;
  }

  // La página de Séneca recarga el formulario dinámicamente al navegar
  // entre pantallas, así que observamos el DOM en vez de ejecutar una
  // sola vez al cargar.
  const observer = new MutationObserver(() => {
    trySetup();
    repositionTabBar();
    if (armed) scheduleSettleCheck(); // sigue habiendo cambios: retrasamos la comprobación
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  trySetup();
})();