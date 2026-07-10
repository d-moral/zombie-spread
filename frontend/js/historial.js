// ============================================================================
// historial.js — Página de historial de ataques (CSR)
// Pide los datos a la API REST y arma la tabla. No tiene lógica de negocio:
// solo muestra lo que el backend le devuelve.
// NOTA: cuando esté el wrapper común js/api.js (transversal del equipo),
// reemplazar las llamadas fetch de acá por ese módulo.
// ============================================================================

const API_BASE = 'http://localhost:3000/api'

// Elementos de la página.
const cuerpoTabla = document.getElementById('cuerpo-tabla')
const filtroCiudad = document.getElementById('filtro-ciudad')
const aviso = document.getElementById('aviso')
const btnRecargar = document.getElementById('recargar')

// Cache de los datos traídos, para poder filtrar sin volver a pedir.
let ataques = []
let sectoresPorId = {}
let hordasPorId = {}
let ciudadesPorId = {}

// --------------------------------------------------------------------------
// Carga de datos
// --------------------------------------------------------------------------

async function traerJson(ruta) {
  const res = await fetch(`${API_BASE}${ruta}`)
  if (!res.ok) throw new Error(`Error ${res.status} en ${ruta}`)
  return res.json()
}

async function cargarDatos() {
  mostrarMensaje('Cargando ataques…')
  try {
    // Traemos todo en paralelo. Sectores/hordas/ciudades sirven para mostrar
    // nombres en vez de ids.
    const [ataquesData, sectores, hordas, ciudades] = await Promise.all([
      traerJson('/ataques'),
      traerJson('/sectores').catch(() => []),
      traerJson('/hordas').catch(() => []),
      traerJson('/ciudades').catch(() => []),
    ])
    ataques = ataquesData
    sectoresPorId = indexarPorId(sectores)
    hordasPorId = indexarPorId(hordas)
    ciudadesPorId = indexarPorId(ciudades)
    ocultarAviso()
  } catch (error) {
    // Si el backend no está levantado, mostramos datos de ejemplo para poder
    // ver la página localmente, con un aviso claro de que NO son reales.
    usarDatosDeEjemplo()
    mostrarAviso('⚠ No se pudo conectar con la API (' + API_BASE +
      '). Se muestran datos de EJEMPLO para previsualizar el diseño.')
  }
  poblarFiltroCiudad()
  render()
}

function indexarPorId(lista) {
  const mapa = {}
  for (const item of lista) mapa[item.id] = item
  return mapa
}

// --------------------------------------------------------------------------
// Render
// --------------------------------------------------------------------------

function render() {
  const ciudadSel = filtroCiudad.value
  const filas = ataques.filter((a) => {
    if (ciudadSel === 'todas') return true
    const sector = sectoresPorId[a.sector_objetivo_id]
    return sector && String(sector.ciudad_id) === ciudadSel
  })

  if (filas.length === 0) {
    cuerpoTabla.innerHTML =
      '<tr><td colspan="7" class="vacio">No hay ataques registrados.</td></tr>'
    return
  }

  cuerpoTabla.innerHTML = filas.map(filaAtaque).join('')
}

function filaAtaque(a) {
  const horda = hordasPorId[a.horda_id]
  const sector = sectoresPorId[a.sector_objetivo_id]
  const nombreHorda = horda ? horda.nombre : `#${a.horda_id}`
  const nombreSector = sector ? sector.nombre : `#${a.sector_objetivo_id}`

  const claseResultado = a.resultado === 'victoria' ? 'victoria' : 'derrota'
  const badgeContra = a.es_contraofensiva
    ? '<span class="badge contra">Contra</span>'
    : '<span class="badge">Ofensiva</span>'

  return `
    <tr>
      <td data-label="Fecha">${formatearFecha(a.fecha)}</td>
      <td data-label="Horda">${escapar(nombreHorda)}</td>
      <td data-label="Sector objetivo">${escapar(nombreSector)}</td>
      <td data-label="Resultado"><span class="badge ${claseResultado}">${a.resultado}</span></td>
      <td data-label="Bajas">${a.bajas_zombies}</td>
      <td data-label="Resistencia">${a.nivel_resistencia_al_momento}</td>
      <td data-label="Tipo">${badgeContra}</td>
    </tr>`
}

function poblarFiltroCiudad() {
  const ciudades = Object.values(ciudadesPorId)
  // Dejamos la opción "Todas" y agregamos una por ciudad.
  filtroCiudad.innerHTML = '<option value="todas">Todas</option>' +
    ciudades.map((c) => `<option value="${c.id}">${escapar(c.nombre)}</option>`).join('')
}

// --------------------------------------------------------------------------
// Utilidades
// --------------------------------------------------------------------------

function formatearFecha(valor) {
  if (!valor) return '—'
  const f = new Date(valor)
  if (isNaN(f)) return valor
  return f.toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// Evita inyección de HTML al mostrar texto que viene de la API.
function escapar(texto) {
  const div = document.createElement('div')
  div.textContent = String(texto)
  return div.innerHTML
}

function mostrarMensaje(texto) {
  cuerpoTabla.innerHTML = `<tr><td colspan="7" class="vacio">${escapar(texto)}</td></tr>`
}

function mostrarAviso(texto) {
  aviso.textContent = texto
  aviso.hidden = false
}

function ocultarAviso() {
  aviso.hidden = true
}

// Datos de ejemplo para previsualizar sin backend (NO son reales).
function usarDatosDeEjemplo() {
  ciudadesPorId = { 1: { id: 1, nombre: 'Buenos Aires' } }
  sectoresPorId = {
    11: { id: 11, nombre: 'Palermo Hollywood', ciudad_id: 1 },
    12: { id: 12, nombre: 'La Boca', ciudad_id: 1 },
    14: { id: 14, nombre: 'Retiro', ciudad_id: 1 },
  }
  hordasPorId = {
    1: { id: 1, nombre: 'Los Descarnados' },
    2: { id: 2, nombre: 'Marea Gris' },
  }
  ataques = [
    { id: 3, horda_id: 2, sector_objetivo_id: 14, fecha: '2026-07-09T18:40:00',
      resultado: 'derrota', bajas_zombies: 40, nivel_resistencia_al_momento: 4, es_contraofensiva: false },
    { id: 2, horda_id: 1, sector_objetivo_id: 12, fecha: '2026-07-09T18:20:00',
      resultado: 'victoria', bajas_zombies: 12, nivel_resistencia_al_momento: 2, es_contraofensiva: true },
    { id: 1, horda_id: 1, sector_objetivo_id: 11, fecha: '2026-07-09T18:05:00',
      resultado: 'victoria', bajas_zombies: 8, nivel_resistencia_al_momento: 2, es_contraofensiva: false },
  ]
}

// --------------------------------------------------------------------------
// Eventos
// --------------------------------------------------------------------------

filtroCiudad.addEventListener('change', render)
btnRecargar.addEventListener('click', cargarDatos)

// Arranque.
cargarDatos()
