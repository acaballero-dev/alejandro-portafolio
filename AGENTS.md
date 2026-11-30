# Trabajo en este repositorio

## Antes de cambiar archivos

- Leer este archivo y ejecutar `npm run check:sync` desde la raíz. El comando hace `git fetch --prune` y compara la rama local con su rama remota: no modifica archivos ni incorpora cambios automáticamente.
- Si faltan commits remotos y el árbol está limpio, actualizar con `git pull --ff-only` y repetir la comprobación. Si hay trabajo local o las ramas han divergido, conservarlo y resolver la integración sin sobrescribirlo. No usar `reset --hard`, `clean`, un pull forzado ni un push forzado.
- Si no se puede consultar GitHub, explicar que la sincronización no está verificada; no afirmar que se tiene la última versión. No publicar sin comprobar de nuevo el remoto.
- No publicar las ramas históricas locales de desarrollo ni usar `git push --all`: contienen experimentos y material que no pertenece al repositorio público.

## Commits y publicación

- Mensajes en español, breves, concretos y naturales. Ejemplos: `Corrige la carga de las prácticas`, `Añade filtros por asignatura`. Describir el cambio real, sin relleno ni frases automáticas de herramientas.
- Usar la identidad de Git del propietario. Para este repositorio, Alejandro / `242162270+acaballero-dev@users.noreply.github.com`. No falsear fechas, autores ni historial. No añadir atribuciones automáticas de bots.
- Antes de cada commit, revisar `git diff --cached` y ejecutar `npm run check:sync`. Los hooks instalados con `npm run setup:git` también comprueban el remoto antes de commit y push; no saltarlos.
- Comprobar el cambio con `npm run check` cuando afecte al código. No subir tests, sesiones, capturas de desarrollo, volcados de Firebase, archivos de F:, claves privadas, contraseñas o tokens. Respetar `.gitignore` y no forzar archivos ignorados al índice.
- Conservar los archivos de bloqueo de npm para poder instalar la misma versión en otros equipos.
- Al terminar un encargo que incluya publicar, hacer commit, push normal y verificar que el commit remoto corresponde al local. GitHub y Firebase son publicaciones independientes: un push no despliega la web.

## Datos y comportamiento del portafolio

- Preservar artículos, IDs, slugs y alias, privacidad, widgets, simuladores y archivos adjuntos. Respaldar los datos afectados antes de modificarlos.
- Las prácticas y los archivos de los lectores están en Firebase; no incorporarlos a este repositorio público. Los documentos de clase locales se proporcionan por separado en cada equipo.
- Para importar temarios o prácticas, leer `skills/importar-asir/SKILL.md` del checkout actual.
- Mantener el estilo oscuro del blog y completar propiedades con criterio, sin enlaces ni relaciones de relleno.
