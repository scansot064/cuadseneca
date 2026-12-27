'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = path.join(__dirname, '..');
const STORAGE_KEY = 'cuadseneca-comentarios-evaluacion';

test('storage helper posts saved comments and reacts to changes', async () => {
    const source = fs.readFileSync(path.join(root, 'scripts', 'cuadseneca-comentarios-storage.js'), 'utf8');
    const posted = [];
    const listeners = {};
    const storage = { [STORAGE_KEY]: [{ categoria: 'X', opciones: [] }] };
    const chrome = {
        storage: {
            local: { async get(key) { return { [key]: storage[key] }; } },
            onChanged: { addListener(fn) { listeners.changed = fn; } }
        }
    };
    const window = {
        location: { origin: 'https://seneca.juntadeandalucia.es' },
        postMessage: (msg, origin) => posted.push({ msg, origin })
    };
    vm.runInNewContext(source, { chrome, window });
    await new Promise(setImmediate);
    assert.equal(posted.length, 1);
    assert.equal(posted[0].msg.source, 'cuadseneca-comentarios');
    assert.deepEqual(posted[0].msg.datos, storage[STORAGE_KEY]);
    assert.equal(posted[0].origin, 'https://seneca.juntadeandalucia.es');

    storage[STORAGE_KEY] = null;
    listeners.changed({ [STORAGE_KEY]: { newValue: null } }, 'local');
    await new Promise(setImmediate);
    assert.equal(posted.length, 2);
    assert.equal(posted[1].msg.datos, null);
});

test('options page validates, saves and restores the comment list', async () => {
    const source = fs.readFileSync(path.join(root, 'info.js'), 'utf8');
    const defaults = [{ categoria: 'Def', opciones: [{ id: 1, etiqueta: 'Et', texto: 'Tx' }] }];
    const elements = {};
    const element = id => elements[id] ||= {
        id,
        value: '',
        textContent: '',
        disabled: false,
        listeners: {},
        classList: { toggle() {} },
        addEventListener(type, fn) { this.listeners[type] = fn; }
    };
    const storage = {};
    const chrome = {
        runtime: { getURL: file => 'chrome-extension://test/' + file },
        storage: { local: {
            async get(key) { return { [key]: storage[key] }; },
            async set(values) { Object.assign(storage, values); },
            async remove(key) { delete storage[key]; }
        } }
    };
    const fetch = async () => ({ ok: true, json: async () => defaults });
    const document = { querySelector: selector => element(selector.slice(1)) };
    vm.runInNewContext(source, { chrome, document, fetch, console });
    await new Promise(setImmediate);

    const textarea = element('comentarios-json');
    assert.deepEqual(JSON.parse(textarea.value), defaults);

    textarea.value = '{roto';
    await element('comentarios-guardar').listeners.click();
    assert.equal(storage[STORAGE_KEY], undefined);

    textarea.value = JSON.stringify([{ categoria: 'X', opciones: [{ etiqueta: '', texto: 'vacío' }] }]);
    await element('comentarios-guardar').listeners.click();
    assert.equal(storage[STORAGE_KEY], undefined);

    const personalizado = [{ categoria: 'Propia', opciones: [{ id: 7, etiqueta: 'Mi título', texto: 'Mi texto' }] }];
    textarea.value = JSON.stringify(personalizado);
    await element('comentarios-guardar').listeners.click();
    assert.deepEqual(JSON.parse(JSON.stringify(storage[STORAGE_KEY])), personalizado);

    await element('comentarios-restaurar').listeners.click();
    assert.equal(storage[STORAGE_KEY], undefined);
    assert.deepEqual(JSON.parse(textarea.value), defaults);
});
