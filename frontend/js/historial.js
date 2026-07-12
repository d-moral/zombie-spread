// historial.js controla historial.html y consume la API real.

import { getCiudades, getEstadoCiudad } from './api.js';
import { escapeHtml } from './html.js';

const tableBody = document.querySelector('#history-table-body');

function resultBadge(result) {
  const label = result === 'victoria' ? 'Victoria' : 'Derrota';
  const className = result === 'victoria' ? 'badge badge--success' : 'badge badge--danger';
  return `<span class="${className}">${escapeHtml(label)}</span>`;
}

function buildLookup(items) {
  return new Map(items.map((item) => [item.id, item]));
}

function renderRows(rows) {
  if (rows.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="8">Todavía no hay ataques registrados.</td></tr>';
    return;
  }

  tableBody.innerHTML = rows
    .map(({ attack, city, horde, target }) => `
      <tr>
        <td>${escapeHtml(attack.id)}</td>
        <td>${escapeHtml(city.nombre)}</td>
        <td>${escapeHtml(horde?.nombre ?? `Horda #${attack.horda_id}`)}</td>
        <td>${escapeHtml(target?.nombre ?? `Sector #${attack.sector_objetivo_id}`)}</td>
        <td>${resultBadge(attack.resultado)}</td>
        <td>${escapeHtml(attack.bajas_zombies)}</td>
        <td>${attack.es_contraofensiva ? 'Sí' : 'No'}</td>
        <td>${escapeHtml(attack.notas ?? '-')}</td>
      </tr>
    `)
    .join('');
}

async function loadHistory() {
  tableBody.innerHTML = '<tr><td colspan="8">Cargando historial desde la API...</td></tr>';

  const cities = await getCiudades();
  const states = await Promise.all(cities.map((city) => getEstadoCiudad(city.id)));
  const rows = states.flatMap((state) => {
    const hordesById = buildLookup(state.hordas);
    const sectorsById = buildLookup(state.sectores);

    return state.ataques.map((attack) => ({
      attack,
      city: state.ciudad,
      horde: hordesById.get(attack.horda_id),
      target: sectorsById.get(attack.sector_objetivo_id),
    }));
  });

  rows.sort((a, b) => new Date(b.attack.fecha) - new Date(a.attack.fecha));
  renderRows(rows);
}

loadHistory().catch((error) => {
  tableBody.innerHTML = `<tr><td colspan="8" class="error-text">No se pudo cargar el historial: ${escapeHtml(error.message)}</td></tr>`;
});
