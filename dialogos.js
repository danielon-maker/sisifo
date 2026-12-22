/* Sísifo — diálogos y calendario propios.
 * Reemplazan confirm()/prompt() y el calendario del sistema (en Android se ven grises, con botones en inglés).
 *
 *   Dlg.confirmar({ titulo, texto, si, no, peligro })          → Promise<boolean>
 *   Dlg.aviso({ titulo, texto, si })                              → explicación con un solo botón
 *   Dlg.escribir({ titulo, texto, palabra, si, peligro })       → Promise<boolean>  (hay que escribir la palabra)
 *   Dlg.pedir({ titulo, texto, etiqueta, placeholder, si })     → Promise<string|null>
 *   Dlg.elegir({ titulo, texto, opciones: [{v, texto, peligro, actual, desactivado, nota}] }) → Promise<v|null>
 *   Dlg.copiar({ titulo, texto })                                → muestra un texto listo para copiar
 *   Dlg.fecha({ valor, min, max, permitido(f)→bool, marca(f)→'ok'|'mal'|'libre'|'', titulo }) → Promise<'AAAA-MM-DD'|null>
 *   Dlg.sinHistorial()                                           → el diálogo abierto no agrega entrada al historial
 *   Dlg.abierto() / Dlg.cerrar()                                 → para el botón Atrás de Android
 */
