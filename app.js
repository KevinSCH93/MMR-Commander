import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);
const status = $("status");
const loginForm = $("login-form");
const emailInput = $("email");
const passwordInput = $("password");
const loginButton = $("login-button");
const logoutButton = $("logout-button");
const adminPanel = $("admin-panel");
const playersList = $("players-list");

const playerForm = $("player-form");
const playerNameInput = $("player-name");
const playerSubmit = $("player-submit");
const playerStatus = $("player-status");
const adminPlayersList = $("admin-players-list");

const tournamentForm = $("tournament-form");
const tournamentName = $("tournament-name");
const tournamentDate = $("tournament-date");
const tournamentLocation = $("tournament-location");
const tournamentScoringMode = $("tournament-scoring-mode");
const tournamentNotes = $("tournament-notes");
const tournamentSubmit = $("tournament-submit");
const tournamentStatus = $("tournament-status");
const tournamentsList = $("tournaments-list");

const activeTournamentSelect = $("active-tournament");
const tournamentWorkspace = $("tournament-workspace");
const selectedTournamentInfo = $("selected-tournament-info");
const participantSelect = $("participant-select");
const addParticipantsButton = $("add-participants-button");
const participantStatus = $("participant-status");
const tournamentParticipantList = $("tournament-participant-list");
const generateRoundButton = $("generate-round-button");
const roundStatus = $("round-status");
const roundsContainer = $("rounds-container");

let activePlayersCache = [];
let tournamentsCache = [];
let selectedTournament = null;

function message(element, text) {
  if (element) element.textContent = text;
}

function setBusy(button, busy, text) {
  if (!button) return;
  button.disabled = busy;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = text || "Procesando...";
  } else if (button.dataset.originalText) {
    button.textContent = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

function makeOption(value, label) {
  const option = document.createElement("option");
  option.value = String(value);
  option.textContent = label;
  return option;
}

function showError(context, error) {
  console.error(context, error);
  return error?.message || "Ocurrió un error inesperado.";
}

// ---------------- RANKING PUBLICO ----------------

async function loadPlayers() {
  playersList.replaceChildren();
  const { data, error } = await supabase
    .from("players")
    .select("name, current_mmr")
    .eq("active", true)
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    message(status, "No se pudo cargar el ranking.");
    console.error(error);
    return;
  }

  if (!data?.length) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay jugadores registrados.";
    playersList.appendChild(item);
    return;
  }

  data.forEach((player, index) => {
    const item = document.createElement("li");
    item.textContent = `${index + 1}. ${player.name} — ${Number(player.current_mmr).toFixed(2)} MMR`;
    playersList.appendChild(item);
  });
}

// ---------------- JUGADORES ----------------

async function loadAdminPlayers() {
  adminPlayersList.replaceChildren();
  const { data, error } = await supabase
    .from("players")
    .select("id, name, current_mmr, active")
    .order("current_mmr", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    message(playerStatus, "No se pudo cargar la lista de jugadores.");
    console.error(error);
    return;
  }

  if (!data?.length) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay jugadores registrados.";
    adminPlayersList.appendChild(item);
    return;
  }

  data.forEach((player) => {
    const item = document.createElement("li");
    const info = document.createElement("span");
    info.textContent = `${player.name} — ${Number(player.current_mmr).toFixed(2)} MMR — ${player.active ? "Activo" : "Inactivo"}`;

    const button = document.createElement("button");
    button.type = "button";
    button.style.width = "auto";
    button.dataset.playerId = player.id;
    button.dataset.active = String(player.active);
    button.textContent = player.active ? "Desactivar" : "Reactivar";
    item.append(info, " ", button);
    adminPlayersList.appendChild(item);
  });

  activePlayersCache = data.filter((p) => p.active);
  populateParticipantChoices();
}

playerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = playerNameInput.value.trim();
  if (!name) return message(playerStatus, "Ingresá el nombre del jugador.");

  setBusy(playerSubmit, true, "Registrando...");
  message(playerStatus, "Registrando jugador...");

  const { error } = await supabase.from("players").insert({ name });
  setBusy(playerSubmit, false);

  if (error) {
    console.error(error);
    message(playerStatus, error.code === "23505" ? "Ese jugador ya está registrado." : "No se pudo registrar: " + error.message);
    return;
  }

  playerForm.reset();
  message(playerStatus, "Jugador registrado correctamente con 1000.00 MMR.");
  await loadPlayers();
  await loadAdminPlayers();
});

