import pool from '../db.js'

// GET --> trae todas las ciudades
export const getCiudades = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM ciudad')
        res.json(result.rows)
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener ciudades' })
    }
}

// GET /:id --> trae una ciudad por id
export const getCiudad = async (req, res) => {
    try {
        const { id } = req.params
        const result = await pool.query('SELECT * FROM ciudad WHERE id = $1', [id])
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }
        res.json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener la ciudad' })
    }
}

// POST --> crea una ciudad nueva
export const createCiudad = async (req, res) => {
    try {
        const { nombre, descripcion, dificultad_global } = req.body
        const result = await pool.query(
            'INSERT INTO ciudad (nombre, descripcion, dificultad_global) VALUES ($1, $2, $3) RETURNING *',
            [nombre, descripcion, dificultad_global]
        )
        res.status(201).json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al crear la ciudad' })
    }
}

// PUT /:id --> edita una ciudad
export const updateCiudad = async (req, res) => {
    try {
        const { id } = req.params
        const { nombre, descripcion, estado, dificultad_global } = req.body
        const result = await pool.query(
            'UPDATE ciudad SET nombre=$1, descripcion=$2, estado=$3, dificultad_global=$4 WHERE id=$5 RETURNING *',
            [nombre, descripcion, estado, dificultad_global, id]
        )
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }
        res.json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar la ciudad' })
    }
}

// DELETE /:id --> borra una ciudad
export const deleteCiudad = async (req, res) => {
    try {
        const { id } = req.params
        const result = await pool.query('DELETE FROM ciudad WHERE id=$1 RETURNING *', [id])
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }
        res.json({ mensaje: 'Ciudad eliminada', ciudad: result.rows[0] })
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar la ciudad' })
    }
}

// GET /api/ciudades/:id/estado
export const getEstadoCiudad = async (req, res) => {
    try {
        const { id } = req.params
        const ciudad = await pool.query('SELECT * FROM ciudad WHERE id = $1', [id])
        if (ciudad.rows.length === 0) {
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }
        const sectores = await pool.query('SELECT * FROM sector WHERE ciudad_id = $1', [id])
        const hordas = await pool.query(
            'SELECT * FROM horda WHERE sector_origen_id IN (SELECT id FROM sector WHERE ciudad_id = $1)', [id]
        )
        res.json({
            ciudad: ciudad.rows[0],
            sectores: sectores.rows,
            hordas: hordas.rows
        })
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener estado de ciudad' })
    }
}