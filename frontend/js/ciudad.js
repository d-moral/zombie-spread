import { atacarCiudad, getEstadoCiudad, redistribuirCiudad } from "./api.js";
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
  const filled = '■'.repeat(capped);
  const empty = '□'.repeat(5 - capped);
  return `<span class="resistance-bar__filled">${filled}</span><span class="resistance-bar__empty">${empty}</span>`;
}

function showToast(message) {
  attackResult.hidden = false;
  attackResult.textContent = message;
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    attackResult.hidden = true;
  }, 5200);
}

// ─── Modal con el resultado de la batalla (victoria / derrota) ─────────────────
const battleModal = document.getElementById("battle-result");
const battleIcon = document.getElementById("battle-result-icon");
const battleTitle = document.getElementById("battle-result-title");
const battleMsg = document.getElementById("battle-result-msg");
const battleClose = document.getElementById("battle-result-close");

const BATTLE_ICON_WIN = '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 24.5L20.5 32L35 17" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BATTLE_ICON_LOSE = '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 16L32 32M32 16L16 32" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>';

const victorySummary = document.getElementById("victory-summary");
const victorySummaryContent = document.getElementById("victory-summary-content");

let victoryHandled = false;   // evita que el popup se dispare de nuevo en cada re-render
let isGameOverModal = false;  // distingue "resultado de un ataque" de "fin de partida"


function showBattleResult(result) {
  const victoria = result.resultado === "victoria";
  const recuperacion = result.contraofensiva?.sector_recuperado ? " y volvió a estar libre" : "";
  const contra = result.contraofensiva?.hubo
    ? ` Contraofensiva: ${result.contraofensiva.sector_nombre} perdió ${result.contraofensiva.bajas_zombies} zombies defensores${recuperacion}.`
    : "";

  battleIcon.className = `battle-result__icon ${victoria ? "win" : "lose"}`;
  battleIcon.innerHTML = victoria ? BATTLE_ICON_WIN : BATTLE_ICON_LOSE;

  battleTitle.className = `battle-result__title ${victoria ? "win" : "lose"}`;
  battleTitle.textContent = victoria ? "¡Ganaste esta batalla!" : "No fue suficiente";

  battleMsg.textContent =
    (victoria
      ? "La población conquistada se sumó a tu horda. Ahora sigue tus órdenes."
      : "No tenías los hombres necesarios para tomar la ciudad. Ahora se hizo más fuerte.") + contra;

  battleClose.className = `btn battle-result__btn ${victoria ? "" : "battle-result__btn--lose"}`.trim();
  battleClose.textContent = victoria ? "Continuar" : "Retirarse";

  battleModal.hidden = false;
  battleClose.focus();
}

function hideBattleResult() {
  battleModal.hidden = true;
  if (isGameOverModal) {
    isGameOverModal = false;
    renderVictorySummary();
  }
}

function showGameOverVictory() {
  isGameOverModal = true;

  battleIcon.className = "battle-result__icon win";
  battleIcon.innerHTML = BATTLE_ICON_WIN;

  battleTitle.className = "battle-result__title win";
  battleTitle.textContent = "¡Ganaste!";

  battleMsg.textContent = "La ciudad fue completamente conquistada. No queda ningún sector libre.";

  battleClose.className = "btn battle-result__btn";
  battleClose.textContent = "Ver resumen final";

  battleModal.hidden = false;
  battleClose.focus();
}

function renderVictorySummary() {
  const { resumen, ataques, ciudad } = currentState;

  const victorias = ataques.filter((a) => a.resultado === 'victoria').length;
  const derrotas = ataques.filter((a) => a.resultado === 'derrota').length;
  const contraofensivas = ataques.filter((a) => a.es_contraofensiva).length;

  const stats = [
    { label: 'Sectores conquistados', value: resumen.sectores_infectados },
    { label: 'Ataques totales', value: ataques.length },
    { label: 'Victorias', value: victorias },
    { label: 'Derrotas', value: derrotas },
    { label: 'Contraofensivas sufridas', value: contraofensivas },
    { label: 'Zombies en pie', value: resumen.zombies_en_hordas + ciudad.zombies_disponibles },
  ];

  victorySummaryContent.innerHTML = stats
    .map((s) => `
      <div class="victory-summary__stat">
        <strong>${escapeHtml(s.value)}</strong>
        <span>${escapeHtml(s.label)}</span>
      </div>
    `)
    .join('');

  victorySummary.hidden = false;
}

