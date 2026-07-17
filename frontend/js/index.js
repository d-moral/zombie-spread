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
    cityList.innerHTML = '<p class="muted-text">No hay objetivos registrados en el sistema.</p>';
    return;
  }

  cityList.innerHTML = cities
    .map((city, index) => {
      const indexString = String(index + 1).padStart(2, '0');
      return `
        <article class="objective-item" data-city-id="${escapeAttribute(city.id)}">
          <header class="objective-header">
            <div class="objective-title-row">
              <span class="objective-number">${indexString}</span>
              <h3 class="objective-name">${escapeHtml(city.nombre.toUpperCase())}</h3>
            </div>
            <div class="objective-header-actions">
              <span class="objective-status-badge ${escapeAttribute(city.estado)}">${escapeHtml(formatOption(city.estado))}</span>
              <button class="objective-toggle" aria-expanded="false" aria-label="Ver detalles">
                <span class="toggle-icon">▼</span>
              </button>
            </div>
          </header>
          
          <div class="objective-details" hidden>
            <div class="objective-details-grid">
              <div class="detail-item">
                <span class="detail-label">FUERZA VIRAL DISPONIBLE</span>
                <span class="detail-value">${escapeHtml(city.zombies_disponibles)} ZOMBIES</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">NIVEL DE RIESGO</span>
                <span class="detail-value risk-${escapeAttribute(city.dificultad_global)}">${escapeHtml(formatOption(city.dificultad_global)).toUpperCase()}</span>
              </div>
              <div class="detail-action">
                <a class="action-trigger" href="${escapeAttribute(buildCityUrl(city.id))}">
                  <span>${city.estado === 'conquistada' ? 'VER REGISTRO DE BATALLA' : 'INICIAR INVASIÓN'}</span>
                  <span class="action-arrow">►</span>
                </a>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

// Event listener delegation for accordion functionality
cityList.addEventListener('click', (event) => {
  const header = event.target.closest('.objective-header');
  if (!header) return;

  const item = header.closest('.objective-item');
  const details = item.querySelector('.objective-details');
  const toggleBtn = item.querySelector('.objective-toggle');
  const isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';

  if (isExpanded) {
    details.hidden = true;
    toggleBtn.setAttribute('aria-expanded', 'false');
    item.classList.remove('is-active');
  } else {
    // Collapse all other items
    const allItems = cityList.querySelectorAll('.objective-item');
    allItems.forEach((otherItem) => {
      otherItem.querySelector('.objective-details').hidden = true;
      otherItem.querySelector('.objective-toggle').setAttribute('aria-expanded', 'false');
      otherItem.classList.remove('is-active');
    });

    details.hidden = false;
    toggleBtn.setAttribute('aria-expanded', 'true');
    item.classList.add('is-active');
  }
});

async function loadCities() {
  cityList.innerHTML = '<p class="muted-text">Cargando objetivos desde la base de datos...</p>';

  try {
    const cities = await getCiudades();
    renderCities(cities);
  } catch (error) {
    cityList.innerHTML = `<p class="error-text">Fallo de comunicación táctica: ${escapeHtml(error.message)}</p>`;
  }
}

loadCities();