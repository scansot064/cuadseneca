# Planilla de calificaciones

Userscript: [`seneca-grade-spreadsheet.user.js`](../seneca-grade-spreadsheet.user.js) — versión 1.7.0.

## Qué hace

Añade las pestañas **Vista individual** y **Planilla completa** dentro de la propia ventana de calificación de Séneca, evitando ventanas superpuestas. La tabla muestra estudiantes en filas (con columna fija de nombres), criterios en columnas —identificados por el código breve del criterio— y una casilla de nota por cada combinación de estudiante y criterio.

## Uso

1. Abre en Séneca la ventana de calificación de la actividad.
2. Cambia a la pestaña **Planilla completa** en la parte superior de la ventana.
3. Antes de cargar, marca **Permitir valores < 1** si corresponde a la clase. Sin marcar, se admiten notas de 1 a 10; marcada, de 0 a 10. Las casillas vacías se permiten. Se admite coma o punto decimal.
4. Pulsa **Cargar alumnado** y espera a que el script recorra la lista y cargue todas las notas. El progreso se muestra en la parte superior.
5. Si un criterio se puntúa sobre un máximo distinto de 10, introduce ese máximo en **Máx.** en el encabezado de su columna. Cada criterio tiene su propio máximo; déjalo vacío para introducir notas directamente sobre 10.
6. Edita las casillas necesarias. En las columnas con un máximo indicado, introduce una puntuación entre 0 y ese máximo: al salir de la casilla se convierte a una nota sobre 10 con dos decimales (por ejemplo, 2 de 3 se convierte en 6,67 y 5 de 7 en 7,14). Si la clase no permite notas inferiores a 1, el resultado mínimo es 1. La casilla muestra la nota convertida; las notas ya cargadas o convertidas no se vuelven a convertir. Para introducir otra nota, escribe la puntuación original de nuevo.
7. Al salir de una casilla, la planilla valida todas las notas de esa fila y autoguarda los cambios válidos del estudiante mediante Séneca. Los autoguardados se procesan de uno en uno. Si alguna nota de la fila no es válida, se marca y no se guarda la fila hasta corregirla. Cada máximo indicado debe ser un número mayor que 0.
8. Opcionalmente, pulsa **Copiar 1.ª nota a vacías** para copiar, en cada fila, la nota no vacía de la primera columna solo a las celdas vacías de las demás columnas. Los valores existentes se respetan; las notas copiadas se validan y se autoguardan estudiante por estudiante.
9. Para borrar todas las notas de todos los estudiantes y criterios, pulsa **Borrar todas las notas** y confirma el aviso. El borrado se guarda en Séneca estudiante por estudiante y no se puede deshacer desde la planilla; verifica que realmente quieres eliminar las calificaciones antes de confirmar.

Los códigos de criterio muestran el nombre completo al pasar el puntero sobre el encabezado.

## Cómo guarda

La planilla no envía una petición masiva propia. Para cargar y guardar, llama a la navegación de Séneca y usa su flujo de guardado **estudiante por estudiante**. Al cargar la tabla, se vuelve a enviar la calificación actual de cada estudiante sin cambios. Los autoguardados se serializan para evitar solicitudes simultáneas.

No cierres la ventana de calificación durante la carga o el guardado. Si se interrumpe una operación, lee el mensaje de estado y verifica en Séneca qué notas se guardaron antes de reintentarlo; no asumas que una operación interrumpida fue revertida. Para reintentar el autoguardado de una fila, entra y sal de una de sus casillas. Las notas inferiores a 1 deben habilitarse con la casilla antes de cargar una clase que ya las contenga.

## Privacidad y compatibilidad

Los nombres, identificadores y notas se leen de la página actual y se mantienen en memoria mientras la planilla está abierta. El script depende de funciones y elementos internos de Séneca, por lo que un cambio del sitio puede interrumpir la carga o el guardado.
