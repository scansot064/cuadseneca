# Cuaderno Séneca - Mejoras para Chrome

Extensión local no oficial que reúne ocho mejoras de Séneca. No necesita Tampermonkey ni un servidor propio.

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
