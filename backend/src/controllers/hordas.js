import pool from '../db.js'

// GET → trae todas las hordas
export const getHordas = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM horda')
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

// POST → crea una horda nueva
export const createHorda = async (req, res) => {
  try {
    const { sector_origen_id, nombre, nivel_infeccion, cantidad_zombies } = req.body
    const result = await pool.query(
      'INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies) VALUES ($1, $2, $3, $4) RETURNING *',
      [sector_origen_id, nombre, nivel_infeccion, cantidad_zombies]
    )
    res.status(201).json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: 'Error al crear la horda' })
  }
}

// PUT /:id → edita una horda
export const updateHorda = async (req, res) => {
  try {
    const { id } = req.params
    const { nombre, nivel_infeccion, cantidad_zombies, estado } = req.body
    const result = await pool.query(
      'UPDATE horda SET nombre=$1, nivel_infeccion=$2, cantidad_zombies=$3, estado=$4 WHERE id=$5 RETURNING *',
      [nombre, nivel_infeccion, cantidad_zombies, estado, id]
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