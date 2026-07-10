import { Router } from 'express'
import { getHordas, getHorda, createHorda, updateHorda, deleteHorda } from '../controllers/hordas.js'

const router = Router()

// GET /api/hordas → trae todas las hordas
router.get('/', getHordas)

// GET /api/hordas/:id → trae una horda por id
router.get('/:id', getHorda)

// POST /api/hordas → crea una horda nueva
router.post('/', createHorda)

// PUT /api/hordas/:id → edita una horda
router.put('/:id', updateHorda)

// DELETE /api/hordas/:id → borra una horda
router.delete('/:id', deleteHorda)

export default router