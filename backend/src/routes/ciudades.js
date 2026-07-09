import { Router } from 'express'
import { getCiudades, getCiudad, createCiudad, updateCiudad, deleteCiudad, getEstadoCiudad } from '../controllers/ciudades.js'

const router = Router()

// GET /api/ciudades → trae todas las ciudades
router.get('/', getCiudades)

// GET /api/ciudades/:id → trae una ciudad por id
router.get('/:id', getCiudad)

// POST /api/ciudades → crea una ciudad nueva
router.post('/', createCiudad)

// PUT /api/ciudades/:id → edita una ciudad
router.put('/:id', updateCiudad)

// DELETE /api/ciudades/:id → borra una ciudad
router.delete('/:id', deleteCiudad)

// GET /api/ciudades/:id/estado
router.get('/:id/estado', getEstadoCiudad)

export default router
