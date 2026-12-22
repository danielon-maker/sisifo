/* Primera lista de alumnos: interpreta el texto crudo que se pega (Excel, Word, WhatsApp), arma la vista previa
 * y detecta duplicados. No guarda nada: devuelve renglones editables y la app decide qué mandar a saveStudents.
 *
 * Entradas aceptadas:
 *   - Columnas de Excel (tabuladores, o «;» si todos los renglones lo usan): cada columna tiene un papel
 *     (apellido paterno, materno, apellidos, nombre(s), nombre completo o ignorar).
 *   - Un alumno por renglón, con el orden de origen que elija la maestra (apellidos primero o nombre primero).
 * Reglas de seguridad:
 *   - Nunca se corta un nombre ambiguo en silencio: si hay que invertir el orden y no se sabe con certeza dónde
 *     termina el apellido, el renglón queda «por revisar» y no se agrega hasta que se confirme.
 *   - Se conservan todas las palabras, acentos, Ü y Ñ. Lo que se quita (puntos, números…) se avisa.
 */
(function (root) {
  var NO_PERMITIDO = /[^A-Za-zÀ-ÖØ-öø-ÿ\s'’-]/g;
  var PARTICULAS = { DE: 1, DEL: 1, LA: 1, LAS: 1, LOS: 1, LE: 1, Y: 1, SAN: 1, SANTA: 1, VAN: 1, VON: 1, DA: 1, DI: 1 };

  /** Letras sin acentos pero con la Ñ protegida (PEÑA ≠ PENA). Sirve para comparar, nunca para guardar. */
  function plano(s) {
    return String(s || '').normalize('NFC').toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ');
  }
  /** Clave para comparar nombres sin importar acentos, mayúsculas ni el orden de las palabras. */
  function clave(s) {
    return plano(s).replace(/['’]/g, '').replace(/[^A-ZÑ0-9]+/g, ' ').trim().split(' ').filter(Boolean).sort().join(' ');
  }
  function tieneLetras(s) { return /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(s); }

  /** Limpia a lo que el servidor acepta, avisando qué se quitó (las comas separan, no cuentan como pérdida). */
  function limpiar(s) {
    var t = String(s || '').normalize('NFC'), quitados = [], numLista = null;
    var m = /^\s*(\d{1,3})(?:\s*[.)\-:]\s*|\s+)(?=\S)/.exec(t);
    if (m && /[A-Za-zÀ-ÿ]/.test(t.slice(m[0].length))) { numLista = m[1]; t = t.slice(m[0].length); }
    t = t.replace(/[,;]/g, ',').replace(/[^,]/g, function (c) {
      if (/[^A-Za-zÀ-ÖØ-öø-ÿ\s'’-]/.test(c)) { if (quitados.indexOf(c) < 0) quitados.push(c); return ' '; }
      return c;
    });
    t = t.replace(/[ \t]+/g, ' ').replace(/ ?, ?/g, ',').replace(/^[ ,'’-]+|[ ,'’-]+$/g, '').toUpperCase();
    return { txt: t, quitados: quitados, numLista: numLista };
  }
  function palabras(t) { return t.replace(/,/g, ' ').split(/\s+/).filter(Boolean); }

  /** Agrupa partículas con la palabra que sigue: «DE LA CRUZ» cuenta como una sola unidad. */
  function unidades(pals) {
    var u = [], pend = [], usoPart = false;
    pals.forEach(function (p) {
      if (PARTICULAS[plano(p)]) { pend.push(p); usoPart = true; return; }
      u.push(pend.concat([p]).join(' ')); pend = [];
    });
    if (pend.length) { if (u.length) u[u.length - 1] += ' ' + pend.join(' '); else u.push(pend.join(' ')); }
    return { u: u, particulas: usoPart };
  }

  /**
   * Parte un nombre completo en {ap, nom} según el orden de origen. Devuelve avisos de nivel 'revisar' cuando el corte
   * no es seguro. Con coma se corta en la coma; sin coma, 2 palabras = 1+1 y 3 o más son una sugerencia.
   */
  function partir(txt, orden) {
    var avisos = [], ap, nom, partes, ver = false;
    if (txt.indexOf(',') >= 0) {
      partes = txt.split(',').filter(function (x) { return x.trim(); });
      var izq = partes[0].trim(), der = partes.slice(1).join(' ').trim();
      if (!der) { return { ap: izq, nom: '', avisos: [{ n: 'revisar', t: 'Solo trae una parte; revisa si es nombre o apellido.' }] }; }
      if (orden === 'apellidos') { ap = izq; nom = der; } else { nom = izq; ap = der; }
      if (partes.length > 2) avisos.push({ n: 'revisar', t: 'Trae más de una coma; revisa dónde separar.' });
      if (orden === 'nombre') avisos.push({ n: 'revisar', t: 'Con coma lo normal es apellidos primero; confirma el corte.' });
      return { ap: ap, nom: nom, avisos: avisos };
    }
    var g = unidades(palabras(txt)), u = g.u;
    if (u.length <= 1) return { ap: orden === 'apellidos' ? (u[0] || '') : '', nom: orden === 'apellidos' ? '' : (u[0] || ''), avisos: [{ n: 'revisar', t: 'Solo tiene una palabra: falta nombre o apellido.' }] };
    if (u.length === 2) {
      if (orden === 'apellidos') return { ap: u[0], nom: u[1], avisos: [] };
      return { nom: u[0], ap: u[1], avisos: [] };
    }
    if (orden === 'apellidos') { ap = u.slice(0, 2).join(' '); nom = u.slice(2).join(' '); }
    else { nom = u.slice(0, u.length - 2).join(' '); ap = u.slice(u.length - 2).join(' '); }
    avisos.push({ n: 'revisar', t: 'No se sabe con certeza dónde termina el apellido' + (g.particulas ? ' (hay palabras como DE/LA/LOS)' : '') + '. Revisa o corrige el corte.' });
    return { ap: ap, nom: nom, avisos: avisos };
  }

  // ---------- Leer el texto crudo ----------
  function leer(texto) {
    var lineas = String(texto == null ? '' : texto).replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
    var tab = lineas.some(function (l) { return l.indexOf('\t') >= 0; });
    var pcoma = !tab && lineas.length > 1 && lineas.every(function (l) { return l.indexOf(';') >= 0; });
    var sep = tab ? '\t' : pcoma ? ';' : null;
    var filas = lineas.map(function (l) {
      var cs = sep ? l.split(sep) : [l];
      return cs.map(function (c) { return c.trim().replace(/^"(.*)"$/, '$1').trim(); });
    });
    var ncols = filas.reduce(function (m, f) { return Math.max(m, f.length); }, 0);
    return { filas: filas, ncols: ncols, columnas: !!sep };
  }

  function normEnc(c) { return plano(c).replace(/[^A-ZÑ0-9# ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var ENC = /^(NO|NUM|NUMERO|#|LISTA|N P|ALUMNO|ALUMNOS|NOMBRE|NOMBRES|NOMBRE S|NOMBRE COMPLETO|APELLIDO|APELLIDOS|CURP|SEXO|GENERO|GRADO|GRUPO|MATRICULA|PATERNO|MATERNO|APELLIDO PATERNO|APELLIDO MATERNO|PRIMER APELLIDO|SEGUNDO APELLIDO)$/;
  function rolDeEncabezado(c) {
    var n = normEnc(c);
    if (!n) return null;
    if (/PATERNO|PRIMER APELLIDO/.test(n)) return 'pat';
    if (/MATERNO|SEGUNDO APELLIDO/.test(n)) return 'mat';
    if (/^APELLIDOS?$/.test(n)) return 'ap';
    if (/^(NOMBRE COMPLETO|ALUMNOS?)$/.test(n)) return 'completo';
    if (/^NOMBRES?( S)?$/.test(n)) return 'nom';
    return null;
  }

  /** Estado inicial: roles de columna, orden de origen y si la primera fila parece encabezado. */
  function preparar(texto, formato) {
    var L = leer(texto), orden = formato === 'nombre' ? 'nombre' : 'apellidos';
    var enc = !!L.filas.length && L.filas[0].some(function (c) { return ENC.test(normEnc(c)); });
    var roles = [], i;
    for (i = 0; i < L.ncols; i++) roles.push('ign');
    if (!L.columnas) roles[0] = 'completo';
    else {
      var porEnc = enc ? L.filas[0].map(rolDeEncabezado) : [];
      if (porEnc.some(Boolean)) {
        for (i = 0; i < L.ncols; i++) roles[i] = porEnc[i] || 'ign';
        if (roles.indexOf('nom') >= 0 && roles.indexOf('ap') < 0 && roles.indexOf('pat') < 0 && roles.indexOf('mat') < 0 && roles.indexOf('completo') < 0) roles[roles.indexOf('nom')] = 'completo';
      } else {
        var cuerpo = enc ? L.filas.slice(1) : L.filas, nombreLike = [];
        for (i = 0; i < L.ncols; i++) {
          var cs = cuerpo.map(function (f) { return f[i] || ''; }).filter(Boolean);
          var sinNum = cs.filter(function (c) { return !/\d/.test(c) && c.length > 2; }).length;
          if (cs.length && sinNum / cs.length >= 0.6) nombreLike.push(i);
        }
        var n = nombreLike.length;
        var asignar = n === 1 ? ['completo'] : n === 2 ? (orden === 'apellidos' ? ['ap', 'nom'] : ['nom', 'ap']) : (orden === 'apellidos' ? ['pat', 'mat', 'nom'] : ['nom', 'pat', 'mat']);
        nombreLike.forEach(function (c, k) { if (asignar[k]) roles[c] = asignar[k]; });
        if (!n) roles[0] = 'completo';
      }
    }
    return { filas: L.filas, ncols: L.ncols, columnas: L.columnas, roles: roles, orden: orden, formato: formato === 'nombre' ? 'nombre' : 'apellidos', encabezado: enc };
  }

  function juntar(a, b) { return (a + ' ' + b).replace(/\s+/g, ' ').trim(); }
  /** Texto final de un renglón en el formato del grupo. */
  function nombreFinal(it, formato) {
    if (it.simple) return it.texto.replace(/\s+/g, ' ').trim();
    return formato === 'nombre' ? juntar(it.nom, it.ap) : juntar(it.ap, it.nom);
  }

  /** Arma los renglones de la vista previa a partir del estado. */
  function construir(est) {
    var filas = est.encabezado ? est.filas.slice(1) : est.filas, hayCompleto = est.roles.indexOf('completo') >= 0;
    var items = [];
    filas.forEach(function (f, idx) {
      var orig = f.filter(Boolean).join(est.columnas ? ' | ' : ' ');
      if (!orig) return;
      var avisos = [], it = { orig: orig, linea: idx + 1 + (est.encabezado ? 1 : 0), avisos: avisos, simple: false, ap: '', nom: '', texto: '' };
      function limp(c) {
        var r = limpiar(c);
        if (r.numLista) avisos.push({ n: 'info', t: 'Se quitó el número de lista «' + r.numLista + '».' });
        if (r.quitados.length) avisos.push({ n: 'revisar', t: 'Se quitó «' + r.quitados.join(' ') + '» (los nombres solo llevan letras). Revisa el resultado.' });
        return r.txt;
      }
      if (hayCompleto) {
        var celdas = [];
        est.roles.forEach(function (r, i) { if (r === 'completo' && f[i]) celdas.push(f[i]); });
        var t = limp(celdas.join(' '));
        if (est.orden === est.formato) {
          it.simple = true; it.texto = t.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
          if (palabras(it.texto).length === 1 && tieneLetras(it.texto)) avisos.push({ n: 'revisar', t: 'Solo tiene una palabra: falta nombre o apellido.' });
        } else {
          var p = partir(t, est.orden);
          it.ap = p.ap; it.nom = p.nom; p.avisos.forEach(function (a) { avisos.push(a); });
        }
      } else {
        var ap = [], nom = [];
        est.roles.forEach(function (r, i) {
          if (!f[i]) return;
          if (r === 'pat' || r === 'mat' || r === 'ap') ap.push(limp(f[i]).replace(/,/g, ' '));
          else if (r === 'nom') nom.push(limp(f[i]).replace(/,/g, ' '));
        });
        it.ap = ap.join(' ').replace(/\s+/g, ' ').trim(); it.nom = nom.join(' ').replace(/\s+/g, ' ').trim();
        if (!it.ap && !it.nom) { /* sin letras: se avisa abajo */ }
        else if (!it.nom) avisos.push({ n: 'revisar', t: 'Falta el nombre.' });
        else if (!it.ap) avisos.push({ n: 'revisar', t: 'Falta el apellido.' });
      }
      it.sinNombre = !tieneLetras(it.simple ? it.texto : it.ap + it.nom);
      if (it.sinNombre) avisos.push({ n: 'revisar', t: 'No parece un nombre; se deja fuera.' });
      it.revisar = avisos.some(function (a) { return a.n === 'revisar'; });
      it.conf = false; it.quitar = it.sinNombre; it.forzar = false; it.forzarFirma = null; it.dup = null;
      items.push(it);
    });
    return items;
  }

  /**
   * Marca duplicados dentro del lote y contra alumnos existentes (activos o dados de baja). Compara sin acentos,
   * sin importar el orden de las palabras y cuidando la Ñ. Se puede volver a llamar tras corregir un nombre.
   */
  function marcarDuplicados(items, existentes, formato) {
    var act = {}, baja = {}, vistos = {};
    (existentes || []).forEach(function (a) {
      var k = clave(a.nombre); if (!k) return;
      (a.activo ? act : baja)[k] = a;
    });
    items.forEach(function (it, i) {
      var txt = nombreFinal(it, formato), k = clave(txt);
      it.dup = null;
      if (!k || it.sinNombre) { it.forzar = false; return; }
      if (act[k]) it.dup = { tipo: 'activo', ref: act[k].nombre, num: act[k].num };
      else if (baja[k]) it.dup = { tipo: 'baja', ref: baja[k].nombre, estado: baja[k].estado };
      else if (vistos[k] != null) it.dup = { tipo: 'lote', ref: nombreFinal(items[vistos[k]], formato), linea: items[vistos[k]].linea };
      // El «agregar de todos modos» vale solo para el mismo choque que la maestra vio; si cambió, hay que decidir otra vez
      if (it.dup) it.dup.firma = it.dup.tipo + '|' + clave(it.dup.ref) + '|' + (it.dup.num || '');
      if (it.forzar && (!it.dup || it.forzarFirma !== it.dup.firma)) it.forzar = false;
      // Solo cuenta como «ya visto» un renglón que de verdad puede agregarse: si se quitó, no trae nombre o es un duplicado
      // sin confirmar, el siguiente igual del lote ya no es «repetido» y queda disponible.
      if (vistos[k] == null && !it.quitar && !it.sinNombre && (!it.dup || it.forzar)) vistos[k] = i;
    });
    return items;
  }

  /** ¿Este renglón se guardará? Fuera si la maestra lo quitó, es duplicado sin confirmar o está por revisar sin confirmar. */
  function seAgrega(it) {
    if (it.quitar || it.sinNombre) return false;
    if (it.dup && !it.forzar) return false;
    if (it.revisar && !it.conf) return false;
    return true;
  }
  /** ¿Hay decisiones o correcciones manuales que se perderían al reconstruir la vista previa? */
  function hayDecisiones(items) {
    return items.some(function (it) { return it.editado || it.conf || it.forzar || (it.quitar && !it.sinNombre); });
  }
  /** Resumen para la vista previa: cuántos se agregan, cuántos faltan por revisar o decidir y cuántos quedan fuera. */
  function resumen(items) {
    var r = { agregar: 0, porRevisar: 0, duplicados: 0, fuera: 0 };
    items.forEach(function (it) {
      if (it.quitar || it.sinNombre) { r.fuera++; return; }
      if (it.dup && !it.forzar) { r.duplicados++; return; }
      if (it.revisar && !it.conf) { r.porRevisar++; return; }
      r.agregar++;
    });
    return r;
  }


  // ---------- Orden visible de la lista (solo se muestra; nunca cambia el nombre guardado, el número ni el ID) ----------
  /**
   * Separa un nombre ya guardado en {ap, nom} solo cuando el corte es seguro: coma explícita, dos palabras (1+1) o
   * cuatro sin partículas (2+2). En cualquier otro caso devuelve ok:false y el nombre se muestra como está guardado.
   */
  function separar(nombre, formato) {
    var t = String(nombre || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    var nombrePrimero = formato === 'nombre';
    if (!t) return { ok: false, vacio: true };
    var ap, nom, k;
    if (t.indexOf(',') >= 0) {
      var partes = t.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      if (partes.length !== 2) return { ok: false };
      ap = nombrePrimero ? partes[1] : partes[0]; nom = nombrePrimero ? partes[0] : partes[1];
      return { ok: true, ap: ap.replace(/\s+/g, ' '), nom: nom.replace(/\s+/g, ' ') };
    }
    var pals = palabras(t);
    if (pals.length === 1) return { ok: false, unaPalabra: true };
    if (pals.some(function (p) { return PARTICULAS[plano(p)]; })) return { ok: false };
    if (pals.length === 2) k = 1; else if (pals.length === 4) k = 2; else return { ok: false };
    var a = pals.slice(0, k).join(' '), b = pals.slice(k).join(' ');
    return nombrePrimero ? { ok: true, nom: a, ap: b } : { ok: true, ap: a, nom: b };
  }
  /** Cómo se escribe un alumno en la vista elegida: 'num' (como está guardado), 'apellido' o 'nombre'. */
  function textoVista(a, vista, formato) {
    var f = formato === 'nombre' ? 'nombre' : 'apellidos';
    if (vista !== 'apellido' && vista !== 'nombre') return { txt: a.nombre, ambiguo: false };
    if ((vista === 'apellido') === (f === 'apellidos')) return { txt: a.nombre, ambiguo: false }; // ya está escrito así
    var s = separar(a.nombre, f);
    if (!s.ok) return { txt: a.nombre, ambiguo: !s.vacio && !s.unaPalabra };
    return { txt: vista === 'apellido' ? juntar(s.ap, s.nom) : juntar(s.nom, s.ap), ambiguo: false };
  }
  var colador = null;
  function comparar(x, y) {
    if (colador === null) { try { colador = new Intl.Collator('es', { sensitivity: 'base' }); } catch (e) { colador = false; } }
    if (colador) return colador.compare(x, y);
    var px = plano(x), py = plano(y); return px < py ? -1 : px > py ? 1 : 0;
  }
  /**
   * Ordena una copia de los alumnos para mostrarla. Devuelve los mismos objetos (sin tocar nombre, num ni id), el texto a
   * mostrar de cada uno por id y cuántos no se pudieron separar con certeza (esos van juntos al final, por número oficial). 'num' conserva el orden oficial del servidor.
   */
  function ordenarVista(alumnos, vista, formato) {
    var info = {}, ambiguos = 0, amb = {};
    var lista = (alumnos || []).slice().sort(function (a, b) { return a.num - b.num; });
    lista.forEach(function (a) { var r = textoVista(a, vista, formato); info[a.id] = r.txt; if (r.ambiguo) { ambiguos++; amb[a.id] = true; } });
    if (vista === 'apellido' || vista === 'nombre') {
      // Los que no se pueden separar no se ordenan por un bloque que no es suyo: van juntos al final, en su número oficial
      lista.sort(function (a, b) {
        if (!!amb[a.id] !== !!amb[b.id]) return amb[a.id] ? 1 : -1;
        if (amb[a.id]) return a.num - b.num;
        return comparar(info[a.id], info[b.id]) || (a.num - b.num);
      });
    }
    return { lista: lista, nombres: info, ambiguos: ambiguos };
  }

  var api = { clave: clave, limpiar: limpiar, partir: partir, leer: leer, preparar: preparar, construir: construir, marcarDuplicados: marcarDuplicados,
    nombreFinal: nombreFinal, seAgrega: seAgrega, resumen: resumen, unidades: unidades, hayDecisiones: hayDecisiones, separar: separar, ordenarVista: ordenarVista };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Lista = api;
})(this);
