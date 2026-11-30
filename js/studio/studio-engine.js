/* ========================================================
   STUDIO ENGINE - CyberLab Modular Studio Component
   ======================================================== */

(function () {
  const STUDIO_HTML = "\n  <div id=\"app-container\">\n\n    <header class=\"editor-topbar\">\n      <div class=\"brand-group\">\n        <span class=\"brand-logo\">STUDIO 6.0</span>\n        <input type=\"text\" id=\"project-title\" class=\"project-name-input\" value=\"Artículo sin título\">\n      </div>\n\n      <div class=\"toolbar-tools\">\n        <div class=\"tpl-wrap\">\n          <button class=\"tool-btn\" onclick=\"app.toggleTemplatesMenu(event)\">🎬 Plantillas ▾</button>\n          <div class=\"tpl-menu\" id=\"tpl-menu\"></div>\n        </div>\n        <span style=\"font-size:10px; color:#64748b; margin-left:8px; font-family:var(--font-mono);\">Añade elementos desde 🧩 Widgets →</span>\n      </div>\n\n      <div class=\"actions-group\">\n        <span class=\"save-indicator\" id=\"save-indicator\"></span>\n        <button class=\"tool-btn\" id=\"btn-undo\" onclick=\"app.undo()\" title=\"Deshacer (Ctrl+Z)\">↩</button>\n        <button class=\"tool-btn\" id=\"btn-redo\" onclick=\"app.redo()\" title=\"Rehacer (Ctrl+Y)\">↪</button>\n        <button class=\"tool-btn\" id=\"btn-sound\" onclick=\"app.toggleSound()\" title=\"Sonido del terminal\">🔇 Sonido</button>\n        <div class=\"tool-sep\"></div>\n        <button class=\"tool-btn\" onclick=\"app.exportJSON()\" title=\"Exportar proyecto JSON\">💾 JSON</button>\n        <button class=\"tool-btn\" onclick=\"app.clickImport()\" title=\"Importar proyecto JSON\">📂</button>\n        <button class=\"tool-btn\" onclick=\"app.newProject()\" title=\"Nuevo artículo en blanco\">🆕</button>\n        <input type=\"file\" id=\"import-file\" accept=\".json,application/json\" style=\"display:none;\">\n        <button class=\"tool-btn btn-video\" onclick=\"app.openExportModal()\" title=\"Exportar el artículo a vídeo o GIF\">🎥 Exportar</button>\n        <button class=\"btn-play\" onclick=\"app.startPreview()\">▶ Vista previa</button>\n        <button class=\"btn-publish\" onclick=\"app.openPublish()\">🚀 Publicar</button>\n      </div>\n      <div style=\"display:flex; align-items:center; gap:8px;\">\n       <button class=\"tool-btn\" id=\"clp-studio-close-btn\" type=\"button\" title=\"Cerrar sin guardar cambios\">✕ Salir</button>\n       <button class=\"tool-btn btn-apply-block\" id=\"clp-studio-apply-btn\" type=\"button\" title=\"Aplicar cambios al bloque\">✓ Aplicar al bloque</button>\n     </div>\n  </header>\n\n    <main class=\"editor-workspace\">\n\n      <aside class=\"scenes-sidebar\">\n        <div class=\"sidebar-tabs\">\n          <button class=\"tab-btn active\" data-tab=\"scenes\" onclick=\"app.switchSidebarTab('scenes')\">🎬 Escenas</button>\n          <button class=\"tab-btn\" data-tab=\"widgets\" onclick=\"app.switchSidebarTab('widgets')\">🧩 Widgets</button>\n        </div>\n        <div id=\"tab-scenes\" class=\"tab-panel active\" style=\"flex:1; flex-direction:column; overflow:hidden;\">\n          <div class=\"scenes-sidebar-header\"><span>Escenas</span><span id=\"scenes-counter\">0</span></div>\n          <div class=\"scenes-list\" id=\"scenes-list-container\"></div>\n          <button class=\"btn-add-scene\" onclick=\"app.addScene()\">＋ Añadir Escena</button>\n          <div class=\"caminos-section\">\n            <div class=\"scenes-sidebar-header\" style=\"margin-top:4px;\">\n              <span>🛤️ Caminos</span>\n              <button class=\"tool-btn\" style=\"padding:3px 8px; font-size:11px;\" onclick=\"app.createCamino()\" title=\"Crear un nuevo camino (agrupa escenas)\">＋ Camino</button>\n            </div>\n            <div class=\"prop-hint\" style=\"margin:6px 10px 8px; font-size:10px;\">Agrupa escenas en rutas. Cada botón o terminal puede saltar a cualquier escena, pero los caminos te ayudan a organizar la historia.</div>\n            <div id=\"caminos-list-container\" style=\"padding:0 10px 10px;\"></div>\n          </div>\n        </div>\n        <div id=\"tab-widgets\" class=\"tab-panel\">\n          <div class=\"widget-store-header\"><span>Tienda de Widgets</span><button class=\"tool-btn\" style=\"padding:4px 8px; font-size:11px;\" onclick=\"app.saveSelectedAsWidget()\">＋ Guardar</button></div>\n          <div class=\"widget-store-desc\">Guarda cualquier elemento animado (con sus keyframes y efectos) y reutilízalo. Tus widgets se guardan en este navegador.</div>\n          <div id=\"widget-store-list\"></div>\n        </div>\n      </aside>\n\n      <section class=\"canvas-area\">\n        <div class=\"canvas-stage-wrap\" id=\"canvas-area-wrapper\">\n          <div id=\"artboard-shell\">\n            <div id=\"artboard\">\n              <svg id=\"motion-path-svg\" width=\"1000\" height=\"620\"></svg>\n            </div>\n          </div>\n        </div>\n\n        <div id=\"timeline-panel\">\n          <div class=\"tl-transport\">\n            <button class=\"tl-btn\" id=\"tl-playbtn\" onclick=\"app.togglePlay()\" title=\"Espacio\">▶</button>\n            <span class=\"tl-time\" id=\"tl-time\">0.0s / 5.0s</span>\n            <div class=\"tl-dur-field\">\n              Duración\n              <input type=\"number\" class=\"tl-dur-input\" id=\"tl-duration\" min=\"1\" step=\"0.5\" value=\"5\"> s\n            </div>\n            <button class=\"tl-btn loop-on\" id=\"tl-loopbtn\" onclick=\"app.toggleLoop()\" title=\"Repetir en bucle la previsualización\">🔁</button>\n            <div class=\"tool-sep\"></div>\n            <button class=\"tl-btn primary\" onclick=\"app.addKeyframeAtPlayhead()\" title=\"Atajo: K\">◆ Keyframe</button>\n            <button class=\"tl-btn\" onclick=\"app.deleteSelectedKeyframe()\" title=\"Supr con keyframe seleccionado\">◇ Quitar</button>\n            <span class=\"tl-hint\">▶ reproduce · arrastra elementos para animar en el tiempo · ◆ guarda la posición</span>\n          </div>\n          <div class=\"tl-body\">\n            <div class=\"tl-labels\" id=\"tl-labels\"></div>\n            <div class=\"tl-tracks\" id=\"tl-tracks\"></div>\n          </div>\n        </div>\n      </section>\n\n      <aside class=\"inspector-panel\">\n        <div class=\"inspector-header\"><span id=\"inspector-title\">Propiedades</span></div>\n        <div id=\"inspector-content\"></div>\n      </aside>\n\n    </main>\n  </div>\n\n  <!-- MODAL VISTA PREVIA -->\n  <div id=\"player-modal\">\n    <button class=\"btn-close-player\" onclick=\"app.stopPreview()\">✕ Salir (Esc)</button>\n    <div id=\"player-stage\"></div>\n  </div>\n\n  <!-- MODAL PUBLICAR -->\n  <div id=\"publish-modal\">\n    <div class=\"publish-card\">\n      <div class=\"publish-header\">\n        <h3>🚀 Publicar artículo en tu blog</h3>\n        <button class=\"publish-close\" onclick=\"app.closePublish()\">✕</button>\n      </div>\n      <ol class=\"publish-steps\">\n        <li><b>Descarga</b> el HTML del artículo (botón morado).</li>\n        <li><b>Súbelo</b> a tu hosting, o a la biblioteca de medios de tu blog.</li>\n        <li><b>Pega</b> este snippet en tu entrada, sustituyendo la URL por la del archivo subido:</li>\n      </ol>\n      <textarea id=\"publish-snippet\" readonly spellcheck=\"false\"></textarea>\n      <div class=\"publish-actions\">\n        <button id=\"publish-download\">⬇️ Descargar HTML del artículo</button>\n        <button id=\"publish-copy\">📋 Copiar snippet</button>\n      </div>\n      <p class=\"publish-note\">\n        El archivo descargado es 100% autocontenido (sin dependencias): movimiento por keyframes,\n        efectos de fondo, escenas interactivas y botón de reinicio, todo dentro de un iframe.\n      </p>\n    </div>\n  </div>\n\n  <!-- MODAL EXPORTAR VÍDEO/GIF -->\n  <div id=\"export-modal\">\n    <div class=\"publish-card\" style=\"width:520px;\">\n      <div class=\"publish-header\">\n        <h3>🎥 Exportar artículo</h3>\n        <button class=\"publish-close\" onclick=\"app.closeExportModal()\">✕</button>\n      </div>\n      <p style=\"font-size:13px; color:#94a3b8; line-height:1.6; margin-bottom:14px;\">\n        Renderiza tu artículo animado como archivo multimedia. Las escenas interactivas se\n        «auto-pilotan»: el cursor pulsa botones y teclea comandos por ti.\n      </p>\n      <div class=\"export-grid\">\n        <button class=\"export-card-btn\" onclick=\"app.exportVideo()\">\n          <span class=\"export-emoji\">🎬</span>\n          <b>Vídeo WebM</b>\n          <small>Alta calidad · ideal para X, Telegram, web</small>\n        </button>\n        <button class=\"export-card-btn\" onclick=\"app.exportGif()\">\n          <span class=\"export-emoji\">🖼️</span>\n          <b>GIF animado</b>\n          <small>Compatible con todo · 12 fps · más pesado</small>\n        </button>\n      </div>\n      <div id=\"export-progress\" style=\"display:none; margin-top:16px;\">\n        <div class=\"export-bar\"><i id=\"export-bar-fill\"></i></div>\n        <div id=\"export-status\" style=\"font-size:12px; color:#7dd3fc; font-family:var(--font-mono); margin-top:8px; text-align:center;\">Preparando…</div>\n        <button class=\"btn-delete-item\" style=\"margin-top:12px;\" onclick=\"app.cancelExport()\">✕ Cancelar exportación</button>\n      </div>\n      <p class=\"publish-note\" id=\"export-note\">El vídeo se genera en tiempo real dentro de tu navegador: un artículo de 30s tarda ~30s en exportarse.</p>\n    </div>\n  </div>\n\n  <!-- =================== RUNTIME DEL PLAYER (va dentro del HTML publicado) =================== -->\n\n\n  <!-- =================== EDITOR =================== -->";

          function clpEsc(s) {
          return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }
        function clpPulse(el) { el.classList.remove('clp-pulse'); void el.offsetWidth; el.classList.add('clp-pulse'); }
        function clpLerp(a, b, p) { return a + (b - a) * p; }
        function clpQBez(p0, p1, p2, t) { const u = 1 - t; return u*u*p0 + 2*u*t*p1 + t*t*p2; }

        var CLP_EASE = {
          'linear': function (p) { return p; },
          'ease-in': function (p) { return p * p * p; },
          'ease-out': function (p) { return 1 - Math.pow(1 - p, 3); },
          'ease-in-out': function (p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; },
          'spring': function (p) { var c = 2.2; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
        };

        function clpParseColor(str){
          if(!str) return null;
          str=String(str).trim();
          if(str[0]==='#'){
            let hex=str.slice(1);
            if(hex.length===3) hex=hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
            if(hex.length!==6) return null;
            return {r:parseInt(hex.slice(0,2),16), g:parseInt(hex.slice(2,4),16), b:parseInt(hex.slice(4,6),16), a:1};
          }
          let m=str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
          if(m) return {r:+m[1], g:+m[2], b:+m[3], a:m[4]!=null? +m[4]:1};
          return null;
        }
        function clpColorToString(c){
          if(c.a!=null && c.a<0.999) return 'rgba('+Math.round(c.r)+','+Math.round(c.g)+','+Math.round(c.b)+','+c.a.toFixed(2)+')';
          const h=n=>{let s=Math.round(n).toString(16); return s.length===1?'0'+s:s;};
          return '#'+h(c.r)+h(c.g)+h(c.b);
        }
        function clpLerpColor(a,b,p){
          const ca=clpParseColor(a), cb=clpParseColor(b);
          if(!ca||!cb) return p<0.5? a:b;
          return clpColorToString({r:clpLerp(ca.r,cb.r,p), g:clpLerp(ca.g,cb.g,p), b:clpLerp(ca.b,cb.b,p), a:clpLerp(ca.a,cb.a,p)});
        }

        function clpSortedKfs(item) {
          var m = item.motion;
          if (!m || !m.keyframes || !m.keyframes.length) return null;
          return m.keyframes.slice().sort(function (a, b) { return a.t - b.t; });
        }

        // Estado interpolado en tiempo t. Ahora interpola TODO: x,y,w,h,scale,rot,opacity,radius,colores
        function clpStateAt(item, t, fxPhase) {
          var kfs = clpSortedKfs(item);
          var base;
          if (!kfs) {
            base = {
              x: item.x || 0, y: item.y || 0,
              scale: item.scale || 1, rot: item.rot || 0,
              opacity: item.opacity == null ? 1 : item.opacity,
              w: item.width != null ? item.width : (item.w != null ? item.w : null),
              h: item.height != null ? item.height : (item.h != null ? item.h : null),
              radius: item.radius != null ? item.radius : null,
              bgColor: item.bgColor || null,
              color: item.color || null,
              borderColor: item.borderColor || item.textColor || null,
              fontSize: item.fontSize != null ? item.fontSize : null,
              text: item.text != null ? item.text : null,
              title: item.title != null ? item.title : null,
              expected: item.expected != null ? item.expected : null,
              output: item.output != null ? item.output : null,
              name: item.name != null ? item.name : null,
              ip: item.ip != null ? item.ip : null
            };
          } else {
            var first = kfs[0], last = kfs[kfs.length - 1];
            var pick = function (k) {
              return {
                x: k.x, y: k.y,
                scale: k.scale == null ? 1 : k.scale,
                rot: k.rot || 0,
                opacity: k.opacity == null ? 1 : k.opacity,
                w: k.w != null ? k.w : (k.width != null ? k.width : (item.width != null ? item.width : (item.w != null ? item.w : null))),
                h: k.h != null ? k.h : (item.height != null ? item.height : (item.h != null ? item.h : null)),
                radius: k.radius != null ? k.radius : (item.radius != null ? item.radius : null),
                bgColor: k.bgColor || item.bgColor || null,
                color: k.color || item.color || null,
                borderColor: k.borderColor || item.borderColor || null,
                fontSize: k.fontSize != null ? k.fontSize : (item.fontSize != null ? item.fontSize : null),
                text: k.text != null ? k.text : (item.text != null ? item.text : null),
                title: k.title != null ? k.title : (item.title != null ? item.title : null),
                expected: k.expected != null ? k.expected : (item.expected != null ? item.expected : null),
                output: k.output != null ? k.output : (item.output != null ? item.output : null),
                name: k.name != null ? k.name : (item.name != null ? item.name : null),
                ip: k.ip != null ? k.ip : (item.ip != null ? item.ip : null)
              };
            };
            if (t <= first.t) base = pick(first);
            else if (t >= last.t) base = pick(last);
            else {
              var i = 0;
              while (i < kfs.length - 2 && kfs[i + 1].t <= t) i++;
              var a = kfs[i], b = kfs[i + 1];
              var span = Math.max(1e-6, b.t - a.t);
              var fn = CLP_EASE[a.ease || 'ease-in-out'] || CLP_EASE['ease-in-out'];
              var p = fn(Math.min(1, Math.max(0, (t - a.t) / span)));
              var x, y;
              if (a.ctrl) { x = clpQBez(a.x, a.ctrl.x, b.x, p); y = clpQBez(a.y, a.ctrl.y, b.y, p); }
              else { x = clpLerp(a.x, b.x, p); y = clpLerp(a.y, b.y, p); }
              // numeric interpolation with fallback to item base
              function nVal(aprop, bprop, fallback){
                var av = aprop != null ? aprop : null;
                var bv = bprop != null ? bprop : null;
                if(av==null && bv==null) return fallback;
                if(av==null) return bv;
                if(bv==null) return av;
                return clpLerp(av,bv,p);
              }
              var wA = a.w != null ? a.w : (a.width != null ? a.width : null);
              var wB = b.w != null ? b.w : (b.width != null ? b.width : null);
              var hA = a.h != null ? a.h : null;
              var hB = b.h != null ? b.h : null;
              var rA = a.radius != null ? a.radius : null;
              var rB = b.radius != null ? b.radius : null;
              var wFallback = item.width != null ? item.width : (item.w != null ? item.w : null);
              var hFallback = item.height != null ? item.height : (item.h != null ? item.h : null);
              var rFallback = item.radius != null ? item.radius : null;
              var scA = a.scale == null ? 1 : a.scale;
              var scB = b.scale == null ? 1 : b.scale;
              var roA = a.rot || 0;
              var roB = b.rot || 0;
              var opA = a.opacity == null ? 1 : a.opacity;
              var opB = b.opacity == null ? 1 : b.opacity;
              var fsA = a.fontSize != null ? a.fontSize : item.fontSize;
              var fsB = b.fontSize != null ? b.fontSize : item.fontSize;
              // colores
              var bgA = a.bgColor || item.bgColor || null;
              var bgB = b.bgColor || item.bgColor || null;
              var coA = a.color || item.color || null;
              var coB = b.color || item.color || null;
              var boA = a.borderColor || item.borderColor || null;
              var boB = b.borderColor || item.borderColor || null;
              // texto: step (sin interpolación) con fallback a item
              function sVal(aprop, bprop, fallback){
                if(aprop != null) return aprop;
                if(bprop != null) return bprop;
                return fallback;
              }
              base = {
                x: x, y: y,
                scale: clpLerp(scA, scB, p),
                rot: clpLerp(roA, roB, p),
                opacity: clpLerp(opA, opB, p),
                w: nVal(wA, wB, wFallback),
                h: nVal(hA, hB, hFallback),
                radius: nVal(rA, rB, rFallback),
                bgColor: (bgA && bgB) ? clpLerpColor(bgA, bgB, p) : (p<0.5? bgA: bgB),
                color: (coA && coB) ? clpLerpColor(coA, coB, p) : (p<0.5? coA: coB),
                borderColor: (boA && boB) ? clpLerpColor(boA, boB, p) : (p<0.5? boA: boB),
                fontSize: (fsA!=null && fsB!=null) ? clpLerp(fsA, fsB, p) : (fsA!=null? fsA: fsB),
                text: sVal(a.text, b.text, item.text != null ? item.text : null),
                title: sVal(a.title, b.title, item.title != null ? item.title : null),
                expected: sVal(a.expected, b.expected, item.expected != null ? item.expected : null),
                output: sVal(a.output, b.output, item.output != null ? item.output : null),
                name: sVal(a.name, b.name, item.name != null ? item.name : null),
                ip: sVal(a.ip, b.ip, item.ip != null ? item.ip : null)
              };
            }
          }
          var fx = item.fx;
          if (fx && fx.type && fx.type !== 'none') {
            var ph = fxPhase == null ? 0 : fxPhase;
            var amp = fx.amp == null ? 1 : fx.amp;
            var spd = fx.speed == null ? 1 : fx.speed;
            var w = Math.sin(ph * spd * 2 * Math.PI);
            if (fx.type === 'pulse') base.scale *= (1 + amp * 0.3 * w);
            else if (fx.type === 'float') base.y += amp * 20 * w;
            else if (fx.type === 'spin') base.rot += ph * spd * 360;
            else if (fx.type === 'shake') base.x += amp * 8 * Math.sin(ph * spd * 2 * Math.PI * 4);
          }
          return base;
        }

        function clpApplyState(el, st) {
          if(!st) return;
          el.style.left = st.x + 'px';
          el.style.top = st.y + 'px';
          el.style.transform = 'rotate(' + st.rot + 'deg) scale(' + st.scale + ')';
          el.style.opacity = String(st.opacity);
          if(st.w != null) el.style.width = st.w + 'px';
          if(st.h != null) el.style.height = st.h + 'px';
          var inner = el.querySelector('.clp-item-inner, .canvas-item-inner') || el;
          if(st.radius != null) inner.style.borderRadius = st.radius + 'px';
          if(st.bgColor) inner.style.backgroundColor = st.bgColor;
          if(st.color) inner.style.color = st.color;
          if(st.borderColor) inner.style.borderColor = st.borderColor;
          if(st.fontSize != null) inner.style.fontSize = st.fontSize + 'px';
          // texto: actualizar según tipo
          if(st.text != null){
            var kind=el.getAttribute('data-kind')||'';
            var type=el.dataset.type||'';
            if(inner.childNodes.length===1 && inner.childNodes[0].nodeType===3){
              inner.textContent = st.text;
            } else if(kind==='button' || type==='button'){
              if(inner.textContent !== st.text) inner.textContent = st.text;
            } else if(el.querySelector('.clp-term-expected')){
              // terminal: handled below
            } else if(!el.querySelector('.clp-term-body') && !el.querySelector('.clp-pc-body')){
              if(inner.textContent !== st.text) inner.textContent = st.text;
            }
          }
          if(st.title != null){
            var tEl=inner.querySelector('.clp-term-title');
            if(tEl) tEl.textContent = st.title;
          }
          if(st.expected != null){
            var eEl=inner.querySelector('.clp-term-expected');
            if(eEl) eEl.textContent = st.expected;
          }
          if(st.output != null){
            var oEl=inner.querySelector('.clp-term-output');
            if(oEl) oEl.textContent = st.output;
          }
          if(st.name != null){
            var nEl=inner.querySelector('.clp-pc-name');
            if(nEl) nEl.textContent = st.name;
          }
          if(st.ip != null){
            var ipEl=inner.querySelector('.clp-pc-ip');
            if(ipEl) ipEl.textContent = 'IP: ' + st.ip;
          }
        }

        function clpZItems(scene) {
          return (scene.items || []).slice().sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
        }

        /* ---------- Sonido ---------- */
        var CLP_AUDIO = {
          ctx: null,
          ensure: function () {
            if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
            return this.ctx;
          },
          blip: function (freq, dur, type, gain) {
            var ctx = this.ensure(); if (!ctx) return;
            var o = ctx.createOscillator(), g = ctx.createGain();
            o.type = type || 'square'; o.frequency.value = freq;
            g.gain.setValueAtTime(gain || 0.03, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (dur || 0.05));
            o.connect(g); g.connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + (dur || 0.05) + 0.02);
          },
          key: function () { this.blip(520 + Math.random() * 220, 0.03, 'square', 0.02); },
          chime: function () { var self = this; this.blip(660, .12, 'sine', .05); setTimeout(function () { self.blip(990, .18, 'sine', .05); }, 110); },
          pop: function(){ this.blip(880,.08,'sine',.06); },
          confettiPop: function(){ this.blip(1200,.12,'square',.04); setTimeout(()=>this.blip(1600,.12,'square',.04),80); }
        };

        /* ---------- Efectos de fondo ---------- */
        function clpStartFX(stage, fx) {
          if (!fx || fx === 'none') return null;
          var cv = document.createElement('canvas');
          cv.className = 'clp-fx'; cv.width = 1000; cv.height = 620;
          stage.insertBefore(cv, stage.firstChild);
          var ctx = cv.getContext ? cv.getContext('2d') : null;
          if (!ctx) return null;
          var raf = null, t = 0;
          var stars = [];
          for (var i = 0; i < 90; i++) stars.push({ x: Math.random() * 1000, y: Math.random() * 620, r: Math.random() * 1.6 + .4, s: Math.random() * 6 + 2, ph: Math.random() * 6.28 });
          var cols = Math.ceil(1000 / 18), drops = [];
          for (var c = 0; c < cols; c++) drops.push({ y: Math.random() * -620, v: 60 + Math.random() * 160 });
          var glyphs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ01<>/{}$#@%&';
          function frame() {
            t += 1 / 60;
            if (fx === 'stars') {
              ctx.clearRect(0, 0, 1000, 620);
              for (var i = 0; i < stars.length; i++) {
                var s = stars[i];
                var a = .25 + .75 * Math.abs(Math.sin(t * 1.2 + s.ph));
                ctx.fillStyle = 'rgba(148, 197, 255,' + a.toFixed(2) + ')';
                ctx.beginPath(); ctx.arc(s.x, (s.y + t * s.s) % 620, s.r, 0, 6.283); ctx.fill();
              }
            } else if (fx === 'grid') {
              ctx.clearRect(0, 0, 1000, 620);
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.10)'; ctx.lineWidth = 1;
              var off = (t * 24) % 40;
              for (var x = -40 + off; x < 1040; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 620); ctx.stroke(); }
              for (var y = -40 + off; y < 660; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1000, y); ctx.stroke(); }
            } else if (fx === 'matrix') {
              ctx.fillStyle = 'rgba(2, 8, 4, 0.18)'; ctx.fillRect(0, 0, 1000, 620);
              ctx.font = '14px monospace';
              for (var m = 0; m < cols; m++) {
                var d = drops[m];
                d.y += d.v / 60;
                if (d.y > 620 + 120) { d.y = -120; d.v = 60 + Math.random() * 160; }
                ctx.fillStyle = 'rgba(74, 222, 128, 0.9)';
                ctx.fillText(glyphs[(Math.random() * glyphs.length) | 0], m * 18, d.y);
                ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
                ctx.fillText(glyphs[(Math.random() * glyphs.length) | 0], m * 18, d.y - 18);
              }
            }
            raf = requestAnimationFrame(frame);
          }
          raf = requestAnimationFrame(frame);
          return { stop: function () { if (raf) cancelAnimationFrame(raf); if (cv.parentNode) cv.parentNode.removeChild(cv); } };
        }

        /* ---------- Player ---------- */
        class PlayerRuntime {
          constructor(root, project) {
            this.root = root;
            this.project = project || { title: '', scenes: [] };
            this.idx = 0;
            this.timers = [];
            this._motionRaf = null;
            this._fx = null;
            this._scrollHandler = null;
            this._ioScroll = null;
            this._onResize = () => this.fit();
            window.addEventListener('resize', this._onResize);
            root.classList.add('clp-root');
            root.innerHTML =
              '<div class="clp-frame">' +
                '<div class="clp-stage"></div>' +
              '</div>';
            this.frame = root.querySelector('.clp-frame');
            this.stage = root.querySelector('.clp-stage');
          }
          start() { this.fit(); if(this.project.scrollMode){ this.showScene(0); this.setupScrollMode(); } else { this.showScene(0); } }
          setupScrollMode(){
            // crear spacer para scroll scrollytelling
            let spacer=document.getElementById('clp-scroll-spacer');
            if(!spacer){
              spacer=document.createElement('div');
              spacer.id='clp-scroll-spacer';
              document.body.appendChild(spacer);
              const total=this.project.scenes.reduce((s,sc)=> s + (parseFloat(sc.duration)||5),0);
              spacer.style.height=(total*520)+'px';
              document.body.style.height='auto';
              document.documentElement.style.height='auto';
              this.root.style.position='sticky';
              this.root.style.top='0';
              this.root.style.height='100vh';
              this.root.style.zIndex='1';
            }
            this._onScroll = () => {
              const total=this.project.scenes.reduce((s,sc)=> s + (parseFloat(sc.duration)||5),0);
              const maxScroll=Math.max(1, document.body.scrollHeight - window.innerHeight);
              const prog=Math.min(1, Math.max(0, window.scrollY / maxScroll));
              const globalT=prog*total;
              let acc=0, idx=0;
              for(let i=0;i<this.project.scenes.length;i++){
                const d=parseFloat(this.project.scenes[i].duration)||5;
                if(globalT < acc+d){ idx=i; break; }
                acc+=d;
                if(i===this.project.scenes.length-1) idx=i;
              }
              const prevAcc=this.project.scenes.slice(0,idx).reduce((s,sc)=>s+(parseFloat(sc.duration)||5),0);
              const localT=globalT - prevAcc;
              if(idx!==this.idx){
                this.showScene(idx, true);
              }
              // actualizar estado interpolado de la escena actual según scroll
              const scene=this.project.scenes[idx];
              const dur=Math.max(0.1, parseFloat(scene.duration)||5);
              const els={};
              clpZItems(scene).forEach(it=>{ els[it.id]=this.stage.querySelector('[data-id="'+it.id+'"]'); });
              clpZItems(scene).forEach(it=>{
                const el=els[it.id]; if(!el) return;
                const lt=(it.motion && it.motion.loop)? (localT % dur) : localT;
                const st=clpStateAt(it, lt, localT);
                if(st) clpApplyState(el, st);
              });
            };
            window.addEventListener('scroll', this._onScroll, {passive:true});
            this._onScroll();
          }
          destroy() {
            this.clearTimers(); this.stopMotion(); this.stopFX();
            window.removeEventListener('resize', this._onResize);
            if(this._onScroll) window.removeEventListener('scroll', this._onScroll);
            if(this._ioScroll){ this._ioScroll.disconnect(); this._ioScroll=null; }
            const sp=document.getElementById('clp-scroll-spacer');
            if(sp) sp.remove();
            this.root.innerHTML = '';
            this.root.style.position=''; this.root.style.top=''; this.root.style.height='';
          }
          clearTimers() { this.timers.forEach(t => clearTimeout(t)); this.timers = []; }
          after(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
          advance() { if (this.idx + 1 < (this.project.scenes || []).length) this.showScene(this.idx + 1); }
          fit() {
            const w = this.root.clientWidth || 1, h = this.root.clientHeight || 1;
            const s = Math.min(w / 1000, h / 620);
            this.frame.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
          }
          stopFX() { if (this._fx) { this._fx.stop(); this._fx = null; } }
          stopMotion() { if (this._motionRaf) cancelAnimationFrame(this._motionRaf); this._motionRaf = null; this._motionClock = null; }
          startMotion(scene) {
            this.stopMotion();
            if(this.project.scrollMode) return;
            const dur = Math.max(0.1, parseFloat(scene.duration) || 5);
            const movItems = clpZItems(scene).filter(it => clpSortedKfs(it) || (it.fx && it.fx.type && it.fx.type !== 'none'));
            if (!movItems.length) return;
            const els = {};
            movItems.forEach(it => { els[it.id] = this.stage.querySelector('[data-id="' + it.id + '"]'); });
            const clock = { t0: performance.now(), paused: false, pauseStart: 0, pausedOffset: 0 };
            this._motionClock = clock;
            const step = (now) => {
              if (clock.paused) {
                if (!clock.pauseStart) clock.pauseStart = now;
              } else {
                if (clock.pauseStart) { clock.pausedOffset += now - clock.pauseStart; clock.pauseStart = 0; }
                const t = (now - clock.t0 - clock.pausedOffset) / 1000;
                movItems.forEach(it => {
                  const el = els[it.id]; if (!el) return;
                  const lt = (it.motion && it.motion.loop) ? (t % dur) : t;
                  const st = clpStateAt(it, lt, t);
                  if (st) clpApplyState(el, st);
                });
              }
              this._motionRaf = requestAnimationFrame(step);
            };
            this._motionRaf = requestAnimationFrame(step);
          }
          showScene(i, fromScroll=false) {
            this.clearTimers(); this.stopMotion(); this.stopFX();
            const scenes = this.project.scenes || [];
            if (i >= scenes.length) return;
            this.idx = i;
            const scene = scenes[i];
            if (scene.bgType === 'gradient') {
              this.stage.style.background = 'linear-gradient(' + (scene.bgAngle || 135) + 'deg, ' + (scene.bgColor || '#000') + ', ' + (scene.bgColor2 || '#111') + ')';
            } else {
              this.stage.style.background = scene.bgColor || '#000000';
            }
            this.stage.innerHTML = '';
            this.stage.style.cursor = 'default';
            this.stage.onclick = null;
            const tr = scene.transition || 'fade';
            this.stage.className = 'clp-stage' + (tr !== 'none' ? ' clp-tr-' + tr : '');
            this._fx = clpStartFX(this.stage, scene.fx);
            clpZItems(scene).forEach(item => {
              const el = this.renderItem(item);
              this.stage.appendChild(el);
              el.style.zIndex = '2';
              const st0 = clpStateAt(item, 0, 0);
              if (clpSortedKfs(item) || (item.fx && item.fx.type && item.fx.type !== 'none')) clpApplyState(el, st0); else this.applyStatic(el, item);
              this.applyAnim(item, el.querySelector('.clp-item-inner') || el);
              this.attachInteract(el, item);
            });
            if(!this.project.scrollMode) this.startMotion(scene);
            this.wireTrigger(scene);
          }
          applyStatic(el, item) {
            if (item.rot || (item.scale && item.scale !== 1)) {
              el.style.transform = 'rotate(' + (item.rot || 0) + 'deg) scale(' + (item.scale || 1) + ')';
            }
          }
          goToSceneById(id){
            const idx=(this.project.scenes||[]).findIndex(s=>s.id===id);
            if(idx>=0) this.showScene(idx);
            else this.advance();
          }
          hasBranches(scene){ return scene.branches && scene.branches.length>0; }
          wireTrigger(scene) {
            const trig = scene.trigger || { type: 'none' };
            const dur = parseFloat(scene.duration) || 0;
            if(this.project.scrollMode) return;
            // Si hay ramas, estas mandan
            if(this.hasBranches(scene)){
              // anywhere branch
              const anyBr=scene.branches.find(b=>b.type==='anywhere');
              if(anyBr){
                this.stage.style.cursor='pointer';
                this.stage.onclick=()=> this.goToSceneById(anyBr.targetSceneId);
              }

              const btnEls = this.stage.querySelectorAll('[data-kind="button"]');
              btnEls.forEach(btnEl => {
                const id = btnEl.getAttribute('data-id');
                const itemForBtn2 = (scene.items||[]).find(it=>it.id===id);
                const hasInteractClick2 = itemForBtn2 && itemForBtn2.interact && itemForBtn2.interact.click && itemForBtn2.interact.click!=='none';
                const br=scene.branches.find(b=>b.type==='button' && b.sourceItemId===id);
                if(br){
                  btnEl.style.cursor='pointer';
                  const inner=btnEl.querySelector('.clp-item-inner')||btnEl;
                  inner.style.cursor='pointer';
                  if(hasInteractClick2){
                    btnEl.onclick=(e)=>{ e.stopPropagation(); /* handled by attachInteract branching */ };
                  } else {
                    btnEl.onclick=(e)=>{ e.stopPropagation(); this.goToSceneById(br.targetSceneId); };
                  }
                } else if(scene.branches.some(b=>b.type==='button')){
                  btnEl.style.cursor='default';
                  btnEl.onclick=(e)=>{ e.stopPropagation(); clpPulse(btnEl.querySelector('.clp-item-inner')||btnEl); };
                } else {
                  btnEl.style.cursor='default';
                  btnEl.onclick=(e)=>{ e.stopPropagation(); clpPulse(btnEl.querySelector('.clp-item-inner')||btnEl); };
                }
              });
              // terminal ramas se cablean en wireTerminal
              if(scene.branches.some(b=>b.type.startsWith('terminal'))){
                const termEl=this.stage.querySelector('[data-kind="terminal"]');
                if(termEl){
                  const item=(scene.items||[]).find(it=>it.id===termEl.getAttribute('data-id'));
                  this.wireTerminal(termEl, item||{}, trig, scene.branches);
                }
              } else if(trig.type==='terminal'){
                const termEl=this.stage.querySelector('[data-kind="terminal"]');
                if(termEl){
                  const item=(scene.items||[]).find(it=>it.id===termEl.getAttribute('data-id'));
                  this.wireTerminal(termEl, item||{}, trig, []);
                }
              }
              return;
            }
            if ((trig.type === 'auto' || trig.type === 'anywhere') && dur > 0) {
              this.after(dur * 1000, () => this.advance());
            }
            if (trig.type === 'anywhere') {
              this.stage.style.cursor = 'pointer';
              this.stage.onclick = () => this.advance();
            }

            const btnEls = this.stage.querySelectorAll('[data-kind="button"]');
            btnEls.forEach(btnEl => {
              const id = btnEl.getAttribute('data-id');
              const itemForBtn = (scene.items||[]).find(it=>it.id===id);
              const hasInteractClick = itemForBtn && itemForBtn.interact && itemForBtn.interact.click && itemForBtn.interact.click!=='none';
              const isTarget = trig.type === 'button' && (!trig.targetItemId || trig.targetItemId === id);
              if (isTarget) {
                // Si el botón tiene micro-interacción, deja que attachInteract haga el efecto + avance con delay
                if(hasInteractClick){
                  btnEl.style.cursor='pointer';
                  const inner=btnEl.querySelector('.clp-item-inner')||btnEl;
                  inner.style.cursor='pointer';
                  btnEl.onclick = (e) => { e.stopPropagation(); /* handled by attachInteract */ };
                } else {
                  btnEl.style.cursor = 'pointer';
                  const inner=btnEl.querySelector('.clp-item-inner')||btnEl;
                  inner.style.cursor='pointer';
                  btnEl.onclick = (e) => { e.stopPropagation(); this.advance(); };
                }
              } else {
                btnEl.style.cursor = 'default';
                btnEl.onclick = (e) => { e.stopPropagation(); clpPulse(btnEl.querySelector('.clp-item-inner')||btnEl); };
              }
            });
            if (trig.type === 'terminal') {
              const termEl = this.stage.querySelector('[data-kind="terminal"]');
              if (termEl) {
                const item = (scene.items || []).find(it => it.id === termEl.getAttribute('data-id'));
                this.wireTerminal(termEl, item || {}, trig, []);
              }
            }
          }
          wireTerminal(termEl, item, trig, branches) {
            const expected = (trig && trig.expectedCommand) || item.expected || '';
            const body = termEl.querySelector('.clp-term-body');
            const inp = termEl.querySelector('.clp-term-input');
            if (!inp || !body) return;
            const sound = this.project.sound !== false;
            const brSuccess = (branches||[]).find(b=>b.type==='terminal_success');
            const brFail = (branches||[]).find(b=>b.type==='terminal_fail');
            setTimeout(() => inp.focus(), 150);
            inp.addEventListener('input', () => { if (sound) CLP_AUDIO.key(); });
            inp.onkeydown = (e) => {
              if (e.key !== 'Enter') return;
              const val = inp.value.trim();
              if (!val) return;
              if (val === expected) {
                if (sound) CLP_AUDIO.chime();
                // actualizar output si el keyframe lo tiene animado
                const curOut = (item.output!=null? item.output : '');
                body.innerHTML += '<div class="clp-term-cmd">root@pc:~# ' + clpEsc(val) + '</div>';
                if (curOut) body.innerHTML += '<pre class="clp-term-out">' + clpEsc(curOut) + '</pre>';
                inp.disabled = true;
                if(brSuccess){
                  this.after(900, () => this.goToSceneById(brSuccess.targetSceneId));
                } else {
                  this.after(900, () => this.advance());
                }
              } else {
                if (sound) CLP_AUDIO.blip(160, .15, 'sawtooth', .04);
                body.innerHTML += '<div class="clp-term-cmd">root@pc:~# ' + clpEsc(val) + '</div>' +
                  '<div class="clp-term-err">✗ Comando incorrecto. Pista: «' + clpEsc(expected) + '»</div>';
                inp.value = '';
                if(brFail){
                  // si hay rama de fallo, ir tras mostrar error
                  this.after(800, () => this.goToSceneById(brFail.targetSceneId));
                }
              }
            };
          }
          applyAnim(item, el) {
            const a = item.anim || {};
            const type = a.type || 'none';
            const delay = Math.max(0, parseFloat(a.delay) || 0);
            const dur = Math.max(0.15, parseFloat(a.duration) || 0.6);
            if (type === 'typewriter' && item.type === 'text') {
              const full = item.text || '';
              el.textContent = '';
              el.classList.add('clp-caret');
              const stepMs = Math.max(14, (dur * 1000) / Math.max(1, full.length));
              let shown = 0;
              const tick = () => {
                shown++;
                el.textContent = full.slice(0, shown);
                if (shown < full.length) this.after(stepMs, tick);
                else el.classList.remove('clp-caret');
              };
              this.after(delay * 1000 + 30, tick);
              return;
            }
            if (type !== 'none') {
              const map = { 'fade': 'clp-fade', 'slide-up': 'clp-slide-up', 'slide-down': 'clp-slide-down', 'slide-left': 'clp-slide-left-in', 'slide-right': 'clp-slide-right-in', 'zoom': 'clp-zoom-in' };
              const kf = map[type];
              if (kf) el.style.animation = kf + ' ' + dur + 's cubic-bezier(.22,.75,.3,1) ' + delay + 's both';
            }
          }
          attachInteract(el, item){
            const inter=item.interact||{};
            const hov=inter.hover||'none';
            if(hov && hov!=='none'){
              el.classList.add('clp-hov-'+hov);
            }
            const inner=el.querySelector('.clp-item-inner')||el;
            const click=inter.click||'none';
            if(click && click!=='none'){
              el.style.cursor='pointer';
              inner.style.cursor='pointer';
              el.addEventListener('click', (e)=>{
                e.stopPropagation();
                const scene=this.project.scenes[this.idx]||{};
                const trig=scene.trigger||{};
                const branches=scene.branches||[];
                let shouldAdvance=false;
                let branchTarget=null;
                const br=branches.find(b=>b.type==='button' && b.sourceItemId===item.id);
                if(br){
                  shouldAdvance=true;
                  branchTarget=br.targetSceneId;
                } else {
                  shouldAdvance=trig.type==='button' && (!trig.targetItemId || trig.targetItemId===item.id);
                }
                // Pasar branchTarget a handleClickEffect via item._branchTarget temporal
                if(branchTarget) item._branchTarget=branchTarget;
                this.handleClickEffect(el, item, shouldAdvance);
                if(branchTarget) delete item._branchTarget;
              });
            }
          }
          handleClickEffect(el, item, shouldAdvance){
            const inter=item.interact||{};
            const click=inter.click||'none';
            const inner=el.querySelector('.clp-item-inner')||el;
            const intensity=inter.intensity==null?1:inter.intensity;
            const branchTarget=item._branchTarget||null;
            const doAdvance=()=>{
              if(!shouldAdvance) return;
              if(branchTarget) setTimeout(()=>this.goToSceneById(branchTarget), 420);
              else setTimeout(()=>this.advance(), 420);
            };
            if(click==='bounce'){
              inner.classList.remove('clp-bounce'); void inner.offsetWidth; inner.classList.add('clp-bounce');
              if(this.project.sound!==false) CLP_AUDIO.pop();
              setTimeout(()=>inner.classList.remove('clp-bounce'),700);
              doAdvance();
            } else if(click==='flip'){
              inner.classList.remove('clp-flip'); void inner.offsetWidth; inner.classList.add('clp-flip');
              if(this.project.sound!==false) CLP_AUDIO.pop();
              setTimeout(()=>inner.classList.remove('clp-flip'),700);
              doAdvance();
            } else if(click==='shake'){
              inner.classList.remove('clp-shake-anim'); void inner.offsetWidth; inner.classList.add('clp-shake-anim');
              if(this.project.sound!==false) CLP_AUDIO.blip(180,.12,'square',.04);
              setTimeout(()=>inner.classList.remove('clp-shake-anim'),500);
              doAdvance();
            } else if(click==='confetti'){
              try{ this.spawnConfetti(el); }catch(e){}
              try{ if(this.project.sound!==false) CLP_AUDIO.confettiPop(); }catch(e){}
              doAdvance();
            } else if(click==='sound'){
              CLP_AUDIO.chime();
              clpPulse(inner);
              doAdvance();
            } else if(click==='next'){
              if(this.project.sound!==false) CLP_AUDIO.pop();
              this.advance();
            } else if(click==='clip'){
              const clip=inter.clip;
              if(clip && clip.keyframes && clip.keyframes.length){
                this.playClickClip(el, item);
                if(this.project.sound!==false) CLP_AUDIO.pop();
                doAdvance();
              } else {
                // fallback bounce
                inner.classList.remove('clp-bounce'); void inner.offsetWidth; inner.classList.add('clp-bounce');
                setTimeout(()=>inner.classList.remove('clp-bounce'),600);
                doAdvance();
              }
            } else {
              doAdvance();
            }
          }
          spawnConfetti(el){
            try{
              const rect=this.stage.getBoundingClientRect();
              const stage=this.stage;
              const colors=['#38bdf8','#f59e0b','#10b981','#ef4444','#a855f7','#facc15'];
              for(let i=0;i<18;i++){
                const p=document.createElement('div');
                p.className='clp-confetti';
                p.style.left=(parseFloat(el.style.left||0)+ (el.offsetWidth/2||50) + (Math.random()*60-30))+'px';
                p.style.top=(parseFloat(el.style.top||0)+ 10)+'px';
                p.style.background=colors[i%colors.length];
                p.style.transform='rotate('+(Math.random()*360)+'deg)';
                stage.appendChild(p);
                const dx=(Math.random()*120-60);
                const dur=700+Math.random()*500;
                if(typeof p.animate==='function'){
                  try{
                    const a=p.animate([
                      {transform:'translate(0,0) rotate(0deg)', opacity:1},
                      {transform:'translate('+dx+'px, 110px) rotate('+(360+Math.random()*360)+'deg)', opacity:0}
                    ],{duration:dur, easing:'cubic-bezier(.25,.46,.45,.94)'});
                    if(a && a.onfinish!==undefined) a.onfinish=()=>{ try{p.remove();}catch(e){} };
                  }catch(e){}
                }
                setTimeout(()=>{ try{ if(p.parentNode) p.remove(); }catch(e){} }, dur+50);
              }
            }catch(e){ }
          }
          playClickClip(el, item){
            const clip=item.interact.clip;
            if(!clip || !clip.keyframes) return;
            const kfs=clip.keyframes.slice().sort((a,b)=>a.t-b.t);
            if(!kfs.length) return;
            const dur=Math.max(0.3, clip.duration||0.7);
            const t0=performance.now();
            const tick=(now)=>{
              const t=(now - t0)/1000;
              if(t>=dur){ clpApplyState(el, clpStateAt({x:0,y:0,motion:{keyframes:kfs}}, kfs[kfs.length-1].t,0)); return; }
              // map t to kf time
              const kt=(t/dur)* (kfs[kfs.length-1].t - kfs[0].t) + kfs[0].t;
              const tmp={x:item.x||0, y:item.y||0, motion:{keyframes:kfs}};
              const st=clpStateAt(tmp, kt, t);
              if(st) clpApplyState(el, st);
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
          renderItem(item) {
            const el = document.createElement('div');
            el.className = 'clp-item';
            el.setAttribute('data-id', item.id);
            el.style.left = (item.x || 0) + 'px';
            el.style.top = (item.y || 0) + 'px';
            if (item.width) el.style.width = item.width + 'px';
            if (item.height) el.style.height = item.height + 'px';
            // width/height from clip state will overwrite via clpApplyState, set initial as fallback
            const inner=document.createElement('div');
            inner.className='clp-item-inner';
            el.appendChild(inner);
            const mono = "'JetBrains Mono', monospace";
            const sans = "'Inter', -apple-system, sans-serif";
            switch (item.type) {
              case 'text':
                inner.style.padding = '8px 12px'; inner.style.borderRadius = '6px';
                inner.style.background = item.bgColor || 'transparent';
                inner.style.color = item.color || '#fff';
                inner.style.fontSize = (item.fontSize || 14) + 'px';
                inner.style.fontFamily = item.fontFamily === 'monospace' ? mono : sans;
                inner.style.lineHeight = '1.4';
                inner.textContent = item.text || 'Texto';
                if(item.width) el.style.width=item.width+'px';
                break;
              case 'button':
                el.setAttribute('data-kind', 'button');
                inner.style.background = item.bgColor || '#0284c7';
                inner.style.color = item.color || '#fff';
                inner.style.borderRadius = '8px'; inner.style.fontWeight = '700'; inner.style.fontSize = '13px';
                inner.style.display = 'flex'; inner.style.alignItems = 'center'; inner.style.justifyContent = 'center';
                inner.style.textAlign = 'center'; inner.style.padding = '0 12px';
                inner.style.boxShadow = '0 6px 20px rgba(0,0,0,0.4)';
                inner.style.width='100%'; inner.style.height='100%';
                if(item.width) el.style.width=item.width+'px';
                if(item.height) el.style.height=item.height+'px'; else el.style.height='44px';
                inner.textContent = item.text || 'Botón';
                break;
              case 'pc':
                el.style.width = '200px'; inner.style.background = '#111827';
                inner.style.border = '1px solid rgba(255,255,255,0.15)'; inner.style.borderRadius = '10px'; inner.style.padding = '12px';
                inner.innerHTML =
                  '<div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">' +
                    '<span style="font-size:20px;">🖥️</span>' +
                    '<span class="clp-pc-name" style="font-weight:700; font-size:12px; color:#fff;">' + clpEsc(item.name || 'PC') + '</span>' +
                  '</div>' +
                  '<div class="clp-pc-ip" style="font-family:' + mono + '; font-size:11px; color:#38bdf8;">IP: ' + clpEsc(item.ip || '192.168.1.1') + '</div>';
                break;
              case 'terminal':
                el.setAttribute('data-kind', 'terminal');
                el.style.width = (item.width || 500) + 'px';
                inner.innerHTML =
                  '<div class="clp-term">' +
                    '<div class="clp-term-bar">' +
                      '<span class="clp-term-dot" style="background:#ef4444;"></span>' +
                      '<span class="clp-term-dot" style="background:#f59e0b;"></span>' +
                      '<span class="clp-term-dot" style="background:#10b981;"></span>' +
                      '<span class="clp-term-title">' + clpEsc(item.title || 'bash') + '</span>' +
                    '</div>' +
                    '<div class="clp-term-body">Teclea <span class="clp-term-expected" style="color:#38bdf8; font-weight:700;">' +
                      clpEsc(item.expected || '') + '</span> y pulsa Enter.' +
                      (item.output ? '<pre class="clp-term-output" style="margin:8px 0 0; color:#4ade80; white-space:pre-wrap; font-size:11px;">' + clpEsc(item.output) + '</pre>' : '') +
                    '</div>' +
                    '<div class="clp-term-promptline">' +
                      '<span class="clp-term-prompt">root@pc:~#</span>' +
                      '<input type="text" class="clp-term-input" placeholder="Escribe aquí..." autocomplete="off">' +
                    '</div>' +
                  '</div>';
                break;
              case 'code':
                el.style.width = (item.width || 460) + 'px';
                inner.innerHTML =
                  '<div class="clp-code">' +
                    '<div class="clp-code-bar">📄 ' + clpEsc(item.title || 'script.sh') + '</div>' +
                    '<pre>' + clpEsc(item.text || '') + '</pre>' +
                  '</div>';
                break;
              case 'photo': {
                el.style.width = (item.width || 320) + 'px';
                el.style.height = (item.height || 200) + 'px';
                el.style.overflow = 'hidden';
                inner.style.borderRadius = (item.radius || 10) + 'px';
                inner.style.overflow='hidden'; inner.style.width='100%'; inner.style.height='100%';
                el.style.borderRadius = (item.radius || 10) + 'px';
                const img = document.createElement('img');
                img.className = 'clp-photo';
                img.alt = item.text || '';
                img.style.borderRadius = (item.radius || 10) + 'px';
                img.style.width='100%'; img.style.height='100%'; img.style.objectFit='cover';
                img.src = item.src || '';
                img.onerror = function () {
                  this.style.display = 'none';
                  inner.style.display = 'flex'; inner.style.alignItems = 'center'; inner.style.justifyContent = 'center';
                  inner.style.border = '2px dashed rgba(148,163,184,.4)';
                  inner.style.color = '#64748b'; inner.style.fontSize = '12px'; inner.style.fontFamily = sans;
                  inner.textContent = '🖼️ Imagen no disponible';
                };
                inner.appendChild(img);
                break;
              }
              case 'shape':
                el.style.width = (item.width || 120) + 'px';
                el.style.height = (item.height || 120) + 'px';
                inner.style.width='100%'; inner.style.height='100%';
                inner.style.background = item.bgColor || '#38bdf8';
                inner.style.border = '2px solid ' + (item.borderColor || 'transparent');
                inner.style.borderRadius = item.circle ? '50%' : (item.radius || 8) + 'px';
                inner.style.boxShadow = '0 10px 30px rgba(0,0,0,.4)';
                break;
              case 'emoji':
                inner.style.fontSize = (item.fontSize || 64) + 'px';
                inner.style.lineHeight = '1';
                inner.style.filter = 'drop-shadow(0 8px 16px rgba(0,0,0,.45))';
                inner.textContent = item.text || '🚀';
                break;
              case 'arrow':
                inner.style.display = 'flex'; inner.style.flexDirection = 'column'; inner.style.alignItems = 'center';
                inner.innerHTML =
                  '<div style="background:#2563eb; color:#fff; font-size:11px; font-weight:700; padding:6px 12px; border-radius:6px; box-shadow:0 4px 12px rgba(37,99,235,0.5);">' +
                    clpEsc(item.text || 'Mira aquí') +
                  '</div>' +
                  '<div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #2563eb;"></div>';
                break;
              case 'image':
                el.style.width=(item.width||240)+'px'; el.style.height=(item.height||120)+'px';
                inner.style.background = item.bgColor || '#1e293b';
                inner.style.border = '2px solid ' + (item.borderColor || '#38bdf8');
                inner.style.borderRadius = '8px'; inner.style.padding = '12px';
                inner.style.display = 'flex'; inner.style.alignItems = 'center'; inner.style.justifyContent = 'center';
                inner.style.textAlign = 'center'; inner.style.fontSize = '13px'; inner.style.fontWeight = '600';
                inner.style.color = item.textColor || '#fff';
                inner.style.width='100%'; inner.style.height='100%';
                inner.textContent = item.text || 'Caja / Infografía';
                break;
            }
            // aplicar radius inicial si viene en item
            if(item.radius!=null) inner.style.borderRadius=item.radius+'px';
            return el;
          }
        }

      const STORAGE_KEY = 'cyberlab6_project';
    const WIDGET_KEY = 'cyberlab6_widgets';

    const EASE_FNS = {
      'linear': p => p,
      'ease-in': p => p * p * p,
      'ease-out': p => 1 - Math.pow(1 - p, 3),
      'ease-in-out': p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2,
      'spring': p => { const c = 2.2; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
    };
    const EASE_LABELS = { 'linear': 'Lineal', 'ease-in': 'Acelerar (ease-in)', 'ease-out': 'Frenar (ease-out)', 'ease-in-out': 'Suave (ease-in-out)', 'spring': '🌀 Muelle (overshoot)' };
    const TYPE_ICONS = { text: '📝', button: '🔘', terminal: '💻', code: '📄', pc: '🖥️', photo: '🖼️', image: '📦', shape: '⬤', emoji: '😄', arrow: '➡️' };
    const FX_LABELS = { 'none': 'Ninguno', 'pulse': '💓 Pulso (tamaño)', 'float': '🎈 Flotar (arriba/abajo)', 'spin': '🔄 Girar continuo', 'shake': '📳 Vibrar' };
    const HOVER_LABELS = { 'none':'— Sin efecto', 'grow':'🔍 Crecer', 'tilt':'〰️ Inclinar', 'glow':'✨ Brillo', 'shake':'📳 Temblor', 'float':'🎈 Flotar' };
    const CLICK_LABELS = { 'none':'— Nada', 'bounce':'🏀 Rebote', 'flip':'🔄 Volteo', 'shake':'📳 Temblor', 'confetti':'🎉 Confeti', 'sound':'🔊 Sonido', 'next':'➡️ Avanzar escena', 'clip':'🎬 Clip personalizado' };
    const WIDGET_BUILTINS = [
      { id:'w_basic_text', name:'Texto', icon:'📝', desc:'Texto libre — editable y animable por keyframes', item:{ type:'text', x:200, y:220, width:360, text:'Texto libre', fontSize:18, color:'#ffffff', bgColor:'transparent', interact:{hover:'none', click:'none', intensity:1} } },
      { id:'w_basic_button', name:'Botón', icon:'🔘', desc:'Botón que puede disparar subcaminos', item:{ type:'button', x:380, y:300, width:200, height:48, text:'Continuar ➔', bgColor:'#0284c7', color:'#fff', interact:{hover:'grow', click:'bounce', intensity:1} } },
      { id:'w_basic_terminal', name:'Terminal', icon:'💻', desc:'Terminal con comando — éxito/fallo → escenas', item:{ type:'terminal', x:200, y:180, width:600, title:'bash', expected:'ls', output:'archivo1.txt  archivo2.txt', interact:{hover:'none', click:'none', intensity:1} } },
      { id:'w_basic_code', name:'Código', icon:'📝', desc:'Bloque de código con texto animable', item:{ type:'code', x:200, y:180, width:500, title:'script.sh', text:'echo \"Hola mundo\"', interact:{hover:'none', click:'none', intensity:1} } },
      { id:'w_basic_pc', name:'PC / Nodo', icon:'🖥️', desc:'Nodo de red con IP', item:{ type:'pc', x:400, y:250, name:'Servidor', ip:'192.168.1.10', interact:{hover:'none', click:'none', intensity:1} } },
      { id:'w_btn_neon', name:'Botón Neón', icon:'🔘', desc:'Botón con pulso + hover brillo', item:{ type:'button', x:380, y:280, width:220, height:50, text:'¡Púlsame! ✨', bgColor:'#0284c7', color:'#fff', fx:{type:'pulse', amp:0.7, speed:1.1}, interact:{hover:'glow', click:'bounce', intensity:1} } },
      { id:'w_card_glass', name:'Tarjeta Glass', icon:'📦', desc:'Caja translúcida flotante', item:{ type:'image', x:300, y:180, width:380, height:160, text:'Tarjeta destacada con efecto float', bgColor:'rgba(15,23,42,0.85)', borderColor:'#38bdf8', textColor:'#f8fafc', fx:{type:'float', amp:1, speed:0.9}, interact:{hover:'float', click:'confetti', intensity:1} } },
      { id:'w_emoji_jump', name:'Emoji Saltarín', icon:'🚀', desc:'Emoji que rebota al hacer clic', item:{ type:'emoji', x:470, y:300, text:'🚀', fontSize:64, motion:{loop:true, keyframes:[{t:0,x:470,y:300,scale:1,rot:0,opacity:1,ease:'ease-in-out'},{t:1,x:470,y:270,scale:1.15,rot:8,opacity:1,ease:'ease-in-out'},{t:2,x:470,y:300,scale:1,rot:0,opacity:1,ease:'ease-in-out'}]}, interact:{hover:'grow', click:'bounce', intensity:1.2} } },
      { id:'w_shape_spin', name:'Forma Giratoria', icon:'⬤', desc:'Círculo con giro continuo', item:{ type:'shape', x:450, y:250, width:120, height:120, bgColor:'#a855f7', circle:true, fx:{type:'spin', amp:1, speed:0.6}, interact:{hover:'tilt', click:'flip', intensity:1} } },
      { id:'w_text_glow', name:'Título Brillo', icon:'📝', desc:'Texto con hover brillo', item:{ type:'text', x:200, y:200, width:600, text:'TÍTULO QUE BRILLA AL PASAR EL RATÓN', fontSize:28, color:'#38bdf8', bgColor:'transparent', interact:{hover:'glow', click:'sound', intensity:1} } },
      { id:'w_photo_pop', name:'Foto Pop', icon:'🖼️', desc:'Foto con clip personalizado al clic', item:{ type:'photo', x:340, y:160, width:320, height:200, radius:14, src:'', interact:{hover:'grow', click:'clip', intensity:1, clip:{duration:0.7, keyframes:[{t:0,x:340,y:160,scale:1,rot:0,opacity:1,ease:'ease-out'},{t:0.15,x:340,y:155,scale:1.18,rot:-2,opacity:1,ease:'ease-in-out'},{t:0.35,x:340,y:160,scale:0.96,rot:2,opacity:1,ease:'ease-in-out'},{t:0.7,x:340,y:160,scale:1,rot:0,opacity:1,ease:'ease-out'}]}} } },
      { id:'w_arrow', name:'Flecha', icon:'➡️', desc:'Flecha indicadora con hover', item:{ type:'arrow', x:300, y:200, text:'➡️ Sigue por aquí', interact:{hover:'grow', click:'shake', intensity:1} } }
    ];

    function hasLoopFx(item) { return item.fx && item.fx.type && item.fx.type !== 'none'; }
    function hasInteract(item){ return item.interact && ((item.interact.hover && item.interact.hover!=='none') || (item.interact.click && item.interact.click!=='none')); }
    function itemStateAt(item, t, withFx = true) {
      const live = (item.motion && item.motion.keyframes && item.motion.keyframes.length) || hasLoopFx(item);
      if (!live) return null;
      return clpStateAt(item, t, withFx ? t : 0);
    }
    function kfSnapshot(item, t) {
      const st = clpStateAt(item, t, 0);
      const live = (item.motion && item.motion.keyframes && item.motion.keyframes.length);
      if (st && live) {
        return {
          t: Math.round(t * 100) / 100,
          x: Math.round(st.x), y: Math.round(st.y),
          scale: Math.round(st.scale * 100) / 100, rot: Math.round(st.rot), opacity: Math.round(st.opacity * 100) / 100,
          w: st.w != null ? Math.round(st.w) : undefined,
          h: st.h != null ? Math.round(st.h) : undefined,
          radius: st.radius != null ? Math.round(st.radius) : undefined,
          bgColor: st.bgColor || undefined,
          color: (st.color && st.color !== item.color) ? st.color : undefined,
          borderColor: st.borderColor || undefined,
          fontSize: (st.fontSize != null && st.fontSize !== item.fontSize) ? Math.round(st.fontSize) : undefined,
          text: (st.text != null && st.text !== item.text) ? st.text : undefined,
          title: (st.title != null && st.title !== item.title) ? st.title : undefined,
          expected: (st.expected != null && st.expected !== item.expected) ? st.expected : undefined,
          output: (st.output != null && st.output !== item.output) ? st.output : undefined,
          name: (st.name != null && st.name !== item.name) ? st.name : undefined,
          ip: (st.ip != null && st.ip !== item.ip) ? st.ip : undefined,
          ease: 'ease-in-out'
        };
      }
      return {
        t: Math.round(t * 100) / 100,
        x: item.x || 0, y: item.y || 0,
        scale: item.scale || 1, rot: item.rot || 0, opacity: 1,
        w: item.width != null ? item.width : undefined,
        h: item.height != null ? item.height : undefined,
        radius: item.radius != null ? item.radius : undefined,
        ease: 'ease-in-out'
      };
    }

    function demoProject() {
      return {
        title: "Práctica de Redes (Artículo Demo v6)",
        sound: true,
        scrollMode: false,
        caminos: [
          {id:"camino_principal", title:"Camino Principal", color:"#38bdf8", sceneIds:["scene_1","scene_2","scene_3","scene_4"]}
        ],
        scenes: [
          {
            id: "scene_1", title: "1. Intro: Bézier + pulso", bgColor: "#000000", bgType: "color",
            transition: "fade", fx: "stars", duration: 6,
            trigger: { type: "button", targetItemId: "btn_start", expectedCommand: "" },
            items: [
              { id: "text_intro", type: "text", x: 200, y: 210, width: 620, text: "¿Preparado para empezar la práctica?", fontSize: 24, color: "#38bdf8", fontFamily: "monospace", anim: { type: "typewriter", delay: 0.4, duration: 1.6 } },
              { id: "rocket", type: "emoji", x: 120, y: 190, text: "🚀", fontSize: 54,
                motion: { loop: true, keyframes: [
                  { t: 0, x: 100, y: 210, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out", ctrl: { x: 340, y: 40 } },
                  { t: 3, x: 820, y: 150, scale: 1.25, rot: 14, opacity: 1, ease: "ease-in-out", ctrl: { x: 520, y: 430 } },
                  { t: 6, x: 100, y: 210, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" }
                ] } },
              { id: "btn_start", type: "button", x: 380, y: 330, width: 240, height: 50, text: "COMENZAR PRÁCTICA ▶", bgColor: "#0284c7", color: "#ffffff", anim: { type: "zoom", delay: 2.3, duration: 0.5 }, fx: { type: "pulse", amp: 0.6, speed: 1.2 } }
            ]
          },
          {
            id: "scene_2", title: "2. Dos PCs + paquete animado", bgColor: "#070a12", bgType: "color",
            transition: "slide-left", fx: "grid", duration: 7,
            trigger: { type: "button", targetItemId: "btn_to_term", expectedCommand: "" },
            items: [
              { id: "pc_a", type: "pc", x: 120, y: 200, name: "PC-A (Cliente)", ip: "192.168.1.50", anim: { type: "slide-left", delay: 0.2, duration: 0.6 } },
              { id: "pc_b", type: "pc", x: 660, y: 200, name: "PC-B (Gateway)", ip: "192.168.1.1", anim: { type: "slide-right", delay: 0.4, duration: 0.6 } },
              { id: "packet", type: "emoji", x: 330, y: 240, text: "✉️", fontSize: 40,
                motion: { loop: true, keyframes: [
                  { t: 0, x: 330, y: 245, scale: 0.9, rot: 0, opacity: 0, ease: "ease-in-out" },
                  { t: 0.6, x: 360, y: 235, scale: 1, rot: 0, opacity: 1, ease: "linear" },
                  { t: 2.2, x: 640, y: 235, scale: 1, rot: 0, opacity: 1, ease: "ease-out" },
                  { t: 2.7, x: 665, y: 245, scale: 0.8, rot: 0, opacity: 0, ease: "linear" },
                  { t: 3.4, x: 640, y: 290, scale: 0.8, rot: 0, opacity: 0, ease: "linear" },
                  { t: 3.9, x: 610, y: 300, scale: 1, rot: 0, opacity: 1, ease: "linear" },
                  { t: 5.6, x: 350, y: 300, scale: 1, rot: 0, opacity: 1, ease: "ease-out" },
                  { t: 6.2, x: 330, y: 295, scale: 0.8, rot: 0, opacity: 0, ease: "linear" }
                ] } },
              { id: "explainer_card", type: "text", x: 280, y: 80, width: 440, text: "Ambos equipos están en la misma red local. El sobre viaja de A a B y vuelve con la respuesta.", fontSize: 14, color: "#f8fafc", bgColor: "rgba(15, 23, 42, 0.85)", anim: { type: "fade", delay: 0.9, duration: 0.7 } },
              { id: "btn_to_term", type: "button", x: 370, y: 420, width: 260, height: 48, text: "Desplegar Terminal de PC-A ➔", bgColor: "#2563eb", color: "#ffffff", anim: { type: "slide-up", delay: 1.4, duration: 0.5 } }
            ]
          },
          {
            id: "scene_3", title: "3. Terminal interactivo", bgColor: "#070a12", bgType: "color",
            transition: "zoom", fx: "matrix", duration: 8,
            trigger: { type: "terminal", targetItemId: "", expectedCommand: "arp -a" },
            items: [
              { id: "arrow_pc", type: "arrow", x: 170, y: 70, text: "Escribe 'arp -a' en la consola", anim: { type: "slide-down", delay: 0.2, duration: 0.5 },
                motion: { loop: true, keyframes: [
                  { t: 0, x: 170, y: 70, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" },
                  { t: 1, x: 170, y: 86, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" },
                  { t: 2, x: 170, y: 70, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" }
                ] } },
              { id: "term_main", type: "terminal", x: 180, y: 180, width: 640, title: "root@client-desktop:~ (bash)", expected: "arp -a", output: "? (192.168.1.1) at 52:54:00:12:34:56 [ether] on eth0\n[✓] Entrada de Gateway confirmada.", anim: { type: "zoom", delay: 0.5, duration: 0.6 } }
            ]
          },
          {
            id: "scene_4", title: "4. Resumen (avanza sola)", bgColor: "#f8fafc", bgColor2: "#dbeafe", bgType: "gradient", bgAngle: 160,
            transition: "fade", fx: "none", duration: 7,
            trigger: { type: "auto", targetItemId: "", expectedCommand: "" },
            items: [
              { id: "paint_title", type: "text", x: 100, y: 60, width: 800, text: "¡Resumen: cualquier fondo, cualquier caja, cualquier orden!", fontSize: 26, color: "#ef4444", fontFamily: "sans-serif", anim: { type: "slide-down", delay: 0.2, duration: 0.6 } },
              { id: "paint_box_1", type: "image", x: 100, y: 170, width: 360, height: 180, text: "Caja de notas personalizada con borde grueso", bgColor: "#fef08a", borderColor: "#ca8a04", textColor: "#854d0e",
                motion: { loop: true, keyframes: [
                  { t: 0, x: 100, y: 170, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" },
                  { t: 1.75, x: 100, y: 158, scale: 1, rot: -1, opacity: 1, ease: "ease-in-out" },
                  { t: 3.5, x: 100, y: 170, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" },
                  { t: 5.25, x: 100, y: 182, scale: 1, rot: 1, opacity: 1, ease: "ease-in-out" },
                  { t: 7, x: 100, y: 170, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" }
                ] } },
              { id: "paint_box_2", type: "image", x: 520, y: 170, width: 380, height: 180, text: "Esta escena avanza sola a los 7 segundos. Sin barras ni líneas: limpieza total.", bgColor: "#bbf7d0", borderColor: "#16a34a", textColor: "#166534",
                motion: { loop: true, keyframes: [
                  { t: 0, x: 520, y: 170, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" },
                  { t: 1.75, x: 520, y: 182, scale: 1, rot: 1, opacity: 1, ease: "ease-in-out" },
                  { t: 3.5, x: 520, y: 170, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" },
                  { t: 5.25, x: 520, y: 158, scale: 1, rot: -1, opacity: 1, ease: "ease-in-out" },
                  { t: 7, x: 520, y: 170, scale: 1, rot: 0, opacity: 1, ease: "ease-in-out" }
                ] } },
              { id: "confetti", type: "emoji", x: 470, y: 420, text: "🎉", fontSize: 56, anim: { type: "zoom", delay: 1, duration: .5 },
                motion: { loop: true, keyframes: [
                  { t: 0, x: 470, y: 420, scale: 1, rot: -8, opacity: 1, ease: "ease-in-out" },
                  { t: 1.2, x: 470, y: 400, scale: 1.15, rot: 8, opacity: 1, ease: "ease-in-out" },
                  { t: 2.4, x: 470, y: 420, scale: 1, rot: -8, opacity: 1, ease: "ease-in-out" }
                ] } },
              { id: "spinner", type: "shape", x: 60, y: 440, width: 90, height: 90, bgColor: "#a855f7", borderColor: "#c084fc", circle: false, radius: 18, fx: { type: "spin", amp: 1, speed: 0.5 }, anim: { type: "zoom", delay: .6, duration: .5 } }
            ]
          }
        ]
      };
    }

    function blankProject() {
      return {
        title: "Artículo sin título", sound: true, scrollMode: false,
        caminos: [{id:"camino_"+Date.now().toString(36), title:"Camino Principal", color:"#38bdf8", sceneIds:[]}],
        scenes: [{
          id: "scene_" + Date.now().toString(36), title: "Escena 1",
          bgColor: "#090d16", bgType: "color", transition: "fade", fx: "none", duration: 5,
          trigger: { type: "auto", targetItemId: "", expectedCommand: "" },
          items: [{
            id: "txt_" + Date.now().toString(36), type: "text", x: 150, y: 200, width: 700,
            text: "Escribe aquí tu texto...", fontSize: 22, color: "#ffffff",
            anim: { type: "typewriter", delay: 0.3, duration: 1.5 }
          }]
        }]
      };
    }

    /* ===== Encoder GIF89a animado, sin dependencias ===== */
    class GifEncoder {
      constructor(w, h) { this.w = w; this.h = h; this.frames = []; }
      addFrame(rgba, delayMs = 100) { this.frames.push({ rgba, delayMs }); }
      _nearest(r, g, b) {
        const ri = Math.min(5, Math.round(r / 51)), gi = Math.min(5, Math.round(g / 51)), bi = Math.min(5, Math.round(b / 51));
        return ri * 36 + gi * 6 + bi;
      }
      _lzw(indices, minCodeSize) {
        const clear = 1 << minCodeSize, eoi = clear + 1;
        let dictSize = eoi + 1, codeSize = minCodeSize + 1;
        const dict = new Map();
        let out = [], buf = 0, bufLen = 0;
        const write = (code) => {
          buf |= code << bufLen; bufLen += codeSize;
          while (bufLen >= 8) { out.push(buf & 0xff); buf >>>= 8; bufLen -= 8; }
        };
        write(clear);
        let prefix = indices[0];
        for (let i = 1; i < indices.length; i++) {
          const k = indices[i], key = prefix * 4096 + k;
          if (dict.has(key)) { prefix = dict.get(key); }
          else {
            write(prefix);
            if (dictSize < 4096) {
              dict.set(key, dictSize++);
              if (dictSize > (1 << codeSize) && codeSize < 12) codeSize++;
            } else {
              write(clear); dict.clear(); dictSize = eoi + 1; codeSize = minCodeSize + 1;
            }
            prefix = k;
          }
        }
        write(prefix); write(eoi);
        if (bufLen > 0) out.push(buf & 0xff);
        return out;
      }
      encode() {
        const bytes = [];
        const push = (...b) => b.forEach(x => bytes.push(x));
        const str = s => { for (const c of s) push(c.charCodeAt(0)); };
        const u16 = v => { push(v & 0xff, (v >> 8) & 0xff); };
        str('GIF89a'); u16(this.w); u16(this.h);
        push(0xF7, 0, 0);
        for (let i = 0; i < 216; i++) { push(Math.floor(i / 36) * 51, Math.floor(i / 6) % 6 * 51, i % 6 * 51); }
        for (let i = 216; i < 256; i++) push(0, 0, 0);
        push(0x21, 0xFF, 0x0B); str('NETSCAPE2.0'); push(3, 1); u16(0); push(0);
        for (const f of this.frames) {
          push(0x21, 0xF9, 4, 0x04); u16(Math.round(f.delayMs / 10)); push(0, 0);
          push(0x2C); u16(0); u16(0); u16(this.w); u16(this.h); push(0);
          const idx = new Uint8Array(this.w * this.h);
          for (let i = 0; i < this.w * this.h; i++) {
            idx[i] = this._nearest(f.rgba[i * 4], f.rgba[i * 4 + 1], f.rgba[i * 4 + 2]);
          }
          push(8);
          const lzw = this._lzw(idx, 8);
          for (let i = 0; i < lzw.length; i += 255) {
            const chunk = lzw.slice(i, i + 255);
            push(chunk.length, ...chunk);
          }
          push(0);
        }
        push(0x3B);
        return new Uint8Array(bytes);
      }
    }

    class StudioApp {
      constructor() {
        this._seq = 0;
        this.canvasScale = 1;
        this.project = this.loadSaved() || demoProject();
        // migración v5 -> v6: asegurar scrollMode y widgets
        if(this.project.scrollMode==null) this.project.scrollMode=false;
        if(!this.project.caminos) this.project.caminos=[{id:"camino_"+Date.now().toString(36), title:"Camino Principal", color:"#38bdf8", sceneIds: (this.project.scenes||[]).map(s=>s.id)}];
        this.currentSceneIndex = 0;
        this.selectedItemId = null;
        this.selExtra = new Set(); // multiselección (ids secundarios)
        this.selectedKf = null; // { itemId, t }
        this.playheadTime = 0;
        this.playing = false;
        this.loopPlayback = true;
        this.previewPlayer = null;
        this._saveTimer = null;
        this._raf = null;
        this._dragKf = null;
        this._scrubbing = false;
        this._handleDrag = null; // arrastre de asa Bézier
        this.motionClipboard = null; // copiar/pegar animación
        this.sidebarTab = 'scenes';
        // Historial undo/redo
        this.history = [JSON.stringify(this.project)];
        this.histIndex = 0;
        this._histLock = false;
        this._exportCancel = false;

        this.artboard = document.getElementById('artboard');
        this.shell = document.getElementById('artboard-shell');
        this.canvasWrapper = document.getElementById('canvas-area-wrapper');
        this.pathSvg = document.getElementById('motion-path-svg');
        this.scenesListContainer = document.getElementById('scenes-list-container');
        this.inspectorContent = document.getElementById('inspector-content');
        this.inspectorTitle = document.getElementById('inspector-title');
        this.titleInput = document.getElementById('project-title');
        this.tlLabels = document.getElementById('tl-labels');
        this.tlTracks = document.getElementById('tl-tracks');
        this.widgetListEl = document.getElementById('widget-store-list');

        this.isDragging = false;
        this.dragOffset = { x: 0, y: 0 };
        this.activeDragItem = null;

        this.init();
      }

      init() {
        this.titleInput.value = this.project.title;
        this.titleInput.addEventListener('change', () => {
          this.project.title = this.titleInput.value || 'Artículo sin título';
          this.commit();
        });

        this.buildTemplatesMenu();
        this.updateSoundButton();
        this.updateScrollButton();
        this.renderWidgetStore();
        this.renderScenesSidebar();
        this.loadCurrentScene();
        this.fitCanvas();

        this.artboard.addEventListener('mousedown', (e) => {
          if (e.target === this.artboard) this.selectItem(null);
        });
        window.addEventListener('mousemove', (e) => this.handleDragMove(e));
        window.addEventListener('mouseup', () => this.handleDragEnd());
        window.addEventListener('resize', () => this.fitCanvas());

        // Timeline: scrub + arrastre de keyframes
        this.tlTracks.addEventListener('pointerdown', (e) => this.tlPointerDown(e));
        window.addEventListener('pointermove', (e) => this.tlPointerMove(e));
        window.addEventListener('pointerup', (e) => this.tlPointerUp(e));

        window.addEventListener('keydown', (e) => {
          const tag = document.activeElement ? document.activeElement.tagName : '';
          const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
          // Undo/Redo globales
          if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
            if (!typing) { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); }
            return;
          }
          if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
            if (!typing) { e.preventDefault(); this.redo(); }
            return;
          }
          if (e.key === 'Escape') {
            if (document.getElementById('player-modal').classList.contains('active')) this.stopPreview();
            else if (document.getElementById('publish-modal').classList.contains('active')) this.closePublish();
            else if (document.getElementById('export-modal').classList.contains('active')) this.closeExportModal();
            else document.getElementById('tpl-menu').classList.remove('open');
          }
          if (typing) return;
          if (e.code === 'Space') { e.preventDefault(); this.togglePlay(); return; }
          if (e.key === 'k' || e.key === 'K') { e.preventDefault(); this.addKeyframeAtPlayhead(); return; }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            const step = e.shiftKey ? 1 : 0.1;
            const dir = e.key === 'ArrowLeft' ? -1 : 1;
            this.pauseTimeline();
            this.setPlayhead(Math.min(this.sceneDur(), Math.max(0, this.playheadTime + dir * step)));
            return;
          }
          if ((e.key === 'Delete' || e.key === 'Backspace')) {
            e.preventDefault();
            if (this.selectedKf) this.deleteSelectedKeyframe();
            else this.deleteSelectedItem();
          }
        });

        document.getElementById('import-file').addEventListener('change', (e) => this.handleImport(e));
        document.getElementById('publish-download').addEventListener('click', () => this.downloadPublishedHTML());
        document.getElementById('publish-copy').addEventListener('click', () => this.copySnippet());
        document.getElementById('tl-duration').addEventListener('change', (e) => {
          const v = Math.max(1, parseFloat(e.target.value) || 5);
          this.getCurrentScene().duration = v;
          this.playheadTime = Math.min(this.playheadTime, v);
          this.renderTimeline(); this.applyEditorFrame(); this.renderScenesSidebar(); this.commit();
        });
      }

      uid(prefix) { this._seq++; return prefix + '_' + Date.now().toString(36) + '_' + this._seq.toString(36); }

      /* ---------------- persistencia ---------------- */
      loadSaved() {
        try {
          let raw = localStorage.getItem(STORAGE_KEY);
          if(!raw) raw = localStorage.getItem('cyberlab5_project');
          if (!raw) return null;
          const data = JSON.parse(raw);
          if (!data || !Array.isArray(data.scenes)) return null;
          return data;
        } catch (err) { return null; }
      }
      save() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.project));
          const ind = document.getElementById('save-indicator');
          ind.textContent = '✓ Guardado';
          ind.classList.add('flash');
          clearTimeout(this._flashTimer);
          this._flashTimer = setTimeout(() => ind.classList.remove('flash'), 1200);
        } catch (err) {}
      }
      markDirty() { clearTimeout(this._saveTimer); this._saveTimer = setTimeout(() => this.save(), 300); }

      /* ---------------- historial (undo/redo) ---------------- */
      commit() {
        if (this._histLock) return;
        const snap = JSON.stringify(this.project);
        if (snap === this.history[this.histIndex]) return;
        this.history.length = this.histIndex + 1;
        this.history.push(snap);
        if (this.history.length > 120) { this.history.shift(); }
        this.histIndex = this.history.length - 1;
        this.markDirty();
      }
      undo() {
        if (this.histIndex <= 0) return;
        this.histIndex--;
        this._restoreHist();
      }
      redo() {
        if (this.histIndex >= this.history.length - 1) return;
        this.histIndex++;
        this._restoreHist();
      }
      _restoreHist() {
        this._histLock = true;
        try {
          this.project = JSON.parse(this.history[this.histIndex]);
          this.currentSceneIndex = Math.min(this.currentSceneIndex, this.project.scenes.length - 1);
          const sc = this.getCurrentScene();
          if (this.selectedItemId && !sc.items.find(it => it.id === this.selectedItemId)) {
            this.selectedItemId = null; this.selExtra.clear(); this.selectedKf = null;
          }
          this.selExtra.forEach(id => { if (!sc.items.find(it => it.id === id)) this.selExtra.delete(id); });
          this.playheadTime = Math.min(this.playheadTime, this.sceneDur());
          this.titleInput.value = this.project.title;
          this.updateSoundButton();
          this.renderScenesSidebar();
          this.loadCurrentScene();
          this.save();
        } finally { this._histLock = false; }
      }

      /* ---------------- copiar / pegar animación ---------------- */
      copyMotion() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        this.motionClipboard = JSON.stringify({ motion: item.motion || null, fx: item.fx || null, anim: item.anim || null });
        this._toast('Animación copiada 📋');
      }
      pasteMotion() {
        if (!this.motionClipboard) { this._toast('No hay ninguna animación copiada'); return; }
        const scene = this.getCurrentScene();
        const targets = this.selectionIds().map(id => scene.items.find(it => it.id === id)).filter(Boolean);
        if (!targets.length) return;
        const data = JSON.parse(this.motionClipboard);
        targets.forEach(item => {
          if (data.motion) item.motion = JSON.parse(JSON.stringify(data.motion)); else delete item.motion;
          if (data.fx) item.fx = JSON.parse(JSON.stringify(data.fx)); else delete item.fx;
          if (data.anim) item.anim = JSON.parse(JSON.stringify(data.anim)); else delete item.anim;
        });
        this.commit();
        this.loadCurrentScene();
        this._toast('Animación pegada en ' + targets.length + ' elemento(s) ✨');
      }
      _toast(msg) {
        const ind = document.getElementById('save-indicator');
        ind.textContent = msg;
        ind.classList.add('flash');
        clearTimeout(this._flashTimer);
        this._flashTimer = setTimeout(() => { ind.classList.remove('flash'); ind.textContent = ''; }, 1800);
      }

      /* ---------------- orden Z (capas) ---------------- */
      _zValues() { return this.getCurrentScene().items.map(it => it.z || 0); }
      bringToFront() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item.z = Math.max(0, ...this._zValues()) + 1;
        this.commit(); this.loadCurrentScene();
      }
      sendToBack() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item.z = Math.min(0, ...this._zValues()) - 1;
        this.commit(); this.loadCurrentScene();
      }
      layerUp() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item.z = (item.z || 0) + 1;
        this.commit(); this.loadCurrentScene();
      }
      layerDown() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item.z = (item.z || 0) - 1;
        this.commit(); this.loadCurrentScene();
      }

      /* ---------------- selección múltiple ---------------- */
      selectionIds() {
        const ids = [];
        if (this.selectedItemId) ids.push(this.selectedItemId);
        this.selExtra.forEach(id => { if (!ids.includes(id)) ids.push(id); });
        return ids;
      }

      newProject() {
        if (!confirm('¿Crear un artículo nuevo en blanco? (El actual sigue guardado en este navegador y puedes exportarlo a JSON.)')) return;
        this.project = blankProject();
        this.currentSceneIndex = 0; this.selectedItemId = null; this.selExtra.clear(); this.selectedKf = null; this.playheadTime = 0;
        this.titleInput.value = this.project.title;
        this.history = [JSON.stringify(this.project)]; this.histIndex = 0;
        this.renderScenesSidebar(); this.loadCurrentScene(); this.save();
      }
      exportJSON() {
        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(this.project, null, 2));
        const a = document.createElement('a');
        a.href = dataStr; a.download = this.slugify(this.project.title) + '.json'; a.click();
      }
      clickImport() { document.getElementById('import-file').click(); }
      handleImport(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(reader.result);
            if (!data || !Array.isArray(data.scenes)) throw new Error('bad');
            this.project = data;
            this.currentSceneIndex = 0; this.selectedItemId = null; this.selectedKf = null; this.playheadTime = 0;
            this.titleInput.value = this.project.title || 'Artículo sin título';
            this.updateSoundButton();
            this.renderScenesSidebar(); this.loadCurrentScene(); this.save();
          } catch (err) { alert('No se pudo importar: el archivo no es un proyecto válido.'); }
        };
        reader.readAsText(file);
        e.target.value = '';
      }
      slugify(str) {
        return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'articulo';
      }

      /* ---------------- lienzo ---------------- */
      fitCanvas() {
        const availW = this.canvasWrapper.clientWidth - 48;
        const availH = this.canvasWrapper.clientHeight - 48;
        const s = Math.max(0.2, Math.min(1, availW / 1000, availH / 620));
        this.canvasScale = s;
        this.shell.style.width = Math.round(1000 * s) + 'px';
        this.shell.style.height = Math.round(620 * s) + 'px';
        this.artboard.style.transform = 'scale(' + s + ')';
      }

      getCurrentScene() { return this.project.scenes[this.currentSceneIndex]; }

      sceneDur() { return Math.max(0.5, parseFloat(this.getCurrentScene().duration) || 5); }

      sceneBackground(scene) {
        if (scene.bgType === 'gradient') {
          return 'linear-gradient(' + (scene.bgAngle || 135) + 'deg, ' + (scene.bgColor || '#000') + ', ' + (scene.bgColor2 || '#111827') + ')';
        }
        return scene.bgColor || '#000000';
      }

      loadCurrentScene() {
        const scene = this.getCurrentScene();
        this.playheadTime = Math.min(this.playheadTime, this.sceneDur());
        this.selectedKf = null;
        this.artboard.style.background = this.sceneBackground(scene);
        // Reconstruir elementos en orden Z (conservando el svg de trayectorias)
        Array.from(this.artboard.querySelectorAll('.canvas-item')).forEach(el => el.remove());
        clpZItems(scene).forEach(item => this.artboard.appendChild(this.createItemDOM(item)));
        this.applyEditorFrame();
        this.renderInspector();
        this.renderTimeline();
        this.drawMotionPath();
        document.getElementById('tl-duration').value = this.sceneDur();
      }

      applyEditorFrame() {
        const t = this.playheadTime;
        const scene = this.getCurrentScene();
        scene.items.forEach(item => {
          const el = this.artboard.querySelector('[data-id="' + item.id + '"]');
          if (!el) return;
          el.style.zIndex = String(10 + (item.z || 0));
          const hov=(item.interact&&item.interact.hover)||'none';
          el.classList.toggle('hov-grow', hov==='grow');
          el.classList.toggle('hov-tilt', hov==='tilt');
          el.classList.toggle('hov-glow', hov==='glow');
          el.classList.toggle('hov-shake', hov==='shake');
          el.classList.toggle('hov-float', hov==='float');
          const st = itemStateAt(item, t);
          const inner = el.querySelector('.canvas-item-inner') || el;
          if (st) {
            clpApplyState(el, st);
            // Asegurar estilos en inner directamente
            const hasKfColor = item.motion && item.motion.keyframes && item.motion.keyframes.some(k => k.color);
            const effColor = hasKfColor ? (st.color || item.color) : (item.color || st.color);
            if (effColor) inner.style.color = effColor;
            if (item.type === 'image' && (st.textColor || item.textColor)) inner.style.color = st.textColor || item.textColor;
            const effBg = st.bgColor || item.bgColor;
            if (effBg) inner.style.backgroundColor = effBg;
            const effBorder = st.borderColor || item.borderColor;
            if (effBorder) inner.style.borderColor = effBorder;
            const effRadius = st.radius != null ? st.radius : item.radius;
            if (effRadius != null) inner.style.borderRadius = effRadius + 'px';
            const effFs = st.fontSize != null ? st.fontSize : item.fontSize;
            if (effFs != null) inner.style.fontSize = effFs + 'px';
            if (item.fontFamily) inner.style.fontFamily = item.fontFamily === 'monospace' ? 'var(--font-mono)' : 'var(--font-sans)';

            // texto: si el estado o el item llevan texto, actualizar el contenido
            const hasKfText = item.motion && item.motion.keyframes && item.motion.keyframes.some(k => k.text != null && k.text !== item.text);
            const effText = hasKfText ? (st.text != null ? st.text : item.text) : (item.text != null ? item.text : st.text);
            if (effText != null && item.type !== 'terminal' && item.type !== 'pc') {
              if (item.type === 'code') {
                const pre = inner.querySelector('pre');
                if (pre && pre.textContent !== effText) pre.textContent = effText;
              } else if (item.type === 'arrow') {
                const lbl = inner.firstElementChild;
                if (lbl && lbl.textContent !== effText) lbl.textContent = effText;
              } else {
                if (inner.textContent !== effText) inner.textContent = effText;
              }
            }
            if (st.title != null || item.title != null) {
              const tEl = inner.querySelector('.clp-term-title');
              if (tEl) tEl.textContent = st.title != null ? st.title : item.title;
            }
            if (st.expected != null || item.expected != null) {
              const eEl = inner.querySelector('.clp-term-expected');
              if (eEl) eEl.textContent = st.expected != null ? st.expected : item.expected;
            }
            if (st.output != null || item.output != null) {
              const effOut = st.output != null ? st.output : item.output;
              let oEl = inner.querySelector('.clp-term-output');
              if (!oEl && effOut) {
                oEl = document.createElement('pre');
                oEl.className = 'clp-term-output';
                oEl.style.cssText = 'margin:8px 0 0; color:#4ade80; white-space:pre-wrap; font-size:11px;';
                const body = inner.querySelector('.clp-term-body');
                if (body) body.appendChild(oEl);
              }
              if (oEl) oEl.textContent = effOut;
            }
            if (st.name != null || item.name != null) {
              const nEl = inner.querySelector('.clp-pc-name');
              if (nEl) nEl.textContent = st.name != null ? st.name : item.name;
            }
            if (st.ip != null || item.ip != null) {
              const ipEl = inner.querySelector('.clp-pc-ip');
              if (ipEl) ipEl.textContent = 'IP: ' + (st.ip != null ? st.ip : item.ip);
            }
          } else {
            el.style.left = (item.x || 0) + 'px'; el.style.top = (item.y || 0) + 'px';
            el.style.transform = (item.rot || (item.scale && item.scale !== 1))
              ? 'rotate(' + (item.rot || 0) + 'deg) scale(' + (item.scale || 1) + ')' : '';
            el.style.opacity = item.opacity == null ? '' : String(item.opacity);
            if (item.width) el.style.width = item.width + 'px';
            if (item.height) el.style.height = item.height + 'px';
            if (item.radius != null) inner.style.borderRadius = item.radius + 'px'; else inner.style.borderRadius = '';
            if (item.bgColor) inner.style.backgroundColor = item.bgColor; else inner.style.backgroundColor = '';
            if (item.color) inner.style.color = item.color; else inner.style.color = '';
            if (item.type === 'image' && item.textColor) inner.style.color = item.textColor;
            if (item.borderColor) inner.style.borderColor = item.borderColor; else inner.style.borderColor = '';
            if (item.fontSize) inner.style.fontSize = item.fontSize + 'px';
            if (item.fontFamily) inner.style.fontFamily = item.fontFamily === 'monospace' ? 'var(--font-mono)' : 'var(--font-sans)';
            // restaurar texto base
            if (item.type === 'text' && item.text != null) inner.textContent = item.text;
            else if (item.type === 'button' && item.text != null) inner.textContent = item.text;
            else if (item.type === 'emoji' && item.text != null) inner.textContent = item.text;
            else if (item.type === 'image' && item.text != null) inner.textContent = item.text;
            else if (item.type === 'arrow' && item.text != null) {
              const lbl = inner.firstElementChild;
              if (lbl) lbl.textContent = item.text;
            } else if (item.type === 'code' && item.text != null) {
              const pre = inner.querySelector('pre');
              if (pre) pre.textContent = item.text;
            }
          }
        });
        this.updatePlayheadUI();
      }

      createItemDOM(item) {
        const div = document.createElement('div');
        const isSel = item.id === this.selectedItemId;
        const isMulti = this.selExtra.has(item.id);
        let hov = (item.interact && item.interact.hover) || 'none';
        div.className = 'canvas-item' + (isSel ? ' selected' : '') + (isMulti ? ' multisel' : '') + (hov!=='none' ? ' hov-'+hov : '');
        div.dataset.id = item.id;
        div.style.left = (item.x || 0) + 'px';
        div.style.top = (item.y || 0) + 'px';
        div.style.zIndex = String(10 + (item.z || 0));
        if (item.width) div.style.width = item.width + 'px';
        if (item.height) div.style.height = item.height + 'px';

        const inner = document.createElement('div');
        inner.className = 'canvas-item-inner';
        div.appendChild(inner);

        switch (item.type) {
          case 'text':
            inner.style.padding = '8px 12px'; inner.style.borderRadius = '6px';
            inner.style.background = item.bgColor || 'transparent';
            inner.style.color = item.color || '#fff';
            inner.style.fontSize = (item.fontSize || 14) + 'px';
            inner.style.fontFamily = item.fontFamily === 'monospace' ? 'var(--font-mono)' : 'var(--font-sans)';
            inner.style.lineHeight = '1.4';
            inner.textContent = item.text || 'Texto';
            break;
          case 'button':
            inner.style.background = item.bgColor || '#0284c7';
            inner.style.color = item.color || '#fff';
            inner.style.borderRadius = '8px'; inner.style.fontWeight = '700'; inner.style.fontSize = '13px';
            inner.style.display = 'flex'; inner.style.alignItems = 'center'; inner.style.justifyContent = 'center';
            inner.style.textAlign = 'center'; inner.style.padding = '0 12px';
            inner.style.boxShadow = '0 6px 20px rgba(0,0,0,0.4)';
            inner.style.width='100%'; inner.style.height='100%';
            inner.textContent = item.text || 'Botón';
            break;
          case 'pc':
            div.style.width = '200px'; inner.style.background = '#111827';
            inner.style.border = '1px solid rgba(255,255,255,0.15)'; inner.style.borderRadius = '10px'; inner.style.padding = '12px';
            inner.innerHTML =
              '<div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">' +
                '<span style="font-size:20px;">🖥️</span>' +
                '<span class="clp-pc-name" style="font-weight:700; font-size:12px; color:#fff;">' + this.escape(item.name || 'PC') + '</span>' +
              '</div>' +
              '<div class="clp-pc-ip" style="font-family:var(--font-mono); font-size:11px; color:#38bdf8;">IP: ' + this.escape(item.ip || '192.168.1.1') + '</div>';
            break;
          case 'terminal':
            inner.style.background = '#090d14'; inner.style.border = '1px solid rgba(56,189,248,.4)';
            inner.style.borderRadius = '10px'; inner.style.overflow = 'hidden';
            inner.style.boxShadow = '0 16px 40px rgba(0,0,0,0.8)';
            inner.innerHTML =
              '<div style="background:#111827; padding:8px 12px; display:flex; gap:6px; align-items:center;">' +
                '<span style="width:8px;height:8px;border-radius:50%;background:#ef4444;"></span>' +
                '<span style="width:8px;height:8px;border-radius:50%;background:#f59e0b;"></span>' +
                '<span style="width:8px;height:8px;border-radius:50%;background:#10b981;"></span>' +
                '<span class="clp-term-title" style="font-family:var(--font-mono); font-size:11px; color:#94a3b8; margin-left:8px;">' + this.escape(item.title || 'bash') + '</span>' +
              '</div>' +
              '<div class="clp-term-body" style="padding:14px; font-family:var(--font-mono); font-size:12px; color:#cbd5e1;">' +
                'root@host:~# <span class="clp-term-expected" style="color:#38bdf8;">' + this.escape(item.expected || '') + '</span>' +
                (item.output ? '<pre class="clp-term-output" style="margin:8px 0 0; color:#4ade80; white-space:pre-wrap; font-size:11px;">' + this.escape(item.output) + '</pre>' : '') +
              '</div>';
            break;
          case 'code':
            inner.style.background = '#0b1120'; inner.style.border = '1px solid rgba(148,163,184,.25)';
            inner.style.borderRadius = '10px'; inner.style.overflow = 'hidden';
            inner.innerHTML =
              '<div style="background:#111a2e; padding:7px 12px; font-family:var(--font-mono); font-size:11px; color:#7dd3fc; border-bottom:1px solid rgba(148,163,184,.15);">📄 ' + this.escape(item.title || 'script.sh') + '</div>' +
              '<pre style="margin:0; padding:12px 14px; font-family:var(--font-mono); font-size:12px; line-height:1.55; color:#e2e8f0; white-space:pre-wrap;">' + this.escape(item.text || '') + '</pre>';
            break;
          case 'photo': {
            div.style.width = (item.width || 320) + 'px'; div.style.height = (item.height || 200) + 'px';
            div.style.overflow = 'hidden'; div.style.borderRadius = (item.radius || 10) + 'px';
            inner.style.width='100%'; inner.style.height='100%'; inner.style.overflow='hidden'; inner.style.borderRadius=(item.radius||10)+'px';
            div.style.background = '#1e293b';
            const img = document.createElement('img');
            img.src = item.src || '';
            img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;border-radius:' + (item.radius || 10) + 'px;';
            img.onerror = () => {
              img.remove();
              inner.style.display = 'flex'; inner.style.alignItems = 'center'; inner.style.justifyContent = 'center';
              inner.style.border = '2px dashed rgba(148,163,184,.4)'; inner.style.color = '#64748b'; inner.style.fontSize = '12px';
              inner.textContent = '🖼️ Pega una URL de imagen';
            };
            inner.appendChild(img);
            break;
          }
          case 'shape':
            div.style.width = (item.width || 120) + 'px'; div.style.height = (item.height || 120) + 'px';
            inner.style.width='100%'; inner.style.height='100%';
            inner.style.background = item.bgColor || '#38bdf8';
            inner.style.border = '2px solid ' + (item.borderColor || 'transparent');
            inner.style.borderRadius = item.circle ? '50%' : (item.radius || 8) + 'px';
            inner.style.boxShadow = '0 10px 30px rgba(0,0,0,.4)';
            break;
          case 'emoji':
            inner.style.fontSize = (item.fontSize || 64) + 'px';
            inner.style.lineHeight = '1';
            inner.style.filter = 'drop-shadow(0 8px 16px rgba(0,0,0,.45))';
            inner.textContent = item.text || '🚀';
            break;
          case 'arrow':
            inner.style.display = 'flex'; inner.style.flexDirection = 'column'; inner.style.alignItems = 'center';
            inner.innerHTML =
              '<div style="background:#2563eb; color:#fff; font-size:11px; font-weight:700; padding:6px 12px; border-radius:6px; box-shadow:0 4px 12px rgba(37,99,235,0.5);">' + this.escape(item.text || 'Mira aquí') + '</div>' +
              '<div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #2563eb;"></div>';
            break;
          case 'image':
            div.style.background = 'transparent';
            inner.style.background = item.bgColor || '#1e293b';
            inner.style.border = '2px solid ' + (item.borderColor || '#38bdf8');
            inner.style.borderRadius = '8px'; inner.style.padding = '12px';
            inner.style.display = 'flex'; inner.style.alignItems = 'center'; inner.style.justifyContent = 'center';
            inner.style.textAlign = 'center'; inner.style.fontSize = '13px'; inner.style.fontWeight = '600';
            inner.style.color = item.textColor || '#fff'; inner.style.width='100%'; inner.style.height='100%';
            inner.textContent = item.text || 'Caja / Infografía';
            break;
        }
        if(item.interact && item.interact.click && item.interact.click!=='none'){
          div.style.cursor='pointer';
          inner.style.cursor='pointer';
        }

        div.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          if (e.shiftKey) {
            if (this.selExtra.has(item.id)) {
              this.selExtra.delete(item.id);
            } else if (this.selectedItemId !== item.id) {
              this.selExtra.add(item.id);
            }
            this.renderSelectionStyles(); this.renderInspector(); this.renderTimeline(); this.drawMotionPath();
            return;
          }
          const inGroup = this.selectedItemId === item.id || this.selExtra.has(item.id);
          if (inGroup && this.selExtra.has(item.id)) {
            this.selExtra.delete(item.id);
            if (this.selectedItemId) this.selExtra.add(this.selectedItemId);
            this.selectedItemId = item.id;
            this.selectedKf = null;
            this.renderSelectionStyles(); this.renderInspector(); this.renderTimeline(); this.drawMotionPath();
          } else if (!inGroup) {
            this.selectItem(item.id);
          }
          this.startDrag(item, e);
        });
        if(item.interact && item.interact.click && item.interact.click!=='none' && item.interact.click!=='next'){
          div.addEventListener('click', (e)=>{
            if(this.isDragging && this._dragMoved) return;
            if(e.shiftKey) return;
            e.stopPropagation();
            const innerEl = div.querySelector('.canvas-item-inner');
            if(!innerEl) return;
            const c = item.interact.click;
            if(c==='bounce'){ innerEl.classList.remove('clp-bounce'); void innerEl.offsetWidth; innerEl.classList.add('clp-bounce'); setTimeout(()=>innerEl.classList.remove('clp-bounce'),650); }
            else if(c==='flip'){ innerEl.classList.remove('clp-flip'); void innerEl.offsetWidth; innerEl.classList.add('clp-flip'); setTimeout(()=>innerEl.classList.remove('clp-flip'),650); }
            else if(c==='shake'){ innerEl.classList.remove('clp-shake-anim'); void innerEl.offsetWidth; innerEl.classList.add('clp-shake-anim'); setTimeout(()=>innerEl.classList.remove('clp-shake-anim'),500); }
            else if(c==='confetti'){ this.spawnConfettiPreview(div); }
            else if(c==='clip'){ innerEl.classList.remove('clp-bounce'); void innerEl.offsetWidth; innerEl.classList.add('clp-bounce'); setTimeout(()=>innerEl.classList.remove('clp-bounce'),650); }
            try{ CLP_AUDIO.pop(); }catch(e){}
          });
        }
        return div;
      }

      renderSelectionStyles() {
        document.querySelectorAll('.canvas-item').forEach(el => {
          el.classList.toggle('selected', el.dataset.id === this.selectedItemId);
          el.classList.toggle('multisel', this.selExtra.has(el.dataset.id));
        });
      }

      /* ---------------- drag & drop + grabación de keyframes ---------------- */
      startDrag(item, e) {
        this.pauseTimeline();
        this.isDragging = true;
        this.activeDragItem = item;
        this._dragMoved = false;
        const rect = this.artboard.getBoundingClientRect();
        const sx = rect.width / 1000;
        this._grab = { x: this.currentX(item), y: this.currentY(item) };
        this.dragOffset.x = (e.clientX - rect.left) / sx - this._grab.x;
        this.dragOffset.y = (e.clientY - rect.top) / sx - this._grab.y;
        // Grupo: si hay multiselección y el arrastrado pertenece al grupo, se mueven todos
        const groupIds = this.selectionIds();
        if (groupIds.length > 1 && groupIds.includes(item.id)) {
          const scene = this.getCurrentScene();
          this._dragGroup = groupIds.map(id => {
            const it = scene.items.find(x => x.id === id);
            if (!it) return null;
            return {
              item: it,
              x0: it.x || 0, y0: it.y || 0,
              kfs0: it.motion && it.motion.keyframes
                ? it.motion.keyframes.map(k => ({ x: k.x, y: k.y, ctrl: k.ctrl ? { x: k.ctrl.x, y: k.ctrl.y } : null }))
                : null
            };
          }).filter(Boolean);
        } else {
          this._dragGroup = null;
        }
      }
      currentX(item) {
        const st = itemStateAt(item, this.playheadTime, false);
        return st ? st.x : (item.x || 0);
      }
      currentY(item) {
        const st = itemStateAt(item, this.playheadTime, false);
        return st ? st.y : (item.y || 0);
      }
      hasMotion(item) { return item.motion && item.motion.keyframes && item.motion.keyframes.length > 0; }

      handleDragMove(e) {
        if (this._handleDrag) { this.handleDragMoveExtra(e); return; }
        if (!this.isDragging || !this.activeDragItem) return;
        const rect = this.artboard.getBoundingClientRect();
        const sx = rect.width / 1000;
        let newX = Math.round((e.clientX - rect.left) / sx - this.dragOffset.x);
        let newY = Math.round((e.clientY - rect.top) / sx - this.dragOffset.y);
        newX = Math.max(-100, Math.min(newX, 1060));
        newY = Math.max(-100, Math.min(newY, 680));
        this._dragMoved = true;

        const item = this.activeDragItem;

        // Movimiento de grupo: desplaza todos los elementos seleccionados juntos
        if (this._dragGroup) {
          const dx = newX - this._grab.x;
          const dy = newY - this._grab.y;
          this._dragGroup.forEach(g => {
            const it = g.item;
            if (g.kfs0) {
              it.motion.keyframes.forEach((k, i) => {
                const o = g.kfs0[i];
                if (!o) return;
                k.x = Math.round(o.x + dx);
                k.y = Math.round(o.y + dy);
                if (k.ctrl && o.ctrl) { k.ctrl.x = Math.round(o.ctrl.x + dx); k.ctrl.y = Math.round(o.ctrl.y + dy); }
              });
            } else {
              it.x = Math.round(g.x0 + dx);
              it.y = Math.round(g.y0 + dy);
            }
          });
          this.applyEditorFrame();
          this.drawMotionPath();
          return;
        }

        if (this.hasMotion(item)) {
          this.upsertKeyframe(item, this.playheadTime, { x: newX, y: newY });
          this.applyEditorFrame();
          this.drawMotionPath();
          this.renderTimeline();
        } else {
          item.x = newX; item.y = newY;
          const domEl = this.artboard.querySelector('[data-id="' + item.id + '"]');
          if (domEl) { domEl.style.left = newX + 'px'; domEl.style.top = newY + 'px'; }
          const px = document.getElementById('pos-x'), py = document.getElementById('pos-y');
          if (px) { px.value = newX; const l = px.closest('.pf-slider').querySelector('.pf-slider-val'); if (l) l.textContent = newX + 'px'; }
          if (py) { py.value = newY; const l = py.closest('.pf-slider').querySelector('.pf-slider-val'); if (l) l.textContent = newY + 'px'; }
        }
      }
      handleDragEnd() {
        if (this._handleDrag) { this._handleDrag = null; this.commit(); this.drawMotionPath(); return; }
        if (this.isDragging && this._dragMoved) { this.commit(); }
        this.isDragging = false;
        this.activeDragItem = null;
        this._dragGroup = null;
      }

      /* ---------------- keyframes ---------------- */
      ensureMotion(item) {
        if (!item.motion) item.motion = { loop: false, keyframes: [] };
        if (!item.motion.keyframes) item.motion.keyframes = [];
        return item.motion;
      }
      sortMotion(item) {
        if (item.motion && item.motion.keyframes) item.motion.keyframes.sort((a, b) => a.t - b.t);
      }
      upsertKeyframe(item, t, overrides) {
        const m = this.ensureMotion(item);
        const EPS = 0.08;
        let kf = m.keyframes.find(k => Math.abs(k.t - t) < EPS);
        if (!kf) {
          kf = kfSnapshot(item, t);
          m.keyframes.push(kf);
        }
        Object.assign(kf, overrides || {});
        kf.t = Math.round(t * 100) / 100;
        this.sortMotion(item);
        return kf;
      }
      addKeyframeAtPlayhead() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) { alert('Selecciona primero un elemento para animar.'); return; }
        const t = this.playheadTime;
        const m = this.ensureMotion(item);
        if (m.keyframes.length === 0 && t > 0.05) {
          m.keyframes.push(kfSnapshot(item, 0));
        }
        const kf = this.upsertKeyframe(item, t);
        this.selectedKf = { itemId: item.id, t: kf.t };
        this.commit();
        this.renderTimeline(); this.drawMotionPath(); this.renderInspector();
      }
      deleteSelectedKeyframe() {
        if (!this.selectedKf) return;
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedKf.itemId);
        if (!item || !item.motion) return;
        item.motion.keyframes = item.motion.keyframes.filter(k => Math.abs(k.t - this.selectedKf.t) > 0.001);
        if (item.motion.keyframes.length === 0) delete item.motion;
        this.selectedKf = null;
        this.commit();
        this.applyEditorFrame(); this.renderTimeline(); this.drawMotionPath(); this.renderInspector();
      }
      selectKeyframe(itemId, t) {
        this.selectedKf = { itemId, t };
        this.selectItem(itemId);
        this.selectedKf = { itemId, t }; // selectItem pudo borrarlo si era otro item
        this.renderTimeline(); this.renderInspector(); this.drawMotionPath();
      }
      getSelectedKf() {
        if (!this.selectedKf) return null;
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedKf.itemId);
        if (!item || !item.motion) return null;
        const kf = item.motion.keyframes.find(k => Math.abs(k.t - this.selectedKf.t) < 0.05);
        return kf ? { item, kf } : null;
      }
      updateKfEase(val) {
        const sel = this.getSelectedKf();
        if (!sel) return;
        sel.kf.ease = val;
        this.commit();
        this.applyEditorFrame(); this.drawMotionPath();
      }
      drawMotionPath() {
        const svg = this.pathSvg;
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        // limpiar asas anteriores
        this.artboard.querySelectorAll('.kf-handle').forEach(h => h.remove());

        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item || !this.hasMotion(item)) return;
        const kfs = item.motion.keyframes.slice().sort((a, b) => a.t - b.t);
        const el = this.artboard.querySelector('[data-id="' + item.id + '"]');
        const hw = el ? el.offsetWidth / 2 : 20;
        const hh = el ? el.offsetHeight / 2 : 20;
        const NS = 'http://www.w3.org/2000/svg';

        // Trayectoria: segmentos Bézier o rectas
        if (kfs.length >= 2) {
          let d = 'M ' + (kfs[0].x + hw) + ' ' + (kfs[0].y + hh);
          for (let i = 0; i < kfs.length - 1; i++) {
            const a = kfs[i], b = kfs[i + 1];
            if (a.ctrl) {
              d += ' Q ' + a.ctrl.x + ' ' + a.ctrl.y + ' ' + (b.x + hw) + ' ' + (b.y + hh);
            } else {
              d += ' L ' + (b.x + hw) + ' ' + (b.y + hh);
            }
          }
          const path = document.createElementNS(NS, 'path');
          path.setAttribute('d', d);
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke', 'rgba(245,158,11,.8)');
          path.setAttribute('stroke-width', '2');
          path.setAttribute('stroke-dasharray', '6 5');
          svg.appendChild(path);
        }

        // Puntos de keyframe + etiquetas
        kfs.forEach(k => {
          const c = document.createElementNS(NS, 'circle');
          c.setAttribute('cx', k.x + hw); c.setAttribute('cy', k.y + hh); c.setAttribute('r', 6);
          const isSel = this.selectedKf && this.selectedKf.itemId === item.id && Math.abs(this.selectedKf.t - k.t) < 0.05;
          c.setAttribute('fill', isSel ? '#38bdf8' : '#f59e0b');
          c.setAttribute('stroke', '#0f1523'); c.setAttribute('stroke-width', '2');
          c.style.cursor = 'pointer';
          c.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            this.selectKeyframe(item.id, k.t);
            this.setPlayhead(k.t);
          });
          svg.appendChild(c);
          const label = document.createElementNS(NS, 'text');
          label.setAttribute('x', k.x + hw + 8); label.setAttribute('y', k.y + hh - 8);
          label.setAttribute('fill', 'rgba(245,158,11,.95)');
          label.setAttribute('font-size', '10'); label.setAttribute('font-family', 'monospace');
          label.style.pointerEvents = 'none';
          label.textContent = k.t + 's';
          svg.appendChild(label);
        });

        // Asa Bézier del keyframe seleccionado (curvatura del tramo saliente)
        if (this.selectedKf && this.selectedKf.itemId === item.id) {
          const idx = kfs.findIndex(k => Math.abs(k.t - this.selectedKf.t) < 0.001);
          if (idx >= 0 && idx < kfs.length - 1) {
            const k = kfs[idx];
            if (k.ctrl) {
              // línea guía kf → asa
              const ln = document.createElementNS(NS, 'line');
              ln.setAttribute('x1', k.x + hw); ln.setAttribute('y1', k.y + hh);
              ln.setAttribute('x2', k.ctrl.x); ln.setAttribute('y2', k.ctrl.y);
              ln.setAttribute('stroke', 'rgba(168,85,247,.7)');
              ln.setAttribute('stroke-width', '1.5');
              ln.setAttribute('stroke-dasharray', '3 3');
              svg.appendChild(ln);
              const handle = document.createElement('div');
              handle.className = 'kf-handle';
              handle.style.left = k.ctrl.x + 'px';
              handle.style.top = k.ctrl.y + 'px';
              handle.title = 'Arrastra para curvar la trayectoria';
              handle.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                this.pauseTimeline();
                this._handleDrag = { itemId: item.id, kfT: k.t };
              });
              this.artboard.appendChild(handle);
            }
          }
        }
      }

      // Crea/elimina la curvatura del tramo saliente del keyframe seleccionado
      toggleCurveForSelectedKf() {
        const sel = this.getSelectedKf();
        if (!sel) return;
        const kfs = sel.item.motion.keyframes.slice().sort((a, b) => a.t - b.t);
        const idx = kfs.findIndex(k => Math.abs(k.t - sel.kf.t) < 0.001);
        if (idx < 0 || idx >= kfs.length - 1) { this._toast('Este keyframe no tiene tramo saliente'); return; }
        const a = kfs[idx], b = kfs[idx + 1];
        if (a.ctrl) {
          delete a.ctrl;
          this._toast('Tramo recto de nuevo 📏');
        } else {
          // asa por defecto: punto medio desplazado hacia arriba
          a.ctrl = { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2 - 120) };
          this._toast('Tramo curvado 〰️ Arrastra el asa morada');
        }
        this.commit();
        this.applyEditorFrame(); this.drawMotionPath(); this.renderInspector();
      }

      handleDragMoveExtra(e) {
        // arrastre del asa Bézier
        if (!this._handleDrag) return false;
        const rect = this.artboard.getBoundingClientRect();
        const sx = rect.width / 1000;
        const x = Math.round((e.clientX - rect.left) / sx);
        const y = Math.round((e.clientY - rect.top) / sx);
        const item = this.getCurrentScene().items.find(it => it.id === this._handleDrag.itemId);
        if (!item || !item.motion) return true;
        const kf = item.motion.keyframes.find(k => Math.abs(k.t - this._handleDrag.kfT) < 0.001);
        if (!kf) return true;
        kf.ctrl = { x: Math.max(-200, Math.min(1200, x)), y: Math.max(-200, Math.min(820, y)) };
        this.applyEditorFrame();
        this.drawMotionPath();
        return true;
      }

      /* ---------------- timeline ---------------- */
      renderTimeline() {
        const scene = this.getCurrentScene();
        const dur = this.sceneDur();
        let labelsHtml = '<div class="tl-label-spacer"></div>';
        scene.items.forEach(item => {
          const kfn = item.motion && item.motion.keyframes ? item.motion.keyframes.length : 0;
          const name = item.text || item.name || item.title || item.type;
          const inter = item.interact || {};
          const hoverIcon = inter.hover && inter.hover!=='none' ? ' 🖱️' : '';
          const clickIcon = inter.click && inter.click!=='none' ? ' 👆' : '';
          labelsHtml +=
            '<div class="tl-label-row ' + (item.id === this.selectedItemId ? 'active' : '') + '" data-item="' + item.id + '">' +
              '<span class="tl-type">' + (TYPE_ICONS[item.type] || '•') + '</span>' +
              '<span style="overflow:hidden;text-overflow:ellipsis; flex:1;">' + this.escape(String(name).slice(0, 14)) + hoverIcon + clickIcon + '</span>' +
              (kfn ? '<span class="kfcount">◆' + kfn + '</span>' : '<span class="kfcount" style="opacity:.35">—</span>') +
            '</div>';
        });
        this.tlLabels.innerHTML = labelsHtml;
        this.tlLabels.querySelectorAll('.tl-label-row').forEach(row => {
          row.addEventListener('click', () => this.selectItem(row.dataset.item));
        });
        let tracksHtml = '<div class="tl-ruler">';
        const secs = Math.ceil(dur);
        for (let s = 0; s <= secs; s++) {
          const left = Math.min(100, s / dur * 100);
          tracksHtml += '<div class="tl-tick major" style="left:' + left + '%"><span>' + s + 's</span></div>';
          if (s < dur) tracksHtml += '<div class="tl-tick" style="left:' + Math.min(100, (s + .5) / dur * 100) + '%"></div>';
        }
        tracksHtml += '</div>';
        scene.items.forEach(item => {
          tracksHtml += '<div class="tl-track-row ' + (item.id === this.selectedItemId ? 'active' : '') + '" data-item="' + item.id + '">';
          if (item.motion && item.motion.keyframes) {
            item.motion.keyframes.forEach(k => {
              const sel = this.selectedKf && this.selectedKf.itemId === item.id && Math.abs(this.selectedKf.t - k.t) < 0.001;
              const hasColor = k.bgColor || k.color || k.borderColor;
              tracksHtml += '<div class="tl-kf-dot ' + (sel ? 'sel' : '') + (hasColor ? ' has-color' : '') + '" style="left:' + Math.min(100, k.t / dur * 100) + '%" data-item="' + item.id + '" data-t="' + k.t + '" title="t='+k.t+'s"></div>';
            });
          }
          tracksHtml += '</div>';
        });
        tracksHtml += '<div id="tl-playhead" style="left:' + (this.playheadTime / dur * 100) + '%"></div>';
        this.tlTracks.innerHTML = tracksHtml;
        this.updatePlayheadUI();
      }

      updatePlayheadUI() {
        const dur = this.sceneDur();
        const ph = this.tlTracks.querySelector('#tl-playhead');
        if (ph) ph.style.left = Math.min(100, this.playheadTime / dur * 100) + '%';
        document.getElementById('tl-time').textContent = this.playheadTime.toFixed(1) + 's / ' + dur.toFixed(1) + 's';
        this.syncPosSliders();
      }

      tlPointerDown(e) {
        const kfEl = e.target.closest ? (e.target.closest('.tl-kf-dot') || e.target.closest('.kf')) : null;
        this.pauseTimeline();
        if (kfEl) {
          const itemId = kfEl.dataset.item;
          const t = parseFloat(kfEl.dataset.t);
          this.selectKeyframe(itemId, t);
          this.setPlayhead(t);
          this._dragKf = { itemId, t };
          e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
        } else {
          this._scrubbing = true;
          this.scrubTo(e.clientX);
        }
        e.preventDefault();
      }
      tlPointerMove(e) {
        if (this._dragKf) {
          const t = this.timeFromClientX(e.clientX);
          const item = this.getCurrentScene().items.find(it => it.id === this._dragKf.itemId);
          if (!item || !item.motion) return;
          const kf = item.motion.keyframes.find(k => Math.abs(k.t - this._dragKf.t) < 0.001);
          if (!kf) return;
          kf.t = Math.round(Math.min(this.sceneDur(), Math.max(0, t)) * 100) / 100;
          this.selectedKf = { itemId: item.id, t: kf.t };
          this._dragKf.t = kf.t;
          this.sortMotion(item);
          this.setPlayhead(kf.t);
          this.renderTimeline(); this.drawMotionPath();
        } else if (this._scrubbing) {
          this.scrubTo(e.clientX);
        }
      }
      tlPointerUp(e) {
        if (this._dragKf) { this._dragKf = null; this.commit(); this.renderInspector(); }
        this._scrubbing = false;
      }
      timeFromClientX(clientX) {
        const rect = this.tlTracks.getBoundingClientRect();
        return Math.min(this.sceneDur(), Math.max(0, (clientX - rect.left) / rect.width * this.sceneDur()));
      }
      scrubTo(clientX) {
        this.setPlayhead(this.timeFromClientX(clientX));
      }
      setPlayhead(t) {
        this.playheadTime = Math.min(this.sceneDur(), Math.max(0, t));
        this.applyEditorFrame();
      }

      togglePlay() { this.playing ? this.pauseTimeline() : this.playTimeline(); }
      playTimeline() {
        if (this.playing) return;
        this.playing = true;
        document.getElementById('tl-playbtn').textContent = '⏸';
        this._lastTs = performance.now();
        const step = (now) => {
          if (!this.playing) return;
          const dt = (now - this._lastTs) / 1000;
          this._lastTs = now;
          let t = this.playheadTime + dt;
          const dur = this.sceneDur();
          if (t >= dur) {
            if (this.loopPlayback) t = t % dur;
            else { this.setPlayhead(dur); this.pauseTimeline(); return; }
          }
          this.setPlayhead(t);
          this._raf = requestAnimationFrame(step);
        };
        this._raf = requestAnimationFrame(step);
      }
      pauseTimeline() {
        this.playing = false;
        if (this._raf) cancelAnimationFrame(this._raf);
        this._raf = null;
        const btn = document.getElementById('tl-playbtn');
        if (btn) btn.textContent = '▶';
      }
      toggleLoop() {
        this.loopPlayback = !this.loopPlayback;
        document.getElementById('tl-loopbtn').classList.toggle('loop-on', this.loopPlayback);
      }

      /* ---------------- escenas ---------------- */
      triggerLabel(sc) {
        if(sc.branches && sc.branches.length){
          return '🔀 ' + sc.branches.length + ' camino' + (sc.branches.length!==1?'s':'');
        }
        const t = (sc.trigger && sc.trigger.type) || 'none';
        switch (t) {
          case 'auto': return '⏱️ Auto ' + (parseFloat(sc.duration) || 0) + 's';
          case 'button': return '🔘 Clic en botón';
          case 'terminal': return '⌨️ Escribir comando';
          case 'anywhere': return '👆 Clic donde sea';
          case 'scroll': return '📜 Scroll';
          default: return '⏹️ Final';
        }
      }
      renderScenesSidebar() {
        this.scenesListContainer.innerHTML = '';
        document.getElementById('scenes-counter').textContent = this.project.scenes.length;
        this.project.scenes.forEach((sc, idx) => {
          const card = document.createElement('div');
          card.className = 'scene-thumb-card ' + (idx === this.currentSceneIndex ? 'active' : '');
          card.innerHTML =
            '<div class="scene-thumb-toprow">' +
              '<div class="scene-thumb-num">ESCENA ' + String(idx + 1).padStart(2, '0') + '</div>' +
              '<div class="scene-card-actions">' +
                '<button class="scene-mini-btn" data-act="up" title="Subir">▲</button>' +
                '<button class="scene-mini-btn" data-act="down" title="Bajar">▼</button>' +
                '<button class="scene-mini-btn" data-act="dup" title="Duplicar">⧉</button>' +
                '<button class="scene-mini-btn danger" data-act="del" title="Eliminar">✕</button>' +
              '</div>' +
            '</div>' +
            '<div class="scene-thumb-title">' + this.escape(sc.title) + '</div>' +
            '<div class="scene-thumb-trigger">' + this.triggerLabel(sc) + (sc.fx && sc.fx !== 'none' ? ' · ✨' + sc.fx : '') + '</div>';
          card.addEventListener('click', (e) => {
            const act = e.target && e.target.dataset ? e.target.dataset.act : null;
            if (act) { e.stopPropagation(); this.sceneAction(idx, act); return; }
            this.pauseTimeline();
            this.currentSceneIndex = idx;
            this.selectItem(null);
            this.playheadTime = 0;
            this.renderScenesSidebar();
            this.loadCurrentScene();
          });
          this.scenesListContainer.appendChild(card);
        });
        this.renderCaminos();
      }
      sceneAction(idx, act) {
        const scenes = this.project.scenes;
        if (act === 'up' && idx > 0) {
          [scenes[idx - 1], scenes[idx]] = [scenes[idx], scenes[idx - 1]];
          this.currentSceneIndex = idx - 1;
        } else if (act === 'down' && idx < scenes.length - 1) {
          [scenes[idx + 1], scenes[idx]] = [scenes[idx], scenes[idx + 1]];
          this.currentSceneIndex = idx + 1;
        } else if (act === 'dup') {
          const clone = JSON.parse(JSON.stringify(scenes[idx]));
          const origId=scenes[idx].id;
          clone.id = this.uid('scene');
          clone.title = clone.title + ' (copia)';
          const idMap = {};
          clone.items.forEach(it => { const nid = this.uid('item'); idMap[it.id] = nid; it.id = nid; });
          if (clone.trigger && clone.trigger.targetItemId && idMap[clone.trigger.targetItemId]) {
            clone.trigger.targetItemId = idMap[clone.trigger.targetItemId];
          }
          scenes.splice(idx + 1, 0, clone);
          // copiar pertenencia a caminos
          (this.project.caminos||[]).forEach(c=>{
            if((c.sceneIds||[]).includes(origId) && !c.sceneIds.includes(clone.id)){
              c.sceneIds.splice(c.sceneIds.indexOf(origId)+1, 0, clone.id);
            }
          });
          this.currentSceneIndex = idx + 1;
        } else if (act === 'del') {
          if (scenes.length <= 1) { alert('El artículo necesita al menos una escena.'); return; }
          if (!confirm('¿Eliminar la escena ' + (idx + 1) + '?')) return;
          const removedId=scenes[idx].id;
          scenes.splice(idx, 1);
          // limpiar de caminos
          (this.project.caminos||[]).forEach(c=> c.sceneIds=(c.sceneIds||[]).filter(id=>id!==removedId));
          this.currentSceneIndex = Math.max(0, Math.min(this.currentSceneIndex, scenes.length - 1));
          this.selectedItemId = null; this.selectedKf = null;
        }
        this.renderScenesSidebar(); this.loadCurrentScene(); this.commit();
      }
      addScene() {
        const newScene = {
          id: this.uid('scene'), title: 'Escena ' + (this.project.scenes.length + 1),
          bgColor: '#090d16', bgType: 'color', transition: 'fade', fx: 'none', duration: 5,
          trigger: { type: 'auto', targetItemId: '', expectedCommand: '' },
          branches: [],
          items: [{
            id: this.uid('txt'), type: 'text', x: 150, y: 200, width: 700,
            text: 'Escribe aquí lo que quieras para esta escena...', fontSize: 20, color: '#ffffff',
            anim: { type: 'typewriter', delay: 0.3, duration: 1.5 }
          }]
        };
        this.project.scenes.push(newScene);
        this.currentSceneIndex = this.project.scenes.length - 1;
        this.playheadTime = 0;
        // añadir automáticamente al primer camino o al camino abierto
        this.ensureCaminos();
        if(this.project.caminos.length){
          let target=this.project.caminos[0];
          if(this._openCaminos && this._openCaminos.size){
            const openId=[...this._openCaminos][0];
            const found=this.project.caminos.find(c=>c.id===openId);
            if(found) target=found;
          }
          if(!target.sceneIds.includes(newScene.id)) target.sceneIds.push(newScene.id);
        }
        this.renderScenesSidebar(); this.loadCurrentScene(); this.save();
      }

      /* ---------------- plantillas ---------------- */
      templateList() {
        return [
          {
            id: 'cover', label: '🎬 Portada cinemática', desc: 'Título typewriter + subtítulo + emoji orbitando',
            build: () => ({
              id: this.uid('scene'), title: 'Portada', duration: 6, bgType: 'gradient', bgColor: '#0b1220', bgColor2: '#1e1b4b', bgAngle: 135,
              transition: 'fade', fx: 'stars',
              trigger: { type: 'anywhere', targetItemId: '', expectedCommand: '' },
              items: [
                { id: this.uid('txt'), type: 'text', x: 150, y: 200, width: 700, text: 'EL TÍTULO DE TU ARTÍCULO', fontSize: 34, color: '#f8fafc', fontFamily: 'sans-serif', anim: { type: 'typewriter', delay: .3, duration: 1.6 } },
                { id: this.uid('txt'), type: 'text', x: 200, y: 300, width: 600, text: 'Un subtítulo que engancha. Haz clic para continuar.', fontSize: 15, color: '#94a3b8', anim: { type: 'fade', delay: 2.2, duration: .8 } },
                { id: this.uid('emo'), type: 'emoji', x: 470, y: 400, text: '🛰️', fontSize: 52,
                  motion: { loop: true, keyframes: [
                    { t: 0, x: 470, y: 400, scale: 1, rot: 0, opacity: 1, ease: 'ease-in-out' },
                    { t: 3, x: 470, y: 370, scale: 1.2, rot: 12, opacity: 1, ease: 'ease-in-out' },
                    { t: 6, x: 470, y: 400, scale: 1, rot: 0, opacity: 1, ease: 'ease-in-out' }
                  ] } }
              ]
            })
          },
          {
            id: 'quote', label: '❝ Cita destacada', desc: 'Frase grande + autor, con estrellas',
            build: () => ({
              id: this.uid('scene'), title: 'Cita', duration: 6, bgType: 'color', bgColor: '#0a0f1c',
              transition: 'slide-left', fx: 'stars',
              trigger: { type: 'auto', targetItemId: '', expectedCommand: '' },
              items: [
                { id: this.uid('q'), type: 'text', x: 150, y: 190, width: 700, text: '«La mejor forma de aprender es construir algo.»', fontSize: 28, color: '#e2e8f0', bgColor: 'rgba(15,23,42,.55)', anim: { type: 'slide-up', delay: .3, duration: .9 } },
                { id: this.uid('a'), type: 'text', x: 400, y: 340, width: 400, text: '— Alguien sabio, probablemente', fontSize: 15, color: '#7dd3fc', anim: { type: 'fade', delay: 1.6, duration: .8 } }
              ]
            })
          },
          {
            id: 'code', label: '📝 Código explicado', desc: 'Bloque de código + flecha señalando',
            build: () => ({
              id: this.uid('scene'), title: 'Código', duration: 7, bgType: 'color', bgColor: '#0b1120',
              transition: 'zoom', fx: 'grid',
              trigger: { type: 'anywhere', targetItemId: '', expectedCommand: '' },
              items: [
                { id: this.uid('code'), type: 'code', x: 180, y: 150, width: 520, title: 'ejemplo.py', text: 'def saludar(nombre):\n    return f"Hola, {nombre}!"\n\nprint(saludar("mundo"))', anim: { type: 'slide-up', delay: .2, duration: .7 } },
                { id: this.uid('ar'), type: 'arrow', x: 740, y: 170, text: 'Esto es lo importante', anim: { type: 'fade', delay: 1.2, duration: .5 },
                  motion: { loop: true, keyframes: [
                    { t: 0, x: 740, y: 170, scale: 1, rot: 0, opacity: 1, ease: 'ease-in-out' },
                    { t: 1.2, x: 725, y: 170, scale: 1, rot: 0, opacity: 1, ease: 'ease-in-out' },
                    { t: 2.4, x: 740, y: 170, scale: 1, rot: 0, opacity: 1, ease: 'ease-in-out' }
                  ] } },
                { id: this.uid('cap'), type: 'text', x: 220, y: 380, width: 560, text: 'Explica el fragmento con tus propias palabras aquí.', fontSize: 14, color: '#94a3b8', anim: { type: 'fade', delay: 1.8, duration: .7 } }
              ]
            })
          },
          {
            id: 'term', label: '💻 Demo de terminal', desc: 'El lector teclea el comando para avanzar',
            build: () => ({
              id: this.uid('scene'), title: 'Terminal', duration: 8, bgType: 'color', bgColor: '#070a12',
              transition: 'fade', fx: 'matrix',
              trigger: { type: 'terminal', targetItemId: '', expectedCommand: 'whoami' },
              items: [
                { id: this.uid('ar'), type: 'arrow', x: 200, y: 90, text: "Escribe 'whoami' y pulsa Enter", anim: { type: 'slide-down', delay: .2, duration: .5 } },
                { id: this.uid('tm'), type: 'terminal', x: 200, y: 190, width: 600, title: 'lector@blog:~', expected: 'whoami', output: 'lector\n[✓] ¡Bienvenido al artículo!', anim: { type: 'zoom', delay: .4, duration: .6 } }
              ]
            })
          },
          {
            id: 'final', label: '🏁 Tarjeta final', desc: 'Cierre con insignia y botón',
            build: () => ({
              id: this.uid('scene'), title: 'Final', duration: 6, bgType: 'gradient', bgColor: '#0f172a', bgColor2: '#312e81', bgAngle: 160,
              transition: 'zoom', fx: 'stars',
              trigger: { type: 'none', targetItemId: '', expectedCommand: '' },
              items: [
                { id: this.uid('b'), type: 'text', x: 380, y: 150, width: 260, text: '✦ FIN DEL ARTÍCULO ✦', fontSize: 13, color: '#7dd3fc', bgColor: 'rgba(8,14,26,.7)', anim: { type: 'fade', delay: .2, duration: .6 } },
                { id: this.uid('t'), type: 'text', x: 200, y: 220, width: 620, text: 'Gracias por leer. ¿Repetimos?', fontSize: 30, color: '#f8fafc', anim: { type: 'typewriter', delay: .6, duration: 1.2 } },
                { id: this.uid('emo'), type: 'emoji', x: 470, y: 330, text: '🎉', fontSize: 60, anim: { type: 'zoom', delay: 2, duration: .5 },
                  motion: { loop: true, keyframes: [
                    { t: 0, x: 470, y: 330, scale: 1, rot: -6, opacity: 1, ease: 'ease-in-out' },
                    { t: 1.5, x: 470, y: 310, scale: 1.15, rot: 6, opacity: 1, ease: 'ease-in-out' },
                    { t: 3, x: 470, y: 330, scale: 1, rot: -6, opacity: 1, ease: 'ease-in-out' }
                  ] } }
              ]
            })
          }
        ];
      }
      buildTemplatesMenu() {
        const menu = document.getElementById('tpl-menu');
        menu.innerHTML = '';
        this.templateList().forEach(tpl => {
          const btn = document.createElement('button');
          btn.className = 'tpl-item';
          btn.innerHTML = '<span>' + tpl.label + '</span><small>' + tpl.desc + '</small>';
          btn.addEventListener('click', () => {
            menu.classList.remove('open');
            this.addSceneFromTemplate(tpl);
          });
          menu.appendChild(btn);
        });
      }
      toggleTemplatesMenu(e) {
        e.stopPropagation();
        document.getElementById('tpl-menu').classList.toggle('open');
      }
      addSceneFromTemplate(tpl) {
        const scene = tpl.build();
        this.project.scenes.splice(this.currentSceneIndex + 1, 0, scene);
        this.currentSceneIndex++;
        this.playheadTime = 0;
        this.selectedItemId = null;
        this.renderScenesSidebar(); this.loadCurrentScene(); this.commit();
      }

      /* ---------------- elementos ---------------- */
      selectItem(id) {
        this.selectedItemId = id;
        this.selExtra.clear();
        if (this.selectedKf && this.selectedKf.itemId !== id) this.selectedKf = null;
        this.renderSelectionStyles();
        this.renderInspector();
        this.renderTimeline();
        this.drawMotionPath();
      }
      addItem(type) {
        const scene = this.getCurrentScene();
        const id = this.uid('item');
        const maxZ = scene.items.length ? Math.max(...scene.items.map(i => i.z || 0)) : 0;
        let newItem = { id, type, x: 120, y: 120, z: maxZ + 1, anim: { type: 'fade', delay: 0, duration: 0.6 } };
        switch (type) {
          case 'text': newItem.text = 'Nuevo Texto Libre'; newItem.fontSize = 16; newItem.color = '#ffffff'; newItem.width = 300; break;
          case 'button': newItem.text = 'Continuar ➔'; newItem.width = 180; newItem.height = 44; newItem.bgColor = '#0284c7'; break;
          case 'pc': newItem.name = 'Servidor Web'; newItem.ip = '192.168.1.10'; break;
          case 'terminal': newItem.width = 500; newItem.title = 'bash'; newItem.expected = 'ping 192.168.1.1'; newItem.output = '64 bytes from 192.168.1.1: icmp_seq=1 ttl=64 time=0.4 ms'; newItem.x = 180; newItem.y = 160; break;
          case 'code': newItem.width = 460; newItem.title = 'script.sh'; newItem.text = 'echo "Hola desde tu blog"\nls -la'; newItem.x = 200; newItem.y = 160; break;
          case 'photo': newItem.width = 320; newItem.height = 200; newItem.radius = 10; newItem.src = ''; newItem.text = ''; newItem.x = 200; newItem.y = 160; break;
          case 'arrow': newItem.text = '¡Atención aquí!'; break;
          case 'image': newItem.width = 240; newItem.height = 120; newItem.text = 'Caja Libre (Paint Style)'; newItem.bgColor = '#1e293b'; newItem.borderColor = '#38bdf8'; break;
          case 'shape': newItem.width = 130; newItem.height = 130; newItem.bgColor = '#38bdf8'; newItem.circle = true; break;
          case 'emoji': newItem.text = '🚀'; newItem.fontSize = 64; break;
        }
        scene.items.push(newItem);
        this.loadCurrentScene();
        this.selectItem(id);
        this.commit();
      }
      deleteSelectedItem() {
        const ids = this.selectionIds();
        if (!ids.length) return;
        const scene = this.getCurrentScene();
        scene.items = scene.items.filter(it => !ids.includes(it.id));
        if (scene.trigger && ids.includes(scene.trigger.targetItemId)) scene.trigger.targetItemId = '';
        this.selectedItemId = null; this.selExtra.clear(); this.selectedKf = null;
        this.loadCurrentScene(); this.renderScenesSidebar(); this.commit();
      }
      duplicateSelectedItem() {
        const scene = this.getCurrentScene();
        const ids = this.selectionIds();
        if (!ids.length) return;
        const newIds = [];
        ids.forEach(id => {
          const item = scene.items.find(it => it.id === id);
          if (!item) return;
          const clone = JSON.parse(JSON.stringify(item));
          clone.id = this.uid('item');
          clone.x = Math.min(940, (clone.x || 0) + 26);
          clone.y = Math.min(560, (clone.y || 0) + 26);
          clone.z = (clone.z || 0) + 1;
          if (clone.motion && clone.motion.keyframes) {
            clone.motion.keyframes.forEach(k => { k.x += 26; k.y += 26; if (k.ctrl) { k.ctrl.x += 26; k.ctrl.y += 26; } });
          }
          scene.items.push(clone);
          newIds.push(clone.id);
        });
        this.loadCurrentScene();
        // seleccionar los clones
        if (newIds.length) {
          this.selectedItemId = newIds[0];
          this.selExtra.clear();
          newIds.slice(1).forEach(id => this.selExtra.add(id));
          this.renderSelectionStyles(); this.renderInspector(); this.renderTimeline(); this.drawMotionPath();
        }
        this.commit();
      }

      /* ---------------- inspector V5 ---------------- */
      // Componentes reutilizables
      sliderField(label, val, kind, prop, opts = {}, id) {
        const min = opts.min != null ? opts.min : 0;
        const max = opts.max != null ? opts.max : 100;
        const step = opts.step != null ? opts.step : 1;
        const unit = opts.unit || '';
        const shown = (Math.round(val * 100) / 100) + unit;
        return '<div class="pf-slider">' +
          '<div class="pf-slider-head"><label class="prop-label">' + label + '</label>' +
          '<span class="pf-slider-val">' + shown + '</span></div>' +
          '<input type="range" class="pf-range"' + (id ? ' id="' + id + '"' : '') + ' min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" ' +
          'oninput="app.sliderLive(this,\'' + kind + '\',\'' + prop + '\',\'' + unit + '\')" onchange="app.sliderCommit()">' +
          '</div>';
      }
      // Refresca los sliders de posición al mover el cursor temporal (sin reconstruir)
      syncPosSliders() {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        const st = itemStateAt(item, this.playheadTime, false) || { x: item.x || 0, y: item.y || 0, rot: item.rot || 0, scale: item.scale || 1, w:item.width, h:item.height, radius:item.radius, opacity:item.opacity==null?1:item.opacity, bgColor:item.bgColor, color:item.color, borderColor:item.borderColor };
        const set = (id, v, unit) => {
          const inp = document.getElementById(id);
          if (!inp) return;
          inp.value = v;
          const lab = inp.closest('.pf-slider').querySelector('.pf-slider-val');
          if (lab) lab.textContent = v + unit;
        };
        set('pos-x', Math.round(st.x), 'px');
        set('pos-y', Math.round(st.y), 'px');
        set('pos-w', Math.round(st.w != null ? st.w : (item.width||200)), 'px');
        set('pos-h', Math.round(st.h != null ? st.h : (item.height||120)), 'px');
        set('pos-rot', Math.round(st.rot), '°');
        set('pos-scale', Math.round((st.scale == null ? 1 : st.scale) * 100), '%');
        set('pos-radius', Math.round(st.radius != null ? st.radius : (item.radius||0)), 'px');
        set('pos-opacity', Math.round((st.opacity==null?1:st.opacity)*100), '%');
        const bgInp=document.getElementById('kf-bgColor');
        const coInp=document.getElementById('kf-color');
        const boInp=document.getElementById('kf-borderColor');
        if(bgInp && st.bgColor) bgInp.value=this.toHex(st.bgColor);
        if(coInp && st.color) coInp.value=this.toHex(st.color);
        if(boInp && st.borderColor) boInp.value=this.toHex(st.borderColor);
      }
      toHex(col){
        if(!col) return '#38bdf8';
        if(col[0]==='#') return col;
        const m=col.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
        if(m){ const h=n=>{let s=(+n).toString(16); return s.length===1?'0'+s:s;}; return '#'+h(m[1])+h(m[2])+h(m[3]); }
        return '#38bdf8';
      }
      sliderLive(el, kind, prop0, unit) {
        const val = parseFloat(el.value);
        const label = el.parentElement.querySelector('.pf-slider-val');
        if (label) label.textContent = (Math.round(val * 100) / 100) + (unit || '');
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        const scene = this.getCurrentScene();
        if (kind === 'pos' && item) {
          let prop = prop0;
          let v = val;
          if(prop0==='scalePct'){ prop='scale'; v=val/100; }
          else if(prop0==='opacityPct'){ prop='opacity'; v=val/100; }
          else if(prop0==='w'){ prop='w'; v=Math.round(val); }
          else if(prop0==='h'){ prop='h'; v=Math.round(val); }
          else if(prop0==='fontSize'){ prop='fontSize'; v=Math.round(val); }
          if (this.hasMotion(item)) {
            this.upsertKeyframe(item, this.playheadTime, { [prop]: v });
            this.drawMotionPath();
            this.renderTimeline();
          } else {
            if(prop==='w') item.width=v;
            else if(prop==='h') item.height=v;
            else if(prop==='radius') item.radius=v;
            else item[prop]=v;
          }
        }
        else if (kind === 'item' && item) {
          if (prop0 === 'scalePct') item.scale = val / 100;
          else item[prop0] = val;
        }
        else if (kind === 'anim' && item) { if (!item.anim) item.anim = { type: 'none', delay: 0, duration: 0.6 }; item.anim[prop0] = val; }
        else if (kind === 'fx' && item) { if (!item.fx) item.fx = { type: 'pulse' }; item.fx[prop0] = val; }
        else if (kind === 'scene') scene[prop0] = val;
        else if (kind === 'kf') {
          const sel = this.getSelectedKf();
          if (sel) {
            if (prop0 === 'scale' || prop0 === 'opacity') sel.kf[prop0] = Math.round(val) / 100;
            else if(prop0==='w' || prop0==='h' || prop0==='radius') sel.kf[prop0] = Math.round(val);
            else if(prop0==='bgColor' || prop0==='color' || prop0==='borderColor') sel.kf[prop0]=val;
            else sel.kf[prop0] = Math.round(val * 100) / 100;
          }
        }
        this.refreshCanvas();
        this.renderTimeline();
        this.markDirty();
      }
      sliderCommit() { this.commit(); }
      refreshCanvas() {
        const scene = this.getCurrentScene();
        this.artboard.style.background = this.sceneBackground(scene);
        Array.from(this.artboard.querySelectorAll('.canvas-item')).forEach(el => el.remove());
        clpZItems(scene).forEach(item => this.artboard.appendChild(this.createItemDOM(item)));
        this.applyEditorFrame();
        this.renderSelectionStyles();
        this.drawMotionPath();
      }
      swatchField(prop, current, target = 'item') {
        const colors = target === 'scene'
          ? ['#000000', '#070a12', '#0b1220', '#0f172a', '#1e1b4b', '#1e293b', '#38bdf8', '#10b981', '#a855f7', '#ef4444', '#f8fafc']
          : ['#ffffff', '#38bdf8', '#10b981', '#a855f7', '#ef4444', '#f59e0b', '#f8fafc', '#0f172a', '#facc15'];
        let html = '<div class="pf-swatches">';
        const fnName = target === 'scene' ? 'app.setSceneColor' : 'app.setItemColor';
        colors.forEach(c => {
          html += '<div class="pf-swatch" style="background:' + c + '" onclick="' + fnName + '(\'' + prop + '\',\'' + c + '\')" title="' + c + '"></div>';
        });
        const hexVal = this.toHex(current || (target === 'scene' ? '#000000' : (prop === 'color' ? '#ffffff' : '#38bdf8')));
        html += '<input type="color" class="prop-input" style="height:24px; width:34px; padding:1px; cursor:pointer;" value="' + hexVal + '" oninput="' + fnName + '(\'' + prop + '\', this.value)" onchange="' + fnName + '(\'' + prop + '\', this.value)">' +
          '</div>';
        return html;
      }
      setItemColor(prop, val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item[prop] = val;
        if (prop === 'color' && item.type === 'image') item.textColor = val;
        if (this.hasMotion(item)) {
          const map = { bgColor: 'bgColor', color: 'color', borderColor: 'borderColor', textColor: 'textColor' };
          const kfProp = map[prop] || prop;
          this.upsertKeyframe(item, this.playheadTime, { [kfProp]: val });
          if (item.motion && item.motion.keyframes) {
            item.motion.keyframes.forEach(k => { k[kfProp] = val; });
          }
          this.drawMotionPath();
          this.renderTimeline();
        }
        const el = this.artboard.querySelector('[data-id="' + item.id + '"]');
        if (el) {
          const inner = el.querySelector('.canvas-item-inner') || el;
          if (prop === 'color' || (prop === 'textColor' && item.type === 'image')) inner.style.color = val;
          else if (prop === 'bgColor') inner.style.backgroundColor = val;
          else if (prop === 'borderColor') inner.style.borderColor = val;
        }
        this.refreshCanvas();
        this.syncColorInputs(prop, val);
        this.commit();
      }
      syncColorInputs(prop, val) {
        const hex = this.toHex(val);
        const kfInp = document.getElementById('kf-' + prop);
        if (kfInp && kfInp !== document.activeElement) kfInp.value = hex;
        document.querySelectorAll('#inspector-content input[type="color"]').forEach(inp => {
          if (inp !== document.activeElement && inp.getAttribute('onchange') && inp.getAttribute('onchange').includes("'" + prop + "'")) {
            inp.value = hex;
          }
        });
      }
      setKFColor(prop, val){
        const sel=this.getSelectedKf();
        if(sel){ sel.kf[prop]=val; this.refreshCanvas(); this.renderTimeline(); this.commit(); }
        else this.setItemColor(prop,val);
      }
      updateKfText(val){
        const sel=this.getSelectedKf();
        if(!sel) return;
        sel.kf.text=val;
        this.refreshCanvas(); this.renderTimeline(); this.commit();
      }
      updateKfProp(prop, val){
        const sel=this.getSelectedKf();
        if(!sel) return;
        sel.kf[prop]=val;
        this.refreshCanvas(); this.renderTimeline(); this.commit();
      }
      setEmoji(val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item.text = val;
        this.refreshCanvas();
        this.commit();
      }
      setFxType(val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        if (val === 'none') delete item.fx;
        else item.fx = Object.assign({ type: val, amp: 1, speed: 1 }, item.fx || {}, { type: val });
        this.refreshCanvas();
        this.renderInspector();
        this.commit();
      }
      // --- micro-interacciones ---
      setHover(val){
        const item=this.getCurrentScene().items.find(it=>it.id===this.selectedItemId);
        if(!item) return;
        if(!item.interact) item.interact={hover:'none', click:'none', intensity:1};
        item.interact.hover=val;
        this.refreshCanvas(); this.renderInspector(); this.renderTimeline(); this.commit();
      }
      setClick(val){
        const item=this.getCurrentScene().items.find(it=>it.id===this.selectedItemId);
        if(!item) return;
        if(!item.interact) item.interact={hover:'none', click:'none', intensity:1};
        item.interact.click=val;
        if(val==='clip' && !item.interact.clip){
          // crear clip por defecto: rebote suave
          const baseX=item.x||0, baseY=item.y||0;
          item.interact.clip={duration:0.65, keyframes:[
            {t:0,x:baseX,y:baseY,scale:1,rot:0,opacity:1,ease:'ease-out'},
            {t:0.15,x:baseX,y:baseY-8,scale:1.16,rot:-2,opacity:1,ease:'ease-in-out'},
            {t:0.35,x:baseX,y:baseY+4,scale:0.94,rot:2,opacity:1,ease:'ease-in-out'},
            {t:0.65,x:baseX,y:baseY,scale:1,rot:0,opacity:1,ease:'ease-out'}
          ]};
        }
        this.refreshCanvas(); this.renderInspector(); this.renderTimeline(); this.commit();
      }
      setInteractIntensity(val){
        const item=this.getCurrentScene().items.find(it=>it.id===this.selectedItemId);
        if(!item||!item.interact) return;
        item.interact.intensity=parseFloat(val);
        this.renderInspector(); this.commit();
      }
      useCurrentMotionAsClip(){
        const item=this.getCurrentScene().items.find(it=>it.id===this.selectedItemId);
        if(!item||!item.motion||!item.motion.keyframes) { alert('Este elemento no tiene animación de movimiento para usar como clip.'); return; }
        if(!item.interact) item.interact={hover:'none', click:'clip', intensity:1};
        const kfs=item.motion.keyframes.slice().sort((a,b)=>a.t-b.t);
        const minT=kfs[0].t, maxT=kfs[kfs.length-1].t, span=maxT-minT||1;
        // normalizar a 0..0.65s
        const clipKfs=kfs.map(k=>({ ...JSON.parse(JSON.stringify(k)), t: ((k.t-minT)/span)*0.65 }));
        item.interact.clip={duration:0.65, keyframes:clipKfs};
        item.interact.click='clip';
        this.renderInspector(); this.commit();
        this._toast('Clip creado desde la animación ✨');
      }
      spawnConfettiPreview(hostEl){
        try{
          const rect=hostEl.getBoundingClientRect();
          const host=hostEl.closest('.canvas-item') || hostEl;
          const colors=['#38bdf8','#f59e0b','#10b981','#ef4444','#a855f7','#facc15'];
          for(let i=0;i<12;i++){
            const p=document.createElement('div');
            p.className='clp-confetti';
            p.style.left=(host.offsetWidth/2 + Math.random()*40-20)+'px';
            p.style.top='10px';
            p.style.background=colors[i%colors.length];
            host.appendChild(p);
            const dx=(Math.random()*80-40), dy=60+Math.random()*50;
            if(typeof p.animate==='function'){
              try{
                const a=p.animate([{transform:'translate(0,0) rotate(0deg)', opacity:1},{transform:`translate(${dx}px, ${dy}px) rotate(${360+Math.random()*360}deg)`, opacity:0}],{duration:650+Math.random()*400, easing:'cubic-bezier(.25,.46,.45,.94)'});
                if(a && a.onfinish!==undefined) a.onfinish=()=>{ try{p.remove();}catch(e){} };
              }catch(e){}
            }
            setTimeout(()=>{ try{ if(p.parentNode) p.remove(); }catch(e){} }, 900);
          }
        }catch(e){}
      }
      // --- scroll mode ---
      toggleScrollMode(){
        this.project.scrollMode=!this.project.scrollMode;
        this.updateScrollButton();
        this.commit();
        this._toast(this.project.scrollMode ? '📜 Scroll activado: la versión publicada avanzará con el scroll' : '📜 Scroll desactivado');
      }
      updateScrollButton(){
        const btn=document.getElementById('btn-scroll');
        if(!btn) return;
        const on=!!this.project.scrollMode;
        btn.classList.toggle('toggle-on', on);
        btn.textContent= on ? '📜 Scroll ●' : '📜 Scroll';
      }
      // --- CAMINOS ---
      ensureCaminos(){
        if(!this.project.caminos) this.project.caminos=[];
        if(this.project.caminos.length===0){
          this.project.caminos=[{id:this.uid('camino'), title:'Camino Principal', color:'#38bdf8', sceneIds: (this.project.scenes||[]).map(s=>s.id)}];
        }
        // limpiar sceneIds huérfanos
        const allIds=new Set((this.project.scenes||[]).map(s=>s.id));
        this.project.caminos.forEach(c=>{
          c.sceneIds=(c.sceneIds||[]).filter(id=>allIds.has(id));
        });
      }
      createCamino(){
        this.ensureCaminos();
        const colors=['#38bdf8','#a855f7','#10b981','#f59e0b','#ef4444','#06b6d4','#f97316'];
        const col=colors[this.project.caminos.length % colors.length];
        const cam={id:this.uid('camino'), title:'Camino '+(this.project.caminos.length+1), color:col, sceneIds:[]};
        // si hay escena actual, añadirla al nuevo camino
        const cur=this.getCurrentScene();
        if(cur) cam.sceneIds.push(cur.id);
        this.project.caminos.push(cam);
        this.renderScenesSidebar(); this.commit();
        this._toast('Camino creado 🛤️');
      }
      renameCamino(id){
        const c=(this.project.caminos||[]).find(x=>x.id===id);
        if(!c) return;
        const n=prompt('Nombre del camino:', c.title);
        if(n && n.trim()){ c.title=n.trim(); this.renderScenesSidebar(); this.commit(); }
      }
      deleteCamino(id){
        if(!confirm('¿Borrar este camino? Las escenas NO se borran, solo se desagrupan.')) return;
        this.project.caminos=(this.project.caminos||[]).filter(x=>x.id!==id);
        if(this.project.caminos.length===0) this.ensureCaminos();
        this.renderScenesSidebar(); this.commit();
      }
      addSceneToCamino(sceneId, caminoId){
        this.ensureCaminos();
        const cam=this.project.caminos.find(x=>x.id===caminoId);
        if(!cam) return;
        if(!cam.sceneIds.includes(sceneId)) cam.sceneIds.push(sceneId);
        this.renderScenesSidebar(); this.commit();
      }
      removeSceneFromCamino(sceneId, caminoId){
        const cam=(this.project.caminos||[]).find(x=>x.id===caminoId);
        if(!cam) return;
        cam.sceneIds=(cam.sceneIds||[]).filter(x=>x!==sceneId);
        this.renderScenesSidebar(); this.commit();
      }
      moveSceneToCamino(sceneId, fromCaminoId, toCaminoId){
        if(fromCaminoId) this.removeSceneFromCamino(sceneId, fromCaminoId);
        if(toCaminoId) this.addSceneToCamino(sceneId, toCaminoId);
      }
      renderCaminos(){
        const cont=document.getElementById('caminos-list-container');
        if(!cont) return;
        this.ensureCaminos();
        if(this.project.caminos.length===0){
          cont.innerHTML='<div class="prop-hint" style="padding:8px;">Sin caminos. Crea uno para organizar tus escenas.</div>';
          return;
        }
        const allScenes=this.project.scenes||[];
        const otherCaminosOpts=(selectedId)=> this.project.caminos.map(c=>'<option value="'+c.id+'"'+(c.id===selectedId?' selected':'')+'>'+this.escape(c.title)+'</option>').join('');
        cont.innerHTML=this.project.caminos.map((cam,idx)=>{
          const scenesInCam=(cam.sceneIds||[]).map(sid=> allScenes.find(s=>s.id===sid)).filter(Boolean);
          const count=scenesInCam.length;
          let html='<div class="camino-card">'
            +'<div class="camino-header" onclick="app.toggleCaminoCard(\''+cam.id+'\')">'
            +'<span class="camino-color-dot" style="background:'+cam.color+';"></span>'
            +'<span class="camino-title">'+this.escape(cam.title)+'</span>'
            +'<span class="camino-meta">'+count+' escena'+(count!==1?'s':'')+'</span>'
            +'<div class="camino-actions" onclick="event.stopPropagation()">'
            +'<button class="camino-mini-btn" onclick="app.renameCamino(\''+cam.id+'\')" title="Renombrar">✏️</button>'
            +'<button class="camino-mini-btn danger" onclick="app.deleteCamino(\''+cam.id+'\')" title="Borrar camino">✕</button>'
            +'</div></div>';
          // lista de escenas del camino
          html+='<div class="camino-scenes" id="camino-body-'+cam.id+'" '+(this._openCaminos && this._openCaminos.has(cam.id) ? '' : 'style="display:none;"')+'>';
          if(scenesInCam.length===0){
            html+='<div class="prop-hint" style="font-size:10px;">Vacío. Asigna escenas con el desplegable de abajo.</div>';
          } else {
            scenesInCam.forEach(sc=>{
              const sidx=allScenes.findIndex(s=>s.id===sc.id);
              const active=sidx===this.currentSceneIndex;
              html+='<div class="camino-scene-row '+(active?'active':'')+'" onclick="app.goToSceneById(\''+sc.id+'\')">'
                +'<span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">'+String(sidx+1).padStart(2,'0')+'. '+this.escape(sc.title)+'</span>'
                +'<button class="camino-mini-btn" onclick="event.stopPropagation(); app.removeSceneFromCamino(\''+sc.id+'\',\''+cam.id+'\')" title="Quitar de este camino">↗</button>'
                +'</div>';
            });
          }
          // añadir escena a este camino
          const unassigned=allScenes.filter(s=> !(cam.sceneIds||[]).includes(s.id));
          html+='<div style="display:flex; gap:4px; margin-top:6px;">'
            +'<select class="prop-select" id="add-to-'+cam.id+'" style="flex:1; font-size:11px; padding:4px 6px;"><option value="">＋ Añadir escena…</option>'
            + unassigned.map(s=>'<option value="'+s.id+'">'+this.escape(s.title)+'</option>').join('')
            +'</select>'
            +'<button class="tool-btn" style="padding:4px 8px; font-size:11px;" onclick="var sel=document.getElementById(\'add-to-'+cam.id+'\'); if(sel.value) app.addSceneToCamino(sel.value, \''+cam.id+'\')">Añadir</button>'
            +'</div>';
          html+='</div></div>';
          return html;
        }).join('');
      }
      toggleCaminoCard(id){
        if(!this._openCaminos) this._openCaminos=new Set();
        if(this._openCaminos.has(id)) this._openCaminos.delete(id);
        else this._openCaminos.add(id);
        // abrir siempre al crear
        if(!this._openCaminos.has(id)) this._openCaminos.add(id);
        this.renderCaminos();
      }
      // --- widgets ---
      switchSidebarTab(tab){
        this.sidebarTab=tab;
        document.querySelectorAll('.tab-btn').forEach(b=> b.classList.toggle('active', b.dataset.tab===tab));
        document.getElementById('tab-scenes').classList.toggle('active', tab==='scenes');
        document.getElementById('tab-widgets').classList.toggle('active', tab==='widgets');
        if(tab==='widgets') this.renderWidgetStore();
      }
      getAllWidgets(){
        let saved=[];
        try{ const raw=localStorage.getItem(WIDGET_KEY); if(raw) saved=JSON.parse(raw); }catch(e){}
        return [...WIDGET_BUILTINS, ...saved];
      }
      saveWidgets(list){
        localStorage.setItem(WIDGET_KEY, JSON.stringify(list));
      }
      renderWidgetStore(){
        const el=this.widgetListEl;
        if(!el) return;
        const all=this.getAllWidgets();
        if(!all.length){
          el.innerHTML='<div class="widget-empty">No hay widgets.<br>Selecciona un elemento y pulsa “＋ Guardar”.</div>';
          return;
        }
        let html='';
        all.forEach(w=>{
          const isBuiltin=WIDGET_BUILTINS.some(b=>b.id===w.id);
          html+= '<div class="widget-card" onclick="app.insertWidget(\''+w.id+'\')">' +
            '<div class="widget-card-title"><span>'+(w.icon||'🧩')+' '+this.escape(w.name)+'</span>'+(isBuiltin?'<span style="font-size:10px;color:#64748b;">built-in</span>':'')+'</div>' +
            '<div class="widget-card-desc">'+this.escape(w.desc||'')+'</div>' +
            '<div class="widget-card-actions">' +
              '<button onclick="event.stopPropagation(); app.insertWidget(\''+w.id+'\')">➕ Insertar</button>' +
              (isBuiltin? '' : '<button class="danger" onclick="event.stopPropagation(); app.deleteWidget(\''+w.id+'\')">🗑️ Borrar</button>') +
            '</div></div>';
        });
        el.innerHTML=html;
      }
      saveSelectedAsWidget(){
        const item=this.getCurrentScene().items.find(it=>it.id===this.selectedItemId);
        if(!item){ alert('Selecciona un elemento para guardarlo como widget.'); return; }
        const name=prompt('Nombre del widget:', (item.text||item.name||item.type||'Widget').slice(0,24));
        if(!name) return;
        const clone=JSON.parse(JSON.stringify(item));
        // limpiar posición relativa: centrar
        const desc=prompt('Descripción corta:', 'Mi widget personalizado')||'';
        const id='w_'+Date.now().toString(36);
        const widget={ id, name, desc, icon:TYPE_ICONS[clone.type]||'🧩', item:clone };
        let saved=[];
        try{ const raw=localStorage.getItem(WIDGET_KEY); if(raw) saved=JSON.parse(raw);}catch(e){}
        saved.push(widget);
        this.saveWidgets(saved);
        this.renderWidgetStore();
        this.switchSidebarTab('widgets');
        this._toast('Widget guardado ✨');
      }
      insertWidget(wid){
        const all=this.getAllWidgets();
        const w=all.find(x=>x.id===wid);
        if(!w) return;
        const scene=this.getCurrentScene();
        const clone=JSON.parse(JSON.stringify(w.item));
        clone.id=this.uid('item');
        clone.x=Math.min(760, (clone.x||120)+18);
        clone.y=Math.min(500, (clone.y||120)+18);
        clone.z=Math.max(0, ...scene.items.map(i=>i.z||0))+1;
        if(clone.motion && clone.motion.keyframes){
          clone.motion.keyframes.forEach(k=>{ k.x+=18; k.y+=18; if(k.ctrl){k.ctrl.x+=18; k.ctrl.y+=18;}});
        }
        scene.items.push(clone);
        this.loadCurrentScene();
        this.selectItem(clone.id);
        this.commit();
        this._toast('Widget insertado: '+w.name);
      }
      deleteWidget(wid){
        if(!confirm('¿Borrar widget?')) return;
        let saved=[];
        try{ const raw=localStorage.getItem(WIDGET_KEY); if(raw) saved=JSON.parse(raw);}catch(e){}
        saved=saved.filter(w=>w.id!==wid);
        this.saveWidgets(saved);
        this.renderWidgetStore();
      }

      renderInspector() {
        const scene = this.getCurrentScene();
        const ids = this.selectionIds();

        // ---------- MULTISELECCIÓN ----------
        if (ids.length > 1) {
          this.inspectorTitle.textContent = 'Selección múltiple';
          this.inspectorContent.innerHTML =
            '<div class="prop-group-v5">' +
              '<div class="pg-title-v5"><span class="pg-icon">🎯</span> ' + ids.length + ' elementos seleccionados</div>' +
              '<div class="prop-hint" style="margin-bottom:10px;">Shift + clic para añadir o quitar elementos de la selección. Arrastra para moverlos todos a la vez.</div>' +
              '<div class="quick-actions">' +
                '<button class="qa-btn" onclick="app.duplicateSelectedItem()">⧉<small>DUPLICAR</small></button>' +
                '<button class="qa-btn" onclick="app.pasteMotion()">📋<small>PEGAR ANIM</small></button>' +
                '<button class="qa-btn" onclick="app.bringToFront()">⬆️<small>AL FRENTE</small></button>' +
                '<button class="qa-btn danger" onclick="app.deleteSelectedItem()">🗑️<small>BORRAR</small></button>' +
              '</div>' +
            '</div>';
          return;
        }

        // ---------- ESCENA ----------
        if (!this.selectedItemId) {
          this.inspectorTitle.textContent = 'Propiedades de la Escena';
          const trig = scene.trigger || (scene.trigger = { type: 'auto', targetItemId: '', expectedCommand: '' });
          const buttons = scene.items.filter(it => it.type === 'button');
          const btnOptions = ['<option value=""' + (!trig.targetItemId ? ' selected' : '') + '>Cualquier botón</option>']
            .concat(buttons.map(b => '<option value="' + b.id + '"' + (trig.targetItemId === b.id ? ' selected' : '') + '>' + this.escape(b.text || 'Botón') + '</option>')).join('');

          let triggerExtra = '';
          if (trig.type === 'button') {
            triggerExtra = '<div class="prop-field"><label class="prop-label">Botón que hace avanzar:</label>' +
              '<select class="prop-select" onchange="app.updateSceneTriggerVal(\'targetItemId\', this.value); app.commit()">' + btnOptions + '</select></div>';
          } else if (trig.type === 'terminal') {
            triggerExtra = '<div class="prop-field"><label class="prop-label">Comando requerido:</label>' +
              '<input type="text" class="prop-input" value="' + this.escape(trig.expectedCommand || '') + '" onchange="app.updateSceneTriggerVal(\'expectedCommand\', this.value); app.commit()"></div>';
          }

          const isGrad = scene.bgType === 'gradient';
          this.inspectorContent.innerHTML =
            '<div class="prop-group-v5">' +
              '<div class="pg-title-v5"><span class="pg-icon">🎬</span> Escena</div>' +
              '<div class="prop-field"><label class="prop-label">Título de la Escena:</label>' +
                '<input type="text" class="prop-input" value="' + this.escape(scene.title) + '" onchange="app.updateSceneProp(\'title\', this.value)"></div>' +
              this.sliderField('Duración (segundos)', parseFloat(scene.duration) || 5, 'scene', 'duration', { min: 1, max: 30, step: 0.5, unit: 's' }) +
              '<div class="prop-hint">Longitud de la línea de tiempo. Con gatillo automático, la escena avanza al llegar aquí.</div>' +
            '</div>' +
            '<div class="prop-group-v5">' +
              '<div class="pg-title-v5"><span class="pg-icon">🎨</span> Fondo</div>' +
              '<div class="prop-field"><label class="prop-check"><input type="checkbox" ' + (isGrad ? 'checked' : '') + ' onchange="app.updateSceneProp(\'bgType\', this.checked ? \'gradient\' : \'color\')"> Degradado</label></div>' +
              '<div class="prop-field"><label class="prop-label">' + (isGrad ? 'Color inicial:' : 'Color de fondo:') + '</label>' +
                this.swatchField('bgColor', scene.bgColor || '#000000') + '</div>' +
              (isGrad ?
                '<div class="prop-field"><label class="prop-label">Color final:</label>' + this.swatchField('bgColor2', scene.bgColor2 || '#111827') + '</div>' +
                this.sliderField('Ángulo', scene.bgAngle || 135, 'scene', 'bgAngle', { min: 0, max: 360, step: 5, unit: '°' }) : '') +
            '</div>' +
            '<div class="prop-group-v5">' +
              '<div class="pg-title-v5"><span class="pg-icon">✨</span> Efecto y transición</div>' +
              '<div class="prop-field"><label class="prop-label">Efecto de fondo:</label><select class="prop-select" onchange="app.updateSceneProp(\'fx\', this.value)">' +
                '<option value="none"' + (!scene.fx || scene.fx === 'none' ? ' selected' : '') + '>Ninguno</option>' +
                '<option value="stars"' + (scene.fx === 'stars' ? ' selected' : '') + '>🌌 Estrellas</option>' +
                '<option value="grid"' + (scene.fx === 'grid' ? ' selected' : '') + '>📐 Rejilla cyber</option>' +
                '<option value="matrix"' + (scene.fx === 'matrix' ? ' selected' : '') + '>🟢 Lluvia Matrix</option>' +
              '</select></div>' +
              '<div class="prop-field"><label class="prop-label">Transición de entrada:</label>' +
              '<select class="prop-select" onchange="app.updateSceneProp(\'transition\', this.value)">' +
                '<option value="fade"' + ((scene.transition || 'fade') === 'fade' ? ' selected' : '') + '>Fundido</option>' +
                '<option value="slide-left"' + (scene.transition === 'slide-left' ? ' selected' : '') + '>Deslizar desde la derecha</option>' +
                '<option value="slide-right"' + (scene.transition === 'slide-right' ? ' selected' : '') + '>Deslizar desde la izquierda</option>' +
                '<option value="zoom"' + (scene.transition === 'zoom' ? ' selected' : '') + '>Zoom</option>' +
                '<option value="none"' + (scene.transition === 'none' ? ' selected' : '') + '>Sin transición</option>' +
              '</select></div>' +
            '</div>' +
            '<div class="prop-group-v5">' +
              '<div class="pg-title-v5"><span class="pg-icon">🕹️</span> ¿Cómo se avanza?</div>' +
              '<div class="prop-field"><select class="prop-select" onchange="app.updateSceneTriggerType(this.value)">' +
                '<option value="auto"' + (trig.type === 'auto' ? ' selected' : '') + '>⏱️ Automático (al acabar la duración)</option>' +
                '<option value="button"' + (trig.type === 'button' ? ' selected' : '') + '>🔘 Clic en botón</option>' +
                '<option value="terminal"' + (trig.type === 'terminal' ? ' selected' : '') + '>⌨️ Escribir comando</option>' +
                '<option value="anywhere"' + (trig.type === 'anywhere' ? ' selected' : '') + '>👆 Clic en cualquier parte (o esperar)</option>' +

                '<option value="none"' + (trig.type === 'none' ? ' selected' : '') + '>⏹️ Ninguno (escena final)</option>' +
              '</select></div>' +
              triggerExtra +
            '</div>' +
            this.renderBranchesHTML(scene) +
            '</div>';
          // ensure branches array exists for next render
          if(!scene.branches) scene.branches=[];
          return;
        }

        // ---------- ELEMENTO ÚNICO ----------
        const item = scene.items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        this.inspectorTitle.textContent = 'Elemento (' + (TYPE_ICONS[item.type] || '') + ' ' + item.type.toUpperCase() + ')';

        const anim = item.anim || (item.anim = { type: 'none', delay: 0, duration: 0.6 });
        const animTypes = [
          ['none', 'Sin animación'], ['fade', 'Aparecer (fade)'],
          ['slide-up', 'Entrar desde abajo'], ['slide-down', 'Entrar desde arriba'],
          ['slide-left', 'Entrar desde la izquierda'], ['slide-right', 'Entrar desde la derecha'],
          ['zoom', 'Zoom (pop)']
        ];
        if (item.type === 'text') animTypes.push(['typewriter', '⌨️ Máquina de escribir']);
        const animSelect = '<select class="prop-select" onchange="app.updateItemAnim(\'type\', this.value)">' +
          animTypes.map(([v, label]) => '<option value="' + v + '"' + ((anim.type || 'none') === v ? ' selected' : '') + '>' + label + '</option>').join('') + '</select>';

        // --- acciones rápidas ---
        const hasKfSel = !!this.getSelectedKf();
        const kfs = item.motion && item.motion.keyframes ? item.motion.keyframes : [];
        const kfsSorted = kfs.slice().sort((a, b) => a.t - b.t);
        let selKfIdx = -1;
        if (this.selectedKf && this.selectedKf.itemId === item.id) {
          selKfIdx = kfsSorted.findIndex(k => Math.abs(k.t - this.selectedKf.t) < 0.001);
        }
        const canCurve = selKfIdx >= 0 && selKfIdx < kfsSorted.length - 1;
        const isCurved = canCurve && !!kfsSorted[selKfIdx].ctrl;

        const quickActions =
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">⚡</span> Acciones rápidas</div>' +
            '<div class="quick-actions">' +
              '<button class="qa-btn" onclick="app.duplicateSelectedItem()" title="Duplicar">⧉<small>DUPLICA</small></button>' +
              '<button class="qa-btn" onclick="app.bringToFront()" title="Traer al frente">⬆️<small>FRENTE</small></button>' +
              '<button class="qa-btn" onclick="app.sendToBack()" title="Enviar al fondo">⬇️<small>FONDO</small></button>' +
              '<button class="qa-btn danger" onclick="app.deleteSelectedItem()" title="Eliminar">🗑️<small>BORRAR</small></button>' +
              '<button class="qa-btn" onclick="app.copyMotion()" title="Copiar animación">📋<small>COPIAR</small></button>' +
              '<button class="qa-btn" onclick="app.pasteMotion()" title="Pegar animación"' + (this.motionClipboard ? '' : ' disabled') + '>📥<small>PEGAR</small></button>' +
              '<button class="qa-btn" onclick="app.layerUp()" title="Subir una capa">🔼<small>CAPA+</small></button>' +
              '<button class="qa-btn" onclick="app.layerDown()" title="Bajar una capa">🔽<small>CAPA−</small></button>' +
            '</div>' +
          '</div>';

        // --- movimiento / keyframes ---
        let motionHtml =
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">🎬</span> Movimiento (keyframes)</div>';
        if (kfs.length) {
          motionHtml += '<div class="prop-field"><span class="kf-badge">◆ ' + kfs.length + ' keyframe' + (kfs.length !== 1 ? 's' : '') + '</span></div>' +
            '<div class="prop-field"><label class="prop-check"><input type="checkbox" ' + (item.motion.loop ? 'checked' : '') + ' onchange="app.updateMotionFlag(\'loop\', this.checked)"> Repetir en bucle 🔁</label></div>' +
            '<div class="prop-field"><button class="btn-dup-item" style="margin-top:0;" onclick="app.toggleCurveForSelectedKf()"' + (canCurve ? '' : ' disabled style="opacity:.4;cursor:not-allowed;margin-top:0;"') + '>' +
              (isCurved ? '📏 Enderezar tramo seleccionado' : '〰️ Curvar tramo seleccionado') + '</button>' +
              '<div class="prop-hint" style="margin-top:6px;">Selecciona un ◆ en la línea de tiempo. El asa morada del lienzo curva la trayectoria.</div></div>';
          const sel = this.getSelectedKf();
          if (sel && sel.kf) {
            motionHtml +=
              '<div class="kf-panel">' +
                '<div class="kf-panel-title">◆ Keyframe en t=' + sel.kf.t.toFixed(2) + 's — edición directa</div>' +
                this.sliderField('Opacidad', Math.round((sel.kf.opacity == null ? 1 : sel.kf.opacity) * 100), 'kf', 'opacity', { min: 0, max: 100, step: 5, unit: '%' }) +
                (sel.kf.w!=null||sel.kf.h!=null ? this.sliderField('Ancho kf', Math.round(sel.kf.w!=null?sel.kf.w:(sel.kf.width!=null?sel.kf.width:200)), 'kf', 'w', { min: 40, max: 1000, step: 10, unit: 'px' }) : '') +
                (sel.kf.h!=null ? this.sliderField('Alto kf', Math.round(sel.kf.h), 'kf', 'h', { min: 40, max: 700, step: 10, unit: 'px' }) : '') +
                (sel.kf.radius!=null ? this.sliderField('Radio kf', Math.round(sel.kf.radius), 'kf', 'radius', { min: 0, max: 100, step: 2, unit: 'px' }) : '') +
                '<div class="prop-field"><label class="prop-label">Easing del tramo saliente:</label>' +
                '<select class="prop-select" onchange="app.updateKfEase(this.value)">' +
                Object.keys(EASE_LABELS).map(k => '<option value="' + k + '"' + ((sel.kf.ease || 'ease-in-out') === k ? ' selected' : '') + '>' + EASE_LABELS[k] + '</option>').join('') +
                '</select></div>' +
                '<div class="prop-field" style="display:flex;gap:8px; flex-wrap:wrap;"><label class="prop-label" style="width:100%;">Colores del keyframe:</label>' +
                '<input type="color" value="'+this.toHex(sel.kf.bgColor||'#38bdf8')+'" onchange="app.setKFColor(\'bgColor\', this.value)" title="Fondo kf">' +
                '<input type="color" value="'+this.toHex(sel.kf.color||'#ffffff')+'" onchange="app.setKFColor(\'color\', this.value)" title="Texto kf">' +
                '<input type="color" value="'+this.toHex(sel.kf.borderColor||'#38bdf8')+'" onchange="app.setKFColor(\'borderColor\', this.value)" title="Borde kf">' +
                '</div>' +
                (item.type==='text' || item.type==='button' || item.type==='arrow' || item.type==='image' ? '<div class="prop-field"><label class="prop-label">Texto del keyframe:</label><textarea class="prop-input" rows="2" onchange="app.updateKfText(this.value)">'+this.escape(sel.kf.text||item.text||'')+'</textarea></div>' : '') +
                (item.type==='terminal' ? '<div class="prop-field"><label class="prop-label">Título terminal kf:</label><input type="text" class="prop-input" value="'+this.escape(sel.kf.title||item.title||'')+'" onchange="app.updateKfProp(\'title\', this.value)"></div><div class="prop-field"><label class="prop-label">Comando esperado kf:</label><input type="text" class="prop-input" value="'+this.escape(sel.kf.expected||item.expected||'')+'" onchange="app.updateKfProp(\'expected\', this.value)"></div><div class="prop-field"><label class="prop-label">Output kf:</label><textarea class="prop-input" rows="2" onchange="app.updateKfProp(\'output\', this.value)">'+this.escape(sel.kf.output||item.output||'')+'</textarea></div>' : '') +
                (item.type==='pc' ? '<div class="prop-field"><label class="prop-label">Nombre PC kf:</label><input type="text" class="prop-input" value="'+this.escape(sel.kf.name||item.name||'')+'" onchange="app.updateKfProp(\'name\', this.value)"></div><div class="prop-field"><label class="prop-label">IP kf:</label><input type="text" class="prop-input" value="'+this.escape(sel.kf.ip||item.ip||'')+'" onchange="app.updateKfProp(\'ip\', this.value)"></div>' : '') +
                (item.type==='emoji' || item.type==='text' ? '<div class="prop-field"><label class="prop-label">Tamaño fuente kf:</label><input type="range" min="8" max="90" value="'+(sel.kf.fontSize||item.fontSize||14)+'" oninput="app.updateKfProp(\'fontSize\', parseInt(this.value))"> <span style="font-size:11px; color:#38bdf8;">'+(sel.kf.fontSize||item.fontSize||14)+'px</span></div>' : '') +
                '<button class="btn-delete-item" style="margin-top:8px;" onclick="app.deleteSelectedKeyframe()">◇ Eliminar este keyframe</button>' +
              '</div>';
          }
        } else {
          motionHtml += '<div class="prop-hint">Sin movimiento todavía.<br>1️⃣ Coloca el cursor en la línea de tiempo.<br>2️⃣ Arrastra el elemento en el lienzo (o pulsa ◆).<br>3️⃣ Repite en otro instante. ¡El player interpola solo!</div>';
        }
        motionHtml += '</div>';

        // --- efectos de bucle ---
        const fx = item.fx || { type: 'none' };
        let fxHtml =
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">💓</span> Efecto continuo</div>' +
            '<div class="prop-field"><select class="prop-select" onchange="app.setFxType(this.value)">' +
            Object.keys(FX_LABELS).map(k => '<option value="' + k + '"' + (fx.type === k ? ' selected' : '') + '>' + FX_LABELS[k] + '</option>').join('') +
            '</select></div>';
        if (fx.type !== 'none') {
          fxHtml += this.sliderField('Amplitud', fx.amp == null ? 1 : fx.amp, 'fx', 'amp', { min: 0.1, max: 3, step: 0.1 }) +
            this.sliderField('Velocidad', fx.speed == null ? 1 : fx.speed, 'fx', 'speed', { min: 0.1, max: 5, step: 0.1, unit: ' Hz' }) +
            '<div class="prop-hint">El efecto se repite sin fin mientras dure la escena. Perfecto para botones que laten o emojis que flotan.</div>';
        }
        fxHtml += '</div>';

        // --- campos específicos ---
        let specificFields = '';
        if (['text', 'button', 'arrow', 'image', 'code', 'photo'].includes(item.type)) {
          const label = item.type === 'code' ? 'Código:' : item.type === 'photo' ? 'Texto alternativo:' : 'Texto:';
          specificFields += '<div class="prop-field"><label class="prop-label">' + label + '</label>' +
            '<textarea class="prop-input" rows="3" oninput="app.updateItemTextLive(this.value)" onchange="app.updateItemProp(\'text\', this.value)">' + this.escape(item.text || '') + '</textarea></div>';
        }
        if (item.type === 'photo') {
          specificFields += '<div class="prop-field"><label class="prop-label">URL de la imagen:</label>' +
            '<input type="text" class="prop-input" placeholder="https://..." value="' + this.escape(item.src || '') + '" oninput="app.updateItemPropLive(\'src\', this.value)" onchange="app.updateItemProp(\'src\', this.value)"></div>' +
            this.sliderField('Alto', item.height || 200, 'item', 'height', { min: 40, max: 600, step: 10, unit: 'px' }) +
            this.sliderField('Radio de esquina', item.radius || 0, 'item', 'radius', { min: 0, max: 100, step: 1, unit: 'px' });
        }
        if (item.type === 'code') {
          specificFields += '<div class="prop-field"><label class="prop-label">Nombre del archivo (barra):</label>' +
            '<input type="text" class="prop-input" value="' + this.escape(item.title || '') + '" oninput="app.updateItemPropLive(\'title\', this.value)" onchange="app.updateItemProp(\'title\', this.value)"></div>';
        }
        if (item.type === 'text') {
          specificFields += this.sliderField('Tamaño de fuente', item.fontSize || 14, 'item', 'fontSize', { min: 8, max: 90, step: 1, unit: 'px' }, 'prop-fontSize') +
            '<div class="prop-field"><label class="prop-label">Tipografía:</label><select class="prop-select" onchange="app.updateItemProp(\'fontFamily\', this.value)">' +
            '<option value="sans"' + (item.fontFamily !== 'monospace' ? ' selected' : '') + '>Sans-serif (Inter)</option>' +
            '<option value="monospace"' + (item.fontFamily === 'monospace' ? ' selected' : '') + '>Monospace (JetBrains)</option>' +
            '</select></div>' +
            '<div class="prop-field"><label class="prop-label">Color del texto:</label>' + this.swatchField('color', item.color || '#ffffff') + '</div>';
        }
        if (item.type === 'emoji') {
          specificFields += this.sliderField('Tamaño', item.fontSize || 64, 'item', 'fontSize', { min: 12, max: 220, step: 2, unit: 'px' }) +
            '<div class="prop-field"><label class="prop-label">Elige emoji:</label><div class="emoji-grid">' +
            ['🚀','🔥','💡','⚡','🎉','❤️','😄','🤖','👾','🛡️','💻','🌐','📡','🔒','🕵️','🧠','⭐','🌙','☀️','🌈','🎯','🏆','💎','🔧','📦','✉️','🎮','👍','❌','✅','❓','💥'].map(em =>
              '<div class="emoji-cell" onclick="app.setEmoji(\'' + em + '\')">' + em + '</div>').join('') +
            '</div></div>';
        }
        if (item.type === 'button') {
          specificFields += '<div class="prop-field"><label class="prop-label">Color del Botón:</label>' + this.swatchField('bgColor', item.bgColor || '#0284c7') + '</div>' +
            '<div class="prop-field"><label class="prop-label">Color del Texto:</label>' + this.swatchField('color', item.color || '#ffffff') + '</div>';
        }
        if (item.type === 'image') {
          specificFields += '<div class="prop-field"><label class="prop-label">Color de Fondo:</label>' + this.swatchField('bgColor', item.bgColor || '#1e293b') + '</div>' +
            '<div class="prop-field"><label class="prop-label">Color del Texto:</label>' + this.swatchField('textColor', item.textColor || item.color || '#ffffff') + '</div>' +
            '<div class="prop-field"><label class="prop-label">Color del Borde:</label>' + this.swatchField('borderColor', item.borderColor || '#38bdf8') + '</div>';
        }
        if (item.type === 'pc') {
          specificFields += '<div class="prop-field"><label class="prop-label">Nombre del Nodo:</label>' +
            '<input type="text" class="prop-input" value="' + this.escape(item.name || '') + '" oninput="app.updateItemPropLive(\'name\', this.value)" onchange="app.updateItemProp(\'name\', this.value)"></div>' +
            '<div class="prop-field"><label class="prop-label">Dirección IP:</label>' +
            '<input type="text" class="prop-input" value="' + this.escape(item.ip || '') + '" oninput="app.updateItemPropLive(\'ip\', this.value)" onchange="app.updateItemProp(\'ip\', this.value)"></div>';
        }
        if (item.type === 'terminal') {
          specificFields += '<div class="prop-field"><label class="prop-label">Título de la ventana:</label>' +
            '<input type="text" class="prop-input" value="' + this.escape(item.title || '') + '" oninput="app.updateItemPropLive(\'title\', this.value)" onchange="app.updateItemProp(\'title\', this.value)"></div>' +
            '<div class="prop-field"><label class="prop-label">Comando que debe teclear el lector:</label>' +
            '<input type="text" class="prop-input" value="' + this.escape(item.expected || '') + '" oninput="app.updateItemPropLive(\'expected\', this.value)" onchange="app.updateItemProp(\'expected\', this.value)"></div>' +
            '<div class="prop-field"><label class="prop-label">Respuesta mostrada al ejecutar:</label>' +
            '<textarea class="prop-input" rows="3" oninput="app.updateItemPropLive(\'output\', this.value)" onchange="app.updateItemProp(\'output\', this.value)">' + this.escape(item.output || '') + '</textarea></div>';
        }
        if (item.type === 'shape') {
          specificFields += '<div class="prop-field"><label class="prop-check"><input type="checkbox" ' + (item.circle ? 'checked' : '') + ' onchange="app.updateItemProp(\'circle\', this.checked)"> Círculo</label></div>' +
            '<div class="prop-field"><label class="prop-label">Color de relleno:</label>' + this.swatchField('bgColor', item.bgColor || '#38bdf8') + '</div>' +
            this.sliderField('Alto', item.height || 120, 'item', 'height', { min: 20, max: 500, step: 10, unit: 'px' });
        }

        // --- posición y transformación (siempre contra el instante del cursor) ---
        const hasKfsNow = this.hasMotion(item);
        const curSt = itemStateAt(item, this.playheadTime, false) || { x: item.x || 0, y: item.y || 0, rot: item.rot || 0, scale: item.scale || 1, w:item.width, h:item.height, radius:item.radius, opacity:item.opacity==null?1:item.opacity, bgColor:item.bgColor, color:item.color, borderColor:item.borderColor };
        const posHint = hasKfsNow
          ? 'Edita el estado en t=' + this.playheadTime.toFixed(1) + 's: al mover un control se crea o actualiza el keyframe ◆ en ese instante.'
          : 'Este elemento aún no tiene keyframes: los controles lo mueven libremente. Pulsa ◆ para empezar a animarlo.';
        const isSizeItem = ['text','button','image','photo','code','shape','terminal'].includes(item.type);
        const posHtml =
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">📍</span> Posición y transformación <span class="kf-badge" style="margin-left:auto;">t=' + this.playheadTime.toFixed(1) + 's</span></div>' +
            this.sliderField('X', Math.round(curSt.x), 'pos', 'x', { min: -100, max: 1100, step: 1, unit: 'px' }, 'pos-x') +
            this.sliderField('Y', Math.round(curSt.y), 'pos', 'y', { min: -100, max: 720, step: 1, unit: 'px' }, 'pos-y') +
            (isSizeItem ? this.sliderField('Ancho', Math.round(curSt.w!=null?curSt.w:(item.width||240)), 'pos', 'w', { min: 40, max: 1000, step: 10, unit: 'px' }, 'pos-w') : '') +
            (isSizeItem ? this.sliderField('Alto', Math.round(curSt.h!=null?curSt.h:(item.height||140)), 'pos', 'h', { min: 40, max: 700, step: 10, unit: 'px' }, 'pos-h') : '') +
            this.sliderField('Rotación', Math.round(curSt.rot), 'pos', 'rot', { min: -180, max: 180, step: 1, unit: '°' }, 'pos-rot') +
            this.sliderField('Escala', Math.round((curSt.scale == null ? 1 : curSt.scale) * 100), 'pos', 'scalePct', { min: 10, max: 300, step: 5, unit: '%' }, 'pos-scale') +
            (['text','emoji'].includes(item.type) ? this.sliderField('Tamaño fuente', Math.round(curSt.fontSize!=null?curSt.fontSize:(item.fontSize||14)), 'pos', 'fontSize', { min: 8, max: 90, step: 1, unit: 'px' }, 'pos-fontSize') : '') +
            this.sliderField('Radio', Math.round(curSt.radius!=null?curSt.radius:(item.radius||0)), 'pos', 'radius', { min: 0, max: 100, step: 2, unit: 'px' }, 'pos-radius') +
            this.sliderField('Opacidad', Math.round((curSt.opacity==null?1:curSt.opacity)*100), 'pos', 'opacityPct', { min: 0, max: 100, step: 5, unit: '%' }, 'pos-opacity') +
            '<div class="prop-hint">' + posHint + '</div>' +
          '</div>';
        // --- estilo animable (colores por keyframe) ---
        const styleAnimHtml =
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">🎨</span> Estilo animable <span style="font-size:10px; font-weight:400; color:#64748b; text-transform:none; letter-spacing:0;">colores por keyframe</span></div>' +
            '<div class="prop-field"><label class="prop-label">Fondo:</label><div class="pf-swatches">' +
              ['#38bdf8','#10b981','#a855f7','#ef4444','#f59e0b','#f8fafc','#0f172a','#facc15','#ffffff','transparent'].map(c=> '<div class="pf-swatch" style="background:'+c+';'+(c==='transparent'?'background: repeating-conic-gradient(#1e293b 0% 25%, #334155 0% 50%) 50% / 10px 10px;': '')+'" onclick="app.setItemColor(\'bgColor\',\''+c+'\')" title="'+c+'"></div>').join('') +
              '<input type="color" id="kf-bgColor" style="height:24px;width:34px;padding:1px;cursor:pointer;" value="'+this.toHex(curSt.bgColor||item.bgColor||'#38bdf8')+'" oninput="app.setItemColor(\'bgColor\', this.value)" onchange="app.setItemColor(\'bgColor\', this.value)">' +
            '</div></div>' +
            '<div class="prop-field"><label class="prop-label">Texto / icono:</label><div class="pf-swatches">' +
              ['#ffffff','#f8fafc','#38bdf8','#facc15','#10b981','#ef4444','#a855f7','#0f172a'].map(c=> '<div class="pf-swatch" style="background:'+c+'" onclick="app.setItemColor(\'color\',\''+c+'\')"></div>').join('') +
              '<input type="color" id="kf-color" style="height:24px;width:34px;padding:1px;cursor:pointer;" value="'+this.toHex(curSt.color||item.color||'#ffffff')+'" oninput="app.setItemColor(\'color\', this.value)" onchange="app.setItemColor(\'color\', this.value)">' +
            '</div></div>' +
            '<div class="prop-field"><label class="prop-label">Borde:</label><div class="pf-swatches">' +
              ['#38bdf8','#10b981','#a855f7','#ef4444','#f59e0b','#1e293b','transparent'].map(c=> '<div class="pf-swatch" style="background:'+c+';'+(c==='transparent'?'background: repeating-conic-gradient(#1e293b 0% 25%, #334155 0% 50%) 50% / 10px 10px;': '')+'" onclick="app.setItemColor(\'borderColor\',\''+c+'\')"></div>').join('') +
              '<input type="color" id="kf-borderColor" style="height:24px;width:34px;padding:1px;cursor:pointer;" value="'+this.toHex(curSt.borderColor||item.borderColor||'#38bdf8')+'" oninput="app.setItemColor(\'borderColor\', this.value)" onchange="app.setItemColor(\'borderColor\', this.value)">' +
            '</div></div>' +
            '<div class="prop-hint">Si hay keyframes, el color se guarda en el instante t='+this.playheadTime.toFixed(1)+'s y se interpola entre keyframes.</div>' +
          '</div>';
        // --- micro-interacciones ---
        const inter = item.interact || {hover:'none', click:'none', intensity:1};
        let interactHtml =
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">🖱️</span> Micro-interacción</div>' +
            '<div class="prop-field"><label class="prop-label">Al pasar el ratón (hover):</label><select class="prop-select" onchange="app.setHover(this.value)">' +
              Object.keys(HOVER_LABELS).map(k=> '<option value="'+k+'"'+(inter.hover===k?' selected':'')+'>'+HOVER_LABELS[k]+'</option>').join('') + '</select></div>' +
            '<div class="prop-field"><label class="prop-label">Al hacer clic:</label><select class="prop-select" onchange="app.setClick(this.value)">' +
              Object.keys(CLICK_LABELS).map(k=> '<option value="'+k+'"'+(inter.click===k?' selected':'')+'>'+CLICK_LABELS[k]+'</option>').join('') + '</select></div>' +
            this.sliderField('Intensidad', inter.intensity==null?1:inter.intensity, 'interact', 'intensity', {min:0.3, max:2, step:0.1}) +
            '<div class="prop-hint">Hover se ve al pasar el ratón en el lienzo y en la versión publicada. Clic dispara el efecto; “Avanzar escena” avanza, “Clip” reproduce tu animación personalizada.</div>';
        if(inter.click==='clip'){
          interactHtml += '<button class="btn-dup-item" style="margin-top:8px;" onclick="app.useCurrentMotionAsClip()">🎬 Usar animación actual como clip</button>';
          if(inter.clip) interactHtml += '<div class="prop-hint" style="margin-top:6px;">Clip guardado: '+inter.clip.keyframes.length+' keyframes, '+inter.clip.duration.toFixed(2)+'s. Haz clic sobre el elemento en el lienzo para previsualizar.</div>';
        }
        interactHtml += '</div>';

        this.inspectorContent.innerHTML =
          quickActions +
          posHtml +
          styleAnimHtml +
          interactHtml +
          motionHtml +
          fxHtml +
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">🎭</span> Animación de entrada</div>' +
            '<div class="prop-field"><label class="prop-label">Efecto:</label>' + animSelect + '</div>' +
            this.sliderField('Retardo', parseFloat(anim.delay) || 0, 'anim', 'delay', { min: 0, max: 10, step: 0.1, unit: 's' }) +
            this.sliderField('Duración', parseFloat(anim.duration) || 0.6, 'anim', 'duration', { min: 0.1, max: 5, step: 0.1, unit: 's' }) +
            '<div class="prop-hint">Consejo: usa entrada O movimiento, no los dos a la vez.</div>' +
          '</div>' +
          '<div class="prop-group-v5">' +
            '<div class="pg-title-v5"><span class="pg-icon">🎨</span> Personalización</div>' +
            specificFields +
          '</div>';
      }

      updateItemPropLive(prop, val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (!item) return;
        item[prop] = val;
        if (prop === 'text' && item.motion && item.motion.keyframes) {
          item.motion.keyframes.forEach(k => { k.text = val; });
        }
        if (prop === 'color' && item.motion && item.motion.keyframes) {
          item.motion.keyframes.forEach(k => { k.color = val; });
        }
        const selKf = this.getSelectedKf();
        if (selKf && selKf.itemId === item.id) {
          selKf.kf[prop] = val;
        }
        const el = this.artboard.querySelector('[data-id="' + item.id + '"]');
        if (el) {
          const inner = el.querySelector('.canvas-item-inner') || el;
          if (prop === 'text') {
            if (item.type === 'code') {
              const pre = inner.querySelector('pre');
              if (pre) pre.textContent = val;
            } else if (item.type === 'arrow') {
              const lbl = inner.firstElementChild;
              if (lbl) lbl.textContent = val;
            } else if (item.type !== 'terminal' && item.type !== 'pc') {
              inner.textContent = val;
            }
          } else if (prop === 'color') {
            inner.style.color = val;
          } else if (prop === 'title') {
            const tEl = inner.querySelector('.clp-term-title') || inner.querySelector('.clp-code-title');
            if (tEl) tEl.textContent = val;
          } else if (prop === 'expected') {
            const eEl = inner.querySelector('.clp-term-expected');
            if (eEl) eEl.textContent = val;
          } else if (prop === 'output') {
            const oEl = inner.querySelector('.clp-term-output');
            if (oEl) oEl.textContent = val;
          } else if (prop === 'name') {
            const nEl = inner.querySelector('.clp-pc-name');
            if (nEl) nEl.textContent = val;
          } else if (prop === 'ip') {
            const ipEl = inner.querySelector('.clp-pc-ip');
            if (ipEl) ipEl.textContent = 'IP: ' + val;
          }
        }
        this.markDirty();
      }
      updateItemTextLive(val) {
        this.updateItemPropLive('text', val);
      }
      updateItemProp(prop, val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (item) {
          item[prop] = val;
          if (prop === 'text' && item.motion && item.motion.keyframes) {
            item.motion.keyframes.forEach(k => { k.text = val; });
          }
          if (prop === 'color' && item.motion && item.motion.keyframes) {
            item.motion.keyframes.forEach(k => { k.color = val; });
          }
          const selKf = this.getSelectedKf();
          if (selKf && selKf.itemId === item.id) {
            selKf.kf[prop] = val;
          }
          this.refreshCanvas();
          this.commit();
        }
      }
      updateItemPos(coord, val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (item && !isNaN(val)) {
          item[coord] = val;
          this.loadCurrentScene(); this.selectItem(this.selectedItemId); this.commit();
        }
      }
      updateItemAnim(prop, val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (item) {
          if (!item.anim) item.anim = { type: 'none', delay: 0, duration: 0.6 };
          item.anim[prop] = val;
          this.loadCurrentScene(); this.selectItem(this.selectedItemId); this.commit();
        }
      }
      updateMotionFlag(prop, val) {
        const item = this.getCurrentScene().items.find(it => it.id === this.selectedItemId);
        if (item && item.motion) { item.motion[prop] = val; this.commit(); this.refreshCanvas(); }
      }
      updateSceneProp(prop, val) {
        const scene = this.getCurrentScene();
        scene[prop] = val;
        if (prop === 'duration') this.playheadTime = Math.min(this.playheadTime, this.sceneDur());
        this.renderScenesSidebar(); this.loadCurrentScene(); this.commit();
      }
      updateSceneTriggerType(type) {
        const scene = this.getCurrentScene();
        scene.trigger.type = type;
        this.renderScenesSidebar(); this.renderInspector(); this.commit();
      }
      updateSceneTriggerVal(prop, val) {
        const scene = this.getCurrentScene();
        scene.trigger[prop] = val;
        this.renderScenesSidebar(); this.commit();
      }
      // --- branching / subcaminos ---
      getSceneById(id){ return this.project.scenes.find(s=>s.id===id); }
      goToSceneById(id){
        const idx=this.project.scenes.findIndex(s=>s.id===id);
        if(idx>=0){ this.currentSceneIndex=idx; this.playheadTime=0; this.selectedItemId=null; this.selectedKf=null; this.renderScenesSidebar(); this.loadCurrentScene(); }
      }
      renderBranchesHTML(scene){
        if(!scene.branches) scene.branches=[];
        const otherScenes=this.project.scenes.map(s=>'<option value="'+s.id+'"'+(s.id===scene.id?' disabled':'')+'>'+this.escape(s.title)+'</option>').join('');
        let html='<div class="prop-group-v5"><div class="pg-title-v5"><span class="pg-icon">🔀</span> Subcaminos <span style="font-size:10px; font-weight:400; color:#64748b; text-transform:none;">ramificaciones</span></div>';
        if(scene.branches.length===0){
          html+='<div class="prop-hint" style="margin-bottom:8px;">Sin ramificaciones: la escena avanza lineal (siguiente). Crea subcaminos para que un botón lleve a una escena, y el terminal correcto/fallo lleve a otras. ¡Puedes crear nuevas escenas como destino!</div>';
        } else {
          html+='<div class="prop-hint" style="margin-bottom:8px;">Cuando hay subcaminos, estos mandan sobre el avance lineal.</div>';
          scene.branches.forEach((br,idx)=>{
            const srcLabel = br.type==='button' ? ('🔘 '+(this.getCurrentScene().items.find(it=>it.id===br.sourceItemId)?.text||br.sourceItemId||'Botón')) : (br.type==='terminal_success'?'✅ Terminal correcto':'❌ Terminal fallo');
            const tgt = this.getSceneById(br.targetSceneId);
            html+='<div style="display:flex; gap:6px; align-items:center; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.08); border-radius:8px; padding:8px; margin-bottom:6px;">'
              +'<span style="flex:1; font-size:11px; color:#cbd5e1;">'+srcLabel+' → '+(tgt? this.escape(tgt.title) : '<i>sin destino</i>')+'</span>'
              +'<button class="tool-btn" style="padding:3px 6px; font-size:11px;" onclick="app.removeBranch('+idx+')">✕</button>'
              +'</div>';
          });
        }
        // form para añadir
        const buttons=scene.items.filter(it=>it.type==='button');
        const btnOpts=buttons.map(b=>'<option value="'+b.id+'">'+this.escape(b.text||b.id)+'</option>').join('') || '<option value="" disabled>(no hay botones en esta escena)</option>';
        html+='<div style="border-top:1px solid rgba(255,255,255,.06); margin-top:10px; padding-top:10px;">'
          +'<div class="prop-field"><label class="prop-label">Nuevo subcamino:</label>'
          +'<select id="branch-type" class="prop-select" style="margin-bottom:6px;">'
          +'<option value="button">🔘 Botón → Escena</option>'
          +'<option value="terminal_success">✅ Terminal correcto → Escena</option>'
          +'<option value="terminal_fail">❌ Terminal fallo → Escena</option>'
          +'<option value="anywhere">👆 Clic en cualquier parte → Escena</option>'
          +'</select>'
          +'<select id="branch-source" class="prop-select" style="margin-bottom:6px;">'+btnOpts+'</select>'
          +'<select id="branch-target" class="prop-select" style="margin-bottom:6px;"><option value="">— Elige escena destino —</option>'+otherScenes+'</select>'
          +'<div style="display:flex; gap:6px;">'
          +'<button class="btn-dup-item" style="flex:1;" onclick="app.addBranchFromUI()">＋ Añadir subcamino</button>'
          +'<button class="tool-btn" style="flex:1;" onclick="app.addBranchWithNewScene()">＋ Nueva escena destino</button>'
          +'</div></div></div>';
        html+='</div>';
        return html;
      }
      addBranchFromUI(){
        const scene=this.getCurrentScene();
        if(!scene.branches) scene.branches=[];
        const typeEl=document.getElementById('branch-type');
        const srcEl=document.getElementById('branch-source');
        const tgtEl=document.getElementById('branch-target');
        const type=typeEl? typeEl.value : 'button';
        const sourceItemId=type==='button' ? (srcEl? srcEl.value : '') : '';
        const targetSceneId=tgtEl? tgtEl.value : '';
        if(!targetSceneId){ alert('Elige una escena destino'); return; }
        if(type==='button' && !sourceItemId){ alert('Elige un botón de esta escena'); return; }
        scene.branches.push({id:'br_'+Date.now().toString(36), type, sourceItemId, targetSceneId});
        this.renderScenesSidebar(); this.renderInspector(); this.commit();
        this._toast('Subcamino creado 🔀');
      }
      addBranchWithNewScene(){
        const scene=this.getCurrentScene();
        const newScene={id:this.uid('scene'), title:'Escena '+(this.project.scenes.length+1), bgColor:'#0f172a', bgType:'color', transition:'fade', fx:'none', duration:5, trigger:{type:'none', targetItemId:'', expectedCommand:''}, branches:[], items:[{id:this.uid('txt'), type:'text', x:200, y:220, width:600, text:'Nueva ramificación — escribe aquí', fontSize:20, color:'#fff'}]};
        this.project.scenes.push(newScene);
        // auto-enlazar último branch form si hay selección
        const typeEl=document.getElementById('branch-type');
        const srcEl=document.getElementById('branch-source');
        const type=typeEl? typeEl.value : 'button';
        const sourceItemId=type==='button' ? (srcEl? srcEl.value : '') : '';
        if(!scene.branches) scene.branches=[];
        scene.branches.push({id:'br_'+Date.now().toString(36), type, sourceItemId, targetSceneId:newScene.id});
        this.renderScenesSidebar(); this.renderInspector(); this.commit();
        this._toast('Escena y subcamino creados ✨');
      }
      removeBranch(idx){
        const scene=this.getCurrentScene();
        if(!scene.branches) return;
        scene.branches.splice(idx,1);
        this.renderScenesSidebar(); this.renderInspector(); this.commit();
      }

      /* ---------------- sonido ---------------- */
      toggleSound() {
        this.project.sound = this.project.sound === false ? true : false;
        this.updateSoundButton(); this.commit();
      }
      updateSoundButton() {
        const btn = document.getElementById('btn-sound');
        const on = this.project.sound !== false;
        btn.textContent = on ? '🔊 Sonido' : '🔇 Sonido';
        btn.classList.toggle('toggle-on', on);
      }

      /* ---------------- vista previa / publicar ---------------- */
      startPreview() {
        this.pauseTimeline();
        this.save();
        document.getElementById('player-modal').classList.add('active');
        const container = document.getElementById('player-stage');
        this.previewPlayer = new PlayerRuntime(container, this.project);
        requestAnimationFrame(() => this.previewPlayer.start());
      }
      stopPreview() {
        if (this.previewPlayer) { this.previewPlayer.destroy(); this.previewPlayer = null; }
        document.getElementById('player-modal').classList.remove('active');
      }

      /* ================= EXPORTACIÓN VÍDEO/GIF (V5) ================= */
      openExportModal() {
        this.save();
        document.getElementById('export-progress').style.display = 'none';
        document.getElementById('export-modal').classList.add('active');
      }
      closeExportModal() {
        document.getElementById('export-modal').classList.remove('active');
      }
      _exportSetProgress(pct, msg) {
        const fill = document.getElementById('export-bar-fill');
        const status = document.getElementById('export-status');
        if (fill) fill.style.width = pct + '%';
        if (status && msg) status.textContent = msg;
      }

      // Plan de reproducción: duración de cada escena en el render
      _buildExportPlan() {
        const plan = [];
        let total = 0;
        this.project.scenes.forEach(sc => {
          const trig = (sc.trigger && sc.trigger.type) || 'none';
          const dur = Math.max(1.5, parseFloat(sc.duration) || 5);
          let play;
          if (trig === 'auto' || trig === 'anywhere') play = dur;
          else if (trig === 'terminal') play = Math.max(4, Math.min(dur, 8));
          else if (trig === 'button') play = Math.max(2.5, Math.min(dur, 6));
          else play = dur; // none
          plan.push({ scene: sc, start: total, play: play });
          total += play;
        });
        return { plan, total };
      }

      // Estado de un elemento en el canvas de exportación
      _exportItemState(item, t, sceneDur) {
        const hasKfs = item.motion && item.motion.keyframes && item.motion.keyframes.length;
        const hasFx = hasLoopFx(item);
        if (!hasKfs && !hasFx) return { x: item.x || 0, y: item.y || 0, scale: item.scale || 1, rot: item.rot || 0, opacity: item.opacity == null ? 1 : item.opacity, entrance: 1, offX: 0, offY: 0, tw: null };
        const lt = (item.motion && item.motion.loop && hasKfs) ? (t % Math.max(0.1, sceneDur)) : t;
        const st = clpStateAt(item, lt, t);
        return Object.assign(st, { entrance: 1, offX: 0, offY: 0, tw: null });
      }

      // Animación de entrada en el canvas
      _entranceMod(item, t) {
        const a = item.anim || {};
        const type = a.type || 'none';
        if (type === 'none') return { alpha: 1, dx: 0, dy: 0, scale: 1, tw: null };
        const delay = Math.max(0, parseFloat(a.delay) || 0);
        const dur = Math.max(0.15, parseFloat(a.duration) || 0.6);
        if (t < delay) return { alpha: type === 'typewriter' ? 1 : 0, dx: 0, dy: 0, scale: 1, tw: type === 'typewriter' ? 0 : null };
        const p = Math.min(1, (t - delay) / dur);
        const eo = 1 - Math.pow(1 - p, 3);
        switch (type) {
          case 'fade': return { alpha: eo, dx: 0, dy: 0, scale: 1, tw: null };
          case 'slide-up': return { alpha: eo, dx: 0, dy: (1 - eo) * 30, scale: 1, tw: null };
          case 'slide-down': return { alpha: eo, dx: 0, dy: -(1 - eo) * 30, scale: 1, tw: null };
          case 'slide-left': return { alpha: eo, dx: -(1 - eo) * 40, dy: 0, scale: 1, tw: null };
          case 'slide-right': return { alpha: eo, dx: (1 - eo) * 40, dy: 0, scale: 1, tw: null };
          case 'zoom': return { alpha: eo, dx: 0, dy: 0, scale: 0.6 + 0.4 * eo, tw: null };
          case 'typewriter': return { alpha: 1, dx: 0, dy: 0, scale: 1, tw: p };
          default: return { alpha: 1, dx: 0, dy: 0, scale: 1, tw: null };
        }
      }

      _wrapText(ctx, text, maxWidth) {
        const lines = [];
        String(text == null ? '' : text).split('\n').forEach(par => {
          const words = par.split(' ');
          let cur = '';
          words.forEach(w => {
            const test = cur ? cur + ' ' + w : w;
            if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; }
            else cur = test;
          });
          lines.push(cur);
        });
        return lines;
      }

      _rr(ctx, x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }

      _drawItemCanvas(ctx, item, st, t, scene) {
        const ent = this._entranceMod(item, t);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, st.opacity * ent.alpha));
        const useW = st.w != null ? st.w : (item.width || 0);
        const useH = st.h != null ? st.h : (item.height || 0);
        const useR = st.radius != null ? st.radius : (item.radius || 0);
        const useBg = st.bgColor || item.bgColor;
        const useColor = st.color || item.color;
        const useBorder = st.borderColor || item.borderColor || item.textColor;
        const cx = st.x + ent.dx + (useW || 0) / 2;
        const cy = st.y + ent.dy + (useH || 0) / 2;
        ctx.translate(cx, cy);
        ctx.rotate(st.rot * Math.PI / 180);
        ctx.scale(st.scale * ent.scale, st.scale * ent.scale);
        const bx = -(useW || 0) / 2, by = -(useH || 0) / 2;
        const SANS = "'Inter', 'Segoe UI', sans-serif";
        const MONO = "'JetBrains Mono', 'Courier New', monospace";

        switch (item.type) {
          case 'text': {
            const w = useW || 300;
            ctx.font = (item.fontSize || 14) + 'px ' + (item.fontFamily === 'monospace' ? MONO : SANS);
            let text = item.text || '';
            if (ent.tw != null) text = text.slice(0, Math.floor(text.length * ent.tw));
            const lines = this._wrapText(ctx, text, w - 24);
            const lh = (item.fontSize || 14) * 1.4;
            const h = lines.length * lh + 16;
            if (useBg) {
              ctx.fillStyle = useBg;
              this._rr(ctx, bx, by, w, h, 6); ctx.fill();
            }
            ctx.fillStyle = useColor || '#fff';
            ctx.textBaseline = 'top';
            lines.forEach((ln, i) => ctx.fillText(ln, bx + 12, by + 8 + i * lh));
            break;
          }
          case 'button': {
            const w = useW || 180, h = useH || 44;
            ctx.fillStyle = useBg || '#0284c7';
            this._rr(ctx, -w / 2, -h / 2, w, h, useR || 8); ctx.fill();
            ctx.fillStyle = useColor || '#fff';
            ctx.font = '700 13px ' + SANS;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(item.text || 'Botón', 0, 1);
            ctx.textAlign = 'left';
            break;
          }
          case 'pc': {
            ctx.fillStyle = '#111827';
            this._rr(ctx, -100, -33, 200, 66, 10); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.font = '20px ' + SANS; ctx.textBaseline = 'top';
            ctx.fillText('🖥️', -88, -22);
            ctx.fillStyle = '#fff'; ctx.font = '700 12px ' + SANS;
            ctx.fillText(item.name || 'PC', -58, -18);
            ctx.fillStyle = '#38bdf8'; ctx.font = '11px ' + MONO;
            ctx.fillText('IP: ' + (item.ip || '192.168.1.1'), -88, 8);
            break;
          }
          case 'terminal': {
            const w = item.width || 500;
            const cmd = item.expected || '';
            const typedChars = Math.floor(cmd.length * Math.min(1, Math.max(0, (t - 0.8) / (Math.max(2, cmd.length * 0.15)))));
            const typed = cmd.slice(0, typedChars);
            const done = typedChars >= cmd.length;
            ctx.fillStyle = '#090d14';
            this._rr(ctx, -w / 2, -90, w, 180, 10); ctx.fill();
            ctx.strokeStyle = 'rgba(56,189,248,.4)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.fillStyle = '#111827';
            this._rr(ctx, -w / 2, -90, w, 28, 10); ctx.fill();
            ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-w / 2 + 16, -76, 4, 0, 7); ctx.fill();
            ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(-w / 2 + 30, -76, 4, 0, 7); ctx.fill();
            ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(-w / 2 + 44, -76, 4, 0, 7); ctx.fill();
            ctx.fillStyle = '#94a3b8'; ctx.font = '11px ' + MONO; ctx.textBaseline = 'middle';
            ctx.fillText(item.title || 'bash', -w / 2 + 58, -76);
            ctx.fillStyle = '#4ade80'; ctx.font = '12px ' + MONO; ctx.textBaseline = 'top';
            ctx.fillText('root@pc:~# ' + typed + (Math.floor(t * 2) % 2 ? '▌' : ''), -w / 2 + 14, -48);
            if (done && item.output) {
              ctx.fillStyle = '#cbd5e1';
              String(item.output).split('\n').slice(0, 4).forEach((ln, i) => ctx.fillText(ln, -w / 2 + 14, -28 + i * 18));
            }
            break;
          }
          case 'code': {
            const w = item.width || 460;
            const lines = String(item.text || '').split('\n');
            const h = 28 + lines.length * 18 + 20;
            ctx.fillStyle = '#0b1120';
            this._rr(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill();
            ctx.fillStyle = '#111a2e';
            this._rr(ctx, -w / 2, -h / 2, w, 26, 10); ctx.fill();
            ctx.fillStyle = '#7dd3fc'; ctx.font = '11px ' + MONO; ctx.textBaseline = 'middle';
            ctx.fillText('📄 ' + (item.title || 'script.sh'), -w / 2 + 12, -h / 2 + 13);
            ctx.fillStyle = '#e2e8f0'; ctx.font = '12px ' + MONO; ctx.textBaseline = 'top';
            lines.forEach((ln, i) => ctx.fillText(ln, -w / 2 + 14, -h / 2 + 36 + i * 18));
            break;
          }
          case 'photo': {
            const w = useW || 320, h = useH || 200;
            const img = this._exportImages && this._exportImages[item.id];
            if (img && img.complete && img.naturalWidth) {
              ctx.save();
              this._rr(ctx, -w / 2, -h / 2, w, h, useR || 10); ctx.clip();
              const ar = img.naturalWidth / img.naturalHeight;
              let dw = w, dh = w / ar;
              if (dh < h) { dh = h; dw = h * ar; }
              ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
              ctx.restore();
            } else {
              ctx.fillStyle = '#1e293b';
              this._rr(ctx, -w / 2, -h / 2, w, h, useR || 10); ctx.fill();
              ctx.strokeStyle = 'rgba(148,163,184,.4)'; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
              ctx.fillStyle = '#64748b'; ctx.font = '12px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText('🖼️ imagen', 0, 0);
              ctx.textAlign = 'left';
            }
            break;
          }
          case 'shape': {
            const w = useW || 120, h = useH || 120;
            ctx.fillStyle = useBg || '#38bdf8';
            if (item.circle) { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); ctx.fill(); }
            else { this._rr(ctx, -w / 2, -h / 2, w, h, useR || 8); ctx.fill(); }
            if (useBorder && useBorder !== 'transparent') {
              ctx.strokeStyle = useBorder; ctx.lineWidth = 2; ctx.stroke();
            }
            break;
          }
          case 'emoji': {
            ctx.font = (item.fontSize || 64) + 'px ' + SANS;
            ctx.textBaseline = 'top';
            ctx.fillText(item.text || '🚀', 0, 0);
            break;
          }
          case 'arrow': {
            ctx.font = '700 11px ' + SANS;
            const tw = ctx.measureText(item.text || 'Mira aquí').width + 24;
            ctx.fillStyle = '#2563eb';
            this._rr(ctx, -tw / 2, 0, tw, 24, 6); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(item.text || 'Mira aquí', 0, 12);
            ctx.textAlign = 'left';
            ctx.fillStyle = '#2563eb';
            ctx.beginPath(); ctx.moveTo(-6, 24); ctx.lineTo(6, 24); ctx.lineTo(0, 33); ctx.closePath(); ctx.fill();
            break;
          }
          case 'image': {
            const w = useW || 240, h = useH || 120;
            ctx.fillStyle = useBg || '#1e293b';
            this._rr(ctx, -w / 2, -h / 2, w, h, useR || 8); ctx.fill();
            ctx.strokeStyle = useBorder || '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = useColor || item.textColor || '#fff'; ctx.font = '600 13px ' + SANS;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const lines = this._wrapText(ctx, item.text || '', w - 28);
            lines.forEach((ln, i) => ctx.fillText(ln, 0, (i - (lines.length - 1) / 2) * 18));
            ctx.textAlign = 'left';
            break;
          }
        }
        ctx.restore();
      }

      _drawFxCtx(ctx, fx, t, fxState) {
        if (!fx || fx === 'none') return;
        if (fx === 'stars') {
          if (!fxState.stars) {
            fxState.stars = [];
            for (let i = 0; i < 90; i++) fxState.stars.push({ x: Math.random() * 1000, y: Math.random() * 620, r: Math.random() * 1.6 + .4, s: Math.random() * 6 + 2, ph: Math.random() * 6.28 });
          }
          fxState.stars.forEach(s => {
            const a = .25 + .75 * Math.abs(Math.sin(t * 1.2 + s.ph));
            ctx.fillStyle = 'rgba(148,197,255,' + a.toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(s.x, (s.y + t * s.s) % 620, s.r, 0, 6.283); ctx.fill();
          });
        } else if (fx === 'grid') {
          ctx.strokeStyle = 'rgba(56,189,248,0.10)'; ctx.lineWidth = 1;
          const off = (t * 24) % 40;
          for (let x = -40 + off; x < 1040; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 620); ctx.stroke(); }
          for (let y = -40 + off; y < 660; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1000, y); ctx.stroke(); }
        } else if (fx === 'matrix') {
          if (!fxState.drops) {
            fxState.drops = [];
            for (let c = 0; c < 56; c++) fxState.drops.push({ off: Math.random() * 740, v: 60 + Math.random() * 160, g: (Math.random() * 30) | 0 });
          }
          const glyphs = 'アイウエオカキクケコサシスセソ01<>/#%&';
          ctx.font = '14px monospace';
          fxState.drops.forEach((d, m) => {
            const y = ((t * d.v + d.off) % 740) - 60;
            ctx.fillStyle = 'rgba(74,222,128,0.85)';
            ctx.fillText(glyphs[(d.g + Math.floor(t * 4)) % glyphs.length], m * 18, y);
            ctx.fillStyle = 'rgba(74,222,128,0.3)';
            ctx.fillText(glyphs[(d.g + 7) % glyphs.length], m * 18, y - 18);
            ctx.fillStyle = 'rgba(74,222,128,0.12)';
            ctx.fillText(glyphs[(d.g + 13) % glyphs.length], m * 18, y - 36);
          });
        }
      }

      _drawCursor(ctx, x, y, click) {
        ctx.save();
        ctx.translate(x, y);
        if (click > 0) {
          ctx.strokeStyle = 'rgba(56,189,248,' + (1 - click).toFixed(2) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 8 + click * 22, 0, 6.283); ctx.stroke();
        }
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(4.6, 13); ctx.lineTo(7.5, 19.5);
        ctx.lineTo(10.2, 18.2); ctx.lineTo(7.3, 11.8); ctx.lineTo(12.5, 11.3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Dibuja una escena completa en el contexto
      _renderExportFrame(ctx, entry, localT, fxStates, W, H) {
        const scene = entry.scene;
        const scaleX = W / 1000, scaleY = H / 620;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.scale(scaleX, scaleY);

        // fondo
        if (scene.bgType === 'gradient') {
          const ang = (scene.bgAngle || 135) * Math.PI / 180;
          const x2 = 500 + Math.cos(ang) * 600, y2 = 310 + Math.sin(ang) * 600;
          const x1 = 500 - Math.cos(ang) * 600, y1 = 310 - Math.sin(ang) * 600;
          const g = ctx.createLinearGradient(x1, y1, x2, y2);
          g.addColorStop(0, scene.bgColor || '#000');
          g.addColorStop(1, scene.bgColor2 || '#111');
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = scene.bgColor || '#000';
        }
        ctx.fillRect(0, 0, 1000, 620);

        // fx
        if (!fxStates[scene.id]) fxStates[scene.id] = {};
        this._drawFxCtx(ctx, scene.fx, localT, fxStates[scene.id]);

        // transición de entrada
        const tr = scene.transition || 'fade';
        let gAlpha = 1, gdx = 0;
        if (tr !== 'none' && localT < 0.5) {
          const p = localT / 0.5;
          const eo = 1 - Math.pow(1 - p, 3);
          if (tr === 'fade' || tr === 'zoom') gAlpha = eo;
          else if (tr === 'slide-left') { gAlpha = eo; gdx = (1 - eo) * 70; }
          else if (tr === 'slide-right') { gAlpha = eo; gdx = -(1 - eo) * 70; }
        }
        ctx.globalAlpha = gAlpha;
        ctx.translate(gdx, 0);

        const sceneDur = Math.max(0.1, parseFloat(scene.duration) || 5);
        clpZItems(scene).forEach(item => {
          const st = this._exportItemState(item, localT, sceneDur);
          this._drawItemCanvas(ctx, item, st, localT, scene);
        });

        // auto-piloto: cursor hacia el botón objetivo
        const trig = scene.trigger || {};
        if (trig.type === 'button') {
          const btn = scene.items.find(it => it.id === trig.targetItemId) || scene.items.find(it => it.type === 'button');
          if (btn) {
            const bw = btn.width || 180, bh = btn.height || 44;
            const tx = (btn.x || 0) + bw / 2, ty = (btn.y || 0) + bh / 2;
            const tStart = entry.play - 1.1;
            if (localT > tStart) {
              const p = Math.min(1, (localT - tStart) / 0.6);
              const eo = 1 - Math.pow(1 - p, 2);
              const cxp = 900 + (tx - 900) * eo, cyp = 560 + (ty - 560) * eo;
              const click = localT > tStart + 0.65 ? Math.min(1, (localT - tStart - 0.65) / 0.35) : 0;
              this._drawCursor(ctx, cxp, cyp, click);
            }
          }
        }

        ctx.restore();
      }

      async _preloadExportImages() {
        this._exportImages = {};
        const photos = [];
        this.project.scenes.forEach(sc => (sc.items || []).forEach(it => { if (it.type === 'photo' && it.src) photos.push(it); }));
        await Promise.all(photos.map(it => new Promise(res => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => res(); img.onerror = () => res();
          img.src = it.src;
          this._exportImages[it.id] = img;
          setTimeout(res, 2500);
        })));
      }

      async exportVideo() {
        if (typeof MediaRecorder === 'undefined') {
          alert('Tu navegador no soporta MediaRecorder. Usa Chrome, Edge o Firefox actualizados.');
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = 1000; canvas.height = 620;
        const ctx = canvas.getContext('2d');
        if (!ctx) { alert('Canvas 2D no disponible.'); return; }
        this._exportCancel = false;
        document.getElementById('export-progress').style.display = 'block';
        this._exportSetProgress(2, 'Cargando imágenes…');
        await this._preloadExportImages();

        const { plan, total } = this._buildExportPlan();
        const fxStates = {};
        let stream;
        try { stream = canvas.captureStream(30); }
        catch (e) { alert('captureStream no soportado en este navegador.'); return; }
        let mime = 'video/webm;codecs=vp9';
        if (!MediaRecorder.isTypeSupported(mime)) mime = 'video/webm';
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
        const chunks = [];
        rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
        const done = new Promise(res => { rec.onstop = res; });
        rec.start(200);

        const t0 = performance.now();
        const drawLoop = () => {
          if (this._exportCancel) { rec.stop(); return; }
          const t = (performance.now() - t0) / 1000;
          if (t >= total) { rec.stop(); return; }
          const entry = plan.find(p => t >= p.start && t < p.start + p.play) || plan[plan.length - 1];
          this._renderExportFrame(ctx, entry, t - entry.start, fxStates, 1000, 620);
          this._exportSetProgress(Math.round(t / total * 100), 'Grabando… ' + t.toFixed(1) + 's / ' + total.toFixed(1) + 's');
          requestAnimationFrame(drawLoop);
        };
        requestAnimationFrame(drawLoop);
        await done;
        if (this._exportCancel) { this._exportSetProgress(0, 'Exportación cancelada'); return; }
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = this.slugify(this.project.title) + '.webm'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        this._exportSetProgress(100, '✅ Vídeo descargado');
      }

      async exportGif() {
        const SCALE = 0.5; // 500x310 para mantener peso y velocidad razonables
        const W = 500, H = 310;
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) { alert('Canvas 2D no disponible.'); return; }
        this._exportCancel = false;
        document.getElementById('export-progress').style.display = 'block';
        this._exportSetProgress(2, 'Cargando imágenes…');
        await this._preloadExportImages();

        const { plan, total } = this._buildExportPlan();
        const fxStates = {};
        const FPS = 12, FRAME_MS = Math.round(1000 / FPS);
        const nFrames = Math.ceil(total * FPS);
        const gif = new GifEncoder(W, H);
        for (let f = 0; f < nFrames; f++) {
          if (this._exportCancel) { this._exportSetProgress(0, 'Exportación cancelada'); return; }
          const t = f / FPS;
          const entry = plan.find(p => t >= p.start && t < p.start + p.play) || plan[plan.length - 1];
          this._renderExportFrame(ctx, entry, t - entry.start, fxStates, W, H);
          const data = ctx.getImageData(0, 0, W, H);
          gif.addFrame(data.data, FRAME_MS);
          this._exportSetProgress(Math.round((f + 1) / nFrames * 80), 'Renderizando frames… ' + (f + 1) + '/' + nFrames);
          if (f % 12 === 0) await new Promise(r => setTimeout(r, 0)); // respirar
        }
        this._exportSetProgress(90, 'Codificando GIF…');
        await new Promise(r => setTimeout(r, 30));
        const bytes = gif.encode();
        const blob = new Blob([bytes], { type: 'image/gif' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = this.slugify(this.project.title) + '.gif'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        this._exportSetProgress(100, '✅ GIF descargado');
      }

      cancelExport() { this._exportCancel = true; }

      buildPublishedHTML() {
        const runtime = document.getElementById('player-runtime').textContent;
        const css = document.getElementById('player-css').textContent;
        const json = JSON.stringify(this.project).replace(/</g, '\\u003c');
        const title = this.escape(this.project.title || 'Artículo animado');
        const scrollClass = this.project.scrollMode ? ' class="scroll-mode"' : '';
        return [
          '<!DOCTYPE html>', '<html lang="es">', '<head>', '<meta charset="UTF-8">',
          '<meta name="viewport" content="width=device-width, initial-scale=1">',
          '<title>' + title + '</title>',
          '<style>html, body { height: 100%; margin: 0; background: #000; } .scroll-mode body{height:auto} #clp-scroll-spacer{height:0}</style>',
          '<style>' + css + '</style>', '</head>', '<body'+scrollClass+'>', '<div id="clp-root"></div>',
          '<script>var CLP_PROJECT = ' + json + ';<\/script>',
          '<script>' + runtime + '\nnew PlayerRuntime(document.getElementById("clp-root"), CLP_PROJECT).start();<\/script>',
          '</body>', '</html>'
        ].join('\n');
      }
      openPublish() {
        this.save();
        const file = this.slugify(this.project.title) + '.html';
        document.getElementById('publish-snippet').value =
          '<iframe src="https://TU-WEB.com/ruta/' + file + '"\n' +
          '        style="width:100%; aspect-ratio:1000/620; min-height:420px; border:0; border-radius:12px; overflow:hidden;"\n' +
          '        loading="lazy"></iframe>';
        document.getElementById('publish-modal').classList.add('active');
      }
      closePublish() { document.getElementById('publish-modal').classList.remove('active'); }
      downloadPublishedHTML() {
        const html = this.buildPublishedHTML();
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = this.slugify(this.project.title) + '.html'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      copySnippet() {
        const ta = document.getElementById('publish-snippet');
        ta.focus(); ta.select();
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value);
          else document.execCommand('copy');
        } catch (err) {}
        const btn = document.getElementById('publish-copy');
        const old = btn.textContent;
        btn.textContent = '✓ ¡Copiado!';
        setTimeout(() => { btn.textContent = old; }, 1400);
      }

      escape(str = '') {
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }
    }


  // Extend StudioApp to support external load and get
  StudioApp.prototype.loadProject = function (projectData) {
    if (projectData && Array.isArray(projectData.scenes) && projectData.scenes.length > 0) {
      this.project = JSON.parse(JSON.stringify(projectData));
      this.project.scenes.forEach(sc => {
        if (!sc.items && sc.elements) sc.items = sc.elements;
        if (!sc.items) sc.items = [];
      });
    } else {
      this.project = this.createDefaultProject();
    }
    this.currentSceneId = this.project.scenes[0].id;
    this.selectedElementId = null;
    this.playheadTime = 0;
    this.undoStack = [];
    this.redoStack = [];

    const titleEl = document.getElementById('project-title');
    if (titleEl) titleEl.value = this.project.title || 'Laboratorio Interactivo';

    this.renderScenesSidebar();
    this.loadCurrentScene();
    this.renderTimeline();
    this.renderInspector();
  };

  StudioApp.prototype.getProjectData = function () {
    const titleEl = document.getElementById('project-title');
    if (titleEl && titleEl.value) {
      this.project.title = titleEl.value.trim();
    }
    return JSON.parse(JSON.stringify(this.project));
  };

  window.StudioEngine = {
    _appInstance: null,
    _currentOnSave: null,
    _currentOnClose: null,

    open: function (options) {
      options = options || {};
      const initialData = options.initialData;
      this._currentOnSave = options.onSave;
      this._currentOnClose = options.onClose;

      let overlay = document.getElementById('clp-studio-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'clp-studio-overlay';
        overlay.innerHTML = STUDIO_HTML;
        document.body.appendChild(overlay);

        // Instantiate StudioApp once DOM is attached
        this._appInstance = new StudioApp();
        window.app = this._appInstance; // Global reference for inline onclicks

        // Wire apply and close buttons
        const applyBtn = overlay.querySelector('#clp-studio-apply-btn');
        const closeBtn = overlay.querySelector('#clp-studio-close-btn');

        if (applyBtn) {
          applyBtn.addEventListener('click', () => {
            const data = this._appInstance.getProjectData();
            if (typeof this._currentOnSave === 'function') {
              this._currentOnSave(data);
            }
            this.close();
          });
        }

        if (closeBtn) {
          closeBtn.addEventListener('click', () => {
            if (typeof this._currentOnClose === 'function') {
              this._currentOnClose();
            }
            this.close();
          });
        }
      }

      overlay.classList.add('active');

      if (this._appInstance) {
        this._appInstance.loadProject(initialData);
      }
    },

    close: function () {
      const overlay = document.getElementById('clp-studio-overlay');
      if (overlay) {
        overlay.classList.remove('active');
      }
    }
  };
})();
