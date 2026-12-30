// ---------- MVP Wall ----------
// One line per match, newest first. Example:
// { player: "jam", hero: "Axe", kda: "10 / 2 / 15", date: "Dec 30", why: "Led every fight" },
const mvps = [
];

if (!mvps.length) $("wall").textContent = "No MVP yet. Play a match and send the scoreboard.";
mvps.forEach(m => {
  const card = document.createElement("div");
  card.className = "card";
  card.textContent = [m.date, m.hero, m.kda].join("  |  ");
  card.appendChild(document.createElement("b")).textContent = m.player;
  card.appendChild(document.createElement("p")).textContent = m.why;
  $("wall").appendChild(card);
});