adminPlayersList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-player-id]");
  if (!button) return;

  const playerId = Number(button.dataset.playerId);
  const newActive = button.dataset.active !== "true";
  button.disabled = true;
  message(playerStatus, "Actualizando jugador...");

  const { error } = await supabase.from("players").update({ active: newActive }).eq("id", playerId);
  if (error) {
    console.error(error);
    button.disabled = false;
    message(playerStatus, "No se pudo actualizar: " + error.message);
    return;
  }

  message(playerStatus, newActive ? "Jugador reactivado correctamente." : "Jugador desactivado correctamente.");
  await loadPlayers();
  await loadAdminPlayers();
});

// ---------------- TORNEOS ----------------

function scoringLabel(mode) {
  return mode === "placement" ? "Por posiciones (3, 2, 1, 0)" : "Por ganador (3; empate general: 1 cada uno)";
}

async function loadTournaments() {
  tournamentsList.replaceChildren();
  const { data, error } = await supabase
    .from("tournaments")
    .select("id, name, event_date, location, notes, scoring_mode")
    .order("event_date", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    message(tournamentStatus, "No se pudieron cargar los torneos: " + error.message);
    console.error(error);
    return;
  }

  tournamentsCache = data || [];
  activeTournamentSelect.replaceChildren(makeOption("", "Seleccioná un torneo"));

  if (!tournamentsCache.length) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay torneos registrados.";
    tournamentsList.appendChild(item);
    tournamentWorkspace.hidden = true;
    return;
  }

  tournamentsCache.forEach((tournament) => {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = tournament.name;
    const date = tournament.event_date
      ? new Date(tournament.event_date + "T12:00:00").toLocaleDateString("es-AR")
      : "Sin fecha";
    const details = document.createElement("p");
    details.textContent = `Fecha: ${date}${tournament.location ? " | Lugar: " + tournament.location : ""}`;
    const mode = document.createElement("p");
    mode.textContent = "Modalidad: " + scoringLabel(tournament.scoring_mode);
    item.append(title, details, mode);
    if (tournament.notes) {
      const notes = document.createElement("p");
      notes.textContent = "Observaciones: " + tournament.notes;
      item.appendChild(notes);
    }
    tournamentsList.appendChild(item);
    activeTournamentSelect.appendChild(makeOption(tournament.id, tournament.name));
  });

  if (selectedTournament && tournamentsCache.some((t) => Number(t.id) === Number(selectedTournament.id))) {
    activeTournamentSelect.value = String(selectedTournament.id);
    await selectTournament(selectedTournament.id);
  }
}

tournamentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = tournamentName.value.trim();
  const date = tournamentDate.value;
  const mode = tournamentScoringMode.value;
  if (!name || !date) return message(tournamentStatus, "El nombre y la fecha son obligatorios.");

  setBusy(tournamentSubmit, true, "Creando torneo...");
  const { error } = await supabase.from("tournaments").insert({
    name,
    event_date: date,
    location: tournamentLocation.value.trim() || null,
    notes: tournamentNotes.value.trim() || null,
    scoring_mode: mode
  });
  setBusy(tournamentSubmit, false);

  if (error) {
    console.error(error);
    message(tournamentStatus, "No se pudo crear el torneo: " + error.message);
    return;
  }

  tournamentForm.reset();
  message(tournamentStatus, "Torneo creado correctamente.");
  await loadTournaments();
});

activeTournamentSelect.addEventListener("change", async () => {
  await selectTournament(activeTournamentSelect.value);
});

async function selectTournament(tournamentId) {
  selectedTournament = tournamentsCache.find((t) => Number(t.id) === Number(tournamentId)) || null;
  if (!selectedTournament) {
    tournamentWorkspace.hidden = true;
    return;
  }
  tournamentWorkspace.hidden = false;
  selectedTournamentInfo.textContent = `${selectedTournament.name} — ${scoringLabel(selectedTournament.scoring_mode)}`;
  await loadTournamentParticipants();
  await loadRoundsAndTables();
}

