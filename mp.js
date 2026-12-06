// ==========================================
// ONLINE MULTIPLAYER (up to 6 players) - peer-to-peer via PeerJS room code
// Host runs the game and streams state; guests send their turns.
// ==========================================
(function () {
    const $ = id => document.getElementById(id);
    const hostBtn = $("mp-host"), joinBtn = $("mp-join"), codeInput = $("mp-code");
    const statusEl = $("mp-status"), leaveBtn = $("mp-leave"), startBtn = $("mp-rematch");
    const sizeSel = $("mp-size"), boardEl = $("mp-board");

    const MAXP = 6;
    const SKINS = ["green", "fire", "blue", "purple", "golden", "rainbow"];
    const NAMES = ["GREEN", "FIRE", "BLUE", "PURPLE", "GOLD", "RAINBOW"];
    const COLORS = SKINS.map(k => k === "rainbow" ? "#F43F5E" : snakeThemes[k].body);
    const SPAWNS = [[.2, .2, 1, 0], [.8, .8, -1, 0], [.8, .2, 0, 1], [.2, .8, 0, -1], [.5, .1, 1, 0], [.65, .9, -1, 0]];
    const PREFIX = "snkxz-", ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const nameInput = $("mp-name");
    try { nameInput.value = localStorage.getItem("snkxz-name") || ""; } catch (e) {}
    const clean = s => String(s || "").replace(/[<>&"'`]/g, "").trim().slice(0, 12);
    const myName = () => {
        const n = clean(nameInput.value);
        try { localStorage.setItem("snkxz-name", n); } catch (e) {}
        return n;
    };
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const nm = i => (state && state.nm && state.nm[i]) || NAMES[i];
    const slotNames = [];
    // STUN + free public TURN relay so players on different networks / countries can connect
    const PEER_OPTS = { config: { iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:global.stun.twilio.com:3478" },
        { urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turns:openrelay.metered.ca:443?transport=tcp"],
          username: "openrelayproject", credential: "openrelayproject" }
    ] } };
    const DEFAULT_MSG = statusEl.textContent;

    window.mpActive = false;
    let peer = null, conn = null, role = null, me = 0, roomCode = "";
    let state = null, g = null, slots = [], lastRecorded = 0;
    let stepTimer = null, cdTimer = null;

    const setStatus = t => { statusEl.textContent = t; };
    const hasPeer = () => {
        if (typeof Peer !== "undefined") return true;
        setStatus("Online play needs an internet connection (PeerJS didn't load).");
        return false;
    };

    function ui(active) {
        window.mpActive = active;
        document.body.classList.toggle("mp", active);
        hostBtn.disabled = joinBtn.disabled = codeInput.disabled = active;
        leaveBtn.hidden = !active;
        startBtn.hidden = true;
        sizeSel.disabled = active && role !== "host";
        startButton.disabled = active;
        pauseButton.disabled = true;
        if (!active) boardEl.innerHTML = "";
    }

    function teardown() {
        clearInterval(stepTimer); clearInterval(cdTimer);
        try { conn && conn.close(); } catch (e) {}
        slots.forEach(c => { try { c && c.close(); } catch (e) {} });
        try { peer && peer.destroy(); } catch (e) {}
        peer = conn = null; slots = [];
    }

    function leave(msg) {
        teardown();
        role = null;
        ui(false);
        exitPlay();
        state = null; g = null;
        boardCells = 20;
        resetGame();
        setStatus(msg || DEFAULT_MSG);
    }

    // ---------- host: game logic ----------

    const openGuests = () => slots.filter(c => c && c.open).length;

    function mk(j, C, slot) {
        const [fx, fy, dx, dy] = SPAWNS[j];
        const x = Math.round(fx * C), y = Math.round(fy * C);
        return {
            s: [0, 1, 2].map(k => ({ x: x - dx * k, y: y - dy * k })),
            d: { x: dx, y: dy }, q: [], score: 0, alive: true, slot, name: slot ? (slotNames[slot] || "") : myName(),
            ghost: [], ghostTtl: 0, deadTick: 0
        };
    }

    function refill() {
        const target = g.p.length + 1;
        if (g.foods.length >= target) return;
        const occ = new Set();
        g.p.forEach(p => p.s.forEach(c => occ.add(c.x + "," + c.y)));
        g.foods.forEach(f => occ.add(f.x + "," + f.y));
        const empty = [];
        for (let x = 0; x < g.cells; x++)
            for (let y = 0; y < g.cells; y++)
                if (!occ.has(x + "," + y)) empty.push({ x, y });
        while (g.foods.length < target && empty.length)
            g.foods.push(empty.splice(Math.floor(Math.random() * empty.length), 1)[0]);
    }

    function turn(i, dx, dy) {
        if (!g || g.over || i < 0 || !g.p[i]) return;
        const p = g.p[i];
        if (!p.alive || p.q.length >= 2) return;
        const last = p.q.length ? p.q[p.q.length - 1] : p.d;
        if ((dx === -last.x && dy === -last.y) || (dx === last.x && dy === last.y)) return;
        p.q.push({ x: dx, y: dy });
    }

    function kill(p) {
        p.alive = false;
        p.ghost = p.s; p.ghostTtl = 18;   // blinking ghost others can pass through
        p.s = [];
        p.deadTick = g.tick;
    }

    const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)]);

    function step() {
        const C = g.cells;
        g.tick++;
        g.p.forEach(p => {
            if (p.ghostTtl > 0 && --p.ghostTtl <= 0) p.ghost = [];
            if (p.alive && p.q.length) p.d = p.q.shift();
        });
        const nh = g.p.map(p => p.alive ? { x: p.s[0].x + p.d.x, y: p.s[0].y + p.d.y } : null);
        const ate = nh.map(h => h ? g.foods.findIndex(f => f.x === h.x && f.y === h.y) : -1);

        const cnt = {};
        nh.forEach(h => { if (h) { const k = h.x + "," + h.y; cnt[k] = (cnt[k] || 0) + 1; } });

        const dead = nh.map(h => {
            if (!h) return false;
            if (h.x < 0 || h.y < 0 || h.x >= C || h.y >= C) return true;
            if (cnt[h.x + "," + h.y] > 1) return true;                       // head-on
            return g.p.some((o, j) => o.alive &&
                (ate[j] >= 0 ? o.s : o.s.slice(0, -1)).some(c => c.x === h.x && c.y === h.y));
        });

        const eaten = new Set();
        g.p.forEach((p, i) => {
            if (!nh[i]) return;
            if (dead[i]) { kill(p); return; }
            p.s.unshift(nh[i]);
            if (ate[i] >= 0) { p.score += 10; eaten.add(ate[i]); } else p.s.pop();
        });
        if (eaten.size) { g.foods = g.foods.filter((f, i) => !eaten.has(i)); refill(); }

        const alive = g.p.filter(p => p.alive);
        if (alive.length <= 1) {
            g.over = true; g.phase = "over";
            clearInterval(stepTimer);
            // places: survivor first, then later eliminations, then higher score
            const idx = g.p.map((p, i) => i).sort((a, b) => {
                const A = g.p[a], B = g.p[b];
                if (A.alive !== B.alive) return A.alive ? -1 : 1;
                if (A.deadTick !== B.deadTick) return B.deadTick - A.deadTick;
                return B.score - A.score;
            });
            g.places = [];
            idx.forEach((pi, r) => { g.places[pi] = r + 1; });
            const A = g.p[idx[0]], B = g.p[idx[1]];
            const tie = !A.alive && !B.alive && A.deadTick === B.deadTick && A.score === B.score;
            g.res = tie ? -1 : idx[0];
            if (tie) g.p.forEach((p, i) => { if (p.deadTick === A.deadTick && p.score === A.score) g.places[i] = 1; });
        }
        publish();
    }

    function startRound() {
        clearInterval(stepTimer); clearInterval(cdTimer);
        const order = [0];
        for (let s = 1; s < MAXP; s++) if (slots[s] && slots[s].open) order.push(s);
        if (order.length < 2) { setStatus("Need at least 2 players."); return; }

        g.cells = sizeSel.value === "auto" ? (order.length <= 2 ? 20 : 40) : Number(sizeSel.value);
        g.round++; g.over = false; g.res = null; g.cd = 3; g.phase = "play"; g.tick = 0; g.places = null;
        g.p = order.map((slot, j) => mk(j, g.cells, slot));
        g.p.forEach((p, j) => { if (p.slot) slots[p.slot].send({ t: "id", i: j }); });
        me = 0; g.foods = [];
        refill();
        publish();
        cdTimer = setInterval(() => {
            g.cd--;
            publish();
            if (g.cd <= 0) {
                clearInterval(cdTimer);
                stepTimer = setInterval(step, Number(difficultySelect.value));
            }
        }, 800);
    }

    function publish() {
        state = {
            r: g.round, c: g.cells, f: g.foods,
            nm: g.p.map(p => p.name), s: g.p.map(p => p.s), d: g.p.map(p => p.d),
            gh: g.p.map(p => p.ghostTtl > 0 ? p.ghost : []), pl: g.places,
            sc: g.p.map(p => p.score), al: g.p.map(p => p.alive),
            cd: g.cd, over: g.over, res: g.res
        };
        slots.forEach(c => { if (c && c.open) c.send({ t: "s", s: state }); });
        onState();
    }

    function lobby() {
        const n = 1 + openGuests();
        slots.forEach(c => { if (c && c.open) c.send({ t: "lobby", n }); });
        if (g.phase === "play") return;
        setStatus("Room " + roomCode + "  -  " + n + "/" + MAXP + " players. " +
            (n < 2 ? "Share the code and wait for friends..." : "Press the button when everyone is in."));
        if (g.phase === "lobby") { startBtn.textContent = "Start game"; startBtn.hidden = n < 2; }
        else { startBtn.textContent = "Rematch"; startBtn.hidden = n < 2; }
    }

    function guestLeft(slot) {
        slots[slot] = null;
        if (g.phase === "play") {
            const p = g.p.find(q => q.slot === slot);
            if (p && p.alive) kill(p);
            publish();
        } else lobby();
    }

    // ---------- shared ----------

    function renderBoard() {
        const items = state.sc.map((s, i) => ({ i, s }));
        if (state.pl) items.sort((a, b) => state.pl[a.i] - state.pl[b.i]);
        else items.sort((a, b) => b.s - a.s);
        boardEl.innerHTML = items.map(o =>
            '<li class="' + (state.al[o.i] ? "" : "out") + '"><span class="dot" style="background:' + COLORS[o.i] + '"></span>' +
            (state.pl ? ord(state.pl[o.i]) + " " : "") + esc(nm(o.i)) + (o.i === me ? " (you)" : "") +
            "<b>" + o.s + "</b>" + (state.al[o.i] || state.pl ? "" : " &#9760;") + "</li>").join("");
    }

    function onState() {
        setPlaying(true);
        scoreElement.textContent = state.sc[me] || 0;
        renderBoard();
        setStatus(state.over ? "Round over." : "Room " + roomCode + "  -  you are " + nm(me) + " (" + NAMES[me] + ")");
        if (role === "host") {
            if (state.over) { startBtn.textContent = "Rematch"; startBtn.hidden = false; }
            else startBtn.hidden = true;
        }
        if (state.over && !state.left && lastRecorded !== state.r && window.ScoreStore) {
            lastRecorded = state.r;
            ScoreStore.add({
                type: "online", players: state.sc.length, score: state.sc[me] || 0,
                place: state.pl ? state.pl[me] : 0,
                result: state.res === -1 && state.pl && state.pl[me] === 1 ? "draw" : state.pl && state.pl[me] === 1 ? "win" : "loss"
            });
        }
        draw();
    }

    function hostGone() {
        if (!window.mpActive) return;
        if (!state) { leave("Disconnected from the room."); return; }
        clearInterval(stepTimer); clearInterval(cdTimer);
        conn = null;
        state.over = true; state.left = true;
        setStatus("The host left the game.");
        draw();
    }

    function mpInput(dx, dy) {
        if (role === "host") turn(0, dx, dy);
        else if (conn && conn.open) conn.send({ t: "d", x: dx, y: dy });
    }

    const baseChange = changeDirection;
    changeDirection = function (dx, dy) {
        if (window.mpActive) return mpInput(dx, dy);
        baseChange(dx, dy);
    };

    // ---------- drawing ----------

    function overlay(color, big, small, tiny) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, boardSize, boardSize);
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        if (small === undefined) {
            ctx.font = "bold 24px Arial";
            ctx.fillText("GET READY", 200, 140);
            ctx.font = "bold 100px Arial";
            ctx.fillText(big, 200, 245);
            if (tiny) { ctx.font = "bold 16px Arial"; ctx.fillText(tiny, 200, 285); }
        } else {
            ctx.font = "bold 32px Arial";
            ctx.fillText(big, 200, 185);
            ctx.font = "18px Arial";
            ctx.fillText(small, 200, 220);
        }
    }

    const nearest = (h, foods) => foods.reduce((best, f) =>
        !best || Math.abs(f.x - h.x) + Math.abs(f.y - h.y) < Math.abs(best.x - h.x) + Math.abs(best.y - h.y) ? f : best, null);

    function draw() {
        if (!window.mpActive) return;
        const S = snake, D = direction, K = selectedSnake, A = apple, BC = boardCells;

        if (!state) {
            boardCells = 20;
            drawBackground();
        } else {
            const C = state.c, k = boardSize / (C * gridSize);
            boardCells = C;
            drawBackground();

            ctx.save();
            ctx.scale(k, k);
            state.f.forEach(f => { apple = f; drawApple(); });
            (state.gh || []).forEach((s, i) => {
                if (!s || !s.length) return;
                snake = s; direction = state.d[i]; selectedSnake = SKINS[i]; apple = null;
                ctx.save();
                ctx.globalAlpha = phase % 4 < 2 ? 0.55 : 0.12;
                drawSnake();
                ctx.restore();
            });
            state.s.forEach((s, i) => {
                if (!state.al[i] || !s.length) return;
                snake = s; direction = state.d[i]; selectedSnake = SKINS[i];
                apple = nearest(s[0], state.f);
                drawSnake();
            });
            ctx.restore();

            // player tags
            ctx.textAlign = "center";
            ctx.font = "bold 11px Arial";
            ctx.lineWidth = 3;
            state.s.forEach((s, i) => {
                if (!state.al[i] || !s.length) return;
                const hx = (s[0].x * gridSize + 10) * k;
                const gy = s[0].y * gridSize * k;
                const hy = gy < 16 ? gy + 26 : gy - 3;
                const label = i === me ? "YOU" : (state.nm && state.nm[i]) || String(i + 1);
                ctx.strokeStyle = "rgba(255,255,255,0.9)";
                ctx.strokeText(label, hx, hy);
                ctx.fillStyle = "#111";
                ctx.fillText(label, hx, hy);
            });

            if (state.over) {
                const r = state.res;
                const pl = state.pl ? state.pl[me] : 0;
                const title = state.left ? "HOST LEFT" : r === -1 && pl === 1 ? "DRAW" : pl === 1 ? "YOU WIN!" : pl ? ord(pl) + " PLACE" : "GAME OVER";
                const sub = (r >= 0 ? "Winner: " + nm(r) + "  -  " : "") + "your score " + (state.sc[me] || 0);
                overlay("rgba(0,0,0,0.65)", title, sub);
            } else if (state.cd > 0) {
                overlay("rgba(0,0,0,0.4)", String(state.cd), undefined, "You are " + nm(me) + " (" + NAMES[me] + ")");
            } else if (!state.al[me]) {
                ctx.fillStyle = "rgba(0,0,0,0.6)";
                ctx.fillRect(100, 8, 200, 24);
                ctx.fillStyle = "#fff";
                ctx.font = "bold 13px Arial";
                ctx.fillText("YOU'RE OUT - spectating", 200, 25);
            }
        }

        snake = S; direction = D; selectedSnake = K; apple = A; boardCells = BC;
    }

    setInterval(draw, 100);

    // ---------- networking ----------

    function fail(e) {
        const t = e && e.type;
        leave(t === "peer-unavailable" ? "Room not found - check the code and try again."
                                       : "Connection problem" + (t ? " (" + t + ")" : "") + ". Please try again.");
    }

    function reject(c) {
        const bye = () => { c.send({ t: "busy" }); setTimeout(() => c.close(), 300); };
        if (c.open) bye(); else c.on("open", bye);
    }

    function host(attempt) {
        if (!hasPeer()) return;
        teardown();
        role = "host"; me = 0; state = null;
        ui(true);
        g = { phase: "lobby", p: [], foods: [], cd: 0, over: false, res: null, round: 0, cells: 20 };
        roomCode = Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
        setStatus("Creating room...");
        peer = new Peer(PREFIX + roomCode, PEER_OPTS);
        peer.on("open", () => { lockLandscape(); lobby(); drawBackground(); });
        peer.on("error", e => {
            if (e.type === "unavailable-id" && (attempt || 0) < 4) host((attempt || 0) + 1);
            else fail(e);
        });
        peer.on("connection", c => {
            if (g.phase === "play") return reject(c);
            let slot = 0;
            for (let s = 1; s < MAXP; s++) if (!slots[s]) { slot = s; break; }
            if (!slot) return reject(c);
            slots[slot] = c; slotNames[slot] = "";
            c.on("data", m => {
                if (m.t === "n") { slotNames[slot] = clean(m.n); lobby(); }
                else if (m.t === "d") turn(g.p.findIndex(p => p.slot === slot), m.x, m.y);
            });
            c.on("close", () => { if (slots[slot] === c) guestLeft(slot); });
            if (c.open) lobby(); else c.on("open", lobby);
        });
    }

    function join() {
        if (!hasPeer()) return;
        const code = codeInput.value.trim().toUpperCase();
        if (code.length !== 4) { setStatus("Enter the 4-letter room code first."); return; }
        teardown();
        role = "guest"; me = 1; state = null; roomCode = code;
        ui(true);
        setStatus("Connecting...");
        const timeout = setTimeout(() => {
            if (!conn || !conn.open) leave("Couldn't reach that room. Check the code and try again.");
        }, 20000);
        peer = new Peer(undefined, PEER_OPTS);
        peer.on("open", () => {
            conn = peer.connect(PREFIX + code, { reliable: true });
            conn.on("open", () => { lockLandscape(); clearTimeout(timeout); conn.send({ t: "n", n: myName() }); setStatus("Connected! Waiting for the host to start..."); });
            conn.on("data", m => {
                if (m.t === "id") me = m.i;
                else if (m.t === "s") { state = m.s; onState(); }
                else if (m.t === "lobby" && (!state || state.over)) {
                    setStatus("Room " + roomCode + "  -  " + m.n + "/" + MAXP + " players. Waiting for the host to start...");
                } else if (m.t === "busy") leave("That room is full or already in a round.");
            });
            conn.on("close", hostGone);
        });
        peer.on("error", e => { clearTimeout(timeout); fail(e); });
    }

    hostBtn.addEventListener("click", () => { enterFullscreen(); host(0); });
    joinBtn.addEventListener("click", () => { enterFullscreen(); join(); });
    $("exit-play").addEventListener("click", () => { if (window.mpActive) leave(); });
    leaveBtn.addEventListener("click", () => leave());
    startBtn.addEventListener("click", () => { if (role === "host" && g) startRound(); });
    codeInput.addEventListener("keydown", e => { if (e.key === "Enter") { enterFullscreen(); join(); } });
    document.addEventListener("keydown", e => {
        if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
        if (window.mpActive && role === "host" && g && g.over && e.key.toLowerCase() === "r") startRound();
    });
})();