(function (global) {
  'use strict';

  var capa = null, resolver = null, previo = null;
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parrafos(t) { return t ? String(t).split(/\n{2,}/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('') : ''; }

  function abrir(html, alAbrir) {
    if (resolver) terminar(null);
    previo = document.activeElement;
    capa = document.createElement('div');
    capa.className = 'dlg-capa';
    capa.innerHTML = '<div class="dlg" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div>';
    document.body.appendChild(capa);
    requestAnimationFrame(function () { capa.classList.add('abierto'); });
    capa.addEventListener('click', function (e) { if (e.target === capa) terminar(null); });
    capa.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); terminar(null); }
      if (e.key === 'Tab') atraparFoco(e);
    });
    return new Promise(function (ok) {
      resolver = ok;
      document.dispatchEvent(new Event('dlg-cambio'));
      if (alAbrir) alAbrir(capa.querySelector('.dlg'));
      var f = capa.querySelector('[data-foco]') || capa.querySelector('.dlg');
      setTimeout(function () { try { f.focus(); } catch (x) { /* nada */ } }, 30);
    });
  }

  function atraparFoco(e) {
    var els = Array.prototype.slice.call(capa.querySelectorAll('button:not([disabled]), input, textarea, select'));
    if (!els.length) return;
    var a = els[0], z = els[els.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }

  function terminar(valor) {
    var ok = resolver, c = capa;
    resolver = null; capa = null;
    document.dispatchEvent(new Event('dlg-cambio'));
    if (c) {
      c.classList.remove('abierto');
      setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 180);
    }
    if (previo && previo.focus && document.contains(previo)) { try { previo.focus({ preventScroll: true }); } catch (x) { /* nada */ } }
    if (ok) ok(valor);
    if (valor === null || valor === false) document.dispatchEvent(new Event('dlg-cancelado'));
  }

  function cabeza(o) {
    return (o.titulo ? '<h3 class="dlg-titulo">' + esc(o.titulo) + '</h3>' : '') + '<div class="dlg-texto">' + parrafos(o.texto) + '</div>';
  }
  function botones(no, si, peligro, extra) {
    return '<div class="dlg-botones">' + (no ? '<button type="button" class="btn" data-r="no">' + esc(no) + '</button>' : '') +
      '<button type="button" class="btn ' + (peligro ? 'rojo' : 'primary') + '" data-r="si" data-foco' + (extra || '') + '>' + esc(si) + '</button></div>';
  }
  function alClic(dlg, fn) { dlg.addEventListener('click', function (e) { var b = e.target.closest('[data-r]'); if (b && !b.disabled) fn(b.dataset.r, b); }); }

  function confirmar(o) {
    o = typeof o === 'string' ? { texto: o } : o;
    var p = abrir(cabeza(o) + botones(o.no || 'Cancelar', o.si || 'Aceptar', o.peligro), function (dlg) {
      alClic(dlg, function (r) { terminar(r === 'si'); });
    });
    if (o.sinHistorial) capa.dataset.sinHistorial = '1';
    return p.then(function (v) { return v === true; });
  }

  function escribir(o) {
    var palabra = o.palabra || 'ELIMINAR';
    var html = cabeza(o) + '<label class="field dlg-campo"><span>Escribe <b>' + esc(palabra) + '</b> para confirmar</span>' +
      '<input type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" data-foco></label>' +
      botones('Cancelar', o.si || 'Eliminar', true, ' disabled');
    return abrir(html, function (dlg) {
      var inp = dlg.querySelector('input'), b = dlg.querySelector('[data-r="si"]');
      // el foco va al campo, no al botón
      b.removeAttribute('data-foco');
      var vale = function () { return inp.value.trim().toUpperCase() === palabra.toUpperCase(); };
      inp.addEventListener('input', function () { b.disabled = !vale(); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && vale()) { e.preventDefault(); terminar(true); } });
      alClic(dlg, function (r) { terminar(r === 'si' && vale()); });
    }).then(function (v) { return v === true; });
  }

  function pedir(o) {
    var html = cabeza(o) + '<label class="field dlg-campo"><span>' + esc(o.etiqueta || '') + '</span>' +
      '<input type="text" autocomplete="off" placeholder="' + esc(o.placeholder || '') + '" value="' + esc(o.valor || '') + '" data-foco></label>' +
      botones('Cancelar', o.si || 'Guardar', false);
    return abrir(html, function (dlg) {
      var inp = dlg.querySelector('input');
      dlg.querySelector('[data-r="si"]').removeAttribute('data-foco');
      var listo = function () { var v = inp.value.trim(); if (v) terminar(v); else inp.focus(); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); listo(); } });
      alClic(dlg, function (r) { if (r === 'si') listo(); else terminar(null); });
    }).then(function (v) { return typeof v === 'string' ? v : null; });
  }

  function elegir(o) {
    // op.actual → opción en uso (resaltada, aria-current y con el foco inicial); op.desactivado → no se puede elegir; op.nota → texto chico a la derecha
    var conMarcas = o.opciones.some(function (op) { return op.actual || op.desactivado; });
    var foco = -1;
    o.opciones.forEach(function (op, i) { if (foco < 0 && op.actual && !op.desactivado) foco = i; });
    if (foco < 0) o.opciones.forEach(function (op, i) { if (foco < 0 && !op.desactivado) foco = i; });
    var html = cabeza(o) + '<div class="dlg-opciones">' + o.opciones.map(function (op, i) {
      var clase = op.peligro ? 'rojo' : (conMarcas ? op.actual : i === 0) ? 'primary' : '';
      return '<button type="button" class="btn ' + clase + (op.nota ? ' con-nota' : '') + '" data-r="op" data-i="' + i + '"' + (i === foco ? ' data-foco' : '') +
        (op.desactivado ? ' disabled' : '') + (op.actual ? ' aria-current="true"' : '') + '>' + esc(op.texto) + (op.nota ? '<small class="dlg-nota">' + esc(op.nota) + '</small>' : '') + '</button>';
    }).join('') + '<button type="button" class="btn sutil" data-r="no">Cancelar</button></div>';
    return abrir(html, function (dlg) {
      alClic(dlg, function (r, b) { terminar(r === 'op' ? o.opciones[Number(b.dataset.i)].v : null); });
    }).then(function (v) { return v == null ? null : v; });
  }

  /** Lista de solo lectura: filas {num, nombre, valor, nota}. Solo se puede cerrar. */
  function lista(o) {
    var filas = (o.filas || []).map(function (f) {
      return '<li class="dlg-fila"><span class="dlg-num">' + esc(f.num) + '</span><span class="dlg-nom">' + esc(f.nombre) + '</span>' +
        '<span class="dlg-val">' + esc(f.valor) + (f.nota ? '<small>' + esc(f.nota) + '</small>' : '') + '</span></li>';
    }).join('');
    var html = cabeza(o) + '<ul class="dlg-lista">' + filas + '</ul>' + botones(null, o.cerrar || 'Cerrar', false);
    return abrir(html, function (dlg) { alClic(dlg, function () { terminar(true); }); });
  }

  function aviso(o) {
    return abrir(cabeza(o) + botones(null, o.si || 'Entendido', false), function (dlg) {
      alClic(dlg, function () { terminar(true); });
    });
  }
  function copiar(o) {
    var html = cabeza(o) + '<textarea class="dlg-copiar" readonly rows="6">' + esc(o.contenido) + '</textarea>' + botones(null, 'Listo', false);
    return abrir(html, function (dlg) {
      var ta = dlg.querySelector('textarea');
      setTimeout(function () { ta.focus(); ta.select(); }, 60);
      alClic(dlg, function () { terminar(true); });
    });
  }

  // ---------- Calendario ----------
  function iso(a, m, d) { return a + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
  function hoyIso() { var t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); }
  function largo(f) {
    var d = new Date(f + 'T12:00:00');
    return ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
  }

  function fecha(o) {
    o = o || {};
    var sel = o.valor || null, hoy = hoyIso();
    var base = new Date((sel || (o.max && hoy > o.max ? o.max : o.min && hoy < o.min ? o.min : hoy)) + 'T12:00:00');
    var vista = { a: base.getFullYear(), m: base.getMonth() };
    var puede = function (f) {
      if (o.min && f < o.min) return false;
      if (o.max && f > o.max) return false;
      return o.permitido ? !!o.permitido(f) : true;
    };
    var pintar = function (dlg) {
      var primero = new Date(vista.a, vista.m, 1).getDay(), dias = new Date(vista.a, vista.m + 1, 0).getDate();
      var celdas = '';
      for (var i = 0; i < primero; i++) celdas += '<span></span>';
      for (var d = 1; d <= dias; d++) {
        var f = iso(vista.a, vista.m, d), ok = puede(f), punto = o.marca ? o.marca(f) : '';
        celdas += '<button type="button" class="dia' + (f === sel ? ' sel' : '') + (f === hoy ? ' hoy' : '') + (punto ? ' marca ' + punto : '') + '"' +
          (ok ? ' data-f="' + f + '"' : ' disabled') + ' aria-label="' + largo(f) + '"' + (f === sel ? ' aria-pressed="true"' : '') + '>' + d + '</button>';
      }
      var antes = iso(vista.a, vista.m, 1), despues = iso(vista.a, vista.m, dias);
      dlg.querySelector('.cal-mes').textContent = MESES[vista.m].charAt(0).toUpperCase() + MESES[vista.m].slice(1) + ' ' + vista.a;
      dlg.querySelector('[data-r="prev"]').disabled = !!(o.min && antes <= o.min);
      dlg.querySelector('[data-r="next"]').disabled = !!(o.max && despues >= o.max);
      dlg.querySelector('.cal-dias').innerHTML = celdas;
      dlg.querySelector('.cal-sel').textContent = sel ? largo(sel) : 'Elige un día';
      dlg.querySelector('[data-r="si"]').disabled = !sel;
      dlg.querySelector('[data-r="hoy"]').disabled = !puede(hoy) || sel === hoy;
    };
    var html = '<div class="cal-cab"><span class="cal-sel"></span>' + (o.titulo ? '<small>' + esc(o.titulo) + '</small>' : '') + '</div>' +
      '<div class="cal-nav"><button type="button" class="icon-btn" data-r="prev" aria-label="Mes anterior">‹</button><b class="cal-mes"></b>' +
      '<button type="button" class="icon-btn" data-r="next" aria-label="Mes siguiente">›</button></div>' +
      '<div class="cal-sem">' + DIAS.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="cal-dias"></div>' +
      (o.leyenda ? '<p class="cal-leyenda">' + o.leyenda + '</p>' : '') +
      '<div class="dlg-botones"><button type="button" class="btn sutil" data-r="hoy">Hoy</button>' + (o.borrable ? '<button type="button" class="btn sutil" data-r="borrar">Borrar</button>' : '') + '<span class="grow"></span>' +
      '<button type="button" class="btn" data-r="no">Cancelar</button><button type="button" class="btn primary" data-r="si" data-foco>Listo</button></div>';
    return abrir(html, function (dlg) {
      dlg.classList.add('dlg-cal');
      pintar(dlg);
      dlg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.f) { sel = b.dataset.f; pintar(dlg); return; }
        var r = b.dataset.r;
        if (r === 'prev' || r === 'next') { vista.m += r === 'prev' ? -1 : 1; if (vista.m < 0) { vista.m = 11; vista.a--; } if (vista.m > 11) { vista.m = 0; vista.a++; } pintar(dlg); }
        else if (r === 'hoy') { sel = hoy; vista = { a: Number(hoy.slice(0, 4)), m: Number(hoy.slice(5, 7)) - 1 }; pintar(dlg); }
        else if (r === 'borrar') terminar('');
        else if (r === 'si') terminar(sel);
        else if (r === 'no') terminar(null);
      });
      // deslizar a los lados cambia de mes
      var x0 = null;
      dlg.querySelector('.cal-dias').addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      dlg.querySelector('.cal-dias').addEventListener('touchend', function (e) {
        if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) { var b = dlg.querySelector('[data-r="' + (dx > 0 ? 'prev' : 'next') + '"]'); if (!b.disabled) b.click(); }
      });
    }).then(function (v) { return typeof v === 'string' ? v : null; });
  }
  // fecha() devuelve '' si se tocó Borrar, null si se canceló

  global.Dlg = {
    aviso: aviso, confirmar: confirmar, escribir: escribir, pedir: pedir, elegir: elegir, lista: lista, copiar: copiar, fecha: fecha,
    abierto: function () { return !!resolver; }, sinHistorial: function () { return !!(capa && capa.dataset.sinHistorial); }, cerrar: function () { terminar(null); }
  };
})(typeof window !== 'undefined' ? window : this);
