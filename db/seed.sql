-- db/seed.sql
-- Datos demo para una base fresca inicializada por Docker Compose.
-- Las primeras cinco ciudades arrancan con un foco infectado de cada tipo para
-- poder jugar una conquista completa. El Cairo queda como escenario de prueba:
-- permite validar contraofensiva y ataques bloqueados por tipo de sector.
--
-- Casos manuales pensados para probar:
--   1. Nueva York + Escuela + Manhattan Cero + 1 zombie  => derrota por baja cantidad.
--   2. Nueva York + Escuela + Manhattan Cero + 5 zombies  => victoria ponderada.
--   3. Nueva York + Hospital militar + Manhattan Cero + 5 zombies => derrota por defensa alta.
--   4. Nueva York + Hospital militar + Manhattan Cero + 20 zombies => victoria si se quiere probar suficiente fuerza.
--   5. El Cairo + sector no comercial + Arena Negra => rechazo por tipo no infectado.
--   6. El Cairo + Zona arqueológica + Arena Negra + 81 zombies => victoria + contraofensiva.

INSERT INTO ciudad (nombre, descripcion, total_sectores, dificultad_global, zombies_disponibles)
VALUES
  -- Ciudad 1: caso principal para probar ataque ponderado con la misma horda.
  ('Nueva York',    'Metrópolis densa con zonas verticales y alto riesgo de contención.', 10, 'media',   120),
  -- Ciudades 2 a 5: partidas completas normales; tienen focos infectados de todos los tipos.
  ('Paris',         'Capital turística con barrios históricos difíciles de aislar.',       10, 'facil',    90),
  ('Buenos Aires',  'Ciudad extensa con barrios comerciales, sanitarios y residenciales.', 10, 'dificil', 140),
  ('Tokio',         'Ciudad hiperconectada con focos de infección muy veloces.',           10, 'dificil', 160),
  ('Estambul',      'Ciudad puente entre regiones, ideal para expansión por sectores.',    10, 'media',   110),
  -- Ciudad 6: laboratorio de casos borde; no tiene zombies disponibles fuera de hordas.
  ('El Cairo',      'Escenario de pruebas: permite validar contraofensiva y tipos bloqueados.', 10, 'facil', 0);

