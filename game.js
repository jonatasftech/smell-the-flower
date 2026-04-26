const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const petalsLeftEl = document.getElementById("petals-left");
const livesEl = document.getElementById("lives");
const scentFillEl = document.getElementById("scent-fill");
const scentValueEl = document.getElementById("scent-value");
const statusEl = document.getElementById("status");

const TILE = 32;
const COLS = 21;
const ROWS = 21;
const STEP_MS = 120;
const SHADOW_STEP_MS = 145;
const SCENT_DECAY = 2.6;
const SCENT_REFILL = 35;
const ESSENCE_RESPAWN_MS = 2400;
const MAX_ESSENCES = 6;
const WIN_SCORE = 25;

const baseMap = [
  "#####################",
  "#.........#.........#",
  "#.###.###.#.###.###.#",
  "#.###.###.#.###.###.#",
  "#.###.###.#.###.###.#",
  "#...................#",
  "#.###.#.#######.#.###",
  "#.....#....#....#...#",
  "#####.#### # ####.###",
  "#####.#         #.###",
  "#####.# ### ### #.###",
  "#.........#.........#",
  "#.###.###.#.###.###.#",
  "#...#.....R.....#...#",
  "###.#.#.#######.#.###",
  "#.....#....#....#...#",
  "#.#######.#.#.#######",
  "#...S.....#.....S...#",
  "#.###.###.#.###.###.#",
  "#.........#.........#",
  "#####################"
];

const map = baseMap.map((row) => row.split(""));

const dirMap = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 }
};

let player = { x: 1, y: 1, dir: { x: 0, y: 0 }, nextDir: { x: 0, y: 0 } };
let shadows = [];
let score = 0;
let petals = 0;
let lives = 3;
let scentPower = 100;
let gameOver = false;
let win = false;
let lastPlayerStep = 0;
let lastShadowStep = 0;
let essences = [];
let essenceRespawnQueue = [];

const roseSprite = makeRoseSprite();
const shadowSprite = makeShadowSprite(false);
const vulnerableShadowSprite = makeShadowSprite(true);

function initWorld() {
  shadows = [];
  petals = 0;
  essences = [];
  essenceRespawnQueue = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (map[y][x] === "R") {
        player.x = x;
        player.y = y;
        map[y][x] = ".";
      } else if (map[y][x] === "S") {
        shadows.push({ x, y, spawnX: x, spawnY: y, vulnerable: false });
        map[y][x] = ".";
      }
      if (map[y][x] === ".") {
        petals += 1;
      }
    }
  }
  while (essences.length < MAX_ESSENCES) {
    if (!spawnEssence()) break;
  }
  syncHud();
}

function spawnEssence() {
  const candidates = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const t = tileAt(x, y);
      if (t !== "." && t !== " ") continue;
      if (x === player.x && y === player.y) continue;
      if (shadows.some((s) => s.x === x && s.y === y)) continue;
      if (essences.some((e) => e.x === x && e.y === y)) continue;
      candidates.push({ x, y, baseTile: t });
    }
  }
  if (candidates.length === 0) return false;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  essences.push(chosen);
  map[chosen.y][chosen.x] = "o";
  return true;
}

