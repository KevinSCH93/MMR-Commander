
import { createClient } from
  "https://esm.sh/@supabase/supabase-js@2";

import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY
} from "./config.js";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ELEMENTOS GENERALES

const status = document.getElementById("status");
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const adminPanel = document.getElementById("admin-panel");
const playersList = document.getElementById("players-list");

// ELEMENTOS DE JUGADORES

const playerForm = document.getElementById("player-form");
const playerNameInput = document.getElementById("player-name");
const playerSubmit = document.getElementById("player-submit");
const playerStatus = document.getElementById("player-status");
const adminPlayersList = document.getElementById("admin-players-list");

// ELEMENTOS DE TORNEOS

const tournamentForm = document.getElementById("tournament-form");
const tournamentName = document.getElementById("tournament-name");
const tournamentDate = document.getElementById("tournament-date");
const tournamentLocation = document.getElementById("tournament-location");
const tournamentNotes = document.getElementById("tournament-notes");
const tournamentSubmit = document.getElementById("tournament-submit");
const tournamentStatus = document.getElementById("tournament-status");
const tournamentsList = document.getElementById("tournaments-list");

// MENSAJES

function showStatus(message) {
  status.textContent = message;
}

function showPlayerStatus(message) {
  playerStatus.textContent = message;
}

function showTournamentStatus(message) {
  tournamentStatus.textContent = message;
}

// RANKING PUBLICO

async function loadPlayers() {
  playersList.replaceChildren();

  const { data, error } = await supabase
    .from("players")
    .select("name, current_mmr")
    .eq("active", true)
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    showStatus("No se pudo cargar el ranking.");
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay jugadores registrados.";
    playersList.appendChild(item);
    return;
  }

  data.forEach((player, index) => {
    const item = document.createElement("li");

    item.textContent =
      `${index + 1}. ${player.name} — ` +
      `${Number(player.current_mmr).toFixed(2)} MMR`;

    playersList.appendChild(item);
  });
}

// LISTA ADMINISTRATIVA DE JUGADORES

async function loadAdminPlayers() {
  adminPlayersList.replaceChildren();

  const { data, error } = await supabase
    .from("players")
    .select("id, name, current_mmr, active")
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    showPlayerStatus("No se pudo cargar la lista de jugadores.");
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay jugadores registrados.";
    adminPlayersList.appendChild(item);
    return;
  }

  data.forEach((player) => {
    const item = document.createElement("li");

    const information = document.createElement("span");

    information.textContent =
      `${player.name} — ` +
      `${Number(player.current_mmr).toFixed(2)} MMR — ` +
      (player.active ? "Activo" : "Inactivo");

    const button = document.createElement("button");

    button.type = "button";
    button.dataset.playerId = player.id;
    button.dataset.active = String(player.active);
    button.textContent =
      player.active ? "Desactivar" : "Reactivar";

    item.append(information, " ", button);
    adminPlayersList.appendChild(item);
  });
}

// REGISTRAR JUGADORES

playerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = playerNameInput.value.trim();

  if (!name) {
    showPlayerStatus("Ingresá el nombre del jugador.");
    return;
  }

  playerSubmit.disabled = true;
  showPlayerStatus("Registrando jugador...");

  const { error } = await supabase
    .from("players")
    .insert({ name });

  playerSubmit.disabled = false;

  if (error) {
    console.error(error);

    if (error.code === "23505") {
      showPlayerStatus("Ese jugador ya está registrado.");
    } else {
      showPlayerStatus("No se pudo registrar el jugador.");
    }

    return;
  }

  playerNameInput.value = "";

  showPlayerStatus(
    "Jugador registrado correctamente con 1000.00 MMR."
  );

  await loadPlayers();
  await loadAdminPlayers();
});

// DESACTIVAR Y REACTIVAR JUGADORES

