// ==UserScript==
// @name         Seneca grade spreadsheet
// @namespace    https://seneca.juntadeandalucia.es/
// @version      1.7.0
// @description  Edit all criteria for all students using Seneca's existing save flow.
// @match        https://seneca.juntadeandalucia.es/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
    "use strict";

    const panelId = "seneca-grade-spreadsheet";
    const loadTimeoutMs = 30000;
    const state = {
        busy: false,
        clearing: false,
        clearFailures: 0,
        loaded: false,
        criteria: [],
        originalStudentId: "",
        students: []
    };
    let autosaveQueue = Promise.resolve();
    let autosavesPending = 0;
    let activeTab = "individual";
    const style = document.createElement("style");
    style.textContent = `
        .senecaSpreadsheetTabs {
            display: flex;
            align-items: center;
            gap: 0.25rem;
            padding: 0.45rem 1rem 0 1rem;
            background: #f3f6f8;
            border-bottom: 1px solid #d5e0e7;
        }

        .senecaSpreadsheetTab {
            position: relative;
            padding: 0.45rem 0.95rem;
            border: 1px solid transparent;
            border-bottom: none;
            border-radius: 0.35rem 0.35rem 0 0;
            background: transparent;
            color: #465c69;
            font: 600 13px/1.3 inherit;
            cursor: pointer;
            margin-bottom: -1px;
            transition: background-color 0.15s ease, color 0.15s ease;
        }

        .senecaSpreadsheetTab:hover {
            background: #e6eef3;
            color: #175c78;
        }

        .senecaSpreadsheetTab[aria-selected="true"] {
            background: #fff;
            color: #175c78;
            border-color: #d5e0e7;
            border-bottom-color: #fff;
        }

        .senecaSpreadsheetModalWide {
            max-width: 96vw !important;
            width: 96vw;
            margin: 0.75rem auto !important;
        }

        .senecaSpreadsheetHiddenBody {
            display: none !important;
        }

        #${panelId} {
            display: none;
            flex: 1 1 auto;
            flex-direction: column;
            min-height: 520px;
            height: calc(100vh - 7.5rem);
            overflow: hidden;
            box-sizing: border-box;
            padding: 0.7rem 1rem 0.85rem 1rem;
            background: #fff;
            color: #1d2d37;
            font: 13.5px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        }

        #${panelId}.senecaSpreadsheetVisible {
            display: flex;
        }

        #${panelId} * {
            box-sizing: border-box;
        }

        #${panelId} .senecaSpreadsheetActions {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.5rem;
            padding: 0.65rem 0.75rem;
            margin-bottom: 0.6rem;
            background: #f6f9fb;
            border: 1px solid #d9e3ea;
            border-radius: 0.35rem;
        }

        #${panelId} button {
            min-height: 2rem;
            padding: 0.35rem 0.75rem;
            border: 1px solid #b6c6d1;
            border-radius: 0.3rem;
            background: #fff;
            color: #1f333e;
            font: 600 12.5px/1.2 inherit;
            cursor: pointer;
            transition: background-color 0.15s ease, border-color 0.15s ease;
        }

        #${panelId} button[data-action="load"] {
            background: #175c78;
            border-color: #175c78;
            color: #fff;
        }

        #${panelId} button[data-action="load"]:hover:not(:disabled) {
            background: #124960;
        }

        #${panelId} button[data-action="clear"] {
            color: #a6261b;
            border-color: #e4b9b5;
            background: #fff9f8;
        }

        #${panelId} button:hover:not(:disabled) {
            background: #eef4f8;
            border-color: #8ba3b3;
        }

        #${panelId} button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }

        #${panelId} select,
        #${panelId} input[type="text"],
        #${panelId} input[type="number"] {
            min-height: 1.9rem;
            padding: 0.2rem 0.45rem;
            border: 1px solid #b9c8d2;
            border-radius: 0.25rem;
            background: #fff;
            color: #172b36;
            font: inherit;
        }

        #${panelId} input:focus {
            outline: 2px solid #175c78;
            outline-offset: 1px;
            border-color: #175c78;
        }

        #${panelId} .senecaSpreadsheetHint {
            margin: 0 0 0.55rem 0;
            padding: 0.45rem 0.7rem;
            background: #eef6fa;
            border-left: 3px solid #175c78;
            border-radius: 0.25rem;
            color: #2b4452;
            font-size: 12px;
        }

        #${panelId} .senecaSpreadsheetStatus {
            min-height: 1.4rem;
            margin: 0 0 0.55rem 0;
            font-size: 12.5px;
            font-weight: 600;
            color: #175c78;
        }

        #${panelId} .senecaSpreadsheetTableWrap {
            flex: 1 1 auto;
            min-height: 0;
            overflow: auto;
            border: 1px solid #d5e0e7;
            border-radius: 0.35rem;
        }

        #${panelId} table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
        }

        #${panelId} th,
        #${panelId} td {
            padding: 0.45rem 0.6rem;
            border-bottom: 1px solid #e7eef2;
            border-right: 1px solid #f0f4f7;
            text-align: left;
        }

        #${panelId} tbody tr:hover td {
            background: #f2f8fb;
        }

        #${panelId} th {
            position: sticky;
            top: 0;
            z-index: 2;
            background: #f3f7f9;
            color: #1d3542;
            font-weight: 700;
            font-size: 12.5px;
            border-bottom: 2px solid #cfdce4;
        }

        #${panelId} th:first-child,
        #${panelId} td:first-child {
            position: sticky;
            left: 0;
            z-index: 1;
            background: #fff;
            min-width: 13rem;
            font-weight: 600;
        }

        #${panelId} th:first-child {
            z-index: 3;
            background: #f3f7f9;
        }

        #${panelId} tbody tr:hover td:first-child {
            background: #f2f8fb;
        }

        #${panelId} td:last-child {
            width: 10rem;
        }

        #${panelId} .senecaSpreadsheetCriterion {
            min-width: 6.25rem;
            text-align: center;
        }

        #${panelId} .senecaSpreadsheetGrade {
            width: 5rem;
            text-align: center;
        }

        #${panelId} .senecaSpreadsheetGrade.senecaSpreadsheetInvalid {
            border-color: #dc3545;
            outline: 1px solid #dc3545;
            background: #fff5f5;
        }

        #${panelId} .senecaSpreadsheetCriterionMaximum {
            width: 4.5rem;
            text-align: center;
        }

        #${panelId} .senecaSpreadsheetCriterionMaximumLabel {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.25rem;
            margin-top: 0.3rem;
            font-size: 11.5px;
            font-weight: normal;
            color: #4f6573;
        }

        #${panelId} .senecaSpreadsheetCriterionMaximum:invalid {
            border-color: #dc3545;
            outline: 1px solid #dc3545;
        }

        #${panelId} .senecaSpreadsheetValidation {
            display: inline-flex;
            align-items: center;
            gap: 0.4rem;
            margin-left: auto;
            font-size: 12.5px;
            color: #2c4350;
            cursor: pointer;
        }

        #${panelId} .senecaSpreadsheetRowStatus {
            color: #536b79;
            font-size: 12px;
            white-space: nowrap;
        }
    `;
    document.head.append(style);

    const panel = document.createElement("section");
    panel.id = panelId;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-label", "Planilla de calificaciones");
    panel.innerHTML = `
        <div class="senecaSpreadsheetActions">
            <button type="button" data-action="load">Cargar alumnado</button>
            <button type="button" data-action="copy" title="Copiar la nota del primer criterio solo a las celdas vacías" disabled>Copiar 1.ª nota a vacías</button>
            <button type="button" data-action="clear" title="Borrar todas las notas de la planilla y guardarlo en Séneca" disabled>Borrar todas las notas</button>
            <label class="senecaSpreadsheetValidation">
                <input type="checkbox" data-role="allow-below-one">
                Permitir valores &lt; 1
            </label>
        </div>
        <p class="senecaSpreadsheetHint">La carga recorre el alumnado y guarda las notas actuales sin cambios mediante Séneca. Indica el máximo de cada criterio en su encabezado (vacío = sobre 10). Al salir de una casilla válida se autoguarda.</p>
        <p class="senecaSpreadsheetStatus" data-role="status" aria-live="polite">Pulsa «Cargar alumnado» para ver todos los criterios en columnas.</p>
        <div class="senecaSpreadsheetTableWrap" data-role="table"></div>
    `;

    const status = panel.querySelector('[data-role="status"]');
    const tableContainer = panel.querySelector('[data-role="table"]');
    const loadButton = panel.querySelector('[data-action="load"]');
    const copyButton = panel.querySelector('[data-action="copy"]');
    const clearButton = panel.querySelector('[data-action="clear"]');
    const allowBelowOneCheckbox = panel.querySelector('[data-role="allow-below-one"]');

    function formatSpanishScore(value) {
        if (value === "") {
            return "";
        }
        const number = Number(value);
        if (!Number.isFinite(number)) {
            return "";
        }
        return String(number).replace(".", ",");
    }

    function getModal() {
        return Array.from(document.querySelectorAll(".modal"))
            .find((modal) => modal.querySelector(".select-buscador"));
    }

    function getCriteria(modal) {
        return Array.from(modal.querySelectorAll("td.contenedorRubricas"))
            .map((cell, index) => {
                const input = cell.querySelector("input.notaCriterioModal");
                const label = cell.querySelector("label");
                if (!input || !label || !input.id) {
                    return null;
                }
                const fullLabel = label.textContent.trim();
                const codeMatch = fullLabel.match(/(?:^|[^\d])(\d+(?:\.\d+)+)(?=\s*\.?)/);
                return {
                    id: input.id,
                    label: fullLabel,
                    shortLabel: codeMatch ? codeMatch[1] : `Criterio ${index + 1}`,
                    maximumScore: ""
                };
            })
            .filter((criterion) => criterion !== null);
    }

    function setBusy(busy) {
        state.busy = busy;
        const controlsDisabled = busy || state.clearing;
        loadButton.disabled = controlsDisabled || autosavesPending > 0;
        copyButton.disabled = controlsDisabled || !state.loaded || state.criteria.length < 2;
        clearButton.disabled = controlsDisabled || !state.loaded || autosavesPending > 0;
        panel.querySelectorAll(".senecaSpreadsheetCriterionMaximum").forEach((input) => {
            input.disabled = controlsDisabled;
        });
        allowBelowOneCheckbox.disabled = controlsDisabled;
        panel.querySelectorAll(".senecaSpreadsheetGrade").forEach((input) => {
            input.disabled = controlsDisabled;
        });
    }

    function parseGrade(text, allowBelowOne = allowBelowOneCheckbox.checked) {
        const normalized = text.trim().replace(",", ".");
        if (normalized === "") {
            return { valid: true, value: "" };
        }
        if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
            return { valid: false, value: "" };
        }

        const value = Number(normalized);
        return {
            valid: Number.isFinite(value)
                && value <= 10
                && value >= (allowBelowOne ? 0 : 1),
            value: String(value)
        };
    }

    function validationMessage() {
        return allowBelowOneCheckbox.checked
            ? "Introduce una nota entre 0 y 10; usa coma o punto decimal."
            : "Introduce una nota entre 1 y 10; para admitir valores inferiores a 1, marca la casilla de la clase.";
    }

    function getMaximumScore(criterionId) {
        const criterion = state.criteria.find((entry) => entry.id === criterionId);
        const text = (criterion?.maximumScore ?? "").trim().replace(",", ".");
        if (text === "") {
            return { valid: true, value: null };
        }
        const value = Number(text);
        const valid = /^\d+(?:\.\d+)?$/.test(text) && Number.isFinite(value) && value > 0;
        return { valid, value };
    }

    function validateMaximumScore(criterionId) {
        const maximum = getMaximumScore(criterionId);
        const input = panel.querySelector(
            `.senecaSpreadsheetCriterionMaximum[data-criterion-id="${CSS.escape(criterionId)}"]`
        );
        if (input) {
            input.setCustomValidity(maximum.valid ? "" : "Introduce una puntuación máxima mayor que 0.");
            input.setAttribute("aria-invalid", String(!maximum.valid));
        }
        return maximum;
    }

    function validateGradeInput(input, report = false) {
        const criterionId = input.dataset.criterionId;
        const maximum = getMaximumScore(criterionId);
        let parsed;
        let message = validationMessage();
        if (input.dataset.rawScore === "true" && maximum.valid && maximum.value !== null) {
            const text = input.value.trim().replace(",", ".");
            const score = Number(text);
            const valid = text === "" || (/^\d+(?:\.\d+)?$/.test(text)
                && Number.isFinite(score) && score <= maximum.value);
            const normalized = Math.round((score / maximum.value * 10 + Number.EPSILON) * 100) / 100;
            parsed = {
                valid,
                value: text === "" ? "" : String(Math.max(allowBelowOneCheckbox.checked ? 0 : 1, normalized))
            };
            message = `Introduce una puntuación entre 0 y ${formatSpanishScore(maximum.value)}.`;
        } else if (input.dataset.rawScore === "true" && !maximum.valid) {
            parsed = { valid: false, value: "" };
            message = "Corrige primero la puntuación máxima.";
        } else {
            parsed = parseGrade(input.value);
        }
        input.setCustomValidity(parsed.valid ? "" : message);
        input.classList.toggle("senecaSpreadsheetInvalid", !parsed.valid);
        input.setAttribute("aria-invalid", String(!parsed.valid));
        if (!parsed.valid && report) {
            input.reportValidity();
        }
        return parsed;
    }

    function updateStudentGrade(student, criterionId, input, row) {
        const parsed = validateGradeInput(input);
        student.editedGrades[criterionId] = parsed.valid ? parsed.value : null;
        const hasInvalidGrade = Array.from(row.querySelectorAll(".senecaSpreadsheetGrade"))
            .some((gradeInput) => !validateGradeInput(gradeInput).valid);
        const hasPendingChange = state.criteria.some((entry) =>
            student.editedGrades[entry.id] !== null
            && student.editedGrades[entry.id] !== undefined
            && student.editedGrades[entry.id] !== student.grades[entry.id]
        );
        row.querySelector(".senecaSpreadsheetRowStatus").textContent =
            hasInvalidGrade ? "Nota no válida" : (hasPendingChange ? "Pendiente" : "");
    }

    function renderTable() {
        const table = document.createElement("table");
        const header = document.createElement("thead");
        const headerRow = document.createElement("tr");
        const studentHeading = document.createElement("th");
        studentHeading.textContent = "Alumnado";
        headerRow.append(studentHeading);
        state.criteria.forEach((criterion) => {
            const heading = document.createElement("th");
            heading.className = "senecaSpreadsheetCriterion";
            heading.title = criterion.label;
            const criterionLabel = document.createElement("div");
            criterionLabel.textContent = criterion.shortLabel;
            const maximumLabel = document.createElement("label");
            maximumLabel.className = "senecaSpreadsheetCriterionMaximumLabel";
            maximumLabel.append("Máx. ");
            const maximumInput = document.createElement("input");
            maximumInput.className = "senecaSpreadsheetCriterionMaximum";
            maximumInput.type = "text";
            maximumInput.inputMode = "decimal";
            maximumInput.placeholder = "10";
            maximumInput.value = criterion.maximumScore;
            maximumInput.dataset.criterionId = criterion.id;
            maximumInput.setAttribute("aria-label", `Puntuación máxima de ${criterion.shortLabel}`);
            maximumInput.title = `Deja vacío para introducir notas sobre 10. Criterio: ${criterion.label}`;
            maximumInput.addEventListener("input", () => {
                criterion.maximumScore = maximumInput.value;
                const maximum = validateMaximumScore(criterion.id);
                if (!maximum.valid) {
                    status.textContent = `La puntuación máxima de ${criterion.shortLabel} debe ser mayor que 0 o quedar vacía.`;
                } else {
                    status.textContent = `Puntuación máxima actualizada para ${criterion.shortLabel}.`;
                }
                state.students.forEach((student) => {
                    const row = getStudentRow(student);
                    const gradeInput = row?.querySelector(
                        `.senecaSpreadsheetGrade[data-criterion-id="${CSS.escape(criterion.id)}"]`
                    );
                    if (row && gradeInput?.dataset.rawScore === "true") {
                        updateStudentGrade(student, criterion.id, gradeInput, row);
                    }
                });
            });
            maximumLabel.append(maximumInput);
            heading.append(criterionLabel, maximumLabel);
            headerRow.append(heading);
        });
        const statusHeading = document.createElement("th");
        statusHeading.textContent = "Estado";
        headerRow.append(statusHeading);
        header.append(headerRow);

        const body = document.createElement("tbody");
        state.students.forEach((student, index) => {
            const row = document.createElement("tr");
            const nameCell = document.createElement("td");
            nameCell.textContent = student.name;
            row.append(nameCell);

            state.criteria.forEach((criterion) => {
                const gradeCell = document.createElement("td");
                gradeCell.className = "senecaSpreadsheetCriterion";
                const gradeInput = document.createElement("input");
                gradeInput.className = "senecaSpreadsheetGrade";
                gradeInput.type = "text";
                gradeInput.inputMode = "decimal";
                gradeInput.autocomplete = "off";
                gradeInput.setAttribute("aria-label", `Nota de ${student.name}, ${criterion.shortLabel}`);
                gradeInput.title = criterion.label;
                gradeInput.value = formatSpanishScore(student.grades[criterion.id]);
                gradeInput.dataset.studentIndex = String(index);
                gradeInput.dataset.criterionId = criterion.id;
                gradeInput.addEventListener("input", () => {
                    gradeInput.dataset.rawScore = "true";
                    updateStudentGrade(student, criterion.id, gradeInput, row);
                });
                gradeInput.addEventListener("blur", () => {
                    if (gradeInput.dataset.rawScore === "true") {
                        const parsed = validateGradeInput(gradeInput);
                        if (parsed.valid) {
                            if (getMaximumScore(criterion.id).value !== null) {
                                gradeInput.value = formatSpanishScore(parsed.value);
                            }
                            delete gradeInput.dataset.rawScore;
                        }
                    }
                    enqueueAutosave(student, row);
                });
                gradeCell.append(gradeInput);
                row.append(gradeCell);
            });

            const rowStatus = document.createElement("td");
            rowStatus.className = "senecaSpreadsheetRowStatus";
            row.append(rowStatus);
            body.append(row);
        });

        table.append(header, body);
        tableContainer.replaceChildren(table);
        setBusy(state.busy);
    }

    function copyFirstCriterionToRest() {
        const firstCriterion = state.criteria[0];
        if (!firstCriterion || state.criteria.length < 2) {
            status.textContent = "Se necesitan al menos dos criterios para copiar notas.";
            return;
        }

        const rows = Array.from(panel.querySelectorAll("tbody tr"));
        const copies = [];
        for (const row of rows) {
            const inputs = Array.from(row.querySelectorAll(".senecaSpreadsheetGrade"));
            const sourceInput = inputs.find((input) => input.dataset.criterionId === firstCriterion.id);
            if (!sourceInput || sourceInput.value.trim() === "") {
                continue;
            }

            const parsed = validateGradeInput(sourceInput);
            if (!parsed.valid) {
                sourceInput.focus();
                status.textContent = "No se copiaron las notas: corrige primero la nota no válida de la primera columna.";
                return;
            }

            inputs.forEach((input) => {
                if (input.dataset.criterionId !== firstCriterion.id && input.value.trim() === "") {
                    copies.push({ input, value: parsed.value });
                }
            });
        }

        if (copies.length === 0) {
            status.textContent = "No hay notas válidas que copiar o no quedan celdas vacías.";
            return;
        }

        copies.forEach(({ input, value }) => {
            input.value = formatSpanishScore(value);
            delete input.dataset.rawScore;
            const student = state.students[Number(input.dataset.studentIndex)];
            updateStudentGrade(student, input.dataset.criterionId, input, input.closest("tr"));
        });

        const copiedRows = new Set(copies.map(({ input }) => input.closest("tr")));
        copiedRows.forEach((row) => {
            const studentIndex = Number(row?.querySelector(".senecaSpreadsheetGrade")?.dataset.studentIndex);
            const student = state.students[studentIndex];
            if (student && row) {
                enqueueAutosave(student, row);
            }
        });
        status.textContent = `Copiadas las notas a las celdas vacías de ${copiedRows.size} estudiantes; guardando automáticamente.`;
    }

    function clearAllGrades() {
        if (state.busy || state.clearing || !state.loaded || autosavesPending > 0) {
            return;
        }

        const confirmed = window.confirm(
            `¿Borrar las notas de ${state.students.length} estudiantes y ${state.criteria.length} criterios? `
            + "Se eliminarán también en Séneca mediante el autoguardado y no se pueden recuperar desde la planilla."
        );
        if (!confirmed) {
            return;
        }

        state.clearing = true;
        state.clearFailures = 0;
        setBusy(state.busy);
        const rows = Array.from(panel.querySelectorAll("tbody tr"));
        rows.forEach((row, index) => {
            const student = state.students[index];
            row.querySelectorAll(".senecaSpreadsheetGrade").forEach((input) => {
                input.value = "";
                delete input.dataset.rawScore;
                updateStudentGrade(student, input.dataset.criterionId, input, row);
            });
            enqueueAutosave(student, row);
        });

        if (autosavesPending === 0) {
            state.clearing = false;
            setBusy(state.busy);
            status.textContent = "No había notas que borrar.";
        } else {
            status.textContent = "Borrando todas las notas en la planilla y guardándolas en Séneca…";
        }
    }

    function getHiddenValue(modal, id) {
        const input = modal.querySelector(`#${id}`);
        return input instanceof HTMLInputElement ? input.value : "";
    }

    function getCurrentStudentId(modal) {
        return getHiddenValue(modal, "X_NOTACTEVA");
    }

    function getStudentList(modal) {
        const selector = modal.querySelector("select.select-buscador");
        if (!(selector instanceof HTMLSelectElement)) {
            throw new Error("No se encontró la lista de alumnado de Seneca.");
        }

        const students = Array.from(selector.options)
            .filter((option) => option.value !== "")
            .map((option) => ({ id: option.value, name: option.textContent.trim() }));
        if (students.length === 0) {
            throw new Error("La lista de alumnado está vacía.");
        }
        return students;
    }

    function getGradeInput(modal, criterionId) {
        const input = modal.querySelector(`#${CSS.escape(criterionId)}`);
        if (!(input instanceof HTMLInputElement) || (input.type !== "number" && input.type !== "text")) {
            throw new Error("No se encontró una casilla de nota del criterio.");
        }
        return input;
    }

    function callSenecaLoad(targetStudentId, modal) {
        if (typeof window.alumnoSiguiente !== "function") {
            throw new Error("No se encontró la función de navegación y guardado de Seneca.");
        }

        const argumentIds = [
            "L_DIARIA",
            "F_ENTREGA",
            "L_FP",
            "L_LOMLOE",
            "X_GRUALUPROMAT",
            "X_CONVCENTRO",
            "X_ACTEVA"
        ];
        const values = argumentIds.map((id) => getHiddenValue(modal, id));
        if (values.some((value) => value === "")) {
            throw new Error("Faltan datos requeridos en la ventana de Seneca.");
        }

        window.alumnoSiguiente(
            "ACTUAL",
            values[0],
            values[1],
            values[2],
            values[3],
            values[4],
            values[5],
            values[6],
            targetStudentId
        );
    }

    function waitForStudent(targetStudentId, criteria, previousStudentId, previousInputs) {
        return new Promise((resolve, reject) => {
            let timeoutId;
            let intervalId;

            const finish = (error, result) => {
                observer.disconnect();
                window.clearTimeout(timeoutId);
                window.clearInterval(intervalId);
                if (error) {
                    reject(error);
                } else {
                    resolve(result);
                }
            };

            const check = () => {
                const modal = getModal();
                if (!modal || getCurrentStudentId(modal) !== targetStudentId) {
                    return;
                }

                const gradeInputs = criteria.map((criterion) =>
                    modal.querySelector(`#${CSS.escape(criterion.id)}`)
                );
                if (gradeInputs.some((input) => !(input instanceof HTMLInputElement))) {
                    return;
                }

                if (targetStudentId !== previousStudentId
                    || gradeInputs.some((input, index) => input !== previousInputs[index])) {
                    finish(null, modal);
                    return;
                }

            };

            const observer = new MutationObserver(check);
            observer.observe(document.documentElement, { childList: true, subtree: true });
            intervalId = window.setInterval(check, 100);
            timeoutId = window.setTimeout(() => {
                finish(new Error(`Seneca no cargó al estudiante seleccionado en ${loadTimeoutMs / 1000} segundos.`));
            }, loadTimeoutMs);
            check();
        });
    }

    async function loadStudent(studentId) {
        const modal = getModal();
        if (!modal) {
            throw new Error("La ventana de calificación de Seneca ya no está disponible.");
        }

        const previousStudentId = getCurrentStudentId(modal);
        const previousInputs = state.criteria.map((criterion) =>
            modal.querySelector(`#${CSS.escape(criterion.id)}`)
        );
        callSenecaLoad(studentId, modal);
        return waitForStudent(studentId, state.criteria, previousStudentId, previousInputs);
    }

    async function loadAllStudents() {
        const modal = getModal();
        if (!modal) {
            throw new Error("Abre la ventana de calificación de Seneca antes de cargar la planilla.");
        }

        const previousMaximums = new Map(
            state.criteria.map((criterion) => [criterion.id, criterion.maximumScore])
        );
        state.criteria = getCriteria(modal).map((criterion) => ({
            ...criterion,
            maximumScore: previousMaximums.get(criterion.id) ?? ""
        }));
        if (state.criteria.length === 0) {
            throw new Error("No se encontraron criterios en la ventana actual.");
        }

        state.originalStudentId = getCurrentStudentId(modal);
        state.students = getStudentList(modal).map((student) => ({
            ...student,
            grades: {},
            editedGrades: Object.create(null),
            status: ""
        }));
        state.loaded = false;
        if (!state.originalStudentId) {
            throw new Error("No se pudo identificar al estudiante actual.");
        }
        if (!state.students.some((student) => student.id === state.originalStudentId)) {
            throw new Error("El estudiante actual no aparece en la lista desplegable.");
        }

        setBusy(true);
        tableContainer.replaceChildren();

        try {
            for (let index = 0; index < state.students.length; index += 1) {
                const student = state.students[index];
                status.textContent = `Cargando ${index + 1} de ${state.students.length}: ${student.name}`;

                let studentModal = getModal();
                if (!studentModal || getCurrentStudentId(studentModal) !== student.id) {
                    studentModal = await loadStudent(student.id);
                }

                const loadedCriteria = getCriteria(studentModal);
                if (loadedCriteria.length !== state.criteria.length
                    || state.criteria.some((criterion, criterionIndex) =>
                        loadedCriteria[criterionIndex]?.id !== criterion.id)) {
                    throw new Error(`La lista de criterios cambió al cargar a ${student.name}.`);
                }
                state.criteria.forEach((criterion) => {
                    const gradeInput = getGradeInput(studentModal, criterion.id);
                    const parsedGrade = parseGrade(gradeInput.value);
                    if (!parsedGrade.valid) {
                        throw new Error(
                            `La nota de ${criterion.shortLabel} para ${student.name} queda fuera del rango permitido. `
                            + (allowBelowOneCheckbox.checked
                                ? "El rango actual es de 0 a 10."
                                : "El rango actual es de 1 a 10; marca la casilla si esta clase permite notas inferiores a 1.")
                        );
                    }
                    student.grades[criterion.id] = parsedGrade.value;
                });
                student.status = "Cargada";
            }

            const currentModal = getModal();
            if (currentModal && getCurrentStudentId(currentModal) !== state.originalStudentId) {
                status.textContent = "Volviendo al estudiante inicial...";
                await loadStudent(state.originalStudentId);
            }

            renderTable();
            state.loaded = true;
            status.textContent = `Cargadas ${state.students.length} estudiantes y ${state.criteria.length} criterios.`;
        } catch (error) {
            status.textContent = `Carga detenida: ${error.message} Comprueba en Seneca qué estudiante está abierto antes de continuar.`;
            throw error;
        } finally {
            setBusy(false);
        }
    }

    function getPendingGrades(student) {
        const pendingGrades = Object.create(null);
        state.criteria.forEach((criterion) => {
            const grade = student.editedGrades[criterion.id];
            if (grade !== null && grade !== undefined && grade !== student.grades[criterion.id]) {
                pendingGrades[criterion.id] = grade;
            }
        });
        return pendingGrades;
    }

    function getStudentRow(student) {
        const studentIndex = state.students.indexOf(student);
        return studentIndex < 0
            ? null
            : panel.querySelectorAll("tbody tr")[studentIndex] || null;
    }

    function setStudentRowStatus(student, message) {
        const row = getStudentRow(student);
        const rowStatus = row?.querySelector(".senecaSpreadsheetRowStatus");
        if (rowStatus) {
            rowStatus.textContent = message;
        }
    }

    function validateStudentRow(student, row, report = false) {
        let firstInvalid = null;
        row.querySelectorAll(".senecaSpreadsheetGrade").forEach((input) => {
            const parsed = validateGradeInput(input);
            student.editedGrades[input.dataset.criterionId] = parsed.valid
                && parsed.value !== student.grades[input.dataset.criterionId]
                ? parsed.value
                : null;
            if (!parsed.valid && !firstInvalid) {
                firstInvalid = input;
            }
        });

        if (firstInvalid && report) {
            firstInvalid.focus();
            firstInvalid.reportValidity();
        }
        return firstInvalid === null;
    }

    function markSnapshotSaved(student, snapshot) {
        state.criteria.forEach((criterion) => {
            if (!Object.hasOwn(snapshot, criterion.id)) {
                return;
            }

            const savedGrade = snapshot[criterion.id];
            student.grades[criterion.id] = savedGrade;
            const currentInput = getStudentRow(student)?.querySelector(
                `.senecaSpreadsheetGrade[data-criterion-id="${CSS.escape(criterion.id)}"]`
            );
            const currentGrade = currentInput ? validateGradeInput(currentInput).value : undefined;
            if (currentGrade === savedGrade) {
                student.editedGrades[criterion.id] = null;
            }
        });

        const pendingGrades = getPendingGrades(student);
        setStudentRowStatus(student, Object.keys(pendingGrades).length > 0 ? "Pendiente" : "Guardada");
    }

    function applyStudentGrades(student, snapshot) {
        const modal = getModal();
        if (!modal || getCurrentStudentId(modal) !== student.id) {
            throw new Error(`No está abierto el estudiante ${student.name}.`);
        }

        state.criteria.forEach((criterion) => {
            const editedGrade = snapshot[criterion.id];
            if (editedGrade === undefined) {
                return;
            }

            const gradeInput = getGradeInput(modal, criterion.id);
            gradeInput.value = editedGrade;
            gradeInput.dispatchEvent(new Event("input", { bubbles: true }));
            gradeInput.dispatchEvent(new Event("change", { bubbles: true }));
        });
    }

    async function saveStudentSnapshot(student, snapshot) {
        if (Object.keys(snapshot).length === 0) {
            return;
        }

        let modal = getModal();
        if (!modal) {
            throw new Error("La ventana de calificación de Séneca ya no está disponible.");
        }
        if (getCurrentStudentId(modal) !== student.id) {
            modal = await loadStudent(student.id);
        }

        applyStudentGrades(student, snapshot);
        await loadStudent(student.id);
        markSnapshotSaved(student, snapshot);
    }

    function enqueueAutosave(student, row) {
        if (state.busy || !state.loaded || !validateStudentRow(student, row)) {
            if (state.loaded && !state.busy) {
                setStudentRowStatus(student, "Autoguardado bloqueado: corrige las notas no válidas.");
                status.textContent = `No se guardó a ${student.name}: corrige las notas marcadas en rojo.`;
            }
            return;
        }

        const snapshot = getPendingGrades(student);
        if (Object.keys(snapshot).length === 0) {
            return;
        }

        autosavesPending += 1;
        setBusy(state.busy);
        setStudentRowStatus(student, "Autoguardado pendiente…");
        autosaveQueue = autosaveQueue.then(async () => {
            try {
                if (Object.values(snapshot).some((grade) => !parseGrade(grade).valid)) {
                    setStudentRowStatus(student, "No válida: revisa el límite de la clase.");
                    status.textContent = `No se autoguardó a ${student.name}: la nota dejó de ser válida con el límite actual.`;
                    return;
                }

                setStudentRowStatus(student, "Autoguardando…");
                status.textContent = `Autoguardando cambios de ${student.name}…`;
                await saveStudentSnapshot(student, snapshot);
                status.textContent = `Cambios de ${student.name} guardados automáticamente.`;
            } catch (error) {
                if (state.clearing) {
                    state.clearFailures += 1;
                }
                setStudentRowStatus(student, "Error al autoguardar");
                status.textContent = `No se pudieron autoguardar los cambios de ${student.name}: ${error.message} Revisa las notas en Séneca y vuelve a entrar y salir de una casilla de esa fila para reintentarlo.`;
                console.error("[Seneca grade spreadsheet] Autosave failed", error);
            } finally {
                autosavesPending -= 1;
                if (state.clearing && autosavesPending === 0) {
                    const failedStudents = state.clearFailures;
                    state.clearing = false;
                    state.clearFailures = 0;
                    status.textContent = failedStudents === 0
                        ? "Todas las notas se han borrado y guardado en Séneca."
                        : `Borrado parcial: no se pudieron guardar las notas de ${failedStudents} estudiantes. Revisa sus estados antes de continuar.`;
                }
                setBusy(state.busy);
            }
        });
    }

    allowBelowOneCheckbox.addEventListener("change", () => {
        if (!state.loaded) {
            status.textContent = allowBelowOneCheckbox.checked
                ? "Se permiten notas desde 0 hasta 10 en esta clase."
                : "Se permiten notas desde 1 hasta 10 en esta clase.";
            return;
        }

        state.students.forEach((student) => {
            const row = getStudentRow(student);
            if (!row) {
                return;
            }

            const isValid = validateStudentRow(student, row);
            const pending = getPendingGrades(student);
            setStudentRowStatus(
                student,
                !isValid
                    ? "Nota no válida"
                    : Object.keys(pending).length > 0 ? "Pendiente" : ""
            );
            if (isValid && Object.keys(pending).length > 0) {
                enqueueAutosave(student, row);
            }
        });
        status.textContent = allowBelowOneCheckbox.checked
            ? "Validación actualizada: se permiten notas desde 0 hasta 10."
            : "Validación actualizada: se permiten notas desde 1 hasta 10.";
    });

    panel.addEventListener("click", (event) => {
        const button = event.target instanceof Element
            ? event.target.closest("button[data-action]")
            : null;
        if (!button) {
            return;
        }

        if (button.dataset.action === "close") {
            panel.classList.remove("senecaSpreadsheetVisible");
        } else if (button.dataset.action === "load") {
            loadAllStudents().catch((error) => {
                if (!status.textContent.includes(error.message)) {
                    status.textContent = error.message;
                }
                console.error("[Seneca grade spreadsheet]", error);
            });
        } else if (button.dataset.action === "copy") {
            copyFirstCriterionToRest();
        } else if (button.dataset.action === "clear") {
            clearAllGrades();
        }
    });

    function applyTabState(modal) {
        if (!modal) return;
        const dialog = modal.querySelector(".modal-dialog");
        const body = modal.querySelector(".modal-body");
        const tabBar = modal.querySelector(".senecaSpreadsheetTabs");
        const isSpreadsheet = activeTab === "spreadsheet";
        if (tabBar) {
            tabBar.querySelectorAll(".senecaSpreadsheetTab").forEach((btn) => {
                btn.setAttribute("aria-selected", String(btn.dataset.tab === activeTab));
            });
        }
        if (dialog) {
            dialog.classList.toggle("senecaSpreadsheetModalWide", isSpreadsheet);
        }
        if (body) {
            body.classList.toggle("senecaSpreadsheetHiddenBody", isSpreadsheet);
        }
        panel.classList.toggle("senecaSpreadsheetVisible", isSpreadsheet);
    }

    function addOpenButton() {
        const modal = getModal();
        if (!modal) {
            activeTab = "individual";
            panel.classList.remove("senecaSpreadsheetVisible");
            return;
        }

        const content = modal.querySelector(".modal-content");
        const header = content?.querySelector(".modal-header");
        const body = content?.querySelector(".modal-body");
        if (!content || !header || !body) {
            return;
        }

        let tabBar = content.querySelector(".senecaSpreadsheetTabs");
        if (!tabBar) {
            tabBar = document.createElement("div");
            tabBar.className = "senecaSpreadsheetTabs";
            tabBar.setAttribute("role", "tablist");
            tabBar.innerHTML = `
                <button type="button" class="senecaSpreadsheetTab" role="tab" data-tab="individual" aria-selected="true">Vista individual</button>
                <button type="button" class="senecaSpreadsheetTab" role="tab" data-tab="spreadsheet" aria-selected="false">Planilla completa</button>
            `;
            tabBar.addEventListener("click", (event) => {
                const tabBtn = event.target instanceof Element ? event.target.closest(".senecaSpreadsheetTab") : null;
                if (!tabBtn) return;
                activeTab = tabBtn.dataset.tab === "spreadsheet" ? "spreadsheet" : "individual";
                applyTabState(modal);
            });
            header.insertAdjacentElement("afterend", tabBar);
        }

        if (panel.parentElement !== content) {
            body.insertAdjacentElement("afterend", panel);
        }

        applyTabState(modal);
    }

    addOpenButton();
    const observer = new MutationObserver(addOpenButton);
    observer.observe(document.documentElement, { childList: true, subtree: true });
})();
