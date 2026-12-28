import test from 'node:test';
import assert from 'node:assert/strict';
import { campaign, STYLES } from './bot.js';
for (const [name, o] of Object.entries(STYLES)) test(name + ' can finish the game', () => { const r = campaign(4, o, 260); assert.ok(r.save.won, r.beat.join(', ')); });
