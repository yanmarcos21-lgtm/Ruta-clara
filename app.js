const STORAGE_KEY = "rutaclara_trips_v1";

const form = document.getElementById("trip-form");
const errorEl = document.getElementById("form-error");
const statusEl = document.getElementById("budget-status");
const outFuelEl = document.getElementById("out-fuel");
const outGallonsEl = document.getElementById("out-gallons");
const outTotalEl = document.getElementById("out-total");
const outPerPersonEl = document.getElementById("out-per-person");
const breakdownListEl = document.getElementById("breakdown-list");
const savedTripsEl = document.getElementById("saved-trips");
const tripCountEl = document.getElementById("trip-count");
const clearBtn = document.getElementById("clear-btn");

const currencyFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0
});

function readFormData() {
  const name = document.getElementById("trip-name").value.trim();
  const distanceKm = Number(document.getElementById("distance-km").value);
  const efficiencyKml = Number(document.getElementById("efficiency-kml").value);
  const fuelPrice = Number(document.getElementById("fuel-price").value);
  const tollsCost = Number(document.getElementById("tolls-cost").value);
  const lodgingCost = Number(document.getElementById("lodging-cost").value);
  const foodCost = Number(document.getElementById("food-cost").value);
  const travelers = Number(document.getElementById("travelers").value);
  const rawBudget = document.getElementById("budget-limit").value.trim();
  const budgetLimit = rawBudget === "" ? null : Number(rawBudget);

  if (!name) {
    return { error: "Escribe un nombre para identificar el viaje." };
  }
  if (distanceKm <= 0 || efficiencyKml <= 0 || travelers < 1) {
    return { error: "La distancia, el rendimiento y los viajeros deben ser mayores que cero." };
  }
  if (
    [fuelPrice, tollsCost, lodgingCost, foodCost].some((v) => Number.isNaN(v) || v < 0) ||
    (budgetLimit !== null && (Number.isNaN(budgetLimit) || budgetLimit < 0))
  ) {
    return { error: "Los valores de costos y presupuesto no pueden ser negativos." };
  }

  const gallonsNeeded = distanceKm / efficiencyKml;
  const fuelCost = Math.round(gallonsNeeded * fuelPrice);
  const totalCost = Math.round(fuelCost + tollsCost + lodgingCost + foodCost);
  const perPersonCost = Math.round(totalCost / travelers);

  return {
    data: {
      id: Date.now().toString(),
      name,
      distanceKm,
      efficiencyKml,
      fuelPrice,
      tollsCost,
      lodgingCost,
      foodCost,
      travelers,
      budgetLimit,
      gallonsNeeded,
      fuelCost,
      totalCost,
      perPersonCost
    }
  };
}

function renderSummary(trip) {
  outFuelEl.textContent = currencyFormatter.format(trip.fuelCost);
  outGallonsEl.textContent = `${trip.gallonsNeeded.toFixed(2)} galones estimados`;
  outTotalEl.textContent = currencyFormatter.format(trip.totalCost);
  outPerPersonEl.textContent = `${currencyFormatter.format(trip.perPersonCost)} por persona (${trip.travelers})`;

  const items = [
    { label: "Combustible", value: trip.fuelCost },
    { label: "Peajes", value: trip.tollsCost },
    { label: "Alojamiento", value: trip.lodgingCost },
    { label: "Alimentación y extras", value: trip.foodCost }
  ];

  breakdownListEl.innerHTML = items
    .map(
      (item) => `
      <li class="breakdown-item">
        <span>${item.label}</span>
        <strong>${currencyFormatter.format(item.value)}</strong>
      </li>`
    )
    .join("");

  statusEl.classList.remove("status-neutral", "status-ok", "status-warn");
  if (trip.budgetLimit === null) {
    statusEl.classList.add("status-neutral");
    statusEl.textContent = `Calculado para "${trip.name}" (${trip.distanceKm} km). Sin límite de presupuesto definido.`;
  } else if (trip.totalCost <= trip.budgetLimit) {
    const diff = trip.budgetLimit - trip.totalCost;
    statusEl.classList.add("status-ok");
    statusEl.textContent = `Dentro del presupuesto: te sobran ${currencyFormatter.format(diff)}.`;
  } else {
    const diff = trip.totalCost - trip.budgetLimit;
    statusEl.classList.add("status-warn");
    statusEl.textContent = `Excede el presupuesto por ${currencyFormatter.format(diff)}.`;
  }
}

function loadTrips() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveTrips(trips) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
}

function renderSavedTrips(trips) {
  tripCountEl.textContent = `${trips.length} ${trips.length === 1 ? "guardado" : "guardados"}`;

  if (trips.length === 0) {
    savedTripsEl.innerHTML = `<p class="empty-state">Aún no hay viajes guardados en este navegador.</p>`;
    return;
  }

  savedTripsEl.innerHTML = trips
    .map(
      (trip) => `
      <article class="trip-card">
        <h3>${escapeHtml(trip.name)}</h3>
        <p class="trip-meta">${trip.distanceKm} km · ${trip.travelers} ${trip.travelers === 1 ? "viajero" : "viajeros"}</p>
        <p class="trip-meta"><strong>Total: ${currencyFormatter.format(trip.totalCost)}</strong></p>
        <div class="trip-actions">
          <button type="button" class="btn btn-secondary" data-action="load" data-id="${trip.id}">Ver</button>
          <button type="button" class="btn btn-danger" data-action="delete" data-id="${trip.id}">Eliminar</button>
        </div>
      </article>`
    )
    .join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  errorEl.textContent = "";

  const { data, error } = readFormData();
  if (error) {
    errorEl.textContent = error;
    return;
  }

  renderSummary(data);
  const trips = loadTrips();
  trips.unshift(data);
  saveTrips(trips);
  renderSavedTrips(trips);
});

savedTripsEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  const trips = loadTrips();

  if (action === "load") {
    const found = trips.find((t) => t.id === id);
    if (found) {
      document.getElementById("trip-name").value = found.name;
      document.getElementById("distance-km").value = found.distanceKm;
      document.getElementById("efficiency-kml").value = found.efficiencyKml;
      document.getElementById("fuel-price").value = found.fuelPrice;
      document.getElementById("tolls-cost").value = found.tollsCost;
      document.getElementById("lodging-cost").value = found.lodgingCost;
      document.getElementById("food-cost").value = found.foodCost;
      document.getElementById("travelers").value = found.travelers;
      document.getElementById("budget-limit").value = found.budgetLimit ?? "";
      renderSummary(found);
    }
  } else if (action === "delete") {
    const filtered = trips.filter((t) => t.id !== id);
    saveTrips(filtered);
    renderSavedTrips(filtered);
  }
});

clearBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  renderSavedTrips([]);
});

renderSavedTrips(loadTrips());
