const assert = require("node:assert/strict");
const { validateMediaFile } = require("../media-validation");
const serverSource = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "server.js"), "utf8");
assert.ok(!serverSource.includes(`const {createWorker}=require("tesseract.js");`), "Tesseract OCR must not load during server startup.");
assert.ok(serverSource.includes(`require("tesseract.js").createWorker("eng")`), "Tesseract OCR should initialize lazily only when restricted-image OCR is needed.");

const png = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00]);
const jpeg = Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46]);
const mp4 = Buffer.from([0x00,0x00,0x00,0x18,0x66,0x74,0x79,0x70,0x69,0x73,0x6f,0x6d]);
const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>");
const webmAudio = Buffer.from([0x1a,0x45,0xdf,0xa3,0x93,0x42,0x82,0x84]);
const bmp = Buffer.from([0x42,0x4d,0x00,0x00,0x00,0x00,0x00,0x00]);
const oggVideo = Buffer.from([0x4f,0x67,0x67,0x53,0x00,0x02,0x00,0x00]);

assert.deepEqual(validateMediaFile({buffer:png,originalname:"avatar.png",mimetype:"image/png"}),{ok:true,mime:"image/png"});
assert.deepEqual(validateMediaFile({buffer:jpeg,originalname:"photo.jpg",mimetype:"image/jpeg"}),{ok:true,mime:"image/jpeg"});
assert.deepEqual(validateMediaFile({buffer:mp4,originalname:"clip.mp4",mimetype:"video/mp4"}),{ok:true,mime:"video/mp4"});
assert.equal(validateMediaFile({buffer:svg,originalname:"avatar.svg",mimetype:"image/svg+xml"}).ok,false,
  "SVG active content must not pass media validation");
assert.equal(validateMediaFile({buffer:png,originalname:"avatar.png",mimetype:"image/svg+xml"}).ok,false,
  "client-supplied MIME types must match the detected file content");
assert.equal(validateMediaFile({buffer:png,originalname:"avatar.svg",mimetype:"image/png"}).ok,false,
  "unsupported extensions must be rejected");
assert.equal(validateMediaFile({buffer:bmp,originalname:"photo.bmp",mimetype:"image/bmp"}).ok,true,
  "genuine BMP images must remain supported");
assert.equal(validateMediaFile({buffer:oggVideo,originalname:"clip.ogv",mimetype:"video/ogg"}).ok,true,
  "genuine Ogg video must remain supported");
assert.equal(validateMediaFile({buffer:webmAudio,originalname:"voice.weba",mimetype:"audio/webm"}).ok,true,
  "WebM audio must remain supported");
const webmVideo = Buffer.from([0x1a,0x45,0xdf,0xa3,0x93,0x42,0x82,0x84]);
assert.deepEqual(validateMediaFile({buffer:webmVideo,originalname:"maleficent-reel.webm",mimetype:"video/webm;codecs=vp9,opus"}),{ok:true,mime:"video/webm"},
  "MediaRecorder WebM codec parameters must not cause valid Reel uploads to be rejected");
const mp4_3gp = Buffer.from([0x00,0x00,0x00,0x18,0x66,0x74,0x79,0x70,0x33,0x67,0x70,0x34]);
assert.deepEqual(validateMediaFile({buffer:mp4_3gp,originalname:"camera-recording.3gp",mimetype:"video/3gpp"}),{ok:true,mime:"video/mp4"},
  "Android 3GP camera recordings must be accepted as MP4-family video");
assert.deepEqual(validateMediaFile({buffer:mp4_3gp,originalname:"camera-recording.3gpp",mimetype:"video/3gpp"}),{ok:true,mime:"video/mp4"},
  "3GPP camera recordings must be accepted");
console.log("Uploaded-media signature validation tests passed.");
