/* Night Shift Lighthouse & Lost-and-Found — Deterministic Screenshot Presets */
/* Classic browser script (no ES modules). Depends on CONFIG, WORLD, RENDER, GAME. */

(function initShotsModule(global) {
  'use strict';

  const C = global.CONFIG;
  const W = global.WORLD;
  const L = C.LAYOUT;

  function setInventory(state, items) {
    state.inventory.length = 0;
    for (let i = 0; i < items.length; i++) {
      state.inventory.push(items[i]);
    }
  }

  function setPlayer(state, x, y, facing) {
    state.player.x = x;
    state.player.y = y;
    state.player.targetX = x;
    state.player.targetY = y;
    state.player.facing = facing;
    state.player.walking = false;
    state.player.walkPhase = 0;
    state.player.pendingAction = null;
  }

  function setFlags(state, overrides) {
    const keys = Object.keys(overrides);
    for (let i = 0; i < keys.length; i++) {
      state.flags[keys[i]] = overrides[keys[i]];
    }
  }

  function getContext() {
    if (global.GAME && global.GAME.ctx) {
      return global.GAME.ctx;
    }
    const canvas = typeof document !== 'undefined' ? document.getElementById('game') : null;
    return canvas ? canvas.getContext('2d') : null;
  }

  function drawCloseUseFrame(ctx, state, t, hoveredId) {
    const width = C.WIDTH;
    const height = C.HEIGHT;
    const playH = L.PLAY_HEIGHT;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // Close framing on the lamp apparatus inside the play viewport
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, playH);
    ctx.clip();

    const zoom = 1.35;
    const focusX = 620;
    const focusY = 305;
    const viewX = width * 0.5;
    const viewY = 248;

    ctx.save();
    ctx.translate(viewX, viewY);
    ctx.scale(zoom, zoom);
    ctx.translate(-focusX, -focusY);

    if (typeof global.drawRoom === 'function') {
      global.drawRoom(ctx, state, t);
    }
    if (typeof global.drawKeeper === 'function') {
      global.drawKeeper(ctx, state, t);
    }
    if (typeof global.drawHotspotHints === 'function') {
      global.drawHotspotHints(ctx, state, t, hoveredId);
    }
    ctx.restore();

    // Subtle framing vignette matching render.js
    const vig = ctx.createRadialGradient(width * 0.5, playH * 0.46, 260, width * 0.5, playH * 0.5, 740);
    vig.addColorStop(0, 'rgba(7, 13, 26, 0)');
    vig.addColorStop(1, 'rgba(6, 11, 22, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, playH);
    ctx.restore();

    // Crisp unscaled HUD: objective plaque, dialogue box, and inventory bar with oil can selected
    if (typeof global.drawHUD === 'function') {
      global.drawHUD(ctx, state, t, hoveredId);
    }
    ctx.restore();
  }

  function traceRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawCoverHotspotHints(ctx, state) {
    const ids = ['wooden_crate', 'talking_mailbox', 'tower_door'];
    const hotspots = W.getSceneHotspots('cliff');
    ctx.save();
    for (let i = 0; i < hotspots.length; i++) {
      const h = hotspots[i];
      if (ids.indexOf(h.id) === -1) {
        continue;
      }
      const cx = h.x + h.w * 0.5;
      const pillY = Math.max(28, h.y - 14);
      const label = W.getHotspotLabel(h);

      ctx.font = '600 12px "Trebuchet MS", system-ui, sans-serif';
      const padX = 10;
      const tw = ctx.measureText(label).width;
      const bw = tw + padX * 2;
      const bh = 22;
      const bx = cx - bw * 0.5;
      const by = pillY - bh * 0.5;

      ctx.fillStyle = 'rgba(10, 18, 34, 0.86)';
      ctx.strokeStyle = 'rgba(235, 179, 86, 0.82)';
      ctx.lineWidth = 1.25;
      traceRoundedRect(ctx, bx, by, bw, bh, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = C.PALETTE.creamPaper;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, pillY + 0.5);
    }
    ctx.restore();
  }

  const PRESETS = Object.freeze({
    cover: function setupCover(ctx, state) {
      state.scene = 'cliff';
      setPlayer(state, 448, 534, 1);
      setInventory(state, ['brass_key', 'oil_can']);
      state.selectedItem = null;
      state.hoveredHotspot = null;
      state.hoveredSlot = -1;
      state.time = 1.6;
      W.say(C.DIALOGUE.INTRO);

      global.render(ctx, state, state.time, null);
      drawCoverHotspotHints(ctx, state);
    },

    room: function setupRoom(ctx, state) {
      state.scene = 'room';
      state.visitedRoom = true;
      setPlayer(state, 340, 538, 1);
      setFlags(state, {
        crateOpened: true,
        hasLens: true,
        hasLetter: true,
        talkedMailboxFirst: true
      });
      setInventory(state, ['brass_key', 'oil_can', 'lens', 'lost_letter']);
      state.selectedItem = null;
      state.hoveredHotspot = 'lamp_apparatus';
      state.hoveredSlot = -1;
      state.time = 2.4;
      W.say(C.DIALOGUE.MAILBOX.GIVE_LETTER_KNOCKED_FIRST);

      global.render(ctx, state, state.time, 'lamp_apparatus');
    },

    lit: function setupLit(ctx, state) {
      state.scene = 'cliff';
      state.visitedRoom = true;
      setPlayer(state, 684, 536, 1);
      setFlags(state, {
        crateOpened: true,
        hasLens: true,
        hasLetter: true,
        letterReturned: true,
        hasWick: true,
        lensFitted: true,
        oilFilled: true,
        wickFitted: true,
        lampLit: true,
        talkedMailboxFirst: true,
        endingShown: true
      });
      setInventory(state, ['brass_key', 'oil_can', 'lens', 'lost_letter', 'wick']);
      state.selectedItem = null;
      state.hoveredHotspot = null;
      state.hoveredSlot = -1;
      state.time = 0.45;
      W.say([C.DIALOGUE.ROOM.ENDING[2]]);

      global.render(ctx, state, state.time, null);
    },

    use: function setupUse(ctx, state) {
      state.scene = 'room';
      state.visitedRoom = true;
      setPlayer(state, 492, 542, 1);
      setFlags(state, {
        crateOpened: true,
        hasLens: true,
        hasLetter: true,
        letterReturned: true,
        hasWick: true,
        lensFitted: true,
        oilFilled: false,
        wickFitted: false,
        lampLit: false,
        talkedMailboxFirst: true
      });
      setInventory(state, ['oil_can', 'wick']);
      state.selectedItem = 'oil_can';
      state.hoveredHotspot = 'lamp_apparatus';
      state.hoveredSlot = -1;
      state.time = 1.9;
      W.say([
        {
          speaker: C.SPEAKERS.KEEPER,
          text: 'Use Oil Can on Lamp Apparatus — the Fresnel lens is seated; pour clean lamp oil into the brass reservoir.'
        }
      ]);

      drawCloseUseFrame(ctx, state, state.time, 'lamp_apparatus');
    }
  });

  function applyShot(name) {
    const key = String(name || '').trim().toLowerCase();
    const preset = PRESETS[key];
    if (!preset || !W) {
      return false;
    }
    const ctx = getContext();
    if (!ctx || typeof global.render !== 'function') {
      return false;
    }

    if (global.GAME && typeof global.GAME.stopLoop === 'function') {
      global.GAME.stopLoop();
    }
    if (global.INPUT && typeof global.INPUT.hideTooltip === 'function') {
      global.INPUT.hideTooltip();
    }

    const state = W.resetWorld({ playIntro: false });
    preset(ctx, state);
    return true;
  }

  function getActiveShotName() {
    if (!global.location || typeof global.URLSearchParams !== 'function') {
      return '';
    }
    return (new global.URLSearchParams(global.location.search).get('shot') || '').trim().toLowerCase();
  }

  const SHOTS = Object.freeze({
    PRESETS: PRESETS,
    applyShot: applyShot,
    getActiveShotName: getActiveShotName
  });

  global.SHOTS = SHOTS;

  // Auto-apply only when ?shot=NAME is present; otherwise do nothing
  const requested = getActiveShotName();
  if (requested && PRESETS[requested]) {
    applyShot(requested);
  }
})(typeof window !== 'undefined' ? window : globalThis);
