#!/usr/bin/env node
/* Encrypts a display feed into data.enc.json (the only data file the TV reads).
   Usage:  HQ_PASS='display password' node tools/publish-feed.mjs bot-office-feed.json [out=data.enc.json]
   The feed can be Maple's aggregate shape {synced,week,lastWeek,month,google,alerts}
   (it is wrapped as {office:...}) or a full {office:...} / {jobs:[...]} object.
   Then commit + push data.enc.json to the repo's main branch; the TV re-reads it every 5 minutes.
   Never commit the plaintext feed or the password. Needs Node 18+. */
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const [, , inPath, outPath = "data.enc.json"] = process.argv;
const pass = process.env.HQ_PASS;
if (!inPath || !pass) { console.error("Usage: HQ_PASS='…' node tools/publish-feed.mjs feed.json [data.enc.json]"); process.exit(1); }

let feed = JSON.parse(readFileSync(inPath, "utf8"));
if (!feed.office && !feed.jobs) feed = { office: feed };
const o = feed.office;
if (o && !o.synced) { console.error("feed is missing 'synced' (ISO time with offset)"); process.exit(1); }
feed.updated = (o && o.synced) || (feed.updated !== undefined ? feed.updated : new Date().toISOString());

const te = new TextEncoder(), iter = 150000;
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey("raw", te.encode(pass), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(feed))));
const b64 = u => Buffer.from(u).toString("base64");
writeFileSync(outPath, JSON.stringify({ v: 1, kdf: "PBKDF2-SHA256", iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
console.log(`wrote ${outPath} (synced ${feed.updated})`);
