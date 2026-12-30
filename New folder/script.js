// Put each player's Dota Friend ID (or 17-digit Steam ID) between the quotes.
const players = [
  { name: "jam", id: "478124624" },
  { name: "chan", id: "354708009" },
  { name: "yeye", id: "355026579" },
  { name: "shrinx", id: "162508935" },
  { name: "mlkts", id: "295623270" },
  { name: "Less", id: "111754652" },
  { name: "Dan", id: "153450776" },
  { name: "PieWizard", id: "129156563" },
  { name: "Cj", id: "131587854" },
  { name: "Makmak", id: "379377897" },
  { name: "Ian", id: "411392757" },
  { name: "David Argarin", id: "143420546" },
  { name: "Darren", id: "489070211" },
];

const EVERY = 5 * 60 * 1000;
const $ = id => document.getElementById(id);
let nextAt = 0;

// A 17-digit Steam ID is converted to the Friend ID that OpenDota uses.
const friendId = id => id.length === 17 ? String(BigInt(id) - 76561197960265728n) : id;

// Higher is better: Immortal leaderboard place, then medal and stars.
function score(p) {
  if (p.place) return 100000 - p.place;
  return p.tier || 0;
}

// OpenDota medal art. rank_tier 53 means Legend (5), 3 stars.
const ICONS = "https://raw.githubusercontent.com/odota/web/master/public/assets/images/dota2/rank_icons/";
const MEDALS = ["No medal", "Herald", "Guardian", "Crusader", "Archon", "Legend", "Ancient", "Divine", "Immortal"];

function medal(tier = 0) {
  const rank = Math.floor((tier || 0) / 10);
  const stars = (tier || 0) % 10;
  const box = document.createElement("span");
  box.className = "medal";
  box.title = MEDALS[rank] + (stars ? " " + stars : "");
  const images = ["rank_icon_" + rank].concat(stars && rank < 8 ? ["rank_star_" + stars] : []);
  images.forEach((file, n) => {
    const img = document.createElement("img");
    img.src = ICONS + file + ".png";
    img.alt = n ? "" : box.title;
    box.appendChild(img);
  });
  return box;
}

function render() {
  $("body").innerHTML = "";
  [...players].sort((a, b) => score(b) - score(a)).forEach((p, i) => {
    const row = $("body").insertRow();
    const rankCell = row.insertCell();
    rankCell.append(String(i + 1), medal(p.tier));
    const cell = row.insertCell();
    const link = document.createElement("button");
    link.type = "button";
    link.className = "name";
    link.textContent = p.name;
    link.addEventListener("click", () => openStats(p));
    cell.appendChild(link);
    const label = p.place ? "Immortal #" + p.place : "";
    if (label) {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = label;
      cell.appendChild(span);
    }
  });
}

async function update() {
  nextAt = Date.now() + EVERY;
  const linked = players.filter(p => p.id);
  let failed = 0;
  for (const p of linked) {
    try {
      const res = await fetch("https://api.opendota.com/api/players/" + friendId(p.id));
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      p.tier = data.rank_tier;
      p.place = data.leaderboard_rank;
    } catch {
      failed++; // keep the last known rank
    }
  }
  render();
  if (!failed) $("last").textContent = new Date().toLocaleString("en-US");
  $("next").textContent = new Date(nextAt).toLocaleString("en-US");
  $("status").textContent = !linked.length ? "Add Steam IDs in script.js to turn on live ranks."
    : failed ? failed + " player(s) could not be updated. Trying again next time." : "";
}

const playing = new Set(players); // everyone is selected at first
let teams = "";

