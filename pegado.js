/* Carga masiva: interpreta lo que se pega desde Excel, una libreta escaneada, WhatsApp, etc.
 * Formatos aceptados, un alumno por renglón:
 *   18                     → por orden de lista (renglón 1 = alumno #1). Un renglón vacío = sin dato.
 *   5  18                  → número de lista y valor
 *   ACOSTA ANGEL   18      → nombre (o parte del nombre) y valor; el valor es el último número del renglón
 *   Faltó / F / -          → sin dato (en exámenes cuenta como que faltó)
 */
(function (root) {
  function norm(s) {
    // La Ñ se protege antes de quitar acentos: PEÑA no es PENA
    return String(s || '').normalize('NFC').toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ')
      .replace(/[^A-Z0-9Ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var VACIO = /^(F|FALTO|FALTA|NP|SC|-|—|X)$/;

  function numero(t) {
    var v = Number(String(t).replace(',', '.'));
    return isNaN(v) ? null : v;
  }

  function buscarAlumno(alumnos, texto) {
    var q = norm(texto);
    if (!q) return { error: 'sin nombre' };
    var exactos = alumnos.filter(function (a) { return norm(a.nombre) === q; });
    if (exactos.length === 1) return { alumno: exactos[0] };
    var palabras = q.split(' ');
    var cands = alumnos.filter(function (a) {
      var n = ' ' + norm(a.nombre) + ' ';
      return palabras.every(function (p) { return n.indexOf(' ' + p + ' ') >= 0 || n.indexOf(' ' + p) >= 0; });
    });
    if (cands.length === 1) return { alumno: cands[0] };
    return { error: cands.length ? 'coincide con ' + cands.length + ' alumnos' : 'no se encontró' };
  }

  /**
   * Modo estricto (Trabajos de la libreta): una sola columna, un renglón por alumno, en el orden dado (el de la pantalla).
   * Renglón vacío (o «-») = alumno sin dato; 0 es 0. Si la cantidad de renglones no coincide, o algún valor no es un número válido,
   * no se llena nada (res.bloqueado) y se explica qué revisar: así ningún valor se corre a otro alumno ni se vuelve vacío en silencio.
   * Los renglones vacíos de sobra al final se ignoran; no hay dato que perder.
   */
  function columnaEstricta(texto, alumnos, opts) {
    var max = opts.max == null ? Infinity : Number(opts.max);
    var lineas = String(texto || '').replace(/\r/g, '').split('\n');
    while (lineas.length > alumnos.length && !lineas[lineas.length - 1].trim()) lineas.pop();
    var res = { valores: {}, asignados: 0, problemas: [], modo: 'orden', bloqueado: false, previa: [] };
    var extra = lineas.length - alumnos.length;
    if (lineas.length < alumnos.length) res.problemas.push('Pegaste ' + lineas.length + ' renglones y hay ' + alumnos.length + ' alumnos (faltan ' + (alumnos.length - lineas.length) + '). Agrega los renglones que faltan, vacíos si no hay dato.');
    else if (extra > 0) res.problemas.push('Pegaste ' + lineas.length + ' renglones y hay ' + alumnos.length + ' alumnos (sobran ' + extra + '). Quita los renglones de más.');
    lineas.forEach(function (linea, i) {
      var txt = linea.trim();
      if (!txt || txt === '-') return; // «-» cuenta como vacío
      var v = /^[0-9]+([.,][0-9]+)?$/.test(txt) ? numero(txt) : null;
      if (v == null) res.problemas.push('Renglón ' + (i + 1) + ': "' + txt + '" no es un número. Déjalo vacío si no hay dato.');
      else if (v > max) res.problemas.push('Renglón ' + (i + 1) + ': ' + v + ' es más que el total (' + max + ').');
    });
    if (res.problemas.length) {
      res.bloqueado = true;
      res.problemas.push('No se llenó nada para no mover valores a otro alumno. Corrige el texto y vuelve a revisar.');
      return res;
    }
    alumnos.forEach(function (a, i) { var t = lineas[i].trim(); if (t === '-') t = ''; res.valores[a.id] = t ? numero(t) : ''; res.asignados++; res.previa.push({ renglon: i + 1, id: a.id, num: a.num, valor: res.valores[a.id] }); });
    return res;
  }

  /**
   * @param texto lo pegado
   * @param alumnos activos [{id, num, nombre}] en el orden en que se ven en pantalla (renglón 1 = el primero del arreglo)
   * @param opts { max, decimales }
   * @returns { valores: {alumnoId: number|''}, asignados, problemas: [string], modo }
   */
  function interpretar(texto, alumnos, opts) {
    opts = opts || {};
    if (opts.estricto) return columnaEstricta(texto, alumnos, opts);
    var max = opts.max == null ? Infinity : Number(opts.max);
    var lineas = String(texto || '').replace(/\r/g, '').split('\n');
    while (lineas.length && !lineas[lineas.length - 1].trim()) lineas.pop();
    var porNombre = lineas.some(function (l) { return /[A-Za-zÀ-ÿ]{3,}/.test(l.replace(/\b(falt[oó]|falta)\b/ig, '')); });
    // El orden es el del arreglo recibido (el mismo que ve la maestra en pantalla); el número de lista sigue siendo a.num
    var lista = alumnos.slice();
    var porNum = {}; lista.forEach(function (a) { porNum[a.num] = a; });
    var res = { valores: {}, asignados: 0, problemas: [], modo: porNombre ? 'nombre' : 'orden', previa: [] };
    var usados = {};

    lineas.forEach(function (linea, i) {
      var renglon = 'Renglón ' + (i + 1);
      var tokens = linea.trim().split(/[\t;]+|\s{1,}/).filter(Boolean);
      var alumno = null, valorTxt = null;

      if (porNombre) {
        if (!linea.trim()) return;
        var ult = tokens[tokens.length - 1];
        var esVacio = VACIO.test(norm(ult));
        if (numero(ult) == null && !esVacio) { res.problemas.push(renglon + ': falta la calificación (' + linea.trim() + ')'); return; }
        valorTxt = ult;
        var nombre = tokens.slice(0, -1).filter(function (t) { return numero(t) == null; }).join(' ');
        var b = buscarAlumno(lista, nombre);
        if (!b.alumno) { res.problemas.push(renglon + ': "' + nombre + '" ' + b.error); return; }
        alumno = b.alumno;
      } else {
        var nums = tokens.filter(function (t) { return numero(t) != null || VACIO.test(norm(t)); });
        if (nums.length >= 2 && numero(nums[0]) != null && porNum[numero(nums[0])] && Number.isInteger(numero(nums[0]))) {
          alumno = porNum[numero(nums[0])]; valorTxt = nums[nums.length - 1];
        } else {
          alumno = lista[i];
          valorTxt = nums.length ? nums[nums.length - 1] : '';
          if (!alumno) { res.problemas.push(renglon + ': hay más renglones que alumnos (' + lista.length + ')'); return; }
        }
      }

      if (usados[alumno.id]) { res.problemas.push(renglon + ': ' + alumno.nombre + ' aparece dos veces'); return; }
      var v = valorTxt === '' || valorTxt == null || VACIO.test(norm(valorTxt)) ? '' : numero(valorTxt);
      if (v !== '' && (v < 0 || v > max)) { res.problemas.push(renglon + ': ' + alumno.nombre + ' tiene ' + v + ' (máximo ' + max + ')'); return; }
      usados[alumno.id] = true;
      res.valores[alumno.id] = v;
      res.asignados++;
      res.previa.push({ renglon: i + 1, id: alumno.id, num: alumno.num, valor: v });
    });

    if (res.modo === 'orden' && lineas.length && lineas.length < lista.length) {
      res.problemas.push('Pegaste ' + lineas.length + ' renglones y hay ' + lista.length + ' alumnos: los últimos ' + (lista.length - lineas.length) + ' no se tocarán.');
    }
    return res;
  }

  var api = { interpretar: interpretar, norm: norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pegado = api;
})(this);
