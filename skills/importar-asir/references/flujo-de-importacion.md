# Preparar y publicar una importación

## Preparación antes del editor

Reunir primero los materiales y preparar un inventario local con destino real, fuente, nombre, tamaño, SHA-256, descripción, emoji y propiedades. Los materiales, respaldos y registros pertenecen a carpetas ignoradas o temporales; no al repositorio público. Conservar los originales del usuario. Si pide borrar las copias temporales, hacerlo después de verificar la publicación.

Usar código para extraer texto, tablas, metadatos y archivos de los ODT/PDF, construir los enunciados y comprobar los resultados. Reservar la interfaz para los pasos que necesitan la sesión, el importador y el guardado reales. No dedicar ciclos a volver a buscar fuentes ya identificadas.

Para respaldar el catálogo y los diseños públicos sin depender de una sesión, la respuesta HTML de `/practicas` contiene los JSON `practice-catalog` y `practice-page-layouts`. Las publicaciones públicas pueden consultarse con Firestore REST `documents:runQuery`, filtrando `isPrivate == false`. Esto es lectura: las escrituras conservan la autenticación y las comprobaciones de versión del editor.

Moodle determina la unidad de cada tarea. Una carpeta local puede estar mal situada: en Hardware, «Placa base y microprocesador» pertenece a la unidad 2 aunque se encuentre dentro de la carpeta de la unidad 1. No mover ni duplicar los originales para corregir su clasificación pública.

## Comprobar pendientes con /actualizar

1. Abrir `Registro de actividades ASIR.txt` y los informes locales de importaciones anteriores. Inventariar las asignaturas que figuran en el registro, incluidas las carpetas de temas que todavía no figuren. Si Moodle tiene sesión, consultar su índice para confirmar los temas y localizar enunciados o recursos que todavía falten en el USB. Señalar qué fuentes se pudieron consultar.
2. Contrastarlo con el catálogo y los diseños públicos de `/practicas`, y con las fichas públicas afectadas. Una carpeta con trabajos o materiales de clase puede ser un **tema pendiente** aunque no tenga prácticas. Si el tema ya aparece en el catálogo, distinguir los temas vacíos de los ya publicados con material pendiente. Mostrar aparte los temas y prácticas en curso. Omitir del informe los encargos aplazados y las condiciones de sus futuras subidas. La existencia de un PDF, ODT o enunciado local por sí sola no indica que una práctica esté terminada. Si solo se conoce el nombre de la carpeta, señalar que falta confirmar si el tema se ha dado.
3. Buscar **actividades pendientes** y **archivos pendientes** por separado. Identificar las actividades por su carpeta de origen, slug o título. Para los archivos del temario revisar los bloques de recursos y para las prácticas revisar el enunciado, el PDF de entrega y los adjuntos (por ejemplo, SQL o ZIP). También puede faltar un archivo de una actividad que ya está publicada. Si hay un enunciado en ODT y falta su PDF, anotar que queda por exportar y adjuntar. Cuando Alejandro confirme que el ejercicio se hizo sin enunciado independiente, dejar el campo vacío y omitirlo de los pendientes. Consultar las excepciones registradas a continuación.
4. Reutilizar las huellas SHA-256 registradas. Usar el nombre y el tamaño para buscar candidatos y comparar los bytes o la huella si el nombre cambió, si hay dos versiones o si queda una duda. Para un archivo local que podría estar en un ZIP publicado, revisar sus miembros. Un duplicado con otro nombre cuenta como publicado en el destino donde ya está. Una versión diferente merece revisión antes de sustituir la anterior.
5. Presentar los pendientes en una tabla con el curso, asignatura o tema, lo que falta y dónde está el material si se conoce. Dar una fila propia a los adjuntos pendientes de una práctica si eso ayuda a localizarla. Mostrar aparte lo que sigue en curso. Incluir una duda de identificación o una fuente inaccesible solo si impide decidir qué falta. Excluir los materiales descartados por Alejandro en el registro, exámenes, archivos privados, copias temporales y fuentes locales destinadas únicamente a la edición. Conservar la política de adjuntos de la skill. Esta revisión se limita a leer y comparar.

### Prácticas que no tienen enunciado

Alejandro confirmó que estas dos actividades de 1.º ASIR, Gestión de bases de datos, se hicieron en clase sin un documento de enunciado independiente. Conservar su ficha sin enunciado en futuras revisiones e importaciones.