function checkVictory() {
  const gano = currentState.ciudad.estado === 'conquistada';
  if (!gano || victoryHandled) return;
  victoryHandled = true;
  document.body.classList.add("city-conquered");
  showGameOverVictory();
}

battleClose.addEventListener("click", hideBattleResult);
battleModal.addEventListener("click", (event) => {
  if (event.target === battleModal) hideBattleResult();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !battleModal.hidden) hideBattleResult();
});

function activeHordes() {
  return currentState.hordas.filter((horda) => horda.estado === 'activa' && horda.cantidad_zombies > 0);
}

function zoneHeader(zone) {
  return `
    <div class="zone-card__header">
      <span class="zone-card__icon-box" aria-hidden="true">
        <span class="zone-card__icon">${tipoIcon(zone.tipo)}</span>
      </span>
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

function defenseControls(zone) {
  const availableZombies = currentState.ciudad.zombies_disponibles;
  const assignedZombies = zone.zombies_asignados;
  const maxValue = Math.max(availableZombies, assignedZombies, 1);
  const defaultValue = Math.min(5, maxValue);

  return `
    <form class="defense-controls" data-defense-zone="${escapeAttribute(zone.id)}">
      <div class="slider-container">
        <div class="slider-header">
          <span>Ajustar defensa</span>
          <span class="zombie-count-display">${escapeHtml(defaultValue)}</span>
        </div>
        <input name="cantidad" type="range" min="1" max="${escapeAttribute(maxValue)}" step="1" value="${escapeAttribute(defaultValue)}">
      </div>
      <p class="defense-controls__hint">
        Reserva ciudad: ${escapeHtml(availableZombies)} Z · Defensa actual: ${escapeHtml(assignedZombies)} Z
      </p>
      <div class="defense-actions">
        <button class="btn btn--assign" type="submit" data-defense-action="asignar" ${availableZombies > 0 ? "" : "disabled"}>
          Asignar
        </button>
        <button class="btn btn--retract" type="submit" data-defense-action="retirar" ${assignedZombies > 0 ? "" : "disabled"}>
          Retirar
        </button>
      </div>
    </form>
  `;
}

function renderDominatedZones() {
  if (currentState.sectores.length === 0) {
    dominatedZonesList.innerHTML = '';
    return;
  }

  const dominatedZones = currentState.sectores.filter((sector) => sector.estado === 'infectado');

  if (dominatedZones.length === 0) {
    dominatedZonesList.innerHTML = '<p class="muted-text">Todavía no hay zonas dominadas para defender.</p>';
    return;
  }

  dominatedZonesList.innerHTML = dominatedZones
    .map((zone) => `
      <article class="zone-card">
        ${zoneHeader(zone)}
        ${zoneDetails(zone)}
        ${defenseControls(zone)}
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
  checkVictory();
}

function hordeOptions() {
  const hordes = activeHordes();
  if (hordes.length === 0) return '<option value="">Sin hordas activas</option>';

  return hordes
    .map((horda) => `<option value="${escapeAttribute(horda.id)}">${escapeHtml(horda.nombre)} (${escapeHtml(horda.cantidad_zombies)}Z, nivel ${escapeHtml(horda.nivel_infeccion)})</option>`)
    .join('');
}

// La horda con mayor nivel_infeccion siempre da mas poder de ataque para la
// misma cantidad de zombies (poderAtaque = nivel_infeccion * cantidadZombies),
// asi que es la mas conveniente para atacar, sea cual sea el objetivo.
function bestHordeId(hordes) {
  if (hordes.length === 0) return null;
  return hordes.reduce((best, h) => (h.nivel_infeccion > best.nivel_infeccion ? h : best), hordes[0]).id;
}

