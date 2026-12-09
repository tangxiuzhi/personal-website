import test from "node:test";
import assert from "node:assert/strict";
import { bindGameSave } from "../js/game-save.js";

function fixture() {
  const values = new Map(), messages = [];
  let listener;
  const source = { postMessage: (value) => messages.push(value) };
  const host = {
    localStorage: { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) },
    addEventListener: (_, fn) => { listener = fn; },
    removeEventListener: (_, fn) => { if (listener === fn) listener = null; },
  };
  const close = bindGameSave({ contentWindow: source }, { id: "under-river-ferry" }, host);
  return { values, messages, source, close, send: (data, overrides = {}) => listener({ source, origin: "null", data, ...overrides }) };
}
test("sandboxed game saves and reloads only its own progress", () => {
  const f = fixture(), value = JSON.stringify({ coins: 12, role: "mistwalker" });
  f.send({ type: "personal-game:save", gameId: "under-river-ferry", value });
  f.send({ type: "personal-game:load", gameId: "under-river-ferry", requestId: "nonce" });
  assert.deepEqual(f.messages, [{ type: "personal-game:loaded", gameId: "under-river-ferry", requestId: "nonce", value }]);
  assert.equal(f.values.size, 1);
  f.close();
});
test("other windows, origins and game IDs cannot write progress", () => {
  const f = fixture(), data = { type: "personal-game:save", gameId: "under-river-ferry", value: '{"coins":1}' };
  f.send(data, { source: {} }); f.send(data, { origin: "https://elsewhere.example" });
  f.send({ ...data, gameId: "seasons-valley" });
  assert.equal(f.values.size, 0);
});
test("malformed or oversized records are rejected", () => {
  const f = fixture();
  for (const value of ["not json", "null", "[]", JSON.stringify({ padding: "x".repeat(32768) })])
    f.send({ type: "personal-game:save", gameId: "under-river-ferry", value });
  assert.equal(f.values.size, 0);
});
