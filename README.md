# Duo

Gastos compartidos para parejas: quién le debe a quién, presupuesto por categoría, gastos fijos, metas y un simulador de escenarios ("¿y si nos cambiamos de casa?"). Es una PWA que funciona sin conexión y sincroniza con el servidor cuando vuelve la red.

<p>
  <img src="docs/balance.jpg" alt="Balance" width="240">
  <img src="docs/movimientos.jpg" alt="Movimientos" width="240">
  <img src="docs/plan.jpg" alt="Plan y presupuesto" width="240">
</p>

## Qué tiene de interesante

- **Offline-first.** Toda mutación pasa por `dispatch()`: se aplica en local, entra a una cola (outbox) y se envía a `POST /api/sync`. Las operaciones son idempotentes, así que reintentar no duplica gastos.
- **Un solo dominio.** `domain.js` contiene la lógica pura (balance, división proporcional, validación, simulador, cierre de mes). La usan el servidor (`require`) y el cliente (`<script>`): una sola fuente de verdad.
- **Hogar de dos personas.** Código de invitación y token bearer; el servidor solo guarda el hash SHA-256 del token.
- **Persistencia intercambiable.** `server/src/repo.js` guarda en un archivo JSON; pasar a PostgreSQL es escribir otro `repo.js` con el mismo contrato.
- **Sin build en el cliente.** HTML, CSS y JavaScript servidos tal cual, con service worker propio.
- **55 pruebas** con el runner nativo de Node (`node --test`).

## Stack

JavaScript · Fastify 5 · Service Worker · Node.js ≥ 20

## Correr en local

```bash
cd server
npm install
npm run seed                       # crea un hogar de prueba e imprime el código de invitación
PORT=3100 DATA_DIR=./data npm start
# abrir http://127.0.0.1:3100/app.html
```

Pruebas:

```bash
cd server && npm test
```

## Estructura

| Ruta | Qué es |
|---|---|
| `domain.js` | Lógica de negocio pura, compartida por cliente y servidor |
| `app.html`, `app.js`, `app.css` | La PWA |
| `sim.js`, `cierre.js`, `ambiente.js` | Simulador de escenarios, cierre de mes y celebraciones |
| `sw.js` | Service worker (caché y modo sin conexión) |
| `server/` | API Fastify, persistencia y pruebas |
| `brands/` | 22 logos de comercios chilenos para reconocer gastos de un vistazo |

---

Hecho por [Juan David Prada](https://irreboy.github.io/Portafolio/) · [LinkedIn](https://www.linkedin.com/in/juanpradab)
