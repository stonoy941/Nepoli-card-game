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
- Discard then draw on every turn, including the first. Single, pair, triple and same-suit consecutive run (exactly 3 cards); no four-of-a-kind. Bluff calls allowed; a player must CALL during a previous discard turn, complete the draw, and wait until their next turn before SHOW. SHOW requires an active CALL and fewer than 10 hand points. Failed SHOW penalty +30; the opponent with the lowest hand wins, breaking ties by the farthest tied opponent in counterclockwise turn order from the challenger. Triple-zero bonus −30, negative scores allowed, public warning after two zeros.
- Responsive unified felt, realistic SVG cards, ascending hand order, dynamic actions, optional public-information Smart Help, female card-specific audio announcements embedded locally. The generic streak warning uses a synthesized female clip.
- Five draggable nonmodal transparent menus: scores, history, rules, voice and guests. Guests see public information, not hidden cards. Seat exchanges need both parties' consent and take effect in the lobby. The host can return to the lobby after the final round; accepted pending exchanges are then applied. Guests can take open seats, including AI slots, before the next match. Explicitly leaving a live seated game lets AI take over.
- Separate voice chat and game announcement controls. Microphone only starts after Join voice chat is clicked and permission is granted. Voice chat is peer-to-peer WebRTC (mesh); guests may join as well. HTTPS is required on public hosts (localhost works for local development). Some networks need TURN: set `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` on the server to a TURN service you control. These client ICE credentials are delivered to room members; use restricted/rotatable credentials, not an administrative secret. Default STUN alone does not guarantee connectivity. Voice media is not stored by the Node server.

## Important limits
Rooms and scores live in process memory. Restart, redeploy, inactivity expiry (24 hours) or scaling to multiple instances can lose/desynchronize rooms. Automatic reconnection uses a saved browser session token. After approximately 15 seconds without a heartbeat, AI controls an absent seated player. The original seat is reserved; the player can reconnect automatically in the same browser, or recover on another device using the room code, unique player name and private recovery PIN. Default PIN 1234 is publicly known and unsafe against impersonation; change it to a private 4–8 digit PIN at entry or in Guest Room. PINs are stored as salted hashes, recovery attempts are limited, recovery is blocked while the player is connected, and successful PIN recovery rotates the session token. If the original host disconnects, an online member temporarily acts as host; the original host regains permissions on reconnection. Explicit Leave releases the seat after handing control to AI during a live match. Room codes are invitation codes, not full user accounts. Intended for trusted friends, not an audited public service. Voice chat across real external networks and actual hosting have not been verified. Keep a copy of your offline version separately.

## Included files
`index.html` client with embedded artwork and voice; `server.js` room API and signaling; `engine.js` authoritative game rules and AI; `package.json`; `test.js`; `render.yaml`; artwork source and credits. See `CARD-ART.txt` for court card artwork attribution and included license files inside the source ZIP.

Run `node recovery-test.js` for a local API integration test (port 3187). It uses a shorter disconnect grace period for testing.

### Table layout update
- Default rounds: twice the selected player count; host may select any permitted value.
- Show/Hide toggles on the entry/recovery PIN and the change-PIN field.
- Each discard pile is placed on the receiving player’s left as they face the table (counterclockwise order), with cards exactly 85% of the local hand-card width and height. All piles share the same responsive size.

### Ordered rules and floating turn UI update
- Quick Rules are now shown as an ordered step-by-step list for easier reading.
- The Smart Help suggestion popup and the discard action popup now float over the table with about 50% transparency.
- These turn popups no longer resize the felt or shrink the table.
- On wide screens, the suggestion popup appears to the right of the active player area. On taller or square screens, it appears above the discard popup.

### Turn inactivity
A connected human has 60 seconds to make each required game action (discard, draw, SHOW or cancel). Valid actions start a fresh deadline for the next action. Polling, selection and voice traffic do not extend it. The server switches the seat to AI when the deadline expires; the player can reclaim it with Resume play. Other players are not timed while waiting for their turns. The existing 15-second disconnection recovery remains separate. The round transition rules are unchanged. Run `node inactivity-test.js` for accelerated integration tests.

### Animation and automatic rejoin correction
Use the horizontal action bar to discard, CALL, and draw. The draw options show the blind deck and actual available face-up cards. The table copies are display-only. Draw controls activate only after a valid discard. Cards slide from the original table position to their destination; the latest drawn card has a private blue NEW label until the next turn begins. Reduced-motion preferences are respected.
After 60 seconds of inactivity, AI takes over; Resume play restores control in the same open page. Reopening the game with the stored room/session token explicitly reclaims an inactive seat; a real disconnection/reconnection or authenticated PIN recovery also clears the inactivity flag. Normal background polling does not reclaim an inactive seat. The room must still exist.
Run `node rejoin-test.js` to verify the three recovery paths. Replace both index.html and server.js together. A redeploy resets in-memory rooms, so create a new room to test.
