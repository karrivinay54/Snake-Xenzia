
// ==========================================
// SNAKE GAME - VERSION 4
// Custom Maps, Snake Skins, Food Skins
// Unlocks + Saved Customisation
// ==========================================


// 1. HTML ELEMENTS

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best-score");
const startButton = document.getElementById("start-button");
const pauseButton = document.getElementById("pause-button");
const difficultySelect = document.getElementById("difficulty");

const mapSelect = document.getElementById("map-select");
const snakeSelect = document.getElementById("snake-select");
const foodSelect = document.getElementById("food-select");
const visualModeSelect = document.getElementById("visual-mode");


const exitButton = document.getElementById("exit-play");


// FULL-SCREEN PLAY MODE

const isTouch = window.matchMedia("(pointer: coarse)").matches;

function lockLandscape() {
    try {
        if (isTouch && screen.orientation && screen.orientation.lock)
            screen.orientation.lock("landscape").catch(() => {});
    } catch (e) {}
}

function unlockOrientation() {
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
}
unlockOrientation();   // never start a page load locked to landscape

function enterFullscreen() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    try {
        if (!document.fullscreenElement && req) {
            const p = req.call(el);
            if (p && p.catch) p.catch(() => {});
        }
    } catch (e) {}
}

function setPlaying(on) {
    document.body.classList.toggle("playing", on);
}

function exitPlay() {
    setPlaying(false);
    try {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } catch (e) {}
    if (gameRunning && !gamePaused) togglePause();
}

document.addEventListener("fullscreenchange", function() {
    if (!document.fullscreenElement && document.body.classList.contains("playing") && !window.mpActive) {
        exitPlay();
    }
});


// 2. GAME SETTINGS

const gridSize = 20;
const boardSize = 400;

// Render at 2x so the board stays sharp when scaled to fit the screen
canvas.width = canvas.height = boardSize * 2;
ctx.scale(2, 2);

const minimumSpeed = 60;
const speedIncrease = 10;
const pointsPerLevel = 50;
const pointsPerApple = 10;


// 3. CUSTOMISATION SETTINGS

const unlockRequirements = {
    maps: {
        nokia: 0,
        grass: 100,
        ocean: 200,
        neon: 400,
        desert: 300,
        space: 600
    },

    snakes: {
        green: 0,
        blue: 50,
        fire: 150,
        golden: 300,
        rainbow: 450
    },

    foods: {
        dot: 0,
        apple: 500,
        berry: 500,
        diamond: 500
    }
};

const mapThemes = {
    nokia: {
        background: "#9BBC0F",
        grid: "#8BAC0F"
    },

    grass: {
        background: "#D8F3DC",
        grid: "#B7E4C7"
    },

    ocean: {
        background: "#CAF0F8",
        grid: "#90E0EF"
    },

    neon: {
        background: "#101820",
        grid: "#263746"
    }
};

const snakeThemes = {
    green:   { head: "#1B4332", body: "#52B788", tail: "#2D6A4F", outline: "#0B2A1E", accent: "#1B4332", pattern: "diamond" },
    purple:  { head: "#581C87", body: "#C084FC", tail: "#9333EA", outline: "#2E1065", accent: "#F3E8FF", pattern: "diamond" },
    blue:    { head: "#1E3A8A", body: "#60A5FA", tail: "#3B82F6", outline: "#0B1B4D", accent: "#DBEAFE", pattern: "stripe" },
    fire:    { head: "#7F1D1D", body: "#F97316", tail: "#FACC15", outline: "#450A0A", accent: "#FEF08A", pattern: "spots", glow: "#F97316" },
    golden:  { head: "#854D0E", body: "#FACC15", tail: "#CA8A04", outline: "#422006", accent: "#FFFFFF", pattern: "sparkle", glow: "#FDE047" },
    rainbow: { head: "#7C3AED", body: "#F43F5E", tail: "#22D3EE", outline: "#1F1235", accent: "#FFFFFF", pattern: "spots" }
};


// 4. LOAD SAVED CUSTOMISATION

function loadSavedArray(key) {
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

let unlockedItems = {
    maps: loadSavedArray("snakeUnlockedMaps"),
    snakes: loadSavedArray("snakeUnlockedSnakes"),
    foods: loadSavedArray("snakeUnlockedFoods")
};

let selectedMap =
    localStorage.getItem("snakeSelectedMap") || "nokia";

let selectedSnake =
    localStorage.getItem("snakeSelectedSnake") || "green";

let selectedFood =
    localStorage.getItem("snakeSelectedFood") || "dot";

let visualMode =
    localStorage.getItem("snakeVisualMode") || "classic";


// 5. GAME VARIABLES

let snake = [];
let apple = null;

let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };

let score = 0;

let bestScore =
    Number(localStorage.getItem("snakeBest")) || 0;

