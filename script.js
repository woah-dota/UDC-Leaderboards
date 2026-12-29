// Put each player's Dota Friend ID (or 17-digit Steam ID) between the quotes.
const players = [
  { name: "jam", id: "478124624" },
  { name: "chan", id: "354708009" },
  { name: "yeye", id: "355026579" },
  { name: "shrinx", id: "162508935" },
  { name: "mlkts", id: "295623270", tag: "SMZ" },
  { name: "Less", id: "111754652" },
  { name: "Dan", id: "153450776", tag: "SMZ" },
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

function render() {
  $("body").innerHTML = "";
  [...players].sort((a, b) => score(b) - score(a)).forEach((p, i) => {
    const row = $("body").insertRow();
    row.insertCell().textContent = i + 1;
    const cell = row.insertCell();
    cell.textContent = p.name;
    const label = [p.tag, p.place ? "Immortal #" + p.place : ""].filter(Boolean).join("  ");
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

// Random Radiant vs Dire teams from the roster.
$("shuffle").addEventListener("click", () => {
  const pool = [...players];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  $("teams").innerHTML = "";
  [["Radiant", 0], ["Dire", 5]].forEach(([side, start]) => {
    const box = document.createElement("div");
    box.className = side.toLowerCase();
    box.appendChild(document.createElement("h2")).textContent = side;
    pool.slice(start, start + 5).forEach(p => {
      box.appendChild(document.createElement("p")).textContent = p.name;
    });
    $("teams").appendChild(box);
  });
});

$("refresh").addEventListener("click", async () => {
  $("refresh").disabled = true;
  $("refresh").textContent = "Refreshing...";
  await update();
  $("refresh").textContent = "Refresh ranks";
  // Short cooldown so repeated clicks don't use up the daily limit.
  setTimeout(() => $("refresh").disabled = false, 30000);
});

render();
update();
setInterval(() => { if (!document.hidden && Date.now() >= nextAt) update(); }, 1000);
