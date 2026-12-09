# Mi portafolio | Alejandro Caballero

[![Visitar portafolio](https://img.shields.io/badge/Visitar_portafolio-18181b?style=for-the-badge&logo=googlechrome&logoColor=white)](https://alejandro-portafolio.web.app/)
[![Blog](https://img.shields.io/badge/Blog-18181b?style=for-the-badge&logo=markdown&logoColor=white)](https://alejandro-portafolio.web.app/blog)
[![Prácticas](https://img.shields.io/badge/Prácticas_ASIR-18181b?style=for-the-badge&logo=gnubash&logoColor=white)](https://alejandro-portafolio.web.app/practicas)

Buenas! Soy Alejandro Caballero, de Dos Hermanas (Sevilla). Vengo de estudiar SMR y actualmente estoy cursando 1º de ASIR.

Este es el repositorio de mi portafolio personal, donde voy subiendo los proyectos que hago por mi cuenta, las prácticas de clase y algunas cosas que me parecen interesantes del mundo de la informática.

La idea era tener una web en la que enseñar lo que hago, pero al final he acabado dedicándole bastante más tiempo del que pensaba. Poco a poco le he ido metiendo funcionalidades y ha terminado siendo un proyecto en sí mismo.

## ¿Qué hay en la web?

- **Portafolio:** quién soy, qué estudio y los proyectos en los que he trabajado.
- **Blog:** tutoriales, experiencias y cosas que voy aprendiendo por mi cuenta.
- **Prácticas:** trabajos de clase organizados por curso, asignatura y tema, con buscador.
- **Simulador de prácticas:** un entorno con terminal para trabajar con ejercicios interactivos.
- **Laboratorio de Python:** para escribir y ejecutar código desde el propio navegador.

## Lo que hay detrás

Una de las partes a las que más importancia le doy es a cómo se publica el contenido. No quería tener que estar creando un HTML nuevo cada vez que quisiera subir una práctica o escribir un artículo.

Para eso he ido montando un editor de contenidos con bloques, tablas, imágenes, código e importación de documentos ODT. También puedo personalizar las páginas de los temas y organizar el contenido por asignaturas.

La web utiliza Firebase para gestionar los artículos, los archivos, la autenticación y el alojamiento. Parte del contenido público se sirve mediante Cloud Functions.

## Tecnologías que utilizo

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat-square&logo=firebase&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)

| Tecnología | Para qué la utilizo |
| --- | --- |
| HTML, CSS y JavaScript | Interfaz y funcionamiento de la web. |
| Firebase Hosting | Alojamiento. |
| Cloud Firestore | Artículos y otros datos. |
| Firebase Auth y Storage | Autenticación y archivos. |
| Cloud Functions | Lógica de servidor y renderizado de contenido público. |
| Tiptap | Editor de contenidos. |
| Pyodide | Ejecución de Python en el navegador. |
| Node.js y esbuild | Scripts y compilación del proyecto. |

## Algunos de mis proyectos

| Proyecto | Descripción |
| --- | --- |
| [PibesAPP](https://pibesapp.web.app/) | Una aplicación que empecé para mi equipo de fútbol con mis amigos y que permite gestionar convocatorias, resultados y estadísticas. |
| [Blindaje Nails](https://blindaje-nails.web.app/) | Una web de reservas con calendario y panel de administración para un negocio local. |
| [Servicios web locales](https://alejandro-servicios-web.web.app/) | Una iniciativa para ofrecer páginas web y sistemas de reservas a pequeños negocios. |

## Organización del repositorio

```text
├── assets/                 Recursos de la web
├── css/                    Estilos
├── js/                     Lógica del frontend
├── editor-beta/            Editor de contenidos
├── laboratorio-python/     Laboratorio de Python
├── previews/topic-pages/   Editor y páginas de temas
├── functions/              Cloud Functions
├── scripts/                Compilación y utilidades
├── docs/                   Documentación
├── skills/importar-asir/   Proceso de importación de prácticas
├── firebase.json           Configuración de Firebase
├── firestore.rules         Reglas de Firestore
└── storage.rules           Reglas de Storage
```

## Sobre el desarrollo

Este proyecto sigue en desarrollo. Voy añadiendo cosas conforme las necesito o se me ocurren ideas nuevas, y seguramente haya partes del código que termine cambiando más adelante.

Si encuentras algún fallo o tienes alguna idea para mejorar la web, puedes abrir una [issue](https://github.com/acaballero-dev/alejandro-portafolio/issues).

## Contacto

Puedes encontrarme en [GitHub](https://github.com/acaballero-dev) o contactar conmigo desde [mi portafolio](https://alejandro-portafolio.web.app/#contacto).

---

Gracias por pasarte por aquí y echarle un vistazo al proyecto :)
