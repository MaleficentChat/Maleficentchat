"use strict";
const assert=require("node:assert/strict");
const tracks=require("../wsos-music-catalog");
const server=require("node:fs").readFileSync(require("node:path").join(__dirname,"..","server.js"),"utf8");
assert.equal(tracks.length,300,"Mal Feed must ship the complete 300-track CC0 catalogue.");
assert.equal(new Set(tracks.map(([title])=>title)).size,300,"Bundled track titles must be unique.");
const slugs=tracks.map(([title])=>title.normalize("NFKD").replace(/\p{Diacritic}/gu,"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,100));
assert.equal(new Set(slugs).size,300,"Bundled track slugs must be unique.");
assert.ok(tracks.every(row=>Array.isArray(row)&&row.length===2&&row.every(value=>typeof value==="string"&&value.trim())),
  "Every bundled track must include a title and genre.");
assert.ok(tracks.some(([title,genre])=>genre==="Lo-Fi"),"Lo-Fi tracks must be present.");
assert.ok(tracks.some(([title,genre])=>genre==="UK Garage"),"UK Garage tracks must be present.");
assert.ok(server.includes('if(title==="Porch Light Hours")return "porch-light";'),"The first WSOS track must use its verified download filename.");
assert.ok(server.includes('require("./wsos-music-catalog")'),"The server must use the bundled music catalogue.");
assert.ok(!server.includes("fetch('https://wsos.app/music'"),"Catalogue loading must not scrape the provider page at runtime.");
assert.ok(server.includes("https://wsos.app/media/music/"),"Audio previews must continue to use the CC0 media endpoint.");
console.log("Bundled 300-track WSOS CC0 catalogue tests passed.");
