# Cuaderno Séneca

Colección de userscripts de Tampermonkey para mejorar algunos flujos de trabajo de Séneca. Cada función se instala, activa y actualiza de forma independiente.

> Proyecto comunitario no oficial. No está afiliado ni respaldado por la Junta de Andalucía ni por Séneca. Úsalo bajo tu responsabilidad y comprueba siempre en Séneca que las calificaciones se han guardado correctamente.

## Licencia

Este proyecto se distribuye bajo la [PolyForm Noncommercial License 1.0.0](LICENSE). Los usos comerciales no autorizados requieren permiso del titular; consulta la licencia para conocer todas las condiciones y excepciones.

## Scripts incluidos

| Script | Función |
| --- | --- |
| [Navegación mejorada del Cuaderno](seneca-cuaderno-navigation.user.js) | Añade pestañas para cambiar de grupo y recuerda la evaluación seleccionada. Consulta la [documentación](docs/navegacion-cuaderno.md). |
| [Planilla de calificaciones](seneca-grade-spreadsheet.user.js) | Presenta estudiantes en filas y criterios en columnas, convierte puntuaciones a escala de 10, autoguarda las notas, copia desde el primer criterio solo a celdas vacías y permite borrar todas las notas con confirmación. Consulta la [documentación](docs/planilla-calificaciones.md). |
| [Escala de cuarto de punto](seneca-quarter-grade-scale.user.js) | Añade una escala interactiva de 1 a 10 en incrementos de 0,25; oculta visualmente las rúbricas y muestra sus descripciones en un cuadro emergente. Consulta la [documentación](docs/escala-cuarto-punto.md). |
| [Avisos en cinta](seneca-warning-ribbon.user.js) | Convierte los avisos emergentes de Séneca en una cinta fija temporal en la parte inferior de la pantalla, los muestra durante 3 segundos y cierra automáticamente la ventana modal. |
| [Menús desplegables y búsqueda visible](seneca-menu-flyouts.user.js) | Mantiene visible el buscador con el menú desplegado, añade los nombres de submenús a los resultados y abre sus opciones al pasar el cursor o mediante teclado. |
| [Mensajes más claros](seneca-mensajes-usabilidad.user.js) | Muestra los grupos Todos, Séneca y Pasen y distingue con un icono de lectura la acción para marcar como leídos los mensajes seleccionados. |
| [Calificaciones en observaciones](seneca-observaciones-calificaciones.user.js) | Muestra en observaciones las notas consultadas previamente en la misma pestaña, con coincidencia por nombre completo y fecha de consulta. Consulta la [documentación](chrome_extension/README.md). |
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
├── seneca-quarter-grade-scale.user.js
├── seneca-seleccion-evaluacion.user.js
└── seneca-warning-ribbon.user.js
```
