/* Night Shift Lighthouse & Lost-and-Found — Game State, Hotspots & Puzzle Logic */
/* Classic browser script (no ES modules). Depends on global CONFIG from src/config.js. */

(function initWorldModule(global) {
  'use strict';

  const C = global.CONFIG;

  const HOTSPOTS = Object.freeze({
    cliff: Object.freeze([
      Object.freeze({
        id: 'wooden_crate',
        label: 'Wooden Crate',
        x: 170,
        y: 442,
        w: 152,
        h: 112,
        walkX: 356,
        walkY: 542,
        cursor: 'inspect',
        kind: 'prop'
      }),
      Object.freeze({
        id: 'talking_mailbox',
        label: 'Talking Mailbox',
        x: 560,
        y: 392,
        w: 108,
        h: 156,
        walkX: 520,
        walkY: 542,
        cursor: 'talk',
        kind: 'npc'
      }),
      Object.freeze({
        id: 'tower_door',
        label: 'Tower Door',
        x: 892,
        y: 368,
        w: 116,
        h: 162,
        walkX: 950,
        walkY: 540,
        cursor: 'door',
        kind: 'door'
      }),
      Object.freeze({
        id: 'beacon_top',
        label: 'Lantern Gallery',
        x: 860,
        y: 42,
        w: 180,
        h: 128,
        walkX: 820,
        walkY: 530,
        cursor: 'inspect',
        kind: 'view'
      })
    ]),

    room: Object.freeze([
      Object.freeze({
        id: 'exit_door',
        label: 'Exit Door',
        x: 88,
        y: 312,
        w: 128,
        h: 224,
        walkX: 256,
        walkY: 540,
        cursor: 'door',
        kind: 'door'
      }),
      Object.freeze({
        id: 'storm_window',
        label: 'Storm Window',
        x: 254,
        y: 96,
        w: 236,
        h: 230,
        walkX: 372,
        walkY: 536,
        cursor: 'inspect',
        kind: 'view'
      }),
      Object.freeze({
        id: 'lamp_apparatus',
        label: 'Lamp Apparatus',
        x: 538,
        y: 128,
        w: 224,
        h: 392,
        walkX: 492,
        walkY: 542,
        cursor: 'use',
        kind: 'prop'
      }),
      Object.freeze({
        id: 'work_table',
        label: 'Work Table',
        x: 876,
        y: 368,
        w: 264,
        h: 168,
        walkX: 836,
        walkY: 542,
        cursor: 'inspect',
        kind: 'prop'
      })
    ])
  });

  const SCENES = Object.freeze({
    cliff: Object.freeze({
      id: 'cliff',
      name: 'Cape Lantern Cliff',
      walkBounds: Object.freeze({ minX: 140, maxX: 1090, minY: 492, maxY: 572 }),
      spawn: Object.freeze({
        default: Object.freeze({ x: 440, y: 540, facing: 1 }),
        fromRoom: Object.freeze({ x: 840, y: 540, facing: -1 })
      }),
      hotspots: HOTSPOTS.cliff
    }),

    room: Object.freeze({
      id: 'room',
      name: 'Lighthouse Lamp Room',
      walkBounds: Object.freeze({ minX: 180, maxX: 1090, minY: 500, maxY: 572 }),
      spawn: Object.freeze({
        default: Object.freeze({ x: 310, y: 542, facing: 1 }),
        fromCliff: Object.freeze({ x: 310, y: 542, facing: 1 })
      }),
      hotspots: HOTSPOTS.room
    })
  });

  function createInitialFlags() {
    return {
      crateOpened: false,
      hasLens: false,
      hasLetter: false,
      letterReturned: false,
      hasWick: false,
      lensFitted: false,
      oilFilled: false,
      wickFitted: false,
      lampLit: false,
      talkedMailboxFirst: false,
      endingShown: false
    };
  }

  function createInitialState() {
    const startSpawn = SCENES.cliff.spawn.default;
    return {
      scene: 'cliff',
      player: {
        x: startSpawn.x,
        y: startSpawn.y,
        targetX: startSpawn.x,
        targetY: startSpawn.y,
        facing: startSpawn.facing,
        walking: false,
        walkPhase: 0,
        pendingAction: null
      },
      inventory: C.STARTING_INVENTORY.slice(),
      selectedItem: null,
      hoveredHotspot: null,
      hoveredSlot: -1,
      flags: createInitialFlags(),
      mailboxTalksBeforeLetter: 0,
      visitedRoom: false,
      dialogueQueue: [],
      currentDialogue: null,
      time: 0
    };
  }

  const STATE = createInitialState();

  function resetWorld(options) {
    const fresh = createInitialState();
    STATE.scene = fresh.scene;
    STATE.player.x = fresh.player.x;
    STATE.player.y = fresh.player.y;
    STATE.player.targetX = fresh.player.targetX;
    STATE.player.targetY = fresh.player.targetY;
    STATE.player.facing = fresh.player.facing;
    STATE.player.walking = fresh.player.walking;
    STATE.player.walkPhase = fresh.player.walkPhase;
    STATE.player.pendingAction = null;
    STATE.inventory.length = 0;
    for (let i = 0; i < fresh.inventory.length; i++) {
      STATE.inventory.push(fresh.inventory[i]);
    }
    STATE.selectedItem = null;
    STATE.hoveredHotspot = null;
    STATE.hoveredSlot = -1;
    const flagKeys = Object.keys(fresh.flags);
    for (let i = 0; i < flagKeys.length; i++) {
      const key = flagKeys[i];
      STATE.flags[key] = fresh.flags[key];
    }
    STATE.mailboxTalksBeforeLetter = 0;
    STATE.visitedRoom = false;
    STATE.dialogueQueue.length = 0;
    STATE.currentDialogue = null;
    STATE.time = 0;

    if (options && options.playIntro) {
      startIntro();
    }
    return STATE;
  }

  // ---------------------------------------------------------------------------
  // Dialogue Queue
  // ---------------------------------------------------------------------------

  function normalizeDialogueLines(lines, defaultSpeaker) {
    const fallbackSpeaker = defaultSpeaker || C.SPEAKERS.KEEPER;
    const list = Array.isArray(lines) ? lines : (lines ? [lines] : []);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (typeof entry === 'string') {
        const text = entry.trim();
        if (text) {
          out.push({ speaker: fallbackSpeaker, text: text });
        }
      } else if (entry && typeof entry.text === 'string') {
        const text = entry.text.trim();
        if (text) {
          out.push({
            speaker: entry.speaker || fallbackSpeaker,
            text: text
          });
        }
      }
    }
    return out;
  }

  function say(lines, defaultSpeaker) {
    const normalized = normalizeDialogueLines(lines, defaultSpeaker);
    if (normalized.length === 0) {
      return STATE.currentDialogue;
    }
    for (let i = 0; i < normalized.length; i++) {
      STATE.dialogueQueue.push(normalized[i]);
    }
    STATE.currentDialogue = STATE.dialogueQueue[0] || null;
    return STATE.currentDialogue;
  }

  function nextDialogue() {
    if (STATE.dialogueQueue.length > 0) {
      STATE.dialogueQueue.shift();
    }
    STATE.currentDialogue = STATE.dialogueQueue.length > 0 ? STATE.dialogueQueue[0] : null;
    return STATE.currentDialogue;
  }

  function clearDialogue() {
    STATE.dialogueQueue.length = 0;
    STATE.currentDialogue = null;
  }

  function getCurrentDialogue() {
    return STATE.currentDialogue;
  }

  function isDialogueActive() {
    return STATE.currentDialogue !== null;
  }

  function startIntro() {
    if (!isDialogueActive()) {
      say(C.DIALOGUE.INTRO);
    }
  }

  // ---------------------------------------------------------------------------
  // Inventory Helpers
  // ---------------------------------------------------------------------------

  function hasItem(itemId) {
    return STATE.inventory.indexOf(itemId) !== -1;
  }

  function addItem(itemId) {
    if (!C.ITEMS[itemId] || hasItem(itemId)) {
      return false;
    }
    STATE.inventory.push(itemId);
    return true;
  }

  function removeItem(itemId) {
    const idx = STATE.inventory.indexOf(itemId);
    if (idx === -1) {
      return false;
    }
    STATE.inventory.splice(idx, 1);
    if (STATE.selectedItem === itemId) {
      STATE.selectedItem = null;
    }
    return true;
  }

  function selectItem(itemId) {
    if (!itemId) {
      STATE.selectedItem = null;
      return null;
    }
    if (!hasItem(itemId)) {
      return STATE.selectedItem;
    }
    STATE.selectedItem = STATE.selectedItem === itemId ? null : itemId;
    return STATE.selectedItem;
  }

  function getItemMeta(itemId) {
    return C.ITEMS[itemId] || null;
  }

  // ---------------------------------------------------------------------------
  // Scene, Hotspots & Movement Helpers
  // ---------------------------------------------------------------------------

  function getCurrentScene() {
    return SCENES[STATE.scene] || SCENES.cliff;
  }

  function getSceneHotspots(sceneId) {
    const id = sceneId || STATE.scene;
    return HOTSPOTS[id] || [];
  }

  function getHotspotById(hotspotId, sceneId) {
    const list = getSceneHotspots(sceneId);
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === hotspotId) {
        return list[i];
      }
    }
    return null;
  }

  function getHotspotAt(x, y, sceneId) {
    const list = getSceneHotspots(sceneId);
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        return h;
      }
    }
    return null;
  }

  function getHotspotLabel(hotspot) {
    if (!hotspot) {
      return '';
    }
    let baseLabel = hotspot.label;
    if (hotspot.id === 'wooden_crate' && STATE.flags.crateOpened) {
      baseLabel = 'Wooden Crate (Open)';
    } else if (hotspot.id === 'lamp_apparatus' && STATE.flags.lampLit) {
      baseLabel = 'Lamp Apparatus (Lit)';
    } else if (hotspot.id === 'beacon_top' && STATE.flags.lampLit) {
      baseLabel = 'Lantern Gallery (Lit)';
    }

    if (STATE.selectedItem) {
      const meta = getItemMeta(STATE.selectedItem);
      if (meta) {
        return 'Use ' + meta.name + ' on ' + baseLabel;
      }
    }
    return baseLabel;
  }

  function getHotspotCursor(hotspot) {
    if (!hotspot) {
      return STATE.selectedItem ? 'use' : 'default';
    }
    if (STATE.selectedItem) {
      return 'use';
    }
    return hotspot.cursor || 'pointer';
  }

  function clampToWalkBounds(x, y, sceneId) {
    const scene = SCENES[sceneId || STATE.scene] || SCENES.cliff;
    const b = scene.walkBounds;
    return {
      x: Math.max(b.minX, Math.min(b.maxX, x)),
      y: Math.max(b.minY, Math.min(b.maxY, y))
    };
  }

  function walkTo(x, y, onArrive) {
    const target = clampToWalkBounds(x, y, STATE.scene);
    const dx = target.x - STATE.player.x;
    const dy = target.y - STATE.player.y;
    const dist = Math.hypot(dx, dy);

    if (Math.abs(dx) > 1) {
      STATE.player.facing = dx >= 0 ? 1 : -1;
    }

    if (dist <= C.MOVEMENT.ARRIVE_EPSILON) {
      STATE.player.x = target.x;
      STATE.player.y = target.y;
      STATE.player.targetX = target.x;
      STATE.player.targetY = target.y;
      STATE.player.walking = false;
      STATE.player.walkPhase = 0;
      STATE.player.pendingAction = null;
      if (typeof onArrive === 'function') {
        onArrive();
      }
      return true;
    }

    STATE.player.targetX = target.x;
    STATE.player.targetY = target.y;
    STATE.player.walking = true;
    STATE.player.pendingAction = typeof onArrive === 'function' ? onArrive : null;
    return false;
  }

  function updatePlayer(dt) {
    const stepDt = typeof dt === 'number' && dt > 0 ? Math.min(dt, 0.1) : 0;
    STATE.time += stepDt;

    if (!STATE.player.walking || stepDt === 0) {
      return false;
    }

    const dx = STATE.player.targetX - STATE.player.x;
    const dy = STATE.player.targetY - STATE.player.y;
    const dist = Math.hypot(dx, dy);
    const maxStep = C.MOVEMENT.PLAYER_SPEED * stepDt;

    if (dist <= C.MOVEMENT.ARRIVE_EPSILON || dist <= maxStep) {
      STATE.player.x = STATE.player.targetX;
      STATE.player.y = STATE.player.targetY;
      STATE.player.walking = false;
      STATE.player.walkPhase = 0;
      const action = STATE.player.pendingAction;
      STATE.player.pendingAction = null;
      if (typeof action === 'function') {
        action();
      }
      return true;
    }

    const ux = dx / dist;
    const uy = dy / dist;
    STATE.player.x += ux * maxStep;
    STATE.player.y += uy * maxStep;
    if (Math.abs(dx) > 1) {
      STATE.player.facing = dx >= 0 ? 1 : -1;
    }
    STATE.player.walkPhase += stepDt * 9.5;
    return false;
  }

  function changeScene(targetScene, spawnKey, options) {
    const scene = SCENES[targetScene];
    if (!scene) {
      return false;
    }
    const prevScene = STATE.scene;
    let resolvedKey = spawnKey;
    if (!resolvedKey) {
      if (targetScene === 'room' && prevScene === 'cliff') {
        resolvedKey = 'fromCliff';
      } else if (targetScene === 'cliff' && prevScene === 'room') {
        resolvedKey = 'fromRoom';
      } else {
        resolvedKey = 'default';
      }
    }
    const spawn = scene.spawn[resolvedKey] || scene.spawn.default;

    STATE.scene = targetScene;
    STATE.player.x = spawn.x;
    STATE.player.y = spawn.y;
    STATE.player.targetX = spawn.x;
    STATE.player.targetY = spawn.y;
    STATE.player.facing = spawn.facing;
    STATE.player.walking = false;
    STATE.player.walkPhase = 0;
    STATE.player.pendingAction = null;
    STATE.hoveredHotspot = null;

    const silent = Boolean(options && options.silent);
    if (targetScene === 'room' && !STATE.visitedRoom) {
      STATE.visitedRoom = true;
      if (!silent) {
        say(C.DIALOGUE.ROOM.FIRST_ENTER);
      }
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Puzzle Logic
  // ---------------------------------------------------------------------------

  function useKeyOnCrate() {
    if (STATE.flags.crateOpened) {
      say(C.DIALOGUE.CRATE.ALREADY_OPEN);
      return false;
    }
    if (!hasItem('brass_key')) {
      say('The salt-crusted padlock will not budge without the harbor brass key.', C.SPEAKERS.KEEPER);
      return false;
    }

    removeItem('brass_key');
    STATE.flags.crateOpened = true;
    STATE.flags.hasLens = true;
    STATE.flags.hasLetter = true;
    addItem('lens');
    addItem('lost_letter');
    say(C.DIALOGUE.CRATE.OPEN_WITH_KEY);
    return true;
  }

  function talkMailbox(deliverIfHolding) {
    if (STATE.flags.letterReturned) {
      if (STATE.flags.lampLit) {
        say(C.DIALOGUE.MAILBOX.AFTER_LAMP_LIT);
        return 'after_lamp_lit';
      }
      say(C.DIALOGUE.MAILBOX.AFTER_LETTER_UNLIT);
      return 'after_letter';
    }

    const carryingLetter = STATE.flags.hasLetter || hasItem('lost_letter');
    if (carryingLetter) {
      if (deliverIfHolding === false) {
        say(C.DIALOGUE.MAILBOX.HINT_HOLDING_LETTER);
        return 'hint_letter';
      }

      removeItem('lost_letter');
      STATE.flags.hasLetter = true;
      STATE.flags.letterReturned = true;
      STATE.flags.hasWick = true;
      addItem('wick');

      if (STATE.flags.talkedMailboxFirst) {
        say(C.DIALOGUE.MAILBOX.GIVE_LETTER_KNOCKED_FIRST);
        return 'delivered_after_knock';
      }
      say(C.DIALOGUE.MAILBOX.GIVE_LETTER_SURPRISED);
      return 'delivered_surprised';
    }

    if (!STATE.flags.talkedMailboxFirst) {
      STATE.flags.talkedMailboxFirst = true;
      STATE.mailboxTalksBeforeLetter = 1;
      say(C.DIALOGUE.MAILBOX.FIRST_KNOCK);
      return 'first_knock';
    }

    STATE.mailboxTalksBeforeLetter += 1;
    say(C.DIALOGUE.MAILBOX.REPEAT_BEFORE_LETTER);
    return 'repeat_before_letter';
  }

  function fitLens() {
    if (STATE.flags.lampLit) {
      say(C.DIALOGUE.WRONG_USE.ALREADY_LIT, C.SPEAKERS.KEEPER);
      return false;
    }
    if (STATE.flags.lensFitted) {
      say('The Fresnel lens is already seated and clamped securely in the brass cradle.', C.SPEAKERS.KEEPER);
      return false;
    }
    if (!hasItem('lens')) {
      say('The brass prism cradle is empty. I need to recover the spare Fresnel lens first.', C.SPEAKERS.KEEPER);
      return false;
    }

    removeItem('lens');
    STATE.flags.hasLens = true;
    STATE.flags.lensFitted = true;
    say(C.DIALOGUE.ROOM.FIT_LENS);
    return true;
  }

  function pourOil() {
    if (STATE.flags.lampLit) {
      say(C.DIALOGUE.WRONG_USE.ALREADY_LIT, C.SPEAKERS.KEEPER);
      return false;
    }
    if (STATE.flags.oilFilled) {
      say('The brass oil reservoir is already filled to the brim.', C.SPEAKERS.KEEPER);
      return false;
    }
    if (!hasItem('oil_can')) {
      say('The reservoir is dry, and I do not have my oil can ready to fill it.', C.SPEAKERS.KEEPER);
      return false;
    }

    removeItem('oil_can');
    STATE.flags.oilFilled = true;
    say(C.DIALOGUE.ROOM.POUR_OIL);
    return true;
  }

  function fitWick() {
    if (STATE.flags.lampLit) {
      say(C.DIALOGUE.WRONG_USE.ALREADY_LIT, C.SPEAKERS.KEEPER);
      return false;
    }
    if (STATE.flags.wickFitted) {
      say('The dry braided wick is already threaded neatly through the burner collar.', C.SPEAKERS.KEEPER);
      return false;
    }
    if (!hasItem('wick')) {
      say('The burner collar has no wick. I still need to track down a dry braided wick.', C.SPEAKERS.KEEPER);
      return false;
    }

    removeItem('wick');
    STATE.flags.hasWick = true;
    STATE.flags.wickFitted = true;
    say(C.DIALOGUE.ROOM.FIT_WICK);
    return true;
  }

  function getMissingLampParts() {
    const missing = [];
    if (!STATE.flags.lensFitted) {
      missing.push('lens');
    }
    if (!STATE.flags.oilFilled) {
      missing.push('oil');
    }
    if (!STATE.flags.wickFitted) {
      missing.push('wick');
    }
    return missing;
  }

  function getLampProgress() {
    const fittedCount =
      (STATE.flags.lensFitted ? 1 : 0) +
      (STATE.flags.oilFilled ? 1 : 0) +
      (STATE.flags.wickFitted ? 1 : 0);
    return {
      lensFitted: STATE.flags.lensFitted,
      oilFilled: STATE.flags.oilFilled,
      wickFitted: STATE.flags.wickFitted,
      fittedCount: fittedCount,
      readyToLight: fittedCount === 3 && !STATE.flags.lampLit,
      lampLit: STATE.flags.lampLit
    };
  }

  function formatMissingPartsList(missingIds) {
    const labels = {
      lens: 'the Fresnel lens',
      oil: 'lamp oil',
      wick: 'a dry braided wick'
    };
    const names = [];
    for (let i = 0; i < missingIds.length; i++) {
      names.push(labels[missingIds[i]] || missingIds[i]);
    }
    if (names.length === 1) {
      return names[0];
    }
    if (names.length === 2) {
      return names[0] + ' and ' + names[1];
    }
    return names[0] + ', ' + names[1] + ', and ' + names[2];
  }

  function tryLightLamp() {
    if (STATE.flags.lampLit) {
      if (!STATE.flags.endingShown) {
        STATE.flags.endingShown = true;
        say(C.DIALOGUE.ROOM.ENDING);
        return true;
      }
      say(C.DIALOGUE.ROOM.LAMP_LIT_INSPECT);
      return false;
    }

    const missing = getMissingLampParts();
    if (missing.length > 0) {
      const listText = formatMissingPartsList(missing);
      let line;
      if (missing.length === 3) {
        line = 'No spark yet—the lamp apparatus still needs ' + listText + '.';
      } else if (missing.length === 2) {
        line = 'Almost ready, but the lamp apparatus still needs ' + listText + '.';
      } else {
        line = 'Just one piece left before I strike the flint: the lamp apparatus still needs ' + listText + '.';
      }
      say(line, C.SPEAKERS.KEEPER);
      return false;
    }

    STATE.flags.lampLit = true;
    STATE.flags.endingShown = true;
    STATE.selectedItem = null;
    say(C.DIALOGUE.ROOM.ENDING);
    return true;
  }

  function inspectWorkTable() {
    if (STATE.flags.lampLit) {
      say(
        'My shift logbook lies open beside the flint striker: "Beacon relit through the gale. Coast clear until dawn."',
        C.SPEAKERS.KEEPER
      );
      return;
    }
    const statusParts = [
      'Fresnel lens ' + (STATE.flags.lensFitted ? '(fitted)' : '(missing)'),
      'oil reservoir ' + (STATE.flags.oilFilled ? '(filled)' : '(empty)'),
      'braided wick ' + (STATE.flags.wickFitted ? '(threaded)' : '(missing)')
    ];
    say(
      'Keeper’s checklist on the workbench: ' + statusParts.join(', ') + '. Use parts directly on the brass lamp apparatus.',
      C.SPEAKERS.KEEPER
    );
  }

  function useItemOnHotspot(itemId, hotspotId) {
    if (!itemId || !hasItem(itemId)) {
      return false;
    }

    const W = C.DIALOGUE.WRONG_USE;
    let handled = false;

    if (hotspotId === 'wooden_crate') {
      if (itemId === 'brass_key') {
        handled = useKeyOnCrate();
      } else if (STATE.flags.crateOpened) {
        say(C.DIALOGUE.CRATE.ALREADY_OPEN);
      } else if (itemId === 'oil_can') {
        say(W.OIL_ON_CRATE, C.SPEAKERS.KEEPER);
      } else {
        say(W.DEFAULT, C.SPEAKERS.KEEPER);
      }
    } else if (hotspotId === 'talking_mailbox') {
      if (itemId === 'lost_letter') {
        talkMailbox(true);
        handled = true;
      } else if (itemId === 'oil_can') {
        say(W.OIL_ON_MAILBOX, C.SPEAKERS.MAILBOX);
      } else if (itemId === 'brass_key') {
        say(W.KEY_ON_MAILBOX, C.SPEAKERS.MAILBOX);
      } else if (itemId === 'lens' || itemId === 'wick') {
        say(W.LAMP_PART_ON_MAILBOX, C.SPEAKERS.MAILBOX);
      } else {
        say(W.DEFAULT, C.SPEAKERS.KEEPER);
      }
    } else if (hotspotId === 'tower_door' || hotspotId === 'exit_door') {
      if (itemId === 'brass_key') {
        say(W.KEY_ON_DOOR, C.SPEAKERS.KEEPER);
      } else {
        say(W.ITEM_ON_DOOR, C.SPEAKERS.KEEPER);
      }
    } else if (hotspotId === 'lamp_apparatus') {
      if (STATE.flags.lampLit) {
        say(W.ALREADY_LIT, C.SPEAKERS.KEEPER);
      } else if (itemId === 'lens') {
        handled = fitLens();
      } else if (itemId === 'oil_can') {
        handled = pourOil();
      } else if (itemId === 'wick') {
        handled = fitWick();
      } else if (itemId === 'lost_letter') {
        say(W.LETTER_ON_LAMP, C.SPEAKERS.KEEPER);
      } else if (itemId === 'brass_key') {
        say(W.KEY_ON_LAMP, C.SPEAKERS.KEEPER);
      } else {
        say(W.DEFAULT, C.SPEAKERS.KEEPER);
      }
    } else if (hotspotId === 'work_table') {
      say(W.ITEM_ON_TABLE, C.SPEAKERS.KEEPER);
    } else {
      say(W.DEFAULT, C.SPEAKERS.KEEPER);
    }

    STATE.selectedItem = null;
    return handled;
  }

  function interactWithHotspot(hotspotId) {
    if (STATE.selectedItem) {
      return useItemOnHotspot(STATE.selectedItem, hotspotId);
    }

    switch (hotspotId) {
      case 'tower_door':
        if (STATE.flags.lampLit) {
          changeScene('room', 'fromCliff', { silent: true });
          say(C.DIALOGUE.CLIFF.TOWER_DOOR_LIT);
        } else {
          changeScene('room', 'fromCliff');
        }
        return true;

      case 'exit_door':
        changeScene('cliff', 'fromRoom');
        return true;

      case 'wooden_crate':
        if (STATE.flags.crateOpened) {
          say(C.DIALOGUE.CLIFF.CRATE_OPENED);
        } else {
          say(C.DIALOGUE.CLIFF.CRATE_LOCKED);
        }
        return true;

      case 'talking_mailbox':
        if (!STATE.flags.letterReturned && (STATE.flags.hasLetter || hasItem('lost_letter'))) {
          talkMailbox(false);
        } else {
          talkMailbox();
        }
        return true;

      case 'beacon_top':
        say(STATE.flags.lampLit ? C.DIALOGUE.CLIFF.BEACON_TOP_LIT : C.DIALOGUE.CLIFF.BEACON_TOP_DARK);
        return true;

      case 'lamp_apparatus':
        return tryLightLamp();

      case 'work_table':
        inspectWorkTable();
        return true;

      case 'storm_window':
        say(STATE.flags.lampLit ? C.DIALOGUE.ROOM.STORM_WINDOW_LIT : C.DIALOGUE.ROOM.STORM_WINDOW_DARK);
        return true;

      default:
        return false;
    }
  }

  function getObjectiveHint() {
    if (STATE.flags.lampLit) {
      return 'Beacon lit — Night Shift holds the coast until dawn.';
    }
    if (!STATE.flags.crateOpened) {
      return 'Unlock the washed-up supply crate on the cliff with the Brass Key.';
    }
    if (!STATE.flags.letterReturned) {
      return 'Deliver the Lost Letter to the Talking Mailbox for a dry wick.';
    }
    if (STATE.scene !== 'room') {
      return 'Enter the Tower Door to restore the lighthouse lamp apparatus.';
    }
    const missing = getMissingLampParts();
    if (missing.length > 0) {
      return 'Prepare the lamp apparatus: still need ' + formatMissingPartsList(missing) + '.';
    }
    return 'Click the Lamp Apparatus to strike the flint and light the beacon!';
  }

  // Expose classic-script globals on window/global scope
  const WORLD = Object.freeze({
    SCENES: SCENES,
    HOTSPOTS: HOTSPOTS,
    STATE: STATE,
    createInitialState: createInitialState,
    resetWorld: resetWorld,
    say: say,
    nextDialogue: nextDialogue,
    clearDialogue: clearDialogue,
    getCurrentDialogue: getCurrentDialogue,
    isDialogueActive: isDialogueActive,
    startIntro: startIntro,
    hasItem: hasItem,
    addItem: addItem,
    removeItem: removeItem,
    selectItem: selectItem,
    getItemMeta: getItemMeta,
    getCurrentScene: getCurrentScene,
    getSceneHotspots: getSceneHotspots,
    getHotspotById: getHotspotById,
    getHotspotAt: getHotspotAt,
    getHotspotLabel: getHotspotLabel,
    getHotspotCursor: getHotspotCursor,
    clampToWalkBounds: clampToWalkBounds,
    walkTo: walkTo,
    updatePlayer: updatePlayer,
    changeScene: changeScene,
    useKeyOnCrate: useKeyOnCrate,
    talkMailbox: talkMailbox,
    fitLens: fitLens,
    pourOil: pourOil,
    fitWick: fitWick,
    tryLightLamp: tryLightLamp,
    getMissingLampParts: getMissingLampParts,
    getLampProgress: getLampProgress,
    inspectWorkTable: inspectWorkTable,
    useItemOnHotspot: useItemOnHotspot,
    interactWithHotspot: interactWithHotspot,
    getObjectiveHint: getObjectiveHint
  });

  global.WORLD = WORLD;
  Object.assign(global, WORLD);
})(typeof window !== 'undefined' ? window : globalThis);
