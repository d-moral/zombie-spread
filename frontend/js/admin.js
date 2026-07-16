import {
  createResource,
  deleteResource,
  listResource,
  updateResource,
} from './api.js'
import { escapeAttribute, escapeHtml } from './html.js'

// ─── Configuración de entidades ──────────────────────────────────────────────
const adminTables = [
  {
    name: 'Ciudades',
    entity: 'ciudad',
    endpoint: '/ciudades',
    fields: [
      { key: 'nombre',              label: 'Nombre',              type: 'text' },
      { key: 'descripcion',         label: 'Descripción',         type: 'text' },
      { key: 'total_sectores',      label: 'Total sectores',      type: 'number', min: 1 },
      { key: 'estado',              label: 'Estado',              type: 'select', options: ['en_juego', 'conquistada', 'contenida'] },
      { key: 'dificultad_global',   label: 'Dificultad',          type: 'select', options: ['facil', 'media', 'dificil'] },
      { key: 'zombies_disponibles', label: 'Zombies disponibles', type: 'number', min: 0 },
    ],
  },
  {
    name: 'Sectores',
    entity: 'sector',
    endpoint: '/sectores',
    fields: [
      { key: 'ciudad_id',         label: 'Ciudad',            type: 'relation', resource: 'ciudades' },
      { key: 'nombre',            label: 'Nombre',            type: 'text' },
      { key: 'tipo',              label: 'Tipo',              type: 'select', options: ['residencial', 'industrial', 'militar', 'sanitario', 'comercial'] },
      { key: 'nivel_resistencia', label: 'Nivel resistencia', type: 'number', min: 1, max: 5 },
      { key: 'estado',            label: 'Estado',            type: 'select', options: ['libre', 'infectado'] },
      { key: 'poblacion',         label: 'Población',         type: 'number', min: 0 },
      { key: 'genera_hordas',     label: 'Genera hordas',     type: 'checkbox' },
      { key: 'zombies_asignados', label: 'Zombies asignados', type: 'number', min: 0, hint: 'Defensa inicial. Durante el juego se modifica desde Redistribuir Defensa.' },
    ],
  },
  {
    name: 'Hordas',
    entity: 'horda',
    endpoint: '/hordas',
    fields: [
      { key: 'sector_origen_id', label: 'Sector origen',    type: 'relation', resource: 'sectores' },
      { key: 'nombre',           label: 'Nombre',           type: 'text' },
      { key: 'nivel_infeccion',  label: 'Nivel infección',  type: 'number', min: 1, max: 5 },
      { key: 'cantidad_zombies', label: 'Cantidad zombies', type: 'number', min: 0 },
      { key: 'estado',           label: 'Estado',           type: 'select', options: ['activa', 'erradicada'] },
    ],
  },
  {
    name: 'Ataques',
    entity: 'ataque',
    endpoint: '/ataques',
    fields: [
      { key: 'horda_id',                    label: 'Horda',                      type: 'relation', resource: 'hordas' },
      { key: 'sector_objetivo_id',          label: 'Sector objetivo',            type: 'relation', resource: 'sectores' },
      { key: 'resultado',                   label: 'Resultado',                  type: 'select', options: ['victoria', 'derrota'] },
      { key: 'bajas_zombies',               label: 'Bajas zombies',              type: 'number', min: 0 },
      { key: 'nivel_resistencia_al_momento',label: 'Resistencia al momento',     type: 'number', min: 1, max: 5 },
      { key: 'es_contraofensiva',           label: 'Es contraofensiva',          type: 'checkbox' },
      { key: 'notas',                       label: 'Notas',                      type: 'text' },
    ],
  },
]

