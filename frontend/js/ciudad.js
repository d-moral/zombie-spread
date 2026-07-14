import { atacarCiudad, getEstadoCiudad } from "./api.js";
import { escapeAttribute, escapeHtml } from "./html.js";

// Trae el id de la ciudad de la URL
const params = new URLSearchParams(window.location.search);
let cityId = params.get("ciudad") ?? params.get("id");
let currentState = null;

const statsList = document.getElementById("stats-list");
const freeZonesList = document.getElementById("free-zones");
const dominatedZonesList = document.getElementById("dominated-zones");
const attackResult = document.getElementById("attack-result");

// ─── Formateo de texto para mostrar ───────────────────────────────────────────
const etiquetasOpciones = {
  en_juego:    'En juego',
  conquistada: 'Conquistada',
  contenida:   'Contenida',
  residencial: 'Residencial',
  industrial:  'Industrial',
  militar:     'Militar',
  sanitario:   'Sanitario',
  comercial:   'Comercial',
  libre:       'Libre',
  infectado:   'Infectado',
  erradicado:  'Erradicado',
};

function formatOption(value) {
  return etiquetasOpciones[value] ?? value;
}

const tipoIcons = {
  residencial: '🏠',
  industrial:  '🏭',
  militar:     '🪖',
  sanitario:   '🏥',
  comercial:   '🏬',
};

function tipoIcon(tipo) {
  return tipoIcons[tipo] ?? '📦';
}

function resistanceBar(level) {
  const capped = Math.max(0, Math.min(5, Number(level) || 0));
  return '●'.repeat(capped) + '○'.repeat(5 - capped);
}

function showToast(message) {
  attackResult.hidden = false;
  attackResult.textContent = message;
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    attackResult.hidden = true;
  }, 5200);
}

function activeHordes() {
  return currentState.hordas.filter((horda) => horda.estado === 'activa' && horda.cantidad_zombies > 0);
}

function zoneHeader(zone) {
  return `
    <div class="zone-card__header">
      <span class="zone-card__icon" aria-hidden="true">${tipoIcon(zone.tipo)}</span>
      <h3>${escapeHtml(zone.nombre)}</h3>
    </div>
    <span class="zone-card__badge">${escapeHtml(formatOption(zone.tipo))}</span>
  `;
}

function zoneDetails(zone) {
  return `
    <dl>
      <div><dt>Defensa:</dt><dd>${escapeHtml(zone.zombies_asignados)}</dd></div>
      <div><dt>Población:</dt><dd>${escapeHtml(zone.poblacion)}</dd></div>
    </dl>
    <p class="zone-card__resistance">
      <span>Dificultad de asalto</span>
      <span class="zone-card__resistance-bar" aria-hidden="true">${resistanceBar(zone.nivel_resistencia)}</span>
    </p>
  `;
}

function renderDominatedZones() {
  const dominatedZones = currentState.sectores.filter((sector) => sector.estado === 'infectado');

  dominatedZonesList.innerHTML = dominatedZones
    .map((zone) => `
      <article class="zone-card">
        ${zoneHeader(zone)}
        ${zoneDetails(zone)}
      </article>
    `)
    .join('');
}

async function loadState() {
  if (!cityId) {
    statsList.innerHTML = `
      <article class="stat-card">
        <h3>Elegí una ciudad para invadir</h3>
        <p>Entrá desde el inicio y usá el botón “Invadir esta ciudad”.</p>
        <a class="btn" href="index.html#city-title">Volver a elegir ciudad</a>
      </article>
    `;
    freeZonesList.innerHTML = "";
    dominatedZonesList.innerHTML = "";
    return;
  }

  currentState = await getEstadoCiudad(cityId);
  document.title = `ZombieSpread | ${currentState.ciudad.nombre}`;
  renderStats();
  renderFreeZones();
  renderDominatedZones();
}

function hordeOptions() {
  const hordes = activeHordes();
  if (hordes.length === 0) return '<option value="">Sin hordas activas</option>';

  return hordes
    .map((horda) => `<option value="${escapeAttribute(horda.id)}">${escapeHtml(horda.nombre)} (${escapeHtml(horda.cantidad_zombies)}Z, nivel ${escapeHtml(horda.nivel_infeccion)})</option>`)
    .join('');
}

