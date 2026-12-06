/* Night Shift Lighthouse & Lost-and-Found — Global Configuration & Constants */

function mulberry32(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONFIG = (window.CONFIG = Object.freeze({
  TITLE: 'Night Shift Lighthouse & Lost-and-Found',
  SUBTITLE: 'Storm Watch at Cape Lantern',

  // Logical canvas dimensions and UI layout
  WIDTH: 1280,
  HEIGHT: 720,
  SEED: 20261206,

  LAYOUT: Object.freeze({
    PLAY_HEIGHT: 616,
    HUD_Y: 616,
    HUD_HEIGHT: 104,
    INV_START_X: 300,
    INV_SLOT_Y: 632,
    INV_SLOT_SIZE: 72,
    INV_SLOT_GAP: 16,
    INV_MAX_SLOTS: 6,
    DIALOGUE_X: 164,
    DIALOGUE_Y: 476,
    DIALOGUE_W: 952,
    DIALOGUE_H: 124,
    TITLE_PLAQUE_X: 24,
    TITLE_PLAQUE_Y: 20
  }),

  MOVEMENT: Object.freeze({
    PLAYER_SPEED: 290,
    ARRIVE_EPSILON: 10
  }),

  // Cohesive storybook storm-noir palette: deep storm blues, warm lamp amber, paper-grain cream
  PALETTE: Object.freeze({
    // Deep storm blues
    nightInk: '#070d1a',
    stormSkyTop: '#0b162b',
    stormSkyMid: '#132542',
    stormSkyHorizon: '#1f395c',
    cloudShadow: '#101d34',
    cloudMid: '#1d3252',
    cloudHighlight: '#324d73',
    seaDeep: '#091526',
    seaMid: '#122842',
    seaFoam: '#7fa1bf',
    cliffDark: '#121c2c',
    cliffSlate: '#233146',
    cliffHighlight: '#364963',
    cobbleStone: '#3d4c61',
    rainStreak: 'rgba(176, 206, 235, 0.34)',
    mistTint: 'rgba(130, 165, 204, 0.14)',

    // Warm lamp amber
    amberCore: '#fff3c4',
    amberGlow: '#f6bd52',
    amberBeam: 'rgba(248, 198, 92, 0.32)',
    amberWarm: '#d98a2b',
    brassLight: '#e6be6c',
    brassMid: '#b58437',
    brassDark: '#6e4c1d',
    candleFlame: '#ffcf6b',
    hearthGlow: 'rgba(242, 168, 65, 0.22)',

    // Paper-grain cream
    creamPaper: '#f3ead6',
    creamWarm: '#e7d7b9',
    creamMuted: '#c5b496',
    parchmentBorder: '#8c7451',
    inkDark: '#1d222e',
    inkSoft: '#454d5e',

    // Character, prop & HUD accents
    keeperCoat: '#e5b241',
    keeperCoatShade: '#a6761f',
    keeperScarf: '#a63e38',
    keeperBoots: '#1a2230',
    keeperSkin: '#f1cfb0',
    keeperHair: '#2b2226',
    mailboxRed: '#9d3834',
    mailboxShade: '#692120',
    mailboxTrim: '#d8b468',
    crateWood: '#6f4e32',
    crateDark: '#47301d',
    crateIron: '#2d3745',
    towerStone: '#cad0d8',
    towerStoneShade: '#7d8a9c',
    towerStripe: '#8f3430',
    lensGlass: '#a8e3f5',
    lensGlint: '#eefbff',
    waxSeal: '#a92c2c',
    wickIvory: '#efe4c8',
    uiPanel: 'rgba(10, 18, 33, 0.92)',
    uiPanelLight: 'rgba(20, 34, 58, 0.88)',
    uiBorder: '#c99c52',
    uiBorderMuted: '#485d7a',
    uiSlotBg: 'rgba(18, 31, 52, 0.92)',
    uiSlotSelected: 'rgba(246, 189, 82, 0.24)'
  }),

  // Five inventory items with display names and one-line descriptions
  ITEMS: Object.freeze({
    brass_key: Object.freeze({
      id: 'brass_key',
      name: 'Brass Key',
      shortName: 'Key',
      description: 'A salt-tarnished brass key stamped with the harbor supply anchor.',
      color: '#e6be6c',
      accent: '#8c6121'
    }),
    oil_can: Object.freeze({
      id: 'oil_can',
      name: 'Oil Can',
      shortName: 'Oil Can',
      description: 'A long-spouted copper can sloshing with clean storm-grade lamp oil.',
      color: '#cf7d42',
      accent: '#7a401d'
    }),
    lens: Object.freeze({
      id: 'lens',
      name: 'Fresnel Lens',
      shortName: 'Lens',
      description: 'A ringed prism glass salvaged for the beacon—chipped once, still crystal bright.',
      color: '#a8e3f5',
      accent: '#e6be6c'
    }),
    lost_letter: Object.freeze({
      id: 'lost_letter',
      name: 'Lost Letter',
      shortName: 'Letter',
      description: 'A sea-damp envelope sealed in red wax, addressed to Cliffside Post.',
      color: '#f3ead6',
      accent: '#a92c2c'
    }),
    wick: Object.freeze({
      id: 'wick',
      name: 'Braided Wick',
      shortName: 'Wick',
      description: 'A bone-dry braided cotton wick kept safe inside a tin postal tube.',
      color: '#efe4c8',
      accent: '#b58437'
    })
  }),

  STARTING_INVENTORY: Object.freeze(['brass_key', 'oil_can']),

  SPEAKERS: Object.freeze({
    KEEPER: 'Keeper',
    MAILBOX: 'Cliffside Mailbox',
    NARRATOR: 'Night Watch'
  }),

  // Structured dialogue constants for scenes, puzzles, mailbox memory, and ending
  DIALOGUE: Object.freeze({
    INTRO: Object.freeze([
      {
        speaker: 'Night Watch',
        text: 'A squall snapped the beacon dark at midnight. Ships are still feeling their way past the shoals.'
      },
      {
        speaker: 'Keeper',
        text: 'I still have my oil can and harbor brass key. Find the missing lens and wick, fuel the lamp, and light the tower.'
      }
    ]),

    CLIFF: Object.freeze({
      CRATE_LOCKED: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'A supply crate washed onto the cliff rocks—the brass padlock bears the same anchor stamp as my key.'
        }
      ]),
      CRATE_OPENED: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'Only damp burlap and sea salt left inside the crate. The spare lens and lost letter are already out.'
        }
      ]),
      TOWER_DOOR_LIT: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'Warm amber spills through the stone archway now. Stepping back into the lamp room.'
        }
      ]),
      BEACON_TOP_DARK: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'The glass lantern gallery sits pitch-black above the breakers. Every minute dark is a risk to the fleet.'
        }
      ]),
      BEACON_TOP_LIT: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'A steady golden beam cuts cleanly through the rain. The whole coastline can breathe again.'
        }
      ])
    }),

    CRATE: Object.freeze({
      OPEN_WITH_KEY: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'The brass key turns with a crusty snap—jammed fast in the lock now—and the lid groans open.'
        },
        {
          speaker: 'Keeper',
          text: 'Inside: our spare Fresnel lens wrapped in dry sailcloth, plus a wax-sealed letter addressed to Cliffside Post!'
        }
      ]),
      ALREADY_OPEN: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'The crate is already pried open and empty.'
        }
      ])
    }),

    MAILBOX: Object.freeze({
      FIRST_KNOCK: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'CLANG! Mind the tin, kid! Some of us are trying to endure a gale with rusty hinges and zero mail!'
        },
        {
          speaker: 'Cliffside Mailbox',
          text: 'Sure, I run Lost-and-Found too—even got a dry braided lamp wick tucked inside—but regulations say no hand-outs until real post crosses my flap!'
        }
      ]),
      REPEAT_BEFORE_LETTER: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'Still rattling my latch empty-handed? Bring me an honest-to-goodness letter, and that braided wick is yours.'
        }
      ]),
      HINT_HOLDING_LETTER: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'Hang on—is that red sealing wax peeking out of your coat? Select the Lost Letter from your satchel and hand it over!'
        }
      ]),
      // Memory branch A: Player talked to the mailbox before finding the letter (knockedFirst === true)
      GIVE_LETTER_KNOCKED_FIRST: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'Oh, you again—back to rattle my latch in a force-nine gale? Look, I already told you—wait... is that harbor wax?'
        },
        {
          speaker: 'Cliffside Mailbox',
          text: 'Well rust my rivets... you actually went and fetched proper storm post! I was too gruff with you earlier, kid.'
        },
        {
          speaker: 'Cliffside Mailbox',
          text: 'Take this dry braided wick from my Lost-and-Found shelf—and go chase the dark off that ocean.'
        }
      ]),
      // Memory branch B: Player never talked to the mailbox before finding the letter (knockedFirst === false)
      GIVE_LETTER_SURPRISED: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'WHOA! Don’t shove an envelope at a dozing post box without knocking first—nearly popped my spring flag!'
        },
        {
          speaker: 'Cliffside Mailbox',
          text: 'Wait a second... genuine red wax, addressed right to Cliffside Post! Nobody’s brought me real mail since Tuesday’s squall!'
        },
        {
          speaker: 'Cliffside Mailbox',
          text: 'Consider me won over on the spot! Here—take this bone-dry braided wick from Lost-and-Found. Go light your beacon!'
        }
      ]),
      AFTER_LETTER_UNLIT: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'Best letter I’ve swallowed all winter! Hurry up to the lamp room with that braided wick.'
        }
      ]),
      AFTER_LAMP_LIT: Object.freeze([
        {
          speaker: 'Cliffside Mailbox',
          text: 'Look at that golden beam sweeping the cliff! Even my rusty tin feels ten degrees warmer.'
        }
      ])
    }),

    ROOM: Object.freeze({
      FIRST_ENTER: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'Out of the rain at last. The brass lamp housing waits silent on its pedestal.'
        }
      ]),
      STORM_WINDOW_DARK: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'Rain hammers the glass. Out past the black surf, two distant masthead lanterns are blinking for guidance.'
        }
      ]),
      STORM_WINDOW_LIT: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'The sweeping amber beam lights the whitecaps all the way to the outer buoy. The ships are turning safely clear.'
        }
      ]),
      LAMP_LIT_INSPECT: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'Lens seated, wick burning steady, oil reservoir brimming. The lighthouse is alive again.'
        }
      ]),
      FIT_LENS: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'I seat the Fresnel prism ring into the brass cradle and fasten the clamps. Crisp glass, true alignment.'
        }
      ]),
      FIT_WICK: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'I thread the dry braided cotton wick neatly through the burner collar and trim the tip even.'
        }
      ]),
      POUR_OIL: Object.freeze([
        {
          speaker: 'Keeper',
          text: 'Clean lamp oil glugs smoothly from the copper spout until the brass reservoir sits full.'
        }
      ]),
      ENDING: Object.freeze([
        {
          speaker: 'Night Watch',
          text: 'You strike the flint. A bright ember catches the dry wick, drinks the fresh oil, and blooms inside the Fresnel rings.'
        },
        {
          speaker: 'Night Watch',
          text: 'Warm golden light pours out across the stormy cliff and dark sea. Far beyond the reef, a ship’s horn answers twice.'
        },
        {
          speaker: 'Keeper',
          text: 'Beacon lit. Lost post found. Night shift holds the coast until dawn.'
        }
      ])
    }),

    WRONG_USE: Object.freeze({
      OIL_ON_MAILBOX: 'Hey! My hinges squeak, sure, but keep kerosene off official postal tin!',
      KEY_ON_MAILBOX: 'Hands off my letter slot! That key is for a harbor crate, not federal brass.',
      KEY_ON_DOOR: 'The lighthouse door isn’t locked—I’m the keeper on duty. Just click the door to step inside.',
      OIL_ON_CRATE: 'Lamp oil won’t open a salt-jammed padlock. Try the harbor brass key.',
      LAMP_PART_ON_MAILBOX: 'Keep that dry and take it up to the lamp room—I’ve got enough Lost-and-Found already!',
      ITEM_ON_TABLE: 'The bench just holds my notes. Use lamp parts directly on the brass lamp apparatus.',
      ITEM_ON_DOOR: 'No need to use an item on the doorway—just click the door to walk through.',
      LETTER_ON_LAMP: 'That letter belongs to Cliffside Post, not the beacon flame!',
      KEY_ON_LAMP: 'The lamp housing latches by hand—no key needed here.',
      ALREADY_LIT: 'The beacon is already blazing bright. No need to tinker with it now.',
      DEFAULT: 'That doesn’t seem to fit there.'
    })
  }),

  mulberry32: mulberry32
}));

window.mulberry32 = mulberry32;
