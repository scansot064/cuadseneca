'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const file = path.join(__dirname, '..', 'scripts', 'seneca-seleccion-evaluacion.user.js');
const source = fs.readFileSync(file, 'utf8');

function setup(month = 11, useJQuery = false) {
    const listeners = {};
    const observers = [];
    const status = { textContent: '', style: {}, setAttribute() {} };
    const option = (textContent, value, disabled = false) => ({ textContent, value, disabled });
    const blank = () => option('', '-1');
    const makeSelect = (id, value, options = []) => ({
        id, value, options, disabled: false,
        dispatchEvent(event) {
            event.target = this;
            this.onchange?.();
            listeners.change?.(event);
        }
    });
    const fields = {
        C_ANNO: makeSelect('C_ANNO', '2026'),
        X_OFERTAMATRIC: makeSelect('X_OFERTAMATRIC', 'course'),
        X_UNIDAD: makeSelect('X_UNIDAD', 'group'),
        TIPO_CONV: makeSelect('TIPO_CONV', 'other', [blank(), option('Convocatorias oficiales', 'official')]),
        X_TIPOEVALUACION: makeSelect('X_TIPOEVALUACION', '-1', [blank()]),
        X_CONVCENTROOMC_COMBO: makeSelect('X_CONVCENTROOMC_COMBO', '-1', [blank()]),
        N_PERIODO: { disabled: true, required: false }
    };
    const refresh = {
        disabled: false, clicks: 0,
        insertAdjacentElement() {},
        addEventListener(name, callback) { if (name === 'click') this.onClick = callback; },
        click() { this.clicks += 1; this.onClick?.({ isTrusted: false }); }
    };
    fields.Refrescar = refresh;
    fields.TIPO_CONV.onchange = () => {
        fields.X_CONVCENTROOMC_COMBO.options = [blank()];
        setTimeout(() => {
            fields.X_CONVCENTROOMC_COMBO.options = [
                blank(), option('1ª Evaluación (BLOQUEADA)', 'first'),
                option('2ª Evaluación', 'second'), option('Ordinaria', 'ordinary')
            ];
            for (const observer of observers) {
                if (observer.target === fields.X_CONVCENTROOMC_COMBO) observer.callback();
            }
        }, 20);
    };
    fields.X_UNIDAD.onchange = () => {
        fields.X_TIPOEVALUACION.options = [blank()];
        setTimeout(() => {
            fields.X_TIPOEVALUACION.options.push(option('Evaluación de un conjunto de materias', 'together'));
        }, 20);
    };
    class FakeDate extends Date {
        constructor(...args) {
            super(...(args.length ? args : [2026, month, 15]));
        }
    }
    class FakeObserver {
        constructor(callback) { this.callback = callback; observers.push(this); }
        observe(target) { this.target = target; }
        disconnect() { this.target = null; }
    }
    const document = {
        getElementById: id => fields[id] || null,
        createElement: () => status,
        addEventListener(name, callback) { listeners[name] = callback; }
    };
    const window = useJQuery ? { jQuery: () => ({ on: (event, selector, handler) => { listeners.change = handler; } }) } : {};
    const context = {
        document, window, MutationObserver: FakeObserver, Date: FakeDate, console,
        setTimeout, clearTimeout, Event: class { constructor(type) { this.type = type; } }
    };
    const testSource = source.replace('    waitForVisualControls();', '    globalThis.startVisualControls = waitForVisualControls;')
        .replace('            initVisualControls();', '            globalThis.visualInitializations = (globalThis.visualInitializations || 0) + 1;')
        .replace(
        '    if (window.jQuery) {',
        '    globalThis.api = { desiredEvaluation, findOption }; \n    if (window.jQuery) {'
    );
    vm.runInNewContext(testSource, context);
    const change = id => fields[id].dispatchEvent({ type: 'change', isTrusted: true });
    return { fields, status, api: context.api, change, option, context, window };
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test('initializes the visual controls when Séneca functions load late', async () => {
    const { context, window } = setup();
    context.startVisualControls();
    window.afterChangeOMC = () => {};
    await delay(120);
    assert.equal(context.visualInitializations, undefined);
    window.onChangeOferta = () => {};
    await delay(120);
    assert.equal(context.visualInitializations, 1);
});

test('chooses the expected period at every date boundary', () => {
    const { api } = setup();
    assert.equal(api.desiredEvaluation(new Date(2026, 8, 1)), '1ª evaluación');
    assert.equal(api.desiredEvaluation(new Date(2026, 11, 31)), '1ª evaluación');
    assert.equal(api.desiredEvaluation(new Date(2027, 0, 1)), '2ª evaluación');
    assert.equal(api.desiredEvaluation(new Date(2027, 3, 30)), '2ª evaluación');
    assert.equal(api.desiredEvaluation(new Date(2027, 4, 1)), 'ordinaria');
    assert.equal(api.desiredEvaluation(new Date(2027, 7, 31)), 'ordinaria');
});

test('waits for dependent options and refreshes once after unit selection', async () => {
    const { fields, change } = setup();
    change('X_UNIDAD');
    await delay(500);
    assert.equal(fields.TIPO_CONV.value, 'official');
    assert.equal(fields.X_TIPOEVALUACION.value, 'together');
    assert.equal(fields.X_CONVCENTROOMC_COMBO.value, 'first');
    assert.equal(fields.Refrescar.clicks, 1);
});

test('respects manual changes while asynchronous options load', async () => {
    const { fields, change } = setup();
    change('X_UNIDAD');
    await delay(130);
    change('X_TIPOEVALUACION');
    await delay(400);
    assert.equal(fields.Refrescar.clicks, 0);
});

test('handles jQuery change events and reports missing mandatory fields', async () => {
    const { fields, status, change, option } = setup(11, true);
    fields.TIPO_CONV.value = 'official';
    fields.X_CONVCENTROOMC_COMBO.options.push(option('1ª Evaluación (BLOQUEADA)', 'first'));
    fields.N_PERIODO = { disabled: false, required: true, value: '-1' };
    change('X_UNIDAD');
    await delay(250);
    assert.equal(fields.Refrescar.clicks, 0);
    assert.match(status.textContent, /Faltan datos obligatorios/);
});

test('does not select disabled options and treats BLOQUEADA as label text', () => {
    const { api, option } = setup();
    const blockedLabel = option('1ª Evaluación (BLOQUEADA)', 'first');
    assert.equal(api.findOption({ options: [blockedLabel] }, '1ª evaluación'), blockedLabel);
    blockedLabel.disabled = true;
    assert.equal(api.findOption({ options: [blockedLabel] }, '1ª evaluación'), undefined);
});

test('extension and standalone userscripts are identical', () => {
    assert.equal(source, fs.readFileSync(path.join(__dirname, '..', '..', 'seneca-seleccion-evaluacion.user.js'), 'utf8'));
});
