#!/usr/bin/env node
// Copies the licensed Motionsites hero media into public/media/.
// The files are not committed (the repository is public and the media is licensed).
// Source: PRAXIS_HERO_SOURCE, or the QC-Voice-Agent console media folder on this machine.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const source = process.env.PRAXIS_HERO_SOURCE ?? path.join(os.homedir(), 'Desktop/Github/QC-Voice-Agent/apps/console/media');
const target = path.resolve('public/media');
mkdirSync(target, { recursive: true });
let copied = 0;
for (const f of ['hero.mp4', 'hero-poster.jpg']) {
  const from = path.join(source, f);
  if (existsSync(from)) {
    copyFileSync(from, path.join(target, f));
    copied++;
  }
}
console.log(copied ? `Copied ${copied} hero media file(s) to public/media.` : `No hero media found in ${source}. The landing page falls back to a still gradient.`);
