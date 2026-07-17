const DEV = '__DEV__' === 'true'
const BASE_URL = DEV ? 'http://localhost:3000/api' : 'https://zombiespread.onrender.com/api'

// ─── CIUDADES ───────────────────────────────────────────

// Trae todas las ciudades
export async function getCiudades() {
  const res = await fetch(`${BASE_URL}/ciudades`)
  return res.json()
}

// Trae una ciudad por su ID
export async function getCiudad(id) {
  const res = await fetch(`${BASE_URL}/ciudades/${id}`)
  return res.json()
}

// Crea una ciudad nueva. data = { nombre, descripcion, dificultad_global }
export async function createCiudad(data) {
  const res = await fetch(`${BASE_URL}/ciudades`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Edita una ciudad existente por su ID. data = { nombre, descripcion, estado, dificultad_global }
export async function updateCiudad(id, data) {
  const res = await fetch(`${BASE_URL}/ciudades/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Elimina una ciudad por su ID
export async function deleteCiudad(id) {
  const res = await fetch(`${BASE_URL}/ciudades/${id}`, { method: 'DELETE' })
  return res.json()
}

// ─── SECTORES ───────────────────────────────────────────

// Trae todos los sectores
export async function getSectores() {
  const res = await fetch(`${BASE_URL}/sectores`)
  return res.json()
}

// Trae un sector por su ID
export async function getSector(id) {
  const res = await fetch(`${BASE_URL}/sectores/${id}`)
  return res.json()
}

// Crea un sector nuevo. data = { ciudad_id, nombre, tipo, nivel_resistencia, poblacion }
export async function createSector(data) {
  const res = await fetch(`${BASE_URL}/sectores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Edita un sector existente por su ID. data = { nombre, tipo, nivel_resistencia, estado, poblacion }
export async function updateSector(id, data) {
  const res = await fetch(`${BASE_URL}/sectores/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Elimina un sector por su ID
export async function deleteSector(id) {
  const res = await fetch(`${BASE_URL}/sectores/${id}`, { method: 'DELETE' })
  return res.json()
}

// ─── HORDAS ─────────────────────────────────────────────

// Trae todas las hordas
export async function getHordas() {
  const res = await fetch(`${BASE_URL}/hordas`)
  return res.json()
}

// Trae una horda por su ID
export async function getHorda(id) {
  const res = await fetch(`${BASE_URL}/hordas/${id}`)
  return res.json()
}

// Crea una horda nueva. data = { sector_origen_id, nombre, nivel_infeccion, cantidad_zombies }
export async function createHorda(data) {
  const res = await fetch(`${BASE_URL}/hordas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Edita una horda existente por su ID. data = { nombre, nivel_infeccion, cantidad_zombies, estado }
export async function updateHorda(id, data) {
  const res = await fetch(`${BASE_URL}/hordas/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Elimina una horda por su ID
export async function deleteHorda(id) {
  const res = await fetch(`${BASE_URL}/hordas/${id}`, { method: 'DELETE' })
  return res.json()
}

// ─── ATAQUES ─────────────────────────────────────────────

// Trae todos los ataques
export async function getAtaques() {
  const res = await fetch(`${BASE_URL}/ataques`)
  return res.json()
}

// Trae un ataque por su ID
export async function getAtaque(id) {
  const res = await fetch(`${BASE_URL}/ataques/${id}`)
  return res.json()
}

// Crea un ataque nuevo. data = { horda_id, sector_objetivo_id, resultado, bajas_zombies, nivel_resistencia_al_momento }
export async function createAtaque(data) {
  const res = await fetch(`${BASE_URL}/ataques`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Edita un ataque existente por su ID. data = { resultado, bajas_zombies, notas }
export async function updateAtaque(id, data) {
  const res = await fetch(`${BASE_URL}/ataques/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  return res.json()
}

// Elimina un ataque por su ID
export async function deleteAtaque(id) {
  const res = await fetch(`${BASE_URL}/ataques/${id}`, { method: 'DELETE' })
  return res.json()
}

// ─── GENÉRICAS (para admin.js) ───────────────────────────────────────────────

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw new Error(data?.error ?? 'Error de API')
  return data
}

// Lista todos los registros de un endpoint
export function listResource(endpoint) {
  return request(endpoint)
}

// Crea un registro nuevo
export function createResource(endpoint, payload) {
  return request(endpoint, { method: 'POST', body: JSON.stringify(payload) })
}

// Edita un registro por ID
export function updateResource(endpoint, id, payload) {
  return request(`${endpoint}/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
}

// Elimina un registro por ID
export function deleteResource(endpoint, id) {
  return request(`${endpoint}/${id}`, { method: 'DELETE' })
}

// ─── JUEGO ──────────────────────────────────────────────

// Devuelve ciudad + sectores + hordas para pintar el mapa
export async function getEstadoCiudad(id) {
  const res = await fetch(`${BASE_URL}/ciudades/${id}/estado`)
  return res.json()
}

// Lanza un ataque. data = { hordaId, sectorObjetivoId, cantidadZombies }
export async function atacarCiudad(id, data) {
  const res = await fetch(`${BASE_URL}/ciudades/${id}/atacar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })

  const body = await res.json()

  if (!res.ok) {
    throw new Error(body.error ?? 'Error al atacar la ciudad')
  }

  return body
}

// Redistribuye zombies entre el pool de ciudad y la defensa de un sector.
// data = { sectorId, cantidad } donde cantidad > 0 asigna defensa y cantidad < 0 retira defensa.
export async function redistribuirCiudad(id, data) {
  const res = await fetch(`${BASE_URL}/ciudades/${id}/redistribuir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })

  const body = await res.json()

  if (!res.ok) {
    throw new Error(body.error ?? 'Error al redistribuir zombies')
  }

  return body
}