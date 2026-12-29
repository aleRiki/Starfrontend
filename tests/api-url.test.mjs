import assert from 'node:assert/strict';
import test from 'node:test';
import { apiUrl } from '../src/lib/api-url.ts';

test('la dirección del backend sale de una sola variable', () => {
  const before = process.env.API_BASE_URL;
  delete process.env.API_BASE_URL;
  assert.equal(apiUrl('/health'), 'http://localhost:3100/health');
  process.env.API_BASE_URL = 'https://api.ejemplo.uy/';
  assert.equal(apiUrl('/health'), 'https://api.ejemplo.uy/health');
  if (before === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = before;
});
