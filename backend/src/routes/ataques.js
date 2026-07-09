import { Router } from 'express'
import {
  getAtaques,
  getAtaque,
  createAtaque,
  updateAtaque,
  deleteAtaque,
  resolverAtaqueController,
} from '../controllers/ataques.js'

const router = Router()

// POST /api/ataques/resolver → resuelve un ataque con el motor y persiste el desenlace.
// (Va antes de /:id para que "resolver" no se confunda con un id.)
router.post('/resolver', resolverAtaqueController)

// GET /api/ataques → trae todos los ataques
router.get('/', getAtaques)

// GET /api/ataques/:id → trae un ataque por id
router.get('/:id', getAtaque)

// POST /api/ataques → crea un ataque (carga administrativa)
router.post('/', createAtaque)

// PUT /api/ataques/:id → edita un ataque
router.put('/:id', updateAtaque)

// DELETE /api/ataques/:id → borra un ataque
router.delete('/:id', deleteAtaque)

export default router
