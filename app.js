/* Sísifo — frontend (GitHub Pages). Cuentas con Supabase Auth (vendor/supabase.js); ExcelJS (vendor) se carga solo al exportar. */
(function () {
  'use strict';
  var CFG = window.APP_CONFIG || {};
  function CAMPOS() { return S.data ? Calc.campos(S.data) : []; }
  function campoValido(id) { var c = CAMPOS(); return c.some(function (x) { return x.id === id; }) ? id : (c[0] && c[0].id); }
  var LS_KEY = 'sisifo_sesion';
  var DOMINIO_SUP = 'suplentes.invalid';   // los suplentes entran con usuario; Supabase Auth necesita un correo
  var NOMBRE = CFG.NOMBRE_APP || 'Sísifo';

  // Lo que trae la URL al volver de un correo (confirmar cuenta o recuperar contraseña).
  // Se lee antes de crear el cliente, porque Supabase limpia la dirección al procesarla.
  var HASH = (function () {
    var h = {};
    (location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) h[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    return h;
  })();
  var sb = window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_KEY && CFG.SUPABASE_KEY.indexOf('PEGAR') !== 0
    ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'sisifo_auth' } })
    : null;

  var ESTADOS = {
    P: { label: 'Asistió', short: '•' },
    F: { label: 'Faltó', short: '/' },
    R: { label: 'Retardo', short: 'R' },
    J: { label: 'Justif.', short: 'J' }
  };
  var CICLO_ASIS = { P: 'F', F: 'R', R: 'J', J: 'P' };
  var ENTREGA = { 1: { label: '✓ Entregó', cls: 'st-1' }, 0: { label: '✗ No', cls: 'st-0' }, 0.5: { label: '½ Medio', cls: 'st-05' } };
  var CICLO_ENT = { 1: 0, 0: 0.5, 0.5: 1 };

  var S = {
    token: null, user: null, groups: [], grupoId: null, data: null, auth: HASH.type === 'recovery' ? 'nueva' : 'entrar', authCorreo: '', esc: null,
    view: 'inicio', mas: null, periodoId: null, loading: false, dirty: false,
    asis: null, trab: { campo: 'TODAS', tipo: 'trabajo', editing: null }, ex: { tipo: 'trimestral', campo: 'TODAS', key: null },
    baja: null, disc: { key: null }, carga: { concepto: 'ASIS', key: null }, cal: { tab: 'TODOS' }, guia: null, admin: { users: null, sec: null }, pts: { key: null }, reco: null
  };

  var $app = document.getElementById('app');

  // ===================== Íconos (trazo de línea, mismo grosor en toda la app) =====================
  var TRAZOS = {
    lista: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    lapiz: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    examen: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
    grafica: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    cambiar: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    estrella: '<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/>',
    resultados: '<path d="m3 7 2 2 4-4"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    carpeta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    escuela: '<path d="m3 10 9-6 9 6"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/><path d="M2 20h20"/>',
    libro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    alumnos: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    calendario: '<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    bandeja: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    suplente: '<circle cx="10" cy="7.5" r="3.5"/><path d="M3 20a7 7 0 0 1 9.5-6.5"/><circle cx="17.5" cy="17" r="4"/><path d="M17.5 15v2l1.3 1.3"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    candado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    escudo: '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/><path d="m9 12 2 2 4-4"/>',
    basura: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m6 6 1 14h10l1-14"/>',
    llave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8"/><path d="m17 6 3 3"/><path d="m15 8 2 2"/>',
    compartir: '<path d="M12 3v13"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    documento: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/>',
    correo: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    casa: '<path d="m3 10.5 9-7 9 7"/><path d="M5 9v11a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9"/>',
    alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'
  };
  function ico(nombre) {
    return '<svg class="ic-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (TRAZOS[nombre] || '') + '</svg>';
  }
  // Los textos de la app aún usan emojis como marcadores; al pintar se cambian por íconos de línea.
  var EMOJI_ICONO = [['🧑‍🏫', 'suplente'], ['🏠', 'casa'], ['📋', 'lista'], ['📝', 'lapiz'], ['🧪', 'examen'], ['📊', 'grafica'], ['☰', 'menu'], ['⇄', 'cambiar'],
    ['⭐', 'estrella'], ['🧾', 'resultados'], ['🗂️', 'carpeta'], ['🏫', 'escuela'], ['📚', 'libro'], ['👧', 'alumnos'], ['📅', 'calendario'],
    ['📥', 'bandeja'], ['👤', 'usuario'], ['🔒', 'candado'], ['🔐', 'escudo'], ['🗑️', 'basura'], ['🔑', 'llave'], ['📤', 'compartir'], ['📄', 'documento'], ['✉️', 'correo'], ['⚠️', 'alerta'], ['⚠', 'alerta']];
  function conIconos(html) {
    for (var i = 0; i < EMOJI_ICONO.length; i++) {
      if (html.indexOf(EMOJI_ICONO[i][0]) >= 0) html = html.split(EMOJI_ICONO[i][0]).join(ico(EMOJI_ICONO[i][1]));
    }
    return html;
  }
  var LOGO = '<div class="logo logo-completo"><img src="marca/logo.webp" alt="Sísifo. Cada subida tiene su sentido" width="230" height="202"></div>';
  var ISOTIPO = '<div class="logo logo-iso"><img src="marca/isotipo.webp" alt="Sísifo" width="92" height="60"></div>';
  var SPLASH = '<div class="splash">' + LOGO.replace('logo logo-completo', 'logo-completo') + '<div class="spinner" role="status" aria-label="Cargando"></div></div>';

  // ===================== App nativa (Android / iPhone con Capacitor) =====================
  // Dentro de la app de las tiendas, Capacitor inyecta window.Capacitor con sus complementos nativos.
  var NATIVO = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  function nativo(nombre) { return NATIVO && window.Capacitor.Plugins ? window.Capacitor.Plugins[nombre] || null : null; }
  // Compras dentro de la app de iPhone (Apple In-App Purchase). En Android no se vende nada dentro de la app.
  var IOS = NATIVO && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios';
  var PROD_APPLE = { mensual: 'mx.sisifo.mensual', ciclo: 'mx.sisifo.ciclo' };
  var APPLE = { productos: null, cargando: false, error: '' };
  function compras() { return IOS ? nativo('NativePurchases') : null; }
  function cargarProductosApple() {
    var np = compras();
    if (!np || APPLE.productos || APPLE.cargando) return;
    APPLE.cargando = true;
    np.getProducts({ productIdentifiers: [PROD_APPLE.mensual, PROD_APPLE.ciclo] }).then(function (r) {
      APPLE.productos = {}; (r.products || []).forEach(function (p) { APPLE.productos[p.identifier] = p; });
    }, function (e) { APPLE.error = (e && e.message) || 'No se pudieron cargar los precios'; })
      .then(function () { APPLE.cargando = false; if (S.mas === 'suscripcion') render(); });
  }
  /** Manda al servidor las compras de Apple para que las confirme con Apple y active la licencia. */
  function verificarApple(ids) {
    ids = (ids || []).filter(Boolean);
    if (!ids.length) return Promise.resolve({ activas: 0 });
    return api('verificarCompraApple', { transacciones: ids }).then(function (r) {
      return api('me').then(function (u) { S.user = u; saveSession(); render(); return r; });
    });
  }
  if (IOS) setTimeout(function () {
    var np = compras();
    // Renovaciones o compras que terminan después (p. ej. "Pedir permiso para comprar")
    if (np && np.addListener) np.addListener('transactionUpdated', function (t) { if (S.user && t && t.transactionId) verificarApple([t.transactionId]).catch(function () {}); });
  }, 0);
  if (NATIVO) document.documentElement.classList.add('nativo');
  // Android no lleva efecto vidrio; la web y el iPhone sí (styles.css excluye solo .android)
  if (NATIVO && !IOS) document.documentElement.classList.add('android');
  function blobABase64(blob) {
    return new Promise(function (ok, mal) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); };
      r.onerror = function () { mal(new Error('No se pudo preparar el archivo')); };
      r.readAsDataURL(blob);
    });
  }
  /** En la app nativa no hay descargas: el archivo se guarda en la caché y se abre el menú de compartir. */
  function compartirArchivoNativo(base64, nombre, titulo) {
    var FS = nativo('Filesystem'), SH = nativo('Share');
    if (!FS || !SH) return Promise.reject(new Error('Esta versión de la app no puede compartir archivos'));
    return FS.writeFile({ path: nombre, data: base64, directory: 'CACHE' }).then(function (r) {
      return SH.share({ title: titulo || nombre, files: [r.uri], dialogTitle: 'Compartir o guardar' });
    }).catch(function (e) { if (!/cancel/i.test((e && e.message) || '')) throw e; });
  }

  // ===================== Apariencia: automático, claro u oscuro =====================
  function temaGuardado() { try { return localStorage.getItem('sisifo_tema') || 'auto'; } catch (e) { return 'auto'; } }
  function temaEfectivo() {
    var t = temaGuardado();
    if (t === 'auto') return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
    return t;
  }
  function aplicarTema() {
    var t = temaGuardado();
    if (t === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t;
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', temaEfectivo() === 'oscuro' ? '#0A1A23' : NATIVO && !IOS ? '#F7F4ED' : '#EDE6D8');
    if (window.Graficas) Graficas.usarTema(temaEfectivo());
    // Íconos de las barras del sistema según el tema (fondo claro → íconos oscuros)
    ajustarBarras();
  }
  var ultimasBarras = '';
  function ajustarBarras() {
    var barras = nativo('SystemBars');
    if (!barras) return;
    // Barras de vidrio sobre fondo crema: íconos oscuros en claro, claros en oscuro (en el escritorio no aplica)
    var oscuro = temaEfectivo() === 'oscuro';
    var arriba = oscuro ? 'DARK' : 'LIGHT', abajo = arriba;
    if (arriba + abajo === ultimasBarras) return;
    ultimasBarras = arriba + abajo;
    try {
      barras.setStyle({ style: arriba, bar: 'StatusBar' });
      barras.setStyle({ style: abajo, bar: 'NavigationBar' });
    } catch (e) { /* versión sin SystemBars */ }
  }
  aplicarTema();
  // Efecto vidrio (web e iPhone; Android no): 'si' (Encendido) pide el desenfoque y 'no' (Apagado) pone .sin-desenfoque,
  // sin importar nada más. 'auto' (Automático) lo quita si no hay soporte, si el equipo pide menos
  // transparencia o menos movimiento, o si va lento al desplazar. Aun con Encendido, si no hay soporte,
  // styles.css usa las superficies casi opacas.
  function vidrioGuardado() { try { return localStorage.getItem('sisifo_vidrio') || 'auto'; } catch (e) { return 'auto'; } }
  var MENOS_EFECTOS = window.matchMedia ? ['(prefers-reduced-transparency: reduce)', '(prefers-reduced-motion: reduce)']
    .map(function (q) { return window.matchMedia(q); }) : [];
  function soportaDesenfoque() {
    return !!(window.CSS && CSS.supports && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)')));
  }
  // Se recuerda solo mientras siga abierta la pestaña o la app: un tropiezo pasajero no lo apaga para siempre
  var equipoLento = false;
  try { equipoLento = sessionStorage.getItem('sisifo_vidrio_lento') === '1'; } catch (e) { /* sin almacenamiento */ }
  function vidrioApagado() {
    var v = vidrioGuardado();
    if (v !== 'auto') return v === 'no';
    return equipoLento || !soportaDesenfoque() || MENOS_EFECTOS.some(function (m) { return m.matches; });
  }
  function aplicarVidrio() { if (!NATIVO || IOS) document.documentElement.classList.toggle('sin-desenfoque', vidrioApagado()); }
  aplicarVidrio();
  MENOS_EFECTOS.forEach(function (m) {
    if (m.addEventListener) m.addEventListener('change', aplicarVidrio); else if (m.addListener) m.addListener(aplicarVidrio);
  });
  // Rendimiento: en Automático y con desenfoque, mide cuánto tarda cada fotograma mientras se desplaza.
  // Muestra = 60 fotogramas; es lenta si 15 o más (25 %) pasan de 40 ms (menos de 25 por segundo; el ahorro
  // de batería del iPhone, a 33 ms, no cuenta). Con 2 muestras lentas seguidas se quita el desenfoque.
  function vigilarRendimiento() {
    var midiendo = false, ultimoScroll = 0, antes = 0, total = 0, lentos = 0, muestrasLentas = 0;
    function toca() { return !equipoLento && vidrioGuardado() === 'auto' && !vidrioApagado(); }
    function fotograma(ahora) {
      var t = ahora - antes;
      antes = ahora;
      // Más de 1 s es una pausa (pestaña oculta, equipo suspendido), no un fotograma lento
      if (t > 0 && t < 1000) { total++; if (t > 40) lentos++; }
      if (total === 60) {
        muestrasLentas = lentos >= 15 ? muestrasLentas + 1 : 0;
        total = lentos = 0;
        if (muestrasLentas === 2) {
          equipoLento = true;
          try { sessionStorage.setItem('sisifo_vidrio_lento', '1'); } catch (e) { /* sin almacenamiento */ }
          aplicarVidrio();
        }
      }
      if (toca() && performance.now() - ultimoScroll < 200) requestAnimationFrame(fotograma); else midiendo = false;
    }
    window.addEventListener('scroll', function () {
      ultimoScroll = performance.now();
      if (midiendo || !toca()) return;
      midiendo = true; antes = ultimoScroll;
      requestAnimationFrame(fotograma);
    }, { passive: true, capture: true });
  }
  if (!NATIVO || IOS) vigilarRendimiento();
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var alCambiar = function () { if (temaGuardado() === 'auto') { aplicarTema(); if (S.token && S.user) render(); } };
    if (mq.addEventListener) mq.addEventListener('change', alCambiar); else if (mq.addListener) mq.addListener(alCambiar);
  }

  // ===================== Utilidades =====================
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function addDays(f, n) { var d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fmtDate(f) { if (!f) return ''; var d = new Date(f + 'T12:00:00'); return DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()]; }
  function textoFecha(f) { return f ? fmtDate(f) + ' ' + f.slice(0, 4) : 'Elegir día'; }
  // Botón + campo oculto: en iPhone un <input type="date"> abre además el calendario del sistema.
  function campoFecha(valor, attrs) {
    return '<button type="button" class="btn grow" data-act="fecha-abrir">' + esc(textoFecha(valor)) + '</button><input type="hidden" value="' + valor + '" ' + attrs + '>';
  }
  // Botón «?»: la explicación que no hace falta ver siempre. Los avisos que evitan errores se quedan visibles.
  function ayuda(texto, titulo) {
    return '<button type="button" class="ayuda-btn" data-act="ayuda" data-t="' + esc(titulo || 'Ayuda') + '" data-x="' + esc(texto) + '" aria-label="Ayuda: ' + esc(titulo || '') + '">?</button>';
  }
  function fmt1(n) { return n == null || isNaN(n) ? '—' : (Math.round(n * 10) / 10).toFixed(1); }
  function nivel(c) { if (c == null) return ''; c = Calc.redondear(c); return c < 6.5 ? 'g-bajo' : c < 9 ? 'g-medio' : 'g-alto'; } // mismo número que se muestra
  function gradeHtml(c) { return '<span class="g ' + nivel(c) + '">' + fmt1(c) + '</span>'; }
  /** Calificación de boleta: la entera es la oficial y el decimal queda chico de referencia; sin cerrar, el decimal y «pendiente».
   *  La etiqueta «pendiente» solo sale cuando el trimestre ya tiene alguna boleta cerrada (para no llenar de avisos a quien no la usa). */
  function boletaHtml(x, hay) {
    if (x.oficial != null) return '<span class="g ' + nivel(x.oficial) + '">' + x.oficial + '</span>' + (x.cal != null ? '<small class="ref-dec" title="Calculado">' + fmt1(x.cal) + '</small>' : '');
    return gradeHtml(x.cal) + (hay && x.cal != null ? '<small class="pend">pendiente</small>' : '');
  }
  function promBoletaHtml(f, hay) {
    if (f.promedioOficial != null) return '<span class="g ' + nivel(f.promedioOficial) + '">' + fmt1(f.promedioOficial) + '</span>' + (f.promedio != null ? '<small class="ref-dec" title="Calculado">' + fmt1(f.promedio) + '</small>' : '');
    return gradeHtml(f.promedio) + (hay && f.promedio != null ? '<small class="pend">pendiente</small>' : '');
  }
  function campoNombre(id) { var c = CAMPOS().filter(function (x) { return x.id === id; })[0]; return c ? c.nombre : ''; }
  function alumnosActivos() { return S.data ? S.data.alumnos.filter(function (a) { return a.activo; }) : []; }

  // ===== Orden visible de la lista =====
  // Solo cambia cómo se ve y en qué orden se captura o se pega. El nombre guardado, el número de lista (num), el ID, los
  // cálculos, las exportaciones y la API no cambian nunca. La preferencia vive solo en este dispositivo, por cuenta y grupo.
  var ORDENES_LISTA = [['num', 'Número de lista'], ['apellido', 'Por apellidos'], ['nombre', 'Por nombres']];
  function claveOrdenLista() { return 'sisifo_orden|' + (uidActual() || '') + '|' + (S.grupoId || ''); }
  function ordenLista() {
    try { var v = localStorage.getItem(claveOrdenLista()); return v === 'apellido' || v === 'nombre' ? v : 'num'; } catch (e) { return 'num'; }
  }
  function guardarOrdenLista(v) {
    try { if (v === 'num') localStorage.removeItem(claveOrdenLista()); else localStorage.setItem(claveOrdenLista(), v); } catch (e) { /* sin almacenamiento: se queda el orden oficial */ }
  }
  function vistaLista(alumnos) { return Lista.ordenarVista(alumnos, ordenLista(), S.data ? S.data.grupo.formatoNombre : null); }
  /** Alumnos activos en el orden en que se ven. La misma lista alimenta la captura y el pegado por renglón. */
  function alumnosVisibles() { return vistaLista(alumnosActivos()).lista; }
  /** Cómo se escribe este alumno en pantalla (el nombre guardado no cambia). */
  function nombreVis(a) { return Lista.ordenarVista([a], ordenLista(), S.data ? S.data.grupo.formatoNombre : null).nombres[a.id]; }
  function filasVisibles(filas) {
    var v = vistaLista(filas.map(function (f) { return f.alumno; })), pos = {};
    v.lista.forEach(function (a, i) { pos[a.id] = i; });
    return filas.slice().sort(function (x, y) { return pos[x.alumno.id] - pos[y.alumno.id]; });
  }
  function periodo() { return S.data && S.data.periodos.filter(function (p) { return p.id === S.periodoId; })[0]; }
  function periodoDeFecha(f) { return S.data.periodos.filter(function (p) { return f >= p.inicio && f <= p.fin; })[0]; }

  // ===================== Suplente (acceso temporal) =====================
  function esSup() { return !!(S.user && S.user.rol === 'suplente'); }
  function SUP() { return esSup() ? (S.user.suplencia || { permisos: {} }) : null; }
  /** ¿El usuario puede hacer esto? La maestra titular y el admin siempre; el suplente según lo que le dieron. */
  function puede(k) { return !esSup() || !!SUP().permisos[k]; }
  function fechaEditable(f) { var s = SUP(); return !s || s.permisos.fueraPeriodo || (f >= s.desde && f <= s.hasta); }
  function periodoEditable(p) { var s = SUP(); return !s || s.permisos.fueraPeriodo || !!(p && !(p.fin < s.desde || p.inicio > s.hasta)); }
  /** Envuelve una vista en modo "solo ver" para el suplente cuando está fuera de sus fechas. */
  function soloVer(ro, html, motivo) {
    if (!ro) return html;
    var s = SUP();
    return '<div class="solo-lectura"><div class="banner info small">🔒 Solo puedes ver: ' + (motivo || 'está fuera de tu periodo de suplencia') + ' (' + esc(fmtDate(s.desde)) + ' – ' + esc(fmtDate(s.hasta)) + ').</div>' + html + '</div>';
  }
  var VISTA_PERMISO = { asistencia: 'asistencia', trabajos: 'trabajos', examenes: 'examenes', calificaciones: 'calificaciones', alumno: 'calificaciones' };
  function primeraVista() { return 'inicio'; }

  function toast(msg, isError) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast' + (isError ? ' error' : ''); t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, isError ? 4500 : 2200);
  }

  function openModal(html) { document.getElementById('modal-card').innerHTML = conIconos(html); document.getElementById('modal').hidden = false; programarHistorial(); }
  function closeModal() {
    document.getElementById('modal').hidden = true;
    programarHistorial();
    if (Q.refrescar[S.grupoId]) setTimeout(despuesDeEnviar, 0);
  }
  document.getElementById('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });
  // Al cancelar una ventana propia no se vuelve a pintar: aquí se retoma el refresco que haya quedado apuntado
  document.addEventListener('dlg-cancelado', function () { if (Q.refrescar[S.grupoId]) setTimeout(despuesDeEnviar, 0); });

  // Acción que se está atendiendo (clic, cambio o Atrás). Si hay cambios sin guardar, confirmLeave() la detiene,
  // pregunta con el diálogo propio y, si se elige salir, la vuelve a hacer ya sin cambios pendientes.
  var accionActual = null;
  function confirmLeave() {
    if (!S.dirty) return true;
    var repetir = accionActual;
    Dlg.confirmar({ titulo: 'Tienes cambios sin guardar', texto: 'Si sales ahora, se pierde lo que no has guardado.', no: 'Seguir editando', si: 'Salir sin guardar', peligro: true, sinHistorial: Hist.adelante })
      .then(function (salir) { if (salir) { S.dirty = false; if (repetir) repetir(); } });
    return false;
  }
  window.addEventListener('beforeunload', function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ===================== API =====================
  /** Token vigente de la sesión (supabase-js lo renueva solo antes de que caduque). */
  /** Si la sesión venció y no hay buena señal, Supabase reintenta renovarla hasta ~30 s: aquí se espera menos. */
  function sesionConLimite(ms) {
    return Promise.race([sb.auth.getSession(), new Promise(function (ok) { setTimeout(function () { ok({ data: { session: null }, error: errorRed(), tarde: true }); }, ms); })]);
  }
  function tokenActual() {
    if (!sb) return Promise.resolve(null);
    return sesionConLimite(10000).then(function (r) {
      var s = r.data && r.data.session;
      if (!s && r.error && esErrorRed(r.error)) { var e = new Error('Sin conexión con el servidor'); e.red = true; throw e; }
      S.token = s ? s.access_token : null;
      if (S.token) S.modoLocal = false;
      return S.token;
    });
  }

  var TIEMPO_API = 20000;   // ms: si el servidor no responde, se trata como falta de conexión (la captura queda en la cola)
  function errorRed() { var e = new Error('Sin conexión con el servidor'); e.red = true; return e; }
  /** Llama a la API. Los errores traen .red (sin conexión), .auth (hay que volver a entrar) o .choque. */
  function apiCruda(action, payload, extra, ms) {
    if (ms === undefined) ms = TIEMPO_API;   // sin límite explícito: nunca esperar para siempre
    if (!CFG.API_URL || CFG.API_URL.indexOf('http') !== 0) return Promise.reject(new Error('Falta configurar API_URL en config.js'));
    if (navigator.onLine === false) return Promise.reject(errorRed());
    return tokenActual().then(function (token) {
      var body = Object.assign({ action: action, token: token || '', payload: payload || {} }, extra || {});
      var ctl = window.AbortController ? new AbortController() : null, t = ctl && ms ? setTimeout(function () { ctl.abort(); }, ms) : null;
      return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .catch(function () { throw errorRed(); })
        .finally(function () { if (t) clearTimeout(t); });
    }).then(function (j) {
      if (!j.ok) { var e = new Error(j.error || 'Error'); e.api = true; e.auth = !!j.auth; e.choque = !!j.choque; e.lectura = !!j.lectura; throw e; }
      return j.data;
    });
  }

  function api(action, payload, extra) {
    // Solo lectura: ni se intenta (el servidor lo rechazaría); se avisa con calma.
    if (enLectura() && ESCRITURAS_CON_LICENCIA.indexOf(action) >= 0) { avisoLectura(); return Promise.reject(errorLectura()); }
    if (archivado() && action !== 'saveGroup' && ESCRITURAS_CON_LICENCIA.indexOf(action) >= 0) return Promise.reject(new Error(MSJ_ARCHIVADO));
    return apiCruda(action, payload, extra).catch(function (e) {
      if (e.auth) { cerrarSesion(); render(); }
      if (e.lectura) { marcarLectura(); avisoLectura(); render(); }
      throw e;
    });
  }

  // ===================== Avisos de errores =====================
  // Cuando la app falla por un error de programación (window.onerror / promesa rechazada sin atender), avisa a
  // la API (reportarError) para que Daniel se entere en el resumen diario. NUNCA se manda nada de alumnos:
  // solo el mensaje técnico del navegador (recortado), el archivo:línea y la versión. Los errores que vienen de
  // la API (traen mensajes para la maestra, a veces con nombres) y los de falta de conexión NO se reportan.
  // Sin conexión o sin sesión se descarta: no se encola. Igual en navegador y en las apps de tiendas.
  var VERSION_APP = (NATIVO ? (IOS ? 'ios' : 'android') : 'web') + '-69';   // el número va con CACHE de sw.js
  var AVISOS = { enviados: 0, vistos: {} };
  function avisarError(origen, mensaje, donde) {
    try {
      if (!sb || !S.token || navigator.onLine === false) return;
      mensaje = String(mensaje || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (!mensaje || /^Script error\.?$|ResizeObserver loop/.test(mensaje)) return;
      var clave = origen + mensaje;
      if (AVISOS.vistos[clave] || AVISOS.enviados >= 5) return;   // el mismo error una vez, y pocos por sesión
      AVISOS.vistos[clave] = true; AVISOS.enviados++;
      apiCruda('reportarError', { accion: origen, mensaje: donde ? mensaje + ' @ ' + donde : mensaje, version: VERSION_APP }, null, 8000)
        .catch(function () { /* sin conexión o con error: se descarta */ });
    } catch (e) { /* avisar nunca debe causar otro error */ }
  }
  window.addEventListener('error', function (ev) {
    // Errores de carga de imágenes o scripts llegan sin .message (ev.target); no son de programación.
    if (!ev || !ev.message) return;
    var archivo = String(ev.filename || '').split('?')[0].split('/').pop();
    avisarError('window.onerror', ev.message, archivo ? archivo + ':' + (ev.lineno || 0) + ':' + (ev.colno || 0) : '');
  });
  window.addEventListener('unhandledrejection', function (ev) {
    var r = ev && ev.reason;
    if (r && (r.api || r.red || r.auth || r.choque || r.lectura)) return;
    avisarError('unhandledrejection', r && r.message ? r.message : r, '');
  });

  function busy(btn, promise, okMsg) {
    var txt = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    return promise.then(function (r) {
      if (okMsg) toast(okMsg);
      return r;
    }).catch(function (e) { if (!e.lectura) toast(e.message, true); throw e; })
      .finally(function () { if (btn) { btn.disabled = false; btn.textContent = txt; } });
  }

  // La sesión (tokens) la guarda supabase-js; aquí solo el usuario y el último grupo, para arrancar rápido.
  function saveSession() { try { localStorage.setItem(LS_KEY, JSON.stringify({ user: S.user, grupoId: S.grupoId })); } catch (e) { /* sin almacenamiento */ } }
  function clearSession() { S.preGrupos = null; S.preGrupo = null; S.groupsLoaded = false; S.token = null; S.user = null; S.data = null; S.grupoId = null; S.dirty = false; S.admin = { users: null, sec: null }; S.reco = null; try { localStorage.removeItem(LS_KEY); } catch (e) { /* nada */ } }
  /** Cierra la sesión en este dispositivo (sin esperar al servidor). */
  function cerrarSesion() { clearSession(); if (sb) sb.auth.signOut({ scope: 'local' }).catch(function () {}); }

  function loadGroups() {
    var pet = S.preGrupos || api('listGroups');
    S.preGrupos = null;
    return pet.then(function (g) {
      DB.set('grupos:' + uidActual(), g).catch(function () {});
      return g;
    }, function (e) {
      if (!esErrorRed(e)) throw e;
      return DB.get('grupos:' + uidActual()).then(function (g) { if (!g) throw e; return g; });
    }).then(function (g) {
      S.groups = g; S.groupsLoaded = true;
      var visibles = g.filter(function (x) { return x.activo; });
      if (S.grupoId && !g.some(function (x) { return x.id === S.grupoId; })) S.grupoId = null;
      if (!S.grupoId && visibles.length === 1) S.grupoId = visibles[0].id;
    });
  }

  function loadGroupData(silent) {
    if (!S.grupoId) return Promise.resolve();
    if (!silent) { S.loading = true; render(); }
    var gid = S.grupoId;
    var pet = S.preGrupo && S.preGrupo.gid === gid ? S.preGrupo.p : api('getGroupData', { grupoId: gid });
    S.preGrupo = null;
    var fresco = true;   // false si se muestra la copia guardada en el celular porque no hubo red: no es un refresco nuevo
    return pet.then(function (d) {
      DB.set(claveGrupo(gid), d).catch(function () {});
      ultimaCarga[gid] = Date.now();
      return d;
    }, function (e) {
      if (!esErrorRed(e)) throw e;
      Q.sinRed = true; fresco = false;
      return DB.get(claveGrupo(gid)).then(function (d) { if (!d) throw new Error('Sin conexión, y este grupo todavía no se ha abierto en este celular'); return d; });
    }).then(function (d) {
      if (gid !== S.grupoId) return false;
      ponerDatos(d, gid);
      S.loading = false;
      if (!silent) { S.asis = null; S.ex.key = null; S.disc.key = null; S.carga.key = null; }
      render();
      return fresco;
    }).catch(function (e) { S.loading = false; toast(e.message, true); render(); return false; });
  }

  function refresh() { return loadGroupData(true); }

  // ----- Refresco silencioso: trae lo que cambió en otro dispositivo sin estorbar -----
  var refrescando = {};     // por grupo: true mientras se está pidiendo
  var ultimaCarga = {};     // por grupo: cuándo llegaron sus datos del servidor
  /** true si volver a pintar podría borrar algo a medias (captura, formulario o ventana abierta). */
  function pantallaOcupada() {
    if (S.dirty || S.loading || S.trab.editing) return true;
    if (S.auth === 'nueva' || !S.user.aceptoAviso || S.user.completarNombre) return true;
    // En "Más" y "Mis grupos" hay formularios que no marcan S.dirty
    if (S.view === 'mas' || S.view === 'grupos') return true;
    if (!document.getElementById('modal').hidden || Dlg.abierto()) return true;
    var f = document.activeElement;
    return !!(f && $app.contains(f) && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName));
  }
  /** Si no se puede aplicar ahora, queda apuntado en Q.refrescar y se hace en un render posterior. Los errores no se avisan. */
  function refrescarSilencioso() {
    var gid = S.grupoId;
    if (!gid || !S.user || !S.data) return Promise.resolve();
    Q.refrescar[gid] = true;
    // Sin conexión queda apuntado; al volver la red, enviarCola() lo retoma
    if (refrescando[gid] || navigator.onLine === false || pantallaOcupada()) return Promise.resolve();
    Q.refrescar[gid] = false;
    refrescando[gid] = true;
    var version = Q.version, uid = uidActual();
    return apiCruda('getGroupData', { grupoId: gid }, null, 15000).then(function (d) {
      delete refrescando[gid];
      if (gid !== S.grupoId || uid !== uidActual()) return;
      // Mientras llegaba hubo una captura, un envío u otra carga: la respuesta puede ser vieja
      if (version !== Q.version) { Q.refrescar[gid] = true; setTimeout(despuesDeEnviar, 0); return; }
      DB.set(claveGrupo(gid), d).catch(function () {});
      if (pantallaOcupada()) { Q.refrescar[gid] = true; return; }
      ultimaCarga[gid] = Date.now(); Q.sinRed = false;
      ponerDatos(d, gid);
      if (S.asis) ensureAsis(S.asis.fecha);
      S.ex.key = null; S.disc.key = null; S.pts.key = null; S.carga.key = null;
      render();
    }).catch(function (e) {
      delete refrescando[gid];
      if (e.auth && uid === uidActual() && estadoCola().pend) { Q.sinSesion = true; pintarCola(); }
    });
  }

  function ponerDatos(d, gid) {
    Q.version++;
    if (!d.boleta) d.boleta = [];   // servidores o copias guardadas anteriores al cierre de boleta
    S.data = aplicarCola(d, gid);
    if (!S.periodoId || !d.periodos.some(function (p) { return p.id === S.periodoId; })) {
      var iniciados = d.periodos.filter(function (x) { return x.inicio <= today(); });
      var p = periodoDeFecha(today()) || iniciados[iniciados.length - 1] || d.periodos[0];
      S.periodoId = p ? p.id : null;
    }
  }

  /**
   * Al volver a abrir la app con sesión: pide al mismo tiempo los grupos y los datos del último grupo
   * (antes iban uno tras otro: me → listGroups → getGroupData) y, mientras llegan, enseña la copia
   * que quedó en el celular. Con red lenta, la maestra ve su grupo al instante en lugar de "Cargando grupo…".
   */
  function adelantarArranque() {
    if (!S.user || !S.token) return;
    S.preGrupos = api('listGroups'); S.preGrupos.catch(function () {});
    var gid = S.grupoId;
    if (!gid) return;
    S.preGrupo = { gid: gid, p: api('getGroupData', { grupoId: gid }) }; S.preGrupo.p.catch(function () {});
    cargarCola().then(function () { return DB.get(claveGrupo(gid)); }).then(function (d) {
      if (!d || S.data || gid !== S.grupoId) return;
      ponerDatos(d, gid);
      render();
    }).catch(function () {});
  }

  // ===================== Sin conexión: datos en el celular y cola de envíos =====================
  // Lo que se captura (asistencia, trabajos, exámenes, disciplina y otros conceptos) se guarda primero en el
  // celular (IndexedDB) y se aplica en pantalla; luego se manda al servidor en orden. Si no hay señal, se queda
  // en la cola —aunque cierren la app o apaguen el celular— y se sube sola al volver la conexión.
  // Cada envío lleva un idEnvio (si llega dos veces, la API no lo repite), la hora de captura y "leidoEn"
  // (cuándo se cargaron los datos), para que la API avise si alguien más cambió lo mismo después (choque).
  var DB = (function () {
    var abierta = null;
    function db() {
      if (!abierta) abierta = new Promise(function (ok, mal) {
        if (!window.indexedDB) return mal(new Error('Este navegador no permite guardar datos'));
        var r = indexedDB.open('sisifo', 1);
        r.onupgradeneeded = function () {
          var d = r.result;
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
          if (!d.objectStoreNames.contains('cola')) d.createObjectStore('cola', { keyPath: 'id' });
        };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { abierta = null; mal(r.error); };
      });
      return abierta;
    }
    function op(almacen, modo, f) {
      return db().then(function (d) {
        return new Promise(function (ok, mal) {
          var t = d.transaction(almacen, modo), res;
          var q = f(t.objectStore(almacen));
          if (q) q.onsuccess = function () { res = q.result; };
          t.oncomplete = function () { ok(res); };
          t.onerror = t.onabort = function () { mal(t.error || new Error('No se pudo guardar en el celular')); };
        });
      });
    }
    return {
      get: function (k) { return op('kv', 'readonly', function (s) { return s.get(k); }).catch(function () { return undefined; }); },
      set: function (k, v) { return op('kv', 'readwrite', function (s) { s.put(v, k); }); },
      cola: function () { return op('cola', 'readonly', function (s) { return s.getAll(); }).catch(function () { return []; }); },
      poner: function (it) { return op('cola', 'readwrite', function (s) { s.put(it); }); },
      quitar: function (id) { return op('cola', 'readwrite', function (s) { s.delete(id); }).catch(function () {}); },
      /** Borra las copias guardadas cuyo nombre empieza con alguno de los prefijos. */
      borrar: function (prefijos) {
        return op('kv', 'readwrite', function (s) {
          var q = s.openCursor();
          q.onsuccess = function () { var c = q.result; if (!c) return; if (prefijos.some(function (p) { return String(c.key).indexOf(p) === 0; })) c.delete(); c.continue(); };
        }).catch(function () {});
      }
    };
  })();

  var Q = { items: [], seq: 0, corriendo: null, otraVez: false, sinRed: false, sinSesion: false, cargada: false, sinDisco: false, refrescar: {}, version: 0 };

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function uidActual() { return S.user ? (S.user.id || S.user.correo || S.user.usuario) : null; }
  function claveGrupo(gid) { return 'grupo:' + uidActual() + ':' + gid; }
  function esErrorRed(e) { return !!e && (e.red === true || /failed to fetch|networkerror|network request|load failed|retryable/i.test((e.name || '') + ' ' + (e.message || ''))); }
  function misItems(gid) { var u = uidActual(); return Q.items.filter(function (x) { return x.uid === u && (!gid || x.grupoId === gid); }); }

  /** Cómo se ve en pantalla cada cambio antes de llegar al servidor (y se vuelve a aplicar sobre datos nuevos). */
  var LOCAL = {
    saveAttendance: function (d, p) {
      d.asistencia = d.asistencia.filter(function (r) { return r[0] !== p.fecha; }).concat(p.registros.map(function (r) { return [p.fecha, r.alumnoId, r.estado]; }));
      d.diasSinClase = d.diasSinClase.filter(function (x) { return x.fecha !== p.fecha; });
    },
    setDaySinClase: function (d, p) {
      d.diasSinClase = d.diasSinClase.filter(function (x) { return x.fecha !== p.fecha; });
      if (p.motivo) {
        d.diasSinClase.push({ fecha: p.fecha, motivo: p.motivo });
        d.asistencia = d.asistencia.filter(function (r) { return r[0] !== p.fecha; });
      }
    },
    saveActivity: function (d, p) {
      var a = p.actividad;
      var previa = d.actividades.filter(function (x) { return x.id === a.id; })[0];
      d.actividades = d.actividades.filter(function (x) { return x.id !== a.id; }).concat([{ id: a.id, campo: a.campo, fecha: a.fecha, titulo: a.titulo, modalidad: a.modalidad || (previa && previa.modalidad) || 'entrega', tipo: a.tipo || (previa && previa.tipo) || 'trabajo' }]);
      if (p.registros) d.entregas = d.entregas.filter(function (r) { return r[0] !== a.id; }).concat(p.registros.map(function (r) { return [a.id, r.alumnoId, r.valor]; }));
    },
    deleteActivity: function (d, p) {
      d.actividades = d.actividades.filter(function (x) { return x.id !== p.actividadId; });
      d.entregas = d.entregas.filter(function (r) { return r[0] !== p.actividadId; });
    },
    saveExam: function (d, p, it) {
      var x = p.examen, per = x.tipo === 'diagnostico' ? Calc.periodoDiag(d, x.periodoId) : x.periodoId;
      var ex = d.examenes.filter(function (e) { return e.tipo === x.tipo && e.campo === x.campo && (e.periodoId || '') === per; })[0];
      if (!ex) { ex = { id: 'local-' + it.id, tipo: x.tipo, periodoId: per, campo: x.campo, reactivos: x.reactivos }; d.examenes.push(ex); }
      ex.reactivos = x.reactivos;
      d.resultados = d.resultados.filter(function (r) { return r[0] !== ex.id; }).concat(p.resultados.map(function (r) { return [ex.id, r.alumnoId, r.aciertos]; }));
    },
    deleteExam: function (d, p) {
      d.examenes = d.examenes.filter(function (e) { return e.id !== p.examenId; });
      d.resultados = d.resultados.filter(function (r) { return r[0] !== p.examenId; });
    },
    saveDisciplina: function (d, p) {
      d.disciplina = d.disciplina.filter(function (r) { return r[0] !== p.periodoId; })
        .concat(p.registros.filter(function (r) { return r.puntos != null; }).map(function (r) { return [p.periodoId, r.alumnoId, r.puntos]; }));
    },
    saveBoleta: function (d, p) {
      var ids = {}; p.registros.forEach(function (r) { ids[r.alumnoId + '|' + r.campo] = 1; });
      d.boleta = (d.boleta || []).filter(function (r) { return !(r[0] === p.periodoId && ids[r[1] + '|' + r[2]]); })
        .concat(p.registros.filter(function (r) { return r.nota != null || r.observacion; }).map(function (r) { return [p.periodoId, r.alumnoId, r.campo, r.nota == null ? null : r.nota, r.observacion || '']; }));
    },
    saveComponenteNotas: function (d, p) {
      var ids = {}; p.registros.forEach(function (r) { ids[r.alumnoId] = 1; });
      d.componenteNotas = (d.componenteNotas || []).filter(function (r) { return !(r[0] === p.periodoId && r[1] === p.campo && r[2] === p.clave && ids[r[3]]); })
        .concat(p.registros.filter(function (r) { return r.nota != null; }).map(function (r) { return [p.periodoId, p.campo, p.clave, r.alumnoId, r.nota]; }));
    },
    savePuntos: function (d, p) {
      var m = p.materia || '';
      d.puntos = d.puntos.filter(function (r) { return !(r[0] === p.periodoId && r[1] === p.concepto && (r[2] || '') === m); })
        .concat(p.registros.filter(function (r) { return r.valor != null; }).map(function (r) { return [p.periodoId, p.concepto, m, r.alumnoId, r.valor]; }));
    }
  };
  function aplicarCola(d, gid) {
    misItems(gid).forEach(function (it) { try { LOCAL[it.accion](d, it.payload, it); } catch (e) { /* un cambio que ya no aplica no rompe la pantalla */ } });
    return d;
  }

  function cargarCola() {
    if (Q.cargada) return Promise.resolve();
    return DB.cola().then(function (l) {
      var ya = {}; Q.items.forEach(function (x) { ya[x.id] = 1; });
      Q.items = Q.items.concat((l || []).filter(function (x) { return !ya[x.id]; })).sort(function (a, b) { return a.n - b.n; });
      Q.cargada = true;
    });
  }
  function persistir(it) {
    return DB.poner(it).catch(function () {
      if (!Q.sinDisco) { Q.sinDisco = true; toast('Este navegador no deja guardar en el celular: no cierres la app hasta que se suban tus cambios', true); }
    });
  }
  function sacarDeCola(it) { Q.items = Q.items.filter(function (x) { return x !== it; }); return DB.quitar(it.id); }

  /**
   * Guarda una captura: la aplica en pantalla, la deja en la cola del celular y trata de subirla.
   * Si hay otra pendiente del mismo conjunto (el mismo día, la misma actividad…), la nueva la reemplaza.
   */
  function guardarCaptura(btn, accion, payload, clave, desc, okMsg) {
    if (enLectura()) { avisoLectura(); return new Promise(function () {}); }   // no se guarda; el formulario se queda como está
    if (archivado()) { toast(MSJ_ARCHIVADO, true); return new Promise(function () {}); }   // grupo archivado: tampoco entra a la cola sin conexión
    payload.leidoEn = S.data && S.data.leidoEn;
    var it = { id: uuid(), n: Date.now() * 1000 + (Q.seq++ % 1000), uid: uidActual(), grupoId: payload.grupoId, accion: accion, payload: payload, clave: clave, desc: desc, capturadoEn: new Date().toISOString(), estado: 'pendiente' };
    misItems().filter(function (x) { return x.clave === clave && x !== Q.enVuelo; }).forEach(sacarDeCola);
    LOCAL[accion](S.data, payload, it);
    Q.items.push(it);
    Q.version++;
    // La pantalla sigue de inmediato; el aviso llega cuando se sabe si subió
    return persistir(it).then(function () {
      pintarCola();
      enviarCola().then(function () {
        // Si la cola ya estaba en marcha, puede que esta captura haya quedado para la siguiente vuelta
        if (Q.items.indexOf(it) >= 0 && it.estado === 'pendiente' && !Q.sinRed && !Q.sinSesion) return enviarCola();
      }).then(function () {
        if (Q.items.indexOf(it) < 0) toast(okMsg);
        else if (it.estado === 'pendiente') toast(Q.sinSesion ? 'Guardado en este celular. Vuelve a entrar para subirlo' : 'Sin conexión: quedó guardado en este celular y se subirá solo');
        else { toast(it.estado === 'choque' ? 'Alguien más cambió esto. Revisa los cambios por subir' : it.error, true); abrirCola(); }
      });
    });
  }

  /** Manda la cola en orden, uno por uno. Se detiene si no hay red o si hay que volver a entrar. */
  function enviarCola() {
    if (Q.corriendo) { Q.otraVez = true; return Q.corriendo; }
    if (!uidActual()) return Promise.resolve();
    Q.sinSesion = false;
    var siguiente = function () {
      var it = misItems().filter(function (x) { return x.estado === 'pendiente'; })[0];
      if (!it) return Promise.resolve();
      Q.enVuelo = it;
      return apiCruda(it.accion, it.payload, { idEnvio: it.id, capturadoEn: it.capturadoEn }, 25000).then(function () {
        Q.enVuelo = null; Q.sinRed = false; Q.refrescar[it.grupoId] = true; Q.version++;
        return sacarDeCola(it).then(function () { pintarCola(); return siguiente(); });
      }, function (e) {
        Q.enVuelo = null;
        if (esErrorRed(e)) { Q.sinRed = true; return; }
        if (e.auth) { Q.sinSesion = true; return; }
        Q.sinRed = false;
        if (e.lectura) marcarLectura();
        it.estado = e.choque ? 'choque' : 'error'; it.error = e.message;
        return persistir(it).then(siguiente);
      });
    };
    Q.corriendo = siguiente().then(function () {
      Q.corriendo = null; pintarCola();
      if (Q.otraVez) { Q.otraVez = false; if (!Q.sinRed && !Q.sinSesion) return enviarCola(); }
      despuesDeEnviar();
    }, function () { Q.corriendo = null; pintarCola(); });
    return Q.corriendo;
  }

  /** Cuando ya se subió todo lo del grupo abierto, se recargan sus datos (ids del servidor, cambios de otros). */
  function despuesDeEnviar() {
    var g = S.grupoId;
    if (!g || !Q.refrescar[g] || misItems(g).some(function (x) { return x.estado === 'pendiente'; })) return;
    refrescarSilencioso();   // si hay algo a medias, se hace en un render posterior
  }

  function estadoCola() {
    var l = misItems();
    return { pend: l.filter(function (x) { return x.estado === 'pendiente'; }).length, malos: l.filter(function (x) { return x.estado !== 'pendiente'; }).length, total: l.length };
  }
  function htmlCola() {
    var e = estadoCola(), cls, txt;
    if (e.malos) { cls = 'mal'; txt = '⚠️ ' + (e.malos === 1 ? 'Un cambio necesita' : e.malos + ' cambios necesitan') + ' tu revisión'; }
    else if (e.pend) {
      cls = 'pend';
      txt = (Q.sinSesion ? 'Vuelve a entrar para subir ' : Q.sinRed ? 'Sin conexión · ' : 'Subiendo ') + (e.pend === 1 ? '1 cambio' : e.pend + ' cambios') + (Q.sinRed && !Q.sinSesion ? ' por subir' : Q.sinSesion ? '' : '…');
    } else if (Q.sinRed || S.modoLocal) { cls = 'off'; txt = 'Sin conexión · lo que guardes se sube después'; }
    else return '<div id="cola-franja" hidden></div>';
    return '<button id="cola-franja" class="cola-franja ' + cls + '" data-act="cola-ver">' + txt + (e.total ? ' <span>Ver</span>' : '') + '</button>';
  }
  /** Actualiza solo la franja (sin volver a pintar la pantalla, para no perder lo que se está escribiendo). */
  function pintarCola() {
    var el = document.getElementById('cola-franja');
    if (el) el.outerHTML = conIconos(htmlCola());
    var m = document.getElementById('cola-modal');
    if (m && !document.getElementById('modal').hidden) m.outerHTML = conIconos(htmlModalCola());
  }
  function fmtHora(isoStr) { var d = new Date(isoStr); return fmtDate(iso(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function htmlModalCola() {
    var l = misItems();
    var html = '<div id="cola-modal"><h3>Cambios por subir</h3>';
    if (!l.length) return html + '<p class="muted">Todo está subido. 🎉</p><button class="btn block" data-act="cerrar-modal">Cerrar</button></div>';
    html += '<p class="muted small">Se guardan en este celular y se suben en orden cuando hay conexión. Si borras los datos del navegador o desinstalas la app antes de que se suban, se pierden.</p>';
    html += '<div class="list">' + l.map(function (it) {
      var g = S.groups.filter(function (x) { return x.id === it.grupoId; })[0];
      var est = it.estado === 'choque' ? '<span class="cola-est mal">Choque</span>' : it.estado === 'error' ? '<span class="cola-est mal">No se pudo subir</span>' : '<span class="cola-est pend">Por subir</span>';
      var acciones = it.estado === 'choque'
        ? '<div class="row" style="margin-top:8px"><button class="btn primary" data-act="cola-forzar" data-id="' + it.id + '">Reemplazar con lo mío</button><button class="btn" data-act="cola-descartar" data-id="' + it.id + '">Quedarme con lo otro</button></div>'
        : it.estado === 'error'
          ? '<div class="row" style="margin-top:8px"><button class="btn" data-act="cola-reintentar" data-id="' + it.id + '">Reintentar</button><button class="btn danger" data-act="cola-descartar" data-id="' + it.id + '">Descartar</button></div>'
          : '';
      return '<div class="item cola-item"><div class="name"><b>' + esc(it.desc) + '</b><small>' + (g && S.groups.length > 1 ? esc(g.nombre) + ' · ' : '') + 'Guardado el ' + esc(fmtHora(it.capturadoEn)) + '</small>' +
        (it.error ? '<div class="small cola-error">' + esc(it.error) + '</div>' : '') + acciones + '</div>' + est + '</div>';
    }).join('') + '</div>';
    html += '<div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="cola-enviar">Intentar subir ahora</button><button class="btn" data-act="cerrar-modal">Cerrar</button></div></div>';
    return html;
  }
  function abrirCola() { openModal(htmlModalCola()); }

  /** Vuelve a armar los datos del grupo abierto: lo último del servidor guardado en el celular + la cola. */
  function rehacerDatos() {
    if (!S.grupoId) return Promise.resolve();
    return DB.get(claveGrupo(S.grupoId)).then(function (d) {
      if (!d) return refresh();
      S.data = aplicarCola(d, S.grupoId); S.asis = null; S.ex.key = null; S.disc.key = null; S.pts.key = null; render();
    });
  }

  /** Al regresar a la app: primero se sube lo pendiente; luego se traen los cambios de otros, si la última carga fue hace 30 s o más. */
  function alVolver() {
    var gid = S.grupoId;
    var toca = function () { return !!(gid && gid === S.grupoId && S.data && !S.loading && !refrescando[gid] && Date.now() - (ultimaCarga[gid] || 0) >= 30000); };
    if (!estadoCola().pend && !Q.corriendo) { if (toca()) refrescarSilencioso(); return; }
    // Si al subir ya se recargó el grupo, toca() da false y no se pide otra vez
    enviarCola().then(function () { if (!Q.sinRed && !Q.sinSesion && toca()) refrescarSilencioso(); });
  }

  // Cuándo intentar subir: al volver la conexión, al regresar a la app y cada 30 s si hay pendientes
  window.addEventListener('online', function () { Q.sinRed = false; enviarCola(); });
  window.addEventListener('offline', function () { Q.sinRed = true; pintarCola(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') alVolver(); });
  setInterval(function () { if (estadoCola().pend && !Q.corriendo) enviarCola(); }, 30000);

  // La app se guarda en el celular (service worker) para abrir sin internet
  if (!NATIVO && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* sin modo sin conexión */ }); });
  }

  // Botón "atrás" de Android: cierra ventanas, regresa de pantallas internas y, en Inicio, manda la app al fondo
  if (nativo('App')) {
    nativo('App').addListener('backButton', function atras() {
      if (Dlg.abierto()) { Dlg.cerrar(); return; }
      accionActual = atras;
      try { atrasAndroid(); } finally { accionActual = null; }
    });
    function atrasAndroid() {
      var m = document.getElementById('modal');
      if (m && !m.hidden) { closeModal(); return; }
      if (!/(^|\/)(index\.html)?$/.test(location.pathname)) { history.back(); return; }
      if (S.user && (S.token || S.modoLocal)) {
        if (S.view === 'alumno' && S.resumen) { actions['resumen-volver'](); return; }
        if (S.mas) { if (!confirmLeave()) return; S.mas = null; render(); return; }
        if (S.view !== 'inicio') { if (!confirmLeave()) return; S.view = 'inicio'; render(); window.scrollTo(0, 0); return; }
      } else if (S.auth && S.auth !== 'entrar') { S.auth = 'entrar'; render(); return; }
      nativo('App').minimizeApp();
    }
  }

  // ===================== Render principal =====================
  function render() {
    if (NATIVO) setTimeout(ajustarBarras, 0);
    if (S.auth === 'nueva') return renderLogin();
    if ((!S.token && !S.modoLocal) || !S.user) return renderLogin();
    if (S.grupoId && Q.refrescar[S.grupoId] && !S.dirty && !S.loading && !Q.corriendo) setTimeout(despuesDeEnviar, 0);
    if (S.user && !S.user.aceptoAviso) return renderAviso();
    if (S.user && S.user.completarNombre) return renderCompletarNombre();
    if (!S.groupsLoaded) return renderShell('<div class="loading"><div class="spinner"></div>Cargando tus grupos…</div>', false);
    if (!S.grupoId || S.view === 'grupos') { renderShell(viewGrupos(), false); return registrarVista(); }
    if (S.loading || !S.data) return renderShell('<div class="loading"><div class="spinner"></div>Cargando grupo…</div>', true);
    if (esSup() && VISTA_PERMISO[S.view] && !puede(VISTA_PERMISO[S.view])) S.view = primeraVista();
    var html;
    switch (S.view) {
      case 'inicio': html = viewInicio(); break;
      case 'asistencia': html = viewAsistencia(); break;
      case 'trabajos': html = viewTrabajos(); break;
      case 'examenes': html = viewExamenes(); break;
      case 'calificaciones': html = viewCalificaciones(); break;
      case 'alumno': html = '<div id="resumen-alumno">' + viewResumenAlumno() + '</div>'; break;
      default: html = viewMas();
    }
    renderShell(html, true);
    registrarVista();
  }

  /** Botón de la barra con el periodo activo; abre el selector propio (acción 'periodo-elegir'). */
  function periodoBoton(periodos) {
    var act = periodos.filter(function (p) { return p.id === S.periodoId; })[0];
    var nombre = act ? act.nombre : 'Periodo';
    return '<button type="button" class="periodo-btn" data-act="periodo-elegir" aria-haspopup="dialog" aria-label="Periodo: ' + esc(nombre) + '. Cambiar" title="Cambiar de periodo"><span>' + esc(nombre) + '</span><span class="periodo-flecha" aria-hidden="true">▾</span></button>';
  }

  /** Cambia el periodo de trabajo. Con cambios sin guardar pregunta; si se confirma, confirmLeave() repite esta misma llamada. */
  function cambiarPeriodo(id, gid) {
    if (id === S.periodoId) return;
    // el diálogo (y el aviso de cambios) pueden tardar: el grupo y la opción deben seguir siendo los mismos
    var p = S.data && S.grupoId === gid ? S.data.periodos.filter(function (x) { return x.id === id; })[0] : null;
    if (!p || p.inicio > today()) return;
    if (!confirmLeave()) return;
    // otro trimestre: la guía ya no apunta al de antes ni al paso de esta pantalla
    if (S.guia) { S.guia.activa = false; S.guia.paso = null; S.guia.pid = id; }
    S.periodoId = id; S.ex.key = null; S.disc.key = null; S.carga.key = null; S.trab.editing = null; render();
    // el diálogo devolvió el foco al botón anterior, que render() ya reemplazó
    var nuevo = $app.querySelector('.periodo-btn'); if (nuevo) { try { nuevo.focus({ preventScroll: true }); } catch (x) { /* nada */ } }
  }

  function renderShell(content, withNav) {
    var g = S.groups.filter(function (x) { return x.id === S.grupoId; })[0];
    var periodos = S.data && withNav ? S.data.periodos : [];
    var top = '<header class="topbar"><img class="marca-mini" src="marca/icono-192.png" alt="" width="34" height="34">' +
      '<div class="title"><b>' + esc(g ? g.nombre : NOMBRE) + '</b><span>' + esc(g && g.escuela ? g.escuela : S.user.nombre) + (g && g.ciclo ? ' · ' + esc(g.ciclo) : '') + '</span></div>' +
      (periodos.length ? periodoBoton(periodos) : '') +
      (S.grupoId && !esSup() ? '<button class="icon-btn" data-act="cambiar-grupo" title="Mis grupos" aria-label="Mis grupos">⇄</button>' : '') +
      '</header>';
    var nav = '';
    if (withNav) {
      var tabs = [['inicio', '🏠', 'Inicio'], ['asistencia', '📋', '<span class="lbl-l">Asistencia</span><span class="lbl-c">Lista</span>'], ['trabajos', '📝', 'Trabajos'], ['examenes', '🧪', 'Exámenes'], ['calificaciones', '📊', '<span class="lbl-l">Calificaciones</span><span class="lbl-c">Calif.</span>'], ['mas', '☰', 'Más']]
        .filter(function (t) { return !VISTA_PERMISO[t[0]] || puede(VISTA_PERMISO[t[0]]); });
      var boton = function (t) {
        return '<button data-act="nav" data-v="' + t[0] + '" class="' + (S.view === t[0] ? 'active' : '') + (t[0] === 'mas' ? ' nav-mas' : '') + '"' +
          (S.view === t[0] ? ' aria-current="page"' : '') + '><span class="ic">' + t[1] + '</span><span class="nav-lbl">' + t[2] + '</span></button>';
      };
      // En el teléfono: cápsula de vidrio con las secciones y, aparte, el botón redondo de Más
      nav = '<nav class="bottomnav" aria-label="Secciones"><div class="marca-nav"><img src="marca/icono-192.png" alt="" width="36" height="36"><span>SÍSIFO</span></div>' +
        '<div class="nav-tabs">' + tabs.filter(function (t) { return t[0] !== 'mas'; }).map(boton).join('') + '</div>' +
        tabs.filter(function (t) { return t[0] === 'mas'; }).map(boton).join('') + '</nav>';
    }
    var franja = esSup() && S.user.suplencia ? '<div class="sup-franja">🧑‍🏫 Suplente · hasta el ' + esc(fmtDate(S.user.suplencia.hasta)) + (S.user.suplencia.titular ? ' · Titular: ' + esc(S.user.suplencia.titular) : '') + '</div>' : '';
    $app.innerHTML = conIconos(top + franja + htmlCola() + '<main>' + (withNav ? franjaLectura() + franjaArchivado() : '') + (withNav && S.data ? franjaGuia() : '') + content + '</main>' + nav);
    montarCaptcha();
    $app.querySelectorAll('.solo-lectura input[data-input], .solo-lectura select[data-input], .solo-lectura .sticky-actions button, .solo-lectura button[data-act="esp-agregar"], .solo-lectura button[data-act="esp-quitar"], .solo-lectura button[data-act="esp-guardar-partes"], .solo-lectura button.state, .solo-lectura button[data-act="trab-tipo-ed"], .solo-lectura .field button[data-act="fecha-abrir"]').forEach(function (el) { el.disabled = true; });
  }

  // ===================== Historial del navegador (Atrás y Adelante) =====================
  // En la web y en la app de iPhone (ahí el gesto de deslizar desde la orilla usa este historial). En Android
  // no: su botón Atrás tiene su propio manejo. La vista va en history.state y la dirección no cambia, así que
  // recargar nunca da 404.
  var HISTORIAL = (!NATIVO || IOS) && !!(window.history && history.pushState);
  // Cada ventana abierta (modal o diálogo) agrega una entrada encima de la de su vista, con ven = 1, 2…
  // i y ven: posición y ventanas de la entrada actual. volver: el cambio viene de un botón "‹ volver".
  // esperando: se movió el historial desde aquí solo para ajustarlo. viajando: se repite un Atrás ya confirmado.
  var Hist = { i: 0, ven: 0, listo: false, reemplazar: false, volver: false, esperando: false, viajando: false, adelante: false, turno: null };

  function vistaActual() {
    var view = S.grupoId ? S.view : 'grupos';
    var mas = view === 'mas' || view === 'grupos' ? S.mas || null : null;
    var id = view === 'alumno' && S.resumen ? S.resumen.id : view === 'trabajos' && S.trab.editing ? S.trab.editing.id || 'nueva' : null;
    return { view: view, mas: mas, id: id, sec: mas === 'admin' ? S.admin.sec || null : null, volver: view === 'alumno' && S.resumen ? S.resumen.volver : null };
  }
  function claveVista(v) { return [v.view, v.mas, v.id, v.sec].join('|'); }

  function ventanasAbiertas() { return (document.getElementById('modal').hidden ? 0 : 1) + (Dlg.abierto() ? 1 : 0); }
  function cerrarVentanaDeArriba() {
    if (Dlg.abierto()) return Dlg.cerrar();
    // En el buscador de escuelas, Atrás regresa al formulario del grupo sin perder lo escrito
    if (document.querySelector('#modal [data-act="escuela-volver"]')) return actions['escuela-volver']();
    closeModal();
  }

  /** Iguala las entradas del historial con las ventanas abiertas. Espera un momento: cerrar una y abrir otra no cuenta. */
  function programarHistorial() {
    if (!HISTORIAL) return;
    clearTimeout(Hist.turno);
    Hist.turno = setTimeout(sincronizarVentanas, 0);
  }
  function sincronizarVentanas() {
    var st = history.state;
    if (Hist.esperando || Hist.viajando || !st || !st.v) return;
    // El aviso que sale con Adelante no agrega entrada: borraría el historial al que se quiere avanzar
    var hay = st.ven || 0, debe = ventanasAbiertas() - (Dlg.sinHistorial() ? 1 : 0);
    if (debe < hay) { Hist.esperando = true; history.go(debe - hay); return; }
    for (var n = hay + 1; n <= debe; n++) history.pushState({ v: st.v, i: ++Hist.i, prev: st.prev, ven: n }, '');
    Hist.ven = debe;
  }

  /** Se llama después de pintar: agrega una entrada solo si la vista cambió. */
  function registrarVista() {
    if (!HISTORIAL || Hist.esperando || Hist.viajando) return;
    var v = vistaActual(), k = claveVista(v), st = history.state, volver = Hist.volver;
    // Antes de anotar otra vista se quitan las entradas de ventanas que quedaron encima
    if (st && st.v && st.ven && (!Hist.listo || Hist.reemplazar || claveVista(st.v) !== k)) { Hist.esperando = true; history.go(-st.ven); return; }
    Hist.volver = false;
    if (!st || !st.v || !Hist.listo || Hist.reemplazar) {
      Hist.listo = true; Hist.i = st && st.v ? st.i : 0;
      history.replaceState({ v: v, i: Hist.i, prev: st && st.v ? st.prev : null }, '');
    } else if (claveVista(st.v) !== k) {
      // Un "‹ volver" que regresa a la vista anterior retrocede en el historial en lugar de repetirla
      if (volver && st.prev === k) { Hist.esperando = true; history.back(); return; }
      Hist.i = st.i + 1;
      history.pushState({ v: v, i: Hist.i, prev: claveVista(st.v) }, '');
    }
    Hist.ven = history.state.ven || 0;
    if (ventanasAbiertas() !== Hist.ven) programarHistorial();
  }

  function irAVista(v) {
    if (Dlg.abierto()) Dlg.cerrar();
    if (!document.getElementById('modal').hidden) closeModal();
    if (S.guia) S.guia.activa = false;
    S.baja = null; S.view = v.view; S.mas = v.mas; S.dirty = false;
    S.asis = null; S.ex.key = null; S.disc.key = null; S.carga.key = null; S.pts.key = null; S.trab.editing = null;
    S.matEdit = null; S.espMat = null; S.calEdit = null; S.elegirFormato = false; S.cuenta = null;
    if (v.mas === 'suplentes') S.sup = null;
    if (v.mas === 'admin') {
      if (S.user.rol !== 'admin') S.mas = null;
      S.admin.sec = v.sec; S.admin.users = null; S.admin.solicitudes = null; S.admin.panel = null; S.admin.calendarios = null;
    }
    if (v.view === 'alumno') {
      // El alumno puede ya no estar (por ejemplo, si se cambió de grupo)
      if (S.data && S.data.alumnos.some(function (a) { return a.id === v.id; })) S.resumen = { id: v.id, volver: v.volver };
      else S.view = 'calificaciones';
    }
    if (v.view === 'trabajos' && v.id && S.data) {
      var act = S.data.actividades.filter(function (a) { return a.id === v.id; })[0];
      if (act || v.id === 'nueva') abrirActividad(act || null);
    }
    render(); window.scrollTo(0, 0);
  }

  if (HISTORIAL) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    document.addEventListener('dlg-cambio', programarHistorial);
    window.addEventListener('popstate', function (e) {
      var st = e.state;
      Hist.viajando = false;
      if (!st || !st.v) { Hist.esperando = false; return; }
      var anotar = function () { Hist.i = st.i; Hist.ven = st.ven || 0; };
      if (Hist.esperando) { Hist.esperando = false; anotar(); registrarVista(); programarHistorial(); return; }
      // Con una ventana abierta, Atrás solo la cierra; si saltó más allá de su vista, se regresa a ella
      if (ventanasAbiertas() && st.i < Hist.i) {
        var base = Hist.i - Hist.ven;
        if (st.i < base) { Hist.esperando = true; history.go(base - st.i); } else anotar();
        cerrarVentanaDeArriba();
        programarHistorial();
        return;
      }
      if (!S.user || (!S.token && !S.modoLocal) || S.auth === 'nueva' || !S.groupsLoaded || !S.user.aceptoAviso || S.user.completarNombre) return;
      if (st.i === Hist.i) return;
      // Misma vista (por ejemplo, Adelante hacia una ventana ya cerrada): no se vuelve a armar la pantalla
      if (claveVista(st.v) === claveVista(vistaActual())) { anotar(); programarHistorial(); return; }
      var pasos = st.i - Hist.i;
      if (S.dirty) {
        // El navegador ya se movió: se regresa y se pregunta; si elige salir, se vuelve a mover
        Hist.esperando = true;
        history.go(-pasos);
        accionActual = function () { Hist.viajando = true; history.go(st.i - history.state.i); };
        Hist.adelante = pasos > 0;
        try { confirmLeave(); } finally { accionActual = null; Hist.adelante = false; }
        return;
      }
      anotar(); Hist.reemplazar = true;
      try { irAVista(st.v); } finally { Hist.reemplazar = false; }
    });
  }

  // ===================== Cuenta: entrar, registro y contraseña =====================
  function urlApp() { return location.origin + location.pathname; }
  /** Correo con el que se entra: el de la docente, o el interno del suplente (usuario@suplentes.invalid). */
  function correoDeEntrada(t) { t = String(t || '').trim(); return t.indexOf('@') >= 0 ? t.toLowerCase() : t.toLowerCase() + '@' + DOMINIO_SUP; }
  function correoPropio() { return S.user && S.user.correo ? S.user.correo : correoDeEntrada(S.user && S.user.usuario); }
  var RE_NOMBRE = /^[\p{L}'’.-]+( [\p{L}'’.-]+)+$/u;
  function nombreLimpio(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  /** Igual que app.normalizar_telefono en la base: 10 dígitos (acepta +52 y 521). Devuelve null si no es válido. */
  function celularValido(t) {
    var d = String(t || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.length === 10) return d;
    if (d.length === 12 && d.slice(0, 2) === '52') return d.slice(2);
    if (d.length === 13 && d.slice(0, 3) === '521') return d.slice(3);
    return null;
  }

  /** Mensajes de Supabase Auth en español. */
  function errorAuth(e) {
    var m = String((e && e.message) || e || ''), c = e && e.code;
    if (c === 'invalid_credentials' || /invalid login credentials/i.test(m)) return new Error('Correo o contraseña incorrectos');
    if (c === 'email_not_confirmed' || /email not confirmed/i.test(m)) return new Error('Primero confirma tu correo: abre el enlace que te mandamos al registrarte');
    if (c === 'user_already_exists' || /already registered/i.test(m)) return new Error('Ya existe una cuenta con ese correo. Entra o recupera tu contraseña');
    if (c === 'weak_password' || /password should/i.test(m)) return new Error('La contraseña es muy débil: usa al menos 8 caracteres, con letras y números');
    if (c === 'same_password' || /different from the old/i.test(m)) return new Error('La contraseña nueva debe ser distinta de la anterior');
    if (c === 'over_email_send_rate_limit' || c === 'over_request_rate_limit' || /rate limit|security purposes/i.test(m)) return new Error('Demasiados intentos. Espera unos minutos y vuelve a intentar');
    if (c === 'email_address_invalid' || /invalid format|email address .* invalid/i.test(m)) return new Error('Revisa tu correo: no parece válido');
    if (c === 'signup_disabled') return new Error('El registro está cerrado por ahora');
    if (c === 'captcha_failed' || /captcha/i.test(m)) return new Error('No se pudo comprobar que eres una persona. Vuelve a intentarlo');
    if (/database error saving new user/i.test(m)) return new Error('No se pudo crear la cuenta: revisa tu nombre completo y tu celular');
    if (/failed to fetch|network/i.test(m)) return new Error('Sin conexión con el servidor');
    return new Error(m || 'Error');
  }
  function authOk(r) { if (r.error) throw errorAuth(r.error); return r.data; }

  /** Con la sesión abierta: trae el usuario y sus grupos. */
  function entrar(session) {
    S.token = session.access_token; S.auth = 'entrar';
    if (location.href.indexOf('#') >= 0 && history.replaceState) history.replaceState(null, '', urlApp());
    return api('me').then(function (u) {
      S.user = u; S.view = primeraVista();
      return cargarCola().then(loadGroups);
    }).then(function () { saveSession(); render(); if (S.grupoId) loadGroupData(); enviarCola(); aplicarRecomendacionGuardada(); });
  }

  // ===================== CAPTCHA (Cloudflare Turnstile) =====================
  // Con la protección activada en Supabase Auth, entrar, crear cuenta, recuperar contraseña y reenviar el
  // correo necesitan un token de Turnstile. Cada token sirve una sola vez.
  var SITEKEY = CFG.TURNSTILE_SITEKEY || '';
  var CAP = { cargando: null, widget: null, token: null, esperas: [] };
  function cargarTurnstile() {
    if (window.turnstile) return Promise.resolve();
    if (!CAP.cargando) CAP.cargando = new Promise(function (ok, mal) {
      var sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true;
      sc.onload = function () { ok(); };
      sc.onerror = function () { CAP.cargando = null; mal(new Error('No se pudo cargar la verificación de seguridad. Revisa tu conexión.')); };
      document.head.appendChild(sc);
    });
    return CAP.cargando;
  }
  function htmlCaptcha() { return SITEKEY ? '<div id="captcha" class="captcha"></div>' : ''; }
  /** Pone el CAPTCHA en el contenedor #captcha de la pantalla actual (si lo hay). */
  function montarCaptcha() {
    if (!SITEKEY || !document.getElementById('captcha')) return;
    cargarTurnstile().then(function () {
      var el = document.getElementById('captcha');
      if (!el || el.dataset.listo) return;
      if (CAP.widget != null) { try { window.turnstile.remove(CAP.widget); } catch (e) { /* ya no existe */ } }
      CAP.token = null; el.dataset.listo = '1';
      CAP.widget = window.turnstile.render(el, {
        sitekey: SITEKEY, language: 'es', theme: 'light', appearance: 'interaction-only',
        callback: function (t) {
          CAP.fallos = 0;
          var w = CAP.esperas; CAP.esperas = [];
          if (w.length) w.forEach(function (f) { f(t); }); else CAP.token = t;
        },
        'expired-callback': function () { CAP.token = null; },
        // Si falla (pasa a veces dentro de las apps), se reintenta solo un par de veces antes de avisar.
        'error-callback': function (codigo) {
          CAP.token = null; CAP.fallos = (CAP.fallos || 0) + 1; CAP.ultimoError = String(codigo || '');
          if (CAP.fallos <= 2) { setTimeout(function () { try { window.turnstile.reset(CAP.widget); } catch (e) { /* nada */ } }, 1500); return true; }
          var w = CAP.esperas; CAP.esperas = [];
          w.forEach(function (f) { f(null); });
          return true;
        },
        'before-interactive-callback': function () { CAP.fallos = 0; }
      });
    }).catch(function (e) { toast(e.message, true); });
  }
  /** Token para la siguiente llamada a Supabase Auth; espera a que Turnstile lo entregue. */
  function tokenCaptcha() {
    if (!SITEKEY) return Promise.resolve(undefined);
    if (CAP.token) { var t = CAP.token; CAP.token = null; return Promise.resolve(t); }
    if ((CAP.fallos || 0) > 2) { CAP.fallos = 0; renovarCaptcha(); }   // ya había fallado: se intenta de nuevo
    return new Promise(function (ok, mal) {
      var hecho = false;
      CAP.esperas.push(function (t) {
        hecho = true;
        if (t) return ok(t);
        mal(new Error('La verificación de seguridad falló' + (CAP.ultimoError ? ' (código ' + CAP.ultimoError + ')' : '') + '. Toca "Solución de problemas" o vuelve a intentar en un momento.'));
      });
      setTimeout(function () { if (!hecho) mal(new Error('Completa la verificación de seguridad (arriba del botón) y vuelve a intentar')); }, 20000);
    });
  }
  /** Después de cada intento se pide un token nuevo. */
  function renovarCaptcha() { CAP.token = null; if (CAP.widget != null && window.turnstile) { try { window.turnstile.reset(CAP.widget); } catch (e) { /* nada */ } } }

  function linkAuth(modo, texto) { return '<a href="#" data-act="auth-modo" data-v="' + modo + '">' + texto + '</a>'; }

  function renderLogin() {
    if (!sb) {
      $app.innerHTML = '<div class="login"><div class="card stack">' + ISOTIPO + '<h1>' + esc(NOMBRE) + '</h1><p>Falta configurar la conexión con Supabase en <code>config.js</code>.</p></div></div>';
      return;
    }
    var m = S.auth, html;
    var pie = '<p class="muted small" style="text-align:center">Al usar la app aceptas el <a href="aviso-privacidad.html" target="_blank">aviso de privacidad</a>.</p>';
    if (m === 'registro') {
      html = '<form class="card stack" id="auth-form" data-modo="registro">' + ISOTIPO + '<h1>Crear cuenta</h1>' +
        '<p class="muted small" style="text-align:center;margin-top:0">Para docentes. 30 días gratis.</p>' + botonesSocial() +
        '<div class="login-separador"><span>o con tu correo</span></div>' +
        '<p class="muted small" style="margin-top:0">Te mandaremos un enlace para confirmar tu cuenta.</p>' +
        '<label class="field"><span>Nombre completo (nombre y apellidos)</span><input type="text" name="nombre" autocomplete="name" required maxlength="80"></label>' +
        '<label class="field"><span>Soy</span><select name="rol"><option value="maestra">Maestra</option><option value="maestro">Maestro</option></select></label>' +
        '<label class="field"><span>Correo electrónico</span><input type="email" name="correo" autocomplete="email" autocapitalize="none" required value="' + esc(S.authCorreo) + '"></label>' +
        '<label class="field"><span>Celular (opcional, 10 dígitos)</span><input type="tel" name="telefono" autocomplete="tel-national" inputmode="numeric" maxlength="16" placeholder="33 1234 5678"></label>' +
        '<label class="field"><span>Contraseña (mínimo 8, con letras y números)</span><input type="password" name="password" autocomplete="new-password" required minlength="8"></label>' +
        '<label class="field"><span>Repite la contraseña</span><input type="password" name="password2" autocomplete="new-password" required minlength="8"></label>' +
        htmlCaptcha() + '<button class="btn primary block" type="submit">Crear cuenta</button>' +
        '<p class="small" style="text-align:center">¿Ya tienes cuenta? ' + linkAuth('entrar', 'Entra aquí') + '</p>' + pie + '</form>';
    } else if (m === 'recuperar') {
      html = '<form class="card stack" id="auth-form" data-modo="recuperar">' + ISOTIPO + '<h1>Recuperar contraseña</h1>' +
        '<p class="muted small">Escribe el correo de tu cuenta y te mandaremos un enlace para poner una contraseña nueva.</p>' +
        '<label class="field"><span>Correo electrónico</span><input type="email" name="correo" autocomplete="email" autocapitalize="none" required value="' + esc(S.authCorreo) + '"></label>' +
        htmlCaptcha() + '<button class="btn primary block" type="submit">Enviar enlace</button>' +
        '<p class="muted small">¿Eres suplente? Pídele a la maestra titular una contraseña nueva.</p>' +
        '<p class="small" style="text-align:center">' + linkAuth('correo', '‹ Volver a entrar') + '</p></form>';
    } else if (m === 'revisa') {
      html = '<div class="card stack">' + ISOTIPO + '<h1>Revisa tu correo</h1>' +
        '<p>Te mandamos un enlace a <b>' + esc(S.authCorreo) + '</b>. Ábrelo desde este mismo dispositivo para ' + (S.authRevisa === 'recuperar' ? 'poner tu contraseña nueva.' : 'activar tu cuenta.') + '</p>' +
        '<p class="muted small">Si no llega en unos minutos, revisa la carpeta de spam o correo no deseado.</p>' +
        (S.authRevisa === 'registro' ? htmlCaptcha() + '<button class="btn block" data-act="auth-reenviar">Reenviar el correo</button>' : '') +
        '<button class="btn ghost block" data-act="auth-modo" data-v="correo">Ya lo abrí: entrar</button></div>';
    } else if (m === 'nueva') {
      html = '<form class="card stack" id="auth-form" data-modo="nueva">' + ISOTIPO + '<h1>Contraseña nueva</h1>' +
        '<label class="field"><span>Contraseña nueva (mínimo 8)</span><input type="password" name="password" autocomplete="new-password" required minlength="8"></label>' +
        '<label class="field"><span>Repítela</span><input type="password" name="password2" autocomplete="new-password" required minlength="8"></label>' +
        '<button class="btn primary block" type="submit">Guardar y entrar</button>' +
        '<p class="small" style="text-align:center">' + linkAuth('entrar', 'Cancelar') + '</p></form>';
    } else if (m === 'correo') {
      html = '<form class="card stack" id="auth-form" data-modo="entrar">' + ISOTIPO + '<h1>Entrar con tu correo</h1>' +
        '<label class="field"><span>Correo (o usuario de suplente)</span><input type="text" name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" required value="' + esc(S.authCorreo) + '"></label>' +
        '<label class="field"><span>Contraseña</span><input type="password" name="password" autocomplete="current-password" required></label>' +
        htmlCaptcha() + '<button class="btn primary block" type="submit">Entrar</button>' +
        '<p class="small" style="text-align:center;margin:0">' + linkAuth('recuperar', '¿Olvidaste tu contraseña?') + '</p>' +
        '<p class="small" style="text-align:center;margin:0">' + linkAuth('entrar', '‹ Otras formas de entrar') + '</p></form>';
    } else {
      // Inicio: tres botones iguales (Apple, Google, correo) y abajo crear cuenta
      html = '<div class="card stack login-inicio" id="auth-form" data-modo="inicio">' + LOGO + '<h1 class="hidden">' + esc(NOMBRE) + '</h1>' +
        '<div class="stack login-opciones">' + botonesSocial() +
        '<button type="button" class="btn block btn-correo" data-act="auth-modo" data-v="correo">' + ICONO_CORREO + 'Continuar con correo</button></div>' +
        htmlCaptcha() +
        '<div class="login-separador"><span>¿Eres docente y no tienes cuenta?</span></div>' +
        '<button type="button" class="btn block btn-crear" data-act="auth-modo" data-v="registro">Crear cuenta gratis</button>' + pie + '</div>';
    }
    $app.innerHTML = '<div class="login">' + html + '</div>';
    var form = document.getElementById('auth-form');
    if (form) form.addEventListener('submit', enviarAuth);
    montarCaptcha();
  }

  function enviarAuth(e) {
    e.preventDefault();
    var f = e.target, modo = f.dataset.modo, btn = f.querySelector('button[type=submit]'), txt = btn.textContent;
    var listo = function () { btn.disabled = false; btn.textContent = txt; };
    var fallo = function (err) { renovarCaptcha(); toast(err.message, true); listo(); };
    if ((modo === 'registro' || modo === 'nueva') && f.password.value !== f.password2.value) return toast('Las contraseñas no coinciden', true);
    if ((modo === 'registro' || modo === 'nueva') && !(/[A-Za-z]/.test(f.password.value) && /\d/.test(f.password.value))) return toast('La contraseña debe llevar letras y números', true);
    if (modo === 'registro') {
      var nombre = nombreLimpio(f.nombre.value), tel = celularValido(f.telefono.value), correo = f.correo.value.trim().toLowerCase();
      if (!RE_NOMBRE.test(nombre)) return toast('Escribe tu nombre completo (nombre y apellidos), solo con letras', true);
      if (tel === null) return toast('El celular debe tener 10 dígitos (o déjalo vacío)', true);
      if (correo.slice(-DOMINIO_SUP.length - 1) === '@' + DOMINIO_SUP) return toast('Usa tu correo personal', true);
      btn.disabled = true; btn.textContent = 'Creando cuenta…';
      S.authCorreo = correo;
      var datos = { nombre: nombre, telefono: tel, rol: f.rol.value }, clave = f.password.value;
      tokenCaptcha().then(function (cap) {
        return sb.auth.signUp({ email: correo, password: clave, options: { emailRedirectTo: urlApp(), data: datos, captchaToken: cap } });
      }).then(authOk).then(function (d) {
          // Si el correo ya tenía cuenta, Supabase no lo dice (para no revelar quién está registrado): devuelve un usuario sin identidades.
          if (d.user && d.user.identities && d.user.identities.length === 0) throw errorAuth({ code: 'user_already_exists' });
          if (d.session) return entrar(d.session);
          S.auth = 'revisa'; S.authRevisa = 'registro'; render();
        }).catch(fallo);
    } else if (modo === 'recuperar') {
      var c = f.correo.value.trim().toLowerCase();
      btn.disabled = true; btn.textContent = 'Enviando…';
      S.authCorreo = c;
      tokenCaptcha().then(function (cap) { return sb.auth.resetPasswordForEmail(c, { redirectTo: urlApp(), captchaToken: cap }); }).then(authOk)
        .then(function () { S.auth = 'revisa'; S.authRevisa = 'recuperar'; render(); }).catch(fallo);
    } else if (modo === 'nueva') {
      btn.disabled = true; btn.textContent = 'Guardando…';
      sb.auth.updateUser({ password: f.password.value }).then(authOk)
        .then(function () { return sb.auth.getSession(); })
        .then(function (r) { toast('Contraseña guardada'); if (r.data.session) return entrar(r.data.session); S.auth = 'correo'; render(); })
        .catch(fallo);
    } else {
      var correoE = correoDeEntrada(f.usuario.value);
      btn.disabled = true; btn.textContent = 'Entrando…';
      S.authCorreo = f.usuario.value.trim();
      var claveE = f.password.value;
      tokenCaptcha().then(function (cap) { return sb.auth.signInWithPassword({ email: correoE, password: claveE, options: { captchaToken: cap } }); }).then(authOk)
        .then(function (d) { return entrar(d.session); })
        .catch(function (err) {
          if (/confirma tu correo/.test(err.message)) { S.auth = 'revisa'; S.authRevisa = 'registro'; S.authCorreo = correoE; render(); }
          fallo(err);
        });
    }
  }

  // ===================== Aviso de privacidad =====================
  function renderAviso() {
    $app.innerHTML = '<div class="login"><div class="card stack">' +
      ISOTIPO + '<h2 style="text-align:center">Aviso de privacidad</h2>' +
      '<p>En esta app vas a registrar datos de tus alumnos (nombres, asistencias y calificaciones), que son datos personales de menores de edad.</p>' +
      '<ul class="small" style="padding-left:18px;margin:0"><li>Solo se usan para tu registro escolar y el cálculo de calificaciones.</li><li>No se venden ni se comparten con terceros.</li><li>Se guardan en una base de datos privada, a la que solo entra la app.</li><li>Te comprometes a usarlos solo para fines escolares.</li></ul>' +
      '<p class="small"><a href="aviso-privacidad.html" target="_blank">Leer el aviso de privacidad completo</a></p>' +
      '<label class="row small"><input type="checkbox" id="acepto"> He leído y acepto el aviso de privacidad</label>' +
      '<button class="btn primary block" id="btn-acepto">Continuar</button>' +
      '<button class="btn ghost block" data-act="logout">Salir</button></div></div>';
    document.getElementById('btn-acepto').addEventListener('click', function (e) {
      if (!document.getElementById('acepto').checked) return toast('Marca la casilla para continuar', true);
      busy(e.target, api('acceptPrivacy')).then(function () {
        S.user.aceptoAviso = true; saveSession();
        if (!S.groupsLoaded) return loadGroups().then(function () { render(); if (S.grupoId) loadGroupData(); });
        render();
      });
    });
  }

  /** Quien entró con Google o Apple sin nombre completo: lo escribe una vez (y si es maestra o maestro). */
  function renderCompletarNombre() {
    var sugerido = S.user.nombre && RE_NOMBRE.test(S.user.nombre) ? S.user.nombre : '';
    $app.innerHTML = '<div class="login"><form class="card stack" id="form-nombre">' + ISOTIPO +
      '<h2 style="text-align:center">¿Cómo te llamas?</h2>' +
      '<p class="small muted">Tu nombre aparece en los documentos que descargas y en el acceso de tus suplentes.</p>' +
      '<label class="field"><span>Nombre completo (nombre y apellidos)</span><input type="text" name="nombre" autocomplete="name" required maxlength="80" value="' + esc(sugerido) + '"></label>' +
      '<label class="field"><span>Soy</span><select name="rol"><option value="maestra">Maestra</option><option value="maestro"' + (S.user.rol === 'maestro' ? ' selected' : '') + '>Maestro</option></select></label>' +
      '<button class="btn primary block" type="submit">Continuar</button>' +
      '<button class="btn ghost block" type="button" data-act="logout">Salir</button></form></div>';
    document.getElementById('form-nombre').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, nombre = nombreLimpio(f.nombre.value);
      if (!RE_NOMBRE.test(nombre)) return toast('Escribe tu nombre completo (nombre y apellidos), solo con letras', true);
      busy(f.querySelector('button[type=submit]'), api('updateProfile', { nombre: nombre, rol: f.rol.value })).then(function (r) {
        S.user.nombre = r.nombre; S.user.rol = r.rol; S.user.completarNombre = false; saveSession(); render();
      }).catch(function () {});
    });
  }

  // ===================== Entrar con Google o Apple =====================
  // Web: Supabase lleva a Google y regresa a la app con la sesión en la dirección.
  // Apps: se abre el navegador seguro del sistema y Google regresa a mx.sisifo.app://auth (ver escucharRegreso).
  // Apple (solo iPhone): ventana nativa de Apple; su token se cambia por una sesión de Supabase.
  var REGRESO_APP = 'mx.sisifo.app://auth';
  /** Como busy(), pero sin cambiar el texto del botón (lleva el logo de Google o Apple). */
  /** Botón ocupado mientras se entra: se desactiva y muestra un círculo de carga con "Entrando…". */
  function ocupado(btn, p) {
    var antes = btn.innerHTML;
    btn.disabled = true; btn.classList.add('cargando'); btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<span class="spinner spinner-btn" aria-hidden="true"></span>Entrando…';
    var fin = function () { btn.disabled = false; btn.classList.remove('cargando'); btn.removeAttribute('aria-busy'); if (btn.isConnected) btn.innerHTML = antes; };
    return p.then(function (v) { fin(); return v; }, function (e) { fin(); toast(e.message, true); throw e; });
  }
  // Google (y Apple fuera del iPhone): Supabase abre la página del proveedor y regresa con la sesión
  function entrarOAuth(btn, proveedor) {
    var nombreProv = proveedor === 'apple' ? 'Apple' : 'Google';
    var opciones = { redirectTo: NATIVO ? REGRESO_APP : urlApp(), skipBrowserRedirect: NATIVO };
    if (proveedor === 'google') opciones.queryParams = { prompt: 'select_account' };
    var p = sb.auth.signInWithOAuth({ provider: proveedor, options: opciones }).then(authOk).then(function (d) {
      if (!NATIVO) return new Promise(function () {});   // el navegador ya se fue al proveedor
      var nav = nativo('Browser');
      if (!nav) throw new Error('Actualiza la app para entrar con ' + nombreProv);
      return nav.open({ url: d.url, presentationStyle: 'popover' });
    });
    ocupado(btn, p).catch(function () {});
  }
  function entrarConGoogle(btn) { entrarOAuth(btn, 'google'); }
  function sha256Hex(texto) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function entrarConApple(btn) {
    var apple = IOS ? nativo('AppleLogin') : null;
    if (!apple) return entrarOAuth(btn, 'apple');   // web y Android: por la página de Apple
    var crudo = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    var nombre = '';
    var p = sha256Hex(crudo).then(function (h) { return apple.login({ nonce: h }); })
      .then(function (r) {
        nombre = nombreLimpio(((r.givenName || '') + ' ' + (r.familyName || '')).trim());
        return tokenCaptcha().then(function (cap) {
          return sb.auth.signInWithIdToken({ provider: 'apple', token: r.identityToken, nonce: crudo, options: { captchaToken: cap } });
        });
      }, function (e) {
        if (/cancel/i.test((e && (e.code || e.message)) || '')) return { cancelado: true };
        throw e;
      })
      .then(function (r) {
        if (r.cancelado) return;
        var d = authOk(r);
        return entrar(d.session).then(function () {
          // Apple solo da el nombre la primera vez: si llegó y falta en el perfil, se guarda.
          if (S.user && S.user.completarNombre && RE_NOMBRE.test(nombre)) {
            return api('updateProfile', { nombre: nombre }).then(function (u) { S.user.nombre = u.nombre; S.user.completarNombre = u.completarNombre; saveSession(); render(); });
          }
        });
      });
    ocupado(btn, p).catch(function () { renovarCaptcha(); });
  }
  /** En las apps: Google regresa a mx.sisifo.app://auth#access_token=…&refresh_token=… */
  function escucharRegreso() {
    var app = nativo('App'); if (!app) return;
    app.addListener('appUrlOpen', function (ev) {
      var url = (ev && ev.url) || '';
      if (url.indexOf(REGRESO_APP) !== 0) return;
      var nav = nativo('Browser'); if (nav) nav.close().catch(function () {});
      var datos = {};
      (url.split('#')[1] || url.split('?')[1] || '').split('&').forEach(function (par) {
        var i = par.indexOf('='); if (i > 0) datos[decodeURIComponent(par.slice(0, i))] = decodeURIComponent(par.slice(i + 1).replace(/\+/g, ' '));
      });
      if (datos.error_description || datos.error) return toast(datos.error_description || 'No se pudo entrar con Google', true);
      if (!datos.access_token || !datos.refresh_token) return;
      sb.auth.setSession({ access_token: datos.access_token, refresh_token: datos.refresh_token }).then(authOk)
        .then(function (d) { return entrar(d.session); }).catch(function (e) { toast(e.message, true); });
    });
  }
  escucharRegreso();
  var ICONO_CORREO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  function botonesSocial() {
    return '<div class="stack" style="gap:8px">' +
      ('<button type="button" class="btn block btn-apple" data-act="entrar-apple"><svg viewBox="0 0 17 20" width="15" height="18" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>Continuar con Apple</button>') +
      '<button type="button" class="btn block btn-google" data-act="entrar-google"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.7l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Continuar con Google</button>' +
      '</div>';
  }

  // ===================== Grupos =====================
  function viewGrupos() {
    var gs = S.groups;
    var html = '<h2>Elige un grupo</h2>';
    if (!gs.length) html += '<div class="banner info">Todavía no tienes grupos. Crea el tuyo con “+ Nuevo grupo”.</div>';
    var itemG = function (g) {
      return '<div class="item" data-act="elegir-grupo" data-id="' + g.id + '"><span class="ic">' + (g.activo ? '🏫' : '📦') + '</span><div class="name"><b>' + esc(g.nombre) + '</b><small>' + [g.escuela, g.ciclo, S.user.rol === 'admin' ? g.maestra : ''].filter(Boolean).map(esc).join(' · ') + '</small></div>' + (g.activo ? '' : '<span class="badge off">Archivado</span>') + '<span>›</span></div>';
    };
    var gAct = gs.filter(function (g) { return g.activo; }), gArc = gs.filter(function (g) { return !g.activo; });
    html += '<div class="list menu-list">' + gAct.map(itemG).join('') + '</div>';
    if (gArc.length) html += '<h3 style="margin:16px 0 6px">Archivados</h3><div class="list menu-list">' + gArc.map(itemG).join('') + '</div>';
    if (!esSup()) html += '<div style="margin-top:12px"><button class="btn primary block" data-act="grupo-nuevo">+ Nuevo grupo</button></div>';
    if (S.user.rol === 'admin') html += '<div style="margin-top:12px" class="list menu-list"><div class="item" data-act="admin-sin-grupo"><span class="ic">🔐</span><div class="name">Administración (usuarios y grupos)</div><span>›</span></div></div>';
    html += '<div style="margin-top:12px"><button class="btn ghost" data-act="logout">Cerrar sesión</button></div>';
    if (S.mas === 'admin' && S.view === 'grupos') html = viewAdmin(true);
    return html;
  }


  // ===================== Inicio (panel del grupo) =====================
  function esHabil(f, ix) { var d = new Date(f + 'T12:00:00').getDay(); return d !== 0 && d !== 6 && !ix.sinClase[f]; }
  /** Último día hábil (sin fin de semana ni día sin clase) que no pasa de la fecha dada; si no hay ninguno cerca, la misma fecha. */
  function ultimoHabil(f, ix) { for (var i = 0, g = f; i < 60; i++, g = addDays(g, -1)) if (esHabil(g, ix)) return g; return f; }
  /** Días hábiles (sin fines de semana ni días sin clase) entre dos fechas, inclusive. */
  function diasHabiles(desde, hasta, ix) {
    var out = [];
    for (var f = desde; f <= hasta; f = addDays(f, 1)) if (esHabil(f, ix)) out.push(f);
    return out;
  }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }

  /** Grupo recién creado: qué hacer primero, en orden, con botón directo a cada pantalla. */
  function primerosPasos() {
    var hayAlumnos = alumnosActivos().length > 0, hayPeriodos = S.data.periodos.length > 0;
    var paso = function (n, hecho, titulo, texto, v, boton) {
      return '<div class="item"><span class="ic" style="font-weight:700">' + (hecho ? '✓' : n) + '</span><div class="name"><b>' + titulo + '</b><small>' + texto + '</small></div>' +
        (v ? '<button class="btn' + (hecho ? '' : ' primary') + '" style="flex:none" data-act="mas" data-v="' + v + '">' + boton + '</button>' : '') + '</div>';
    };
    return '<div class="card"><h3 style="margin-top:0">Primeros pasos</h3><p class="muted small">Deja listo tu grupo en unos minutos. Puedes cambiar todo después.</p></div>' +
      '<div class="list">' +
      paso(1, hayAlumnos, 'Agrega a tus alumnos', 'Pega la lista completa desde Excel, Word o WhatsApp: un alumno por renglón.', 'alumnos', 'Agregar') +
      paso(2, hayPeriodos, 'Revisa los trimestres', hayPeriodos ? 'Ya están las fechas del calendario SEP. Revisa también los porcentajes de examen, trabajos, asistencia y disciplina.' : 'Aplica el calendario SEP y ajusta los porcentajes de examen, trabajos, asistencia y disciplina.', 'periodos', 'Revisar') +
      paso(3, false, 'Elige tus materias', 'Ya vienen los cuatro campos formativos; renómbralos u oculta los que no uses.', 'materias', 'Ver') +
      paso(4, false, '¿Empiezas a mitad del ciclo?', 'Opcional: te llevo paso a paso para pasar lo que ya tenías de los trimestres anteriores.', 'guia', 'Ver guía') +
      '</div>';
  }

  // ===================== Suscripción (licencias) =====================
  // La API decide: con licencia vigente se captura; sin ella, solo lectura. Aquí solo se avisa con calma
  // y se evita mandar capturas que el servidor va a rechazar. Leer y descargar nunca se bloquea.
  var ESCRITURAS_CON_LICENCIA = ['saveAttendance', 'setDaySinClase', 'saveActivity', 'deleteActivity', 'saveEntregas', 'saveExam', 'deleteExam',
    'saveDisciplina', 'saveCarga', 'savePuntos', 'saveSuplencia', 'solicitarEscuela', 'saveGroup', 'saveStudents', 'saveMaterias',
    'deleteMateria', 'savePeriodos', 'saveGroupSettings', 'deleteConcepto', 'applySepCalendar', 'saveBoleta', 'saveComponentes', 'saveComponenteNotas'];
  function acceso() { return (S.user && S.user.acceso) || { nivel: 'completo', origen: '' }; }
  function enLectura() { return acceso().nivel === 'lectura'; }
  /** Grupo archivado (terminó el ciclo): se ve y se descarga todo, pero no se captura. Solo cambia saveGroup (desarchivar o editar datos). */
  var MSJ_ARCHIVADO = 'Este grupo está archivado. Para volver a capturar, desarchívalo en Más → Grupo.';
  function archivado() { return !!(S.data && S.data.grupo && S.data.grupo.activo === false); }
  function marcarLectura() {
    if (!S.user || !S.user.acceso) return;
    S.user.acceso.nivel = 'lectura'; S.user.acceso.dias = null; saveSession();
  }
  function errorLectura() { var e = new Error('Tu cuenta está en modo de solo lectura'); e.lectura = true; return e; }
  var avisandoLectura = false;
  async function avisoLectura() {
    if (avisandoLectura || Dlg.abierto()) return; avisandoLectura = true;
    try {
      var sup = esSup();
      var ver = await Dlg.confirmar({
        titulo: sup ? 'La cuenta de la titular está en solo lectura' : 'Tu cuenta está en solo lectura',
        texto: sup ? 'Puedes consultar el grupo, pero no guardar cambios. Avísale a la maestra titular.'
          : 'Tu información sigue aquí: puedes verla y descargarla cuando quieras. Para seguir capturando necesitas activar tu suscripción.',
        no: 'Entendido', si: sup ? 'Entendido' : 'Ver mi suscripción'
      });
      if (ver && !sup) { S.dirty = false; S.view = 'mas'; S.mas = 'suscripcion'; render(); window.scrollTo(0, 0); }
    } finally { avisandoLectura = false; }
  }
  /** "31 de julio de 2027": el último día que cubre un "hasta" (exclusivo) del servidor. */
  function fechaLarga(hasta) {
    var d = new Date(new Date(hasta).getTime() - 1);
    return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' });
  }
  /** Plan anual pagado con tarjeta (el servidor no dice el plan: es el que no coincide con la mensual). */
  function anualTarjeta(a) {
    var sus = a.pago && a.pago.suscripcion;
    return a.origen === 'stripe' && a.nivel === 'completo' && !!a.hasta && !(sus && new Date(a.hasta) - new Date(sus.hasta) < 864e5);
  }
  /** Los últimos 60 días: la misma regla con la que el servidor deja renovar. */
  function porRenovar(a) { return new Date(a.hasta) - new Date() <= 60 * 864e5; }
  /** "12 meses, hasta el 12 de diciembre de 2027" (la fecha la calcula el servidor). */
  function vigenciaAnual(pago) { return '12 meses' + (pago.hasta ? ', hasta el ' + esc(fechaLarga(pago.hasta)) : ''); }
  function textoAcceso(a) {
    if (!a || a.origen === 'admin') return 'Administrador';
    if (a.nivel === 'lectura') return 'Solo lectura';
    if (a.origen === 'prueba') return 'Prueba gratis · ' + (a.dias === 1 ? 'queda 1 día' : 'quedan ' + a.dias + ' días');
    if (a.origen === 'cortesia') return 'Acceso completo' + (a.hasta ? ' hasta el ' + fmtDate(iso(new Date(new Date(a.hasta).getTime() - 1))) : '');
    if (anualTarjeta(a)) return 'Plan anual activo hasta el ' + fechaLarga(a.hasta);
    var sus = a.pago && a.pago.suscripcion;
    if (a.origen === 'stripe' && sus && sus.estado === 'activa' && new Date(sus.hasta) > new Date()) return 'Suscripción mensual activa';
    if (a.origen === 'stripe' && sus && sus.estado === 'por cancelar' && new Date(sus.hasta) > new Date()) return 'Suscripción mensual hasta el ' + fechaLarga(sus.hasta);
    if (a.origen === 'stripe' && sus && sus.estado === 'cancelada' && Math.abs(new Date(sus.hasta) - new Date(a.hasta)) < 864e5) return 'Suscripción mensual cancelada · acceso hasta el ' + fechaLarga(a.hasta);
    return 'Suscripción activa' + (a.hasta ? ' hasta el ' + fmtDate(iso(new Date(new Date(a.hasta).getTime() - 1))) : '');
  }
  /** Franja arriba en solo lectura (en todas las pantallas, discreta). */
  function franjaLectura() {
    if (!enLectura() || !S.data) return '';
    return '<div class="banner warn small row nowrap franja-lectura"><span class="grow">🔒 <b>Solo lectura.</b> ' + (esSup() ? 'La cuenta de la titular no tiene suscripción activa.' : 'Puedes ver y descargar todo.') + '</span>' +
      (esSup() ? '' : '<button class="btn" style="min-height:34px;padding:0 10px;flex:none" data-act="mas" data-v="suscripcion">Ver</button>') + '</div>';
  }
  /** Franja fija arriba cuando el grupo está archivado. */
  function franjaArchivado() {
    if (!archivado()) return '';
    return '<div class="banner info small row nowrap franja-lectura franja-archivado"><span class="grow">📦 <b>Grupo archivado · solo lectura.</b> Puedes ver y descargar todo.</span>' +
      (esSup() ? '' : '<button class="btn" style="min-height:44px;padding:0 10px;flex:none" data-act="grupo-archivar" data-id="' + esc(S.grupoId) + '" data-activo="1">Desarchivar</button>') + '</div>';
  }
  function cicloSiguiente(c) { var m = /^(\d{4})-(\d{4})$/.exec(String(c || '').trim()); return m ? (Number(m[1]) + 1) + '-' + (Number(m[2]) + 1) : ''; }
  var LS_AHORA_NO = 'sisifo_archivar_ahora_no:';
  function ahoraNoVigente(gid) { try { var t = Number(localStorage.getItem(LS_AHORA_NO + uidActual() + ':' + gid)); return !!t && Date.now() - t < 30 * 864e5; } catch (e) { return false; } }
  /** Tarjeta en Inicio: ya terminó el último trimestre y el grupo sigue sin archivar. */
  function tarjetaArchivar() {
    if (esSup() || enLectura() || !S.data || !S.data.grupo || S.data.grupo.activo === false) return '';
    var ps = S.data.periodos || []; if (!ps.length) return '';
    var fin = ps.reduce(function (m, x) { return x.fin > m ? x.fin : m; }, '');
    if (!(today() > fin) || ahoraNoVigente(S.grupoId)) return '';
    var G = S.data.grupo;
    return '<div class="card stack"><div><b>El ciclo ' + esc(G.ciclo || '') + ' terminó.</b> ¿Archivar ' + esc(G.nombre) + '? Tus datos se quedan guardados para consultarlos y descargarlos.</div>' +
      '<div class="row"><button class="btn primary" data-act="grupo-archivar" data-id="' + esc(S.grupoId) + '" data-activo="0" data-directo="1">Archivar</button><button class="btn ghost" data-act="archivar-ahora-no">Ahora no</button></div></div>';
  }
  /** Botón Archivar / Desarchivar del grupo (con confirmación en el manejador). */
  function botonArchivar(g) {
    if (!g || !g.id || esSup()) return '';
    return g.activo === false
      ? '<button type="button" class="btn block" data-act="grupo-archivar" data-id="' + esc(g.id) + '" data-activo="1">Desarchivar grupo</button><p class="muted small" style="margin:6px 0 0">Archivado: solo se puede ver y descargar. Al desarchivarlo vuelves a capturar.</p>'
      : '<button type="button" class="btn block" data-act="grupo-archivar" data-id="' + esc(g.id) + '" data-activo="0">Archivar grupo</button><p class="muted small" style="margin:6px 0 0">Úsalo al terminar el ciclo. Tus datos se quedan guardados para consultarlos y descargarlos.</p>';
  }
  /** Aviso en Inicio cuando a la prueba le queda una semana o menos. */
  function tarjetaPrueba() {
    var a = acceso();
    if (esSup() || a.nivel !== 'completo' || a.origen !== 'prueba' || a.dias == null || a.dias > 7) return '';
    return '<div class="card small row nowrap"><span class="grow">⏳ Tu prueba gratis termina ' + (a.dias <= 1 ? '<b>mañana</b>' : 'en <b>' + a.dias + ' días</b>') + '. Después tu información queda guardada y en solo lectura.</span>' +
      '<button class="btn sutil" style="flex:none" data-act="mas" data-v="suscripcion">Ver</button></div>';
  }
  /** iPhone: compra con Apple (mensual que se renueva o plan anual). Textos que pide la regla 3.1.2 de App Store. */
  function suscripcionApple(a, pago) {
    var restaurar = '<button class="btn sutil block" data-act="apple-restaurar">Restaurar compras</button>';
    var legal = '<p class="small muted" style="margin-bottom:0">Al comprar aceptas los <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Términos de uso (EULA)</a> y el <a href="aviso-privacidad.html" target="_blank" rel="noopener">Aviso de privacidad</a>.</p>';
    var sus = pago.suscripcion, mensualSinCancelar = !!sus && sus.estado === 'activa' && new Date(sus.hasta) > new Date();
    var renovar = anualTarjeta(a) && porRenovar(a) && !mensualSinCancelar;
    // El servidor no dice si la compra de Apple es mensual o anual: el texto sirve para las dos.
    if (pago.appleVigente) {
      return '<div class="card"><h3 style="margin-top:0">Tu suscripción en iPhone</h3><p class="small">La compraste con tu cuenta de Apple. Si es mensual, puedes cambiarla o cancelar la renovación en los Ajustes de tu iPhone. El plan anual no se renueva solo.</p>' +
        '<button class="btn block" data-act="apple-administrar">Administrar suscripción</button>' + restaurar + '</div>';
    }
    if (a.nivel === 'completo' && a.origen !== 'prueba' && !renovar) return '<div class="card">' + restaurar + '</div>';
    cargarProductosApple();
    var P = APPLE.productos || {}, m = P[PROD_APPLE.mensual], c = P[PROD_APPLE.ciclo];
    var precio = function (p) { return p ? esc(p.priceString) : (APPLE.cargando || !APPLE.productos ? '…' : '—'); };
    if (APPLE.productos && !c && (renovar || !m)) return '<div class="card"><p class="small" style="margin:0">Por ahora no se pueden hacer compras. Intenta más tarde.</p>' + restaurar + '</div>';
    return (a.origen === 'prueba' && a.nivel === 'completo' ? '<p class="small muted">Si compras durante tu prueba gratis, el cobro de Apple se hace al confirmar la compra. El año del plan anual empieza cuando termina tu prueba.</p>' : '') +
      (renovar ? '' : '<div class="card"><h3 style="margin-top:0">Mensual</h3>' +
      '<p style="font-size:1.6em;margin:4px 0"><b>' + precio(m) + '</b> <span class="small muted">al mes</span></p>' +
      '<p class="small">Suscripción de 1 mes que se renueva automáticamente. El cobro se hace a tu cuenta de Apple al confirmar la compra y en cada renovación, salvo que canceles al menos 24 horas antes de que termine el periodo. Puedes cancelarla en Ajustes → tu nombre → Suscripciones.</p>' +
      '<button class="btn primary block" data-act="apple-comprar" data-producto="' + PROD_APPLE.mensual + '"' + (m ? '' : ' disabled') + '>Suscribirme</button></div>') +
      '<div class="card"><h3 style="margin-top:0">Anual</h3>' +
      '<p style="font-size:1.6em;margin:4px 0"><b>' + precio(c) + '</b> <span class="small muted">pago único</span></p>' +
      '<p class="small">' + vigenciaAnual(pago) + '. No se renueva automáticamente.' + (renovar ? ' Se suman al final de tu plan actual.' : '') + '</p>' +
      '<button class="btn block" data-act="apple-comprar" data-producto="' + PROD_APPLE.ciclo + '"' + (c ? '' : ' disabled') + '>Comprar</button></div>' +
      '<div class="card">' + restaurar + legal + '</div>';
  }

  function viewSuscripcion() {
    var a = acceso();
    var estado = a.nivel === 'lectura'
      ? '<div class="banner warn"><b>Tu cuenta está en solo lectura.</b> ' + (a.origen === 'prueba' ? 'Tu prueba gratis terminó.' : 'Tu suscripción terminó.') + ' Tu información está completa y es tuya.</div>'
      : '<div class="banner ok"><b>' + esc(a.pago && a.pago.appleVigente ? 'Suscripción de Apple activa · se administra en Ajustes de tu iPhone' : textoAcceso(a)) + '</b></div>';
    var pago = a.pago || {}, sus = pago.suscripcion;
    var mensualActiva = sus && (sus.estado === 'activa' || sus.estado === 'por cancelar') && new Date(sus.hasta) > new Date();
    var anual = anualTarjeta(a), renovar = anual && porRenovar(a);
    var precio = function (n) { return '$' + Number(n).toLocaleString('es-MX'); };
    var portal = sus && sus.portal ? '<button class="btn block" data-act="suscripcion-portal">' + (mensualActiva ? 'Cambiar tarjeta, ver recibos o cancelar' : 'Ver mis recibos') + '</button>' : '';
    var opciones = '';
    if (pago.mensual && !renovar) opciones += '<div class="card"><h3 style="margin-top:0">Mensual</h3>' +
      '<p style="font-size:1.6em;margin:4px 0"><b>' + precio(pago.mensual) + '</b> <span class="small muted">al mes, IVA incluido</span></p>' +
      '<p class="small">Se cobra a tu tarjeta cada mes. <b>Cancela cuando quieras</b>: conservas el acceso hasta el final del mes pagado.</p>' +
      '<button class="btn primary block" data-act="suscripcion-pagar" data-plan="mensual">Suscribirme con tarjeta</button></div>';
    var opcionAnual = !pago.precio ? '' : '<div class="card"><h3 style="margin-top:0">Anual</h3>' +
      '<p style="font-size:1.6em;margin:4px 0"><b>' + precio(pago.precio) + '</b> <span class="small muted">pago único, IVA incluido</span></p>' +
      '<p class="small">' + vigenciaAnual(pago) + '. Sin renovación automática.' +
      (renovar ? ' Se suman al final de tu plan actual.' : pago.mensual ? ' Te sale más barato si usas la app más de ' + Math.floor(pago.precio / pago.mensual) + ' meses.' : '') + '</p>' +
      '<button class="btn ' + (pago.mensual && !renovar ? '' : 'primary ') + 'block" data-act="suscripcion-pagar" data-plan="ciclo">Pagar con tarjeta</button></div>';
    opciones += opcionAnual;
    var notaStripe = '<p class="small muted">Los pagos se hacen en Stripe, una plataforma segura; Sísifo no ve los datos de tu tarjeta.</p>';
    var notaAnual = '<p class="small muted">Tu plan anual no se renueva solo. Podrás renovarlo en los últimos 60 días; el año nuevo se suma al final.</p>';
    var activar = IOS && pago.apple ? suscripcionApple(a, pago)
      : NATIVO
      ? ''   // En Android no se vende dentro de la app ni se menciona dónde pagar (reglas de Google Play)
      : mensualActiva
        ? '<div class="card"><h3 style="margin-top:0">Suscripción mensual</h3><p class="small">' +
          (sus.estado !== 'por cancelar' ? 'Activa. Se renueva sola cada mes con tu tarjeta.'
            : anual ? 'Cancelaste la renovación. Tu plan anual sigue activo.'
            : 'Cancelaste la renovación. Tienes acceso hasta el <b>' + esc(fechaLarga(sus.hasta)) + '</b>; después tu cuenta pasa a solo lectura.') +
          '</p>' + portal + '</div>' +
          // Con la mensual sin cancelar, el servidor no deja pagar el anual
          (!anual ? '' : !renovar ? notaAnual : sus.estado === 'por cancelar' && pago.disponible ? opcionAnual + notaStripe : '')
      : anual && !renovar ? notaAnual + portal
      : a.origen === 'cortesia' || pago.appleVigente ? portal
      : pago.disponible
        ? (a.origen === 'prueba' && a.nivel === 'completo' ? '<p class="small muted">Si contratas durante tu prueba no pierdes días: el año del plan anual empieza cuando termina tu prueba, y en la mensual el primer cobro llega cuando termina tu prueba.</p>' : '') +
          opciones + notaStripe + portal
        : '<div class="card"><h3 style="margin-top:0">Activar suscripción</h3><p class="small" style="margin:0">Muy pronto podrás activarla aquí mismo con tarjeta. Si necesitas seguir capturando antes, escríbenos a <b>soporte@sisifo.mx</b> y te ayudamos.</p></div>';
    return '<h2>Mi suscripción</h2>' + estado +
      '<div class="card"><h3 style="margin-top:0">Todas las herramientas. Una sola suscripción.</h3>' +
      '<p class="small">Lista, trabajos, exámenes, calificaciones, boletas, suplentes y modo sin conexión: todo incluido, sin límite de grupos ni de alumnos.</p>' +
      '<h3>Tu información siempre te pertenece</h3><p class="small" style="margin:0">Si tu suscripción termina, tu cuenta pasa a <b>solo lectura</b>: puedes entrar, ver todo y descargar tus PDF y Excel cuando quieras. Solo se pausa la captura. También puedes borrar tu cuenta en Más → Mi cuenta.</p></div>' +
      activar;
  }

  // ===================== Guía: pasar trimestres anteriores =====================
  // Lleva de la mano a quien empieza con la app a mitad del ciclo: cada paso abre la pantalla de captura que ya
  // existe y, al guardar, regresa aquí. El avance se calcula con lo capturado; lo que no se puede calcular
  // (disciplina sin cambios, "ya revisé con la boleta", el modo y el aviso oculto) se recuerda en este celular.
  function guiaPref() {
    var k = 'sisifo_guia_' + S.grupoId, v = null;
    try { v = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { v = null; }
    v = v || {}; v.p = v.p || {};
    return v;
  }
  function guiaGuardar(v) { try { localStorage.setItem('sisifo_guia_' + S.grupoId, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  function guiaPrefPeriodo(pid) { var v = guiaPref(); return v.p[pid] || {}; }
  function guiaMarcar(pid, campo, valor) { var v = guiaPref(); v.p[pid] = v.p[pid] || {}; v.p[pid][campo] = valor; guiaGuardar(v); }
  /** Trimestres que ya empezaron y que no se empezaron usando la app (si ya pasaba lista en su primera semana, no hay nada que pasar). */
  function guiaPeriodos() {
    if (!S.data) return [];
    var hoy = today(), fechas = S.data.asistencia.map(function (r) { return r[0]; }).sort(), primera = fechas[0];
    return S.data.periodos.filter(function (p) {
      if (p.inicio > hoy) return false;
      if (!primera) return true;
      var d = new Date(p.inicio + 'T12:00:00'); d.setDate(d.getDate() + 7);
      return primera > iso(d);
    });
  }

  /** Pasos de un trimestre con su estado. */
  function guiaPasos(p) {
    var ix = Calc.indexar(S.data), pref = guiaPrefPeriodo(p.id), C = CAMPOS();
    var enP = function (f) { return f >= p.inicio && f <= p.fin; };
    var conFinal = function (c) { return !!(ix.carga[p.id + '|FINAL_' + c.id] || {}).TOTAL; };
    var pend = function (lista) { return lista.filter(function (x) { return !x.hecho; }).map(function (x) { return x.c.id; }); };
    var porMateria = function (fn) { return C.map(function (c) { return { c: c, hecho: fn(c) }; }); };
    var cuenta = function (l) { var n = l.filter(function (x) { return x.hecho; }).length; return { n: n, de: l.length, pendientes: pend(l), hecho: l.length > 0 && n === l.length }; };
    var actual = p.inicio <= today() && today() <= p.fin;
    var modo = actual ? 'detalle' : pref.modo || 'detalle'; // del trimestre que corre todavía no hay boleta
    var pasos = [];
    var nAl = alumnosActivos().length;
    pasos.push({ id: 'alumnos', titulo: 'Alumnos', hecho: nAl > 0, texto: nAl ? plural(nAl, 'alumno', 'alumnos') + ' en la lista' : 'Pega la lista completa: un alumno por renglón.' });

    var cargaAsis = ix.carga[p.id + '|ASIS'] || {}, diasApp = Object.keys(ix.asis).filter(enP).length;
    var hayAsis = !!cargaAsis.TOTAL || diasApp > 0;
    pasos.push({ id: 'asis', titulo: 'Asistencia de ' + p.nombre, opcional: modo === 'final', hecho: hayAsis,
      texto: hayAsis ? [cargaAsis.TOTAL ? plural(Number(cargaAsis.TOTAL), 'día', 'días') + ' de la libreta' : '', diasApp ? plural(diasApp, 'día', 'días') + ' con lista en la app' : ''].filter(Boolean).join(' · ')
        : 'Cuántos días hubo clase y cuántos asistió cada alumno.' });

    if (modo === 'final') {
      var fin = cuenta(porMateria(conFinal));
      pasos.push({ id: 'final', titulo: 'Calificaciones de la boleta', hecho: fin.hecho, pendientes: fin.pendientes, avance: fin,
        texto: 'La calificación final de cada materia, tal como la entregaste. <b>' + fin.n + ' de ' + fin.de + ' materias</b>' });
    } else {
      var trab = cuenta(porMateria(function (c) {
        return conFinal(c) || !!(ix.carga[p.id + '|TRAB_' + c.id] || {}).TOTAL || S.data.actividades.some(function (a) { return a.campo === c.id && enP(a.fecha); });
      }));
      pasos.push({ id: 'trab', titulo: 'Trabajos por materia', hecho: trab.hecho, pendientes: trab.pendientes, avance: trab,
        texto: 'Cuántos trabajos dejaste y cuántos entregó cada alumno. <b>' + trab.n + ' de ' + trab.de + ' materias</b>' });
      var ex = cuenta(porMateria(function (c) { return conFinal(c) || !!Calc.examenDe(S.data, p.id, c.id, 'trimestral'); }));
      pasos.push({ id: 'ex', titulo: 'Exámenes por materia', hecho: ex.hecho, pendientes: ex.pendientes, avance: ex,
        opcional: actual, texto: (actual ? 'Cuando lo apliques: n' : 'N') + 'úmero de preguntas y aciertos de cada alumno. <b>' + ex.n + ' de ' + ex.de + ' materias</b>' });
      var hayDisc = Object.keys(ix.disciplina[p.id] || {}).length > 0 || !!pref.disc;
      pasos.push({ id: 'disc', titulo: 'Disciplina', opcional: true, hecho: hayDisc, texto: hayDisc ? 'Lista' : 'Todos empiezan con ' + (S.data.grupo.disciplinaMax || 10) + '; cambia solo a quien bajó.' });
    }
    if (!actual) pasos.push({ id: 'revisar', titulo: 'Compara con tu boleta', hecho: !!pref.revisado,
      texto: pref.revisado ? 'Ya revisaste que coincida' : 'Revisa que el promedio de cada alumno coincida con el que entregaste.' });
    var cuentan = pasos.filter(function (x) { return !x.opcional; });
    return { modo: modo, actual: actual, pasos: pasos, hechos: cuentan.filter(function (x) { return x.hecho; }).length, total: cuentan.length };
  }

  /** Tarjeta de Inicio: aparece mientras falte algo y no se haya ocultado. */
  function tarjetaGuia() {
    if (esSup() || guiaPref().oculto) return '';
    var ps = guiaPeriodos(); if (!ps.length) return '';
    var est = ps.map(function (p) { return { p: p, g: guiaPasos(p) }; });
    if (est.every(function (x) { return x.g.hechos === x.g.total; })) return '';
    var sig = est.filter(function (x) { return x.g.hechos < x.g.total; })[0];
    var barra = function (x) {
      var pct = Math.round(x.g.hechos / x.g.total * 100);
      var rotulo = x.g.hechos === x.g.total ? 'Ver' : x.g.hechos > 1 ? 'Seguir' : 'Empezar';
      return '<div class="guia-fila"><div class="guia-av"><div class="small muted" style="margin-bottom:4px">' + esc(x.p.nombre) + ' · ' + x.g.hechos + ' de ' + x.g.total + ' pasos</div>' +
        '<div class="guia-barra"><div style="width:' + pct + '%"></div></div></div>' +
        '<button class="btn' + (x === sig ? ' primary' : '') + '" data-act="guia-abrir" data-v="' + x.p.id + '" aria-label="' + rotulo + ' ' + esc(x.p.nombre) + '">' + rotulo + '</button></div>';
    };
    return '<div class="card guia-tarjeta"><h3 style="margin-top:0">📒 ¿Vienes de la libreta?</h3>' +
      '<p class="small" style="margin:0 0 10px">Te llevo paso a paso para pasar lo que ya tienes de ' + est.map(function (x) { return '<b>' + esc(x.p.nombre) + '</b>'; }).join(' y ') + '. Puedes dejarlo a medias: aquí se guarda tu avance.</p>' +
      est.map(barra).join('') +
      '<div class="row" style="margin-top:12px"><button class="btn sutil" data-act="guia-ocultar">Ahora no</button></div></div>';
  }

  function viewGuia() {
    var ps = guiaPeriodos();
    if (!ps.length) return '<h2>Pasar mis trimestres</h2><div class="banner info">Todavía no empieza ningún trimestre. Revisa las fechas en Más → Periodos y porcentajes.</div>';
    if (!S.guia || !ps.some(function (p) { return p.id === S.guia.pid; })) {
      var primero = ps.filter(function (p) { var g = guiaPasos(p); return g.hechos < g.total; })[0] || ps[0];
      S.guia = { pid: primero.id, paso: null, activa: false };
    }
    var p = ps.filter(function (x) { return x.id === S.guia.pid; })[0], G = guiaPasos(p);
    var sig = G.pasos.filter(function (x) { return !x.hecho && !x.opcional; })[0];
    var html = '<h2 style="margin-bottom:4px">Pasar mis trimestres</h2>' +
      '<div class="chips" style="margin:8px 0 10px">' + ps.map(function (x) {
        var g = guiaPasos(x);
        return '<button class="chip' + (x.id === p.id ? ' active' : '') + '" data-act="guia-periodo" data-v="' + x.id + '">' + esc(x.nombre) + ' · ' + (g.hechos === g.total ? '✓' : g.hechos + ' de ' + g.total) + '</button>';
      }).join('') + '</div>';
    if (!G.actual) html += '<div class="card"><div class="small" style="margin-bottom:8px"><b>¿Qué tienes de ' + esc(p.nombre) + '?</b></div><div class="chips" style="margin:0;flex-wrap:wrap">' +
      '<button class="chip' + (G.modo === 'detalle' ? ' active' : '') + '" data-act="guia-modo" data-v="detalle">Trabajos y exámenes</button>' +
      '<button class="chip' + (G.modo === 'final' ? ' active' : '') + '" data-act="guia-modo" data-v="final">Solo la calificación final</button></div>' +
      '<p class="muted small" style="margin:8px 0 0">' + (G.modo === 'final'
        ? 'Escribes la calificación de la boleta de cada materia y esa es la que cuenta. Las gráficas de trabajos y exámenes de ' + esc(p.nombre) + ' quedan vacías.'
        : 'Pasas el detalle de tu libreta y la app calcula las calificaciones con tus porcentajes.') + '</p></div>';
    html += '<div class="banner info small">' + (G.actual
      ? 'De <b>' + esc(p.nombre) + '</b> pasa solo lo que tenías antes de usar la app; lo que captures día a día se suma.'
      : 'Ten a la mano tu <b>libreta</b> y la <b>boleta de ' + esc(p.nombre) + '</b>.') + ' Cada paso abre la pantalla donde se captura; al guardar te lleva a la siguiente materia que falte y, al terminar el paso, a Inicio.</div>';
    var n = 0;
    html += '<div class="list">' + G.pasos.map(function (x) {
      n++;
      var esSig = sig && x.id === sig.id;
      var boton = x.id === 'revisar' ? (x.hecho ? 'Ver' : 'Revisar') : x.hecho && !x.pendientes ? 'Ver' : x.hecho ? 'Ver' : 'Pasar';
      var extra = x.id === 'disc' && !x.hecho ? '<button class="btn sutil" style="flex:none" data-act="guia-disc-listo">Nadie bajó</button>' : '';
      return '<div class="item' + (esSig ? ' guia-sig' : '') + '"><span class="ic" style="font-weight:700">' + (x.hecho ? '✓' : n) + '</span>' +
        '<div class="name"><b>' + x.titulo + (x.opcional ? ' <span class="muted">(opcional)</span>' : '') + '</b><small>' + x.texto + '</small></div>' +
        extra + '<button class="btn' + (esSig ? ' primary' : '') + '" style="flex:none" data-act="guia-paso" data-v="' + x.id + '">' + boton + '</button></div>';
    }).join('') + '</div>';
    if (G.hechos === G.total) html += '<div class="banner ok" style="margin-top:12px">🎉 ' + esc(p.nombre) + ' quedó completo.' +
      (ps.some(function (x) { var g = guiaPasos(x); return g.hechos < g.total; }) ? ' Sigue con el otro trimestre arriba.' : ' Ya tienes todo en la app.') + '</div>';
    return '<button class="btn ghost" data-act="mas" data-v="" style="margin-bottom:8px">‹ Más</button>' + html;
  }

  /** Franja arriba de la pantalla de un paso: dónde va y cómo volver. */
  function franjaGuia() {
    if (!S.guia || !S.guia.activa || (S.view === 'mas' && S.mas === 'guia')) return '';
    var p = S.data.periodos.filter(function (x) { return x.id === S.guia.pid; })[0]; if (!p) return '';
    var G = guiaPasos(p), x = G.pasos.filter(function (y) { return y.id === S.guia.paso; })[0]; if (!x) return '';
    var det = x.avance ? ' (' + x.avance.n + ' de ' + x.avance.de + ' materias)' : '';
    var nota = x.id === 'revisar' ? 'Compara la columna del promedio con tu boleta.' : x.avance ? 'Al guardar sigues con la siguiente materia.' : 'Al guardar regresas a Inicio.';
    return '<div class="banner info small guia-franja"><div class="row nowrap"><span class="grow">📒 <b>Guía ' + esc(p.nombre) + '</b> · ' + x.titulo + det + '</span>' +
      '<button class="btn" style="min-height:34px;padding:0 10px;flex:none" data-act="guia-volver">Ver guía</button></div>' +
      '<div class="muted" style="margin-top:4px">' + nota + '</div>' +
      (x.id === 'revisar' && !x.hecho ? '<button class="btn primary" style="margin-top:8px;width:100%" data-act="guia-revisado">✓ Coincide con mi boleta</button>' : '') + '</div>';
  }

  /** Abre la pantalla de un paso (y la materia que falta, si es por materia). */
  function guiaIrPaso(id, materiaElegida) {
    var p = S.data.periodos.filter(function (x) { return x.id === S.guia.pid; })[0]; if (!p) return;
    var x = guiaPasos(p).pasos.filter(function (y) { return y.id === id; })[0]; if (!x) return;
    var materia = materiaElegida || (x.pendientes && x.pendientes[0]) || (CAMPOS()[0] || {}).id;
    S.periodoId = p.id; S.guia.paso = id; S.guia.activa = true; S.guia.tok = (S.guia.tok || 0) + 1;
    S.ex.key = null; S.disc.key = null; S.carga.key = null; S.pts.key = null; S.trab.editing = null; S.asis = null;
    if (id === 'alumnos') { S.view = 'mas'; S.mas = 'alumnos'; }
    else if (id === 'asis') { S.view = 'mas'; S.mas = 'carga'; S.carga.concepto = 'ASIS'; }
    else if (id === 'trab') { S.view = 'mas'; S.mas = 'carga'; S.carga.concepto = 'TRAB_' + materia; }
    else if (id === 'final') { S.view = 'mas'; S.mas = 'carga'; S.carga.concepto = 'FINAL_' + materia; }
    else if (id === 'ex') { S.view = 'examenes'; S.mas = null; S.ex.tipo = 'trimestral'; S.ex.campo = materia; }
    else if (id === 'disc') { S.view = 'examenes'; S.mas = null; S.ex.campo = 'DISC'; }
    else if (id === 'revisar') { S.view = 'calificaciones'; S.mas = null; S.cal.tab = 'TODOS'; }
    render(); window.scrollTo(0, 0);
  }
  function guiaAbrir() { S.view = 'mas'; S.mas = 'guia'; if (S.guia) { S.guia.activa = false; S.periodoId = S.guia.pid; } render(); window.scrollTo(0, 0); }
  /** Dónde está la pantalla de captura (para saber si sigue igual cuando termina un guardado). */
  function guiaPantalla() { return [S.grupoId, S.periodoId, S.view, S.mas, S.carga.concepto, S.ex.tipo, S.ex.campo].join('|'); }
  /** Foto de la guía al tocar Guardar. null si no se está en un paso de la guía. materia: la que se guarda (si el paso es por materia). */
  function guiaContexto(materia) {
    if (!S.guia || !S.guia.activa) return null;
    return { guia: S.guia, tok: S.guia.tok, pid: S.guia.pid, paso: S.guia.paso, pantalla: guiaPantalla(), materia: materia || null };
  }
  /** Sigue siendo la misma guía, el mismo paso y la misma pantalla de cuando se tocó Guardar. */
  function guiaVigente(c) {
    return !!c && S.guia === c.guia && S.guia.activa && S.guia.tok === c.tok && S.guia.pid === c.pid && S.guia.paso === c.paso && guiaPantalla() === c.pantalla;
  }
  /** Deja la guía y va a Inicio (donde sigue la tarjeta «Seguir con…»). */
  function guiaInicio() {
    if (S.guia) S.guia.activa = false;
    S.view = 'inicio'; S.mas = null; S.dirty = false;
    S.ex.key = null; S.disc.key = null; S.carga.key = null; S.pts.key = null; S.trab.editing = null; S.asis = null;
    render(); window.scrollTo(0, 0);
  }
  /**
   * Después de guardar dentro de un paso: la siguiente materia que falte, o Inicio si el paso quedó completo
   * (los pasos de un solo guardado también van a Inicio). Recibe la foto de guiaContexto(); si la pantalla o el grupo
   * cambiaron mientras se guardaba, no mueve nada y devuelve false. Las materias que se acaban de guardar no se
   * vuelven a ofrecer en esta guía aunque sigan contando como pendientes (por ejemplo, con total 0).
   */
  function guiaDespuesDeGuardar(c) {
    if (!c) return false;
    if (S.guia === c.guia && c.materia) { var h = S.guia.hechas = S.guia.hechas || {}; (h[c.paso] = h[c.paso] || {})[c.materia] = true; }
    if (!guiaVigente(c)) return false;
    var p = S.data && S.data.periodos.filter(function (x) { return x.id === S.guia.pid; })[0];
    var x = p && guiaPasos(p).pasos.filter(function (y) { return y.id === S.guia.paso; })[0];
    var hechas = (S.guia.hechas || {})[c.paso] || {};
    var faltan = x && x.pendientes ? x.pendientes.filter(function (m) { return !hechas[m]; }) : [];
    if (faltan.length) {
      var orden = CAMPOS().map(function (m) { return m.id; }), i = orden.indexOf(c.materia);
      var sig = faltan.filter(function (m) { return orden.indexOf(m) > i; })[0] || faltan[0];
      guiaIrPaso(c.paso, sig);
    } else if (c.paso === 'trab' && x && !x.hecho && x.pendientes && x.pendientes.length) {
      // Total 0 (o sin trabajos aún): la guía sigue contando la materia como pendiente, así que no se manda a Inicio
      S.carga.key = null; render();
      toast('Guardaste 0 trabajos, así que la guía sigue marcando ' + (x.pendientes.length > 1 ? 'esas materias' : 'esa materia') + ' como pendiente. Pon cuántos trabajos dejaste en la libreta (más de 0) y vuelve a guardar.', true);
    } else guiaInicio();
    return true;
  }

  /**
   * Cierra un guardado de Totales de la libreta. Solo toca el borrador y el aviso de cambios si la pantalla sigue siendo
   * la que se guardó (si ya estás en otra materia u otra pantalla, ese borrador es tuyo y no se borra). Si el guardado
   * subió pero no se pudo traer lo nuevo, te quedas donde estás: no se avanza con datos viejos.
   */
  function despuesDeGuardarCarga(pant, cg, ok) {
    var igual = guiaPantalla() === pant;
    if (!igual) { guiaDespuesDeGuardar(cg); return; }
    S.dirty = false;
    if (!ok) { toast('Se guardó, pero no se pudo actualizar la pantalla. Revisa tu conexión y vuelve a entrar a Totales.', true); return; }
    S.carga.key = null;
    if (!guiaDespuesDeGuardar(cg)) render();
  }

  function viewInicio() {
    var ix = Calc.indexar(S.data), hoy = today(), p = periodo(), activos = alumnosActivos();
    var nombre = S.user && S.user.nombre ? String(S.user.nombre).split(' ')[0] : '';
    var html = '<div class="ini-saludo"><h2>' + (nombre ? 'Hola, ' + esc(nombre) : 'Inicio') + '</h2><span class="muted">' + esc(fmtDate(hoy)) + (periodoDeFecha(hoy) ? ' · ' + esc(periodoDeFecha(hoy).nombre) : '') + '</span></div>';
    var viejo = misItems()[0];
    if (viejo && Date.now() - new Date(viejo.capturadoEn).getTime() > 24 * 3600 * 1000) {
      html += '<div class="banner warn">⚠️ Tienes cambios guardados solo en este celular desde el ' + esc(fmtHora(viejo.capturadoEn)) + '. Conéctate a internet para que se suban; si borras los datos del navegador antes, se pierden. <a href="#" data-act="cola-ver">Ver cambios</a></div>';
    }
    if (!activos.length) return html + primerosPasos();

    // El trimestre elegido arriba no es el de hoy: decirlo, porque las tarjetas de abajo son de ese trimestre.
    var pAct = periodoDeFecha(hoy);
    if (p && pAct && p.id !== pAct.id) html += '<div class="banner info small row nowrap"><span class="grow">Estás viendo <b>' + esc(p.nombre) + '</b>. Hoy corre <b>' + esc(pAct.nombre) + '</b>.</span><button class="btn" style="min-height:36px;padding:0 12px;flex:none" data-act="ir-periodo-actual">Ver ' + esc(pAct.nombre) + '</button></div>';

    html += tarjetaPrueba() + tarjetaArchivar() + tarjetaGuia();

    // --- Hoy ---
    var pHoy = periodoDeFecha(hoy), dow = new Date(hoy + 'T12:00:00').getDay(), hoyHtml;
    if (dow === 0 || dow === 6) hoyHtml = '<p class="muted">Fin de semana: no hay clases.</p>';
    else if (!pHoy) hoyHtml = '<p class="muted">Hoy está fuera del ciclo escolar.</p>';
    else if (ix.sinClase[hoy]) hoyHtml = '<p><b>Día sin clase:</b> ' + esc(ix.sinClase[hoy]) + '</p>';
    else {
      var reg = ix.asis[hoy];
      if (reg && Object.keys(reg).length) {
        var c = { F: 0, R: 0, J: 0 };
        activos.forEach(function (a) { if (c[reg[a.id]] != null) c[reg[a.id]]++; });
        hoyHtml = '<div class="row nowrap"><span class="ini-estado ok">Registrada</span><span class="grow small muted">' +
          ([c.F ? plural(c.F, 'falta', 'faltas') : '', c.R ? plural(c.R, 'retardo', 'retardos') : '', c.J ? plural(c.J, 'justificada', 'justificadas') : ''].filter(Boolean).join(' · ') || 'Asistieron todos') + '</span>' +
          (puede('asistencia') ? '<button class="btn ghost" data-act="ini-asis" data-f="' + hoy + '">Ver</button>' : '') + '</div>';
      } else {
        hoyHtml = '<div class="row nowrap"><span class="ini-estado pend">Pendiente</span><span class="grow small muted">Asistencia de hoy sin registrar</span>' +
          (puede('asistencia') ? '<button class="btn primary" data-act="ini-asis" data-f="' + hoy + '">Pasar lista</button>' : '') + '</div>';
      }
    }
    html += '<div class="card"><h3>📋 Hoy</h3>' + hoyHtml + '</div>';

    if (!p) return html + '<div class="banner warn">Configura los periodos en Más → Periodos.</div>';

    // --- Pendientes del periodo ---
    var pend = [];
    if (puede('asistencia')) {
      var desde = addDays(hoy, -21); if (desde < p.inicio) desde = p.inicio;
      var hasta = addDays(hoy, -1); if (hasta > p.fin) hasta = p.fin;
      var sinLista = desde <= hasta ? diasHabiles(desde, hasta, ix).filter(function (f) { return !ix.asis[f]; }) : [];
      if (sinLista.length) pend.push('<div class="item clickable" data-act="ini-asis" data-f="' + sinLista[sinLista.length - 1] + '"><span class="ic">📋</span><div class="name"><b>' + plural(sinLista.length, 'día', 'días') + ' sin asistencia</b><small>En las últimas 3 semanas: ' +
        sinLista.slice(-4).map(fmtDate).map(esc).join(', ') + (sinLista.length > 4 ? '…' : '') + '</small></div><span>›</span></div>');
    }
    if (puede('trabajos')) {
      S.data.actividades.filter(function (a) { return a.fecha >= p.inicio && a.fecha <= p.fin; }).forEach(function (a) {
        var e = ix.entregas[a.id] || {};
        var faltan = activos.filter(function (al) { return e[al.id] == null; }).length;
        if (faltan) pend.push('<div class="item clickable" data-act="ini-trab" data-id="' + a.id + '"><span class="ic">📝</span><div class="name"><b>' + esc(a.titulo) + '</b><small>' + esc(campoNombre(a.campo)) + ' · ' + esc(fmtDate(a.fecha)) + ' · ' + plural(faltan, 'alumno', 'alumnos') + ' sin capturar</small></div><span>›</span></div>');
      });
    }
    if (puede('examenes')) {
      var sinEx = CAMPOS().filter(function (c) { return !Calc.examenDe(S.data, p.id, c.id, 'trimestral'); });
      if (sinEx.length) pend.push('<div class="item clickable" data-act="ini-examen" data-v="' + sinEx[0].id + '"><span class="ic">🧪</span><div class="name"><b>Examen de ' + esc(p.nombre) + ': ' + (CAMPOS().length - sinEx.length) + ' de ' + CAMPOS().length + ' materias</b><small>Falta: ' + sinEx.map(function (c) { return esc(c.nombre); }).join(', ') + '</small></div><span>›</span></div>');
    }
    html += '<div class="card"><h3>Pendientes · ' + esc(p.nombre) + '</h3>' + (pend.length ? '<div class="list menu-list">' + pend.join('') + '</div>' : '<p class="muted">Todo al día. 🎉</p>') + '</div>';

    // --- Cómo va el grupo ---
    if (puede('calificaciones')) {
      var R = Calc.calcular(S.data, p.id), enRiesgo = Calc.riesgo(S.data, p.id);
      var faltas = R.alumnos.map(function (f) { return { f: f, n: f.asis.posibles - f.asis.asistio }; })
        .filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
      html += '<div class="card"><h3>📊 Cómo va el grupo · ' + esc(p.nombre) + '</h3>' +
        '<div class="ini-prom"><div><span class="muted small">Promedio del grupo</span>' + gradeHtml(R.resumen.PROM.promedio) + '</div>' +
        '<div class="ini-campos">' + R.campos.map(function (c) { return '<span><small>' + esc(c.nombre) + '</small>' + gradeHtml(R.resumen[c.id].promedio) + '</span>'; }).join('') + '</div></div>' +
        '<h4>⚠️ Necesitan apoyo (' + enRiesgo.length + ')</h4>' +
        (enRiesgo.length ? '<div class="list">' + enRiesgo.slice(0, 5).map(function (r) {
          return '<div class="item clickable" data-act="cal-detalle" data-id="' + r.fila.alumno.id + '"><div class="name">' + esc(r.fila.alumno.nombre) + '<small>' + r.motivos.slice(0, 2).map(function (m) { return esc(m.t); }).join(' · ') + '</small></div>' + gradeHtml(r.fila.promedioOficial != null ? r.fila.promedioOficial : r.fila.promedio) + '<span>›</span></div>';
        }).join('') + '</div>' + (enRiesgo.length > 5 ? '<p class="small"><a href="#" data-act="ini-riesgo">Ver los ' + enRiesgo.length + '</a></p>' : '') : '<p class="muted small">Ningún alumno en riesgo por ahora.</p>') +
        '<h4>Más faltas</h4>' +
        (faltas.length ? '<div class="list">' + faltas.map(function (x) {
          return '<div class="item clickable" data-act="cal-detalle" data-id="' + x.f.alumno.id + '"><div class="name">' + esc(x.f.alumno.nombre) + '</div><span class="badge">' + plural(x.n, 'falta', 'faltas') + ' de ' + x.f.asis.posibles + '</span><span>›</span></div>';
        }).join('') + '</div>' : '<p class="muted small">Sin faltas en el periodo.</p>') +
        '</div>';
    }

    // --- Cierre del trimestre ---
    var cierre;
    if (p.fin < hoy) cierre = esc(p.nombre) + ' terminó el ' + esc(fmtDate(p.fin)) + '.';
    else {
      var restan = diasHabiles(hoy > p.inicio ? hoy : p.inicio, p.fin, ix).length;
      cierre = '<b>' + plural(restan, 'día de clase', 'días de clase') + '</b> para el cierre de ' + esc(p.nombre) + ' (' + esc(fmtDate(p.fin)) + ').';
    }
    html += '<div class="card"><h3>📅 Trimestre</h3><p style="margin:0">' + cierre + '</p></div>';
    return html;
  }

  // ===================== Asistencia =====================
  function ensureAsis(fecha) {
    if (!fecha && !(S.asis && S.asis.fecha)) {
      fecha = today();
      while ([0, 6].indexOf(new Date(fecha + 'T12:00:00').getDay()) >= 0) fecha = addDays(fecha, -1);
    }
    fecha = fecha || S.asis.fecha;
    var rec = {};
    S.data.asistencia.forEach(function (r) { if (r[0] === fecha) rec[r[1]] = r[2]; });
    var saved = Object.keys(rec).length > 0;
    var estados = {};
    alumnosActivos().forEach(function (a) { estados[a.id] = rec[a.id] || 'P'; });
    S.asis = { fecha: fecha, estados: estados, saved: saved };
    S.dirty = false;
  }

  function viewAsistencia() {
    if (!alumnosActivos().length) return primerosPasos();
    if (!S.asis) ensureAsis();
    var A = S.asis, f = A.fecha;
    var sinClase = S.data.diasSinClase.filter(function (d) { return d.fecha === f; })[0];
    var p = periodoDeFecha(f);
    var dow = new Date(f + 'T12:00:00').getDay();

    var html = '<div class="card"><div class="row nowrap">' +
      '<button class="icon-btn" data-act="asis-dia" data-d="-1">‹</button>' +
      campoFecha(f, 'data-change="asis-fecha" min="' + (S.data.periodos[0] ? S.data.periodos[0].inicio : '') + '" max="' + today() + '"') +
      '<button class="icon-btn" data-act="asis-dia" data-d="1">›</button></div>' +
      (f > today() || dow === 0 || dow === 6 || !p || sinClase ? '' : '<div class="muted small" style="margin-top:6px">' + (A.saved ? (misItems().some(function (x) { return x.clave === 'dia|' + S.grupoId + '|' + f; }) ? '<b style="color:var(--warn)">Guardada en el celular, por subir</b>' : '<b style="color:var(--ok)">Guardada</b>') : '<b style="color:var(--warn)">Sin capturar</b>') + '</div>') + '</div>';
    var btnPorc = p ? '<button class="btn sutil block" style="margin-top:8px" data-act="asis-porcentajes">Lista de asistencia</button>' : '';

    if (f > today()) return html + '<div class="banner warn">Ese día todavía no llega; no se puede pasar lista por adelantado.</div><button class="btn block" data-act="asis-hoy">Ir a hoy</button>';
    if (dow === 0 || dow === 6) return html + '<div class="banner info">Es fin de semana, no hay clases.</div><button class="btn block" data-act="asis-hoy">Ir a hoy</button>';
    if (!p) return html + '<div class="banner warn">Esta fecha está fuera del ciclo escolar (ningún trimestre la incluye).</div><button class="btn block" data-act="asis-hoy">Ir a hoy</button>';

    if (sinClase) {
      html += '<div class="banner warn"><b>Día sin clase:</b> ' + esc(sinClase.motivo) + '<br><span class="small">No cuenta para asistencias.</span></div>' +
        '<button class="btn block" data-act="asis-quitar-sinclase">Quitar “sin clase” y pasar lista</button>' + btnPorc;
      return soloVer(!fechaEditable(f), html);
    }

    if (!alumnosActivos().length) return html + '<div class="banner info">Este grupo todavía no tiene alumnos. Agrégalos en <b>Más → Alumnos</b> (puedes pegar la lista completa).</div><button class="btn primary block" data-act="mas" data-v="alumnos">Agregar alumnos</button>';
    var cuenta = { P: 0, F: 0, R: 0, J: 0 };
    Object.keys(A.estados).forEach(function (k) { cuenta[A.estados[k]]++; });
    html += '<div class="stats" style="margin-bottom:12px">' + ['P', 'F', 'R', 'J'].map(function (k) {
      return '<div class="stat"><b class="st-' + k + '" style="background:none">' + cuenta[k] + '</b><span>' + ESTADOS[k].label + '</span></div>';
    }).join('') + '</div>';

    var ro = !fechaEditable(f);
    var totales = p ? Calc.asistenciasPeriodo(S.data, p.id) : {};
    html += '<div class="row nowrap hint-editar" style="margin-bottom:6px"><b class="grow">Lista del día</b>' + ayuda('Toca el estado de cada alumno para cambiarlo: Asistió → Faltó → Retardo → Justificada.', 'Lista del día') + '</div>';
    html += '<div class="list">' + alumnosVisibles().map(function (a) {
      var e = A.estados[a.id], t = totales[a.id];
      return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) +
        (t ? '<small>' + t.asistio + '/' + t.posibles + ' en ' + esc(p.nombre) + '</small>' : '') + '</div>' +
        '<button class="state st-' + e + '" data-act="asis-toggle" data-id="' + a.id + '">' + ESTADOS[e].label + '</button></div>';
    }).join('') + '</div>';
    html += '<div style="margin-top:12px" class="row"><button class="btn" data-act="asis-todos">Todos asistieron</button>' + (A.saved && !puede('eliminar') ? '' : '<button class="btn ghost" data-act="asis-sinclase">Marcar día sin clase</button>') + '</div>' + btnPorc;
    html += '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="asis-guardar">' + (A.saved ? 'Guardar cambios' : 'Guardar asistencia') + '</button></div></div>';
    return soloVer(ro, html);
  }

  // ===================== Trabajos =====================
  function campoChips(sel, act, conTodas) {
    return '<div class="chips">' + (conTodas ? '<button class="chip' + (sel === 'TODAS' ? ' active' : '') + '" data-act="' + act + '" data-v="TODAS">Todas</button>' : '') + CAMPOS().map(function (c) {
      return '<button class="chip' + (c.id === sel ? ' active' : '') + '" data-act="' + act + '" data-v="' + c.id + '">' + c.nombre + '</button>';
    }).join('') + '</div>';
  }

  function viewTrabajos() {
    var T = S.trab;
    if (T.editing) return viewActividad();
    if (!CAMPOS().length) return '<div class="banner warn">Este grupo no tiene materias activas. Agrégalas en Más → Materias.</div>';
    // Los chips de materia son un filtro; "Todas" muestra el trimestre completo. La materia se elige al crear.
    if (T.campo !== 'TODAS') T.campo = campoValido(T.campo);
    var todas = T.campo === 'TODAS';
    var p = periodo();
    var esTar = T.tipo === 'tarea';
    var html = '<div class="chips chips-tipo" style="margin-bottom:8px"><button class="chip' + (esTar ? '' : ' active') + '" data-act="trab-tipo" data-v="trabajo">Trabajos</button><button class="chip' + (esTar ? ' active' : '') + '" data-act="trab-tipo" data-v="tarea">Tareas</button></div>' + campoChips(T.campo, 'trab-campo', true);
    if (!p) return html + '<div class="banner warn">Configura los periodos en Más → Periodos.</div>';
    var ix = Calc.indexar(S.data);
    var visibles = {}; CAMPOS().forEach(function (c) { visibles[c.id] = true; });
    var acts = S.data.actividades.filter(function (a) { return (a.tipo === 'tarea') === esTar && (todas ? visibles[a.campo] : a.campo === T.campo) && a.fecha >= p.inicio && a.fecha <= p.fin; })
      .sort(function (a, b) { return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0; });
    var n = alumnosActivos().length;
    var libreta = esTar ? 0 : todas
      ? CAMPOS().reduce(function (s, c) { var k = ix.carga[p.id + '|TRAB_' + c.id]; return s + (k ? Number(k.TOTAL) || 0 : 0); }, 0)
      : Number((ix.carga[p.id + '|TRAB_' + T.campo] || {}).TOTAL) || 0;
    html += '<div class="row" style="margin:12px 0"><div class="grow"><h2 style="margin:0">' + (todas ? 'Todas las materias' : esc(campoNombre(T.campo))) + '</h2><span class="muted small">' + (esTar ? plural(acts.length, 'tarea', 'tareas') : plural(acts.length, 'trabajo', 'trabajos')) + ' en ' + esc(p.nombre) +
      (libreta ? ' + ' + libreta + ' de la libreta' : '') + '</span></div>' + (periodoEditable(p) ? '<button class="btn primary" data-act="trab-nueva">+ Nueva</button>' : '') + '</div>';
    if (!acts.length) html += '<div class="banner info">Aún no hay ' + (esTar ? 'tareas ' : 'trabajos ') + (todas ? '' : 'de esta materia ') + 'en ' + esc(p.nombre) + '. Toca “+ Nueva” para registrar la primera.</div>';
    var itemTrab = function (a) {
      var e = ix.entregas[a.id] || {};
      var hechos = alumnosActivos().reduce(function (s, al) { return s + (Number(e[al.id]) || 0); }, 0);
      var conN = alumnosActivos().filter(function (al) { return e[al.id] != null; }).length;
      var futura = a.tipo === 'tarea' && a.fecha > today() && !conN;
      var insignia = futura ? 'Próxima' : a.modalidad === 'numero' ? conN + '/' + n + ' con nota' : fmt1(hechos).replace('.0', '') + '/' + n;
      return '<div class="item clickable" data-act="trab-abrir" data-id="' + a.id + '"><div class="name"><b>' + esc(a.titulo) + '</b><small>' + (todas ? esc(campoNombre(a.campo)) + ' · ' : '') + (futura ? 'Se entrega el ' : '') + esc(fmtDate(a.fecha)) + (a.modalidad === 'numero' ? ' · con número' : '') + '</small></div><span class="badge">' + insignia + '</span><span>›</span></div>';
    };
    html += '<div class="list">' + acts.map(itemTrab).join('') + '</div>';
    // Tareas con fecha después del fin de este trimestre: se ven aquí para poder abrirlas, editarlas o borrarlas
    if (esTar && p.fin >= today()) {
      var prox = S.data.actividades.filter(function (a) { return a.tipo === 'tarea' && (todas ? visibles[a.campo] : a.campo === T.campo) && a.fecha > p.fin; })
        .sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
      if (prox.length) html += '<h3 style="margin-top:18px">Próximas</h3><p class="muted small" style="margin:0 0 8px">Son de un trimestre que todavía no empieza; ahí contarán.</p><div class="list">' + prox.map(itemTrab).join('') + '</div>';
    }
    return html;
  }

  function abrirActividad(a) {
    var ix = Calc.indexar(S.data);
    var e = a && a.id ? (ix.entregas[a.id] || {}) : {};
    var valores = {};
    var modalidad = a && a.modalidad === 'numero' ? 'numero' : 'entrega';
    alumnosActivos().forEach(function (al) {
      if (modalidad === 'numero') valores[al.id] = a && a.id && e[al.id] != null ? String(Math.round(Number(e[al.id]) * 10)) : '';
      else valores[al.id] = a && a.id && e[al.id] != null ? Number(e[al.id]) : 1;
    });
    var per = periodo(), fDef = today();
    if (per && (fDef < per.inicio || fDef > per.fin)) fDef = per.fin < today() ? per.fin : per.inicio;
    if (!(a && a.id)) { var hab = ultimoHabil(fDef > today() ? today() : fDef, ix); if (!per || (hab >= per.inicio && hab <= per.fin)) fDef = hab; }   // mismas reglas que Lista: sin sábado, domingo ni día sin clase
    S.trab.editing = { id: a && a.id, titulo: a ? a.titulo : '', fecha: a ? a.fecha : fDef, fechaOriginal: a ? a.fecha : null, tipo: a ? (a.tipo === 'tarea' ? 'tarea' : 'trabajo') : S.trab.tipo, campo: a ? a.campo : (S.trab.campo === 'TODAS' ? '' : S.trab.campo), modalidad: modalidad, valores: valores };
    S.dirty = !(a && a.id);
  }

  function viewActividad() {
    var E = S.trab.editing;
    var hechos = 0, num = E.modalidad === 'numero', conNota = 0;
    Object.keys(E.valores).forEach(function (k) { if (num) { if (E.valores[k] !== '') conNota++; } else hechos += E.valores[k]; });
    var ro = !!E.fechaOriginal && !fechaEditable(E.fechaOriginal);
    var per = periodo(), fMin = per ? per.inicio : '', fMax = per ? per.fin : '', s = SUP();
    var esTar = E.tipo === 'tarea', futura = esTar && E.fecha > today();
    if (esTar) { var ultimo = S.data.periodos.reduce(function (m, q) { return q.fin > m ? q.fin : m; }, ''); if (ultimo) fMax = ultimo; }   // las tareas pueden ser de días que todavía no llegan
    else if (!fMax || fMax > today()) fMax = today();   // no se registran trabajos de días que todavía no llegan
    if (s && !s.permisos.fueraPeriodo) { if (s.desde > fMin) fMin = s.desde; if (s.hasta < fMax || !fMax) fMax = s.hasta; }
    var head = '<div class="row" style="margin-bottom:8px"><button class="btn ghost" data-act="trab-volver">‹ Volver</button></div>';
    var opciones = (E.campo ? '' : '<option value="" selected disabled>Elige la materia</option>') + CAMPOS().map(function (c) { return '<option value="' + c.id + '"' + (c.id === E.campo ? ' selected' : '') + '>' + esc(c.nombre) + '</option>'; }).join('');
    var html = '<div class="card stack"><div class="field"><span>Tipo</span><div class="row"><button class="btn' + (esTar ? '' : ' primary') + '" data-act="trab-tipo-ed" data-v="trabajo">Trabajo</button><button class="btn' + (esTar ? ' primary' : '') + '" data-act="trab-tipo-ed" data-v="tarea">Tarea</button></div></div><label class="field"><span>Materia</span><select data-input="trab-campo">' + opciones + '</select></label><label class="field"><span>Nombre de ' + (esTar ? 'la tarea' : 'la actividad') + '</span><input type="text" data-input="trab-titulo" value="' + esc(E.titulo) + '" placeholder="Ej: Sustantivos y adjetivos"></label>' +
      '<div class="field"><span>Fecha</span><div class="row nowrap">' + campoFecha(E.fecha, 'data-input="trab-fecha"' + (fMin ? ' min="' + fMin + '"' : '') + (fMax ? ' max="' + fMax + '"' : '')) + '</div></div>' +
      '<div class="field"><span>Cómo se califica</span>' + (E.id
        ? '<b>' + (num ? 'Con número (1 a 10)' : 'Entregó / No / Medio') + '</b>'
        : '<div class="row"><button class="btn' + (num ? '' : ' primary') + '" data-act="trab-modo" data-v="entrega">Entregó / No / Medio</button><button class="btn' + (num ? ' primary' : '') + '" data-act="trab-modo" data-v="numero">Con número</button></div>') + '</div></div>' +
      (futura
        ? '<div class="banner info">Se entrega el <b>' + esc(fmtDate(E.fecha)) + '</b>. Se guarda sin entregas; cuando llegue el día, ábrela para marcar quién entregó.</div>'
        : num
        ? '<div class="trab-resumen"><div class="row nowrap"><span class="grow"><b>' + conNota + '</b> de ' + alumnosActivos().length + ' con calificación</span>' + ayuda('Escribe un número entero del 1 al 10 para cada alumno. Déjalo vacío si todavía no lo capturas.', 'Calificar con número') + '</div></div>'
        : '<div class="trab-resumen"><div class="row nowrap"><span class="grow"><b>' + fmt1(hechos).replace('.0', '') + '</b> de ' + alumnosActivos().length + ' entregaron</span>' + ayuda('Todos inician como “Entregó”. Toca el estado de cada alumno para cambiarlo: Entregó → No → Medio.', 'Entregas') + '</div>' +
          '<div class="row trab-botones"><button class="btn grow" data-act="trab-todos">Todos entregaron</button><button class="btn grow" data-act="trab-nadie">Nadie entregó</button></div></div>') +
      (futura ? '' : '<div class="list">' + alumnosVisibles().map(function (a, i) {
        var v = E.valores[a.id];
        if (num) return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" class="nota-num" data-input="trab-num" data-id="' + a.id + '" data-i="' + i + '" value="' + esc(v) + '" placeholder="—" aria-label="Calificación de ' + esc(nombreVis(a)) + '" enterkeyhint="next"></div>';
        return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><button class="state ' + ENTREGA[v].cls + '" data-act="trab-toggle" data-id="' + a.id + '">' + ENTREGA[v].label + '</button></div>';
      }).join('') + '</div>');
    if (E.id && puede('eliminar')) html += '<div style="margin-top:14px"><button class="btn danger block" data-act="trab-eliminar">Eliminar ' + (esTar ? 'tarea' : 'actividad') + '</button></div>';
    html += '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="trab-guardar">Guardar ' + (esTar ? 'tarea' : 'actividad') + '</button></div></div>';
    return head + soloVer(ro, html);
  }

  // ===================== Exámenes =====================
  function cargarExamen() {
    var X = S.ex;
    var key = X.tipo + '|' + X.campo + '|' + (X.tipo === 'diagnostico' ? Calc.periodoDiag(S.data, S.periodoId) : S.periodoId) + '|' + S.data.examenes.length;
    if (X.key === key) return;
    var ex = Calc.examenDe(S.data, S.periodoId, X.campo, X.tipo);
    var ix = Calc.indexar(S.data);
    var res = ex ? (ix.resultados[ex.id] || {}) : {};
    X.reactivos = ex ? ex.reactivos : '';
    X.valores = {};
    alumnosActivos().forEach(function (a) { X.valores[a.id] = res[a.id] == null ? '' : res[a.id]; });
    X.existe = !!ex; X.key = key; S.dirty = false;
  }

  function viewExamenes() {
    var X = S.ex, p = periodo();
    if (X.campo === 'DISC') return chipsExamen(p) + soloVer(!puede('examenes') || !periodoEditable(p), viewDisciplina(true), !puede('examenes') ? 'tu acceso no incluye capturar' : null);
    if (String(X.campo).indexOf('K:') === 0) {
      var kk = conceptoPorClave(X.campo.slice(2));
      if (kk) return chipsExamen(p) + soloVer(!puede('examenes') || !periodoEditable(p), viewPuntos(kk), !puede('examenes') ? 'tu acceso no incluye capturar' : null);
      X.campo = null;
    }
    if (!CAMPOS().length) return '<div class="banner warn">Este grupo no tiene materias activas. Agrégalas en Más → Materias.</div>';
    if (X.tipo === 'trimestral' && !p) return chipsExamen(p) + '<div class="banner warn">Configura los periodos en Más → Periodos.</div>';
    if (X.campo === 'TODAS') return chipsExamen(p) + resumenExamenes(p);
    X.campo = campoValido(X.campo);
    cargarExamen();
    var html = '';
    var r = Number(X.reactivos) || 0;
    var cals = alumnosActivos().map(function (a) { var v = X.valores[a.id]; return v === '' || !r ? null : Number(v) / r * 10; });
    var d = Calc.distribucion(cals);
    html += '<div class="card stack" style="margin-top:12px"><label class="field"><span>Materia</span><select data-change="ex-materia">' + CAMPOS().map(function (c) { return '<option value="' + c.id + '"' + (c.id === X.campo ? ' selected' : '') + '>' + esc(c.nombre) + '</option>'; }).join('') + '</select></label><div class="row nowrap"><label class="field grow"><span>Número de reactivos (preguntas)</span><input type="number" min="1" inputmode="numeric" data-input="ex-reactivos" value="' + esc(X.reactivos) + '"></label></div>' +
      '<div class="row nowrap" style="margin-top:8px"><span class="muted small grow">Promedio del grupo: ' + fmt1(d.promedio) + (X.existe ? '' : ' · <b style="color:var(--warn)">Sin capturar</b>') + '</span>' +
      '<button class="icon-btn info-btn' + (S.ex.info ? ' active' : '') + '" data-act="ex-info" title="Alumnos por calificación" aria-label="Alumnos por calificación">ⓘ</button></div>' +
      (S.ex.info ? '<div class="small" style="margin-top:8px"><div class="stats" style="grid-template-columns:repeat(3,1fr)">' +
        '<div class="stat" style="background:var(--bad-bg)"><b style="color:var(--bad)">' + d.bajo + '</b><span>menos de 6.5</span></div>' +
        '<div class="stat" style="background:var(--warn-bg)"><b style="color:var(--warn)">' + d.medio + '</b><span>6.5 a 8.9</span></div>' +
        '<div class="stat" style="background:var(--ok-bg)"><b style="color:var(--ok)">' + d.alto + '</b><span>9 o más</span></div></div></div>' : '') +
      '</div>';
    html += '<div class="row" style="margin-bottom:8px"><span class="grow hint-editar"><b>Aciertos</b> ' + ayuda('Escribe los aciertos de cada alumno. Déjalo vacío si el alumno faltó al examen.', 'Captura de aciertos') + '</span><button class="btn" data-act="pegar-abrir" data-tipo="ex">📋 Pegar lista</button></div>';
    html += '<div class="list">' + alumnosVisibles().map(function (a, i) {
      var v = X.valores[a.id];
      var cal = v === '' || !r ? null : Number(v) / r * 10;
      return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '<small>' + (v === '' ? 'Faltó / sin capturar' : 'Calificación ' + fmt1(cal)) + '</small></div>' +
        '<input type="number" min="0" inputmode="numeric" data-input="ex-aciertos" data-id="' + a.id + '" data-i="' + i + '" value="' + esc(v) + '" enterkeyhint="next"></div>';
    }).join('') + '</div>';
    if (X.existe && puede('eliminar')) html += '<div style="margin-top:14px"><button class="btn danger block" data-act="ex-eliminar">Eliminar este examen</button></div>';
    html += '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="ex-guardar">Guardar examen</button></div></div>';
    var diagOpc = X.tipo === 'diagnostico' && p && Calc.periodoDiag(S.data, p.id);
    if (diagOpc) html = '<div class="banner info small" style="margin-top:12px">El diagnóstico de ' + esc(p.nombre) + ' es <b>opcional</b>: aplícalo solo si quieres medir cómo empieza el grupo este trimestre. No cuenta para la calificación. Si no lo capturas, las gráficas usan el diagnóstico de inicio de ciclo.</div>' + html;
    var roEx = !puede('examenes') || (X.tipo === 'diagnostico' ? (esSup() && !SUP().permisos.fueraPeriodo) : !periodoEditable(p));
    return chipsExamen(p) + soloVer(roEx, html, !puede('examenes') ? 'tu acceso no incluye capturar' : X.tipo === 'diagnostico' ? 'el diagnóstico es de inicio de ciclo' : null);
  }

  /** "Todas": cómo va el examen elegido (diagnóstico o del trimestre) en cada materia; tocar una abre su captura. */
  function resumenExamenes(p) {
    var X = S.ex, ix = Calc.indexar(S.data), activos = alumnosActivos(), n = activos.length;
    var titulo = X.tipo === 'diagnostico' ? (p && Calc.periodoDiag(S.data, p.id) ? 'Diagnóstico ' + esc(p.nombre) + ' (opcional)' : 'Diagnóstico') : 'Examen ' + esc(p.nombre);
    var hechos = 0;
    var filas = CAMPOS().map(function (c) {
      var ex = Calc.examenDe(S.data, p ? p.id : null, c.id, X.tipo);
      var res = ex ? (ix.resultados[ex.id] || {}) : {}, r = ex ? Number(ex.reactivos) || 0 : 0;
      var cals = activos.map(function (a) { var v = res[a.id]; return v == null || v === '' || !r ? null : Number(v) / r * 10; });
      var con = cals.filter(function (v) { return v != null; }).length;
      if (ex) hechos++;
      var prom = Calc.distribucion(cals).promedio;
      return '<div class="item clickable" data-act="ex-campo" data-v="' + c.id + '"><div class="name"><b>' + esc(c.nombre) + '</b><small>' +
        (ex ? con + ' de ' + n + ' con calificación' : '<span style="color:var(--warn)">Sin capturar</span>') + '</small></div>' +
        (ex ? gradeHtml(prom) : '') + '<span>›</span></div>';
    }).join('');
    return '<div class="row" style="margin:12px 0"><div class="grow"><h2 style="margin:0">' + titulo + '</h2><span class="muted small">' + hechos + ' de ' + CAMPOS().length + ' materias capturadas · promedio del grupo</span></div></div>' +
      '<div class="list">' + filas + '</div>';
  }

  /** Porcentaje efectivo en una materia (si hay conceptos que no aplican ahí, lo demás se escala para sumar 100). */
  function pctEf(peso, materia) {
    var fuera = Calc.conceptos(S.data).reduce(function (s, k) { return s + (Calc.aplicaEn(k, materia) ? 0 : k.peso); }, 0);
    var v = 100 - fuera > 0 ? peso * 100 / (100 - fuera) : 0;
    return (Math.round(v * 10) / 10) + '%';
  }
  function conceptosDe(materia) { return Calc.conceptos(S.data).filter(function (k) { return Calc.aplicaEn(k, materia); }); }

  function conceptoPorClave(c) { return Calc.conceptos(S.data).filter(function (k) { return k.clave === c; })[0]; }

  /** El diagnóstico normal es el de inicio de ciclo; en los demás trimestres es opcional. */
  function diagEtiqueta(p) {
    if (!p || !Calc.periodoDiag(S.data, p.id)) return 'Diagnóstico';
    return (Calc.tieneDiagPropio(S.data, p.id) ? '' : '+ ') + 'Diagnóstico ' + esc(p.nombre);
  }

  /** Fila 1: qué se captura (diagnóstico, examen del trimestre, disciplina, otros conceptos). Fila 2: la materia (solo en exámenes). */
  function chipsExamen(p) {
    var X = S.ex, otro = X.campo === 'DISC' || String(X.campo).indexOf('K:') === 0;
    var chip = function (activo, act, v, texto) { return '<button class="chip' + (activo ? ' active' : '') + '" data-act="' + act + '" data-v="' + v + '">' + texto + '</button>'; };
    return '<div class="chips" style="margin-bottom:8px">' +
      chip(!otro && X.tipo === 'diagnostico', 'ex-tipo', 'diagnostico', diagEtiqueta(p)) +
      chip(!otro && X.tipo === 'trimestral', 'ex-tipo', 'trimestral', 'Examen ' + esc(p ? p.nombre : 'trimestral')) +
      chip(X.campo === 'DISC', 'ex-campo', 'DISC', '⭐ Disciplina') +
      Calc.conceptos(S.data).map(function (k) { return chip(X.campo === 'K:' + k.clave, 'ex-campo', 'K:' + esc(k.clave), '🏷️ ' + esc(k.nombre)); }).join('') +
      '</div>' +
      (otro ? '' : '<div class="chips">' + chip(X.campo === 'TODAS', 'ex-campo', 'TODAS', 'Todas') + CAMPOS().map(function (c) { return chip(c.id === X.campo, 'ex-campo', c.id, c.nombre); }).join('') + '</div>');
  }

  /** Captura de un concepto extra (participación, proyecto…). */
  function viewPuntos(k) {
    var p = periodo();
    if (!p) return '<div class="banner warn">Configura los periodos primero.</div>';
    var P = S.pts;
    var materia = '';
    if (k.tipo === 'materia') {
      var aplic = CAMPOS().filter(function (c) { return Calc.aplicaEn(k, c.id); });
      if (!aplic.length) return '<div class="banner warn" style="margin-top:12px">' + esc(k.nombre) + ' no aplica en ninguna materia visible. Revísalo en Más → Periodos y porcentajes.</div>';
      if (!aplic.some(function (c) { return c.id === P.materia; })) P.materia = aplic[0].id;
      materia = P.materia;
    }
    var key = p.id + '|' + k.clave + '|' + materia + '|' + (S.data.puntos || []).length;
    if (P.key !== key) {
      var m = Calc.indexar(S.data).puntos[p.id + '|' + k.clave + '|' + materia] || {};
      P.valores = {}; alumnosActivos().forEach(function (a) { P.valores[a.id] = m[a.id] == null ? '' : m[a.id]; });
      P.key = key; S.dirty = false;
    }
    var html = '<div style="margin-top:12px"></div>';
    if (k.tipo === 'materia') {
      html += '<p class="muted small" style="margin:0 0 6px">' + esc(k.nombre) + ' se califica por materia. Elige la materia:</p><div class="chips" style="margin-bottom:10px">' + CAMPOS().filter(function (c) { return Calc.aplicaEn(k, c.id); }).map(function (c) {
        return '<button class="chip' + (c.id === materia ? ' active' : '') + '" data-act="pts-materia" data-v="' + c.id + '">' + c.nombre + '</button>';
      }).join('') + '</div>';
    }
    html += '<div class="banner info small"><b>' + esc(k.nombre) + '</b> de <b>' + esc(p.nombre) + '</b>' + (k.tipo === 'materia' ? ' en <b>' + esc(campoNombre(materia)) + '</b>' : '') + ': puntos de 0 a ' + k.max + '. Vale ' + (k.tipo === 'materia' ? pctEf(k.peso, materia) + ' de la calificación de esta materia' : k.peso + '% de ' + (k.materias && k.materias.length ? 'la calificación de: <b>' + k.materias.map(campoNombre).filter(Boolean).map(esc).join(', ') + '</b>' : 'la calificación de <b>cada</b> materia')) + '.</div>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn" data-act="pts-todos">Poner ' + k.max + ' a los vacíos</button><button class="btn" data-act="pegar-abrir" data-tipo="pts">📋 Pegar lista</button></div>' +
      '<div class="list">' + alumnosVisibles().map(function (a) {
        return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><input type="number" min="0" max="' + k.max + '" step="0.5" inputmode="decimal" data-input="pts" data-id="' + a.id + '" value="' + esc(P.valores[a.id]) + '"></div>';
      }).join('') + '</div><div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="pts-guardar">Guardar ' + esc(k.nombre.toLowerCase()) + '</button></div></div>';
    return html;
  }

  /** Ventana para pegar calificaciones desde Excel u otro lado. tipo: 'ex' | 'disc' */
  function modalPegar(tipo) {
    var kp = tipo === 'pts' ? conceptoPorClave(S.ex.campo.slice(2)) : null;
    var max = tipo === 'ex' ? Number(S.ex.reactivos) : tipo === 'carga' ? (Number(S.carga.total) > 0 ? Number(S.carga.total) : Infinity) : kp ? kp.max : S.data.grupo.disciplinaMax;
    if (tipo === 'carga' && S.carga.concepto.indexOf('TRAB_') !== 0) return;
    if (tipo === 'ex' && !(max > 0)) return toast('Primero escribe el número de reactivos', true);
    openModal('<div class="row"><h2 class="grow">Pegar ' + (tipo === 'ex' ? 'aciertos' : tipo === 'carga' ? 'trabajos entregados' : kp ? esc(kp.nombre.toLowerCase()) : 'puntos de disciplina') + '</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div>' +
      ordenPegarHTML(tipo) +
      '<p class="muted small">Copia la columna desde Excel (o escribe un renglón por alumno) y pégala aquí. Puede ser:</p>' +
      '<ul class="muted small" style="margin:0 0 8px;padding-left:18px"><li>Solo los números, ' + (tipo === 'carga' ? 'un renglón por alumno, en el mismo orden que ves en la pantalla (si copias menos o más renglones, o algo que no sea número, no se llena nada hasta que lo corrijas). Un renglón vacío = sin dato; 0 = no entregó ningún trabajo' : 'en el orden de la lista. Un renglón vacío o “F” = ' + (tipo === 'ex' ? 'faltó' : 'sin dato')) + '.</li>' + (tipo === 'carga' ? '' : '<li>Número de lista y valor: <code>5 18</code></li><li>Nombre y valor: <code>Acosta Angel 18</code></li>') + '</ul>' +
      '<textarea id="pegar-texto" style="min-height:180px;font-family:ui-monospace,monospace" placeholder="18&#10;16&#10;17&#10;…"></textarea>' +
      '<div id="pegar-resultado" class="small" style="margin:8px 0"></div>' +
      '<div class="row"><button class="btn grow" data-act="pegar-revisar" data-tipo="' + tipo + '" data-max="' + max + '" data-concepto="' + esc(tipo === 'carga' ? S.carga.concepto : '') + '">Revisar</button><button class="btn primary grow" data-act="pegar-aplicar" data-tipo="' + tipo + '" data-max="' + max + '" data-concepto="' + esc(tipo === 'carga' ? S.carga.concepto : '') + '" disabled>Llenar lista</button></div>' +
      '<p class="muted small" style="margin-top:8px">Después de llenar la lista revisa los valores y toca <b>Guardar</b>.</p>');
    setTimeout(function () { var t = document.getElementById('pegar-texto'); if (t) t.focus(); }, 50);
  }

  /** Dice con qué orden se pega: es el mismo que se ve en la captura. */
  function ordenPegarHTML(tipo) {
    var v = alumnosVisibles(), o = ordenLista(), nom = ORDENES_LISTA.filter(function (x) { return x[0] === o; })[0][1];
    return '<div class="banner info small" style="margin:0 0 8px"><b>Orden de esta lista: ' + esc(nom.toLowerCase()) + '.</b> El renglón 1 es ' + (v[0] ? '#' + v[0].num + ' ' + esc(nombreVis(v[0])) : '—') +
      (v[1] ? ', el 2 es #' + v[1].num + ' ' + esc(nombreVis(v[1])) : '') + '. ' + (tipo === 'carga' ? 'Pega una sola columna, un renglón por alumno, en ese orden.' : 'Pega en ese orden o escribe el número de lista o el nombre en cada renglón.') + '</div>';
  }
  function revisarPegado(el) {
    var visibles = alumnosVisibles();
    var res = Pegado.interpretar(document.getElementById('pegar-texto').value, visibles, { max: Number(el.dataset.max), estricto: el.dataset.tipo === 'carga' });
    var out = document.getElementById('pegar-resultado');
    out.innerHTML = '<div class="banner ' + (res.problemas.length ? 'warn' : 'ok') + '" style="margin:0"><b>' + res.asignados + ' de ' + visibles.length + ' alumnos</b> se llenarán' +
      (res.modo === 'nombre' ? ' (buscando por nombre)' : ' (en el orden de esta pantalla)') + '.' +
      (res.previa.length ? '<div class="small" style="margin-top:4px">Para comprobar: ' + res.previa.slice(0, 3).map(function (q) {
        var al = visibles.filter(function (x) { return x.id === q.id; })[0];
        return 'renglón ' + q.renglon + ' → #' + q.num + ' ' + esc(al ? nombreVis(al) : '') + (q.valor === '' ? ' (sin dato)' : ': ' + q.valor);
      }).join(' · ') + (res.previa.length > 3 ? '…' : '') + '</div>' : '') +
      (res.problemas.length ? '<ul style="margin:6px 0 0;padding-left:18px">' + res.problemas.slice(0, 8).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + (res.problemas.length > 8 ? '<li>…y ' + (res.problemas.length - 8) + ' más</li>' : '') + '</ul>' : '') + '</div>';
    document.querySelector('[data-act="pegar-aplicar"]').disabled = res.asignados === 0;
    return res;
  }

  // ===================== Calificaciones =====================
  function viewCalificaciones() {
    var p = periodo();
    if (!p) return '<div class="banner warn">Configura los periodos en Más → Periodos.</div>';
    var R = Calc.calcular(S.data, p.id);
    var w = S.data.grupo.pesos;
    var especiales = ['TODOS', 'GRAF', 'RIESGO', 'BOLETA', 'ESP'];
    var tab = especiales.indexOf(S.cal.tab) >= 0 ? S.cal.tab : (campoValido(S.cal.tab) === S.cal.tab ? S.cal.tab : 'TODOS');
    var enRiesgo = Calc.riesgo(S.data, p.id);
    var html = '<div class="chips" style="margin-bottom:8px"><button class="chip' + (tab === 'TODOS' ? ' active' : '') + '" data-act="cal-tab" data-v="TODOS">Resumen</button>' +
      '<button class="chip' + (tab === 'RIESGO' ? ' active' : '') + '" data-act="cal-tab" data-v="RIESGO">⚠️ En riesgo (' + enRiesgo.length + ')</button>' +
      '<button class="chip' + (tab === 'GRAF' ? ' active' : '') + '" data-act="cal-tab" data-v="GRAF">📊 Gráficas</button>' +
      '<button class="chip' + (tab === 'BOLETA' ? ' active' : '') + '" data-act="cal-tab" data-v="BOLETA">🎓 Cierre de boleta</button>' +
      '<button class="chip' + (tab === 'ESP' ? ' active' : '') + '" data-act="cal-tab" data-v="ESP">🧑‍🏫 Especialistas</button></div>' +
      '<div class="chips" style="margin-bottom:10px">' + CAMPOS().map(function (c) { return '<button class="chip' + (tab === c.id ? ' active' : '') + '" data-act="cal-tab" data-v="' + c.id + '">' + c.nombre + '</button>'; }).join('') + '</div>';
    html += '<div class="row nowrap" style="margin-bottom:6px"><span class="grow">' + (tab === 'GRAF' || tab === 'BOLETA' || tab === 'ESP' ? '' : '<b>Resumen</b> ' + ayuda('Toca a un alumno para ver su resumen completo.', 'Resumen')) + '</span>' +
      '<button class="icon-btn info-btn' + (S.cal.info ? ' active' : '') + '" data-act="cal-info" title="Cómo se calcula" aria-label="Cómo se calcula">ⓘ</button></div>';
    if (S.cal.info) {
      html += '<div class="card small" style="padding:10px 12px"><b>' + esc(p.nombre) + '</b> · ' + R.posiblesAsis + ' días de clase<br>' +
        'Cada materia: Examen ' + w.examen + '% · Trabajos ' + w.trabajos + '%' + (R.separaTareas ? ' · Tareas ' + w.tareas + '%' : '') + ' · Asistencia ' + w.asistencia + '% · Disciplina ' + w.disciplina + '%' +
        Calc.conceptos(S.data).map(function (k) { return ' · ' + esc(k.nombre) + ' ' + k.peso + '%'; }).join('') +
        '<br><span class="muted">Rojo: menos de 6.5 · Amarillo: 6.5 a 8.9 · Verde: 9 o más. Se cambian en Más → Periodos y porcentajes.</span></div>';
    }

    // Disciplina sin capturar ya no baja la calificación: todos empiezan con el máximo.
    R.conceptos.forEach(function (k) {
      if (!k.peso) return;
      var falta = 0;
      if (!R.conceptoConDatos[k.clave]) { html += '<div class="banner info small">Todavía no capturas <b>' + esc(k.nombre) + '</b>; mientras tanto no cuenta en la calificación.' + (puede('examenes') ? ' <a href="#" data-act="ir-concepto" data-v="' + esc(k.clave) + '">Capturar</a>' : '') + '</div>'; return; }
      R.alumnos.forEach(function (f) { R.campos.forEach(function (c) { if (f.campos[c.id].cal != null && f.campos[c.id].extras[k.clave] && f.campos[c.id].extras[k.clave].pesoEf > 0 && f.campos[c.id].extras[k.clave].valor == null) falta++; }); });
      if (falta) html += '<div class="banner warn small">Falta capturar <b>' + esc(k.nombre) + '</b> (' + falta + ' ' + (k.tipo === 'materia' ? 'calificaciones' : 'en total') + '; cuentan como 0).' + (puede('examenes') ? ' <a href="#" data-act="ir-concepto" data-v="' + esc(k.clave) + '">Capturar</a>' : '') + '</div>';
    });

    if (tab === 'BOLETA') return html + soloVer(!periodoEditable(p), viewBoleta(R, p));
    if (tab === 'ESP') return html + soloVer(!periodoEditable(p), viewEspecialistas(R, p));
    if (tab === 'RIESGO') return html + viewRiesgo(enRiesgo, p);
    if (tab === 'GRAF') return html + viewGraficas(R, p);
    if (tab === 'TODOS') {
      if (enRiesgo.length) html += '<div class="banner warn small">⚠️ <b>' + enRiesgo.length + ' alumno' + (enRiesgo.length === 1 ? '' : 's') + ' en riesgo</b> en ' + esc(p.nombre) + '. <a href="#" data-act="cal-tab" data-v="RIESGO">Ver quiénes y por qué</a></div>';
      html += '<div class="table-wrap"><table><thead><tr><th>#</th><th class="left">Alumno</th>' + CAMPOS().map(function (c) { return '<th>' + c.nombre.slice(0, 4) + '</th>'; }).join('') + '<th title="Disciplina (puntos)">⭐ Disc.</th><th>Prom.</th></tr></thead><tbody>' +
        filasVisibles(R.alumnos).map(function (f) {
          var dp = f.disc.puntos;
          return '<tr class="clickable" data-act="cal-detalle" data-id="' + f.alumno.id + '"><td>' + f.alumno.num + '</td><td class="name">' + esc(nombreVis(f.alumno)) + '</td>' +
            CAMPOS().map(function (c) { var x = f.campos[c.id]; return '<td>' + boletaHtml(x, R.hayBoleta) + (x.parcial && x.oficial == null ? '<sup class="muted" title="Parcial: falta ' + x.faltan.join(', ') + '">*</sup>' : '')+ (x.faltaEsp.length ? '<sup class="aviso-esp" title="Falta nota de ' + esc(x.faltaEsp.join(', ')) + '">*</sup>' : '') + '</td>'; }).join('') +
            '<td><span class="g ' + nivel(f.disc.efectivos / f.disc.max * 10) + '">' + f.disc.efectivos + '</span></td><td>' + promBoletaHtml(f, R.hayBoleta) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      var pc = R.porCampo[tab];
      html += '<div class="table-wrap"><table><thead><tr><th>#</th><th class="left">Alumno</th><th>Examen<br>' + (pc.examen ? pc.examen.reactivos + ' r.' : '—') + '</th><th>Trabajos<br>de ' + pc.posibles + '</th>' + (R.separaTareas ? '<th>Tareas<br>de ' + pc.posiblesTareas + '</th>' : '') + '<th>Asist.<br>de ' + R.posiblesAsis + '</th><th>Disc.</th>' +
        conceptosDe(tab).map(function (k) { return '<th>' + esc(k.nombre.slice(0, 10)) + '<br>de ' + k.max + '</th>'; }).join('') + '<th>Cal.</th></tr></thead><tbody>' +
        filasVisibles(R.alumnos).map(function (f) {
          var c = f.campos[tab];
          return '<tr class="clickable" data-act="cal-detalle" data-id="' + f.alumno.id + '"><td>' + f.alumno.num + '</td><td class="name">' + esc(nombreVis(f.alumno)) + '</td><td>' + (c.examen.aciertos == null ? 'Faltó' : c.examen.aciertos) + '</td><td>' + fmt1(c.trabajos.hechos).replace('.0', '') + '</td>' + (R.separaTareas ? '<td>' + fmt1(c.tareas.hechos).replace('.0', '') + '</td>' : '') + '<td>' + f.asis.asistio + '</td><td>' + f.disc.efectivos + '</td>' +
            conceptosDe(tab).map(function (k) { var e = c.extras[k.clave]; return '<td>' + (e.valor == null ? '—' : e.valor) + '</td>'; }).join('') + '<td>' + boletaHtml(c, R.hayBoleta) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }

    html += '<h3 style="margin-top:16px">Distribución</h3><div class="table-wrap"><table><thead><tr><th class="left">Campo</th><th>6</th><th>7-8</th><th>9-10</th><th>Prom.</th></tr></thead><tbody>' +
      CAMPOS().concat([{ id: 'PROM', nombre: 'Promedio general' }]).map(function (c) {
        var d = R.resumen[c.id];
        return '<tr><td class="left">' + c.nombre + '</td><td>' + d.bajo + '</td><td>' + d.medio + '</td><td>' + d.alto + '</td><td>' + gradeHtml(d.promedio) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    if (puede('descargar')) html += '<div style="margin-top:14px" class="row"><button class="btn primary grow" data-act="exportar">⬇ Descargar Excel</button></div>';
    return html;
  }

  // ----- Cierre de boleta -----
  function viewBoleta(R, p) {
    var campos = CAMPOS();
    var B = S.cal.bol || (S.cal.bol = { campo: null, key: null, v: {} });
    if (!B.campo || !campos.some(function (c) { return c.id === B.campo; })) { B.campo = campos[0] ? campos[0].id : null; B.key = null; }
    if (!B.campo) return '<div class="banner warn">Primero elige las materias del grupo en Más.</div>';
    var key = S.grupoId + '|' + p.id + '|' + B.campo + '|' + S.data.boleta.length;
    if (B.key && B.key !== key && S.dirty && B.key.indexOf(S.grupoId + '|' + p.id + '|' + B.campo + '|') === 0) B.key = key;
    if (B.key !== key) {
      var ix = Calc.indexar(S.data);
      B.v = {};
      alumnosActivos().forEach(function (a) { var r = ix.boleta[p.id + '|' + a.id + '|' + B.campo]; B.v[a.id] = { nota: r && r.nota != null ? String(r.nota) : '', obs: r ? r.obs : '' }; });
      B.key = key; S.dirty = false;
    }
    var grado = S.data.grupo.grado, esc6 = Calc.escalaBoleta(grado);
    var porId = {}; R.alumnos.forEach(function (f) { porId[f.alumno.id] = f; });
    var cerradas = 0, total = 0;
    alumnosVisibles().forEach(function (a) { var f = porId[a.id]; if (f && f.campos[B.campo].cal != null) { total++; if (B.v[a.id] && B.v[a.id].nota !== '') cerradas++; } });
    return '<div class="row nowrap" style="margin-bottom:6px"><b class="grow">Cierre de boleta · ' + esc(p.nombre) + '</b>' +
        ayuda('Elige la calificación entera que va en la boleta (de ' + esc6[0] + ' a 10' + (grado ? ' en ' + esc(grado) + '.°' : '') + '). Debajo de cada nombre ves la calculada con decimales, que queda de referencia. Mientras no elijas la entera, el resumen, el PDF y el Excel muestran el decimal como «pendiente». Las observaciones son para las familias.', 'Cierre de boleta') + '</div>' +
      '<div class="chips" style="margin-bottom:10px">' + campos.map(function (c) { return '<button class="chip' + (c.id === B.campo ? ' active' : '') + '" data-act="bol-campo" data-v="' + esc(c.id) + '">' + esc(c.nombre) + '</button>'; }).join('') + '</div>' +
      '<div class="muted small bol-avance" style="margin-bottom:8px">Cerradas: <b>' + cerradas + '</b> de ' + total + '</div>' +
      '<div class="list">' + alumnosVisibles().map(function (a) {
        var f = porId[a.id], x = f ? f.campos[B.campo] : null, v = B.v[a.id] || { nota: '', obs: '' };
        return '<div class="item bol-item"><div class="row nowrap"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) +
          '<small>' + (x && x.cal != null ? 'Calculada: <b>' + fmt1(x.cal) + '</b>' : 'Sin calificación calculada') + '</small></div>' +
          '<select class="bol-nota" data-input="bol-nota" data-id="' + a.id + '" data-calc="' + (x && x.cal != null ? 1 : 0) + '" aria-label="Calificación de boleta de ' + esc(a.nombre) + '"><option value="">—</option>' +
          esc6.map(function (n) { return '<option value="' + n + '"' + (String(n) === String(v.nota) ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
          '<input type="text" class="bol-obs" maxlength="300" data-input="bol-obs" data-id="' + a.id + '" placeholder="Observaciones para la familia (opcional)" aria-label="Observaciones de ' + esc(a.nombre) + '" value="' + esc(v.obs) + '"></div>';
      }).join('') + '</div>' +
      '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="bol-guardar">Guardar ' + esc(campoNombre(B.campo)) + '</button></div></div>';
  }

  // ----- Notas de especialistas (Inglés, Artes…): partes de un campo con su porcentaje y la nota de cada alumno -----
  function partesDe(campo) { return (S.data.componentes || []).filter(function (r) { return r.campo === campo; }); }
  function viewEspecialistas(R, p) {
    var campos = CAMPOS();
    var E = S.cal.esp || (S.cal.esp = { campo: null, clave: null, key: null, v: {} });
    if (!E.campo || !campos.some(function (c) { return c.id === E.campo; })) { E.campo = campos[0] ? campos[0].id : null; E.key = null; }
    if (!E.campo) return '<div class="banner warn">Primero elige las materias del grupo en Más.</div>';
    var guardadas = partesDe(E.campo);
    if (!guardadas.some(function (x) { return x.clave === E.clave; })) { E.clave = guardadas[0] ? guardadas[0].clave : null; E.key = null; }
    var key = S.grupoId + '|' + p.id + '|' + E.campo + '|' + E.clave + '|' + (S.data.componentes || []).length + '|' + (S.data.componenteNotas || []).length;
    if (E.key && E.key !== key && S.dirty && E.key.indexOf(S.grupoId + '|' + p.id + '|' + E.campo + '|' + E.clave + '|') === 0) E.key = key;
    if (E.key !== key) {
      E.v = {};
      (S.data.componenteNotas || []).forEach(function (r) { if (r[0] === p.id && r[1] === E.campo && r[2] === E.clave) E.v[r[3]] = String(r[4]); });
      E.key = key; S.dirty = false;
    }
    var html = '<div class="row nowrap" style="margin-bottom:6px"><b class="grow">Especialistas · ' + esc(p.nombre) + '</b>' +
      ayuda('Aquí capturas la nota de 0 a 10 de cada alumno en cada parte que da otra persona, trimestre por trimestre. Las partes y sus porcentajes se agregan en Más → Materias y valen para todo el ciclo. Si a un alumno le falta la nota, esa parte no cuenta y se avisa «falta nota de…».', 'Notas de especialistas') + '</div>' +
      '<div class="chips" style="margin-bottom:10px">' + campos.map(function (c) { return '<button class="chip' + (c.id === E.campo ? ' active' : '') + '" data-act="esp-campo" data-v="' + esc(c.id) + '">' + esc(c.nombre) + '</button>'; }).join('') + '</div>';
    if (!guardadas.length) return html + '<div class="card small">' + (esSup() ? 'Este campo no tiene especialistas.' : esc(campoNombre(E.campo)) + ' todavía no tiene especialistas. <a href="#" data-act="mas" data-v="materias">Agregar especialistas en Materias</a>') + '</div>';
    html += '<div class="chips" style="margin:10px 0">' + guardadas.map(function (x) { return '<button class="chip' + (x.clave === E.clave ? ' active' : '') + '" data-act="esp-parte" data-v="' + esc(x.clave) + '">' + esc(x.nombre) + ' · ' + x.peso + '%</button>'; }).join('') + '</div>';
    var porId = {}; R.alumnos.forEach(function (f) { porId[f.alumno.id] = f; });
    var sin = alumnosVisibles().filter(function (a) { return E.v[a.id] == null || E.v[a.id] === ''; }).length;
    var parte = guardadas.filter(function (x) { return x.clave === E.clave; })[0];
    html += '<div class="muted small" style="margin-bottom:8px">Notas de <b>' + esc(parte.nombre) + '</b> (0 a 10). Sin nota: <b>' + sin + '</b></div><div class="list">' +
      alumnosVisibles().map(function (a) {
        var f = porId[a.id], x = f ? f.campos[E.campo] : null;
        return '<div class="item"><div class="row nowrap"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) +
          '<small>' + (x && x.cal != null ? 'Materia: <b>' + fmt1(x.cal) + '</b>' : 'Sin calificación') + (x && x.faltaEsp.length ? ' · <span class="aviso-esp">falta nota de ' + esc(x.faltaEsp.join(', ')) + '</span>' : '') + '</small></div>' +
          '<input type="text" inputmode="decimal" class="esp-nota" data-input="esp-nota" data-id="' + a.id + '" aria-label="Nota de ' + esc(parte.nombre) + ' de ' + esc(a.nombre) + '" placeholder="—" value="' + esc(E.v[a.id] == null ? '' : E.v[a.id]) + '"></div></div>';
      }).join('') + '</div>' +
      '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="esp-guardar-notas">Guardar notas de ' + esc(parte.nombre) + '</button></div></div>';
    return html;
  }

  function viewRiesgo(lista, p) {
    var U = Calc.UMBRALES;
    var html = '<div class="row nowrap" style="margin-bottom:6px"><b class="grow">Alumnos que necesitan apoyo</b>' + ayuda('Alumnos que en ' + p.nombre + ' tienen promedio menor a ' + U.promedio + ', alguna materia con menos de ' + U.materia + ', asistencia menor a ' + Math.round(U.asistencia * 100) + '%, entregan menos del ' + Math.round(U.trabajos * 100) + '% de los trabajos o faltaron a un examen. Primero los más graves.', 'Necesitan apoyo') + '</div>';
    if (!lista.length) return html + '<div class="banner ok">Ningún alumno en riesgo por ahora. 🎉</div>';
    return html + '<div class="list">' + lista.map(function (r) {
      var f = r.fila;
      return '<div class="item clickable" data-act="cal-detalle" data-id="' + f.alumno.id + '"><span class="num">' + f.alumno.num + '</span><div class="name">' + esc(nombreVis(f.alumno)) +
        '<div>' + r.motivos.map(function (m) { return '<span class="riesgo-motivo' + (m.g ? '' : ' medio') + '">' + esc(m.t) + '</span>'; }).join('') + '</div></div>' +
        gradeHtml(f.promedioOficial != null ? f.promedioOficial : f.promedio) + '<span>›</span></div>';
    }).join('') + '</div>';
  }

  function viewGraficas(R, p) {
    var C = R.campos;
    if (!C.length || !R.alumnos.length) return '<div class="banner info">Todavía no hay datos para graficar.</div>';
    var html = '<div class="card"><h3 class="con-ayuda">Distribución de calificaciones · ' + esc(p.nombre) + ayuda('Cuántos alumnos hay en cada rango, por materia.', 'Distribución de calificaciones') + '</h3>' +
      Graficas.apiladas({
        titulo: 'Distribución de calificaciones',
        categorias: C.map(function (c) { return c.nombre; }).concat(['Promedio']),
        bandas: [
          { nombre: '6 (menos de 6.5)', color: '--b-bajo', valores: C.map(function (c) { return R.resumen[c.id].bajo; }).concat([R.resumen.PROM.bajo]) },
          { nombre: '7-8', color: '--b-medio', oscuro: true, valores: C.map(function (c) { return R.resumen[c.id].medio; }).concat([R.resumen.PROM.medio]) },
          { nombre: '9-10', color: '--b-alto', valores: C.map(function (c) { return R.resumen[c.id].alto; }).concat([R.resumen.PROM.alto]) }
        ]
      }) + '</div>';
    if (R.separaTareas) {
      var entrega = function (campo, parte) { var h = 0, n = 0; R.alumnos.forEach(function (f) { var x = f.campos[campo][parte]; h += x.hechos; n += x.posibles; }); return n ? h / n * 10 : null; };
      html += '<div class="card"><h3 class="con-ayuda">Entrega de trabajos y tareas · ' + esc(p.nombre) + ayuda('Del total de trabajos y de tareas registrados, cuánto entregó el grupo (escala de 0 a 10).', 'Entrega de trabajos y tareas') + '</h3>' + Graficas.barrasH({
        titulo: 'Entrega de trabajos y de tareas por materia', max: 10, umbral: 6.5,
        categorias: C.map(function (c) { return c.nombre; }),
        series: [
          { nombre: 'Trabajos', color: '--s1', valores: C.map(function (c) { return entrega(c.id, 'trabajos'); }) },
          { nombre: 'Tareas', color: '--s2', valores: C.map(function (c) { return entrega(c.id, 'tareas'); }) }
        ]
      }) + '</div>';
    }
    var diagPropio = Calc.tieneDiagPropio(S.data, p.id), diag = Calc.resultadosExamen(S.data, 'diagnostico', diagPropio ? p.id : null), tri = Calc.resultadosExamen(S.data, 'trimestral', p.id);
    var hay = C.some(function (c) { return diag[c.id].examen || tri[c.id].examen; });
    html += '<div class="card"><h3 class="con-ayuda">Diagnóstico vs. examen ' + esc(p.nombre) + ayuda('Promedio del grupo en cada examen. La línea punteada marca 6.5.', 'Diagnóstico vs. examen') + '</h3>' +
      (hay ? Graficas.barrasH({
        titulo: 'Diagnóstico contra examen del trimestre', max: 10, umbral: 6.5,
        categorias: C.map(function (c) { return c.nombre; }),
        series: [
          { nombre: diagPropio ? 'Diagnóstico ' + p.nombre : 'Diagnóstico', color: '--s1', valores: C.map(function (c) { return diag[c.id].resumen.promedio; }) },
          { nombre: 'Examen ' + p.nombre, color: '--s2', valores: C.map(function (c) { return tri[c.id].resumen.promedio; }) }
        ]
      }) : '<p class="muted">Aún no hay exámenes capturados.</p>') + '</div>';
    return html;
  }

  function detalleAlumno(id) {
    var R = Calc.calcular(S.data, S.periodoId);
    var f = R.alumnos.filter(function (x) { return x.alumno.id === id; })[0];
    if (!f) return;
    var w = S.data.grupo.pesos;
    var html = '<div class="row"><h2 class="grow">' + esc(nombreVis(f.alumno)) + '</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div>' +
      '<p class="muted small">' + esc(R.periodo.nombre) + ' · Asistencias ' + f.asis.asistio + '/' + f.asis.posibles + ' · Disciplina ' + f.disc.efectivos + '/' + f.disc.max + '</p>';
    html += desgloseMaterias(f, R, w);
    openModal(html);
  }

  /** Desglose por materia: cuánto aportó cada parte, en porcentaje (la suma de la columna = calificación × 10). */
  function desgloseMaterias(f, R, w) {
    var pct = function (pts) { return (Math.round(pts * 100) / 10) + '%'; };
    var fila = function (nombre, pesoEf, detalle, pts) {
      if (!pesoEf) return '<tr><td class="left muted">' + nombre + '</td><td class="muted">' + detalle + '</td><td class="muted small">Todavía no cuenta</td></tr>';
      return '<tr><td class="left">' + nombre + '</td><td>' + detalle + '</td><td><b>' + pct(pts) + '</b> <span class="muted">/ ' + (Math.round(pesoEf * 10) / 10) + '%</span></td></tr>';
    };
    var html = '<p class="muted small">Cada parte muestra cuánto porcentaje obtuvo de lo que vale. La suma es la calificación de la materia.</p>';
    CAMPOS().forEach(function (c) {
      var x = f.campos[c.id];
      html += '<div class="card" style="background:#faf9ff"><div class="row"><b class="grow">' + c.nombre + '</b>' + gradeHtml(x.cal) + '</div>';
      if (x.cal == null) { html += '<p class="muted small" style="margin:6px 0 0">Sin examen ni trabajos en este trimestre; no se califica.</p></div>'; return; }
      if (x.final) { html += '<p class="muted small" style="margin:6px 0 0">Es la calificación de la boleta que capturaste en la guía; no se calcula con exámenes ni trabajos.</p></div>'; return; }
      if (x.parcial) html += '<p class="muted small" style="margin:6px 0 0">Calificación parcial: todavía no hay ' + x.faltan.join(' ni ') + ' en este trimestre, así que su porcentaje se reparte entre lo que sí hay.</p>';
      if (x.esp) html += '<p class="muted small" style="margin:6px 0 0">Especialistas: ' + x.esp.partes.map(function (q) { return esc(q.nombre) + ' (' + q.peso + '%) ' + (q.nota == null ? '—' : fmt1(q.nota)); }).join(' · ') + '. La materia conserva ' + x.esp.pesoBase + '%.' + (x.faltaEsp.length ? ' <b class="aviso-esp">Falta nota de ' + esc(x.faltaEsp.join(', ')) + '</b>; mientras tanto se calcula sin esa parte.' : '') + '</p>';
      html += '<table style="margin-top:6px"><thead><tr><th class="left">Parte</th><th>Obtuvo</th><th>Aporta</th></tr></thead><tbody>' +
        fila('Examen', x.examen.pesoEf, x.examen.reactivos == null ? 'Sin examen' : x.examen.aciertos == null ? 'Faltó' : x.examen.aciertos + '/' + x.examen.reactivos, x.examen.pts) +
        fila('Trabajos', x.trabajos.pesoEf, x.trabajos.posibles ? fmt1(x.trabajos.hechos).replace('.0', '') + '/' + x.trabajos.posibles : 'Sin trabajos', x.trabajos.pts) +
        (R.separaTareas ? fila('Tareas', x.tareas.pesoEf, x.tareas.posibles ? fmt1(x.tareas.hechos).replace('.0', '') + '/' + x.tareas.posibles : 'Sin tareas', x.tareas.pts) : '') +
        fila('Asistencia', x.asistencia.pesoEf, f.asis.posibles ? f.asis.asistio + '/' + f.asis.posibles : 'Sin lista', x.asistencia.pts) +
        fila('Disciplina', x.disciplina.pesoEf, f.disc.efectivos + '/' + f.disc.max + (f.disc.puntos == null ? ' (inicial)' : ''), x.disciplina.pts) +
        conceptosDe(c.id).map(function (k) { var e = x.extras[k.clave]; return fila(esc(k.nombre), e.pesoEf, e.valor == null ? '—' : e.valor + '/' + e.max, e.pts); }).join('') +
        '<tr><td class="left"><b>Total</b></td><td></td><td><b>' + pct(x.cal) + '</b> <span class="muted">/ 100%</span></td></tr>' +
        '</tbody></table></div>';
    });
    return html;
  }

  // ===================== PDF del resumen =====================
  // window.print() no funciona en la app instalada en la pantalla de inicio (sobre todo en iPhone),
  // así que el PDF se genera en el propio celular y se comparte o descarga.
  function cargarScript(src, global) {
    if (window[global]) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error('No se pudo cargar el generador de PDF. Revisa tu internet.')); };
      document.head.appendChild(s);
    });
  }

  /** Convierte las gráficas SVG a imagen (html2canvas no dibuja bien los SVG). */
  function svgsAImagen(el) {
    var svgs = Array.prototype.slice.call(el.querySelectorAll('svg.viz'));
    return Promise.all(svgs.map(function (svg) {
      return new Promise(function (res) {
        var w = Number(svg.getAttribute('width')) || 360, h = Number(svg.getAttribute('height')) || 200;
        var img = new Image();
        img.onload = function () {
          var c = document.createElement('canvas'); c.width = w * 3; c.height = h * 3;
          var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
          var out = document.createElement('img'); out.src = c.toDataURL('image/png'); out.style.width = Math.min(w * 1.3, 470) + 'px'; out.style.display = 'block'; out.style.margin = '0 auto';
          svg.parentNode.replaceChild(out, svg); res();
        };
        img.onerror = function () { res(); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      });
    }));
  }

  /** Arma el PDF por bloques (tarjetas, tablas, títulos) para que ninguno se corte entre páginas. */
  function construirPdf(el, nombreArchivo) {
    var JsPDF = window.jspdf.jsPDF;
    var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
    var PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight(), M = 12, CW = PW - 2 * M, GAP = 3;
    var bloques = Array.prototype.filter.call(el.children, function (b) { return !b.hasAttribute('data-html2canvas-ignore') && b.offsetHeight > 0; });
    var anchoBase = el.getBoundingClientRect().width;
    var y = M, pagina = 1;
    var pie = function () { pdf.setFontSize(8); pdf.setTextColor(140); pdf.text(nombreArchivo.replace(/_/g, ' ').replace(/\.pdf$/, '') + ' · pág. ' + pagina, M, PH - 6); };
    var capturas = [];
    return bloques.reduce(function (prom, b) {
      return prom.then(function () {
        return window.html2canvas(b, { scale: 2, backgroundColor: '#ffffff', logging: false }).then(function (c) { capturas.push({ el: b, c: c }); });
      });
    }, Promise.resolve()).then(function () {
      capturas.forEach(function (cap, k) {
        var w = CW * cap.el.getBoundingClientRect().width / anchoBase;
        var h = cap.c.height * w / cap.c.width;
        var alto = h;
        // Un título nunca se queda solo al final de la página: se mide junto con el bloque que sigue
        if (/^H[1-4]$/.test(cap.el.tagName) && capturas[k + 1]) {
          var sig = capturas[k + 1], ws = CW * sig.el.getBoundingClientRect().width / anchoBase;
          alto += GAP + Math.min(sig.c.height * ws / sig.c.width, PH - 2 * M - h - GAP);
        }
        if (y + alto > PH - M - 6 && y > M) { pie(); pdf.addPage(); pagina++; y = M; }
        var maxH = PH - M - 6 - y;
        if (h > maxH) { w = w * maxH / h; h = maxH; } // bloque más alto que una hoja: se reduce
        pdf.addImage(cap.c.toDataURL('image/jpeg', 0.92), 'JPEG', M, y, w, h);
        y += h + GAP;
      });
      pie();
      return pdf.output('blob');
    });
  }

  function pdfResumen(btn) {
    var a = S.data.alumnos.filter(function (x) { return x.id === S.resumen.id; })[0];
    var p = periodo();
    var nombreArchivo = ('Resumen ' + a.nombre + ' ' + S.data.grupo.nombre + ' ' + (p ? p.nombre : '')).replace(/[^\wÁÉÍÓÚÑáéíóúñ ]+/g, '').trim().replace(/\s+/g, '_') + '.pdf';
    var txt = btn.textContent;
    btn.disabled = true; btn.textContent = 'Generando…';
    var el = document.getElementById('resumen-alumno');
    var restaurar = function () { el.classList.remove('pdf-modo'); Graficas.usarTema(temaEfectivo()); render(); };
    Promise.all([
      // Van dentro de la app (vendor/): funcionan sin internet. html2canvas-pro entiende los colores
      // modernos (color(), color-mix) que Chrome reciente reporta y que html2canvas 1.4 no podía leer.
      cargarScript('vendor/jspdf.umd.min.js', 'jspdf'),
      cargarScript('vendor/html2canvas-pro.min.js', 'html2canvas')
    ]).then(function () {
      // El PDF siempre sale en colores claros, aunque la app esté en modo oscuro
      Graficas.usarTema('claro');
      el.innerHTML = conIconos(viewResumenAlumno());
      el.classList.add('pdf-modo');
      return svgsAImagen(el);
    }).then(function () {
      return construirPdf(el, nombreArchivo);
    }).then(function (blob) {
      restaurar();
      return entregarPdf(blob, nombreArchivo, 'Resumen de ' + a.nombre);
    }).catch(function (e) { restaurar(); toast(e.message || 'No se pudo generar el PDF', true); });
  }

  /** Entrega un PDF ya armado: en la app de tiendas abre «compartir»; en el navegador, ventana con Compartir / Descargar. */
  function entregarPdf(blob, nombreArchivo, titulo) {
    if (NATIVO) return blobABase64(blob).then(function (b64) { return compartirArchivoNativo(b64, nombreArchivo, titulo); });
    var file = null;
    try { file = new File([blob], nombreArchivo, { type: 'application/pdf' }); } catch (e) { /* navegadores viejos */ }
    var url = URL.createObjectURL(blob);
    var puedeCompartir = file && navigator.canShare && navigator.canShare({ files: [file] });
    openModal('<div class="row"><h2 class="grow">PDF listo</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div>' +
      '<p class="muted small">' + esc(nombreArchivo) + '</p>' +
      (puedeCompartir ? '<button class="btn primary block" id="pdf-compartir">📤 Compartir o guardar</button><p class="muted small" style="margin:6px 0 12px">Desde ahí puedes mandarlo por WhatsApp, guardarlo en Archivos o imprimirlo.</p>' : '') +
      '<a class="btn block' + (puedeCompartir ? '' : ' primary') + '" style="text-align:center;text-decoration:none" href="' + url + '" download="' + esc(nombreArchivo) + '" target="_blank" rel="noopener">⬇ Descargar / abrir</a>');
    var b = document.getElementById('pdf-compartir');
    if (b) b.addEventListener('click', function () {
      navigator.share({ files: [file], title: titulo }).catch(function (e) { if (e && e.name !== 'AbortError') toast('No se pudo compartir; usa Descargar', true); });
    });
  }

  /**
   * PDF de UNA hoja carta, solo texto (seleccionable, blanco y negro): identificación, calificaciones por campo,
   * promedio y asistencia del periodo. Sin gráficas ni día por día. Si no caben los campos, se achican las filas;
   * si aun así no caben, se omiten los últimos y la hoja lo dice. Nada se sale de la página.
   * d = { nombre, grupo, escuela, ciclo, periodo, campos: [{ nombre, largo, cal }], promedio, asis: { asistio, posibles }, faltas, retardos, justificadas }
   */
  function construirPdfUnaHoja(d) {
    var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
    var PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight(), M = 18, CW = PW - 2 * M;
    var limpio = function (t) { return String(t == null ? '' : t).replace(/[^\u0020-\u00FF]/g, '?'); }; // la letra del PDF solo trae Latin-1
    var ancho = function (t) { return pdf.getTextWidth(t); };
    var recortar = function (t, max) {
      t = limpio(t);
      if (ancho(t) <= max) return t;
      while (t.length > 1 && ancho(t + '...') > max) t = t.slice(0, -1);
      return t.replace(/\s+$/, '') + '...';
    };
    var y = M;
    pdf.setTextColor(0); pdf.setDrawColor(0);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
    pdf.text('RESUMEN DE CALIFICACIONES', M, y); y += 8;
    // Nombre: hasta dos renglones; se achica de 20 a 13 pt para que quepa y, solo si aun así sobra, el 2.º renglón termina en «...»
    var tam = 20, lineas; pdf.setFont('helvetica', 'bold');
    do { pdf.setFontSize(tam); lineas = pdf.splitTextToSize(limpio(d.nombre), CW); tam -= 1; } while (tam >= 13 && lineas.length > 2);
    tam += 1;
    if (lineas.length > 2) { var ult = lineas[1]; while (ult.length > 1 && ancho(ult + '...') > CW) ult = ult.slice(0, -1); lineas = [lineas[0], ult.replace(/\s+$/, '') + '...']; }
    var interlinea = tam * 0.3528 * 1.2;
    lineas.forEach(function (l, i) { pdf.text(l, M, y + i * interlinea); });
    y += (lineas.length - 1) * interlinea + 7;
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10.5);
    var sub = [d.grupo, d.escuela, d.ciclo ? 'Ciclo ' + d.ciclo : ''].filter(Boolean).join('  ·  ');
    pdf.text(recortar(sub, CW), M, y); y += 5.5;
    pdf.setFont('helvetica', 'bold'); pdf.text(recortar('Periodo: ' + d.periodo, CW), M, y); y += 4;
    pdf.setLineWidth(0.5); pdf.line(M, y, PW - M, y); y += 7;

    // Observaciones para la familia (máx. 8 renglones; si no caben, termina en «...»)
    var lineasObs = [];
    (d.obs || []).forEach(function (o) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5); lineasObs = lineasObs.concat(pdf.splitTextToSize(limpio(o.campo + ': ' + o.texto), CW)); });
    if (lineasObs.length > 8) { lineasObs = lineasObs.slice(0, 8); lineasObs[7] = recortar(lineasObs[7] + ' ...', CW); }
    var altoObs = lineasObs.length ? lineasObs.length * 4.2 + 12 : 0;
    // Espacio para la asistencia y el pie (se reserva primero) y el resto es de la tabla
    var altoAsis = 30, altoPie = 10;
    var libre = PH - M - altoPie - altoAsis - altoObs - y;
    var n = d.campos.length, filaProm = 1, minFila = 5.5, maxFila = 10;
    var rh = Math.min(maxFila, libre / (n + 1 + filaProm));
    var omitidos = 0, visibles = d.campos;
    if (rh < minFila) {
      rh = minFila;
      var caben = Math.max(0, Math.floor(libre / rh) - 2 - filaProm); // encabezado + promedio + aviso
      visibles = d.campos.slice(0, caben); omitidos = n - caben;
    }
    var fs = Math.max(8, Math.min(12, rh * 1.35)); // pt
    var colCal = 34, colNom = CW - colCal - 4;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(fs);
    pdf.text('Campo formativo / materia', M + 2, y + rh * 0.68); pdf.text(d.hayBoleta ? 'Calificación de boleta' : 'Calificación', PW - M - 2, y + rh * 0.68, { align: 'right' });
    pdf.setLineWidth(0.3); pdf.line(M, y + rh, PW - M, y + rh); y += rh;
    var fmt = function (v) { return v == null || isNaN(v) ? 'Sin calificar' : (Math.round(v * 10) / 10).toFixed(1); };
    visibles.forEach(function (c) {
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(fs);
      var nom = limpio(c.largo || c.nombre);
      if (ancho(nom) > colNom) nom = limpio(c.nombre); // si no cabe el nombre completo, el corto
      pdf.text(recortar(nom, colNom), M + 2, y + rh * 0.68);
      if (c.of != null) {
        // Cerrada: la entera es la oficial; el decimal va chico, de referencia
        pdf.setFont('helvetica', 'bold'); pdf.text(String(c.of), PW - M - 2, y + rh * 0.68, { align: 'right' });
        if (c.cal != null) { var wOf = pdf.getTextWidth(String(c.of)); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(Math.max(6.5, fs - 3)); pdf.text('calculada ' + fmt(c.cal), PW - M - 2 - wOf - 2, y + rh * 0.68, { align: 'right' }); pdf.setFontSize(fs); }
      } else {
        pdf.setFont('helvetica', c.cal == null ? 'normal' : 'bold');
        pdf.text(fmt(c.cal) + (d.hayBoleta && c.cal != null ? ' (pendiente)' : ''), PW - M - 2, y + rh * 0.68, { align: 'right' });
      }
      pdf.setLineWidth(0.1); pdf.line(M, y + rh, PW - M, y + rh); y += rh;
    });
    if (omitidos) {
      pdf.setFont('helvetica', 'italic'); pdf.setFontSize(8);
      pdf.text('Faltan ' + omitidos + ' campo' + (omitidos === 1 ? '' : 's') + ' que no caben en una hoja; usa el PDF detallado.', M + 2, y + rh * 0.68); y += rh;
    }
    pdf.setLineWidth(0.5); pdf.line(M, y, PW - M, y);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(fs + 1);
    pdf.text('Promedio del periodo', M + 2, y + rh * 0.72);
    pdf.text(d.promedioOf != null ? fmt(d.promedioOf) : fmt(d.promedio) + (d.hayBoleta && d.promedio != null ? ' (pendiente)' : ''), PW - M - 2, y + rh * 0.72, { align: 'right' });
    y += rh + 1; pdf.setLineWidth(0.5); pdf.line(M, y, PW - M, y); y += 9;

    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.text('Asistencia', M, y); y += 6;
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10.5);
    if (d.asis && d.asis.posibles) {
      pdf.text('Asistencias: ' + d.asis.asistio + ' de ' + d.asis.posibles + ' días de clase (' + Math.round(d.asis.asistio / d.asis.posibles * 100) + '%)', M, y); y += 5.5;
      pdf.text('Faltas: ' + d.faltas + '    Retardos: ' + d.retardos + '    Justificadas: ' + d.justificadas, M, y);
    } else {
      pdf.text('Sin días de clase registrados en este periodo.', M, y);
    }
    if (lineasObs.length) {
      y += 9; pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.text('Observaciones', M, y); y += 5.5;
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5);
      lineasObs.forEach(function (l, i) { pdf.text(l, M, y + i * 4.2); });
    }
    pdf.setFontSize(8); pdf.setTextColor(90);
    pdf.text('Generado con Sísifo (app.sisifo.mx) · ' + limpio(d.fecha || ''), M, PH - M);
    if (pdf.getNumberOfPages() !== 1) throw new Error('El resumen de una hoja salió con más de una página');
    return pdf.output('blob');
  }

  function pdfResumenUnaHoja(btn) {
    var a = S.data.alumnos.filter(function (x) { return x.id === S.resumen.id; })[0];
    var p = periodo();
    var Z = a && p ? Calc.resumenAlumno(S.data, a.id, S.periodoId) : null;
    var f = Z && Z.actual ? Z.actual.fila : null;
    if (!f) { toast('Este alumno no tiene calificaciones en este periodo', true); return; }
    var nombreArchivo = ('Resumen una hoja ' + a.nombre + ' ' + S.data.grupo.nombre + ' ' + p.nombre).replace(/[^\wÁÉÍÓÚÑáéíóúñ ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 100) + '.pdf';
    var txt = btn.textContent;
    btn.disabled = true; btn.textContent = 'Generando…';
    var hoy = new Date();
    var info = {
      nombre: a.nombre, grupo: S.data.grupo.nombre, escuela: S.data.escuela ? S.data.escuela.nombre : '', ciclo: S.data.grupo.ciclo || '', periodo: p.nombre,
      campos: CAMPOS().map(function (c) { var x = f.campos[c.id]; return { nombre: c.nombre, largo: c.largo, cal: x ? x.cal : null, of: x ? x.oficial : null }; }),
      hayBoleta: Z.actual.R.hayBoleta,
      obs: CAMPOS().filter(function (c) { return f.campos[c.id] && f.campos[c.id].obs; }).map(function (c) { return { campo: c.nombre, texto: f.campos[c.id].obs }; }),
      promedio: f.promedio, promedioOf: f.promedioOficial, asis: f.asis, faltas: Z.faltas.length, retardos: Z.retardos.length, justificadas: Z.justificadas.length,
      fecha: hoy.getDate() + '/' + (hoy.getMonth() + 1) + '/' + hoy.getFullYear()
    };
    cargarScript('vendor/jspdf.umd.min.js', 'jspdf').then(function () {
      return entregarPdf(construirPdfUnaHoja(info), nombreArchivo, 'Resumen de ' + a.nombre);
    }).catch(function (e) { toast(e.message || 'No se pudo generar el PDF', true); })
      .then(function () { btn.disabled = false; btn.textContent = txt; });
  }

  // ===================== Resumen de un alumno =====================
  function abrirResumen(id) {
    if (!confirmLeave()) return;
    closeModal();
    S.resumen = { id: id, volver: { view: S.view, mas: S.mas } };
    S.view = 'alumno'; render(); window.scrollTo(0, 0);
  }

  function viewResumenAlumno() {
    var a = S.data.alumnos.filter(function (x) { return x.id === S.resumen.id; })[0];
    if (!a) return '<div class="banner warn">Alumno no encontrado.</div>';
    var p = periodo(), w = S.data.grupo.pesos;
    var Z = Calc.resumenAlumno(S.data, a.id, S.periodoId);
    var html = '<div class="row no-print" data-html2canvas-ignore="true" style="margin-bottom:8px;flex-wrap:wrap;gap:6px"><button class="btn ghost" data-act="resumen-volver">‹ Volver</button><span class="grow"></span>' + (puede('descargar') ? (a.activo && Z.actual && Z.actual.fila ? '<button class="btn" data-act="resumen-pdf-una">📄 PDF de una hoja</button>' : '') + '<button class="btn" data-act="resumen-pdf">📄 PDF detallado</button>' : '') + '</div>' +
      '<div class="card"><div class="muted small">' + esc(S.data.grupo.nombre) + (S.data.escuela ? ' · ' + esc(S.data.escuela.nombre) : '') + ' · Ciclo ' + esc(S.data.grupo.ciclo || '') + '</div>' +
      '<h2 style="margin:4px 0">' + esc(a.nombre) + '</h2><div class="muted small">' + (a.activo ? 'Número de lista ' + a.num : '<b>' + esc(ESTADO_ALUMNO[a.estado]) + '</b>' + (a.fechaBaja ? ' el ' + esc(fmtDate(a.fechaBaja)) : '') + (a.nota ? ' · ' + esc(a.nota) : '')) + '</div></div>';
    if (!a.activo) return html + '<div class="banner info">El alumno ya no está activo en el grupo; sus calificaciones no se calculan.</div>';

    // Calificaciones por trimestre
    var pers = Z.porPeriodo;
    html += '<h3>Calificaciones por trimestre</h3><div class="table-wrap"><table><thead><tr><th class="left">Materia</th>' + pers.map(function (x) { return '<th>' + esc(x.periodo.nombre) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      CAMPOS().map(function (c) {
        return '<tr><td class="left">' + esc(c.nombre) + '</td>' + pers.map(function (x) { return '<td>' + (x.fila ? boletaHtml(x.fila.campos[c.id], x.R.hayBoleta) : '—') + '</td>'; }).join('') + '</tr>';
      }).join('') +
      '<tr><td class="left"><b>Promedio</b></td>' + pers.map(function (x) { return '<td>' + (x.fila ? promBoletaHtml(x.fila, x.R.hayBoleta) : '—') + '</td>'; }).join('') + '</tr></tbody></table></div>';

    if (!p || !Z.actual || !Z.actual.fila) return html;
    var Ra = Z.actual.R;
    var obsA = CAMPOS().filter(function (c) { return Z.actual.fila.campos[c.id].obs; });
    if (obsA.length) html += '<div class="card stack" style="margin-top:12px"><h3 style="margin:0">Observaciones para la familia · ' + esc(p.nombre) + '</h3>' +
      obsA.map(function (c) { return '<div class="small"><b>' + esc(c.nombre) + ':</b> ' + esc(Z.actual.fila.campos[c.id].obs) + '</div>'; }).join('') + '</div>';
    html += '<div class="card" style="margin-top:12px"><h3>Comparado con el grupo · ' + esc(p.nombre) + '</h3>' + Graficas.barrasH({
      titulo: 'Alumno contra promedio del grupo', max: 10, umbral: 6.5,
      categorias: CAMPOS().map(function (c) { return c.nombre; }),
      series: [
        { nombre: 'Este alumno', color: '--s1', valores: CAMPOS().map(function (c) { var x = Z.actual.fila.campos[c.id]; return x.oficial != null ? x.oficial : x.cal; }) },
        { nombre: 'Promedio del grupo', color: '--s2', valores: CAMPOS().map(function (c) { return Ra.resumen[c.id].promedio; }) }
      ]
    }) + '</div>';
    if (pers.length >= 2) {
      html += '<div class="card"><h3>Avance por trimestre</h3>' + Graficas.lineas({
        titulo: 'Promedio por trimestre', umbral: 6.5,
        categorias: pers.map(function (x) { return x.periodo.nombre; }),
        series: [
          { nombre: 'Este alumno', color: '--s1', valores: pers.map(function (x) { return x.fila ? (x.fila.promedioOficial != null ? x.fila.promedioOficial : x.fila.promedio) : null; }) },
          { nombre: 'Promedio del grupo', color: '--s2', valores: pers.map(function (x) { return x.R.resumen.PROM.promedio; }) }
        ]
      }) + '</div>';
    }
    var f = Z.actual.fila;
    html += '<h3 style="margin-top:16px">' + esc(p.nombre) + ' en detalle</h3>';

    // Asistencia
    html += '<div class="stats" style="margin-bottom:8px">' +
      '<div class="stat"><b style="color:var(--ok)">' + f.asis.asistio + '/' + f.asis.posibles + '</b><span>Asistencias</span></div>' +
      '<div class="stat"><b style="color:var(--bad)">' + Z.faltas.length + '</b><span>Faltas</span></div>' +
      '<div class="stat"><b style="color:var(--warn)">' + Z.retardos.length + '</b><span>Retardos</span></div>' +
      '<div class="stat"><b style="color:var(--info)">' + Z.justificadas.length + '</b><span>Justificadas</span></div></div>';
    var lista = function (t, arr) { return arr.length ? '<div class="small"><b>' + t + ':</b> ' + arr.map(fmtDate).join(', ') + '</div>' : ''; };
    var fechas = lista('Faltas', Z.faltas) + lista('Retardos', Z.retardos) + lista('Justificadas', Z.justificadas);
    if (fechas) html += '<div class="card stack">' + fechas + '<div class="muted small">Solo incluye los días capturados en la app.</div></div>';

    // Trabajos pendientes
    if (Z.calificados.length) html += '<h3>Trabajos con calificación</h3><div class="table-wrap"><table><thead><tr><th class="left">Materia</th><th class="left">Actividad</th><th>Fecha</th><th>Nota</th></tr></thead><tbody>' +
      Z.calificados.map(function (t) { return '<tr><td class="left">' + esc(t.materia) + '</td><td class="left">' + esc(t.titulo) + '</td><td>' + esc(fmtDate(t.fecha)) + '</td><td><b>' + t.nota + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
    var sepT = Ra.separaTareas;
    var tabPend = function (arr) {
      return '<div class="table-wrap"><table><thead><tr><th class="left">Materia</th><th class="left">Actividad</th><th>Fecha</th><th></th></tr></thead><tbody>' +
        arr.map(function (t) { return '<tr><td class="left">' + esc(t.materia) + '</td><td class="left">' + esc(t.titulo) + '</td><td>' + esc(fmtDate(t.fecha)) + '</td><td>' + (t.valor === 0.5 ? '<span class="g g-medio">½</span>' : '<span class="g g-bajo">No</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    };
    var pTrab = sepT ? Z.pendientes.filter(function (t) { return t.tipo !== 'tarea'; }) : Z.pendientes, pTar = sepT ? Z.pendientes.filter(function (t) { return t.tipo === 'tarea'; }) : [];
    html += '<h3>Trabajos no entregados</h3>';
    html += pTrab.length ? tabPend(pTrab) : '<div class="banner ok small">Entregó todos los trabajos registrados en la app este trimestre.</div>';
    if (sepT) {
      html += '<h3>Tareas no entregadas</h3>';
      html += pTar.length ? tabPend(pTar) : '<div class="banner ok small">Entregó todas las tareas registradas en la app este trimestre.</div>';
    }
    if (Z.proximas.length) html += '<h3>Tareas próximas</h3><div class="card stack">' + Z.proximas.map(function (t) { return '<div class="small"><b>' + esc(t.titulo) + '</b> · ' + esc(t.materia) + ' · Se entrega el ' + esc(fmtDate(t.fecha)) + '</div>'; }).join('') + '</div>';

    // Exámenes
    html += '<h3 style="margin-top:16px">Exámenes</h3><div class="table-wrap"><table><thead><tr><th class="left">Materia</th><th>Diagnóstico</th><th>' + esc(p.nombre) + '</th></tr></thead><tbody>' +
      CAMPOS().map(function (c) {
        var dg = Z.diagnostico[c.id], ex = f.campos[c.id].examen;
        var celda = function (ac, re, cal) { return re == null ? '<span class="muted">—</span>' : ac == null ? 'Faltó' : ac + '/' + re + ' ' + gradeHtml(cal); };
        return '<tr><td class="left">' + esc(c.nombre) + '</td><td>' + (dg ? celda(dg.aciertos, dg.reactivos, dg.cal) : '<span class="muted">—</span>') + '</td><td>' + celda(ex.aciertos, ex.reactivos, ex.cal) + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    // Disciplina y conceptos generales
    var gen = Calc.conceptos(S.data).filter(function (k) { return k.tipo === 'general'; });
    html += '<div class="card stack" style="margin-top:12px"><div class="row"><span class="grow">⭐ Disciplina</span><b>' + (f.disc.efectivos + '/' + f.disc.max) + '</b></div>' +
      gen.map(function (k) {
        var c = CAMPOS().filter(function (m) { return Calc.aplicaEn(k, m.id); })[0];
        var e = c ? f.campos[c.id].extras[k.clave] : null;
        return '<div class="row"><span class="grow">🏷️ ' + esc(k.nombre) + '</span><b>' + (!e || e.valor == null ? 'sin capturar' : e.valor + '/' + e.max) + '</b></div>';
      }).join('') + '</div>';

    // Desglose
    html += '<h3>Cómo se calculó cada materia</h3>' + desgloseMaterias(f, Z.actual.R, w);
    return html;
  }

  // ===================== Más =====================
  function viewMas() {
    if (esSup()) return viewMasSuplente();
    switch (S.mas) {
      case 'suplentes': return back() + viewSuplentes();
      case 'disciplina': return back() + viewDisciplina();
      case 'alumnos': return back() + viewAlumnos();
      case 'periodos': return back() + viewPeriodos();
      case 'carga': return back() + viewCarga();
      case 'guia': return viewGuia();
      case 'diagnostico': return back() + viewDiagnostico();
      case 'admin': return (S.admin.sec ? '' : back()) + viewAdmin(false);
      case 'cuenta': return back() + viewCuenta();
      case 'suscripcion': return back() + viewSuscripcion();
      case 'grupo': return back() + viewMiGrupo();
      case 'materias': return back() + viewMaterias();
      case 'recomienda': return back() + viewRecomienda();
      case 'ayuda': return back() + viewAyuda();
    }
    var items = [
      ['disciplina', '⭐', 'Disciplina', 'Puntos por periodo'],
      ['diagnostico', '🧾', 'Resultados de exámenes', 'Diagnóstico y trimestrales por campo'],
      ['grupos', '🗂️', 'Mis grupos', 'Cambiar de grupo o crear uno nuevo'],
      ['grupo', '🏫', 'Mi grupo y escuela', 'Grado, grupo, ciclo escolar y escuela'],
      ['materias', '📚', 'Materias', 'Agregar, renombrar u ocultar materias'],
      ['alumnos', '👧', 'Alumnos', 'Lista, altas y bajas'],
      ['periodos', '📅', 'Periodos y porcentajes', 'Trimestres y ponderación'],
      ['guia', '📒', 'Pasar mis trimestres', 'Guía paso a paso para lo que ya tenías en la libreta'],
      ['carga', '📥', 'Totales de la libreta', 'Lo que ya tenías registrado antes de la app'],
      ['suplentes', '🧑‍🏫', 'Suplentes', 'Acceso temporal para tus días económicos'],
      ['cuenta', '👤', 'Mi cuenta', 'Nombre, celular, contraseña o borrar la cuenta'],
      ['suscripcion', '✨', 'Mi suscripción', S.user.rol === 'admin' ? '' : textoAcceso(acceso())],
      ['recomienda', '💌', 'Recomienda Sísifo', 'Comparte tu código con otras maestras y gana un mes gratis'],
      WHATSAPP ? ['ayuda', '💬', 'Ayuda', 'Escríbenos por WhatsApp'] : null,
      ['aviso', '🔒', 'Aviso de privacidad', '']
    ];
    items = items.filter(Boolean);
    if (S.user.rol === 'admin') { items = items.filter(function (i) { return i[0] !== 'suscripcion' && i[0] !== 'recomienda'; }); items.push(['admin', '🔐', 'Administración', 'Usuarios y grupos']); }
    return '<div class="list menu-list">' + items.map(function (i) {
      return '<div class="item" data-act="mas" data-v="' + i[0] + '"><span class="ic">' + i[1] + '</span><div class="name"><b>' + i[2] + '</b>' + (i[3] ? '<small>' + i[3] + '</small>' : '') + '</div><span>›</span></div>';
    }).join('') + '</div><div style="margin-top:14px"><button class="btn ghost" data-act="logout">Cerrar sesión</button></div>';
  }
  // ===================== Recomienda Sísifo =====================
  var WHATSAPP = '';   // número con lada, solo dígitos (52…); vacío = no se muestra «Ayuda»
  var LS_RECO = 'sisifo_recomendada_por';
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function msgRecoRed(e) { return e && e.red ? 'Necesitas internet para esto' : (e && e.message) || 'No se pudo completar'; }
  function cargarReco() {
    S.reco = { cargando: true };
    var r = S.reco;
    api('miRecomendacion', {}).then(function (d) { if (S.reco === r) { S.reco = { data: d }; render(); } })
      .catch(function (e) { if (S.reco === r) { S.reco = { error: msgRecoRed(e) }; render(); } });
  }
  function viewRecomienda() {
    if (!S.reco) cargarReco();
    var r = S.reco, html = '<h2>Recomienda Sísifo</h2>';
    if (r.error) return html + '<div class="banner warn">' + esc(r.error) + '</div><button class="btn" data-act="reco-reintentar">Reintentar</button>';
    if (!r.data) return html + '<div class="loading"><div class="spinner"></div>Cargando…</div>';
    var d = r.data;
    html += '<div class="card stack" style="text-align:center"><span class="muted small">Tu código</span>' +
      '<div style="font-size:2rem;font-weight:800;letter-spacing:.18em">' + esc(d.codigo) + '</div>' +
      '<button class="btn primary block" data-act="reco-compartir">📤 Compartir</button>' +
      '<div class="small">' + plural(d.registradas || 0, 'maestra se registró', 'maestras se registraron') + ' con tu código</div></div>' +
      '<p class="small muted">' + (d.premioDisponible === false ? 'Ya ganaste tu mes gratis. Gracias por recomendar Sísifo; puedes seguir compartiendo tu código.' : 'Cuando una maestra se registre con tu código y lleve un mes con su suscripción, tú ganas un mes gratis (una sola vez).') + '</p>';
    if (d.puedeUsarCodigo) {
      html += '<div class="card stack"><label class="field"><span>¿Te recomendó alguien? Escribe su código</span><input type="text" id="reco-codigo" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>' +
        '<button class="btn" data-act="reco-usar">Usar código</button></div>';
    } else if (d.recomendadaPor) {
      html += '<div class="card"><span class="small">Te recomendó <b>' + esc(d.recomendadaPor) + '</b></span></div>';
    }
    return html;
  }
  function viewAyuda() {
    if (!WHATSAPP) return '<h2>Ayuda</h2>';
    return '<h2>Ayuda</h2><div class="card stack"><p class="small" style="margin:0">¿Dudas o algo no te sale? Escríbenos y te ayudamos.</p>' +
      '<a class="btn primary" href="https://wa.me/' + esc(WHATSAPP) + '" target="_blank" rel="noopener">Escríbenos por WhatsApp</a></div>';
  }
  /** Código guardado al abrir app.sisifo.mx/?r=CODIGO: se usa una sola vez cuando entra una maestra o maestro. */
  function aplicarRecomendacionGuardada() {
    var c = null;
    try { c = localStorage.getItem(LS_RECO); } catch (e) { /* sin almacenamiento */ }
    if (!c || !S.user || (S.user.rol !== 'maestra' && S.user.rol !== 'maestro') || navigator.onLine === false) return;
    var borrar = function () { try { localStorage.removeItem(LS_RECO); } catch (e) { /* nada */ } };
    api('miRecomendacion', {}).then(function (d) {
      if (!d.puedeUsarCodigo) { borrar(); return; }
      return api('usarRecomendacion', { codigo: c }).then(function (r) {
        borrar(); S.reco = null;
        toast('Te recomendó ' + r.recomendadaPor + '. ¡Bienvenida a Sísifo!');
      });
    }).catch(function (e) { if (!e.red && !e.auth) borrar(); });
  }
  // ===================== Suplentes =====================
  var PERMISOS_SUP = [
    ['asistencia', '📋', 'Pasar lista', true],
    ['trabajos', '📝', 'Registrar trabajos', true],
    ['examenes', '🧪', 'Capturar exámenes, disciplina y otros conceptos', false],
    ['calificaciones', '📊', 'Ver calificaciones y el resumen de cada alumno', false],
    ['eliminar', '🗑️', 'Eliminar registros (actividades, exámenes, lista de un día)', false],
    ['descargar', '⬇', 'Descargar Excel y PDF', false],
    ['fueraPeriodo', '📆', 'Modificar registros de días fuera de su suplencia', false]
  ];
  var ESTADO_SUP = { activa: ['Activa', ''], proxima: ['Próxima', ''], vencida: ['Vencida', ' off'], terminada: ['Terminada', ' off'] };
  function permisosTexto(pm) {
    return PERMISOS_SUP.filter(function (x) { return pm[x[0]]; }).map(function (x) { return x[2].split(' (')[0]; }).join(' · ');
  }
  function fechaHora(isoStr) {
    var d = new Date(isoStr);
    if (isNaN(d)) return '';
    return fmtDate(iso(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /** Lo que ve el suplente en "Más": de quién es el grupo, hasta cuándo y qué puede hacer. */
  function viewMasSuplente() {
    var s = S.user.suplencia || { permisos: {} };
    if (S.mas === 'disciplina' && puede('examenes')) return back() + soloVer(!periodoEditable(periodo()), viewDisciplina());
    S.mas = null;
    var html = '<div class="card stack"><h2 style="margin:0">Acceso de suplente</h2>' +
      '<div class="small">Grupo de <b>' + esc(s.titular || 'la maestra titular') + '</b></div>' +
      '<div class="small">Del <b>' + esc(fmtDate(s.desde)) + '</b> al <b>' + esc(fmtDate(s.hasta)) + '</b>. Después de esa fecha el acceso se apaga solo.</div>' +
      '<div class="small"><b>Puedes:</b><ul style="margin:4px 0 0;padding-left:18px">' + PERMISOS_SUP.filter(function (x) { return s.permisos[x[0]]; }).map(function (x) { return '<li>' + x[2] + '</li>'; }).join('') + '</ul></div>' +
      (s.permisos.fueraPeriodo ? '' : '<div class="muted small">Solo puedes modificar lo de tus fechas; lo demás lo ves sin poder cambiarlo.</div>') +
      '<div class="muted small">Lo que guardes queda anotado para la maestra titular.</div></div>';
    var items = [];
    if (puede('examenes')) items.push(['disciplina', '⭐', 'Disciplina', 'Puntos por periodo']);
    items.push(['aviso', '🔒', 'Aviso de privacidad', '']);
    html += '<div class="list menu-list" style="margin-top:12px">' + items.map(function (i) {
      return '<div class="item" data-act="mas" data-v="' + i[0] + '"><span class="ic">' + i[1] + '</span><div class="name"><b>' + i[2] + '</b>' + (i[3] ? '<small>' + i[3] + '</small>' : '') + '</div><span>›</span></div>';
    }).join('') + '</div>' + htmlApariencia() + '<div style="margin-top:14px"><button class="btn ghost" data-act="logout">Cerrar sesión</button></div>';
    return html;
  }

  function cargarSuplentes() {
    S.sup = { grupoId: S.grupoId };
    api('listSuplencias', { grupoId: S.grupoId }).then(function (r) {
      if (S.sup && S.sup.grupoId === S.grupoId) { S.sup.data = r; render(); }
    }).catch(function (e) { S.sup = { grupoId: S.grupoId, error: e.message }; render(); });
  }

  function viewSuplentes() {
    if (!S.sup || S.sup.grupoId !== S.grupoId) cargarSuplentes();
    var html = '<h2 class="con-ayuda">Suplentes' + ayuda('Dale acceso temporal a quien te cubra en tus días económicos. Tú decides qué puede hacer y el acceso se apaga solo al terminar la fecha.', 'Suplentes') + '</h2>' +
      '<button class="btn primary block" data-act="sup-nuevo">+ Dar acceso a un suplente</button>';
    if (S.sup.error) return html + '<div class="banner warn" style="margin-top:12px">' + esc(S.sup.error) + '</div>';
    if (!S.sup.data) return html + '<div class="loading"><div class="spinner"></div>Cargando…</div>';
    var L = S.sup.data;
    if (L.suplencias.length) {
      html += '<div class="list" style="margin-top:12px">' + L.suplencias.map(function (x) {
        var e = ESTADO_SUP[x.estado] || ['', ''];
        var editable = x.estado !== 'terminada';
        return '<div class="item' + (editable ? ' clickable" data-act="sup-abrir" data-id="' + x.id : '') + '"><div class="name"><b>' + esc(x.nombre) + '</b>' +
          '<small>@' + esc(x.usuario) + ' · ' + esc(fmtDate(x.desde)) + ' – ' + esc(fmtDate(x.hasta)) + '</small>' +
          '<small>' + esc(permisosTexto(x.permisos)) + '</small></div><span class="badge' + e[1] + '">' + e[0] + '</span>' + (editable ? '<span>›</span>' : '') + '</div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="banner info" style="margin-top:12px">Todavía no has dado acceso a ningún suplente.</div>';
    }
    html += '<h3 style="margin-top:18px">Lo que hicieron los suplentes</h3>';
    if (!L.bitacora.length) return html + '<p class="muted small">Aquí aparecerá cada cosa que guarde o borre un suplente.</p>';
    html += '<div class="list">' + L.bitacora.slice(0, 100).map(function (b) {
      return '<div class="item"><div class="name">' + esc(b.detalle) + '<small>' + esc(b.nombre) + ' · ' + esc(fechaHora(b.fechaHora)) + '</small></div></div>';
    }).join('') + '</div>';
    return html;
  }

  function modalSuplencia(x) {
    var nuevo = !x;
    var hoy = today();
    x = x || { nombre: '', desde: hoy, hasta: hoy, permisos: {} };
    var pm = nuevo ? PERMISOS_SUP.reduce(function (o, p) { o[p[0]] = p[3]; return o; }, {}) : x.permisos;
    openModal('<div class="row"><h2 class="grow">' + (nuevo ? 'Nuevo suplente' : 'Editar acceso') + '</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div>' +
      '<form id="form-suplente" class="stack">' +
      '<label class="field"><span>Nombre del suplente</span><input type="text" name="nombre" value="' + esc(x.nombre) + '" required maxlength="60" placeholder="Ej: Laura Gómez"></label>' +
      '<div class="row nowrap"><label class="field grow"><span>Desde</span><input type="date" name="desde" value="' + x.desde + '" required></label>' +
      '<label class="field grow"><span>Hasta</span><input type="date" name="hasta" value="' + x.hasta + '" min="' + hoy + '" required></label></div>' +
      '<div class="small"><b>¿Qué puede hacer?</b></div>' +
      '<div class="stack" style="gap:6px">' + PERMISOS_SUP.map(function (p) {
        return '<label class="row nowrap small"><input type="checkbox" name="p_' + p[0] + '"' + (pm[p[0]] ? ' checked' : '') + '> <span>' + p[1] + ' ' + p[2] + '</span></label>';
      }).join('') + '</div>' +
      '<p class="muted small" style="margin:4px 0 0">Nunca podrá cambiar alumnos, materias, porcentajes ni periodos. Si no marcas “fuera de su suplencia”, solo podrá modificar lo de sus fechas.</p>' +
      '<button class="btn primary block" type="submit">' + (nuevo ? 'Crear acceso' : 'Guardar cambios') + '</button></form>' +
      (nuevo ? '' : '<div class="stack" style="margin-top:18px;border-top:1px solid var(--line);padding-top:14px">' +
        '<button class="btn block" data-act="sup-reset" data-id="' + x.id + '">🔑 Darle una contraseña nueva</button>' +
        '<button class="btn danger block" data-act="sup-terminar" data-id="' + x.id + '">Terminar el acceso ahora</button></div>'));
    document.getElementById('form-suplente').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, permisos = {};
      PERMISOS_SUP.forEach(function (p) { permisos[p[0]] = f['p_' + p[0]].checked; });
      if (!f.desde.value || !f.hasta.value) return toast('Elige las fechas “desde” y “hasta”', true);
      if (f.hasta.value < f.desde.value) return toast('La fecha “hasta” es antes que “desde”', true);
      var datos = { grupoId: S.grupoId, id: x.id, nombre: f.nombre.value, desde: f.desde.value, hasta: f.hasta.value, permisos: permisos };
      busy(f.querySelector('button[type=submit]'), api('saveSuplencia', datos), nuevo ? null : 'Acceso actualizado').then(function (r) {
        S.sup = null;
        if (r && r.password) modalCredenciales(datos.nombre, r.usuario, r.password, datos.desde, datos.hasta);
        else closeModal();
        render();
      });
    });
  }

  /** Muestra usuario y contraseña una sola vez, listos para compartir. */
  function modalCredenciales(nombre, usuario, password, desde, hasta) {
    var url = location.origin + location.pathname;
    S.credTexto = 'Hola ' + nombre + ', este es tu acceso temporal al registro del grupo ' + (S.data ? S.data.grupo.nombre : '') + ':\n' +
      'App: ' + url + '\nUsuario: ' + usuario + '\nContraseña: ' + password + '\n' +
      'Válido del ' + fmtDate(desde) + ' al ' + fmtDate(hasta) + '.';
    openModal('<div class="row"><h2 class="grow">Acceso listo</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div>' +
      '<p class="small">Dale estos datos a <b>' + esc(nombre) + '</b>:</p>' +
      '<div class="card cred"><div><span class="muted small">Usuario</span><b>' + esc(usuario) + '</b></div><div><span class="muted small">Contraseña</span><b>' + esc(password) + '</b></div></div>' +
      '<div class="banner warn small">Anótalos o compártelos ahora: la contraseña no se vuelve a mostrar. Si se pierde, puedes darle una nueva.</div>' +
      '<div class="row">' + (navigator.share ? '<button class="btn primary grow" data-act="sup-compartir">📤 Compartir</button>' : '') +
      '<button class="btn grow" data-act="sup-copiar">📋 Copiar mensaje</button></div>');
  }

  function back() { return '<button class="btn ghost" data-act="mas" data-v="" style="margin-bottom:8px">‹ Más</button>'; }

  function viewDisciplina(enExamenes) {
    var p = periodo();
    if (!p) return '<div class="banner warn">Configura los periodos primero.</div>';
    var D = S.disc, key = p.id + '|' + S.data.disciplina.length;
    if (D.key !== key) {
      var ix = Calc.indexar(S.data), m = ix.disciplina[p.id] || {};
      D.valores = {}; alumnosActivos().forEach(function (a) { D.valores[a.id] = m[a.id] == null ? '' : m[a.id]; });
      D.key = key; S.dirty = false;
    }
    var max = S.data.grupo.disciplinaMax;
    return (enExamenes ? '<div style="margin-top:12px"></div>' : '<h2>Disciplina · ' + esc(p.nombre) + '</h2>') +
      '<div class="banner info small">Disciplina de <b>' + esc(p.nombre) + '</b>: puntos de 0 a ' + max + '. No es una materia aparte: cuenta ' + S.data.grupo.pesos.disciplina + '% dentro de la calificación de <b>cada</b> materia. Todos empiezan con ' + max + '; solo captura a quien le bajes puntos.</div>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn" data-act="disc-todos">Poner ' + max + ' a los vacíos</button><button class="btn" data-act="pegar-abrir" data-tipo="disc">📋 Pegar lista</button></div>' +
      '<div class="list">' + alumnosVisibles().map(function (a) {
        return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><input type="number" min="0" max="' + max + '" step="0.5" inputmode="decimal" data-input="disc" data-id="' + a.id + '" placeholder="' + max + '" value="' + esc(D.valores[a.id]) + '"></div>';
      }).join('') + '</div><div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="disc-guardar">Guardar disciplina</button></div></div>';
  }

  function viewDiagnostico() {
    var html = '<h2>Resultados de exámenes</h2>';
    var tipos = [['diagnostico', 'Diagnóstico', null]];
    S.data.periodos.forEach(function (p) {
      if (Calc.tieneDiagPropio(S.data, p.id)) tipos.push(['diagnostico', 'Diagnóstico ' + p.nombre, p.id]);
      tipos.push(['trimestral', 'Examen ' + p.nombre, p.id]);
    });
    tipos.forEach(function (t) {
      var r = Calc.resultadosExamen(S.data, t[0], t[2]);
      html += '<h3 style="margin-top:14px">' + esc(t[1]) + '</h3><div class="table-wrap"><table><thead><tr><th class="left">Campo</th><th>Reactivos</th><th>6</th><th>7-8</th><th>9-10</th><th>Prom.</th></tr></thead><tbody>' +
        CAMPOS().map(function (c) {
          var x = r[c.id];
          if (!x.examen) return '<tr><td class="left">' + c.nombre + '</td><td colspan="5" class="muted">Sin capturar</td></tr>';
          return '<tr><td class="left">' + c.nombre + '</td><td>' + x.examen.reactivos + '</td><td>' + x.resumen.bajo + '</td><td>' + x.resumen.medio + '</td><td>' + x.resumen.alto + '</td><td>' + gradeHtml(x.resumen.promedio) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    });
    html += '<p class="muted small" style="margin-top:10px">Para capturar o corregir un examen ve a la pestaña Exámenes.</p>';
    return html;
  }

  var ESTADO_ALUMNO = { activo: 'Activo', baja: 'Baja', transferencia: 'Transferencia' };

  function viewAlumnos() {
    var all = S.data.alumnos.slice().sort(function (a, b) { return a.num - b.num; });
    var vv = vistaLista(alumnosActivos()), activos = vv.lista;
    var otros = all.filter(function (a) { return !a.activo; });
    var B = S.baja, enSel = !!(B && B.on), nSel = enSel ? Object.keys(B.ids).length : 0;
    var fila = function (a) {
      if (enSel && a.activo) {
        return '<div class="item clickable" data-act="baja-sel" data-id="' + a.id + '" role="checkbox" aria-checked="' + (B.ids[a.id] ? 'true' : 'false') + '"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><span style="font-size:22px">' + (B.ids[a.id] ? '☑' : '☐') + '</span></div>';
      }
      return '<div class="item clickable" data-act="alumno-editar" data-id="' + a.id + '"><span class="num">' + (a.activo ? a.num : '') + '</span><div class="name">' + esc(nombreVis(a)) +
        (a.activo ? '' : '<small>' + ESTADO_ALUMNO[a.estado] + (a.fechaBaja ? ' · ' + esc(fmtDate(a.fechaBaja)) : '') + (a.nota ? ' · ' + esc(a.nota) : '') + '</small>') + '</div>' +
        (a.activo ? '' : '<span class="badge off">' + ESTADO_ALUMNO[a.estado] + '</span>') + '<span>›</span></div>';
    };
    return '<h2 class="con-ayuda">Alumnos (' + activos.length + ' activos)' + ayuda('La lista se ordena sola por orden alfabético (apellido paterno, materno y nombre) cada vez que agregas o corriges un alumno.', 'Alumnos') + '</h2>' +
      (activos.length > 1 ? '<div class="card stack"><b class="small">¿Cómo quieres ver la lista?</b>' + htmlSegmentos('orden-lista', 'Orden de la lista', ordenLista(), ORDENES_LISTA) +
        '<p class="muted small" style="margin:0">' + (ordenLista() === 'num' ? 'Es el orden oficial de la lista.' : 'Solo cambia cómo se ve y el orden en que capturas y pegas; el número de lista, el nombre guardado y las exportaciones no cambian. Se recuerda en este dispositivo para este grupo.') + '</p>' +
        (vv.ambiguos ? '<div class="banner info small" style="margin:0">' + plural(vv.ambiguos, 'nombre no se puede separar', 'nombres no se pueden separar') + ' con certeza (tres palabras, partículas como DE/LA…): se muestran como están guardados, juntos al final y en su número de lista.</div>' : '') + '</div>' : '') +
      (activos.length > 1 ? (enSel
        ? '<div class="card stack"><b class="small">Toca a los alumnos que vas a dar de baja.</b><div class="row" style="gap:8px"><button class="btn" data-act="baja-todos">' + (nSel === activos.length ? 'Quitar selección' : 'Seleccionar todos') + '</button><button class="btn ghost" data-act="baja-cancelar">Cancelar</button></div></div>'
        : '<div style="margin-bottom:8px"><button class="btn" data-act="baja-iniciar">☑ Seleccionar varios para dar de baja</button></div>') : '') +
      '<div class="list">' + (activos.length ? activos.map(fila).join('') : '<div class="item muted">Sin alumnos activos</div>') + '</div>' +
      (enSel ? '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="baja-revisar"' + (nSel ? '' : ' disabled') + '>' + (nSel ? 'Dar de baja a ' + plural(nSel, 'alumno', 'alumnos') + '…' : 'Elige al menos un alumno') + '</button></div></div>' : '') +
      (otros.length ? '<h3 class="con-ayuda" style="margin-top:16px">Bajas y transferencias (' + otros.length + ')' + ayuda('Ya no aparecen en la lista ni en las calificaciones, pero su historial se conserva.', 'Bajas y transferencias') + '</h3><div class="list">' + otros.map(fila).join('') + '</div>' : '') +
      tarjetaAgregar();
  }

  var FORMATOS = {
    apellidos: { titulo: 'Apellidos primero', ej: 'PÉREZ LÓPEZ MARÍA FERNANDA', corto: 'apellidos primero (paterno, materno y nombre)' },
    nombre: { titulo: 'Nombre primero', ej: 'MARÍA FERNANDA PÉREZ LÓPEZ', corto: 'nombre primero y después los apellidos' }
  };

  function tarjetaAgregar() {
    var fmt = S.data.grupo.formatoNombre;
    if (!fmt || S.elegirFormato) {
      return '<div class="card stack" style="margin-top:14px"><h3>¿Cómo escribes los nombres en este grupo?</h3>' +
        (!S.data.alumnos.length ? '<div class="banner info small" style="margin:0">💻 Si ya tienes tu lista en Excel, es más fácil abrir <b>app.sisifo.mx</b> en una computadora y pegarla completa. También puedes seguir aquí desde el celular.</div>' : '') +
        '<p class="muted small">La lista se ordena alfabéticamente según como estén escritos, así que todos los alumnos del grupo deben escribirse igual.' + (S.data.alumnos.length && !fmt ? ' Revisa cómo están los que ya tienes y elige ese mismo formato.' : '') + '</p>' +
        Object.keys(FORMATOS).map(function (k) {
          return '<button class="btn block' + (k === fmt ? ' primary' : '') + '" style="text-align:left" data-act="formato-elegir" data-v="' + k + '"><b>' + FORMATOS[k].titulo + '</b><br><span class="small" style="font-weight:400">Ej: ' + FORMATOS[k].ej + '</span></button>';
        }).join('') +
        (fmt ? '<p class="muted small">Cambiar el formato no modifica los nombres que ya registraste; si cambias, corrígelos para que el orden quede bien.</p><button class="btn ghost" data-act="formato-cancelar">Cancelar</button>' : '') + '</div>';
    }
    var F = FORMATOS[fmt];
    return '<div class="card stack" style="margin-top:14px"><h3>Agregar alumnos</h3>' +
      '<div class="banner info small" style="margin:0">📌 En este grupo los nombres se escriben con <b>' + F.corto + '</b>.<br>Ejemplo: <b>' + F.ej + '</b> <a href="#" data-act="formato-cambiar" style="margin-left:6px">cambiar</a></div>' +
      '<p class="muted small" style="margin:0">Uno por renglón, o pega las columnas desde Excel. Antes de agregar vas a ver una vista previa para revisarla. Se acomodan en orden alfabético automáticamente.</p>' +
      '<textarea id="lista-cruda" placeholder="' + F.ej + '" autocapitalize="characters" spellcheck="false"></textarea><button class="btn primary" data-act="lista-revisar">Revisar lista</button></div>';
  }

  // ===== Vista previa de la primera lista =====
  var listaGuardando = false; // un solo alta de lista a la vez, aunque cierren o reabran la vista previa
  var ROLES_LISTA = [['ign', 'Ignorar'], ['pat', 'Apellido paterno'], ['mat', 'Apellido materno'], ['ap', 'Apellidos'], ['nom', 'Nombre(s)'], ['completo', 'Nombre completo']];
  function listaEstadoHTML(it, i) {
    var h = it.avisos.map(function (a) { return '<div class="small' + (a.n === 'revisar' ? '' : ' muted') + '"' + (a.n === 'revisar' ? ' style="color:var(--warn)"' : '') + '>' + (a.n === 'revisar' ? '⚠️ ' : 'ℹ️ ') + esc(a.t) + '</div>'; }).join('');
    if (it.dup) {
      var d = it.dup, t = d.tipo === 'activo' ? 'Ya está en el grupo (#' + d.num + ' ' + d.ref + ').' : d.tipo === 'baja' ? 'Ya existe dado de baja (' + d.ref + '). Mejor reactívalo en Más → Alumnos.' : 'Está repetido en tu lista (renglón ' + d.linea + ').';
      h += '<div class="small" style="color:var(--warn)">⚠️ ' + esc(t) + (it.forzar ? ' Se agregará como otro alumno.' : ' No se agrega.') + '</div>' +
        '<label class="row small" style="gap:8px"><input type="checkbox" data-imp="forzar" data-i="' + i + '"' + (it.forzar ? ' checked' : '') + '><span>Es otro alumno con el mismo nombre: agregar de todos modos</span></label>';
    } else if (!it.sinNombre) {
      if (it.revisar) h += '<label class="row small" style="gap:8px"><input type="checkbox" data-imp="conf" data-i="' + i + '"' + (it.conf ? ' checked' : '') + '><span><b>Ya lo revisé, está bien</b></span></label>';
      h += '<label class="row small" style="gap:8px"><input type="checkbox" data-imp="agregar" data-i="' + i + '"' + (it.quitar ? '' : ' checked') + '><span>Agregar este alumno</span></label>';
    }
    return h;
  }
  function listaFilaHTML(it, i) {
    var campos = it.simple
      ? '<label class="field"><span>Nombre completo</span><input type="text" data-imp="texto" data-i="' + i + '" value="' + esc(it.texto) + '" autocapitalize="characters" spellcheck="false"></label>'
      : '<label class="field"><span>Apellidos</span><input type="text" data-imp="ap" data-i="' + i + '" value="' + esc(it.ap) + '" autocapitalize="characters" spellcheck="false"></label>' +
        '<label class="field"><span>Nombre(s)</span><input type="text" data-imp="nom" data-i="' + i + '" value="' + esc(it.nom) + '" autocapitalize="characters" spellcheck="false"></label>';
    return '<div class="card stack" id="imp-fila-' + i + '" style="padding:10px"><div class="muted small">Renglón ' + it.linea + ': ' + esc(it.orig.length > 70 ? it.orig.slice(0, 70) + '…' : it.orig) + '</div>' + campos + '<div class="stack" id="imp-estado-' + i + '" style="gap:4px">' + listaEstadoHTML(it, i) + '</div></div>';
  }
  function listaResumenTexto() {
    var r = Lista.resumen(S.imp.items), p = [plural(r.agregar, 'alumno se agrega', 'alumnos se agregan')];
    if (r.porRevisar) p.push(r.porRevisar + ' por revisar');
    if (r.duplicados) p.push(plural(r.duplicados, 'repetido sin agregar', 'repetidos sin agregar'));
    if (r.fuera) p.push(r.fuera + ' fuera');
    return p.join(' · ');
  }
  function listaPintarResumen() {
    var im = S.imp, r = Lista.resumen(im.items), b = document.getElementById('imp-guardar'), t = document.getElementById('imp-resumen');
    if (t) t.textContent = listaResumenTexto();
    var bt = document.getElementById('imp-todos'); if (bt) bt.hidden = !r.porRevisar || im.guardando;
    if (b) { b.disabled = im.guardando || !r.agregar || r.porRevisar > 0; b.textContent = im.guardando ? 'Guardando…' : r.porRevisar ? 'Revisa los ' + r.porRevisar + ' marcados' : 'Agregar ' + plural(r.agregar, 'alumno', 'alumnos'); }
  }
  function listaPintarEstado(i) {
    var e = document.getElementById('imp-estado-' + i), h = listaEstadoHTML(S.imp.items[i], i);
    if (e && e.innerHTML !== conIconos(h)) e.innerHTML = h;
    listaPintarResumen();
  }
  /** Vuelve a comparar duplicados (quitar o confirmar un renglón puede liberar a otro igual) y repinta los estados. */
  function listaRepintarTodo() {
    var im = S.imp; Lista.marcarDuplicados(im.items, S.data.alumnos, im.est.formato);
    im.items.forEach(function (x, j) { listaPintarEstado(j); });
  }
  function modalLista() {
    var im = S.imp, est = im.est, card = document.getElementById('modal-card'), y = card.scrollTop;
    var hayCompleto = est.roles.indexOf('completo') >= 0, otros = est.roles.some(function (r) { return r === 'pat' || r === 'mat' || r === 'ap' || r === 'nom'; });
    var F = FORMATOS[est.formato], h = '<div class="row"><h2 class="grow">Revisa la lista</h2><button class="icon-btn" data-act="cerrar-modal" aria-label="Cerrar">✕</button></div>' +
      '<p class="muted small">En este grupo los nombres se guardan con <b>' + F.corto + '</b>. No se agrega nada hasta que toques el botón de abajo.</p>';
    if (est.columnas) {
      var cuerpo = est.encabezado ? est.filas.slice(1) : est.filas;
      h += '<div class="card stack" style="padding:10px"><b class="small">¿Qué trae cada columna?</b>' + est.roles.map(function (r, c) {
        var ej = ''; for (var k = 0; k < cuerpo.length && !ej; k++) ej = cuerpo[k][c] || '';
        return '<label class="field"><span>Columna ' + (c + 1) + (ej ? ' · ej. ' + esc(ej.slice(0, 30)) : '') + '</span><select data-imp="rol" data-i="' + c + '">' + ROLES_LISTA.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === r ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
      }).join('') + '</div>';
    }
    if (hayCompleto) {
      h += '<label class="field"><span>Los nombres completos vienen con…</span><select data-imp="orden"><option value="apellidos"' + (est.orden === 'apellidos' ? ' selected' : '') + '>Apellidos primero</option><option value="nombre"' + (est.orden === 'nombre' ? ' selected' : '') + '>Nombre primero</option></select></label>';
      if (est.orden !== est.formato) h += '<div class="banner info small">Tu lista viene en otro orden que el del grupo, así que se invierte. Donde no se sabe con certeza dónde termina el apellido, el renglón queda marcado para que lo revises.</div>';
      if (otros) h += '<div class="banner warn small">Elegiste «Nombre completo» junto con otras columnas de nombre: solo se usa «Nombre completo».</div>';
    } else if (est.columnas && !otros) h += '<div class="banner warn small">Elige qué columnas son apellidos y nombres.</div>';
    h += '<label class="row small" style="gap:8px;margin:8px 0"><input type="checkbox" data-imp="enc"' + (est.encabezado ? ' checked' : '') + '><span>La primera fila es encabezado (no se agrega)</span></label>';
    if (!im.items.length) h += '<div class="banner warn small">No hay renglones con nombres. Revisa las columnas.</div>';
    h += '<div class="stack"><b id="imp-resumen" class="small" aria-live="polite">' + listaResumenTexto() + '</b>' +
      '<button class="btn" id="imp-todos" data-act="lista-confirmar-todos"' + (Lista.resumen(im.items).porRevisar ? '' : ' hidden') + '>Marcar todos los renglones como revisados</button>' +
      im.items.map(listaFilaHTML).join('') + '</div>' +
      '<div class="row" style="margin-top:12px"><button class="btn grow" data-act="cerrar-modal">Cancelar</button><button class="btn primary grow" id="imp-guardar" data-act="lista-guardar">Agregar</button></div>';
    openModal(h); listaPintarResumen(); card.scrollTop = y;
  }
  function listaRehacer() {
    var im = S.imp; im.items = Lista.construir(im.est); Lista.marcarDuplicados(im.items, S.data.alumnos, im.est.formato);
  }
  document.getElementById('modal-card').addEventListener('change', function (e) {
    var t = e.target, k = t.dataset.imp, im = S.imp;
    if (!k || !im) return;
    if (im.gid !== S.grupoId) { S.imp = null; return; }
    if (im.guardando) { toast('Se está guardando la lista; espera un momento', true); modalLista(); return; }
    var i = Number(t.dataset.i), it = im.items[i];
    if (k === 'rol' || k === 'orden' || k === 'enc') {
      var aplicar = function () { if (k === 'rol') im.est.roles[i] = t.value; else if (k === 'orden') im.est.orden = t.value; else im.est.encabezado = t.checked; listaRehacer(); modalLista(); };
      if (!Lista.hayDecisiones(im.items)) return aplicar();
      // Reconstruir borra lo corregido o decidido a mano: se pide confirmar y Cancelar deja todo como estaba
      Dlg.confirmar({ titulo: '¿Rehacer la vista previa?', texto: 'Ya corregiste o decidiste renglones. Si cambias esto, se vuelven a armar y se pierde lo que hiciste a mano.', no: 'Cancelar', si: 'Rehacer', peligro: true }).then(function (ok) {
        if (S.imp !== im || im.guardando) return;
        if (ok) aplicar(); else modalLista();
      });
    }
    else if (k === 'conf') { it.conf = t.checked; listaPintarEstado(i); }
    else if (k === 'forzar') { it.forzar = t.checked; it.forzarFirma = t.checked && it.dup ? it.dup.firma : null; listaRepintarTodo(); }
    else if (k === 'agregar') { it.quitar = !t.checked; listaRepintarTodo(); }
    else if (k === 'texto' || k === 'ap' || k === 'nom') {
      var r = Lista.limpiar(t.value.replace(/,/g, ' '));
      if (r.quitados.length) { toast('Los nombres solo pueden llevar letras', true); }
      t.value = r.txt; it[k] = r.txt; it.editado = true; it.sinNombre = !/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(it.simple ? it.texto : it.ap + it.nom);
      if (it.revisar) it.conf = true; // corregirlo a mano cuenta como revisado
      if (!it.sinNombre && it.quitar && !it.dup) it.quitar = false;
      listaRepintarTodo();
    }
  });

  function viewPeriodos() {
    var w = S.data.grupo.pesos;
    var sep = S.data.grupo.calendarioSep, sepT = (Number(w.tareas) || 0) > 0;
    var html = '<h2 class="con-ayuda">Periodos' + ayuda('Las asistencias, trabajos y exámenes se agrupan por estas fechas. Un trimestre que todavía no empieza no se puede seleccionar.', 'Periodos') + '</h2>' +
      (sep ? '<div class="card"><b>Calendario oficial SEP ' + esc(S.data.grupo.ciclo) + '</b><p class="muted small" style="margin:4px 0 10px">Pone las fechas oficiales de T1, T2 y T3 y marca los días sin clase (CTE, suspensiones y vacaciones). Lo que ya capturaste se conserva.</p><button class="btn primary" data-act="aplicar-sep">Usar calendario SEP</button></div>' : '') +
      '<div id="periodos">' +
      S.data.periodos.map(function (p) { return periodoRow(p); }).join('') + '</div>' +
      '<div class="row" style="margin:10px 0 18px"><button class="btn" data-act="periodo-agregar">+ Agregar periodo</button><button class="btn primary" data-act="periodos-guardar">Guardar periodos</button></div>' +
      '<h2 class="con-ayuda">Porcentajes de la calificación' + ayuda('Cuánto vale cada parte dentro de la calificación de cada materia. Todo junto debe sumar 100%.', 'Porcentajes de la calificación') + '</h2><div class="card stack">' +
      [['examen', 'Examen'], ['trabajos', sepT ? 'Trabajos' : 'Trabajos y tareas'], ['tareas', 'Tareas'], ['asistencia', 'Asistencia'], ['disciplina', 'Disciplina']].map(function (k) {
        return '<label class="field" id="campo-peso-' + k[0] + '"' + (k[0] === 'tareas' && !sepT ? ' hidden' : '') + '><span>' + k[1] + ' (%)</span><input type="number" min="0" max="100" class="peso-input" data-input="peso" id="peso-' + k[0] + '" value="' + (w[k[0]] || 0) + '"></label>';
      }).join('') +
      '<label class="row nowrap" style="gap:10px;cursor:pointer"><input type="checkbox" id="sep-tareas" data-change="sep-tareas"' + (sepT ? ' checked' : '') + ' style="width:22px;height:22px"><span class="grow"><b>Separar tareas de trabajos</b><br><span class="muted small">Apagado: las tareas cuentan junto con los trabajos. Encendido: las tareas tienen su propio porcentaje.</span></span></label>' +
      '<label class="field"><span>Puntos máximos de disciplina</span><input type="number" min="1" id="disc-max" value="' + S.data.grupo.disciplinaMax + '"></label></div>' +
      '<h3 class="con-ayuda">Otros conceptos' + ayuda('Agrega lo que también califiques: participación, proyecto, cuaderno, tareas en casa… Se capturan en la pestaña Exámenes, junto a Disciplina.', 'Otros conceptos') + '</h3>' +
      '<div id="conceptos">' + Calc.conceptos(S.data).map(conceptoRow).join('') + '</div>' +
      '<div class="row" style="margin:6px 0 10px"><button class="btn" data-act="concepto-agregar">+ Agregar concepto</button></div>' +
      '<div class="card row"><span class="grow">Total</span><b id="peso-suma"></b></div>' +
      '<button class="btn primary block" data-act="pesos-guardar">Guardar porcentajes</button>';
    setTimeout(actualizarSumaPesos, 0);
    return html;
  }
  function conceptoRow(k) {
    k = k || { nombre: '', peso: '', max: 10, tipo: 'general' };
    return '<div class="card concepto" data-clave="' + esc(k.clave || '') + '">' +
      '<label class="field"><span>Nombre</span><input type="text" class="k-nombre" maxlength="40" value="' + esc(k.nombre) + '" placeholder="Ej: Participación"></label>' +
      '<div class="row nowrap" style="margin-top:8px"><label class="field grow"><span>Porcentaje (%)</span><input type="number" min="0" max="100" class="k-peso peso-input" data-input="peso" value="' + esc(k.peso) + '"></label>' +
      '<label class="field grow"><span>Puntos máximos</span><input type="number" min="1" class="k-max" value="' + esc(k.max) + '"></label></div>' +
      '<div class="field" style="margin-top:8px"><span>Aplica en</span><div class="chips" style="flex-wrap:wrap">' + CAMPOS().map(function (c) {
        var on = !k.materias || !k.materias.length || k.materias.indexOf(c.id) >= 0;
        return '<label class="chip" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" class="k-mat" value="' + c.id + '"' + (on ? ' checked' : '') + '>' + esc(c.nombre) + '</label>';
      }).join('') + '</div><span class="muted small">En las materias donde no aplica, su porcentaje se reparte proporcionalmente en las demás partes.</span></div>' +
      '<label class="field" style="margin-top:8px"><span>Se califica</span><select class="k-tipo"><option value="general"' + (k.tipo === 'general' ? ' selected' : '') + '>Una sola vez para todas las materias (como disciplina)</option><option value="materia"' + (k.tipo === 'materia' ? ' selected' : '') + '>Por separado en cada materia</option></select></label>' +
      '<div class="row" style="margin-top:8px"><span class="grow"></span><button class="btn ghost small" style="color:var(--bad)" data-act="concepto-quitar">' + (k.clave ? 'Eliminar' : 'Quitar') + '</button></div></div>';
  }

  function actualizarSumaPesos() {
    var el = document.getElementById('peso-suma');
    if (!el) return;
    var sum = Array.prototype.reduce.call(document.querySelectorAll('.peso-input'), function (s, i) { return s + (Number(i.value) || 0); }, 0);
    sum = Math.round(sum * 100) / 100;
    el.textContent = sum + '%';
    el.style.color = sum === 100 ? 'var(--ok)' : 'var(--bad)';
  }

  function periodoRow(p) {
    return '<div class="card periodo" data-id="' + (p.id || '') + '"><div class="row"><label class="field grow"><span>Nombre</span><input type="text" class="p-nombre" value="' + esc(p.nombre) + '"></label></div>' +
      '<div class="row nowrap" style="margin-top:8px"><label class="field grow"><span>Inicio</span><input type="date" class="p-inicio" value="' + (p.inicio || '') + '"></label><label class="field grow"><span>Fin</span><input type="date" class="p-fin" value="' + (p.fin || '') + '"></label></div></div>';
  }

  /** Tope de días de la libreta en un trimestre: días de clase que ya pasaron (lun-vie, sin días sin clase)
   *  menos los que ya tienen lista en la app. El servidor revisa lo mismo (saveCarga). */
  function diasLibretaMax(p) {
    var ix = Calc.indexar(S.data), fin = p.fin < today() ? p.fin : today(), n = 0;
    for (var f = p.inicio; f <= fin; f = addDays(f, 1)) {
      var dow = new Date(f + 'T12:00:00').getDay();
      if (dow !== 0 && dow !== 6 && !ix.sinClase[f] && !(ix.asis[f] && Object.keys(ix.asis[f]).length)) n++;
    }
    return n;
  }

  /** Calificación final de la boleta por materia (atajo de la guía para un trimestre del que solo se tiene eso). */
  function viewCalifBoleta(p, C) {
    var campo = C.concepto.slice(6);
    return '<h2>Calificaciones de la boleta · ' + esc(p.nombre) + '</h2>' +
      '<div class="banner info small">Escribe la calificación final de cada alumno tal como la entregaste (de 0 a 10, con decimales si los usaste). Esa es la que cuenta en ' + esc(p.nombre) + '; no se calcula con exámenes ni trabajos.</div>' +
      '<div class="chips" style="margin-bottom:10px">' + CAMPOS().map(function (c) { return '<button class="chip' + (c.id === campo ? ' active' : '') + '" data-act="carga-concepto" data-v="FINAL_' + c.id + '">' + esc(c.nombre) + '</button>'; }).join('') + '</div>' +
      '<div class="list">' + alumnosVisibles().map(function (a) {
        return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><input type="number" min="0" max="10" step="0.1" inputmode="decimal" placeholder="—" data-input="carga" data-id="' + a.id + '" value="' + esc(C.valores[a.id]) + '"></div>';
      }).join('') + '</div><div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="carga-guardar">Guardar ' + esc(campoNombre(campo)) + '</button></div></div>';
  }
  function viewCarga() {
    var p = periodo();
    if (!p) return '<div class="banner warn">Configura los periodos primero.</div>';
    var C = S.carga, key = p.id + '|' + C.concepto + '|' + S.data.carga.length;
    // Con cambios sin guardar en esta misma materia, que lleguen datos nuevos (por ejemplo el refresco de otro guardado) no borra el borrador.
    if (C.key && C.key !== key && S.dirty && C.key.indexOf(p.id + '|' + C.concepto + '|') === 0) C.key = key;
    if (C.key !== key) {
      var ix = Calc.indexar(S.data), m = ix.carga[p.id + '|' + C.concepto] || {};
      C.total = m.TOTAL || ''; C.valores = {};
      alumnosActivos().forEach(function (a) { C.valores[a.id] = m[a.id] == null ? '' : m[a.id]; });
      C.key = key; S.dirty = false;
    }
    if (C.concepto.indexOf('FINAL_') === 0) return viewCalifBoleta(p, C);
    var conceptos = [['ASIS', 'Asistencia']].concat(CAMPOS().map(function (c) { return ['TRAB_' + c.id, 'Trabajos ' + c.nombre]; }));
    return '<h2>Totales de la libreta · ' + esc(p.nombre) + '</h2>' +
      '<div class="banner info small">Úsalo para lo que ya estaba registrado en la libreta antes de usar la app. Lo que captures día a día en la app se <b>suma</b> a estos totales. Si empiezas un periodo desde cero en la app, déjalo vacío.</div>' +
      '<div class="chips" style="margin-bottom:10px">' + conceptos.map(function (c) { return '<button class="chip' + (c[0] === C.concepto ? ' active' : '') + '" data-act="carga-concepto" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card"><label class="field"><span>' + (C.concepto === 'ASIS' ? 'Días de clase registrados en la libreta' : 'Trabajos registrados en la libreta') + '</span><input type="number" min="0"' + (C.concepto === 'ASIS' ? ' max="' + diasLibretaMax(p) + '"' : '') + ' inputmode="numeric" data-input="carga-total" value="' + esc(C.total) + '"></label>' +
        (C.concepto === 'ASIS' ? '<p class="muted small" style="margin:6px 0 0">Máximo <b>' + diasLibretaMax(p) + '</b>: los días de clase de ' + esc(p.nombre) + ' que ya pasaron, sin contar los días sin clase ni los que ya registraste en la app.</p>' : '') + '</div>' +
      (C.concepto.indexOf('TRAB_') === 0 ? '<div class="row" style="margin-bottom:10px"><button class="btn" data-act="pegar-abrir" data-tipo="carga">📋 Pegar lista</button></div>' : '') +
      '<div class="list">' + alumnosVisibles().map(function (a) {
        return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div><input type="number" min="0" inputmode="decimal" data-input="carga" data-id="' + a.id + '" value="' + esc(C.valores[a.id]) + '"></div>';
      }).join('') + '</div><div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="carga-guardar">Guardar totales</button></div></div>';
  }

  function htmlSegmentos(accion, nombre, actual, op) {
    return '<div class="segmented" role="group" aria-label="' + nombre + '">' + op.map(function (o) {
      return '<button type="button" data-act="' + accion + '" data-v="' + o[0] + '" class="' + (actual === o[0] ? 'active' : '') + '" aria-pressed="' + (actual === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function htmlApariencia() {
    return '<h2>Apariencia</h2><div class="card stack apariencia">' +
      htmlSegmentos('tema', 'Apariencia', temaGuardado(), [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]) +
      '<p class="small muted" style="margin:0">Automático sigue el modo claro u oscuro de tu celular o computadora.</p>' +
      // En Android no hay vidrio que ajustar
      (NATIVO && !IOS ? '' : '<b class="small">Efecto vidrio</b>' +
        htmlSegmentos('vidrio', 'Efecto vidrio', vidrioGuardado(), [['auto', 'Automático'], ['si', 'Encendido'], ['no', 'Apagado']]) +
        '<p class="small muted" style="margin:0">Apagado quita el desenfoque del fondo y deja los recuadros casi sólidos. En Automático, Sísifo puede quitar el desenfoque para funcionar con más fluidez o respetar tus ajustes de accesibilidad.</p>') + '</div>';
  }

  function viewCuenta() {
    var u = S.user;
    if (!S.cuenta) S.cuenta = { nombre: u.nombre, telefono: u.telefono ? u.telefono.replace(/^\+52/, '') : '' };
    return '<h2>Mi cuenta</h2><div class="card stack">' +
      '<label class="field"><span>Nombre completo</span><input type="text" id="cta-nombre" maxlength="80" value="' + esc(S.cuenta.nombre) + '"></label>' +
      '<label class="field"><span>Celular (opcional, 10 dígitos)</span><input type="tel" id="cta-telefono" inputmode="numeric" maxlength="16" value="' + esc(S.cuenta.telefono) + '"></label>' +
      '<button class="btn primary" data-act="cuenta-guardar">Guardar</button></div>' +
      '<div class="card stack"><div><span class="muted small">Correo (con él entras)</span><div><b>' + esc(u.correo) + '</b></div></div>' +
      '<label class="field"><span>Cambiar a otro correo</span><input type="email" id="cta-correo" autocapitalize="none" placeholder="nuevo@correo.com"></label>' +
      '<button class="btn" data-act="correo-cambiar">Cambiar correo</button>' +
      '<p class="muted small" style="margin:0">Te mandaremos un enlace al correo nuevo; el cambio se hace al abrirlo.</p></div>' +
      htmlApariencia() +
      '<h2>Cambiar mi contraseña</h2><div class="card stack"><label class="field"><span>Contraseña actual</span><input type="password" id="pw-actual" autocomplete="current-password"></label>' +
      '<label class="field"><span>Nueva contraseña (mínimo 8, con letras y números)</span><input type="password" id="pw-nueva" autocomplete="new-password"></label>' +
      '<label class="field"><span>Repite la nueva</span><input type="password" id="pw-nueva2" autocomplete="new-password"></label>' +
      htmlCaptcha() + '<button class="btn primary" data-act="pw-guardar">Cambiar contraseña</button></div>' +
      '<h2>Borrar mi cuenta</h2><div class="card stack"><p class="small" style="margin:0">Se borran tu cuenta y <b>todos tus grupos</b> con sus alumnos, asistencias y calificaciones, y los accesos de tus suplentes. <b>No se puede deshacer.</b> Si quieres conservar algo, descarga antes tus calificaciones en Excel.</p>' +
      '<button class="btn danger" data-act="cuenta-borrar">Borrar mi cuenta</button></div>';
  }

  // ===================== Administración =====================
  function viewAdmin(sinGrupo) {
    var volver = sinGrupo ? '<button class="btn ghost" data-act="admin-salir" style="margin-bottom:8px">‹ Grupos</button>' : '';
    if (S.admin.sec === 'calendarios') return '<button class="btn ghost" data-act="admin-sec" data-v="" style="margin-bottom:8px">‹ Administración</button>' + viewCalendarios();
    if (S.admin.sec === 'solicitudes') return '<button class="btn ghost" data-act="admin-sec" data-v="" style="margin-bottom:8px">‹ Administración</button>' + viewSolicitudes();
    if (S.admin.sec === 'panel') return '<button class="btn ghost" data-act="admin-sec" data-v="" style="margin-bottom:8px">‹ Administración</button>' + viewPanel();
    if (!S.admin.users) {
      api('listUsers').then(function (u) { S.admin.users = u; render(); }).catch(function (e) { toast(e.message, true); });
      return volver + '<div class="loading"><div class="spinner"></div>Cargando…</div>';
    }
    var users = S.admin.users;
    var html = volver +
      '<div class="list menu-list">' +
      '<div class="item" data-act="admin-sec" data-v="panel"><span class="ic">📊</span><div class="name"><b>Panel</b><small>Docentes, uso, suscripciones y tamaño de la base</small></div><span>›</span></div>' +
      '<div class="item" data-act="admin-sec" data-v="calendarios"><span class="ic">📅</span><div class="name"><b>Calendarios SEP</b><small>Periodos y días sin clase de cada ciclo escolar</small></div><span>›</span></div>' +
      '<div class="item" data-act="admin-sec" data-v="solicitudes"><span class="ic">🏫</span><div class="name"><b>Escuelas que no aparecen</b><small>Solicitudes de las docentes</small></div><span>›</span></div></div>' +
      '<div class="row" style="margin-top:18px"><h2 class="grow">Usuarios (' + users.length + ')</h2></div>' +
      '<p class="muted small">Cada docente crea su cuenta desde la pantalla de entrada. Aquí puedes corregir su nombre, su rol o desactivarla.</p>' +
      '<div class="list">' + users.map(function (u) {
        return '<div class="item clickable" data-act="usuario-editar" data-id="' + u.id + '"><div class="name"><b>' + esc(u.nombre) + '</b><small>' + esc(u.correo || u.usuario) + (u.grupos ? ' · ' + u.grupos + ' grupo(s)' : '') + (u.rol === 'admin' ? '' : ' · ' + esc(licTexto(u.licencia))) + '</small></div><span class="badge' + (u.activo ? '' : ' off') + '">' + (u.activo ? (u.rol === 'admin' ? 'admin' : u.rol === 'maestro' ? 'Maestro' : 'Maestra') : 'inactivo') + '</span><span>›</span></div>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:18px"><h2 class="grow">Grupos</h2><button class="btn primary" data-act="grupo-nuevo">+ Grupo</button></div>' +
      '<div class="list">' + S.groups.map(function (g) {
        return '<div class="item clickable" data-act="grupo-editar" data-id="' + g.id + '"><div class="name"><b>' + esc(g.nombre) + '</b><small>' + [g.escuela, g.ciclo, g.maestra || 'Sin docente asignado'].filter(Boolean).map(esc).join(' · ') + '</small></div>' + (g.activo ? '' : '<span class="badge off">Inactivo</span>') + '<span>›</span></div>';
      }).join('') + '</div>';
    return html;
  }

  // Panel del administrador: números de la app (se recalcula cada vez que se abre)
  function viewPanel() {
    if (!S.admin.panel) {
      api('adminPanel').then(function (r) { S.admin.panel = r; render(); }).catch(function (e) { toast(e.message, true); });
      return '<div class="loading"><div class="spinner"></div>Calculando…</div>';
    }
    var p = S.admin.panel, c = p.cuentas, u = p.uso;
    var stat = function (n, t) { return '<div class="stat"><b>' + esc(String(n)) + '</b><span>' + esc(t) + '</span></div>'; };
    var nomProv = { email: 'Correo', google: 'Google', apple: 'Apple' };
    var nomLic = { prueba: 'En prueba gratis', cortesia: 'Cortesía', stripe: 'Pagan en web (Stripe)', apple: 'Pagan en iPhone (Apple)', google: 'Pagan en Android (Google)' };
    var pagan = p.licencias.filter(function (l) { return ['stripe', 'apple', 'google'].indexOf(l.origen) >= 0; }).reduce(function (a, l) { return a + l.n; }, 0);
    // Altas de los últimos 30 días, una barra por día
    var dias = [], porDia = {};
    p.altas.forEach(function (a) { porDia[a.dia] = a.n; });
    for (var i = 29; i >= 0; i--) { var d = new Date(Date.now() - i * 864e5); dias.push(iso(d)); }
    var max = Math.max.apply(null, dias.map(function (d) { return porDia[d] || 0; }).concat([1]));
    var barras = '<div class="panel-barras" role="img" aria-label="Altas por día en los últimos 30 días">' + dias.map(function (d) {
      var n = porDia[d] || 0;
      return '<div class="panel-barra" title="' + esc(fmtDate(d)) + ': ' + n + '"><i style="height:' + Math.round(n / max * 100) + '%"></i></div>';
    }).join('') + '</div><div class="row small muted"><span class="grow">' + esc(fmtDate(dias[0])) + '</span><span>hoy</span></div>';
    var lista = function (filas) { return '<div class="list">' + filas.map(function (f) { return '<div class="item"><div class="name">' + esc(f[0]) + '</div><b class="tnum">' + esc(String(f[1])) + '</b></div>'; }).join('') + '</div>'; };
    return '<div class="panel-admin"><div class="row"><h2 class="grow">Panel</h2><button class="btn ghost" data-act="panel-actualizar">Actualizar</button></div>' +
      '<h3>Docentes</h3><div class="stats">' + stat(c.total, 'cuentas') + stat(c.nuevas7, 'nuevas en 7 días') + stat(c.nuevas30, 'nuevas en 30 días') + stat(pagan, 'pagan hoy') + '</div>' +
      '<h3>Uso (capturaron algo)</h3><div class="stats">' + stat(u.activas1, 'hoy y ayer') + stat(u.activas7, 'últimos 7 días') + stat(u.activas30, 'últimos 30 días') + stat(u.capturas7, 'capturas en 7 días') + '</div>' +
      '<h3>Altas por día</h3>' + barras +
      '<h3>Suscripción vigente</h3>' + (p.licencias.length ? lista(p.licencias.map(function (l) { return [nomLic[l.origen] || l.origen, l.n]; })) : '<p class="muted small">Nadie con licencia vigente.</p>') +
      '<h3>Cómo entran</h3>' + lista(p.proveedores.map(function (x) { return [nomProv[x.proveedor] || x.proveedor, x.n]; })) +
      '<h3>Datos</h3>' + lista([['Grupos activos', p.grupos.grupos], ['Alumnos activos', p.grupos.alumnos], ['Tamaño de la base', p.baseMB + ' MB de 8,192 MB (plan Pro)'], ['Cuentas desactivadas', c.inactivas]]) +
      '<p class="muted small">Calculado el ' + esc(new Date(p.generado).toLocaleString('es-MX')) + ' · "Uso" cuenta a quien registró algo (asistencia, trabajos, calificaciones…), no a quien solo abrió la app.</p></div>';
  }

  function licTexto(l) {
    if (!l) return 'solo lectura';
    var nom = { prueba: 'prueba', cortesia: 'cortesía', stripe: 'pagada', apple: 'pagada (Apple)', google: 'pagada (Google)' }[l.origen] || l.origen;
    return nom + (l.hasta ? ' hasta ' + fmtDate(iso(new Date(new Date(l.hasta).getTime() - 1))) : ' sin vencimiento');
  }
  function modalUsuario(u) {
    openModal('<div class="row"><h2 class="grow">Editar usuario</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div><form id="form-usuario" class="stack">' +
      '<div class="small"><span class="muted">Correo:</span> <b>' + esc(u.correo || '—') + '</b>' + (u.telefono ? '<br><span class="muted">Celular:</span> ' + esc(u.telefono) : '') + '<br><span class="muted">Registro:</span> ' + esc(String(u.creado || '').slice(0, 10)) + (u.aceptoAviso ? '' : ' · <span class="muted">no ha aceptado el aviso</span>') + '</div>' +
      '<label class="field"><span>Nombre completo</span><input type="text" name="nombre" value="' + esc(u.nombre || '') + '" required></label>' +
      '<label class="field"><span>Rol</span><select name="rol" required><option value="maestra"' + (u.rol === 'maestra' ? ' selected' : '') + '>Maestra</option><option value="maestro"' + (u.rol === 'maestro' ? ' selected' : '') + '>Maestro</option><option value="admin"' + (u.rol === 'admin' ? ' selected' : '') + '>Administrador</option></select></label>' +
      '<label class="field"><span>Contraseña de soporte (déjalo vacío para no cambiarla)</span><input type="text" name="password" autocomplete="off" minlength="8"></label>' +
      '<p class="muted small" style="margin:0">Lo normal es que la docente use “¿Olvidaste tu contraseña?”. Si le pones una, se cierran sus sesiones abiertas.</p>' +
      '<label class="row"><input type="checkbox" name="activo"' + (u.activo ? ' checked' : '') + '> Activo (puede entrar)</label>' +
      '<button class="btn primary block" type="submit">Guardar</button></form>' +
      (u.rol === 'admin' ? '' : '<div style="margin-top:18px;border-top:1px solid var(--line);padding-top:14px"><div class="small" style="margin-bottom:8px"><span class="muted">Licencia:</span> <b>' + esc(licTexto(u.licencia)) + '</b></div><button class="btn block" data-act="usuario-cortesia" data-id="' + u.id + '">Dar o quitar cortesía</button></div>') +
      (u.id !== S.user.id ? '<div style="margin-top:18px;border-top:1px solid var(--line);padding-top:14px"><button class="btn danger block" data-act="usuario-eliminar" data-id="' + u.id + '">Eliminar usuario</button></div>' : ''));
    document.getElementById('form-usuario').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { id: u.id, nombre: f.nombre.value, rol: f.rol.value, activo: f.activo.checked };
      if (f.password.value) p.password = f.password.value;
      busy(f.querySelector('button[type=submit]'), api('saveUser', p), 'Usuario guardado').then(function () {
        closeModal(); S.admin.users = null; render();
      });
    });
  }

  // ===================== Escuelas (catálogo oficial de la SEP) =====================
  function escuelaTexto(e) { return [e.cct, (e.turnos || []).join(', '), e.localidad && e.localidad !== e.municipio ? e.localidad : '', e.municipio, e.entidad].filter(Boolean).map(esc).join(' · '); }

  /** Buscador de escuelas. "volver(cct, nombre)" regresa al formulario del grupo con la escuela elegida. */
  function modalEscuelas(volver) {
    if (!S.esc) S.esc = { texto: '', entidad: '', municipio: '', resultados: null, entidades: null, municipios: {} };
    S.esc.volver = volver;
    var E = S.esc;
    if (!E.entidades) api('filtrosEscuelas', {}).then(function (l) { E.entidades = l; if (S.esc === E && E.abierto) pintarEscuelas(); }).catch(function () {});
    E.abierto = true; E.solicitar = false;
    pintarEscuelas();
  }

  function pintarEscuelas() {
    var E = S.esc;
    var munis = E.entidad ? E.municipios[E.entidad] : null;
    var res = E.resultados;
    var lista = res === null ? '<p class="muted small">Escribe el nombre de la escuela (o parte) o su CCT. Si hay muchas con el mismo nombre, elige tu estado y municipio.</p>'
      : res === 'cargando' ? '<div class="loading"><div class="spinner"></div></div>'
      : !res.length ? '<div class="banner info small">No encontramos escuelas con esos datos. Prueba con menos palabras, sin “Escuela” ni “Primaria”, o con la CCT.</div>'
      : '<div class="list">' + res.map(function (e) {
        return '<div class="item clickable" data-act="escuela-elegir" data-cct="' + esc(e.cct) + '"><div class="name"><b>' + esc(e.nombre) + '</b><small>' + escuelaTexto(e) + '</small></div><span>›</span></div>';
      }).join('') + '</div>' + (res.length >= 30 ? '<p class="muted small">Se muestran las primeras 30. Agrega el municipio o más palabras para afinar.</p>' : '');
    var cuerpo = E.solicitar
      ? '<form id="form-solicitud" class="stack"><p class="small">Cuéntanos de tu escuela y la daremos de alta. Mientras, puedes guardar el grupo sin escuela.</p>' +
        '<label class="field"><span>Nombre, municipio y turno</span><textarea name="texto" rows="3" maxlength="300" required placeholder="Esc. Prim. Jaime Torres Bodet, Guadalajara, matutino"></textarea></label>' +
        '<label class="field"><span>CCT (si la sabes)</span><input type="text" name="cct" maxlength="10" placeholder="14DPR1234X" style="text-transform:uppercase"></label>' +
        '<button class="btn primary block" type="submit">Enviar</button><button type="button" class="btn ghost block" data-act="escuela-solicitar" data-v="0">Volver a buscar</button></form>'
      : '<form id="form-buscar-escuela" class="stack">' +
        '<label class="field"><span>Nombre o CCT</span><input type="search" name="texto" value="' + esc(E.texto) + '" placeholder="Jaime Torres Bodet  ·  14DPR2421W" autocomplete="off"></label>' +
        '<div class="row nowrap"><label class="field grow"><span>Estado</span><select name="entidad" data-change="esc-entidad"><option value="">Todos</option>' + (E.entidades || []).map(function (x) { return '<option' + (x === E.entidad ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field grow"><span>Municipio</span><select name="municipio"' + (munis ? '' : ' disabled') + '><option value="">Todos</option>' + (munis || []).map(function (x) { return '<option' + (x === E.municipio ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label></div>' +
        '<button class="btn primary block" type="submit">Buscar</button></form><div style="margin-top:12px">' + lista + '</div>' +
        '<p class="small" style="margin-top:12px;text-align:center"><a href="#" data-act="escuela-solicitar" data-v="1">¿No aparece tu escuela?</a></p>';
    openModal('<div class="row"><button class="icon-btn" data-act="escuela-volver" title="Volver">‹</button><h2 class="grow">Buscar escuela</h2></div>' + cuerpo);
    var fb = document.getElementById('form-buscar-escuela');
    if (fb) {
      fb.addEventListener('submit', function (ev) {
        ev.preventDefault();
        E.texto = fb.texto.value.trim(); E.entidad = fb.entidad.value; E.municipio = fb.municipio.value;
        if (E.texto.replace(/\s/g, '').length < 2 && !E.municipio) return toast('Escribe parte del nombre o la CCT', true);
        E.resultados = 'cargando'; pintarEscuelas();
        api('buscarEscuelas', { texto: E.texto, entidad: E.entidad, municipio: E.municipio }).then(function (r) { E.resultados = r; })
          .catch(function (err) { E.resultados = null; toast(err.message, true); })
          .then(function () { if (E.abierto) pintarEscuelas(); });
      });
      if (E.resultados === null) setTimeout(function () { try { fb.texto.focus(); } catch (e) { /* nada */ } }, 50);
    }
    var fs = document.getElementById('form-solicitud');
    if (fs) fs.addEventListener('submit', function (ev) {
      ev.preventDefault();
      busy(fs.querySelector('button[type=submit]'), api('solicitarEscuela', { texto: fs.texto.value, cct: fs.cct.value }), 'Listo: te avisaremos cuando esté dada de alta')
        .then(function () { E.solicitar = false; E.abierto = false; E.volver(null); });
    });
  }

  /** Lo capturado en el formulario del grupo, para no perderlo al ir a buscar la escuela. */
  function borradorGrupo() {
    var f = document.getElementById('form-grupo'), g = Object.assign({}, S.grupoForm || {});
    if (f) { g.grado = f.grado.value; g.letra = f.letra.value; g.ciclo = f.ciclo.value; if (f.usuarioId) g.usuarioId = f.usuarioId.value; }
    return g;
  }

  /** Abre el buscador de escuelas desde el formulario del grupo, conservando lo ya capturado. */
  function buscarEscuelaGrupo() {
    var g = borradorGrupo();
    modalEscuelas(function (e) { if (e) { g.cct = e.cct; g.escuela = e.nombre; } modalGrupo(g); });
  }

  // ===================== Calendarios SEP (admin) =====================
  /** Junta días seguidos (de lunes a viernes) con el mismo motivo en rangos, para editarlos más fácil. */
  function rangosSinClase(dias) {
    var out = [];
    dias.forEach(function (d) {
      var u = out[out.length - 1], sig = u && addDays(u.hasta, 1);
      if (u) while ([0, 6].indexOf(new Date(sig + 'T12:00:00').getDay()) >= 0) sig = addDays(sig, 1);
      if (u && u.motivo === d.motivo && sig === d.fecha) u.hasta = d.fecha;
      else out.push({ desde: d.fecha, hasta: d.fecha, motivo: d.motivo });
    });
    return out;
  }

  function viewCalendarios() {
    if (S.calEdit) return viewCalendarioEditar();
    if (!S.admin.calendarios) {
      api('listCalendarios').then(function (l) { S.admin.calendarios = l; render(); }).catch(function (e) { toast(e.message, true); });
      return '<div class="loading"><div class="spinner"></div>Cargando…</div>';
    }
    var L = S.admin.calendarios;
    return '<div class="row"><h2 class="grow">Calendarios SEP</h2><button class="btn primary" data-act="cal-nuevo">+ Ciclo</button></div>' +
      '<p class="muted small">La SEP publica el calendario en el DOF a mediados de julio. Captúralo aquí y cada docente lo aplica a su grupo en Más → Periodos (“Usar calendario SEP”). Cambiarlo no modifica los grupos que ya lo aplicaron.</p>' +
      (!L.length ? '<div class="banner info">Todavía no hay calendarios.</div>' : L.map(function (c) {
        return '<div class="card"><div class="row"><div class="grow"><b>Ciclo ' + esc(c.ciclo) + '</b><div class="muted small">' + (c.periodos || []).map(function (p) { return esc(p.nombre) + ': ' + esc(fmtDate(p.inicio)) + ' – ' + esc(fmtDate(p.fin)); }).join('<br>') +
          '<br>' + (c.sinClase || []).length + ' días sin clase · ' + c.grupos + ' grupo(s) en este ciclo</div></div><button class="btn" data-act="cal-editar" data-v="' + esc(c.ciclo) + '">Editar</button></div></div>';
      }).join(''));
  }

  function calPeriodoRow(p) {
    return '<div class="card cal-periodo"><div class="row nowrap"><label class="field grow"><span>Nombre</span><input type="text" class="cp-nombre" maxlength="40" value="' + esc(p.nombre || '') + '"></label>' +
      '<button class="icon-btn" data-act="cal-quitar" title="Quitar">✕</button></div>' +
      '<div class="row nowrap" style="margin-top:6px"><label class="field grow"><span>Inicio</span><input type="date" class="cp-inicio" value="' + esc(p.inicio || '') + '"></label><label class="field grow"><span>Fin</span><input type="date" class="cp-fin" value="' + esc(p.fin || '') + '"></label></div></div>';
  }
  function calDiaRow(d) {
    return '<div class="card cal-dia"><div class="row nowrap"><label class="field grow"><span>Motivo</span><input type="text" class="cd-motivo" maxlength="120" value="' + esc(d.motivo || '') + '" placeholder="Consejo Técnico Escolar"></label>' +
      '<button class="icon-btn" data-act="cal-quitar" title="Quitar">✕</button></div>' +
      '<div class="row nowrap" style="margin-top:6px"><label class="field grow"><span>Desde</span><input type="date" class="cd-desde" value="' + esc(d.desde || '') + '"></label>' +
      '<label class="field grow"><span>Hasta (opcional)</span><input type="date" class="cd-hasta" value="' + esc(d.hasta && d.hasta !== d.desde ? d.hasta : '') + '"></label></div></div>';
  }

  function viewCalendarioEditar() {
    var C = S.calEdit;
    return '<h2>' + (C.nuevo ? 'Nuevo calendario' : 'Calendario ' + esc(C.ciclo)) + '</h2>' +
      '<div class="card"><label class="field"><span>Ciclo escolar</span><input type="text" id="cal-ciclo" placeholder="2027-2028" value="' + esc(C.ciclo) + '"' + (C.nuevo ? '' : ' disabled') + '></label></div>' +
      '<h2>Periodos</h2><div id="cal-periodos">' + C.periodos.map(calPeriodoRow).join('') + '</div><button class="btn" data-act="cal-periodo-agregar">+ Periodo</button>' +
      '<h2 class="con-ayuda">Días sin clase' + ayuda('CTE, días festivos, vacaciones y suspensiones. Para vacaciones pon el rango completo: solo se cuentan los días de lunes a viernes.', 'Días sin clase') + '</h2>' +
      '<div id="cal-dias">' + C.dias.map(calDiaRow).join('') + '</div><button class="btn" data-act="cal-dia-agregar">+ Día o rango</button>' +
      '<div class="sticky-actions"><div class="inner"><button class="btn ghost" data-act="cal-cancelar">Cancelar</button><button class="btn primary" data-act="cal-guardar">Guardar calendario</button></div></div>';
  }

  function viewSolicitudes() {
    if (!S.admin.solicitudes) {
      api('listSolicitudesEscuela').then(function (l) { S.admin.solicitudes = l; render(); }).catch(function (e) { toast(e.message, true); });
      return '<div class="loading"><div class="spinner"></div>Cargando…</div>';
    }
    var L = S.admin.solicitudes;
    return '<h2>Escuelas que no aparecen</h2>' + (!L.length ? '<div class="banner info">No hay solicitudes pendientes.</div>' :
      L.map(function (x) {
        return '<div class="card stack"><div>' + esc(x.texto) + (x.cct ? '<div class="small">CCT: <b>' + esc(x.cct) + '</b></div>' : '') + '</div>' +
          '<div class="muted small">' + esc(x.nombre || 'Cuenta borrada') + (x.correo ? ' · ' + esc(x.correo) : '') + (x.telefono ? ' · ' + esc(x.telefono) : '') + ' · ' + esc(String(x.creado_en || '').slice(0, 10)) + '</div>' +
          '<button class="btn" data-act="solicitud-atender" data-id="' + x.id + '">Marcar como atendida</button></div>';
      }).join('')) +
      '<p class="muted small">Si la escuela existe pero no venía en el catálogo, se agrega al cargar el catálogo nuevo (supabase/catalogo). Después avísale a la docente para que la elija en Mi grupo.</p>';
  }

  function gradoOptions(sel) {
    return [1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (String(n) === String(sel) ? ' selected' : '') + '>' + n + '°</option>'; }).join('');
  }

  function cicloActual() { var d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? y + '-' + (y + 1) : (y - 1) + '-' + y; }

  function modalGrupo(g) {
    var esAdmin = S.user.rol === 'admin';
    g = g || { activo: true, ciclo: cicloActual(), grado: '', letra: '' };
    var ready = [];
    if (esAdmin && !S.admin.users) ready.push(api('listUsers').then(function (u) { S.admin.users = u; }));
    openModal('<div class="loading"><div class="spinner"></div></div>');
    S.grupoForm = g;
    Promise.all(ready).then(function () {
      var users = S.admin.users || [];
      openModal('<div class="row"><h2 class="grow">' + (g.id ? 'Editar grupo' : 'Nuevo grupo') + '</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div><form id="form-grupo" class="stack" data-id="' + (g.id || '') + '">' +
        '<div class="row nowrap"><label class="field grow"><span>Grado</span><select name="grado" required><option value="">—</option>' + gradoOptions(g.grado) + '</select></label>' +
        '<label class="field grow"><span>Grupo</span><input type="text" name="letra" value="' + esc(g.letra || '') + '" maxlength="3" placeholder="D" required style="text-transform:uppercase"></label></div>' +
        '<label class="field"><span>Ciclo escolar</span><input type="text" name="ciclo" value="' + esc(g.ciclo || '') + '" placeholder="2026-2027"></label>' +
        '<div class="field"><span>Escuela</span><div class="row nowrap"><div class="grow small">' + (g.cct ? '<b>' + esc(g.escuela || '') + '</b><div class="muted">CCT ' + esc(g.cct) + '</div>' : '<span class="muted">Sin escuela</span>') + '</div>' +
          '<button type="button" class="btn" data-act="escuela-buscar">' + (g.cct ? 'Cambiar' : 'Buscar') + '</button>' + (g.cct ? '<button type="button" class="icon-btn" data-act="escuela-quitar" title="Quitar escuela">✕</button>' : '') + '</div></div>' +
        (esAdmin ? '<label class="field"><span>Docente asignado</span><select name="usuarioId"><option value="">— Sin asignar —</option>' + users.map(function (u) {
          return '<option value="' + u.id + '"' + (u.id === g.usuarioId ? ' selected' : '') + '>' + esc(u.nombre) + ' (' + esc(u.correo || u.usuario) + ')</option>';
        }).join('') + '</select></label>' : '') +
        '<button class="btn primary block" type="submit">Guardar</button>' + (g.id ? '<div style="border-top:1px solid var(--line);padding-top:12px">' + botonArchivar(g) + '</div>' : '') + '</form>' +
        (esAdmin && g.id ? '<div style="margin-top:18px;border-top:1px solid var(--line);padding-top:14px"><button class="btn danger block" data-act="grupo-eliminar" data-id="' + g.id + '">Eliminar grupo</button></div>' : ''));
      var enviando = false;
      document.getElementById('form-grupo').addEventListener('submit', function (e) {
        e.preventDefault();
        if (enviando) return;
        var f = e.target;
        var p = { id: g.id, grado: f.grado.value, letra: f.letra.value, ciclo: f.ciclo.value.trim(), cct: g.cct || '', activo: g.activo !== false };
        if (esAdmin) p.usuarioId = f.usuarioId.value;
        var guardar = function () {
          return busy(f.querySelector('button[type=submit]'), api('saveGroup', p), 'Grupo guardado').then(function (r) {
            closeModal();
            var esNuevo = !g.id;
            if (esNuevo && (!esAdmin || p.usuarioId === S.user.id || !p.usuarioId)) { S.grupoId = r.id; S.view = 'asistencia'; S.mas = null; S.data = null; S.periodoId = null; saveSession(); }
            return loadGroups().then(function () { render(); return esNuevo && S.grupoId === r.id ? loadGroupData() : refresh(); });
          });
        };
        enviando = true;
        // Grupo nuevo sin escuela: avisamos antes de guardar. Cerrar el aviso deja la captura como está.
        var paso = (!g.id && !p.cct) ? Dlg.elegir({
          titulo: 'Este grupo no tiene escuela',
          texto: 'Puedes buscar tu escuela ahora o agregarla después en Más → Mi grupo.',
          opciones: [
            { texto: 'Buscar escuela', v: 'buscar' },
            { texto: 'Continuar sin escuela', v: 'seguir' }
          ]
        }) : Promise.resolve('seguir');
        paso.then(function (r) {
          if (r === 'buscar') { enviando = false; return buscarEscuelaGrupo(); }
          if (r !== 'seguir') { enviando = false; return; }
          return guardar().then(function () { enviando = false; }, function () { enviando = false; });
        });
      });
    }).catch(function (e) { closeModal(); toast(e.message, true); });
  }

  function viewMiGrupo() {
    var G = S.data.grupo, E = S.data.escuela;
    return '<h2>Mi grupo</h2><div class="card"><div class="row"><div class="grow"><b style="font-size:1.2rem">' + esc(G.nombre) + '</b><div class="muted small">Ciclo ' + esc(G.ciclo || 'sin definir') + '</div></div>' +
      '<button class="btn" data-act="mi-grupo-editar">Editar</button></div>' + (esSup() ? '' : '<div style="margin-top:12px">' + botonArchivar(G) + '</div>') + '</div>' +
      '<h2>Escuela</h2><div class="card">' + (E ?
        '<b>' + esc(E.nombre) + '</b><div class="muted small">' + [E.cct, E.turno, E.municipio].filter(Boolean).map(esc).join(' · ') + '</div>' +
        '<div class="muted small">Datos del catálogo oficial de la SEP.</div><div class="row" style="margin-top:10px"><button class="btn ghost" data-act="mi-grupo-editar">Cambiar de escuela</button></div>'
        : '<p class="muted">Este grupo no tiene escuela asignada.</p><button class="btn primary" data-act="mi-grupo-editar">Asignar escuela</button>') + '</div>' +
      '<p class="muted small">Los alumnos se editan en Más → Alumnos y las materias en Más → Materias.</p>';
  }

  /** Partes de especialista en edición de un campo (se leen de lo guardado la primera vez). */
  function partesEdit(campo) {
    if (!S.espMat) S.espMat = {};
    if (!S.espMat[campo]) S.espMat[campo] = partesDe(campo).map(function (x) { return { clave: x.clave, nombre: x.nombre, peso: String(x.peso) }; });
    return S.espMat[campo];
  }
  function bloqueEspecialistas(m) {
    var titular = !esSup();
    if (!m.clave) return '<div class="muted small" style="margin-top:8px">Guarda la materia para poder agregar especialistas.</div>';
    var L = partesEdit(m.clave), suma = L.reduce(function (s, x) { return s + (Number(x.peso) || 0); }, 0);
    return '<div class="esp-bloque" style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px"><div class="row nowrap"><b class="grow">Especialistas</b>' +
      ayuda('Si otra persona da una parte de la materia, agrégala con su porcentaje. La materia vale lo que quede del porcentaje más cada parte por el suyo. Vale para todo el ciclo; la nota se captura cada trimestre en Calificaciones.', 'Especialistas') + '</div>' +
      (L.length ? '' : '<p class="muted small" style="margin:4px 0">Sin especialistas. Ejemplo: «Inglés 30%».</p>') +
      L.map(function (x, i) {
        return '<div class="row nowrap esp-parte" style="margin-top:6px"><input type="text" maxlength="40" class="grow" data-input="esp-nombre" data-campo="' + esc(m.clave) + '" data-i="' + i + '" placeholder="Nombre (ej. Inglés)" aria-label="Nombre del especialista" value="' + esc(x.nombre) + '"' + (titular ? '' : ' disabled') + '>' +
          '<input type="number" inputmode="numeric" min="1" max="100" class="esp-peso" data-input="esp-peso" data-campo="' + esc(m.clave) + '" data-i="' + i + '" aria-label="Porcentaje de ' + esc(x.nombre || 'la parte') + '" value="' + esc(x.peso) + '"' + (titular ? '' : ' disabled') + '><span>%</span>' +
          (titular ? '<button class="btn icon" data-act="esp-quitar" data-campo="' + esc(m.clave) + '" data-i="' + i + '" aria-label="Quitar especialista">✕</button>' : '') + '</div>';
      }).join('') +
      (L.length ? '<div class="muted small" id="esp-suma-' + esc(m.clave) + '" style="margin-top:6px">Las partes suman ' + suma + '%; la materia conserva ' + Math.max(0, 100 - suma) + '%.</div>' : '') +
      (titular ? '<div class="row" style="margin-top:8px">' + (L.length < 6 ? '<button class="btn" data-act="esp-agregar" data-campo="' + esc(m.clave) + '">+ Agregar especialista</button>' : '') + (L.length || partesDe(m.clave).length ? '<button class="btn primary" data-act="esp-guardar-partes" data-campo="' + esc(m.clave) + '">Guardar especialistas</button>' : '') + '</div>' : '<p class="muted small" style="margin:6px 0 0">Solo la titular cambia los especialistas.</p>') + '</div>';
  }
  function viewMaterias() {
    if (!S.matEdit) S.matEdit = S.data.materias.map(function (m) { return { clave: m.clave, nombre: m.nombre, corto: m.corto, activo: m.activo }; });
    var L = S.matEdit;
    return '<h2 class="con-ayuda">Materias' + ayuda('Cada materia tiene sus propios trabajos y exámenes. Ocultarla no borra lo que ya capturaste. El “nombre corto” se usa en botones y tablas.', 'Materias') + '</h2>' +
      L.map(function (m, i) {
        return '<div class="card" style="' + (m.activo ? '' : 'opacity:.6') + '"><label class="field"><span>Nombre</span><input type="text" data-input="mat-nombre" data-i="' + i + '" value="' + esc(m.nombre) + '" placeholder="Ej: Inglés"></label>' +
          '<div class="row nowrap" style="margin-top:8px"><label class="field grow"><span>Nombre corto</span><input type="text" maxlength="20" data-input="mat-corto" data-i="' + i + '" value="' + esc(m.corto) + '"></label>' +
          '<button class="icon-btn" data-act="mat-mover" data-i="' + i + '" data-d="-1" title="Subir">↑</button><button class="icon-btn" data-act="mat-mover" data-i="' + i + '" data-d="1" title="Bajar">↓</button></div>' +
          '<div class="row" style="margin-top:8px"><label class="row small grow"><input type="checkbox" data-act="mat-activo" data-i="' + i + '"' + (m.activo ? ' checked' : '') + '> Visible</label>' +
          (m.clave ? '<button class="btn ghost small" style="color:var(--bad)" data-act="mat-eliminar" data-clave="' + esc(m.clave) + '">Eliminar</button>' : '<button class="btn ghost small" style="color:var(--bad)" data-act="mat-quitar-nueva" data-i="' + i + '">Quitar</button>') + '</div>' + bloqueEspecialistas(m) + '</div>';
      }).join('') +
      '<div class="row" style="margin-top:6px"><button class="btn" data-act="mat-agregar">+ Agregar materia</button></div>' +
      '<p class="muted small" style="margin-top:10px"><b>Ocultar</b> (quitar “Visible”) conserva lo capturado y puedes volver a mostrarla. <b>Eliminar</b> borra la materia y todos sus trabajos y exámenes para siempre.</p>' +
      '<div class="sticky-actions"><div class="inner"><button class="btn primary" data-act="mat-guardar">Guardar materias</button></div></div>';
  }

  /** Baja de varios alumnos: vista previa con fecha y motivo; una sola llamada (todo o nada en el servidor). */
  function modalBajaMasiva() {
    var ids = Object.keys(S.baja.ids), al = S.data.alumnos.filter(function (a) { return S.baja.ids[a.id] && a.activo; })
      .sort(function (a, b) { return a.num - b.num; });
    if (!al.length) return;
    openModal('<div class="row"><h2 class="grow">Dar de baja a ' + plural(al.length, 'alumno', 'alumnos') + '</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div><div id="form-baja" class="stack">' +
      '<div class="list" style="max-height:34vh;overflow:auto">' + al.map(function (a) { return '<div class="item"><span class="num">' + a.num + '</span><div class="name">' + esc(nombreVis(a)) + '</div></div>'; }).join('') + '</div>' +
      '<label class="field"><span>Fecha de baja</span><input type="date" id="baja-fecha" value="' + esc(today()) + '"></label>' +
      '<label class="field"><span>Motivo (opcional)</span><input type="text" id="baja-nota" maxlength="200"></label>' +
      '<p class="muted small">Salen de la lista y de las calificaciones, pero su historial se conserva. Puedes reactivar a cada uno en Más → Alumnos.</p>' +
      '<button class="btn primary block" data-act="baja-guardar">Dar de baja a ' + plural(al.length, 'alumno', 'alumnos') + '</button></div>');
  }

  function guardarBajaMasiva(btn) {
    var fecha = document.getElementById('baja-fecha').value, nota = document.getElementById('baja-nota').value;
    if (!fecha) return toast('Elige la fecha de la baja', true);
    var ids = Object.keys(S.baja ? S.baja.ids : {}).filter(function (id) { return S.data.alumnos.some(function (a) { return a.id === id && a.activo; }); });
    if (!ids.length) return;
    var lista = ids.map(function (id) { return { id: id, estado: 'baja', fechaBaja: fecha, nota: nota }; });
    return busy(btn, api('saveStudents', { grupoId: S.grupoId, alumnos: lista }), plural(lista.length, 'alumno dado de baja', 'alumnos dados de baja'))
      .then(function () { S.baja = null; closeModal(); S.asis = null; return refresh(); }, function () {});
  }

  function modalAlumno(a) {
    var estadoSel = a.estado || (a.activo ? 'activo' : 'baja');
    openModal('<div class="row"><h2 class="grow">Editar alumno</h2><button class="icon-btn" data-act="cerrar-modal">✕</button></div><form id="form-alumno" class="stack">' +
      '<label class="field"><span>Nombre completo' + (FORMATOS[S.data.grupo.formatoNombre] ? ' (' + FORMATOS[S.data.grupo.formatoNombre].corto + ')' : '') + '</span><input type="text" name="nombre" value="' + esc(a.nombre) + '" required autocapitalize="characters" spellcheck="false"></label>' +
      '<label class="field"><span>Situación</span><select name="estado" id="alumno-estado">' + Object.keys(ESTADO_ALUMNO).map(function (k) {
        return '<option value="' + k + '"' + (k === estadoSel ? ' selected' : '') + '>' + ESTADO_ALUMNO[k] + '</option>';
      }).join('') + '</select></label>' +
      '<div id="alumno-baja" class="stack"' + (estadoSel === 'activo' ? ' hidden' : '') + '>' +
      '<label class="field"><span>Fecha</span><input type="date" name="fechaBaja" value="' + esc(a.fechaBaja || today()) + '"></label>' +
      '<label class="field"><span id="alumno-nota-label">' + (estadoSel === 'transferencia' ? 'Escuela o grupo de destino' : 'Motivo (opcional)') + '</span><input type="text" name="nota" maxlength="200" value="' + esc(a.nota || '') + '"></label>' +
      '<p class="muted small">El alumno sale de la lista y de las calificaciones, pero su historial se conserva. Puedes reactivarlo cuando quieras.</p></div>' +
      '<button class="btn primary block" type="submit">Guardar</button></form>' +
      '<button class="btn block" style="margin-top:10px" data-act="resumen-abrir" data-id="' + a.id + '">📄 Ver resumen del alumno</button>');
    var sel = document.getElementById('alumno-estado');
    sel.addEventListener('change', function () {
      document.getElementById('alumno-baja').hidden = sel.value === 'activo';
      document.getElementById('alumno-nota-label').textContent = sel.value === 'transferencia' ? 'Escuela o grupo de destino' : 'Motivo (opcional)';
    });
    document.getElementById('form-alumno').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var nombre = limpiarNombre(f.nombre.value);
      if (!nombre) return toast('Escribe el nombre con letras', true);
      var al = { id: a.id, nombre: nombre, estado: f.estado.value };
      if (al.estado !== 'activo') { al.fechaBaja = f.fechaBaja.value; al.nota = f.nota.value; }
      var msg = al.estado === 'activo' ? 'Alumno guardado' : (al.estado === 'baja' ? 'Alumno dado de baja' : 'Transferencia registrada');
      busy(f.querySelector('button[type=submit]'), api('saveStudents', { grupoId: S.grupoId, alumnos: [al] }), msg)
        .then(function () { closeModal(); S.asis = null; return refresh(); });
    });
  }

  // ===================== Exportar a Excel =====================
  // ExcelJS (vendor/exceljs.min.js, se carga solo al exportar): permite colores, bordes, anchos y formato de números.
  function loadExcelJS() {
    if (window.ExcelJS) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'vendor/exceljs.min.js';
      s.onload = res; s.onerror = function () { rej(new Error('No se pudo cargar el exportador; revisa tu conexión')); };
      document.head.appendChild(s);
    });
  }

  // Colores de la marca (sin "#", en ARGB como los pide Excel)
  var XL = {
    marca: 'FF123B50', marcaClara: 'FFE1ECF1', marcaMuyClara: 'FFF0F5F7', ambar: 'FFE99A43', ambarClaro: 'FFFCEBD7',
    tinta: 'FF1B2A33', gris: 'FF5B6770', linea: 'FFD9D2C3', blanco: 'FFFFFFFF',
    bajo: 'FFFBE9E7', bajoTinta: 'FFB3261E', medio: 'FFFDF1D6', medioTinta: 'FF8A5A00', alto: 'FFE4F2EA', altoTinta: 'FF1F7A55'
  };
  var xlRelleno = function (c) { return { type: 'pattern', pattern: 'solid', fgColor: { argb: c } }; };
  var xlBorde = { top: { style: 'thin', color: { argb: XL.linea } }, left: { style: 'thin', color: { argb: XL.linea } }, bottom: { style: 'thin', color: { argb: XL.linea } }, right: { style: 'thin', color: { argb: XL.linea } } };
  // Banda de calificación, igual que la distribución de la app: ≤6.49 → 6, 6.5–8.99 → 7-8, ≥9 → 9-10
  function xlBanda(v) {
    if (typeof v !== 'number' || isNaN(v)) return null;
    var r = Math.round(v * 10 + 1e-9) / 10;
    return r < 6.5 ? ['bajo', 'bajoTinta'] : r < 9 ? ['medio', 'medioTinta'] : ['alto', 'altoTinta'];
  }

  /**
   * Hoja con formato: título, subtítulo, encabezados y filas.
   * cols: [{ t: 'Encabezado', w: ancho, tipo: 'num'|'cal'|'texto'|'entero', fuerte: bool }]
   */
  function xlHoja(wb, nombre, o) {
    var ws = wb.addWorksheet(nombre, {
      properties: { tabColor: { argb: o.tab || XL.marca }, defaultRowHeight: 18 },
      pageSetup: { orientation: 'landscape', paperSize: 1, fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } },
      headerFooter: { oddFooter: '&L&8Sísifo · sisifo.mx&R&8Página &P de &N' },
      views: [{ state: 'frozen', xSplit: o.fijarCols || 2, ySplit: 4, showGridLines: false }]
    });
    var n = o.cols.length;
    ws.columns = o.cols.map(function (c) { return { width: c.w || 12 }; });
    // Título
    ws.mergeCells(1, 1, 1, n);
    var t = ws.getCell(1, 1);
    t.value = o.titulo;
    t.font = { name: 'Calibri', size: 14, bold: true, color: { argb: XL.blanco } };
    t.fill = xlRelleno(XL.marca);
    t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 28;
    // Subtítulo
    ws.mergeCells(2, 1, 2, n);
    var st = ws.getCell(2, 1);
    st.value = o.subtitulo || '';
    st.font = { name: 'Calibri', size: 10, italic: true, color: { argb: XL.gris } };
    st.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(2).height = 18;
    ws.getRow(3).height = 6;
    // Encabezados
    var h = ws.getRow(4);
    o.cols.forEach(function (c, i) {
      var cel = h.getCell(i + 1);
      cel.value = c.t;
      cel.font = { name: 'Calibri', size: 10, bold: true, color: { argb: c.fuerte ? XL.tinta : XL.marca } };
      cel.fill = xlRelleno(c.fuerte ? XL.ambarClaro : XL.marcaClara);
      cel.alignment = { vertical: 'middle', horizontal: i < (o.fijarCols || 2) && c.tipo === 'texto' ? 'left' : 'center', wrapText: true };
      cel.border = xlBorde;
    });
    h.height = o.altoEncabezado || 42;
    ws.pageSetup.printTitlesRow = '4:4';
    // Filas
    o.filas.forEach(function (fila, k) {
      var r = ws.getRow(5 + k);
      var cebra = k % 2 === 1;
      fila.forEach(function (v, i) {
        var c = o.cols[i] || {}, cel = r.getCell(i + 1);
        cel.value = v === '' || v == null ? null : v;
        cel.border = xlBorde;
        cel.font = { name: 'Calibri', size: 11, bold: !!c.fuerte, color: { argb: XL.tinta } };
        cel.alignment = { vertical: 'middle', horizontal: c.tipo === 'texto' ? 'left' : 'center' };
        if (cebra) cel.fill = xlRelleno(XL.marcaMuyClara);
        if (c.fuerte) cel.fill = xlRelleno(XL.ambarClaro);
        if (typeof v === 'number' && (c.tipo === 'num' || c.tipo === 'cal')) cel.numFmt = c.ent ? '0' : '0.0';
        if (c.tipo === 'cal') {
          var b = xlBanda(v);
          if (b) { cel.fill = xlRelleno(XL[b[0]]); cel.font = { name: 'Calibri', size: 11, bold: true, color: { argb: XL[b[1]] } }; }
        }
        if (v === 'Faltó') cel.font = { name: 'Calibri', size: 10, italic: true, color: { argb: XL.bajoTinta } };
      });
      r.height = 18;
    });
    return ws;
  }

  function exportar() {
    var p = periodo();
    var R = Calc.calcular(S.data, p.id);
    var g = S.data.grupo;
    var toastCargando = setTimeout(function () { toast('Preparando el Excel…'); }, 400);
    loadExcelJS().then(function () {
      clearTimeout(toastCargando);
      var wb = new ExcelJS.Workbook();
      wb.creator = 'Sísifo'; wb.created = new Date();
      var usadas = {};
      var nombreHoja = function (n) {
        var base = String(n).toUpperCase().replace(/[\\\/\?\*\[\]:]/g, ' ').trim().slice(0, 28) || 'HOJA', k = base, i = 2;
        while (usadas[k]) k = base + ' ' + i++;
        usadas[k] = true; return k;
      };
      var r2 = function (n) { return n == null ? '' : Math.round(n * 100) / 100; };
      var hoy = new Date();
      var fechaHoy = hoy.getDate() + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][hoy.getMonth()] + ' de ' + hoy.getFullYear();
      var escuela = S.data.escuela ? S.data.escuela.nombre + (S.data.escuela.cct ? ' · CCT ' + S.data.escuela.cct : '') : '';
      var subtitulo = [escuela, 'Grupo ' + g.nombre + (g.ciclo ? ' · Ciclo ' + g.ciclo : ''), 'Descargado el ' + fechaHoy].filter(Boolean).join('   ·   ');
      var colsAlumno = [{ t: '#', w: 5, tipo: 'entero' }, { t: 'ALUMNO', w: 34, tipo: 'texto' }];

      // Resumen
      // Con boleta cerrada: la entera es la oficial (columna principal) y el decimal queda de referencia; sin cerrar, «pendiente».
      var hb = R.hayBoleta;
      var colsRes = colsAlumno.concat([].concat.apply([], CAMPOS().map(function (c) { return hb ? [{ t: c.largo + '\nBOLETA', w: 14, tipo: 'cal', ent: true }, { t: c.largo + '\nCALCULADA', w: 12, tipo: 'num' }] : [{ t: c.largo, w: 15, tipo: 'cal' }]; })))
        .concat(hb ? [{ t: 'PROMEDIO\nBOLETA', w: 12, tipo: 'cal', fuerte: true }, { t: 'PROMEDIO\nCALCULADO', w: 12, tipo: 'num' }] : [{ t: 'PROMEDIO', w: 12, tipo: 'cal', fuerte: true }]);
      var filasRes = R.alumnos.map(function (f) {
        var fila = [f.alumno.num, f.alumno.nombre];
        CAMPOS().forEach(function (c) { var x = f.campos[c.id]; if (hb) fila.push(x.oficial != null ? x.oficial : x.cal != null ? 'pendiente' : '', r2(x.cal)); else fila.push(r2(x.cal)); });
        if (hb) fila.push(f.promedioOficial != null ? r2(f.promedioOficial) : f.promedio != null ? 'pendiente' : '', r2(f.promedio)); else fila.push(r2(f.promedio));
        return fila;
      });
      var ws = xlHoja(wb, nombreHoja('RESUMEN ' + p.nombre), { titulo: 'Calificaciones · ' + p.nombre, subtitulo: subtitulo, cols: colsRes, filas: filasRes, tab: XL.ambar, altoEncabezado: 48 });
      // Distribución debajo
      var fila0 = 5 + filasRes.length + 1;
      var titD = ws.getRow(fila0);
      ['DISTRIBUCIÓN', '', 'CAL 6', 'CAL 7-8', 'CAL 9-10', 'PROMEDIO'].forEach(function (v, i) {
        var cel = titD.getCell(i + 1); cel.value = v || null;
        cel.font = { name: 'Calibri', size: 10, bold: true, color: { argb: XL.marca } };
        cel.fill = xlRelleno(XL.marcaClara); cel.border = xlBorde;
        cel.alignment = { vertical: 'middle', horizontal: i < 2 ? 'left' : 'center' };
      });
      ws.mergeCells(fila0, 1, fila0, 2);
      titD.getCell(3).fill = xlRelleno(XL.bajo); titD.getCell(3).font = { name: 'Calibri', size: 10, bold: true, color: { argb: XL.bajoTinta } };
      titD.getCell(4).fill = xlRelleno(XL.medio); titD.getCell(4).font = { name: 'Calibri', size: 10, bold: true, color: { argb: XL.medioTinta } };
      titD.getCell(5).fill = xlRelleno(XL.alto); titD.getCell(5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: XL.altoTinta } };
      titD.height = 20;
      CAMPOS().forEach(function (c, k) {
        var d = R.resumen[c.id], fr = fila0 + 1 + k, r = ws.getRow(fr);
        [c.largo, null, d.bajo, d.medio, d.alto, d.promedio == null ? null : r2(d.promedio)].forEach(function (v, i) {
          var cel = r.getCell(i + 1); cel.value = v; cel.border = xlBorde;
          cel.font = { name: 'Calibri', size: 11, bold: i === 5, color: { argb: XL.tinta } };
          cel.alignment = { vertical: 'middle', horizontal: i < 2 ? 'left' : 'center' };
          if (i === 5 && typeof v === 'number') cel.numFmt = '0.0';
        });
        ws.mergeCells(fr, 1, fr, 2);
        r.height = 18;
      });

      // Una hoja por campo formativo
      var ixX = Calc.indexar(S.data);
      CAMPOS().forEach(function (c) {
        var pc = R.porCampo[c.id];
        var actsNum = S.data.actividades.filter(function (a) { return a.modalidad === 'numero' && a.campo === c.id && a.fecha >= p.inicio && a.fecha <= p.fin; }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
        var cols = colsAlumno.concat([
          { t: 'REACTIVOS', w: 10, tipo: 'entero' }, { t: 'ACIERTOS', w: 10, tipo: 'entero' }, { t: 'CALIF. EXAMEN', w: 11, tipo: 'cal' }, { t: 'EXAMEN\n' + pctEf(g.pesos.examen, c.id), w: 11, tipo: 'num' },
          { t: 'TRABAJOS\n(de ' + pc.posibles + ')', w: 11, tipo: 'entero' }, { t: 'TRABAJOS\n' + pctEf(g.pesos.trabajos, c.id), w: 11, tipo: 'num' }
        ], R.separaTareas ? [{ t: 'TAREAS\n(de ' + pc.posiblesTareas + ')', w: 11, tipo: 'entero' }, { t: 'TAREAS\n' + pctEf(g.pesos.tareas, c.id), w: 11, tipo: 'num' }] : [], [
          { t: 'ASISTENCIAS\n(de ' + R.posiblesAsis + ')', w: 12, tipo: 'entero' }, { t: 'ASISTENCIA\n' + pctEf(g.pesos.asistencia, c.id), w: 11, tipo: 'num' },
          { t: 'DISCIPLINA\n(de ' + g.disciplinaMax + ')', w: 11, tipo: 'entero' }, { t: 'DISCIPLINA\n' + pctEf(g.pesos.disciplina, c.id), w: 11, tipo: 'num' }
        ]).concat([].concat.apply([], conceptosDe(c.id).map(function (k) {
          return [{ t: k.nombre.toUpperCase() + '\n(de ' + k.max + ')', w: 12, tipo: 'num' }, { t: k.nombre.toUpperCase() + '\n' + pctEf(k.peso, c.id), w: 12, tipo: 'num' }];
        }))).concat(actsNum.map(function (a) { return { t: a.titulo.toUpperCase() + '\n' + fmtDate(a.fecha) + ' (1-10)', w: 14, tipo: 'entero' }; })).concat([{ t: hb ? 'CALIFICACIÓN\nCALCULADA' : 'CALIFICACIÓN', w: 13, tipo: 'cal', fuerte: true }]).concat(hb ? [{ t: 'BOLETA', w: 11, tipo: 'cal', fuerte: true, ent: true }] : []).concat(R.hayObs ? [{ t: 'OBSERVACIONES', w: 40, tipo: 'texto' }] : []);
        var filas = R.alumnos.map(function (f) {
          var x = f.campos[c.id];
          return [f.alumno.num, f.alumno.nombre, x.examen.reactivos == null ? '' : x.examen.reactivos, x.examen.aciertos == null ? '' : x.examen.aciertos,
            x.examen.cal == null ? 'Faltó' : r2(x.examen.cal), r2(x.examen.pts), r2(x.trabajos.hechos), r2(x.trabajos.pts)].concat(R.separaTareas ? [r2(x.tareas.hechos), r2(x.tareas.pts)] : [], [f.asis.asistio, r2(x.asistencia.pts),
            f.disc.efectivos, r2(x.disciplina.pts)]).concat([].concat.apply([], conceptosDe(c.id).map(function (k) { var e = x.extras[k.clave]; return [e.valor == null ? '' : e.valor, r2(e.pts)]; }))).concat(actsNum.map(function (a) { var v = (ixX.entregas[a.id] || {})[f.alumno.id]; return v == null ? '' : Math.round(Number(v) * 10); })).concat([r2(x.cal)])
            .concat(hb ? [x.oficial != null ? x.oficial : x.cal != null ? 'pendiente' : ''] : []).concat(R.hayObs ? [x.obs || ''] : []);
        });
        xlHoja(wb, nombreHoja(c.nombre), { titulo: c.largo + ' · ' + p.nombre, subtitulo: subtitulo, cols: cols, filas: filas });
      });

      // Diagnóstico
      var diag = Calc.resultadosExamen(S.data, 'diagnostico');
      var ix = Calc.indexar(S.data);
      var colsD = colsAlumno.concat([].concat.apply([], CAMPOS().map(function (c) {
        return [{ t: c.nombre + '\nREACTIVOS', w: 11, tipo: 'entero' }, { t: c.nombre + '\nACIERTOS', w: 11, tipo: 'entero' }, { t: c.nombre + '\nCALIFICACIÓN', w: 13, tipo: 'cal' }];
      })));
      var filasD = alumnosActivos().map(function (a) {
        var row = [a.num, a.nombre];
        CAMPOS().forEach(function (c) {
          var ex = diag[c.id].examen, ac = ex ? (ix.resultados[ex.id] || {})[a.id] : null;
          row.push(ex ? ex.reactivos : '', ac == null ? '' : ac, ex && ac != null ? r2(ac / ex.reactivos * 10) : 'Faltó');
        });
        return row;
      });
      xlHoja(wb, nombreHoja('DIAGNÓSTICO'), { titulo: 'Examen diagnóstico', subtitulo: subtitulo, cols: colsD, filas: filasD, tab: XL.gris, altoEncabezado: 48 });

      var nombreXlsx = 'Registro_' + g.nombre.replace(/[^\w]+/g, '_') + '_' + p.nombre.replace(/[^\w]+/g, '_') + '.xlsx';
      return wb.xlsx.writeBuffer().then(function (buf) {
        var blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        if (NATIVO) return blobABase64(blob).then(function (b64) { return compartirArchivoNativo(b64, nombreXlsx, 'Registro ' + g.nombre); });
        var url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = nombreXlsx; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
      });
    }).catch(function (e) { clearTimeout(toastCargando); toast(e.message || 'No se pudo generar el Excel', true); });
  }

  // ===================== Eventos =====================
  var actions = {
    nav: function (el) { if (!confirmLeave()) return; if (S.guia) S.guia.activa = false; S.view = el.dataset.v; S.mas = null; S.trab.editing = null; S.asis = null; S.ex.key = null; render(); window.scrollTo(0, 0); },
    'cambiar-grupo': function () { if (!confirmLeave()) return; S.view = 'grupos'; S.mas = null; render(); },
    'ir-periodo-actual': function () {
      var p = periodoDeFecha(today()); if (!p) return;
      S.periodoId = p.id; S.ex.key = null; S.disc.key = null; S.carga.key = null; S.trab.editing = null; render();
    },
    'elegir-grupo': function (el) { S.grupoId = el.dataset.id; S.view = primeraVista(); S.mas = null; S.data = null; S.periodoId = null; S.sup = null; saveSession(); loadGroupData(); },
    'admin-sin-grupo': function () { S.view = 'grupos'; S.mas = 'admin'; S.admin.users = null; S.admin.sec = null; render(); },
    'admin-salir': function () { S.mas = null; Hist.volver = true; render(); },
    logout: async function () {
      if (!confirmLeave()) return;
      var pc = estadoCola().total;
      if (pc && !(await Dlg.confirmar({ titulo: '¿Cerrar sesión?', texto: 'Tienes ' + (pc === 1 ? '1 cambio' : pc + ' cambios') + ' sin subir. Se quedan guardados en este celular y se subirán cuando vuelvas a entrar con esta cuenta.', no: 'Quedarme', si: 'Cerrar sesión' }))) return;
      var salir = sb ? sb.auth.signOut() : Promise.resolve();
      // Sin pendientes, no se deja copia de los datos en el dispositivo (por si es una computadora compartida)
      if (!pc && uidActual()) DB.borrar(['grupo:' + uidActual() + ':', 'grupos:' + uidActual()]);
      clearSession(); S.auth = 'entrar'; render();
      salir.catch(function () {});
    },
    tema: function (el) {
      try { if (el.dataset.v === 'auto') localStorage.removeItem('sisifo_tema'); else localStorage.setItem('sisifo_tema', el.dataset.v); } catch (e) { /* sin almacenamiento */ }
      aplicarTema(); render();
    },
    vidrio: function (el) {
      try { if (el.dataset.v === 'auto') localStorage.removeItem('sisifo_vidrio'); else localStorage.setItem('sisifo_vidrio', el.dataset.v); } catch (e) { /* sin almacenamiento */ }
      aplicarVidrio(); render();
    },
    'suscripcion-pagar': function (el) {
      busy(el, api('iniciarPago', { plan: el.dataset.plan || 'ciclo' }).then(function (r) { location.href = r.url; return new Promise(function () {}); }));
    },
    'apple-comprar': function (el) {
      var np = compras(); if (!np) return;
      busy(el, np.purchaseProduct({ productIdentifier: el.dataset.producto, appAccountToken: S.user.id, quantity: 1 })
        .then(function (t) { return verificarApple([t && t.transactionId]); }, function (e) {
          if (/cancel/i.test((e && (e.code || e.message)) || '')) return { cancelada: true };   // la cerró ella: sin aviso
          throw e;
        })
        .then(function (r) {
          if (r.cancelada) return;
          if (!r.activas) throw new Error('Tu compra quedó registrada en Apple; si no se activa en unos minutos, toca Restaurar compras.');
          toast('¡Gracias! Tu suscripción está activa');
        })).catch(function () {});
    },
    'apple-restaurar': function (el) {
      var np = compras(); if (!np) return;
      busy(el, np.restorePurchases()
        .then(function () { return np.getPurchases({}); })
        .then(function (r) { return verificarApple((r.purchases || []).map(function (t) { return t.transactionId; })); })
        .then(function (r) { if (!r.activas) throw new Error('No encontramos compras activas de esta cuenta en tu cuenta de Apple.'); }),
        'Listo, recuperamos tu suscripción').catch(function () {});
    },
    'apple-administrar': function () { var np = compras(); if (np && np.manageSubscriptions) np.manageSubscriptions().catch(function () {}); },
    'suscripcion-portal': function (el) {
      busy(el, api('portalPago').then(function (r) { location.href = r.url; return new Promise(function () {}); }));
    },
    'entrar-google': function (el) { entrarConGoogle(el); },
    'entrar-apple': function (el) { entrarConApple(el); },
    'auth-modo': function (el) { var inp = document.querySelector('#auth-form [name=correo], #auth-form [name=usuario]'); if (inp && inp.value) S.authCorreo = inp.value.trim(); S.auth = el.dataset.v; if (S.auth !== 'nueva' && history.replaceState) history.replaceState(null, '', urlApp()); render(); },
    'auth-reenviar': function (el) {
      busy(el, tokenCaptcha().then(function (cap) {
        return sb.auth.resend({ type: 'signup', email: S.authCorreo, options: { emailRedirectTo: urlApp(), captchaToken: cap } });
      }).then(authOk), 'Correo reenviado').catch(function () { /* el aviso ya se mostró */ }).then(renovarCaptcha);
    },
    'cerrar-modal': closeModal,
    mas: function (el) {
      if (!confirmLeave()) return;
      if (S.view !== 'mas') S.view = 'mas'; S.mas = el.dataset.v || null; S.matEdit = null; S.espMat = null; if (S.guia) S.guia.activa = false; S.elegirFormato = false; S.cuenta = null; S.reco = null;
      if (S.mas === 'aviso') { S.mas = null; if (NATIVO) location.href = 'aviso-privacidad.html'; else window.open('aviso-privacidad.html', '_blank'); return; }
      if (S.mas === 'grupos') { S.mas = null; S.view = 'grupos'; render(); window.scrollTo(0, 0); return; } if (S.mas === 'admin') { S.admin.users = null; S.admin.sec = null; } if (S.mas === 'suplentes') S.sup = null; S.disc.key = null; S.carga.key = null; Hist.volver = !el.dataset.v; render(); window.scrollTo(0, 0); },

    // Asistencia
    'asis-dia': function (el) {
      if (!confirmLeave()) return;
      var d = Number(el.dataset.d), f = addDays(S.asis.fecha, d);
      // Brinca fines de semana
      while ([0, 6].indexOf(new Date(f + 'T12:00:00').getDay()) >= 0) f = addDays(f, d);
      if (f > today()) return toast('No puedes pasar lista de días que todavía no llegan', true);
      ensureAsis(f); render();
    },
    'cola-ver': function () { abrirCola(); },
    'cola-enviar': function () { Q.sinRed = false; Q.items.forEach(function (x) { if (x.estado === 'error') x.estado = 'pendiente'; }); pintarCola(); enviarCola().then(function () { if (Q.sinRed) toast('Todavía no hay conexión', true); pintarCola(); }); },
    'cola-reintentar': function (el) { var it = Q.items.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!it) return; it.estado = 'pendiente'; it.error = null; persistir(it); pintarCola(); enviarCola(); },
    'cola-forzar': function (el) {
      var it = Q.items.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!it) return;
      it.payload.forzar = true; it.estado = 'pendiente'; it.error = null; persistir(it); pintarCola();
      enviarCola().then(function () { if (Q.items.indexOf(it) < 0) toast('Listo: se guardó lo tuyo'); });
    },
    'cola-descartar': async function (el) {
      var it = Q.items.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!it) return;
      var choque = it.estado === 'choque';
      if (!(await Dlg.confirmar({ titulo: choque ? '¿Quedarte con lo de la otra persona?' : '¿Descartar este cambio?', texto: choque ? 'Se queda lo que guardó la otra persona y se descarta lo tuyo.' : 'Este cambio no se va a subir y se pierde.', no: 'Cancelar', si: choque ? 'Quedarme con lo suyo' : 'Descartar', peligro: true }))) return;
      sacarDeCola(it).then(function () { pintarCola(); if (it.grupoId === S.grupoId) { Q.refrescar[it.grupoId] = false; return navigator.onLine === false ? rehacerDatos() : refresh(); } });
    },
    'ini-asis': function (el) { S.view = 'asistencia'; ensureAsis(el.dataset.f); render(); window.scrollTo(0, 0); },
    'ini-trab': function (el) { var a = S.data.actividades.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!a) return; S.view = 'trabajos'; S.trab.campo = a.campo; abrirActividad(a); render(); window.scrollTo(0, 0); },
    'ini-examen': function (el) { S.view = 'examenes'; S.ex.tipo = 'trimestral'; S.ex.campo = el.dataset.v; S.ex.key = null; render(); window.scrollTo(0, 0); },
    'guia-abrir': function (el) { if (!confirmLeave()) return; S.guia = { pid: el.dataset.v, paso: null, activa: false }; guiaAbrir(); },
    'guia-volver': function () { if (!confirmLeave()) return; guiaAbrir(); },
    'guia-periodo': function (el) { S.guia.pid = el.dataset.v; S.periodoId = el.dataset.v; render(); },
    'guia-modo': function (el) { guiaMarcar(S.guia.pid, 'modo', el.dataset.v); render(); },
    'guia-paso': function (el) { if (!confirmLeave()) return; guiaIrPaso(el.dataset.v); },
    'guia-disc-listo': function () { guiaMarcar(S.guia.pid, 'disc', true); render(); },
    'guia-revisado': function () { guiaMarcar(S.guia.pid, 'revisado', true); toast('Listo, ' + (periodo() ? periodo().nombre : 'el trimestre') + ' coincide con tu boleta'); guiaInicio(); },
    'guia-ocultar': async function () {
      if (!(await Dlg.confirmar({ titulo: '¿Ocultar la guía de Inicio?', texto: 'La encuentras cuando quieras en Más → Pasar mis trimestres.', no: 'Cancelar', si: 'Ocultar' }))) return;
      var v = guiaPref(); v.oculto = true; guiaGuardar(v); render();
    },
    'usuario-cortesia': async function (el) {
      var u = (S.admin.users || []).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!u) return;
      var fin = (S.data && S.data.periodos && S.data.periodos.length) ? S.data.periodos[S.data.periodos.length - 1].fin : '2027-07-31';
      var op = await Dlg.elegir({ titulo: 'Cortesía para ' + u.nombre, texto: 'Acceso completo sin pagar (testers, cuenta de revisión, casos especiales).', opciones: [
        { v: 'ciclo', texto: 'Hasta el fin del ciclo (' + fmtDate(fin) + ')' },
        { v: 'siempre', texto: 'Sin vencimiento' },
        { v: 'quitar', texto: 'Quitar cortesía', peligro: true }] });
      if (!op) return;
      var p = { id: u.id };
      if (op === 'ciclo') p.hasta = fin; else if (op === 'quitar') p.quitar = true;
      try { await api('darCortesia', p); toast(op === 'quitar' ? 'Cortesía quitada' : 'Cortesía activada'); closeModal(); S.admin.users = null; render(); }
      catch (e) { toast(e.message, true); }
    },
    'ini-riesgo': function () { S.view = 'calificaciones'; S.cal.tab = 'RIESGO'; render(); window.scrollTo(0, 0); },
    'ayuda': function (el) { Dlg.aviso({ titulo: el.dataset.t, texto: el.dataset.x }); },
    'asis-porcentajes': function () {
      if (!S.asis) return;
      var p = periodoDeFecha(S.asis.fecha); if (!p) return;
      var tot = Calc.asistenciasPeriodo(S.data, p.id);
      var filas = alumnosVisibles().map(function (a) {
        var t = tot[a.id], ok = t && t.posibles > 0;
        return { num: a.num, nombre: nombreVis(a), valor: ok ? Math.round(t.asistio / t.posibles * 100) + ' %' : 'Sin datos', nota: ok ? t.asistio + ' de ' + t.posibles : '' };
      });
      Dlg.lista({ titulo: 'Asistencia de ' + p.nombre, texto: 'Días asistidos de los posibles en el trimestre de ' + fmtDate(S.asis.fecha) + '. Lo que no has guardado en esta pantalla no se cuenta.', filas: filas });
    },
    'asis-hoy': function () {
      var f = today();
      while ([0, 6].indexOf(new Date(f + 'T12:00:00').getDay()) >= 0) f = addDays(f, -1);
      ensureAsis(f); render();
    },
    'asis-toggle': function (el) { var id = el.dataset.id; S.asis.estados[id] = CICLO_ASIS[S.asis.estados[id]]; S.dirty = true; render(); },
    'asis-todos': function () { Object.keys(S.asis.estados).forEach(function (k) { S.asis.estados[k] = 'P'; }); S.dirty = true; render(); },
    'asis-guardar': function (el) {
      var A = S.asis;
      var regs = Object.keys(A.estados).map(function (k) { return { alumnoId: k, estado: A.estados[k] }; });
      guardarCaptura(el, 'saveAttendance', { grupoId: S.grupoId, fecha: A.fecha, registros: regs }, 'dia|' + S.grupoId + '|' + A.fecha, 'Asistencia del ' + fmtDate(A.fecha), 'Asistencia guardada')
        .then(function () { A.saved = true; S.dirty = false; render(); });
    },
    'asis-sinclase': async function () {
      var f = S.asis.fecha;
      var motivo = await Dlg.pedir({ titulo: 'Marcar sin clase', texto: fmtDate(f) + ' no contará para la asistencia.', etiqueta: 'Motivo', placeholder: 'Ej: CTE, día festivo, suspensión', si: 'Marcar sin clase' });
      if (!motivo) return;
      guardarCaptura(null, 'setDaySinClase', { grupoId: S.grupoId, fecha: f, motivo: motivo }, 'dia|' + S.grupoId + '|' + f, 'Día sin clase: ' + fmtDate(f), 'Día marcado sin clase')
        .then(function () { ensureAsis(f); render(); });
    },
    'asis-quitar-sinclase': function () {
      var f = S.asis.fecha;
      guardarCaptura(null, 'setDaySinClase', { grupoId: S.grupoId, fecha: f, motivo: null }, 'dia|' + S.grupoId + '|' + f, 'Quitar “sin clase”: ' + fmtDate(f), 'Listo: ese día sí hubo clase')
        .then(function () { ensureAsis(f); render(); });
    },

    // Trabajos
    'trab-campo': function (el) { S.trab.campo = el.dataset.v; render(); },
    'trab-tipo': function (el) { S.trab.tipo = el.dataset.v; render(); },
    'trab-tipo-ed': function (el) {
      var E = S.trab.editing; if (E.tipo === el.dataset.v || el.closest('.solo-lectura')) return;
      E.tipo = el.dataset.v;
      if (E.tipo === 'trabajo' && E.fecha > today()) E.fecha = ultimoHabil(today(), Calc.indexar(S.data));   // los trabajos no son de días futuros
      S.dirty = true; render();
    },
    'trab-nueva': function () { abrirActividad(null); render(); window.scrollTo(0, 0); },
    'trab-abrir': function (el) { abrirActividad(S.data.actividades.filter(function (a) { return a.id === el.dataset.id; })[0]); render(); window.scrollTo(0, 0); },
    'trab-volver': function () { if (!confirmLeave()) return; S.trab.editing = null; Hist.volver = true; render(); },
    'trab-modo': function (el) {
      var E = S.trab.editing; if (E.id || E.modalidad === el.dataset.v) return;
      E.modalidad = el.dataset.v;
      Object.keys(E.valores).forEach(function (k) { E.valores[k] = E.modalidad === 'numero' ? '' : 1; });
      S.dirty = true; render();
    },
    'trab-toggle': function (el) { var E = S.trab.editing; E.valores[el.dataset.id] = CICLO_ENT[E.valores[el.dataset.id]]; S.dirty = true; render(); },
    'trab-nadie': function () { var E = S.trab.editing; if (E.fechaOriginal && !fechaEditable(E.fechaOriginal)) return; Object.keys(E.valores).forEach(function (k) { E.valores[k] = 0; }); S.dirty = true; render(); },
    'trab-todos': function () { var E = S.trab.editing; if (E.fechaOriginal && !fechaEditable(E.fechaOriginal)) return; Object.keys(E.valores).forEach(function (k) { E.valores[k] = 1; }); S.dirty = true; render(); },
    'trab-guardar': function (el) {
      var E = S.trab.editing;
      if (!E.campo) return toast('Elige la materia de la actividad', true);
      if (!E.titulo.trim()) return toast('Escribe el nombre de la actividad', true);
      var per = periodo();
      var tarFutura = E.tipo === 'tarea' && E.fecha > today();   // una tarea puede ser de un día que todavía no llega, incluso del siguiente trimestre
      if (E.tipo !== 'tarea' && E.fecha > today()) return toast('Ese día todavía no llega; no se puede registrar por adelantado', true);
      if (!tarFutura && per && (E.fecha < per.inicio || E.fecha > per.fin)) return toast('La fecha debe estar dentro de ' + per.nombre + ' (' + fmtDate(per.inicio) + ' – ' + fmtDate(per.fin) + ')', true);
      if (E.fecha !== E.fechaOriginal) {   // mismas reglas de fecha que Lista (una fecha ya guardada no se bloquea si no se cambia)
        var ixF = Calc.indexar(S.data), dowF = new Date(E.fecha + 'T12:00:00').getDay();
        if (dowF === 0 || dowF === 6) return toast('Es fin de semana, no hay clases', true);
        if (ixF.sinClase[E.fecha]) return toast('Ese día no hay clases (' + ixF.sinClase[E.fecha] + ')', true);
      }
      if (!fechaEditable(E.fecha)) return toast('Como suplente solo puedes registrar del ' + fmtDate(SUP().desde) + ' al ' + fmtDate(SUP().hasta), true);
      var regs;
      if (tarFutura) regs = [];   // todavía no hay entregas: se marcan cuando llegue el día
      else if (E.modalidad === 'numero') {
        var malo = Object.keys(E.valores).some(function (k) { var v = E.valores[k]; return v !== '' && !(/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 10); });
        if (malo) return toast('Calificación inválida: usa números enteros del 1 al 10', true);
        regs = Object.keys(E.valores).filter(function (k) { return E.valores[k] !== ''; }).map(function (k) { return { alumnoId: k, valor: Number(E.valores[k]) / 10 }; });
      } else regs = Object.keys(E.valores).map(function (k) { return { alumnoId: k, valor: E.valores[k] }; });
      var idAct = E.id || uuid();
      guardarCaptura(el, 'saveActivity', { grupoId: S.grupoId, actividad: { id: idAct, campo: E.campo, fecha: E.fecha, titulo: E.titulo.trim(), modalidad: E.modalidad, tipo: E.tipo }, registros: regs }, 'act|' + idAct, (E.tipo === 'tarea' ? 'Tarea: ' : 'Trabajo: ') + E.titulo.trim() + ' (' + campoNombre(E.campo) + ')', E.tipo === 'tarea' ? 'Tarea guardada' : 'Actividad guardada')
        .then(function () { S.dirty = false; S.trab.editing = null; Hist.volver = true; render(); });
    },
    'trab-eliminar': async function (el) {
      if (!(await Dlg.confirmar({ titulo: '¿Eliminar esta actividad?', texto: 'También se borran sus entregas. No se puede deshacer.', no: 'Cancelar', si: 'Eliminar', peligro: true }))) return;
      var E = S.trab.editing;
      guardarCaptura(el, 'deleteActivity', { grupoId: S.grupoId, actividadId: E.id }, 'act|' + E.id, 'Eliminar trabajo: ' + E.titulo, 'Actividad eliminada')
        .then(function () { S.dirty = false; S.trab.editing = null; Hist.volver = true; render(); });
    },

    // Exámenes
    'ex-tipo': function (el) {
      if (!confirmLeave()) return;
      var X = S.ex;
      if (X.campo === 'DISC' || String(X.campo).indexOf('K:') === 0) X.campo = X.ultimaMateria || 'TODAS';
      X.tipo = el.dataset.v; X.key = null; render();
    },
    'ex-campo': function (el) { if (!confirmLeave()) return; if (S.ex.campo && S.ex.campo !== 'DISC' && String(S.ex.campo).indexOf('K:') !== 0) S.ex.ultimaMateria = S.ex.campo; S.ex.campo = el.dataset.v; S.ex.key = null; S.disc.key = null; S.pts.key = null; render(); },
    'ex-guardar': function (el) {
      var X = S.ex;
      if (!(Number(X.reactivos) > 0)) return toast('Escribe el número de reactivos', true);
      var bad = Object.keys(X.valores).filter(function (k) { var v = X.valores[k]; return v !== '' && (Number(v) < 0 || Number(v) > Number(X.reactivos)); });
      if (bad.length) return toast('Hay aciertos mayores que el número de reactivos', true);
      var res = Object.keys(X.valores).map(function (k) { return { alumnoId: k, aciertos: X.valores[k] === '' ? null : Number(X.valores[k]) }; });
      var cg = X.tipo === 'trimestral' ? guiaContexto(X.campo) : null, pant = guiaPantalla();
      var perEx = X.tipo === 'diagnostico' ? Calc.periodoDiag(S.data, S.periodoId) : S.periodoId, pEx = periodo();
      guardarCaptura(el, 'saveExam', { grupoId: S.grupoId, examen: { tipo: X.tipo, campo: X.campo, periodoId: S.periodoId, reactivos: Number(X.reactivos) }, resultados: res },
        'ex|' + S.grupoId + '|' + X.tipo + '|' + X.campo + '|' + perEx, (X.tipo === 'diagnostico' ? 'Examen diagnóstico' + (perEx && pEx ? ' ' + pEx.nombre : '') : 'Examen ' + (pEx ? pEx.nombre : '')) + ' · ' + campoNombre(X.campo), 'Examen guardado')
        .then(function () { if (guiaPantalla() === pant) { S.dirty = false; X.key = null; } if (X.tipo !== 'trimestral' || !guiaDespuesDeGuardar(cg)) render(); });
    },
    'ex-eliminar': async function (el) {
      var ex = Calc.examenDe(S.data, S.periodoId, S.ex.campo, S.ex.tipo);
      if (!ex || !(await Dlg.confirmar({ titulo: '¿Eliminar este examen?', texto: 'También se borran sus resultados. No se puede deshacer.', no: 'Cancelar', si: 'Eliminar', peligro: true }))) return;
      var claveEx = 'ex|' + S.grupoId + '|' + ex.tipo + '|' + ex.campo + '|' + (ex.periodoId || '');
      var listo = function () { S.dirty = false; S.ex.key = null; render(); };
      if (String(ex.id).indexOf('local-') === 0) {
        // Todavía no se había subido: basta con quitarlo de la cola
        misItems().filter(function (x) { return x.clave === claveEx && x !== Q.enVuelo; }).forEach(sacarDeCola);
        LOCAL.deleteExam(S.data, { examenId: ex.id }); pintarCola(); toast('Examen eliminado'); return listo();
      }
      guardarCaptura(el, 'deleteExam', { grupoId: S.grupoId, examenId: ex.id }, claveEx, 'Eliminar examen · ' + campoNombre(ex.campo), 'Examen eliminado').then(listo);
    },

    'pegar-abrir': function (el) { modalPegar(el.dataset.tipo); },
    'pegar-revisar': function (el) { revisarPegado(el); },
    'pegar-aplicar': function (el) {
      var res = revisarPegado(el);
      if (el.dataset.tipo === 'carga' && (S.carga.concepto !== el.dataset.concepto || !S.carga.valores)) { closeModal(); return toast('Cambiaste de pantalla: vuelve a pegar la lista', true); }
      if (!res.asignados) return;
      var dest = el.dataset.tipo === 'ex' ? S.ex.valores : el.dataset.tipo === 'pts' ? S.pts.valores : el.dataset.tipo === 'carga' ? S.carga.valores : S.disc.valores;
      Object.keys(res.valores).forEach(function (k) { dest[k] = res.valores[k]; });
      S.dirty = true; closeModal(); render();
      toast(res.asignados + ' alumnos llenados. Revisa y toca Guardar.');
    },
    'pts-materia': function (el) { if (!confirmLeave()) return; S.pts.materia = el.dataset.v; S.pts.key = null; render(); },
    'pts-todos': function () { var k = conceptoPorClave(S.ex.campo.slice(2)); Object.keys(S.pts.valores).forEach(function (a) { if (S.pts.valores[a] === '') S.pts.valores[a] = k.max; }); S.dirty = true; render(); },
    'pts-guardar': function (el) {
      var k = conceptoPorClave(S.ex.campo.slice(2)), P = S.pts;
      var regs = Object.keys(P.valores).map(function (a) { return { alumnoId: a, valor: P.valores[a] === '' ? null : Number(P.valores[a]) }; });
      var matP = k.tipo === 'materia' ? P.materia : '', pP = periodo();
      guardarCaptura(el, 'savePuntos', { grupoId: S.grupoId, periodoId: S.periodoId, concepto: k.clave, materia: matP, registros: regs },
        'pts|' + S.grupoId + '|' + S.periodoId + '|' + k.clave + '|' + matP, k.nombre + (matP ? ' · ' + campoNombre(matP) : '') + ' · ' + (pP ? pP.nombre : ''), k.nombre + ' guardado')
        .then(function () { S.dirty = false; P.key = null; render(); });
    },
    'ir-concepto': function (el) { if (!confirmLeave()) return; S.view = 'examenes'; S.ex.campo = 'K:' + el.dataset.v; S.pts.key = null; render(); window.scrollTo(0, 0); },
    'ir-disciplina': function () { if (!confirmLeave()) return; S.view = 'examenes'; S.ex.campo = 'DISC'; S.disc.key = null; render(); window.scrollTo(0, 0); },

    // Calificaciones
    'ex-info': function () { S.ex.info = !S.ex.info; render(); },
    'cal-info': function () { S.cal.info = !S.cal.info; render(); },
    'cal-tab': function (el) { S.cal.tab = el.dataset.v; render(); window.scrollTo(0, 0); },
    'cal-detalle': function (el) { abrirResumen(el.dataset.id); },
    'bol-campo': function (el) { if (!confirmLeave()) return; S.cal.bol.campo = el.dataset.v; S.cal.bol.key = null; render(); },
    'esp-campo': function (el) { if (!confirmLeave()) return; if (!S.cal.esp) S.cal.esp = { campo: null, clave: null, key: null, v: {} }; S.cal.esp.campo = el.dataset.v; S.cal.esp.clave = null; S.cal.esp.key = null; render(); },
    'esp-parte': function (el) { if (!confirmLeave()) return; S.cal.esp.clave = el.dataset.v; S.cal.esp.key = null; render(); },
    'esp-agregar': function (el) { var L = partesEdit(el.dataset.campo); if (!esSup() && L.length < 6) { L.push({ clave: null, nombre: '', peso: '' }); S.dirty = true; render(); } },
    'esp-quitar': function (el) {
      var L = partesEdit(el.dataset.campo), i = Number(el.dataset.i), x = L[i];
      var quitar = function () { L.splice(i, 1); S.dirty = true; render(); };
      if (x && x.clave) Dlg.confirmar({ titulo: '¿Quitar «' + (x.nombre || 'esta parte') + '»?', texto: 'Al guardar, se borran las notas que ya capturaste de esta parte en todo el ciclo.', no: 'Cancelar', si: 'Quitar', peligro: true }).then(function (ok) { if (ok) quitar(); });
      else quitar();
    },
    'esp-guardar-partes': function (el) {
      var campo = el.dataset.campo, L = partesEdit(campo), suma = 0, mal = null;
      if (esSup()) return toast('Solo la titular cambia las partes de especialista.', true);
      var comps = L.map(function (x) {
        var peso = Number(x.peso), nombre = String(x.nombre || '').trim();
        if (!nombre || !(peso >= 1 && peso <= 100) || Math.round(peso) !== peso) mal = 'Cada parte necesita nombre y un porcentaje entero de 1 a 100.';
        suma += peso;
        var o = { nombre: nombre, peso: peso }; if (x.clave) o.clave = x.clave; return o;
      });
      if (mal) return toast(mal, true);
      if (suma > 100) return toast('Las partes suman ' + suma + '%. No pueden pasar de 100%.', true);
      busy(el, api('saveComponentes', { grupoId: S.grupoId, campo: campo, componentes: comps }), 'Especialistas guardados').then(function () { S.dirty = false; delete S.espMat[campo]; if (S.cal.esp) S.cal.esp.key = null; return refresh(); }).then(function () { render(); });
    },
    'esp-guardar-notas': function (el) {
      var E = S.cal.esp, pB = periodo();
      if (!periodoEditable(pB)) return toast('Este trimestre está fuera de tu periodo de suplencia: solo puedes verlo.', true);
      var regs = alumnosActivos().map(function (a) { var v = E.v[a.id]; return { alumnoId: a.id, nota: v == null || String(v).trim() === '' ? null : Number(String(v).replace(',', '.')) }; });
      var mala = regs.filter(function (r) { return r.nota != null && (isNaN(r.nota) || r.nota < 0 || r.nota > 10 || Math.round(r.nota * 10) !== r.nota * 10); });
      if (mala.length) return toast('Las notas van de 0 a 10, con un decimal como máximo. Revísalas.', true);
      var pant = guiaPantalla(), clave = E.clave, nom = (partesDe(E.campo).filter(function (x) { return x.clave === clave; })[0] || {}).nombre || '';
      guardarCaptura(el, 'saveComponenteNotas', { grupoId: S.grupoId, periodoId: S.periodoId, campo: E.campo, clave: clave, registros: regs }, 'esp|' + S.grupoId + '|' + S.periodoId + '|' + E.campo + '|' + clave, nom + ' ' + campoNombre(E.campo) + ' · ' + (pB ? pB.nombre : ''), 'Notas guardadas')
        .then(function () { if (guiaPantalla() === pant) { S.dirty = false; E.key = null; } render(); });
    },
    'bol-guardar': function (el) {
      var B = S.cal.bol, pB = periodo(), esc6 = Calc.escalaBoleta(S.data.grupo.grado);
      if (!periodoEditable(pB)) return toast('Este trimestre está fuera de tu periodo de suplencia: solo puedes verlo.', true);
      var regs = alumnosActivos().map(function (a) {
        var v = B.v[a.id] || { nota: '', obs: '' };
        return { alumnoId: a.id, campo: B.campo, nota: v.nota === '' ? null : Number(v.nota), observacion: String(v.obs || '').trim() };
      });
      var mala = regs.filter(function (r) { return r.nota != null && esc6.indexOf(r.nota) < 0; });
      if (mala.length) return toast('Hay calificaciones fuera de la escala (' + esc6[0] + ' a 10). Revísalas.', true);
      var pant = guiaPantalla();
      guardarCaptura(el, 'saveBoleta', { grupoId: S.grupoId, periodoId: S.periodoId, registros: regs }, 'bol|' + S.grupoId + '|' + S.periodoId + '|' + B.campo, 'Boleta ' + campoNombre(B.campo) + ' · ' + (pB ? pB.nombre : ''), 'Boleta guardada')
        .then(function () { if (guiaPantalla() === pant) { S.dirty = false; B.key = null; } render(); });
    },
    'resumen-abrir': function (el) { abrirResumen(el.dataset.id); },
    'resumen-volver': function () { var v = S.resumen && S.resumen.volver; S.view = v ? v.view : 'calificaciones'; S.mas = v ? v.mas : null; Hist.volver = true; render(); },
    'resumen-pdf': function (el) { pdfResumen(el); },
    'resumen-pdf-una': function (el) { pdfResumenUnaHoja(el); },
    exportar: exportar,

    // Disciplina
    'disc-todos': function () { var D = S.disc, max = S.data.grupo.disciplinaMax; Object.keys(D.valores).forEach(function (k) { if (D.valores[k] === '') D.valores[k] = max; }); S.dirty = true; render(); },
    'disc-guardar': function (el) {
      var D = S.disc;
      var regs = Object.keys(D.valores).map(function (k) { return { alumnoId: k, puntos: D.valores[k] === '' ? null : Number(D.valores[k]) }; });
      var pD = periodo(), cg = guiaContexto(null), pant = guiaPantalla();
      guardarCaptura(el, 'saveDisciplina', { grupoId: S.grupoId, periodoId: S.periodoId, registros: regs }, 'disc|' + S.grupoId + '|' + S.periodoId, 'Disciplina · ' + (pD ? pD.nombre : ''), 'Disciplina guardada')
        .then(function () { if (guiaPantalla() === pant) { S.dirty = false; D.key = null; } if (!guiaDespuesDeGuardar(cg)) render(); });
    },

    // Carga inicial
    'carga-concepto': function (el) { if (!confirmLeave()) return; S.carga.concepto = el.dataset.v; S.carga.key = null; render(); },
    'carga-guardar': async function (el) {
      var C = S.carga, total = Number(C.total) || 0, esAsis = C.concepto === 'ASIS';
      var pant = guiaPantalla();
      var cg = guiaContexto(/^(TRAB|FINAL)_/.test(C.concepto) ? C.concepto.replace(/^(TRAB|FINAL)_/, '') : null);
      if (C.concepto.indexOf('FINAL_') === 0) {
        var ids0 = Object.keys(C.valores), con = ids0.filter(function (k) { return C.valores[k] !== ''; });
        var malas = con.filter(function (k) { var v = Number(C.valores[k]); return isNaN(v) || v < 0 || v > 10; });
        if (malas.length) return toast(plural(malas.length, 'calificación está', 'calificaciones están') + ' fuera de 0 a 10. Revísalas.', true);
        if (con.length && con.length < ids0.length && !(await Dlg.confirmar({ titulo: plural(ids0.length - con.length, 'alumno', 'alumnos') + ' sin calificación', texto: 'A ellos se les calcula con lo que haya capturado en la app. ¿Guardar así?', no: 'Revisar', si: 'Guardar' }))) return;
        var regsF = ids0.map(function (k) { return { alumnoId: k, valor: C.valores[k] === '' ? null : Number(C.valores[k]) }; });
        return busy(el, api('saveCarga', { grupoId: S.grupoId, periodoId: S.periodoId, concepto: C.concepto, total: con.length ? 10 : 0, registros: regsF }), 'Calificaciones guardadas')
          .then(function () { return refresh(); }).then(function (ok) { despuesDeGuardarCarga(pant, cg, ok); }, function () {});
      }
      if (esAsis && periodo() && total > diasLibretaMax(periodo())) return toast('En ' + periodo().nombre + ' solo caben ' + diasLibretaMax(periodo()) + ' días de la libreta: son los días de clase que ya pasaron, sin contar los que registraste en la app.', true);
      var ids = Object.keys(C.valores);
      var mayores = ids.filter(function (k) { return C.valores[k] !== '' && Number(C.valores[k]) > total; });
      if (total && mayores.length) return toast(mayores.length + ' alumno(s) tienen más ' + (esAsis ? 'asistencias' : 'trabajos') + ' que el total (' + total + '). Revísalos.', true);
      var vacios = ids.filter(function (k) { return C.valores[k] === ''; });
      if (total && vacios.length) {
        // Un alumno sin dato contaría como 0 del total: casi siempre es un descuido, y en asistencia lo marca "en riesgo".
        if (!(await Dlg.confirmar({ titulo: plural(vacios.length, 'alumno', 'alumnos') + ' sin dato', texto: 'Así como están no les cuentan los totales de la libreta.\n\n¿Llenarlos con ' + total + ' (' + (esAsis ? 'asistieron todos los días' : 'entregaron todos') + ')?', no: 'Revisar', si: 'Llenar con ' + total }))) return;
        vacios.forEach(function (k) { C.valores[k] = total; });
      }
      var regs = ids.map(function (k) { return { alumnoId: k, valor: C.valores[k] === '' ? null : Number(C.valores[k]) }; });
      busy(el, api('saveCarga', { grupoId: S.grupoId, periodoId: S.periodoId, concepto: C.concepto, total: Number(C.total) || 0, registros: regs }), 'Totales guardados')
        .then(function () { return refresh(); }).then(function (ok) { despuesDeGuardarCarga(pant, cg, ok); }, function () {});
    },

    // Alumnos
    'baja-iniciar': function () { S.baja = { on: true, ids: {} }; render(); },
    'baja-cancelar': function () { S.baja = null; render(); },
    'baja-sel': function (el) {
      var y = window.scrollY, id = el.dataset.id;
      if (S.baja.ids[id]) delete S.baja.ids[id]; else S.baja.ids[id] = true;
      render(); window.scrollTo(0, y);
    },
    'baja-todos': function () {
      var y = window.scrollY, act = alumnosActivos();
      var todos = Object.keys(S.baja.ids).length === act.length;
      S.baja.ids = {};
      if (!todos) act.forEach(function (x) { S.baja.ids[x.id] = true; });
      render(); window.scrollTo(0, y);
    },
    'baja-revisar': function () { modalBajaMasiva(); },
    'baja-guardar': function (el) { guardarBajaMasiva(el); },
    'alumno-editar': function (el) { modalAlumno(S.data.alumnos.filter(function (a) { return a.id === el.dataset.id; })[0]); },
    'lista-revisar': function () {
      var txt = document.getElementById('lista-cruda').value;
      if (!/\S/.test(txt)) return toast('Pega o escribe al menos un nombre', true);
      if (listaGuardando) return toast('Todavía se está guardando la lista anterior; espera un momento', true);
      S.imp = { est: Lista.preparar(txt, S.data.grupo.formatoNombre), items: [], gid: S.grupoId, guardando: false };
      listaRehacer();
      if (!S.imp.items.length) { S.imp = null; return toast('No encontré nombres en ese texto', true); }
      modalLista();
    },
    'lista-confirmar-todos': function () {
      if (!S.imp || S.imp.guardando) return;
      S.imp.items.forEach(function (it) { if (it.revisar && !it.sinNombre && !(it.dup && !it.forzar)) it.conf = true; });
      modalLista();
    },
    'lista-guardar': function (el) {
      var im = S.imp; if (!im || im.guardando || listaGuardando) return;
      if (im.gid !== S.grupoId) { S.imp = null; closeModal(); return toast('Cambiaste de grupo; vuelve a pegar la lista', true); }
      // Los alumnos del grupo pudieron cambiar desde la vista previa: se compara otra vez y, si algo cambió, se vuelve a mostrar
      var antes = im.items.map(Lista.seAgrega).join();
      Lista.marcarDuplicados(im.items, S.data.alumnos, im.est.formato);
      if (im.items.map(Lista.seAgrega).join() !== antes) { modalLista(); return toast('Cambió la lista del grupo. Revisa los renglones marcados antes de agregar.', true); }
      var nombres = im.items.filter(Lista.seAgrega).map(function (it) { return Lista.nombreFinal(it, im.est.formato); }).filter(function (n) { return /[A-ZÀ-Þ]/.test(n); });
      if (!nombres.length) return toast('No hay alumnos para agregar', true);
      var cg = guiaContexto(null), gid = im.gid;
      im.guardando = listaGuardando = true; listaPintarResumen();
      busy(el, api('saveStudents', { grupoId: gid, alumnos: nombres.map(function (n) { return { nombre: n }; }) }), nombres.length + ' alumno(s) agregado(s)')
        .then(function () {
          listaGuardando = false;
          if (S.imp === im) { S.imp = null; if (!document.getElementById('modal').hidden && document.getElementById('imp-guardar')) closeModal(); }
          if (S.grupoId !== gid) return false; // otro grupo: no se aplica nada aquí
          S.asis = null; return refresh();
        }, function () { listaGuardando = false; im.guardando = false; if (S.imp === im) listaPintarResumen(); return false; })
        .then(function (ok) { if (ok) guiaDespuesDeGuardar(cg); }, function () {});
    },

    // Periodos
    'aplicar-sep': async function (el) {
      if (!(await Dlg.confirmar({ titulo: '¿Aplicar el calendario SEP?', texto: 'Se ajustan las fechas de los trimestres y se marcan los días sin clase del calendario oficial.', no: 'Cancelar', si: 'Aplicar' }))) return;
      busy(el, api('applySepCalendar', { grupoId: S.grupoId })).then(function (r) {
        toast('Calendario aplicado: ' + r.diasAgregados + ' días sin clase marcados' + (r.omitidos.length ? ' (' + r.omitidos.length + ' ya tenían lista y se respetaron)' : ''));
        S.periodoId = null; S.asis = null; return loadGroupData(true);
      });
    },
    'periodo-agregar': function () { document.getElementById('periodos').insertAdjacentHTML('beforeend', periodoRow({ nombre: 'T' + (document.querySelectorAll('.periodo').length + 1) })); },
    'periodos-guardar': function (el) {
      var ps = Array.prototype.map.call(document.querySelectorAll('.periodo'), function (c) {
        return { id: c.dataset.id || null, nombre: c.querySelector('.p-nombre').value, inicio: c.querySelector('.p-inicio').value, fin: c.querySelector('.p-fin').value };
      }).filter(function (p) { return p.nombre && p.inicio && p.fin; });
      busy(el, api('savePeriodos', { grupoId: S.grupoId, periodos: ps }), 'Periodos guardados').then(function () { S.dirty = false; return refresh(); });
    },
    'pesos-guardar': function (el) {
      var w = {}; ['examen', 'trabajos', 'tareas', 'asistencia', 'disciplina'].forEach(function (k) { w[k] = Number(document.getElementById('peso-' + k).value) || 0; });
      if (!document.getElementById('sep-tareas').checked) w.tareas = 0;
      else if (!(w.tareas > 0)) return toast('Escribe el porcentaje de Tareas (mayor que 0) o apaga «Separar tareas de trabajos»', true);
      var ks = Array.prototype.map.call(document.querySelectorAll('.concepto'), function (c) {
        var todas = c.querySelectorAll('.k-mat'), marcadas = Array.prototype.filter.call(todas, function (i) { return i.checked; }).map(function (i) { return i.value; });
        return { clave: c.dataset.clave || null, nombre: c.querySelector('.k-nombre').value, peso: Number(c.querySelector('.k-peso').value), max: Number(c.querySelector('.k-max').value), tipo: c.querySelector('.k-tipo').value,
          materias: marcadas.length === todas.length ? [] : marcadas, ninguna: !marcadas.length };
      });
      var vacia = ks.filter(function (k) { return k.ninguna; })[0];
      if (vacia) return toast('Marca al menos una materia en "' + (vacia.nombre || 'el concepto') + '"', true);
      busy(el, api('saveGroupSettings', { grupoId: S.grupoId, pesos: w, conceptos: ks, disciplinaMax: Number(document.getElementById('disc-max').value) }), 'Porcentajes guardados').then(function () { S.dirty = false; return refresh(); });
    },
    'concepto-agregar': function () { document.getElementById('conceptos').insertAdjacentHTML('beforeend', conceptoRow(null)); actualizarSumaPesos(); },
    'concepto-quitar': async function (el) {
      var card = el.closest('.concepto'), clave = card.dataset.clave;
      if (!clave) { card.remove(); actualizarSumaPesos(); return; }
      var k = conceptoPorClave(clave);
      if (!(await Dlg.escribir({ titulo: 'Eliminar "' + k.nombre + '"', texto: 'Se borra el concepto y todo lo capturado en él. No se puede deshacer. Su porcentaje pasa a Trabajos.' }))) return;
      busy(el, api('deleteConcepto', { grupoId: S.grupoId, clave: clave })).then(function (res) {
        toast('Concepto eliminado. Su ' + res.peso + '% pasó a Trabajos');
        card.remove();
        S.data.conceptos = S.data.conceptos.filter(function (x) { return x.clave !== clave; });
        if (res.pesoTrabajos != null) {   // el servidor ya sumó ese % a Trabajos: se refleja en pantalla y en los datos
          S.data.grupo.pesos.trabajos = res.pesoTrabajos;
          var iTr = document.getElementById('peso-trabajos'); if (iTr) iTr.value = res.pesoTrabajos;
        }
        actualizarSumaPesos();
      });
    },

    // Contraseña
    'pw-guardar': function (el) {
      var a = document.getElementById('pw-actual').value, n = document.getElementById('pw-nueva').value, n2 = document.getElementById('pw-nueva2').value;
      if (!a) return toast('Escribe tu contraseña actual', true);
      if (n !== n2) return toast('Las contraseñas nuevas no coinciden', true);
      if (n.length < 8 || !/[A-Za-z]/.test(n) || !/\d/.test(n)) return toast('La nueva debe tener al menos 8 caracteres, con letras y números', true);
      // Se confirma la actual volviendo a entrar; luego se cambia en Supabase Auth.
      var p = tokenCaptcha().then(function (cap) { return sb.auth.signInWithPassword({ email: correoPropio(), password: a, options: { captchaToken: cap } }); }).then(function (r) {
        if (r.error) throw /invalid/i.test(r.error.message) ? new Error('La contraseña actual no es correcta') : errorAuth(r.error);
        return sb.auth.updateUser({ password: n }).then(authOk);
      });
      busy(el, p, 'Contraseña cambiada').then(function () { S.mas = null; render(); }, renovarCaptcha);
    },
    'cuenta-guardar': function (el) {
      var nombre = nombreLimpio(document.getElementById('cta-nombre').value), tel = celularValido(document.getElementById('cta-telefono').value);
      if (!RE_NOMBRE.test(nombre)) return toast('Escribe tu nombre completo (nombre y apellidos), solo con letras', true);
      if (tel === null) return toast('El celular debe tener 10 dígitos (o déjalo vacío)', true);
      busy(el, api('updateProfile', { nombre: nombre, telefono: tel }), 'Datos guardados').then(function (r) {
        S.user.nombre = r.nombre; S.user.telefono = r.telefono; S.cuenta = null; saveSession(); render();
      });
    },
    'correo-cambiar': function (el) {
      var c = document.getElementById('cta-correo').value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return toast('Escribe un correo válido', true);
      if (c === S.user.correo) return toast('Ese ya es tu correo', true);
      busy(el, sb.auth.updateUser({ email: c }, { emailRedirectTo: urlApp() }).then(authOk)).then(function () {
        toast('Te mandamos un enlace a ' + c + '. Ábrelo para confirmar el cambio.');
      });
    },
    'cuenta-borrar': async function (el) {
      if (!(await Dlg.escribir({ titulo: 'Borrar tu cuenta', texto: 'Se borran tu cuenta y todos tus grupos con sus datos. No se puede deshacer.', palabra: 'BORRAR', si: 'Borrar mi cuenta' }))) return;
      busy(el, api('deleteAccount', { confirmar: 'BORRAR' })).then(function (res) {
        misItems().forEach(sacarDeCola);
        cerrarSesion(); S.auth = 'entrar'; render();
        toast('Tu cuenta se borró' + (res.grupos ? ' junto con ' + res.grupos + ' grupo(s)' : ''));
      });
    },

    // Admin
    'usuario-eliminar': async function (el) {
      var u = (S.admin.users || []).filter(function (x) { return x.id === el.dataset.id; })[0];
      if (!u) return;
      var suyos = S.groups.filter(function (g) { return g.usuarioId === u.id; });
      var borrarGrupos = false;
      if (suyos.length) {
        var que = await Dlg.elegir({ titulo: '¿Y sus grupos?', texto: u.nombre + ' tiene ' + plural(suyos.length, 'grupo', 'grupos') + ': ' + suyos.map(function (g) { return g.nombre; }).join(', ') + '.',
          opciones: [{ v: 'conservar', texto: 'Conservarlos sin docente (se pueden reasignar)' }, { v: 'borrar', texto: 'Eliminarlos con todos sus datos', peligro: true }] });
        if (!que) return;
        borrarGrupos = que === 'borrar';
      }
      if (!(await Dlg.escribir({ titulo: 'Eliminar la cuenta de ' + u.nombre, texto: (u.correo || u.usuario) + (borrarGrupos ? ' y sus ' + plural(suyos.length, 'grupo', 'grupos') : '') + '. No se puede deshacer.' }))) return;
      busy(el, api('deleteUser', { id: u.id, borrarGrupos: borrarGrupos })).then(function (res) {
        toast('Usuario eliminado' + (res.gruposEliminados ? ' junto con ' + res.gruposEliminados + ' grupo(s)' : res.grupos ? '; sus grupos quedaron sin asignar' : ''));
        closeModal(); S.admin.users = null;
        return loadGroups().then(function () { if (!S.grupoId) { S.data = null; S.view = 'grupos'; S.mas = 'admin'; } render(); });
      });
    },
    'grupo-eliminar': async function (el) {
      var g = S.groups.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (!g) return;
      if (!(await Dlg.escribir({ titulo: 'Eliminar el grupo ' + g.nombre, texto: 'Se borran TODOS sus alumnos, asistencias, trabajos, exámenes y calificaciones' + (g.escuela ? ' (' + g.escuela + ')' : '') + '. No se puede deshacer.\n\nSi solo ya no se usa, mejor desmarca "Activo" para archivarlo.' }))) return;
      busy(el, api('deleteGroup', { id: g.id })).then(function (res) {
        toast('Grupo eliminado (' + res.alumnos + ' alumnos)');
        closeModal();
        if (S.grupoId === g.id) { S.grupoId = null; S.data = null; S.periodoId = null; saveSession(); }
        return loadGroups().then(function () {
          if (!S.grupoId) { S.view = 'grupos'; S.mas = 'admin'; }
          render();
        });
      });
    },
    'usuario-editar': function (el) { modalUsuario(S.admin.users.filter(function (u) { return u.id === el.dataset.id; })[0]); },
    'grupo-nuevo': function () { modalGrupo(null); },
    'archivar-ahora-no': function () { try { localStorage.setItem(LS_AHORA_NO + uidActual() + ':' + S.grupoId, String(Date.now())); } catch (e) { /* nada */ } render(); },
    'grupo-archivar': async function (el) {
      if (!confirmLeave()) return;
      var id = el.dataset.id, activar = el.dataset.activo === '1';
      var g = S.groups.filter(function (x) { return x.id === id; })[0] || (S.data && S.data.grupo) || {};
      var ok = await Dlg.confirmar(activar
        ? { titulo: '¿Desarchivar ' + (g.nombre || 'el grupo') + '?', texto: 'Volverás a poder capturar en este grupo.', no: 'Cancelar', si: 'Desarchivar' }
        : { titulo: '¿Archivar ' + (g.nombre || 'el grupo') + '?', texto: 'Tus datos se quedan guardados: podrás verlos y descargarlos, pero no capturar nada nuevo hasta desarchivarlo.', no: 'Cancelar', si: 'Archivar' });
      if (!ok) return;
      try {
        await busy(el, api('saveGroup', { id: id, activo: activar }), activar ? 'Grupo desarchivado' : 'Grupo archivado');
      } catch (e) { return; }
      closeModal(); S.dirty = false;
      await loadGroups(); if (S.grupoId === id) await refresh(); render();
      if (!activar && !S.groups.some(function (x) { return x.activo; })) {
        var sig = cicloSiguiente(g.ciclo);
        var r = await Dlg.elegir({ titulo: 'Grupo archivado', texto: 'Ya no tienes grupos activos.', opciones: [{ texto: sig ? 'Crear el grupo del ciclo ' + sig : 'Crear un grupo nuevo', v: 'crear' }, { texto: 'Ahora no', v: 'no' }] });
        if (r === 'crear') modalGrupo({ activo: true, ciclo: sig || cicloActual(), grado: '', letra: '' });
      }
    },
    'mi-grupo-editar': function () { var g = S.groups.filter(function (x) { return x.id === S.grupoId; })[0]; modalGrupo(g); },
    'escuela-buscar': function () { buscarEscuelaGrupo(); },
    'escuela-quitar': function () { var g = borradorGrupo(); g.cct = ''; g.escuela = ''; modalGrupo(g); },
    'escuela-elegir': function (el) {
      var E = S.esc, e = (E.resultados || []).filter(function (x) { return x.cct === el.dataset.cct; })[0];
      E.abierto = false; if (e) E.volver(e);
    },
    'escuela-volver': function () { S.esc.abierto = false; S.esc.volver(null); },
    'escuela-solicitar': function (el) { S.esc.solicitar = el.dataset.v === '1'; pintarEscuelas(); },
    'solicitud-atender': function (el) {
      busy(el, api('atenderSolicitudEscuela', { id: el.dataset.id }), 'Marcada como atendida').then(function () { S.admin.solicitudes = null; render(); });
    },
    'cal-nuevo': function () {
      var L = S.admin.calendarios || [], ult = L[0], y = ult ? Number(ult.ciclo.slice(5)) : new Date().getFullYear();
      S.calEdit = { nuevo: true, ciclo: y + '-' + (y + 1), periodos: [{ nombre: 'T1' }, { nombre: 'T2' }, { nombre: 'T3' }], dias: [{}] };
      S.dirty = true; render(); window.scrollTo(0, 0);
    },
    'cal-editar': function (el) {
      var c = (S.admin.calendarios || []).filter(function (x) { return x.ciclo === el.dataset.v; })[0];
      if (!c) return;
      S.calEdit = { ciclo: c.ciclo, periodos: c.periodos || [], dias: rangosSinClase(c.sinClase || []) };
      render(); window.scrollTo(0, 0);
    },
    'cal-cancelar': function () { if (!confirmLeave()) return; S.calEdit = null; render(); },
    'cal-periodo-agregar': function () { document.getElementById('cal-periodos').insertAdjacentHTML('beforeend', calPeriodoRow({ nombre: 'T' + (document.querySelectorAll('.cal-periodo').length + 1) })); S.dirty = true; },
    'cal-dia-agregar': function () { document.getElementById('cal-dias').insertAdjacentHTML('beforeend', calDiaRow({})); S.dirty = true; },
    'cal-quitar': function (el) { el.closest('.card').remove(); S.dirty = true; },
    'cal-guardar': function (el) {
      var val = function (c, sel) { return c.querySelector(sel).value.trim(); };
      var periodos = Array.prototype.map.call(document.querySelectorAll('.cal-periodo'), function (c) { return { nombre: val(c, '.cp-nombre'), inicio: val(c, '.cp-inicio'), fin: val(c, '.cp-fin') }; })
        .filter(function (p) { return p.nombre || p.inicio || p.fin; });
      var dias = Array.prototype.map.call(document.querySelectorAll('.cal-dia'), function (c) { return { desde: val(c, '.cd-desde'), hasta: val(c, '.cd-hasta'), motivo: val(c, '.cd-motivo') }; })
        .filter(function (d) { return d.desde || d.motivo; });
      if (periodos.some(function (p) { return !p.nombre || !p.inicio || !p.fin; })) return toast('Cada periodo necesita nombre, inicio y fin', true);
      if (dias.some(function (d) { return !d.desde || !d.motivo; })) return toast('Cada día sin clase necesita fecha y motivo', true);
      var ciclo = S.calEdit.nuevo ? document.getElementById('cal-ciclo').value.trim() : S.calEdit.ciclo;
      busy(el, api('saveCalendario', { ciclo: ciclo, periodos: periodos, sinClase: dias })).then(function (r) {
        toast('Calendario ' + r.ciclo + ' guardado: ' + r.periodos + ' periodos y ' + r.diasSinClase + ' días sin clase');
        S.dirty = false; S.calEdit = null; S.admin.calendarios = null; render();
      });
    },
    'panel-actualizar': function () { S.admin.panel = null; render(); },
    'admin-sec': function (el) { if (!confirmLeave()) return; S.admin.sec = el.dataset.v || null; S.admin.solicitudes = null; S.admin.panel = null; S.calEdit = null; S.admin.calendarios = null; Hist.volver = !el.dataset.v; render(); window.scrollTo(0, 0); },
    'mat-agregar': function () { S.matEdit.push({ nombre: '', corto: '', activo: true }); S.dirty = true; render(); },
    'mat-mover': function (el) {
      var i = Number(el.dataset.i), j = i + Number(el.dataset.d), L = S.matEdit;
      if (j < 0 || j >= L.length) return;
      var t = L[i]; L[i] = L[j]; L[j] = t; S.dirty = true; render();
    },
    'formato-elegir': function (el) {
      var v = el.dataset.v;
      busy(el, api('saveGroup', { id: S.grupoId, formatoNombre: v }), 'Formato guardado: ' + FORMATOS[v].titulo.toLowerCase()).then(function () {
        S.elegirFormato = false; S.data.grupo.formatoNombre = v; render(); return loadGroups().then(refresh);
      });
    },
    'orden-lista': function (el) { guardarOrdenLista(el.dataset.v); render(); },
    'formato-cambiar': function () { S.elegirFormato = true; render(); },
    'formato-cancelar': function () { S.elegirFormato = false; render(); },
    'mat-quitar-nueva': function (el) { S.matEdit.splice(Number(el.dataset.i), 1); render(); },
    'mat-eliminar': async function (el) {
      var clave = el.dataset.clave;
      var m = S.data.materias.filter(function (x) { return x.clave === clave; })[0];
      if (!m) return;
      if (S.dirty && !(await Dlg.confirmar({ titulo: 'Tienes cambios sin guardar', texto: 'Los cambios en las materias se perderán.', no: 'Seguir editando', si: 'Continuar', peligro: true }))) return;
      var acts = S.data.actividades.filter(function (a) { return a.campo === clave; }).length;
      var exs = S.data.examenes.filter(function (x) { return x.campo === clave; }).length;
      var detalle = acts || exs ? 'Se borrarán también ' + acts + ' actividad(es) y ' + exs + ' examen(es) con todas sus calificaciones.' : 'No tiene trabajos ni exámenes capturados.';
      if (!(await Dlg.escribir({ titulo: 'Eliminar "' + m.nombre + '"', texto: detalle + ' No se puede deshacer.\n\nSi solo quieres que no aparezca, mejor desmarca "Visible".' }))) return;
      busy(el, api('deleteMateria', { grupoId: S.grupoId, clave: clave }), 'Materia eliminada').then(function () {
        S.dirty = false; S.matEdit = null; S.ex.key = null; S.carga.key = null; return refresh();
      });
    },
    'mat-guardar': function (el) {
      var L = S.matEdit.filter(function (m) { return m.clave || m.nombre.trim(); });
      busy(el, api('saveMaterias', { grupoId: S.grupoId, materias: L }), 'Materias guardadas').then(function () { S.dirty = false; S.matEdit = null; return refresh(); });
    },
    // Suplentes
    'sup-nuevo': function () { modalSuplencia(null); },
    'sup-abrir': function (el) { var x = S.sup && S.sup.data && S.sup.data.suplencias.filter(function (y) { return y.id === el.dataset.id; })[0]; if (x) modalSuplencia(x); },
    'sup-terminar': async function (el) {
      if (!(await Dlg.confirmar({ titulo: '¿Terminar este acceso?', texto: 'El suplente ya no podrá entrar. Lo que registró se queda.', no: 'Cancelar', si: 'Terminar acceso', peligro: true }))) return;
      busy(el, api('endSuplencia', { grupoId: S.grupoId, id: el.dataset.id }), 'Acceso terminado').then(function () { closeModal(); S.sup = null; render(); });
    },
    'sup-reset': async function (el) {
      if (!(await Dlg.confirmar({ titulo: '¿Darle una contraseña nueva?', texto: 'La anterior deja de servir.', no: 'Cancelar', si: 'Dar contraseña nueva' }))) return;
      var x = S.sup.data.suplencias.filter(function (y) { return y.id === el.dataset.id; })[0];
      busy(el, api('resetSuplente', { grupoId: S.grupoId, id: el.dataset.id })).then(function (r) { modalCredenciales(x.nombre, r.usuario, r.password, x.desde, x.hasta); });
    },
    'reco-reintentar': function () { S.reco = null; render(); },
    'reco-compartir': function () {
      var d = S.reco && S.reco.data; if (!d) return;
      var texto = 'Uso Sísifo para pasar lista y sacar calificaciones, y te lo recomiendo. Entra con mi enlace o escribe mi código ' + d.codigo + ': ' + d.enlace;
      var copiar = function () {
        var ok = function () { toast('Mensaje copiado'); };
        if (navigator.clipboard) navigator.clipboard.writeText(texto).then(ok, function () { Dlg.copiar({ titulo: 'Copia el mensaje', contenido: texto }); });
        else Dlg.copiar({ titulo: 'Copia el mensaje', contenido: texto });
      };
      if (navigator.share) navigator.share({ title: 'Sísifo', text: texto }).catch(function (e) { if (e && e.name !== 'AbortError') copiar(); });
      else copiar();
    },
    'reco-usar': function (el) {
      var inp = document.getElementById('reco-codigo'), c = inp ? inp.value.trim() : '';
      if (!c) return toast('Escribe el código', true);
      busy(el, api('usarRecomendacion', { codigo: c }).catch(function (e) { throw e.red ? new Error('Necesitas internet para esto') : e; }), 'Código registrado')
        .then(function () { S.reco = null; render(); }, function () {});
    },
    'sup-compartir': function () { navigator.share({ text: S.credTexto }).catch(function () {}); },
    'sup-copiar': function () {
      var ok = function () { toast('Mensaje copiado'); };
      var manual = function () { Dlg.copiar({ titulo: 'Copia el mensaje', contenido: S.credTexto }); };
      if (navigator.clipboard) navigator.clipboard.writeText(S.credTexto).then(ok, manual);
      else manual();
    },
    'grupo-editar': function (el) { modalGrupo(S.groups.filter(function (g) { return g.id === el.dataset.id; })[0]); },
    'periodo-elegir': async function () {
      var ps = S.data ? S.data.periodos : [], gid = S.grupoId;
      if (!ps.length) return;
      var v = await Dlg.elegir({ titulo: 'Elegir periodo', texto: 'Lo que ves en la app se muestra del periodo que elijas. Los que todavía no empiezan no se pueden elegir.',
        opciones: ps.map(function (p) { var futuro = p.inicio > today(); return { v: p.id, texto: p.nombre, actual: p.id === S.periodoId, desactivado: futuro, nota: futuro ? 'aún no' : p.id === S.periodoId ? 'actual' : '' }; }) });
      if (!v || v === S.periodoId) return;
      // tras el diálogo ya no hay acción en curso: se deja el destino para que confirmLeave() lo repita sin abrir otro selector
      var ir = function () { cambiarPeriodo(v, gid); };
      accionActual = ir; try { ir(); } finally { accionActual = null; }
    },
    'fecha-abrir': function (el) { if (window.Dlg) abrirCalendario(el.nextElementSibling); }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.type === 'checkbox') return; // se maneja en 'change'
    var fn = actions[el.dataset.act];
    if (fn) { e.preventDefault(); accionActual = function () { fn(el); }; try { fn(el); } finally { accionActual = null; } }
  });

  // ===================== Calendario propio =====================
  // Lista y Trabajos usan campoFecha() (botón + campo oculto). Los demás <input type="date"> quedan de solo lectura
  // y al tocarlos se abre el mismo calendario de Sísifo. En Lista y Trabajos no deja elegir fines de semana y marca los días con puntos de color (ver leyenda).
  function prepararFechas(raiz) {
    Array.prototype.forEach.call((raiz || document).querySelectorAll('input[type="date"]:not([data-cal])'), function (i) {
      i.readOnly = true; i.dataset.cal = '1'; i.setAttribute('inputmode', 'none');
    });
  }
  new MutationObserver(function () { prepararFechas(); }).observe(document.body, { childList: true, subtree: true });
  function abrirCalendario(inp) {
    if (inp.disabled || inp.dataset.abriendo) return;
    var ix = S.data ? Calc.indexar(S.data) : { asis: {}, sinClase: {} };
    var habil = function (f) { var d = new Date(f + 'T12:00:00').getDay(); return d !== 0 && d !== 6; };
    var lista = inp.dataset.change === 'asis-fecha', trab = inp.dataset.input === 'trab-fecha';
    var conLista = function (f) { return !!(ix.asis[f] && Object.keys(ix.asis[f]).length); };
    var conTrabajo = {};
    if (trab) S.data.actividades.forEach(function (a) { conTrabajo[a.fecha] = true; });
    var primeraLista = Object.keys(ix.asis).sort()[0]; // antes de este día no se marca en rojo
    // Punto de cada día: 'ok' verde, 'mal' rojo, 'libre' amarillo o '' sin marca.
    var marca = function (f) {
      if (!habil(f)) return '';
      if (ix.sinClase[f]) return 'libre';
      if (trab) return conTrabajo[f] ? 'ok' : '';
      if (conLista(f)) return 'ok';
      return primeraLista && f >= primeraLista && f <= today() && periodoDeFecha(f) ? 'mal' : '';
    };
    var punto = function (clase, texto) { return '<span><i class="' + clase + '"></i>' + texto + '</span>'; };
    var etiqueta = inp.closest('label, .field');
    inp.dataset.abriendo = '1';
    Dlg.fecha({
      valor: inp.value || null, min: inp.min || null, max: inp.max || null,
      titulo: etiqueta && etiqueta.querySelector('span') ? etiqueta.querySelector('span').textContent : (lista ? 'Día de la lista' : ''),
      permitido: lista ? habil : trab ? function (f) { return habil(f) && !ix.sinClase[f]; } : null,
      marca: lista || trab ? marca : null,
      leyenda: lista ? punto('ok', 'Con lista') + punto('mal', 'Sin lista') + punto('libre', 'Sin clases')
        : trab ? punto('ok', 'Con trabajos') + punto('libre', 'Sin clases') : '',
      borrable: !inp.required && !lista && !trab && /opcional/i.test(etiqueta ? etiqueta.textContent : '')
    }).then(function (f) {
      delete inp.dataset.abriendo;
      if (f == null || f === inp.value) return;
      inp.value = f;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  document.addEventListener('click', function (e) {
    var inp = e.target.closest && e.target.closest('input[type="date"]');
    if (inp && window.Dlg) { e.preventDefault(); abrirCalendario(inp); }
  }, true);
  document.addEventListener('keydown', function (e) {
    var inp = e.target;
    if (inp && inp.matches && inp.matches('input[type="date"]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirCalendario(inp); }
  }, true);

  function manejarCambio(e) {
    var k = e.target.dataset.change;
    if (e.target.dataset.act === 'mat-activo') { S.matEdit[Number(e.target.dataset.i)].activo = e.target.checked; S.dirty = true; render(); return; }
    if (k === 'sep-tareas') {
      // Encender: las tareas toman 10 puntos de Trabajos (o lo que haya). Apagar: su porcentaje vuelve a Trabajos. Siempre suma 100.
      var iT = document.getElementById('peso-tareas'), iW = document.getElementById('peso-trabajos');
      var vT = Number(iT.value) || 0, vW = Number(iW.value) || 0;
      if (e.target.checked) { var toma = Math.min(10, vW); iT.value = vT + toma; iW.value = vW - toma; }
      else { iW.value = vW + vT; iT.value = 0; }
      document.getElementById('campo-peso-tareas').hidden = !e.target.checked;
      document.querySelector('#campo-peso-trabajos span').textContent = (e.target.checked ? 'Trabajos' : 'Trabajos y tareas') + ' (%)';
      S.dirty = true; actualizarSumaPesos(); return;
    }
    if (k === 'esc-entidad') {
      var E = S.esc, ent = e.target.value, form = e.target.form;
      E.texto = form.texto.value; E.entidad = ent; E.municipio = '';
      if (!ent || E.municipios[ent]) { pintarEscuelas(); return; }
      api('filtrosEscuelas', { entidad: ent }).then(function (l) { E.municipios[ent] = l; if (E.abierto) pintarEscuelas(); }).catch(function (err) { toast(err.message, true); });
      return;
    }
    if (k === 'ex-materia') {
      if (!confirmLeave()) { e.target.value = S.ex.campo; return; }
      S.ex.campo = e.target.value; S.ex.key = null; render();
    } else if (k === 'asis-fecha') {
      if (!e.target.value) return;
      if (!confirmLeave()) { e.target.value = S.asis.fecha; return; }
      ensureAsis(e.target.value); render();
    }
  }
  document.addEventListener('change', function (e) {
    var t = e.target, v = t.value, marcado = t.checked;
    accionActual = function () { t.value = v; if (t.type === 'checkbox') t.checked = marcado; manejarCambio(e); };
    try { manejarCambio(e); } finally { accionActual = null; }
  });

  // Nombres de alumnos: solo letras, espacios, guion y apóstrofo (sin números)
  var NO_PERMITIDO_NOMBRE = /[^A-Za-zÀ-ÖØ-öø-ÿ\s'’-]/g;
  function limpiarNombre(s) { return String(s || '').replace(/[0-9]/g, '').replace(NO_PERMITIDO_NOMBRE, ' ').replace(/[ \t]+/g, ' ').replace(/^[ \t'’-]+|[ \t'’-]+$/gm, '').toUpperCase(); }
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id !== 'nuevos-alumnos' && !(t.name === 'nombre' && t.closest('#form-alumno'))) return;
    if (!/[^A-Za-zÀ-ÖØ-öø-ÿ\s'’-]/.test(t.value)) return;
    var pos = t.selectionStart, antes = t.value.length;
    t.value = t.value.replace(NO_PERMITIDO_NOMBRE, '');
    try { t.setSelectionRange(pos - (antes - t.value.length), pos - (antes - t.value.length)); } catch (err) { /* nada */ }
    toast('Los nombres solo pueden llevar letras');
  });

  // Inputs que no re-renderizan (para no perder el foco)
  document.addEventListener('input', function (e) {
    var t = e.target, k = t.dataset.input;
    if (!k) return;
    S.dirty = true;
    if (k === 'trab-titulo') S.trab.editing.titulo = t.value;
    else if (k === 'trab-fecha') {
      var Ef = S.trab.editing, eraFutura = Ef.tipo === 'tarea' && Ef.fecha > today();
      Ef.fecha = t.value; t.previousElementSibling.textContent = textoFecha(t.value);
      if (Ef.tipo === 'tarea' && (Ef.fecha > today()) !== eraFutura) render();   // cambia entre «se entrega después» y la lista de entregas
    }
    else if (k === 'trab-num') {
      var dig = t.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 2);
      if (dig !== t.value) t.value = dig;
      S.trab.editing.valores[t.dataset.id] = dig;
      var rs = document.querySelector('.trab-resumen b');
      if (rs) rs.textContent = Object.keys(S.trab.editing.valores).filter(function (q) { return S.trab.editing.valores[q] !== ''; }).length;
    }
    else if (k === 'trab-campo') S.trab.editing.campo = t.value;
    else if (k === 'ex-reactivos') S.ex.reactivos = t.value;
    else if (k === 'ex-aciertos') {
      S.ex.valores[t.dataset.id] = t.value;
      var r = Number(S.ex.reactivos), small = t.parentNode.querySelector('small');
      if (small) small.textContent = t.value === '' ? 'Faltó / sin capturar' : (r ? 'Calificación ' + fmt1(Number(t.value) / r * 10) : '');
    }
    else if (k === 'esp-nombre') { partesEdit(t.dataset.campo)[Number(t.dataset.i)].nombre = t.value; S.dirty = true; }
    else if (k === 'esp-peso') {
      var LP = partesEdit(t.dataset.campo); LP[Number(t.dataset.i)].peso = t.value; S.dirty = true;
      var sm = LP.reduce(function (s, x) { return s + (Number(x.peso) || 0); }, 0), el2 = document.getElementById('esp-suma-' + t.dataset.campo);
      if (el2) el2.textContent = 'Las partes suman ' + sm + '%; la materia conserva ' + Math.max(0, 100 - sm) + '%.';
    }
    else if (k === 'esp-nota') S.cal.esp.v[t.dataset.id] = t.value;
    else if (k === 'bol-nota') {
      S.cal.bol.v[t.dataset.id].nota = t.value;
      var cn = document.querySelector('.bol-avance b'), n = 0;
      document.querySelectorAll('select.bol-nota[data-calc="1"]').forEach(function (sl) { if (sl.value !== '') n++; });
      if (cn) cn.textContent = n;
    }
    else if (k === 'bol-obs') S.cal.bol.v[t.dataset.id].obs = t.value;
    else if (k === 'disc') S.disc.valores[t.dataset.id] = t.value;
    else if (k === 'pts') S.pts.valores[t.dataset.id] = t.value;
    else if (k === 'peso') actualizarSumaPesos();
    else if (k === 'carga') S.carga.valores[t.dataset.id] = t.value;
    else if (k === 'carga-total') S.carga.total = t.value;
    else if (k === 'mat-nombre') S.matEdit[Number(t.dataset.i)].nombre = t.value;
    else if (k === 'mat-corto') S.matEdit[Number(t.dataset.i)].corto = t.value;
  });

  // Enter en aciertos pasa al siguiente alumno
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.dataset || (e.target.dataset.input !== 'ex-aciertos' && e.target.dataset.input !== 'trab-num')) return;
    e.preventDefault();
    var next = document.querySelector('[data-input="' + e.target.dataset.input + '"][data-i="' + (Number(e.target.dataset.i) + 1) + '"]');
    if (next) next.focus(); else e.target.blur();
  });

  // ===================== Arranque =====================
  try {
    var saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (saved && saved.user) { S.user = saved.user; S.grupoId = saved.grupoId; }
  } catch (e) { /* ignorar */ }

  // Enlace de recomendación (?r=CODIGO): se guarda y se usa cuando entre una maestra o maestro
  (function () {
    var m = /[?&]r=([^&#]*)/.exec(location.search);
    if (!m) return;
    var c = '';
    try { c = decodeURIComponent(m[1]).toUpperCase().replace(/[\s-]/g, ''); } catch (e) { c = ''; }   // código mal escrito en la URL: se ignora
    if (/^[A-HJ-NP-Z2-9]{6}$/.test(c)) { try { localStorage.setItem(LS_RECO, c); } catch (e) { /* sin almacenamiento */ } }
    if (history.replaceState) history.replaceState(null, '', urlApp() + location.hash);
  })();

  // Regreso de Stripe (?pago=ok | ?pago=cancelado)
  var REGRESO_PAGO = (/[?&]pago=(ok|cancelado|portal)/.exec(location.search) || [])[1] || '';
  if (REGRESO_PAGO && history.replaceState) history.replaceState(null, '', urlApp());
  function avisoRegresoPago() {
    if (!REGRESO_PAGO || !S.user) return;
    var r = REGRESO_PAGO; REGRESO_PAGO = '';
    S.view = 'mas'; S.mas = 'suscripcion'; render();
    if (r === 'cancelado') return toast('No se hizo ningún cargo');
    if (r === 'portal') { api('me').then(function (u) { S.user = u; saveSession(); render(); }, function () {}); return; }
    toast('¡Gracias! Tu plan se activa en unos segundos.');
    // El aviso de Stripe llega al servidor unos segundos después del regreso
    [4000, 12000].forEach(function (ms) {
      setTimeout(function () { api('me').then(function (u) { S.user = u; saveSession(); if (S.mas === 'suscripcion') render(); }, function () {}); }, ms);
    });
  }

  // Enlaces de correo vencidos o ya usados
  if (HASH.error_description || HASH.error) {
    S.auth = 'entrar';
    setTimeout(function () { toast(/expired|invalid/i.test(HASH.error_description || '') ? 'El enlace ya venció o ya se usó. Pide uno nuevo.' : (HASH.error_description || 'El enlace no es válido'), true); }, 300);
    if (history.replaceState) history.replaceState(null, '', urlApp());
  }

  if (!sb) {
    render();
  } else {
    sb.auth.onAuthStateChange(function (evento, session) {
      if (evento === 'PASSWORD_RECOVERY') { S.auth = 'nueva'; S.token = session ? session.access_token : null; render(); }
      else if (evento === 'TOKEN_REFRESHED' && session) S.token = session.access_token;
      else if (evento === 'SIGNED_OUT' && S.user) { clearSession(); render(); }
    });
    $app.innerHTML = SPLASH;
    // Sin internet se entra con lo guardado en el celular (la sesión se renueva al volver la conexión)
    var arrancar = function () {
      return cargarCola().then(loadGroups).then(function () {
        saveSession(); render(); if (S.grupoId) loadGroupData(!!S.data);
        enviarCola(); avisoRegresoPago(); aplicarRecomendacionGuardada();
      });
    };
    var inicio = navigator.onLine === false && S.user ? Promise.resolve({ data: { session: null }, error: errorRed() }) : sesionConLimite(S.user ? 6000 : 30000);
    inicio.then(function (r) {
      var session = r.data && r.data.session;
      if (S.auth === 'nueva') return render();
      if (!session) {
        if (S.user && ((r.error && esErrorRed(r.error)) || navigator.onLine === false)) { S.modoLocal = true; Q.sinRed = true; return arrancar(); }
        clearSession(); return render();
      }
      S.token = session.access_token;
      var vieneDeCorreo = HASH.type === 'signup' || HASH.type === 'email_change' || HASH.type === 'magiclink';
      if (vieneDeCorreo && history.replaceState) history.replaceState(null, '', urlApp());
      if (S.user) { adelantarArranque(); render(); }
      return api('me').then(function (u) { S.user = u; }, function (e) { if (!(esErrorRed(e) && S.user)) throw e; Q.sinRed = true; })
        .then(arrancar)
        .then(function () {
          if (HASH.type === 'signup') toast('¡Listo! Tu correo quedó confirmado');
          if (HASH.type === 'email_change') toast('Tu correo quedó actualizado');
        });
    }).catch(function (e) { toast(e.message, true); if (!S.user) clearSession(); render(); });
  }
})();