// Renderiza sectores libres. Cada ataque se envía al backend; el frontend no
// decide victoria/derrota.
function renderFreeZones() {
  const freeZones = currentState.sectores.filter(
    (sector) => sector.estado === "libre"
  );

  if (freeZones.length === 0) {
    freeZonesList.innerHTML =
      '<p class="muted-text">No quedan zonas libres. La ciudad fue conquistada.</p>';
    return;
  }

  const hordes = activeHordes();
  const hasActiveHordes = hordes.length > 0;
  const defaultHorde = hordes[0];
  const maxZombies = defaultHorde ? defaultHorde.cantidad_zombies : 10;
  const defaultValue = Math.min(5, maxZombies);

  freeZonesList.innerHTML = freeZones
    .map((zone) => `
      <article class="zone-card">
        ${zoneHeader(zone)}
        ${zoneDetails(zone)}

        <form class="attack-controls" data-attack-zone="${escapeAttribute(zone.id)}">
          <label>
            <span>Horda</span>
            <select name="hordaId">${hordeOptions()}</select>
          </label>

          <div class="slider-container">
            <div class="slider-header">
              <span>Zombies</span>
              <span class="zombie-count-display">${defaultValue}</span>
            </div>
            <input name="cantidadZombies" type="range" min="1" max="${maxZombies}" step="1" value="${defaultValue}" ${hasActiveHordes ? "" : "disabled"}>
          </div>

          ${
            !hasActiveHordes
              ? '<p class="muted-text">No hay hordas activas para atacar.</p>'
              : ""
          }

          <button class="btn" type="submit" ${hasActiveHordes ? "" : "disabled"}>
            Invadir
          </button>
        </form>
      </article>
    `)
    .join("");
}

// Add event delegation on freeZonesList for slider updates
freeZonesList.addEventListener("input", (event) => {
  // If the slider value changed, update the count display
  if (event.target.name === "cantidadZombies") {
    const container = event.target.closest(".slider-container");
    if (container) {
      const display = container.querySelector(".zombie-count-display");
      if (display) {
        display.textContent = event.target.value;
      }
    }
  }

  // If the horde selection changed, update the slider's max limit
  if (event.target.name === "hordaId") {
    const form = event.target.closest("form");
    if (form) {
      const hordeId = Number(event.target.value);
      const hordes = activeHordes();
      const selectedHorde = hordes.find(h => h.id === hordeId);
      const slider = form.querySelector('input[name="cantidadZombies"]');
      const display = form.querySelector(".zombie-count-display");
      
      if (selectedHorde && slider) {
        const maxVal = selectedHorde.cantidad_zombies;
        slider.max = maxVal;
        
        // Clamp value if current value exceeds the new max
        if (Number(slider.value) > maxVal) {
          slider.value = maxVal;
        }
        if (display) {
          display.textContent = slider.value;
        }
      }
    }
  }
});

freeZonesList.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-attack-zone]");
  if (!form) return;
  event.preventDefault();

  const formData = new FormData(form);
  const hordaId = Number(formData.get("hordaId"));
  const cantidadZombies = Number(formData.get("cantidadZombies"));
  const sectorObjetivoId = Number(form.dataset.attackZone);

  if (!hordaId) {
    showToast("No hay hordas activas para atacar");
    return;
  }
  try {
    const result = await atacarCiudad(cityId, {
      hordaId,
      sectorObjetivoId,
      cantidadZombies,
    });

    const contraMessage = result.contraofensiva?.hubo
      ? ` Contraofensiva: ${result.contraofensiva.sector_nombre} perdió ${result.contraofensiva.bajas_zombies} zombies defensores.`
      : "";

    showToast(
      result.resultado === "victoria"
        ? `Victoria: ${result.ataque.notas}${contraMessage}`
        : `Derrota: ${result.ataque.notas}${contraMessage}`,
    );
    await loadState();
  } catch (error) {
    showToast(error.message);
  }
});

function renderStats() {
  const { ciudad, resumen } = currentState;
  const stats = [
    {
      icon: '🧟',
      title: 'Infectados activos (libres)',
      value: `${ciudad.zombies_disponibles} Z`,
      tone: 'is-green',
      detail: 'Zombies disponibles en el pool de la ciudad.',
    },
    {
      icon: '🌍',
      title: 'Horda mundial total',
      value: `${resumen.zombies_en_hordas + ciudad.zombies_disponibles} Z`,
      tone: 'is-green',
      detail: `${resumen.zombies_en_hordas} zombies en hordas + ${ciudad.zombies_disponibles} disponibles.`,
    },
    {
      icon: '👥',
      title: 'Civiles totales restantes',
      value: `${resumen.civiles_restantes} H`,
      tone: 'is-red',
      detail: 'Humanos restantes entre los sectores de esta ciudad.',
    },
    {
      icon: '📍',
      title: 'Zonas libres totales',
      value: `${resumen.sectores_libres}`,
      tone: 'is-red',
      detail: `Estado de ciudad: ${formatOption(ciudad.estado)}.`,
    },
  ];

  statsList.innerHTML = stats
    .map((stat) => `
      <article class="stat-card" data-tone="${escapeAttribute(stat.tone)}">
        <span class="stat-card__icon" aria-hidden="true">${stat.icon}</span>
        <h3>${escapeHtml(stat.title)}</h3>
        <strong class="${escapeAttribute(stat.tone)}">${escapeHtml(stat.value)}</strong>
        <p>${escapeHtml(stat.detail)}</p>
      </article>
    `)
    .join('');
}

loadState();