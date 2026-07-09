-- db/schema.sql

CREATE TYPE dificultad_ciudad AS ENUM ('facil', 'media', 'dificil');
CREATE TYPE estado_ciudad AS ENUM ('en_juego', 'conquistada', 'contenida');
CREATE TYPE tipo_sector AS ENUM ('residencial', 'industrial', 'militar', 'sanitario', 'comercial');
CREATE TYPE estado_sector AS ENUM ('libre', 'infectado', 'erradicado');
CREATE TYPE estado_horda AS ENUM ('activa', 'erradicada');
CREATE TYPE resultado_ataque AS ENUM ('victoria', 'derrota');

CREATE TABLE ciudad (
  id                  SERIAL PRIMARY KEY,
  nombre              VARCHAR(100) NOT NULL,
  descripcion         TEXT,
  total_sectores      INTEGER NOT NULL DEFAULT 0 CHECK (total_sectores >= 0),
  estado              estado_ciudad NOT NULL DEFAULT 'en_juego',
  fecha_inicio        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dificultad_global   dificultad_ciudad NOT NULL DEFAULT 'media',
  zombies_disponibles INTEGER NOT NULL DEFAULT 0 CHECK (zombies_disponibles >= 0)
);

CREATE TABLE sector (
  id                SERIAL PRIMARY KEY,
  ciudad_id         INTEGER NOT NULL,
  nombre            VARCHAR(100) NOT NULL,
  tipo              tipo_sector NOT NULL,
  nivel_resistencia INTEGER NOT NULL DEFAULT 1 CHECK (nivel_resistencia >= 1),
  estado            estado_sector NOT NULL DEFAULT 'libre',
  poblacion         INTEGER NOT NULL DEFAULT 0 CHECK (poblacion >= 0),
  genera_hordas     BOOLEAN NOT NULL DEFAULT FALSE,
  zombies_asignados INTEGER NOT NULL DEFAULT 0 CHECK (zombies_asignados >= 0),
  CONSTRAINT fk_sector_ciudad FOREIGN KEY (ciudad_id)
    REFERENCES ciudad(id) ON DELETE CASCADE
);

CREATE TABLE horda (
  id               SERIAL PRIMARY KEY,
  sector_origen_id INTEGER NOT NULL,
  nombre           VARCHAR(100) NOT NULL,
  nivel_infeccion  INTEGER NOT NULL CHECK (nivel_infeccion >= 0),
  cantidad_zombies INTEGER NOT NULL CHECK (cantidad_zombies >= 0),
  estado           estado_horda NOT NULL DEFAULT 'activa',
  fecha_creacion   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_horda_sector FOREIGN KEY (sector_origen_id)
    REFERENCES sector(id) ON DELETE CASCADE
);

CREATE TABLE ataque (
  id                           SERIAL PRIMARY KEY,
  horda_id                     INTEGER NOT NULL,
  sector_objetivo_id           INTEGER NOT NULL,
  fecha                        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resultado                    resultado_ataque NOT NULL,
  bajas_zombies                INTEGER NOT NULL DEFAULT 0 CHECK (bajas_zombies >= 0),
  nivel_resistencia_al_momento INTEGER NOT NULL CHECK (nivel_resistencia_al_momento >= 1),
  es_contraofensiva            BOOLEAN NOT NULL DEFAULT FALSE,
  notas                        VARCHAR(255),
  CONSTRAINT fk_ataque_horda FOREIGN KEY (horda_id)
    REFERENCES horda(id) ON DELETE CASCADE,
  CONSTRAINT fk_ataque_sector FOREIGN KEY (sector_objetivo_id)
    REFERENCES sector(id) ON DELETE CASCADE
);
