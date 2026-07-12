import { Router } from 'express'
import {
    getCiudades,
    getCiudad,
    getEstadoCiudad,
    createCiudad,
    atacarCiudad,
    redistribuirZombies,
    updateCiudad,
    deleteCiudad,
} from '../controllers/ciudades.js'

const router = Router()

// GET /api/ciudades → trae todas las ciudades
router.get('/', getCiudades)

// GET /api/ciudades/:id/estado → trae ciudad + sectores + hordas + resumen
router.get('/:id/estado', getEstadoCiudad)

// POST /api/ciudades/:id/atacar → resuelve un ataque con el motor del backend
router.post('/:id/atacar', atacarCiudad)

// POST /api/ciudades/:id/redistribuir → mueve zombies entre pool y defensa
router.post('/:id/redistribuir', redistribuirZombies)

// GET /api/ciudades/:id → trae una ciudad por id
router.get('/:id', getCiudad)

// POST /api/ciudades → crea una ciudad nueva
router.post('/', createCiudad)

// PUT /api/ciudades/:id → edita una ciudad
router.put('/:id', updateCiudad)

// DELETE /api/ciudades/:id → borra una ciudad
router.delete('/:id', deleteCiudad)

export default router
