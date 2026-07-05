import { Router } from 'express'

const router = Router()

// GET --> trae todas las ciudades
router.get('/', (req, res) => {
    res.json([])
})

// GET --> trae una ciudad por id
router.get('/:id', (req, res) => {
    res.json({})
})

// POST --> crea una ciudad nueva
router.post('/', (req, res) => {
    res.json({})
})

// PUT --> edita una ciudad
router.put('/:id', (req, res) => {
    res.json({})
})

// DELETE --> borra una ciudad
router.delete('/:id', (req, res) => {
    res.json({})
})

export default router
