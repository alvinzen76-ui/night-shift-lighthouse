/* Night Shift Lighthouse & Lost-and-Found — Pointer & Inventory Input */
/* Classic browser script (no ES modules). Depends on CONFIG, WORLD, RENDER. */

(function initInputModule(global) {
  'use strict';

  const C = global.CONFIG;
  const L = C.LAYOUT;

  let canvasEl = null;
  let tipEl = null;
  let stageEl = null;
  let stateRef = null;
  let walkToFn = null;
  let bound = false;

  let hoveredHotspotId = null;
  let hoveredSlotIdx = -1;

  const lastPointer = {
    inside: false,
    x: 0,
    y: 0,
    clientX: 0,
    clientY: 0
  };

  function getState() {
    return stateRef || (global.GAME && global.GAME.state) || (global.WORLD && global.WORLD.STATE) || global.STATE;
  }

  function getWalkFn() {
    if (typeof walkToFn === 'function') {
      return walkToFn;
    }
    if (global.GAME && typeof global.GAME.walkTo === 'function') {
      return global.GAME.walkTo;
    }
    if (global.WORLD && typeof global.WORLD.walkTo === 'function') {
      return global.WORLD.walkTo;
    }
    return null;
  }

  function getSlotRect(index) {
    if (typeof global.getInventorySlotRect === 'function') {
      return global.getInventorySlotRect(index);
    }
    return {
      x: L.INV_START_X + index * (L.INV_SLOT_SIZE + L.INV_SLOT_GAP),
      y: L.INV_SLOT_Y,
      w: L.INV_SLOT_SIZE,
      h: L.INV_SLOT_SIZE
    };
  }

  function getInventorySlotAt(x, y) {
    for (let i = 0; i < L.INV_MAX_SLOTS; i++) {
      const rect = getSlotRect(i);
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        return i;
      }
    }
    return -1;
  }

  function toGamePoint(clientX, clientY) {
    if (!canvasEl) {
      return { x: 0, y: 0 };
    }
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { x: 0, y: 0 };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * C.WIDTH,
      y: ((clientY - rect.top) / rect.height) * C.HEIGHT
    };
  }

  function setCursor(kind) {
    if (!canvasEl) {
      return;
    }
    canvasEl.style.cursor = kind === 'pointer' ? 'pointer' : 'default';
  }

  function showTooltip(text, clientX, clientY) {
    if (!tipEl || !text) {
      hideTooltip();
      return;
    }
    const host = stageEl || canvasEl;
    if (!host) {
      return;
    }
    const rect = host.getBoundingClientRect();
    tipEl.textContent = text;
    tipEl.classList.add('visible');

    const tipW = tipEl.offsetWidth || 120;
    const tipH = tipEl.offsetHeight || 28;
    const halfW = tipW * 0.5;

    const rawLeft = clientX - rect.left;
    const rawTop = clientY - rect.top;

    const clampedLeft = Math.max(halfW + 10, Math.min(rect.width - halfW - 10, rawLeft));
    const clampedTop = Math.max(tipH * 1.4 + 6, Math.min(rect.height - 8, rawTop));

    tipEl.style.left = clampedLeft.toFixed(1) + 'px';
    tipEl.style.top = clampedTop.toFixed(1) + 'px';
  }

  function hideTooltip() {
    if (tipEl) {
      tipEl.classList.remove('visible');
      tipEl.textContent = '';
    }
  }

  function faceHotspot(state, hotspot) {
    if (!state || !state.player || !hotspot) {
      return;
    }
    const centerX = hotspot.x + hotspot.w * 0.5;
    const dx = centerX - state.player.x;
    if (Math.abs(dx) > 4) {
      state.player.facing = dx >= 0 ? 1 : -1;
    }
  }

  function refreshHover() {
    const state = getState();
    if (!state || !lastPointer.inside) {
      hoveredHotspotId = null;
      hoveredSlotIdx = -1;
      if (state) {
        state.hoveredHotspot = null;
        state.hoveredSlot = -1;
      }
      hideTooltip();
      setCursor('default');
      return;
    }

    if (global.WORLD && global.WORLD.isDialogueActive()) {
      hoveredHotspotId = null;
      hoveredSlotIdx = -1;
      state.hoveredHotspot = null;
      state.hoveredSlot = -1;
      hideTooltip();
      setCursor('default');
      return;
    }

    const x = lastPointer.x;
    const y = lastPointer.y;

    const slotIdx = getInventorySlotAt(x, y);
    if (slotIdx >= 0 && state.inventory && state.inventory[slotIdx]) {
      const itemId = state.inventory[slotIdx];
      const meta = global.WORLD ? global.WORLD.getItemMeta(itemId) : C.ITEMS[itemId];
      hoveredHotspotId = null;
      hoveredSlotIdx = slotIdx;
      state.hoveredHotspot = null;
      state.hoveredSlot = slotIdx;
      setCursor('pointer');
      if (meta) {
        const suffix = state.selectedItem === itemId ? ' (Selected)' : '';
        showTooltip(meta.name + suffix, lastPointer.clientX, lastPointer.clientY);
      } else {
        hideTooltip();
      }
      return;
    }

    hoveredSlotIdx = -1;
    state.hoveredSlot = -1;

    if (y < L.PLAY_HEIGHT && global.WORLD) {
      const hotspot = global.WORLD.getHotspotAt(x, y, state.scene);
      if (hotspot) {
        hoveredHotspotId = hotspot.id;
        state.hoveredHotspot = hotspot.id;
        setCursor('pointer');
        showTooltip(global.WORLD.getHotspotLabel(hotspot), lastPointer.clientX, lastPointer.clientY);
        return;
      }
    }

    hoveredHotspotId = null;
    state.hoveredHotspot = null;
    hideTooltip();
    setCursor('default');
  }

  function onMouseMove(evt) {
    const pt = toGamePoint(evt.clientX, evt.clientY);
    lastPointer.inside = true;
    lastPointer.x = pt.x;
    lastPointer.y = pt.y;
    lastPointer.clientX = evt.clientX;
    lastPointer.clientY = evt.clientY;
    refreshHover();
  }

  function onMouseLeave() {
    lastPointer.inside = false;
    hoveredHotspotId = null;
    hoveredSlotIdx = -1;
    const state = getState();
    if (state) {
      state.hoveredHotspot = null;
      state.hoveredSlot = -1;
    }
    hideTooltip();
    setCursor('default');
  }

  function onClick(evt) {
    if (evt.button !== 0) {
      return;
    }
    const state = getState();
    const W = global.WORLD;
    if (!state || !W) {
      return;
    }

    if (canvasEl && typeof canvasEl.focus === 'function') {
      try {
        canvasEl.focus({ preventScroll: true });
      } catch (_err) {
        canvasEl.focus();
      }
    }

    const pt = toGamePoint(evt.clientX, evt.clientY);
    lastPointer.inside = true;
    lastPointer.x = pt.x;
    lastPointer.y = pt.y;
    lastPointer.clientX = evt.clientX;
    lastPointer.clientY = evt.clientY;

    // 1. Advance active dialogue
    if (W.isDialogueActive()) {
      W.nextDialogue();
      refreshHover();
      return;
    }

    // 2. Inventory slot click (bottom strip): select or deselect item
    const slotIdx = getInventorySlotAt(pt.x, pt.y);
    if (slotIdx >= 0) {
      const itemId = state.inventory[slotIdx];
      W.selectItem(itemId || null);
      refreshHover();
      return;
    }

    // Ignore non-slot clicks inside bottom HUD strip (put away selected item if any)
    if (pt.y >= L.HUD_Y) {
      if (state.selectedItem) {
        W.selectItem(null);
      }
      refreshHover();
      return;
    }

    // 3. Scene hotspot click
    const hotspot = W.getHotspotAt(pt.x, pt.y, state.scene);
    if (state.selectedItem && hotspot) {
      state.player.walking = false;
      state.player.walkPhase = 0;
      state.player.pendingAction = null;
      faceHotspot(state, hotspot);
      W.useItemOnHotspot(state.selectedItem, hotspot.id);
      refreshHover();
      return;
    }

    const walk = getWalkFn();
    if (hotspot) {
      const targetX = typeof hotspot.walkX === 'number' ? hotspot.walkX : hotspot.x + hotspot.w * 0.5;
      const targetY = typeof hotspot.walkY === 'number' ? hotspot.walkY : state.player.y;
      const onArrive = function arriveAtHotspot() {
        faceHotspot(state, hotspot);
        W.interactWithHotspot(hotspot.id);
        refreshHover();
      };
      if (walk) {
        walk(targetX, targetY, onArrive);
      } else {
        onArrive();
      }
      refreshHover();
      return;
    }

    // 4. Clicked open ground: deselect any held item and walk toward clicked point
    if (state.selectedItem) {
      W.selectItem(null);
    }
    if (walk) {
      walk(pt.x, pt.y, null);
    }
    refreshHover();
  }

  function onContextMenu(evt) {
    const state = getState();
    if (state && state.selectedItem && global.WORLD) {
      evt.preventDefault();
      global.WORLD.selectItem(null);
      refreshHover();
    }
  }

  function destroy() {
    if (bound && canvasEl) {
      canvasEl.removeEventListener('mousemove', onMouseMove);
      canvasEl.removeEventListener('mouseleave', onMouseLeave);
      canvasEl.removeEventListener('click', onClick);
      canvasEl.removeEventListener('contextmenu', onContextMenu);
    }
    bound = false;
    hideTooltip();
    setCursor('default');
  }

  function init(options) {
    destroy();
    const opts = options || {};
    canvasEl = opts.canvas || (typeof document !== 'undefined' ? document.getElementById('game') : null);
    tipEl = opts.tip || (typeof document !== 'undefined' ? document.getElementById('tip') : null);
    stageEl = opts.stage || (typeof document !== 'undefined' ? document.getElementById('stage') : null);
    stateRef = opts.state || null;
    walkToFn = typeof opts.walkTo === 'function' ? opts.walkTo : null;

    if (!canvasEl) {
      return false;
    }

    canvasEl.addEventListener('mousemove', onMouseMove);
    canvasEl.addEventListener('mouseleave', onMouseLeave);
    canvasEl.addEventListener('click', onClick);
    canvasEl.addEventListener('contextmenu', onContextMenu);
    bound = true;
    setCursor('default');
    return true;
  }

  const INPUT = Object.freeze({
    init: init,
    destroy: destroy,
    refreshHover: refreshHover,
    hideTooltip: hideTooltip,
    getInventorySlotAt: getInventorySlotAt,
    getHoveredId: function getHoveredId() {
      return hoveredHotspotId;
    },
    getHoveredSlot: function getHoveredSlot() {
      return hoveredSlotIdx;
    },
    getPointer: function getPointer() {
      return {
        inside: lastPointer.inside,
        x: lastPointer.x,
        y: lastPointer.y
      };
    }
  });

  global.INPUT = INPUT;
  global.initInput = init;
})(typeof window !== 'undefined' ? window : globalThis);
