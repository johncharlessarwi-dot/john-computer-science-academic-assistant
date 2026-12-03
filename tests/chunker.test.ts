import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocumentPages } from '../src/server/chunker.ts';

const page = [{ pageNumber: 1, text: 'Long academic section '.repeat(60) }];

test('rejects a zero chunk size instead of looping', () => {
  assert.throws(() => chunkDocumentPages(page, 'd1', 'u1', 'c1', 'notes.txt', 0, 0), RangeError);
});

test('rejects overlap equal to chunk size', () => {
  assert.throws(() => chunkDocumentPages(page, 'd1', 'u1', 'c1', 'notes.txt', 64, 64), RangeError);
});

test('accepts normal chunk configuration', () => {
  const chunks = chunkDocumentPages(page, 'd1', 'u1', 'c1', 'notes.txt', 120, 20);
  assert.ok(chunks.length > 1);
  assert.equal(chunks[0].pageNumber, 1);
});

test('never splits a supplementary Unicode character across chunk boundaries', () => {
  const text = ('A'.repeat(39) + '🧠' + 'B'.repeat(80)).repeat(3);
  const chunks = chunkDocumentPages([{ pageNumber: 1, text }], 'unicode', 'u1', 'c1', 'notes.txt', 40, 5);
  const combined = chunks.map(chunk => chunk.content).join('');
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every(chunk => !/[\uD800-\uDBFF]$/.test(chunk.content)));
  assert.ok(chunks.every(chunk => !/^[\uDC00-\uDFFF]/.test(chunk.content)));
  assert.ok(combined.includes('🧠'));
});
