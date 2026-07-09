import express from 'express'
import ciudadesRouter from './routes/ciudades.js'
import ataquesRouter from './routes/ataques.js'
import cors from 'cors'

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use('/api/ciudades', ciudadesRouter)
app.use('/api/ataques', ataquesRouter)

app.get('/', (req, res) => {
    res.send('ZombieSpread API corriendo')
})

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`)
})