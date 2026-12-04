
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

// Elementos generales
const status = document.getElementById("status");
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const adminPanel = document.getElementById("admin-panel");
const playersList = document.getElementById("players-list");

// Elementos de gestión de jugadores
const playerForm = document.getElementById("player-form");
const playerNameInput = document.getElementById("player-name");
const playerSubmit = document.getElementById("player-submit");
const playerStatus = document.getElementById("player-status");
const adminPlayersList = document.getElementById("admin-players-list");

function showStatus(message) {
  status.textContent = message;
}

function showPlayerStatus(message) {
  playerStatus.textContent = message;
}

// Ranking público
async function loadPlayers() {
  playersList.replaceChildren();

  const { data, error } = await supabase
    .from("players")
    .select("name, current_mmr, active")
    .eq("active", true)
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    showStatus("No se pudo cargar el ranking.");
    return;
  }

  if (!data.length) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay jugadores registrados.";
    playersList.appendChild(item);
    return;
  }

  data.forEach((player, index) => {
    const item = document.createElement("li");

    item.textContent =
      `${index + 1}. ${player.name} — ${Number(player.current_mmr).toFixed(2)} MMR`;

    playersList.appendChild(item);
  });
}

// Lista dentro del panel administrativo

async function loadAdminPlayers() {
  adminPlayersList.replaceChildren();

  const { data, error } = await supabase
    .from("players")
    .select("id, name, current_mmr, active")
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    showPlayerStatus("No se pudo cargar la lista de jugadores.");
    return;
  }

  if (!data.length) {
    adminPlayersList.textContent = "Todavía no hay jugadores registrados.";
    return;
  }

  data.forEach((player) => {
    const item = document.createElement("li");

    const information = document.createElement("span");
    information.textContent =
      `${player.name} — ${Number(player.current_mmr).toFixed(2)} MMR — ` +
      (player.active ? "Activo" : "Inactivo");

    const button = document.createElement("button");
    button.type = "button";
    button.dataset.playerId = player.id;
    button.dataset.active = String(player.active);
    button.textContent = player.active ? "Desactivar" : "Reactivar";

    item.append(information, " ", button);
    adminPlayersList.appendChild(item);
  });
}

  adminPlayersList.replaceChildren();

  const { data, error } = await supabase
    .from("players")
    .select("name, current_mmr")
    .eq("active", true)
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    showPlayerStatus("No se pudo cargar la lista de jugadores.");
    return;
  }

  if (!data.length) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay jugadores registrados.";
    adminPlayersList.appendChild(item);
    return;
  }

  data.forEach((player) => {
    const item = document.createElement("li");

    item.textContent =
      `${player.name} — ${Number(player.current_mmr).toFixed(2)} MMR`;

    adminPlayersList.appendChild(item);
  });
}

adminPlayersList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-player-id]");

  if (!button) return;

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

// Registrar un jugador nuevo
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
    if (error.code === "23505") {
      showPlayerStatus("Ese jugador ya está registrado.");
    } else {
      showPlayerStatus("No se pudo registrar el jugador. Revisá los permisos.");
    }
    return;
  }

  playerNameInput.value = "";
  showPlayerStatus("Jugador registrado correctamente con 1000 MMR.");

  await loadPlayers();
  await loadAdminPlayers();
});

// Comprobar sesión y permisos
async function checkSession() {
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    adminPanel.hidden = true;
    logoutButton.hidden = true;
    loginForm.hidden = false;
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
    showStatus("La cuenta inició sesión, pero no tiene permisos de administrador.");
    return;
  }

  loginForm.hidden = true;
  logoutButton.hidden = false;
  adminPanel.hidden = false;

  showStatus("Sesión iniciada como administrador.");

  await loadAdminPlayers();
}

// Iniciar sesión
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
    showStatus("No se pudo iniciar sesión. Revisá tus datos.");
    return;
  }

  passwordInput.value = "";
  await checkSession();
});

// Cerrar sesión
logoutButton.addEventListener("click", async () => {
  await supabase.auth.signOut();
  await checkSession();
  showStatus("Sesión cerrada.");
});

// Cambios de sesión
supabase.auth.onAuthStateChange(() => {
  checkSession();
});

// Carga inicial
await loadPlayers();
await checkSession();
