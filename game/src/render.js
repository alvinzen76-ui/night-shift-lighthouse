/* Night Shift Lighthouse & Lost-and-Found — Hand-Painted Canvas Renderer */
/* Classic browser script (no ES modules). Depends on CONFIG (config.js) and WORLD (world.js). */

(function initRenderModule(global) {
  'use strict';

  const C = global.CONFIG;
  const P = C.PALETTE;
  const L = C.LAYOUT;
  const W = C.WIDTH;
  const H = C.HEIGHT;
  const PLAY_H = L.PLAY_HEIGHT;

  // ---------------------------------------------------------------------------
  // Deterministic Seeded Environment Data (via CONFIG.mulberry32)
  // ---------------------------------------------------------------------------

  const prng = (typeof global.mulberry32 === 'function' ? global.mulberry32 : C.mulberry32);

  const ENV = (function buildDeterministicEnv() {
    const rng = prng(C.SEED || 20261206);

    // Layered storm clouds across sky
    const clouds = [];
    for (let i = 0; i < 16; i++) {
      const puffs = [];
      const puffCount = 4 + Math.floor(rng() * 4);
      for (let j = 0; j < puffCount; j++) {
        puffs.push({
          ox: (j - puffCount * 0.5) * (28 + rng() * 24),
          oy: (rng() - 0.5) * 26,
          rx: 46 + rng() * 58,
          ry: 20 + rng() * 22
        });
      }
      clouds.push({
        baseX: rng() * (W + 260) - 130,
        y: 26 + rng() * 215,
        speed: 4 + rng() * 10,
        layer: i < 7 ? 0 : 1,
        alpha: 0.52 + rng() * 0.34,
        puffs: puffs
      });
    }

    // Sea wave whitecaps
    const whitecaps = [];
    for (let i = 0; i < 42; i++) {
      const depth = rng(); // 0 = near horizon, 1 = closer to cliff
      whitecaps.push({
        x: rng() * 940 - 40,
        y: 316 + depth * 172,
        w: 14 + depth * 42 + rng() * 18,
        h: 1.5 + depth * 2.4,
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 1.1,
        drift: 6 + depth * 14
      });
    }

    // Cobblestones along the cliff path
    const cobbles = [];
    for (let i = 0; i < 58; i++) {
      const t = i / 58;
      const cx = 135 + t * 980 + (rng() - 0.5) * 32;
      const cy = 516 + Math.sin(t * Math.PI * 1.4) * 14 + (rng() - 0.5) * 46;
      cobbles.push({
        x: cx,
        y: cy,
        rx: 10 + rng() * 16,
        ry: 4 + rng() * 5.5,
        rot: (rng() - 0.5) * 0.25,
        shade: rng()
      });
    }

    // Sea grass blades on cliff edge
    const grassTufts = [];
    const tuftAnchors = [
      [84, 512], [116, 496], [150, 560], [340, 488], [390, 484],
      [462, 486], [528, 490], [676, 496], [730, 486], [785, 492],
      [832, 502], [1048, 540], [1135, 536], [1204, 526], [420, 584],
      [698, 592], [902, 590]
    ];
    for (let i = 0; i < tuftAnchors.length; i++) {
      const blades = [];
      const count = 4 + Math.floor(rng() * 4);
      for (let b = 0; b < count; b++) {
        blades.push({
          ox: (b - count * 0.5) * 4.5 + (rng() - 0.5) * 3,
          h: 11 + rng() * 14,
          lean: -5 - rng() * 8,
          phase: rng() * Math.PI * 2
        });
      }
      grassTufts.push({
        x: tuftAnchors[i][0],
        y: tuftAnchors[i][1],
        blades: blades
      });
    }

    // Exterior storm rain streaks (deterministic parametric trajectories)
    const rain = [];
    for (let i = 0; i < 150; i++) {
      rain.push({
        x0: rng() * (W + 320) - 120,
        y0: rng() * (PLAY_H + 140),
        len: 18 + rng() * 28,
        speed: 440 + rng() * 260,
        alpha: 0.14 + rng() * 0.26,
        width: 0.8 + rng() * 0.9
      });
    }

    // Interior storm-window rain droplets & streaks
    const windowRain = [];
    for (let i = 0; i < 38; i++) {
      windowRain.push({
        x0: rng() * 250,
        y0: rng() * 240,
        len: 12 + rng() * 18,
        speed: 280 + rng() * 180,
        alpha: 0.18 + rng() * 0.26
      });
    }

    // Interior wood grain knots & strokes
    const woodPlanks = [];
    for (let i = 0; i < 24; i++) {
      woodPlanks.push({
        tone: (rng() - 0.5) * 0.14,
        knotX: rng(),
        knotY: 0.15 + rng() * 0.7,
        hasKnot: rng() > 0.55
      });
    }

    // Fallback deterministic grain dots if offscreen canvas is unavailable
    const fallbackGrain = [];
    for (let i = 0; i < 650; i++) {
      fallbackGrain.push({
        x: rng() * W,
        y: rng() * H,
        r: 0.6 + rng() * 1.4,
        light: rng() > 0.5,
        a: 0.02 + rng() * 0.035
      });
    }

    return {
      clouds: clouds,
      whitecaps: whitecaps,
      cobbles: cobbles,
      grassTufts: grassTufts,
      rain: rain,
      windowRain: windowRain,
      woodPlanks: woodPlanks,
      fallbackGrain: fallbackGrain
    };
  })();

  // Cached offscreen deterministic paper-grain tile (built once lazily)
  let grainPatternCanvas = null;
  let grainPatternFailed = false;

  function getGrainTile() {
    if (grainPatternCanvas || grainPatternFailed) {
      return grainPatternCanvas;
    }
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      grainPatternFailed = true;
      return null;
    }
    try {
      const tileSize = 256;
      const off = document.createElement('canvas');
      off.width = tileSize;
      off.height = tileSize;
      const gctx = off.getContext('2d');
      if (!gctx) {
        grainPatternFailed = true;
        return null;
      }

      const rng = prng((C.SEED || 20261206) ^ 0x51a7c3);
      // Soft painterly fiber speckles
      for (let i = 0; i < 1600; i++) {
        const x = rng() * tileSize;
        const y = rng() * tileSize;
        const isLight = rng() > 0.48;
        const a = 0.022 + rng() * 0.04;
        gctx.fillStyle = isLight
          ? 'rgba(243, 234, 214, ' + a.toFixed(3) + ')'
          : 'rgba(7, 13, 26, ' + (a * 1.15).toFixed(3) + ')';
        const w = 1 + rng() * 2.2;
        const h = 1 + rng() * 1.8;
        gctx.fillRect(x, y, w, h);
      }
      // Subtle warm parchment horizontal/diagonal brush fibers
      gctx.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const x = rng() * tileSize;
        const y = rng() * tileSize;
        const len = 8 + rng() * 24;
        const angle = (rng() - 0.5) * 0.35;
        gctx.strokeStyle = rng() > 0.5
          ? 'rgba(243, 234, 214, 0.028)'
          : 'rgba(12, 20, 36, 0.032)';
        gctx.beginPath();
        gctx.moveTo(x, y);
        gctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
        gctx.stroke();
      }

      grainPatternCanvas = off;
      return grainPatternCanvas;
    } catch (_err) {
      grainPatternFailed = true;
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Drawing & State Helpers
  // ---------------------------------------------------------------------------

  function resolveState(state) {
    return state || (global.WORLD && global.WORLD.STATE) || global.STATE || {
      scene: 'cliff',
      player: { x: 440, y: 540, facing: 1, walking: false, walkPhase: 0 },
      inventory: [],
      selectedItem: null,
      hoveredHotspot: null,
      hoveredSlot: -1,
      flags: {},
      dialogueQueue: [],
      currentDialogue: null,
      time: 0
    };
  }

  function resolveTime(state, t) {
    if (typeof t === 'number' && !isNaN(t)) {
      return t;
    }
    return state && typeof state.time === 'number' ? state.time : 0;
  }

  function resolveHoveredId(state, hoveredId) {
    const h = hoveredId !== undefined ? hoveredId : (state && state.hoveredHotspot);
    if (!h) {
      return null;
    }
    return typeof h === 'string' ? h : (h.id || null);
  }

  function getHotspotsForScene(sceneId) {
    if (global.HOTSPOTS && global.HOTSPOTS[sceneId]) {
      return global.HOTSPOTS[sceneId];
    }
    if (global.WORLD && typeof global.WORLD.getSceneHotspots === 'function') {
      return global.WORLD.getSceneHotspots(sceneId);
    }
    return [];
  }

  function getSceneDisplayName(sceneId) {
    if (global.SCENES && global.SCENES[sceneId] && global.SCENES[sceneId].name) {
      return global.SCENES[sceneId].name;
    }
    return sceneId === 'room' ? 'Lighthouse Lamp Room' : 'Cape Lantern Cliff';
  }

  function computeObjectiveText(state) {
    if (global.WORLD && state === global.WORLD.STATE && typeof global.WORLD.getObjectiveHint === 'function') {
      return global.WORLD.getObjectiveHint();
    }
    const f = (state && state.flags) || {};
    if (f.lampLit) {
      return 'Beacon lit — Night Shift holds the coast until dawn.';
    }
    if (!f.crateOpened) {
      return 'Unlock the washed-up supply crate on the cliff with the Brass Key.';
    }
    if (!f.letterReturned) {
      return 'Deliver the Lost Letter to the Talking Mailbox for a dry wick.';
    }
    if (state.scene !== 'room') {
      return 'Enter the Tower Door to restore the lighthouse lamp apparatus.';
    }
    const missing = [];
    if (!f.lensFitted) missing.push('the Fresnel lens');
    if (!f.oilFilled) missing.push('lamp oil');
    if (!f.wickFitted) missing.push('a dry braided wick');
    if (missing.length > 0) {
      let listStr = missing[0];
      if (missing.length === 2) {
        listStr = missing[0] + ' and ' + missing[1];
      } else if (missing.length === 3) {
        listStr = missing[0] + ', ' + missing[1] + ', and ' + missing[2];
      }
      return 'Prepare the lamp apparatus: still need ' + listStr + '.';
    }
    return 'Click the Lamp Apparatus to strike the flint and light the beacon!';
  }

  function computeHotspotLabel(state, hotspot) {
    if (!hotspot) {
      return '';
    }
    if (global.WORLD && state === global.WORLD.STATE && typeof global.WORLD.getHotspotLabel === 'function') {
      return global.WORLD.getHotspotLabel(hotspot);
    }
    const f = (state && state.flags) || {};
    let baseLabel = hotspot.label || hotspot.id;
    if (hotspot.id === 'wooden_crate' && f.crateOpened) {
      baseLabel = 'Wooden Crate (Open)';
    } else if (hotspot.id === 'lamp_apparatus' && f.lampLit) {
      baseLabel = 'Lamp Apparatus (Lit)';
    } else if (hotspot.id === 'beacon_top' && f.lampLit) {
      baseLabel = 'Lantern Gallery (Lit)';
    }
    if (state && state.selectedItem && C.ITEMS[state.selectedItem]) {
      return 'Use ' + C.ITEMS[state.selectedItem].name + ' on ' + baseLabel;
    }
    return baseLabel;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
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

  function drawSoftEllipse(ctx, x, y, rx, ry, color, alpha, rot) {
    ctx.save();
    if (alpha !== undefined) {
      ctx.globalAlpha = alpha;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot || 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlowHalo(ctx, x, y, rInner, rOuter, colorInner, colorOuter) {
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, rInner, x, y, rOuter);
    grad.addColorStop(0, colorInner);
    grad.addColorStop(1, colorOuter);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rOuter, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      if (!word) continue;
      const test = current ? current + ' ' + word : word;
      if (ctx.measureText(test).width <= maxWidth || !current) {
        current = test;
      } else {
        lines.push(current);
        current = word;
        if (maxLines && lines.length >= maxLines - 1) {
          // Join remaining words into the last line
          const rest = words.slice(i + 1).join(' ');
          if (rest) {
            current = current + ' ' + rest;
          }
          break;
        }
      }
    }
    if (current) {
      lines.push(current);
    }
    return lines;
  }

  function getInventorySlotRect(index) {
    return {
      x: L.INV_START_X + index * (L.INV_SLOT_SIZE + L.INV_SLOT_GAP),
      y: L.INV_SLOT_Y,
      w: L.INV_SLOT_SIZE,
      h: L.INV_SLOT_SIZE
    };
  }

  function drawGrainOverlay(ctx, alpha) {
    const tile = getGrainTile();
    ctx.save();
    if (tile) {
      ctx.globalAlpha = alpha !== undefined ? alpha : 0.72;
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      const dots = ENV.fallbackGrain;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        ctx.fillStyle = d.light
          ? 'rgba(243, 234, 214, ' + d.a + ')'
          : 'rgba(7, 13, 26, ' + d.a + ')';
        ctx.fillRect(d.x, d.y, d.r, d.r);
      }
    }
    ctx.restore();
  }

  function drawVignette(ctx, isLit) {
    ctx.save();
    const grad = ctx.createRadialGradient(W * 0.5, PLAY_H * 0.48, 280, W * 0.5, PLAY_H * 0.5, 760);
    grad.addColorStop(0, 'rgba(7, 13, 26, 0)');
    grad.addColorStop(1, isLit ? 'rgba(9, 15, 28, 0.34)' : 'rgba(6, 11, 22, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, PLAY_H);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Scene 1: Cliff Exterior (drawCliff)
  // ---------------------------------------------------------------------------

  function drawStormSkyAndClouds(ctx, t, lampLit) {
    // Rich hand-painted sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 336);
    skyGrad.addColorStop(0, P.stormSkyTop);
    skyGrad.addColorStop(0.54, P.stormSkyMid);
    skyGrad.addColorStop(1, P.stormSkyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, 340);

    // Pale storm-filtered moon glow behind high cloud bank
    drawGlowHalo(ctx, 250, 96, 14, 175, 'rgba(168, 200, 232, 0.16)', 'rgba(19, 37, 66, 0)');
    drawSoftEllipse(ctx, 250, 96, 26, 26, 'rgba(225, 236, 248, 0.14)', 1);

    // Subtle warm sky bounce on the right when beacon is lit
    if (lampLit) {
      drawGlowHalo(ctx, 950, 108, 30, 440, 'rgba(246, 189, 82, 0.22)', 'rgba(246, 189, 82, 0)');
    }

    // Layered drifting storm clouds (soft ellipses)
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < ENV.clouds.length; i++) {
        const c = ENV.clouds[i];
        if (c.layer !== layer) continue;
        const span = W + 340;
        const cx = ((c.baseX + t * c.speed) % span + span) % span - 170;
        const baseColor = layer === 0 ? P.cloudMid : P.cloudShadow;

        ctx.save();
        ctx.globalAlpha = c.alpha;
        for (let j = 0; j < c.puffs.length; j++) {
          const p = c.puffs[j];
          // Soft top rim highlight
          ctx.fillStyle = P.cloudHighlight;
          ctx.beginPath();
          ctx.ellipse(cx + p.ox, c.y + p.oy - 4, p.rx * 0.88, p.ry * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();

          // Main cloud body
          ctx.fillStyle = baseColor;
          ctx.beginPath();
          ctx.ellipse(cx + p.ox, c.y + p.oy + 2, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Mist band hugging the ocean horizon
    const mistGrad = ctx.createLinearGradient(0, 268, 0, 332);
    mistGrad.addColorStop(0, 'rgba(130, 165, 204, 0)');
    mistGrad.addColorStop(0.55, P.mistTint);
    mistGrad.addColorStop(1, 'rgba(130, 165, 204, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, 268, W, 64);
  }

  function drawStormSea(ctx, t, lampLit) {
    // Sea base gradient
    const seaGrad = ctx.createLinearGradient(0, 310, 0, 520);
    seaGrad.addColorStop(0, P.seaMid);
    seaGrad.addColorStop(0.42, '#0d1f36');
    seaGrad.addColorStop(1, P.seaDeep);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 310, W, 220);

    // Distant headland silhouettes on far left horizon
    ctx.fillStyle = '#0c1829';
    ctx.beginPath();
    ctx.moveTo(0, 318);
    ctx.quadraticCurveTo(85, 294, 178, 310);
    ctx.quadraticCurveTo(255, 302, 336, 318);
    ctx.lineTo(0, 318);
    ctx.closePath();
    ctx.fill();

    // Two distant ship masthead lights blinking out past the shoals
    const blinkA = 0.45 + 0.55 * Math.sin(t * 2.4);
    const blinkB = 0.45 + 0.55 * Math.sin(t * 2.1 + 1.8);
    const shipX1 = 128 + (lampLit ? Math.sin(t * 0.2) * 4 : 0);
    const shipX2 = 248 + (lampLit ? Math.cos(t * 0.18) * 3 : 0);
    drawGlowHalo(ctx, shipX1, 317, 1, 11, 'rgba(255, 214, 130, ' + (0.55 * blinkA).toFixed(2) + ')', 'rgba(255, 214, 130, 0)');
    drawGlowHalo(ctx, shipX2, 323, 1, 9, 'rgba(255, 214, 130, ' + (0.48 * blinkB).toFixed(2) + ')', 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = P.amberCore;
    ctx.fillRect(shipX1 - 1.5, 316, 3, 2.5);
    ctx.fillRect(shipX2 - 1.2, 322, 2.4, 2);

    // Layered rolling swell bands
    for (let row = 0; row < 5; row++) {
      const yBase = 332 + row * 34;
      ctx.fillStyle = row % 2 === 0 ? 'rgba(20, 44, 72, 0.55)' : 'rgba(8, 20, 36, 0.58)';
      ctx.beginPath();
      ctx.moveTo(0, yBase + 26);
      for (let x = 0; x <= 960; x += 60) {
        const wy = yBase + Math.sin(x * 0.014 + t * (1.2 + row * 0.22) + row) * (3.5 + row * 1.1);
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(960, yBase + 38);
      ctx.lineTo(0, yBase + 38);
      ctx.closePath();
      ctx.fill();
    }

    // Golden beacon shimmer reflecting across the waves when lamp is lit
    if (lampLit) {
      const sweep = Math.sin(t * 0.9);
      const reflX = 460 + sweep * 240;
      for (let k = 0; k < 10; k++) {
        const frac = k / 9;
        const ry = 324 + frac * 145;
        const rw = 42 + frac * 110 + Math.sin(t * 3 + k) * 14;
        const alpha = (0.22 - frac * 0.11) * (0.65 + 0.35 * Math.cos(t * 1.8 + k));
        drawSoftEllipse(ctx, reflX + Math.sin(t * 2.2 + k) * 18, ry, rw, 3.2 + frac * 3.5, P.amberGlow, Math.max(0.04, alpha));
      }
    }

    // Animated sea whitecaps
    ctx.save();
    for (let i = 0; i < ENV.whitecaps.length; i++) {
      const w = ENV.whitecaps[i];
      const wx = ((w.x + t * w.drift) % 940 + 940) % 940 - 40;
      const bob = Math.sin(t * w.speed + w.phase) * 2.8;
      const pulse = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.6 + w.phase));
      ctx.fillStyle = lampLit
        ? 'rgba(218, 224, 214, ' + (pulse * 0.72).toFixed(2) + ')'
        : 'rgba(127, 161, 191, ' + (pulse * 0.65).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(wx, w.y + bob, w.w * 0.5, w.h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Surf foam crashing against the cliff base
    for (let i = 0; i < 6; i++) {
      const fx = 68 + i * 112;
      const fy = 466 + (i % 2) * 14 + Math.sin(t * 2.2 + i) * 3;
      const frx = 34 + Math.sin(t * 1.9 + i * 1.3) * 8;
      drawSoftEllipse(ctx, fx, fy, frx, 6.5, P.seaFoam, 0.26);
    }
  }

  function drawCliffTerrain(ctx, t, lampLit) {
    // Distant dark rock stacks below cliff left
    ctx.fillStyle = P.cliffDark;
    ctx.beginPath();
    ctx.moveTo(0, 480);
    ctx.lineTo(70, 444);
    ctx.lineTo(148, 456);
    ctx.lineTo(222, 476);
    ctx.lineTo(0, 520);
    ctx.closePath();
    ctx.fill();

    // Main rocky cliff headland mass
    ctx.fillStyle = P.cliffDark;
    ctx.beginPath();
    ctx.moveTo(0, 524);
    ctx.lineTo(74, 488);
    ctx.lineTo(165, 476);
    ctx.lineTo(310, 470);
    ctx.lineTo(485, 474);
    ctx.lineTo(665, 472);
    ctx.lineTo(818, 466);
    ctx.lineTo(1280, 462);
    ctx.lineTo(1280, PLAY_H);
    ctx.lineTo(0, PLAY_H);
    ctx.closePath();
    ctx.fill();

    // Mid-tone slate rock facets along cliff rim & ledges
    ctx.fillStyle = P.cliffSlate;
    ctx.beginPath();
    ctx.moveTo(32, 536);
    ctx.lineTo(118, 486);
    ctx.lineTo(240, 477);
    ctx.lineTo(445, 479);
    ctx.lineTo(720, 478);
    ctx.lineTo(855, 472);
    ctx.lineTo(1280, 474);
    ctx.lineTo(1280, PLAY_H);
    ctx.lineTo(18, PLAY_H);
    ctx.closePath();
    ctx.fill();

    // Painterly upper highlight ridge on cliff edge
    ctx.fillStyle = P.cliffHighlight;
    ctx.beginPath();
    ctx.moveTo(108, 492);
    ctx.lineTo(220, 480);
    ctx.lineTo(420, 483);
    ctx.lineTo(660, 484);
    ctx.lineTo(838, 479);
    ctx.lineTo(1280, 482);
    ctx.lineTo(1280, 502);
    ctx.lineTo(820, 504);
    ctx.lineTo(420, 506);
    ctx.lineTo(130, 514);
    ctx.closePath();
    ctx.fill();

    // Damp coastal turf patches flanking the cobble path
    drawSoftEllipse(ctx, 435, 494, 150, 22, '#1f3330', 0.68);
    drawSoftEllipse(ctx, 735, 496, 130, 20, '#1d302d', 0.65);
    drawSoftEllipse(ctx, 1140, 540, 140, 28, '#1b2c2a', 0.55);

    // Walkable wet slate/cobble terrace path from crate -> mailbox -> tower door
    ctx.save();
    ctx.fillStyle = '#2a374b';
    ctx.beginPath();
    ctx.moveTo(120, 542);
    ctx.quadraticCurveTo(360, 500, 620, 506);
    ctx.quadraticCurveTo(860, 508, 1080, 514);
    ctx.lineTo(1140, 588);
    ctx.quadraticCurveTo(780, 584, 520, 588);
    ctx.quadraticCurveTo(280, 592, 95, 578);
    ctx.closePath();
    ctx.fill();

    // Individual flat-painted cobblestones
    for (let i = 0; i < ENV.cobbles.length; i++) {
      const s = ENV.cobbles[i];
      ctx.fillStyle = s.shade > 0.5 ? P.cobbleStone : '#313f54';
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, s.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(155, 184, 214, 0.14)';
      ctx.beginPath();
      ctx.ellipse(s.x - 1, s.y - 1.2, s.rx * 0.65, s.ry * 0.45, s.rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Rocky shelf supporting the washed-up wooden crate on the left
    ctx.fillStyle = '#1b2739';
    ctx.beginPath();
    ctx.moveTo(118, 546);
    ctx.lineTo(155, 516);
    ctx.lineTo(318, 522);
    ctx.lineTo(356, 558);
    ctx.lineTo(148, 568);
    ctx.closePath();
    ctx.fill();

    // Foreground cliff boulders along bottom edge for depth framing
    ctx.fillStyle = P.cliffDark;
    ctx.beginPath();
    ctx.moveTo(0, 562);
    ctx.quadraticCurveTo(88, 548, 178, 594);
    ctx.lineTo(240, PLAY_H);
    ctx.lineTo(0, PLAY_H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#101928';
    ctx.beginPath();
    ctx.moveTo(1070, PLAY_H);
    ctx.quadraticCurveTo(1165, 562, 1280, 550);
    ctx.lineTo(1280, PLAY_H);
    ctx.closePath();
    ctx.fill();

    // Warm puddle & stone reflections from cottage window & door
    drawSoftEllipse(ctx, 950, 544, 96, 22, P.amberGlow, lampLit ? 0.28 : 0.18);
    drawSoftEllipse(ctx, 1118, 534, 88, 22, P.amberWarm, lampLit ? 0.24 : 0.16);
    // Faint wet rain puddle near center-left path
    drawSoftEllipse(ctx, 438, 554, 48, 10, lampLit ? 'rgba(246, 189, 82, 0.18)' : 'rgba(127, 161, 191, 0.14)', 1);

    // Windswept coastal grass tufts
    ctx.save();
    ctx.strokeStyle = '#2d4742';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < ENV.grassTufts.length; i++) {
      const tuft = ENV.grassTufts[i];
      for (let j = 0; j < tuft.blades.length; j++) {
        const b = tuft.blades[j];
        const sway = Math.sin(t * 3.4 + b.phase) * 3.2;
        ctx.beginPath();
        ctx.moveTo(tuft.x + b.ox, tuft.y);
        ctx.quadraticCurveTo(
          tuft.x + b.ox + (b.lean + sway) * 0.5,
          tuft.y - b.h * 0.55,
          tuft.x + b.ox + b.lean + sway,
          tuft.y - b.h
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawLighthouseAndCottage(ctx, t, lampLit) {
    // Center axis of lighthouse = x: 950 (aligns beacon_top [860..1040] and tower_door [892..1008])
    const cx = 950;

    // 1) Rotating volumetric beacon beams BEHIND / AROUND lantern gallery when lit
    if (lampLit) {
      const sweepPhase = t * 0.85;
      const sweepDir = Math.sin(sweepPhase); // -1..1
      const beamStrength = 0.72 + 0.28 * Math.cos(sweepPhase * 2);

      ctx.save();
      ctx.translate(cx, 108);

      // Main sweeping golden cone toward the sea (left)
      const leftAngle = Math.PI + sweepDir * 0.24 - 0.08;
      ctx.save();
      ctx.rotate(leftAngle);
      const beamGradL = ctx.createLinearGradient(0, 0, 980, 0);
      beamGradL.addColorStop(0, 'rgba(255, 243, 196, ' + (0.62 * beamStrength).toFixed(2) + ')');
      beamGradL.addColorStop(0.28, 'rgba(248, 198, 92, ' + (0.34 * beamStrength).toFixed(2) + ')');
      beamGradL.addColorStop(0.75, 'rgba(246, 189, 82, ' + (0.11 * beamStrength).toFixed(2) + ')');
      beamGradL.addColorStop(1, 'rgba(246, 189, 82, 0)');
      ctx.fillStyle = beamGradL;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(980, -155);
      ctx.lineTo(980, 155);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Secondary counter-beam sweeping right
      const rightAngle = sweepDir * 0.24 - 0.08;
      ctx.save();
      ctx.rotate(rightAngle);
      const beamGradR = ctx.createLinearGradient(0, 0, 420, 0);
      beamGradR.addColorStop(0, 'rgba(255, 243, 196, ' + (0.48 * beamStrength).toFixed(2) + ')');
      beamGradR.addColorStop(0.4, 'rgba(248, 198, 92, ' + (0.22 * beamStrength).toFixed(2) + ')');
      beamGradR.addColorStop(1, 'rgba(246, 189, 82, 0)');
      ctx.fillStyle = beamGradR;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(420, -90);
      ctx.lineTo(420, 90);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // 2) Attached Keeper's Cottage Wing on the right (x: 1014..1258, y: 332..534)
    // Chimney + drifting hearth smoke
    ctx.fillStyle = '#3c495c';
    ctx.fillRect(1176, 286, 28, 72);
    ctx.fillStyle = '#2a3545';
    ctx.fillRect(1172, 282, 36, 9);
    for (let s = 0; s < 5; s++) {
      const p = ((t * 0.28 + s * 0.2) % 1);
      const sx = 1190 - p * 46 + Math.sin(t * 1.4 + s) * 6;
      const sy = 278 - p * 68;
      const sr = 8 + p * 18;
      drawSoftEllipse(ctx, sx, sy, sr, sr * 0.65, '#8ca2be', (1 - p) * 0.16);
    }

    // Cottage stone wall
    ctx.fillStyle = '#8b95a4';
    ctx.fillRect(1022, 362, 224, 170);
    // Shaded lower wall & right side
    ctx.fillStyle = '#5d697a';
    ctx.fillRect(1022, 468, 224, 64);
    ctx.fillStyle = 'rgba(16, 29, 52, 0.32)';
    ctx.fillRect(1188, 362, 58, 170);

    // Subtle hand-painted stone blocks on cottage
    ctx.fillStyle = 'rgba(202, 208, 216, 0.22)';
    ctx.fillRect(1040, 380, 28, 12);
    ctx.fillRect(1178, 412, 32, 13);
    ctx.fillRect(1044, 488, 34, 12);
    ctx.fillRect(1162, 496, 30, 12);

    // Steep coastal slate pitched roof
    ctx.fillStyle = '#202e44';
    ctx.beginPath();
    ctx.moveTo(1008, 368);
    ctx.lineTo(1042, 314);
    ctx.lineTo(1234, 314);
    ctx.lineTo(1262, 368);
    ctx.closePath();
    ctx.fill();
    // Roof ridge & eave highlight
    ctx.fillStyle = '#364963';
    ctx.fillRect(1040, 312, 196, 7);
    ctx.fillStyle = '#152033';
    ctx.fillRect(1008, 364, 254, 8);

    // FOCAL POINT: Warm glowing cottage window (x: 1072..1168, y: 388..468)
    const winX = 1072;
    const winY = 388;
    const winW = 96;
    const winH = 80;
    const hearthPulse = 0.92 + 0.08 * Math.sin(t * 3.1);

    // Outer warm hearth glow aura spilling across cottage wall
    drawGlowHalo(
      ctx,
      winX + winW * 0.5,
      winY + winH * 0.5,
      18,
      148,
      'rgba(246, 189, 82, ' + (0.36 * hearthPulse).toFixed(2) + ')',
      'rgba(242, 168, 65, 0)'
    );

    // Recessed dark stone sill & frame
    ctx.fillStyle = '#253245';
    ctx.fillRect(winX - 6, winY - 6, winW + 12, winH + 14);
    // Warm amber window pane gradient
    const winGrad = ctx.createRadialGradient(
      winX + winW * 0.5, winY + winH * 0.45, 6,
      winX + winW * 0.5, winY + winH * 0.5, 66
    );
    winGrad.addColorStop(0, P.amberCore);
    winGrad.addColorStop(0.5, P.amberGlow);
    winGrad.addColorStop(1, P.amberWarm);
    ctx.fillStyle = winGrad;
    ctx.fillRect(winX, winY, winW, winH);

    // Silhouette of cozy interior shelf / curtain inside window
    ctx.fillStyle = 'rgba(110, 62, 22, 0.34)';
    ctx.beginPath();
    ctx.moveTo(winX, winY);
    ctx.quadraticCurveTo(winX + 20, winY + 34, winX, winY + winH);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(winX + winW, winY);
    ctx.quadraticCurveTo(winX + winW - 20, winY + 34, winX + winW, winY + winH);
    ctx.closePath();
    ctx.fill();

    // Crisp dark timber window mullions (6-pane cottage grid)
    ctx.fillStyle = '#2b2019';
    ctx.fillRect(winX + winW * 0.33 - 2, winY, 4, winH);
    ctx.fillRect(winX + winW * 0.67 - 2, winY, 4, winH);
    ctx.fillRect(winX, winY + winH * 0.5 - 2, winW, 4);
    // Stone sill highlight
    ctx.fillStyle = '#6c7c92';
    ctx.fillRect(winX - 10, winY + winH + 4, winW + 20, 7);

    // 3) Main Tapered Lighthouse Tower (centered at cx = 950)
    // Base width: 204px (848..1052 at y=532); top under gallery: 128px (886..1014 at y=166)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 64, 166);
    ctx.lineTo(cx + 64, 166);
    ctx.lineTo(cx + 102, 532);
    ctx.lineTo(cx - 102, 532);
    ctx.closePath();
    ctx.clip();

    // Base stone gradient (lit slightly from left moon/storm sky, deeper shadow on right)
    const towerGrad = ctx.createLinearGradient(cx - 102, 0, cx + 102, 0);
    towerGrad.addColorStop(0, '#b5bfcc');
    towerGrad.addColorStop(0.28, P.towerStone);
    towerGrad.addColorStop(0.68, P.towerStoneShade);
    towerGrad.addColorStop(1, '#4b586b');
    ctx.fillStyle = towerGrad;
    ctx.fillRect(cx - 110, 162, 220, 376);

    // Bold crimson coastal lighthouse daymark stripes
    ctx.fillStyle = P.towerStripe;
    ctx.fillRect(cx - 110, 214, 220, 56);
    ctx.fillRect(cx - 110, 314, 220, 52);

    // Shaded side overlay over stripes for cylindrical roundness
    const cylShade = ctx.createLinearGradient(cx - 102, 0, cx + 102, 0);
    cylShade.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    cylShade.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
    cylShade.addColorStop(1, 'rgba(9, 17, 30, 0.48)');
    ctx.fillStyle = cylShade;
    ctx.fillRect(cx - 110, 162, 220, 376);

    // Subtle masonry courses
    ctx.strokeStyle = 'rgba(18, 28, 44, 0.18)';
    ctx.lineWidth = 1.5;
    for (let y = 186; y < 524; y += 22) {
      ctx.beginPath();
      ctx.moveTo(cx - 105, y);
      ctx.lineTo(cx + 105, y);
      ctx.stroke();
    }

    // Small tower staircase slit window mid-shaft
    ctx.fillStyle = '#1b2638';
    roundRectPath(ctx, cx - 10, 280, 20, 30, 8);
    ctx.fill();
    ctx.fillStyle = lampLit ? P.amberGlow : 'rgba(246, 189, 82, 0.36)';
    roundRectPath(ctx, cx - 6, 284, 12, 22, 5);
    ctx.fill();

    // Warm downward glow on upper stone when beacon is lit
    if (lampLit) {
      const topWash = ctx.createLinearGradient(0, 166, 0, 270);
      topWash.addColorStop(0, 'rgba(255, 224, 130, 0.34)');
      topWash.addColorStop(1, 'rgba(255, 224, 130, 0)');
      ctx.fillStyle = topWash;
      ctx.fillRect(cx - 110, 166, 220, 110);
    }
    ctx.restore();

    // Crisp subtle tower silhouette edges
    ctx.strokeStyle = 'rgba(12, 20, 34, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 64, 166);
    ctx.lineTo(cx - 102, 532);
    ctx.moveTo(cx + 64, 166);
    ctx.lineTo(cx + 102, 532);
    ctx.stroke();

    // 4) Lantern Gallery & Cupola (`beacon_top`: x=860..1040, y=42..170)
    // Corbelled stone deck beneath gallery
    ctx.fillStyle = '#3b4a5e';
    ctx.beginPath();
    ctx.moveTo(cx - 72, 174);
    ctx.lineTo(cx - 86, 152);
    ctx.lineTo(cx + 86, 152);
    ctx.lineTo(cx + 72, 174);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d293b';
    ctx.fillRect(cx - 88, 148, 176, 8);

    // Lower parapet wall of lantern room
    ctx.fillStyle = '#253348';
    ctx.fillRect(cx - 56, 132, 112, 18);
    ctx.fillStyle = P.towerStripe;
    ctx.fillRect(cx - 56, 134, 112, 6);

    // Glass lantern chamber (y=76..134, width 108)
    if (lampLit) {
      drawGlowHalo(ctx, cx, 106, 16, 112, 'rgba(255, 243, 196, 0.68)', 'rgba(246, 189, 82, 0)');
      const lanternGrad = ctx.createRadialGradient(cx, 106, 6, cx, 106, 62);
      lanternGrad.addColorStop(0, '#ffffff');
      lanternGrad.addColorStop(0.35, P.amberCore);
      lanternGrad.addColorStop(0.75, P.amberGlow);
      lanternGrad.addColorStop(1, P.amberWarm);
      ctx.fillStyle = lanternGrad;
      ctx.fillRect(cx - 52, 76, 104, 56);
    } else {
      // Dark unlit glass chamber with moody storm reflection
      const darkGlass = ctx.createLinearGradient(cx - 52, 76, cx + 52, 132);
      darkGlass.addColorStop(0, '#1e334f');
      darkGlass.addColorStop(0.45, '#0e1a2e');
      darkGlass.addColorStop(1, '#08101e');
      ctx.fillStyle = darkGlass;
      ctx.fillRect(cx - 52, 76, 104, 56);
      // Faint silhouette of unlit brass pedestal inside
      ctx.fillStyle = 'rgba(26, 39, 58, 0.9)';
      ctx.fillRect(cx - 16, 98, 32, 34);
      // Cold rain glint across glass
      ctx.strokeStyle = 'rgba(168, 206, 238, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 42, 82);
      ctx.lineTo(cx - 28, 126);
      ctx.moveTo(cx - 26, 82);
      ctx.lineTo(cx - 16, 114);
      ctx.stroke();
    }

    // Iron lantern mullions & diagonal storm glazing bars
    ctx.strokeStyle = lampLit ? '#5b3f16' : '#182436';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 52, 76, 104, 56);
    const barXs = [-26, 0, 26];
    for (let i = 0; i < barXs.length; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + barXs[i], 76);
      ctx.lineTo(cx + barXs[i], 132);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 52, 104);
    ctx.lineTo(cx + 52, 104);
    ctx.stroke();

    // Outer iron gallery handrail posts
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 84, 134);
    ctx.lineTo(cx + 84, 134);
    for (let rx = -84; rx <= 84; rx += 14) {
      ctx.moveTo(cx + rx, 134);
      ctx.lineTo(cx + rx, 148);
    }
    ctx.stroke();

    // Domed red-iron cupola roof & brass lightning spire
    ctx.fillStyle = '#6c2422';
    ctx.beginPath();
    ctx.moveTo(cx - 60, 78);
    ctx.quadraticCurveTo(cx, 34, cx + 60, 78);
    ctx.closePath();
    ctx.fill();
    // Highlight left side of dome
    ctx.fillStyle = P.towerStripe;
    ctx.beginPath();
    ctx.moveTo(cx - 56, 77);
    ctx.quadraticCurveTo(cx - 12, 42, cx + 10, 77);
    ctx.closePath();
    ctx.fill();
    // Finial ball & spire
    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(cx, 48, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.brassLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 42);
    ctx.lineTo(cx, 25);
    ctx.stroke();

    // 5) Tower / Cottage Entrance Door (`tower_door`: x=892..1008, y=368..530)
    const doorX = 900;
    const doorY = 374;
    const doorW = 100;
    const doorH = 156;

    // Stone threshold steps
    ctx.fillStyle = '#48576d';
    ctx.fillRect(doorX - 18, doorY + doorH - 4, doorW + 36, 10);
    ctx.fillStyle = '#334054';
    ctx.fillRect(doorX - 24, doorY + doorH + 4, doorW + 48, 8);

    // Chamfered stone doorway arch surround
    ctx.fillStyle = '#455469';
    ctx.beginPath();
    ctx.moveTo(doorX - 10, doorY + doorH);
    ctx.lineTo(doorX - 10, doorY + 38);
    ctx.arc(cx, doorY + 38, doorW * 0.5 + 10, Math.PI, 0);
    ctx.lineTo(doorX + doorW + 10, doorY + doorH);
    ctx.closePath();
    ctx.fill();

    // Recessed archway shadow
    ctx.fillStyle = '#1b222e';
    ctx.beginPath();
    ctx.moveTo(doorX, doorY + doorH);
    ctx.lineTo(doorX, doorY + 38);
    ctx.arc(cx, doorY + 38, doorW * 0.5, Math.PI, 0);
    ctx.lineTo(doorX + doorW, doorY + doorH);
    ctx.closePath();
    ctx.fill();

    // Heavy timber arched cottage door
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(doorX + 4, doorY + doorH);
    ctx.lineTo(doorX + 4, doorY + 38);
    ctx.arc(cx, doorY + 38, doorW * 0.5 - 4, Math.PI, 0);
    ctx.lineTo(doorX + doorW - 4, doorY + doorH);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(doorX, doorY - 12, doorW, doorH + 16);
    // Plank verticals
    ctx.strokeStyle = '#372112';
    ctx.lineWidth = 2;
    for (let px = doorX + 20; px < doorX + doorW - 6; px += 20) {
      ctx.beginPath();
      ctx.moveTo(px, doorY - 10);
      ctx.lineTo(px, doorY + doorH);
      ctx.stroke();
    }
    // Iron hinge straps
    ctx.fillStyle = P.crateIron;
    ctx.fillRect(doorX + 4, doorY + 58, 30, 7);
    ctx.fillRect(doorX + 4, doorY + 118, 30, 7);
    ctx.restore();

    // Warm glowing arched window inside the upper cottage door (secondary focal glow!)
    const dwX = cx - 22;
    const dwY = doorY + 18;
    const dwW = 44;
    const dwH = 44;
    drawGlowHalo(ctx, cx, dwY + 22, 8, 86, 'rgba(246, 189, 82, ' + (lampLit ? 0.44 : 0.30) + ')', 'rgba(246, 189, 82, 0)');
    ctx.fillStyle = '#2c1c10';
    ctx.beginPath();
    ctx.moveTo(dwX - 3, dwY + dwH + 3);
    ctx.lineTo(dwX - 3, dwY + 20);
    ctx.arc(cx, dwY + 20, dwW * 0.5 + 3, Math.PI, 0);
    ctx.lineTo(dwX + dwW + 3, dwY + dwH + 3);
    ctx.closePath();
    ctx.fill();

    const dwGrad = ctx.createRadialGradient(cx, dwY + 22, 4, cx, dwY + 22, 32);
    dwGrad.addColorStop(0, P.amberCore);
    dwGrad.addColorStop(0.6, P.amberGlow);
    dwGrad.addColorStop(1, P.amberWarm);
    ctx.fillStyle = dwGrad;
    ctx.beginPath();
    ctx.moveTo(dwX, dwY + dwH);
    ctx.lineTo(dwX, dwY + 20);
    ctx.arc(cx, dwY + 20, dwW * 0.5, Math.PI, 0);
    ctx.lineTo(dwX + dwW, dwY + dwH);
    ctx.closePath();
    ctx.fill();

    // Door window cross mullions
    ctx.strokeStyle = '#331f12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, dwY - 2);
    ctx.lineTo(cx, dwY + dwH);
    ctx.moveTo(dwX, dwY + 24);
    ctx.lineTo(dwX + dwW, dwY + 24);
    ctx.stroke();

    // Brass door ring handle
    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(doorX + doorW - 20, doorY + 98, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.brassDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Warm wall lantern sconce beside doorway left jamb
    const sconceX = doorX - 24;
    const sconceY = doorY + 48;
    drawGlowHalo(ctx, sconceX, sconceY, 3, 46, 'rgba(255, 224, 140, 0.42)', 'rgba(246, 189, 82, 0)');
    ctx.fillStyle = P.crateIron;
    ctx.fillRect(sconceX - 2, sconceY - 10, 14, 4);
    ctx.fillRect(sconceX - 7, sconceY - 8, 14, 4);
    ctx.fillStyle = P.amberCore;
    ctx.fillRect(sconceX - 5, sconceY - 4, 10, 12);
    ctx.fillStyle = P.crateIron;
    ctx.fillRect(sconceX - 7, sconceY + 8, 14, 3);
  }

  function drawWoodenCrate(ctx, flags) {
    // Hotspot: wooden_crate { x: 170, y: 442, w: 152, h: 112 } -> x: 170..322, y: 442..554
    const x = 180;
    const y = 460;
    const w = 134;
    const h = 88;
    const opened = Boolean(flags && flags.crateOpened);

    // Ground contact shadow
    drawSoftEllipse(ctx, x + w * 0.5, y + h + 3, 76, 13, P.nightInk, 0.62);

    // If opened: swung-back lid & dark interior cavity visible above front face
    if (opened) {
      // Hinged lid tilted back
      ctx.save();
      ctx.fillStyle = '#5a3d24';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 6);
      ctx.lineTo(x + 18, y - 24);
      ctx.lineTo(x + w + 6, y - 20);
      ctx.lineTo(x + w - 4, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.crateDark;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner dark box recess
      ctx.fillStyle = '#24180f';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 6);
      ctx.lineTo(x + w - 4, y + 6);
      ctx.lineTo(x + w - 10, y + 18);
      ctx.lineTo(x + 10, y + 18);
      ctx.closePath();
      ctx.fill();

      // Damp crumpled burlap cloth peeking inside
      ctx.fillStyle = '#9c8662';
      ctx.beginPath();
      ctx.moveTo(x + 24, y + 14);
      ctx.quadraticCurveTo(x + 56, y - 2, x + 84, y + 12);
      ctx.quadraticCurveTo(x + 102, y + 4, x + 114, y + 15);
      ctx.lineTo(x + 24, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Closed angled top lid
      ctx.fillStyle = '#825d3c';
      ctx.beginPath();
      ctx.moveTo(x - 3, y + 6);
      ctx.lineTo(x + 14, y - 8);
      ctx.lineTo(x + w + 10, y - 8);
      ctx.lineTo(x + w + 3, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.crateDark;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Crate right side panel (slight 3/4 depth)
    ctx.fillStyle = P.crateDark;
    ctx.beginPath();
    ctx.moveTo(x + w, y + 6);
    ctx.lineTo(x + w + 10, y - 6);
    ctx.lineTo(x + w + 10, y + h - 10);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Main front wooden box face
    ctx.fillStyle = P.crateWood;
    ctx.fillRect(x, y + 6, w, h - 6);

    // Horizontal weathered wood planks
    ctx.strokeStyle = P.crateDark;
    ctx.lineWidth = 2;
    for (let py = y + 26; py < y + h; py += 20) {
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
    }

    // Diagonal brace plank & perimeter framing
    ctx.fillStyle = '#7e5938';
    ctx.fillRect(x, y + 6, w, 10);
    ctx.fillRect(x, y + h - 10, w, 10);
    ctx.fillRect(x, y + 6, 12, h - 6);
    ctx.fillRect(x + w - 12, y + 6, 12, h - 6);
    ctx.strokeStyle = P.crateDark;
    ctx.strokeRect(x, y + 6, w, h - 6);

    // Iron corner brackets & nails
    ctx.fillStyle = P.crateIron;
    ctx.fillRect(x - 1, y + 5, 16, 12);
    ctx.fillRect(x + w - 15, y + 5, 16, 12);
    ctx.fillRect(x - 1, y + h - 12, 16, 13);
    ctx.fillRect(x + w - 15, y + h - 12, 16, 13);

    // Stenciled harbor anchor emblem on front left plank
    ctx.save();
    ctx.strokeStyle = 'rgba(243, 234, 214, 0.34)';
    ctx.lineWidth = 2;
    const ax = x + 36;
    const ay = y + 48;
    ctx.beginPath();
    ctx.arc(ax, ay - 10, 4, 0, Math.PI * 2);
    ctx.moveTo(ax, ay - 6);
    ctx.lineTo(ax, ay + 12);
    ctx.moveTo(ax - 7, ay - 1);
    ctx.lineTo(ax + 7, ay - 1);
    ctx.moveTo(ax - 9, ay + 6);
    ctx.quadraticCurveTo(ax, ay + 16, ax + 9, ay + 6);
    ctx.stroke();
    ctx.restore();

    // Central iron hasp & brass anchor padlock
    const lockX = x + w * 0.5;
    const lockY = y + 18;
    ctx.fillStyle = P.crateIron;
    ctx.fillRect(lockX - 7, y + 5, 14, 20);

    if (!opened) {
      // Locked brass padlock gleaming subtly
      ctx.strokeStyle = P.brassLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lockX, lockY + 4, 7, Math.PI, 0);
      ctx.stroke();

      ctx.fillStyle = P.brassMid;
      roundRectPath(ctx, lockX - 10, lockY + 6, 20, 18, 3);
      ctx.fill();
      ctx.fillStyle = P.brassLight;
      ctx.fillRect(lockX - 8, lockY + 8, 6, 13);
      ctx.fillStyle = '#24180c';
      ctx.beginPath();
      ctx.arc(lockX, lockY + 14, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(lockX - 1.2, lockY + 15, 2.4, 5);
    } else {
      // Unlatched padlock with brass key still stuck in it
      ctx.save();
      ctx.translate(lockX + 6, lockY + 14);
      ctx.rotate(0.45);
      ctx.fillStyle = P.brassMid;
      roundRectPath(ctx, -8, -6, 16, 14, 3);
      ctx.fill();
      // Stuck brass key bow sticking out
      ctx.strokeStyle = P.brassLight;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.lineTo(15, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(19, 8, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTalkingMailbox(ctx, state, t) {
    // Hotspot: talking_mailbox { x: 560, y: 392, w: 108, h: 156 } -> x: 560..668, y: 392..548
    const flags = (state && state.flags) || {};
    const happy = Boolean(flags.letterReturned);
    const isSpeaking = Boolean(
      state && state.currentDialogue && state.currentDialogue.speaker === C.SPEAKERS.MAILBOX
    );
    const cx = 614;
    const baseY = 544;

    // Ground shadow
    drawSoftEllipse(ctx, cx, baseY + 2, 42, 10, P.nightInk, 0.58);

    // Slight expressive tilt/bounce when speaking
    const talkBounce = isSpeaking ? Math.abs(Math.sin(t * 10)) * 2.5 : 0;
    const sway = isSpeaking ? Math.sin(t * 7.5) * 0.035 : Math.sin(t * 1.4) * 0.008;

    // Timber mounting post & stone collar
    ctx.fillStyle = '#38465a';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 1, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#533924';
    ctx.fillRect(cx - 10, baseY - 76, 20, 76);
    ctx.fillStyle = '#3a2617';
    ctx.fillRect(cx + 2, baseY - 76, 8, 76);
    // Support bracket
    ctx.fillStyle = P.crateIron;
    ctx.fillRect(cx - 28, baseY - 78, 56, 8);

    ctx.save();
    ctx.translate(cx, baseY - 76 - talkBounce);
    ctx.rotate(sway);

    // Side mail flag (down before letter, raised perkily after letterReturned)
    ctx.save();
    ctx.translate(36, -34);
    ctx.rotate(happy ? -0.12 + Math.sin(t * 3.5) * 0.06 : 1.35);
    ctx.fillStyle = P.brassLight;
    ctx.fillRect(-2, -32, 4, 34);
    ctx.fillStyle = happy ? P.amberGlow : P.mailboxRed;
    ctx.fillRect(0, -34, 18, 12);
    ctx.strokeStyle = P.mailboxShade;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(0, -34, 18, 12);
    ctx.restore();

    // Domed red mailbox body (centered at 0, bottom at 0, height ~76px, width ~74px)
    // Back depth shadow
    ctx.fillStyle = P.mailboxShade;
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(-36, -44);
    ctx.arc(0, -44, 36, Math.PI, 0);
    ctx.lineTo(36, 0);
    ctx.closePath();
    ctx.fill();

    // Front bright painted red dome face
    ctx.fillStyle = P.mailboxRed;
    ctx.beginPath();
    ctx.moveTo(-34, -2);
    ctx.lineTo(-34, -44);
    ctx.arc(-2, -44, 32, Math.PI, 0);
    ctx.lineTo(30, -2);
    ctx.closePath();
    ctx.fill();

    // Soft curved rain sheen along top-left dome
    drawSoftEllipse(ctx, -14, -58, 13, 5, '#e89088', 0.28, -0.45);

    // Brass trim band & rivets
    ctx.fillStyle = P.mailboxTrim;
    ctx.fillRect(-36, -8, 72, 6);
    ctx.strokeStyle = '#3b1514';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(-36, -44);
    ctx.arc(0, -44, 36, Math.PI, 0);
    ctx.lineTo(36, 0);
    ctx.closePath();
    ctx.stroke();

    // EXPRESSIVE FACE on the mailbox!
    // Blink periodically
    const blinkCycle = t % 4.6;
    const isBlinking = blinkCycle > 4.44;
    // Glance toward keeper
    const playerX = state && state.player ? state.player.x : 440;
    const lookDx = Math.max(-2.4, Math.min(2.4, (playerX - cx) * 0.01));

    const eyeY = -44;
    const eyeOffsets = [-12, 10];
    for (let i = 0; i < 2; i++) {
      const ex = eyeOffsets[i];
      // Brass porthole eye rim
      ctx.fillStyle = P.mailboxTrim;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 8.2, 0, Math.PI * 2);
      ctx.fill();
      if (isBlinking) {
        ctx.fillStyle = P.mailboxShade;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#240f0f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - 5, eyeY);
        ctx.lineTo(ex + 5, eyeY);
        ctx.stroke();
      } else {
        ctx.fillStyle = P.creamPaper;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.inkDark;
        ctx.beginPath();
        ctx.arc(ex + lookDx, eyeY + 0.4, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookDx - 1, eyeY - 1, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Expressive metal eyebrows (grumpy V before letter, cheerfully arched after)
    ctx.strokeStyle = '#3b1514';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    if (happy) {
      ctx.beginPath();
      ctx.moveTo(-21, -55);
      ctx.quadraticCurveTo(-12, -60, -4, -55);
      ctx.moveTo(2, -55);
      ctx.quadraticCurveTo(10, -60, 19, -55);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-21, -56);
      ctx.lineTo(-4, -51);
      ctx.moveTo(19, -56);
      ctx.lineTo(2, -51);
      ctx.stroke();
    }

    // Brass mail-slot MOUTH (flaps open/closed when talking, grins when happy)
    const mouthOpen = isSpeaking ? (3.5 + Math.abs(Math.sin(t * 15)) * 5.5) : 0;
    ctx.fillStyle = P.mailboxTrim;
    roundRectPath(ctx, -20, -28, 38, 13, 3);
    ctx.fill();

    if (mouthOpen > 0.5) {
      ctx.fillStyle = '#260e0e';
      roundRectPath(ctx, -16, -24, 30, 5 + mouthOpen * 0.7, 2);
      ctx.fill();
    } else if (happy) {
      ctx.strokeStyle = '#2d1111';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.quadraticCurveTo(-1, -15, 12, -22);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2d1111';
      ctx.fillRect(-15, -23, 28, 4);
    }

    // Tiny corner of returned wax-sealed letter peeking happily inside slot once delivered
    if (happy && !isSpeaking) {
      ctx.fillStyle = P.creamPaper;
      ctx.fillRect(-9, -23, 16, 4);
      ctx.fillStyle = P.waxSeal;
      ctx.beginPath();
      ctx.arc(-1, -21, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawExteriorRain(ctx, t, lampLit) {
    ctx.save();
    ctx.lineCap = 'round';
    const windDx = -0.26;
    const windDy = 1.0;

    for (let i = 0; i < ENV.rain.length; i++) {
      const r = ENV.rain[i];
      const travel = t * r.speed;
      const spanY = PLAY_H + 140;
      const y = ((r.y0 + travel) % spanY) - 60;
      const spanX = W + 320;
      const x = ((r.x0 + travel * windDx) % spanX + spanX) % spanX - 120;

      // Rain catches subtle amber glint near warm doorway / lit beacon
      const nearWarm = (x > 840 && y > 320) || (lampLit && y < 260 && x > 220 && x < 1100);
      ctx.strokeStyle = nearWarm
        ? 'rgba(246, 212, 146, ' + (r.alpha * 0.95).toFixed(2) + ')'
        : 'rgba(176, 206, 235, ' + r.alpha.toFixed(2) + ')';
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + windDx * r.len, y + windDy * r.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCliff(ctx, state, t) {
    const s = resolveState(state);
    const time = resolveTime(s, t);
    const flags = s.flags || {};
    const lampLit = Boolean(flags.lampLit);

    ctx.save();
    drawStormSkyAndClouds(ctx, time, lampLit);
    drawStormSea(ctx, time, lampLit);
    drawCliffTerrain(ctx, time, lampLit);
    drawLighthouseAndCottage(ctx, time, lampLit);
    drawWoodenCrate(ctx, flags);
    drawTalkingMailbox(ctx, s, time);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Scene 2: Lighthouse Lamp Room Interior (drawRoom)
  // ---------------------------------------------------------------------------

  function drawRoomArchitecture(ctx, lampLit) {
    // Rich hand-painted wooden lighthouse interior walls (curved tower paneling)
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 495);
    wallGrad.addColorStop(0, lampLit ? '#3a2c20' : '#1b1d28');
    wallGrad.addColorStop(0.55, lampLit ? '#4b3726' : '#28242a');
    wallGrad.addColorStop(1, lampLit ? '#3a291b' : '#211c21');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, 498);

    // Vertical timber wall planks with deterministic subtle tonal variation
    const plankW = W / ENV.woodPlanks.length;
    for (let i = 0; i < ENV.woodPlanks.length; i++) {
      const wp = ENV.woodPlanks[i];
      const px = i * plankW;
      ctx.fillStyle = wp.tone >= 0
        ? 'rgba(246, 189, 82, ' + (wp.tone * (lampLit ? 0.35 : 0.14)).toFixed(3) + ')'
        : 'rgba(7, 13, 26, ' + (-wp.tone * 0.7).toFixed(3) + ')';
      ctx.fillRect(px, 46, plankW - 1, 450);

      ctx.strokeStyle = 'rgba(10, 12, 18, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 46);
      ctx.lineTo(px, 496);
      ctx.stroke();

      if (wp.hasKnot) {
        drawSoftEllipse(
          ctx,
          px + wp.knotX * plankW,
          90 + wp.knotY * 320,
          4.5,
          8.5,
          'rgba(18, 12, 8, 0.32)',
          1
        );
      }
    }

    // Horizontal beadboard wainscot & chair rail molding
    ctx.fillStyle = lampLit ? '#342417' : '#1c181d';
    ctx.fillRect(0, 344, W, 152);
    ctx.fillStyle = lampLit ? '#5b4129' : '#352a26';
    ctx.fillRect(0, 336, W, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(0, 348, W, 5);

    // Heavy structural vertical timber beams framing the circular tower interior
    const beamXs = [0, 224, 502, 792, 1188];
    for (let i = 0; i < beamXs.length; i++) {
      const bx = beamXs[i];
      ctx.fillStyle = lampLit ? '#3d2a1b' : '#1a171c';
      ctx.fillRect(bx, 0, 28, 498);
      ctx.fillStyle = lampLit ? 'rgba(230, 190, 108, 0.12)' : 'rgba(168, 198, 232, 0.06)';
      ctx.fillRect(bx + 2, 0, 5, 498);
    }

    // Timber ceiling beam & diagonal knee braces across the top
    ctx.fillStyle = '#181417';
    ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = lampLit ? '#493321' : '#262022';
    ctx.fillRect(0, 44, W, 10);

    // Atmospheric lighthouse wall props (mounted barometer & coiled rope on right wall)
    // Hanging nautical chart pinned above work_table (x: 920..1084, y: 120..248)
    ctx.save();
    ctx.fillStyle = 'rgba(7, 13, 26, 0.45)';
    ctx.fillRect(928, 128, 166, 122);
    ctx.fillStyle = lampLit ? P.creamPaper : '#c9beaa';
    ctx.fillRect(922, 122, 166, 122);
    ctx.strokeStyle = P.parchmentBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(926, 126, 158, 114);
    // Painted coastline contour & compass rose on map
    ctx.fillStyle = 'rgba(72, 104, 132, 0.28)';
    ctx.beginPath();
    ctx.moveTo(928, 128);
    ctx.lineTo(1018, 128);
    ctx.quadraticCurveTo(995, 178, 1034, 212);
    ctx.lineTo(1010, 238);
    ctx.lineTo(928, 238);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 58, 40, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1046, 164, 15, 0, Math.PI * 2);
    ctx.moveTo(1046, 145);
    ctx.lineTo(1046, 183);
    ctx.moveTo(1027, 164);
    ctx.lineTo(1065, 164);
    ctx.stroke();
    // Brass corner pins
    ctx.fillStyle = P.brassLight;
    ctx.fillRect(927, 126, 5, 5);
    ctx.fillRect(1078, 126, 5, 5);
    ctx.restore();

    // Brass barometer mounted left of work table
    ctx.save();
    ctx.fillStyle = P.brassDark;
    ctx.beginPath();
    ctx.arc(854, 204, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(854, 204, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.creamWarm;
    ctx.beginPath();
    ctx.arc(854, 204, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.inkDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(854, 204);
    ctx.lineTo(864, 196);
    ctx.stroke();
    ctx.restore();

    // Wooden floorboards in subtle perspective (y: 494..PLAY_H)
    const floorGrad = ctx.createLinearGradient(0, 494, 0, PLAY_H);
    floorGrad.addColorStop(0, lampLit ? '#3f2a19' : '#211917');
    floorGrad.addColorStop(1, lampLit ? '#2d1e12' : '#141114');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 494, W, PLAY_H - 494);

    // Baseboard shadow
    ctx.fillStyle = 'rgba(7, 10, 18, 0.52)';
    ctx.fillRect(0, 492, W, 8);

    // Floorboard horizontal seams & radiating plank lines
    ctx.strokeStyle = 'rgba(8, 10, 16, 0.44)';
    ctx.lineWidth = 1.6;
    for (let fy = 516; fy < PLAY_H; fy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.lineTo(W, fy);
      ctx.stroke();
    }
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + k * 145, 496);
      ctx.lineTo(W * 0.5 + k * 215, PLAY_H);
      ctx.stroke();
    }
  }

  function drawRoomStormWindow(ctx, t, lampLit) {
    // Hotspot: storm_window { x: 254, y: 96, w: 236, h: 230 } -> x: 254..490, y: 96..326
    const x = 262;
    const y = 104;
    const w = 220;
    const h = 212;

    // Outer recessed timber frame shadow
    ctx.fillStyle = '#12151e';
    roundRectPath(ctx, x - 10, y - 10, w + 20, h + 22, 6);
    ctx.fill();

    // Clip to window opening to paint storm view outside
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Storm sky outside
    const skyG = ctx.createLinearGradient(0, y, 0, y + h * 0.65);
    skyG.addColorStop(0, P.stormSkyTop);
    skyG.addColorStop(1, P.stormSkyHorizon);
    ctx.fillStyle = skyG;
    ctx.fillRect(x, y, w, h);

    // Drifting storm clouds visible through panes
    for (let i = 0; i < 4; i++) {
      const cx = x + ((i * 74 + t * (9 + i * 2)) % (w + 90)) - 45;
      const cy = y + 36 + (i % 2) * 34;
      drawSoftEllipse(ctx, cx, cy, 52, 16, P.cloudShadow, 0.72);
    }

    // Sweeping golden beacon beam illuminating clouds & sea outside when lit!
    if (lampLit) {
      const sweep = Math.sin(t * 0.85);
      const beamY = y + 70 + sweep * 18;
      const bGrad = ctx.createLinearGradient(x + w, y + 60, x, beamY);
      bGrad.addColorStop(0, 'rgba(255, 240, 178, 0.56)');
      bGrad.addColorStop(0.55, 'rgba(246, 189, 82, 0.25)');
      bGrad.addColorStop(1, 'rgba(246, 189, 82, 0.04)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(x + w, y + 40);
      ctx.lineTo(x, beamY - 46);
      ctx.lineTo(x, beamY + 46);
      ctx.lineTo(x + w, y + 90);
      ctx.closePath();
      ctx.fill();
    }

    // Dark stormy ocean outside
    const seaY = y + 132;
    ctx.fillStyle = P.seaDeep;
    ctx.fillRect(x, seaY, w, h - 132);
    // Whitecaps
    for (let i = 0; i < 9; i++) {
      const wx = x + ((i * 34 + t * 14) % (w + 30)) - 15;
      const wy = seaY + 14 + (i % 4) * 16;
      drawSoftEllipse(ctx, wx, wy, 12, 2, lampLit ? '#d4d6c4' : P.seaFoam, 0.42);
    }

    // Two tiny distant ship lanterns blinking past the breakers
    const b1 = 0.45 + 0.55 * Math.sin(t * 2.3);
    const b2 = 0.45 + 0.55 * Math.sin(t * 2.0 + 1.5);
    drawGlowHalo(ctx, x + 58, seaY + 4, 1, 10, 'rgba(255, 214, 130, ' + (0.6 * b1).toFixed(2) + ')', 'rgba(255, 214, 130, 0)');
    drawGlowHalo(ctx, x + 154, seaY + 8, 1, 9, 'rgba(255, 214, 130, ' + (0.55 * b2).toFixed(2) + ')', 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = P.amberCore;
    ctx.fillRect(x + 57, seaY + 3, 2.5, 2.5);
    ctx.fillRect(x + 153, seaY + 7, 2.5, 2.5);

    // Rain streaks hammering across the window glass
    ctx.strokeStyle = 'rgba(176, 206, 235, 0.34)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < ENV.windowRain.length; i++) {
      const r = ENV.windowRain[i];
      const ry = y + ((r.y0 + t * r.speed) % (h + 40)) - 20;
      const rx = x + ((r.x0 - t * r.speed * 0.25) % (w + 40) + (w + 40)) % (w + 40) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - r.len * 0.25, ry + r.len);
      ctx.stroke();
    }

    ctx.restore();

    // Timber window casing & mullion crossbars
    ctx.strokeStyle = lampLit ? '#5b4028' : '#322929';
    ctx.lineWidth = 10;
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);

    ctx.fillStyle = lampLit ? '#4e3722' : '#2a2224';
    ctx.fillRect(x + w * 0.5 - 4, y, 8, h);
    ctx.fillRect(x, y + h * 0.48 - 4, w, 8);

    // Deep interior windowsill
    ctx.fillStyle = lampLit ? '#684a2d' : '#3a3030';
    ctx.fillRect(x - 16, y + h + 4, w + 32, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - 14, y + h + 16, w + 28, 6);

    // Cool moonlight / storm spill cast down onto the floor below the window
    if (!lampLit) {
      drawSoftEllipse(ctx, x + w * 0.5, 526, 108, 18, 'rgba(116, 152, 192, 0.11)', 1);
    }
  }

  function drawRoomExitDoor(ctx, lampLit) {
    // Hotspot: exit_door { x: 88, y: 312, w: 128, h: 224 } -> x: 88..216, y: 312..536
    const x = 94;
    const y = 316;
    const w = 116;
    const h = 216;

    // Cold night air draft sliver along floor threshold
    drawSoftEllipse(ctx, x + w * 0.5, y + h + 2, 66, 9, 'rgba(130, 170, 215, 0.18)', 1);

    // Heavy wooden frame
    ctx.fillStyle = lampLit ? '#3a2718' : '#1b181d';
    ctx.fillRect(x - 10, y - 10, w + 20, h + 12);

    // Door body planks
    ctx.fillStyle = lampLit ? '#5a3c24' : '#352721';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#1d1410';
    ctx.lineWidth = 2;
    for (let px = x + 23; px < x + w - 4; px += 23) {
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
      ctx.stroke();
    }

    // Cross battens & iron strap hinges
    ctx.fillStyle = lampLit ? '#4a301c' : '#2a1f1b';
    ctx.fillRect(x + 4, y + 96, w - 8, 14);
    ctx.fillRect(x + 4, y + 178, w - 8, 14);

    ctx.fillStyle = P.crateIron;
    ctx.fillRect(x, y + 48, 34, 8);
    ctx.fillRect(x, y + 154, 34, 8);

    // Small round storm porthole window near top of exit door
    const phX = x + w * 0.5;
    const phY = y + 46;
    ctx.fillStyle = P.brassDark;
    ctx.beginPath();
    ctx.arc(phX, phY, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.stormSkyMid;
    ctx.beginPath();
    ctx.arc(phX, phY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(176, 206, 235, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(phX - 8, phY - 10);
    ctx.lineTo(phX - 12, phY + 6);
    ctx.moveTo(phX + 6, phY - 6);
    ctx.lineTo(phX + 2, phY + 9);
    ctx.stroke();

    // Brass latch handle
    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(x + w - 18, y + 124, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + w - 28, y + 122, 12, 4);
  }

  function drawLampApparatus(ctx, flags, t) {
    // Hotspot: lamp_apparatus { x: 538, y: 128, w: 224, h: 392 } -> x: 538..762, y: 128..520
    const cx = 650;
    const lensFitted = Boolean(flags && flags.lensFitted);
    const oilFilled = Boolean(flags && flags.oilFilled);
    const wickFitted = Boolean(flags && flags.wickFitted);
    const lampLit = Boolean(flags && flags.lampLit);
    const readyToLight = lensFitted && oilFilled && wickFitted && !lampLit;

    // Ground shadow under pedestal table
    drawSoftEllipse(ctx, cx, 520, 108, 17, P.nightInk, 0.65);

    // Warm radiance behind apparatus when lit
    if (lampLit) {
      const flicker = 0.94 + 0.06 * Math.sin(t * 11) + 0.03 * Math.cos(t * 19);
      drawGlowHalo(ctx, cx, 236, 20, 390 * flicker, 'rgba(255, 243, 196, 0.48)', 'rgba(246, 189, 82, 0)');
      drawGlowHalo(ctx, cx, 236, 10, 165 * flicker, 'rgba(255, 248, 214, 0.65)', 'rgba(246, 189, 82, 0)');
    }

    // 1) Heavy Wooden Pedestal Table (y: 382..518)
    // Back splayed wooden legs
    ctx.fillStyle = lampLit ? '#3a2515' : '#231915';
    ctx.fillRect(cx - 72, 394, 18, 122);
    ctx.fillRect(cx + 54, 394, 18, 122);
    // Lower wooden cross-shelf & brass gear wheel underneath
    ctx.fillStyle = lampLit ? '#4c321d' : '#2d201a';
    ctx.fillRect(cx - 80, 466, 160, 12);
    // Central turned pedestal column
    ctx.fillStyle = lampLit ? '#5b3c22' : '#33241c';
    ctx.fillRect(cx - 24, 392, 48, 118);
    ctx.fillStyle = lampLit ? '#724d2d' : '#402e23';
    ctx.fillRect(cx - 18, 392, 12, 118);
    // Heavy circular foot base
    ctx.fillStyle = lampLit ? '#49301c' : '#261b17';
    roundRectPath(ctx, cx - 86, 504, 172, 16, 6);
    ctx.fill();

    // Tabletop plinth
    ctx.fillStyle = lampLit ? '#6e4a2b' : '#3d2d23';
    roundRectPath(ctx, cx - 98, 376, 196, 20, 5);
    ctx.fill();
    ctx.fillStyle = lampLit ? '#8a603a' : '#4f3b2e';
    ctx.fillRect(cx - 94, 377, 188, 5);
    ctx.strokeStyle = '#1b120c';
    ctx.lineWidth = 2;
    roundRectPath(ctx, cx - 98, 376, 196, 20, 5);
    ctx.stroke();

    // 2) Brass Lamp Base & Oil Reservoir (y: 306..378)
    // Stepped cast-iron / brass mounting ring
    ctx.fillStyle = P.brassDark;
    roundRectPath(ctx, cx - 72, 360, 144, 18, 4);
    ctx.fill();

    // Main cylindrical brass oil reservoir tank
    const tankGrad = ctx.createLinearGradient(cx - 60, 0, cx + 60, 0);
    tankGrad.addColorStop(0, P.brassDark);
    tankGrad.addColorStop(0.28, P.brassLight);
    tankGrad.addColorStop(0.65, P.brassMid);
    tankGrad.addColorStop(1, P.brassDark);
    ctx.fillStyle = tankGrad;
    roundRectPath(ctx, cx - 58, 312, 116, 52, 8);
    ctx.fill();
    ctx.strokeStyle = '#3a260c';
    ctx.lineWidth = 2;
    roundRectPath(ctx, cx - 58, 312, 116, 52, 8);
    ctx.stroke();

    // Oil filler neck on right side of reservoir
    ctx.fillStyle = P.brassMid;
    ctx.fillRect(cx + 38, 300, 14, 14);
    ctx.fillStyle = oilFilled ? P.brassLight : '#3f2c14';
    ctx.fillRect(cx + 35, 296, 20, 6);

    // Front vertical glass OIL SIGHT-GAUGE (clearly shows oilFilled state!)
    const gx = cx - 10;
    const gy = 320;
    const gw = 20;
    const gh = 36;
    ctx.fillStyle = '#1b191a';
    roundRectPath(ctx, gx - 3, gy - 2, gw + 6, gh + 4, 4);
    ctx.fill();
    ctx.fillStyle = '#121822';
    ctx.fillRect(gx, gy, gw, gh);
    if (oilFilled) {
      // Filled warm golden lamp oil with glowing meniscus
      const oilGrad = ctx.createLinearGradient(gx, gy + 5, gx, gy + gh);
      oilGrad.addColorStop(0, P.amberGlow);
      oilGrad.addColorStop(0.35, P.amberWarm);
      oilGrad.addColorStop(1, '#9d5314');
      ctx.fillStyle = oilGrad;
      ctx.fillRect(gx + 1, gy + 6, gw - 2, gh - 7);
      ctx.fillStyle = P.amberCore;
      ctx.fillRect(gx + 1, gy + 5, gw - 2, 2.5);
    } else {
      // Empty sight glass tick marks
      ctx.strokeStyle = 'rgba(168, 227, 245, 0.25)';
      ctx.lineWidth = 1.2;
      for (let ty = gy + 8; ty < gy + gh; ty += 8) {
        ctx.beginPath();
        ctx.moveTo(gx + 3, ty);
        ctx.lineTo(gx + 10, ty);
        ctx.stroke();
      }
    }
    // Glass highlight streak on sight gauge
    ctx.fillStyle = 'rgba(238, 251, 255, 0.28)';
    ctx.fillRect(gx + 3, gy + 2, 3, gh - 4);

    // 3) Central Brass Burner Collar & Braided Wick (y: 264..314)
    ctx.fillStyle = P.brassMid;
    ctx.beginPath();
    ctx.moveTo(cx - 28, 312);
    ctx.lineTo(cx - 20, 282);
    ctx.lineTo(cx + 20, 282);
    ctx.lineTo(cx + 28, 312);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = P.brassLight;
    ctx.fillRect(cx - 22, 278, 44, 7);
    // Wick adjustment thumb-wheel
    ctx.strokeStyle = P.brassLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 20, 294);
    ctx.lineTo(cx + 38, 294);
    ctx.stroke();
    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(cx + 40, 294, 5, 0, Math.PI * 2);
    ctx.fill();

    // WICK SLOT (shows wickFitted clearly!)
    if (wickFitted) {
      // Bone-dry braided cotton wick protruding cleanly from burner crown
      ctx.fillStyle = P.wickIvory;
      roundRectPath(ctx, cx - 8, 254, 16, 26, 4);
      ctx.fill();
      ctx.strokeStyle = P.creamMuted;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 6, 260);
      ctx.lineTo(cx + 6, 266);
      ctx.moveTo(cx - 6, 268);
      ctx.lineTo(cx + 6, 274);
      ctx.moveTo(cx + 6, 260);
      ctx.lineTo(cx - 6, 266);
      ctx.stroke();
      // Slightly charred tip if lit
      if (lampLit) {
        ctx.fillStyle = '#4a2c15';
        ctx.fillRect(cx - 6, 253, 12, 5);
      }
    } else {
      // Empty dark burner throat waiting for wick
      ctx.fillStyle = '#141112';
      ctx.fillRect(cx - 10, 275, 20, 5);
    }

    // 4) Brass Prism Cradle Arms & Top Ventilation Hood (y: 134..294)
    // Back vertical brass struts
    ctx.strokeStyle = P.brassDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 62, 312);
    ctx.lineTo(cx - 66, 170);
    ctx.moveTo(cx + 62, 312);
    ctx.lineTo(cx + 66, 170);
    ctx.stroke();

    // Open circular brass cradle ring (always visible; holds the Fresnel lens)
    ctx.strokeStyle = P.brassMid;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 236, 56, 0, Math.PI * 2);
    ctx.stroke();

    // 5) FLAME when lampLit (drawn behind the front prism glass refraction!)
    if (lampLit) {
      const sway = Math.sin(t * 14) * 2.5;
      const stretch = 1 + Math.sin(t * 18) * 0.08;
      // Outer orange-gold flame
      ctx.fillStyle = P.amberWarm;
      ctx.beginPath();
      ctx.moveTo(cx - 15, 256);
      ctx.quadraticCurveTo(cx - 18, 224, cx + sway, 256 - 58 * stretch);
      ctx.quadraticCurveTo(cx + 18, 224, cx + 15, 256);
      ctx.closePath();
      ctx.fill();
      // Middle bright flame
      ctx.fillStyle = P.candleFlame;
      ctx.beginPath();
      ctx.moveTo(cx - 10, 255);
      ctx.quadraticCurveTo(cx - 11, 232, cx + sway * 0.7, 255 - 42 * stretch);
      ctx.quadraticCurveTo(cx + 11, 232, cx + 10, 255);
      ctx.closePath();
      ctx.fill();
      // White-hot core
      ctx.fillStyle = P.amberCore;
      ctx.beginPath();
      ctx.ellipse(cx + sway * 0.3, 246, 5.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6) FRESNEL LENS PRISM ASSEMBLY (clearly shown when lensFitted!)
    if (lensFitted) {
      ctx.save();
      // Translucent faceted Fresnel bullseye drum
      const lensGrad = ctx.createRadialGradient(cx, 236, 4, cx, 236, 54);
      if (lampLit) {
        lensGrad.addColorStop(0, 'rgba(255, 251, 226, 0.88)');
        lensGrad.addColorStop(0.45, 'rgba(255, 212, 116, 0.56)');
        lensGrad.addColorStop(0.82, 'rgba(168, 227, 245, 0.42)');
        lensGrad.addColorStop(1, 'rgba(230, 190, 108, 0.58)');
      } else {
        lensGrad.addColorStop(0, 'rgba(238, 251, 255, 0.52)');
        lensGrad.addColorStop(0.55, 'rgba(168, 227, 245, 0.36)');
        lensGrad.addColorStop(1, 'rgba(116, 178, 206, 0.48)');
      }
      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.arc(cx, 236, 52, 0, Math.PI * 2);
      ctx.fill();

      // Concentric Fresnel stepped prism rings
      const rings = [14, 26, 38, 49];
      for (let i = 0; i < rings.length; i++) {
        ctx.strokeStyle = lampLit
          ? 'rgba(255, 243, 196, 0.78)'
          : 'rgba(238, 251, 255, 0.62)';
        ctx.lineWidth = i === 0 ? 2.4 : 1.7;
        ctx.beginPath();
        ctx.arc(cx, 236, rings[i], 0, Math.PI * 2);
        ctx.stroke();
      }

      // Diagonal crystal glint highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, 236, 42, -2.5, -1.7);
      ctx.stroke();

      // Clamped brass rim & fasteners
      ctx.strokeStyle = P.brassLight;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, 236, 54, 0, Math.PI * 2);
      ctx.stroke();
      // Four clamp screws
      const clamps = [[0, -54], [54, 0], [0, 54], [-54, 0]];
      ctx.fillStyle = P.brassLight;
      for (let i = 0; i < clamps.length; i++) {
        ctx.beginPath();
        ctx.arc(cx + clamps[i][0], 236 + clamps[i][1], 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Empty cradle visual cue: open clamp hooks + dashed brass ghost alignment arc
      ctx.save();
      ctx.strokeStyle = 'rgba(230, 190, 108, 0.22)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, 236, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 7) Brass Ventilation Hood & Chimney Crown (y: 132..176)
    ctx.fillStyle = P.brassDark;
    ctx.beginPath();
    ctx.moveTo(cx - 70, 174);
    ctx.lineTo(cx - 34, 146);
    ctx.lineTo(cx + 34, 146);
    ctx.lineTo(cx + 70, 174);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = P.brassMid;
    ctx.beginPath();
    ctx.moveTo(cx - 58, 172);
    ctx.lineTo(cx - 28, 148);
    ctx.lineTo(cx + 12, 148);
    ctx.lineTo(cx + 22, 172);
    ctx.closePath();
    ctx.fill();
    // Top brass flue & ring
    ctx.fillStyle = P.brassLight;
    ctx.fillRect(cx - 22, 134, 44, 14);
    ctx.fillStyle = P.brassDark;
    ctx.fillRect(cx - 28, 130, 56, 6);

    // Subtle "ready to strike flint" golden pulse ring when all 3 parts fitted
    if (readyToLight) {
      const pulse = 0.35 + 0.35 * Math.sin(t * 4.5);
      drawGlowHalo(ctx, cx, 236, 12, 82, 'rgba(255, 224, 128, ' + pulse.toFixed(2) + ')', 'rgba(246, 189, 82, 0)');
    }

    // Compact 3-part brass status medallions inlaid on the tabletop apron
    const pipItems = [
      { ox: -34, done: lensFitted, color: P.lensGlass },
      { ox: 0, done: oilFilled, color: P.amberGlow },
      { ox: 34, done: wickFitted, color: P.wickIvory }
    ];
    for (let i = 0; i < pipItems.length; i++) {
      const pip = pipItems[i];
      ctx.fillStyle = '#1b140f';
      ctx.beginPath();
      ctx.arc(cx + pip.ox, 386, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pip.done ? pip.color : '#3c322b';
      ctx.beginPath();
      ctx.arc(cx + pip.ox, 386, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWorkTable(ctx, flags, t) {
    // Hotspot: work_table { x: 876, y: 368, w: 264, h: 168 } -> x: 876..1140, y: 368..536
    const x = 882;
    const y = 414;
    const w = 250;
    const h = 118;
    const lampLit = Boolean(flags && flags.lampLit);

    // Floor contact shadow
    drawSoftEllipse(ctx, x + w * 0.5, y + h + 2, 134, 14, P.nightInk, 0.62);

    // Sturdy timber table legs & lower storage shelf
    ctx.fillStyle = lampLit ? '#432c19' : '#261b16';
    ctx.fillRect(x + 14, y + 12, 18, h - 10);
    ctx.fillRect(x + w - 32, y + 12, 18, h - 10);
    // Lower plank shelf with spare jars/tools
    ctx.fillStyle = lampLit ? '#4f3520' : '#2e211a';
    ctx.fillRect(x + 22, y + 76, w - 44, 11);
    // Tool tin & rag on lower shelf
    ctx.fillStyle = '#4f5e70';
    ctx.fillRect(x + 48, y + 54, 28, 22);
    ctx.fillStyle = '#7b3e33';
    ctx.fillRect(x + 158, y + 60, 38, 16);

    // Front apron & drawer with brass pull
    ctx.fillStyle = lampLit ? '#593b22' : '#35261d';
    ctx.fillRect(x + 12, y + 14, w - 24, 30);
    ctx.strokeStyle = '#1c130d';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x + 44, y + 20, w - 88, 20);
    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + 30, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Thick wooden workbench tabletop
    ctx.fillStyle = lampLit ? '#724e2f' : '#433126';
    roundRectPath(ctx, x, y, w, 16, 4);
    ctx.fill();
    ctx.fillStyle = lampLit ? '#8c623d' : '#553f31';
    ctx.fillRect(x + 4, y + 2, w - 8, 4);

    // Open keeper's shift logbook & checklist on left-center of workbench
    const bx = x + 28;
    const by = y - 10;
    ctx.fillStyle = '#4e2f1e';
    ctx.fillRect(bx - 3, by + 6, 98, 10);
    ctx.fillStyle = P.creamPaper;
    ctx.beginPath();
    ctx.moveTo(bx, by + 10);
    ctx.lineTo(bx + 10, by - 4);
    ctx.lineTo(bx + 46, by - 2);
    ctx.lineTo(bx + 82, by - 4);
    ctx.lineTo(bx + 92, by + 10);
    ctx.closePath();
    ctx.fill();
    // Subtle checklist lines on open book
    ctx.strokeStyle = 'rgba(69, 77, 94, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bx + 15, by + 1);
    ctx.lineTo(bx + 40, by + 1);
    ctx.moveTo(bx + 14, by + 5);
    ctx.lineTo(bx + 38, by + 5);
    ctx.moveTo(bx + 52, by + 1);
    ctx.lineTo(bx + 78, by + 1);
    ctx.moveTo(bx + 54, by + 5);
    ctx.lineTo(bx + 76, by + 5);
    ctx.stroke();

    // Brass flint striker & calipers beside logbook
    ctx.strokeStyle = P.brassLight;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 140, y + 2);
    ctx.lineTo(x + 162, y - 4);
    ctx.lineTo(x + 170, y + 3);
    ctx.stroke();

    // Cozy flickering tallow candle in brass saucer on right side of workbench
    const candleX = x + 206;
    const candleBaseY = y + 2;
    const flick = 0.88 + 0.12 * Math.sin(t * 9.5 + 1.2);
    drawGlowHalo(
      ctx,
      candleX,
      candleBaseY - 34,
      4,
      lampLit ? 84 : 112,
      'rgba(255, 207, 107, ' + (0.34 * flick).toFixed(2) + ')',
      'rgba(242, 168, 65, 0)'
    );
    // Brass saucer
    ctx.fillStyle = P.brassMid;
    ctx.beginPath();
    ctx.ellipse(candleX, candleBaseY, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cream wax stub
    ctx.fillStyle = P.creamPaper;
    roundRectPath(ctx, candleX - 6, candleBaseY - 26, 12, 26, 2);
    ctx.fill();
    // Tiny flame
    const fSway = Math.sin(t * 12) * 1.3;
    ctx.fillStyle = P.amberWarm;
    ctx.beginPath();
    ctx.moveTo(candleX - 4.5, candleBaseY - 26);
    ctx.quadraticCurveTo(candleX - 5, candleBaseY - 36, candleX + fSway, candleBaseY - 43 * flick);
    ctx.quadraticCurveTo(candleX + 5, candleBaseY - 36, candleX + 4.5, candleBaseY - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = P.amberCore;
    ctx.beginPath();
    ctx.ellipse(candleX + fSway * 0.4, candleBaseY - 31, 2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRoom(ctx, state, t) {
    const s = resolveState(state);
    const time = resolveTime(s, t);
    const flags = s.flags || {};
    const lampLit = Boolean(flags.lampLit);

    ctx.save();
    drawRoomArchitecture(ctx, lampLit);
    drawRoomStormWindow(ctx, time, lampLit);
    drawRoomExitDoor(ctx, lampLit);
    drawWorkTable(ctx, flags, time);
    drawLampApparatus(ctx, flags, time);

    // Overall cozy ambient light wash across room when lit
    if (lampLit) {
      const roomGlow = ctx.createRadialGradient(650, 236, 40, 650, 300, 740);
      roomGlow.addColorStop(0, 'rgba(255, 232, 158, 0.22)');
      roomGlow.addColorStop(0.55, 'rgba(246, 189, 82, 0.08)');
      roomGlow.addColorStop(1, 'rgba(217, 138, 43, 0)');
      ctx.fillStyle = roomGlow;
      ctx.fillRect(0, 0, W, PLAY_H);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Character: Young Lighthouse Keeper (drawKeeper)
  // ---------------------------------------------------------------------------

  function drawKeeper(ctx, state, t) {
    const isFullState = state && state.player;
    const s = isFullState ? state : resolveState(null);
    const player = isFullState ? state.player : (state || s.player);
    const time = resolveTime(s, t);
    const flags = s.flags || {};

    const px = player && typeof player.x === 'number' ? player.x : 440;
    const py = player && typeof player.y === 'number' ? player.y : 540;
    const facing = player && player.facing === -1 ? -1 : 1;
    const walking = Boolean(player && player.walking);
    const phase = player && typeof player.walkPhase === 'number' ? player.walkPhase : 0;

    const walkBob = walking ? Math.abs(Math.sin(phase)) * 6.0 : Math.sin(time * 2.2) * 1.4;
    const stride = walking ? Math.sin(phase) : 0;
    const bodyTilt = walking ? 0.045 : 0;
    const scarfFlutter = s.scene === 'cliff'
      ? Math.sin(time * 6.5) * 4.5 + (walking ? 3 : 1.5)
      : Math.sin(time * 2.4) * 1.2;

    ctx.save();
    ctx.translate(px, py);

    // Soft elliptical ground shadow anchored at feet
    drawSoftEllipse(ctx, 0, 2, 26 - walkBob * 0.6, 7.5, P.nightInk, 0.56);

    ctx.scale(facing, 1);

    // Back & front rain boots (alternating stride)
    const backLegX = -5 - stride * 10;
    const frontLegX = 5 + stride * 10;
    const backLift = walking ? Math.max(0, -Math.cos(phase)) * 4.5 : 0;
    const frontLift = walking ? Math.max(0, Math.cos(phase)) * 4.5 : 0;

    // Back boot
    ctx.fillStyle = '#121824';
    roundRectPath(ctx, backLegX - 6, -24 - backLift, 11, 22, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(backLegX + 2, -3 - backLift, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front boot
    ctx.fillStyle = P.keeperBoots;
    roundRectPath(ctx, frontLegX - 6, -24 - frontLift, 11, 22, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(frontLegX + 3, -3 - frontLift, 9.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Boot yellow cuff trim
    ctx.fillStyle = P.keeperCoatShade;
    ctx.fillRect(frontLegX - 6, -23 - frontLift, 11, 3);

    // Upper body with walk bob & slight forward lean
    ctx.save();
    ctx.translate(0, -walkBob);
    ctx.rotate(bodyTilt);

    // Trailing red wool scarf tail behind shoulder
    ctx.fillStyle = '#852e2a';
    ctx.beginPath();
    ctx.moveTo(-8, -76);
    ctx.quadraticCurveTo(-24 - scarfFlutter * 0.7, -72 + scarfFlutter * 0.3, -32 - scarfFlutter, -60 + scarfFlutter * 0.5);
    ctx.lineTo(-24 - scarfFlutter, -53 + scarfFlutter * 0.5);
    ctx.quadraticCurveTo(-17 - scarfFlutter * 0.5, -63, -4, -67);
    ctx.closePath();
    ctx.fill();

    // Back arm sleeve (swings opposite to front leg)
    ctx.save();
    ctx.translate(6, -70);
    ctx.rotate(-stride * 0.36 + 0.12);
    ctx.fillStyle = P.keeperCoatShade;
    roundRectPath(ctx, -5, 0, 11, 30, 5);
    ctx.fill();
    ctx.fillStyle = P.keeperSkin;
    ctx.beginPath();
    ctx.arc(1, 31, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Iconic flared A-line yellow slicker raincoat silhouette
    ctx.fillStyle = P.keeperCoat;
    ctx.beginPath();
    ctx.moveTo(-14, -76);
    ctx.lineTo(12, -76);
    ctx.quadraticCurveTo(22, -48, 25, -20);
    ctx.quadraticCurveTo(0, -14, -27, -20);
    ctx.quadraticCurveTo(-22, -48, -14, -76);
    ctx.closePath();
    ctx.fill();

    // Shaded back half of raincoat for hand-painted form
    ctx.fillStyle = P.keeperCoatShade;
    ctx.beginPath();
    ctx.moveTo(-14, -76);
    ctx.lineTo(-2, -76);
    ctx.quadraticCurveTo(-4, -48, -6, -18);
    ctx.quadraticCurveTo(-17, -18, -27, -20);
    ctx.quadraticCurveTo(-22, -48, -14, -76);
    ctx.closePath();
    ctx.fill();

    // Bright rain-sheen highlight on front lapel & shoulder
    ctx.fillStyle = '#f5cf6b';
    ctx.beginPath();
    ctx.moveTo(5, -74);
    ctx.lineTo(11, -74);
    ctx.quadraticCurveTo(18, -48, 20, -22);
    ctx.lineTo(14, -21);
    ctx.quadraticCurveTo(13, -48, 5, -74);
    ctx.closePath();
    ctx.fill();

    // Coat placket seam, brass snap buttons & pocket flap
    ctx.strokeStyle = '#805914';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -72);
    ctx.lineTo(11, -18);
    ctx.stroke();

    ctx.fillStyle = P.brassLight;
    ctx.beginPath();
    ctx.arc(8.5, -60, 2, 0, Math.PI * 2);
    ctx.arc(9.5, -48, 2, 0, Math.PI * 2);
    ctx.arc(10.5, -36, 2, 0, Math.PI * 2);
    ctx.fill();

    // Coat outline
    ctx.strokeStyle = 'rgba(29, 34, 46, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, -76);
    ctx.lineTo(12, -76);
    ctx.quadraticCurveTo(22, -48, 25, -20);
    ctx.quadraticCurveTo(0, -14, -27, -20);
    ctx.quadraticCurveTo(-22, -48, -14, -76);
    ctx.closePath();
    ctx.stroke();

    // Front swinging arm sleeve
    ctx.save();
    ctx.translate(-5, -69);
    ctx.rotate(stride * 0.42 - 0.08);
    ctx.fillStyle = P.keeperCoat;
    roundRectPath(ctx, -6, 0, 12, 30, 5);
    ctx.fill();
    ctx.strokeStyle = P.keeperCoatShade;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -6, 0, 12, 30, 5);
    ctx.stroke();
    // Hand
    ctx.fillStyle = P.keeperSkin;
    ctx.beginPath();
    ctx.arc(0, 31, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Snug red wool neck scarf wrap
    ctx.fillStyle = P.keeperScarf;
    roundRectPath(ctx, -14, -81, 28, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#c44d46';
    ctx.fillRect(-10, -80, 18, 3);

    // Young keeper's head & face (3/4 profile)
    ctx.fillStyle = P.keeperSkin;
    ctx.beginPath();
    ctx.ellipse(2, -93, 12.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm rosy wind-chilled cheek ellipse
    drawSoftEllipse(ctx, 8, -90, 3.6, 2.3, '#df8a78', 0.45);

    // Hair tuft tucked beneath sou'wester hat
    ctx.fillStyle = P.keeperHair;
    ctx.beginPath();
    ctx.moveTo(-11, -96);
    ctx.quadraticCurveTo(-13, -84, -5, -82);
    ctx.lineTo(-2, -88);
    ctx.quadraticCurveTo(2, -97, 11, -98);
    ctx.lineTo(-8, -104);
    ctx.closePath();
    ctx.fill();

    // Expressive eye + subtle nose & calm smile
    ctx.fillStyle = P.inkDark;
    ctx.beginPath();
    ctx.arc(8.5, -94, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9.1, -94.7, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#996c52';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7, -86);
    ctx.quadraticCurveTo(10, -85, 12, -86.5);
    ctx.stroke();

    // Classic Yellow Sou'wester Rain Hat (long back rain-cape brim, upturned front visor)
    // Underside shadow of brim
    ctx.fillStyle = P.keeperCoatShade;
    ctx.beginPath();
    ctx.moveTo(-25, -92);
    ctx.quadraticCurveTo(-4, -96, 21, -100);
    ctx.quadraticCurveTo(4, -105, -25, -92);
    ctx.closePath();
    ctx.fill();

    // Hat crown dome
    ctx.fillStyle = P.keeperCoat;
    ctx.beginPath();
    ctx.moveTo(-14, -99);
    ctx.quadraticCurveTo(-12, -118, 2, -117);
    ctx.quadraticCurveTo(15, -116, 15, -101);
    ctx.closePath();
    ctx.fill();

    // Signature sou'wester sweeping brim (long protective rear flange + flared front brim)
    ctx.fillStyle = P.keeperCoat;
    ctx.beginPath();
    ctx.moveTo(-26, -91);
    ctx.quadraticCurveTo(-16, -102, -4, -104);
    ctx.quadraticCurveTo(10, -106, 22, -102);
    ctx.quadraticCurveTo(17, -96, 6, -96);
    ctx.quadraticCurveTo(-10, -95, -24, -87);
    ctx.closePath();
    ctx.fill();

    // Hat highlight & seam detail
    ctx.fillStyle = '#f7d87c';
    ctx.beginPath();
    ctx.ellipse(2, -110, 7.5, 3, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b6016';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-25, -90);
    ctx.quadraticCurveTo(-6, -97, 21, -101);
    ctx.stroke();

    // Subtle warm golden rim light on keeper when beacon is lit
    if (flags.lampLit) {
      drawSoftEllipse(ctx, 12, -62, 16, 44, P.amberGlow, 0.12);
    }

    ctx.restore();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Interactive Hotspot Hints & Hover Tooltip (drawHotspotHints)
  // ---------------------------------------------------------------------------

  const SPARKLE_ANCHORS = {
    wooden_crate: { rx: 0.5, ry: 0.44 },
    talking_mailbox: { rx: 0.5, ry: 0.36 },
    tower_door: { rx: 0.5, ry: 0.42 },
    beacon_top: { rx: 0.5, ry: 0.48 },
    exit_door: { rx: 0.5, ry: 0.44 },
    storm_window: { rx: 0.5, ry: 0.48 },
    lamp_apparatus: { rx: 0.5, ry: 0.34 },
    work_table: { rx: 0.45, ry: 0.34 }
  };

  function drawFourPointSparkle(ctx, x, y, radius, alpha, rot, colorCore, colorOuter) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.globalAlpha = alpha;

    // Soft outer halo
    drawGlowHalo(ctx, 0, 0, 1, radius * 2.1, colorOuter, 'rgba(246, 189, 82, 0)');

    // 4-point star
    const inner = radius * 0.24;
    ctx.fillStyle = colorCore;
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.quadraticCurveTo(inner, -inner, radius, 0);
    ctx.quadraticCurveTo(inner, inner, 0, radius);
    ctx.quadraticCurveTo(-inner, inner, -radius, 0);
    ctx.quadraticCurveTo(-inner, -inner, 0, -radius);
    ctx.closePath();
    ctx.fill();

    // Bright pinpoint center
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.4, radius * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHotspotHints(ctx, state, t, hoveredId) {
    const s = resolveState(state);
    const time = resolveTime(s, t);
    const activeHoverId = resolveHoveredId(s, hoveredId);
    const hotspots = getHotspotsForScene(s.scene);
    let hoveredSpot = null;

    ctx.save();
    for (let i = 0; i < hotspots.length; i++) {
      const h = hotspots[i];
      const isHovered = h.id === activeHoverId;
      if (isHovered) {
        hoveredSpot = h;
      }

      const anchor = SPARKLE_ANCHORS[h.id] || { rx: 0.5, ry: 0.45 };
      const sx = h.x + h.w * anchor.rx;
      const sy = h.y + h.h * anchor.ry;
      const pulse = 0.5 + 0.5 * Math.sin(time * (isHovered ? 5.2 : 2.6) + i * 1.55);

      if (isHovered) {
        // Subtle hand-painted corner brackets around hovered hotspot
        const pad = 4;
        const bx = h.x - pad;
        const by = h.y - pad;
        const bw = h.w + pad * 2;
        const bh = h.h + pad * 2;
        const corner = 16;

        ctx.save();
        ctx.strokeStyle = 'rgba(246, 189, 82, ' + (0.58 + 0.32 * pulse).toFixed(2) + ')';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        // Top-left
        ctx.moveTo(bx, by + corner);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + corner, by);
        // Top-right
        ctx.moveTo(bx + bw - corner, by);
        ctx.lineTo(bx + bw, by);
        ctx.lineTo(bx + bw, by + corner);
        // Bottom-right
        ctx.moveTo(bx + bw, by + bh - corner);
        ctx.lineTo(bx + bw, by + bh);
        ctx.lineTo(bx + bw - corner, by + bh);
        // Bottom-left
        ctx.moveTo(bx + corner, by + bh);
        ctx.lineTo(bx, by + bh);
        ctx.lineTo(bx, by + bh - corner);
        ctx.stroke();

        // Soft warm tint wash over hovered target
        ctx.fillStyle = 'rgba(246, 189, 82, ' + (0.07 + 0.04 * pulse).toFixed(2) + ')';
        roundRectPath(ctx, bx, by, bw, bh, 8);
        ctx.fill();
        ctx.restore();

        // Stronger dual sparkle on hovered hotspot
        drawFourPointSparkle(
          ctx,
          sx,
          sy,
          12 + pulse * 6,
          0.95,
          time * 0.7,
          P.amberCore,
          'rgba(246, 189, 82, 0.52)'
        );
        drawFourPointSparkle(
          ctx,
          sx,
          sy,
          7 + pulse * 3,
          0.75,
          -time * 0.9 + Math.PI * 0.25,
          '#ffffff',
          'rgba(255, 243, 196, 0.38)'
        );
      } else {
        // Gentle pulsing idle hint sparkle
        drawFourPointSparkle(
          ctx,
          sx,
          sy,
          5.5 + pulse * 3.8,
          0.34 + pulse * 0.42,
          Math.sin(time * 0.8 + i) * 0.2,
          P.amberCore,
          'rgba(246, 189, 82, 0.30)'
        );
      }
    }

    // Floating label pill for hovered hotspot (suppressed only if overlapping active dialogue heavily, otherwise neatly clamped)
    if (hoveredSpot) {
      const label = computeHotspotLabel(s, hoveredSpot);
      if (label) {
        ctx.font = '600 14px Georgia, "Times New Roman", serif';
        const textW = ctx.measureText(label).width;
        const pillW = textW + 26;
        const pillH = 30;
        let pillX = hoveredSpot.x + hoveredSpot.w * 0.5 - pillW * 0.5;
        let pillY = hoveredSpot.y - pillH - 12;

        // Flip below if too close to top of canvas (e.g. beacon_top)
        if (pillY < 16) {
          pillY = hoveredSpot.y + hoveredSpot.h + 10;
        }
        // Clamp cleanly inside play area
        pillX = Math.max(14, Math.min(W - pillW - 14, pillX));
        pillY = Math.max(14, Math.min(PLAY_H - pillH - 10, pillY));

        ctx.fillStyle = P.uiPanel;
        roundRectPath(ctx, pillX, pillY, pillW, pillH, 7);
        ctx.fill();
        ctx.strokeStyle = s.selectedItem ? P.amberGlow : P.uiBorder;
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, pillX, pillY, pillW, pillH, 7);
        ctx.stroke();

        ctx.fillStyle = s.selectedItem ? P.amberCore : P.creamPaper;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Hand-Painted Inventory Item Icons (drawItemIcon)
  // ---------------------------------------------------------------------------

  function drawItemIcon(ctx, itemId, cx, cy, size, t) {
    const s = size || 48;
    const scale = s / 48;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    if (itemId === 'brass_key') {
      // Ornate harbor brass key at jaunty diagonal
      ctx.rotate(-0.55);
      // Key bow (ring + inner harbor anchor crossbar)
      ctx.strokeStyle = P.brassDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(-12, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = P.brassLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-12, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      // Shaft
      ctx.fillStyle = P.brassMid;
      roundRectPath(ctx, -3, -3, 25, 6, 2);
      ctx.fill();
      ctx.fillStyle = P.brassLight;
      ctx.fillRect(-2, -2.5, 22, 2.2);
      // Collar rings
      ctx.fillStyle = P.brassDark;
      ctx.fillRect(0, -4.5, 3, 9);
      // Key teeth
      ctx.fillStyle = P.brassLight;
      ctx.fillRect(11, 2, 4, 8);
      ctx.fillRect(17, 2, 4, 10);
      ctx.fillStyle = P.brassDark;
      ctx.fillRect(14.5, 5, 3, 3);
    } else if (itemId === 'oil_can') {
      // Classic copper long-spouted lamp oil can
      // Loop handle left
      ctx.strokeStyle = '#7a401d';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(-11, 5, 7, Math.PI * 0.55, Math.PI * 1.55);
      ctx.stroke();
      ctx.strokeStyle = '#cf7d42';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-11, 5, 7, Math.PI * 0.55, Math.PI * 1.55);
      ctx.stroke();

      // Long angled copper spout pointing top-right
      ctx.strokeStyle = '#7a401d';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(19, -18);
      ctx.stroke();
      ctx.strokeStyle = '#e09155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(19, -18);
      ctx.stroke();

      // Golden oil drop at spout tip
      ctx.fillStyle = P.amberGlow;
      ctx.beginPath();
      ctx.arc(21, -15, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Conical copper body
      ctx.fillStyle = '#cf7d42';
      ctx.beginPath();
      ctx.moveTo(-12, 16);
      ctx.lineTo(-9, -4);
      ctx.lineTo(7, -4);
      ctx.lineTo(12, 16);
      ctx.closePath();
      ctx.fill();
      // Shaded right side & bright highlight stripe
      ctx.fillStyle = '#8b4920';
      ctx.beginPath();
      ctx.moveTo(1, -4);
      ctx.lineTo(7, -4);
      ctx.lineTo(12, 16);
      ctx.lineTo(2, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f0b17a';
      ctx.fillRect(-6, 0, 3.5, 13);
      // Brass cap
      ctx.fillStyle = P.brassLight;
      roundRectPath(ctx, -7, -9, 12, 6, 2);
      ctx.fill();
    } else if (itemId === 'lens') {
      // Luminous ringed Fresnel prism lens in brass frame
      drawGlowHalo(ctx, 0, 0, 2, 23, 'rgba(168, 227, 245, 0.36)', 'rgba(168, 227, 245, 0)');
      // Brass outer bezel
      ctx.fillStyle = P.brassMid;
      ctx.beginPath();
      ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P.brassLight;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Prism glass body
      const lg = ctx.createRadialGradient(-4, -4, 2, 0, 0, 16);
      lg.addColorStop(0, P.lensGlint);
      lg.addColorStop(0.55, P.lensGlass);
      lg.addColorStop(1, '#559db8');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.fill();

      // Stepped Fresnel concentric rings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.stroke();

      // Twinkling highlight glint
      const glint = 0.7 + 0.3 * Math.sin((t || 0) * 3.2);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + glint.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(-5, -6, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === 'lost_letter') {
      // Cream sea-damp envelope with crimson wax seal
      ctx.rotate(-0.12);
      // Envelope shadow
      ctx.fillStyle = 'rgba(7, 13, 26, 0.35)';
      roundRectPath(ctx, -18, -10, 38, 25, 3);
      ctx.fill();
      // Main parchment rectangle
      ctx.fillStyle = P.creamPaper;
      roundRectPath(ctx, -19, -12, 38, 25, 3);
      ctx.fill();
      ctx.strokeStyle = P.parchmentBorder;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Folded bottom/side crease lines
      ctx.strokeStyle = P.creamMuted;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.lineTo(-4, 0);
      ctx.moveTo(18, 12);
      ctx.lineTo(4, 0);
      ctx.stroke();

      // Top triangular envelope flap
      ctx.fillStyle = P.creamWarm;
      ctx.beginPath();
      ctx.moveTo(-18, -11);
      ctx.lineTo(0, 3);
      ctx.lineTo(18, -11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.parchmentBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Red wax seal
      ctx.fillStyle = P.waxSeal;
      ctx.beginPath();
      ctx.arc(0, 3, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d45050';
      ctx.beginPath();
      ctx.arc(-1.4, 1.6, 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === 'wick') {
      // Dry braided ivory cotton wick coiled cleanly with brass postal collar
      ctx.strokeStyle = P.creamMuted;
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2, 4, 11, 0.3, Math.PI * 1.75);
      ctx.stroke();

      ctx.strokeStyle = P.wickIvory;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.arc(-2, 4, 11, 0.3, Math.PI * 1.75);
      ctx.stroke();

      // Straight rising wick end
      ctx.strokeStyle = P.wickIvory;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(7, -3);
      ctx.lineTo(12, -16);
      ctx.stroke();

      // Braided cross-hatch texture
      ctx.strokeStyle = '#b4a07d';
      ctx.lineWidth = 1.3;
      for (let k = -1; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(6 + k * 1.4, -4 - k * 3.5);
        ctx.lineTo(12 + k * 1.1, -6 - k * 3.5);
        ctx.stroke();
      }

      // Brass/tin postal band holding coil
      ctx.fillStyle = P.brassMid;
      roundRectPath(ctx, -15, 0, 12, 9, 2);
      ctx.fill();
      ctx.fillStyle = P.brassLight;
      ctx.fillRect(-13, 2, 8, 2.5);
    } else {
      // Fallback badge if an unknown item ID appears
      ctx.fillStyle = P.brassLight;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // HUD: Objective Plaque, Dialogue Box & Bottom Inventory Strip (drawHUD)
  // ---------------------------------------------------------------------------

  function drawObjectivePlaque(ctx, state) {
    const x = L.TITLE_PLAQUE_X;
    const y = L.TITLE_PLAQUE_Y;
    const flags = (state && state.flags) || {};
    const lampLit = Boolean(flags.lampLit);
    const sceneLabel = getSceneDisplayName(state.scene).toUpperCase();
    const objectiveText = computeObjectiveText(state);

    ctx.save();
    ctx.font = '600 11px "Trebuchet MS", system-ui, sans-serif';
    const sceneW = ctx.measureText(sceneLabel).width;
    ctx.font = '500 14.5px Georgia, "Times New Roman", serif';
    const objW = ctx.measureText(objectiveText).width;

    // Keep safely clear of lighthouse beacon_top (x >= 860)
    const boxW = Math.min(770, Math.max(320, Math.max(sceneW, objW) + 64));
    const boxH = 56;

    // Translucent dark storm-ink plaque
    ctx.fillStyle = P.uiPanel;
    roundRectPath(ctx, x, y, boxW, boxH, 9);
    ctx.fill();

    // Brass border
    ctx.strokeStyle = lampLit ? P.amberGlow : P.uiBorder;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, x, y, boxW, boxH, 9);
    ctx.stroke();

    // Small lantern beacon status indicator dot on the left
    const dotX = x + 22;
    const dotY = y + boxH * 0.5;
    if (lampLit) {
      drawGlowHalo(ctx, dotX, dotY, 2, 16, 'rgba(246, 189, 82, 0.65)', 'rgba(246, 189, 82, 0)');
    }
    ctx.fillStyle = lampLit ? P.amberCore : '#3c516e';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.brassLight;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Scene heading + Objective line
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = P.brassLight;
    ctx.font = '700 11px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(sceneLabel + '  •  OBJECTIVE', x + 42, y + 10);

    ctx.fillStyle = P.creamPaper;
    ctx.font = '500 14.5px Georgia, "Times New Roman", serif';
    const maxTextW = boxW - 56;
    let displayObj = objectiveText;
    if (ctx.measureText(displayObj).width > maxTextW) {
      while (displayObj.length > 8 && ctx.measureText(displayObj + '…').width > maxTextW) {
        displayObj = displayObj.slice(0, -1);
      }
      displayObj += '…';
    }
    ctx.fillText(displayObj, x + 42, y + 28);

    ctx.restore();
  }

  function drawSpeakerBadgeIcon(ctx, speaker, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    if (speaker === C.SPEAKERS.MAILBOX) {
      // Tiny red mailbox face portrait
      ctx.fillStyle = P.mailboxRed;
      ctx.beginPath();
      ctx.moveTo(-8, 8);
      ctx.lineTo(-8, -2);
      ctx.arc(0, -2, 8, Math.PI, 0);
      ctx.lineTo(8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.creamPaper;
      ctx.beginPath();
      ctx.arc(-3, -2, 2, 0, Math.PI * 2);
      ctx.arc(3, -2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.inkDark;
      ctx.fillRect(-4, 2, 8, 2);
    } else if (speaker === C.SPEAKERS.NARRATOR) {
      // Tiny glowing beacon star
      drawFourPointSparkle(ctx, 0, 0, 8, 0.95, 0, P.amberCore, 'rgba(246, 189, 82, 0.5)');
    } else {
      // Tiny keeper sou'wester hat portrait
      ctx.fillStyle = P.keeperSkin;
      ctx.beginPath();
      ctx.arc(0, 3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.keeperCoat;
      ctx.beginPath();
      ctx.moveTo(-10, 1);
      ctx.quadraticCurveTo(0, -10, 10, 0);
      ctx.quadraticCurveTo(0, 2, -10, 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDialogueBox(ctx, state, t) {
    const dlg = state && state.currentDialogue;
    if (!dlg || !dlg.text) {
      return;
    }

    const x = L.DIALOGUE_X;
    const y = L.DIALOGUE_Y;
    const w = L.DIALOGUE_W;
    const h = L.DIALOGUE_H;
    const speaker = dlg.speaker || C.SPEAKERS.KEEPER;

    ctx.save();
    // Soft drop shadow
    ctx.fillStyle = 'rgba(4, 8, 16, 0.55)';
    roundRectPath(ctx, x + 3, y + 5, w, h, 12);
    ctx.fill();

    // Main storybook dialogue panel
    ctx.fillStyle = 'rgba(10, 18, 33, 0.94)';
    roundRectPath(ctx, x, y, w, h, 12);
    ctx.fill();

    // Double brass frame
    ctx.strokeStyle = P.uiBorder;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, w, h, 12);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(201, 156, 82, 0.25)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, x + 5, y + 5, w - 10, h - 10, 8);
    ctx.stroke();

    // Speaker nameplate pill perched at top-left
    ctx.font = '700 13.5px "Trebuchet MS", system-ui, sans-serif';
    const spW = ctx.measureText(speaker).width + 44;
    const spH = 28;
    const spX = x + 22;
    const spY = y - 15;

    let badgeBg = '#2c3d59';
    if (speaker === C.SPEAKERS.MAILBOX) {
      badgeBg = P.mailboxRed;
    } else if (speaker === C.SPEAKERS.KEEPER) {
      badgeBg = '#8c611b';
    }

    ctx.fillStyle = badgeBg;
    roundRectPath(ctx, spX, spY, spW, spH, 7);
    ctx.fill();
    ctx.strokeStyle = P.brassLight;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, spX, spY, spW, spH, 7);
    ctx.stroke();

    drawSpeakerBadgeIcon(ctx, speaker, spX + 17, spY + spH * 0.5);

    ctx.fillStyle = P.creamPaper;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(speaker, spX + 33, spY + spH * 0.5 + 0.5);

    // Wrapped dialogue line text
    ctx.fillStyle = P.creamPaper;
    ctx.font = '500 18.5px Georgia, "Times New Roman", serif';
    ctx.textBaseline = 'top';
    const lines = wrapLines(ctx, dlg.text, w - 56, 3);
    const startY = lines.length <= 2 ? y + 28 : y + 21;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 28, startY + i * 26);
    }

    // Bottom-right pulsing continue prompt
    const remaining = state.dialogueQueue ? state.dialogueQueue.length : 1;
    const promptText = remaining > 1 ? 'Click / Space to continue' : 'Click / Space to close';
    const bob = Math.sin(t * 4.8) * 2.5;
    ctx.font = '600 12px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillStyle = P.brassLight;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(promptText + '  ▸', x + w - 22 + bob * 0.5, y + h - 12);

    ctx.restore();
  }

  function drawInventoryStrip(ctx, state, t) {
    const hudY = L.HUD_Y;
    const hudH = L.HUD_HEIGHT;
    const inventory = (state && state.inventory) || [];
    const selectedItem = state && state.selectedItem;
    const hoveredSlot = state && typeof state.hoveredSlot === 'number' ? state.hoveredSlot : -1;
    const flags = (state && state.flags) || {};

    ctx.save();
    // Bottom HUD bar backdrop
    const barGrad = ctx.createLinearGradient(0, hudY, 0, H);
    barGrad.addColorStop(0, '#0c1629');
    barGrad.addColorStop(1, '#070e1c');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, hudY, W, hudH);

    // Top brass molding bar
    ctx.fillStyle = P.uiBorder;
    ctx.fillRect(0, hudY, W, 2.5);
    ctx.fillStyle = 'rgba(255, 243, 196, 0.25)';
    ctx.fillRect(0, hudY + 2.5, W, 1);

    // Left section: Satchel heading & quick status
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = P.brassLight;
    ctx.font = '700 12px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText("KEEPER'S SATCHEL", 28, hudY + 22);

    ctx.fillStyle = P.creamWarm;
    ctx.font = '500 13.5px Georgia, "Times New Roman", serif';
    if (selectedItem && C.ITEMS[selectedItem]) {
      ctx.fillStyle = P.amberGlow;
      ctx.fillText('Holding: ' + C.ITEMS[selectedItem].name, 28, hudY + 44);
      ctx.fillStyle = P.creamMuted;
      ctx.font = '500 12px "Trebuchet MS", system-ui, sans-serif';
      ctx.fillText('Click a hotspot to use, or click slot to put away.', 28, hudY + 66);
    } else {
      ctx.fillText(inventory.length > 0 ? 'Select an item to use it.' : 'Satchel empty — all parts placed.', 28, hudY + 44);
      ctx.fillStyle = P.creamMuted;
      ctx.font = '500 12px "Trebuchet MS", system-ui, sans-serif';
      ctx.fillText('Click scenes & glowing objects to explore.', 28, hudY + 66);
    }

    // Center section: 6 Inventory Slots (exact CONFIG.LAYOUT coordinates)
    for (let i = 0; i < L.INV_MAX_SLOTS; i++) {
      const rect = getInventorySlotRect(i);
      const itemId = i < inventory.length ? inventory[i] : null;
      const isSelected = Boolean(itemId && itemId === selectedItem);
      const isHovered = Boolean(itemId && i === hoveredSlot);

      // Slot background
      ctx.fillStyle = isSelected ? P.uiSlotSelected : P.uiSlotBg;
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fill();

      // Subtle inset top bevel
      ctx.fillStyle = 'rgba(4, 8, 16, 0.35)';
      roundRectPath(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, 6);
      ctx.fill();

      if (isSelected) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
        drawGlowHalo(
          ctx,
          rect.x + rect.w * 0.5,
          rect.y + rect.h * 0.5,
          6,
          44,
          'rgba(246, 189, 82, ' + (0.28 + 0.14 * pulse).toFixed(2) + ')',
          'rgba(246, 189, 82, 0)'
        );
      }

      // Slot border
      ctx.strokeStyle = isSelected
        ? P.amberGlow
        : (isHovered ? P.brassLight : P.uiBorderMuted);
      ctx.lineWidth = isSelected ? 2.6 : (isHovered ? 2 : 1.4);
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.stroke();

      if (itemId) {
        const meta = C.ITEMS[itemId];
        const lift = isSelected ? -2 : 0;
        drawItemIcon(ctx, itemId, rect.x + rect.w * 0.5, rect.y + 30 + lift, 44, t);

        // Short crisp item label along bottom edge of slot
        ctx.fillStyle = isSelected ? P.amberCore : P.creamWarm;
        ctx.font = '600 11px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(meta ? meta.shortName : itemId, rect.x + rect.w * 0.5, rect.y + rect.h - 5);
      } else {
        // Subtle empty slot rivet dot
        ctx.fillStyle = 'rgba(72, 93, 122, 0.25)';
        ctx.beginPath();
        ctx.arc(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Right section: Inspected/Selected Item Details OR Beacon Restoration Checklist
    const rightX = L.INV_START_X + L.INV_MAX_SLOTS * (L.INV_SLOT_SIZE + L.INV_SLOT_GAP) + 18;
    const rightW = W - rightX - 26;
    const inspectId = (hoveredSlot >= 0 && inventory[hoveredSlot]) ? inventory[hoveredSlot] : selectedItem;

    // Subtle divider line
    ctx.strokeStyle = 'rgba(72, 93, 122, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rightX - 16, hudY + 18);
    ctx.lineTo(rightX - 16, H - 18);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    if (inspectId && C.ITEMS[inspectId]) {
      const meta = C.ITEMS[inspectId];
      ctx.fillStyle = P.amberGlow;
      ctx.font = '700 13.5px Georgia, "Times New Roman", serif';
      ctx.fillText(meta.name, rightX, hudY + 18);

      ctx.fillStyle = P.creamPaper;
      ctx.font = '500 12.5px Georgia, "Times New Roman", serif';
      const descLines = wrapLines(ctx, meta.description, rightW, 3);
      for (let i = 0; i < descLines.length; i++) {
        ctx.fillText(descLines[i], rightX, hudY + 39 + i * 17);
      }
    } else {
      ctx.fillStyle = P.brassLight;
      ctx.font = '700 11.5px "Trebuchet MS", system-ui, sans-serif';
      ctx.fillText(flags.lampLit ? 'BEACON STATUS  ★  LIT' : 'BEACON RESTORATION', rightX, hudY + 20);

      const parts = [
        { label: 'Fresnel Lens', done: Boolean(flags.lensFitted) },
        { label: 'Lamp Oil', done: Boolean(flags.oilFilled) },
        { label: 'Braided Wick', done: Boolean(flags.wickFitted) }
      ];
      for (let i = 0; i < parts.length; i++) {
        const px = rightX + i * 134;
        const py = hudY + 52;
        ctx.fillStyle = parts[i].done ? P.amberGlow : '#263752';
        ctx.beginPath();
        ctx.arc(px + 7, py + 7, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = parts[i].done ? P.amberCore : P.uiBorderMuted;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = parts[i].done ? P.creamPaper : P.creamMuted;
        ctx.font = '600 12.5px Georgia, "Times New Roman", serif';
        ctx.fillText(parts[i].label, px + 19, py + 1);
      }
    }

    ctx.restore();
  }

  function drawHUD(ctx, state, t, hoveredId) {
    const s = resolveState(state);
    const time = resolveTime(s, t);
    void hoveredId;

    ctx.save();
    drawObjectivePlaque(ctx, s);
    drawDialogueBox(ctx, s, time);
    drawInventoryStrip(ctx, s, time);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Master Render Entrypoint: render(ctx, state, t, hoveredId)
  // ---------------------------------------------------------------------------

  function render(ctx, state, t, hoveredId) {
    if (!ctx) {
      return;
    }
    const s = resolveState(state);
    const time = resolveTime(s, t);
    const activeHoverId = resolveHoveredId(s, hoveredId);
    const lampLit = Boolean(s.flags && s.flags.lampLit);

    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Clip scene rendering cleanly to the play area above the HUD bar
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, PLAY_H);
    ctx.clip();

    if (s.scene === 'room') {
      drawRoom(ctx, s, time);
      drawKeeper(ctx, s, time);
    } else {
      drawCliff(ctx, s, time);
      drawKeeper(ctx, s, time);
      drawExteriorRain(ctx, time, lampLit);
    }

    drawVignette(ctx, lampLit);
    drawHotspotHints(ctx, s, time, activeHoverId);
    ctx.restore();

    // Deterministic hand-painted paper grain across the whole canvas
    drawGrainOverlay(ctx, 0.7);

    // HUD: objective plaque, dialogue overlay, and bottom inventory bar
    drawHUD(ctx, s, time, activeHoverId);

    ctx.restore();
  }

  // Expose classic-script globals on window/global scope
  const RENDER = Object.freeze({
    render: render,
    drawCliff: drawCliff,
    drawRoom: drawRoom,
    drawKeeper: drawKeeper,
    drawHotspotHints: drawHotspotHints,
    drawHUD: drawHUD,
    drawItemIcon: drawItemIcon,
    getInventorySlotRect: getInventorySlotRect
  });

  global.RENDER = RENDER;
  Object.assign(global, RENDER);
})(typeof window !== 'undefined' ? window : globalThis);