- Tema 2, **Vuestras tablas de funciones** (`tablas-de-funciones-sql`).
- Tema 3, **Comparativa de modificaciones de tablas** (`comparativa-modificaciones-de-tablas`).

## Importar lote ASIR

Preparar el manifiesto y ejecutar `python3 skills/importar-asir/scripts/preparar-lote.py MANIFIESTO.json CARPETA_DE_ARCHIVOS LOTE.zip` desde la raíz del repositorio. El script local empaqueta `lote.json` y los archivos referenciados. Abrir **Importar lote ASIR** en el editor, elegir el ZIP y revisar los títulos, descripciones, propiedades y archivos de la vista previa.

El manifiesto de versión 1 indica `courseId`, `subjectId`, las etiquetas predeterminadas en `tagIds` y los listados `practices` y `pages`. Una práctica nueva incluye `topic` como número, `title`, `slug`, `description`, `icon`, `afterIndex`, la ruta del ODT en `source`, la imagen elegida en `cover`, el PDF del enunciado en `statement` y las rutas de `attachments`. Puede indicar etiquetas propias en `tagIds` y la ficha en `properties`. Revisar la imagen antes de empaquetar el lote.

En `properties` usar `status`, `difficulty`, `effort`, `academicYear`, `workMode`, `collaborators`, `objective`, `requirements`, `environment`, `tools`, `competencies` y `checkedAt` según lo que conste. Las propiedades propias van en `custom` con `id`, `name`, `type` y `value`. Reutilizar `custom_autor` («Autor», `text`), `custom_fecha_documento` («Fecha del documento original», `date`) y `custom_paginas_pdf` («Páginas del PDF original», `number`). Indicar en `order` los IDs de los campos en el orden de lectura, y usar `related` y `resources` para relaciones y recursos útiles. Verificar los avisos de campos pendientes de la vista previa.

Para una práctica terminada, usar `status: "done"`. La dificultad se indica con `basic`, `intermediate` o `advanced`, y la modalidad con `individual` o `team`. Las fechas usan `AAAA-MM-DD`. `related` contiene IDs internos de prácticas publicadas y `resources` contiene objetos con `label` y `url`.

Una página indica `topic`, `columns`, `layout` y sus `resources`, cada uno con `title` y `file`. En `design` se puede ajustar el ancho, el icono del tema, el alto y la separación de tarjetas, qué datos muestran y el estilo de los archivos. Comprobar la vista previa antes de pulsar «Publicar el lote».

Para completar una práctica publicada, indicar `updateMetadata: true`, su `topic`, `title`, `slug` y las partes que cambien entre `description`, `properties` y `tagIds`. Se puede usar `pages: []`. Esta opción usa la versión leída al abrir el lote. Conserva el ID, el contenido, los archivos, la portada y el slug. Las propiedades propias existentes se conservan cuando sus IDs quedan fuera del lote. Tras publicarlo, comparar la ficha y la descripción públicas con la vista previa.

## Descargas y enlaces de Moodle

- Entrar al curso guardado en la skill y hacer un inventario de la unidad. Distinguir recursos, enunciados, entregas y cuestionarios antes de descargar.
- «Archivo» no significa necesariamente PDF: en Hardware hay un vídeo MP4 de RAM y un PDF de RAM con títulos muy parecidos. Comprobar el tipo real. No descargar vídeos.
- Para un PDF que se abre en el visor, tomar la URL `pluginfile.php` observada y solicitar su descarga con `forcedownload=1`. Esperar a que termine, comprobar el encabezado PDF y conservar sus bytes. No encadenar intentos de descarga del visor que no producen un archivo.
- Las páginas de tipo URL muestran el enlace externo final. Copiar ese destino, sin descargar el vídeo o la web y sin publicar el intermediario de Moodle.
- El widget Archivo y los adjuntos admiten como máximo **8 MiB** por archivo. El manual `mb_manual_h410m-s2h-v3_e_1101_v3.pdf` ocupa 10.526.875 bytes: conservarlo localmente y usar el enlace público verificado de Gigabyte cuando no pueda adjuntarse. No recomprimir ni sustituir el original para sortear el límite.

## Fuentes de las prácticas y enunciados

Comprobar que el ODT contiene el trabajo realizado. El archivo `TareaWake-on-LAN.odt` es el enunciado del profesor, no la práctica de Alejandro y Claudia. El trabajo está en su PDF entregado. Si falta el ODT del trabajo, recuperar de ese PDF el texto y sus capturas, después de la portada y el índice, como contenido nativo editable. Guardar la procedencia en el registro local y adjuntar siempre el PDF original. No resolver ni reescribir la actividad.

