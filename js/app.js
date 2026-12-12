// Controlador de la Página Principal (One-Page Portfolio)
import('./public-language.js');

class PortfolioApp {
  constructor() {
    this.allPosts = [];
    this.activeFilter = "all";
    this.searchQuery = "";
    this.postsGridEl = document.getElementById("posts-grid");
    this.filterGroupEl = document.getElementById("filter-group");
    this.searchInputEl = document.getElementById("search-input");

    this.init();
  }

  async init() {
    this.bindEvents();
    this.initSpotlight();
    this.initCopyEmail();
    this.initProjectModal();
    this.initTimeline();
    this.renderFilterButtons();

    // Cargar artículos del cuaderno técnico
    await this.loadPosts();
  }

  // Efecto Spotlight interactivo que sigue el cursor del ratón en las tarjetas
  initSpotlight() {
    document.addEventListener("mousemove", (e) => {
      const cards = document.querySelectorAll(".spotlight-card");
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        // Solo calcular si está cerca del viewport
        if (
          e.clientX >= rect.left - 100 &&
          e.clientX <= rect.right + 100 &&
          e.clientY >= rect.top - 100 &&
          e.clientY <= rect.bottom + 100
        ) {
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          card.style.setProperty("--mouse-x", `${x}px`);
          card.style.setProperty("--mouse-y", `${y}px`);
        }
      });
    });
  }

  // Botón para copiar email con un clic y feedback visual
  initCopyEmail() {
    const btn = document.getElementById("btn-copy-email");
    const emailSpan = document.getElementById("contact-email-text");
    if (!btn || !emailSpan) return;

    btn.addEventListener("click", async () => {
      const email = emailSpan.textContent.trim();
      try {
        await navigator.clipboard.writeText(email);
        btn.textContent = "✓ Copiado";
        setTimeout(() => {
          btn.textContent = "Copiar";
        }, 2000);
      } catch (err) {
        window.location.href = `mailto:${email}`;
      }
    });
  }

  renderFilterButtons() {
    if (!this.filterGroupEl || !window.PORTFOLIO_CONFIG) return;
    const tags = window.PORTFOLIO_CONFIG.tags || [];

    this.filterGroupEl.innerHTML = tags
      .map((tag) => {
        const isActive = tag.id === this.activeFilter ? "active" : "";
        return `<button class="filter-btn ${isActive}" data-tag="${tag.id}">${tag.label}</button>`;
      })
      .join("");

    this.filterGroupEl.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.filterGroupEl.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.activeFilter = btn.getAttribute("data-tag");
        this.applyFilters();
      });
    });
  }

  async loadPosts() {
    if (!this.postsGridEl) return;
    this.postsGridEl.innerHTML = `
      <div style="padding: 24px; color: var(--text-muted); font-family: var(--font-mono); font-size: 13.5px;">
        Cargando artículos del laboratorio...
      </div>
    `;

    if (window.blogDataService) {
      const posts = await window.blogDataService.getPosts();
      // Filtrar posts privados para que no salgan en el blog público
      const publicPosts = (posts || []).filter((p) => !p.isPrivate);
      this.allPosts = document.body.dataset.page === 'home' ? publicPosts.slice(0, 3) : publicPosts;
    }
    this.applyFilters();
  }

  applyFilters() {
    if (!this.postsGridEl) return;

    let filtered = [...this.allPosts];

    if (this.activeFilter !== "all") {
      filtered = filtered.filter((p) => p.tag === this.activeFilter);
    }

    if (this.searchQuery.trim() !== "") {
      const q = this.searchQuery.toLowerCase();
      filtered = filtered.filter((p) => {
        const matchTitle = (p.title || "").toLowerCase().includes(q);
        const matchTag = (p.tag || "").toLowerCase().includes(q);
        const matchBlocks = (p.blocks || []).some((b) => {
          return (b.text || "").toLowerCase().includes(q) || (b.code || "").toLowerCase().includes(q);
        });
        return matchTitle || matchTag || matchBlocks;
      });
    }

    if (window.blogRenderer) {
      window.blogRenderer.renderList(filtered, this.postsGridEl);
    }
  }

  bindEvents() {
    // Búsqueda en tiempo real si el input existe
    if (this.searchInputEl) {
      this.searchInputEl.addEventListener("input", (e) => {
        this.searchQuery = e.target.value;
        this.applyFilters();
      });
    }
  }

  // Controlador de las cartas detalladas de proyectos (Modal interactivo estilo Notion)
  initProjectModal() {
    const PROJECTS_DATA = {
      pibesapp: {
        icon: "⚽",
        title: "PibesAPP",
        tag: "App para partidos de fútbol",
        status: "En uso cada semana",
        statusClass: "notion-pill-green",
        image: "assets/projects/pibesapp-cover.png",
        properties: [
          { name: "Estado", valueHtml: `<span class="notion-pill notion-pill-green">● En uso por mi equipo</span>` },
          { name: "Web online", valueHtml: `<a href="https://pibesapp.web.app" target="_blank" rel="noopener" style="color: #38bdf8; text-decoration: underline; font-weight: 600;">pibesapp.web.app ↗</a>` },
          { name: "Modo Demo", valueHtml: `<a href="https://pibesapp.web.app/?preview=equipofc" target="_blank" rel="noopener" style="color: #38bdf8; text-decoration: underline; font-weight: 600;">Probar demo con Equipo FC ⚽</a>` },
          { name: "Para qué sirve", valueHtml: `<span class="notion-pill notion-pill-blue">Organizar partidos y convocatorias</span>` },
          { name: "Tecnologías", valueHtml: `
            <span class="notion-pill notion-pill-gray">JavaScript</span>
            <span class="notion-pill notion-pill-gray">Firebase Firestore</span>
            <span class="notion-pill notion-pill-gray">Firebase Auth</span>
            <span class="notion-pill notion-pill-gray">PWA (Móvil)</span>
          ` },
          { name: "Instagram", valueHtml: `<a href="https://www.instagram.com/mi.vestuario.app/" target="_blank" rel="noopener" style="color: #38bdf8; text-decoration: underline; font-weight: 600;">@mi.vestuario.app ↗</a>` },
          { name: "Desarrollo", valueHtml: `La he programado yo con asistentes de IA que me han ayudado` }
        ],
        callout: {
          icon: "💡",
          text: "La hice porque en mi equipo de fútbol era un coñazo organizar los partidos cada domingo por WhatsApp. Al final la acabamos usando todas las semanas y ahora se la estoy preparando a otros clubes de la zona. Puedes probarla ahora mismo en modo demo con el equipo «Equipo FC» sin tener que iniciar sesión."
        },
        metrics: [
          { num: "+30", label: "Jugadores que la usan" },
          { num: "1 clic", label: "Para confirmar asistencia" },
          { num: "0€", label: "Gasto en servidores" },
          { num: "Móvil", label: "Instalada como app" }
        ],
        blocks: [
          {
            title: "Por qué me puse a hacerla",
            paragraphs: [
              "Juego al fútbol con mis amigos en un equipo que llamamos <strong>PIBES FC</strong>. El problema de siempre era organizar los partidos por el grupo de WhatsApp: ponías el mensaje de quién venía y la gente tardaba dos días en contestar, unos decían que sí y luego se caían una hora antes, y al final nunca sabíamos si éramos suficientes para jugar.",
              "Tampoco teníamos ningún registro de los partidos: los goles que metía cada uno se olvidaban al día siguiente y los piques se quedaban en nada. Así que decidí hacer una web para tenerlo todo ordenado en un solo sitio."
            ],
            quote: "«O hacemos algo para apuntarse con un botón o cada domingo es un lío por el chat» — Esa fue la razón exacta por la que me puse a programarla."
          },
          {
            title: "Qué cosas tiene la aplicación",
            paragraphs: [
              "La fuimos mejorando cada fin de semana según lo que nos hacía falta para los partidos:"
            ],
            checklist: [
              "<strong>Apuntarse con un botón:</strong> Cada jugador entra y pulsa si va, si es duda o si no puede. La lista se ve al momento para todos.",
              "<strong>Ficha del partido:</strong> Ponemos el resultado final, quién ha metido los goles, las asistencias y cómo fue el partido.",
              "<strong>Perfil de cada jugador:</strong> Con su foto, su posición en el campo y los goles y partidos que lleva en la temporada.",
              "<strong>Instalable en el móvil:</strong> Se puede añadir a la pantalla de inicio del teléfono como una app normal (PWA) sin tener que descargarla de ninguna tienda."
            ]
          },
          {
            title: "Cómo funciona por dentro",
            paragraphs: [
              "Está hecha con JavaScript y Firebase. Uso la base de datos de <strong>Firestore</strong> para que cuando alguien pulse que va al partido, se le actualice en la pantalla a los demás al instante sin tener que recargar la página.",
              "Para poder cambiar cosas rápido sin tocar todo el código, separé los colores del equipo, el escudo y los nombres en un archivo de configuración (<code>team-config.js</code>). Así es muy fácil cambiarle la apariencia al equipo si hace falta."
            ]
          },
          {
            title: "Llevar la app a otros equipos",
            paragraphs: [
              "Al ver que a mi equipo le solucionó todo el rollo del WhatsApp, me di cuenta de que a muchos otros equipos de amigos o ligas de barrio les pasa exactamente lo mismo.",
              "Por eso me creé la cuenta de Instagram <a href=\"https://www.instagram.com/mi.vestuario.app/\" target=\"_blank\" rel=\"noopener\" style=\"color: #38bdf8; text-decoration: underline; font-weight: 600;\">@mi.vestuario.app</a> para hablar con clubes locales y prepararles su propia versión personalizada con su escudo, sus colores y sus jugadores."
            ]
          }
        ],
        links: [
          {
            label: "Abrir aplicación ↗",
            url: "https://pibesapp.web.app",
            primary: true
          },
          {
            label: "⚽ Modo Demo (Equipo FC)",
            url: "https://pibesapp.web.app/?preview=equipofc",
            primary: false,
            highlight: true
          },
          {
            label: "Instagram @mi.vestuario.app ↗",
            url: "https://www.instagram.com/mi.vestuario.app/",
            primary: false
          }
        ]
      },

      "blindaje-nails": {
        icon: "💅",
        title: "Blindaje Nails",
        tag: "Web de reservas para salón de uñas",
        status: "En uso por clienta real",
        statusClass: "notion-pill-green",
        image: "assets/projects/blindaje-nails-cover.png",
        properties: [
          { name: "Estado", valueHtml: `<span class="notion-pill notion-pill-green">● Funcionando a diario</span>` },
          { name: "Web online", valueHtml: `<a href="https://blindaje-nails.web.app" target="_blank" rel="noopener" style="color: #38bdf8; text-decoration: underline; font-weight: 600;">blindaje-nails.web.app ↗</a>` },
          { name: "Para qué sirve", valueHtml: `<span class="notion-pill notion-pill-blue">Pedir cita online y organizar la agenda</span>` },
          { name: "Tecnologías", valueHtml: `
            <span class="notion-pill notion-pill-gray">HTML / CSS / JavaScript</span>
            <span class="notion-pill notion-pill-gray">Firebase Firestore</span>
          ` },
          { name: "Cliente", valueHtml: `Salón de manicura en Dos Hermanas (Chaparral)` }
        ],
        callout: {
          icon: "🎯",
          text: "Una web sencilla para que las clientas cojan cita por internet y la dueña no tenga que pasarse el día entero contestando mensajes de WhatsApp mientras está trabajando con las manos ocupadas."
        },
        metrics: [
          { num: "100%", label: "Citas por la web" },
          { num: "0", label: "Citas solapadas" },
          { num: "< 1 min", label: "Para pedir cita" },
          { num: "24h", label: "Abierto para reservar" }
        ],
        blocks: [
          {
            title: "El problema que tenía el negocio",
            paragraphs: [
              "La novia de mi padre tiene un negocio de uñas aquí en Dos Hermanas (Blindaje Nails, en la zona del Chaparral). Su problema era el de mucha gente que trabaja sola: se pasaba el día respondiendo mensajes de WhatsApp de clientas preguntando huecos libres, precios o avisando de cambios de hora a última hora.",
              "Cuando estás trabajando con las manos ocupadas es un rollo tener que parar para mirar la libreta de papel, y al final muchas veces se solapaban citas sin querer o se quedaban huecos vacíos."
            ],
            quote: "«Necesitaba algo que las clientas entendieran rápido sin registros raros y que a ella le permitiera controlar los horarios desde el móvil sin depender de nadie»"
          },
          {
            title: "Cómo lo solucioné",
            paragraphs: [
              "Monté la web dividida en dos partes muy claras:"
            ],
            checklist: [
              "<strong>Web para las clientas:</strong> Eligen el servicio que quieren (acrílico, semipermanente, etc.), ven los días y horas libres, y confirman su cita al momento.",
              "<strong>Bloqueo automático de horas:</strong> En cuanto una persona reserva un hueco, esa hora desaparece del calendario para que nadie más la pueda coger.",
              "<strong>Panel privado en el móvil:</strong> Una pantalla solo para ella donde ve las citas del día, puede anular citas y bloquear las horas que no quiera trabajar."
            ]
          },
          {
            title: "Lo que aprendí con este proyecto",
            paragraphs: [
              "Fue el primer proyecto que hice para una persona real que no tiene ni idea de informática. Aprendí que lo más importante es que todo sea muy sencillo y rápido: el 98% entra desde el móvil, así que los botones tienen que ser grandes, no puede haber formularios largos y tiene que funcionar sin fallos."
            ]
          }
        ],
        links: [
          {
            label: "Visitar web de reservas ↗",
            url: "https://blindaje-nails.web.app",
            primary: true
          }
        ]
      },

      "servicios-web": {
        icon: "🏪",
        title: "Servicios Web Locales (Dos Hermanas)",
        tag: "Propuesta de webs para comercios",
        status: "Iniciativa terminada",
        statusClass: "notion-pill-gray",
        image: "assets/projects/servicios-web-cover.png",
        properties: [
          { name: "Estado", valueHtml: `<span class="notion-pill notion-pill-gray">● Proyecto completado</span>` },
          { name: "Web online", valueHtml: `<a href="https://alejandro-servicios-web.web.app" target="_blank" rel="noopener" style="color: #38bdf8; text-decoration: underline; font-weight: 600;">alejandro-servicios-web.web.app ↗</a>` },
          { name: "Para qué sirve", valueHtml: `<span class="notion-pill notion-pill-blue">Ofrecer webs a negocios de barrio</span>` },
          { name: "Dónde", valueHtml: `Dos Hermanas (Sevilla)` },
          { name: "Idea", valueHtml: `Precio cerrado y sin cuotas mensuales` }
        ],
        callout: {
          icon: "⚡",
          text: "Una idea que tuve para intentar hacer páginas web a pequeños comercios de mi pueblo por un precio cerrado y sin las cuotas mensuales exageradas que les suelen cobrar las agencias."
        },
        metrics: [
          { num: "0€", label: "Cuotas mensuales" },
          { num: "3", label: "Modelos de web preparados" },
          { num: "Local", label: "Enfocado a Dos Hermanas" },
          { num: "Directo", label: "Contacto por WhatsApp" }
        ],
        blocks: [
          {
            title: "Por qué se me ocurrió",
            paragraphs: [
              "Paseando por Dos Hermanas te fijas en que muchos bares, peluquerías o talleres no tienen página web o tienen los horarios de Google mal puestos. Cuando hablas con los dueños, casi todos te dicen lo mismo: que alguna agencia les pedía más de 1.000 euros y encima una cuota fija al mes para siempre por no hacer nada, y a un negocio de barrio eso no le compensa.",
              "Pensé en ofrecerles páginas web claras y directas: 'Pago único, la web es tuya para siempre y no tienes que pagar mensualidades'."
            ],
            quote: "«El pequeño comerciante no quiere que le hables de rollos técnicos: quiere saber si la gente que busca su negocio en el pueblo lo va a encontrar en Google»"
          },
          {
            title: "Lo que preparé",
            paragraphs: [
              "Preparé varias opciones para enseñárselas a los interesados:"
            ],
            checklist: [
              "<strong>Página de presentación:</strong> Explicando las opciones con precios claros (web básica informativa o web con sistema de reservas).",
              "<strong>Anuncios para redes:</strong> Carteles para compartir en grupos de Facebook locales de Dos Hermanas.",
              "<strong>Botón directo de WhatsApp:</strong> Para que cualquier interesado pudiera escribirme sin rodeos ni formularios."
            ]
          },
          {
            title: "La realidad y lo que aprendí",
            paragraphs: [
              "Vender por redes a nivel local fue más difícil de lo que pensaba y no salieron los clientes que esperaba, pero la experiencia me vino genial.",
              "Aprendí a hablar con comerciantes sin usar palabras técnicas raras, a explicar de verdad en qué le ayuda tener una web a su negocio y a entender qué es lo que busca alguien que se gana la vida con su tienda."
            ]
          }
        ],
        links: [
          {
            label: "Ver web comercial ↗",
            url: "https://alejandro-servicios-web.web.app",
            primary: true
          }
        ]
      }
    };

    const modal = document.getElementById("project-modal");
    if (!modal) return;

    const modalTag = document.getElementById("modal-project-tag");
    const modalStatus = document.getElementById("modal-project-status");
    const modalImg = document.getElementById("modal-project-img");
    const modalContainer = document.getElementById("modal-project-container");
    const modalActions = document.getElementById("modal-project-actions");
    const btnClose = document.getElementById("btn-close-project-modal");

    const openProject = (projectId) => {
      const data = PROJECTS_DATA[projectId];
      if (!data) return;

      if (modalTag) modalTag.textContent = data.tag;
      if (modalStatus) modalStatus.textContent = data.status;
      if (modalImg) {
        modalImg.src = data.image;
        modalImg.alt = data.title;
      }

      // Renderizado de documento estilo Notion
      if (modalContainer) {
        const propertiesHtml = data.properties
          .map(
            (p) => `
          <div class="notion-prop-name">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            <span>${p.name}</span>
          </div>
          <div class="notion-prop-value">${p.valueHtml}</div>`
          )
          .join("");

        const metricsHtml = data.metrics
          .map(
            (m) => `
          <div class="notion-metric-card">
            <div class="notion-metric-number">${m.num}</div>
            <div class="notion-metric-label">${m.label}</div>
          </div>`
          )
          .join("");

        const blocksHtml = data.blocks
          .map((b) => {
            let html = `
            <div class="notion-block">
              <h3 class="notion-heading">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
                <span>${b.title}</span>
              </h3>`;

            if (b.paragraphs && b.paragraphs.length) {
              html += b.paragraphs.map((p) => `<p class="notion-p">${p}</p>`).join("");
            }

            if (b.quote) {
              html += `<div class="notion-quote">${b.quote}</div>`;
            }

            if (b.checklist && b.checklist.length) {
              html += `
              <div class="notion-checklist">
                ${b.checklist
                  .map(
                    (item) => `
                  <div class="notion-check-item">
                    <span class="notion-check-box">✓</span>
                    <span>${item}</span>
                  </div>`
                  )
                  .join("")}
              </div>`;
            }

            if (b.workflow && b.workflow.length) {
              html += `
              <div class="notion-workflow">
                ${b.workflow
                  .map(
                    (step, idx) => `
                  <span class="workflow-node">${step}</span>
                  ${idx < b.workflow.length - 1 ? '<span class="workflow-arrow">→</span>' : ""}`
                  )
                  .join("")}
              </div>`;
            }

            if (b.afterParagraphs && b.afterParagraphs.length) {
              html += b.afterParagraphs.map((p) => `<p class="notion-p">${p}</p>`).join("");
            }

            html += `</div>`;
            return html;
          })
          .join("");

        modalContainer.innerHTML = `
          <div class="notion-doc-header">
            <span class="notion-doc-icon-badge">${data.icon}</span>
            <h2 class="notion-doc-title">${data.title}</h2>
          </div>

          <div class="notion-properties-grid">
            ${propertiesHtml}
          </div>

          <div class="notion-callout">
            <span class="notion-callout-icon">${data.callout.icon}</span>
            <div class="notion-callout-text">${data.callout.text}</div>
          </div>

          <div class="notion-metrics-grid">
            ${metricsHtml}
          </div>

          <div class="notion-sections-wrapper">
            ${blocksHtml}
          </div>
        `;
      }

      if (modalActions) {
        if (data.links && data.links.length) {
          modalActions.innerHTML = data.links
            .map(
              (link) => {
                let btnClass = "btn btn-secondary btn-sm";
                if (link.primary) btnClass = "btn btn-primary btn-sm";
                else if (link.highlight) btnClass = "btn btn-highlight btn-sm";
                return `
                <a href="${link.url}" target="_blank" rel="noopener" class="${btnClass}">
                  ${link.label}
                </a>`;
              }
            )
            .join("");
        } else {
          modalActions.innerHTML = "";
        }
      }

      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    };

    this.openProject = openProject;

    const closeProject = () => {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };

    // Eventos de apertura en las tarjetas de proyecto
    document.querySelectorAll(".project-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        // Si el usuario hace clic en un enlace o botón interno de la tarjeta, no abrir el modal
        if (e.target.closest("a, button")) {
          return;
        }
        const id = card.getAttribute("data-project-id");
        if (id) openProject(id);
      });

      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (e.target.closest("a, button")) {
            return;
          }
          e.preventDefault();
          const id = card.getAttribute("data-project-id");
          if (id) openProject(id);
        }
      });
    });

    if (btnClose) {
      btnClose.addEventListener("click", closeProject);
    }

    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeProject();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) {
        closeProject();
      }
    });
  }

  // ==========================================================================
  // TIMELINE / TRAYECTORIA
  // ==========================================================================
  initTimeline() {
    // Imágenes de portada para cada hito (base64 o URLs)
    const COVER_IMAGES = {"eso":"assets/timeline/ies-alvareda.png","smr":"assets/timeline/ies-gonzalo-nazareno.png","servicios":"data:image/jpeg;base64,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","blindaje":"data:image/jpeg;base64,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","asir":"assets/timeline/ies-gonzalo-nazareno.png","pibesapp":"data:image/jpeg;base64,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T1ljpLxJyc0PMx0XrL00Nen3vkpbidqPWg4jUbR5CXnjP+pfIYDTkb/TWycu978Ur3j+KqFNycMre45T48n+lHk9lVJbuUtOjXDpxMVbBe6WpfW09rfJUS9fGliJI331vQ6r3y1OQOYftdxgoGHuPEbH/JvVex2JWsda/iPRuHmI+eQ/6lQWvhtQkvqLzc7q8fdgiEYP1I/qqr8T0IR3KMJy9zx8F8Sz2bNvenury+vyMFJPZ6dxfPWzV0nmIhyg/wATlmbXbspvbOWw2cW6lPepeOQa9TI7qfoF9xlmP2r/APbmI0sUg92orT4zx/v5rC3bK7/ettrrjI6I/wDYs9hn4Dv9Vr622toV1ijFU11fH0bf+o942lvDWpJy8OH37jOi2YdjEhmu1b+kt0HU08J/UNd+84+9/vosPfstut/1DPI2nomdI6SAcsbAO3Tz+q1/abWqhbre7Sq3KXV8vBcEZEqra3ILdXRfPqNooJVdrKyeJJKhRtQSq5BJKqShKrtVbLEkqpKEqNqpIJUIoJUEgqERQSERFACIigBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERSCQVKqp2pBbalVTakgup2qKdqckF9qQVTanatkjBfanaptTtTkjBfanaptNqckF9qdqibU5BffxTaptNpkF9/FNqm02mQW2m1VRtMgttRtRtRtRknBO1G1G1G1GRgnajajajarknBKjahRtQSTtQijagkEqERQSERFACIigBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREUgnalVRSCynartSpILJtVU7QFlO1VNqckF9ptVRTkjBfabVdptTkFt/FN/FV2m0yC2/im1XabTILbUbUbUJkYLbUbUKNqMk4J2o2ijagEqNqNooJwEUbUKCSdqERAERFACIigBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAERFICnahFILIqqdoCVO1CKSCVKqm0GC202o2m1IJ2p2qohBO02oTaAnaKNqNqCSU2oRAERRtQSSo2oRAERFACIigBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREUgKdqEUgsiqp2gJRRtSgCIiEBERAEUbTaEkqNqEQBERAERFACIigBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAf/2Q==","migasa":"assets/timeline/migasa.png"};

    const TIMELINE_DATA = [
      {
        id: 'eso',
        imgKey: 'eso',
        type: 'period',
        category: 'estudios',
        accent: 'yellow',
        side: 'top',
        startDate: '2020-09-01',
        endDate: '2024-06-30',
        kindLabel: 'Estudios',
        activeNow: false,
        dateShort: 'Sep 2020 — Jun 2024',
        title: 'Educación Secundaria (ESO)',
        footerText: 'Dos Hermanas',
        where: 'Dos Hermanas, Sevilla',
        statusText: 'Etapa completada',
        metrics: [
          { num: '4 cursos', lbl: 'Duración etapa' },
          { num: 'Mates, Lengua...', lbl: 'Lo típico' },
          { num: '2020 — 2024', lbl: 'Etapa completada' }
        ],
        callout: 'La ESO normal: mates, lengua, inglés... y en 3º-4º opté por tecnología para ir viendo si me gustaba el tema técnico.',
        story: 'Cuatro cursos de secundaria estándar. Lo típico: mates, lengua, inglés, sociales. En 3º y 4º cogí tecnología y digitalización como optativas y ahí empecé a ver que lo mío tiraba más por lo técnico.',
        bullets: [
          'Asignaturas optativas de tecnología y digitalización en 3º y 4º.',
          'Base de ofimática y primeros contactos con entornos digitales.',
          'Cuatro cursos de educación secundaria antes de continuar estudiando.'
        ],
        stack: ['Mates', 'Lengua', 'Inglés', 'Sociales']
      },
      {
        id: 'smr1',
        imgKey: 'smr',
        type: 'period',
        category: 'estudios',
        accent: 'blue',
        side: 'top',
        cardAnchor: 'start',
        startDate: '2024-09-01',
        endDate: '2025-06-30',
        kindLabel: '1º SMR',
        activeNow: false,
        dateShort: 'Sep 2024 — Jun 2025',
        title: '1º CFGM Sistemas Microinformáticos y Redes',
        footerText: '1º curso completado',
        where: 'Dos Hermanas / Sevilla',
        statusText: 'Aprobado',
        metrics: [
          { num: '1.000 h', lbl: 'Formación técnica' },
          { num: '1 curso', lbl: '2024 — 2025' },
          { num: 'LAN & SO', lbl: 'Administrador de sistemas informáticos en red' }
        ],
        callout: 'Primer curso de SMR: montar equipos, instalar Windows y Linux, montar redes locales y configurar los servicios básicos.',
        story: 'En 1º SMR empecé con la base de hardware y redes. La mayoría era taller: montar y reparar equipos, instalar sistemas operativos, configurar redes locales y los servicios de siempre (DHCP, DNS, usuarios).',
        bullets: [
          'Montaje, diagnóstico y reparación de equipos microinformáticos.',
          'Administración de sistemas operativos monopuesto y en red.',
          'Configuración de redes locales, switches y servicios básicos.'
        ],
        stack: ['Linux Server', 'Windows Server', 'Redes LAN', 'Hardware']
      },
      {
        id: 'smr2',
        imgKey: 'smr',
        type: 'period',
        category: 'estudios',
        accent: 'blue',
        side: 'bottom',
        cardAnchor: 'start',
        cardOffsetX: 26,
        startDate: '2025-09-01',
        endDate: '2026-06-30',
        kindLabel: '2º SMR',
        activeNow: false,
        dateShort: 'Sep 2025 — Jun 2026',
        title: '2º CFGM Sistemas Microinformáticos y Redes',
        footerText: 'Titulado en SMR',
        where: 'Dos Hermanas / Sevilla',
        statusText: 'Titulado',
        metrics: [
          { num: '1.000 h', lbl: 'Formación técnica' },
          { num: '1 curso', lbl: '2025 — 2026' },
          { num: 'FCT', lbl: 'Prácticas en empresa' }
        ],
        callout: 'Segundo curso de SMR: más redes y servicios, seguridad, aplicaciones web y las prácticas de empresa (FCT) en Migasa.',
        story: 'En 2º SMR ya íbamos con más nivel: servicios de red, seguridad y aplicaciones web con sus bases de datos. Lo que más me marcó fue la FCT en Migasa, donde pasé de montar equipos a atender usuarios, tocar Active Directory y Microsoft 365 y resolver incidencias de verdad.',
        bullets: [
          'Servicios de red más avanzados, seguridad y algo de alta disponibilidad.',
          'Aplicaciones web y bases de datos.',
          'La FCT en Migasa: soporte a usuarios, Active Directory, Microsoft 365 y gestión de dispositivos.'
        ],
        stack: ['Linux Server', 'Windows Server', 'Seguridad', 'Active Directory', 'Microsoft 365']
      },
      {
        id: 'practicas-fct',
        imgKey: 'migasa',
        type: 'period',
        category: 'practicas',
        accent: 'teal',
        side: 'top',
        startDate: '2025-02-01',
        endDate: '2025-03-31',
        kindLabel: 'Prácticas · 1º SMR',
        activeNow: false,
        dateShort: 'Feb — Mar 2025',
        title: 'Prácticas en Migasa (1º SMR)',
        footerText: 'Migasa · Dos Hermanas',
        where: 'Migasa · Dos Hermanas',
        statusText: 'Primer periodo',
        metrics: [
          { num: '2 meses', lbl: 'Duración' },
          { num: 'Windows', lbl: 'Equipos listos' },
          { num: 'Software', lbl: 'Instalación' }
        ],
        callout: 'Primer periodo de prácticas en Migasa: preparación de equipos con Windows y programas, todavía sin resolver tickets.',
        story: 'Fue mi primera toma de contacto con un entorno de empresa. Me centré en dejar listos los puestos de trabajo: instalar Windows, configurar el software habitual y comprobar que todo funcionaba antes de entregarlo.',
        bullets: [
          'Preparación de equipos con Windows e instalación de programas.',
          'Configuración y puesta a punto de puestos de trabajo.',
          'Primer contacto con el día a día de un departamento de IT.'
        ],
        stack: ['Windows', 'Instalación de software', 'Puestos de trabajo']
      },
      {
        id: 'servicios-web',
        projectId: 'servicios-web',
        imgKey: 'servicios',
        type: 'point',
        category: 'proyectos',
        accent: 'orange',
        side: 'bottom',
        date: '2025-07-18',
        kindLabel: 'Proyecto local',
        activeNow: false,
        dateShort: '18 jul 2025',
        title: 'Servicios Web Locales (Dos Hermanas)',
        footerText: 'Proyecto finalizado',
        where: 'Dos Hermanas, Sevilla',
        statusText: 'Proyecto finalizado',
        metrics: [
          { num: '0 €/mes', lbl: 'Sin cuotas fijas' },
          { num: '3 modelos', lbl: 'Webs preparadas' },
          { num: 'Local', lbl: 'Trato directo' }
        ],
        callout: 'Iniciativa comercial para ofrecer páginas web sin cuotas mensuales trampa a bares, peluquerías y talleres de barrio.',
        story: 'Preparé tres modelos claros de web y salí a hablar con comercios locales. Aprendí muchísimo sobre cómo explicar tecnología sin tecnicismos a dueños de pequeños negocios.',
        bullets: [
          'Landing comercial propia con precios transparentes de pago único.',
          'Integración directa de contacto rápido por WhatsApp.',
          'Primer contacto real ofreciendo soluciones a negocios locales.'
        ],
        stack: ['Landing Page', 'Firebase', 'Trato Directo'],
        link: { label: 'Ver web comercial ↗', url: 'https://alejandro-servicios-web.web.app' }
      },
      {
        id: 'blindaje-nails',
        projectId: 'blindaje-nails',
        imgKey: 'blindaje',
        type: 'point',
        category: 'proyectos',
        accent: 'purple',
        side: 'top',
        date: '2025-10-05',
        kindLabel: 'Web en uso',
        activeNow: true,
        dateShort: '05 oct 2025',
        title: 'Blindaje Nails',
        footerText: 'En uso real',
        where: 'Negocio en Dos Hermanas',
        statusText: 'En uso real',
        metrics: [
          { num: 'Online', lbl: 'Citas 24/7' },
          { num: 'Tiempo real', lbl: 'Firestore' },
          { num: 'Admin', lbl: 'Panel propio' }
        ],
        callout: 'Web de reservas online con calendario interactivo y panel de administración para ahorrar horas cuadrando citas por WhatsApp.',
        story: 'Desarrollé tanto la parte pública pensada para el móvil de las clientas como el panel interno para gestionar horarios, bloqueos y servicios en tiempo real con Firestore.',
        bullets: [
          'Calendario de citas conectado en tiempo real con Firebase Firestore.',
          'Panel administrativo autónomo para gestionar días libres y reservas.',
          'Interfaz Mobile First usada por clientas reales.'
        ],
        stack: ['Calendario Web', 'Panel Admin', 'Firestore'],
        link: { label: 'Visitar web de reservas ↗', url: 'https://blindaje-nails.web.app' }
      },
      {
        id: 'asir',
        imgKey: 'asir',
        type: 'period',
        category: 'estudios',
        accent: 'blue',
        side: 'bottom',
        startDate: '2026-09-01',
        endDate: null,
        kindLabel: 'Grado Superior',
        activeNow: true,
        dateShort: 'Sep 2026 — Actualidad',
        title: '1º de ASIR (Administrador de sistemas informáticos en red)',
        footerText: 'Cursando ahora',
        where: 'Sevilla',
        statusText: 'En curso',
        metrics: [
          { num: '1º ASIR', lbl: 'Curso actual' },
          { num: 'ISO & PAR', lbl: 'Linux y Redes' },
          { num: 'ClickUp', lbl: 'Documentación' }
        ],
        callout: 'Estudiando Administración de Sistemas Informáticos en Red mientras compagino laboratorio propio, blog técnico y desarrollo de apps.',
        story: 'Profundizando en implantación de sistemas operativos (ISO), planificación y administración de redes (PAR), bases de datos (GBD), fundamentos de hardware y scripting en Bash y PowerShell.',
        bullets: [
          'Administración avanzada de Linux, permisos, redes y direccionamiento.',
          'Diseño y consultas sobre bases de datos relacionales.',
          'Documentación constante de prácticas en ClickUp.'
        ],
        stack: ['ISO (Linux)', 'PAR (Redes)', 'SGBD (SQL)', 'Bash']
      },
      {
        id: 'practicas-migasa-2026',
        imgKey: 'migasa',
        type: 'period',
        category: 'practicas',
        accent: 'grey',
        side: 'bottom',
        startDate: '2026-02-01',
        endDate: '2026-05-31',
        kindLabel: 'Prácticas · 2º SMR',
        activeNow: false,
        dateShort: 'Feb — May 2026',
        title: 'Prácticas en Migasa · Soporte IT (2º SMR)',
        footerText: 'Migasa · 2026',
        where: 'Migasa · Dos Hermanas',
        statusText: 'Periodo completado',
        metrics: [
          { num: '4 meses', lbl: 'Duración' },
          { num: 'Soporte', lbl: 'Usuarios y tickets' },
          { num: 'AD / M365', lbl: 'Usuarios y accesos' }
        ],
        callout: 'Segundo periodo en Migasa, esta vez con más autonomía: soporte a usuarios, gestión de dispositivos y documentación para el departamento.',
        story: 'Aquí di el salto a tareas reales de soporte: altas y permisos en Active Directory, Exchange y Microsoft 365, resolución de incidencias por Proactivanet y control de dispositivos y seguridad con MDM, Trend Micro y G-ON.',
        bullets: [
          'Preparación, configuración y puesta en marcha de equipos informáticos y software.',
          'Gestión de usuarios, permisos y accesos en Active Directory, Exchange y Microsoft 365.',
          'Soporte técnico a usuarios y resolución de incidencias mediante Proactivanet.',
          'Gestión de dispositivos y seguridad con MDM, Trend Micro y G-ON.',
          'Diagnóstico y resolución de incidencias de impresoras y conectividad de red.',
          'Elaboración de documentación y manuales para la Knowledge Base del departamento.'
        ],
        stack: ['Active Directory', 'Microsoft 365', 'Proactivanet', 'MDM']
      },
      {
        id: 'pibesapp',
        projectId: 'pibesapp',
        imgKey: 'pibesapp',
        type: 'point',
        category: 'proyectos',
        accent: 'red',
        side: 'top',
        date: '2026-02-12',
        kindLabel: 'App propia',
        activeNow: true,
        dateShort: '12 feb 2026',
        title: 'PibesAPP',
        footerText: 'En producción',
        where: 'PIBES FC y clubes locales',
        statusText: 'En producción',
        metrics: [
          { num: 'PWA', lbl: 'App instalable' },
          { num: 'Semanal', lbl: 'Uso en partidos' },
          { num: 'Demo', lbl: 'Equipo FC abierto' }
        ],
        callout: 'PWA de gestión de partidos de Fútbol 7 que hice para mi equipo de amigos y que ahora estoy llevando a más clubes.',
        story: 'Empezó para quitar el caos de organizar convocatorias los domingos por WhatsApp y acabó creciendo con perfiles, marcadores, estadísticas, autenticación y soporte multi-equipo con modo demo.',
        bullets: [
          'Usada cada semana por mi equipo real para convocatorias y estadísticas.',
          'Arquitectura multi-equipo sobre Firebase Auth y Firestore.',
          'Modo demostración interactivo abierto para probarla al instante.'
        ],
        stack: ['PWA', 'Firebase', 'Firestore', 'Multi-Equipo'],
        link: { label: 'Abrir PibesAPP ↗', url: 'https://pibesapp.web.app' }
      }
    ];

    // ======================================================================
    // Escala temporal real: una sola función convierte fechas en píxeles.
    // El eje, los tramos, los nodos y "HOY" salen de aquí, así no se
    // desincronizan cuando cambian las fechas.
    // ======================================================================
    const TRACK_LEFT = 60;
    const TRACK_RIGHT = 4960;
    const parseDate = (value) => {
      if (value instanceof Date) return value;
      const [y, m, d] = String(value).split('-').map(Number);
      return new Date(y, (m || 1) - 1, d || 1);
    };
    const TIMELINE_START = parseDate('2020-09-01');
    const TIMELINE_END = new Date();
    const TIMELINE_SPAN = Math.max(1, TIMELINE_END - TIMELINE_START);
    const dateToX = (value) => {
      const time = parseDate(value).getTime();
      const clamped = Math.min(Math.max(time, TIMELINE_START.getTime()), TIMELINE_END.getTime());
      return TRACK_LEFT + ((clamped - TIMELINE_START.getTime()) / TIMELINE_SPAN) * (TRACK_RIGHT - TRACK_LEFT);
    };

    TIMELINE_DATA.forEach((item) => {
      if (item.startDate) {
        item.xStart = dateToX(item.startDate);
        item.xEnd = Math.max(dateToX(item.endDate || TIMELINE_END), item.xStart + 30);
      } else if (item.date) {
        item.x = dateToX(item.date);
      }
    });

    const AXIS_YEARS = [];
    for (let year = TIMELINE_START.getFullYear(); year <= TIMELINE_END.getFullYear(); year++) {
      const tickDate = year === TIMELINE_START.getFullYear() ? TIMELINE_START : new Date(year, 0, 1);
      AXIS_YEARS.push({ label: String(year), x: dateToX(tickDate) });
    }


    const trackEl = document.getElementById('rail-track');
    const viewportEl = document.getElementById('rail-viewport');
    const cueRightEl = document.getElementById('cue-right');
    const cueLeftEl = document.getElementById('cue-left');
    const fadeRightEl = document.getElementById('fade-right');
    const fadeLeftEl = document.getElementById('fade-left');
    const cueCountEl = document.getElementById('cue-count');
    const scrubberBar = document.getElementById('scrubber-bar');
    const scrubberWin = document.getElementById('scrubber-window');

    if (!trackEl) return;

    // Ejes de años
    AXIS_YEARS.forEach((yr) => {
      const el = document.createElement('div');
      el.className = 'axis-year';
      el.style.left = yr.x + 'px';
      el.innerHTML = '<div class="axis-year-tick"></div><span class="axis-year-label">' + yr.label + '</span>';
      trackEl.appendChild(el);
    });

    // Marcador del presente
    const nowMarker = document.createElement('div');
    nowMarker.className = 'axis-now-marker';
    nowMarker.style.left = TRACK_RIGHT + 'px';
    nowMarker.innerHTML = '<span class="axis-now-label">HOY</span><div class="axis-now-dot"></div>';
    trackEl.appendChild(nowMarker);

    // Render items
    TIMELINE_DATA.forEach((item, idx) => {
      const node = document.createElement('div');
      node.className = 't-item'
        + (item.accent ? ' accent-' + item.accent : '')
        + (item.lane === 'up' ? ' lane-up' : '')
        + (item.cardAnchor === 'start' ? ' card-anchor-start' : '');
      node.style.animationDelay = (TIMELINE_DATA.length - 1 - idx) * 45 + 'ms';
      node.dataset.category = item.category;
      const centerX = item.type === 'period'
        ? (item.cardAnchor === 'start' ? item.xStart + 121 : (item.xStart + item.xEnd) / 2)
        : item.x;
      node.dataset.centerX = centerX;

      const dotHtml = item.activeNow
        ? '<span class="status-pulse-dot"></span>'
        : '<span class="status-neutral-dot"></span>';

      const numStr = String(idx + 1).padStart(2, '0');
      const miniTechs = item.stack.slice(0, 3).map(t => '<span class="mini-tech">' + t + '</span>').join('');

      const cardOffsetStyle = item.cardOffsetX ? ' style="left:' + item.cardOffsetX + 'px;"' : '';
      const cardHtml = '<div class="node-card spotlight-surface ' + item.side + (item.cardAnchor === 'start' ? ' anchor-start' : '') + '"' + cardOffsetStyle + ' role="button" tabindex="0">'
        + '<div class="node-card-media"><img src="' + (COVER_IMAGES[item.imgKey] || '') + '" alt="' + item.title + '" loading="lazy" />'
        + '<span class="media-index">' + numStr + '</span>'
        + '<span class="media-date">' + item.dateShort + '</span></div>'
        + '<div class="node-card-body"><div class="node-title">' + item.title + '</div>'
        + '<div class="node-mini-techs">' + miniTechs + '</div>'
        + '<div class="node-footer"><span class="node-status ' + (item.activeNow ? 'active' : '') + '">'
        + dotHtml + ' ' + item.footerText + '</span>'
        + '<span class="node-cta">Ficha \u2192</span></div></div></div>';

      if (item.type === 'period') {
        node.style.left = item.xStart + 'px';
        node.style.width = (item.xEnd - item.xStart) + 'px';
        node.innerHTML = '<div class="period-segment ' + (item.activeNow ? 'is-active' : '') + '"></div>'
          + '<div class="period-endcap" style="left:0;"></div>'
          + '<div class="period-endcap" style="left:100%;"></div>'
          + '<div class="period-connector ' + item.side + '"' + cardOffsetStyle + '></div>'
          + cardHtml;
      } else {
        node.style.left = item.x + 'px';
        node.style.width = '1px';
        node.innerHTML = '<div class="point-stem ' + item.side + '"></div>'
          + '<div class="point-marker ' + (item.activeNow ? 'is-active' : '') + '"></div>'
          + cardHtml;
      }

      const activate = () => {
        if (dragMoved) return;
        if (item.projectId && this.openProject) this.openProject(item.projectId);
        else openTimelineModal(idx);
      };
      node.addEventListener('click', activate);
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });

      trackEl.appendChild(node);
    });

    // Efecto spotlight del prototipo (tarjetas y nodos de la trayectoria)
    document.addEventListener('mousemove', (e) => {
      document.querySelectorAll('.spotlight-surface').forEach((card) => {
        const r = card.getBoundingClientRect();
        if (e.clientX >= r.left - 80 && e.clientX <= r.right + 80 && e.clientY >= r.top - 80 && e.clientY <= r.bottom + 80) {
          card.style.setProperty('--mouse-x', (e.clientX - r.left) + 'px');
          card.style.setProperty('--mouse-y', (e.clientY - r.top) + 'px');
        }
      });
    });

    function updateEdgeCues() {
      const maxScroll = Math.max(0, viewportEl.scrollWidth - viewportEl.clientWidth);
      const current = viewportEl.scrollLeft;
      const visibleLeftEdge = current + 25;

      let hiddenLeftCount = 0;
      document.querySelectorAll('.t-item:not(.dimmed)').forEach((el) => {
        if (Number(el.dataset.centerX) < visibleLeftEdge) hiddenLeftCount++;
      });

      const atStart = current <= 14 || hiddenLeftCount === 0;
      document.getElementById('cue-left').classList.toggle('hidden', atStart);
      document.getElementById('fade-left').classList.toggle('hidden', current <= 14);

      if (hiddenLeftCount > 0) {
        cueCountEl.textContent = hiddenLeftCount === 1 ? '1 etapa anterior' : '+' + hiddenLeftCount + ' anteriores';
      }

      const maxScrollVal = Math.max(0, viewportEl.scrollWidth - viewportEl.clientWidth);
      const awayFromEnd = current < maxScrollVal - 50;
      cueRightEl.classList.toggle('visible', awayFromEnd);
      fadeRightEl.classList.toggle('visible', current < maxScrollVal - 14);

      const visRatio = Math.min(1, viewportEl.clientWidth / viewportEl.scrollWidth);
      const winW = Math.max(20, (viewportEl.clientWidth / viewportEl.scrollWidth) * 100);
      const posRatio = viewportEl.scrollWidth > viewportEl.clientWidth ? viewportEl.scrollLeft / (viewportEl.scrollWidth - viewportEl.clientWidth) : 1;
      scrubberWin.style.width = winW + '%';
      scrubberWin.style.left = (posRatio * (100 - winW)) + '%';
    }

    let userInteractedScroll = false;

    function startAtPresent() {
      if (userInteractedScroll) return;
      viewportEl.scrollLeft = Math.max(0, viewportEl.scrollWidth - viewportEl.clientWidth);
      updateEdgeCues();
    }

    startAtPresent();
    requestAnimationFrame(startAtPresent);
    window.addEventListener('load', startAtPresent, { once: true });

    viewportEl.addEventListener('scroll', updateEdgeCues, { passive: true });
    window.addEventListener('resize', updateEdgeCues);

    document.getElementById('cue-left').addEventListener('click', () => {
      userInteractedScroll = true;
      viewportEl.scrollBy({ left: -480, behavior: 'smooth' });
    });
    document.getElementById('cue-right').addEventListener('click', () => {
      userInteractedScroll = true;
      viewportEl.scrollBy({ left: 480, behavior: 'smooth' });
    });
    document.getElementById('top-left-btn').addEventListener('click', () => {
      userInteractedScroll = true;
      viewportEl.scrollBy({ left: -480, behavior: 'smooth' });
    });
    document.getElementById('top-right-btn').addEventListener('click', () => {
      userInteractedScroll = true;
      viewportEl.scrollBy({ left: 480, behavior: 'smooth' });
    });

    // Scrubber bar
    let scrubbing = false;
    function scrubToClientX(clientX, smooth) {
      userInteractedScroll = true;
      const r = scrubberBar.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      const max = Math.max(0, viewportEl.scrollWidth - viewportEl.clientWidth);
      viewportEl.scrollTo({ left: pct * max, behavior: smooth ? 'smooth' : 'auto' });
    }

    scrubberBar.addEventListener('pointerdown', (e) => {
      scrubbing = true;
      scrubberBar.classList.add('scrubbing');
      scrubberBar.setPointerCapture(e.pointerId);
      scrubToClientX(e.clientX, false);
    });

    scrubberBar.addEventListener('pointermove', (e) => {
      if (!scrubbing) return;
      scrubToClientX(e.clientX, false);
    });

    scrubberBar.addEventListener('pointerup', () => {
      scrubbing = false;
      scrubberBar.classList.remove('scrubbing');
    });

    // Drag horizontal
    let pointerDown = false;
    let startX = 0;
    let initialScroll = 0;
    let dragMoved = false;

    viewportEl.addEventListener('mousedown', (e) => {
      pointerDown = true;
      userInteractedScroll = true;
      dragMoved = false;
      viewportEl.classList.add('dragging');
      startX = e.pageX - viewportEl.offsetLeft;
      initialScroll = viewportEl.scrollLeft;
    });

    window.addEventListener('mouseup', () => {
      pointerDown = false;
      viewportEl.classList.remove('dragging');
      setTimeout(() => { dragMoved = false; }, 35);
    });

    viewportEl.addEventListener('mousemove', (e) => {
      if (!pointerDown) return;
      e.preventDefault();
      const delta = (e.pageX - viewportEl.offsetLeft - startX) * 1.3;
      if (Math.abs(delta) > 6) dragMoved = true;
      viewportEl.scrollLeft = initialScroll - delta;
    });

    // Scroll vertical nativo
    viewportEl.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > 2 || e.shiftKey) userInteractedScroll = true;
    }, { passive: true });

    // Filtros
    document.querySelectorAll('#trayectoria .filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#trayectoria .filter-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const f = btn.dataset.filter;
        document.querySelectorAll('.t-item').forEach((el) => {
          el.classList.toggle('dimmed', !(f === 'all' || el.dataset.category === f));
        });
        updateEdgeCues();
      });
    });

    // Modal timeline
    const modal = document.getElementById('timeline-modal');
    const coverImg = document.getElementById('m-cover-img');
    const MODAL_ITEMS = TIMELINE_DATA.map((item, i) => i).filter((i) => !TIMELINE_DATA[i].projectId);
    let currentIdx = 0;

    function openTimelineModal(index) {
      currentIdx = index;
      const d = TIMELINE_DATA[index];

      coverImg.src = COVER_IMAGES[d.imgKey] || '';
      coverImg.alt = d.title;

      const statusDot = d.activeNow
        ? '<span class="status-pulse-dot"></span>'
        : '<span class="status-neutral-dot"></span>';

      document.getElementById('m-header-meta').innerHTML = '<span class="modal-kicker">' + d.kindLabel + '</span>'
        + '<span style="color:var(--text-faint);">\u00B7</span>'
        + '<span class="node-status ' + (d.activeNow ? 'active' : '') + '">' + statusDot + ' ' + d.statusText + '</span>';

      document.getElementById('m-body').innerHTML = '<h3 class="doc-title">' + d.title + '</h3>'
        + '<div class="props-grid">'
        + '<div class="prop-key">' + (d.type === 'period' ? 'Periodo' : 'Fecha') + '</div>'
        + '<div class="prop-val" style="font-family:var(--font-mono); font-size:13px;">' + d.dateShort + '</div>'
        + '<div class="prop-key">Lugar</div>'
        + '<div class="prop-val" style="color:var(--text-secondary);">' + d.where + '</div>'
        + '<div class="prop-key">Qu\u00E9 toqu\u00E9</div>'
        + '<div class="prop-val">' + d.stack.map(s => '<span class="project-tech">' + s + '</span>').join('') + '</div>'
        + '</div>'
        + '<div class="callout-box">' + d.callout + '</div>'
        + '<div class="modal-metrics-row">'
        + d.metrics.map(m => '<div class="modal-metric-box"><div class="mm-num">' + m.num + '</div><div class="mm-lbl">' + m.lbl + '</div></div>').join('')
        + '</div>'
        + '<h4 class="doc-section-title">Contexto</h4>'
        + '<p class="doc-p">' + d.story + '</p>'
        + '<h4 class="doc-section-title">Lo m\u00E1s destacable</h4>'
        + '<div class="check-list">'
        + d.bullets.map(b => '<div class="check-row"><span class="check-dash">&mdash;</span><span>' + b + '</span></div>').join('')
        + '</div>';

      document.getElementById('m-counter').textContent = (MODAL_ITEMS.indexOf(index) + 1) + ' / ' + MODAL_ITEMS.length;

      const ext = document.getElementById('m-external-action');
      if (d.link) {
        ext.innerHTML = '<a href="' + d.link.url + '" target="_blank" rel="noopener" class="btn btn-primary">' + d.link.label + '</a>';
      } else {
        ext.innerHTML = '<button class="btn btn-secondary" id="m-done-btn">Cerrar</button>';
        document.getElementById('m-done-btn').addEventListener('click', closeTimelineModal);
      }

      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    function closeTimelineModal() {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    document.getElementById('m-close').addEventListener('click', closeTimelineModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeTimelineModal(); });

    const stepTimelineModal = (dir) => {
      const pos = MODAL_ITEMS.indexOf(currentIdx);
      const nextPos = (pos + dir + MODAL_ITEMS.length) % MODAL_ITEMS.length;
      openTimelineModal(MODAL_ITEMS[nextPos]);
    };
    document.getElementById('m-prev').addEventListener('click', () => stepTimelineModal(-1));
    document.getElementById('m-next').addEventListener('click', () => stepTimelineModal(1));

    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'Escape') closeTimelineModal();
      if (e.key === 'ArrowLeft') document.getElementById('m-prev').click();
      if (e.key === 'ArrowRight') document.getElementById('m-next').click();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.portfolioApp = new PortfolioApp();
});
