// Once a day, while Film Club is open but nobody is using it, quietly re-test every source on this
// device's own internet connection. It tests a few at a time with pauses in between, stops the moment
// someone presses a key, moves the mouse or starts watching, and picks up where it left off.
import { DIRECT_PLAYERS } from '../data/registry.js';
import { getState, setDevice } from './store.js';
import { probe, currentSites } from './sources.js';

const DAY = 22 * 60 * 60 * 1000;      // "about once a day"
const IDLE_AFTER = 90 * 1000;          // no input for 90 s counts as idle
const BATCH = 4;                       // sources tested at once
const PAUSE = 2500;                    // rest between batches
const TICK = 30 * 1000;

let lastInput = Date.now();
let running = false;
let stopRequested = false;
const listeners = new Set();

export function onCheckProgress(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((l) => l(checkStatus())); }

export function checkStatus() {
  const s = getState().device.bgCheck || {};
  return { ...s, running };
}

function allOrigins() {
  const set = new Set();
  for (const p of DIRECT_PLAYERS) for (const s of p.servers) set.add(new URL(s).origin);
  for (const site of currentSites()) for (const srv of site.servers) { try { set.add(new URL(srv.url).origin); } catch {} }
  return [...set];
}

const watching = () => location.hash.startsWith('#/watch');
const idle = () => Date.now() - lastInput > IDLE_AFTER && !watching();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Run (or resume) a full check. `whenIdle` stops it as soon as the person is active again. */
export async function runFullCheck({ whenIdle = false } = {}) {
  if (running) return;
  running = true;
  stopRequested = false;
  const prev = getState().device.bgCheck || {};
  const list = allOrigins();
  const resuming = prev.cursor != null && prev.cursor < (prev.total || 0) && Date.now() - (prev.startedAt || 0) < DAY;
  let state = resuming
    ? { ...prev, total: list.length }
    : { startedAt: Date.now(), finishedAt: prev.finishedAt, cursor: 0, total: list.length, ok: 0, lastOk: prev.lastOk, lastTotal: prev.lastTotal };
  setDevice('bgCheck', state);
  emit();
  while (state.cursor < list.length) {
    if (stopRequested || (whenIdle && !idle())) break;
    const batch = list.slice(state.cursor, state.cursor + BATCH);
    const results = await Promise.all(batch.map((o) => probe(o, { force: true })));
    state = { ...state, cursor: state.cursor + batch.length, ok: state.ok + results.filter(Boolean).length };
    setDevice('bgCheck', state);
    emit();
    if (whenIdle) await sleep(PAUSE);
  }
  if (state.cursor >= list.length) {
    state = { ...state, finishedAt: Date.now(), lastOk: state.ok, lastTotal: list.length, cursor: null };
    setDevice('bgCheck', state);
  }
  running = false;
  emit();
}

export function stopCheck() { stopRequested = true; }

export function installBackgroundChecks() {
  const mark = () => { lastInput = Date.now(); if (running) stopRequested = stopRequested || false; };
  ['keydown', 'pointerdown', 'mousemove', 'wheel', 'touchstart'].forEach((e) => window.addEventListener(e, mark, { passive: true, capture: true }));
  setInterval(() => {
    if (running || !idle()) return;
    const s = getState().device.bgCheck || {};
    const due = !s.finishedAt || Date.now() - s.finishedAt > DAY;
    const unfinished = s.cursor != null && s.cursor < (s.total || 0);
    if (due || unfinished) runFullCheck({ whenIdle: true });
  }, TICK);
}