function populateParticipantChoices() {
  const selected = new Set(Array.from(participantSelect.selectedOptions).map((o) => o.value));
  participantSelect.replaceChildren();
  activePlayersCache.forEach((player) => {
    const option = makeOption(player.id, player.name);
    option.selected = selected.has(String(player.id));
    participantSelect.appendChild(option);
  });
}

async function loadTournamentParticipants() {
  if (!selectedTournament) return;
  const { data, error } = await supabase
    .from("tournament_players")
    .select("player_id, total_points, players(id, name, active)")
    .eq("tournament_id", selectedTournament.id)
    .order("total_points", { ascending: false });

  if (error) {
    message(participantStatus, "No se pudieron cargar los participantes: " + error.message);
    console.error(error);
    return;
  }

  tournamentParticipantList.replaceChildren();
  if (!data?.length) {
    const li = document.createElement("li");
    li.textContent = "Todavía no hay participantes inscriptos.";
    tournamentParticipantList.appendChild(li);
    return;
  }

  data.forEach((entry) => {
    const li = document.createElement("li");
    const name = entry.players?.name || `Jugador #${entry.player_id}`;
    li.textContent = `${name} — ${Number(entry.total_points).toFixed(2)} puntos`;
    tournamentParticipantList.appendChild(li);
  });
}

addParticipantsButton.addEventListener("click", async () => {
  if (!selectedTournament) return;
  const ids = Array.from(participantSelect.selectedOptions).map((o) => Number(o.value));
  if (!ids.length) return message(participantStatus, "Seleccioná al menos un jugador.");

  setBusy(addParticipantsButton, true, "Agregando...");
  const rows = ids.map((player_id) => ({
    tournament_id: selectedTournament.id,
    player_id,
    total_points: 0
  }));

  const { error } = await supabase.from("tournament_players").upsert(rows, {
    onConflict: "tournament_id,player_id",
    ignoreDuplicates: true
  });
  setBusy(addParticipantsButton, false);

  if (error) {
    console.error(error);
    message(participantStatus, "No se pudieron agregar participantes: " + error.message);
    return;
  }

  message(participantStatus, "Participantes agregados. Los ya inscriptos no se duplicaron.");
  await loadTournamentParticipants();
});

// ---------------- GENERADOR DE MESAS ----------------

function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function tableSizesFor(playerCount) {
  // Busca una distribución completa de mesas de 3 y 4, priorizando la mayor
  // cantidad de mesas de 4 sin dejar un resto imposible.
  for (let fours = Math.floor(playerCount / 4); fours >= 0; fours--) {
    const remaining = playerCount - fours * 4;
    if (remaining >= 0 && remaining % 3 === 0) {
      const threes = remaining / 3;
      if (fours + threes > 0) {
        return [...Array(fours).fill(4), ...Array(threes).fill(3)];
      }
    }
  }
  return null;
}

function pairKey(a, b) {
  const x = Number(a);
  const y = Number(b);
  return x < y ? `${x}:${y}` : `${y}:${x}`;
}

function scoreSpread(players) {
  const scores = players.map((p) => Number(p.total_points || 0));
  return Math.max(...scores) - Math.min(...scores);
}

function buildBestPairing(participants, sizes, previousPairs) {
  let bestTables = null;
  let bestCost = Infinity;

  // Prueba varias distribuciones aleatorias y elige la que menos repite rivales
  // y mantiene más parejos los puntajes dentro de las mesas.
  for (let attempt = 0; attempt < 500; attempt++) {
    const shuffled = shuffle(participants);
    shuffled.sort((a, b) => Number(b.total_points || 0) - Number(a.total_points || 0));

    // Mezcla aleatoriamente jugadores con el mismo puntaje para evitar orden fijo.
    let start = 0;
    while (start < shuffled.length) {
      let end = start + 1;
      while (
        end < shuffled.length &&
        Number(shuffled[end].total_points || 0) === Number(shuffled[start].total_points || 0)
      ) end++;
      const tied = shuffle(shuffled.slice(start, end));
      shuffled.splice(start, tied.length, ...tied);
      start = end;
    }

    const tables = [];
    let offset = 0;
    let cost = 0;
    sizes.forEach((size) => {
      const group = shuffled.slice(offset, offset + size);
      offset += size;
      cost += scoreSpread(group) * 10;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          if (previousPairs.has(pairKey(group[i].player_id, group[j].player_id))) cost += 100000;
        }
      }
      tables.push(group);
    });

    if (cost < bestCost) {
      bestCost = cost;
      bestTables = tables;
      if (cost === 0) break;
    }
  }
  return bestTables;
}

