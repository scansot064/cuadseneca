'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const scriptPath = path.join(__dirname, '..', 'scripts', 'seneca-observaciones-planilla.user.js');
const standalonePath = path.join(__dirname, '..', '..', 'seneca-observaciones-planilla.user.js');
const source = fs.readFileSync(scriptPath, 'utf8');
const commentData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'comentarios_evaluacion.json'), 'utf8'));

function createElement(tag) {
    const el = {
        tagName: tag.toUpperCase(),
        id: '',
        className: '',
        type: '',
        value: '',
        checked: false,
        rows: 0,
        textContent: '',
        dataset: {},
        style: {
            setProperty(name, value) { this[name] = value; }
        },
        attributes: {},
        children: [],
        parentNode: null,
        listeners: {},
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return this.attributes[k] ?? null; },
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
        addEventListener(type, fn) {
            (this.listeners[type] ||= []).push(fn);
        },
        dispatchEvent(ev) {
            for (const fn of this.listeners[ev.type] || []) fn(ev);
        },
        click() {
            if (this.type === 'checkbox') this.checked = !this.checked;
            this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopImmediatePropagation() {} });
        },
        append(...nodes) {
            for (const n of nodes) {
                const node = typeof n === 'string' ? { nodeType: 3, textContent: n } : n;
                node.parentNode = this;
                this.children.push(node);
            }
        },
        appendChild(node) { this.append(node); return node; },
        remove() {
            if (!this.parentNode) return;
            this.parentNode.children = this.parentNode.children.filter(c => c !== this);
            this.parentNode = null;
        },
        replaceChildren(...nodes) {
            this.children = [];
            this.append(...nodes);
        },
        insertBefore(newNode, refNode) {
            newNode.parentNode = this;
            const idx = this.children.indexOf(refNode);
            if (idx === -1) this.children.push(newNode);
            else this.children.splice(idx, 0, newNode);
        },
        focus() {},
        removeAttribute(k) { delete this.attributes[k]; },
        closest() { return null; },
        getBoundingClientRect() { return { left: 0 }; },
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
        querySelectorAll(sel) {
            const out = [];
            const walk = (node) => {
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

function matches(el, sel) {
    if (!el || !el.tagName) return false;
    if (sel.includes(',')) return sel.split(',').some(part => matches(el, part.trim()));
    if (sel === '[onclick]') return Boolean(el.getAttribute && el.getAttribute('onclick'));
    const tagClass = sel.match(/^([a-z]+)\.([a-z0-9_-]+)$/i);
    if (tagClass) {
        if (el.tagName !== tagClass[1].toUpperCase()) return false;
        const classes = (el.getAttribute('class') || '').split(/\s+/);
        return classes.includes(tagClass[2]);
    }
    if (sel.startsWith('#')) {
        const rest = sel.slice(1);
        if (rest.includes(' ')) {
            const [id, sub] = rest.split(' ');
            return el.id === id ? false : matchesSub(el, sub, id);
        }
        return el.id === rest;
    }
    const m = sel.match(/^([a-z]+)?(?:\[data-role="([^"]+)"\])?$/i);
    if (!m) return false;
    if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && el.dataset?.role !== m[2]) return false;
    return true;
}

function matchesSub(el, sub, ancestorId) {
    let p = el.parentNode;
    while (p) {
        if (p.id === ancestorId) return matches(el, sub);
        p = p.parentNode;
    }
    return false;
}

function setup({ optionValues = ['tok1', 'tok2'], initialStorage = null, combCheckSum = null, borrarFilaTablaOriginal = null, withPin = false } = {}) {
    const stored = new Map(initialStorage ? Object.entries(initialStorage) : []);
    const root = createElement('div');
    const form = createElement('form');
    const texto = createElement('textarea');
    texto.id = 'TEXTO_1';
    const publicar = createElement('input');
    publicar.type = 'checkbox';
    publicar.id = 'PUBLICAR_PADRES_1';
    const compartir = createElement('input');
    compartir.type = 'checkbox';
    compartir.id = 'COMPARTIR_1';
    const evaluacion = createElement('select');
    evaluacion.id = 'EVALUACIONES_1';
    const evalOpt = createElement('option');
    evalOpt.value = '1EV';
    evalOpt.textContent = '1ª Evaluación';
    evaluacion.append(evalOpt);
    evaluacion.options = [evalOpt];
    evaluacion.value = '1EV';
    form.append(texto, publicar, compartir, evaluacion);

    const comboWrap = createElement('div');
    const combo = createElement('select');
    combo.id = 'COMBO_REGISTROS_';
    combo.options = [
        { value: optionValues[0], textContent: 'Pérez Soto, Ana-1234567' },
        { value: optionValues[1], textContent: 'Gil Sol, Luis-7654321' }
    ];
    combo.selectedIndex = 0;
    comboWrap.append(combo);

    const prevBtn = createElement('button');
    prevBtn.setAttribute('onclick', 'pasarAntSig(false)');
    const nextBtn = createElement('button');
    nextBtn.setAttribute('onclick', 'pasarAntSig(true)');

    const guardar = createElement('a');
    guardar.setAttribute('class', 'btn');
    const iconoCheckGuardar = createElement('i');
    iconoCheckGuardar.setAttribute('class', 'fa-check');
    guardar.append(iconoCheckGuardar);

    const pin = createElement('button');
    pin.setAttribute('class', 'sticky-btn');
    const iconoPin = createElement('i');
    iconoPin.setAttribute('class', 'fas');
    pin.append(iconoPin);

    root.append(comboWrap, prevBtn, nextBtn, form, guardar);
    if (withPin) root.append(pin);
    [texto, publicar, compartir, evaluacion].forEach(el => { el.form = form; });

    const docListeners = {};
    const windowListeners = {};
    const document = {
        documentElement: root,
        body: root,
        getElementById(id) {
            const walk = (n) => {
                if (n.id === id) return n;
                for (const c of n.children || []) {
                    const f = walk(c);
                    if (f) return f;
                }
                return null;
            };
            return walk(root);
        },
        querySelector: (sel) => root.querySelector(sel),
        querySelectorAll: (sel) => {
            if (sel === 'button') return withPin ? [prevBtn, nextBtn, pin] : [prevBtn, nextBtn];
            if (sel.startsWith('#cuadseneca-observaciones-planilla-tabs ')) {
                const bar = document.getElementById('cuadseneca-observaciones-planilla-tabs');
                return bar ? bar.children : [];
            }
            return root.querySelectorAll(sel);
        },
        createElement,
        createElementNS: (_ns, tag) => createElement(tag),
        createTextNode: (t) => ({ nodeType: 3, textContent: t }),
        addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
        removeEventListener() {}
    };

    let aceptarCalls = 0;
    let nextClicks = 0;
    nextBtn.addEventListener('click', () => { nextClicks += 1; });

    const alerts = [];
    const context = {
        document,
        sessionStorage: {
            getItem: (k) => stored.get(k) ?? null,
            setItem: (k, v) => stored.set(k, v),
            removeItem: (k) => stored.delete(k)
        },
        console,
        Element: Object,
        Event: class { constructor(type) { this.type = type; } },
        MutationObserver: class { observe() {} },
        addEventListener(type, fn) { (windowListeners[type] ||= []).push(fn); },
        requestAnimationFrame: (fn) => fn(),
        setTimeout: () => 0,
        alert: (msg) => { alerts.push(String(msg)); },
        confirm: () => true,
        pasarAntSig: () => {},
        aceptar: () => { aceptarCalls += 1; },
        get aceptarCalls() { return aceptarCalls; },
        get nextClicks() { return nextClicks; }
    };
    if (combCheckSum) context.combCheckSum = combCheckSum;
    if (borrarFilaTablaOriginal) {
        context.borrarFilaTabla = borrarFilaTablaOriginal;
        context.getValorCampo = () => '';
    }
    context.window = context;

    vm.createContext(context);
    vm.runInContext(source, context);
    const windowRef = vm.runInContext('window', context);
    return { context, windowRef, document, stored, texto, publicar, compartir, evaluacion, combo, nextBtn, docListeners, windowListeners, alerts, guardar, pin };
}

test('preserves comments across tab switches and changing encrypted option.value tokens', () => {
    const first = setup({ optionValues: ['enc_A1', 'enc_B1'] });
    const tabs = first.document.getElementById('cuadseneca-observaciones-planilla-tabs').children;
    const individualTab = tabs[0];
    const planillaTab = tabs[1];

    planillaTab.click();
    const panel = first.document.getElementById('cuadseneca-observaciones-planilla');
    const textareas = panel.querySelectorAll('textarea[data-role="comment"]');
    assert.equal(textareas.length, 2);
    textareas[0].value = 'Buen progreso';
    textareas[0].dispatchEvent({ type: 'input' });

    const checkboxes = panel.querySelectorAll('input[data-role="publish-parents"]');
    checkboxes[0].checked = true;
    checkboxes[0].dispatchEvent({ type: 'change' });

    individualTab.click();
    planillaTab.click();
    assert.equal(panel.querySelectorAll('textarea[data-role="comment"]')[0].value, 'Buen progreso');

    // Simulate page reload with completely new encrypted option.value tokens
    const snapshot = Object.fromEntries(first.stored.entries());
    const second = setup({ optionValues: ['enc_A2_new', 'enc_B2_new'], initialStorage: snapshot });
    second.document.getElementById('cuadseneca-observaciones-planilla-tabs').children[1].click();
    const reloadedText = second.document
        .getElementById('cuadseneca-observaciones-planilla')
        .querySelectorAll('textarea[data-role="comment"]')[0].value;
    assert.equal(reloadedText, 'Buen progreso');

    // Paste into Individual view and verify checkbox click is triggered
    let publicarClicked = false;
    second.publicar.addEventListener('click', () => { publicarClicked = true; });
    second.document.getElementById('cuadseneca-observaciones-paste').click();
    assert.equal(second.texto.value, 'Buen progreso');
    assert.equal(publicarClicked, true);
    assert.equal(second.publicar.checked, true);
});

test('paste and save fills the form and calls native aceptar()', () => {
    const first = setup();
    const planillaTab = first.document.getElementById('cuadseneca-observaciones-planilla-tabs').children[1];
    planillaTab.click();
    const panel = first.document.getElementById('cuadseneca-observaciones-planilla');
    const textareas = panel.querySelectorAll('textarea[data-role="comment"]');
    textareas[0].value = 'Buen progreso';
    textareas[0].dispatchEvent({ type: 'input' });

    first.document.getElementById('cuadseneca-observaciones-paste').click();
    assert.equal(first.texto.value, 'Buen progreso');
    assert.equal(first.context.aceptarCalls, 1);

    const pasteBtn = first.document.getElementById('cuadseneca-observaciones-paste');
    assert.equal(pasteBtn.textContent, 'Pegar desde planilla y guardar');
    assert.equal(pasteBtn.style['max-width'], 'none');
    assert.equal(pasteBtn.style['min-width'], 'max-content');
});

test('navigation saves with aceptar() and resumes after reload only when the text was cleared', () => {
    const first = setup();
    first.nextBtn.closest = () => first.nextBtn;

    // Empty form: native navigation is not intercepted
    let prevented = false;
    const emptyClick = {
        target: first.nextBtn,
        preventDefault() { prevented = true; },
        stopImmediatePropagation() {}
    };
    for (const fn of first.docListeners.click) fn(emptyClick);
    assert.equal(prevented, false);
    assert.equal(first.context.aceptarCalls, 0);

    // Non-empty form: intercept, save with aceptar() and record the direction
    first.texto.value = 'Comentario pendiente';
    const dirtyClick = {
        target: first.nextBtn,
        preventDefault() { prevented = true; },
        stopImmediatePropagation() {}
    };
    for (const fn of first.docListeners.click) fn(dirtyClick);
    assert.equal(prevented, true);
    assert.equal(first.context.aceptarCalls, 1);
    assert.ok(first.stored.get('cuadseneca-observaciones-pending-nav-v1'));

    // After the save reload, the pending navigation resumes and clicks next
    const snapshot = Object.fromEntries(first.stored.entries());
    const second = setup({ initialStorage: snapshot });
    assert.equal(second.context.nextClicks, 1);
    assert.equal(second.stored.get('cuadseneca-observaciones-pending-nav-v1'), undefined);
});

test('char counters show remaining characters in Individual view and planilla', () => {
    const first = setup();
    let counters = first.document.querySelectorAll('[data-role="char-counter"]');
    assert.equal(counters.length, 1);
    assert.equal(counters[0].textContent, '2000 caracteres restantes');

    first.texto.value = 'abc';
    first.texto.dispatchEvent({ type: 'input' });
    assert.equal(counters[0].textContent, '1997 caracteres restantes');

    first.document.getElementById('cuadseneca-observaciones-planilla-tabs').children[1].click();
    counters = first.document.querySelectorAll('[data-role="char-counter"]');
    assert.equal(counters.length, 3);

    const planilla = first.document.getElementById('cuadseneca-observaciones-planilla');
    const planillaTextareas = planilla.querySelectorAll('textarea[data-role="comment"]');
    planillaTextareas[0].value = 'x'.repeat(1500);
    planillaTextareas[0].dispatchEvent({ type: 'input' });
    const planillaCounters = planilla.querySelectorAll('[data-role="char-counter"]');
    assert.equal(planillaCounters[0].textContent, '500 caracteres restantes');
});

test('navigation saves deletions detected by combCheckSum even with empty text', () => {
    const first = setup({ combCheckSum: () => false });
    first.nextBtn.closest = () => first.nextBtn;
    let prevented = false;
    const clickEvent = {
        target: first.nextBtn,
        preventDefault() { prevented = true; },
        stopImmediatePropagation() {}
    };
    for (const fn of first.docListeners.click) fn(clickEvent);
    assert.equal(prevented, true);
    assert.equal(first.context.aceptarCalls, 1);
    assert.ok(first.stored.get('cuadseneca-observaciones-pending-nav-v1'));
});

test('resume after save navigates when combCheckSum is clean and stops when still dirty', () => {
    const first = setup();
    first.nextBtn.closest = () => first.nextBtn;
    first.texto.value = 'Comentario pendiente';
    let prevented = false;
    const clickEvent = {
        target: first.nextBtn,
        preventDefault() { prevented = true; },
        stopImmediatePropagation() {}
    };
    for (const fn of first.docListeners.click) fn(clickEvent);
    assert.equal(prevented, true);
    const snapshot = Object.fromEntries(first.stored.entries());
    assert.ok(snapshot['cuadseneca-observaciones-pending-nav-v1']);

    const clean = setup({ initialStorage: snapshot, combCheckSum: () => true });
    assert.equal(clean.context.nextClicks, 1);
    assert.equal(clean.stored.get('cuadseneca-observaciones-pending-nav-v1'), undefined);

    const dirty = setup({ initialStorage: snapshot, combCheckSum: () => false });
    assert.equal(dirty.context.nextClicks, 0);
    assert.equal(dirty.alerts.length, 1);
    assert.equal(dirty.stored.get('cuadseneca-observaciones-pending-nav-v1'), undefined);
});

test('delete confirmation arms the trash icon with a red X cancel and confirms on second call', () => {
    let originalCalls = 0;
    const first = setup({ borrarFilaTablaOriginal: () => { originalCalls += 1; } });
    const btn = createElement('button');
    btn.setAttribute('onclick', 'borrarFilaTabla(1,\'TD_OBS\')');
    const iconoOriginal = createElement('span');
    iconoOriginal.textContent = 'trash';
    btn.append(iconoOriginal);
    first.document.body.append(btn);

    first.context.borrarFilaTabla(1, 'TD_OBS');
    assert.equal(originalCalls, 0);
    assert.equal(btn.dataset.cuadsenecaArmado, '1');
    assert.equal(btn.children[0].textContent, '✓');
    const cancelar = first.document.querySelectorAll('[data-role="cancelar-borrado"]')[0];
    assert.ok(cancelar);
    cancelar.click();
    assert.equal(originalCalls, 0);
    assert.equal(btn.dataset.cuadsenecaArmado, undefined);
    assert.equal(btn.children[0], iconoOriginal);
    assert.equal(first.document.querySelectorAll('[data-role="cancelar-borrado"]').length, 0);

    first.context.borrarFilaTabla(1, 'TD_OBS');
    first.context.borrarFilaTabla(1, 'TD_OBS');
    assert.equal(originalCalls, 1);
    assert.equal(btn.dataset.cuadsenecaArmado, undefined);
    assert.equal(btn.children[0], iconoOriginal);

    first.context.borrarFilaTabla(1, 'TD_OBS');
    assert.equal(btn.dataset.cuadsenecaArmado, '1');
    for (const fn of first.docListeners.click) fn({ target: first.texto });
    assert.equal(btn.dataset.cuadsenecaArmado, undefined);
    assert.equal(btn.children[0], iconoOriginal);
    assert.equal(originalCalls, 1);
});

test('save button shows a pending changes badge only when the form is dirty', () => {
    const first = setup();
    const badge = () => first.guardar.querySelectorAll('[data-role="pending-changes"]')[0] || null;
    assert.equal(badge(), null);

    first.texto.value = 'abc';
    for (const fn of first.docListeners.input) fn({ target: first.texto });
    assert.ok(badge());

    first.texto.value = '';
    for (const fn of first.docListeners.input) fn({ target: first.texto });
    assert.equal(badge(), null);
});

test('pending changes badge is never added to a sticky pin button without a save icon', () => {
    const first = setup({ withPin: true });
    first.texto.value = 'abc';
    for (const fn of first.docListeners.input) fn({ target: first.texto });
    assert.equal(first.pin.querySelectorAll('[data-role="pending-changes"]').length, 0);
    assert.ok(first.guardar.querySelector('[data-role="pending-changes"]'));
});

test('embedded comment data matches data/comentarios_evaluacion.json', () => {
    const block = source.split('// <cuadseneca:comentarios-evaluacion>')[1]
        .split('// </cuadseneca:comentarios-evaluacion>')[0];
    const match = block.match(/const COMENTARIOS_EVALUACION = (\[[\s\S]*\]);/);
    assert.ok(match, 'embedded comment data block not found');
    assert.deepEqual(JSON.parse(match[1]), commentData);
});

test('planilla userscript performs no network requests', () => {
    assert.ok(!/\bfetch\s*\(/.test(source));
    assert.ok(!/XMLHttpRequest/.test(source));
    assert.ok(!/@require|@connect/.test(source));
});

test('individual view pastes a predefined comment into the text box', () => {
    const first = setup();
    const picker = first.document.querySelector('[data-role="comment-picker"]');
    assert.ok(picker);
    const select = picker.querySelector('select');
    assert.equal(select.querySelectorAll('optgroup').length, commentData.length);
    const totalOptions = commentData.reduce((n, c) => n + c.opciones.length, 0);
    assert.equal(select.querySelectorAll('option').length, totalOptions + 1);
    const primera = commentData[0].opciones[0];
    select.value = String(primera.id);
    select.dispatchEvent({ type: 'change' });
    assert.equal(first.texto.value, primera.texto);
    assert.equal(select.value, '');
    const counter = first.document.querySelector('[data-role="char-counter"]');
    assert.equal(counter.textContent, `${2000 - primera.texto.length} caracteres restantes`);
});

test('custom comments from extension options replace and restore the picker list', () => {
    const first = setup();
    const picker = () => first.document.querySelector('[data-role="comment-picker"]');
    const optionCount = () => picker().querySelectorAll('option').length;
    const totalOptions = commentData.reduce((n, c) => n + c.opciones.length, 0);
    const sendMessage = data => {
        for (const fn of first.windowListeners.message) fn({ source: first.windowRef, data });
    };
    assert.equal(optionCount(), totalOptions + 1);

    sendMessage({ source: 'cuadseneca-comentarios', datos: null });
    assert.equal(optionCount(), totalOptions + 1);

    const personalizado = [{ categoria: 'Mi categoría', opciones: [{ id: 99, etiqueta: 'Personalizado', texto: 'Texto personalizado' }] }];
    sendMessage({ source: 'cuadseneca-comentarios', datos: personalizado });
    assert.equal(optionCount(), 2);
    assert.equal(picker().querySelector('optgroup').label, 'Mi categoría');
    const select = picker().querySelector('select');
    select.value = '99';
    select.dispatchEvent({ type: 'change' });
    assert.equal(first.texto.value, 'Texto personalizado');

    sendMessage({ source: 'cuadseneca-comentarios', datos: [{ malas: true }] });
    assert.equal(optionCount(), 2);

    sendMessage({ source: 'cuadseneca-comentarios', datos: null });
    assert.equal(optionCount(), totalOptions + 1);
});

test('extension and standalone planilla userscripts are identical', () => {
    assert.equal(source, fs.readFileSync(standalonePath, 'utf8'));
});
