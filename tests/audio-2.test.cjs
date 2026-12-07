const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

function boot({channel="work", imported=[], overrides={}, mediaSession=null, audioSession=null}={}) {
  const db = {
    "lynn.area": channel,
    "lynn.v2.importedTracks": JSON.stringify(imported),
    "lynn.v2.trackStatus": JSON.stringify(overrides)
  };
  const localStorage = {
    getItem(key) { return Object.hasOwn(db, key) ? db[key] : null; },
    setItem(key, value) { db[key] = String(value); },
    removeItem(key) { delete db[key]; }
  };
  const elements = {};
  const element = id => elements[id] || (elements[id] = {
    id, value: id === "rate" ? "1.0" : "", hidden: false, disabled: false,
    textContent: "", dataset: {}, attrs: {}, listeners: {}, paused: true,
    currentTime: 0, src: "", loop: false, playbackRate: 1, defaultPlaybackRate: 1,
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    setAttribute(name, value) { this.attrs[name] = value; },
    removeAttribute(name) { delete this.attrs[name]; if (name === "src") this.src = ""; },
    load() {},
    pause() { this.paused = true; for (const fn of this.listeners.pause || []) fn(); },
    play() { this.paused = false; for (const fn of this.listeners.play || []) fn(); return Promise.resolve(); },
    click() { for (const fn of this.listeners.click || []) fn({target:this}); }
  });
  for (const id of ["audio2Player","audio2PlayCategory","audio2LoopCategory","audio2Previous",
    "audio2Pause","audio2Next","audio2Stop","audio2NowPlaying","stopBtn","rate","content"]) element(id);
  let legacyStopCount = 0;
  element("stopBtn").onclick = () => { legacyStopCount++; };
  let activeChannel = channel;
  const document = {
    getElementById: element,
    querySelector(selector) {
      if (selector === "[data-channel].active") return {dataset:{channel:activeChannel}};
      return null;
    }
  };
  const window = {
    LynnCore: {
      normalizeImport(data) { return {tracks:data.tracks}; },
      trackId(track) { return track.id ? "import:" + track.id : track.channel + "||" + track.title; },
      area(track) { return track.channel === "life" && track.title === "Psalm 23 — By Still Waters" ? "bible" : track.channel; },
      safeAudio(src) { return typeof src === "string" && src.startsWith("audio/") && src.endsWith(".mp3") ? src : ""; },
      sentenceId(track, sentence) { return track.id ? "import:" + track.id + ":" + sentence.id : track.channel + "||" + track.title + "||" + sentence.en; }
    },
    LYNN_TRACKS: [
      {channel:"work",title:"Bank Account Opening",sentences:[{en:"One.",zh:"一。"}]},
      {channel:"work",title:"Bank Transfer",sentences:[{en:"Two.",zh:"二。"}]},
      {channel:"work",title:"Ramp Payment",sentences:[{en:"Three.",zh:"三。"}]},
      {channel:"work",title:"QBO Match",sentences:[{en:"Four.",zh:"四。"}]},
      {channel:"work",title:"Approval",sentences:[{en:"Five.",zh:"五。"}]}
    ],
    LYNN_UNIFIED_LESSONS: [{id:"static-bible",channel:"bible",title:"Static Bible",
      sentences:[{id:"s1",en:"Faith.",zh:"信仰。",audio:"audio/imported/faith-01.mp3"}],
      trackAudio:"audio/imported/faith.mp3"}],
    LYNN_TRACK_AUDIO: {
      "Bank Account Opening":"audio/tracks/bank-account-opening.mp3",
      "Bank Transfer":"audio/tracks/bank-transfer.mp3",
      "Ramp Payment":"audio/tracks/ramp-payment.mp3",
      "QBO Match":"audio/tracks/qbo-match.mp3",
      "Approval":"audio/tracks/approval.mp3"
    },
    LYNN_SENTENCE_AUDIO: {}
  };
  const navigator = {mediaSession, audioSession};
  const context = {window, document, navigator, localStorage, console,
    MediaMetadata: class {constructor(data){Object.assign(this,data);}}};
  vm.createContext(context);
  vm.runInContext(read("v2-audio-2.js"), context, {filename:"v2-audio-2.js"});
  const fire = (id, type="click") => (elements[id].listeners[type] || []).forEach(fn => fn({target:elements[id]}));
  return {window, navigator, elements, db, setChannel(value){activeChannel=value;}, fire,
    legacyStopCount:() => legacyStopCount};
}