function mix(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const say = text => $("result").textContent = text;
const on = (id, action) => $(id).addEventListener("click", action);

// Rank as a number of stars: Herald 1 = 1 ... Divine 5 = 35, Immortal = 38 or more.
function power(p) {
  if (!p.tier) return null;
  const rank = Math.floor(p.tier / 10);
  if (rank === 8) return p.place ? 40 : 38;
  return (rank - 1) * 5 + (p.tier % 10);
}

// Core players are always split between Radiant and Dire.
const CORES = ["shrinx", "mlkts", "chan", "yeye"];
const isCore = p => CORES.includes(p.name);

// Try every possible split and pick randomly among the fairest ones.
function balance(pool) {
  const known = pool.map(power).filter(v => v !== null);
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0;
  const values = pool.map(p => power(p) ?? average);
  const total = values.reduce((a, b) => a + b, 0);
  const size = Math.floor(pool.length / 2);
  let best = Infinity, options = [];
  // Draw the core pairs first, so the pairings keep changing.
  const cores = mix(pool.filter(isCore));
  const picked = cores.slice(0, Math.floor(cores.length / 2));

  for (let mask = 0; mask < 1 << pool.length; mask++) {
    let count = 0, sum = 0;
    for (let i = 0; i < pool.length; i++) {
      if (mask & (1 << i)) { count++; sum += values[i]; }
    }
    if (count !== size) continue;
    if (!cores.every(p => Boolean(mask & (1 << pool.indexOf(p))) === picked.includes(p))) continue;
    // Compare team averages so uneven team sizes stay fair.
    const gap = Math.abs(sum / size - (total - sum) / (pool.length - size));
    if (gap < best - 0.001) { best = gap; options = [mask]; }
    else if (gap <= best + 0.001) options.push(mask);
  }

  const mask = options[Math.floor(Math.random() * options.length)];
  const first = pool.filter((p, i) => mask & (1 << i));
  const second = pool.filter((p, i) => !(mask & (1 << i)));
  return mix([first, second]); // random side
}

function drawChips() {
  $("chips").innerHTML = "";
  players.forEach(p => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = p.name;
    chip.setAttribute("aria-pressed", playing.has(p));
    chip.addEventListener("click", () => {
      playing.has(p) ? playing.delete(p) : playing.add(p);
      drawChips();
    });
    $("chips").appendChild(chip);
  });
  $("choose").textContent = "Who is playing (" + playing.size + ")";
}

on("choose", () => {
  $("picker").hidden = !$("picker").hidden;
  $("choose").setAttribute("aria-expanded", !$("picker").hidden);
});
on("all", () => { players.forEach(p => playing.add(p)); drawChips(); });
on("none", () => { playing.clear(); drawChips(); });

on("shuffle", () => {
  if (playing.size < 2) return say("Choose at least 2 players first.");
  // Selected cores are never benched, so they can be split evenly.
  const order = mix([...playing]).sort((a, b) => isCore(b) - isCore(a));
  const pool = order.slice(0, 10);
  const bench = order.slice(10);
  const sides = balance(pool);
  $("teams").innerHTML = "";
  teams = "";
  ["Radiant", "Dire"].forEach((side, n) => {
    const box = document.createElement("div");
    box.className = side.toLowerCase();
    box.appendChild(document.createElement("h2")).textContent = side;
    teams += side + "\n";
    mix(sides[n]).forEach(p => {
      const line = p.name;
      box.appendChild(document.createElement("p")).textContent = line;
      teams += line + "\n";
    });
    $("teams").appendChild(box);
  });
  const unranked = pool.filter(p => !p.tier).length;
  say((bench.length ? "Sitting out: " + bench.map(p => p.name).join(", ") + ". " : "Teams are ready. ")
    + (unranked ? unranked + " without a rank counted as average." : ""));
});

on("copy", async () => {
  if (!teams) return say("Press Shuffle 5v5 first.");
  try {
    await navigator.clipboard.writeText(teams);
    say("Teams copied. Paste them in your group chat.");
  } catch {
    say("Copy did not work. Take a screenshot instead.");
  }
});

on("refresh", async () => {
  $("refresh").disabled = true;
  say("Refreshing ranks...");
  await update();
  say("Refresh finished.");
  setTimeout(() => $("refresh").disabled = false, 30000);
});

// ---------- Player stats popup ----------
const API = "https://api.opendota.com/api/";
const cache = {};

// Each answer is kept for 5 minutes to protect the daily limit.
async function get(path) {
  if (cache[path] && Date.now() - cache[path].time < EVERY) return cache[path].data;
  const res = await fetch(API + path);
  if (!res.ok) throw new Error(res.status);
  const data = await res.json();
  cache[path] = { time: Date.now(), data };
  return data;
}
const add = (tag, text = "", parent = $("stats")) => {
  const el = parent.appendChild(document.createElement(tag));
  el.textContent = text;
  return el;
};
const percent = (win, games) => games ? Math.round(win / games * 100) + "%" : "-";
let openName = "";

