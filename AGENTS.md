# Reglas para agentes de IA — repo `sisifo` (web app, app.sisifo.mx)

Si trabajas desde la carpeta `Sisifo\` (la carpeta padre), lee primero `..\AGENTS.md` y `..\CONTEXTO.md`.
Este archivo solo agrega lo propio de este repo.

## Qué hay aquí
App web de una sola página, JavaScript sin framework, publicada con GitHub Pages en **app.sisifo.mx**.
La misma app va empaquetada dentro de las apps de iPhone y Android (repo `sisifo-movil`).

| Archivo | Qué hace |
|---|---|
| `app.js` | Toda la interfaz (~3,600 líneas). Está dividido en secciones `// ===== Nombre =====`. **No lo leas completo:** busca la sección que necesitas (ej. `Calendario propio`, `Asistencia`, `Sin conexión`). |
| `calc.js` | Cálculo de calificaciones. |
| `dialogos.js` | Ventanas propias (`Dlg`), incluido el calendario `Dlg.fecha`. |
| `graficas.js` | Gráficas en SVG. |
| `pegado.js` | Pegar listas de alumnos desde Excel. |
| `config.js` | URL de Supabase y llave **pública**. Nunca pongas aquí llaves secretas. |
| `styles.css` | Estilos (tema claro/oscuro con variables CSS). |
| `sw.js` | Service worker. |
| `index.html`, `aviso-privacidad.html`, `manifest.webmanifest`, `fuentes/`, `marca/`, `vendor/` | |

## Reglas propias de este repo
- **Hacer push a `main` publica en producción al instante** (lo usan maestros reales). Trabaja siempre en una rama `tarea/<nombre-corto>`. Solo Daniel une a `main`.
- En cada cambio de archivos de la app, sube el número de `CACHE` en `sw.js` (`sisifo-app-N` → `N+1`), o los maestros seguirán viendo la versión vieja.
- `NATIVO` en `app.js` indica que corre dentro de la app de tiendas. Cualquier cambio debe funcionar en los dos casos: navegador e iPhone/Android.
- Debe funcionar sin conexión: la captura se guarda en IndexedDB (`cola`) y se envía después. No rompas ese flujo.
- Textos de la interfaz en español de México, trato de "tú", lenguaje sencillo para maestras de primaria.
- Nombres de variables y funciones en español, como el código existente.
- No agregues frameworks, bundlers ni dependencias nuevas sin que Daniel lo apruebe.
- En pruebas y capturas de pantalla, solo nombres de alumnos inventados.

## Cómo probar
No hay paso de compilación: abre `index.html` con un servidor local (ej. `npx serve .`).
La app usa la API real de producción, así que **no captures datos de prueba en una cuenta real**. Pídele a Daniel una cuenta de prueba.
