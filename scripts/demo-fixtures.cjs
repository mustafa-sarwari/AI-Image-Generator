// Explicit local fixture launcher. Does not use HF_TOKEN or call inference.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createApp } = require('../server.js');
const image = readFileSync(join(__dirname, '../docs/fixtures/mountain.png'));
const server = createApp({
  database: join(__dirname, '../.data/fixture-demo.sqlite'),
  token: 'local-fixture-placeholder',
  fetchImpl: async () => new Response(image, { headers: { 'Content-Type': 'image/png' } }),
});
server.listen(3000, '127.0.0.1', () => console.log('LOCAL IMAGE FIXTURE at http://localhost:3000 — real accounts/history, no model calls. Every prompt returns the same labeled fixture.'));
