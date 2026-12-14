// Works in the browser (localStorage) and in Node tests (in-memory fallback).
const mem = new Map();

export function read(key, fallback) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(key) !== null) {
      return JSON.parse(localStorage.getItem(key));
    }
  } catch { /* fall through */ }
  return mem.has(key) ? JSON.parse(mem.get(key)) : fallback;
}

export function write(key, value) {
  const serialised = JSON.stringify(value);
  try {
    if (typeof localStorage !== 'undefined') { localStorage.setItem(key, serialised); return; }
  } catch { /* fall through */ }
  mem.set(key, serialised);
}

export function remove(key) {
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); } catch { /* ignore */ }
  mem.delete(key);
}
