import pool from '../db.js'
import { resolverAtaque } from '../services/motor.js'
import { getPagination, paginatedResponse } from '../utils/pagination.js'

// GET /api/ciudades → trae todas las ciudades. Acepta page/limit para admin.
export const getCiudades = async (req, res) => {
    try {
        const pagination = getPagination(req.query)

        if (!pagination.hasPagination) {
            const result = await pool.query('SELECT * FROM ciudad ORDER BY id')
            return res.json(result.rows)
        }

        const [result, countResult] = await Promise.all([
            pool.query('SELECT * FROM ciudad ORDER BY id LIMIT $1 OFFSET $2', [pagination.limit, pagination.offset]),
            pool.query('SELECT COUNT(*)::int AS total FROM ciudad'),
        ])

        return res.json(paginatedResponse(result.rows, countResult.rows[0].total, pagination))
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener ciudades' })
    }
}

// GET /api/ciudades/:id → trae una ciudad por id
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

// GET /api/ciudades/:id/estado → devuelve ciudad + sectores + hordas + resumen.
export const getEstadoCiudad = async (req, res) => {
    try {
        const { id } = req.params

        const ciudadResult = await pool.query('SELECT * FROM ciudad WHERE id = $1', [id])
        if (ciudadResult.rows.length === 0) {
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }

        const sectoresResult = await pool.query('SELECT * FROM sector WHERE ciudad_id = $1 ORDER BY id', [id])
        const hordasResult = await pool.query(
            `SELECT h.*
             FROM horda h
             JOIN sector s ON s.id = h.sector_origen_id
             WHERE s.ciudad_id = $1
             ORDER BY h.id`,
            [id]
        )
        const ataquesResult = await pool.query(
            `SELECT a.*
             FROM ataque a
             JOIN sector s ON s.id = a.sector_objetivo_id
             WHERE s.ciudad_id = $1
             ORDER BY a.fecha DESC, a.id DESC`,
            [id]
        )

        const sectores = sectoresResult.rows
        const hordas = hordasResult.rows
        const resumen = {
            sectores_totales: sectores.length,
            sectores_infectados: sectores.filter((sector) => sector.estado === 'infectado').length,
            sectores_libres: sectores.filter((sector) => sector.estado === 'libre').length,
            hordas_activas: hordas.filter((horda) => horda.estado === 'activa').length,
            zombies_en_hordas: hordas.reduce((total, horda) => total + horda.cantidad_zombies, 0),
            civiles_restantes: sectores.reduce((total, sector) => total + sector.poblacion, 0),
        }

        res.json({
            ciudad: ciudadResult.rows[0],
            sectores,
            hordas,
            ataques: ataquesResult.rows,
            resumen,
        })
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener el estado de la ciudad' })
    }
}

function validarDatosCiudad({ nombre, total_sectores, zombies_disponibles }) {
    if (!nombre || String(nombre).trim() === '') {
        return 'El nombre de la ciudad es obligatorio.'
    }

    if (!Number.isInteger(Number(total_sectores)) || Number(total_sectores) < 1) {
        return 'El total de sectores debe ser un entero mayor o igual a 1.'
    }

    if (!Number.isInteger(Number(zombies_disponibles)) || Number(zombies_disponibles) < 0) {
        return 'Los zombies disponibles deben ser un entero mayor o igual a 0.'
    }

    return null
}

