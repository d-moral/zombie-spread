import pool from '../db.js'
import {
  resolverAtaque as resolverAtaqueMotor,
  evaluarContraofensiva,
  aplicarContraofensiva,
  recalcularEstadoCiudad,
  tipoPermitido,
} from '../services/motor.js'

// ============================================================================
// CRUD de ataques (para el panel de administración)
// ============================================================================

// GET /api/ataques → trae todos los ataques
export const getAtaques = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM ataque ORDER BY fecha DESC')
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener ataques' })
  }
}

// GET /api/ataques/:id → trae un ataque por id
export const getAtaque = async (req, res) => {
  try {
    const { id } = req.params
    const result = await pool.query('SELECT * FROM ataque WHERE id = $1', [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ataque no encontrado' })
    }
    res.json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener el ataque' })
  }
}

// POST /api/ataques → crea un registro de ataque a mano (carga administrativa)
export const createAtaque = async (req, res) => {
  try {
    const {
      horda_id,
      sector_objetivo_id,
      resultado,
      bajas_zombies,
      nivel_resistencia_al_momento,
      es_contraofensiva,
      notas,
    } = req.body

    const result = await pool.query(
      `INSERT INTO ataque
        (horda_id, sector_objetivo_id, resultado, bajas_zombies,
         nivel_resistencia_al_momento, es_contraofensiva, notas)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        horda_id,
        sector_objetivo_id,
        resultado,
        bajas_zombies ?? 0,
        nivel_resistencia_al_momento,
        es_contraofensiva ?? false,
        notas ?? null,
      ]
    )
    res.status(201).json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al crear el ataque' })
  }
}

// PUT /api/ataques/:id → edita un ataque
export const updateAtaque = async (req, res) => {
  try {
    const { id } = req.params
    const { resultado, bajas_zombies, nivel_resistencia_al_momento, es_contraofensiva, notas } = req.body

    const result = await pool.query(
      `UPDATE ataque
         SET resultado = $1,
             bajas_zombies = $2,
             nivel_resistencia_al_momento = $3,
             es_contraofensiva = $4,
             notas = $5
       WHERE id = $6
       RETURNING *`,
      [resultado, bajas_zombies, nivel_resistencia_al_momento, es_contraofensiva, notas, id]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ataque no encontrado' })
    }
    res.json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar el ataque' })
  }
}

// DELETE /api/ataques/:id → borra un ataque
export const deleteAtaque = async (req, res) => {
  try {
    const { id } = req.params
    const result = await pool.query('DELETE FROM ataque WHERE id = $1 RETURNING *', [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ataque no encontrado' })
    }
    res.json({ mensaje: 'Ataque eliminado', ataque: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar el ataque' })
  }
}

// ============================================================================
// Acción de juego: resolver un ataque usando el motor (reglas de la sección 4)
// ----------------------------------------------------------------------------
// POST /api/ataques/atacar
//   body: { horda_id, sector_objetivo_id, cantidad_zombies? }
// Lee el estado actual de la base, delega los cálculos en el servicio motor
// (lógica pura) y persiste las consecuencias. Todo dentro de una transacción:
// o se aplica el desenlace completo o no se aplica nada.
// ============================================================================
export const resolverAtaqueController = async (req, res) => {
  const { horda_id, sector_objetivo_id, cantidad_zombies } = req.body

  if (!horda_id || !sector_objetivo_id) {
    return res.status(400).json({ error: 'Faltan horda_id y/o sector_objetivo_id' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // 1. Traer la horda atacante y validar que esté activa (regla 2).
    const hordaRes = await client.query('SELECT * FROM horda WHERE id = $1', [horda_id])
    if (hordaRes.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Horda no encontrada' })
    }
    const horda = hordaRes.rows[0]
    if (horda.estado !== 'activa') {
      await client.query('ROLLBACK')
      return res.status(409).json({ error: 'La horda no está activa' })
    }

    // 2. Traer el sector objetivo y validar que esté libre.
    const sectorRes = await client.query('SELECT * FROM sector WHERE id = $1', [sector_objetivo_id])
    if (sectorRes.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Sector objetivo no encontrado' })
    }
    const sector = sectorRes.rows[0]
    if (sector.estado !== 'libre') {
      await client.query('ROLLBACK')
      return res.status(409).json({ error: 'El sector no está libre para ser atacado' })
    }

    // 3. Traer el estado de la ciudad y sus sectores/hordas (para reglas 3, 4 y 5).
    const sectoresRes = await client.query('SELECT * FROM sector WHERE ciudad_id = $1', [sector.ciudad_id])
    const sectores = sectoresRes.rows
    const infectados = sectores.filter((s) => s.estado === 'infectado')

    // Regla 3 — Restricción de tipo: el objetivo debe coincidir con el tipo de
    // algún sector ya infectado. (Si no hay ninguno infectado, no se aplica.)
    const tiposInfectados = infectados.map((s) => s.tipo)
    if (tiposInfectados.length > 0 && !tipoPermitido(sector.tipo, tiposInfectados)) {
      await client.query('ROLLBACK')
      return res.status(409).json({
        error: `No se puede atacar un sector "${sector.tipo}": ningún sector infectado es de ese tipo`,
      })
    }

    // Zombies comprometidos en el ataque: los del body, o los de la horda por defecto.
    const cantidadComprometida = cantidad_zombies ?? horda.cantidad_zombies

    // 4. Delegar el desenlace en el motor (regla 1, lógica pura).
    const desenlace = resolverAtaqueMotor({
      nivelInfeccionHorda: horda.nivel_infeccion,
      nivelResistenciaSector: sector.nivel_resistencia,
      cantidadZombies: cantidadComprometida,
    })

    // 5. Registrar el ataque principal.
    const notas = `Horda "${horda.nombre}" atacó ${sector.nombre}: ${desenlace.resultado} ` +
      `(infección ${horda.nivel_infeccion} vs resistencia ${sector.nivel_resistencia})`
    const ataqueRes = await client.query(
      `INSERT INTO ataque
        (horda_id, sector_objetivo_id, resultado, bajas_zombies,
         nivel_resistencia_al_momento, es_contraofensiva, notas)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6)
       RETURNING *`,
      [horda_id, sector_objetivo_id, desenlace.resultado, desenlace.bajas, sector.nivel_resistencia, notas]
    )

    // 6. Aplicar las consecuencias según el resultado (regla 1).
    if (desenlace.resultado === 'victoria') {
      // El sector queda infectado; su población se suma al pool de zombies...
      await client.query(
        `UPDATE sector SET estado = 'infectado', poblacion = 0 WHERE id = $1`,
        [sector_objetivo_id]
      )
      await client.query(
        `UPDATE ciudad SET zombies_disponibles = zombies_disponibles + $1 WHERE id = $2`,
        [sector.poblacion, sector.ciudad_id]
      )
      // ...y se genera una horda nueva desde el sector recién conquistado.
      await client.query(
        `INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado)
         VALUES ($1, $2, $3, $4, 'activa')`,
        [sector_objetivo_id, `Brote de ${sector.nombre}`, desenlace.nuevaHordaNivelInfeccion, sector.poblacion]
      )
    } else {
      // Derrota: el sector se refuerza (+1) y la horda queda erradicada.
      await client.query(
        `UPDATE sector SET nivel_resistencia = $1 WHERE id = $2`,
        [desenlace.nivelResistenciaResultante, sector_objetivo_id]
      )
      await client.query(
        `UPDATE horda SET estado = 'erradicada' WHERE id = $1`,
        [horda_id]
      )
    }

    // 7. Contraofensiva (regla 4): si se comprometió más del 80% de la fuerza total.
    let contra = { hubo: false }
    const zombiesEnDefensa = sectores.reduce((acc, s) => acc + s.zombies_asignados, 0)
    const ciudadRes = await client.query('SELECT zombies_disponibles FROM ciudad WHERE id = $1', [sector.ciudad_id])
    const zombiesTotales = (ciudadRes.rows[0]?.zombies_disponibles ?? 0) + zombiesEnDefensa

    if (evaluarContraofensiva(cantidadComprometida, zombiesTotales)) {
      // Se recalcula quiénes están infectados/libres tras el ataque.
      const infectadosAhora = sectores.filter(
        (s) => s.estado === 'infectado' || s.id === sector_objetivo_id
      )
      const cantidadSectoresLibres = sectores.filter(
        (s) => s.estado === 'libre' && s.id !== sector_objetivo_id
      ).length

      contra = aplicarContraofensiva({
        sectoresInfectados: infectadosAhora,
        cantidadSectoresLibres,
      })

      if (contra.hubo && contra.bajas > 0) {
        await client.query(
          `UPDATE sector SET zombies_asignados = zombies_asignados - $1 WHERE id = $2`,
          [contra.bajas, contra.sectorId]
        )
        await client.query(
          `INSERT INTO ataque
            (horda_id, sector_objetivo_id, resultado, bajas_zombies,
             nivel_resistencia_al_momento, es_contraofensiva, notas)
           VALUES ($1, $2, 'derrota', $3, $4, TRUE, $5)`,
          [
            horda_id,
            contra.sectorId,
            contra.bajas,
            sector.nivel_resistencia,
            `Contraofensiva de supervivientes sobre ${contra.sectorNombre}`,
          ]
        )
      }
    }

    // 8. Recalcular el estado de la ciudad (regla 5) con los datos ya actualizados.
    const sectoresFinRes = await client.query('SELECT * FROM sector WHERE ciudad_id = $1', [sector.ciudad_id])
    const hordasFinRes = await client.query(
      `SELECT h.* FROM horda h
       JOIN sector s ON h.sector_origen_id = s.id
       WHERE s.ciudad_id = $1`,
      [sector.ciudad_id]
    )
    const nuevoEstado = recalcularEstadoCiudad({
      sectores: sectoresFinRes.rows,
      hordas: hordasFinRes.rows,
    })
    await client.query('UPDATE ciudad SET estado = $1 WHERE id = $2', [nuevoEstado, sector.ciudad_id])

    await client.query('COMMIT')

    res.status(201).json({
      ataque: ataqueRes.rows[0],
      desenlace,
      contraofensiva: contra,
      estadoCiudad: nuevoEstado,
    })
  } catch (error) {
    await client.query('ROLLBACK')
    res.status(500).json({ error: 'Error al resolver el ataque' })
  } finally {
    client.release()
  }
}
