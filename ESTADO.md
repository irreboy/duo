# Duo v2
Landing cinematografica (index.html) + app PWA (app.html) + backend (server/). Sin build en el cliente.

## Arquitectura
- domain.js: logica pura (balance, division, validacion, ops idempotentes). La usan servidor (require) y cliente (<script>): una sola fuente de verdad.
- server/: Fastify, API /api (households, join, state, sync). Persistencia tras server/src/repo.js (archivo JSON hoy; cambiar a Postgres = otro repo.js con el mismo contrato). Auth: codigo de invitacion (2 personas) + bearer token (hash sha256 en servidor).
- Cliente offline-first: toda mutacion pasa por dispatch() -> local + cola (outbox) -> POST /api/sync; el servidor devuelve el estado y el cliente lo adopta.
- Iconos: icons.js (generado: tools/build-icons.mjs, Lucide + Simple Icons) y brands/*.webp (22 logos chilenos, Commons y sitios oficiales). catalog.js = catalogo.

## Correr
cd server && npm i && PORT=3100 DATA_DIR=./data npm start  ->  http://127.0.0.1:3100/app.html   (tests: npm test, 19 ok)
Datos de prueba: `cd server && npm run seed` crea un hogar con Ana y 8 gastos y imprime el código (unirse como Tomás). Solo siembra si data/ esta vacio; data/ no va en git.
OJO: el puerto 3000 lo usa Metabase en esta maquina.

## Pendiente
- Repo Postgres (migrar server/data/*.json). HTTPS + CORS restringido antes de exponer fuera de localhost.
- Auth: el token no expira ni se puede revocar; sin recuperacion si se pierde el dispositivo.
- Logos de marca: uso comercial exige revisar licencias/marcas; para uso interno ok.
- Probar en movil real (el navegador de pruebas va a ~0.3 fps). Imagenes generadas: Gemini free tier = limite 0.
