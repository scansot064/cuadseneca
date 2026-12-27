// ==UserScript==
// @name         Séneca - Planilla de observaciones
// @namespace    cuadseneca-observaciones-planilla
// @version      1.14.0
// @description  Planilla de observaciones por estudiante con comentario, publicar a tutores legales, compartir y evaluación; guarda en sesión, permite pegar y guardar con un clic y hace que los botones de alumno anterior/siguiente guarden el texto antes de navegar.
// @match        https://seneca.juntadeandalucia.es/seneca/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const storageKey = 'cuadseneca-observaciones-planilla-v1';
    const pendingNavKey = 'cuadseneca-observaciones-pending-nav-v1';
    const MAX_OBSERVATION_LENGTH = 2000;
    // <cuadseneca:comentarios-evaluacion>
    const COMENTARIOS_EVALUACION = [
        {
            "categoria": "Buenos resultados, actitud positiva y buen clima de aula",
            "opciones": [
                {
                    "id": 1,
                    "etiqueta": "Referente académico y humano",
                    "texto": "Es un placer contar con esta presencia en el aula. Destaca no solo por su excelente rendimiento, sino por una madurez y un respeto poco habituales en esta etapa. Es un ejemplo de constancia y saber estar que enriquece la dinámica de todo el grupo."
                },
                {
                    "id": 2,
                    "etiqueta": "Brillante por esfuerzo",
                    "texto": "Sus excelentes resultados son el reflejo directo de un método de trabajo sólido, buena organización y capacidad de sacrificio. Valoro muchísimo que no se conforme con el mínimo y que muestre siempre curiosidad por ir un paso más allá."
                },
                {
                    "id": 3,
                    "etiqueta": "El valor del compañerismo",
                    "texto": "Más allá de las buenas calificaciones, quiero destacar el papel tan positivo que juega en el grupo. Siempre tiene una palabra amable, ayuda a quien se queda atrás y aporta una energía serena que hace mucho más fácil el día a día en clase."
                },
                {
                    "id": 4,
                    "etiqueta": "Progreso y superación",
                    "texto": "Quiero felicitar por su evolución durante este trimestre. Ha sabido superar las dudas iniciales con una actitud muy receptiva ante los consejos y un trabajo constante en casa. Me alegra mucho ver cómo crece su confianza."
                },
                {
                    "id": 5,
                    "etiqueta": "Participación con criterio",
                    "texto": "Aporta un valor enorme a las sesiones. Escucha con atención, plantea preguntas inteligentes y defiende sus ideas con argumentos y respeto. Tener en clase a alumnado con esa inquietud intelectual es una auténtica suerte."
                }
            ]
        },
        {
            "categoria": "Resultados mejorables, falta de atención y dispersión",
            "opciones": [
                {
                    "id": 6,
                    "etiqueta": "Potencial sin constancia",
                    "texto": "Tiene capacidad sobrada para sacar adelante la materia con nota, pero su rendimiento actual se ve lastrado por una falta de constancia en el estudio diario. Si consigue crear una rutina de trabajo sin esperar al día antes del examen, el cambio será radical."
                },
                {
                    "id": 7,
                    "etiqueta": "Falta de foco en clase",
                    "texto": "Muestra muy buen fondo, pero en el aula se distrae con demasiada facilidad y le cuesta mantener el hilo de las explicaciones. Un esfuerzo extra por sentarse en actitud activa y evitar distracciones con el entorno le ahorraría mucho trabajo en casa."
                },
                {
                    "id": 8,
                    "etiqueta": "Ley del mínimo esfuerzo",
                    "texto": "Aunque los resultados permiten ir avanzando, tengo la sensación de que trabaja con el freno de mano echado. Le animo a que se exija un poco más y no se conforme solo con cumplir; tiene herramientas para brillar mucho más."
                },
                {
                    "id": 9,
                    "etiqueta": "Pantallas y descanso",
                    "texto": "En las últimas semanas se le nota algo ausente y con dificultades para concentrarse en las tareas largas. Conviene revisar los hábitos de estudio y descanso en casa (especialmente el uso de pantallas por la noche) para que pueda rendir a su verdadero nivel."
                },
                {
                    "id": 10,
                    "etiqueta": "Desorganización y olvidos",
                    "texto": "El principal obstáculo no es la dificultad de los contenidos, sino la falta de organización con la agenda, los materiales y las fechas de entrega. Adquirir un hábito de orden básico le dará una tranquilidad y una mejora inmediata en las notas."
                }
            ]
        },
        {
            "categoria": "Problemas de asistencia y puntualidad",
            "opciones": [
                {
                    "id": 11,
                    "etiqueta": "Faltas continuas",
                    "texto": "Su progreso se está viendo seriamente afectado por el elevado número de faltas de asistencia. En Secundaria, perder el ritmo de las explicaciones diarias genera vacíos difíciles de llenar solo con apuntes. Es fundamental recuperar la regularidad."
                },
                {
                    "id": 12,
                    "etiqueta": "Puntualidad y rutina",
                    "texto": "Los retrasos frecuentes a primera hora no solo interrumpen la dinámica del grupo, sino que hacen que empiece la jornada fuera de juego y perdiendo las instrucciones clave. Agradecería vuestro apoyo en casa para afianzar la puntualidad."
                },
                {
                    "id": 13,
                    "etiqueta": "Faltas en días de prueba",
                    "texto": "Me preocupa la tendencia a ausentarse precisamente en fechas de exámenes o entregas importantes. Más allá del trámite evaluativo, esta dinámica genera una acumulación de tareas pendientes que termina desbordando."
                },
                {
                    "id": 14,
                    "etiqueta": "Asistencia como compromiso",
                    "texto": "Aunque intenta ponerse al día cuando viene, la asistencia regular es la base de esta etapa. La interacción en clase, la resolución de dudas en directo y el trabajo en equipo no se pueden sustituir. Necesitamos su presencia continua para que no se descuelgue."
                },
                {
                    "id": 15,
                    "etiqueta": "Necesidad de coordinación",
                    "texto": "Dado el volumen de ausencias de este periodo, considero muy conveniente que mantengamos una breve tutoría para entender si existe alguna dificultad detrás y ver cómo podemos ayudarle a retomar la rutina escolar con normalidad."
                }
            ]
        },
        {
            "categoria": "Problemas de conducta y convivencia",
            "opciones": [
                {
                    "id": 16,
                    "etiqueta": "Interrupciones constantes",
                    "texto": "Aprecio su espontaneidad y sentido del humor, pero en el aula le cuesta mucho respetar los turnos de palabra y los momentos de silencio. Necesitamos que canalice esa energía para no interrumpir el derecho a aprender del resto de compañeros."
                },
                {
                    "id": 17,
                    "etiqueta": "Efecto grupo",
                    "texto": "A solas muestra una actitud dialogante y razonable; sin embargo, cuando está con su grupo de amigos en clase tiende a buscar el protagonismo mediante bromas fuera de lugar o desatención. Conviene trabajar la autonomía y el criterio propio."
                },
                {
                    "id": 18,
                    "etiqueta": "Respeto a las normas",
                    "texto": "Durante esta evaluación ha habido varios episodios de falta de respeto hacia las indicaciones del profesorado y las normas de convivencia del centro. Es imprescindible que casa y centro vayamos en la misma dirección para que entienda los límites de la etapa."
                },
                {
                    "id": 19,
                    "etiqueta": "Actitud defensiva o apática",
                    "texto": "Me preocupa el tono algo defensivo o apático que adopta cuando se le llama la atención por una tarea o un comportamiento. No se trata de buscar culpables, sino de que asuma su parte de responsabilidad y acepte las correcciones como parte del aprendizaje."
                },
                {
                    "id": 20,
                    "etiqueta": "Uso de tecnología o material",
                    "texto": "A pesar de los avisos previos, la distracción con dispositivos electrónicos o el descuido con el material del aula están perjudicando tanto su rendimiento como la convivencia. Solicito vuestra colaboración para reforzar el uso responsable y respetuoso en el entorno escolar."
                }
            ]
        }
    ];
    // </cuadseneca:comentarios-evaluacion>
    const panelId = 'cuadseneca-observaciones-planilla';
    const tabBarId = 'cuadseneca-observaciones-planilla-tabs';
    const pasteButtonId = 'cuadseneca-observaciones-paste';
    const state = {
        activeTab: 'individual',
        students: [],
        observations: Object.create(null),
        evaluationOptions: [],
        navTriggeredThisLoad: false,
        comentariosPersonalizados: null,
        origenComentarios: 'defecto'
    };

    function getForm() {
        const field = document.querySelector('#TEXTO_1');
        return field ? field.form || field.closest('form') : null;
    }

    function getStudentSelector() {
        return document.querySelector('#COMBO_REGISTROS_');
    }

    function getStudentKey(option) {
        return option ? option.textContent.trim() : '';
    }

    function getStudents(selector) {
        return Array.from(selector.options)
            .filter(option => option.value !== '')
            .map(option => ({ id: getStudentKey(option), name: option.textContent.trim() }))
            .filter(student => student.id !== '');
    }

    function emptyObservation() {
        return { text: '', publishParents: false, share: false, evaluation: '' };
    }

    function readCache() {
        try {
            const value = sessionStorage.getItem(storageKey);
            const cache = value ? JSON.parse(value) : null;
            if (!cache || typeof cache !== 'object') {
                return { observations: {}, evaluationOptions: [] };
            }
            const observations = Object.create(null);
            if (cache.observations && typeof cache.observations === 'object') {
                Object.keys(cache.observations).forEach(id => {
                    observations[id] = { ...emptyObservation(), ...cache.observations[id] };
                });
            } else if (cache.comments && typeof cache.comments === 'object') {
                Object.keys(cache.comments).forEach(id => {
                    observations[id] = { ...emptyObservation(), text: String(cache.comments[id] || '') };
                });
            }
            return {
                observations,
                evaluationOptions: Array.isArray(cache.evaluationOptions) ? cache.evaluationOptions : []
            };
        } catch (error) {
            console.error('[Cuaderno Séneca] No se pudieron leer los comentarios de la planilla:', error);
            return { observations: {}, evaluationOptions: [] };
        }
    }

    function writeCache() {
        try {
            sessionStorage.setItem(storageKey, JSON.stringify({
                observations: state.observations,
                evaluationOptions: state.evaluationOptions,
                updatedAt: new Date().toISOString()
            }));
            return true;
        } catch (error) {
            console.error('[Cuaderno Séneca] No se pudieron guardar los comentarios de la planilla:', error);
            return false;
        }
    }

    function getObservation(studentId) {
        if (!state.observations[studentId]) {
            state.observations[studentId] = emptyObservation();
        }
        return state.observations[studentId];
    }

    function getEvaluationOptions() {
        const original = document.querySelector('#EVALUACIONES_1');
        if (original) {
            state.evaluationOptions = Array.from(original.options).map(option => ({
                value: option.value,
                text: option.textContent.trim()
            }));
            if (original.value && original.value !== '-1') {
                state.students.forEach(student => {
                    const observation = getObservation(student.id);
                    if (!observation.evaluation) {
                        observation.evaluation = original.value;
                    }
                });
            }
        }
        return state.evaluationOptions;
    }

    function setPanelStatus(message) {
        const panel = document.getElementById(panelId);
        const status = panel && panel.querySelector('[data-role="status"]');
        if (status) status.textContent = message;
    }

    function buildTabBar(form) {
        const tabBar = document.createElement('div');
        tabBar.id = tabBarId;
        tabBar.setAttribute('role', 'tablist');
        tabBar.style.cssText = 'display:flex;gap:0.25rem;margin:0.5rem 0;border-bottom:1px solid #d5e0e7';
        [
            { id: 'individual', label: 'Individual' },
            { id: 'planilla', label: 'Planilla de comentarios' }
        ].forEach(tab => {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.tab = tab.id;
            button.setAttribute('role', 'tab');
            button.textContent = tab.label;
            button.style.cssText = 'padding:0.45rem 0.95rem;border:1px solid #d5e0e7;background:#fff;cursor:pointer';
            button.addEventListener('click', () => setActiveTab(tab.id));
            tabBar.append(button);
        });
        form.parentNode.insertBefore(tabBar, form);
    }

    function buildPanel(form) {
        const panel = document.createElement('section');
        panel.id = panelId;
        panel.style.cssText = 'margin:0.5rem 0 1rem';

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;align-items:center;gap:0.5rem;margin-bottom:0.5rem;flex-wrap:wrap';
        const saveSessionButton = document.createElement('button');
        saveSessionButton.type = 'button';
        saveSessionButton.textContent = 'Guardar comentarios en sesión';
        saveSessionButton.addEventListener('click', saveComments);
        const clearSessionButton = document.createElement('button');
        clearSessionButton.type = 'button';
        clearSessionButton.textContent = 'Limpiar comentarios de sesión';
        clearSessionButton.addEventListener('click', clearComments);
        const status = document.createElement('span');
        status.dataset.role = 'status';
        status.setAttribute('role', 'status');
        status.style.cssText = 'font-size:0.85rem;color:#175c78';
        actions.append(saveSessionButton, clearSessionButton, status);

        const hint = document.createElement('p');
        hint.textContent = 'Un comentario por estudiante, con publicar a tutores legales, compartir y evaluación. Los cambios se guardan automáticamente en sesión y se conservan al alternar entre pestañas. En la vista Individual, usa «Pegar desde planilla y guardar» junto al selector de alumno para rellenar y guardar con un clic; si hay cambios sin guardar (edición o borrado) y pulsas alumno anterior/siguiente, se guardarán antes de navegar. El punto rojo en el botón de guardado indica que hay cambios pendientes.';
        hint.style.cssText = 'font-size:0.85rem;color:#2b4452';

        const tableWrap = document.createElement('div');
        tableWrap.dataset.role = 'table';
        tableWrap.style.cssText = 'overflow:auto;max-height:70vh;border:1px solid #d5e0e7';

        panel.append(actions, hint, tableWrap);
        form.parentNode.insertBefore(panel, form);
    }

    function buildCell(tag, className) {
        const cell = document.createElement(tag);
        cell.className = className;
        cell.style.cssText = 'padding:0.45rem 0.6rem;border-bottom:1px solid #e7eef2;vertical-align:top';
        return cell;
    }

    function createCharCounter(textarea) {
        const counter = document.createElement('div');
        counter.dataset.role = 'char-counter';
        counter.style.cssText = 'font-size:0.75rem;text-align:right;margin-top:0.15rem';
        const update = () => {
            const remaining = MAX_OBSERVATION_LENGTH - textarea.value.length;
            counter.textContent = `${remaining} caracteres restantes`;
            if (remaining < 0) counter.style.color = '#a40000';
            else if (remaining <= 200) counter.style.color = '#b26a00';
            else counter.style.color = '#2b4452';
        };
        textarea.addEventListener('input', update);
        update();
        return counter;
    }

    function enhanceIndividualTextCounter() {
        const texto = document.querySelector('#TEXTO_1');
        if (!texto || texto.dataset.cuadsenecaCounter === '1') return;
        texto.dataset.cuadsenecaCounter = '1';
        texto.parentNode.insertBefore(createCharCounter(texto), texto.nextSibling);
    }

    function buildCommentPicker(texto) {
        const wrapper = document.createElement('div');
        wrapper.dataset.role = 'comment-picker';
        wrapper.style.cssText = 'margin-top:0.35rem';
        const select = document.createElement('select');
        select.dataset.role = 'comment-options';
        select.setAttribute('aria-label', 'Insertar comentario predefinido');
        select.style.cssText = 'font:inherit;max-width:100%';
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Insertar comentario predefinido…';
        select.append(placeholder);
        const textos = Object.create(null);
        getCategoriasComentarios().forEach(categoria => {
            const grupo = document.createElement('optgroup');
            grupo.label = categoria.categoria || '';
            (categoria.opciones || []).forEach(item => {
                const option = document.createElement('option');
                option.value = String(item.id);
                option.textContent = item.etiqueta || `Opción ${item.id}`;
                textos[String(item.id)] = item.texto || '';
                grupo.append(option);
            });
            select.append(grupo);
        });
        select.addEventListener('change', () => {
            const elegido = textos[select.value];
            if (elegido) {
                texto.value = elegido;
                texto.dispatchEvent(new Event('input', { bubbles: true }));
                texto.dispatchEvent(new Event('change', { bubbles: true }));
            }
            select.value = '';
        });
        wrapper.append(select);
        return wrapper;
    }

    function enhanceIndividualCommentPicker() {
        const texto = document.querySelector('#TEXTO_1');
        if (!texto || texto.dataset.cuadsenecaPicker === '1') return;
        texto.dataset.cuadsenecaPicker = '1';
        const anchor = texto.parentNode.querySelector('[data-role="char-counter"]') || texto;
        texto.parentNode.insertBefore(buildCommentPicker(texto), anchor.nextSibling);
    }

    function getCategoriasComentarios() {
        return state.comentariosPersonalizados || COMENTARIOS_EVALUACION;
    }

    function normalizarCategorias(datos) {
        if (!Array.isArray(datos)) return null;
        const categorias = [];
        let siguienteId = 1;
        for (const categoria of datos) {
            if (!categoria || typeof categoria !== 'object' || !Array.isArray(categoria.opciones)) return null;
            const opciones = [];
            for (const item of categoria.opciones) {
                if (!item || typeof item !== 'object') return null;
                const etiqueta = String(item.etiqueta ?? '').trim();
                const texto = String(item.texto ?? '');
                if (!etiqueta || !texto) return null;
                const id = item.id === undefined || item.id === null ? String(siguienteId++) : String(item.id);
                opciones.push({ id, etiqueta, texto });
            }
            categorias.push({ categoria: String(categoria.categoria ?? ''), opciones });
        }
        return categorias;
    }

    function refrescarPickerComentarios() {
        const texto = document.querySelector('#TEXTO_1');
        const actual = document.querySelector('[data-role="comment-picker"]');
        if (!texto || !actual || !actual.parentNode) return;
        const nuevo = buildCommentPicker(texto);
        actual.parentNode.insertBefore(nuevo, actual);
        actual.remove();
    }

    if (typeof window.addEventListener === 'function') {
        window.addEventListener('message', event => {
            if (event.source !== window) return;
            const data = event.data;
            if (!data || data.source !== 'cuadseneca-comentarios') return;
            const categorias = data.datos ? normalizarCategorias(data.datos) : null;
            if (data.datos && !categorias) return;
            const origen = categorias ? 'personalizado' : 'defecto';
            if (origen === state.origenComentarios) return;
            state.origenComentarios = origen;
            state.comentariosPersonalizados = categorias;
            refrescarPickerComentarios();
        });
    }

    let borradoArmado = null;

    function parsearBotonBorrado(elemento) {
        const onclick = elemento.getAttribute('onclick') || '';
        const inicio = onclick.indexOf('borrarFilaTabla(');
        if (inicio < 0) return null;
        const fin = onclick.indexOf(')', inicio);
        if (fin < 0) return null;
        const args = onclick.slice(inicio + 'borrarFilaTabla('.length, fin).split(',');
        const fila = args[0].trim();
        if (!fila) return null;
        const idTabla = args[1] ? args[1].trim().replace(/^['"]|['"]$/g, '') : '';
        return { fila, idTabla };
    }

    function localizarBotonBorrado(fila) {
        const elementos = Array.from(document.querySelectorAll('[onclick]'));
        return elementos.find(elemento => {
            const datos = parsearBotonBorrado(elemento);
            return datos && datos.fila === String(fila);
        }) || null;
    }

    function desarmarBorrado() {
        if (!borradoArmado) return;
        const { button, nodosOriginales, tituloOriginal, cancelar } = borradoArmado;
        if (cancelar) cancelar.remove();
        button.replaceChildren(...nodosOriginales);
        if (tituloOriginal) button.setAttribute('title', tituloOriginal);
        else if (typeof button.removeAttribute === 'function') button.removeAttribute('title');
        delete button.dataset.cuadsenecaArmado;
        borradoArmado = null;
    }

    function armarBorrado(button, fila, idTabla) {
        const nodosOriginales = button.childNodes ? Array.from(button.childNodes) : Array.from(button.children);
        const tituloOriginal = button.getAttribute('title');
        const icono = document.createElement('span');
        icono.textContent = '✓';
        icono.style.cssText = 'font-weight:bold;color:#1a7a1a';
        button.replaceChildren(icono);
        button.dataset.cuadsenecaArmado = '1';
        button.setAttribute('title', 'Confirmar borrado: pulsa de nuevo para eliminar');
        const cancelar = document.createElement('button');
        cancelar.type = 'button';
        cancelar.textContent = '✗';
        cancelar.dataset.role = 'cancelar-borrado';
        cancelar.setAttribute('title', 'Cancelar borrado');
        cancelar.style.cssText = 'margin-left:0.3rem;color:#a40000;font-weight:bold;cursor:pointer;border:1px solid #a40000;background:#fff;border-radius:0.25rem;padding:0 0.35rem';
        cancelar.addEventListener('click', (event) => {
            event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            desarmarBorrado();
        });
        if (button.parentNode) button.parentNode.insertBefore(cancelar, button.nextSibling);
        borradoArmado = { button, fila, idTabla, nodosOriginales, tituloOriginal, cancelar };
    }

    function ejecutarBorradoOriginal(original, fila, idTabla) {
        const confirmOriginal = window.confirm;
        window.confirm = () => true;
        try {
            original(fila, idTabla);
        } finally {
            window.confirm = confirmOriginal;
        }
    }

    function instalarConfirmacionBorradoIcono() {
        if (window.__cuadsenecaBorradoIcono) return;
        if (typeof window.borrarFilaTabla !== 'function') return;
        window.__cuadsenecaBorradoIcono = true;
        const original = window.borrarFilaTabla;

        const wrapper = function (fila, idTabla) {
            if (borradoArmado && borradoArmado.fila === String(fila)) {
                const armado = borradoArmado;
                desarmarBorrado();
                ejecutarBorradoOriginal(original, armado.fila, armado.idTabla);
                return;
            }
            let vinculada = false;
            try {
                vinculada = getValorCampo(`X_ALUCONCON_${fila}`) !== '';
            } catch (error) { /* si no se puede evaluar, armamos la confirmación */ }
            const button = vinculada ? null : localizarBotonBorrado(fila);
            if (vinculada || !button) {
                original(fila, idTabla);
                return;
            }
            armarBorrado(button, String(fila), idTabla);
        };
        wrapper.__cuadsenecaIcono = true;
        window.borrarFilaTabla = wrapper;

        document.addEventListener('click', (event) => {
            if (!borradoArmado) return;
            const target = event.target instanceof Element ? event.target : null;
            const cancelar = borradoArmado.cancelar;
            if (cancelar && (cancelar === target || (typeof cancelar.contains === 'function' && cancelar.contains(target)))) return;
            const button = borradoArmado.button;
            const dentro = typeof button.contains === 'function' ? button.contains(target) : button === target;
            if (!dentro) desarmarBorrado();
        }, true);
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && borradoArmado) {
                event.preventDefault();
                desarmarBorrado();
            }
        }, true);
    }

    function buildCommentInput(student) {
        const observation = getObservation(student.id);
        const input = document.createElement('textarea');
        input.rows = 2;
        input.dataset.role = 'comment';
        input.dataset.studentId = student.id;
        input.setAttribute('aria-label', `Comentario de ${student.name}`);
        input.value = observation.text;
        input.style.cssText = 'width:100%;box-sizing:border-box;font:inherit';
        input.addEventListener('input', () => {
            getObservation(student.id).text = input.value;
            writeCache();
        });
        return input;
    }

    function buildCheckbox(student, role, label, checkedKey) {
        const wrapper = document.createElement('label');
        wrapper.style.cssText = 'display:flex;align-items:center;gap:0.3rem;font-size:0.85rem;white-space:nowrap';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.dataset.role = role;
        input.dataset.studentId = student.id;
        input.checked = getObservation(student.id)[checkedKey];
        input.addEventListener('change', () => {
            getObservation(student.id)[checkedKey] = input.checked;
            writeCache();
        });
        wrapper.append(input, document.createTextNode(label));
        return wrapper;
    }

    function buildEvaluationSelect(student) {
        const observation = getObservation(student.id);
        const select = document.createElement('select');
        select.dataset.role = 'evaluation';
        select.dataset.studentId = student.id;
        select.setAttribute('aria-label', `Evaluación de ${student.name}`);
        select.style.cssText = 'font:inherit;max-width:100%';
        const options = getEvaluationOptions();
        if (!options.length) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'Sin opciones de evaluación en este contexto';
            option.disabled = true;
            option.selected = true;
            select.append(option);
            return select;
        }
        options.forEach(item => {
            const option = document.createElement('option');
            option.value = item.value;
            option.textContent = item.text;
            select.append(option);
        });
        select.value = observation.evaluation || options[0].value;
        select.addEventListener('change', () => {
            getObservation(student.id).evaluation = select.value;
            writeCache();
        });
        return select;
    }

    function renderTable(panel) {
        const wrap = panel.querySelector('[data-role="table"]');
        wrap.replaceChildren();
        if (!state.students.length) {
            const message = document.createElement('p');
            message.textContent = 'No se encontró alumnado en el selector de la página.';
            wrap.append(message);
            return;
        }

        const table = document.createElement('table');
        table.style.cssText = 'width:100%;border-collapse:collapse';
        const headRow = document.createElement('tr');
        ['Alumnado', 'Comentario', 'Publicar a tutores', 'Compartir', 'Evaluación'].forEach(text => {
            const th = document.createElement('th');
            th.textContent = text;
            th.style.cssText = 'text-align:left;padding:0.45rem 0.6rem;border-bottom:2px solid #cfdce4;background:#f3f7f9';
            headRow.append(th);
        });
        const thead = document.createElement('thead');
        thead.append(headRow);

        const tbody = document.createElement('tbody');
        state.students.forEach(student => {
            const row = document.createElement('tr');
            const nameCell = buildCell('td');
            nameCell.style.minWidth = '13rem';
            nameCell.textContent = student.name;
            const commentCell = buildCell('td');
            commentCell.style.width = '100%';
            const commentInput = buildCommentInput(student);
            commentCell.append(commentInput, createCharCounter(commentInput));
            const publishCell = buildCell('td');
            publishCell.append(buildCheckbox(student, 'publish-parents', 'Publicar', 'publishParents'));
            const shareCell = buildCell('td');
            shareCell.append(buildCheckbox(student, 'share', 'Compartir', 'share'));
            const evaluationCell = buildCell('td');
            evaluationCell.append(buildEvaluationSelect(student));
            row.append(nameCell, commentCell, publishCell, shareCell, evaluationCell);
            tbody.append(row);
        });

        table.append(thead, tbody);
        wrap.append(table);
    }

    function syncFieldsFromPanel() {
        const panel = document.getElementById(panelId);
        if (!panel) return;
        panel.querySelectorAll('textarea[data-role="comment"]').forEach(input => {
            getObservation(input.dataset.studentId).text = input.value;
        });
        panel.querySelectorAll('input[data-role="publish-parents"]').forEach(input => {
            getObservation(input.dataset.studentId).publishParents = input.checked;
        });
        panel.querySelectorAll('input[data-role="share"]').forEach(input => {
            getObservation(input.dataset.studentId).share = input.checked;
        });
        panel.querySelectorAll('select[data-role="evaluation"]').forEach(select => {
            getObservation(select.dataset.studentId).evaluation = select.value;
        });
    }

    function saveComments() {
        syncFieldsFromPanel();
        const withText = Object.values(state.observations).filter(item => item.text.trim() !== '').length;
        setPanelStatus(writeCache()
            ? `Observaciones guardadas en sesión (${withText} con comentario).`
            : 'No se pudieron guardar los comentarios en esta pestaña.');
    }

    function clearComments() {
        const confirmed = window.confirm('¿Borrar todos los comentarios guardados en sesión de la planilla? No se enviará nada a Séneca y no se puede deshacer.');
        if (!confirmed) return;
        state.observations = Object.create(null);
        try {
            sessionStorage.removeItem(storageKey);
        } catch (error) {
            console.error('[Cuaderno Séneca] No se pudieron borrar los comentarios de la planilla:', error);
        }
        const panel = document.getElementById(panelId);
        if (panel && state.activeTab === 'planilla') {
            renderTable(panel);
        }
        setPanelStatus('Comentarios de sesión borrados.');
    }

    function getCurrentObservation() {
        const selector = getStudentSelector();
        if (!selector || selector.selectedIndex < 0) return null;
        const id = getStudentKey(selector.options[selector.selectedIndex]);
        return id ? state.observations[id] || null : null;
    }

    function buildPasteButton(selector) {
        if (document.getElementById(pasteButtonId)) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.id = pasteButtonId;
        button.textContent = 'Pegar desde planilla y guardar';
        button.style.cssText = 'margin:0 0.4rem;padding:0.25rem 0.65rem;border:1px solid #b6c6d1;border-radius:0.3rem;background:#fff;color:#1b2a33;cursor:pointer';
        [
            ['display', 'inline-flex'],
            ['align-items', 'center'],
            ['flex', '0 0 auto'],
            ['width', 'auto'],
            ['max-width', 'none'],
            ['height', 'auto'],
            ['max-height', 'none'],
            ['min-width', 'max-content'],
            ['padding', '0.25rem 0.65rem'],
            ['margin', '0 0.4rem'],
            ['box-sizing', 'border-box'],
            ['white-space', 'nowrap'],
            ['overflow', 'visible'],
            ['text-indent', '0'],
            ['line-height', '1.2'],
            ['font-family', 'inherit'],
            ['font-size', '0.875rem'],
            ['color', '#1b2a33']
        ].forEach(([property, value]) => button.style.setProperty(property, value, 'important'));
        button.addEventListener('click', pasteAndSaveFromPlanilla);
        selector.parentNode.insertBefore(button, selector.nextSibling);
    }

    function pasteAndSaveFromPlanilla() {
        const form = getForm();
        if (!form) return;
        const observation = getCurrentObservation();
        if (!observation || !observation.text) {
            window.alert('No hay ninguna observación guardada en la planilla para este alumno.');
            return;
        }
        const texto = form.querySelector('#TEXTO_1');
        const publicar = form.querySelector('#PUBLICAR_PADRES_1');
        const compartir = form.querySelector('#COMPARTIR_1');
        const evaluacion = form.querySelector('#EVALUACIONES_1');
        if (texto) {
            texto.value = observation.text;
            texto.dispatchEvent(new Event('input', { bubbles: true }));
            texto.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (evaluacion && observation.evaluation) {
            evaluacion.value = observation.evaluation;
            evaluacion.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (publicar && publicar.checked !== Boolean(observation.publishParents)) {
            publicar.click();
        }
        if (compartir && compartir.checked !== Boolean(observation.share)) {
            compartir.click();
        }
        if (typeof window.aceptar === 'function') {
            window.aceptar();
        } else {
            window.alert('Observación pegada, pero no se encontró la función de guardado (aceptar) de Séneca. Pulsa el botón original de guardado de Séneca.');
        }
    }

    function isStudentNavigationButton(element) {
        return element && element.tagName === 'BUTTON'
            && /pasarAntSig\s*\(/.test(element.getAttribute('onclick') || '');
    }

    function getNavigationButtons() {
        return Array.from(document.querySelectorAll('button')).filter(isStudentNavigationButton)
            .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    }

    function navigationDirection(button) {
        const match = /pasarAntSig\(\s*(true|false)/.exec(button.getAttribute('onclick') || '');
        if (match) return match[1] === 'true' ? 1 : -1;
        const buttons = getNavigationButtons();
        if (buttons.length < 2) return 1;
        return buttons[buttons.length - 1] === button ? 1 : -1;
    }

    function getNavigationButton(direction) {
        const buttons = getNavigationButtons();
        const exact = buttons.find(button => navigationDirection(button) === direction);
        if (exact) return exact;
        if (!buttons.length) return null;
        return direction > 0 ? buttons[buttons.length - 1] : buttons[0];
    }

    function isFormDirty() {
        try {
            if (typeof window.combCheckSum === 'function') {
                return !window.combCheckSum();
            }
        } catch (error) { /* sin acción */ }
        const form = getForm();
        const texto = form && form.querySelector('#TEXTO_1');
        return Boolean(texto && texto.value !== '');
    }

    function localizarBotonesGuardado() {
        const elementos = [
            ...Array.from(document.querySelectorAll('button')),
            ...Array.from(document.querySelectorAll('a'))
        ];
        return elementos.filter(elemento => Boolean(
            elemento.querySelector('i.fa-check, i.fa-check-circle, i.fa-save, i.fa-floppy-disk')
        ));
    }

    function actualizarIndicadoresPendientes() {
        const pendiente = isFormDirty();
        for (const button of localizarBotonesGuardado()) {
            let badge = button.querySelector('[data-role="pending-changes"]');
            if (pendiente && !badge) {
                badge = document.createElement('span');
                badge.dataset.role = 'pending-changes';
                badge.setAttribute('aria-hidden', 'true');
                badge.title = 'Hay cambios sin guardar';
                badge.style.cssText = 'position:absolute;top:-4px;right:-4px;width:10px;height:10px;background:#d32f2f;border:2px solid #fff;border-radius:50%;box-sizing:content-box';
                if (typeof getComputedStyle === 'function' && getComputedStyle(button).position === 'static') {
                    button.style.position = 'relative';
                }
                button.append(badge);
            } else if (!pendiente && badge) {
                badge.remove();
            }
        }
    }

    let pendientesScheduled = false;
    function programarActualizacionPendientes() {
        if (pendientesScheduled) return;
        pendientesScheduled = true;
        requestAnimationFrame(() => {
            pendientesScheduled = false;
            actualizarIndicadoresPendientes();
        });
    }
    document.addEventListener('input', programarActualizacionPendientes, true);
    document.addEventListener('change', programarActualizacionPendientes, true);

    document.addEventListener('click', function (event) {
        const button = event.target instanceof Element ? event.target.closest('button') : null;
        if (!isStudentNavigationButton(button)) return;
        if (!isFormDirty()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (typeof window.aceptar !== 'function') {
            window.alert('No se encontró la función de guardado (aceptar) de Séneca; no se ha navegado para no perder el texto.');
            return;
        }
        const direction = navigationDirection(button);
        try {
            sessionStorage.setItem(pendingNavKey, JSON.stringify({ direction }));
        } catch (error) {
            return;
        }
        state.navTriggeredThisLoad = true;
        window.aceptar();
    }, true);

    function resumePendingNavigation() {
        if (state.navTriggeredThisLoad) return;
        let pending = null;
        try {
            const raw = sessionStorage.getItem(pendingNavKey);
            if (raw) pending = JSON.parse(raw);
        } catch (error) {
            return;
        }
        if (!pending) return;
        const form = getForm();
        const button = getNavigationButton(pending.direction);
        if (!form || !button || typeof window.pasarAntSig !== 'function') return;
        try { sessionStorage.removeItem(pendingNavKey); } catch (error) { /* sin acción */ }
        if (isFormDirty()) {
            window.alert('La observación no se guardó; revisa el guardado antes de continuar con el siguiente alumno.');
            return;
        }
        button.click();
    }

    function setActiveTab(tab) {
        syncFieldsFromPanel();
        writeCache();
        state.activeTab = tab === 'planilla' ? 'planilla' : 'individual';
        const isPlanilla = state.activeTab === 'planilla';
        const form = getForm();
        const selector = getStudentSelector();
        if (form) form.style.display = isPlanilla ? 'none' : '';
        const group = selector ? selector.closest('.form-group') : null;
        if (group) group.style.display = isPlanilla ? 'none' : '';
        const panel = document.getElementById(panelId);
        if (panel) {
            panel.style.display = isPlanilla ? '' : 'none';
            if (isPlanilla && !panel.querySelector('table')) renderTable(panel);
        }
        document.querySelectorAll(`#${tabBarId} button`).forEach(button => {
            const selected = button.dataset.tab === state.activeTab;
            button.setAttribute('aria-selected', String(selected));
            button.style.background = selected ? '#e6eef3' : '#fff';
        });
    }

    function init() {
        const form = getForm();
        const selector = getStudentSelector();
        if (!form || !selector || document.getElementById(tabBarId)) return;
        const cache = readCache();
        state.students = getStudents(selector);
        state.observations = cache.observations;
        state.evaluationOptions = cache.evaluationOptions;
        buildTabBar(form);
        buildPanel(form);
        buildPasteButton(selector);
        enhanceIndividualTextCounter();
        enhanceIndividualCommentPicker();
        instalarConfirmacionBorradoIcono();
        setActiveTab('individual');
    }

    init();
    resumePendingNavigation();
    programarActualizacionPendientes();

    let scheduled = false;
    const observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            init();
            programarActualizacionPendientes();
        });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
}());
