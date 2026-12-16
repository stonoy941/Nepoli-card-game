# Lowball — Call & Show: online edition

## Run on a computer
1. Extract this ZIP. Install Node.js 18 or newer (a supported LTS release is recommended) from https://nodejs.org/ if needed.
2. Open a terminal in the extracted folder containing server.js.
3. Run `node server.js` (no npm install or third-party packages required).
4. Open http://localhost:3000 in a browser.
5. Create a room, choose seats and score limit, and share the invite link or room code. Friends must open the same server address; localhost on their device will not work.
6. Start once friends have joined. Empty seats become AI opponents.

## Friends on the same Wi-Fi
Find the host computer's LAN IP address (for example 192.168.1.10). Friends open http://HOST-IP:3000 and enter the room code. Allow incoming connections to port 3000 on your private network if needed. Wi-Fi client isolation may prevent this. Do not share localhost links with friends.

## Friends in different locations
Deploy the entire folder to a Node.js-compatible web hosting service with HTTPS and a public URL. Set the start command to `node server.js` (or `npm start`). The server uses the PORT environment variable provided by the host, default 3000. Use one persistent server instance, not a stateless serverless function or multiple replicas. Share the public HTTPS URL with friends, then create a room and share the invite code/link. Hosting fees and limits depend on the provider. No public server is included in this download.

## Features and limitations
- 2–4 seats, all human or mixed human/AI, same rules as original game.
- Each browser receives its own hand only until showdown. Public discards and scores are synchronized by polling approximately every 650 ms.
- The host starts the game and advances rounds. The game validates moves on the server; room codes are randomly generated and separate secret session tokens authorize each player.
- A refresh in the same tab retains the player session. Closing the tab or clearing its session storage may lose the seat. The Leave button exits locally; it does not release a seat. A disconnected player retains their seat; play waits on their turn. No automatic replacement, chat, accounts, or spectator mode.
- Rooms are in memory and disappear when the server restarts or after 24 hours of inactivity. Use trusted friends; this is a casual prototype, not hardened public production hosting. Use HTTPS for internet play. No public deployment or cross-device visual testing has been performed.
