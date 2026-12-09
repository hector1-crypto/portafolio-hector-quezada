// Simulaciones de la página Servicios. Datos inventados, reglas simples, sin conexión a internet.
(() => {
  'use strict';
  const root = document.querySelector('[data-sims]');
  if (!root) return;
  root.hidden = false;
  document.querySelectorAll('.need-try').forEach(a => { a.hidden = false; });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-MX');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const chip = (text, fn) => { const b = el('button', 'sim-chip', text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  function typeInto(node, text, done) {
    if (reduced) { node.textContent = text; done && done(); return; }
    let i = 0;
    const tick = () => { i += 2; node.textContent = text.slice(0, i); if (i < text.length) setTimeout(tick, 16); else done && done(); };
    tick();
  }

  // 1. Asistente de atención
  {
    const log = root.querySelector('[data-chat-log]');
    const qs = root.querySelector('[data-chat-questions]');
    const metric = root.querySelector('[data-chat-metric]');
    const faq = [
      ['¿Tienen la playera negra en talla M?', 'Sí, quedan 4 en talla M. ¿Te la aparto? Puedes pagar en línea o al recoger.'],
      ['¿Cuánto cuesta el envío?', 'El envío cuesta $99 y es gratis en compras desde $899. Llega en 2 a 4 días hábiles.'],
      ['¿Dónde va mi pedido #1042?', 'Tu pedido #1042 salió ayer y hoy está en reparto. Te aviso por mensaje cuando lo entreguen.'],
      ['¿A qué hora abren el sábado?', 'El sábado abrimos de 10:00 a 18:00. También puedes comprar en línea a cualquier hora.'],
      ['Quiero cambiar una talla', 'Claro. Tienes 30 días para cambios. Te paso con una persona del equipo para coordinarlo; ya le envié tu pedido y la talla que necesitas.']
    ];
    let answered = 0;
    const add = (who, text, cb) => {
      const row = el('p', 'chat-msg ' + who);
      log.appendChild(row);
      if (who === 'bot') typeInto(row, text, cb); else { row.textContent = text; cb && cb(); }
      log.scrollTop = log.scrollHeight;
    };
    add('bot', 'Hola, soy el asistente de la tienda. ¿En qué te ayudo?');
    // aria-disabled en lugar de disabled: el botón conserva el foco del teclado y el lector de pantalla.
    faq.forEach(([q, a], i) => qs.appendChild(chip(q, e => {
      const b = e.currentTarget;
      if (b.getAttribute('aria-disabled') === 'true') return;
      b.setAttribute('aria-disabled', 'true');
      add('user', q, () => setTimeout(() => add('bot', a, () => {
        answered++;
        const human = i === 4 ? ' Una pasó a una persona con todo el contexto.' : '';
        metric.textContent = `${answered} de ${faq.length} preguntas contestadas al instante, sin que nadie de tu equipo escribiera.${human}`;
      }), reduced ? 0 : 350));
    })));
  }

  // 2. Registro de ventas y gastos
  {
    const form = root.querySelector('[data-flujo-form]');
    const input = root.querySelector('[data-flujo-input]');
    const list = root.querySelector('[data-flujo-list]');
    const out = k => root.querySelector(`[data-flujo-${k}]`);
    const insight = out('insight');
    let moves = [];
    const words = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
    const cats = [
      [/luz|agua|gas|internet|tel[eé]fono|renta/, 'Servicios'], [/proveedor|mercanc|insumo|material|tela|harina/, 'Compras'],
      [/sueldo|n[oó]mina|pago a|empleado/, 'Sueldos'], [/publicidad|anuncio|facebook|instagram/, 'Publicidad'],
      [/gasolina|env[ií]o|paqueter/, 'Envíos'], [/vend|cobr|ingres|me pagaron|venta/, 'Ventas']
    ];
    function parse(raw) {
      const t = raw.toLowerCase().normalize('NFC').trim();
      if (!t) return null;
      const income = /vend|cobr|ingres|me pagaron|me deposit|venta/.test(t);
      const expense = /pagu|gast|compr|pago|invert|renta|sueldo/.test(t);
      if (!income && !expense) return { error: 'No entendí si entró o salió dinero. Prueba con «vendí…» o «pagué…».' };
      // Montos en formato es-MX: la coma separa miles (1,500 · 2,350.50); una coma con 1 o 2 dígitos es decimal (12,5).
      const NUM = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?/g;
      const toNum = n => /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(n) ? parseFloat(n.replace(/,/g, '')) : parseFloat(n.replace(',', '.'));
      const nums = (t.match(NUM) || []).map(toNum);
      let qty = 1, price;
      const w = t.match(/\b(un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/);
      if (nums.length >= 2) { qty = nums[0]; price = nums[nums.length - 1]; }
      else if (nums.length === 1) { price = nums[0]; if (w && /\ba\s*\$?\d/.test(t)) qty = words[w[1]]; }
      if (!price) return { error: 'Me falta el monto. Ejemplo: «vendí 2 pasteles a 180».' };
      const total = Math.min(qty * price, 9999999);
      const cat = (cats.find(([re]) => re.test(t)) || [, income ? 'Ventas' : 'Otros gastos'])[1];
      const what = t.replace(/^(hoy |ayer )?(vend[ií]|cobr[eé]|pagu[eé]|gast[eé]|compr[eé]|me pagaron)\s*/, '').replace(/\s+(a|en|de|por)\s*\$?\d.*$/, '').replace(NUM, '').replace(/\s+[.,]?\s*$/, '').replace(/\s{2,}/g, ' ').trim() || cat.toLowerCase();
      return { type: income ? 'in' : 'out', total, cat, what, qty, price };
    }
    function render() {
      const tin = moves.filter(m => m.type === 'in').reduce((a, m) => a + m.total, 0);
      const tout = moves.filter(m => m.type === 'out').reduce((a, m) => a + m.total, 0);
      out('in').textContent = money(tin); out('out').textContent = money(tout); out('bal').textContent = money(tin - tout);
      out('bal').classList.toggle('neg', tin - tout < 0);
      const max = Math.max(tin, tout, 1);
      out('bar-in').style.width = (tin / max * 100) + '%'; out('bar-out').style.width = (tout / max * 100) + '%';
      list.replaceChildren(...moves.slice().reverse().map(m => {
        const li = el('li', m.type);
        li.append(el('span', 'flujo-cat', m.cat), el('span', 'flujo-what', m.qty > 1 ? `${m.qty} × ${m.what}` : m.what), el('strong', null, (m.type === 'in' ? '+' : '−') + money(m.total)));
        return li;
      }));
      if (!moves.length) { insight.textContent = 'Todavía no hay movimientos. Registra uno para ver el resumen.'; return; }
      const byCat = {};
      moves.filter(m => m.type === 'out').forEach(m => { byCat[m.cat] = (byCat[m.cat] || 0) + m.total; });
      const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
      const bal = tin - tout;
      let msg = `Resumen de la IA: entró ${money(tin)} y salió ${money(tout)}; ${bal >= 0 ? 'te quedan ' + money(bal) : 'te faltan ' + money(-bal)}.`;
      if (top) msg += ` Tu mayor gasto es ${top[0].toLowerCase()} (${Math.round(top[1] / Math.max(tout, 1) * 100)}% de lo que sale).`;
      if (tout > tin && tin > 0) msg += ' Atención: hoy salió más de lo que entró.';
      insight.textContent = msg;
    }
    function addText(text) {
      const r = parse(text);
      if (!r) return;
      if (r.error) { insight.textContent = r.error; return; }
      moves.push(r); render();
    }
    form.addEventListener('submit', e => { e.preventDefault(); addText(input.value); input.value = ''; });
    const ex = root.querySelector('[data-flujo-examples]');
    ['Vendí 3 playeras a 250', 'Pagué la luz 900', 'Cobré un pedido de 1200', 'Compré tela al proveedor 1500', 'Pagué publicidad en Instagram 400']
      .forEach(t => ex.appendChild(chip(t, () => addText(t))));
    root.querySelector('[data-flujo-reset]').addEventListener('click', () => { moves = []; render(); });
    render();
  }

  // 3. Reservas sin choques
  {
    const daysBox = root.querySelector('[data-agenda-days]');
    const slotsBox = root.querySelector('[data-agenda-slots]');
    const status = root.querySelector('[data-agenda-status]');
    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
    const hours = ['9:00', '10:00', '11:00', '12:00', '13:00', '16:00', '17:00', '18:00'];
    const taken = {};
    days.forEach((d, i) => { taken[d] = new Set(hours.filter((_, j) => (i * 3 + j * 5) % 7 < 2)); });
    let day = days[0];
    const mine = new Set();
    // Al redibujar se reemplazan los botones: el foco vuelve al botón del mismo día u hora.
    function refocus(box, label) {
      const b = [...box.querySelectorAll('button')].find(x => x.textContent === label);
      if (b && (document.activeElement === document.body || !document.activeElement || !box.contains(document.activeElement))) b.focus({ preventScroll: true });
    }
    function renderDays() {
      daysBox.replaceChildren(...days.map(d => {
        const b = chip(d, () => { day = d; renderDays(); renderSlots(); refocus(daysBox, d); });
        b.setAttribute('aria-pressed', String(d === day));
        return b;
      }));
    }
    function renderSlots() {
      slotsBox.replaceChildren(...hours.map(h => {
        const key = day + ' ' + h, busy = taken[day].has(h), own = mine.has(key);
        const b = el('button', 'agenda-slot' + (busy ? ' busy' : '') + (own ? ' own' : ''), h);
        b.type = 'button';
        b.setAttribute('aria-label', `${day} ${h}: ${own ? 'tu cita' : busy ? 'ocupado' : 'libre'}`);
        b.addEventListener('click', () => {
          if (own) { mine.delete(key); taken[day].delete(h); status.textContent = `Cancelaste tu cita del ${day.toLowerCase()} a las ${h}. El horario quedó libre para alguien más.`; }
          else if (busy) status.textContent = `El ${day.toLowerCase()} a las ${h} ya está ocupado. La app no permite citas encimadas; elige otro horario.`;
          else { mine.add(key); taken[day].add(h); status.textContent = `Listo: cita apartada el ${day.toLowerCase()} a las ${h}. Se enviaría una confirmación y un recordatorio un día antes.`; }
          renderSlots();
          refocus(slotsBox, h);
        });
        return b;
      }));
    }
    renderDays(); renderSlots();
    status.textContent = 'Los horarios grises ya están ocupados.';
  }
})();