// ─── Referencias al DOM ───────────────────────────────────────────────────────
const adminTabs    = document.getElementById('admin-tabs')
const entityTitle  = document.getElementById('admin-entity-title')
const entityEndpoint = document.getElementById('admin-entity-endpoint')
const adminForm    = document.getElementById('admin-form')
const tableHead    = document.getElementById('admin-table-head')
const tableBody    = document.getElementById('admin-table-body')
const adminPagination = document.getElementById('admin-pagination')
const deleteConfirmModal = document.getElementById('delete-confirm-modal')
const deleteConfirmMessage = document.getElementById('delete-confirm-message')
const deleteConfirmAccept = document.getElementById('delete-confirm-accept')
const deleteConfirmCancel = document.getElementById('delete-confirm-cancel')

const PAGE_SIZE = 5

let currentConfig = adminTables[0]
let editingId     = null
let lookupData    = {}
let currentPage   = 1
let pendingDeleteConfirmation = null
let deleteConfirmationTrigger = null

const relationResources = {
  ciudades: { endpoint: '/ciudades', labelKey: 'nombre' },
  sectores: { endpoint: '/sectores', labelKey: 'nombre' },
  hordas:   { endpoint: '/hordas',   labelKey: 'nombre' },
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function renderTabs() {
  adminTabs.innerHTML = adminTables
    .map((config) => `
      <button class="admin-tab" data-entity="${escapeAttribute(config.entity)}">
        ${escapeHtml(config.name)}
      </button>
    `)
    .join('')
}

// ─── Formateo de texto para mostrar ───────────────────────────────────────────
const etiquetasOpciones = {
  en_juego:     'En juego',
  conquistada:  'Conquistada',
  contenida:    'Contenida',
  facil:        'Fácil',
  media:        'Media',
  dificil:      'Difícil',
  residencial:  'Residencial',
  industrial:   'Industrial',
  militar:      'Militar',
  sanitario:    'Sanitario',
  comercial:    'Comercial',
  libre:        'Libre',
  infectado:    'Infectado',
  activa:       'Activa',
  erradicada:   'Erradicada',
  victoria:     'Victoria',
  derrota:      'Derrota',
}

function formatOption(value) {
  return etiquetasOpciones[value] ?? value
}

function extractRows(response) {
  if (Array.isArray(response)) return response
  return response?.data ?? []
}

function extractPagination(response) {
  return Array.isArray(response) ? null : response?.pagination ?? null
}

function relationLabel(field, value) {
  const relation = lookupData[field.resource] ?? []
  const option = relation.find((item) => String(item.id) === String(value))
  return option?.nombre ?? value ?? ''
}

function formatCellValue(value, field = null) {
  if (field?.type === 'relation') {
    return relationLabel(field, value)
  }

  if (typeof value === 'string' && etiquetasOpciones[value]) {
    return formatOption(value)
  }
  return value ?? ''
}

async function loadLookups(config) {
  const resources = [...new Set(config.fields.filter((field) => field.type === 'relation').map((field) => field.resource))]

  await Promise.all(resources.map(async (resource) => {
    if (lookupData[resource]) return

    const relationConfig = relationResources[resource]
    const response = await listResource(relationConfig.endpoint)
    lookupData[resource] = extractRows(response)
  }))
}

// ─── Input por tipo de campo ──────────────────────────────────────────────────
function inputForField(field, row = {}) {
  const value = row[field.key] ?? ''

  if (field.type === 'select') {
    const options = field.options
      .map((opt) => `<option value="${escapeAttribute(opt)}" ${value === opt ? 'selected' : ''}>${escapeHtml(formatOption(opt))}</option>`)
      .join('')
    return `<select name="${escapeAttribute(field.key)}">${options}</select>`
  }

  if (field.type === 'relation') {
    const relation = lookupData[field.resource] ?? []
    const options = relation
      .map((item) => `<option value="${escapeAttribute(item.id)}" ${String(value) === String(item.id) ? 'selected' : ''}>${escapeHtml(item.nombre)}</option>`)
      .join('')

    return `<select name="${escapeAttribute(field.key)}">
      <option value="">Seleccioná ${escapeHtml(field.label.toLowerCase())}</option>
      ${options}
    </select>`
  }

  if (field.type === 'checkbox') {
    return `<input type="checkbox" name="${escapeAttribute(field.key)}" ${value ? 'checked' : ''} />`
  }

  return `<input
    type="${field.type === 'number' ? 'number' : 'text'}"
    name="${escapeAttribute(field.key)}"
    value="${escapeAttribute(value)}"
    ${field.type === 'number' && field.min !== undefined ? `min="${escapeAttribute(field.min)}"` : ''}
    ${field.type === 'number' && field.max !== undefined ? `max="${escapeAttribute(field.max)}"` : ''}
  />${field.hint ? `<small class="admin-field-hint">${escapeHtml(field.hint)}</small>` : ''}`
}

// ─── Formulario ───────────────────────────────────────────────────────────────
function renderForm(config, row = {}) {
  const singular = {
    'Ciudades': 'Ciudad',
    'Sectores': 'Sector',
    'Hordas':   'Horda',
    'Ataques':  'Ataque',
  }

  const genero = {
    'Ciudades': 'f',
    'Sectores': 'm',
    'Hordas':   'f',
    'Ataques':  'm',
  }

  const nombreSingular = singular[config.name]
  const prefijoNuevo = genero[config.name] === 'f' ? 'Nueva' : 'Nuevo'

  const titulo = editingId
    ? `Editar ${nombreSingular}`
    : `${prefijoNuevo} ${nombreSingular}`

  adminForm.innerHTML = `
    <h3>${escapeHtml(titulo)}</h3>
    <p id="admin-form-message" class="admin-message" hidden></p>
    <div class="admin-form__grid">
      ${config.fields.map((field) => `
        <label>
          <span>${escapeHtml(field.label)}</span>
          ${inputForField(field, row)}
        </label>
      `).join('')}
    </div>
    <div class="action-row">
      ${editingId ? `<button type="button" class="btn btn--ghost" id="btn-cancelar">Cancelar</button>` : ''}
      <button type="submit" class="btn">${escapeHtml(titulo)}</button>
    </div>
  `

  document.getElementById('btn-cancelar')?.addEventListener('click', () => {
    editingId = null
    renderForm(currentConfig)
  })
}

// ─── Tabla ────────────────────────────────────────────────────────────────────
function renderTable(config, rows) {
  const tableFields = [{ key: 'id', label: 'ID' }, ...config.fields]

  tableHead.innerHTML = `
    <tr>
      ${tableFields.map((field) => `<th>${escapeHtml(field.label)}</th>`).join('')}
      <th>Acciones</th>
    </tr>
  `

  if (rows.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="${tableFields.length + 1}" class="vacio">No hay registros.</td></tr>`
    return
  }

  tableBody.innerHTML = rows.map((row) => `
    <tr>
      ${tableFields.map((field) => `<td data-label="${escapeAttribute(field.label)}">${escapeHtml(formatCellValue(row[field.key], field))}</td>`).join('')}
      <td>
        <div class="action-row">
          <button class="btn btn--ghost" data-action="editar" data-id="${escapeAttribute(row.id)}">Editar</button>
          <button class="btn btn--ghost" data-action="borrar" data-id="${escapeAttribute(row.id)}">Borrar</button>
        </div>
      </td>
    </tr>
  `).join('')
}

// ─── Payload del formulario ───────────────────────────────────────────────────
function formPayload(config) {
  const payload = {}
  config.fields.forEach((field) => {
    const el = adminForm.querySelector(`[name="${field.key}"]`)
    if (!el) return
    if (field.type === 'checkbox') {
      payload[field.key] = el.checked
    } else if (field.type === 'number' || field.type === 'relation') {
      payload[field.key] = el.value !== '' ? Number(el.value) : null
    } else {
      payload[field.key] = el.value
    }
  })
  return payload
}

function validatePayload(config, payload) {
  const errors = []

  config.fields.forEach((field) => {
    const value = payload[field.key]

    if (field.type === 'relation') {
      if (!Number.isInteger(value) || value <= 0) {
        errors.push(`Seleccioná ${field.label.toLowerCase()}.`)
      }
      return
    }

    if (field.type !== 'number') return
    if (value === null || value === undefined) return

    if (!Number.isFinite(value)) {
      errors.push(`${field.label} debe ser un número válido.`)
      return
    }

    if (field.min !== undefined && value < field.min) {
      errors.push(`${field.label} debe ser mayor o igual a ${field.min}.`)
    }

    if (field.max !== undefined && value > field.max) {
      errors.push(`${field.label} debe ser menor o igual a ${field.max}.`)
    }
  })

  return errors
}

function showAdminMessage(message, type = 'error') {
  const messageElement = document.getElementById('admin-form-message')
  if (!messageElement) return

  messageElement.hidden = false
  messageElement.dataset.type = type
  messageElement.textContent = message
}

function clearAdminMessage() {
  const messageElement = document.getElementById('admin-form-message')
  if (!messageElement) return

  messageElement.hidden = true
  messageElement.textContent = ''
  delete messageElement.dataset.type
}

function showDeleteConfirmation(config, id, triggerElement) {
  deleteConfirmationTrigger = triggerElement
  deleteConfirmMessage.textContent = `¿Seguro que querés eliminar este registro de ${config.name.toLowerCase()}? ID: ${id}.`
  deleteConfirmModal.hidden = false
  deleteConfirmAccept.focus()

  return new Promise((resolve) => {
    pendingDeleteConfirmation = resolve
  })
}

function closeDeleteConfirmation(confirmed) {
  if (deleteConfirmModal.hidden) return

  deleteConfirmModal.hidden = true
  pendingDeleteConfirmation?.(confirmed)
  pendingDeleteConfirmation = null

  if (deleteConfirmationTrigger?.isConnected) {
    deleteConfirmationTrigger.focus()
  }
  deleteConfirmationTrigger = null
}

function trapDeleteConfirmationFocus(event) {
  const focusableElements = [deleteConfirmCancel, deleteConfirmAccept]
  const firstElement = focusableElements[0]
  const lastElement = focusableElements[focusableElements.length - 1]

  if (!focusableElements.includes(document.activeElement)) {
    event.preventDefault()
    firstElement.focus()
    return
  }

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault()
    lastElement.focus()
    return
  }

  if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault()
    firstElement.focus()
  }
}

async function refreshLookups(config) {
  lookupData = {}
  await loadLookups(config)
}

function renderPagination(pagination) {
  if (!pagination) {
    adminPagination.innerHTML = ''
    return
  }

  adminPagination.innerHTML = `
    <button class="btn" type="button" data-page-action="prev" ${pagination.page <= 1 ? 'disabled' : ''}>Anterior</button>
    <span>Página ${escapeHtml(pagination.page)} de ${escapeHtml(pagination.totalPages)} · ${escapeHtml(pagination.total)} registros</span>
    <button class="btn" type="button" data-page-action="next" ${pagination.page >= pagination.totalPages ? 'disabled' : ''}>Siguiente</button>
  `
}

// ─── Carga de filas ───────────────────────────────────────────────────────────
async function loadRows(config) {
  tableBody.innerHTML = `<tr><td colspan="10" class="vacio">Cargando...</td></tr>`
  try {
    const response = await listResource(`${config.endpoint}?page=${currentPage}&limit=${PAGE_SIZE}`)
    const rows = extractRows(response)
    const pagination = extractPagination(response)

    if (pagination && currentPage > pagination.totalPages) {
      currentPage = pagination.totalPages
      await loadRows(config)
      return
    }

    renderTable(config, rows)
    renderPagination(pagination)
    entityEndpoint.textContent = pagination
      ? `${pagination.total} registro${pagination.total === 1 ? '' : 's'}`
      : `${rows.length} registro${rows.length === 1 ? '' : 's'}`
  } catch (error) {
    tableBody.innerHTML = `<tr><td colspan="10" class="vacio">Error al cargar: ${escapeHtml(error.message)}</td></tr>`
    adminPagination.innerHTML = ''
  }
}

// ─── Render completo ──────────────────────────────────────────────────────────
async function renderAdmin(config) {
  currentConfig = config
  editingId = null
  currentPage = 1
  entityTitle.textContent = config.name
  await loadLookups(config)
  renderForm(config)
  await loadRows(config)

  // Highlight active tab
  const tabs = adminTabs.querySelectorAll('.admin-tab')
  tabs.forEach((tab) => {
    if (tab.dataset.entity === config.entity) {
      tab.classList.add('is-active')
    } else {
      tab.classList.remove('is-active')
    }
  })
}

// ─── Eventos ──────────────────────────────────────────────────────────────────

// Click en tabs → cambiar entidad
adminTabs.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-entity]')
  if (!btn) return
  const config = adminTables.find((t) => t.entity === btn.dataset.entity)
  if (config) await renderAdmin(config)
})

deleteConfirmAccept.addEventListener('click', () => closeDeleteConfirmation(true))
deleteConfirmCancel.addEventListener('click', () => closeDeleteConfirmation(false))
deleteConfirmModal.addEventListener('click', (event) => {
  if (event.target === deleteConfirmModal) closeDeleteConfirmation(false)
})
document.addEventListener('keydown', (event) => {
  if (deleteConfirmModal.hidden) return

  if (event.key === 'Escape') {
    closeDeleteConfirmation(false)
    return
  }

  if (event.key === 'Tab') {
    trapDeleteConfirmationFocus(event)
  }
})

adminPagination.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-page-action]')
  if (!btn || btn.disabled) return

  if (btn.dataset.pageAction === 'prev') {
    currentPage = Math.max(1, currentPage - 1)
  }

  if (btn.dataset.pageAction === 'next') {
    currentPage += 1
  }

  await loadRows(currentConfig)
})

// Submit del form → crear o editar
adminForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  clearAdminMessage()

  const payload = formPayload(currentConfig)
  const validationErrors = validatePayload(currentConfig, payload)
  if (validationErrors.length > 0) {
    showAdminMessage(validationErrors.join(' '))
    return
  }

  try {
    if (editingId) {
      await updateResource(currentConfig.endpoint, editingId, payload)
      showAdminMessage('Registro actualizado correctamente.', 'success')
    } else {
      await createResource(currentConfig.endpoint, payload)
      showAdminMessage('Registro creado correctamente.', 'success')
    }
    editingId = null
    currentPage = 1
    await refreshLookups(currentConfig)
    renderForm(currentConfig)
    showAdminMessage('Registro guardado correctamente.', 'success')
    await loadRows(currentConfig)
  } catch (error) {
    showAdminMessage(`No se pudo guardar el registro: ${error.message}`)
  }
})

// Click en editar o borrar dentro de la tabla
tableBody.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-action]')
  if (!btn) return
  const { id, action } = btn.dataset

  if (action === 'borrar') {
    const deleteConfig = currentConfig
    const confirmed = await showDeleteConfirmation(deleteConfig, id, btn)
    if (!confirmed) return

    clearAdminMessage()
    try {
      await deleteResource(deleteConfig.endpoint, id)
      await refreshLookups(deleteConfig)
      await loadRows(deleteConfig)
      showAdminMessage('Registro eliminado correctamente.', 'success')
    } catch (error) {
      showAdminMessage(`No se pudo borrar el registro: ${error.message}`)
    }
  }

  if (action === 'editar') {
    try {
      const response = await listResource(currentConfig.endpoint)
      const rows = extractRows(response)
      const row = rows.find((r) => String(r.id) === String(id))
      if (row) {
        editingId = id
        renderForm(currentConfig, row)
      }
    } catch (error) {
      showAdminMessage(`No se pudo cargar el registro: ${error.message}`)
    }
  }
})

// ─── Arranque ─────────────────────────────────────────────────────────────────
renderTabs()
renderAdmin(adminTables[0])