adminPlayersList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-player-id]");

  if (!button) {
    return;
  }

  const playerId = Number(button.dataset.playerId);
  const currentlyActive = button.dataset.active === "true";
  const newActiveState = !currentlyActive;

  button.disabled = true;
  showPlayerStatus("Actualizando jugador...");

  const { error } = await supabase
    .from("players")
    .update({ active: newActiveState })
    .eq("id", playerId);

  if (error) {
    console.error(error);
    button.disabled = false;
    showPlayerStatus("No se pudo actualizar el jugador.");
    return;
  }

  showPlayerStatus(
    newActiveState
      ? "Jugador reactivado correctamente."
      : "Jugador desactivado correctamente."
  );

  await loadPlayers();
  await loadAdminPlayers();
});

// LISTA DE TORNEOS

async function loadTournaments() {
  tournamentsList.replaceChildren();

  const { data, error } = await supabase
    .from("tournaments")
    .select("id, name, event_date, location, notes")
    .order("event_date", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    showTournamentStatus("No se pudieron cargar los torneos.");
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay torneos registrados.";
    tournamentsList.appendChild(item);
    return;
  }

  data.forEach((tournament) => {
    const item = document.createElement("li");

    const name = document.createElement("strong");
    name.textContent = tournament.name;

    const details = document.createElement("p");

    const date = tournament.event_date
      ? new Date(tournament.event_date + "T12:00:00")
          .toLocaleDateString("es-AR")
      : "Sin fecha";

    details.textContent =
      `Fecha: ${date}` +
      (tournament.location
        ? ` | Lugar: ${tournament.location}`
        : "");

    item.append(name, details);

    if (tournament.notes) {
      const notes = document.createElement("p");
      notes.textContent = `Observaciones: ${tournament.notes}`;
      item.appendChild(notes);
    }

    tournamentsList.appendChild(item);
  });
}

// CREAR TORNEO

tournamentForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = tournamentName.value.trim();
  const date = tournamentDate.value;
  const location = tournamentLocation.value.trim();
  const notes = tournamentNotes.value.trim();

  if (!name || !date) {
    showTournamentStatus(
      "El nombre y la fecha del torneo son obligatorios."
    );
    return;
  }

  tournamentSubmit.disabled = true;
  showTournamentStatus("Creando torneo...");

  const { error } = await supabase
    .from("tournaments")
    .insert({
      name: name,
      event_date: date,
      location: location || null,
      notes: notes || null
    });

  tournamentSubmit.disabled = false;

  if (error) {
    console.error(error);
    showTournamentStatus("No se pudo crear el torneo.");
    return;
  }

  tournamentForm.reset();

  showTournamentStatus("Torneo creado correctamente.");

  await loadTournaments();
});

// COMPROBAR SESION

async function checkSession() {
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError) {
    showStatus("No se pudo comprobar la sesión.");
    console.error(userError);
    return;
  }

  if (!user) {
    adminPanel.hidden = true;
    logoutButton.hidden = true;
    loginForm.hidden = false;

    showStatus("Conectado. Iniciá sesión para administrar.");
    return;
  }

  const { data, error } = await supabase
    .from("mmr_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) {
    adminPanel.hidden = true;
    logoutButton.hidden = false;
    loginForm.hidden = false;

    showStatus(
      "La cuenta inició sesión, pero no tiene permisos de administrador."
    );

    return;
  }

  loginForm.hidden = true;
  logoutButton.hidden = false;
  adminPanel.hidden = false;

  showStatus("Sesión iniciada como administrador.");

  await loadAdminPlayers();
  await loadTournaments();
}

// INICIAR SESION

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  loginButton.disabled = true;
  showStatus("Iniciando sesión...");

  const { error } = await supabase.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: passwordInput.value
  });

  loginButton.disabled = false;

  if (error) {
    console.error(error);
    showStatus("No se pudo iniciar sesión. Revisá tus datos.");
    return;
  }

  passwordInput.value = "";

  await checkSession();
});

// CERRAR SESION

logoutButton.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error(error);
    showStatus("No se pudo cerrar la sesión.");
    return;
  }

  await checkSession();
  showStatus("Sesión cerrada.");
});

// CAMBIOS DE AUTENTICACION

supabase.auth.onAuthStateChange(() => {
  checkSession();
});

// CARGA INICIAL

await loadPlayers();
await checkSession();
