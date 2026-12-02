# Duo v2
Landing cinematografica (index.html) + app PWA (app.html) + backend (server/). Sin build en el cliente.

## Arquitectura
- domain.js: logica pura (balance, division, validacion, ops idempotentes). La usan servidor (require) y cliente (<script>): una sola fuente de verdad.
- server/: Fastify, API /api (households, join, state, sync). Persistencia tras server/src/repo.js (archivo JSON hoy; cambiar a Postgres = otro repo.js con el mismo contrato). Auth: codigo de invitacion (2 personas) + bearer token (hash sha256 en servidor).
- Cliente offline-first: toda mutacion pasa por dispatch() -> local + cola (outbox) -> POST /api/sync; el servidor devuelve el estado y el cliente lo adopta.
- Iconos: icons.js (generado: tools/build-icons.mjs, Lucide + Simple Icons) y brands/*.webp (22 logos chilenos, Commons y sitios oficiales). catalog.js = catalogo.

## Correr
cd server && npm i && PORT=3100 DATA_DIR=./data npm start  ->  http://127.0.0.1:3100/app.html   (tests: `npm test` desde la raiz, 75 ok)
Datos de prueba: `cd server && npm run seed` crea un hogar con Ana y 8 gastos y imprime el código (unirse como Tomás). Solo siembra si data/ esta vacio; data/ no va en git.
OJO: el puerto 3000 lo usa Metabase en esta maquina.

## Simulador (hecho)
- domain.js: escenario.set/del + baseDesdeEstado + simular (puro). Un escenario guarda solo deltas (ingresos, gastos, persona extra, compromisos a quitar); la base nunca se muta. Privado por defecto; el compartido lo ve la pareja pero solo el dueno lo edita/borra. UI: sim.js + vista #v-sim (entrada desde Plan). Plantillas (hijo, pareja, arriendo) = estimaciones editables.
- Tests: 46 ok (server/test/sim.test.js).

## Cierre de mes y tendencia (hecho)
- domain.js: tendencia(s,mes,6), cierreMes(s,mes), mesAnterior. cierre.js: barras de 6 meses en Resumen + cierre a pantalla completa (6 escenas scroll-snap; usa el mes anterior si tiene datos). Tests: 51 ok.

## Ambiente, categorias propias, edicion (hecho)
- ambiente.js: celebraciones (papelitos en canvas, 3 intensidades), hitos 25/50/75% de metas, numeros rojos (barra + cifras + fondo WebGL rojizo en modo marcado), alertas de tope al 80%/100%, vibracion. Config por dispositivo (localStorage duo2-amb) en Ajustes > Ambiente. Respeta prefers-reduced-motion.
- categorias.js + domain: cat.add/cat.del (hogar compartido, max 20, nombre unico). Edicion de gastos: gasto.edit, tocar un movimiento abre la hoja en modo edicion (pagos no se editan, solo se quitan).
- Tests: 55 ok.

## Rama `feat/modulos` (en desarrollo)
- `main` quedó guardado en `d15e40b` y marcado con el tag `duo-simple`; esta rama puede descartarse sin tocar esa línea base.
- Marco modular: cada módulo registra su slice y operaciones en `domain.js`; su visibilidad se configura por persona y los datos compartidos no se borran al ocultarlo.
- Navegación: Metas vive dentro de Plan; la cuarta pestaña es Más. Cine abre como mundo propio y Biblia queda anunciada, aún sin implementar.
- Cine v2: mundo propio adaptado al lenguaje oscuro de Dúo, con cartelera protagonista, tablero por estado, votos por persona, una sola elegida, calificación individual y sala sincronizada (espera a ambos, inicio compartido y temporizador). Búsqueda real de películas y series mediante TMDB, proxy/cache del servidor, posters y alta manual como fallback.
- Seguridad: servidor canoniza la persona en preferencias, ganas, calificación, autoría y estado listo de la sala; fija además la hora compartida de inicio. La llave TMDB permanece en el servidor. Al crear o unirse a un hogar se conservan/advierten los datos locales de Cine.
- Cache PWA `duo2-v12`; 75 tests pasan. Verificado en navegador móvil a 390x844 y escritorio a 1280x850, incluida búsqueda real en TMDB y la transición de sala en espera a función en vivo.

## Android (APK de prueba)
- Capacitor 9 con app id `com.irreboy.duo`, Android minSdk 26 y target/compile SDK 37. El cliente se empaqueta sin backend ni service worker; conserva localStorage y funcionamiento offline.
- Build reproducible: `npm run android:apk`. `tools/build-android-web.mjs` prepara los assets y `tools/build-android-assets.py` genera iconos/splash Dúo. JDK 21 y Android SDK están instalados localmente bajo `~/.local/share/`.
- APK debug verificado y firmado: `releases/Duo-0.2.0-debug.apk`. Esta compilación apunta al servidor de prueba LAN `http://192.168.100.115:3100`; Cine/TMDB y sync requieren que el PC esté encendido y el teléfono esté en la misma red.
- No se instaló todavía en un teléfono físico porque ADB no detectó dispositivos; la estructura, firma, manifest, paquete y contenido del APK sí fueron validados.

## Pendiente
- Orden acordado (siguiente): seguridad del token (rotar/revocar) + push; repo Postgres; modo individual (hogar de 1 persona, hoy se simula con B sin ingresos).
- Repo Postgres (migrar server/data/*.json). HTTPS + CORS restringido antes de exponer fuera de localhost.
- Auth: el token no expira ni se puede revocar; sin recuperacion si se pierde el dispositivo.
- Logos de marca: uso comercial exige revisar licencias/marcas; para uso interno ok.
- Probar en movil real (el navegador de pruebas va a ~0.3 fps). Imagenes generadas: Gemini free tier = limite 0.
