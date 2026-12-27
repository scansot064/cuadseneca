'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const root = path.join(__dirname, '..');

test('registers default features and applies independent changes', async () => {
    const listeners = {};
    const storage = {};
    const registered = new Map();
    const icons = [];
    const event = name => ({ addListener: listener => { listeners[name] = listener; } });
    const chrome = {
        runtime: { id: 'test-extension', onInstalled: event('installed'), onStartup: event('startup'), onMessage: event('message') },
        storage: { local: {
            async get(key) { return { [key]: storage[key] }; },
            async set(values) { Object.assign(storage, values); }
        } },
        action: { async setIcon({ path: paths }) {
            for (const file of Object.values(paths)) assert.ok(fs.existsSync(path.join(root, file)));
            icons.push(paths);
        } },
        scripting: {
            async getRegisteredContentScripts() { return Array.from(registered.values()); },
            async unregisterContentScripts({ ids }) { ids.forEach(id => registered.delete(id)); },
            async registerContentScripts(scripts) {
                for (const script of scripts) {
                    assert.ok(fs.existsSync(path.join(root, script.js[0])));
                    if (script.id === 'observationCommentsStorage') assert.equal(script.world, undefined);
                    else assert.equal(script.world, 'MAIN');
                    assert.equal(script.persistAcrossSessions, true);
                    registered.set(script.id, script);
                }
            }
        }
    };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'background.js'), 'utf8'), { chrome, console });

    const change = (id, enabled) => new Promise(resolve => {
        assert.equal(listeners.message({ type: 'set-feature', id, enabled }, { id: chrome.runtime.id }, resolve), true);
    });

    listeners.installed();
    await new Promise(setImmediate);
    assert.equal(registered.size, 12);
    assert.equal(registered.has('inicio'), true);
    assert.equal(registered.has('observationCommentsStorage'), true);
    assert.equal(registered.get('spreadsheet').allFrames, true);
    assert.equal(registered.get('observationGrades').allFrames, false);
    assert.equal(registered.get('observationComments').allFrames, false);
    assert.equal(registered.get('evaluationSelection').allFrames, false);
    assert.equal(registered.get('documentSearch').allFrames, true);
    assert.equal(registered.get('navigation').allFrames, true);
    assert.equal(registered.get('menus').allFrames, false);
    assert.equal(icons.at(-1)[16], 'icons/icon-16-active.png');
    assert.equal((await change('spreadsheet', false)).ok, true);
    assert.equal(registered.has('spreadsheet'), false);
    listeners.startup();
    await new Promise(setImmediate);
    assert.equal(registered.has('spreadsheet'), false);
    assert.equal((await change('spreadsheet', true)).ok, true);
    assert.equal((await change('menus', false)).ok, true);
    assert.equal(registered.has('menus'), false);
    assert.equal(registered.has('spreadsheet'), true);
    assert.equal((await change('observationComments', false)).ok, true);
    assert.equal(registered.has('observationComments'), false);
    assert.equal(registered.has('observationCommentsStorage'), false);
    assert.equal((await change('observationComments', true)).ok, true);
    assert.equal(registered.has('observationCommentsStorage'), true);
    for (const id of ['inicio', 'navigation', 'spreadsheet', 'scale', 'warnings', 'messages', 'observationGrades', 'observationComments', 'evaluationSelection', 'documentSearch']) {
        assert.equal((await change(id, false)).ok, true);
    }
    assert.equal(registered.size, 0);
    assert.equal(icons.at(-1)[16], 'icons/icon-16.png');
    assert.equal((await change('warnings', true)).ok, true);
    assert.equal(icons.at(-1)[16], 'icons/icon-16-active.png');
    listeners.startup();
    await new Promise(setImmediate);
    assert.deepEqual(Array.from(registered.keys()), ['warnings']);
    assert.equal(icons.at(-1)[16], 'icons/icon-16-active.png');
    let response;
    assert.equal(listeners.message({ type: 'set-feature', id: 'unknown', enabled: true }, { id: chrome.runtime.id }, value => { response = value; }), false);
    assert.equal(response.ok, false);
});