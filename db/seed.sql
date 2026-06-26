-- db/seed.sql

INSERT INTO ciudad (nombre, descripcion, total_sectores, dificultad_global, zombies_disponibles)
VALUES
  ('Buenos Aires', 'Ciudad de los Porteños', 5, 'dificil', 120),
  ('Rosario',      'Ciudad industrial del interior', 3, 'media', 60);

INSERT INTO sector (ciudad_id, nombre, tipo, nivel_resistencia, estado, poblacion, genera_hordas, zombies_asignados)
VALUES
  (1, 'Palermo Hollywood',     'residencial', 2, 'infectado', 2000, TRUE,  30),
  (1, 'La Boca',     'comercial',   1, 'libre',     40000, FALSE,  0),
  (1, 'Constitución','comercial', 3, 'infectado',     10000, TRUE,  15),
  (1, 'Retiro',      'militar',     4, 'libre',      5000, FALSE,  0),
  (1, 'Recoleta',    'sanitario',   2, 'libre',     60000, FALSE,  0),
  (2, 'Centro',      'comercial',   2, 'infectado', 50000, TRUE,  20),
  (2, 'Puerto Norte','industrial',  3, 'libre',     20000, FALSE,  0),
  (2, 'Fisherton',   'residencial', 1, 'libre',     35000, FALSE,  0);

INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado)
VALUES
  (1, 'Gallinas',  3, 50, 'activa'),
  (1, 'Bosteros',  2, 30, 'activa'),
  (6, 'Caballo de Troya', 2, 20, 'activa');