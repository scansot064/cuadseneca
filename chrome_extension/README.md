# Cuaderno Séneca - Mejoras para Chrome

Extensión local no oficial que reúne diez mejoras de Séneca. No necesita Tampermonkey ni un servidor propio.

## Instalar en Chrome

1. Descarga el archivo `.zip` de la última versión en **GitHub Releases** y descomprímelo (o clona el repositorio y usa esta carpeta).
2. Abre `chrome://extensions` y activa **Modo de desarrollador**.
3. Selecciona **Cargar descomprimida** y elige la carpeta descomprimida (la que contiene `manifest.json`).
4. Abre o recarga Séneca. Pulsa el icono de la extensión para activar o desactivar funciones; después recarga Séneca.
5. Desactiva las versiones de Tampermonkey de estas funciones para evitar que se ejecuten dos veces.

El punto verde del icono indica que al menos una función está activada; los cambios se aplican al recargar Séneca. La página **Información y privacidad** está disponible desde la ventana de la extensión.

La planilla de calificaciones está activada inicialmente, salvo que se haya desactivado antes. Su flujo original guarda notas al recorrer el alumnado, incluso cuando no se editaron. Comprueba los resultados en Séneca.

Para ver calificaciones al escribir observaciones, abre primero la tabla de calificaciones en modo revisión para el grupo y la evaluación deseados, y después abre las observaciones en la misma pestaña. Se muestra la última tabla consultada de cada grupo, con fecha de consulta. La coincidencia se realiza por nombre completo exacto, no por el código de alumno: comprueba la identidad, ya que personas distintas pueden compartir nombre. Ante coincidencias ambiguas no se muestran notas. El script no obtiene calificaciones que no aparezcan en la tabla consultada.

Las notas y nombres se guardan en el almacenamiento de sesión de esa pestaña, accesible a la página y otros scripts del mismo origen. Puedes borrarlos desde observaciones; al restaurar una pestaña, el navegador podría restaurar también sus datos. Los ajustes se vinculan al perfil visible y no se muestran a otro perfil.

En **Inicio**, la página principal de Séneca añade un buscador central «¿Qué necesitas hacer?» que filtra las funciones del menú lateral, colapsa el pie legal (preferencias en localStorage), amplía la barra de iconos a 9 (los 6 originales más Tareas pendientes, Avisos informativos y Agenda Personal, con tooltip y que muestran/ocultan sus tarjetas, que empiezan ocultas; Tareas y Avisos muestran una bolita roja cuando hay pendientes) y da scroll interno a la Agenda Personal. La función **Inicio personalizable** se puede desactivar desde este popup. Consulta [docs/inicio.md](../docs/inicio.md).

En **Planilla de observaciones**, la página de observaciones añade las pestañas **Individual** y **Planilla de comentarios**. La planilla lista el alumnado del selector de registros con, por estudiante, un comentario, las casillas **Publicar** (a tutores legales) y **Compartir**, y un desplegable de **Evaluación** con las opciones del selector de evaluación original de Séneca cuando está disponible en la página. Los cambios se guardan automáticamente en el almacenamiento de sesión de la pestaña al editarlos y al alternar entre las pestañas **Individual** y **Planilla de comentarios**, y se conservan mientras la pestaña permanezca abierta (incluso recargando); el botón **Guardar comentarios en sesión** fuerza ese guardado y muestra un resumen. El botón **Limpiar comentarios de sesión** borra todos los comentarios guardados pidiendo confirmación previa; no envía nada a Séneca. En la vista **Individual**, el botón **Pegar desde planilla y guardar**, justo a la derecha del selector de alumno, rellena el formulario del alumno actual con su comentario, evaluación y casillas guardados y lo envía con la función de guardado nativa `aceptar()` de Séneca; avisa si no hay observación guardada para ese alumno o si no encuentra esa función (en ese caso el texto queda pegado y puedes pulsar el botón original de guardado). Si el formulario tiene cambios sin guardar (edición o borrado, detectados con la función nativa `combCheckSum()`) al pulsar alumno anterior/siguiente, se guardan con `aceptar()` y, tras la recarga, la navegación continúa en la dirección elegida; si el formulario sigue con cambios tras guardar, se detiene con un aviso en lugar de arriesgar perder cambios. Con el formulario vacío, la navegación es normal. Cada caja de texto de la planilla y el campo de observación de la vista Individual muestran un contador de caracteres restantes (máximo 2000), en rojo si se supera el límite y en ámbar cuando quedan 200 o menos. En la vista **Individual**, un desplegable bajo el cuadro de texto permite pegar comentarios predefinidos editables en `data/comentarios_evaluacion.json` o desde la página de opciones de la extensión (se guardan en el almacenamiento local del navegador; el build incrusta los valores por defecto y no hay peticiones de red). Comprueba en Séneca que se guardaron las observaciones previstas y protéelo primero con un solo comentario. Si Séneca no renderiza el selector de evaluación en el contexto del alumno o grupo seleccionado, la planilla muestra un aviso en ese desplegable. La confirmación de borrado de anotaciones se hace en dos pasos sobre el icono de papelera, en lugar del popup nativo de Séneca: el primer clic lo convierte en un tick (✓) con el título «Confirmar borrado», y el segundo clic ejecuta el borrado con la lógica original; la X roja junto al tick, un clic fuera del botón o Escape cancelan y restauran el icono original. Los botones de guardado muestran un punto rojo cuando hay cambios pendientes (detectado con `combCheckSum()`). Consulta también [docs/planilla-observaciones.md](../docs/planilla-observaciones.md).

