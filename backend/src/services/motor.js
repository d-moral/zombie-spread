// ============================================================================
// services/motor.js — Motor del juego (reglas de negocio)
// ----------------------------------------------------------------------------
// Reglas PURAS del juego (sección 4 del plan de desarrollo). No usa variables
// globales ni accede a la base de datos: cada función recibe los datos que
// necesita por parámetro y devuelve un resultado. El estado real vive en la
// base y lo maneja el controlador, que es quien llama a estas funciones.
// ============================================================================

// Cada sector libre que le queda a los humanos aporta esta fuerza a la
// contraofensiva (regla 4). Más territorio libre = contraataque más fuerte.
const FUERZA_POR_SECTOR_LIBRE = 10

/**
 * Regla 1 — Resuelve un ataque comparando la infección de la horda contra la
 * resistencia del sector. Función PURA: no toca la base, solo calcula.
 *
 *   VICTORIA si  nivelInfeccionHorda >= nivelResistenciaSector.
 *   DERROTA  si  es menor.
 *
 * @param {object} datos  { nivelInfeccionHorda, nivelResistenciaSector, cantidadZombies }
 * @returns {object} Desenlace:
 *   { resultado: 'victoria'|'derrota', bajas, nivelResistenciaResultante,
 *     nuevaHordaNivelInfeccion|null }
 */
export function resolverAtaque({ nivelInfeccionHorda, nivelResistenciaSector, cantidadZombies }) {
  const victoria = nivelInfeccionHorda >= nivelResistenciaSector
  const bajas = calcularBajas(cantidadZombies, victoria, nivelInfeccionHorda, nivelResistenciaSector)

  return {
    resultado: victoria ? 'victoria' : 'derrota',
    bajas,
    // En derrota el sector se refuerza (+1); en victoria queda igual.
    nivelResistenciaResultante: victoria ? nivelResistenciaSector : nivelResistenciaSector + 1,
    // En victoria se genera una horda nueva con nivel_infeccion = la resistencia
    // que tenía el sector conquistado (regla 1). En derrota no se genera.
    nuevaHordaNivelInfeccion: victoria ? nivelResistenciaSector : null,
  }
}

/**
 * Calcula cuántos zombies se pierden en un ataque.
 * En una derrota se pierde toda la fuerza comprometida. En una victoria las
 * bajas son parciales: cuanto más ajustada la pelea (menos margen sobre la
 * resistencia), más caen; siempre cae al menos un 5%.
 *
 * @param {number}  cantidadZombies   Zombies comprometidos en el ataque.
 * @param {boolean} victoria          Si el ataque fue victoria.
 * @param {number}  nivelInfeccion    Nivel de infección de la horda.
 * @param {number}  nivelResistencia  Resistencia del sector objetivo.
 * @returns {number} Zombies dados de baja.
 */
export function calcularBajas(cantidadZombies, victoria, nivelInfeccion, nivelResistencia) {
  if (!victoria) return cantidadZombies

  const margen = nivelInfeccion - nivelResistencia
  let fraccion = 0.4 - margen * 0.05
  if (fraccion < 0.05) fraccion = 0.05
  return Math.round(cantidadZombies * fraccion)
}

/**
 * Regla 3 — Restricción de tipo. Un sector solo es atacable si su tipo coincide
 * con el de al menos un sector ya infectado.
 *
 * @param {string}   tipoObjetivo     Tipo del sector que se quiere atacar.
 * @param {string[]} tiposInfectados  Tipos de los sectores ya infectados.
 * @returns {boolean} true si el tipo está habilitado.
 */
export function tipoPermitido(tipoObjetivo, tiposInfectados) {
  return tiposInfectados.includes(tipoObjetivo)
}

/**
 * Regla 4 — Decide si un ataque dispara la contraofensiva: ocurre cuando se
 * comprometió más del 80% de los zombies totales en ese ataque.
 *
 * @param {number} cantidadComprometida  Zombies usados en el ataque.
 * @param {number} zombiesTotales        Fuerza total del jugador.
 * @returns {boolean} true si corresponde contraofensiva.
 */
export function evaluarContraofensiva(cantidadComprometida, zombiesTotales) {
  if (zombiesTotales <= 0) return false
  return cantidadComprometida > zombiesTotales * 0.8
}

/**
 * Regla 4 — Resuelve la contraofensiva de los supervivientes. Golpea al sector
 * infectado MENOS defendido, con fuerza proporcional a los sectores libres que
 * les quedan a los humanos. Función PURA.
 *
 * @param {object}   datos  { sectoresInfectados, cantidadSectoresLibres }
 * @param {object[]} datos.sectoresInfectados     Sectores infectados ({ id, nombre, zombies_asignados }).
 * @param {number}   datos.cantidadSectoresLibres Cantidad de sectores todavía libres.
 * @returns {object} { hubo, sectorId, sectorNombre, bajas }
 */
export function aplicarContraofensiva({ sectoresInfectados, cantidadSectoresLibres }) {
  if (!sectoresInfectados || sectoresInfectados.length === 0) {
    return { hubo: false, sectorId: null, sectorNombre: null, bajas: 0 }
  }

  // Sector infectado con menos zombies defendiendo.
  const objetivo = sectoresInfectados.reduce((a, b) =>
    b.zombies_asignados < a.zombies_asignados ? b : a
  )

  const fuerza = cantidadSectoresLibres * FUERZA_POR_SECTOR_LIBRE
  const bajas = Math.min(fuerza, objetivo.zombies_asignados)

  return { hubo: true, sectorId: objetivo.id, sectorNombre: objetivo.nombre, bajas }
}

/**
 * Regla 5 — Calcula el estado de la ciudad a partir de sus sectores y hordas.
 *
 *   'conquistada' → todos los sectores están infectados.
 *   'contenida'   → todas las hordas erradicadas y no queda ningún sector infectado.
 *   'en_juego'    → cualquier otro caso.
 *
 * @param {object}   datos  { sectores, hordas }
 * @returns {'conquistada'|'contenida'|'en_juego'}
 */
export function recalcularEstadoCiudad({ sectores, hordas }) {
  const todosInfectados = sectores.length > 0 && sectores.every((s) => s.estado === 'infectado')
  if (todosInfectados) return 'conquistada'

  const hayInfectados = sectores.some((s) => s.estado === 'infectado')
  const todasErradicadas = hordas.length > 0 && hordas.every((h) => h.estado === 'erradicada')
  if (todasErradicadas && !hayInfectados) return 'contenida'

  return 'en_juego'
}
