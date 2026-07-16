import pool from '../db.js'
import { getPagination, paginatedResponse } from '../utils/pagination.js'

// GET /api/ataques → lista ataques. Permite filtrar por ciudad_id y paginar con page/limit.
export const getAtaques = async (req, res) => {
    try {
        const { ciudad_id } = req.query
        const pagination = getPagination(req.query)

        const fromClause = ciudad_id
            ? `FROM ataque a
               JOIN sector s ON s.id = a.sector_objetivo_id
               WHERE s.ciudad_id = $1`
            : 'FROM ataque a'
        const params = ciudad_id ? [ciudad_id] : []

        if (!pagination.hasPagination) {
            const result = await pool.query(`SELECT a.* ${fromClause} ORDER BY a.fecha DESC, a.id DESC`, params)
            return res.json(result.rows)
        }

        const resultParams = [...params, pagination.limit, pagination.offset]
        const [result, countResult] = await Promise.all([
            pool.query(`SELECT a.* ${fromClause} ORDER BY a.fecha DESC, a.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, resultParams),
            pool.query(`SELECT COUNT(*)::int AS total ${fromClause}`, params),
        ])

        return res.json(paginatedResponse(result.rows, countResult.rows[0].total, pagination))
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener ataques' })
    }
}

// GET /api/ataques/:id → trae un ataque por id.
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

function validarDatosAtaque({ horda_id, sector_objetivo_id, bajas_zombies, nivel_resistencia_al_momento }) {
    if (!Number.isInteger(Number(horda_id)) || Number(horda_id) <= 0) {
        return 'La horda del ataque es obligatoria.'
    }

    if (!Number.isInteger(Number(sector_objetivo_id)) || Number(sector_objetivo_id) <= 0) {
        return 'El sector objetivo es obligatorio.'
    }

    if (!Number.isInteger(Number(bajas_zombies)) || Number(bajas_zombies) < 0) {
        return 'Las bajas zombies deben ser un entero mayor o igual a 0.'
    }

    if (!Number.isInteger(Number(nivel_resistencia_al_momento)) || Number(nivel_resistencia_al_momento) < 1) {
        return 'La resistencia al momento debe ser un entero mayor o igual a 1.'
    }

    return null
}

// POST /api/ataques → crea un ataque manual para el ABM.
// El ataque de juego real se resolverá por POST /api/ciudades/:id/atacar.
export const createAtaque = async (req, res) => {
    try {
        const {
            horda_id,
            sector_objetivo_id,
            resultado,
            bajas_zombies = 0,
            nivel_resistencia_al_momento,
            es_contraofensiva = false,
            notas = null,
        } = req.body

        const validationError = validarDatosAtaque({
            horda_id,
            sector_objetivo_id,
            bajas_zombies,
            nivel_resistencia_al_momento,
        })
        if (validationError) {
            return res.status(400).json({ error: validationError })
        }

        const result = await pool.query(
            `INSERT INTO ataque
             (horda_id, sector_objetivo_id, resultado, bajas_zombies, nivel_resistencia_al_momento, es_contraofensiva, notas)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [horda_id, sector_objetivo_id, resultado, bajas_zombies, nivel_resistencia_al_momento, es_contraofensiva, notas]
        )

        res.status(201).json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al crear el ataque' })
    }
}

// PUT /api/ataques/:id → actualiza un ataque completo.
export const updateAtaque = async (req, res) => {
    try {
        const { id } = req.params
        const {
            horda_id,
            sector_objetivo_id,
            resultado,
            bajas_zombies,
            nivel_resistencia_al_momento,
            es_contraofensiva,
            notas,
        } = req.body

        const validationError = validarDatosAtaque({
            horda_id,
            sector_objetivo_id,
            bajas_zombies,
            nivel_resistencia_al_momento,
        })
        if (validationError) {
            return res.status(400).json({ error: validationError })
        }

        const result = await pool.query(
            `UPDATE ataque
             SET horda_id = $1,
                 sector_objetivo_id = $2,
                 resultado = $3,
                 bajas_zombies = $4,
                 nivel_resistencia_al_momento = $5,
                 es_contraofensiva = $6,
                 notas = $7
             WHERE id = $8
             RETURNING *`,
            [horda_id, sector_objetivo_id, resultado, bajas_zombies, nivel_resistencia_al_momento, es_contraofensiva, notas, id]
        )

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Ataque no encontrado' })
        }

        res.json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar el ataque' })
    }
}

// DELETE /api/ataques/:id → elimina un ataque.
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