// POST /api/ciudades → crea una ciudad nueva
export const createCiudad = async (req, res) => {
    try {
        const {
            nombre,
            descripcion = null,
            total_sectores = 0,
            estado = 'en_juego',
            dificultad_global = 'media',
            zombies_disponibles = 0,
        } = req.body

        const validationError = validarDatosCiudad({ nombre, total_sectores, zombies_disponibles })
        if (validationError) {
            return res.status(400).json({ error: validationError })
        }

        const result = await pool.query(
            `INSERT INTO ciudad
             (nombre, descripcion, total_sectores, estado, dificultad_global, zombies_disponibles)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [nombre, descripcion, total_sectores, estado, dificultad_global, zombies_disponibles]
        )
        res.status(201).json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al crear la ciudad' })
    }
}

// POST /api/ciudades/:id/atacar → resuelve un ataque usando el motor del backend.
export const atacarCiudad = async (req, res) => {
    const ciudadId = Number(req.params.id)
    const { hordaId, sectorObjetivoId, cantidadZombies } = req.body

    if (!hordaId) {
    return res.status(400).json({ error: 'No hay hordas activas para atacar' })
}
    const client = await pool.connect()

    try {
        await client.query('BEGIN')

        const ciudadResult = await client.query('SELECT * FROM ciudad WHERE id = $1 FOR UPDATE', [ciudadId])
        if (ciudadResult.rows.length === 0) {
            await client.query('ROLLBACK')
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }

        const hordaResult = await client.query(
            `SELECT h.*, s.ciudad_id AS ciudad_id
             FROM horda h
             JOIN sector s ON s.id = h.sector_origen_id
             WHERE h.id = $1
             FOR UPDATE OF h`,
            [hordaId]
        )
        if (hordaResult.rows.length === 0 || hordaResult.rows[0].ciudad_id !== ciudadId) {
            await client.query('ROLLBACK')
            return res.status(404).json({ error: 'Horda no encontrada para esta ciudad' })
        }

        const sectorResult = await client.query('SELECT * FROM sector WHERE id = $1 FOR UPDATE', [sectorObjetivoId])
        if (sectorResult.rows.length === 0 || sectorResult.rows[0].ciudad_id !== ciudadId) {
            await client.query('ROLLBACK')
            return res.status(404).json({ error: 'Sector objetivo no encontrado para esta ciudad' })
        }

        const sectoresResult = await client.query('SELECT * FROM sector WHERE ciudad_id = $1 ORDER BY id FOR UPDATE', [ciudadId])
        const hordasResult = await client.query(
            `SELECT h.*
             FROM horda h
             JOIN sector s ON s.id = h.sector_origen_id
             WHERE s.ciudad_id = $1
             ORDER BY h.id
             FOR UPDATE OF h`,
            [ciudadId]
        )

        const decision = resolverAtaque({
            ciudad: ciudadResult.rows[0],
            horda: hordaResult.rows[0],
            sectorObjetivo: sectorResult.rows[0],
            sectores: sectoresResult.rows,
            hordas: hordasResult.rows,
            cantidadZombies: Number(cantidadZombies),
        })

        if (!decision.ok) {
            await client.query('ROLLBACK')
            return res.status(decision.status ?? 400).json(decision)
        }

        await client.query(
            'UPDATE horda SET cantidad_zombies = $1, estado = $2 WHERE id = $3',
            [decision.hordaActualizada.cantidad_zombies, decision.hordaActualizada.estado, decision.hordaActualizada.id]
        )

        await client.query(
            `UPDATE sector
             SET estado = $1,
                 poblacion = $2,
                 nivel_resistencia = $3
             WHERE id = $4`,
            [
                decision.sectorActualizado.estado,
                decision.sectorActualizado.poblacion,
                decision.sectorActualizado.nivel_resistencia,
                decision.sectorActualizado.id,
            ]
        )

        let nuevaHorda = null
        if (decision.nuevaHorda) {
            const nuevaHordaResult = await client.query(
                `INSERT INTO horda (sector_origen_id, nombre, nivel_infeccion, cantidad_zombies, estado)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
                [
                    decision.nuevaHorda.sector_origen_id,
                    decision.nuevaHorda.nombre,
                    decision.nuevaHorda.nivel_infeccion,
                    decision.nuevaHorda.cantidad_zombies,
                    decision.nuevaHorda.estado,
                ]
            )
            nuevaHorda = nuevaHordaResult.rows[0]
        }

        const ataqueTuvoContraofensiva = Boolean(decision.contraofensiva?.hubo || decision.ataque.es_contraofensiva)
        const recuperacionNota = decision.contraofensiva?.sector_recuperado ? ' y volvió a estar libre' : ''
        const ataqueNotas = decision.contraofensiva?.hubo
            ? `${decision.ataque.notas} Contraofensiva: ${decision.contraofensiva.sector_nombre} perdió ${decision.contraofensiva.bajas_zombies} zombies defensores${recuperacionNota}.`
            : decision.ataque.notas

        const ataqueResult = await client.query(
            `INSERT INTO ataque
             (horda_id, sector_objetivo_id, resultado, bajas_zombies, nivel_resistencia_al_momento, es_contraofensiva, notas)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [
                decision.ataque.horda_id,
                decision.ataque.sector_objetivo_id,
                decision.ataque.resultado,
                decision.ataque.bajas_zombies,
                decision.ataque.nivel_resistencia_al_momento,
                ataqueTuvoContraofensiva,
                ataqueNotas,
            ]
        )

        if (decision.contraofensiva?.hubo) {
            await client.query('UPDATE sector SET zombies_asignados = $1, estado = $2 WHERE id = $3', [
                decision.contraofensiva.zombies_asignados,
                decision.contraofensiva.sector_estado,
                decision.contraofensiva.sector_id,
            ])
        }

        const ciudadActualizadaResult = await client.query(
            'UPDATE ciudad SET zombies_disponibles = $1, estado = $2 WHERE id = $3 RETURNING *',
            [decision.ciudadActualizada.zombies_disponibles, decision.ciudadActualizada.estado, ciudadId]
        )

        await client.query('COMMIT')
        res.json({
            ...decision,
            ciudadActualizada: ciudadActualizadaResult.rows[0],
            nuevaHorda,
            ataque: ataqueResult.rows[0],
        })
    } catch (error) {
        await client.query('ROLLBACK')
        res.status(500).json({ error: 'Error al resolver el ataque' })
    } finally {
        client.release()
    }
}

// POST /api/ciudades/:id/redistribuir → mueve zombies entre pool y defensa de un sector.
export const redistribuirZombies = async (req, res) => {
    const ciudadId = Number(req.params.id)
    const { sectorId, cantidad } = req.body
    const delta = Number(cantidad)
    const client = await pool.connect()

    try {
        if (!Number.isInteger(delta) || delta === 0) {
            return res.status(400).json({ error: 'La cantidad debe ser un número entero distinto de 0' })
        }

        await client.query('BEGIN')

        const ciudadResult = await client.query('SELECT * FROM ciudad WHERE id = $1 FOR UPDATE', [ciudadId])
        const sectorResult = await client.query('SELECT * FROM sector WHERE id = $1 AND ciudad_id = $2 FOR UPDATE', [sectorId, ciudadId])

        if (ciudadResult.rows.length === 0 || sectorResult.rows.length === 0) {
            await client.query('ROLLBACK')
            return res.status(404).json({ error: 'Ciudad o sector no encontrado' })
        }

        const ciudad = ciudadResult.rows[0]
        const sector = sectorResult.rows[0]

        if (sector.estado !== 'infectado') {
            await client.query('ROLLBACK')
            return res.status(409).json({ error: 'Solo se pueden defender sectores infectados' })
        }

        if (delta > ciudad.zombies_disponibles) {
            await client.query('ROLLBACK')
            return res.status(400).json({ error: 'No hay suficientes zombies disponibles' })
        }

        if (delta < 0 && Math.abs(delta) > sector.zombies_asignados) {
            await client.query('ROLLBACK')
            return res.status(400).json({ error: 'El sector no tiene tantos zombies asignados' })
        }

        const zombiesDisponibles = ciudad.zombies_disponibles - delta
        const zombiesAsignados = sector.zombies_asignados + delta

        const ciudadActualizada = await client.query(
            'UPDATE ciudad SET zombies_disponibles = $1 WHERE id = $2 RETURNING *',
            [zombiesDisponibles, ciudadId]
        )
        const sectorActualizado = await client.query(
            'UPDATE sector SET zombies_asignados = $1 WHERE id = $2 RETURNING *',
            [zombiesAsignados, sector.id]
        )

        await client.query('COMMIT')
        res.json({ ciudad: ciudadActualizada.rows[0], sector: sectorActualizado.rows[0] })
    } catch (error) {
        await client.query('ROLLBACK')
        res.status(500).json({ error: 'Error al redistribuir zombies' })
    } finally {
        client.release()
    }
}

// PUT /api/ciudades/:id → edita una ciudad
export const updateCiudad = async (req, res) => {
    try {
        const { id } = req.params
        const { nombre, descripcion, total_sectores, estado, dificultad_global, zombies_disponibles } = req.body
        const validationError = validarDatosCiudad({ nombre, total_sectores, zombies_disponibles })
        if (validationError) {
            return res.status(400).json({ error: validationError })
        }

        const result = await pool.query(
            `UPDATE ciudad
             SET nombre = $1,
                 descripcion = $2,
                 total_sectores = $3,
                 estado = $4,
                 dificultad_global = $5,
                 zombies_disponibles = $6
             WHERE id = $7
             RETURNING *`,
            [nombre, descripcion, total_sectores, estado, dificultad_global, zombies_disponibles, id]
        )
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Ciudad no encontrada' })
        }
        res.json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar la ciudad' })
    }
}

// DELETE /api/ciudades/:id → borra una ciudad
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