Para obtener un enunciado de una página de Moodle, conservar también listas, enlaces y tablas o imágenes del enunciado: extraer solo los párrafos puede omitir todas las preguntas de una lista. Usar la plantilla indicada en la skill, adaptar los encabezados de asignatura si contienen datos antiguos y renderizar todas las páginas del PDF exportado. No copiar al blog los encabezados de otra asignatura que arrastre una plantilla.

## Editor y publicación

Para elegir portadas, comparar las imágenes candidatas al tamaño de una tarjeta. En Hardware funcionaron la salida de `ethtool` de la propia entrega y una foto de las manos colocando la CPU en el zócalo. Si el trabajo es escrito y describe un fallo, también se puede reproducir ese síntoma en una máquina virtual y capturar la pantalla real. Registrar en el informe qué imagen procede de la entrega, cuál se tomó después y la fuente y licencia de cualquier foto externa.

Al sustituir únicamente una portada, abrir la entrada existente por su ID. Comparar después sus campos con el respaldo: los cambios esperados son `coverImage` y `updatedAt`. Si una pestaña abierta sigue mostrando la portada anterior, recargar la URL pública del tema antes de repetir la subida.

Usar `/editor` y `/paginas/` con la barra final. Se pueden abrir directamente las páginas de temas mediante `?subject=<id real>&topic=<id real>`; tomar esos IDs del catálogo, sin adivinarlos.

1. Abrir una entrada nueva antes de importar otro documento. Importar después del índice y esperar a que terminen las imágenes. El importador genera un borrador nuevo: registrar su URL real y terminar ese borrador antes de crear otro.
2. Completar la clasificación, el emoji y las propiedades respaldadas por el trabajo. No asumir que una nueva importación hereda la ficha anterior. Comprobar las propiedades que ya existen antes de añadirlas otra vez. Para resolver dudas de formato, consultar otras prácticas publicadas de Alejandro: tomar su presentación como referencia, sin copiar datos ajenos ni arrastrar errores. En `effort`, usar «4 horas» o «15 minutos», sin «aprox.» ni coletillas, incluso cuando se haya estimado con la autorización ya dada; la procedencia de la estimación puede quedar en el informe local.
3. En una subida por navegador, iniciar la espera del selector **antes** de pulsar el botón, seleccionar el archivo por ruta absoluta y esperar a que aparezca su enlace guardado. Rellenar el campo o ver «Subiendo» no confirma la subida.
4. Seleccionar explícitamente el bloque nuevo antes de personalizarlo y comprobar que el panel corresponde a ese bloque. Verificar los enlaces en el contenido renderizado: una URL visible en el campo no prueba que haya llegado al borrador.
5. Guardar la práctica con el servidor y esperar a «Entrada guardada» y a su URL con ID. El guardado reserva el slug. Publicar la página del tema aparte y comprobar la URL pública con JavaScript activado.

Para revisar móvil, abrir la ruta real `/practicas?curso=…&asignatura=…&tema=…`: una copia HTML con otro nombre puede inicializar la pestaña Blog y dejar las prácticas ocultas. Comprobar todos los temas y las vistas «Todos», también a 320 px; las comprobaciones del HTML del servidor no sustituyen esta revisión. Verificar tarjetas, nombres largos, PDF, botones y tablas, sin desplazamiento horizontal de la página. En tarjetas PDF verticales, no aplicar el salto de fila de los archivos horizontales: `flex-wrap: wrap` puede mandar los botones a otra columna.

Abrir cada tema con «Actividades» y las tarjetas automáticas. Añadir una frase solo si da contexto que haga falta. Los PDF y enlaces van después. Para los estilos configurables de recursos, mantener la fila clásica como opción y comprobar también la vista elegida en móvil. Para los PDF y enlaces de Hardware, Alejandro prefiere «Solo icono y nombre»: únicamente el PNG del PDF (o el icono del enlace) y el nombre debajo, sin recuadro, fondo, metadatos, dominio, descripción ni botones. Se abre pulsando el icono o el nombre.

Un cambio en Firebase no queda publicado por hacer un commit, y hacer un commit no hace push por sí mismo. Informar por separado del estado de datos, código, commit y despliegue. Si una operación falla, revisar la evidencia y usar una alternativa concreta; no repetir durante minutos el mismo intento ni afirmar que el trabajo está terminado sin abrir el resultado.
