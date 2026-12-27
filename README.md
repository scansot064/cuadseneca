# Cuaderno Séneca

Colección de userscripts de Tampermonkey para mejorar algunos flujos de trabajo de Séneca. Cada función se instala, activa y actualiza de forma independiente.

> Proyecto comunitario no oficial. No está afiliado ni respaldado por la Junta de Andalucía ni por Séneca. Úsalo bajo tu responsabilidad y comprueba siempre en Séneca que las calificaciones se han guardado correctamente.

## Licencia

Este proyecto se distribuye bajo la [PolyForm Noncommercial License 1.0.0](LICENSE). Los usos comerciales no autorizados requieren permiso del titular; consulta la licencia para conocer todas las condiciones y excepciones.

## Scripts incluidos

| Script | Función |
| --- | --- |
| [Navegación mejorada del Cuaderno](seneca-cuaderno-navigation.user.js) | Añade pestañas para cambiar de grupo con estilo Séneca, colapsa los filtros tras cargar la clase con un tirador lateral y recuerda la evaluación seleccionada. Consulta la [documentación](docs/navegacion-cuaderno.md). |
| [Planilla de calificaciones](seneca-grade-spreadsheet.user.js) | Presenta estudiantes en filas y criterios en columnas, convierte puntuaciones a escala de 10, autoguarda las notas, copia desde el primer criterio solo a celdas vacías y permite borrar todas las notas con confirmación. Consulta la [documentación](docs/planilla-calificaciones.md). |
| [Escala de cuarto de punto](seneca-quarter-grade-scale.user.js) | Añade una escala interactiva de 1 a 10 en incrementos de 0,25; oculta visualmente las rúbricas y muestra sus descripciones en un cuadro emergente. Consulta la [documentación](docs/escala-cuarto-punto.md). |
| [Avisos en cinta](seneca-warning-ribbon.user.js) | Convierte los avisos emergentes de Séneca en una cinta fija temporal en la parte inferior de la pantalla, los muestra durante 3 segundos y cierra automáticamente la ventana modal. |
| [Menús desplegables y búsqueda visible](seneca-menu-flyouts.user.js) | Mantiene visible el buscador con el menú desplegado, añade los nombres de submenús a los resultados y abre sus opciones al pasar el cursor o mediante teclado. |
| [Mensajes más claros](seneca-mensajes-usabilidad.user.js) | Muestra los grupos Todos, Séneca y Pasen y distingue con un icono de lectura la acción para marcar como leídos los mensajes seleccionados. |
| [Calificaciones en observaciones](seneca-observaciones-calificaciones.user.js) | Muestra en observaciones las notas consultadas previamente en la misma pestaña, con coincidencia por nombre completo y fecha de consulta. Consulta la [documentación](chrome_extension/README.md). |
| [Planilla de observaciones](seneca-observaciones-planilla.user.js) | Añade la pestaña **Planilla de comentarios** en observaciones, con el alumnado en filas y, por estudiante, comentario, publicar a tutores legales, compartir y evaluación. Guarda todo en sesión y permite **Pegar desde planilla y guardar** la observación del alumno actual junto al selector, rellenando el formulario y usando el guardado nativo de Séneca; si hay cambios sin guardar (edición o borrado), los botones de alumno anterior/siguiente guardan antes de navegar. Consulta la [documentación](docs/planilla-observaciones.md). |
| [Selección automática de evaluación](seneca-seleccion-evaluacion.user.js) | Organiza unidades y convocatorias como botones, selecciona la evaluación según la fecha y actualiza los datos al cambiar las opciones. Consulta la [documentación](chrome_extension/README.md). |
| [Buscador rápido de Documentos](seneca-documentos-search.user.js) | Sustituye el árbol de **Documentos** por una búsqueda instantánea insensible a tildes en lista plana, con filtros por tipo y área, elementos fijados y recientes. |

## Instalación en Tampermonkey

1. Instala Tampermonkey en el navegador.
2. Abre el archivo `.user.js` de la función que quieras utilizar.
3. En Tampermonkey, crea un userscript nuevo y pega el contenido del archivo; guarda los cambios.
4. Recarga Séneca. Los scripts se ejecutan en `https://seneca.juntadeandalucia.es/`.
5. Mantén activados solo los scripts que quieras usar. La planilla y la escala de cuarto de punto son funciones independientes; la planilla no necesita la escala.

Para actualizar un userscript, reemplaza su contenido por la versión nueva y recarga la pestaña de Séneca. Una pestaña que ya estaba abierta puede seguir ejecutando la versión anterior.

## Consideraciones importantes

