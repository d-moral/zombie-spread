import { atacar, getEstadoCiudad } from "./api.js";
import { escapeAttribute, escapeHtml } from "./html.js";

// Trae el id de la ciudad de la URL
const params = new URLSearchParams(window.location.search);
let cityId = params.get("ciudad") ?? params.get("id");
let currentState = null;

const statsList = document.getElementById("stats-list");
const freeZonesList = document.getElementById("free-zones");
const dominatedZonesList = document.getElementById("dominated-zones");
const attackResult = document.getElementById("attack-result");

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

function renderStats() {
  const { ciudad, resumen } = currentState;
  const stats = [
    {
      title: 'Infectados activos (libres)',
      value: `${ciudad.zombies_disponibles} Z`,
      tone: 'is-green',
      detail: 'Zombies disponibles en el pool de la ciudad.',
    },
    {
      title: 'Horda mundial total',
      value: `${resumen.zombies_en_hordas + ciudad.zombies_disponibles} Z`,
      tone: 'is-green',
      detail: `${resumen.zombies_en_hordas} zombies en hordas + ${ciudad.zombies_disponibles} disponibles.`,
    },
    {
      title: 'Civiles totales restantes',
      value: `${resumen.civiles_restantes} H`,
      tone: 'is-red',
      detail: 'Humanos restantes entre los sectores de esta ciudad.',
    },
    {
      title: 'Zonas libres totales',
      value: `${resumen.sectores_libres}`,
      tone: 'is-red',
      detail: `Estado de ciudad: ${ciudad.estado}.`,
    },
  ];
}

async function atacar(sectorId) {
    console.log('atacar sector', sectorId)
    // Por ahora solo loguea, después implementamos el ataque real
}

cargarCiudad()