const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true }));

let waiting = [];
const partnerOf = new Map();
const reports = new Map();

function removeFromQueue(id) {
  waiting = waiting.filter(x => x !== id);
}
function unpair(id, notify = true) {
  const partner = partnerOf.get(id);
  partnerOf.delete(id);
  if (partner) {
    partnerOf.delete(partner);
    if (notify && io.sockets.sockets.get(partner)) {
      io.to(partner).emit("partner-left");
    }
  }
}
function match(socket) {
  removeFromQueue(socket.id);
  unpair(socket.id);
  const candidateIndex = waiting.findIndex(id =>
    id !== socket.id && io.sockets.sockets.has(id) && !partnerOf.has(id)
  );
  if (candidateIndex === -1) {
    waiting.push(socket.id);
    socket.emit("waiting");
    return;
  }
  const otherId = waiting.splice(candidateIndex, 1)[0];
  partnerOf.set(socket.id, otherId);
  partnerOf.set(otherId, socket.id);
  const room = [socket.id, otherId].sort().join(":");
  socket.join(room);
  io.sockets.sockets.get(otherId)?.join(room);
  io.to(socket.id).emit("matched", { initiator: true });
  io.to(otherId).emit("matched", { initiator: false });
}

io.on("connection", socket => {
  socket.emit("online-count", io.engine.clientsCount);

  socket.on("find-partner", () => match(socket));

  socket.on("skip", () => {
    removeFromQueue(socket.id);
    unpair(socket.id);
    match(socket);
  });

  socket.on("chat-message", data => {
    const partner = partnerOf.get(socket.id);
    if (!partner || !data || typeof data.text !== "string") return;
    const text = data.text.trim().slice(0, 1000);
    if (!text) return;
    io.to(partner).emit("chat-message", { text, at: Date.now() });
  });

  socket.on("signal", payload => {
    const partner = partnerOf.get(socket.id);
    if (!partner || !payload || typeof payload !== "object") return;
    io.to(partner).emit("signal", payload);
  });

  socket.on("report", reason => {
    const partner = partnerOf.get(socket.id);
    if (!partner) return;
    const key = partner;
    reports.set(key, (reports.get(key) || 0) + 1);
    socket.emit("report-received");
    // Reporting ends this pairing; reports are in-memory starter moderation data only.
    unpair(socket.id);
    socket.emit("partner-left");
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    unpair(socket.id);
    io.emit("online-count", io.engine.clientsCount);
  });
});

server.listen(PORT, () => console.log(`StrangerBond BD running on ${PORT}`));