let baseSpeed = Number(difficultySelect.value);
let currentSpeed = baseSpeed;

let gameInterval = null;
let countTimer = null;
let starting = false;
let boardCells = 20; // grid size (online rooms can use a bigger board)

let gameRunning = false;
let gameOver = false;
let gamePaused = false;
let turnQueued = false;
let turnQueue = [];
let phase = 0;

bestElement.textContent = bestScore;
pauseButton.disabled = true;


// 6. UNLOCK SYSTEM

function saveUnlockedItems() {
    localStorage.setItem(
        "snakeUnlockedMaps",
        JSON.stringify(unlockedItems.maps)
    );

    localStorage.setItem(
        "snakeUnlockedSnakes",
        JSON.stringify(unlockedItems.snakes)
    );

    localStorage.setItem(
        "snakeUnlockedFoods",
        JSON.stringify(unlockedItems.foods)
    );
}

function updateUnlocks(currentScore) {
    let newUnlock = false;

    for (const category of Object.keys(unlockRequirements)) {
        for (const [item, requiredScore] of
            Object.entries(unlockRequirements[category])) {

            if (
                currentScore >= requiredScore &&
                !unlockedItems[category].includes(item)
            ) {
                unlockedItems[category].push(item);
                newUnlock = true;
            }
        }
    }

    if (newUnlock) {
        saveUnlockedItems();
    }

    updateCustomisationOptions();
}

function updateCustomisationOptions() {
    function updateSelect(select, category, selectedValue) {
        Array.from(select.options).forEach(option => {
            const isUnlocked =
                unlockedItems[category].includes(option.value);

            option.disabled = !isUnlocked;

            const requiredScore =
                unlockRequirements[category][option.value];

            if (!isUnlocked) {
                option.textContent =
                    option.textContent.split(" (Unlock")[0] +
                    " (Unlock at " + requiredScore + ")";
            } else {
                option.textContent =
                    option.textContent.split(" (Unlock")[0];
            }
        });

        if (unlockedItems[category].includes(selectedValue)) {
            select.value = selectedValue;
        }
    }

    updateSelect(mapSelect, "maps", selectedMap);
    updateSelect(snakeSelect, "snakes", selectedSnake);
    updateSelect(foodSelect, "foods", selectedFood);
}


// Recover unlocks earned through a previous high score.
updateUnlocks(bestScore);


// Validate saved selections.

function getValidSelection(category, savedValue, fallbackValue) {
    const isKnown = Object.prototype.hasOwnProperty.call(
        unlockRequirements[category],
        savedValue
    );

    return isKnown && unlockedItems[category].includes(savedValue)
        ? savedValue
        : fallbackValue;
}

selectedMap = getValidSelection("maps", selectedMap, "nokia");
selectedSnake = getValidSelection("snakes", selectedSnake, "green");
selectedFood = getValidSelection("foods", selectedFood, "dot");

if (!["classic", "enhanced"].includes(visualMode)) {
    visualMode = "classic";
}

visualModeSelect.value = visualMode;
mapSelect.value = selectedMap;
snakeSelect.value = selectedSnake;
foodSelect.value = selectedFood;


// 7. SAVE SELECTED STYLES

function saveSelectedStyles() {
    localStorage.setItem("snakeSelectedMap", selectedMap);
    localStorage.setItem("snakeSelectedSnake", selectedSnake);
    localStorage.setItem("snakeSelectedFood", selectedFood);
}


// Save validated selections.
saveSelectedStyles();
localStorage.setItem("snakeVisualMode", visualMode);


// 8. CUSTOMISATION EVENTS

mapSelect.addEventListener("change", function() {
    selectedMap = mapSelect.value;
    saveSelectedStyles();
    drawGame();
});

snakeSelect.addEventListener("change", function() {
    selectedSnake = snakeSelect.value;
    saveSelectedStyles();
    drawGame();
});

foodSelect.addEventListener("change", function() {
    selectedFood = foodSelect.value;
    saveSelectedStyles();
    drawGame();
});

visualModeSelect.addEventListener("change", function() {
    visualMode = visualModeSelect.value;
    localStorage.setItem("snakeVisualMode", visualMode);
    drawGame();
});


// 9. RESET GAME

function resetGame() {
    snake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 }
    ];

    direction = { x: 1, y: 0 };
    nextDirection = { x: 1, y: 0 };

    turnQueued = false;
    turnQueue = [];

    score = 0;
    scoreElement.textContent = score;

    baseSpeed = Number(difficultySelect.value);
    currentSpeed = baseSpeed;

    gameOver = false;

    spawnApple();
    drawGame();
}


// 10. DRAW BACKGROUND

