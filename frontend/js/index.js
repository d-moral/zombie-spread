import { getCiudades } from './api.js';
import { escapeAttribute, escapeHtml } from './html.js';

const cityList = document.querySelector('#city-list');

const etiquetasOpciones = {
  en_juego:    'En juego',
  conquistada: 'Conquistada',
  contenida:   'Contenida',
  facil:       'Fácil',
  media:       'Media',
  dificil:     'Difícil',
};

function formatOption(value) {
  return etiquetasOpciones[value] ?? value;
}

function buildCityUrl(cityId) {
  const params = new URLSearchParams({ ciudad: cityId });
  return `ciudad.html?${params.toString()}`;
}

function renderCities(cities) {
  if (cities.length === 0) {
    cityList.innerHTML = '<p class="muted-text">No hay ciudades cargadas en la API.</p>';
    return;
  }

  cityList.innerHTML = cities
    .map((city) => `
      <article class="card" data-city-id="${escapeAttribute(city.id)}">
        <div>
          <h3>${escapeHtml(city.nombre)}</h3>
          <dl class="card__meta">
            <div><dt>Estado:</dt><dd>${escapeHtml(formatOption(city.estado))}</dd></div>
            <div><dt>Dificultad:</dt><dd>${escapeHtml(formatOption(city.dificultad_global))}</dd></div>
            <div><dt>Zombies disponibles:</dt><dd>${escapeHtml(city.zombies_disponibles)}</dd></div>
          </dl>
        </div>
        <div class="action-row">
          <a class="btn" href="${escapeAttribute(buildCityUrl(city.id))}">Invadir esta ciudad</a>
        </div>
      </article>
    `)
    .join('');
}

async function loadCities() {
  cityList.innerHTML = '<p class="muted-text">Cargando ciudades desde la API...</p>';

  try {
    const cities = await getCiudades();
    renderCities(cities);
  } catch (error) {
    cityList.innerHTML = `<p class="error-text">No se pudo cargar la API: ${escapeHtml(error.message)}</p>`;
  }
}

loadCities();