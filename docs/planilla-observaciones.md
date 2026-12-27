# Planilla de observaciones

Userscript: `seneca-observaciones-planilla.user.js` (función `observationComments` de la extensión).

## Qué hace

Añade las pestañas **Individual** y **Planilla de comentarios** en la página de observaciones de Séneca. La planilla lista el alumnado del selector de registros con, por estudiante: comentario, **Publicar** (a tutores legales), **Compartir** y **Evaluación** (con las opciones del selector nativo cuando está disponible en la página).

## Guardado en sesión

- Los cambios se guardan automáticamente en `sessionStorage` al editarlos y al alternar entre pestañas; se conservan mientras la pestaña permanezca abierta (incluso recargando).
- **Guardar comentarios en sesión** fuerza el guardado y muestra un resumen.
- **Limpiar comentarios de sesión** borra todo lo guardado pidiendo confirmación previa; no envía nada a Séneca.

## Pegar y guardar

En la vista **Individual**, el botón **Pegar desde planilla y guardar**, justo a la derecha del selector de alumno, rellena el formulario del alumno actual con su comentario, casillas y evaluación y lo envía con la función nativa `aceptar()` de Séneca. Avisa si no hay observación guardada para ese alumno o si no existe `aceptar` (en ese caso el texto queda pegado y puedes pulsar el botón original de guardado).

## Navegación entre alumnos

- Si el formulario tiene cambios sin guardar (edición o borrado, detectados con `combCheckSum()`) al pulsar alumno anterior/siguiente, se guardan con `aceptar()` y, tras la recarga, la navegación continúa en la dirección elegida.
- Si el formulario sigue con cambios tras guardar, se detiene con un aviso en lugar de arriesgar perder cambios.
- Con el formulario limpio, la navegación es normal y no muestra el diálogo de «descartar cambios».

## Indicador de cambios pendientes

Los botones de guardado de Séneca (el de tick superior y el flotante inferior, identificados por su icono de check/guardado) muestran un **punto rojo** cuando el formulario tiene cambios sin guardar, detectado con `combCheckSum()`. El punto aparece al editar o borrar y desaparece tras guardar. Nunca se muestra sobre otros iconos de la barra, como el botón `sticky-btn` de fijado (pin), que no guarda nada.

## Contador de caracteres

- Cada caja de texto (planilla y vista Individual) muestra «xx caracteres restantes» sobre el máximo de **2000 caracteres** que valida Séneca al guardar.
- Ámbar cuando quedan 200 o menos; rojo si se supera el límite. Es informativo: no bloquea la escritura.

## Comentarios predefinidos

En la vista **Individual**, debajo del cuadro de texto y del contador, hay un desplegable «Insertar comentario predefinido…» con las opciones agrupadas por categoría. Al elegir una, su texto se pega en el cuadro de observación disparando los eventos `input`/`change` normales (el contador de caracteres y el punto rojo de cambios pendientes se actualizan) y el desplegable vuelve a su estado inicial. En la pestaña **Planilla** el formulario permanece oculto, así que el desplegable no aparece.

Las opciones viven en `data/comentarios_evaluacion.json`: un array de categorías con `categoria` y `opciones` (`id`, `etiqueta`, `texto`). Para añadir o quitar opciones, edita ese JSON y ejecuta `node scripts/build-extension.mjs`: el build incrusta el contenido en el bloque marcado `cuadseneca:comentarios-evaluacion` del userscript raíz y lo sincroniza a la extensión. No se realizan peticiones de red en tiempo de ejecución; la lista queda fijada en el paquete descargado.

En la extensión, la página de opciones (`info.html`) permite editar esa misma lista sin tocar el código: el JSON validado se guarda en `chrome.storage.local` (`cuadseneca-comentarios-evaluacion`) y un script auxiliar de mundo ISOLATED (`scripts/cuadseneca-comentarios-storage.js`) lo publica en la página con `postMessage`; el userscript lo usa en lugar de la lista por defecto y el desplegable se reconstruye al guardar o restaurar. El userscript standalone siempre usa la lista del repo.

## Confirmación de borrado

El borrado de anotaciones se hace en dos pasos sobre el icono de papelera, en lugar del popup nativo de Séneca:

1. Primer clic: el icono se convierte en **✓** y aparece una **X roja** junto al botón.
2. Segundo clic en el ✓: ejecuta el borrado con la lógica original de Séneca.

La **X roja**, un clic fuera del botón o **Escape** cancelan y restauran el icono original. Si la anotación está vinculada a una conducta contraria, se comporta como el original.

## Privacidad y pruebas

- No compartas capturas, archivos ni registros de consola que contengan nombres, identificadores o calificaciones reales de estudiantes.
- Los tests usan datos ficticios. Pruébalo primero con un solo comentario y comprueba en Séneca que se guardaron las observaciones previstas.