// Pre-rendered LCD background with a faint pixel grid
const lcdBackground = document.createElement("canvas");
lcdBackground.width = lcdBackground.height = boardSize * 2;
(function() {
    const c = lcdBackground.getContext("2d");
    c.scale(2, 2);
    c.fillStyle = "#9BBC0F";
    c.fillRect(0, 0, boardSize, boardSize);
    c.fillStyle = "rgba(30, 58, 16, 0.10)";
    for (let i = 0; i < boardSize; i += 2) {
        c.fillRect(i + 1, 0, 1, boardSize);
        c.fillRect(0, i + 1, boardSize, 1);
    }
})();


function drawBackground() {

    // Authentic Nokia 3310 LCD background

    if (visualMode === "classic") {

        ctx.drawImage(lcdBackground, 0, 0, boardSize, boardSize);

        return;
    }

    const key = selectedMap + boardCells;
    if (!mapCache[key]) mapCache[key] = buildMap(selectedMap, boardCells);
    ctx.drawImage(mapCache[key], 0, 0, boardSize, boardSize);
}


const mapCache = {};

function rng(seed) {
    return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
}

function mix(a, b, t) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",") + ")";
}

function buildMap(name, cells) {
    cells = cells || 20;
    const cs = boardSize / cells;
    const c = document.createElement("canvas");
    c.width = c.height = boardSize * 2;
    const g = c.getContext("2d");
    g.scale(2, 2);
    const rand = rng(name.length * 977 + name.charCodeAt(0));
    const N = cells, TAU = Math.PI * 2;

    const tiles = (a, b) => {
        for (let x = 0; x < N; x++)
            for (let y = 0; y < N; y++) {
                g.fillStyle = (x + y) % 2 ? a : b;
                g.fillRect(x * cs, y * cs, cs, cs);
            }
    };
    const grid = col => {
        g.strokeStyle = col; g.lineWidth = 1; g.beginPath();
        for (let i = 0; i <= boardSize; i += cs) {
            g.moveTo(i + .5, 0); g.lineTo(i + .5, boardSize);
            g.moveTo(0, i + .5); g.lineTo(boardSize, i + .5);
        }
        g.stroke();
    };
    const vgrad = (c1, c2) => {
        const gr = g.createLinearGradient(0, 0, 0, boardSize);
        gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        g.fillStyle = gr; g.fillRect(0, 0, boardSize, boardSize);
    };

    if (name === "grass") {
        tiles("#8FD35A", "#9ADB66");
        for (let i = 0; i < 110; i++) {
            const x = rand() * 400, y = rand() * 400;
            g.strokeStyle = i % 3 ? "#6FB544" : "#5BA136"; g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(x, y); g.lineTo(x - 2.5, y - 5);
            g.moveTo(x, y); g.lineTo(x + 2.5, y - 6);
            g.moveTo(x, y); g.lineTo(x, y - 7);
            g.stroke();
        }
        const cols = ["#FFFFFF", "#FDE047", "#F9A8D4", "#C4B5FD"];
        for (let i = 0; i < 16; i++) {
            const x = rand() * 390 + 5, y = rand() * 390 + 5;
            g.fillStyle = cols[i % 4];
            for (let k = 0; k < 5; k++) {
                g.beginPath();
                g.arc(x + Math.cos(k * 1.256) * 2.6, y + Math.sin(k * 1.256) * 2.6, 1.8, 0, TAU);
                g.fill();
            }
            g.fillStyle = "#F59E0B"; g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill();
        }
    } else if (name === "ocean") {
        vgrad("#C9F1FF", "#3FA9E0");
        grid("rgba(255,255,255,0.10)");
        g.lineWidth = 1.5;
        for (let y = 12; y < 400; y += 20) {
            g.strokeStyle = "rgba(255,255,255,0.38)"; g.beginPath();
            for (let x = 0; x <= 400; x += 4) {
                const yy = y + Math.sin(x / 16 + y * 0.7) * 3;
                x ? g.lineTo(x, yy) : g.moveTo(x, yy);
            }
            g.stroke();
        }
        g.strokeStyle = "rgba(255,255,255,0.6)";
        for (let i = 0; i < 18; i++) {
            g.beginPath(); g.arc(rand() * 400, rand() * 400, 1.5 + rand() * 3, 0, TAU); g.stroke();
        }
    } else if (name === "desert") {
        vgrad("#F7DFA8", "#E3B56B");
        grid("rgba(120,70,20,0.07)");
        for (let k = 0; k < 4; k++) {
            g.fillStyle = "rgba(180,110,40," + (0.10 + k * 0.03) + ")";
            g.beginPath(); g.moveTo(0, 400);
            for (let x = 0; x <= 400; x += 5)
                g.lineTo(x, 70 + k * 95 + Math.sin(x / 55 + k * 2) * 18);
            g.lineTo(400, 400); g.closePath(); g.fill();
        }
        for (let i = 0; i < 160; i++) {
            g.fillStyle = i % 2 ? "rgba(140,90,30,0.35)" : "rgba(255,240,200,0.5)";
            g.fillRect(rand() * 400, rand() * 400, 1.5, 1.5);
        }
        for (let i = 0; i < 7; i++) {
            const x = rand() * 380 + 10, y = rand() * 380 + 10;
            g.fillStyle = "#B08550"; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, TAU); g.fill();
            g.fillStyle = "#CDA470"; g.beginPath(); g.ellipse(x - 1, y - 1, 3, 1.6, 0, 0, TAU); g.fill();
        }
    } else if (name === "neon") {
        g.fillStyle = "#070B16"; g.fillRect(0, 0, boardSize, boardSize);
        const rg = g.createRadialGradient(200, 200, 20, 200, 200, 290);
        rg.addColorStop(0, "rgba(0,255,255,0.10)"); rg.addColorStop(1, "rgba(255,0,200,0.08)");
        g.fillStyle = rg; g.fillRect(0, 0, boardSize, boardSize);
        g.shadowColor = "#00FFFF"; g.shadowBlur = 6;
        grid("rgba(0,255,255,0.28)");
        g.shadowColor = "#FF2BD6"; g.shadowBlur = 14;
        g.strokeStyle = "#FF2BD6"; g.lineWidth = 3; g.strokeRect(2, 2, 396, 396);
        g.shadowBlur = 0;
    } else if (name === "space") {
        g.fillStyle = "#05060F"; g.fillRect(0, 0, boardSize, boardSize);
        [["120,80,255", 110, 120, 150], ["255,80,160", 300, 290, 130], ["40,200,255", 320, 90, 90]].forEach(n => {
            const gr = g.createRadialGradient(n[1], n[2], 0, n[1], n[2], n[3]);
            gr.addColorStop(0, "rgba(" + n[0] + ",0.28)"); gr.addColorStop(1, "rgba(" + n[0] + ",0)");
            g.fillStyle = gr; g.fillRect(0, 0, boardSize, boardSize);
        });
        grid("rgba(180,190,255,0.06)");
        for (let i = 0; i < 130; i++) {
            const r = rand() * 1.3 + 0.3;
            g.fillStyle = "rgba(255,255,255," + (0.4 + rand() * 0.6) + ")";
            g.beginPath(); g.arc(rand() * 400, rand() * 400, r, 0, TAU); g.fill();
        }
    } else {
        const t = mapThemes.nokia;
        g.fillStyle = t.background; g.fillRect(0, 0, boardSize, boardSize);
        grid(t.grid);
    }

    g.shadowBlur = 0;
    g.strokeStyle = "rgba(0,0,0,0.28)"; g.lineWidth = 4;
    g.strokeRect(2, 2, boardSize - 4, boardSize - 4);
    return c;
}


