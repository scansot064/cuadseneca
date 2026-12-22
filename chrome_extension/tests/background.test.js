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
    const event = name => ({ addListener: listener => { listeners[name] = listener; } });
    const chrome = {
        runtime: { id: 'test-extension', onInstalled: event('installed'), onStartup: event('startup'), onMessage: event('message') },
        storage: { local: {
            async get(key) { return { [key]: storage[key] }; },
            async set(values) { Object.assign(storage, values); }
        } },
        scripting: {
            async getRegisteredContentScripts() { return Array.from(registered.values()); },
            async unregisterContentScripts({ ids }) { ids.forEach(id => registered.delete(id)); },
            async registerContentScripts(scripts) {
                for (const script of scripts) {
                    assert.ok(fs.existsSync(path.join(root, script.js[0])));
                    assert.equal(script.world, 'MAIN');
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

    assert.equal((await change('menus', true)).ok, true);
    assert.equal(registered.size, 5);
    assert.equal(registered.has('spreadsheet'), false);
    assert.equal(registered.get('navigation').allFrames, true);
    assert.equal(registered.get('menus').allFrames, false);
    assert.equal((await change('spreadsheet', true)).ok, true);
    assert.equal(registered.size, 6);
    assert.equal(registered.get('spreadsheet').allFrames, true);
    assert.equal((await change('menus', false)).ok, true);
    assert.equal(registered.has('menus'), false);
    assert.equal(registered.has('spreadsheet'), true);
    let response;
    assert.equal(listeners.message({ type: 'set-feature', id: 'unknown', enabled: true }, { id: chrome.runtime.id }, value => { response = value; }), false);
    assert.equal(response.ok, false);
});