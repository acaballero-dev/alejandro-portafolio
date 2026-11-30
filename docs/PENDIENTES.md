# Pendientes del portafolio

Actualizado el 27 de noviembre de 2026. Las cuatro tareas de esta lista están implementadas y publicadas. Se conserva el detalle como historial.

## 1. [x] Navegación unificada entre Blog y Prácticas

- Compartir una misma página y cambiar de sección dinámicamente, evitando cargar otro HTML completo al cambiar entre Blog y Prácticas.
- Conservar los filtros, la navegación atrás/adelante y los enlaces directos.
- Mantener la carga inicial rápida y el contenido público disponible sin esperar a una consulta de Firebase en el navegador.

## 2. [x] Direcciones sin `.html`

- Mostrar rutas públicas limpias, sin la extensión `.html` en la barra del navegador.
- Mantener compatibles los enlaces antiguos y evitar perder sus parámetros o destinos.

## 3. [x] Slugs editables para todas las publicaciones

- Permitir editar el slug de cada práctica, tarea y entrada desde el editor.
- Proponer y asignar slugs descriptivos a las publicaciones ya creadas, según su título y contenido.
- Validar los slugs y evitar duplicados.
- Conservar los identificadores internos y los enlaces anteriores mediante alias o redirecciones, sin alterar el contenido de los artículos.

## 4. [x] Avisos de próximos cursos

- Mostrar «PRÓXIMAMENTE EN 2027» en el apartado de 2.º ASIR, ya que actualmente el propietario cursa 1.º ASIR.
- Mostrar «PRÓXIMAMENTE» en 1.º SMR y 2.º SMR.
- Mantener 1.º ASIR como el curso actual.

Rutas actuales: `/blog`, `/practicas` y `/articulos/slug`. Las 17 publicaciones tienen slug asignado; puede editarse en «URL de la publicación» dentro del editor. Se conservan sus IDs, las URLs anteriores y los alias de slugs al renombrarlos.

La edición por bloques de las páginas de temas también sigue publicada. No quedan tareas pendientes de esta lista.
