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
      { key: 'total_sectores',      label: 'Total sectores',      type: 'number' },
      { key: 'estado',              label: 'Estado',              type: 'select', options: ['en_juego', 'conquistada', 'contenida'] },
      { key: 'dificultad_global',   label: 'Dificultad',          type: 'select', options: ['facil', 'media', 'dificil'] },
      { key: 'zombies_disponibles', label: 'Zombies disponibles', type: 'number' },
    ],
  },
  {
    name: 'Sectores',
    entity: 'sector',
    endpoint: '/sectores',
    fields: [
      { key: 'ciudad_id',         label: 'Ciudad ID',         type: 'number' },
      { key: 'nombre',            label: 'Nombre',            type: 'text' },
      { key: 'tipo',              label: 'Tipo',              type: 'select', options: ['residencial', 'industrial', 'militar', 'sanitario', 'comercial'] },
      { key: 'nivel_resistencia', label: 'Nivel resistencia', type: 'number' },
      { key: 'estado',            label: 'Estado',            type: 'select', options: ['libre', 'infectado', 'erradicado'] },
      { key: 'poblacion',         label: 'Población',         type: 'number' },
      { key: 'genera_hordas',     label: 'Genera hordas',     type: 'checkbox' },
      { key: 'zombies_asignados', label: 'Zombies asignados', type: 'number' },
    ],
  },
  {
    name: 'Hordas',
    entity: 'horda',
    endpoint: '/hordas',
    fields: [
      { key: 'sector_origen_id', label: 'Sector origen ID', type: 'number' },
      { key: 'nombre',           label: 'Nombre',           type: 'text' },
      { key: 'nivel_infeccion',  label: 'Nivel infección',  type: 'number' },
      { key: 'cantidad_zombies', label: 'Cantidad zombies', type: 'number' },
      { key: 'estado',           label: 'Estado',           type: 'select', options: ['activa', 'erradicada'] },
    ],
  },
  {
    name: 'Ataques',
    entity: 'ataque',
    endpoint: '/ataques',
    fields: [
      { key: 'horda_id',                    label: 'Horda ID',                   type: 'number' },
      { key: 'sector_objetivo_id',          label: 'Sector objetivo ID',         type: 'number' },
      { key: 'resultado',                   label: 'Resultado',                  type: 'select', options: ['victoria', 'derrota'] },
      { key: 'bajas_zombies',               label: 'Bajas zombies',              type: 'number' },
      { key: 'nivel_resistencia_al_momento',label: 'Resistencia al momento',     type: 'number' },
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

let currentConfig = adminTables[0]
let editingId     = null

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
  erradicado:   'Erradicado',
  activa:       'Activa',
  erradicada:   'Erradicada',
  victoria:     'Victoria',
  derrota:      'Derrota',
}

function formatOption(value) {
  return etiquetasOpciones[value] ?? value
}

function formatCellValue(value) {
  if (typeof value === 'string' && etiquetasOpciones[value]) {
    return formatOption(value)
  }
  return value ?? ''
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

  if (field.type === 'checkbox') {
    return `<input type="checkbox" name="${escapeAttribute(field.key)}" ${value ? 'checked' : ''} />`
  }

  return `<input
    type="${field.type === 'number' ? 'number' : 'text'}"
    name="${escapeAttribute(field.key)}"
    value="${escapeAttribute(value)}"
  />`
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
  const keys = ['id', ...config.fields.map((f) => f.key)]
  const labels = ['ID', ...config.fields.map((f) => f.label)]

  tableHead.innerHTML = `
    <tr>
      ${labels.map((l) => `<th>${escapeHtml(l)}</th>`).join('')}
      <th>Acciones</th>
    </tr>
  `

  if (rows.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="${keys.length + 1}" class="vacio">No hay registros.</td></tr>`
    return
  }

  tableBody.innerHTML = rows.map((row) => `
    <tr>
      ${keys.map((k) => `<td data-label="${escapeAttribute(k)}">${escapeHtml(formatCellValue(row[k]))}</td>`).join('')}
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
    } else if (field.type === 'number') {
      payload[field.key] = el.value !== '' ? Number(el.value) : null
    } else {
      payload[field.key] = el.value
    }
  })
  return payload
}

// ─── Carga de filas ───────────────────────────────────────────────────────────
async function loadRows(config) {
  tableBody.innerHTML = `<tr><td colspan="10" class="vacio">Cargando...</td></tr>`
  try {
    const rows = await listResource(config.endpoint)
    renderTable(config, rows)
    entityEndpoint.textContent = `${rows.length} registro${rows.length === 1 ? '' : 's'}`
  } catch (error) {
    tableBody.innerHTML = `<tr><td colspan="10" class="vacio">Error al cargar: ${escapeHtml(error.message)}</td></tr>`
  }
}

// ─── Render completo ──────────────────────────────────────────────────────────
async function renderAdmin(config) {
  currentConfig = config
  editingId = null
  entityTitle.textContent = config.name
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

// Submit del form → crear o editar
adminForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const payload = formPayload(currentConfig)
  try {
    if (editingId) {
      await updateResource(currentConfig.endpoint, editingId, payload)
    } else {
      await createResource(currentConfig.endpoint, payload)
    }
    editingId = null
    renderForm(currentConfig)
    await loadRows(currentConfig)
  } catch (error) {
    alert(`Error: ${error.message}`)
  }
})

// Click en editar o borrar dentro de la tabla
tableBody.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-action]')
  if (!btn) return
  const { id, action } = btn.dataset

  if (action === 'borrar') {
    if (!confirm('¿Seguro que querés borrar este registro?')) return
    try {
      await deleteResource(currentConfig.endpoint, id)
      await loadRows(currentConfig)
    } catch (error) {
      alert(`Error al borrar: ${error.message}`)
    }
  }

  if (action === 'editar') {
    try {
      const rows = await listResource(currentConfig.endpoint)
      const row = rows.find((r) => String(r.id) === String(id))
      if (row) {
        editingId = id
        renderForm(currentConfig, row)
      }
    } catch (error) {
      alert(`Error al cargar registro: ${error.message}`)
    }
  }
})

// ─── Arranque ─────────────────────────────────────────────────────────────────
renderTabs()
renderAdmin(adminTables[0])