function makeRoseSprite() {
  const off = document.createElement("canvas");
  off.width = TILE;
  off.height = TILE;
  const g = off.getContext("2d");
  const c = TILE / 2;
  g.translate(c, c);
  for (let i = 0; i < 8; i += 1) {
    g.save();
    g.rotate((Math.PI / 4) * i);
    g.fillStyle = i % 2 ? "#ff6f97" : "#ff4d7a";
    g.beginPath();
    g.ellipse(0, -7, 5, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#ffe1eb";
  g.beginPath();
  g.arc(0, 0, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#4bb871";
  g.beginPath();
  g.ellipse(-8, 6, 5, 3, -0.4, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(8, 6, 5, 3, 0.4, 0, Math.PI * 2);
  g.fill();
  return off;
}

function makeShadowSprite(vulnerable) {
  const off = document.createElement("canvas");
  off.width = TILE;
  off.height = TILE;
  const g = off.getContext("2d");
  const color = vulnerable ? "#79dcff" : "#b8c4d8";
  const stroke = vulnerable ? "#c7f0ff" : "#f1f6ff";
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(5, 25);
  g.lineTo(5, 14);
  g.arc(16, 14, 11, Math.PI, 0);
  g.lineTo(27, 25);
  g.lineTo(24, 22);
  g.lineTo(21, 25);
  g.lineTo(18, 22);
  g.lineTo(15, 25);
  g.lineTo(12, 22);
  g.lineTo(9, 25);
  g.closePath();
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(12, 14, 2.8, 0, Math.PI * 2);
  g.arc(20, 14, 2.8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = vulnerable ? "#0d6aa6" : "#2c3f5a";
  g.beginPath();
  g.arc(12, 14, 1.2, 0, Math.PI * 2);
  g.arc(20, 14, 1.2, 0, Math.PI * 2);
  g.fill();
  return off;
}

function syncHud() {
  scoreEl.textContent = String(score);
  petalsLeftEl.textContent = String(petals);
  livesEl.textContent = String(lives);
  const pct = Math.max(0, Math.round(scentPower));
  scentFillEl.style.width = `${pct}%`;
  scentValueEl.textContent = `${pct}%`;
}

function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return "#";
  return map[y][x];
}

function isWalkable(x, y) {
  return tileAt(x, y) !== "#";
}

function stepEntity(entity, direction) {
  const nx = entity.x + direction.x;
  const ny = entity.y + direction.y;
  if (isWalkable(nx, ny)) {
    entity.x = nx;
    entity.y = ny;
    return true;
  }
  return false;
}

function consumeTile(now) {
  const t = tileAt(player.x, player.y);
  if (t === ".") {
    map[player.y][player.x] = " ";
    petals -= 1;
    score += 10;
  } else if (t === "o") {
    map[player.y][player.x] = " ";
    const index = essences.findIndex((e) => e.x === player.x && e.y === player.y);
    const collected = index >= 0 ? essences[index] : null;
    if (index >= 0) {
      essences.splice(index, 1);
    }
    if (collected && collected.baseTile === ".") {
      petals -= 1;
    }
    essenceRespawnQueue.push(now + ESSENCE_RESPAWN_MS);
    score += 25;
    scentPower = Math.min(100, scentPower + SCENT_REFILL);
    statusEl.textContent = "Essência coletada! O cheiro da rosa voltou mais forte.";
  }
}

function scentRadius() {
  return (scentPower / 100) * 4.5;
}

function updateShadowStates() {
  const aura = scentRadius();
  for (const shadow of shadows) {
    const d = Math.abs(shadow.x - player.x) + Math.abs(shadow.y - player.y);
    shadow.vulnerable = scentPower > 0 && d <= aura;
  }
}

function pickShadowMove(shadow) {
  const repelled = scentPower > 0;
  const options = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
  ].filter((d) => isWalkable(shadow.x + d.x, shadow.y + d.y));
  if (options.length === 0) return { x: 0, y: 0 };

  let best = options[0];
  let bestScore = repelled ? -Infinity : Infinity;
  for (const option of options) {
    const nx = shadow.x + option.x;
    const ny = shadow.y + option.y;
    const dist = Math.abs(nx - player.x) + Math.abs(ny - player.y);
    const noise = Math.random() * 0.25;
    const value = dist + noise;
    if (!repelled && value < bestScore) {
      bestScore = value;
      best = option;
    }
    if (repelled && value > bestScore) {
      bestScore = value;
      best = option;
    }
  }
  return best;
}

function handleCollisions() {
  for (const shadow of shadows) {
    if (shadow.x === player.x && shadow.y === player.y) {
      if (shadow.vulnerable) {
        shadow.x = shadow.spawnX;
        shadow.y = shadow.spawnY;
        shadow.vulnerable = false;
        score += 200;
        statusEl.textContent = "Shadow dissipou na fragrância da rosa!";
      } else {
        lives -= 1;
        player.x = 1;
        player.y = 1;
        player.dir = { x: 0, y: 0 };
        player.nextDir = { x: 0, y: 0 };
        scentPower = 100;
        statusEl.textContent = "Shadow te tocou. Respira e tenta de novo.";
        if (lives <= 0) {
          gameOver = true;
          statusEl.textContent = "Fim de jogo. O Shadow dominou o jardim.";
        }
      }
      syncHud();
      return;
    }
  }
}

function update(now) {
  if (gameOver || win) return;

  if (now - lastPlayerStep >= STEP_MS) {
    const tryTurn =
      player.nextDir.x !== 0 || player.nextDir.y !== 0
        ? stepEntity(player, player.nextDir)
        : false;

    if (tryTurn) {
      player.dir = { ...player.nextDir };
      scentPower = Math.max(0, scentPower - SCENT_DECAY);
    } else if (player.dir.x !== 0 || player.dir.y !== 0) {
      const moved = stepEntity(player, player.dir);
      if (moved) {
        scentPower = Math.max(0, scentPower - SCENT_DECAY);
      }
    }

    consumeTile(now);
    lastPlayerStep = now;
  }

  while (
    essenceRespawnQueue.length > 0 &&
    essences.length < MAX_ESSENCES &&
    now >= essenceRespawnQueue[0]
  ) {
    const spawned = spawnEssence();
    if (!spawned) break;
    essenceRespawnQueue.shift();
  }

  updateShadowStates();

  if (now - lastShadowStep >= SHADOW_STEP_MS) {
    for (const shadow of shadows) {
      const move = pickShadowMove(shadow);
      stepEntity(shadow, move);
    }
    lastShadowStep = now;
  }

  handleCollisions();
  syncHud();

  if (petals <= 0 || score >= WIN_SCORE * 100) {
    win = true;
    statusEl.textContent = "Vitoria! O jardim inteiro ficou perfumado.";
  }
}

function drawMap() {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const t = tileAt(x, y);
      const px = x * TILE;
      const py = y * TILE;

      ctx.fillStyle = t === "#" ? "#274f67" : "#112836";
      ctx.fillRect(px, py, TILE, TILE);

      if (t === ".") {
        ctx.fillStyle = "#f6d873";
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py + TILE / 2, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === "o") {
        ctx.fillStyle = "#93f7ca";
        ctx.beginPath();
        ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawAura() {
  if (scentPower <= 0) return;
  const radius = scentRadius() * TILE;
  const gx = player.x * TILE + TILE / 2;
  const gy = player.y * TILE + TILE / 2;
  const grad = ctx.createRadialGradient(gx, gy, TILE * 0.4, gx, gy, radius);
  grad.addColorStop(0, "rgba(156,244,198,0.42)");
  grad.addColorStop(1, "rgba(156,244,198,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(gx, gy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMap();
  drawAura();
  ctx.drawImage(roseSprite, player.x * TILE, player.y * TILE);
  for (const shadow of shadows) {
    const sprite = shadow.vulnerable ? vulnerableShadowSprite : shadowSprite;
    ctx.drawImage(sprite, shadow.x * TILE, shadow.y * TILE);
  }
}

function loop(now) {
  update(now);
  render();
  requestAnimationFrame(loop);
}

document.addEventListener("keydown", (event) => {
  const dir = dirMap[event.key];
  if (!dir) return;
  player.nextDir = dir;
  if (gameOver || win) {
    map.splice(0, map.length, ...baseMap.map((row) => row.split("")));
    score = 0;
    lives = 3;
    scentPower = 100;
    gameOver = false;
    win = false;
    statusEl.textContent = "Novo jogo iniciado.";
    initWorld();
  }
});

initWorld();
requestAnimationFrame(loop);
