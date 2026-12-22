# Cuaderno Séneca - Mejoras para Chrome

Extensión local no oficial que reúne seis mejoras de Séneca. No necesita Tampermonkey ni un servidor propio.

## Instalar en Chrome

1. Abre `chrome://extensions` y activa **Modo de desarrollador**.
2. Selecciona **Cargar descomprimida** y elige esta carpeta, la que contiene `manifest.json`.
3. Abre o recarga Séneca. Pulsa el icono de la extensión para activar o desactivar funciones; después recarga Séneca.
4. Desactiva las versiones de Tampermonkey de estas funciones para evitar que se ejecuten dos veces.

El punto verde del icono indica que al menos una función está activada; los cambios se aplican al recargar Séneca. La página **Información y privacidad** está disponible desde la ventana de la extensión.

La planilla de calificaciones está activada inicialmente, salvo que se haya desactivado antes. Su flujo original guarda notas al recorrer el alumnado, incluso cuando no se editaron. Comprueba los resultados en Séneca.

## Actualización local

Después de modificar archivos, pulsa **Actualizar** en `chrome://extensions` y recarga Séneca. Esta instalación descomprimida no recibe actualizaciones automáticas; para distribuirlas habrá que publicar la extensión en Chrome Web Store.

## Datos y limitaciones

La extensión solicita acceso a Séneca y almacena las opciones de funciones en el navegador. Los scripts interactúan con la página y sus flujos existentes, incluidos los de guardado de notas. No se ha añadido ningún servidor externo ni servicio de telemetría. La navegación del cuaderno conserva su preferencia de evaluación en el almacenamiento del sitio.

Los scripts se ejecutan en el contexto de la página porque algunos usan funciones de Séneca. Los cambios de Séneca pueden afectar a la extensión. Antes de usarla con datos reales, prueba las funciones y valida cuidadosamente el guardado de calificaciones. El proyecto no está afiliado a la Junta de Andalucía.

## Licencia

El proyecto utiliza la [PolyForm Noncommercial License 1.0.0](../LICENSE). Consulta sus términos antes de utilizarlo o distribuirlo.