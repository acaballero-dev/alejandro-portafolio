# Alejandro Caballero · Portafolio

Este es el repositorio oficial de mi portafolio y de las herramientas que utilizo para publicar mis prácticas de ASIR.

**[Ver el portafolio](https://alejandro-portafolio.web.app/)** · [Blog](https://alejandro-portafolio.web.app/blog) · [Prácticas](https://alejandro-portafolio.web.app/practicas)

La web reúne mis proyectos, lo que voy aprendiendo y los trabajos de clase. Incluye un editor por bloques, importación de documentos ODT, páginas de temas personalizables y un simulador de prácticas con terminal.

Está hecha con HTML, CSS y JavaScript. El editor utiliza Tiptap; Firebase se encarga del alojamiento, los artículos, los archivos y la autenticación.

## Trabajar desde otro equipo

Necesitas Git y Node.js 22 con npm. Para desplegar, también necesitas Firebase CLI y acceso al proyecto de Firebase.

```bash
git clone https://github.com/acaballero-dev/alejandro-portafolio.git
cd alejandro-portafolio
npm ci
npm --prefix functions ci
npm run setup:git
git config --local user.name "Alejandro"
git config --local user.email "242162270+acaballero-dev@users.noreply.github.com"
npm run check:sync
npm run check
```

`npm run build` genera `public/`. `npm run check` comprueba la compilación de la web y de las plantillas del servidor. Las dependencias y los archivos generados se reconstruyen en cada equipo; no se suben a GitHub.

Los artículos, sus comentarios y los archivos adjuntos siguen en Firebase. No dependen de este ordenador. Los ODT y PDF de tu carpeta de clase no se sincronizan con GitHub: tendrás que tenerlos disponibles por separado cuando quieras importarlos.

## Flujo de trabajo

Antes de editar, ejecutar `npm run check:sync`. Si hay cambios remotos y no hay trabajo local pendiente, usar `git pull --ff-only`.

Después de revisar y compilar los cambios:

```bash
git add ruta/del/archivo
git diff --cached
git commit -m "Describe el cambio en español"
git push
```

`npm run setup:git` instala las comprobaciones previas a commit y push en cada clon. Si no puede comprobarse el remoto o la rama está atrasada, la operación se detiene para evitar sobrescribir trabajo de otro equipo. Las reglas para los asistentes están en [AGENTS.md](AGENTS.md).

## Publicar en Firebase

Un commit en GitHub no despliega la web automáticamente. Para publicar:

```bash
npm install --global firebase-tools
firebase login
firebase deploy --only hosting
```

Si también has modificado el servidor:

```bash
firebase deploy --only functions
```

Los cambios de reglas se publican expresamente con `firebase deploy --only firestore:rules,storage`.

La configuración web de Firebase que utiliza el navegador es pública y no concede permisos de administrador. El acceso se protege con autenticación y reglas de Firestore y Storage. Las contraseñas, claves privadas, sesiones, respaldos, tests y capturas de desarrollo quedan fuera de este repositorio.

## Código principal

- `index.html`, `blog.html`, `articulo.html`, `css/` y `js/`: web y lectores.
- `editor-beta/`: editor actual e importación ODT.
- `previews/topic-pages/`: código que también genera el editor real de páginas de temas; el nombre del directorio es histórico.
- `functions/`: renderizado público y operaciones del servidor.
- `scripts/`: compilación y comprobaciones de Git.
- `skills/importar-asir/`: procedimiento de importación de prácticas.

El editor anterior se conserva en el código y la compilación genera `editor-anterior.html` para poder consultarlo.
