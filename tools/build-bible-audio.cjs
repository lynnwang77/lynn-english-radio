const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {spawnSync, execFileSync} = require("node:child_process");

const root = path.resolve(__dirname, "..");
const contentPath = path.join(root, "unified-content.js");
const outDir = path.join(root, "audio/imported");
const tempDir = path.join(root, ".audio-build");
const sandbox = {window:{}};
vm.runInNewContext(fs.readFileSync(contentPath, "utf8"), sandbox, {filename:"unified-content.js"});
const lessons = sandbox.window.LYNN_UNIFIED_LESSONS;
if (!Array.isArray(lessons)) throw new Error("LYNN_UNIFIED_LESSONS was not found.");

const voice = spawnSync("espeak-ng", ["--version"], {encoding:"utf8"});
const espeak = voice.status === 0 ? "espeak-ng" : "espeak";
if (spawnSync(espeak, ["--version"], {encoding:"utf8"}).status !== 0)
  throw new Error("Install eSpeak NG (or eSpeak) and FFmpeg before building lesson audio.");

fs.mkdirSync(outDir, {recursive:true});
fs.mkdirSync(tempDir, {recursive:true});
function slug(value) {
  return String(value).toLowerCase().replace(/&/g, " and ").replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "lesson";
}
function synthesize(text, wavPath) {
  execFileSync(espeak, ["-v","en-us+f3","-s","148","-p","48","-a","160","-w",wavPath,text]);
  if (!fs.existsSync(wavPath) || fs.statSync(wavPath).size < 1000) throw new Error("eSpeak produced an empty WAV file.");
}
function convert(wavPath, mp3Path) {
  execFileSync("ffmpeg", ["-hide_banner","-loglevel","error","-y","-i",wavPath,"-codec:a","libmp3lame","-b:a","16k","-ar","16000","-ac","1",mp3Path]);
  execFileSync("ffprobe", ["-v","error",mp3Path]);
  if (fs.statSync(mp3Path).size < 1000) throw new Error("MP3 output is unexpectedly small: " + mp3Path);
}

let generated = 0;
for (const lesson of lessons.filter(item => item.channel === "bible")) {
  if (!Array.isArray(lesson.sentences) || !lesson.sentences.length) continue;
  const base = slug(lesson.title || lesson.id);
  const files = [];
  lesson.sentences.forEach((sentence, index) => {
    const stem = base + "-" + String(index + 1).padStart(2, "0");
    const wav = path.join(tempDir, stem + ".wav");
    const mp3 = path.join(outDir, stem + ".mp3");
    synthesize(sentence.en, wav);
    convert(wav, mp3);
    sentence.audio = "audio/imported/" + stem + ".mp3";
    files.push(mp3);
    generated++;
  });
  if (files.length === 1) lesson.trackAudio = lesson.sentences[0].audio;
  else {
    const list = path.join(tempDir, base + "-concat.txt");
    fs.writeFileSync(list, files.map(file => "file '" + file.replace(/'/g, "'\\''") + "'").join("\n") + "\n");
    const full = path.join(outDir, base + ".mp3");
    execFileSync("ffmpeg", ["-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",list,"-c","copy",full]);
    execFileSync("ffprobe", ["-v","error",full]);
    lesson.trackAudio = "audio/imported/" + base + ".mp3";
  }
}
if (!generated) throw new Error("No Bible sentences were found to synthesize.");
fs.writeFileSync(contentPath, "window.LYNN_UNIFIED_LESSONS = " + JSON.stringify(lessons, null, 2) + ";\n");
fs.rmSync(tempDir, {recursive:true, force:true});
console.log("Generated " + generated + " offline Bible sentence MP3(s).");