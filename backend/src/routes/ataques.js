import { Router } from 'express'
import { getAtaques, getAtaque, createAtaque, updateAtaque, deleteAtaque } from '../controllers/ataques.js'

const router = Router()

router.get('/', getAtaques)
router.get('/:id', getAtaque)
router.post('/', createAtaque)
router.put('/:id', updateAtaque)
router.delete('/:id', deleteAtaque)

export default router
