// ============================================================================
// services/motor.js — Motor del juego (reglas de negocio)
// ----------------------------------------------------------------------------
// Servicio con las REGLAS puras del juego. No usa variables globales ni accede
// a la base de datos: cada función recibe los datos que necesita por parámetro
// y devuelve un resultado. El estado real (ciudades, sectores, hordas, ataques)
// vive en la base de datos y lo maneja el controlador, que es quien llama a
// estas funciones.
// ============================================================================

// Topes de cada tramo de infección. Enviar hasta N zombies da el nivel
// correspondiente a su posición (índice + 1). Más allá del último tope, el
// nivel es 10. Cuantos más zombies se mandan, más alto el nivel de infección.
const TRAMOS_INFECCION = [5, 10, 20, 30, 45, 60, 80, 105, 135]

/**
 * Convierte la cantidad de zombies enviados en un nivel de infección (1-10)
 * mediante una función de tramos.
 *
 * @param {number} cantidadZombies  Cantidad de zombies enviados al ataque.
 * @returns {number} Nivel de infección (0 si no se envían zombies, 1-10 si sí).
 */
export function calcularNivelInfeccion(cantidadZombies) {
  if (cantidadZombies <= 0) return 0
  for (let i = 0; i < TRAMOS_INFECCION.length; i++) {
    if (cantidadZombies <= TRAMOS_INFECCION[i]) return i + 1
  }
  return 10
}

/**
 * Calcula cuántos zombies se pierden en un ataque.
 * En una derrota se pierde toda la horda. En una victoria las bajas son
 * parciales: cuanto más ajustada la pelea (menos margen sobre la resistencia),
 * más zombies caen; siempre cae al menos un 5%.
 *
 * @param {number} cantidadZombies   Zombies que participaron del ataque.
 * @param {number} nivelInfeccion    Nivel de infección logrado (1-10).
 * @param {number} nivelResistencia  Resistencia del sector objetivo.
 * @returns {number} Cantidad de zombies dados de baja.
 */
export function calcularBajas(cantidadZombies, nivelInfeccion, nivelResistencia) {
  if (nivelInfeccion < nivelResistencia) return cantidadZombies

  const margen = nivelInfeccion - nivelResistencia
  let fraccion = 0.4 - margen * 0.05
  if (fraccion < 0.05) fraccion = 0.05
  return Math.round(cantidadZombies * fraccion)
}

/**
 * Resuelve un ataque a partir de los datos de la horda y del sector objetivo.
 * Función PURA: no toca la base de datos, solo calcula el desenlace.
 *
 * Si el nivel de infección >= resistencia del sector -> victoria.
 * Si es menor -> derrota (se pierde toda la horda y el sector se refuerza en 1).
 *
 * @param {object} datos  { cantidadZombies, nivelResistencia }
 * @returns {object} Desenlace del ataque:
 *   { nivelInfeccion, resultado: 'victoria'|'derrota', bajas,
 *     nivelResistenciaResultante, zombiesSobrevivientes }
 */
export function resolverAtaque({ cantidadZombies, nivelResistencia }) {
  const nivelInfeccion = calcularNivelInfeccion(cantidadZombies)
  const victoria = nivelInfeccion >= nivelResistencia
  const bajas = calcularBajas(cantidadZombies, nivelInfeccion, nivelResistencia)

  return {
    nivelInfeccion,
    resultado: victoria ? 'victoria' : 'derrota',
    bajas,
    // Si pierde, el sector sube su resistencia en 1; si gana, queda igual.
    nivelResistenciaResultante: victoria ? nivelResistencia : nivelResistencia + 1,
    // Sobrevivientes de la horda (en una derrota mueren todos).
    zombiesSobrevivientes: cantidadZombies - bajas,
  }
}

/**
 * Evalúa si un ataque dispara una contraofensiva: ocurre cuando el jugador
 * comprometió más del 80% de su fuerza total en una sola ofensiva.
 *
 * @param {number} zombiesEnviados  Zombies usados en el ataque.
 * @param {number} fuerzaTotal      Fuerza total disponible del jugador.
 * @returns {boolean} true si corresponde lanzar una contraofensiva.
 */
export function evaluarContraofensiva(zombiesEnviados, fuerzaTotal) {
  if (fuerzaTotal <= 0) return false
  return zombiesEnviados > fuerzaTotal * 0.8
}