test("category queue keeps stable course order and excludes archived lessons", () => {
  const ui = boot({overrides:{"work||Bank Transfer":"archive","work||Approval":"archive"}});
  const result = ui.window.LynnAudio2.buildQueue("work");
  const titles = result.items.map(item => item.track.title);
  assert.deepEqual(Array.from(titles), ["Bank Account Opening","Ramp Payment","QBO Match"]);
  assert.equal(result.missing.length, 0);
});

test("category loop advances through courses and returns to the first course", () => {
  const ui = boot();
  ui.fire("audio2LoopCategory");
  assert.equal(ui.legacyStopCount(), 1);
  const player = ui.elements.audio2Player;
  const first = player.src;
  player.onended();
  const second = player.src;
  assert.notEqual(second, first);
  for (let i=0; i<4; i++) player.onended();
  assert.equal(player.src, first);
  assert.equal(ui.window.LynnAudio2.getState().loop, true);
});

test("previous, next, pause and resume work without clearing the queue", async () => {
  const ui = boot();
  ui.fire("audio2PlayCategory");
  const player = ui.elements.audio2Player;
  const first = player.src;
  ui.window.LynnAudio2.next();
  const second = player.src;
  assert.notEqual(second, first);
  ui.window.LynnAudio2.previous();
  assert.equal(player.src, first);
  ui.fire("audio2Pause");
  assert.equal(player.paused, true);
  ui.fire("audio2Pause");
  await Promise.resolve();
  assert.equal(player.paused, false);
  ui.setChannel("bible");
  assert.equal(ui.window.LynnAudio2.getState().channel, "work");
  assert.equal(ui.window.LynnAudio2.getState().queue.length, 5);
});

test("missing imported MP3 is reported and is not silently replaced by device speech", () => {
  const imported = [{id:"new-bible",channel:"bible",title:"New Bible Lesson",status:"inbox",
    sentences:[{id:"s1",en:"A new sentence.",zh:"新句子。"}]}];
  const ui = boot({channel:"bible", imported, overrides:{"import:new-bible":"current"}});
  const result = ui.window.LynnAudio2.buildQueue("bible");
  assert.ok(result.missing.some(item => item.course === "New Bible Lesson"));
  ui.fire("audio2PlayCategory");
  assert.match(ui.elements.audio2NowPlaying.textContent,/without MP3|missing MP3/);
  assert.doesNotMatch(ui.elements.audio2NowPlaying.textContent,/device voice/i);
});

test("MP3 load failure is visible and does not silently switch to speech", () => {
  const ui = boot();
  ui.fire("audio2PlayCategory");
  const player = ui.elements.audio2Player;
  const failedSrc = player.src;
  player.onerror();
  assert.match(ui.elements.audio2NowPlaying.textContent,/MP3 could not load/);
  assert.equal(ui.window.LynnAudio2.getState().active, false);
  assert.equal(ui.elements.audio2Next.disabled, false);
  ui.window.LynnAudio2.next();
  assert.notEqual(player.src, failedSrc);
  assert.equal(ui.window.LynnAudio2.getState().active, true);
});

test("stop button clears the category queue and system metadata", () => {
  const handlers = {};
  const mediaSession = {metadata:null,playbackState:"none",setActionHandler(name,fn){handlers[name]=fn;}};
  const ui = boot({mediaSession});
  ui.fire("audio2PlayCategory");
  assert.equal(mediaSession.playbackState,"playing");
  ui.fire("stopBtn");
  assert.equal(ui.window.LynnAudio2.getState().queue.length,0);
  assert.equal(mediaSession.metadata,null);
  assert.equal(mediaSession.playbackState,"none");
});

test("category playback rebinds Control Center handlers after taking over from legacy playback", () => {
  const handlers = {};
  const mediaSession = {metadata:null,playbackState:"none",setActionHandler(name,fn){handlers[name]=fn;}};
  const ui = boot({mediaSession});
  const legacyPlay = () => {};
  mediaSession.setActionHandler("play", legacyPlay);
  ui.fire("audio2PlayCategory");
  assert.notEqual(handlers.play, legacyPlay);
  const first = ui.elements.audio2Player.src;
  handlers.nexttrack();
  assert.notEqual(ui.elements.audio2Player.src, first);
});