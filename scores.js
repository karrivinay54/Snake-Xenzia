// Persistent score history (localStorage)
(function () {
    const KEY = "snakeHistory", MAX = 30;
    const load = () => {
        try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; }
        catch (e) { return []; }
    };
    const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, MAX))); } catch (e) {} };

    const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : (n % 10 < 4 ? n % 10 : 0)]);

    function row(e) {
        const d = new Date(e.date).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
        const what = e.type === "online"
            ? "Online &middot; " + (e.result === "draw" ? "DRAW" : e.place ? ord(e.place) + " of " + e.players : String(e.result).toUpperCase())
            : "Solo" + (e.speed ? " &middot; " + e.speed : "");
        return "<li><span>" + d + "</span><span>" + what + "</span><b>" + e.score + " pts</b></li>";
    }

    function render() {
        const ul = document.getElementById("history-list");
        const sum = document.getElementById("history-summary");
        if (!ul) return;
        const a = load();
        ul.innerHTML = a.length ? a.slice(0, 12).map(row).join("") : "<li>No games yet.</li>";
        if (sum) {
            const solo = a.filter(e => e.type !== "online").map(e => e.score);
            const on = a.filter(e => e.type === "online");
            sum.textContent = "Solo best: " + (solo.length ? Math.max(...solo) : 0) +
                "  ·  Online wins: " + on.filter(e => e.result === "win").length + "/" + on.length;
        }
    }

    window.ScoreStore = {
        add(entry) { const a = load(); a.unshift(Object.assign({ date: Date.now() }, entry)); save(a); render(); },
        clear() { try { localStorage.removeItem(KEY); } catch (e) {} render(); },
        render
    };

    const btn = document.getElementById("history-clear");
    if (btn) btn.addEventListener("click", () => window.ScoreStore.clear());
    render();
})();