// Redondel verde/rojo que avisa si la horda elegida es la mas conveniente.
// Solo tiene sentido mostrarlo cuando hay mas de una horda para comparar.
function hordeHintMarkup(hordes, selectedHordeId) {
  if (hordes.length <= 1) return "";
  const isBest = selectedHordeId === bestHordeId(hordes);
  const texto = isBest
    ? "Esta es la mejor horda para realizar el ataque."
    : "Esta no es la mejor horda para realizar este ataque.";
  return `
    <p class="horde-hint" data-best="${isBest}">
      <span class="horde-hint__dot" aria-hidden="true"></span>
      <span>${texto}</span>
    </p>
  `;
}

// Atributo data-best para pintar el propio <select> (verde/rojo), en el
// mismo criterio que hordeHintMarkup. Vacio si no hay nada que comparar.
function hordeBestAttr(hordes, selectedHordeId) {
  if (hordes.length <= 1) return "";
  const isBest = selectedHordeId === bestHordeId(hordes);
  return `data-best="${isBest}"`;
}

function infectedTypes() {
  return new Set(
    currentState.sectores
      .filter((sector) => sector.estado === "infectado")
      .map((sector) => sector.tipo)
  );
}

function blockedTypeMessage(zone) {
  return `Bloqueado: necesitás dominar un sector ${formatOption(zone.tipo).toLowerCase()} antes.`;
}

// Renderiza sectores libres. Cada ataque se envía al backend; el frontend no
// decide victoria/derrota.
function renderFreeZones() {
  if (currentState.sectores.length === 0) {
    freeZonesList.innerHTML = `
      <article class="zone-card">
        <div class="zone-card__header">
          <span class="zone-card__icon-box" aria-hidden="true">
            <span class="zone-card__icon">🧭</span>
          </span>
          <h3>Ciudad sin sectores cargados</h3>
        </div>
        <span class="zone-card__badge">Configurar ciudad</span>
        <p class="muted-text">
          Esta ciudad tiene ${escapeHtml(currentState.ciudad.total_sectores)} sectores declarados,
          pero todavía no tiene zonas reales cargadas para jugar.
        </p>
        <p class="muted-text">Cargá sectores desde el panel de administración para poder invadirla.</p>
        <div class="attack-controls">
          <a class="btn btn--invade" href="admin.html">Ir al panel</a>
        </div>
      </article>
    `;
    return;
  }

  const freeZones = currentState.sectores.filter(
    (sector) => sector.estado === "libre"
  );

  const hordes = activeHordes();
  const hasActiveHordes = hordes.length > 0;
  const defaultHorde = hordes[0];
  const maxZombies = defaultHorde ? defaultHorde.cantidad_zombies : 10;
  const defaultValue = Math.min(5, maxZombies);
  const enabledTypes = infectedTypes();

  freeZonesList.innerHTML = freeZones
    .map((zone) => {
      const canAttackByType = enabledTypes.has(zone.tipo);
      const canSubmitAttack = hasActiveHordes && canAttackByType;
      const blockedMessage = canAttackByType ? "" : blockedTypeMessage(zone);

      return `
        <article class="zone-card ${canAttackByType ? "" : "zone-card--blocked"}">
          ${zoneHeader(zone)}
          ${zoneDetails(zone)}

          <form class="attack-controls" data-attack-zone="${escapeAttribute(zone.id)}" data-blocked="${canAttackByType ? "false" : "true"}" data-blocked-message="${escapeAttribute(blockedMessage)}">
            <label>
              <span>Horda</span>
              <select name="hordaId" ${hordeBestAttr(hordes, defaultHorde ? defaultHorde.id : null)} ${canSubmitAttack ? "" : "disabled"}>${hordeOptions()}</select>
            </label>
            ${canSubmitAttack ? hordeHintMarkup(hordes, defaultHorde ? defaultHorde.id : null) : ""}

            <div class="slider-container">
              <div class="slider-header">
                <span>Zombies</span>
                <span class="zombie-count-display">${defaultValue}</span>
              </div>
              <input name="cantidadZombies" type="range" min="1" max="${maxZombies}" step="1" value="${defaultValue}" ${canSubmitAttack ? "" : "disabled"}>
            </div>

            ${
              !canAttackByType
                ? `<p class="blocked-zone-message">${escapeHtml(blockedMessage)}</p>`
                : ""
            }
            ${
              canAttackByType && !hasActiveHordes
                ? '<p class="muted-text">No hay hordas activas para atacar.</p>'
                : ""
            }

            <button class="btn btn--invade" type="submit" ${canSubmitAttack ? "" : "disabled"}>
              ${canAttackByType ? "Invadir esta ciudad" : "Sector bloqueado"}
            </button>
          </form>
        </article>
      `;
    })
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

      // Refresca la lucecita del select y el texto de abajo segun la horda
      // recien elegida (verde = mejor horda, rojo = no es la mejor).
      if (hordes.length > 1) {
        const isBest = hordeId === bestHordeId(hordes);
        event.target.dataset.best = String(isBest);
      } else {
        delete event.target.dataset.best;
      }

      const hintOld = form.querySelector(".horde-hint");
      if (hintOld) {
        hintOld.outerHTML = hordeHintMarkup(hordes, hordeId);
      }
    }
  }
});

