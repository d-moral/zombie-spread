# ZombieSpread

ZombieSpread es un juego web de estrategia donde el jugador controla una
infección zombie para conquistar ciudades divididas en sectores.

El frontend es estático y consume una API REST. El backend concentra la lógica
de juego y persiste el estado en PostgreSQL.

El proyecto fue desarrollado como Trabajo Práctico de Introducción al
Desarrollo de Software.

## Índice

- [Stack](#stack)
- [Requisitos de la consigna](#requisitos-de-la-consigna)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Configuración](#configuración)
- [Levantar con Docker Compose](#levantar-con-docker-compose)
- [Levantar servicios por separado](#levantar-servicios-por-separado)
- [Páginas del frontend](#páginas-del-frontend)
- [Reglas principales del juego](#reglas-principales-del-juego)
- [Admin CRUD](#admin-crud)
- [Endpoints principales](#endpoints-principales)
- [Datos de prueba](#datos-de-prueba)
- [Tests](#tests)
- [Capturas de pantalla](#capturas-de-pantalla)
- [Uso de inteligencia artificial](#uso-de-inteligencia-artificial)
- [Mejoras futuras](#mejoras-futuras)

## Stack

- Frontend: HTML, CSS y JavaScript vanilla.
- Backend: Node.js + Express.
- Base de datos: PostgreSQL.
- Infraestructura local: Docker Compose.
- Testing backend: `node:test`.

## Requisitos de la consigna

- API REST en backend.
  - Cumplido con Express en `backend/`.
- Frontend estático CSR.
  - Cumplido con HTML, CSS y JavaScript en `frontend/`.
- Al menos tres páginas.
  - Cumplido con `index`, `ciudad`, `historial` y `admin`.
- Al menos tres entidades con cinco campos.
  - Cumplido con Ciudad, Sector, Horda y Ataque.
- Relaciones con foreign keys.
  - Sector pertenece a Ciudad.
  - Horda pertenece a Sector.
  - Ataque referencia Horda y Sector.
- CRUD completo accesible desde frontend.
  - Cumplido desde `admin.html`.
- Docker Compose.
  - Cumplido con servicios `db`, `backend` y `frontend`.
- Levantar frontend y backend por separado.
  - Cumplido mediante `docker compose up <servicio>`.
- README con configuración, descripción y capturas.
  - Configuración y descripción incluidas.
  - Capturas pendientes en una sección específica.
- Desarrollo incremental con Git.
  - Se trabajó con commits atómicos y mensajes descriptivos
    (con conventional commits)
  - Se trabajó con branches para el desarrollo de nuevas funcionalidades
    y pull requests para la revisión de código.
  - Los pull requests fueron revisados y aprobados por al menos un (1)
    compañero del grupo

## Estructura del proyecto

```txt
backend/   API REST, rutas, controllers, motor de juego y tests
db/        schema.sql y seed.sql para PostgreSQL
docs/      consigna, planificación, guías y capturas pendientes
frontend/  HTML/CSS/JS estático servido por nginx en Docker
```

Archivos importantes:

```txt
backend/src/index.js                 Configuración principal de Express
backend/src/controllers/*.js         CRUD y endpoints de juego
backend/src/services/motor.js        Reglas del motor de ZombieSpread
backend/test/motor.test.js           Tests del motor de juego
db/schema.sql                        Tablas, enums, checks y foreign keys
db/seed.sql                          Datos iniciales jugables
frontend/js/api.js                   Cliente API del frontend
frontend/js/ciudad.js                Pantalla principal de juego
frontend/js/admin.js                 CRUD administrativo
```

## Configuración

Crear un archivo `.env` en la raíz del proyecto:

```env
DB_NAME=zombiespread
DB_USER=zombie
DB_PASSWORD=zombie
```

Docker Compose usa esas variables para crear PostgreSQL y construir la
conexión del backend:

```txt
postgres://${DB_USER}:${DB_PASSWORD}@db:5432/${DB_NAME}
```

## Levantar con Docker Compose

Primera vez, o después de cambiar Dockerfile o código copiado dentro de las
imágenes:

```bash
docker compose up --build
```

Si las imágenes ya están construidas:

```bash
docker compose up
```

URLs locales:

```txt
Frontend: http://localhost:8080
Backend:  http://localhost:3000
API:      http://localhost:3000/api
```

### Reiniciar la base desde cero

PostgreSQL ejecuta `db/schema.sql` y `db/seed.sql` solo cuando inicializa una
base vacía.

Si se modifican esos archivos y se quieren recrear los datos:

```bash
docker compose down -v
docker compose up --build
```

> Nota: el volumen usa `db_data:/var/lib/postgresql`.
> Esa ruta es compatible con la imagen PostgreSQL 18 usada por el proyecto.

## Levantar servicios por separado

El `docker-compose.yml` tiene `depends_on` para facilitar el arranque completo.
Aun así, los servicios también se pueden levantar individualmente.

```bash
# Base de datos
docker compose up -d db

# Backend
docker compose up -d backend

# Frontend
docker compose up -d frontend
```

`depends_on` indica orden de arranque entre contenedores. No impide levantar
cada servicio por separado.

Si el frontend no refleja cambios recientes, reconstruirlo:

```bash
docker compose up --build -d frontend
```

Luego hacer refresh fuerte en el navegador:

```txt
Ctrl + Shift + R
```

## Páginas del frontend

- `index.html`
  - Lista ciudades desde la API.
  - Permite entrar con el botón `Invadir esta ciudad`.
- `ciudad.html?ciudad=<id>`
  - Muestra estado de ciudad.
  - Muestra sectores libres y sectores dominados.
  - Permite atacar y redistribuir defensa.
- `historial.html`
  - Muestra ataques registrados.
  - Muestra resultados y contraofensivas.
- `admin.html`
  - Permite administrar ciudades, sectores, hordas y ataques.

`ciudad.html` requiere el query param `?ciudad=<id>`.

Si se abre sin ciudad seleccionada, muestra un mensaje para volver al inicio.

## Reglas principales del juego

### Conceptos

- Ciudad
  - Escenario completo con sectores, hordas y reserva zombie.
- Sector
  - Zona dentro de una ciudad.
  - Puede estar `libre` o `infectado`.
- Horda
  - Grupo móvil de zombies que puede atacar sectores libres.
- Ataque
  - Registro histórico de una acción ofensiva o contraofensiva.
- `zombies_disponibles`
  - Reserva libre de zombies de la ciudad.
- `zombies_asignados`
  - Zombies defendiendo un sector infectado.

### Ataque ponderado

El backend decide el resultado del ataque. El frontend no calcula victorias.

```txt
poder_ataque = nivel_infeccion_horda * zombies_enviados
poder_defensa = nivel_resistencia_sector * sqrt(max(1, poblacion_sector))
```

Hay victoria cuando:

```txt
poder_ataque >= poder_defensa
```

Esto evita cualquier conquista sin sentido.
Por ejemplo, impide ganar una zona con mucha población enviando un solo zombie.

### Victoria

Si el ataque gana:

- el sector pasa a `infectado`;
- la población del sector pasa a `0`;
- se registra el ataque como `victoria`;
- se puede crear una nueva horda desde el sector conquistado;
- se recalcula el estado de la ciudad.

### Derrota parcial

Si el ataque pierde:

- mueren solo los zombies enviados;
- la horda conserva los zombies que no participaron;
- la horda queda `activa` si todavía tiene zombies;
- la horda queda `erradicada` solo si perdió enviando todos sus zombies;
- el sector conserva su estado.

### Regla de tipos

Solo se puede atacar un sector cuyo tipo ya exista entre los sectores
infectados de la ciudad.

Ejemplo: si la ciudad solo tiene infectado un sector `comercial`, quedan
bloqueados los sectores de otros tipos.

En la UI esos sectores siguen visibles, pero deshabilitados con un mensaje:

```txt
Bloqueado: necesitás dominar un sector sanitario antes.
```

### Defensa y redistribución

Los sectores infectados pueden tener defensa:

```txt
zombies_asignados
```

La pantalla de ciudad permite mover zombies entre la reserva y la defensa:

```txt
POST /api/ciudades/:id/redistribuir
```

Body:

```json
{ "sectorId": 1, "cantidad": 5 }
```

Reglas:

- `cantidad > 0`
  - Asigna zombies desde `ciudad.zombies_disponibles` hacia el sector.
- `cantidad < 0`
  - Retira zombies del sector y los devuelve a la reserva.

### Contraofensiva

Si un ataque usa más del 80% de los zombies móviles disponibles, los civiles
pueden lanzar una contraofensiva. La lógica es que como se quedan desprotegidos
porque atacan con todo y no dejan zombies para defender luego atacan el sector
infectado menos defendido.

La contraofensiva:

- apunta al sector infectado menos defendido;
- no golpea el sector recién conquistado;
- reduce `zombies_asignados`;
- si la defensa llega a `0`, el sector vuelve a `libre`.

### Estados de ciudad

- `en_juego`
  - La ciudad todavía tiene conflicto activo.
- `conquistada`
  - Todos los sectores están infectados.
- `contenida`
  - No quedan hordas activas ni sectores infectados.

## Admin CRUD

`admin.html` permite administrar:

- ciudades;
- sectores;
- hordas;
- ataques.

El paginado del Admin usa query params:

```txt
GET /api/sectores?page=1&limit=5
```

Cuando se usa paginado, el backend responde:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 5,
    "total": 63,
    "totalPages": 13
  }
}
```

Sin `page` ni `limit`, los endpoints mantienen compatibilidad y devuelven el
array completo.

## Endpoints principales

### CRUD

```txt
GET    /api/ciudades
GET    /api/ciudades/:id
POST   /api/ciudades
PUT    /api/ciudades/:id
DELETE /api/ciudades/:id

GET    /api/sectores
GET    /api/sectores/:id
POST   /api/sectores
PUT    /api/sectores/:id
DELETE /api/sectores/:id

GET    /api/hordas
GET    /api/hordas/:id
POST   /api/hordas
PUT    /api/hordas/:id
DELETE /api/hordas/:id

GET    /api/ataques
GET    /api/ataques/:id
POST   /api/ataques
PUT    /api/ataques/:id
DELETE /api/ataques/:id
```

### Juego

```txt
GET  /api/ciudades/:id/estado
POST /api/ciudades/:id/atacar
POST /api/ciudades/:id/redistribuir
```

### Ejemplos con `curl`

Consultar ciudades:

```bash
curl http://localhost:3000/api/ciudades
```

Consultar estado de una ciudad:

```bash
curl http://localhost:3000/api/ciudades/1/estado
```

Resolver un ataque:

```bash
curl -X POST http://localhost:3000/api/ciudades/1/atacar \
  -H "Content-Type: application/json" \
  -d '{"hordaId":1,"sectorObjetivoId":6,"cantidadZombies":5}'
```

Redistribuir defensa:

```bash
curl -X POST http://localhost:3000/api/ciudades/1/redistribuir \
  -H "Content-Type: application/json" \
  -d '{"sectorId":1,"cantidad":5}'
```

## Datos de prueba

El seed deja escenarios para probar reglas del juego.

- Victoria
  - Nueva York.
  - Atacar `Escuela` con `Manhattan Cero`.
  - Usar 5 o más zombies.
- Derrota
  - Nueva York.
  - Atacar `Escuela` con 1 zombie.
- Defensa alta
  - Nueva York.
  - Atacar `Hospital militar`.
  - Requiere más poder por población y resistencia.
- Tipo bloqueado
  - El Cairo.
  - Intentar atacar sectores no comerciales con `Arena Negra`.
- Contraofensiva
  - El Cairo.
  - Atacar `Zona arqueológica` con `Arena Negra`.
  - Usar 81 o más zombies.
- Redistribución
  - Nueva York.
  - En un sector dominado, asignar o retirar defensa.

Recordar reiniciar el volumen si se modifica `db/seed.sql`:

```bash
docker compose down -v
docker compose up --build
```

## Tests

Ejecutar tests del motor:

```bash
cd backend
npm test
```

Los tests cubren:

- cálculo de poder de ataque y defensa;
- victoria por empate o superación de poder;
- derrota parcial;
- erradicación de horda;
- rechazo de cantidades inválidas;
- rechazo de horda erradicada;
- rechazo de ataques por tipo no permitido;
- contraofensiva;
- sector recuperado por contraofensiva;
- ciudad conquistada;
- ciudad contenida.

## Capturas de pantalla

La consigna pide capturas de funcionamiento. Todavía faltan adjuntarlas.

Ubicación a colocar:

```txt
docs/screenshots/
```

Capturas pendientes:

- [ ] `docs/screenshots/01-index.png`
  - Inicio y lista de ciudades.
- [ ] `docs/screenshots/02-ciudad.png`
  - Pantalla de ciudad con sectores.
- [ ] `docs/screenshots/03-ataque.png`
  - Resultado de un ataque.
- [ ] `docs/screenshots/04-historial.png`
  - Historial de ataques.
- [ ] `docs/screenshots/05-admin.png`
  - CRUD administrativo.
- [ ] `docs/screenshots/06-admin-paginado.png`
  - Paginado del Admin.

Cuando estén agregadas, se pueden insertar acá:

```md
![Inicio](docs/screenshots/01-index.png)
![Ciudad](docs/screenshots/02-ciudad.png)
![Ataque](docs/screenshots/03-ataque.png)
![Historial](docs/screenshots/04-historial.png)
![Admin](docs/screenshots/05-admin.png)
![Admin paginado](docs/screenshots/06-admin-paginado.png)
```
