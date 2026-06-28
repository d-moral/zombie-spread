const express = require('express')
const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())

app.get('/', (req,res) => {
    res.send('ZombieSpread API corriendo')
})

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`)
})