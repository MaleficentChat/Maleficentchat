"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
const app = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "public/mc-moments-studio.css"), "utf8");

const routeStart = server.indexOf("app.post('/api/moments',auth,upload.fields(");
const routeEnd = server.indexOf("\napp.post('/api/moments/:id/view'", routeStart);
assert.ok(routeStart >= 0 && routeEnd > routeStart, "Moment publish route must exist");
const route = server.slice(routeStart, routeEnd);

assert.match(route, /name:'overlayFiles',maxCount:8/, "Moment publish must cap overlay uploads at eight");
assert.match(server, /limits:\{\s*fileSize:15\*1024\*1024/, "Uploads must retain the 15 MB per-file limit");
assert.match(server, /const parseFieldsUpload=upload\.fields\.bind\(upload\)/, "Multi-file uploads must use the shared signature-validation wrapper");
assert.match(server, /validateMediaFile\(\{\.\.\.file,buffer:uploadBytes\}\)/, "Multi-file uploads must validate file signatures");
assert.match(route, /checkRestrictedMediaUpload\(req,res,user,imageFile\)/, "Main media and each photo overlay must pass restricted-image checks");
assert.match(route, /Every uploaded photo overlay must be attached/, "Unreferenced uploads must be rejected to prevent orphaned media");
assert.match(route, /fileIndex:type==='image'/, "Persisted image layers must retain their upload reference");
assert.match(server, /RETURNING media_url,audio_url,overlay_data/, "Expiry cleanup must load overlay metadata");
assert.match(server, /filter\(layer=>layer\.type==='image'\)\.map\(layer=>layer\.src\)/, "Expiry and deletion cleanup must include photo overlays");

assert.match(app, /mcMomentOverlayPhotoInput/, "Editor must expose a gallery photo picker");
assert.match(app, /function openMcMomentComposer\\(existingDraft=null\\)/, "Composer must accept an existing draft when navigating back");
assert.match(app, /openMcMomentComposer\\(draft\\)/, "Editor Back must reuse the current draft instead of creating a new one");
assert.match(app, /Your selected media is preserved/, "Composer return must retain and identify the selected media");
assert.match(app, /transforms=overlay\\.transforms\\|\\|\\{\\}/, "Viewer must read saved overlay transformations");
assert.match(app, /transform\\.rotation/, "Viewer must restore saved overlay rotation");
assert.match(app, /transform\\.scale/, "Viewer must restore saved overlay scale");
assert.match(server, /positions:cleanMap,transforms:cleanTransforms,layers,crop:/, "Backend must persist positions, transforms, independent layers and crop data");
assert.match(app, /form\.append\('overlayFiles',file\)/, "Photo overlays must be sent with Moment publish requests");
assert.match(app, /layer\.type==='image'\|\|layer\.type==='sticker'/, "Editor must render photo and sticker layers");
assert.match(app, /sticker-assets\/starter-/, "Sticker picker must use local WebP assets");
assert.match(css, /mc-moment-independent-layer\.is-image-layer/, "Photo and sticker layers must have dedicated styling");

for (let index = 1; index <= 12; index += 1) {
  const filename = `starter-${String(index).padStart(2, "0")}.webp`;
  assert.ok(fs.existsSync(path.join(root, "public/sticker-assets", filename)), `Missing WebP sticker asset: ${filename}`);
}

console.log("MC Moments media integration contract checks passed.");
