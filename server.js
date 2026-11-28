const express = require("express");
const app = express();
const PORT = process.env.PORT || 3000;

let cachedGames = [];
let lastFetch = 0;

async function fetchSteamGames() {
  const now = Date.now();
  if (cachedGames.length > 0 && now - lastFetch < 3600000) return cachedGames;

  console.log("Fetching fresh games from Steam...");
  let all = [];
  for (let start = 0; start < 500; start += 50) {
    try {
      const p = new URLSearchParams({
        cc: "US", l: "english", clanAccountID: "41316928", clanAnnouncementGID: "3128313422564004283",
        flavor: "contenthub_newandtrending", start: String(start), count: "50",
        tabuniqueid: "8", sectionuniqueid: "13268", return_capsules: "true",
        strContentHubType: "freetoplay", bRequestFacetCounts: "true"
      });
      p.append("rgExcludedContentDescriptors[]", "3");
      p.append("rgExcludedContentDescriptors[]", "4");
      const res = await fetch("https://store.steampowered.com/saleaction/ajaxgetsaledynamicappquery?" + p.toString());
      const r = await res.json();
      if (!r.store_item_keys) break;
      all.push(...r.store_item_keys);
      if (!r.possible_has_more) break;
    } catch(e) { break; }
  }

  const ids = all.map(k => ({ appid: Number(k.split("_")[1]) }));
  const map = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    try {
      const chunk = ids.slice(i, i + 50);
      const p2 = new URLSearchParams({
        input_json: JSON.stringify({
          ids: chunk,
          context: { language: "english", country_code: "US", steam_realm: 1 },
          data_request: { include_basic_info: true, include_price: true }
        })
      });
      const d2 = await (await fetch("https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?" + p2.toString())).json();
      for (const item of d2.response?.store_items || []) {
        map.set(item.appid, item);
      }
    } catch(e) {}
  }

  const list = [];
  for (let i = 24; i < all.length; i++) {
    const id = Number(all[i].split("_")[1]);
    const item = map.get(id);
    if (!item) continue;
    const sup = item.categories?.supported_player_categoryids || [];
    list.push({
      appid: id,
      name: item.name,
      is_free: !!item.is_free,
      online_coop: sup.includes(9) || sup.includes(38),
      multiplayer: sup.includes(1) || sup.includes(36),
      header_image: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`,
      store_url: `https://store.steampowered.com/app/${id}`
    });
  }

  cachedGames = list;
  lastFetch = Date.now();
  return cachedGames;
}

app.get("/api/games", async (req, res) => {
  const games = await fetchSteamGames();
  res.json(games);
});