En **Selección de datos de evaluación**, el año académico aparece en la cabecera y las unidades disponibles de todos los cursos se muestran como botones. Al elegir una unidad, la extensión selecciona convocatorias oficiales y evaluación de un conjunto de materias. Elige la convocatoria según la fecha local: primera evaluación de septiembre a diciembre, segunda de enero a abril y ordinaria de mayo a agosto. Se reconoce también una opción cuyo texto incluya «(BLOQUEADA)», pero no se seleccionan opciones deshabilitadas. Los datos se actualizan automáticamente al cambiar la unidad, convocatoria, tipo de evaluación o filtro de materias; si falta algún dato obligatorio se muestra un aviso. Como ocurre al pulsar **Refrescar** en Séneca, cada actualización reinicia las listas de alumnado y materias.

Las unidades y los controles de convocatoria se distribuyen en dos columnas; los tipos de evaluación aparecen cuando Séneca los carga para la unidad elegida. El filtro **Materias a mostrar** dispone de una sección desplegable y botones que mantienen el comportamiento de los controles originales.

La carga inicial de unidades utiliza los controles de Séneca y requiere el formulario sin listas ni opciones previamente seleccionadas. Tras cambiar el año académico, la interfaz mantiene oculto el selector de unidades mientras Séneca carga los cursos y después inicia la carga de unidades. Si no aparecen cursos dentro del tiempo de espera, muestra un aviso y conserva los controles originales. Si ya hay una selección o si falla la carga, se conservan los controles originales para evitar perder datos; abre de nuevo el formulario vacío para cargar todas las unidades.

## Actualización local

Después de modificar archivos, pulsa **Actualizar** en `chrome://extensions` y recarga Séneca. Esta instalación descomprimida no recibe actualizaciones automáticas; para distribuirlas habrá que publicar la extensión en Chrome Web Store.

## Datos y limitaciones

La extensión solicita acceso a Séneca y almacena las opciones de funciones en el navegador. Los scripts interactúan con la página y sus flujos existentes, incluidos los de guardado de notas. No se ha añadido ningún servidor externo ni servicio de telemetría. La navegación del cuaderno conserva su preferencia de evaluación en el almacenamiento del sitio.

Los scripts se ejecutan en el contexto de la página porque algunos usan funciones de Séneca. Los cambios de Séneca pueden afectar a la extensión. Antes de usarla con datos reales, prueba las funciones y valida cuidadosamente el guardado de calificaciones. El proyecto no está afiliado a la Junta de Andalucía.

## Licencia

El proyecto utiliza la [PolyForm Noncommercial License 1.0.0](../LICENSE). Consulta sus términos antes de utilizarlo o distribuirlo.
