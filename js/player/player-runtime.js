/* ========================================================
   PLAYER RUNTIME - CyberLab Inmersive Fullscreen Player
   ======================================================== */

(function () {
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
          'spring': function (p) { var c = 2.2; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); },
          'quad-in': function (p) { return p * p; },
          'quad-out': function (p) { return p * (2 - p); },
          'quad-in-out': function (p) { return p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p; },
          'expo-out': function (p) { return p === 1 ? 1 : 1 - Math.pow(2, -10 * p); },
          'expo-in-out': function (p) { if(p===0) return 0; if(p===1) return 1; return p < 0.5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2; },
          'back-out': function (p) { var s = 1.70158; return (p = p - 1) * p * ((s + 1) * p + s) + 1; },
          'back-in-out': function (p) { var s = 1.70158 * 1.525; return (p *= 2) < 1 ? 0.5 * (p * p * ((s + 1) * p - s)) : 0.5 * ((p -= 2) * p * ((s + 1) * p + s) + 2); },
          'bounce-out': function (p) {
            var n1 = 7.5625, d1 = 2.75;
            if (p < 1 / d1) return n1 * p * p;
            else if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
            else if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
            else return n1 * (p -= 2.625 / d1) * p + 0.984375;
          },
          'bounce-in-out': function (p) {
            var bo = function(x) {
              var n1 = 7.5625, d1 = 2.75;
              if (x < 1 / d1) return n1 * x * x;
              else if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
              else if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
              else return n1 * (x -= 2.625 / d1) * x + 0.984375;
            };
            return p < 0.5 ? (1 - bo(1 - 2 * p)) / 2 : (1 + bo(2 * p - 1)) / 2;
          },
          'elastic-out': function (p) {
            if (p === 0) return 0; if (p === 1) return 1;
            return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
          },
          'cubic-in': function (p) { return p * p * p; },
          'cubic-out': function (p) { return 1 - Math.pow(1 - p, 3); },
          'cubic-in-out': function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; },
          'quart-out': function (p) { return 1 - Math.pow(1 - p, 4); },
          'quart-in-out': function (p) { return p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2; },
          'circ-out': function (p) { return Math.sqrt(1 - Math.pow(p - 1, 2)); },
          'circ-in-out': function (p) { return p < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * p, 2))) / 2 : (Math.sqrt(1 - Math.pow(-2 * p + 2, 2)) + 1) / 2; },
          'step': function (p) { return p >= 1 ? 1 : 0; }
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

        function clpLoopTime(item, t, fallbackDur) {
          if (!item || !item.motion || !item.motion.loop) return t;
          var kfs = item.motion.keyframes;
          if (kfs && kfs.length > 1) {
            var kfsSorted = kfs.slice().sort(function (a, b) { return a.t - b.t; });
            var first = kfsSorted[0], last = kfsSorted[kfsSorted.length - 1];
            var span = last.t - first.t;
            if (span > 0.001) {
              return first.t + ((t - first.t) % span + span) % span;
            }
          }
          return fallbackDur > 0 ? (t % fallbackDur) : t;
        }

        function clpCameraAt(scene, t) {
          if (!scene || !scene.camera || !scene.camera.keyframes || !scene.camera.keyframes.length) {
            return { x: 0, y: 0, zoom: 1 };
          }
          var kfs = scene.camera.keyframes.slice().sort(function(a, b) { return a.t - b.t; });
          var first = kfs[0], last = kfs[kfs.length - 1];
          var pick = function(k) {
            return { x: k.x || 0, y: k.y || 0, zoom: k.zoom == null ? 1 : k.zoom };
          };
          if (t <= first.t) return pick(first);
          if (t >= last.t) return pick(last);
          var i = 0;
          while (i < kfs.length - 2 && kfs[i + 1].t <= t) i++;
          var a = kfs[i], b = kfs[i + 1];
          var span = Math.max(1e-6, b.t - a.t);
          var fn = CLP_EASE[a.ease || 'ease-in-out'] || CLP_EASE['ease-in-out'];
          var p = fn(Math.min(1, Math.max(0, (t - a.t) / span)));
          return {
            x: clpLerp(a.x || 0, b.x || 0, p),
            y: clpLerp(a.y || 0, b.y || 0, p),
            zoom: clpLerp(a.zoom == null ? 1 : a.zoom, b.zoom == null ? 1 : b.zoom, p)
          };
        }

        // Estado interpolado en tiempo t. Ahora interpola TODO: x,y,w,h,scale,rot,opacity,radius,colores
        function clpStateAt(item, t, fxPhase) {
          if (item && item.motion && item.motion.loop) {
            t = clpLoopTime(item, t, 0);
          }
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
                w: k.w != null ? k.w : (k.width != null ? k.width : null),
                h: k.h != null ? k.h : (k.height != null ? k.height : null),
                radius: k.radius != null ? k.radius : null,
                bgColor: k.bgColor || null,
                color: k.color || null,
                borderColor: k.borderColor || null,
                fontSize: k.fontSize != null ? k.fontSize : (k.fontSize==null && item.fontSize!=null ? item.fontSize : null),
                text: k.text != null ? k.text : null,
                title: k.title != null ? k.title : null,
                expected: k.expected != null ? k.expected : null,
                output: k.output != null ? k.output : null,
                name: k.name != null ? k.name : null,
                ip: k.ip != null ? k.ip : null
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
              var hA = a.h != null ? a.h : (a.height != null ? a.height : null);
              var hB = b.h != null ? b.h : (b.height != null ? b.height : null);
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
              // texto: step (sin interpolación)
              function sVal(aprop, bprop){ return aprop != null ? aprop : bprop; }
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
                text: sVal(a.text, b.text),
                title: sVal(a.title, b.title),
                expected: sVal(a.expected, b.expected),
                output: sVal(a.output, b.output),
                name: sVal(a.name, b.name),
                ip: sVal(a.ip, b.ip)
              };
            }
          }
          if (base) {
            if (base.width == null && base.w != null) base.width = base.w;
            if (base.height == null && base.h != null) base.height = base.h;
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
          if (st.text != null && (!inner.childElementCount || el.dataset.kind === 'button' || el.dataset.type === 'button')) {
            if (inner.textContent !== st.text) inner.textContent = st.text;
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

        const CLP_TERMINAL_OUTPUT_MS = 900;

        function clpOutputSteps(steps) {
          let at = 0;
          return (Array.isArray(steps) ? steps : []).flatMap(step => {
            const delay = Number(step?.delay);
            at += Number.isFinite(delay) ? Math.max(0, delay) : 0;
            return typeof step?.text === 'string' && step.text ? [{ at, text: step.text }] : [];
          });
        }

        function clpAppendOutput(output, text) {
          return output && !output.endsWith('\n') ? output + '\n' + text : output + text;
        }

        function clpTerminalPlan(item, scene) {
          const terminals = clpZItems(scene).filter(candidate => candidate.type === 'terminal');
          const first = terminals.find(candidate => candidate.terminalMode !== 'scripted');
          const matches = id => id ? id === item.id : first?.id === item.id;
          const trigger = scene.trigger?.type === 'terminal' && matches(scene.trigger.targetItemId) ? scene.trigger : null;
          const routes = (scene.branches || []).filter(branch => matches(branch.sourceItemId));
          const success = routes.find(branch => branch.type === 'terminal_success');
          const failure = routes.find(branch => branch.type === 'terminal_fail');
          const interactive = item.terminalMode === 'interactive' || (!item.terminalMode && Boolean(trigger || success || failure));
          const frames = clpSortedKfs(item) || [];
          const base = {
            title: item.title || 'bash',
            prompt: item.prompt ?? 'root@pc:~#',
            expected: item.expected || '',
            output: item.output ?? '',
            outputSteps: item.outputSteps,
            failureOutput: item.failureOutput ?? 'Comando incorrecto.'
          };
          const fields = { ...base };
          const cues = [];
          let end = 0;

          function addCue(time, command, output, duration, steps) {
            if (!command || !Number.isFinite(+time)) return;
            const start = Math.max(0, Number(time), end);
            const typing = duration == null || duration === '' || !Number.isFinite(+duration) ? 1 : Math.max(0, +duration);
            const submitted = start + typing;
            const outputSteps = clpOutputSteps(steps);
            end = submitted + (outputSteps.at(-1)?.at ?? 0);
            const entry = { prompt: fields.prompt, command: String(command), output: String(output ?? '') };
            cues.push({ start, submitted, end, entry, outputSteps, characters: Array.from(entry.command) });
          }

          const legacyDemo = !item.terminalMode && !interactive;
          let hasExplicitCue = false;
          let previousLegacyCommand, previousLegacyOutput;
          for (const frame of frames) {
            for (const key of Object.keys(base)) {
              if (frame[key] != null) fields[key] = frame[key];
            }
            if (frame.terminalCommand != null) {
              hasExplicitCue = true;
              addCue(frame.t, frame.terminalCommand, frame.terminalOutput, frame.terminalTyping, frame.terminalOutputSteps);
            }
            if (legacyDemo && (frame.expected != null || frame.output != null)) {
              if (frame.terminalCommand == null && (fields.expected !== previousLegacyCommand || fields.output !== previousLegacyOutput)) {
                addCue(frame.t, fields.expected, fields.output);
              }
              previousLegacyCommand = fields.expected;
              previousLegacyOutput = fields.output;
            }
          }
          if (legacyDemo && !hasExplicitCue && !cues.length) addCue(item.anim?.delay || 0, base.expected, base.output);

          return {
            base, frames, cues, end, interactive, triggerExpected: trigger?.expectedCommand?.trim(),
            successTarget: success?.targetSceneId,
            failureTarget: failure?.targetSceneId,
            advances: Boolean(trigger || (!item.terminalMode && failure))
          };
        }

        function clpTerminalAt(plan, time) {
          const fields = { ...plan.base };
          for (const frame of plan.frames) {
            if (frame.t > time) break;
            for (const key of Object.keys(fields)) {
              if (frame[key] != null) fields[key] = frame[key];
            }
          }
          const history = [];
          let typing = null;
          let running = false;
          for (const cue of plan.cues) {
            if (time >= cue.submitted) {
              let output = cue.entry.output;
              for (const step of cue.outputSteps) {
                if (time < cue.submitted + step.at) break;
                output = clpAppendOutput(output, step.text);
              }
              history.push(cue.outputSteps.length ? { ...cue.entry, output } : cue.entry);
              if (time < cue.end) { running = true; break; }
            } else {
              if (time >= cue.start) {
                const progress = (time - cue.start) / (cue.submitted - cue.start);
                const typedCount = Math.floor(progress * cue.characters.length);
                typing = { prompt: cue.entry.prompt, command: cue.characters.slice(0, typedCount).join('') };
              }
              break;
            }
          }
          return {
            ...fields, history, typing, running, interactive: plan.interactive,
            expected: plan.triggerExpected || String(fields.expected).trim(),
            ready: plan.interactive && time >= plan.end,
            successTarget: plan.successTarget,
            failureTarget: plan.failureTarget,
            advances: plan.advances
          };
        }

        function clpTerminalStateAt(item, scene = {}, time = 0) {
          return clpTerminalAt(clpTerminalPlan(item, scene), time);
        }

        function clpTerminalSceneEnd(scene) {
          let end = 0;
          for (const item of scene.items || []) {
            if (item.type !== 'terminal' || !item.motion?.keyframes?.some(frame => frame.terminalOutputSteps?.length)) continue;
            const plan = clpTerminalPlan(item, scene);
            if (plan.cues.some(cue => cue.outputSteps.length)) end = Math.max(end, plan.end + CLP_TERMINAL_OUTPUT_MS / 1000);
          }
          return end;
        }

        function clpTerminalEntryMarkup(entry, error = false) {
          return '<div class="clp-term-entry">' +
            '<div class="clp-term-cmd">' + clpEsc(entry.prompt) + ' ' + clpEsc(entry.command) + '</div>' +
            (entry.output ? '<pre class="clp-term-out' + (error ? ' clp-term-err' : '') + '">' + clpEsc(entry.output) + '</pre>' : '') +
            '</div>';
        }

        function clpTerminalMarkup(state) {
          return '<div class="clp-term">' +
            '<div class="clp-term-bar">' +
              '<span class="clp-term-dot" aria-hidden="true"></span>'.repeat(3) +
              '<span class="clp-term-title">' + clpEsc(state.title) + '</span>' +
            '</div>' +
            '<div class="clp-term-body">' +
              '<div class="clp-term-content">' +
                '<div class="clp-term-history">' + state.history.map(entry => clpTerminalEntryMarkup(entry)).join('') + '</div>' +
                '<div class="clp-term-attempts" role="log"></div>' +
              '</div>' +
            '</div>' +
            '<div class="clp-term-promptline clp-term-typing"' + (state.ready || state.running ? ' hidden' : '') + '>' +
              '<span class="clp-term-prompt">' + clpEsc(state.typing?.prompt ?? state.prompt) + '</span>' +
              '<span class="clp-term-typed">' + clpEsc(state.typing?.command) + '</span>' +
              '<span class="clp-term-cursor" aria-hidden="true"></span>' +
            '</div>' +
            '<form class="clp-term-promptline clp-term-form"' + (state.ready ? '' : ' hidden') + '>' +
              '<span class="clp-term-prompt" aria-hidden="true">' + clpEsc(state.prompt) + '</span>' +
              '<input type="text" class="clp-term-input" aria-label="Comando de terminal" autocomplete="off" autocapitalize="none" spellcheck="false">' +
              '<button type="submit" class="clp-term-submit" aria-label="Ejecutar comando" title="Ejecutar comando">↵</button>' +
            '</form>' +
            '</div>';
        }

        const clpTerminalHistory = new WeakMap();

        function clpApplyTerminalState(host, state) {
          const terminal = host.matches('.clp-term') ? host : host.querySelector('.clp-term');
          if (!terminal) return;

          const setText = (selector, value) => {
            const el = terminal.querySelector(selector);
            if (el.textContent !== value) el.textContent = value;
          };
          setText('.clp-term-title', state.title);
          setText('.clp-term-typing .clp-term-prompt', state.typing?.prompt ?? state.prompt);
          setText('.clp-term-typed', state.typing?.command ?? '');
          setText('.clp-term-form .clp-term-prompt', state.prompt);
          terminal.querySelector('.clp-term-typing').hidden = state.ready || state.running;
          terminal.querySelector('.clp-term-form').hidden = !state.ready;

          const previous = clpTerminalHistory.get(terminal);
          const history = state.history;
          if (previous && history.length === previous.length && history.every((entry, index) => {
            const old = previous[index];
            return entry === old || (entry.prompt === old.prompt && entry.command === old.command && entry.output === old.output);
          })) return;
          const log = terminal.querySelector('.clp-term-history');
          log.innerHTML = history.map(entry => clpTerminalEntryMarkup(entry)).join('');
          clpTerminalHistory.set(terminal, history);
          const body = terminal.querySelector('.clp-term-body');
          body.scrollTop = body.scrollHeight;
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
            const durations = this.project.scenes.map(scene => Math.max(parseFloat(scene.duration) || 5, clpTerminalSceneEnd(scene)));
            const total = durations.reduce((sum, duration) => sum + duration, 0);
            // crear spacer para scroll scrollytelling
            let spacer=document.getElementById('clp-scroll-spacer');
            if(!spacer){
              spacer=document.createElement('div');
              spacer.id='clp-scroll-spacer';
              document.body.appendChild(spacer);
              spacer.style.height=(total*520)+'px';
              document.body.style.height='auto';
              document.documentElement.style.height='auto';
              this.root.style.position='sticky';
              this.root.style.top='0';
              this.root.style.height='100vh';
              this.root.style.zIndex='1';
            }
            this._onScroll = () => {
              const maxScroll=Math.max(1, document.body.scrollHeight - window.innerHeight);
              const prog=Math.min(1, Math.max(0, window.scrollY / maxScroll));
              const globalT=prog*total;
              let acc=0, idx=0;
              for(let i=0;i<this.project.scenes.length;i++){
                const d=durations[i];
                if(globalT < acc+d){ idx=i; break; }
                acc+=d;
                if(i===this.project.scenes.length-1) idx=i;
              }
              const prevAcc=durations.slice(0,idx).reduce((sum,duration)=>sum+duration,0);
              const localT=globalT - prevAcc;
              if(idx!==this.idx){
                this.showScene(idx, true);
              }
              // actualizar estado interpolado de la escena actual según scroll
              const scene=this.project.scenes[idx];
              const dur=Math.max(0.1, durations[idx]);
              const els={};
              clpZItems(scene).forEach(it=>{ els[it.id]=this.stage.querySelector('[data-id="'+it.id+'"]'); });
              clpZItems(scene).forEach(it=>{
                const el=els[it.id]; if(!el) return;
                const lt=(it.motion && it.motion.loop)? (localT % dur) : localT;
                const st=clpStateAt(it, lt, localT);
                if(st) clpApplyState(el, st);
              });
              this.updateTerminals(localT);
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
            const dur = Math.max(0.1, parseFloat(scene.duration) || 5, clpTerminalSceneEnd(scene));
            const movItems = clpZItems(scene).filter(it => clpSortedKfs(it) || (it.fx && it.fx.type && it.fx.type !== 'none'));
            const hasCamMotion = scene.camera && scene.camera.keyframes && scene.camera.keyframes.length > 1;
            const hasTerminalCues = this.terminals.some(terminal => terminal.plan.end > 0);
            if (!movItems.length && !hasCamMotion && !hasTerminalCues) return;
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
                const cam = clpCameraAt(scene, t);
                this.stage.style.transformOrigin = '500px 310px';
                this.stage.style.transform = 'scale(' + (cam.zoom || 1) + ') translate(' + (-(cam.x || 0)) + 'px, ' + (-(cam.y || 0)) + 'px)';
                movItems.forEach(it => {
                  const el = els[it.id]; if (!el) return;
                  const lt = (it.motion && it.motion.loop) ? (t % dur) : t;
                  const st = clpStateAt(it, lt, t);
                  if (st) clpApplyState(el, st);
                });
                this.updateTerminals(t);
                if (!movItems.length && !hasCamMotion && this.terminals.every(terminal => t >= terminal.plan.end)) {
                  this.stopMotion();
                  return;
                }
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
            const cam0 = clpCameraAt(scene, 0);
            this.stage.style.transformOrigin = '500px 310px';
            this.stage.style.transform = 'scale(' + (cam0.zoom || 1) + ') translate(' + (-(cam0.x || 0)) + 'px, ' + (-(cam0.y || 0)) + 'px)';
            const tr = scene.transition || 'fade';
            this.stage.className = 'clp-stage' + (tr !== 'none' ? ' clp-tr-' + tr : '');
            this._fx = clpStartFX(this.stage, scene.fx);
            this.terminals = [];
            this.terminalNavigationPending = false;
            this.terminalOutputDeadline = 0;
            clpZItems(scene).forEach(item => {
              const terminal = item.type === 'terminal' ? { plan: clpTerminalPlan(item, scene) } : null;
              if (terminal) {
                terminal.state = clpTerminalAt(terminal.plan, 0);
                if (this.project.scrollMode) terminal.state.ready = false;
              }
              const el = this.renderItem(item, terminal?.state);
              this.stage.appendChild(el);
              el.style.zIndex = '2';
              if (terminal) {
                terminal.el = el;
                this.terminals.push(terminal);
                if (terminal.plan.interactive && !this.project.scrollMode) this.wireTerminal(terminal);
              }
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
              return;
            }
            if ((trig.type === 'auto' || trig.type === 'anywhere') && dur > 0) {
              const delay = this.terminals.reduce((ms, { plan }) => {
                return plan.cues.length ? Math.max(ms, plan.end * 1000 + CLP_TERMINAL_OUTPUT_MS) : ms;
              }, dur * 1000);
              const advanceWhenReady = () => {
                const remaining = this.terminalOutputDeadline - performance.now();
                if (remaining > 0) this.after(remaining, advanceWhenReady);
                else if (!this.terminalNavigationPending) this.advance();
              };
              this.after(delay, advanceWhenReady);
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
          }
          updateTerminals(time) {
            for (const terminal of this.terminals) {
              terminal.state = clpTerminalAt(terminal.plan, time);
              if (this.project.scrollMode) terminal.state.ready = false;
              clpApplyTerminalState(terminal.el, terminal.state);
            }
          }
          wireTerminal(terminal) {
            const widget = terminal.el;
            const form = widget.querySelector('.clp-term-form');
            const input = form.querySelector('input');
            const submit = form.querySelector('button');
            const attempts = widget.querySelector('.clp-term-attempts');
            const body = widget.querySelector('.clp-term-body');
            const sound = this.project.sound !== false;
            form.addEventListener('click', event => event.stopPropagation());
            input.addEventListener('input', () => { if (sound) CLP_AUDIO.key(); });
            form.addEventListener('submit', event => {
              event.preventDefault();
              const state = terminal.state;
              const command = input.value.trim();
              if (!command || !state.ready || input.disabled || this.terminalNavigationPending) return;
              const success = !state.expected || command === state.expected;
              const output = success ? state.output : state.failureOutput;
              const steps = success ? clpOutputSteps(state.outputSteps) : [];
              const outputDuration = (steps.at(-1)?.at ?? 0) * 1000;
              const target = success ? state.successTarget : state.failureTarget;
              const advances = success && state.advances;
              if (sound) {
                if (success) CLP_AUDIO.chime();
                else CLP_AUDIO.blip(160, .15, 'sawtooth', .04);
              }
              attempts.insertAdjacentHTML('beforeend', clpTerminalEntryMarkup({ command, output, prompt: state.prompt }, !success));
              if (steps.length) {
                const entry = attempts.lastElementChild;
                let result = entry.querySelector('.clp-term-out');
                for (const step of steps) {
                  const append = () => {
                    if (!result) {
                      result = document.createElement('pre');
                      result.className = 'clp-term-out';
                      entry.append(result);
                    }
                    result.textContent = clpAppendOutput(result.textContent, step.text);
                    body.scrollTop = body.scrollHeight;
                  };
                  if (step.at > 0) this.after(step.at * 1000, append);
                  else append();
                }
                this.terminalOutputDeadline = Math.max(this.terminalOutputDeadline, performance.now() + outputDuration + CLP_TERMINAL_OUTPUT_MS);
              }
              body.scrollTop = body.scrollHeight;
              input.value = '';
              if (success || target) input.disabled = submit.disabled = true;
              if (target || advances) {
                this.terminalNavigationPending = true;
                this.after(outputDuration + (success ? CLP_TERMINAL_OUTPUT_MS : 800), () => target ? this.goToSceneById(target) : this.advance());
              }
            });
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
            const clip = item.interact && item.interact.clip;
            if(!clip || !clip.keyframes) return;
            const kfs = clip.keyframes.slice().sort((a,b)=>a.t-b.t);
            if(!kfs.length) return;
            const dur = Math.max(0.3, clip.duration || 0.7);
            const t0 = performance.now();
            const currentX = item.x != null ? item.x : (parseFloat(el.style.left) || 0);
            const currentY = item.y != null ? item.y : (parseFloat(el.style.top) || 0);
            const origBaseX = (kfs[0].dx != null) ? 0 : (kfs[0].x || 0);
            const origBaseY = (kfs[0].dy != null) ? 0 : (kfs[0].y || 0);

            const runKfs = kfs.map(k => {
              let rx, ry, rctrl = null;
              if (k.dx != null) {
                rx = currentX + k.dx;
                ry = currentY + k.dy;
                if (k.dctrl) rctrl = { x: currentX + k.dctrl.x, y: currentY + k.dctrl.y };
              } else {
                rx = currentX + ((k.x || 0) - origBaseX);
                ry = currentY + ((k.y || 0) - origBaseY);
                if (k.ctrl) rctrl = { x: currentX + (k.ctrl.x - origBaseX), y: currentY + (k.ctrl.y - origBaseY) };
              }
              return { ...k, x: rx, y: ry, ctrl: rctrl };
            });

            const tick = (now) => {
              const t = (now - t0) / 1000;
              if (t >= dur) {
                clpApplyState(el, clpStateAt({ x: currentX, y: currentY, motion: { keyframes: runKfs } }, runKfs[runKfs.length - 1].t, 0));
                return;
              }
              const kt = (t / dur) * (runKfs[runKfs.length - 1].t - runKfs[0].t) + runKfs[0].t;
              const tmp = { x: currentX, y: currentY, motion: { keyframes: runKfs } };
              const st = clpStateAt(tmp, kt, t);
              if (st) clpApplyState(el, st);
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
          renderItem(item, terminalState) {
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
                inner.innerHTML = clpTerminalMarkup(terminalState);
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

  // Wrapper público expuesto en window.PlayerRuntime
  window.PlayerRuntime = {
    _currentInstance: null,
    stateAt: clpStateAt,
    applyState: clpApplyState,
    cameraAt: clpCameraAt,
    startFX: clpStartFX,
    zItems: clpZItems,
    ease: CLP_EASE,
    audio: CLP_AUDIO,
    terminalStateAt: clpTerminalStateAt,
    terminalSceneEnd: clpTerminalSceneEnd,
    terminalMarkup: clpTerminalMarkup,
    applyTerminalState: clpApplyTerminalState,

    mount: function (root, project) {
      const instance = new PlayerRuntime(root, project);
      instance.start();
      return instance;
    },

    launchFullscreen: function (labData) {
      if (!labData) {
        console.warn('PlayerRuntime: labData no proporcionado');
        return null;
      }

      let modal = document.getElementById('clp-fullscreen-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'clp-fullscreen-modal';
        modal.innerHTML = `
          <button class="clp-btn-close-player" id="clp-close-player-btn" title="Salir (Esc)">✕ Salir (Esc)</button>
          <div id="clp-root" class="clp-root" style="width:100%; height:100%; position:relative;"></div>
        `;
        document.body.appendChild(modal);

        modal.querySelector('#clp-close-player-btn').addEventListener('click', () => {
          window.PlayerRuntime.stop();
        });

        window.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && modal.classList.contains('active')) {
            window.PlayerRuntime.stop();
          }
        });
      }

      if (this._currentInstance && typeof this._currentInstance.destroy === 'function') {
        this._currentInstance.destroy();
        this._currentInstance = null;
      }

      const root = modal.querySelector('#clp-root');
      root.innerHTML = '';
      modal.classList.add('active');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('clp-player-open');

      try {
        this._currentInstance = this.mount(root, labData);
      } catch (err) {
        console.error('Error instanciando PlayerRuntime:', err);
      }

      return this._currentInstance;
    },

    stop: function () {
      const modal = document.getElementById('clp-fullscreen-modal');
      if (modal) {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
      }
      document.body.classList.remove('clp-player-open');
      if (this._currentInstance && typeof this._currentInstance.destroy === 'function') {
        this._currentInstance.destroy();
        this._currentInstance = null;
      }
    }
  };
})();
