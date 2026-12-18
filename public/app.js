const socket = io();
const $ = id => document.getElementById(id);
let mode = "text", matched = false, localStream = null, peer = null, queuedSignals = [];
const starters = [
  "What's one small thing that made you smile today?",
  "If you could travel anywhere tomorrow, where would you go?",
  "What's a song you never get tired of?",
  "What's something new you'd love to learn?",
  "Tea or coffee — and why?"
];

function systemMessage(text) {
  const node = document.createElement("div"); node.className = "system-line"; node.textContent = text;
  $("messages").appendChild(node); $("messages").scrollTop = $("messages").scrollHeight;
}
function addBubble(text, mine) {
  const node = document.createElement("div"); node.className = "bubble " + (mine ? "mine" : "theirs");
  const body = document.createElement("span"); body.textContent = text;
  const time = document.createElement("small"); time.textContent = new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
  node.append(body, time); $("messages").appendChild(node); $("messages").scrollTop = $("messages").scrollHeight;
}
function clearMessages() {
  $("messages").innerHTML = "";
}
function setStatus(text, online=false) {
  $("statusText").textContent = text; $("statusDot").classList.toggle("on", online);
}
function enableChat(on) {
  $("messageInput").disabled = !on; $("sendBtn").disabled = !on;
  $("nextBtn").disabled = !matched; $("reportBtn").disabled = !matched;
  $("startBtn").disabled = on;
}
function closePeer() {
  if (peer) { peer.close(); peer = null; }
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  $("localVideo").srcObject = null; $("remoteVideo").srcObject = null;
  $("localVideo").classList.remove("active"); $("remoteVideo").classList.remove("active");
  $("remotePlaceholder").style.display = "flex"; $("localVideo").parentElement.style.display = "none";
}
function resetPartner(message) {
  matched = false; closePeer(); enableChat(false);
  $("partnerName").textContent = "The next stranger"; $("partnerState").textContent = "Not connected yet";
  setStatus(message || "Ready when you are");
  if (mode === "video") $("videoStage").hidden = true;
}
async function setupVideo(initiator) {
  $("videoStage").hidden = false;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({video:true,audio:true});
    $("localVideo").srcObject = localStream; $("localVideo").parentElement.style.display = "block";
    $("localVideo").classList.add("active");
    peer = new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    localStream.getTracks().forEach(track => peer.addTrack(track, localStream));
    peer.ontrack = event => {
      $("remoteVideo").srcObject = event.streams[0]; $("remoteVideo").classList.add("active");
      $("remotePlaceholder").style.display = "none";
    };
    peer.onicecandidate = event => { if (event.candidate) socket.emit("signal", {candidate:event.candidate}); };
    peer.onconnectionstatechange = () => {
      if (peer && ["failed","disconnected"].includes(peer.connectionState)) systemMessage("Video connection interrupted. You can try the next stranger.");
    };
    if (initiator) {
      const offer = await peer.createOffer(); await peer.setLocalDescription(offer);
      socket.emit("signal", {description:peer.localDescription});
    }
    for (const signal of queuedSignals.splice(0)) await handleSignal(signal);
  } catch (err) {
    systemMessage("Camera/microphone unavailable. Check browser permissions and use HTTPS for video chat.");
  }
}
async function handleSignal(data) {
  if (!peer) { queuedSignals.push(data); return; }
  try {
    if (data.description) {
      await peer.setRemoteDescription(data.description);
      if (data.description.type === "offer") {
        const answer = await peer.createAnswer(); await peer.setLocalDescription(answer);
        socket.emit("signal", {description:peer.localDescription});
      }
    } else if (data.candidate) await peer.addIceCandidate(data.candidate);
  } catch (e) { console.warn("WebRTC signal error", e); }
}
function findPartner() {
  clearMessages(); closePeer(); queuedSignals = [];
  $("partnerName").textContent = "Finding someone…"; $("partnerState").textContent = "Searching randomly";
  setStatus("Looking for a stranger…"); enableChat(false);
  socket.emit("find-partner");
}
$("startBtn").addEventListener("click", findPartner);
$("nextBtn").addEventListener("click", () => {
  resetPartner("Finding someone new…"); clearMessages(); systemMessage("Looking for your next stranger…");
  $("partnerName").textContent = "Finding someone…"; socket.emit("skip");
});
$("messageForm").addEventListener("submit", e => {
  e.preventDefault(); const text = $("messageInput").value.trim();
  if (!text || !matched) return;
  socket.emit("chat-message", {text}); addBubble(text, true); $("messageInput").value = "";
});
$("reportBtn").addEventListener("click", () => {
  if (!matched || !confirm("Report this person and end the chat?")) return;
  socket.emit("report", "user-report"); systemMessage("Report submitted. This chat has ended.");
});
socket.on("waiting", () => { setStatus("Waiting for someone to join…"); $("partnerState").textContent = "You're in the queue"; });
socket.on("matched", async ({initiator}) => {
  matched = true; enableChat(true); $("partnerName").textContent = "Stranger"; $("partnerState").textContent = "Connected just now";
  setStatus("You're connected — say hello!", true); clearMessages(); systemMessage("You're now connected with a stranger. Be kind!");
  if (mode === "video") await setupVideo(initiator);
});
socket.on("chat-message", data => { if (matched) addBubble(data.text, false); });
socket.on("partner-left", () => { resetPartner("Stranger disconnected"); systemMessage("Your stranger has left. Start again to meet someone new."); });
socket.on("signal", handleSignal);
socket.on("report-received", () => systemMessage("Thanks. Your report has been recorded for this session."));
socket.on("online-count", count => $("onlineCount").textContent = `${count} online`);
socket.on("connect", () => setStatus("Ready when you are"));
socket.on("disconnect", () => { resetPartner("Connection lost — reconnecting…"); });

document.querySelectorAll(".mode").forEach(btn => btn.addEventListener("click", () => {
  if (matched) { alert("Please end this chat before switching modes."); return; }
  mode = btn.dataset.mode;
  document.querySelectorAll(".mode").forEach(b => b.classList.toggle("active", b === btn));
  $("videoStage").hidden = mode !== "video";
  if (mode === "video") $("messages").style.height = "310px"; 
}));
$("micBtn").addEventListener("click", () => { const track = localStream?.getAudioTracks()[0]; if(track){track.enabled=!track.enabled;$("micBtn").style.opacity=track.enabled?"1":".45";} });
$("camBtn").addEventListener("click", () => { const track = localStream?.getVideoTracks()[0]; if(track){track.enabled=!track.enabled;$("camBtn").style.opacity=track.enabled?"1":".45";} });
$("newStarter").addEventListener("click", () => { const current=$("starterText").textContent; let next; do { next=starters[Math.floor(Math.random()*starters.length)]; } while(next===current); $("starterText").textContent=next; });
const modal = $("modal");
$("rulesBtn").onclick = $("privacyBtn").onclick = e => { e.preventDefault(); modal.hidden=false; };
$("closeModal").onclick = $("gotIt").onclick = () => modal.hidden=true;
