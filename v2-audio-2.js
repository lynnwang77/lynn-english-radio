/* Lynn English Audio 2.0 — independent category playlist controller.
 * Uses only committed MP3 assets; no silent SpeechSynthesis fallback.
 * Kept separate from the study UI so changing views/categories does not clear a live queue.
 */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const core = window.LynnCore;
  const player = $("audio2Player");
  if (!core || !player) return;
  const ui = {
    play: $("audio2PlayCategory"), loop: $("audio2LoopCategory"),
    previous: $("audio2Previous"), pause: $("audio2Pause"),
    next: $("audio2Next"), stop: $("audio2Stop"), now: $("audio2NowPlaying")
  };
  if (Object.values(ui).some(element => !element) || !$("stopBtn") || !$("rate") || !$("content")) return;
  const IMPORTED_KEY = "lynn.v2.importedTracks";
  const STATUS_KEY = "lynn.v2.trackStatus";
  const TRACK_AUDIO = window.LYNN_TRACK_AUDIO || {};
  const SENTENCE_AUDIO = window.LYNN_SENTENCE_AUDIO || {};
  let queue = [], index = -1, loop = false, channel = "life", active = false;
  let queueWarning = "", previousAudioSessionType, playRequest = 0;
  player.preload = "metadata";
  player.setAttribute("playsinline", "");

  function readJson(key, fallback) {
    try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); }
    catch (_) { return fallback; }
  }
  function readRaw(key, fallback) {
    try { return localStorage.getItem(key) || fallback; }
    catch (_) { return fallback; }
  }

  function selectedChannel() {
    const selected = document.querySelector('[data-channel].active');
    const candidate = selected && selected.dataset && selected.dataset.channel;
    if (["life", "work", "bible"].includes(candidate)) return candidate;
    const saved = readRaw("lynn.area", readRaw("channel", "life"));
    return ["life", "work", "bible"].includes(saved) ? saved : "life";
  }
  function allTracks() {
    const base = Array.isArray(window.LYNN_TRACKS) ? window.LYNN_TRACKS : [];
    const stored = readJson(IMPORTED_KEY, []);
    const imported = Array.isArray(stored) ? stored : [];
    const catalog = core.normalizeImport(
      {version:1, tracks:window.LYNN_UNIFIED_LESSONS || []}, base, {backup:true}
    ).tracks.map(track => ({...track, status:"current"}));
    return base.concat(catalog.filter(track => !imported.some(item => item && item.id === track.id)), imported);
  }
  function trackStatus(track, overrides) {
    return overrides[core.trackId(track)] || track.status || "current";
  }
  function fullTrackAudio(track) {
    return core.safeAudio(track.id ? track.trackAudio : TRACK_AUDIO[track.title]);
  }
  function sentenceAudio(track, sentence, sentenceIndex) {
    if (track.id) return core.safeAudio(sentence.audio);
    return core.safeAudio((SENTENCE_AUDIO[track.title] || {})[String(sentenceIndex + 1)]);
  }
  function buildQueue(area) {
    const overrides = readJson(STATUS_KEY, {});
    const tracks = allTracks().filter(track => core.area(track) === area && trackStatus(track, overrides) === "current");
    const items = [], missing = [];
    for (const track of tracks) {
      const full = fullTrackAudio(track);
      if (full) {
        items.push({kind:"track", track, src:full, id:"track:" + core.trackId(track), sentenceCount:(track.sentences || []).length});
        continue;
      }
      const sentences = Array.isArray(track.sentences) ? track.sentences : [];
      sentences.forEach((sentence, sentenceIndex) => {
        const src = sentenceAudio(track, sentence, sentenceIndex);
        if (!src) { missing.push({course:track.title, sentence:sentenceIndex + 1}); return; }
        items.push({kind:"sentence", track, sentence, src, id:core.sentenceId(track, sentence),
          sentenceIndex:sentenceIndex + 1, sentenceCount:sentences.length});
      });
    }
    return {items, missing, trackCount:tracks.length};
  }
  function titleCase(value) { return value.charAt(0).toUpperCase() + value.slice(1); }
  function describe(item) {
    if (!item) return "";
    const prefix = titleCase(channel) + " · " + item.track.title;
    if (item.kind === "track") return prefix + " · Full lesson · " + item.sentenceCount + " sentences";
    return prefix + " · Sentence " + item.sentenceIndex + "/" + item.sentenceCount + " · " + item.sentence.en;
  }
  function setMetadata(item) {
    const session = navigator.mediaSession;
    if (!session) return;
    try { session.metadata = new MediaMetadata({
      title:item.kind === "sentence" ? item.sentence.en : item.track.title,
      artist:"Lynn English Radio", album:titleCase(channel) + " · " + item.track.title
    }); } catch (_) {}
  }
  function setAudioSession(isActive) {
    const audioSession = navigator.audioSession;
    if (!audioSession) return;
    try {
      if (isActive && previousAudioSessionType === undefined) {
        previousAudioSessionType = audioSession.type;
        audioSession.type = "playback";
      } else if (!isActive && previousAudioSessionType !== undefined) {
        audioSession.type = previousAudioSessionType;
        previousAudioSessionType = undefined;
      }
    } catch (_) {}
  }
  function setPlaybackState() {
    const session = navigator.mediaSession;
    if (session) try { session.playbackState = active ? (player.paused ? "paused" : "playing") : "none"; } catch (_) {}
    ui.pause.textContent = player.paused ? "▶ Resume" : "Ⅱ Pause";
    const hasQueue = queue.length > 0 && index >= 0;
    ui.pause.disabled = !hasQueue;
    ui.previous.disabled = !hasQueue || queue.length < 2;
    ui.next.disabled = !hasQueue || queue.length < 2;
    ui.stop.disabled = !hasQueue;
  }
  function setNow(text, visible = true) { ui.now.textContent = text; ui.now.hidden = !visible; }
  function releasePlayback() {
    active = false; playRequest++; setAudioSession(false);
    const session = navigator.mediaSession;
    if (session) try { session.metadata = null; session.playbackState = "none"; } catch (_) {}
    setPlaybackState();
  }
  function showError(message) {
    active = false; player.pause(); releasePlayback(); setNow(message);
  }
  function playItem(nextIndex) {
    if (!queue.length) return;
    if (nextIndex < 0 || nextIndex >= queue.length) {
      if (loop) nextIndex = (nextIndex + queue.length) % queue.length;
      else {
        player.pause(); queue = []; index = -1; loop = false; queueWarning = "";
        releasePlayback(); setNow(titleCase(channel) + " category playlist finished."); return;
      }
    }
    index = nextIndex;
    const item = queue[index], request = ++playRequest;
    player.pause(); player.onended = null; player.onerror = null;
    player.loop = loop && queue.length === 1;
    player.src = item.src;
    const rate = $("rate");
    player.defaultPlaybackRate = player.playbackRate = Number(rate && rate.value) || 1;
    active = true; setAudioSession(true); setMetadata(item);
    setNow("Playing · " + describe(item) + " · " + (index + 1) + "/" + queue.length + queueWarning);
    player.onended = () => { if (request !== playRequest || player.loop) return; playItem(index + 1); };
    player.onerror = () => {
      if (request !== playRequest) return;
      showError("MP3 could not load: " + item.track.title + ". Check the file path, network and audio response. No device-voice fallback was used.");
    };
    setPlaybackState();
    player.play().then(() => { if (request === playRequest) setPlaybackState(); }).catch(error => {
      if (request !== playRequest || error.name === "AbortError") return;
      showError("Playback was blocked. Return to Safari and tap Resume. The current MP3 has not been skipped.");
    });
  }
  function startCategory(shouldLoop) {
    const legacyStop = $("stopBtn");
    if (legacyStop && typeof legacyStop.onclick === "function") legacyStop.onclick();
    else if (legacyStop && typeof legacyStop.click === "function") legacyStop.click();
    stop(false);
    bindMediaSessionHandlers();
    channel = selectedChannel();
    const result = buildQueue(channel);
    if (!result.items.length) {
      setNow(result.missing.length
        ? titleCase(channel) + " has no playable MP3 files yet. " + result.missing.length + " sentence(s) are missing MP3 audio."
        : "No current lessons are available in " + titleCase(channel) + ".");
      return;
    }
    queue = result.items; loop = !!shouldLoop;
    queueWarning = result.missing.length ? " · WARNING: " + result.missing.length + " sentence(s) without MP3 are skipped" : "";
    setNow(titleCase(channel) + " · " + result.trackCount + " current lessons · " + queue.length + " MP3 item(s)" + queueWarning);
    playItem(0);
  }
  function stop(showMessage = true) {
    player.pause(); player.onended = null; player.onerror = null; player.loop = false;
    try { player.currentTime = 0; } catch (_) {}
    queue = []; index = -1; loop = false; queueWarning = "";
    releasePlayback();
    if (showMessage) setNow("Category playlist stopped."); else setNow("", false);
  }
  function resume() {
    if (!queue.length || index < 0) return;
    const request = ++playRequest;
    active = true; setAudioSession(true);
    player.play().then(() => { if (request === playRequest) setPlaybackState(); }).catch(error => {
      if (request !== playRequest || error.name === "AbortError") return;
      active = false; setPlaybackState(); setNow("Playback is still paused. Return to Safari and tap Resume again.");
    });
  }
  function togglePause() {
    if (!queue.length || index < 0) return;
    if (player.paused) resume(); else player.pause();
  }
  function next() { if (queue.length && index >= 0) playItem(index + 1); }
  function previous() {
    if (!queue.length || index < 0) return;
    if (Number(player.currentTime) > 3) { player.currentTime = 0; resume(); return; }
    playItem(index > 0 ? index - 1 : (loop ? queue.length - 1 : 0));
  }

  ui.play.addEventListener("click", () => startCategory(false));
  ui.loop.addEventListener("click", () => startCategory(true));
  ui.previous.addEventListener("click", previous);
  ui.pause.addEventListener("click", togglePause);
  ui.next.addEventListener("click", next);
  ui.stop.addEventListener("click", () => stop(true));
  $("stopBtn").addEventListener("click", () => stop(true));
  $("rate").addEventListener("change", event => {
    const value = Number(event.target.value) || 1;
    player.defaultPlaybackRate = player.playbackRate = value;
  });
  player.addEventListener("play", setPlaybackState);
  player.addEventListener("playing", setPlaybackState);
  player.addEventListener("pause", setPlaybackState);

  const content = $("content");
  content.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    if (["play-track","loop-track","play-list","loop-list","play-one","loop-one","read","listen-word"].includes(button.dataset.action)) stop(false);
  }, true);

  function bindMediaSessionHandlers() {
    if (!navigator.mediaSession) return;
    const handlers = {
      play:resume, pause:() => { if (active) player.pause(); },
      stop:() => stop(true), previoustrack:previous, nexttrack:next
    };
    for (const [action, handler] of Object.entries(handlers)) {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch (_) {}
    }
  }
  bindMediaSessionHandlers();
  window.LynnAudio2 = {
    buildQueue, startCategory, stop, pause:() => player.pause(), resume, next, previous,
    getState:() => ({channel, queue:queue.slice(), index, loop, active})
  };
  setPlaybackState();
})();