INSERT INTO sector (ciudad_id, nombre, tipo, nivel_resistencia, estado, poblacion, genera_hordas, zombies_asignados)
VALUES
  -- Nueva York: los primeros 5 sectores habilitan todos los tipos.
  -- Escuela: defensa ~= 2 * sqrt(120) = 21.9; con Manhattan Cero nivel 5 gana desde 5 zombies y pierde con 1.
  -- Hospital militar: defensa ~= 6 * sqrt(260) = 96.7; con 5 zombies pierde, con 20 gana.
  (1, 'Laboratorio',              'sanitario',   2, 'infectado', 0,   TRUE,  25),
  (1, 'Túnel de servicio',        'industrial',  2, 'infectado', 0,   TRUE,  15),
  (1, 'Mercado abandonado',       'comercial',   2, 'infectado', 0,   TRUE,  15),
  (1, 'Refugio residencial',      'residencial', 2, 'infectado', 0,   TRUE,  15),
  (1, 'Puesto policial caído',    'militar',     2, 'infectado', 0,   TRUE,  15),
  (1, 'Escuela',                  'sanitario',   2, 'libre',     120, FALSE, 0),
  (1, 'Depósito de suministros',  'industrial',  3, 'libre',     180, FALSE, 0),
  (1, 'Subte A',                  'comercial',   4, 'libre',     210, FALSE, 0),
  (1, 'Barrio norte',             'residencial', 3, 'libre',     240, FALSE, 0),
  (1, 'Hospital militar',         'militar',     6, 'libre',     260, FALSE, 0),

  -- Paris: escenario fácil para jugar conquista completa sin casos borde.
  (2, 'Catacumbas',               'sanitario',   2, 'infectado', 0,   TRUE,  20),
  (2, 'Taller subterráneo',       'industrial',  2, 'infectado', 0,   TRUE,  12),
  (2, 'Galería tomada',           'comercial',   2, 'infectado', 0,   TRUE,  12),
  (2, 'Bloque residencial',       'residencial', 2, 'infectado', 0,   TRUE,  12),
  (2, 'Control fronterizo',       'militar',     2, 'infectado', 0,   TRUE,  12),
  (2, 'Museo central',            'sanitario',   2, 'libre',     150, FALSE, 0),
  (2, 'Estación norte',           'industrial',  3, 'libre',     190, FALSE, 0),
  (2, 'Centro comercial',         'comercial',   3, 'libre',     210, FALSE, 0),
  (2, 'Barrio latino',            'residencial', 3, 'libre',     230, FALSE, 0),
  (2, 'Base de gendarmería',      'militar',     4, 'libre',     280, FALSE, 0),

  -- Buenos Aires: dificultad alta moderada; sirve para probar ataques con poblaciones grandes.
  (3, 'Palermo Hollywood',        'residencial', 2, 'infectado', 0,   TRUE,  30),
  (3, 'Fábrica tomada',           'industrial',  2, 'infectado', 0,   TRUE,  15),
  (3, 'Galería comercial',        'comercial',   2, 'infectado', 0,   TRUE,  15),
  (3, 'Clínica infectada',        'sanitario',   2, 'infectado', 0,   TRUE,  15),
  (3, 'Comisaría caída',          'militar',     2, 'infectado', 0,   TRUE,  15),
  (3, 'La Boca',                  'residencial', 2, 'libre',     240, FALSE, 0),
  (3, 'Constitución',             'comercial',   3, 'libre',     210, FALSE, 0),
  (3, 'Retiro',                   'militar',     4, 'libre',     180, FALSE, 0),
  (3, 'Recoleta',                 'sanitario',   3, 'libre',     260, FALSE, 0),
  (3, 'Puerto industrial',        'industrial',  3, 'libre',     220, FALSE, 0),

  -- Tokio: sectores de resistencia alta; obliga a enviar más zombies por la fórmula ponderada.
  (4, 'Cruce Shibuya',            'comercial',   3, 'infectado', 0,   TRUE,  35),
  (4, 'Laboratorio urbano',       'sanitario',   2, 'infectado', 0,   TRUE,  18),
  (4, 'Línea vieja',              'industrial',  2, 'infectado', 0,   TRUE,  18),
  (4, 'Bloque residencial',       'residencial', 2, 'infectado', 0,   TRUE,  18),
  (4, 'Torre tomada',             'militar',     2, 'infectado', 0,   TRUE,  18),
  (4, 'Distrito médico',          'sanitario',   3, 'libre',     300, FALSE, 0),
  (4, 'Línea Yamanote',           'industrial',  4, 'libre',     260, FALSE, 0),
  (4, 'Centro comercial',         'comercial',   4, 'libre',     240, FALSE, 0),
  (4, 'Barrio residencial',       'residencial', 3, 'libre',     320, FALSE, 0),
  (4, 'Torre de control',         'militar',     5, 'libre',     220, FALSE, 0),

  -- Estambul: escenario medio para probar variedad de tipos y resistencias.
  (5, 'Puerto viejo',             'industrial',  2, 'infectado', 0,   TRUE,  25),
  (5, 'Clínica tomada',           'sanitario',   2, 'infectado', 0,   TRUE,  12),
  (5, 'Bazar infectado',          'comercial',   2, 'infectado', 0,   TRUE,  12),
  (5, 'Distrito tomado',          'residencial', 2, 'infectado', 0,   TRUE,  12),
  (5, 'Puesto caído',             'militar',     2, 'infectado', 0,   TRUE,  12),
  (5, 'Gran bazar',               'industrial',  2, 'libre',     230, FALSE, 0),
  (5, 'Distrito histórico',       'residencial', 3, 'libre',     260, FALSE, 0),
  (5, 'Clínica central',          'sanitario',   4, 'libre',     210, FALSE, 0),
  (5, 'Mercado central',          'comercial',   3, 'libre',     240, FALSE, 0),
  (5, 'Puesto militar',           'militar',     4, 'libre',     180, FALSE, 0),

  -- El Cairo: solo comercial arranca infectado.
  -- Esto permite probar que sectores de otros tipos quedan bloqueados por regla de tipo.
  -- Zona arqueológica es comercial y permite probar contraofensiva con Arena Negra usando 81+ zombies.
  (6, 'Mercado nocturno',         'comercial',   2, 'infectado', 0,   TRUE,  18),
  (6, 'Hospital tomado',          'sanitario',   2, 'libre',     180, FALSE, 0),
  (6, 'Taller infectado',         'industrial',  2, 'libre',     160, FALSE, 0),
  (6, 'Barrio tomado',            'residencial', 2, 'libre',     170, FALSE, 0),
  (6, 'Cuartel caído',            'militar',     2, 'libre',     150, FALSE, 0),
  (6, 'Zona arqueológica',        'comercial',   2, 'libre',     170, FALSE, 0),
  (6, 'Hospital de campaña',      'sanitario',   4, 'libre',     240, FALSE, 0),
  (6, 'Central eléctrica',        'industrial',  3, 'libre',     210, FALSE, 0),
  (6, 'Barrio residencial',       'residencial', 3, 'libre',     220, FALSE, 0),
  (6, 'Cuartel del desierto',     'militar',     4, 'libre',     190, FALSE, 0);

INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado)
VALUES
  -- Manhattan Cero: nivel 5 / 50 zombies. Sirve para mostrar derrota con pocos zombies y victoria al enviar suficiente cantidad.
  (1,  'Manhattan Cero',       5, 50, 'activa'),
  (11, 'Catacumbas Rojas',     5, 35, 'activa'),
  (21, 'Los Infectados',       5, 55, 'activa'),
  (31, 'Shibuya Rabiosa',      5, 65, 'activa'),
  (41, 'Horda del Bósforo',    5, 45, 'activa'),
  -- Arena Negra: 100 zombies y ciudad con pool 0. Enviar 81+ supera el 80% y dispara contraofensiva.
  (51, 'Arena Negra',          5, 100, 'activa');
