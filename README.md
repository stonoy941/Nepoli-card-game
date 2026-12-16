# Nepoli · Call & Show — online multiplayer

## Quick local test
Install Node.js 22 LTS (or a supported newer LTS). Extract all files into one directory. In that directory run `npm start`, then open `http://localhost:3000`. No external npm dependencies are required. Open a second browser or incognito window to join as another player. Run `npm test` for the engine smoke tests.

## Deploy to the internet (Render or any persistent Node.js host)
1. Create a GitHub repository and upload the extracted files at its root. Keep the artwork source and license files.
2. At https://dashboard.render.com/ create a Web Service, connect the repository, choose Node runtime, and use build command `npm install` and start command `npm start`. The included `render.yaml` is an optional Blueprint. Select a hosting plan that suits you; a service that sleeps or restarts can lose the room. Use a single instance.
3. Health check path: `/health`. The server automatically binds to `0.0.0.0` and the platform's `PORT` (3000 locally).
4. When the service is deployed, share its HTTPS URL. One player creates a room, sets players and rounds, and copies the invite link; friends join with a name. The host starts the match. Empty seats become AI.
5. Do not deploy as a static HTML site or a stateless serverless function: the authoritative Node process must stay running for rooms and voice signaling.

## Features
- 2–4 seats; fixed 1–2 × player-count rounds; rotating dealer and first player. Host or upcoming dealer advances the round. Final match ranking is shown only at the end. Scoreboard lists per-round points in fixed seat order, not totals. A tie shares a rank.
- Discard then draw on every turn, including the first. Single, pair, triple and same-suit consecutive run (3+); no four-of-a-kind. Bluff calls allowed; SHOW only below 10. Failed SHOW penalty +30. Triple-zero bonus −30, negative scores allowed, public warning after two zeros.
- Responsive unified felt, realistic SVG cards, ascending hand order, dynamic actions, optional public-information Smart Help, female card-specific audio announcements embedded locally. The generic streak warning uses a synthesized female clip.
- Five draggable nonmodal transparent menus: scores, history, rules, voice and guests. Guests see public information, not hidden cards. Seat exchanges need both parties' consent and take effect in the lobby. The host can return to the lobby after the final round; accepted pending exchanges are then applied. Guests can take open seats, including AI slots, before the next match. Explicitly leaving a live seated game lets AI take over.
- Separate voice chat and game announcement controls. Microphone only starts after Join voice chat is clicked and permission is granted. Voice chat is peer-to-peer WebRTC (mesh); guests may join as well. HTTPS is required on public hosts (localhost works for local development). Some networks need TURN: set `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` on the server to a TURN service you control. These client ICE credentials are delivered to room members; use restricted/rotatable credentials, not an administrative secret. Default STUN alone does not guarantee connectivity. Voice media is not stored by the Node server.

## Important limits
Rooms and scores live in process memory. Restart, redeploy, inactivity expiry (24 hours) or scaling to multiple instances can lose/desynchronize rooms. Browser refresh in the same tab retains the session token; closing the tab may lose it. If a player disconnects unexpectedly, their seat remains reserved; the host should avoid starting with absent players. Explicit Leave releases the seat after handing control to AI during a live match. Room codes are invitation codes, not full user accounts. Intended for trusted friends, not an audited public service. Voice chat across real external networks and actual hosting have not been verified. Keep a copy of your offline version separately.

## Included files
`index.html` client with embedded artwork and voice; `server.js` room API and signaling; `engine.js` authoritative game rules and AI; `package.json`; `test.js`; `render.yaml`; artwork source and credits. See `CARD-ART.txt` for court card artwork attribution and included license files inside the source ZIP.
