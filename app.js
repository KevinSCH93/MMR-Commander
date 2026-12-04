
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

const status = document.getElementById("status");
const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const adminPanel = document.getElementById("admin-panel");
const playersList = document.getElementById("players-list");

function showStatus(message) {
  status.textContent = message;
}

async function loadPlayers() {
  playersList.replaceChildren();

  const { data, error } = await supabase
    .from("players")
    .select("name, current_mmr, active")
    .eq("active", true)
    .order("current_mmr", { ascending: false });

  if (error) {
    showStatus("No se pudo cargar el ranking.");
    return;
  }

  if (!data.length) {
    playersList.textContent = "Todavía no hay jugadores registrados.";
    return;
  }

  data.forEach((player, index) => {
    const item = document.createElement("li");
    item.textContent =
      `${index + 1}. ${player.name} — ${Number(player.current_mmr).toFixed(2)} MMR`;
    playersList.appendChild(item);
  });
}

async function checkSession() {
  const { data: { user } } = await supabase.auth.getUser();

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
}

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

logoutButton.addEventListener("click", async () => {
  await supabase.auth.signOut();
  await checkSession();
  showStatus("Sesión cerrada.");
});

supabase.auth.onAuthStateChange(() => {
  checkSession();
});

await loadPlayers();
await checkSession();
