// ==UserScript==
// @name         Séneca - Selección de evaluación
// @namespace    cuadseneca-seleccion-evaluacion
// @version      1.3.2
// @description  Prepara la convocatoria y refresca los datos al seleccionar una unidad.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const ids = ['C_ANNO', 'X_OFERTAMATRIC', 'X_UNIDAD', 'TIPO_CONV', 'X_TIPOEVALUACION', 'X_CONVCENTROOMC_COMBO'];
    const fields = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
    const refresh = document.getElementById('Refrescar');
    if (ids.some(id => !fields[id]) || !refresh) return;

    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.style.cssText = 'margin:.5rem 0;color:#315d50';
    refresh.insertAdjacentElement('afterend', status);

    let generation = 0;
    let internalChange = false;
    let updateButtons = () => {};
    let setConvocationLoading = () => {};
    const timeoutMs = 15000;

    function normalize(text) {
        return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
    }

    function desiredEvaluation(date) {
        const month = date.getMonth();
        return month >= 8 ? '1ª evaluación' : month <= 3 ? '2ª evaluación' : 'ordinaria';
    }

    function findOption(select, label) {
        const target = normalize(label);
        return Array.from(select.options).find(option =>
            !option.disabled && normalize(option.textContent.replace(/\s*\(\s*bloqueada\s*\)\s*$/i, '')) === target
        );
    }

    function selected(select) {
        return !select.disabled && select.value !== '' && select.value !== '-1';
    }

    function setOption(select, option) {
        if (select.value === option.value) return;
        internalChange = true;
        try {
            select.value = option.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        } finally {
            internalChange = false;
            updateButtons();
        }
    }

    function waitFor(check, current, message) {
        return new Promise((resolve, reject) => {
            const start = Date.now();
            function poll() {
                if (current !== generation) {
                    resolve(false);
                } else if (check()) {
                    resolve(true);
                } else if (Date.now() - start >= timeoutMs) {
                    reject(new Error(message));
                } else {
                    setTimeout(poll, 100);
                }
            }
            poll();
        });
    }

    function waitForUpdatedOptions(select, ready, current, startChange) {
        return new Promise((resolve, reject) => {
            let changed = false;
            let settleTimer;
            let timeout;
            const observer = new MutationObserver(() => {
                changed = true;
                clearTimeout(settleTimer);
                settleTimer = setTimeout(finishIfReady, 250);
            });
            function cleanup() {
                observer.disconnect();
                clearTimeout(settleTimer);
                clearTimeout(timeout);
            }
            function finishIfReady() {
                if (current !== generation) {
                    cleanup();
                    resolve(false);
                } else if (changed && ready()) {
                    cleanup();
                    resolve(true);
                }
            }
            observer.observe(select, { childList: true, subtree: true, characterData: true });
            timeout = setTimeout(() => {
                cleanup();
                if (current !== generation) resolve(false);
                else reject(new Error('No se cargaron las convocatorias. Vuelve a seleccionar el tipo de convocatoria.'));
            }, timeoutMs);
            try {
                startChange();
            } catch (error) {
                cleanup();
                reject(error);
            }
        });
    }

    async function prepare(current) {
        const { C_ANNO: year, X_OFERTAMATRIC: course, X_UNIDAD: unit,
            TIPO_CONV: type, X_TIPOEVALUACION: evaluationType, X_CONVCENTROOMC_COMBO: evaluation } = fields;
        if (!selected(year) || !selected(course) || !selected(unit)) return;
        const wanted = desiredEvaluation(new Date());
        try {
            if (!await waitFor(() => findOption(evaluationType, 'Evaluación de un conjunto de materias'),
                current, 'No se cargó el tipo de evaluación. Vuelve a seleccionar la unidad.')) return;
            const official = findOption(type, 'Convocatorias oficiales');
            if (!official) throw new Error('No están disponibles las convocatorias oficiales.');

            if (type.value !== official.value) {
                if (!await waitForUpdatedOptions(evaluation, () => findOption(evaluation, wanted),
                    current, () => setOption(type, official))) return;
            } else if (!await waitFor(() => findOption(evaluation, wanted), current,
                'No está disponible la convocatoria correspondiente a la fecha. Selecciona otra convocatoria.')) return;

            const together = findOption(evaluationType, 'Evaluación de un conjunto de materias');
            if (!together || current !== generation) return;
            setOption(evaluationType, together);
            const option = findOption(evaluation, wanted);
            if (!option) throw new Error('La convocatoria dejó de estar disponible. Selecciona otra convocatoria.');
            setOption(evaluation, option);

            refreshIfReady(current);
        } catch (error) {
            if (current !== generation) return;
            status.textContent = `No se completó la selección automática: ${error.message}`;
            console.error('[Cuaderno Séneca] Selección automática de evaluación:', error);
        }
    }

    function refreshIfReady(current) {
        if (current !== generation || !selected(fields.X_UNIDAD)) return;
        const period = document.getElementById('N_PERIODO');
        if (ids.some(id => !selected(fields[id]))
            || (period && !period.disabled && period.required && !selected(period))
            || refresh.disabled) {
            status.textContent = 'Faltan datos obligatorios. Complétalos para actualizar la evaluación.';
            return;
        }
        status.textContent = '';
        refresh.click();
    }

    async function changeConvocationType(current, startChange, previousEvaluation) {
        const evaluation = fields.X_CONVCENTROOMC_COMBO;
        setConvocationLoading(true);
        try {
            if (!await waitForUpdatedOptions(evaluation,
                () => Array.from(evaluation.options).some(option => option.value && option.value !== '-1' && !option.disabled),
                current, startChange)) return;
            const previous = Array.from(evaluation.options).find(option =>
                option.value === previousEvaluation && option.value !== '-1' && !option.disabled);
            const active = selected(evaluation) && Array.from(evaluation.options).find(option =>
                option.value === evaluation.value && !option.disabled);
            const option = previous || active || findOption(evaluation, desiredEvaluation(new Date()));
            if (option) setOption(evaluation, option);
            setConvocationLoading(false);
            refreshIfReady(current);
        } catch (error) {
            if (current !== generation) return;
            status.textContent = `No se pudo actualizar la convocatoria: ${error.message}`;
            console.error('[Cuaderno Séneca] Selección automática de evaluación:', error);
        } finally {
            setConvocationLoading(false);
        }
    }

    function onChange(event) {
        if (internalChange) return;
        const id = event.target.id;
        if (!ids.includes(id) && id !== 'N_PERIODO') return;
        generation += 1;
        status.textContent = '';
        updateButtons();
        if (id === 'X_UNIDAD') prepare(generation);
        else if (id === 'TIPO_CONV' && selected(fields.TIPO_CONV)) {
            changeConvocationType(generation, () => {}, fields.X_CONVCENTROOMC_COMBO.value);
        } else if (['X_TIPOEVALUACION', 'X_CONVCENTROOMC_COMBO', 'N_PERIODO'].includes(id)) {
            refreshIfReady(generation);
        }
    }

    if (window.jQuery) {
        window.jQuery(document).on('change.cuadsenecaSeleccionEvaluacion', [...ids, 'N_PERIODO'].map(id => `#${id}`).join(','), onChange);
    } else {
        document.addEventListener('change', onChange);
    }
    refresh.addEventListener('click', event => {
        if (event.isTrusted) {
            generation += 1;
            status.textContent = '';
        }
    });

    function initVisualControls() {
        const selection = fields.C_ANNO.closest('.seccionForm-SNC');
        const heading = selection?.querySelector('h6');
        const yearCell = fields.C_ANNO.closest('.celda-SNC');
        const courseCell = fields.X_OFERTAMATRIC.closest('.celda-SNC');
        const unitCell = fields.X_UNIDAD.closest('.celda-SNC');
        if (!heading || !yearCell || !courseCell || !unitCell) {
            status.textContent = 'No se pudo adaptar la selección de evaluación; se mantienen los controles originales.';
            console.error('[Cuaderno Séneca] No se encontró la estructura necesaria para adaptar la selección de evaluación.');
            return;
        }

        const style = document.createElement('style');
        style.textContent = `
            .cuadseneca-eval-header { display:flex; flex-direction:row; justify-content:flex-start !important; align-items:center; flex-wrap:wrap; gap:.75rem; }
            .cuadseneca-eval-header .celda_C_ANNO { order:-1; margin:0 !important; }
            .cuadseneca-eval-header .form-group { display:flex; align-items:center; gap:.4rem; margin:0; }
            .cuadseneca-eval-header label { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; }
            .cuadseneca-eval-header select { width:auto; min-width:8rem; }
            .cuadseneca-eval-layout { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1.5rem; align-items:start; padding:.75rem; }
            .cuadseneca-eval-column { min-width:0; }
            .cuadseneca-eval-column h3 { font-size:1rem; margin:0 0 .75rem; }
            .cuadseneca-eval-column .celda-SNC { margin:0 0 .75rem !important; }
            .cuadseneca-eval-column .celda-SNC[hidden] { display:none !important; }
            .cuadseneca-eval-unit-label { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; }
            .cuadseneca-eval-filter { margin:.75rem 0; }
            .cuadseneca-eval-filter summary { cursor:pointer; background:#2e556d; color:#fff; font-size:.9rem; padding:5px 15px 5px 8px; }
            .cuadseneca-eval-filter-body { padding:.75rem; }
            .cuadseneca-eval-aligned { align-items:flex-start !important; }
            #Refrescar.cuadseneca-eval-refresh-hidden { display:none !important; }
            @media (max-width:767px) { .cuadseneca-eval-layout { grid-template-columns:1fr; } }
            .cuadseneca-eval-hidden { position:absolute !important; width:1px !important; height:1px !important; clip-path:inset(50%); overflow:hidden; }
            .cuadseneca-eval-options { display:flex; flex-wrap:wrap; gap:.35rem; margin:.35rem 0; }
            .cuadseneca-eval-options button { border:1px solid #799a91; border-radius:.3rem; padding:.35rem .65rem; background:#fff; color:#204c40; cursor:pointer; font:inherit; }
            .cuadseneca-eval-options button[aria-pressed="true"] { background:#17654d; border-color:#17654d; color:#fff; }
            .cuadseneca-eval-options button:disabled { opacity:.5; cursor:not-allowed; }
            .cuadseneca-eval-options button:focus-visible { outline:2px solid #b46a16; outline-offset:2px; }
            .cuadseneca-eval-course { margin:.5rem 0; }
            .cuadseneca-eval-course strong { display:block; font-size:.9em; }
        `;
        document.head.append(style);
        refresh.classList.add('cuadseneca-eval-refresh-hidden');
        heading.classList.add('cuadseneca-eval-header');
        heading.prepend(yearCell);
        for (const event of ['click', 'mousedown', 'keydown']) {
            yearCell.addEventListener(event, e => e.stopPropagation());
        }

        const layout = document.createElement('div');
        layout.className = 'cuadseneca-eval-layout';
        const unitColumn = document.createElement('div');
        const evaluationColumn = document.createElement('div');
        unitColumn.className = evaluationColumn.className = 'cuadseneca-eval-column';
        const unitTitle = document.createElement('h3');
        const evaluationTitle = document.createElement('h3');
        unitTitle.textContent = 'Unidad';
        evaluationTitle.textContent = 'Convocatoria';
        unitColumn.append(unitTitle, courseCell, unitCell);
        unitCell.querySelector('label')?.classList.add('cuadseneca-eval-unit-label');
        evaluationColumn.append(evaluationTitle);
        for (const id of ['N_PERIODO', 'TIPO_CONV', 'X_TIPOEVALUACION', 'X_CONVCENTROOMC_COMBO']) {
            const cell = document.getElementById(id)?.closest('.celda-SNC');
            if (cell) evaluationColumn.append(cell);
        }
        layout.append(unitColumn, evaluationColumn);
        const body = selection.querySelector('.cuerpoSeccionForm-SNC') || selection;
        if (body === selection) heading.insertAdjacentElement('afterend', layout);
        else body.prepend(layout);

        const subjectRadio = document.querySelector('input[name="ACCION_MATERIA"]');
        const subjectCell = subjectRadio?.closest('.celda-SNC');
        const subjectGroup = subjectRadio?.closest('.radio-group');
        const extraCell = document.getElementById('FUN_EXT')?.closest('.celda-SNC');
        const subjectButtons = [];
        let loading = false;
        if (subjectCell && subjectGroup) {
            const filter = document.createElement('details');
            filter.className = 'cuadseneca-eval-filter';
            filter.open = true;
            const title = document.createElement('summary');
            title.className = 'tituloContenedor-SNC tituloSeccionForm-SNC';
            title.textContent = 'Materias a mostrar';
            const content = document.createElement('div');
            content.className = 'cuerpoSeccionForm-SNC cuadseneca-eval-filter-body';
            const buttons = document.createElement('div');
            buttons.className = 'cuadseneca-eval-options';
            buttons.setAttribute('role', 'group');
            buttons.setAttribute('aria-label', 'Materias a mostrar');
            function addSubjectButton(input, container) {
                const label = input.parentElement.querySelector('label');
                if (!label) return;
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = label.textContent.trim();
                button.addEventListener('click', () => input.click());
                input.addEventListener('change', () => {
                    updateSubjectButtons();
                    generation += 1;
                    refreshIfReady(generation);
                });
                new MutationObserver(updateSubjectButtons).observe(input, { attributes: true, attributeFilter: ['disabled', 'checked'] });
                subjectButtons.push({ input, button });
                input.tabIndex = -1;
                container.append(button);
            }
            for (const input of subjectGroup.querySelectorAll('input[type="radio"]')) {
                addSubjectButton(input, buttons);
            }
            subjectGroup.classList.add('cuadseneca-eval-hidden');
            subjectGroup.setAttribute('aria-hidden', 'true');
            subjectCell.querySelector('.form-group > label')?.classList.add('cuadseneca-eval-hidden');
            subjectCell.querySelector('.form-group').append(buttons);
            content.append(subjectCell);
            if (extraCell) {
                const input = extraCell.querySelector('input[type="checkbox"]');
                const original = input?.parentElement;
                if (input && original) {
                    const extraButtons = document.createElement('div');
                    extraButtons.className = 'cuadseneca-eval-options';
                    addSubjectButton(input, extraButtons);
                    original.classList.add('cuadseneca-eval-hidden');
                    original.setAttribute('aria-hidden', 'true');
                    extraCell.querySelector('.form-group').append(extraButtons);
                }
                content.append(extraCell);
            }
            filter.append(title, content);
            selection.insertAdjacentElement('afterend', filter);
            updateSubjectButtons();
        }

        function updateSubjectButtons() {
            for (const { input, button } of subjectButtons) {
                button.disabled = loading || input.disabled;
                button.setAttribute('aria-pressed', String(input.checked));
            }
        }

        const students = document.querySelector('select[name="X_MATRICULA_CAN"]')?.closest('.seccionForm-SNC');
        const subjects = document.querySelector('select[name="X_MATERIAOMG_CAN"]')?.closest('.seccionForm-SNC');
        const listsRow = students?.closest('.celda-SNC')?.parentElement;
        if (listsRow && subjects?.closest('.celda-SNC')?.parentElement === listsRow) {
            listsRow.classList.add('cuadseneca-eval-aligned');
        }

        const groups = document.createElement('div');
        groups.setAttribute('role', 'group');
        groups.setAttribute('aria-label', 'Unidades disponibles');
        unitCell.querySelector('.form-group').append(groups);
        const buttonSelects = ['TIPO_CONV', 'X_TIPOEVALUACION', 'X_CONVCENTROOMC_COMBO', 'N_PERIODO']
            .map(id => document.getElementById(id)).filter(Boolean);
        const wrappers = buttonSelects.map(select => {
            const wrapper = document.createElement('div');
            wrapper.className = 'cuadseneca-eval-options';
            wrapper.setAttribute('role', 'group');
            const label = select.closest('.form-group')?.querySelector('label');
            wrapper.setAttribute('aria-label', label?.textContent.trim().replace(/\s+/g, ' ') || select.id);
            select.insertAdjacentElement('afterend', wrapper);
            hideSelect(select);
            return { select, wrapper };
        });
        let courses = [];
        let ready = false;
        let yearTimer;
        let coursesTimer;
        let refreshInitiallyDisabled = refresh.disabled;

        function setLoading(value) {
            if (value && !loading) refreshInitiallyDisabled = refresh.disabled;
            if (!value && !loading) return;
            loading = value;
            refresh.disabled = value || refreshInitiallyDisabled;
            fields.C_ANNO.disabled = value;
        }

        function hideSelect(select) {
            select.classList.add('cuadseneca-eval-hidden');
            select.setAttribute('tabindex', '-1');
            select.setAttribute('aria-hidden', 'true');
        }

        function showSelect(select) {
            select.classList.remove('cuadseneca-eval-hidden');
            select.removeAttribute('tabindex');
            select.removeAttribute('aria-hidden');
        }

        function renderButtons() {
            for (const { select, wrapper } of wrappers) {
                wrapper.replaceChildren();
                for (const option of select.options) {
                    if (!option.value || option.value === '-1' || !option.textContent.trim()) continue;
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.textContent = option.textContent.trim();
                    button.disabled = loading || select.disabled || option.disabled;
                    button.setAttribute('aria-pressed', String(select.value === option.value));
                    button.addEventListener('click', () => {
                        if (select.value === option.value) return;
                        const current = ++generation;
                        status.textContent = '';
                        if (select === fields.TIPO_CONV) {
                            changeConvocationType(current, () => setOption(select, option), fields.X_CONVCENTROOMC_COMBO.value);
                        } else {
                            setOption(select, option);
                            refreshIfReady(current);
                        }
                    });
                    wrapper.append(button);
                }
                if (!wrapper.childElementCount && select === fields.X_TIPOEVALUACION) {
                    wrapper.textContent = 'Selecciona una unidad para ver los tipos de evaluación.';
                }
            }
            updateSubjectButtons();
            if (!ready) return;
            groups.replaceChildren();
            for (const course of courses) {
                const group = document.createElement('div');
                group.className = 'cuadseneca-eval-course';
                const title = document.createElement('strong');
                title.textContent = course.label;
                const buttons = document.createElement('div');
                buttons.className = 'cuadseneca-eval-options';
                for (const unit of course.units) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.textContent = unit.label;
                    button.disabled = loading || unit.disabled;
                    button.setAttribute('aria-pressed', String(
                        fields.X_OFERTAMATRIC.value === course.value && fields.X_UNIDAD.value === unit.value
                    ));
                    button.addEventListener('click', () => selectUnit(course, unit));
                    buttons.append(button);
                }
                group.append(title, buttons);
                groups.append(group);
            }
        }
        updateButtons = renderButtons;
        setConvocationLoading = value => {
            setLoading(value);
            renderButtons();
        };

        function loadCourse(value) {
            return new Promise((resolve, reject) => {
                const option = Array.from(fields.X_OFERTAMATRIC.options).find(item => item.value === value && !item.disabled);
                if (!option) {
                    reject(new Error('El curso ya no está disponible.'));
                    return;
                }
                const original = window.afterChangeOMC;
                let timer;
                function cleanup() {
                    clearTimeout(timer);
                    if (window.afterChangeOMC === callback) window.afterChangeOMC = original;
                }
                function callback(...args) {
                    try {
                        const result = original.apply(this, args);
                        cleanup();
                        resolve();
                        return result;
                    } catch (error) {
                        cleanup();
                        reject(error);
                        throw error;
                    }
                }
                window.afterChangeOMC = callback;
                timer = setTimeout(() => {
                    cleanup();
                    reject(new Error('Séneca no terminó de cargar las unidades.'));
                }, timeoutMs);
                try {
                    if (fields.X_OFERTAMATRIC.value === value) window.onChangeOferta();
                    else setOption(fields.X_OFERTAMATRIC, option);
                } catch (error) {
                    cleanup();
                    reject(error);
                }
            });
        }

        function listsContainChoices() {
            return ['X_MATRICULA_CAN', 'X_MATRICULA_SEL', 'X_MATERIAOMG_CAN', 'X_MATERIAOMG_SEL']
                .some(name => document.querySelector(`select[name="${name}"]`)?.options.length);
        }

        function fallback(message) {
            ready = false;
            setLoading(false);
            courseCell.hidden = false;
            showSelect(fields.X_UNIDAD);
            groups.replaceChildren();
            status.textContent = message;
            renderButtons();
        }

        // Mantiene el desplegable oculto mientras Séneca rellena los cursos.
        function waitForCourses() {
            courseCell.hidden = true;
            hideSelect(fields.X_UNIDAD);
            status.textContent = 'Cargando unidades…';
            clearTimeout(coursesTimer);
            coursesTimer = setTimeout(() => fallback('No hay cursos disponibles para cargar unidades.'), timeoutMs);
        }

        async function loadUnits() {
            if (loading) return;
            clearTimeout(coursesTimer);
            if (listsContainChoices() || selected(fields.X_UNIDAD)
                || selected(fields.TIPO_CONV) || selected(fields.X_TIPOEVALUACION)
                || selected(fields.X_CONVCENTROOMC_COMBO)) {
                fallback('Para conservar la selección actual, abre de nuevo el formulario vacío para cargar todas las unidades.');
                return;
            }
            const available = Array.from(fields.X_OFERTAMATRIC.options)
                .filter(option => option.value && option.value !== '-1' && !option.disabled)
                .map(option => ({ value: option.value, label: option.textContent.trim(), units: [] }));
            if (!available.length) {
                waitForCourses();
                return;
            }
            const previousCourse = fields.X_OFERTAMATRIC.value;
            const order = [...available.filter(course => course.value !== previousCourse),
                ...available.filter(course => course.value === previousCourse)];
            setLoading(true);
            ready = false;
            courseCell.hidden = true;
            hideSelect(fields.X_UNIDAD);
            status.textContent = 'Cargando unidades…';
            renderButtons();
            try {
                for (const course of order) {
                    await loadCourse(course.value);
                    course.units = Array.from(fields.X_UNIDAD.options)
                        .filter(option => option.value && option.value !== '-1' && option.textContent.trim())
                        .map(option => ({ value: option.value, label: option.textContent.trim(), disabled: option.disabled }));
                }
                courses = available;
                ready = true;
                setLoading(false);
                status.textContent = courses.some(course => course.units.length)
                    ? '' : 'No hay unidades disponibles para estos cursos.';
                renderButtons();
            } catch (error) {
                console.error('[Cuaderno Séneca] Carga de unidades:', error);
                fallback(`No se pudieron cargar todas las unidades: ${error.message} Utiliza los controles originales.`);
            }
        }

        async function selectUnit(course, unit) {
            if (loading || unit.disabled) return;
            generation += 1;
            const current = generation;
            setLoading(true);
            status.textContent = '';
            renderButtons();
            try {
                if (fields.X_OFERTAMATRIC.value !== course.value) await loadCourse(course.value);
                const option = Array.from(fields.X_UNIDAD.options).find(item => item.value === unit.value && !item.disabled);
                if (!option) throw new Error('La unidad ya no está disponible en este curso.');
                setOption(fields.X_UNIDAD, option);
                setLoading(false);
                renderButtons();
                await prepare(current);
            } catch (error) {
                console.error('[Cuaderno Séneca] Selección de unidad:', error);
                fallback(`No se pudo seleccionar la unidad: ${error.message} Utiliza los controles originales.`);
            }
        }

        for (const { select } of wrappers) {
            new MutationObserver(renderButtons).observe(select, {
                childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected']
            });
        }
        new MutationObserver(() => {
            if (ready) return;
            clearTimeout(yearTimer);
            yearTimer = setTimeout(loadUnits, 300);
        }).observe(fields.X_OFERTAMATRIC, { childList: true, subtree: true });
        fields.C_ANNO.addEventListener('change', () => {
            ready = false;
            groups.replaceChildren();
            waitForCourses();
        });
        renderButtons();
        loadUnits();
    }

    const visualStart = Date.now();
    function waitForVisualControls() {
        if (typeof window.afterChangeOMC === 'function' && typeof window.onChangeOferta === 'function') {
            initVisualControls();
        } else if (Date.now() - visualStart >= timeoutMs) {
            status.textContent = 'No se pudieron cargar los controles de Séneca; se mantienen los controles originales.';
            console.error('[Cuaderno Séneca] No se cargaron las funciones necesarias para adaptar la selección de evaluación.');
        } else {
            setTimeout(waitForVisualControls, 100);
        }
    }
    waitForVisualControls();
}());
