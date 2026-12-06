/* Night Shift Lighthouse & Lost-and-Found — Game Loop, Movement & Keyboard */
/* Classic browser script (no ES modules). Depends on CONFIG, WORLD, RENDER, INPUT. */

(function initMainModule(global) {
  'use strict';

  const C = global.CONFIG;
  const W = global.WORLD;

  const KNOWN_SHOTS = Object.freeze({
    cover: true,
    room: true,
    lit: true,
    use: true
  });

  function detectShotPreset() {
    if (!global.location || typeof global.URLSearchParams !== 'function') {
      return '';
    }
    const name = (new global.URLSearchParams(global.location.search).get('shot') || '').trim().toLowerCase();
    return KNOWN_SHOTS[name] ? name : '';
  }

  const activeShot = detectShotPreset();
  const isShotMode = Boolean(activeShot);

  const canvas = typeof document !== 'undefined' ? document.getElementById('game') : null;
  const tip = typeof document !== 'undefined' ? document.getElementById('tip') : null;
  const stage = typeof document !== 'undefined' ? document.getElementById('stage') : null;
  const ctx = canvas ? canvas.getContext('2d') : null;

  // Initialize shared world state (mutated by world.js puzzle helpers)
  const state = W && typeof W.resetWorld === 'function'
    ? W.resetWorld({ playIntro: !isShotMode })
    : (W ? W.STATE : null);

  let rafId = null;
  let running = false;
  let lastTimestamp = null;

  // Small walk-to helper used by input.js
  function walkToTarget(x, y, onArrive) {
    if (!state || !state.player) {
      return false;
    }
    const target = W && typeof W.clampToWalkBounds === 'function'
      ? W.clampToWalkBounds(x, y, state.scene)
      : { x: x, y: y };

    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const dist = Math.hypot(dx, dy);

    if (Math.abs(dx) > 1) {
      state.player.facing = dx >= 0 ? 1 : -1;
    }

    if (dist <= C.MOVEMENT.ARRIVE_EPSILON) {
      state.player.x = target.x;
      state.player.y = target.y;
      state.player.targetX = target.x;
      state.player.targetY = target.y;
      state.player.walking = false;
      state.player.walkPhase = 0;
      state.player.pendingAction = null;
      if (typeof onArrive === 'function') {
        onArrive();
      }
      return true;
    }

    state.player.targetX = target.x;
    state.player.targetY = target.y;
    state.player.walking = true;
    state.player.pendingAction = typeof onArrive === 'function' ? onArrive : null;
    return false;
  }

  function updateMovement(dt) {
    if (!state) {
      return false;
    }
    const stepDt = typeof dt === 'number' && dt > 0 ? Math.min(dt, 0.1) : 0;
    state.time += stepDt;

    const p = state.player;
    if (!p || !p.walking || stepDt === 0) {
      return false;
    }

    const dx = p.targetX - p.x;
    const dy = p.targetY - p.y;
    const dist = Math.hypot(dx, dy);
    const maxStep = C.MOVEMENT.PLAYER_SPEED * stepDt;

    if (dist <= C.MOVEMENT.ARRIVE_EPSILON || dist <= maxStep) {
      p.x = p.targetX;
      p.y = p.targetY;
      p.walking = false;
      p.walkPhase = 0;
      const action = p.pendingAction;
      p.pendingAction = null;
      if (typeof action === 'function') {
        action();
      }
      if (global.INPUT && typeof global.INPUT.refreshHover === 'function') {
        global.INPUT.refreshHover();
      }
      return true;
    }

    const ux = dx / dist;
    const uy = dy / dist;
    p.x += ux * maxStep;
    p.y += uy * maxStep;
    if (Math.abs(dx) > 1) {
      p.facing = dx >= 0 ? 1 : -1;
    }
    p.walkPhase += stepDt * 9.5;
    return false;
  }

  function renderFrame(t, hoveredOverride) {
    if (!ctx || typeof global.render !== 'function') {
      return;
    }
    const frameTime = typeof t === 'number' ? t : (state ? state.time : 0);
    const hoveredId = hoveredOverride !== undefined
      ? hoveredOverride
      : (global.INPUT && typeof global.INPUT.getHoveredId === 'function'
        ? global.INPUT.getHoveredId()
        : (state ? state.hoveredHotspot : null));

    global.render(ctx, state, frameTime, hoveredId);
  }

  function tick(timestamp) {
    if (!running) {
      return;
    }
    const dt = lastTimestamp === null ? 0 : Math.max(0, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    updateMovement(dt);
    renderFrame(state.time);

    rafId = global.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (running || !ctx) {
      return;
    }
    running = true;
    lastTimestamp = null;
    rafId = global.requestAnimationFrame(tick);
  }

  function stopLoop() {
    running = false;
    if (rafId !== null && typeof global.cancelAnimationFrame === 'function') {
      global.cancelAnimationFrame(rafId);
    }
    rafId = null;
    lastTimestamp = null;
  }

  function onKeyDown(evt) {
    if (!state || !W) {
      return;
    }
    if (evt.metaKey || evt.ctrlKey || evt.altKey) {
      return;
    }
    const tag = evt.target && evt.target.tagName ? evt.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }

    // Space / Enter advances active dialogue
    if (evt.code === 'Space' || evt.key === ' ' || evt.key === 'Enter') {
      if (W.isDialogueActive()) {
        evt.preventDefault();
        W.nextDialogue();
        if (global.INPUT && typeof global.INPUT.refreshHover === 'function') {
          global.INPUT.refreshHover();
        }
      }
      return;
    }

    // Number keys 1-5 select/deselect inventory slots
    if (evt.key >= '1' && evt.key <= '5') {
      const idx = parseInt(evt.key, 10) - 1;
      const itemId = state.inventory[idx];
      if (itemId) {
        evt.preventDefault();
        W.selectItem(itemId);
        if (global.INPUT && typeof global.INPUT.refreshHover === 'function') {
          global.INPUT.refreshHover();
        }
      }
      return;
    }

    // Escape puts away the currently selected item
    if (evt.key === 'Escape' && state.selectedItem) {
      evt.preventDefault();
      W.selectItem(null);
      if (global.INPUT && typeof global.INPUT.refreshHover === 'function') {
        global.INPUT.refreshHover();
      }
    }
  }

  const GAME = Object.freeze({
    canvas: canvas,
    ctx: ctx,
    state: state,
    isShotMode: isShotMode,
    activeShot: activeShot,
    walkTo: walkToTarget,
    updateMovement: updateMovement,
    renderFrame: renderFrame,
    startLoop: startLoop,
    stopLoop: stopLoop
  });

  global.GAME = GAME;
  global.walkToTarget = walkToTarget;

  // Normal interactive boot (skipped when ?shot=NAME is present so shots.js renders a single static frame)
  if (!isShotMode && canvas && ctx) {
    if (global.INPUT && typeof global.INPUT.init === 'function') {
      global.INPUT.init({
        canvas: canvas,
        tip: tip,
        stage: stage,
        state: state,
        walkTo: walkToTarget
      });
    }
    global.addEventListener('keydown', onKeyDown);
    startLoop();
  }
})(typeof window !== 'undefined' ? window : globalThis);
