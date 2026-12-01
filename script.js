
const DEMO_LRC = `
[00:00.00]♪ Intro ♪
[00:08.00]Press play and let the music start
[00:16.00]Every beat is a brand new page
[00:24.00]Close your eyes and feel the sound
[00:32.00]Let the rhythm set the stage
[00:40.00]Hands up high, we're moving now
[00:48.00]Nothing in the world can slow us down
[00:56.00]♪ Instrumental ♪`;

const songs = [
  { id: 1, title: "Midnight Telemetry", artist: "T. Schürger", mood: "focus", durationHint: "4:12", lyrics: DEMO_LRC, src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { id: 2, title: "Velocity Pulse", artist: "T. Schürger", mood: "workout", durationHint: "3:48", lyrics: DEMO_LRC, src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { id: 3, title: "Indigo Drift", artist: "T. Schürger", mood: "chill", durationHint: "5:04", lyrics: "", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
  { id: 4, title: "Deep Work Horizon", artist: "T. Schürger", mood: "focus", durationHint: "4:35", lyrics: "", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3" },
  { id: 5, title: "Cadence Runner", artist: "T. Schürger", mood: "workout", durationHint: "3:56", lyrics: "", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3" }
];

const MOODS = ["all", "liked", "focus", "workout", "chill"];
const SPEEDS = [0.75, 1, 1.25, 1.5];

const $ = id => document.getElementById(id);
const audio = new Audio();
const el = {
  title: $("title"), artist: $("artist"), vinyl: $("vinyl"), eqBars: $("eqBars"),
  playerStateLabel: $("playerStateLabel"), playerMoodBadge: $("playerMoodBadge"),
  likeCurrentBtn: $("likeCurrentBtn"),
  play: $("play"), playIcon: $("playIcon"), prev: $("prev"), next: $("next"),
  shuffleBtn: $("shuffleBtn"), loop: $("loop"), loopIcon: $("loopIcon"),
  progress: $("progress"), volume: $("volume"), muteBtn: $("muteBtn"), volumeIcon: $("volumeIcon"),
  speedBtn: $("speedBtn"),
  current: $("current"), duration: $("duration"),
  autoplay: $("autoplay"), mic: $("mic"),
  sleep: $("sleep"), sleepLabel: $("sleepLabel"),
  suggest: $("suggest"), chips: $("chips"), searchInput: $("searchInput"),
  homeList: $("homeList"), queueList: $("queueList"), queueCount: $("queueCount"),
  plBody: $("plBody"), lyrics: $("lyrics"), lyrTitle: $("lyrTitle"), editLyrics: $("editLyrics"),
  localFileInput: $("localFileInput"), addLocalBtn: $("addLocalBtn"), shortcutsBtn: $("shortcutsBtn"),
  toast: $("toast")
};

const views = { home: $("viewHome"), queue: $("viewQueue"), playlists: $("viewPlaylists"), lyrics: $("viewLyrics") };
const tabs = document.querySelectorAll(".tab-btn");
const dlg = $("dlg");

const byId = id => songs.find(s => s.id === id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const format = s => isFinite(s) && s >= 0 ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "0:00";
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

function fillBar(input) {
  const pct = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.style.setProperty("--fill", pct + "%");
}

function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add("show");
  clearTimeout(toast.id);
  toast.id = setTimeout(() => el.toast.classList.remove("show"), 2400);
}

let playlists = load("wavely-playlists", [{ id: 1, name: "Internship Focus", songIds: [1, 4] }]);
let likedIds = load("wavely-liked", [1]);
let userLyrics = load("wavely-lyrics", {});
let loop = load("wavely-loop", "off");
let shuffle = false;
let speedIdx = 1;
let mood = "all";
let searchQuery = "";
let openPl = null;
let current = songs[0].id;
let queue = songs.map(s => s.id);
let autoplay = true;
let lines = [], synced = false, activeLine = -1;
const durations = {};

function updateLikeButton() {
  const liked = likedIds.includes(current);
  el.likeCurrentBtn.setAttribute("aria-pressed", liked);
  el.likeCurrentBtn.classList.toggle("liked", liked);
  const icon = el.likeCurrentBtn.querySelector(".material-symbols-outlined");
  icon.style.fontVariationSettings = liked ? "'FILL' 1" : "'FILL' 0";
}

function toggleLike(id) {
  if (likedIds.includes(id)) {
    likedIds = likedIds.filter(x => x !== id);
    toast("Removed from Liked");
  } else {
    likedIds.push(id);
    toast("Saved to Liked");
  }
  save("wavely-liked", likedIds);
  updateLikeButton();
  render();
}

function loadSong(id) {
  current = id;
  const s = byId(id);
  if (!s) return;
  audio.src = s.src;
  audio.playbackRate = SPEEDS[speedIdx];
  el.title.textContent = s.title;
  el.artist.textContent = s.artist;
  el.lyrTitle.textContent = s.title;
  el.playerMoodBadge.textContent = s.mood[0].toUpperCase() + s.mood.slice(1);
  el.progress.value = 0;
  fillBar(el.progress);
  el.current.textContent = "0:00";
  el.duration.textContent = durations[id] || s.durationHint || "0:00";
  updateLikeButton();
  loadLyrics();
  render();
}

const play = () => audio.play().catch(() => {});
const pause = () => audio.pause();
function playFrom(id, ids) { queue = [...ids]; loadSong(id); play(); }

function step(dir) {
  if (!queue.length) return;
  if (shuffle && dir > 0 && queue.length > 1) {
    const others = queue.filter(id => id !== current);
    loadSong(others[Math.floor(Math.random() * others.length)]);
    play();
    return;
  }
  const p = queue.indexOf(current);
  const n = p === -1 ? 0 : (p + dir + queue.length) % queue.length;
  loadSong(queue[n]);
  play();
}
const next = () => step(1);
function prev() {
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  step(-1);
}

function applyLoop() {
  audio.loop = loop === "one";
  el.loopIcon.textContent = loop === "one" ? "repeat_one" : "repeat";
  const active = loop !== "off";
  el.loop.setAttribute("aria-pressed", active);
  el.loop.classList.toggle("active", active);
  save("wavely-loop", loop);
}

function cycleLoop() {
  loop = { off: "one", one: "all", all: "off" }[loop];
  applyLoop();
  toast({ off: "Loop off", one: "Repeating current track", all: "Repeating queue" }[loop]);
}

function showView(v) {
  Object.entries(views).forEach(([name, node]) => { node.hidden = name !== v; });
  tabs.forEach(t => t.classList.toggle("active", t.dataset.view === v));
}
tabs.forEach(t => { t.onclick = () => showView(t.dataset.view); });

function songRow(id, ids, pl, isQueue) {
  const s = byId(id);
  if (!s) return document.createElement("li");
  const active = id === current;
  const liked = likedIds.includes(id);
  const li = document.createElement("li");
  li.className = "track-row" + (active ? " active" : "");

  li.innerHTML = `
    <div class="track-left">
      <button type="button" class="play-circle" aria-label="Play ${esc(s.title)}">
        <span class="material-symbols-outlined" aria-hidden="true">${active ? "equalizer" : "play_arrow"}</span>
      </button>
      <div class="track-meta">
        <button type="button" class="track-title">${esc(s.title)}</button>
        <span class="track-artist">${esc(s.artist)}</span>
      </div>
    </div>
    <div class="track-actions">
      <span class="tag">${esc(s.mood)}</span>
      <span class="dur">${durations[id] || s.durationHint || "--:--"}</span>
      <button type="button" class="icon-circle-sm ${liked ? "liked" : ""}" aria-label="Favorite ${esc(s.title)}">
        <span class="material-symbols-outlined" style="font-variation-settings: 'FILL' ${liked ? 1 : 0};" aria-hidden="true">favorite</span>
      </button>
      ${isQueue ? "" : `<button type="button" class="icon-circle-sm queue-btn" title="Add to queue" aria-label="Add to queue"><span class="material-symbols-outlined" aria-hidden="true">playlist_add</span></button>`}
      <button type="button" class="icon-circle-sm action-btn" title="${pl || isQueue ? "Remove" : "Add to playlist"}" aria-label="${pl || isQueue ? "Remove" : "Add to playlist"}">
        <span class="material-symbols-outlined" aria-hidden="true">${pl || isQueue ? "close" : "add"}</span>
      </button>
    </div>
  `;

  li.querySelector(".play-circle").onclick = () => playFrom(id, ids);
  li.querySelector(".track-title").onclick = () => playFrom(id, ids);
  li.querySelector(".icon-circle-sm").onclick = () => toggleLike(id);
  const qBtn = li.querySelector(".queue-btn");
  if (qBtn) {
    qBtn.onclick = () => {
      if (!queue.includes(id)) queue.push(id);
      renderQueue();
      toast(`Added "${s.title}" to queue`);
    };
  }
  li.querySelector(".action-btn").onclick = () => {
    if (pl) removeFromPlaylist(pl, id);
    else if (isQueue) {
      queue = queue.filter(x => x !== id);
      renderQueue();
      toast("Removed from queue");
    } else openAddDialog(id);
  };
  return li;
}

function homeIds() {
  const q = searchQuery.trim().toLowerCase();
  return songs.filter(s => {
    const moodMatch = mood === "all" || (mood === "liked" ? likedIds.includes(s.id) : s.mood === mood);
    const textMatch = !q || s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q);
    return moodMatch && textMatch;
  }).map(s => s.id);
}

function renderHome() {
  el.chips.innerHTML = "";
  MOODS.forEach(m => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (m === mood ? " active" : "");
    b.textContent = m[0].toUpperCase() + m.slice(1);
    b.onclick = () => { mood = m; renderHome(); };
    el.chips.appendChild(b);
  });

  el.homeList.innerHTML = "";
  const ids = homeIds();
  if (!ids.length) {
    el.homeList.innerHTML = `<li class="empty-state">No tracks match your filter.</li>`;
    return;
  }
  ids.forEach(id => el.homeList.appendChild(songRow(id, ids, null, false)));
}

function renderQueue() {
  el.queueCount.textContent = `${queue.length} tracks`;
  el.queueList.innerHTML = "";
  if (!queue.length) {
    el.queueList.innerHTML = `<li class="empty-state">Queue is empty. Add tracks from Discover.</li>`;
    return;
  }
  queue.forEach(id => el.queueList.appendChild(songRow(id, queue, null, true)));
}

function showSuggestion() {
  const h = new Date().getHours();
  let greeting = "Good evening", pick = "chill";
  if (h >= 5 && h < 12) { greeting = "Good morning"; pick = "focus"; }
  else if (h >= 12 && h < 18) { greeting = "Good afternoon"; pick = "workout"; }
  el.suggest.innerHTML = `
    <span>${greeting}. Try a <strong>${pick}</strong> session.</span>
    <button type="button" class="btn-primary-sm">Play ${pick}</button>
  `;
  el.suggest.querySelector("button").onclick = () => {
    mood = pick;
    const ids = homeIds();
    if (ids.length) playFrom(ids[0], ids);
    renderHome();
  };
}

function createPlaylist(name) {
  name = name.trim();
  if (!name) { toast("Type a playlist name first"); return null; }
  const pl = { id: Date.now(), name, songIds: [] };
  playlists.push(pl);
  save("wavely-playlists", playlists);
  return pl;
}

function addToPlaylist(pl, songId) {
  if (pl.songIds.includes(songId)) { toast("Already in " + pl.name); return; }
  pl.songIds.push(songId);
  save("wavely-playlists", playlists);
  toast("Added to " + pl.name);
  render();
}

function removeFromPlaylist(pl, songId) {
  pl.songIds = pl.songIds.filter(x => x !== songId);
  save("wavely-playlists", playlists);
  render();
}

function deletePlaylist(pl) {
  playlists = playlists.filter(p => p.id !== pl.id);
  save("wavely-playlists", playlists);
  openPl = null;
  render();
  toast(`Deleted "${pl.name}"`);
}

function renderPlaylists() {
  const body = el.plBody;
  const pl = playlists.find(p => p.id === openPl);
  if (pl) {
    body.innerHTML = `
      <div class="section-head border-bottom">
        <button type="button" id="plBack" class="pill">← Back</button>
        <h2>${esc(pl.name)}</h2>
        <div class="utility-group">
          <button type="button" id="plPlay" class="btn-primary-sm">Play all</button>
          <button type="button" id="plDel" class="icon-circle-sm" aria-label="Delete playlist"><span class="material-symbols-outlined">delete</span></button>
        </div>
      </div>
      <ul id="plSongs" class="track-list"></ul>
    `;
    $("plBack").onclick = () => { openPl = null; renderPlaylists(); };
    $("plPlay").onclick = () => pl.songIds.length ? playFrom(pl.songIds[0], pl.songIds) : toast("This playlist is empty");
    $("plDel").onclick = () => deletePlaylist(pl);
    const ul = $("plSongs");
    if (!pl.songIds.length) ul.innerHTML = `<li class="empty-state">Empty playlist. Add songs from Discover using +.</li>`;
    else pl.songIds.forEach(id => ul.appendChild(songRow(id, pl.songIds, pl, false)));
    return;
  }

  body.innerHTML = `
    <div class="pl-form">
      <input id="plName" placeholder="New playlist name..." maxlength="30" aria-label="New playlist name">
      <button type="button" id="plCreate" class="btn-primary-sm">Create</button>
    </div>
    <div id="plList" class="pl-body"></div>
  `;
  const create = () => {
    const made = createPlaylist($("plName").value);
    if (made) { openPl = made.id; toast("Playlist created"); renderPlaylists(); }
  };
  $("plCreate").onclick = create;
  $("plName").onkeydown = e => { if (e.key === "Enter") create(); };

  const list = $("plList");
  playlists.forEach(p => {
    const card = document.createElement("div");
    card.className = "pl-card";
    card.innerHTML = `
      <button type="button" class="open-pl track-meta">
        <span class="track-title">${esc(p.name)}</span>
        <span class="track-artist">${p.songIds.length} songs</span>
      </button>
      <button type="button" class="play-pl ctrl-primary" style="width:36px;height:36px" aria-label="Play ${esc(p.name)}">
        <span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">play_arrow</span>
      </button>
    `;
    card.querySelector(".open-pl").onclick = () => { openPl = p.id; renderPlaylists(); };
    card.querySelector(".play-pl").onclick = () => p.songIds.length ? playFrom(p.songIds[0], p.songIds) : toast("This playlist is empty");
    list.appendChild(card);
  });
}

function openAddDialog(id) {
  const s = byId(id);
  dlg.innerHTML = `
    <div class="dlg-box">
      <h3>Add “${esc(s.title)}” to playlist</h3>
      <div class="dlg-list pl-body"></div>
      <div class="pl-form">
        <input id="newPl" placeholder="New playlist name" maxlength="30">
        <button type="button" id="newPlBtn" class="btn-primary-sm">Create + add</button>
      </div>
      <button type="button" id="dlgClose" class="pill" style="align-self:flex-end">Close</button>
    </div>
  `;
  const list = dlg.querySelector(".dlg-list");
  playlists.forEach(pl => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pl-card";
    b.innerHTML = `<span>${esc(pl.name)}</span><span class="tag">${pl.songIds.includes(id) ? "Added" : "+ Add"}</span>`;
    b.onclick = () => { addToPlaylist(pl, id); dlg.close(); };
    list.appendChild(b);
  });
  $("newPlBtn").onclick = () => {
    const pl = createPlaylist($("newPl").value);
    if (pl) { addToPlaylist(pl, id); dlg.close(); }
  };
  $("dlgClose").onclick = () => dlg.close();
  dlg.showModal();
}

const lyricsFor = id => userLyrics[id] ?? byId(id)?.lyrics ?? "";
function parseLyrics(text) {
  const timed = [], plain = [];
  text.split("\n").forEach(l => {
    const m = l.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
    if (m) timed.push({ time: +m[1] * 60 + parseFloat(m[2]), text: m[3] });
    else if (l.trim()) plain.push({ time: null, text: l.trim() });
  });
  timed.sort((a, b) => a.time - b.time);
  return timed.length ? { lines: timed, synced: true } : { lines: plain, synced: false };
}

function loadLyrics() {
  const r = parseLyrics(lyricsFor(current));
  lines = r.lines; synced = r.synced; activeLine = -1;
  renderLyrics();
}

function renderLyrics() {
  if (!lines.length) {
    el.lyrics.innerHTML = `<div class="empty-state">No lyrics yet.<br><button type="button" id="addLyr" class="btn-primary-sm" style="margin-top:12px">Add lyrics</button></div>`;
    $("addLyr").onclick = openLyricsDialog;
    return;
  }
  el.lyrics.innerHTML = lines.map((l, i) => `<p class="lyr-line${i === activeLine ? " active" : ""}">${esc(l.text)}</p>`).join("");
}

function syncLyrics() {
  if (!synced) return;
  let idx = -1;
  lines.forEach((l, i) => { if (audio.currentTime >= l.time) idx = i; });
  if (idx === activeLine) return;
  activeLine = idx;
  el.lyrics.querySelectorAll(".lyr-line").forEach((n, i) => n.classList.toggle("active", i === idx));
}

function openLyricsDialog() {
  const s = byId(current);
  dlg.innerHTML = `
    <div class="dlg-box">
      <h3>Lyrics: ${esc(s.title)}</h3>
      <textarea id="lyrText" rows="8" placeholder="[00:00.00] First line"></textarea>
      <div class="section-head">
        <button type="button" id="lyrStamp" class="pill">Stamp time</button>
        <div class="utility-group">
          <button type="button" id="lyrCancel" class="pill">Cancel</button>
          <button type="button" id="lyrSave" class="btn-primary-sm">Save</button>
        </div>
      </div>
    </div>
  `;
  const box = $("lyrText");
  box.value = lyricsFor(current).trim();
  $("lyrStamp").onclick = () => {
    const pos = box.selectionStart;
    const start = pos ? box.value.lastIndexOf("\n", pos - 1) + 1 : 0;
    const t = audio.currentTime;
    const stamp = `[${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}] `;
    box.setRangeText(stamp, start, start, "end");
    box.focus();
  };
  $("lyrSave").onclick = () => {
    userLyrics[current] = box.value;
    save("wavely-lyrics", userLyrics);
    loadLyrics(); dlg.close(); toast("Lyrics saved");
  };
  $("lyrCancel").onclick = () => dlg.close();
  dlg.showModal();
}
el.editLyrics.onclick = openLyricsDialog;

let userProfile = load("wavely-profile", { name: "Maya Lin", handle: "@mayalin", bio: "Building focus playlists and late-night ambient sessions." });

$("profileBtn").onclick = () => {
  dlg.innerHTML = `
    <div class="dlg-box">
      <div class="section-head">
        <h3>${esc(userProfile.name)}</h3>
        <span class="tag">${esc(userProfile.handle)}</span>
      </div>
      <div class="pl-card">
        <span>Liked tracks: <strong>${likedIds.length}</strong></span>
        <span>Playlists: <strong>${playlists.length}</strong></span>
      </div>
      <input id="profName" value="${esc(userProfile.name)}" placeholder="Display name" class="pl-form">
      <textarea id="profBio" rows="2" placeholder="Short bio">${esc(userProfile.bio)}</textarea>
      <div class="section-head">
        <button type="button" id="profClose" class="pill">Close</button>
        <button type="button" id="profSave" class="btn-primary-sm">Save profile</button>
      </div>
    </div>
  `;
  $("profClose").onclick = () => dlg.close();
  $("profSave").onclick = () => {
    userProfile.name = $("profName").value.trim() || userProfile.name;
    userProfile.bio = $("profBio").value.trim() || userProfile.bio;
    save("wavely-profile", userProfile);
    dlg.close();
    toast("Profile updated");
  };
  dlg.showModal();
};

el.shortcutsBtn.onclick = () => {
  dlg.innerHTML = `
    <div class="dlg-box">
      <h3>Keyboard shortcuts</h3>
      <div class="pl-body" style="font-size:13px">
        <div class="section-head"><span>Play / Pause</span><kbd class="tag">Space</kbd></div>
        <div class="section-head"><span>Seek ±5s</span><kbd class="tag">← / →</kbd></div>
        <div class="section-head"><span>Mute / Unmute</span><kbd class="tag">M</kbd></div>
        <div class="section-head"><span>Toggle Shuffle</span><kbd class="tag">S</kbd></div>
        <div class="section-head"><span>Cycle Loop</span><kbd class="tag">L</kbd></div>
      </div>
      <button type="button" id="scClose" class="btn-primary-sm" style="align-self:flex-end">Done</button>
    </div>
  `;
  $("scClose").onclick = () => dlg.close();
  dlg.showModal();
};

el.addLocalBtn.onclick = () => el.localFileInput.click();
el.localFileInput.onchange = e => {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  files.forEach(file => {
    const url = URL.createObjectURL(file);
    const newId = Date.now() + Math.floor(Math.random() * 1000);
    songs.unshift({ id: newId, title: file.name.replace(/\.[^/.]+$/, ""), artist: "Local File", mood: "focus", durationHint: "--:--", lyrics: "", src: url });
    queue.unshift(newId);
  });
  loadSong(songs[0].id);
  play();
  toast(`Added ${files.length} local track${files.length > 1 ? "s" : ""}`);
};

let sleepTimer = null, sleepLeft = 0;
el.sleep.onchange = () => {
  clearInterval(sleepTimer);
  audio.volume = el.volume.value;
  const mins = parseFloat(el.sleep.value);
  if (!mins) { el.sleepLabel.textContent = ""; return; }
  sleepLeft = Math.round(mins * 60);
  el.sleepLabel.textContent = format(sleepLeft);
  sleepTimer = setInterval(() => {
    sleepLeft--;
    el.sleepLabel.textContent = format(sleepLeft);
    if (sleepLeft <= 10) audio.volume = el.volume.value * Math.max(sleepLeft, 0) / 10;
    if (sleepLeft <= 0) {
      clearInterval(sleepTimer);
      pause();
      audio.volume = el.volume.value;
      el.sleep.value = "0";
      el.sleepLabel.textContent = "";
      toast("Sleep timer finished");
    }
  }, 1000);
};

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR) el.mic.hidden = true;
else {
  const rec = new SR();
  rec.lang = "en-US";
  rec.onresult = e => {
    const said = e.results[0][0].transcript.toLowerCase();
    toast(`Heard: "${said}"`);
    if (said.includes("pause") || said.includes("stop")) pause();
    else if (said.includes("next")) next();
    else if (said.includes("previous") || said.includes("back")) prev();
    else if (said.includes("play")) play();
  };
  el.mic.onclick = () => { try { rec.start(); toast("Listening..."); } catch {} };
}

el.play.onclick = () => (audio.paused ? play() : pause());
el.next.onclick = next;
el.prev.onclick = prev;
el.loop.onclick = cycleLoop;
el.likeCurrentBtn.onclick = () => toggleLike(current);
el.shuffleBtn.onclick = () => {
  shuffle = !shuffle;
  el.shuffleBtn.setAttribute("aria-pressed", shuffle);
  el.shuffleBtn.classList.toggle("active", shuffle);
  toast(shuffle ? "Shuffle on" : "Shuffle off");
};
el.speedBtn.onclick = () => {
  speedIdx = (speedIdx + 1) % SPEEDS.length;
  audio.playbackRate = SPEEDS[speedIdx];
  el.speedBtn.querySelector("span").textContent = SPEEDS[speedIdx].toFixed(2).replace(/\.00$/, ".0") + "x";
  toast(`Playback speed ${SPEEDS[speedIdx]}x`);
};
el.muteBtn.onclick = () => {
  audio.muted = !audio.muted;
  el.volumeIcon.textContent = audio.muted || audio.volume === 0 ? "volume_off" : "volume_up";
};
el.searchInput.oninput = e => { searchQuery = e.target.value; renderHome(); };

audio.addEventListener("play", () => {
  el.playIcon.textContent = "pause";
  el.play.setAttribute("aria-label", "Pause");
  el.vinyl.classList.add("playing");
  el.eqBars.classList.add("playing");
  el.playerStateLabel.textContent = "Playing now";
});
audio.addEventListener("pause", () => {
  el.playIcon.textContent = "play_arrow";
  el.play.setAttribute("aria-label", "Play");
  el.vinyl.classList.remove("playing");
  el.eqBars.classList.remove("playing");
  el.playerStateLabel.textContent = "Paused";
});
audio.addEventListener("loadedmetadata", () => {
  el.duration.textContent = format(audio.duration);
  durations[current] = format(audio.duration);
  render();
});
audio.addEventListener("timeupdate", () => {
  if (!audio.duration) return;
  el.progress.value = (audio.currentTime / audio.duration) * 100;
  fillBar(el.progress);
  el.current.textContent = format(audio.currentTime);
  syncLyrics();
});
audio.addEventListener("ended", () => {
  if (!autoplay) return;
  const isLast = queue.indexOf(current) >= queue.length - 1;
  if (!isLast || loop === "all" || shuffle) next();
});

el.progress.oninput = () => {
  if (audio.duration) audio.currentTime = (el.progress.value / 100) * audio.duration;
  fillBar(el.progress);
};
el.volume.oninput = () => {
  audio.volume = el.volume.value;
  audio.muted = false;
  el.volumeIcon.textContent = audio.volume === 0 ? "volume_off" : "volume_up";
  fillBar(el.volume);
};
el.autoplay.onclick = () => {
  autoplay = !autoplay;
  el.autoplay.setAttribute("aria-pressed", autoplay);
  el.autoplay.classList.toggle("active", autoplay);
  el.autoplay.querySelector("span:last-child").textContent = autoplay ? "Autoplay on" : "Autoplay off";
};

document.addEventListener("keydown", e => {
  if (/BUTTON|INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.code === "Space") { e.preventDefault(); audio.paused ? play() : pause(); }
  else if (e.code === "ArrowRight") audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
  else if (e.code === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 5);
  else if (e.key.toLowerCase() === "m") el.muteBtn.click();
  else if (e.key.toLowerCase() === "s") el.shuffleBtn.click();
  else if (e.key.toLowerCase() === "l") cycleLoop();
  else if (e.key === "?") el.shortcutsBtn.click();
});

function render() {
  renderHome();
  renderQueue();
  renderPlaylists();
}

audio.volume = el.volume.value;
fillBar(el.volume);
applyLoop();
showSuggestion();
loadSong(songs[0].id);
showView("home");

