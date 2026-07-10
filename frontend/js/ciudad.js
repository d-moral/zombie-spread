// Trae el id de la ciudad de la URL
const params = new URLSearchParams(window.location.search)
const ciudadId = params.get('id')

async function cargarCiudad() {
    try {
        const respuesta = await fetch(`http://localhost:3000/api/ciudades/${ciudadId}/estado`)
        const data = await respuesta.json()

        // Actualiza los stats de registro
        document.getElementById('zombies-disponibles').textContent = data.ciudad.zombies_disponibles + ' Z'
        document.getElementById('civiles-total').textContent = data.ciudad.total_sectores + ' H'
        document.getElementById('zonas-libres').textContent = data.sectores.filter(s => s.estado === 'libre').length

        // Carga las zonas
        const zonaslibres = document.getElementById('lista-zonas-libres')
        const zonasDominadas = document.getElementById('lista-zonas-dominadas')

        data.sectores.forEach(sector => {
            const card = `
                <div class="card-zona">
                    <h3>${sector.nombre}</h3>
                    <h5>DIFICULTAD DE ASALTO: ${sector.nivel_resistencia}</h5>
                    <h6>Defensa: ${sector.zombies_asignados}</h6>
                    <h6>Población: ${sector.poblacion}</h6>
                    ${sector.estado === 'libre' ? '<button onclick="atacar(' + sector.id + ')">INVADIR</button>' : ''}
                </div>
            `
            if (sector.estado === 'libre') {
                zonaslibres.innerHTML += card
            } else {
                zonasDominadas.innerHTML += card
            }
        })

    } catch (error) {
        console.error('Error al cargar ciudad:', error)
    }
}

async function atacar(sectorId) {
    console.log('atacar sector', sectorId)
    // Por ahora solo loguea, después implementamos el ataque real
}

cargarCiudad()