// 11. DRAW SNAKE

function drawSnake() {


    // SNAKE XENZIA - HORIZONTAL PIXEL BODY

    if (visualMode === "classic") {
        // 10x10 LCD pixels per cell, 2px each
        const INK = "#1e3a10", MID = "#56741c";
        ctx.fillStyle = INK;
        const dot = (x, y) => ctx.fillRect(x * 2, y * 2, 2, 2);
        const n = snake.length;

        snake.forEach((seg, i) => {
            const cx = seg.x * 10 + 4, cy = seg.y * 10 + 4;
            const prev = snake[i - 1], next = snake[i + 1];
            const isHead = i === 0;
            const isTail = i === n - 1 && n > 1;
            const lo = isTail ? -1 : -2, hi = isTail ? 2 : 3;

            const sH = prev && next && prev.y === seg.y && next.y === seg.y;
            const sV = prev && next && prev.x === seg.x && next.x === seg.x;
            const w = (isHead || isTail) ? 0 :
                Math.round(Math.sin(i * 1.1 - phase * 0.7));
            const ox = sV ? w : 0, oy = sH ? w : 0;

            if (isHead) {
                const fx = direction.x, fy = direction.y;
                let open = false;
                if (apple) for (let k = 1; k <= 2; k++)
                    if (apple.x === seg.x + fx * k && apple.y === seg.y + fy * k) open = true;
                open = open && phase % 4 < 3;

                ctx.fillStyle = INK;
                for (let t = -2; t <= 5; t++)
                    for (let p = (t < 0 ? -2 : -3); p <= (t < 0 ? 3 : 4); p++) {
                        if (t === 5 && (p === -3 || p === 4)) continue;             // rounded snout
                        if ((t === 2 || t === 3) && (p === -2 || p === 3)) continue; // eyes
                        if (open && t >= 3 && p >= 0 && p <= 1) continue;           // mouth
                        if (open && t >= 5 && p >= -1 && p <= 2) continue;
                        let x, y;
                        if (fx === 1)       { x = cx + t;     y = cy + p; }
                        else if (fx === -1) { x = cx + 1 - t; y = cy + p; }
                        else if (fy === 1)  { x = cx + p;     y = cy + t; }
                        else                { x = cx + p;     y = cy + 1 - t; }
                        dot(x, y);
                    }
            } else {
                for (let t = -2; t <= 3; t++)
                    for (let p = lo; p <= hi; p++) {
                        const mid = !isTail && p > lo && p < hi && (t + p + i) % 4 === 0;
                        ctx.fillStyle = mid ? MID : INK;
                        dot(cx + t + ox, cy + p + oy);
                    }
            }

            // connectors to neighbouring cells
            ctx.fillStyle = INK;
            [prev, next].forEach(nb => {
                if (!nb) return;
                const dx = nb.x - seg.x, dy = nb.y - seg.y;
                if (Math.abs(dx) + Math.abs(dy) !== 1) return;
                for (const k of [4, 5])
                    for (let p = lo; p <= hi; p++) {
                        if (dx) dot(dx > 0 ? cx + k : cx + 1 - k, cy + p + oy);
                        else    dot(cx + p + ox, dy > 0 ? cy + k : cy + 1 - k);
                    }
            });
        });

        return;
    }


    // ENHANCED MODE - smooth, shaded, skinned snake

    const T = snakeThemes[selectedSnake] || snakeThemes.green;
    const n = snake.length;
    const pts = snake.map(s => ({ x: s.x * gridSize + 10, y: s.y * gridSize + 10 }));
    const rad = i => 9.5 - 3.5 * (i / Math.max(1, n - 1));
    const rainbow = selectedSnake === "rainbow";
    const colAt = i => rainbow
        ? "hsl(" + ((i * 20 + phase * 10) % 360) + ",85%,55%)"
        : mix(T.body, T.tail, i / Math.max(1, n - 1));

    const pass = (style, extra, dx, dy) => {
        ctx.lineCap = "round";
        for (let i = n - 2; i >= 0; i--) {
            ctx.strokeStyle = typeof style === "function" ? style(i) : style;
            ctx.lineWidth = rad(i) * 2 + extra;
            ctx.beginPath();
            ctx.moveTo(pts[i + 1].x + dx, pts[i + 1].y + dy);
            ctx.lineTo(pts[i].x + dx, pts[i].y + dy);
            ctx.stroke();
        }
    };

    pass("rgba(0,0,0,0.22)", 2, 2, 3);                 // shadow
    ctx.save();
    if (T.glow) { ctx.shadowColor = T.glow; ctx.shadowBlur = 14; }
    pass(T.outline, 2.5, 0, 0);                        // outline (+glow)
    ctx.restore();
    pass(colAt, 0, 0, 0);                              // body colour
    pass("rgba(255,255,255,0.25)", -rad(0) * 1.0, -1.5, -2); // highlight

    // skin pattern
    for (let i = 1; i < n - 1; i++) {
        const p = pts[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        if (T.pattern === "spots" && i % 2) {
            ctx.fillStyle = rainbow ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.45)";
            ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
        } else if (T.pattern === "diamond" && i % 2) {
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = "rgba(11,42,30,0.45)";
            ctx.fillRect(-3.5, -3.5, 7, 7);
        } else if (T.pattern === "stripe") {
            const a = Math.atan2(pts[i + 1].y - pts[i - 1].y, pts[i + 1].x - pts[i - 1].x) + Math.PI / 2;
            const r = rad(i) - 1.5;
            ctx.strokeStyle = "rgba(219,234,254,0.7)"; ctx.lineWidth = 2;
            if (i % 2) {
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
                ctx.stroke();
            }
        } else if (T.pattern === "sparkle" && (i + Math.floor(phase / 3)) % 5 === 0) {
            ctx.strokeStyle = "#FFF"; ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.moveTo(0, -4); ctx.lineTo(0, 4);
            ctx.stroke();
        }
        ctx.restore();
    }

    // head
    const h = pts[0];
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(Math.atan2(direction.y, direction.x));

    // tongue
    const near = apple && Math.abs(apple.x - snake[0].x) + Math.abs(apple.y - snake[0].y) <= 3;
    if (phase % 10 < 4 || near) {
        ctx.strokeStyle = "#E11D48"; ctx.lineWidth = 1.8; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(17, 0);
        ctx.moveTo(17, 0); ctx.lineTo(21, -3);
        ctx.moveTo(17, 0); ctx.lineTo(21, 3);
        ctx.stroke();
    }

    const headCol = rainbow ? "hsl(" + ((phase * 10) % 360) + ",85%,50%)" : T.head;
    ctx.save();
    if (T.glow) { ctx.shadowColor = T.glow; ctx.shadowBlur = 14; }
    ctx.fillStyle = T.outline;
    ctx.beginPath(); ctx.ellipse(0, 0, 13.5, 11.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = headCol;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath(); ctx.ellipse(-1, -3.5, 7, 3, 0, 0, Math.PI * 2); ctx.fill();

    [-5.5, 5.5].forEach(ey => {
        ctx.fillStyle = "#FFF";
        ctx.beginPath(); ctx.arc(3.5, ey, 3.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#111";
        ctx.beginPath(); ctx.arc(4.6, ey, 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#FFF";
        ctx.beginPath(); ctx.arc(5.1, ey - 0.7, 0.6, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    [-2.5, 2.5].forEach(ny => { ctx.beginPath(); ctx.arc(9, ny, 0.9, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
}


// 12. DRAW FOOD

function drawApple() {
    if (!apple) return;

    const x = apple.x * gridSize + 10;
    const y = apple.y * gridSize + 10;

    // Classic Nokia food: five-pixel cluster

    if (visualMode === "classic" && selectedFood === "dot") {
        // blinking Xenzia food
        if (phase % 6 < 4) {
            ctx.fillStyle = "#1e3a10";
            const pat = [
                "..XXXX..",
                ".XXXXXX.",
                "XXX..XXX",
                "XX....XX",
                "XX....XX",
                "XXX..XXX",
                ".XXXXXX.",
                "..XXXX.."
            ];
            pat.forEach((row, r) => [...row].forEach((c, q) => {
                if (c === "X")
                    ctx.fillRect(apple.x * 20 + 2 + q * 2, apple.y * 20 + 2 + r * 2, 2, 2);
            }));
        }
        return;
    }

    const TAU = Math.PI * 2;
    const bob = Math.sin(phase * 0.5) * 1.5;
    const y2 = y + bob;
    const orb = (cx, cy, r, c1, c2) => {
        const gr = ctx.createRadialGradient(cx - r * .35, cy - r * .4, r * .1, cx, cy, r);
        gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    };

    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath(); ctx.ellipse(x, y + 9, 6 - bob * 0.3, 2.2, 0, 0, TAU); ctx.fill();

    ctx.save();
    if (selectedFood === "dot") {
        ctx.shadowColor = "#FFD60A"; ctx.shadowBlur = 10;
        orb(x, y2, 6.5, "#FFF7B0", "#E9A100");

    } else if (selectedFood === "apple") {
        orb(x, y2 + 1, 8, "#FF8A8A", "#C1121F");
        ctx.strokeStyle = "#6B4423"; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x, y2 - 6); ctx.lineTo(x + 2, y2 - 11); ctx.stroke();
        ctx.fillStyle = "#4CAF50";
        ctx.beginPath(); ctx.ellipse(x + 5, y2 - 9, 4.5, 2.2, -0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.beginPath(); ctx.ellipse(x - 3.5, y2 - 2, 1.8, 3, 0.5, 0, TAU); ctx.fill();

    } else if (selectedFood === "berry") {
        orb(x - 3.8, y2 + 2.5, 5, "#D8B4FE", "#7E22CE");
        orb(x + 3.8, y2 + 2.5, 5, "#D8B4FE", "#7E22CE");
        orb(x, y2 - 3, 5, "#E9D5FF", "#9333EA");
        ctx.fillStyle = "#22C55E";
        ctx.beginPath(); ctx.ellipse(x + 2, y2 - 9, 4, 2, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        [[-5.5, 1], [2.1, 1], [-1.7, -4.5]].forEach(p => {
            ctx.beginPath(); ctx.arc(x + p[0], y2 + p[1], 1, 0, TAU); ctx.fill();
        });

    } else if (selectedFood === "diamond") {
        ctx.shadowColor = "#22D3EE"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#67E8F9";
        ctx.beginPath();
        ctx.moveTo(x - 8, y2 - 2); ctx.lineTo(x - 4, y2 - 8);
        ctx.lineTo(x + 4, y2 - 8); ctx.lineTo(x + 8, y2 - 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#06B6D4";
        ctx.beginPath();
        ctx.moveTo(x - 8, y2 - 2); ctx.lineTo(x + 8, y2 - 2); ctx.lineTo(x, y2 + 9);
        ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 4, y2 - 8); ctx.lineTo(x - 2, y2 - 2); ctx.lineTo(x, y2 + 9);
        ctx.moveTo(x + 4, y2 - 8); ctx.lineTo(x + 2, y2 - 2); ctx.lineTo(x, y2 + 9);
        ctx.moveTo(x - 8, y2 - 2); ctx.lineTo(x + 8, y2 - 2);
        ctx.stroke();
        if (phase % 6 < 3) {
            ctx.strokeStyle = "#FFF"; ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + 5, y2 - 10); ctx.lineTo(x + 5, y2 - 3);
            ctx.moveTo(x + 1.5, y2 - 6.5); ctx.lineTo(x + 8.5, y2 - 6.5);
            ctx.stroke();
        }
    }
    ctx.restore();
}


// 13. DRAW COMPLETE GAME

function drawGame() {
    drawBackground();
    drawApple();
    drawSnake();
}


// 14. GENERATE NEW APPLE

function spawnApple() {
    const emptyCells = [];

    for (let x = 0; x < boardSize / gridSize; x++) {
        for (let y = 0; y < boardSize / gridSize; y++) {
            const occupied = snake.some(segment =>
                segment.x === x && segment.y === y
            );

            if (!occupied) {
                emptyCells.push({ x, y });
            }
        }
    }

    if (emptyCells.length === 0) {
        apple = null;
        winGame();
        return;
    }

    const randomIndex = Math.floor(
        Math.random() * emptyCells.length
    );

    apple = emptyCells[randomIndex];
}


// 15. UPDATE SCORE

function updateScore() {
    score += pointsPerApple;

    scoreElement.textContent = score;

    if (score > bestScore) {
        bestScore = score;
        bestElement.textContent = bestScore;
        localStorage.setItem("snakeBest", bestScore);
    }

    updateUnlocks(score);
    updateSpeed();
}


// 16. SPEED REGULATION

function updateSpeed() {
    const levels = Math.floor(
        score / pointsPerLevel
    );

    currentSpeed = Math.max(
        minimumSpeed,
        baseSpeed - levels * speedIncrease
    );

    clearInterval(gameInterval);

    gameInterval = setInterval(
        moveSnake,
        currentSpeed
    );
}


// 17. SNAKE MOVEMENT

function moveSnake() {
    if (turnQueue.length) direction = turnQueue.shift();

    const newHead = {
        x: snake[0].x + direction.x,
        y: snake[0].y + direction.y
    };

    // Wall collision

    if (
        newHead.x < 0 ||
        newHead.x >= boardSize / gridSize ||
        newHead.y < 0 ||
        newHead.y >= boardSize / gridSize
    ) {
        endGame();
        return;
    }

    // Food collision

    const ateApple =
        apple !== null &&
        newHead.x === apple.x &&
        newHead.y === apple.y;

    // Self collision

    const bodyToCheck = ateApple
        ? snake
        : snake.slice(0, -1);

    const hitSelf = bodyToCheck.some(segment =>
        segment.x === newHead.x &&
        segment.y === newHead.y
    );

    if (hitSelf) {
        endGame();
        return;
    }

    snake.unshift(newHead);

    if (ateApple) {
        updateScore();
        spawnApple();
        if (!gameRunning) return; // won: keep the win screen
    } else {
        snake.pop();
    }

    drawGame();
}


// 18. CHANGE DIRECTION

function changeDirection(dx, dy) {
    if (!gameRunning || gamePaused || turnQueue.length >= 2) return;

    const last = turnQueue.length
        ? turnQueue[turnQueue.length - 1]
        : direction;

    if (dx === -last.x && dy === -last.y) return;
    if (dx === last.x && dy === last.y) return;

    turnQueue.push({ x: dx, y: dy });
}


// 19. KEYBOARD CONTROLS

document.addEventListener("keydown", function(event) {
    if (event.target.tagName === "INPUT") return;
    const key = event.key.toLowerCase();

    const controls = {
        arrowup: [0, -1],
        w: [0, -1],

        arrowdown: [0, 1],
        s: [0, 1],

        arrowleft: [-1, 0],
        a: [-1, 0],

        arrowright: [1, 0],
        d: [1, 0]
    };

    if (key === "r") {
        event.preventDefault();
        retryGame();
        return;
    }

    if (key === " " || key === "p") {
        event.preventDefault();
        if (event.repeat || window.mpActive) return;
        if (!gameRunning && !starting) startGame();
        else togglePause();
        return;
    }

    if (controls[key]) {
        event.preventDefault();
        changeDirection(...controls[key]);
    }
});


// 20. TOUCH + MOUSE CONTROLS

document.querySelectorAll(".control-btn").forEach(button => {
    button.addEventListener("pointerdown", function(event) {
        event.preventDefault();

        const directions = {
            up: [0, -1],
            down: [0, 1],
            left: [-1, 0],
            right: [1, 0]
        };

        const movement =
            directions[this.dataset.direction];

        if (movement) {
            changeDirection(...movement);
        }
    });
});


// SWIPE CONTROLS (anywhere on screen while playing)

let touchStart = null;

document.addEventListener("touchstart", function(e) {
    if (e.target === canvas || document.body.classList.contains("playing")) {
        const t = e.touches[0];
        touchStart = { x: t.clientX, y: t.clientY };
    } else {
        touchStart = null;
    }
}, { passive: true });

document.addEventListener("touchmove", function(e) {
    if (!touchStart) return;
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) changeDirection(dx > 0 ? 1 : -1, 0);
    else changeDirection(0, dy > 0 ? 1 : -1);
    touchStart = { x: t.clientX, y: t.clientY };
}, { passive: false });

document.addEventListener("touchend", function() { touchStart = null; });


// 21. START GAME

function drawCountdown(n) {
    drawGame();

    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fillRect(0, 0, boardSize, boardSize);

    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Arial";
    ctx.fillText("GET READY", 200, 150);
    ctx.font = "bold 100px Arial";
    ctx.fillText(String(n), 200, 255);
}

function startGame() {
    if (gameRunning || starting || window.mpActive) return;

    clearInterval(gameInterval);
    clearInterval(countTimer);

    document.body.classList.remove("idle");
    unlockOrientation();

    resetGame();

    starting = true;
    gamePaused = false;
    difficultySelect.disabled = true;
    startButton.textContent = "GET READY";
    pauseButton.disabled = true;
    pauseButton.textContent = "PAUSE";

    let n = 3;
    drawCountdown(n);

    countTimer = setInterval(function() {
        n--;

        if (n > 0) {
            drawCountdown(n);
            return;
        }

        clearInterval(countTimer);
        starting = false;
        gameRunning = true;
        gameOver = false;

        startButton.textContent = "GAME RUNNING";
        pauseButton.disabled = false;

        drawGame();
        gameInterval = setInterval(moveSnake, currentSpeed);
    }, 700);
}

function togglePause() {
    if (!gameRunning) return;

    if (!gamePaused) {
        // PAUSE GAME

        clearInterval(gameInterval);
        gamePaused = true;
        pauseButton.textContent = "RESUME";

    } else {
        // RESUME GAME

        gamePaused = false;
        pauseButton.textContent = "PAUSE";

        gameInterval = setInterval(
            moveSnake,
            currentSpeed
        );
    }
}


function retryGame() {
    if (window.mpActive) return;
    clearInterval(gameInterval);
    clearInterval(countTimer);
    starting = false;
    gameRunning = false;
    gamePaused = false;
    startGame();
}


// 22. GAME OVER

function recordSolo() {
    if (score > 0 && window.ScoreStore) {
        ScoreStore.add({
            type: "solo",
            score: score,
            speed: difficultySelect.options[difficultySelect.selectedIndex].text
        });
    }
}

function endGame() {
    recordSolo();
    document.body.classList.add("idle");
    clearInterval(gameInterval);

    gameRunning = false;
    gamePaused = false;

    pauseButton.disabled = true;
    pauseButton.textContent = "PAUSE";

    gameOver = true;

    difficultySelect.disabled = false;
    startButton.textContent = "PLAY AGAIN";

    drawGame();

    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, boardSize, boardSize);

    ctx.fillStyle = "white";
    ctx.textAlign = "center";

    ctx.font = "bold 32px Arial";
    ctx.fillText("GAME OVER", 200, 185);

    ctx.font = "18px Arial";
    ctx.fillText(
        "Final Score: " + score,
        200,
        220
    );
}


// 23. WIN GAME

function winGame() {
    recordSolo();
    document.body.classList.add("idle");
    clearInterval(gameInterval);

    gameRunning = false;
    gamePaused = false;

    pauseButton.disabled = true;
    pauseButton.textContent = "PAUSE";

    gameOver = true;

    difficultySelect.disabled = false;
    startButton.textContent = "PLAY AGAIN";

    drawGame();

    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, boardSize, boardSize);

    ctx.fillStyle = "white";
    ctx.textAlign = "center";

    ctx.font = "bold 32px Arial";
    ctx.fillText("YOU WIN!", 200, 185);

    ctx.font = "18px Arial";
    ctx.fillText(
        "Final Score: " + score,
        200,
        220
    );
}


// 24. DIFFICULTY SELECTION

difficultySelect.addEventListener("change", function() {
    baseSpeed = Number(difficultySelect.value);

    if (!gameRunning) {
        currentSpeed = baseSpeed;
    }
});


// 25. START BUTTON

startButton.addEventListener("click", startGame);
exitButton.addEventListener("click", exitPlay);
pauseButton.addEventListener("click", togglePause);


// ANIMATION TICK (snake wave + blinking food)

setInterval(function() {
    phase++;
    if (gameRunning && !gamePaused) drawGame();
}, 100);


// Collapse the style panel on small screens
if (window.innerWidth < 820) document.getElementById("style-panel").open = false;


// 26. INITIAL GAME SCREEN

resetGame();
updateCustomisationOptions();
