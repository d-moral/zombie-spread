import pool from "../db.js";
import { getPagination, paginatedResponse } from "../utils/pagination.js";

// GET /api/sectores → lista sectores. Permite filtrar por ciudad_id y paginar con page/limit.
export const getSectores = async (req, res) => {
  try {
    const { ciudad_id } = req.query;
    const pagination = getPagination(req.query);

    const whereClause = ciudad_id ? "WHERE ciudad_id = $1" : "";
    const params = ciudad_id ? [ciudad_id] : [];

    if (!pagination.hasPagination) {
      const result = await pool.query(`SELECT * FROM sector ${whereClause} ORDER BY id`, params);
      return res.json(result.rows);
    }

    const resultParams = [...params, pagination.limit, pagination.offset];
    const [result, countResult] = await Promise.all([
      pool.query(`SELECT * FROM sector ${whereClause} ORDER BY id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, resultParams),
      pool.query(`SELECT COUNT(*)::int AS total FROM sector ${whereClause}`, params),
    ]);

    return res.json(paginatedResponse(result.rows, countResult.rows[0].total, pagination));
  } catch (error) {
    res.status(500).json({ error: "Error al obtener sectores" });
  }
};

// GET /api/sectores/:id → trae un sector por id.
export const getSector = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query("SELECT * FROM sector WHERE id = $1", [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Sector no encontrado" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener el sector" });
  }
};

function validarDatosSector({ ciudad_id, nombre, nivel_resistencia, poblacion, zombies_asignados }) {
  if (!Number.isInteger(Number(ciudad_id)) || Number(ciudad_id) <= 0) {
    return "La ciudad del sector es obligatoria.";
  }

  if (!nombre || String(nombre).trim() === "") {
    return "El nombre del sector es obligatorio.";
  }

  if (!Number.isInteger(Number(nivel_resistencia)) || Number(nivel_resistencia) < 1) {
    return "El nivel de resistencia debe ser un entero mayor o igual a 1.";
  }

  if (!Number.isInteger(Number(poblacion)) || Number(poblacion) < 0) {
    return "La población debe ser un entero mayor o igual a 0.";
  }

  if (!Number.isInteger(Number(zombies_asignados)) || Number(zombies_asignados) < 0) {
    return "Los zombies asignados deben ser un entero mayor o igual a 0.";
  }

  return null;
}

// POST /api/sectores → crea un sector.
export const createSector = async (req, res) => {
  try {
    const {
      ciudad_id,
      nombre,
      tipo,
      nivel_resistencia = 1,
      estado = "libre",
      poblacion = 0,
      genera_hordas = false,
      zombies_asignados = 0,
    } = req.body;

    const validationError = validarDatosSector({
      ciudad_id,
      nombre,
      nivel_resistencia,
      poblacion,
      zombies_asignados,
    });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const result = await pool.query(
      `INSERT INTO sector
             (ciudad_id, nombre, tipo, nivel_resistencia, estado, poblacion, genera_hordas, zombies_asignados)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
      [
        ciudad_id,
        nombre,
        tipo,
        nivel_resistencia,
        estado,
        poblacion,
        genera_hordas,
        zombies_asignados,
      ],
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Error al crear el sector" });
  }
};

// PUT /api/sectores/:id → actualiza un sector completo.
export const updateSector = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      ciudad_id,
      nombre,
      tipo,
      nivel_resistencia,
      estado,
      poblacion,
      genera_hordas,
      zombies_asignados,
    } = req.body;

    const validationError = validarDatosSector({
      ciudad_id,
      nombre,
      nivel_resistencia,
      poblacion,
      zombies_asignados,
    });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const result = await pool.query(
      `UPDATE sector
             SET ciudad_id = $1,
                 nombre = $2,
                 tipo = $3,
                 nivel_resistencia = $4,
                 estado = $5,
                 poblacion = $6,
                 genera_hordas = $7,
                 zombies_asignados = $8
             WHERE id = $9
             RETURNING *`,
      [
        ciudad_id,
        nombre,
        tipo,
        nivel_resistencia,
        estado,
        poblacion,
        genera_hordas,
        zombies_asignados,
        id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Sector no encontrado" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Error al actualizar el sector" });
  }
};

// DELETE /api/sectores/:id → elimina un sector.
export const deleteSector = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      "DELETE FROM sector WHERE id = $1 RETURNING *",
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Sector no encontrado" });
    }

    res.json({ mensaje: "Sector eliminado", sector: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: "Error al eliminar el sector" });
  }
};
