-- db/schema.sql

CREATE TABLE ciudad (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  nombre              VARCHAR(100) NOT NULL,
  descripcion         TEXT,
  total_sectores      INT NOT NULL DEFAULT 0,
  estado              ENUM('en_juego','conquistada','contenida') NOT NULL DEFAULT 'en_juego',
  fecha_inicio        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dificultad_global   ENUM('facil','media','dificil') NOT NULL DEFAULT 'media',
  zombies_disponibles INT NOT NULL DEFAULT 0
);

CREATE TABLE sector (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  ciudad_id         INT NOT NULL,
  nombre            VARCHAR(100) NOT NULL,
  tipo              ENUM('residencial','industrial','militar','sanitario','comercial') NOT NULL,
  nivel_resistencia INT NOT NULL DEFAULT 1,
  estado            ENUM('libre','infectado','erradicado') NOT NULL DEFAULT 'libre',
  poblacion         INT NOT NULL DEFAULT 0,
  genera_hordas     BOOLEAN NOT NULL DEFAULT FALSE,
  zombies_asignados INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_sector_ciudad FOREIGN KEY (ciudad_id)
    REFERENCES ciudad(id) ON DELETE CASCADE
);

CREATE TABLE horda (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  sector_origen_id INT NOT NULL,
  nombre           VARCHAR(100) NOT NULL,
  nivel_infeccion  INT NOT NULL,
  cantidad_zombies INT NOT NULL,
  estado           ENUM('activa','erradicada') NOT NULL DEFAULT 'activa',
  fecha_creacion   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_horda_sector FOREIGN KEY (sector_origen_id)
    REFERENCES sector(id) ON DELETE CASCADE
);

CREATE TABLE ataque (
  id                           INT AUTO_INCREMENT PRIMARY KEY,
  horda_id                     INT NOT NULL,
  sector_objetivo_id           INT NOT NULL,
  fecha                        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resultado                    ENUM('victoria','derrota') NOT NULL,
  bajas_zombies                INT NOT NULL DEFAULT 0,
  nivel_resistencia_al_momento INT NOT NULL,
  es_contraofensiva            BOOLEAN NOT NULL DEFAULT FALSE,
  notas                        VARCHAR(255),
  CONSTRAINT fk_ataque_horda FOREIGN KEY (horda_id)
    REFERENCES horda(id) ON DELETE CASCADE,
  CONSTRAINT fk_ataque_sector FOREIGN KEY (sector_objetivo_id)
    REFERENCES sector(id) ON DELETE CASCADE
);