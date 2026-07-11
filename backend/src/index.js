import express from 'express'
import cors from 'cors'
import ciudadesRouter from './routes/ciudades.js'
import sectoresRouter from './routes/sectores.js'
import hordasRouter from './routes/hordas.js'
import ataquesRouter from './routes/ataques.js'

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use('/api/ciudades', ciudadesRouter)
app.use('/api/sectores', sectoresRouter)
app.use('/api/hordas', hordasRouter)
app.use('/api/ataques', ataquesRouter)

app.get('/', (req, res) => {
    res.send('ZombieSpread API corriendo')
})

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`)
})
