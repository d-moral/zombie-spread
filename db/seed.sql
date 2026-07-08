-- db/seed.sql

INSERT INTO ciudad (nombre, descripcion, total_sectores, dificultad_global, zombies_disponibles)
VALUES
  ('Nueva York',    'Metrópolis densa con zonas verticales y alto riesgo de contención.', 5, 'media',   120),
  ('Paris',         'Capital turística con barrios históricos difíciles de aislar.',       5, 'facil',    90),
  ('Buenos Aires',  'Ciudad extensa con barrios comerciales, sanitarios y residenciales.', 5, 'dificil', 140),
  ('Tokio',         'Ciudad hiperconectada con focos de infección muy veloces.',           5, 'dificil', 160),
  ('Estambul',      'Ciudad puente entre regiones, ideal para expansión por sectores.',    5, 'media',   110),
  ('El Cairo',      'Ciudad calurosa con resistencia civil dispersa.',                     5, 'facil',    80);

INSERT INTO sector (ciudad_id, nombre, tipo, nivel_resistencia, estado, poblacion, genera_hordas, zombies_asignados)
VALUES
  (1, 'Laboratorio',              'sanitario',   2, 'infectado', 0,    TRUE,  25),
  (1, 'Escuela',                  'residencial', 2, 'libre',     120,  FALSE, 0),
  (1, 'Depósito de suministros',  'industrial',  3, 'libre',     180,  FALSE, 0),
  (1, 'Subte A',                  'comercial',   4, 'libre',     210,  FALSE, 0),
  (1, 'Hospital',                 'sanitario',   5, 'libre',     260,  FALSE, 0),

  (2, 'Catacumbas',               'sanitario',   2, 'infectado', 0,    TRUE,  20),
  (2, 'Museo central',            'comercial',   2, 'libre',     150,  FALSE, 0),
  (2, 'Estación norte',           'industrial',  3, 'libre',     190,  FALSE, 0),
  (2, 'Barrio latino',            'residencial', 3, 'libre',     230,  FALSE, 0),
  (2, 'Base de gendarmería',      'militar',     4, 'libre',     280,  FALSE, 0),

  (3, 'Palermo Hollywood',        'residencial', 2, 'infectado', 0,    TRUE,  30),
  (3, 'La Boca',                  'comercial',   2, 'libre',     240,  FALSE, 0),
  (3, 'Constitución',             'comercial',   3, 'libre',     210,  FALSE, 0),
  (3, 'Retiro',                   'militar',     4, 'libre',     180,  FALSE, 0),
  (3, 'Recoleta',                 'sanitario',   3, 'libre',     260,  FALSE, 0),

  (4, 'Cruce Shibuya',            'comercial',   3, 'infectado', 0,    TRUE,  35),
  (4, 'Distrito médico',          'sanitario',   4, 'libre',     300,  FALSE, 0),
  (4, 'Línea Yamanote',           'industrial',  4, 'libre',     260,  FALSE, 0),
  (4, 'Torre de control',         'militar',     5, 'libre',     220,  FALSE, 0),
  (4, 'Barrio residencial',       'residencial', 3, 'libre',     320,  FALSE, 0),

  (5, 'Puerto viejo',             'industrial',  2, 'infectado', 0,    TRUE,  25),
  (5, 'Gran bazar',               'comercial',   3, 'libre',     230,  FALSE, 0),
  (5, 'Distrito histórico',       'residencial', 3, 'libre',     260,  FALSE, 0),
  (5, 'Clínica central',          'sanitario',   4, 'libre',     210,  FALSE, 0),
  (5, 'Puesto militar',           'militar',     4, 'libre',     180,  FALSE, 0),

  (6, 'Mercado nocturno',         'comercial',   2, 'infectado', 0,    TRUE,  18),
  (6, 'Zona arqueológica',        'residencial', 2, 'libre',     170,  FALSE, 0),
  (6, 'Central eléctrica',        'industrial',  3, 'libre',     210,  FALSE, 0),
  (6, 'Hospital de campaña',      'sanitario',   4, 'libre',     240,  FALSE, 0),
  (6, 'Cuartel del desierto',     'militar',     4, 'libre',     190,  FALSE, 0);

INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado)
VALUES
  (1,  'Manhattan Cero',       3, 50, 'activa'),
  (6,  'Catacumbas Rojas',     2, 35, 'activa'),
  (11, 'Los Infectados',       3, 55, 'activa'),
  (16, 'Shibuya Rabiosa',      4, 65, 'activa'),
  (21, 'Horda del Bósforo',    3, 45, 'activa'),
  (26, 'Arena Negra',          2, 30, 'activa');