async function openStats(p) {
  openName = p.name;
  $("stats").innerHTML = "";
  add("h2", p.name);
  const loading = add("p", "Loading stats...");
  $("popup").showModal();
  try {
    const base = "players/" + friendId(p.id);
    const [info, wl, recent, top, heroes] = await Promise.all(
      [base, base + "/wl", base + "/recentMatches", base + "/heroes", "constants/heroes"].map(get));
    if (openName !== p.name) return; // another player was opened meanwhile
    loading.remove();
    const hero = id => heroes[id] ? heroes[id].localized_name : "Unknown";
    if (info.profile) {
      add("img").src = info.profile.avatarfull;
      add("p", "Steam name: " + info.profile.personaname);
    }
    $("stats").appendChild(medal(info.rank_tier));
    add("p", "Wins " + wl.win + "  |  Losses " + wl.lose + "  |  Win rate " + percent(wl.win, wl.win + wl.lose));

    if (!recent.length) return add("p", "No public matches. Turn on Expose Public Match Data in Dota.");
    const average = key => (recent.reduce((sum, m) => sum + (m[key] || 0), 0) / recent.length).toFixed(1);
    add("p", "Recent average K / D / A: " + average("kills") + " / " + average("deaths") + " / " + average("assists"));

    const table = (title, head, rows) => {
      add("h3", title);
      const t = add("table");
      [head, ...rows].forEach((row, i) => {
        const tr = t.insertRow();
        row.forEach(value => add(i ? "td" : "th", value, tr));
      });
    };
    table("Top heroes", ["Hero", "Games", "Win rate"],
      top.slice(0, 5).filter(h => h.games).map(h => [hero(h.hero_id), h.games, percent(h.win, h.games)]));
    table("Recent matches", ["Hero", "Result", "K / D / A"], recent.slice(0, 8).map(m =>
      [hero(m.hero_id), (m.player_slot < 128) === m.radiant_win ? "Win" : "Loss", m.kills + " / " + m.deaths + " / " + m.assists]));
    const more = add("a", "Open full profile on OpenDota");
    more.href = "https://www.opendota.com/players/" + friendId(p.id);
    more.target = "_blank";
    more.rel = "noopener";
  } catch {
    loading.textContent = "Could not load stats. Try again in a minute.";
  }
}
$("close").addEventListener("click", () => $("popup").close());
$("popup").addEventListener("click", e => { if (e.target === $("popup")) $("popup").close(); });

// ---------- Month, year and all-time battles ----------
// Valve does not share MMR, so it is estimated as about 25 per ranked win or loss.
const MMR_PER_GAME = 25;

async function openWars(days, title) {
  openName = title;
  $("stats").innerHTML = "";
  add("h2", title);
  const loading = add("p", "Counting ranked games...");
  if (!$("popup").open) $("popup").showModal();

  const results = await Promise.all(players.map(async p => {
    try {
      const wl = await get("players/" + friendId(p.id) + "/wl?lobby_type=7" + (days ? "&date=" + days : ""));
      return { name: p.name, win: wl.win, lose: wl.lose, mmr: (wl.win - wl.lose) * MMR_PER_GAME };
    } catch {
      return { name: p.name, failed: true };
    }
  }));
  if (openName !== title) return;
  loading.remove();

  const played = results.filter(r => !r.failed && r.win + r.lose > 0).sort((a, b) => b.mmr - a.mmr);
  const failed = results.filter(r => r.failed).map(r => r.name);
  if (failed.length) add("p", "Could not load: " + failed.join(", ") + ". Try again in a minute.");
  if (!played.length) return add("p", "No public ranked games found.");
  const signed = n => (n > 0 ? "+" : "") + n;

  const podium = add("div");
  podium.className = "podium";
  played.slice(0, 3).forEach((r, i) => {
    const step = add("div", "", podium);
    step.className = "step step" + (i + 1);
    add("b", "#" + (i + 1), step);
    add("p", r.name, step);
    add("p", signed(r.mmr), step);
  });

  const best = score => [...played].sort((a, b) => score(b) - score(a))[0];
  [["Most wins", r => r.win, "win"], ["Most losses", r => r.lose, "lose"],
   ["Most games", r => r.win + r.lose, "games"]].forEach(([label, value, unit]) => {
    const r = best(value);
    add("p", label + ": " + r.name + " (" + value(r) + " " + unit + ")").className = "award";
  });

  const t = add("table");
  [["Player", "Win", "Loss", "MMR*"], ...played.map(r => [r.name, r.win, r.lose, signed(r.mmr)])].forEach((row, i) => {
    const tr = t.insertRow();
    row.forEach(value => add(i ? "td" : "th", value, tr));
  });
  add("p", "*Estimated from ranked wins and losses, not real MMR.");
}
document.querySelectorAll(".war").forEach(button =>
  button.addEventListener("click", () => openWars(button.dataset.days, button.textContent)));

$("core").addEventListener("click", () => {
  const open = $("orbit").classList.toggle("open");
  $("core").setAttribute("aria-expanded", open);
});

drawChips();
render();
update();
setInterval(() => { if (!document.hidden && Date.now() >= nextAt) update(); }, 1000);