- Estos scripts modifican la interfaz de Séneca en el navegador. No sustituyen el proceso oficial de evaluación.
- La planilla carga y guarda las calificaciones a través del flujo existente de Séneca, una persona cada vez. Al recorrer estudiantes, vuelve a enviar las notas que ya estaban cargadas, incluso si no se editaron.
- Comprueba las notas en Séneca después de guardar. Si el proceso se interrumpe, revisa qué estudiante quedó abierto y qué cambios llegaron a guardarse antes de volver a intentarlo.
- La escala envía el valor elegido al campo numérico de la calificación y utiliza coma en los textos mostrados; valida en Séneca que la nota se haya guardado con el valor esperado.
- Los scripts requieren que Séneca conserve una estructura de página compatible. Cambios del sitio pueden requerir actualizar los selectores o el comportamiento.
- No compartas capturas, archivos ni registros de consola que contengan nombres, identificadores o calificaciones de estudiantes.
- El script de avisos convierte la ventana `Avisos` en una cinta visual temporal. Conserva el texto, permite desplazamiento si excede el alto disponible y evita mostrar varias veces el mismo aviso mientras el modal permanezca abierto.
- El script de mensajes utiliza los filtros y la confirmación originales de Séneca; no marca mensajes como leídos automáticamente.
- Las calificaciones en observaciones se guardan temporalmente en el almacenamiento de sesión de la pestaña. La coincidencia se realiza por nombre completo, no por código; comprueba la identidad y la fecha antes de utilizarlas.
- La página de **Inicio** de Séneca incorpora un buscador central «¿Qué necesitas hacer?» que filtra las funciones del menú lateral, el pie legal colapsable (preferencias en localStorage), la barra de iconos ampliada a 9 (los 6 originales más Tareas pendientes, Avisos informativos y Agenda Personal, con tooltip y que muestran/ocultan sus tarjetas, que empiezan ocultas; los iconos de Tareas y Avisos muestran una bolita roja cuando hay pendientes) y la Agenda Personal con scroll interno. La función **Inicio personalizable** se puede desactivar desde el popup de la extensión. Consulte [docs/inicio.md](docs/inicio.md) para el detalle.
- La planilla de observaciones guarda los comentarios en el almacenamiento de sesión de la pestaña; los cambios se guardan automáticamente al escribirlos y al alternar entre pestañas, y se conservan mientras la pestaña permanezca abierta (incluso recargando). El botón **Limpiar comentarios de sesión** borra todo lo guardado pidiendo confirmación previa. En la vista **Individual**, el botón **Pegar desde planilla y guardar** (junto al selector de alumno) rellena el formulario del alumno actual con su comentario, casillas y evaluación guardados y lo envía con la función de guardado nativa `aceptar()` de Séneca; avisa si no hay observación guardada para ese alumno o si no encuentra esa función (en ese caso el texto queda pegado y puedes pulsar el botón original de guardado). Si el formulario tiene cambios sin guardar (edición o borrado, detectados con `combCheckSum()`) al pulsar alumno anterior/siguiente, se guardan con `aceptar()` y, tras la recarga, la navegación continúa en la dirección elegida; si el formulario sigue con cambios tras guardar, se detiene con un aviso en lugar de arriesgar perder cambios. Con el formulario vacío, la navegación es normal. El botón de guardado muestra un punto rojo cuando hay cambios pendientes. Cada caja de texto de la planilla y el campo de observación de la vista Individual muestran un contador de caracteres restantes (máximo 2000). En la vista **Individual**, un desplegable bajo el cuadro de texto permite pegar comentarios predefinidos editables en `data/comentarios_evaluacion.json` o desde la página de opciones de la extensión (se guardan en el almacenamiento local del navegador; el build incrusta los valores por defecto y no hay peticiones de red). La confirmación de borrado de anotaciones se hace en dos pasos sobre el icono de papelera: el primer clic lo convierte en un tick (✓) y el segundo ejecuta el borrado; la X roja junto al tick, un clic fuera del botón o Escape cancelan y restauran el icono, en lugar del popup nativo de Séneca. Comprueba en Séneca que las observaciones se guardaron para los estudiantes previstos y pruébalo primero con un solo comentario.
- La selección automática de evaluación actualiza los datos al cambiar la unidad, la convocatoria, el tipo de evaluación o el filtro de materias. Cada actualización reinicia las listas de alumnado y materias de Séneca. Si faltan datos necesarios, muestra un aviso.
- El buscador rápido de Documentos indexa los elementos ya cargados en el árbol de Séneca (`ul.raiz`) y guarda los documentos fijados y recientes en `localStorage` del navegador.

## Apoyar el proyecto

Si estas herramientas te resultan útiles, puedes [invitarme a un café](https://www.buymeacoffee.com/scansot064). ¡Gracias por tu apoyo!

## Estructura

```text
cuadseneca/
├── docs/
│   ├── escala-cuarto-punto.md
│   ├── navegacion-cuaderno.md
│   └── planilla-calificaciones.md
├── seneca-cuaderno-navigation.user.js
├── seneca-documentos-search.user.js
├── seneca-grade-spreadsheet.user.js
├── seneca-menu-flyouts.user.js
├── seneca-mensajes-usabilidad.user.js
├── seneca-observaciones-calificaciones.user.js
├── seneca-observaciones-planilla.user.js
├── seneca-quarter-grade-scale.user.js
├── seneca-seleccion-evaluacion.user.js
└── seneca-warning-ribbon.user.js
```
