import express from 'express'
import ciudadesRouter from './routes/ciudades.js'


const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())
app.use('/api/ciudades', ciudadesRouter)

app.get('/', (req, res) => {
    res.send('ZombieSpread API corriendo')
})

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`)
})