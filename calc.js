/* Cálculo de calificaciones — mismo método que el Excel REGISTRO ANUAL:
 *   Calificación del campo = Examen (20%) + Trabajos (60%) + Asistencia (10%) + Disciplina (10%)
 * Cada parte es (logrado / posible) × peso. El resultado se muestra en escala 0–10.
 */
(function (root) {
  /** Materias activas del grupo: { id, nombre (corto), largo }. */
  /** ¿El concepto se califica en esta materia? (sin materias elegidas = en todas) */
  function aplicaEn(k, materia) { return !k.materias || !k.materias.length || k.materias.indexOf(materia) >= 0; }

  /** Conceptos extra de calificación del grupo (participación, proyecto…): { clave, nombre, peso, max, tipo: 'general'|'materia' }. */
  function conceptos(d) {
    return (d.conceptos || []).filter(function (k) { return k.activo !== false; });
  }

  function campos(d) {
    return (d.materias || []).filter(function (m) { return m.activo; })
      .map(function (m) { return { id: m.clave, nombre: m.corto || m.nombre, largo: String(m.nombre).toUpperCase() }; });
  }
  var CUENTA_COMO_ASISTENCIA = { P: true, R: true, J: true };

  function esTarea(a) { return a.tipo === 'tarea'; }
  function inRange(f, p) { return f >= p.inicio && f <= p.fin; }

  /** Índices rápidos sobre los datos crudos del grupo. */
  function indexar(d) {
    var ix = { sinClase: {}, asis: {}, entregas: {}, resultados: {}, disciplina: {}, carga: {}, puntos: {}, boleta: {}, comp: {}, compNotas: {} };
    (d.puntos || []).forEach(function (r) {
      var k = r[0] + '|' + r[1] + '|' + (r[2] || '');
      (ix.puntos[k] = ix.puntos[k] || {})[r[3]] = r[4];
    });
    (d.boleta || []).forEach(function (r) {
      var k = r[0] + '|' + r[1] + '|' + r[2];
      ix.boleta[k] = { nota: r[3] == null || r[3] === '' ? null : Number(r[3]), obs: r[4] || '' };
    });
    // Partes de especialista: por trimestre y campo, y la nota de cada alumno en cada parte.
    (d.componentes || []).forEach(function (r) { (ix.comp[r.periodoId + '|' + r.campo] = ix.comp[r.periodoId + '|' + r.campo] || []).push({ clave: r.clave, nombre: r.nombre, peso: Number(r.peso) || 0 }); });
    (d.componenteNotas || []).forEach(function (r) { var k = r[0] + '|' + r[1] + '|' + r[2]; if (r[4] != null && r[4] !== '') (ix.compNotas[k] = ix.compNotas[k] || {})[r[3]] = Number(r[4]); });
    d.diasSinClase.forEach(function (x) { ix.sinClase[x.fecha] = x.motivo || 'Sin clase'; });
    d.asistencia.forEach(function (r) { (ix.asis[r[0]] = ix.asis[r[0]] || {})[r[1]] = r[2]; });
    d.entregas.forEach(function (r) { (ix.entregas[r[0]] = ix.entregas[r[0]] || {})[r[1]] = r[2]; });
    d.resultados.forEach(function (r) { (ix.resultados[r[0]] = ix.resultados[r[0]] || {})[r[1]] = r[2]; });
    d.disciplina.forEach(function (r) { (ix.disciplina[r[0]] = ix.disciplina[r[0]] || {})[r[1]] = r[2]; });
    d.carga.forEach(function (r) {
      var k = r[0] + '|' + r[1];
      (ix.carga[k] = ix.carga[k] || {})[r[2]] = r[3];
    });
    return ix;
  }

  function diasDeClase(d, ix, p) {
    return Object.keys(ix.asis).filter(function (f) { return inRange(f, p) && !ix.sinClase[f]; }).sort();
  }

  /**
   * El diagnóstico normal es el de inicio de ciclo (T1) y se guarda sin trimestre. En T2 y T3 es opcional
   * y se guarda con su trimestre. Devuelve el trimestre con el que se guarda el diagnóstico de periodoId:
   * '' si es el primer trimestre (o no se indica), o el id del trimestre si es otro.
   */
  function periodoDiag(d, periodoId) {
    if (!periodoId) return '';
    var orden = d.periodos.slice().sort(function (a, b) { return a.inicio < b.inicio ? -1 : 1; });
    return orden[0] && orden[0].id === periodoId ? '' : periodoId;
  }

  function examenDe(d, periodoId, campo, tipo) {
    var diag = tipo === 'diagnostico', pd = diag ? periodoDiag(d, periodoId) : null;
    return d.examenes.filter(function (x) {
      return x.campo === campo && x.tipo === (tipo || 'trimestral') && (diag ? (x.periodoId || '') === pd : x.periodoId === periodoId);
    })[0] || null;
  }

  /** ¿Hay diagnóstico propio (opcional) en ese trimestre? Si no, las comparaciones usan el del inicio de ciclo. */
  function tieneDiagPropio(d, periodoId) {
    var pd = periodoDiag(d, periodoId);
    return !!pd && d.examenes.some(function (x) { return x.tipo === 'diagnostico' && x.periodoId === pd; });
  }

  /**
   * Calcula todo para un periodo.
   * Devuelve { periodo, dias, alumnos: [{ alumno, asis, disc, campos: {LEN: {...}}, promedio }], resumen }
   */
  function calcular(d, periodoId) {
    var ix = indexar(d);
    var p = d.periodos.filter(function (x) { return x.id === periodoId; })[0];
    if (!p) return null;
    var w = d.grupo.pesos;
    // Tareas aparte de los trabajos: solo si la maestra les dio un porcentaje (pesos.tareas > 0).
    // Con 0 (o sin el campo) todo cuenta junto como Trabajos, igual que antes.
    var wT = Number(w.tareas) || 0, sep = wT > 0;
    var dmax = d.grupo.disciplinaMax || 10;

    var dias = diasDeClase(d, ix, p);
    var cargaAsis = ix.carga[p.id + '|ASIS'] || {};
    var posiblesAsis = dias.length + (Number(cargaAsis.TOTAL) || 0);

    var CAMPOS = campos(d);
    var EXTRAS = conceptos(d);
    var porCampo = {};
    CAMPOS.forEach(function (c) {
      // Una tarea con fecha futura todavía no tiene entregas: no cuenta en el «de N».
      var acts = d.actividades.filter(function (a) { return a.campo === c.id && inRange(a.fecha, p) && (a.tipo !== 'tarea' || ix.entregas[a.id]); });
      var carga = ix.carga[p.id + '|TRAB_' + c.id] || {};
      var actsTar = sep ? acts.filter(esTarea) : [];
      var actsTrab = sep ? acts.filter(function (a) { return !esTarea(a); }) : acts;
      porCampo[c.id] = {
        acts: acts, actsTrab: actsTrab, actsTar: actsTar, carga: carga, final: ix.carga[p.id + '|FINAL_' + c.id] || {},
        posibles: actsTrab.length + (Number(carga.TOTAL) || 0), posiblesTareas: actsTar.length,
        examen: examenDe(d, p.id, c.id, 'trimestral')
      };
    });

    // ¿Qué conceptos extra ya tienen algún dato en el trimestre? Los que no, todavía no cuentan.
    var extraConDatos = {};
    Object.keys(ix.puntos).forEach(function (k) { var x = k.split('|'); if (x[0] === p.id) extraConDatos[x[1] + '|' + x[2]] = true; });

    var hayBoleta = false, hayObs = false;
    var activos = d.alumnos.filter(function (a) { return a.activo; });
    var filas = activos.map(function (al) {
      // A cada alumno solo le cuentan los días en que tiene lista (si llegó a mitad del trimestre, los de antes no)
      // y los días de la libreta solo si tiene su dato.
      var asistio = 0, posAl = 0;
      dias.forEach(function (f) { var e = (ix.asis[f] || {})[al.id]; if (e == null) return; posAl++; if (CUENTA_COMO_ASISTENCIA[e]) asistio++; });
      if (cargaAsis[al.id] != null && cargaAsis[al.id] !== '') { asistio += Number(cargaAsis[al.id]) || 0; posAl += Number(cargaAsis.TOTAL) || 0; }
      var hayAsis = posAl > 0;
      var rAsis = hayAsis ? asistio / posAl : 0;

      // Disciplina: todos empiezan con el máximo; lo capturado lo reemplaza.
      var puntos = (ix.disciplina[p.id] || {})[al.id];
      var rDisc = (puntos == null ? dmax : puntos) / dmax;

      var campos = {};
      var suma = 0, n = 0, sumaOf = 0, nOf = 0, sinCerrar = 0;
      CAMPOS.forEach(function (c) {
        var pc = porCampo[c.id];
        // Solo cuentan las actividades que tienen registro de este alumno (las de antes de que llegara, no).
        var hechos = 0, posT = 0, hechosR = 0, posR = 0;
        pc.actsTrab.forEach(function (a) { var v = (ix.entregas[a.id] || {})[al.id]; if (v == null) return; posT++; hechos += Number(v) || 0; });
        pc.actsTar.forEach(function (a) { var v = (ix.entregas[a.id] || {})[al.id]; if (v == null) return; posR++; hechosR += Number(v) || 0; });
        if (pc.carga[al.id] != null && pc.carga[al.id] !== '') { hechos += Number(pc.carga[al.id]) || 0; posT += Number(pc.carga.TOTAL) || 0; }
        var rTrab = posT ? hechos / posT : 0, rTar = posR ? hechosR / posR : 0;

        var ex = pc.examen, aciertos = null, rEx = 0;
        if (ex) {
          aciertos = (ix.resultados[ex.id] || {})[al.id];
          if (aciertos == null) aciertos = null;
          rEx = aciertos == null ? 0 : aciertos / ex.reactivos;
        }
        // Materia sin examen ni trabajos (de este alumno) en el periodo: no se califica (no baja el promedio)
        var hayEx = !!ex, hayTrab = posT > 0, hayTar = posR > 0;
        var sinDatos = !hayEx && !hayTrab && !hayTar;
        // Lo que todavía no tiene datos (examen sin aplicar, sin trabajos, sin lista, concepto sin capturar) y los
        // conceptos que no aplican en esta materia no cuentan: su porcentaje se reparte proporcionalmente en lo demás.
        // Si el examen ya se aplicó y el alumno no tiene resultado, sí cuenta como 0 (faltó).
        var cuenta = { examen: hayEx, trabajos: hayTrab, tareas: hayTar, asistencia: hayAsis, disciplina: true };
        var extraCuenta = {};
        EXTRAS.forEach(function (k) { extraCuenta[k.clave] = aplicaEn(k, c.id) && !!extraConDatos[k.clave + '|' + (k.tipo === 'materia' ? c.id : '')]; });
        var denom = (cuenta.examen ? w.examen : 0) + (cuenta.trabajos ? w.trabajos : 0) + (cuenta.tareas ? wT : 0) + (cuenta.asistencia ? w.asistencia : 0) + w.disciplina +
          EXTRAS.reduce(function (s, k) { return s + (extraCuenta[k.clave] ? k.peso : 0); }, 0);
        var f = denom > 0 ? 10 / denom : 0;
        var ef = function (peso, si) { return si ? peso * f * 10 : 0; };
        var extras = {}, sumaExtras = 0;
        EXTRAS.forEach(function (k) {
          if (!aplicaEn(k, c.id)) { extras[k.clave] = null; return; }
          var v = (ix.puntos[p.id + '|' + k.clave + '|' + (k.tipo === 'materia' ? c.id : '')] || {})[al.id];
          var r = v == null ? 0 : v / k.max, si = extraCuenta[k.clave];
          extras[k.clave] = { valor: v == null ? null : v, max: k.max, pts: si ? r * k.peso * f : 0, pesoEf: ef(k.peso, si) };
          if (si) sumaExtras += r * k.peso;
        });
        // Calificación de la boleta capturada a mano (trimestre que ya pasó y del que solo se tiene el final): manda.
        var vf = pc.final[al.id], hayFinal = vf != null && vf !== '';
        var cal = hayFinal ? Number(vf) : sinDatos ? null : ((cuenta.examen ? rEx * w.examen : 0) + (cuenta.trabajos ? rTrab * w.trabajos : 0) + (cuenta.tareas ? rTar * wT : 0) + (cuenta.asistencia ? rAsis * w.asistencia : 0) + rDisc * w.disciplina + sumaExtras) * f;
        // Notas de especialistas: (100 − suma de porcentajes) % de lo calculado + cada parte por su porcentaje.
        // Si a un alumno le falta la nota de una parte, esa parte no cuenta y el resto se reescala.
        var esp = hayFinal ? null : especialistas(ix.comp[p.id + '|' + c.id], ix.compNotas, p.id, c.id, al.id, cal);
        if (esp) cal = esp.cal;
        var bol = ix.boleta[p.id + '|' + al.id + '|' + c.id] || null;
        var nota = bol && bol.nota != null && !isNaN(bol.nota) ? bol.nota : null;
        if (bol && bol.obs) hayObs = true;
        if (nota != null) hayBoleta = true;
        var faltan = [];
        if (!cuenta.examen) faltan.push('examen');
        if (!cuenta.trabajos) faltan.push('trabajos');
        if (sep && !cuenta.tareas) faltan.push('tareas');
        if (!cuenta.asistencia) faltan.push('asistencia');
        campos[c.id] = {
          examen: { reactivos: ex ? ex.reactivos : null, aciertos: aciertos, cal: ex && aciertos != null ? aciertos / ex.reactivos * 10 : null, pts: cuenta.examen ? rEx * w.examen * f : 0, pesoEf: ef(w.examen, cuenta.examen) },
          trabajos: { hechos: hechos, posibles: posT, pts: cuenta.trabajos ? rTrab * w.trabajos * f : 0, pesoEf: ef(w.trabajos, cuenta.trabajos) },
          tareas: { hechos: hechosR, posibles: posR, pts: cuenta.tareas ? rTar * wT * f : 0, pesoEf: ef(wT, cuenta.tareas) },
          asistencia: { pts: cuenta.asistencia ? rAsis * w.asistencia * f : 0, pesoEf: ef(w.asistencia, cuenta.asistencia) },
          disciplina: { pts: rDisc * w.disciplina * f, pesoEf: ef(w.disciplina, true) },
          extras: extras,
          // parcial: a la calificación todavía le faltan partes (sin examen, sin trabajos o sin lista)
          parcial: !hayFinal && cal != null && faltan.length > 0, faltan: hayFinal ? [] : faltan,
          esp: esp, faltaEsp: esp ? esp.faltan : [],
          final: hayFinal,
          cal: cal,
          // Cierre de boleta: la entera que eligió la maestra es la oficial; el decimal queda de referencia.
          boleta: nota, obs: bol ? bol.obs : '', oficial: nota != null ? nota : null,
          pendiente: nota == null && cal != null
        };
        if (cal != null) { suma += cal; n++; }
        if (nota != null) { sumaOf += nota; nOf++; }
        if (cal != null && nota == null) sinCerrar++;
      });
      return {
        alumno: al,
        asis: { asistio: asistio, posibles: posAl },
        disc: { puntos: puntos == null ? null : puntos, efectivos: puntos == null ? dmax : puntos, max: dmax },
        campos: campos,
        promedio: n ? suma / n : null,
        // Promedio de boleta: solo cuando todas sus materias calificadas ya tienen su entera
        promedioOficial: nOf && !sinCerrar ? sumaOf / nOf : null
      };
    });

    var resumen = {};
    // Con la boleta cerrada cuenta la entera oficial; si no, el decimal.
    var vis = function (x) { return x.oficial != null ? x.oficial : x.cal; };
    CAMPOS.forEach(function (c) { resumen[c.id] = distribucion(filas.map(function (f) { return vis(f.campos[c.id]); })); });
    resumen.PROM = distribucion(filas.map(function (f) { return f.promedioOficial != null ? f.promedioOficial : f.promedio; }));

    // ¿Cada concepto extra tiene algo capturado en el trimestre? Si no, todavía no cuenta (y se avisa distinto).
    var conceptoConDatos = {};
    EXTRAS.forEach(function (k) { conceptoConDatos[k.clave] = Object.keys(extraConDatos).some(function (x) { return x.split('|')[0] === k.clave; }); });

    return { separaTareas: sep, conceptoConDatos: conceptoConDatos, campos: CAMPOS, conceptos: EXTRAS, periodo: p, dias: dias, posiblesAsis: posiblesAsis, hayBoleta: hayBoleta, hayObs: hayObs, porCampo: porCampo, alumnos: filas, resumen: resumen };
  }

  /**
   * Mezcla la calificación calculada (base) con las partes de especialista.
   * base = null (materia sin datos propios): cuenta solo lo que haya de las partes.
   * Devuelve null si la materia no tiene partes; si ninguna parte tiene nota ni hay base, cal queda como estaba (base).
   */
  function especialistas(partes, notas, periodoId, campo, alumnoId, base) {
    if (!partes || !partes.length) return null;
    var suma = 0; partes.forEach(function (x) { suma += x.peso; });
    var pesoBase = Math.max(0, 100 - suma);
    var con = [], faltan = [], acum = 0, pesoCon = 0;
    var det = partes.map(function (x) {
      var v = (notas[periodoId + '|' + campo + '|' + x.clave] || {})[alumnoId];
      var hay = v != null;
      if (hay) { acum += v * x.peso; pesoCon += x.peso; } else faltan.push(x.nombre);
      return { clave: x.clave, nombre: x.nombre, peso: x.peso, nota: hay ? v : null };
    });
    var aporteBase = base != null ? base * pesoBase : 0, pBase = base != null ? pesoBase : 0;
    var den = pBase + pesoCon;
    var cal = den > 0 ? (aporteBase + acum) / den : base;
    return { cal: cal, partes: det, faltan: faltan, pesoBase: pesoBase, base: base };
  }

  /** Redondeo a un decimal, el mismo que se muestra en pantalla. */
  function redondear(n) { return Math.round(n * 10 + 1e-9) / 10; }

  /** Igual que el Excel: ≤6.49 → "6", 6.5–8.99 → "7-8", ≥9 → "9-10". */
  function distribucion(cals) {
    var r = { bajo: 0, medio: 0, alto: 0, n: 0, promedio: null };
    var s = 0;
    cals.forEach(function (c) {
      if (c == null || isNaN(c)) return;
      r.n++; s += c;
      var v = redondear(c); // la banda se decide con el mismo número que se muestra (6.46 → 6.5 → "7-8")
      if (v < 6.5) r.bajo++; else if (v < 9) r.medio++; else r.alto++;
    });
    r.promedio = r.n ? s / r.n : null;
    return r;
  }

  /** Todo lo de un alumno: calificaciones por trimestre y, del periodo elegido, faltas, trabajos pendientes, exámenes y puntos. */
  function resumenAlumno(d, alumnoId, periodoId) {
    var ix = indexar(d);
    var hoy = new Date(); var hoyIso = hoy.getFullYear() + '-' + ('0' + (hoy.getMonth() + 1)).slice(-2) + '-' + ('0' + hoy.getDate()).slice(-2);
    var periodos = d.periodos.filter(function (p) { return p.inicio <= hoyIso; });
    var porPeriodo = periodos.map(function (p) {
      var R = calcular(d, p.id);
      return { periodo: p, fila: R.alumnos.filter(function (f) { return f.alumno.id === alumnoId; })[0] || null, R: R };
    });
    var p = d.periodos.filter(function (x) { return x.id === periodoId; })[0];
    var actual = porPeriodo.filter(function (x) { return x.periodo.id === periodoId; })[0];
    var dias = p ? diasDeClase(d, ix, p) : [];
    var asis = { F: [], R: [], J: [] };
    dias.forEach(function (fch) { var e = (ix.asis[fch] || {})[alumnoId]; if (asis[e]) asis[e].push(fch); });
    var pendientes = [], calificados = [], proximas = [];
    if (p) campos(d).forEach(function (c) {
      d.actividades.filter(function (a) { return a.campo === c.id && inRange(a.fecha, p); })
        .sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; })
        .forEach(function (a) {
          var v = (ix.entregas[a.id] || {})[alumnoId];
          if (a.tipo === 'tarea' && !ix.entregas[a.id] && a.fecha > hoyIso) { proximas.push({ materia: c.nombre, titulo: a.titulo, fecha: a.fecha }); return; }   // tarea futura: se entrega después
          if (a.modalidad === 'numero') { if (v != null) calificados.push({ materia: c.nombre, titulo: a.titulo, fecha: a.fecha, nota: Math.round(Number(v) * 10) }); return; }
          if (v == null || Number(v) < 1) pendientes.push({ materia: c.nombre, titulo: a.titulo, fecha: a.fecha, tipo: a.tipo === 'tarea' ? 'tarea' : 'trabajo', valor: v == null ? 0 : Number(v) });
        });
    });
    var diag = {};
    campos(d).forEach(function (c) {
      var ex = examenDe(d, null, c.id, 'diagnostico');
      var ac = ex ? (ix.resultados[ex.id] || {})[alumnoId] : null;
      diag[c.id] = ex ? { aciertos: ac == null ? null : ac, reactivos: ex.reactivos, cal: ac == null ? null : ac / ex.reactivos * 10 } : null;
    });
    return { porPeriodo: porPeriodo, actual: actual, faltas: asis.F, retardos: asis.R, justificadas: asis.J, pendientes: pendientes, calificados: calificados, proximas: proximas, diagnostico: diag };
  }

  /**
   * Alumnos en riesgo en un periodo. Criterios (UMBRALES):
   *  promedio < 6.5 · alguna materia < 6.5 · asistencia < 90% · entrega < 80% de trabajos · faltó a algún examen del trimestre.
 *  Asistencia y entregas solo cuentan con datos suficientes (5 días, 3 trabajos): con 2 días una sola falta daría 50%.
   */
  var UMBRALES = { promedio: 6.5, materia: 6.5, asistencia: 0.9, trabajos: 0.8, diasMinimos: 5, trabajosMinimos: 3 };
  function riesgo(d, periodoId) {
    var R = calcular(d, periodoId);
    if (!R) return [];
    var out = [];
    R.alumnos.forEach(function (f) {
      var m = [], grave = 0;
      var prom = f.promedioOficial != null ? f.promedioOficial : f.promedio;
      if (prom != null && redondear(prom) < UMBRALES.promedio) { m.push({ t: 'Promedio ' + f1(prom), g: true }); grave++; }
      var bajas = R.campos.filter(function (c) { var x = f.campos[c.id], v = x.oficial != null ? x.oficial : x.cal; return v != null && redondear(v) < UMBRALES.materia; });
      if (bajas.length) { m.push({ t: 'Menos de ' + UMBRALES.materia + ' en ' + bajas.map(function (c) { return c.nombre; }).join(', '), g: true }); grave++; }
      if (f.asis.posibles >= UMBRALES.diasMinimos && f.asis.asistio / f.asis.posibles < UMBRALES.asistencia) m.push({ t: 'Asistencia ' + Math.round(f.asis.asistio / f.asis.posibles * 100) + '%' });
      var h = 0, pos = 0;
      R.campos.forEach(function (c) { var x = f.campos[c.id]; h += x.trabajos.hechos + x.tareas.hechos; pos += x.trabajos.posibles + x.tareas.posibles; });
      if (pos >= UMBRALES.trabajosMinimos && h / pos < UMBRALES.trabajos) m.push({ t: 'Entrega ' + Math.round(h / pos * 100) + '% de trabajos' });
      var falto = R.campos.filter(function (c) { var e = f.campos[c.id].examen; return e.reactivos != null && e.aciertos == null; });
      if (falto.length) m.push({ t: 'Faltó al examen de ' + falto.map(function (c) { return c.nombre; }).join(', ') });
      if (m.length) out.push({ fila: f, motivos: m, grave: grave });
    });
    return out.sort(function (a, b) { return b.grave - a.grave || b.motivos.length - a.motivos.length || ((a.fila.promedioOficial != null ? a.fila.promedioOficial : a.fila.promedio) || 0) - ((b.fila.promedioOficial != null ? b.fila.promedioOficial : b.fila.promedio) || 0); });
  }
  function f1(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  /** Resultados de un examen (diagnóstico o trimestral) por campo. */
  function resultadosExamen(d, tipo, periodoId) {
    var ix = indexar(d);
    var out = {};
    campos(d).forEach(function (c) {
      var ex = examenDe(d, periodoId, c.id, tipo);
      var cals = d.alumnos.filter(function (a) { return a.activo; }).map(function (a) {
        if (!ex) return null;
        var ac = (ix.resultados[ex.id] || {})[a.id];
        return ac == null ? null : ac / ex.reactivos * 10;
      });
      out[c.id] = { examen: ex, cals: cals, resumen: distribucion(cals) };
    });
    return out;
  }

  /** Conteo de asistencias por alumno dentro del periodo (para mostrar "36/40"). */
  function asistenciasPeriodo(d, periodoId) {
    var r = calcular(d, periodoId);
    var m = {};
    if (r) r.alumnos.forEach(function (f) { m[f.alumno.id] = f.asis; });
    return m;
  }

  /** Calificación mínima de la boleta (SEP): 6 en 1.° y 2.°, 5 de 3.° a 6.°. */
  function minBoleta(grado) { var g = parseInt(grado, 10); return g === 1 || g === 2 ? 6 : 5; }
  function escalaBoleta(grado) { var o = []; for (var n = minBoleta(grado); n <= 10; n++) o.push(n); return o; }

  var api = { minBoleta: minBoleta, escalaBoleta: escalaBoleta, riesgo: riesgo, UMBRALES: UMBRALES, campos: campos, conceptos: conceptos, aplicaEn: aplicaEn, resumenAlumno: resumenAlumno, calcular: calcular, distribucion: distribucion, resultadosExamen: resultadosExamen,
    asistenciasPeriodo: asistenciasPeriodo, redondear: redondear, indexar: indexar, examenDe: examenDe, periodoDiag: periodoDiag, tieneDiagPropio: tieneDiagPropio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Calc = api;
})(this);