app.get("/", (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>🎮 Steam Game Roulette</title>
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Fredoka', sans-serif; }
    body {
      background: linear-gradient(135deg, #1b2838 0%, #2a475e 100%);
      color: #fff;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 30px 20px;
    }
    h1 { font-size: 2.5rem; margin-bottom: 10px; text-shadow: 0 4px 10px rgba(0,0,0,0.3); color: #66c0f4; }
    p.subtitle { color: #c7d5e0; margin-bottom: 25px; font-size: 1.1rem; }

    .card {
      background: rgba(22, 32, 48, 0.85);
      border-radius: 20px;
      padding: 25px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      width: 100%;
      max-width: 500px;
      display: flex;
      flex-direction: column;
      align-items: center;
      border: 2px solid #2a475e;
    }

    .filters {
      display: flex;
      gap: 15px;
      margin-bottom: 20px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .filter-label {
      background: #171a21;
      padding: 10px 15px;
      border-radius: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.95rem;
      border: 2px solid #2a475e;
      transition: all 0.2s;
    }
    .filter-label:hover { border-color: #66c0f4; }
    .filter-label input { accent-color: #66c0f4; width: 18px; height: 18px; cursor: pointer; }

    .wheel-container {
      width: 100%;
      min-height: 280px;
      background: #171a21;
      border-radius: 15px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 15px;
      margin-bottom: 20px;
      border: 2px dashed #316282;
      position: relative;
      overflow: hidden;
    }

    .game-preview {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      width: 100%;
      animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    @keyframes popIn {
      0% { transform: scale(0.8); opacity: 0; }
      100% { transform: scale(1); opacity: 1; }
    }
    .game-preview img {
      width: 100%;
      max-height: 180px;
      object-fit: cover;
      border-radius: 10px;
      margin-bottom: 12px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.4);
    }
    .game-title {
      font-size: 1.4rem;
      font-weight: 700;
      margin-bottom: 8px;
      color: #fff;
    }
    .tags {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .tag {
      background: #2a475e;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.8rem;
      color: #66c0f4;
      font-weight: 600;
    }
    .tag.free { background: #4c6b22; color: #bbee66; }

    .spin-btn {
      background: linear-gradient(90deg, #47bfff 0%, #1a9fff 100%);
      color: white;
      border: none;
      padding: 14px 35px;
      font-size: 1.2rem;
      font-weight: 700;
      border-radius: 30px;
      cursor: pointer;
      box-shadow: 0 5px 15px rgba(26, 159, 255, 0.4);
      transition: transform 0.1s, box-shadow 0.1s;
      width: 100%;
    }
    .spin-btn:hover { transform: translateY(-2px); box-shadow: 0 7px 20px rgba(26, 159, 255, 0.6); }
    .spin-btn:active { transform: translateY(1px); }
    .spin-btn:disabled { background: #555; cursor: not-allowed; box-shadow: none; }

    .steam-btn {
      display: inline-block;
      margin-top: 10px;
      background: #171a21;
      color: #66c0f4;
      text-decoration: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-size: 0.9rem;
      font-weight: 600;
      border: 1px solid #66c0f4;
      transition: background 0.2s, color 0.2s;
    }
    .steam-btn:hover { background: #66c0f4; color: #171a21; }

    .counter {
      margin-top: 15px;
      font-size: 0.9rem;
      color: #8f98a0;
    }
  </style>
</head>
<body>
  <h1>🎰 Steam Game Roulette</h1>
  <p class="subtitle">Spin to find your next favorite game!</p>

  <div class="card">
    <div class="filters">
      <label class="filter-label"><input type="checkbox" id="filterFree" checked> Free to Play</label>
      <label class="filter-label"><input type="checkbox" id="filterCoop" checked> Online Co-op</label>
      <label class="filter-label"><input type="checkbox" id="filterMulti"> Multiplayer</label>
    </div>

    <div class="wheel-container" id="wheelContainer">
      <span style="color: #8f98a0; font-size: 1.1rem;">Click Spin to start!</span>
    </div>

    <button class="spin-btn" id="spinBtn" onclick="spinWheel()">🎲 SPIN THE WHEEL!</button>
    <div class="counter" id="gameCounter">Loading games...</div>
  </div>

  <script>
    let games = [];

    async function loadGames() {
      try {
        const res = await fetch("/api/games");
        games = await res.json();
        updateCounter();
      } catch(e) {
        document.getElementById("wheelContainer").innerHTML = "<span style='color:#ff6b6b;'>Failed to load games</span>";
      }
    }

    function getFilteredGames() {
      const free = document.getElementById("filterFree").checked;
      const coop = document.getElementById("filterCoop").checked;
      const multi = document.getElementById("filterMulti").checked;

      return games.filter(g => {
        if (free && !g.is_free) return false;
        if (coop && !g.online_coop) return false;
        if (multi && !g.multiplayer) return false;
        return true;
      });
    }

    function updateCounter() {
      const filtered = getFilteredGames();
      document.getElementById("gameCounter").innerText = \`Matching games available: \${filtered.length}\`;
    }

    document.querySelectorAll("input[type=checkbox]").forEach(cb => {
      cb.addEventListener("change", updateCounter);
    });

    let spinning = false;

    async function spinWheel() {
      if (spinning) return;
      const filtered = getFilteredGames();
      if (filtered.length === 0) {
        alert("No games match your selected filters!");
        return;
      }

      spinning = true;
      const btn = document.getElementById("spinBtn");
      const container = document.getElementById("wheelContainer");
      btn.disabled = true;

      let counter = 0;
      const totalSteps = 20;
      const interval = setInterval(() => {
        const randomGame = filtered[Math.floor(Math.random() * filtered.length)];
        container.innerHTML = \`
          <div class="game-preview" style="opacity: 0.6;">
            <img src="\${randomGame.header_image}" alt="game">
            <div class="game-title">\${randomGame.name}</div>
          </div>
        \`;
        counter++;
        if (counter >= totalSteps) {
          clearInterval(interval);
          finishSpin(filtered);
        }
      }, 70);
    }

    function finishSpin(filtered) {
      const selectedGame = filtered[Math.floor(Math.random() * filtered.length)];
      const container = document.getElementById("wheelContainer");
      
      container.innerHTML = \`
        <div class="game-preview">
          <img src="\${selectedGame.header_image}" alt="">
          <div class="game-title"></div>
          <div class="tags">
            \${selectedGame.is_free ? '<span class="tag free">Free to Play</span>' : ''}
            \${selectedGame.online_coop ? '<span class="tag">Online Co-op</span>' : ''}
            \${selectedGame.multiplayer && !selectedGame.online_coop ? '<span class="tag">Multiplayer</span>' : ''}
          </div>
          <a class="steam-btn" href="\${selectedGame.store_url}" target="_blank">View on Steam ↗</a>
        </div>
      \`;

      container.querySelector('.game-title').textContent = selectedGame.name;
      container.querySelector('img').alt = selectedGame.name;

      document.getElementById("spinBtn").disabled = false;
      spinning = false;
    }

    loadGames();
  </script>
</body>
</html>`);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
