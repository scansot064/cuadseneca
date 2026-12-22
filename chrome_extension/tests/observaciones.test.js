'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const scriptPath = path.join(__dirname, '..', 'scripts', 'seneca-observaciones-calificaciones.user.js');
const source = fs.readFileSync(scriptPath, 'utf8');

function setup() {
    const stored = new Map();
    const fields = { 'Año académico': '2026-2027', Unidad: 'Grupo A', Convocatoria: 'Primera evaluación' };
    const document = {
        querySelectorAll(selector) {
            if (selector === '#table-leyenda tbody tr') {
                return [{ cells: [{ textContent: 'MAT' }, { textContent: 'Matemáticas' }] }];
            }
            assert.equal(selector, 'label');
            return Object.entries(fields).map(([label, value]) => ({
                textContent: `${label}:`,
                parentElement: { querySelector: () => ({ textContent: value }) }
            }));
        }
    };
    const sessionStorage = {
        getItem: key => stored.get(key) ?? null,
        setItem: (key, value) => stored.set(key, value)
    };
    const context = { document, sessionStorage, console, Node: { TEXT_NODE: 3 } };
    const testSource = source.replace(
        '    let scheduled = false;',
        '    globalThis.api = { captureGrades, findStudent, readCache, studentName }; return;\n    let scheduled = false;'
    );
    vm.runInNewContext(testSource, context);
    return { ...context, fields };
}

function gradeTable(rows) {
    const cell = (text, subject = false, visible = true) => ({
        textContent: text,
        classList: { contains: name => name === 'cabeceraTabla' && subject },
        getClientRects: () => visible ? [1] : []
    });
    const headers = [cell('Alumno/a'), cell('Media'), cell('Susp'),
        cell('MAT', true), cell('ING', true), cell('Oculta', true, false)];
    const body = rows.map(([first, last, math, english]) => ({
        cells: [
            { textContent: '', querySelector: () => ({
                querySelector: () => ({ textContent: first }),
                childNodes: [{ nodeType: 3, textContent: last }]
            }) },
            cell(''), cell(''), cell(math), cell(english), cell('10')
        ]
    }));
    return {
        classList: { contains: name => name === 'modoRevision' },
        tHead: { rows: [{ cells: headers }] },
        tBodies: [{ rows: body }]
    };
}

function select(...labels) {
    const options = labels.map(textContent => ({ textContent }));
    return { options, selectedOptions: options.slice(0, 1) };
}

test('captures visible grades and matches only a unique full name and profile', () => {
    const { api, fields } = setup();
    const table = gradeTable([['Ana', 'Pérez Soto', '8', '6'], ['Luis', 'Gil Sol', '7', '']]);
    api.captureGrades(table, 'perfil A');
    let cache = api.readCache();
    const match = api.findStudent(cache, 'perfil A', select('Pérez Soto, Ana-1234567', 'Gil Sol, Luis-7654321'));
    assert.equal(match.student.grades.length, 2);
    assert.equal(match.student.grades[0].subject, 'Matemáticas (MAT)');
    assert.equal(match.student.grades[1].subject, 'ING');
    assert.equal(match.student.grades[0].grade, '8');
    assert.equal(match.group.evaluation, 'Primera evaluación');
    assert.equal(api.findStudent(cache, 'perfil B', select('Pérez Soto, Ana-1234567')), null);
    assert.equal(api.findStudent(cache, 'perfil A', select('Pérez Soto, Ana-1234567', 'Pérez Soto, Ana-9999999')).ambiguous, true);

    fields.Convocatoria = 'Segunda evaluación';
    api.captureGrades(gradeTable([['Ana', 'Pérez Soto', '9', '7']]), 'perfil A');
    cache = api.readCache();
    assert.equal(cache.groups.length, 1);
    assert.equal(api.findStudent(cache, 'perfil A', select('Pérez Soto, Ana-1234567')).student.grades[0].grade, '9');

    fields.Unidad = 'Grupo B';
    api.captureGrades(gradeTable([['Ana', 'Pérez Soto', '5', '5']]), 'perfil A');
    cache = api.readCache();
    assert.equal(api.findStudent(cache, 'perfil A', select('Pérez Soto, Ana-1234567')).ambiguous, true);
});

test('does not capture editing mode or incompletely identified rows', () => {
    const { api } = setup();
    const table = gradeTable([['', 'Pérez Soto', '8', '6']]);
    api.captureGrades(table, 'perfil A');
    assert.equal(api.readCache(), null);
    table.classList.contains = () => false;
    api.captureGrades(table, 'perfil A');
    assert.equal(api.readCache(), null);
});

test('extension and standalone userscripts are identical', () => {
    assert.equal(source, fs.readFileSync(path.join(__dirname, '..', '..', 'seneca-observaciones-calificaciones.user.js'), 'utf8'));
});