async function getPreviousOpponents(tournamentId) {
  const { data: matches, error } = await supabase
    .from("matches")
    .select("id, match_players(player_id)")
    .eq("tournament_id", tournamentId);

  if (error) throw error;
  const pairs = new Set();
  (matches || []).forEach((match) => {
    const ids = (match.match_players || []).map((p) => Number(p.player_id));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) pairs.add(pairKey(ids[i], ids[j]));
    }
  });
  return pairs;
}

generateRoundButton.addEventListener("click", generateNextRound);

async function generateNextRound() {
  if (!selectedTournament) return;
  setBusy(generateRoundButton, true, "Generando Shuffle...");
  message(roundStatus, "Preparando la ronda...");

  try {
    const { data: participants, error: participantError } = await supabase
      .from("tournament_players")
      .select("player_id, total_points, players(id, name)")
      .eq("tournament_id", selectedTournament.id);

    if (participantError) throw participantError;
    if (!participants || participants.length < 3) {
      throw new Error("Se necesitan al menos 3 participantes.");
    }

    const sizes = tableSizesFor(participants.length);
    if (!sizes) {
      throw new Error(`${participants.length} jugadores no se pueden distribuir en mesas de 3 y 4 sin byes. Agregá o quitá participantes.`);
    }

    const { data: rounds, error: roundsError } = await supabase
      .from("tournament_rounds")
      .select("id, round_number, status")
      .eq("tournament_id", selectedTournament.id)
      .order("round_number", { ascending: false })
      .limit(1);
    if (roundsError) throw roundsError;

    const lastRound = rounds?.[0];
    if (lastRound && lastRound.status !== "completed") {
      throw new Error("Primero tenés que cargar todos los resultados de la ronda pendiente.");
    }

    const roundNumber = lastRound ? Number(lastRound.round_number) + 1 : 1;
    const previousPairs = await getPreviousOpponents(selectedTournament.id);
    const tables = buildBestPairing(participants, sizes, previousPairs);

    const { data: round, error: createRoundError } = await supabase
      .from("tournament_rounds")
      .insert({
        tournament_id: selectedTournament.id,
        round_number: roundNumber,
        status: "generated"
      })
      .select("id")
      .single();
    if (createRoundError) throw createRoundError;

    for (let i = 0; i < tables.length; i++) {
      const { data: table, error: tableError } = await supabase
        .from("tournament_tables")
        .insert({
          round_id: round.id,
          table_number: i + 1,
          status: "pending"
        })
        .select("id")
        .single();
      if (tableError) throw tableError;

      const tablePlayers = tables[i].map((player, index) => ({
        table_id: table.id,
        player_id: player.player_id,
        slot: index + 1
      }));
      const { error: tablePlayersError } = await supabase
        .from("tournament_table_players")
        .insert(tablePlayers);
      if (tablePlayersError) throw tablePlayersError;
    }

    message(roundStatus, `Ronda ${roundNumber} generada: ${tables.length} mesas. Revisá los emparejamientos abajo.`);
    await loadRoundsAndTables();
  } catch (error) {
    message(roundStatus, showError("Error generando ronda", error));
  } finally {
    setBusy(generateRoundButton, false);
  }
}

// ---------------- CARGA DE RESULTADOS ----------------

