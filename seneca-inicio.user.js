// ==UserScript==
// @name         Séneca - Inicio personalizable
// @namespace    cuadseneca-inicio
// @version      2.1.2
// @description  Reorganiza la página de inicio de Séneca: buscador central «¿Qué necesitas hacer?», pie legal colapsable, barra de iconos con los 6 originales más Tareas pendientes, Avisos informativos y Agenda Personal (ocultos hasta pulsar el icono, con bolita roja si hay pendientes) y Agenda Personal con scroll. Preferencias en localStorage, sin peticiones de red.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const storageKey = 'cuadseneca-inicio-v1';
    const buscadorId = 'cuadseneca-inicio-buscador';
    const footerToggleId = 'cuadseneca-inicio-footer-toggle';
    const estilosId = 'cuadseneca-inicio-estilos';
    const iconosRapidos = ['fa-home', 'fa-envelope', 'fa-folder-open', 'fa-print', 'fa-copy', 'fa-phone-volume'];
    const iconosInicio = [
        { id: 'cuadseneca-icono-tareas', clase: 'fa fa-tasks', etiqueta: 'Tareas pendientes', card: 'tareas' },
        { id: 'cuadseneca-icono-avisos', clase: 'fa fa-bell', etiqueta: 'Avisos informativos', card: 'avisos' },
        { id: 'cuadseneca-icono-agenda', clase: 'fa fa-calendar', etiqueta: 'Agenda Personal', card: 'agenda' }
    ];

    let prefs = {};
    let indice = [];
    // Visibilidad de los widgets solo en memoria: cada tarjeta recién renderizada
    // de la portada nace oculta, aunque el usuario la hubiera mostrado antes.
    const widgetsVisibles = { tareas: false, avisos: false, agenda: false };
    const cardsVistas = new WeakSet();

    function esInicio() {
        return Boolean(document.getElementById('paginaInicio-SNC'));
    }

    function leerPreferencias() {
        try {
            const valor = localStorage.getItem(storageKey);
            const guardadas = valor ? JSON.parse(valor) : null;
            return guardadas && typeof guardadas === 'object' ? guardadas : {};
        } catch (error) {
            return {};
        }
    }

    function guardarPreferencias() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(prefs));
        } catch (error) {
            console.error('[Cuaderno Séneca] No se pudieron guardar las preferencias de inicio:', error);
        }
    }

    function limpiarPreferenciasObsoletas() {
        let cambio = false;
        for (const key of ['accesos', 'recientes', 'tarjetas', 'migracionIconos']) {
            if (key in prefs) {
                delete prefs[key];
                cambio = true;
            }
        }
        if (cambio) guardarPreferencias();
    }

    function tieneClase(el, clase) {
        return el && (el.getAttribute('class') || '').split(/\s+/).includes(clase);
    }

    const MARCAS_DIACRITICAS = new RegExp('[' + String.fromCharCode(0x0300) + '-' + String.fromCharCode(0x036f) + ']', 'g');

    function normalizar(texto) {
        return (texto || '').toLowerCase().normalize('NFD').replace(MARCAS_DIACRITICAS, '');
    }

    // ---------- Índice de enlaces nativos para el buscador ----------

    function claveDe(enlace) {
        const href = enlace.getAttribute('href') || '';
        return enlace.getAttribute('data-menulink')
            || (href && href !== '#' ? href : '')
            || enlace.id
            || enlace.getAttribute('aria-label')
            || (enlace.textContent || '').trim();
    }

    function etiquetaDe(enlace) {
        return (enlace.textContent || '').trim().replace(/\s+/g, ' ')
            || enlace.getAttribute('aria-label')
            || '';
    }

    function construirIndice() {
        indice = [];
        const vistos = new Set();
        const agregar = enlace => {
            if (enlace.getAttribute('data-toggle') === 'collapse') return;
            if ((enlace.getAttribute('href') || '') === 'javascript:void(0)') return;
            const key = claveDe(enlace);
            const etiqueta = etiquetaDe(enlace);
            if (!key || !etiqueta || vistos.has(key)) return;
            vistos.add(key);
            indice.push({ key, etiqueta, nodo: enlace });
        };
        const sidebar = document.getElementById('menuPrincipal-SNC');
        if (sidebar) sidebar.querySelectorAll('a').forEach(agregar);
        const bonotera = document.getElementById('bonoteraSuperior-SNC');
        if (bonotera) bonotera.querySelectorAll('a.btn').forEach(agregar);
    }

    function clonarResultado(entry) {
        const clone = entry.nodo.cloneNode(true);
        clone.removeAttribute('id');
        clone.removeAttribute('class');
        if (!(clone.textContent || '').trim()) clone.textContent = entry.etiqueta;
        clone.setAttribute('class', 'cuadseneca-resultado');
        clone.style.cssText = 'display:block;padding:0.3rem 0.4rem;color:#175c78;text-decoration:none';
        return clone;
    }

    // ---------- Pie legal colapsable ----------

    function enriquecerFooter() {
        const contenedor = document.getElementById('contenedorCuerpo');
        const form = contenedor && contenedor.querySelector('form');
        if (!form || document.getElementById(footerToggleId)) return;
        const legal = Array.from(form.children).find(el => tieneClase(el, 'col-xl-12'));
        if (!legal) return;
        const separador = Array.from(form.children).find(el => el.tagName === 'HR');
        let visible = prefs.footerVisible === true;

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.id = footerToggleId;
        toggle.style.cssText = 'display:block;margin:0.4rem 0 0.4rem auto;padding:0.25rem 0.65rem;border:1px solid #b6c6d1;border-radius:0.3rem;background:#fff;color:#1b2a33;cursor:pointer;font-size:0.85rem';

        const aplicar = () => {
            legal.style.display = visible ? '' : 'none';
            if (separador) separador.style.display = visible ? '' : 'none';
            toggle.textContent = visible
                ? 'Ocultar información legal y centros'
                : 'Mostrar información legal y centros';
            toggle.setAttribute('aria-expanded', String(visible));
        };
        toggle.addEventListener('click', () => {
            visible = !visible;
            prefs.footerVisible = visible;
            guardarPreferencias();
            aplicar();
        });
        aplicar();
        form.insertBefore(toggle, legal);
    }

    // ---------- Iconos de inicio en la barra superior ----------

    function filaNative() {
        const pagina = document.getElementById('paginaInicio-SNC');
        return pagina ? pagina.querySelector('.d-flex') : null;
    }

    function cardsNative() {
        const row = filaNative();
        if (!row) return [];
        return Array.from(row.children).filter(c => tieneClase(c, 'home-box') || tieneClase(c, 'home-calendar'));
    }

    function claveCardNative(card) {
        if (tieneClase(card, 'home-calendar')) return 'agenda';
        const h = card.querySelector('h1,h2,h3,h4,h5,h6');
        const titulo = h ? h.textContent : '';
        if (titulo.includes('Tareas')) return 'tareas';
        if (titulo.includes('Avisos')) return 'avisos';
        return null;
    }

    function agregarIconosInicio() {
        const bonotera = document.getElementById('bonoteraSuperior-SNC');
        if (!bonotera || document.getElementById('cuadseneca-icono-tareas')) return;
        const originales = Array.from(bonotera.querySelectorAll('a.btn')).filter(boton => {
            const icono = boton.querySelector('i');
            const clases = icono ? (icono.getAttribute('class') || '').split(/\s+/) : [];
            return iconosRapidos.some(clase => clases.includes(clase));
        });
        const ultimo = originales[originales.length - 1] || null;
        const padre = ultimo ? ultimo.parentNode : bonotera;
        const ref = ultimo ? ultimo.nextSibling : null;

        iconosInicio.forEach(def => {
            const enlace = document.createElement('a');
            enlace.id = def.id;
            enlace.setAttribute('class', 'btn');
            enlace.setAttribute('href', '#');
            enlace.setAttribute('aria-label', def.etiqueta);
            enlace.setAttribute('title', def.etiqueta);
            enlace.setAttribute('aria-pressed', 'false');
            enlace.style.cssText = 'display:inline-flex;align-items:center;justify-content:center';
            const icono = document.createElement('i');
            icono.setAttribute('class', def.clase);
            enlace.append(icono);
            enlace.addEventListener('click', event => {
                event.preventDefault();
                const card = cardsNative().find(c => claveCardNative(c) === def.card);
                if (!card) return;
                widgetsVisibles[def.card] = !widgetsVisibles[def.card];
                prepararWidgets();
                if (widgetsVisibles[def.card] && typeof card.scrollIntoView === 'function') {
                    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
            padre.insertBefore(enlace, ref);
        });
    }

    function prepararWidgets() {
        const cards = cardsNative();
        const keys = cards.map(claveCardNative);
        if (!['tareas', 'avisos', 'agenda'].every(key => keys.includes(key))) return;
        cards.forEach(card => {
            const key = claveCardNative(card);
            if (!key) return;
            if (!cardsVistas.has(card)) {
                // Tarjeta nueva (portada renderizada de nuevo): siempre oculta al inicio.
                cardsVistas.add(card);
                widgetsVisibles[key] = false;
            }
            card.style.display = widgetsVisibles[key] ? '' : 'none';
        });
        iconosInicio.forEach(def => {
            const enlace = document.getElementById(def.id);
            if (enlace) enlace.setAttribute('aria-pressed', String(widgetsVisibles[def.card]));
        });
    }

    function hayPendientes(card) {
        if (!card) return false;
        // Séneca marca la fila de estado vacío con la clase homeBoxEmpty en el <tr>,
        // no en la tarjeta: hay pendientes si existe alguna fila que no la lleve.
        return Array.from(card.querySelectorAll('tr')).some(tr => !tieneClase(tr, 'homeBoxEmpty'));
    }

    function actualizarBadges() {
        iconosInicio.forEach(def => {
            if (def.card === 'agenda') return;
            const enlace = document.getElementById(def.id);
            if (!enlace) return;
            const card = cardsNative().find(c => claveCardNative(c) === def.card);
            const pendientes = hayPendientes(card);
            let badge = enlace.querySelector('.cuadseneca-badge');
            if (pendientes && !badge) {
                badge = document.createElement('span');
                badge.setAttribute('class', 'cuadseneca-badge');
                badge.setAttribute('aria-hidden', 'true');
                badge.style.cssText = 'position:absolute;top:4px;right:4px;width:9px;height:9px;background:#d32f2f;border:2px solid #fff;border-radius:50%;box-sizing:content-box';
                if (typeof getComputedStyle === 'function' && getComputedStyle(enlace).position === 'static') {
                    enlace.style.position = 'relative';
                }
                enlace.append(badge);
            } else if (!pendientes && badge) {
                badge.remove();
            }
        });
    }

    // ---------- Buscador central ----------

    function construirBuscador(pagina) {
        if (!pagina || document.getElementById(buscadorId)) return;
        if (!indice.length) return;

        const wrap = document.createElement('div');
        wrap.id = buscadorId;
        wrap.style.cssText = 'margin:0.5rem 0 1rem;padding:0.8rem 1rem;background:#f3f7f9;border:1px solid #d5e0e7;border-radius:0.4rem';

        const label = document.createElement('label');
        label.textContent = '¿Qué necesitas hacer?';
        label.setAttribute('for', `${buscadorId}-input`);
        label.style.cssText = 'display:block;text-align:center;font-weight:600;font-size:1.35rem;margin-bottom:0.6rem;color:#175c78';

        const input = document.createElement('input');
        input.type = 'search';
        input.id = `${buscadorId}-input`;
        input.placeholder = 'Escribe una función: notas, ausencias, agenda…';
        input.setAttribute('aria-label', 'Buscar función en Séneca');
        input.style.cssText = 'width:100%;box-sizing:border-box;font:inherit;padding:0.45rem 0.6rem;border:1px solid #b6c6d1;border-radius:0.3rem';

        const resultados = document.createElement('ul');
        resultados.style.cssText = 'list-style:none;margin:0.4rem 0 0;padding:0;max-height:16rem;overflow:auto';
        resultados.hidden = true;

        const actualizar = () => {
            const consulta = normalizar(input.value).trim();
            resultados.replaceChildren();
            if (!consulta) {
                resultados.hidden = true;
                return;
            }
            const coincidencias = indice
                .filter(entry => normalizar(entry.etiqueta).includes(consulta))
                .slice(0, 8);
            coincidencias.forEach(entry => {
                const li = document.createElement('li');
                li.append(clonarResultado(entry));
                resultados.append(li);
            });
            resultados.hidden = coincidencias.length === 0;
            if (!coincidencias.length) {
                const li = document.createElement('li');
                li.textContent = 'Sin coincidencias en el menú de Séneca.';
                li.style.cssText = 'padding:0.3rem 0.4rem;color:#2b4452';
                resultados.append(li);
                resultados.hidden = false;
            }
        };
        input.addEventListener('input', actualizar);
        input.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                input.value = '';
                actualizar();
            }
            if (event.key === 'Enter') {
                const primero = resultados.querySelector('a');
                if (primero && !resultados.hidden) {
                    event.preventDefault();
                    primero.click();
                }
            }
        });

        wrap.append(label, input, resultados);
        pagina.insertBefore(wrap, pagina.firstChild);
    }

    // ---------- Agenda con scroll ----------

    function agendaConScroll() {
        if (document.getElementById(estilosId)) return;
        if (!document.querySelector('.home-calendar')) return;
        const estilo = document.createElement('style');
        estilo.id = estilosId;
        estilo.textContent = `
            .home-calendar { display: flex; flex-direction: column; max-height: 70vh; }
            .home-calendar .seccionForm-SNC { display: flex; flex-direction: column; min-height: 0; }
            .home-calendar .cuerpoSeccionForm-SNC { overflow: auto; min-height: 0; }
        `;
        document.head.appendChild(estilo);
    }

    // ---------- Inicialización ----------

    function init() {
        if (!esInicio()) return;
        prefs = leerPreferencias();
        limpiarPreferenciasObsoletas();
        construirIndice();
        enriquecerFooter();
        agregarIconosInicio();
        prepararWidgets();
        actualizarBadges();
        const pagina = document.getElementById('paginaInicio-SNC');
        construirBuscador(pagina);
        agendaConScroll();
    }

    init();

    let scheduled = false;
    const observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            init();
        });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
}());
