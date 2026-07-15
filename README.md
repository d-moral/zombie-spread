## Trabajo Práctico - Introducción al Desarrollo de Software - ZombieSpread

ZombieSpread es un juego web de estrategia donde el usuario controla una infección zombie para conquistar una ciudad dividida en sectores.

- El frontend es estático y consume una API REST.
- El backend concentra la lógica de negocio y persiste el estado en PostgreSQL.

## Stack

- Frontend: HTML, CSS y JavaScript vanilla (CSR).
- Backend: Node.js + Express.
- Base de datos: PostgreSQL.
- Infraestructura local: Docker Compose.

## Estructura principal

```txt
backend/   API REST, controllers, rutas, motor de juego y tests
db/        schema.sql y seed.sql para PostgreSQL
frontend/  HTML/CSS/JS estático servido por nginx
```

## Requisitos cubiertos

- API REST en backend.
- Frontend estático CSR con varias páginas:
  - `index.html`
  - `ciudad.html`
  - `historial.html`
  - `admin.html`
- 4 entidades persistidas:
  - Ciudad
  - Sector
  - Horda
  - Ataque
- CRUD completo por entidad desde `admin.html`.
- Motor de juego en backend:
  - resolución de ataques;
  - victoria/derrota;
  - contraofensiva;
  - recuperación de sectores si una contraofensiva los deja sin defensa;
  - actualización de ciudad, sector, horda y ataque;
  - estados de ciudad.
- Docker Compose con servicios separados para DB, backend y frontend.

## Variables de entorno

Crear un archivo `.env` en la raíz:

```env
DB_NAME=zombiespread
DB_USER=zombie
DB_PASSWORD=zombie
```

Docker Compose usa esas variables para levantar PostgreSQL y construir `DATABASE_URL` del backend.

## Levantar con Docker

Primera vez o después de cambiar Dockerfile/código copiado a imagen:

```bash
docker compose up --build
```

Si ya están construidas las imágenes y solo querés levantar el proyecto:

```bash
docker compose up
```

URLs:

```txt
Frontend: http://localhost:8080
Backend:  http://localhost:3000
API:      http://localhost:3000/api
```

### Reiniciar la base desde cero

PostgreSQL ejecuta `db/schema.sql` y `db/seed.sql` solo cuando inicializa una base vacía. Si cambiás esos archivos y querés recrear los datos:

```bash
docker compose down -v
docker compose up --build
```

## Defensa de sectores

Los sectores infectados pueden tener zombies asignados como defensa (`zombies_asignados`). Esa defensa protege la zona frente a contraofensivas civiles.

En `ciudad.html`, cada zona dominada permite:

- **Asignar** zombies desde la reserva libre de la ciudad (`ciudad.zombies_disponibles`) hacia la defensa del sector.
- **Retirar** zombies desde la defensa del sector y devolverlos a la reserva libre de la ciudad.

La acción usa:

```txt
POST /api/ciudades/:id/redistribuir
```

Body:

```json
{ "sectorId": 1, "cantidad": 5 }
```

`cantidad > 0` asigna defensa. `cantidad < 0` retira defensa.

## Regla de defensa y contraofensiva

Si un ataque usa más del 80% de los zombies totales de la ciudad, los civiles lanzan una contraofensiva contra el sector infectado menos defendido.

La contraofensiva baja `zombies_asignados`. Si la defensa llega a `0`, el sector vuelve a estado `libre`, porque los civiles recuperaron esa zona y se puede volver a disputar desde la UI.

## Probar API manualmente

```bash
curl http://localhost:3000/api/ciudades
curl http://localhost:3000/api/ciudades/1/estado
```

Resolver un ataque:

```bash
curl -X POST http://localhost:3000/api/ciudades/1/atacar \
  -H "Content-Type: application/json" \
  -d '{"hordaId":1,"sectorObjetivoId":6,"cantidadZombies":5}'
```

## Regla de tipos en la UI

El backend solo permite atacar sectores cuyo tipo ya exista entre los sectores infectados de la ciudad. Por ejemplo: si solo tenés infectado un sector `comercial`, los sectores `sanitario`, `industrial`, `residencial` y `militar` quedan bloqueados.

`ciudad.html` muestra esos sectores libres igual, pero deshabilitados y con un mensaje como:

```txt
Bloqueado: necesitás dominar un sector sanitario antes.
```

