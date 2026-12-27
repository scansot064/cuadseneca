'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = path.join(__dirname, '..');
const scriptPath = path.join(root, 'scripts', 'seneca-inicio.user.js');
const standalonePath = path.join(root, '..', 'seneca-inicio.user.js');
const source = fs.readFileSync(scriptPath, 'utf8');

function matches(el, sel) {
    if (!el || !el.tagName) return false;
    if (sel.includes(',')) return sel.split(',').some(part => matches(el, part.trim()));
    const tagClass = sel.match(/^([a-z]+)\.([a-z0-9_-]+)$/i);
    if (tagClass) {
        if (el.tagName !== tagClass[1].toUpperCase()) return false;
        return (el.getAttribute('class') || '').split(/\s+/).includes(tagClass[2]);
    }
    const onlyClass = sel.match(/^\.([a-z0-9_-]+)$/i);
    if (onlyClass) return (el.getAttribute('class') || '').split(/\s+/).includes(onlyClass[1]);
    return el.tagName === sel.toUpperCase();
}

function createElement(tag) {
    const el = {
        tagName: tag.toUpperCase(),
        id: '',
        attributes: {},
        children: [],
        parentNode: null,
        listeners: {},
        style: {},
        textContent: '',
        value: '',
        checked: false,
        hidden: false,
        scrolled: false,
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return this.attributes[k] ?? null; },
        removeAttribute(k) { delete this.attributes[k]; },
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
        dispatchEvent(ev) {
            ev.preventDefault ||= () => {};
            for (const fn of this.listeners[ev.type] || []) fn(ev);
        },
        click() { this.dispatchEvent({ type: 'click' }); },
        scrollIntoView() { this.scrolled = true; },
        remove() {
            if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this);
            this.parentNode = null;
        },
        append(...nodes) {
            for (const n of nodes) {
                if (n.parentNode) n.parentNode.children = n.parentNode.children.filter(c => c !== n);
                n.parentNode = this;
                this.children.push(n);
            }
        },
        appendChild(node) { this.append(node); return node; },
        insertBefore(node, ref) {
            if (node.parentNode) node.parentNode.children = node.parentNode.children.filter(c => c !== node);
            node.parentNode = this;
            const idx = this.children.indexOf(ref);
            if (idx === -1) this.children.push(node);
            else this.children.splice(idx, 0, node);
        },
        replaceChildren(...nodes) {
            this.children = [];
            this.append(...nodes);
        },
        cloneNode(deep) {
            const clone = createElement(tag);
            clone.id = this.id;
            clone.attributes = { ...this.attributes };
            clone.textContent = this.textContent;
            clone.value = this.value;
            clone.style = { ...this.style };
            if (deep) for (const child of this.children) clone.append(child.cloneNode(true));
            return clone;
        },
        get firstChild() { return this.children[0] || null; },
        get nextSibling() {
            if (!this.parentNode) return null;
            const siblings = this.parentNode.children;
            const idx = siblings.indexOf(this);
            return idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
        },
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
            const out = [];
            const walk = node => {
                for (const child of node.children || []) {
                    if (matches(child, sel)) out.push(child);
                    walk(child);
                }
            };
            walk(this);
            return out;
        }
    };
    return el;
}

function elemento(tag, { id, clase, texto, href, attrs = {} } = {}) {
    const el = createElement(tag);
    if (id) el.id = id;
    if (clase) el.setAttribute('class', clase);
    if (texto) el.textContent = texto;
    if (href) el.setAttribute('href', href);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
}

