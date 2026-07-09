import pool from '../db.js'
import { resolverAtaque as resolverAtaqueMotor } from '../services/motor.js'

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
// Acción de juego: resolver un ataque usando el motor
// ----------------------------------------------------------------------------
// POST /api/ataques/resolver  body: { horda_id, sector_objetivo_id }
// Lee el estado actual de la base, delega el cálculo en el servicio motor
// (lógica pura) y persiste las consecuencias. Usa una transacción porque toca
// varias tablas: o se aplica todo el desenlace o no se aplica nada.
// ============================================================================
export const resolverAtaqueController = async (req, res) => {
  const { horda_id, sector_objetivo_id } = req.body

  if (!horda_id || !sector_objetivo_id) {
    return res.status(400).json({ error: 'Faltan horda_id y/o sector_objetivo_id' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // 1. Traer la horda atacante y validar que esté activa.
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

    // 2. Traer el sector objetivo y validar que sea atacable (libre).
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

    // 3. Delegar el cálculo del desenlace en el motor (lógica pura).
    const desenlace = resolverAtaqueMotor({
      cantidadZombies: horda.cantidad_zombies,
      nivelResistencia: sector.nivel_resistencia,
    })

    // 4. Registrar el ataque en la base.
    const notas = `Horda "${horda.nombre}" atacó ${sector.nombre}: ${desenlace.resultado} ` +
      `(infección ${desenlace.nivelInfeccion} vs resistencia ${sector.nivel_resistencia})`
    const ataqueRes = await client.query(
      `INSERT INTO ataque
        (horda_id, sector_objetivo_id, resultado, bajas_zombies,
         nivel_resistencia_al_momento, es_contraofensiva, notas)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6)
       RETURNING *`,
      [horda_id, sector_objetivo_id, desenlace.resultado, desenlace.bajas, sector.nivel_resistencia, notas]
    )

    // 5. Aplicar las consecuencias según el resultado.
    if (desenlace.resultado === 'victoria') {
      // El sector queda infectado y su población se convierte en zombies.
      await client.query(
        `UPDATE sector SET estado = 'infectado', poblacion = 0 WHERE id = $1`,
        [sector_objetivo_id]
      )
      const zombiesGanados = desenlace.zombiesSobrevivientes + sector.poblacion
      await client.query(
        `UPDATE ciudad SET zombies_disponibles = zombies_disponibles + $1 WHERE id = $2`,
        [zombiesGanados, sector.ciudad_id]
      )
      // La horda sigue activa con los sobrevivientes.
      await client.query(
        `UPDATE horda SET cantidad_zombies = $1 WHERE id = $2`,
        [desenlace.zombiesSobrevivientes, horda_id]
      )
    } else {
      // Derrota: el sector se refuerza y la horda queda erradicada.
      await client.query(
        `UPDATE sector SET nivel_resistencia = $1 WHERE id = $2`,
        [desenlace.nivelResistenciaResultante, sector_objetivo_id]
      )
      await client.query(
        `UPDATE horda SET estado = 'erradicada', cantidad_zombies = 0 WHERE id = $1`,
        [horda_id]
      )
    }

    await client.query('COMMIT')

    res.status(201).json({
      ataque: ataqueRes.rows[0],
      desenlace,
    })
  } catch (error) {
    await client.query('ROLLBACK')
    res.status(500).json({ error: 'Error al resolver el ataque' })
  } finally {
    client.release()
  }
}
