# StrangerBond BD

A mobile-friendly anonymous random chat starter with text chat and one-to-one WebRTC video chat.

## Run locally

1. Install Node.js 18 or newer.
2. In this folder run:
   ```bash
   npm install
   npm start
   ```
3. Open `http://localhost:3000`.

Text chat works locally. Camera/microphone access requires HTTPS (or localhost). For video between devices, deploy the app on an HTTPS host.

## Deploy

Deploy this folder to a Node.js host that supports long-running processes and WebSocket connections (for example, Render, Railway, or a VPS). Set the start command to `npm start`. Use the HTTPS URL provided by the host. Do not deploy this as a static-only GitHub Pages site: the Node/Socket.IO server is required for real matching.

## Important limitations before public launch

This is a functional starter, not a production-ready or moderated public service.

- Matching is random among currently connected users on this one server instance. The queue and report counters are in memory and reset when the server restarts.
- For multi-instance hosting, add a shared Socket.IO adapter and durable queue/state.
- WebRTC uses a public STUN server only. Reliable video across restrictive networks needs TURN service credentials and a TURN server.
- Reports are not reviewed by a human or persisted. Add a real moderation workflow, abuse prevention, rate limits, age gating, privacy policy, terms, and emergency/abuse response before opening publicly.
- Do not collect or expose personal data. Use HTTPS and review local laws and platform policies.
- This project intentionally does not store chat messages.