async function loadRoundsAndTables() {
  if (!selectedTournament) return;
  roundsContainer.replaceChildren();

  const { data: rounds, error } = await supabase
    .from("tournament_rounds")
    .select("id, round_number, status, created_at")
    .eq("tournament_id", selectedTournament.id)
    .order("round_number", { ascending: false });

  if (error) {
    message(roundStatus, "No se pudieron cargar las rondas: " + error.message);
    console.error(error);
    return;
  }

  if (!rounds?.length) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = "Todavía no se generaron rondas.";
    roundsContainer.appendChild(p);
    return;
  }

  for (const round of rounds) {
    const heading = document.createElement("h3");
    heading.textContent = `Ronda ${round.round_number} — ${round.status === "completed" ? "Completada" : "Pendiente"}`;
    roundsContainer.appendChild(heading);

    const { data: tables, error: tablesError } = await supabase
      .from("tournament_tables")
      .select("id, table_number, status, tournament_table_players(player_id, slot, players(name))")
      .eq("round_id", round.id)
      .order("table_number", { ascending: true });

    if (tablesError) {
      const p = document.createElement("p");
      p.textContent = "Error cargando mesas: " + tablesError.message;
      roundsContainer.appendChild(p);
      continue;
    }

    for (const table of (tables || [])) {
      renderTable(round, table);
    }
  }
}

