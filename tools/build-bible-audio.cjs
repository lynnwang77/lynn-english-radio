const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {spawnSync, execFileSync} = require("node:child_process");

const root = path.resolve(__dirname, "..");
const model = process.env.PIPER_MODEL || path.join(root, ".models/en_US-joe-medium.onnx");
const config = process.env.PIPER_CONFIG || path.join(root, ".models/en_US-joe-medium.onnx.json");
const contentPath = path.join(root, "unified-content.js");
const sandbox = {window:{}};
vm.runInNewContext(fs.readFileSync(contentPath, "utf8"), sandbox, {filename:"unified-content.js"});
const lessons = sandbox.window.LYNN_UNIFIED_LESSONS;
if (!Array.isArray(lessons)) throw new Error("LYNN_UNIFIED_LESSONS was not found.");
if (!fs.existsSync(model) || !fs.existsSync(config)) throw new Error("Piper voice model/config is missing.");

const outDir = path.join(root, "audio/imported");
const tempDir = path.join(root, ".audio-build");
fs.mkdirSync(outDir, {recursive:true});
fs.mkdirSync(tempDir, {recursive:true});

function slug(value) {
  return String(value).toLowerCase().replace(/&/g, " and ").replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "lesson";
}
function synthesize(text, wavPath) {
  const result = spawnSync("piper", ["--model", model, "--config", config, "--output_file", wavPath], {
    input: text, encoding: "utf8", maxBuffer: 8 * 1024 * 1024
  });
  if (result.status !== 0) throw new Error("Piper failed: " + (result.stderr || result.stdout || "unknown error"));
  if (!fs.existsSync(wavPath) || fs.statSync(wavPath).size < 1000) throw new Error("Piper produced an empty WAV file.");
}
function convert(wavPath, mp3Path) {
  execFileSync("ffmpeg", ["-hide_banner","-loglevel","error","-y","-i",wavPath,"-codec:a","libmp3lame","-b:a","96k","-ar","22050","-ac","1",mp3Path]);
  execFileSync("ffprobe", ["-v","error",mp3Path]);
  if (fs.statSync(mp3Path).size < 1000) throw new Error("MP3 output is unexpectedly small: " + mp3Path);
}

let generated = 0;
for (const lesson of lessons.filter(item => item.channel === "bible")) {
  if (!Array.isArray(lesson.sentences) || !lesson.sentences.length) continue;
  const base = slug(lesson.title || lesson.id);
  const sentenceFiles = [];
  lesson.sentences.forEach((sentence, index) => {
    const stem = base + "-" + String(index + 1).padStart(2, "0");
    const wavPath = path.join(tempDir, stem + ".wav");
    const mp3Path = path.join(outDir, stem + ".mp3");
    synthesize(sentence.en, wavPath);
    convert(wavPath, mp3Path);
    sentence.audio = "audio/imported/" + stem + ".mp3";
    sentenceFiles.push(mp3Path);
    generated++;
  });
  const fullPath = path.join(outDir, base + ".mp3");
  if (sentenceFiles.length === 1) {
    lesson.trackAudio = lesson.sentences[0].audio;
  } else {
    const listPath = path.join(tempDir, base + "-concat.txt");
    fs.writeFileSync(listPath, sentenceFiles.map(file => "file '" + file.replace(/'/g, "'\\''") + "'").join("\n") + "\n");
    execFileSync("ffmpeg", ["-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",listPath,"-c","copy",fullPath]);
    execFileSync("ffprobe", ["-v","error",fullPath]);
    lesson.trackAudio = "audio/imported/" + base + ".mp3";
  }
}

if (!generated) throw new Error("No Bible sentences were found to synthesize.");
const output = "window.LYNN_UNIFIED_LESSONS = " + JSON.stringify(lessons, null, 2) + ";\n";
fs.writeFileSync(contentPath, output);
fs.rmSync(tempDir, {recursive:true, force:true});
console.log("Generated " + generated + " sentence MP3(s) for Bible lessons.");