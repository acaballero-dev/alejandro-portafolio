# Pendientes del portafolio

Actualizado el 4 de diciembre de 2026.

## En vista previa

### Laboratorio de Python para Lenguajes de marcas

- El canal de Firebase `laboratorio-python` tiene una página de tema con «Abrir laboratorio». El escritorio Debian incluye un explorador de carpetas y una interfaz web para el backend de Thonny.
- Los ejemplos y los archivos `.py` del equipo se abren en pestañas de solo lectura. Se pueden ejecutar, responder a `input()`, detener y descargar.
- Pendiente de la decisión de Alejandro sobre incorporar el laboratorio y los ejercicios de clase al portafolio público.

## Para más adelante

### [ ] Soporte para archivos SQL en el laboratorio

- Reutilizar el explorador para consultar y descargar los `.sql` de Gestión de bases de datos.
- Valorar la ejecución de ejemplos con un motor compatible con el dialecto de cada ejercicio.

## Historial del 27 de noviembre de 2026

### [x] Navegación unificada entre Blog y Prácticas

- Compartir una misma página y cambiar de sección dinámicamente, evitando cargar otro HTML completo al cambiar entre Blog y Prácticas.
- Conservar los filtros, la navegación atrás/adelante y los enlaces directos.
- Mantener la carga inicial rápida y el contenido público disponible sin esperar a una consulta de Firebase en el navegador.

### [x] Direcciones sin `.html`

- Mostrar rutas públicas limpias, sin la extensión `.html` en la barra del navegador.
- Mantener compatibles los enlaces antiguos y evitar perder sus parámetros o destinos.

### [x] Slugs editables para todas las publicaciones

- Permitir editar el slug de cada práctica, tarea y entrada desde el editor.
- Proponer y asignar slugs descriptivos a las publicaciones ya creadas, según su título y contenido.
- Validar los slugs y evitar duplicados.
- Conservar los identificadores internos y los enlaces anteriores mediante alias o redirecciones, sin alterar el contenido de los artículos.

### [x] Avisos de próximos cursos

- Mostrar «PRÓXIMAMENTE EN 2027» en el apartado de 2.º ASIR, ya que actualmente el propietario cursa 1.º ASIR.
- Mostrar «PRÓXIMAMENTE» en 1.º SMR y 2.º SMR.
- Mantener 1.º ASIR como el curso actual.

En esa revisión, las 17 publicaciones tenían slug asignado y editable en «URL de la publicación». Se conservaron los IDs, las URLs anteriores y los alias. La edición por bloques de páginas de temas también estaba publicada.