function renderTable(round, table) {
  const card = document.createElement("div");
  card.className = "table-card";

  const heading = document.createElement("h3");
  heading.textContent = `Mesa ${table.table_number} — ${table.status === "completed" ? "Resultado cargado" : "Pendiente"}`;
  card.appendChild(heading);

  const players = [...(table.tournament_table_players || [])].sort((a, b) => a.slot - b.slot);
  players.forEach((entry) => {
    const p = document.createElement("p");
    p.textContent = `${entry.slot}. ${entry.players?.name || "Jugador"}`;
    card.appendChild(p);
  });

  if (table.status === "completed") {
    const done = document.createElement("p");
    done.className = "muted";
    done.textContent = "Esta mesa ya fue registrada.";
    card.appendChild(done);
    roundsContainer.appendChild(card);
    return;
  }

  const form = document.createElement("form");
  form.dataset.tableId = table.id;
  form.dataset.roundId = round.id;
  form.dataset.roundNumber = round.round_number;

  const tieWrap = document.createElement("div");
  tieWrap.className = "inline-check";
  const tie = document.createElement("input");
  tie.type = "checkbox";
  tie.id = `tie-${table.id}`;
  tie.dataset.role = "whole-table-tie";
  const tieLabel = document.createElement("label");
  tieLabel.htmlFor = tie.id;
  tieLabel.textContent = "Empate de toda la mesa (todos reciben 1 punto)";
  tieWrap.append(tie, tieLabel);
  form.appendChild(tieWrap);

  if (selectedTournament.scoring_mode === "winner") {
    const label = document.createElement("label");
    label.className = "field-label";
    label.textContent = "Ganador";
    form.appendChild(label);

    const select = document.createElement("select");
    select.required = true;
    select.dataset.role = "winner";
    select.appendChild(makeOption("", "Seleccioná el ganador"));
    players.forEach((entry) => {
      select.appendChild(makeOption(entry.player_id, entry.players?.name || `Jugador ${entry.player_id}`));
    });
    form.appendChild(select);
  } else {
    const label = document.createElement("p");
    label.className = "muted";
    label.textContent = "Asigná una posición distinta a cada jugador. Si hubo empate general, marcá la casilla de arriba.";
    form.appendChild(label);

    players.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "player-result";
      const name = document.createElement("span");
      name.textContent = entry.players?.name || `Jugador ${entry.player_id}`;
      const select = document.createElement("select");
      select.required = true;
      select.dataset.role = "placement";
      select.dataset.playerId = entry.player_id;
      select.appendChild(makeOption("", "Posición"));
      players.forEach((_, index) => {
        select.appendChild(makeOption(index + 1, `${index + 1}° puesto`));
      });
      row.append(name, select);
      form.appendChild(row);
    });
  }

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "success";
  submit.textContent = "Guardar resultado y actualizar MMR";
  form.appendChild(submit);

  tie.addEventListener("change", () => {
    const tied = tie.checked;
    const winnerSelect = form.querySelector('[data-role="winner"]');
    if (winnerSelect) {
      winnerSelect.disabled = tied;
      winnerSelect.required = !tied;
      if (tied) winnerSelect.value = "";
    }
    form.querySelectorAll('[data-role="placement"]').forEach((select) => {
      select.disabled = tied;
      select.required = !tied;
      if (tied) select.value = "";
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await saveTableResult(form, round, table, players, submit);
  });

  card.appendChild(form);
  roundsContainer.appendChild(card);
}

function pointsForWinnerMode(playerCount, isTie, isWinner) {
  if (isTie) return 1;
  return isWinner ? 3 : 0;
}

async function saveTableResult(form, round, table, tablePlayers, submitButton) {
  const tied = form.querySelector('[data-role="whole-table-tie"]').checked;
  const mode = selectedTournament.scoring_mode;
  let results = [];

  if (mode === "winner") {
    const winnerSelect = form.querySelector('[data-role="winner"]');
    const winnerId = Number(winnerSelect?.value);
    if (!tied && !winnerId) return alert("Seleccioná el ganador o marcá empate de toda la mesa.");

    results = tablePlayers.map((entry) => {
      const isWinner = tied || Number(entry.player_id) === winnerId;
      return {
        player_id: Number(entry.player_id),
        slot: Number(entry.slot),
        is_winner: isWinner,
        placement: null,
        tournament_points: tied ? 1 : (isWinner ? 3 : 0)
      };
    });
  } else {
    const selects = [...form.querySelectorAll('[data-role="placement"]')];
    if (!tied) {
      const positions = selects.map((s) => Number(s.value));
      if (positions.some((p) => !p) || new Set(positions).size !== positions.length) {
        return alert("Asigná una posición distinta a cada jugador.");
      }
    }

    results = tablePlayers.map((entry) => {
      const select = selects.find((s) => Number(s.dataset.playerId) === Number(entry.player_id));
      const placement = tied ? null : Number(select.value);
      const isWinner = tied || placement === 1;
      const points = tied ? 1 : (placement === 1 ? 3 : placement === 2 ? 2 : placement === 3 ? 1 : 0);
      return {
        player_id: Number(entry.player_id),
        slot: Number(entry.slot),
        is_winner: isWinner,
        placement,
        tournament_points: points
      };
    });
  }

  setBusy(submitButton, true, "Guardando resultado...");
  try {
    const { data: matchId, error } = await supabase.rpc("record_tournament_table_result", {
      p_table_id: Number(table.id),
      p_round_id: Number(round.id),
      p_tournament_id: Number(selectedTournament.id),
      p_round_number: Number(round.round_number),
      p_results: results,
      p_is_tie: tied
    });

    if (error) throw error;

    message(roundStatus, `Resultado de la mesa ${table.table_number} guardado. MMR y puntos del torneo actualizados. Partida #${matchId}.`);
    await loadPlayers();
    await loadAdminPlayers();
    await loadTournamentParticipants();
    await loadRoundsAndTables();
  } catch (error) {
    message(roundStatus, "No se pudo guardar el resultado: " + showError("Error guardando resultado", error));
  } finally {
    setBusy(submitButton, false);
  }
}

// ---------------- AUTENTICACION ----------------

async function checkSession() {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) {
    message(status, "No se pudo comprobar la sesión.");
    console.error(userError);
    return;
  }

  if (!user) {
    adminPanel.hidden = true;
    logoutButton.hidden = true;
    loginForm.hidden = false;
    message(status, "Conectado. Iniciá sesión para administrar.");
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
    message(status, "La cuenta inició sesión, pero no tiene permisos de administrador.");
    if (error) console.error(error);
    return;
  }

  loginForm.hidden = true;
  logoutButton.hidden = false;
  adminPanel.hidden = false;
  message(status, "Sesión iniciada como administrador.");

  await loadAdminPlayers();
  await loadTournaments();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setBusy(loginButton, true, "Iniciando sesión...");
  const { error } = await supabase.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: passwordInput.value
  });
  setBusy(loginButton, false);

  if (error) {
    console.error(error);
    message(status, "No se pudo iniciar sesión. Revisá tus datos.");
    return;
  }

  passwordInput.value = "";
  await checkSession();
});

logoutButton.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error(error);
    message(status, "No se pudo cerrar la sesión.");
    return;
  }
  selectedTournament = null;
  tournamentWorkspace.hidden = true;
  await checkSession();
  message(status, "Sesión cerrada.");
});

supabase.auth.onAuthStateChange(() => {
  checkSession();
});

// ---------------- INICIO ----------------

await loadPlayers();
await checkSession();