function setup({ conInicio = true, prefs = null, vacioTareas = false, vacioAvisos = true } = {}) {
    const rootEl = createElement('html');
    const head = createElement('head');
    rootEl.append(head);

    const sidebar = elemento('div', { id: 'menuPrincipal-SNC' });
    sidebar.append(elemento('a', { id: 'h1', href: '/seneca/calificaciones', texto: 'Calificaciones' }));
    sidebar.append(elemento('a', { id: 'h2', href: '/seneca/ausencias', texto: 'Ausencias' }));
    sidebar.append(elemento('a', { id: 'h3', href: '/seneca/agenda', texto: 'Agenda Personal' }));
    sidebar.append(elemento('a', { href: '#', texto: 'Dummy', attrs: { 'data-toggle': 'collapse' } }));
    sidebar.append(elemento('a', {
        id: 'h4', href: '#', texto: 'Documentos',
        attrs: { 'data-menulink': '../menus/tokenX', onclick: 'Navegacion.llamadaMenu(this)' }
    }));

    const accdirectos = elemento('div', { id: 'accdirectos', clase: 'tab-pane menu-shortcut' });
    accdirectos.append(elemento('a', { id: 'sidebar-shortcut-config-btn', href: "javascript:configurarAccesos()" }));
    accdirectos.append(elemento('a', { href: "javascript:llamadaDesdeMenu('HoraRegular2', '')", texto: 'Horario Regular' }));
    accdirectos.append(elemento('a', { href: "javascript:llamadaDesdeMenu('RegMisAlu', '')", texto: 'Mis alumnos' }));
    sidebar.append(accdirectos);
    rootEl.append(sidebar);

    const bonotera = elemento('div', { id: 'bonoteraSuperior-SNC' });
    const iconosOriginales = [
        ['fa fa-home', 'Inicio'], ['fa fa-envelope', 'Comunicaciones'], ['fa fa-folder-open', 'Documentos'],
        ['fa fa-print', 'Imprimir'], ['fa fa-copy', 'Documentos Solicitados'], ['fas fa-phone-volume', 'CAU']
    ];
    iconosOriginales.forEach(([icono, aria], i) => {
        const boton = elemento('a', { clase: 'btn', href: `javascript:icono(${i})`, attrs: { 'aria-label': aria } });
        boton.append(elemento('i', { clase: icono }));
        bonotera.append(boton);
    });
    const cog = elemento('a', { clase: 'btn', href: '#' });
    cog.append(elemento('i', { clase: 'fas fa-cog' }));
    bonotera.append(cog);
    rootEl.append(bonotera);

    const contenedor = elemento('div', { id: 'contenedorCuerpo' });
    const form = elemento('form');
    contenedor.append(form);
    rootEl.append(contenedor);

    let row = null;
    if (conInicio) {
        const pagina = elemento('div', { id: 'paginaInicio-SNC' });
        const wrapper = elemento('div');
        row = elemento('div', { clase: 'd-flex flex-wrap' });
        for (const [clase, titulo] of [['home-box', 'Tareas Pendientes'], ['home-box', vacioAvisos ? '0 Avisos Informativos' : '3 Avisos Informativos'], ['home-calendar', 'Agenda Personal']]) {
            const card = elemento('div', { clase });
            card.append(elemento('h6', { texto: titulo }));
            if (clase !== 'home-calendar') {
                const tabla = elemento('table');
                const tbody = elemento('tbody');
                // DOM real de Séneca: el estado vacío es una única fila <tr class="homeBoxEmpty">
                const vacio = titulo.includes('Tareas') ? vacioTareas : vacioAvisos;
                const numFilas = vacio ? 1 : (titulo.includes('Tareas') ? 2 : 3);
                for (let i = 0; i < numFilas; i++) {
                    const tr = elemento('tr', vacio ? { clase: 'homeBoxEmpty' } : {});
                    tr.append(elemento('td'));
                    tbody.append(tr);
                }
                tabla.append(tbody);
                card.append(tabla);
            }
            if (clase === 'home-calendar') {
                const seccion = elemento('div', { clase: 'seccionForm-SNC' });
                const cuerpoSeccion = elemento('div', { clase: 'cuerpoSeccionForm-SNC' });
                cuerpoSeccion.append(elemento('div', { id: 'AGENDA' }));
                seccion.append(cuerpoSeccion);
                card.append(seccion);
            }
            row.append(card);
        }
        wrapper.append(row);
        pagina.append(wrapper);
        form.append(pagina);
    }

    form.append(elemento('hr', { clase: 'separador' }));
    form.append(elemento('div', { clase: 'col-xl-12', texto: 'Información legal' }));

    const document = {
        documentElement: rootEl,
        head,
        getElementById(id) {
            const walk = node => {
                if (node.id === id) return node;
                for (const c of node.children || []) {
                    const found = walk(c);
                    if (found) return found;
                }
                return null;
            };
            return walk(rootEl);
        },
        querySelector: sel => rootEl.querySelector(sel),
        querySelectorAll: sel => rootEl.querySelectorAll(sel),
        createElement
    };

    const stored = new Map(prefs ? [['cuadseneca-inicio-v1', JSON.stringify(prefs)]] : []);
    const observers = [];
    const context = {
        document,
        localStorage: {
            getItem: k => stored.get(k) ?? null,
            setItem: (k, v) => stored.set(k, v)
        },
        console,
        MutationObserver: class {
            constructor(cb) { this.cb = cb; observers.push(this); }
            observe() {}
        },
        requestAnimationFrame: fn => fn()
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    return { context, document, stored, form, bonotera, row, observers, legal: form.children[form.children.length - 1] };
}

const toggleDe = document => document.getElementById('cuadseneca-inicio-footer-toggle');
const buscadorDe = document => document.getElementById('cuadseneca-inicio-buscador');
const prefsDe = stored => JSON.parse(stored.get('cuadseneca-inicio-v1') || '{}');

test('inicio collapses the legal footer by default and toggles with persistence', () => {
    const first = setup();
    const toggle = toggleDe(first.document);
    assert.ok(toggle);
    assert.equal(first.legal.style.display, 'none');
    assert.equal(toggle.textContent, 'Mostrar información legal y centros');

    toggle.click();
    assert.equal(first.legal.style.display, '');
    assert.equal(toggle.textContent, 'Ocultar información legal y centros');
    assert.equal(prefsDe(first.stored).footerVisible, true);

    toggle.click();
    assert.equal(first.legal.style.display, 'none');
    assert.equal(prefsDe(first.stored).footerVisible, false);
});

test('inicio respects a saved footer preference', () => {
    const first = setup({ prefs: { footerVisible: true } });
    assert.equal(first.legal.style.display, '');
    assert.equal(toggleDe(first.document).textContent, 'Ocultar información legal y centros');
});

test('inicio keeps the six original icons and adds Tareas, Avisos and Agenda', () => {
    const first = setup();
    const botones = first.bonotera.querySelectorAll('a.btn');
    assert.equal(botones.length, 10);
    for (const boton of botones.slice(0, 6)) assert.notEqual(boton.style.display, 'none');
    const nuevos = ['cuadseneca-icono-tareas', 'cuadseneca-icono-avisos', 'cuadseneca-icono-agenda']
        .map(id => first.document.getElementById(id));
    assert.ok(nuevos.every(Boolean));
    assert.deepEqual(nuevos.map(a => a.getAttribute('aria-label')), ['Tareas pendientes', 'Avisos informativos', 'Agenda Personal']);
    assert.deepEqual(nuevos.map(a => a.getAttribute('title')), ['Tareas pendientes', 'Avisos informativos', 'Agenda Personal']);
    const posiciones = nuevos.map(a => botones.indexOf(a));
    assert.deepEqual(posiciones, [6, 7, 8]);
    assert.equal(first.document.getElementById('sidebar-shortcut-config-btn').style.display, undefined);
});

test('inicio widgets start hidden and icons toggle them with tooltip', () => {
    const first = setup();
    const [tareas, avisos, agenda] = first.row.children;
    assert.equal(tareas.style.display, 'none');
    assert.equal(avisos.style.display, 'none');
    assert.equal(agenda.style.display, 'none');

    const icono = first.document.getElementById('cuadseneca-icono-tareas');
    assert.equal(icono.getAttribute('title'), 'Tareas pendientes');
    icono.click();
    assert.equal(tareas.style.display, '');
    assert.equal(tareas.scrolled, true);
    assert.equal(icono.getAttribute('aria-pressed'), 'true');
    icono.click();
    assert.equal(tareas.style.display, 'none');
    assert.equal(icono.getAttribute('aria-pressed'), 'false');

    first.document.getElementById('cuadseneca-icono-avisos').click();
    assert.equal(avisos.style.display, '');
    first.document.getElementById('cuadseneca-icono-agenda').click();
    assert.equal(agenda.style.display, '');
});

test('inicio hides the widgets again when Séneca re-renders the home cards', () => {
    const first = setup();
    const icono = first.document.getElementById('cuadseneca-icono-tareas');
    icono.click();
    assert.equal(first.row.children[0].style.display, '');

    // Séneca sustituye las tarjetas de portada (p. ej. al pulsar el icono de Inicio)
    const nuevas = ['Tareas Pendientes', '0 Avisos Informativos', 'Agenda Personal'].map((titulo, i) => {
        const clase = i === 2 ? 'home-calendar' : 'home-box';
        const card = elemento('div', { clase });
        card.append(elemento('h6', { texto: titulo }));
        if (clase === 'home-box') {
            const tabla = elemento('table');
            const tbody = elemento('tbody');
            const tr = elemento('tr', titulo.includes('Avisos') ? { clase: 'homeBoxEmpty' } : {});
            tr.append(elemento('td'));
            tbody.append(tr);
            tabla.append(tbody);
            card.append(tabla);
        }
        return card;
    });
    first.row.replaceChildren(...nuevas);
    first.observers.forEach(o => o.cb());

    for (const card of nuevas) assert.equal(card.style.display, 'none');
    assert.equal(first.document.getElementById('cuadseneca-icono-tareas').getAttribute('aria-pressed'), 'false');
});

test('inicio shows red badges only when there are pending tasks or notices', () => {
    const first = setup();
    assert.ok(first.document.getElementById('cuadseneca-icono-tareas').querySelector('.cuadseneca-badge'));
    assert.equal(first.document.getElementById('cuadseneca-icono-avisos').querySelector('.cuadseneca-badge'), null);
    assert.equal(first.document.getElementById('cuadseneca-icono-agenda').querySelector('.cuadseneca-badge'), null);
});

test('inicio hides badges when there is nothing pending', () => {
    const first = setup({ vacioTareas: true, vacioAvisos: true });
    assert.equal(first.document.getElementById('cuadseneca-icono-tareas').querySelector('.cuadseneca-badge'), null);
    assert.equal(first.document.getElementById('cuadseneca-icono-avisos').querySelector('.cuadseneca-badge'), null);
    const conAvisos = setup({ vacioAvisos: false });
    assert.ok(conAvisos.document.getElementById('cuadseneca-icono-avisos').querySelector('.cuadseneca-badge'));
});

test('inicio builds a central search that filters the menu links', () => {
    const first = setup();
    const pagina = first.document.getElementById('paginaInicio-SNC');
    const buscador = buscadorDe(first.document);
    assert.ok(buscador);
    assert.equal(pagina.children[0], buscador);
    const label = buscador.querySelector('label');
    assert.equal(label.textContent, '¿Qué necesitas hacer?');
    assert.ok(label.style.cssText.includes('text-align:center'));
    assert.ok(label.style.cssText.includes('font-size:1.35rem'));

    const input = buscador.querySelector('input');
    const resultados = buscador.querySelector('ul');
    input.value = 'aus';
    input.dispatchEvent({ type: 'input' });
    assert.equal(resultados.hidden, false);
    const enlaces = resultados.querySelectorAll('a');
    assert.equal(enlaces.length, 1);
    assert.equal(enlaces[0].textContent, 'Ausencias');
    assert.equal(enlaces[0].getAttribute('href'), '/seneca/ausencias');

    input.value = 'zzz';
    input.dispatchEvent({ type: 'input' });
    assert.equal(resultados.querySelectorAll('a').length, 0);
    assert.equal(resultados.hidden, false);

    input.value = '';
    input.dispatchEvent({ type: 'input' });
    assert.equal(resultados.hidden, true);
});

test('inicio search includes menu links with data-menulink and top icons', () => {
    const first = setup();
    const input = buscadorDe(first.document).querySelector('input');
    const resultados = buscadorDe(first.document).querySelector('ul');

    input.value = 'Documentos';
    input.dispatchEvent({ type: 'input' });
    const enlace = resultados.querySelector('a');
    assert.ok(enlace);
    assert.equal(enlace.getAttribute('data-menulink'), '../menus/tokenX');
    assert.equal(enlace.getAttribute('onclick'), 'Navegacion.llamadaMenu(this)');

    input.value = 'CAU';
    input.dispatchEvent({ type: 'input' });
    const icono = resultados.querySelector('a');
    assert.ok(icono);
    assert.equal(icono.textContent, 'CAU');
});

test('inicio is idempotent and adds agenda scroll styles once', () => {
    const first = setup();
    vm.runInContext(source, first.context);
    const toggles = [];
    const walk = node => {
        if (node.id === 'cuadseneca-inicio-footer-toggle') toggles.push(node);
        for (const c of node.children || []) walk(c);
    };
    walk(first.document.documentElement);
    assert.equal(toggles.length, 1);
    assert.ok(buscadorDe(first.document));
    assert.equal(first.bonotera.querySelectorAll('a.btn').length, 10);
    const estilo = first.document.getElementById('cuadseneca-inicio-estilos');
    assert.ok(estilo);
    assert.ok(estilo.textContent.includes('max-height: 70vh'));
});

test('inicio cleans obsolete preferences but keeps footerVisible', () => {
    const first = setup({ prefs: { footerVisible: true, accesos: ['x'], recientes: ['y'], tarjetas: { tareas: {} }, migracionIconos: true } });
    const prefs = prefsDe(first.stored);
    assert.equal(prefs.footerVisible, true);
    assert.equal('accesos' in prefs, false);
    assert.equal('recientes' in prefs, false);
    assert.equal('tarjetas' in prefs, false);
    assert.equal('migracionIconos' in prefs, false);
});

test('inicio does nothing outside the home page', () => {
    const first = setup({ conInicio: false });
    assert.equal(toggleDe(first.document), null);
    assert.equal(buscadorDe(first.document), null);
    assert.equal(first.document.getElementById('cuadseneca-inicio-estilos'), null);
    assert.equal(first.document.getElementById('cuadseneca-icono-tareas'), null);
    for (const boton of first.bonotera.querySelectorAll('a.btn')) {
        assert.notEqual(boton.style.display, 'none');
    }
});

test('extension and standalone inicio userscripts are identical', () => {
    assert.equal(source, fs.readFileSync(standalonePath, 'utf8'));
});
