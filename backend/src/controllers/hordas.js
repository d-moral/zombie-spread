import pool from '../db.js'

// GET → trae todas las hordas. Acepta ciudad_id=1 para filtrar por ciudad
export const getHordas = async (req, res) => {
  try {
    const { ciudad_id } = req.query
    const result = ciudad_id
      ? await pool.query(
          `SELECT h.*
           FROM horda h
           JOIN sector s ON s.id = h.sector_origen_id
           WHERE s.ciudad_id = $1
           ORDER BY h.id`,
          [ciudad_id]
        )
      : await pool.query('SELECT * FROM horda ORDER BY id')
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener hordas' })
  }
}

// GET /:id → trae una horda por id
export const getHorda = async (req, res) => {
  try {
    const { id } = req.params
    const result = await pool.query('SELECT * FROM horda WHERE id = $1', [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Horda no encontrada' })
    }
    res.json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener la horda' })
  }
}

// POST → crea una horda nueva. estado es opcional, por defecto es 'activa'
export const createHorda = async (req, res) => {
  try {
    const {
      sector_origen_id,
      nombre,
      nivel_infeccion,
      cantidad_zombies,
      estado = 'activa',
    } = req.body
    const result = await pool.query(
      'INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado]
    )
    res.status(201).json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al crear la horda' })
  }
}

// PUT /:id → edita una horda. Incluye sector_origen_id para poder moverla
export const updateHorda = async (req, res) => {
  try {
    const { id } = req.params
    const { sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado } = req.body
    const result = await pool.query(
      `UPDATE horda
       SET sector_origen_id = $1,
           nombre = $2,
           nivel_infeccion = $3,
           cantidad_zombies = $4,
           estado = $5
       WHERE id = $6
       RETURNING *`,
      [sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado, id]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Horda no encontrada' })
    }
    res.json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar la horda' })
  }
}

// DELETE /:id → borra una horda
export const deleteHorda = async (req, res) => {
  try {
    const { id } = req.params
    const result = await pool.query('DELETE FROM horda WHERE id=$1 RETURNING *', [id])
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Horda no encontrada' })
    }
    res.json({ mensaje: 'Horda eliminada', horda: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar la horda' })
  }
}