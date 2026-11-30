# Alejandro Caballero · Portafolio

Este es el repositorio oficial de mi portafolio y de las herramientas que utilizo para publicar mis prácticas de ASIR.

**[Ver el portafolio](https://alejandro-portafolio.web.app/)** · [Blog](https://alejandro-portafolio.web.app/blog) · [Prácticas](https://alejandro-portafolio.web.app/practicas)

La web reúne mis proyectos, lo que voy aprendiendo y los trabajos de clase. Incluye un editor por bloques, importación de documentos ODT, páginas de temas personalizables y un simulador de prácticas con terminal.

Está hecha con HTML, CSS y JavaScript. El editor utiliza Tiptap; Firebase se encarga del alojamiento, los artículos, los archivos y la autenticación.

## Código principal

- `index.html`, `blog.html`, `articulo.html`, `css/` y `js/`: web y lectores.
- `editor-beta/`: editor actual e importación ODT.
- `previews/topic-pages/`: código que también genera el editor real de páginas de temas; el nombre del directorio es histórico.
- `functions/`: renderizado público y operaciones del servidor.
- `scripts/`: compilación y comprobaciones de Git.
- `skills/importar-asir/`: procedimiento de importación de prácticas.

El editor anterior se conserva en el código y la compilación genera `editor-anterior.html` para poder consultarlo.