dominatedZonesList.addEventListener("input", (event) => {
  if (event.target.name !== "cantidad") return;

  const container = event.target.closest(".slider-container");
  if (!container) return;

  const display = container.querySelector(".zombie-count-display");
  if (display) {
    display.textContent = event.target.value;
  }
});

dominatedZonesList.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-defense-zone]");
  if (!form) return;
  event.preventDefault();

  if (form.dataset.submitting === "true") return;

  const formData = new FormData(form);
  const sectorId = Number(form.dataset.defenseZone);
  const rawCantidad = Number(formData.get("cantidad"));
  const action = event.submitter?.dataset.defenseAction ?? "asignar";
  const zone = currentState.sectores.find((sector) => sector.id === sectorId);

  if (!zone) {
    showToast("No se encontró el sector a defender");
    return;
  }

  if (!Number.isInteger(rawCantidad) || rawCantidad <= 0) {
    showToast("La cantidad de defensa debe ser un entero mayor a 0");
    return;
  }

  if (action !== "asignar" && action !== "retirar") {
    showToast("Elegí si querés asignar o retirar defensa");
    return;
  }

  const limite = action === "asignar"
    ? currentState.ciudad.zombies_disponibles
    : zone.zombies_asignados;

  if (rawCantidad > limite) {
    showToast(action === "asignar"
      ? `Solo tenés ${limite} zombies disponibles para asignar`
      : `Este sector solo tiene ${limite} zombies asignados`);
    return;
  }

  const cantidad = action === "retirar" ? -rawCantidad : rawCantidad;
  const buttons = [...form.querySelectorAll("button")];
  const previousButtonStates = buttons.map((button) => button.disabled);

  try {
    form.dataset.submitting = "true";
    buttons.forEach((button) => {
      button.disabled = true;
    });

    await redistribuirCiudad(cityId, { sectorId, cantidad });
    await loadState();
    showToast(action === "asignar" ? "Defensa reforzada" : "Defensa devuelta a la reserva");
  } catch (error) {
    showToast(error.message);
  } finally {
    if (form.isConnected) {
      delete form.dataset.submitting;
      buttons.forEach((button, index) => {
        button.disabled = previousButtonStates[index];
      });
    }
  }
});

freeZonesList.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-attack-zone]");
  if (!form) return;
  event.preventDefault();

  if (form.dataset.blocked === "true") {
    showToast(form.dataset.blockedMessage ?? "Este sector todavía está bloqueado.");
    return;
  }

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

    await loadState();
    showBattleResult(result);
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
