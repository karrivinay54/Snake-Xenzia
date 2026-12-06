# Snake Xenzia

A retro Nokia-inspired Snake game with Classic Xenzia and Enhanced visuals, unlockable skins and maps, solo score history, and online multiplayer rooms for up to six players.

## Play locally

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. For online multiplayer, both players must have an internet connection. One player selects **Host** and shares the four-character room code; the others enter the code and select **Join**.

For the most reliable testing, serve the folder over HTTP rather than opening `index.html` as a local file. For example, with VS Code, install/use the Live Server extension and choose **Open with Live Server**.

## Mobile controls

- Open the game in a modern mobile browser.
- Start a solo game or host/join a room.
- The game requests landscape orientation where the browser supports it. If it does not, rotate the phone manually.
- Swipe in the direction you want the snake to move while the game is active.

## Multiplayer notes

- Rooms support up to six players.
- The host's browser runs the round and sends game state to the other players.
- PeerJS is loaded from jsDelivr and uses its public PeerServer for connection setup, so internet access is required.
- GitHub Pages can host the static game files; it does not run a custom multiplayer server.
- Score history and unlocks are stored locally in each browser. They are not shared between devices.

## Files

- `index.html` — game page
- `style.css` — responsive layout and styling
- `game.js` — solo gameplay and rendering
- `mp.js` — PeerJS multiplayer rooms
- `scores.js` — local score history

## License

No license has been added yet.

## Updates
- Full-screen/landscape mode now applies only to online multiplayer; solo play stays in the normal layout.
- Players can name their snake (saved in the browser, shown on tags and the leaderboard).
- Online play adds STUN and a public TURN relay so players on different networks and countries can connect.
- Installable PWA: open the site on a phone and use "Install app" (Android Chrome) or Share > Add to Home Screen (iPhone Safari).
