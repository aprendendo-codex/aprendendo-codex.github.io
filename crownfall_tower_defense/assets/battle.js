// Shared by the castle, roster and 3D battlefield overlays.
function healthColor(ratio) {
  return ratio <= .3 ? '#ff5147' : ratio <= .6 ? '#ffc342' : '#70ee87';
}

(function () {
  "use strict";
  let view;
  const field = document.getElementById("field");
  const overlay = document.getElementById("overlay");
  const log = document.getElementById("log");
  const coinsLabel = document.getElementById("coins");
  const waveLabel = document.getElementById("wave");
  const difficultyDisplay = document.getElementById("difficultyDisplay");
  const difficultyShort = document.getElementById("difficultyShort");
  const wavesTitle = document.getElementById("wavesTitle");
  const baseLabel = document.getElementById("baseHP");
  const enemyCountLabel = document.getElementById("enemyCount");
  const troopCountLabel = document.getElementById("troopCount");
  const killCountLabel = document.getElementById("killCount");
  const buildButtons = Array.from(document.querySelectorAll("[data-build]"));
  const soldierButtons = Array.from(document.querySelectorAll("[data-soldier]"));
  const nextWaveButton = document.getElementById("nextWaveButton");
  const autoToggleBtn = document.getElementById("autoToggle");
  const upgradeButton = document.getElementById("upgradeButton");
  const sellButton = document.getElementById("sellButton");
  const forwardButton = document.getElementById("forwardButton");
  const middleButton = document.getElementById("middleButton");
  const retreatUIButton = document.getElementById("retreatButton");
  const consoleInput = document.getElementById("consoleInput");
  const runConsoleButton = document.getElementById("runConsoleButton");
  const speedToggleBtn = document.getElementById("speedToggle");
  const inspectorName = document.getElementById("inspectorName");
  const inspectorDetails = document.getElementById("inspectorDetails");
  const inspectorHint = document.getElementById("inspectorHint");
  const towerChoices = document.getElementById("towerChoices");
  const buildInfo = document.getElementById("buildInfo");
  const finalStats = document.getElementById("finalStats");
  const restartButton = document.getElementById("restartButton");
  const rangeOverlay = document.getElementById("rangeOverlay");
  const difficultyOverlay = document.getElementById("difficultyOverlay");
  const troopPanel = document.getElementById("troopPanel");
  const troopTitleIcons = document.getElementById("troopTitleIcons");
  const statsContainer = document.querySelector('.stats');

  const FIELD_WIDTH = 440;
  const FIELD_HEIGHT = 720;
  const GRID_COLS = 8;
  const TILE_SIZE = 28;
  const PATH_WIDTH = GRID_COLS * TILE_SIZE; // 224px grid with 8 tiles
  const PATH_LEFT = (FIELD_WIDTH - PATH_WIDTH) / 2;
  // Visual path has 2px borders on each side; adjust for exact centering
  const PATH_BORDER = 2;
  const PATH_RIGHT = PATH_LEFT + PATH_WIDTH;
  const PATH_CENTER = PATH_LEFT + PATH_WIDTH / 2;
  const PATH_TOP_OFFSET = 96;
  const BASE_Y = FIELD_HEIGHT - 58;
  const GATE_LINE = BASE_Y - 8;
  const CONVERGE_Y = BASE_Y - 150;
  // Ranged units should stay safely behind the frontline guardians
  const BACKLINE_MIN_FROM_BOTTOM_GUARDIAN = 44; // px below the bottom-most guardian

  const SELL_REFUND_RATE = 0.65;
  const STATUS_RESIST_DECAY_TIME = 5;
  const STATUS_RESIST_STEP = 0.82;
  const STATUS_RESIST_CAP = { default: 0.25, boss: 0.1 };
  const CROWD_MIN_DISTANCE = 18;
  const CROWD_SEPARATION_FORCE = 24;


  const state = {
    coins: 240,
    wave: 0,
    baseHealth: 140,
    maxBaseHealth: 140,
    autoNextWave: false,
    totalKills: 0,
    speed: 1,
    difficulty: null, // 'easy' | 'normal' | 'hard'
    playerDamageMultiplier: 1,
    elapsedTime: 0,
    cheatUsed: false,
  };

  let gameOver = false;
  let pendingBuildType = null;
  let selectedTowerId = null;
  let idCounter = 0;
  let waveActive = false;
  let waveClock = 0;
  let enemiesRemainingThisWave = 0;
  let spawnQueue = [];
  let autoWaveTimer = null;
  let hudTimeAccum = 0;

  // The selected order stays visible during a temporary Middle maneuver.
  const tactics = { mode: 'middle', response: null };
  function movementOrder() {
    return tactics.response || tactics.mode;
  }

  const towers = [];
  const towerSlots = [];
  const soldiers = [];
  const enemies = [];
  const projectiles = [];
  const fires = [];

  // Level four is still playable on its own. Each tower can opt into one
  // profile, and each shot keeps the profile it left the tower with.
  const specializations = {
    arrow: [
      {id:'sniper', name:'Sniper', badge:'Sniper', color:'#80ebff', damage:105, range:270, fireRate:1.34,
       speed:730, knockback:60, detail:'Long shots with heavy knockback.',
       icon:'M12 2v6m0 8v6M2 12h6m8 0h6M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 12h.1'},
      {id:'rapid', name:'Rapid Fire', badge:'Rapid', color:'#ffcf64', damage:21, range:175, fireRate:.245,
       speed:510, knockback:10, detail:'Twin bows alternate lighter hits.',
       icon:'M3 21 17 7m-7 1 8-2-2 8M4 14 14 4m-5 0h5v5m-4 11 10-10m-5 0h5v5'}
    ],
    cannon: [
      {id:'heavy', name:'Heavy Artillery', badge:'Heavy', color:'#ffb38a', damage:133, range:220, fireRate:1.65,
       speed:260, splash:138, detail:'Slow siege shells blast a wide area.',
       icon:'M4 15a7 7 0 1 0 14 0 7 7 0 1 0-14 0M14 8l2-3 3 2-2 3M19 4l1-2m1 4h2M7 15q0-3 3-4'},
      {id:'fire', name:'Incendiary', badge:'Fire', color:'#ff8961', damage:54, range:182, fireRate:1.02,
       speed:310, splash:78, burn:16, duration:3, detail:'Burns for 16 damage/sec for 3s.',
       icon:'M12 22C4 22 1 14 8 7q-1 4 2 5 5-5 1-10C24 9 22 21 12 22ZM12 22q-5-2 1-8 4 6-1 8'}
    ],
    storm: [
      {id:'chain', name:'Chain Lightning', badge:'Chain', color:'#64ffec', damage:47, range:232, fireRate:.64,
       speed:630, shock:1.05, detail:'Jumps to 3 more foes, weakening each time.',
       icon:'M14 2 5 13h6l-2 9 10-12h-6zM3 9l4-5m10 16 4-5'},
      {id:'tempest', name:'Thunderstorm', badge:'Storm', color:'#e9aeff', damage:84, range:232, fireRate:1.16,
       speed:540, shock:1.85, radius:84, detail:'Strikes a cluster and stuns for up to 1.85s.',
       icon:'M7 15a5 5 0 1 1 1-10 6 6 0 0 1 11 4 3 3 0 0 1-1 6M13 10l-4 7h5l-3 5'}
    ]
  };
  let pendingDismissId = null;
  const towerCatalog = {
    arrow: {
      key: "arrow",
      name: "Arrow Tower",
      emoji: "🏹",
      cost: 80,
      damage: 18,
      range: 150,
      fireRate: 0.9,
      effect: "➶",
      description: "Rapid arrows stick into the frontline. Balanced reach and damage.",
      projectile: { emoji: "➴", speed: 420, hit: "💢" },
    },
    cannon: {
      key: "cannon",
      name: "Bomb Tower",
      emoji: "💣",
      cost: 120,
      damage: 34,
      range: 148,
      fireRate: 1.45,
      effect: "💥",
      description: "Lobs heavy shells that burst on impact. Slow but devastating.",
      projectile: { emoji: "💣", speed: 280, hit: "💥" },
    },
    storm: {
      key: "storm",
      name: "Storm Tower",
      emoji: "⚡",
      cost: 150,
      damage: 22,
      range: 190,
      fireRate: 0.7,
      effect: "⚡",
      description: "Channels lightning bolts across long distances with blistering speed.",
      projectile: { emoji: "⚡", speed: 520, hit: "⚡" },
    },
  };
  const soldierCatalog = {
    melee: {
      key: "melee",
      name: "Guardian",
      emoji: "🛡️",
      cost: 60,
      health: 180,
      speed: 100,
      damage: 24,
      attackRate: 0.8,
      attackRange: 48,
      isMelee: true,
      effect: "🗡️",
      attackHold: 0.3,
      lowHealthThreshold: 0.35,
      frenzyMultiplier: 0.72,
      levelThresholds: [3, 9, 18],
      levelBonuses: { health: 0.2, damage: 0.18, attackRate: 0.12 },
    },
    ranged: {
      key: "ranged",
      name: "Arcanist",
      emoji: "🧙",
      cost: 90,
      health: 120,
      speed: 96,
      damage: 22,
      attackRate: 0.82,
      attackRange: 112,
      isMelee: false,
      effect: "✨",
      attackHold: 0.26,
      projectile: { emoji: "🔮", speed: 380, hit: "✨" },
      comfortRatio: 0.7,
      lowHealthThreshold: 0.4,
      frenzyMultiplier: 0.68,
      manaMax: 80,
      manaRegen: 6,
      attackManaCost: 4,
      levelThresholds: [4, 11, 22],
      levelBonuses: { health: 0.16, damage: 0.14, attackRate: 0.1, attackRange: 24 },
    },
    healer: {
      key: "healer",
      name: "Healer",
      emoji: "💊",
      cost: 110,
      health: 140,
      speed: 105,
      damage: 0,
      attackRate: 1.1,
      attackRange: 0,
      isMelee: false,
      effect: "💫",
      role: "healer",
      healAmount: 32,
      healRange: 84,
      healCooldown: 1.15,
      healThreshold: 0.75,
      threatRadius: 120,
      retreatBuffer: 190,
      manaMax: 100,
      manaRegen: 14,
      healCost: 25,
      slowCost: 38,
      slowCooldown: 6,
      slowRange: 220,
      slowAmount: 0.42,
      slowDuration: 2.6,
      levelThresholds: [120, 280, 540],
      levelBonuses: { health: 0.14, healAmount: 0.22, manaMax: 0.12, slowDuration: 0.18 },
    },
  };
  // Each step adds a passive ability. Combat still uses the original unit
  // type for formation, targeting and experience after the title changes.
  const careers = {
    melee: [
      ['Guardian', 'Front line', 'Holds the line and knocks enemies back.'],
      ['Sentinel', 'Shield Block', 'Blocks every fourth incoming hit.'],
      ['Templar', 'Cleave', 'Every third swing hits up to two other enemies in reach for 60% damage.'],
      ['Paladin', 'Last Stand', 'Once per wave, survives a lethal hit with 30% of maximum HP.']
    ],
    ranged: [
      ['Arcanist', 'Arcane Bolt', 'Fires magic bolts from behind the front line.'],
      ['Spellbinder', 'Forked Bolt', 'Every third cast fires a free bolt at a second enemy for 60% damage.'],
      ['Frost Mage', 'Deep Chill', 'Every third main bolt slows its target by 35% for 2 seconds, before resistance.'],
      ['Archmage', 'Starfall', 'Every sixth main bolt explodes on impact, damaging enemies within 54 units.']
    ],
    healer: [
      ['Healer', 'Restoration', 'Heals wounded allies and slows enemies.'],
      ['Cleric', 'Renewal', 'Restoring the full amount of a primary heal returns 5 mana.'],
      ['Priest', 'Echo Heal', 'Each cast can heal a second wounded ally for up to half the spell’s strength at no extra cost.'],
      ['High Priest', 'Sanctuary', 'Primary heals grant a 24 HP shield for 5 seconds. Another heal refreshes the shield.']
    ]
  };
  const enemyCatalog = {
    fox: {
      key: "fox", name: "Ember Fox", emoji: "🦊", health: 56, speed: 78,
      damage: 7, attackRate: .75, attackRange: 30, attackHold: .24, reward: 16, effect: "🔥",
    },
    ironback: {
      key: "ironback", name: "Ironback", emoji: "🐢", health: 134, speed: 30,
      damage: 16, attackRate: 1.65, attackRange: 37, attackHold: .45, reward: 25, effect: "💢",
      armor: 3, knockbackFactor: .35,
    },
    shaman: {
      key: "shaman", name: "Briar Shaman", emoji: "🌿", health: 78, speed: 40,
      damage: 10, attackRate: 1.4, attackRange: 40, attackHold: .34, reward: 19, effect: "🌿",
      mends: 2, mendAmount: 24, mendRange: 108, mendCooldown: 3,
    },
    frostmaw: {
      key: "frostmaw", name: "Frostmaw", emoji: "❄️", health: 740, speed: 31,
      damage: 32, attackRate: 1.65, attackRange: 51, attackHold: .48, reward: 150, effect: "❄️",
      quakeRadius: 68, quakeDelay: 1.25, quakeCooldown: 5, quakeDamage: 34,
    },
    ashwing: {
      key: "ashwing", name: "Ashwing", emoji: "🔥", health: 610, speed: 32,
      damage: 24, attackRate: 1.65, attackRange: 196, attackHold: .4, reward: 150, effect: "🔥",
      projectile: { emoji: "🔥", speed: 310, hit: "🔥" },
    },
    melee: {
      key: "melee",
      name: "Crawler",
      emoji: "🧟",
      health: 90,
      speed: 44,
      damage: 12,
      attackRate: 1.25,
      attackRange: 34,
      reward: 20,
      effect: "💢",
      attackHold: 0.38,
    },
    ranged: {
      key: "ranged",
      name: "Slinger",
      emoji: "🎯",
      health: 75,
      speed: 36,
      damage: 11,
      attackRate: 1.5,
      attackRange: 190,
      reward: 25,
      effect: "🎯",
      attackHold: 0.3,
      projectile: { emoji: "🎯", speed: 320, hit: "💥" },
    },
    boss: {
      key: "boss",
      name: "Colossus",
      emoji: "👹",
      health: 640,
      speed: 28,
      damage: 28,
      attackRate: 1.7,
      attackRange: 210,
      reward: 150,
      effect: "🔥",
      attackHold: 0.45,
      projectile: { emoji: "🔥", speed: 340, hit: "🔥" },
    },

    wraith: {
      key: "wraith",
      name: "Wraith King",
      emoji: "👻",
      health: 520,
      speed: 30,
      damage: 22,
      attackRate: 1.6,
      attackRange: 230,
      reward: 180,
      effect: "✨",
      attackHold: 0.42,
      projectile: { emoji: "🌀", speed: 360, hit: "✨" }
    }
  };
  // Upgraded foes replace ordinary spawns. Their gold scales with their HP.
  const enemyRanks = [
    {name:'Normal', wave:1, hp:1, damage:1},
    {name:'Veteran', wave:6, hp:1.5, damage:1.2, start:.05, step:.025, cap:.25},
    {name:'Elite', wave:11, hp:2.2, damage:1.5, start:.025, step:.015, cap:.14},
    {name:'Champion', wave:16, hp:3.5, damage:2, start:.01, step:.008, cap:.06},
  ];

  function rankedStats(kind, rank) {
    const base = enemyCatalog[kind], tier = enemyRanks[rank];
    if (!rank || !tier || isBoss(kind)) return base;
    return {...base, name: tier.name + ' ' + base.name,
      health: Math.round(base.health * tier.hp),
      damage: Math.round(base.damage * tier.damage),
      reward: Math.round(base.reward * tier.hp)};
  }

  function assignRanks(planned, wave) {
    if (wave < enemyRanks[1].wave) return;
    const slots = planned.filter(spawn => !isBoss(spawn.kind));
    // Shuffle eligible slots once with a local seed. Keep the battle's
    // random stream, spawn order and timing independent of the rank mix.
    let seed = Math.imul(wave, 0x9e3779b1);
    for (let i = slots.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    let index = 0;
    for (let rank = 1; rank < enemyRanks.length; rank++) {
      const tier = enemyRanks[rank];
      if (wave < tier.wave) break;
      const share = Math.min(tier.cap, tier.start + tier.step * (wave - tier.wave));
      const count = Math.max(1, Math.round(slots.length * share));
      for (let i = 0; i < count && index < slots.length; i++) slots[index++].rank = rank;
    }
  }

  function showRank(rank) {
    const guide = document.querySelector('.bestiary');
    const tier = enemyRanks[rank];
    for (const button of guide.querySelectorAll('[data-rank]'))
      button.setAttribute('aria-pressed', Number(button.dataset.rank) === rank);
    guide.querySelector('.rankSummary').textContent =
      (rank ? 'From wave ' + tier.wave : 'Base stats') + ' · HP and gold ×' + tier.hp + ' · Damage ×' + tier.damage;
    for (const row of guide.querySelectorAll('[data-foe]')) {
      const stats = rankedStats(row.dataset.foe, rank);
      const debut = {melee:1, ranged:1, fox:2, ironback:3, shaman:4}[stats.key];
      row.querySelector('strong').textContent = enemyCatalog[stats.key].name + (rank ? '' : ' · Wave ' + debut);
      row.querySelector('i').style.backgroundPositionX = (rank * 100 / 3) + '%';
      row.querySelector('small').textContent = stats.health + ' HP  ·  ' + stats.damage + ' damage  ·  ' + stats.reward + ' gold';
    }
  }
  for (const button of document.querySelectorAll('.bestiary [data-rank]'))
    button.onclick = () => showRank(Number(button.dataset.rank));
  showRank(0);

  // Keep only the 4 rows of slots in the lower part (near the base)
  const slotRows = [10, 12, 14, 16];
  // Centered three columns around the path center with 2-tile spacing to avoid overlap
  const slotCols = [-2, 0, 2];

  slotRows.forEach((row) => {
    slotCols.forEach((col) => {
      const slotEl = document.createElement("div");
      slotEl.className = "slot entity";
      slotEl.dataset.row = String(row);
      slotEl.dataset.col = String(col);
      slotEl.textContent = "➕";
      const slotX = PATH_CENTER + col * TILE_SIZE;
      const slotY = PATH_TOP_OFFSET + row * TILE_SIZE + TILE_SIZE / 2;
      setEntityPosition(slotEl, slotX, slotY);
      field.appendChild(slotEl);
      const slot = { row, col, x: slotX, y: slotY, element: slotEl, towerId: null };
      towerSlots.push(slot);
      slotEl.addEventListener("click", () => handleSlotClick(slot));
    });
  });
  function showDefaultBuildHint() {
    buildInfo.textContent = "Select a free pad to build a tower.";
  }

  function showTowerHint(type) {
    const c = towerCatalog[type];
    if (!c) return;
    buildInfo.innerHTML = `<strong>${c.name}</strong><br>${c.description}<br>Damage ${c.damage}, Range ${c.range}, Rate ${(1 / c.fireRate).toFixed(2)} shots/sec.`;
  }

  function showSoldierHint(type) {
    const s = soldierCatalog[type];
    if (!s) return;
    const role = s.role ? s.role.charAt(0).toUpperCase() + s.role.slice(1) : (s.isMelee ? "Melee" : "Ranged");
    const dps = s.damage && s.attackRate ? Math.round((s.damage / s.attackRate) * 10) / 10 : 0;
    buildInfo.innerHTML = `<strong>${s.name}</strong><br>${role} unit. Health ${s.health}, Speed ${s.speed}.` + (s.damage ? ` Damage ${s.damage}, Range ${s.attackRange}, Rate ${(1 / s.attackRate).toFixed(2)} atk/sec (˜${dps}/s).` : "");
  }

  function initIconButtons() {
    // Towers
    buildButtons.forEach((button) => {
      const type = button.dataset.build;
      const c = towerCatalog[type];
      if (!c) return;
      const icon=3+["arrow","cannon","storm"].indexOf(type);
      button.innerHTML = '<i class="art a'+icon+'"></i><span>'+c.name.replace(' Tower','')+'</span><span class="cost">'+c.cost+'</span>';
      button.addEventListener("mouseenter", () => showTowerHint(type));
      button.addEventListener("mouseleave", () => {
        if (pendingBuildType) {
          showTowerHint(pendingBuildType);
        } else {
          showDefaultBuildHint();
        }
      });
    });
    // Soldiers
    soldierButtons.forEach((button) => {
      const type = button.dataset.soldier;
      const s = soldierCatalog[type];
      if (!s) return;
      const icon=6+["melee","ranged","healer"].indexOf(type);
      button.innerHTML = '<i class="art a'+icon+'"></i><span>'+s.name.replace(' Tower','')+'</span><span class="cost">'+s.cost+'</span>';
      button.addEventListener("mouseenter", () => showSoldierHint(type));
      button.addEventListener("mouseleave", () => {
        if (pendingBuildType) {
          showTowerHint(pendingBuildType);
        } else {
          showDefaultBuildHint();
        }
      });
    });
  }

  buildButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const type = button.dataset.build;
      if (!type) {
        return;
      }
      selectTower(null);
      setBuildSelection(pendingBuildType === type ? null : type);
    });
  });

  soldierButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const type = button.dataset.soldier;
      if (type) {
        recruitSoldier(type);
      }
    });
  });

  nextWaveButton.addEventListener("click", () => {
    startWave();
  });

  // Auto next wave toggle
  function updateWaveToggles() {
    if (state.difficulty) checkpoint();
    if (autoToggleBtn) {
      autoToggleBtn.classList.toggle('active', !!state.autoNextWave);
      autoToggleBtn.setAttribute('aria-pressed', state.autoNextWave ? 'true' : 'false');
    }
    if (speedToggleBtn) {
      speedToggleBtn.classList.toggle('active', state.speed > 1);
      speedToggleBtn.textContent = state.speed + '×';
      speedToggleBtn.title = 'Speed ' + state.speed + '× · Switch to ' + (state.speed % 3 + 1) + '×';
      speedToggleBtn.setAttribute('aria-label', speedToggleBtn.title);
    }
  }
  if (autoToggleBtn) {
    autoToggleBtn.addEventListener('click', () => {
      state.autoNextWave = !state.autoNextWave;
      if (!state.autoNextWave) clearTimeout(autoWaveTimer);
      addLog(state.autoNextWave ? "Auto waves enabled." : "Auto waves disabled.");
      updateWaveToggles();
      if (!waveActive && !gameOver) {
        nextWaveButton.disabled = false;
        nextWaveButton.textContent = waveActive ? "Wave in progress" : "Start wave";
      }
    });
  }
  if (speedToggleBtn) {
    speedToggleBtn.addEventListener('click', () => {
      state.speed = state.speed % 3 + 1;
      addLog('Game speed ' + state.speed + '×');
      updateWaveToggles();
    });
  }
  updateWaveToggles();

  function setTacticsMode(mode) {
    tactics.mode = mode;
    checkpoint();
    tactics.response = null;
    updateTacticButtons();
  }

  forwardButton.addEventListener("click", () => {
    setTacticsMode('forward');
    addLog("Tactics: Forward. Advancing towards enemies.");
  });
  middleButton.addEventListener("click", () => {
    setTacticsMode('middle');
    addLog("Tactics: Middle. Holding near the line.");
  });

  function hasHealthyFrontGuardians() {
    for (const s of soldiers) {
      if (!s || s.removed) continue;
      if (s.stats?.isMelee) {
        const hp = s.health / s.maxHealth;
        const healthy = hp >= 0.65;
        const atFront = s.y <= CONVERGE_Y + 10;
        if (healthy && atFront) return true;
      }
    }
    return false;
  }
  retreatUIButton.addEventListener("click", () => {
    setTacticsMode('retreat');
    addLog("Retreat! All troops return to defend the castle.");
  });

  // Console commands
  const goldCommand = 'show me the money';
  function revealConsoleTip() {
    const threshold = {hard:30, normal:40, easy:50}[state.difficulty];
    const tip = document.getElementById('consoleTip');
    if (!threshold || state.wave < threshold || !tip.hidden) return;
    tip.textContent = 'Enter “' + goldCommand + '” in the console for 50,000 gold.';
    tip.hidden = false;
    addLog(tip.textContent);
    announce('Battle log → Console · ' + tip.textContent, 9000);
  }
  function runConsole(cmd) {
    const text = (cmd || '').trim().toLowerCase();
    if (!text) return;
    if (text === goldCommand) {
      state.coins += 50000;
      state.cheatUsed = true;
      addLog("Cheat activated: +50000 coins.");
      updateHud();
    } else {
      addLog(`Unknown command: ${cmd}`);
    }
  }
  runConsoleButton.addEventListener('click', () => runConsole(consoleInput.value));
  consoleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      runConsole(consoleInput.value);
      consoleInput.value = '';
    }
  });

  upgradeButton.addEventListener("click", () => {
    if (!selectedTowerId) {
      return;
    }
    const tower = towers.find((t) => t.id === selectedTowerId);
    if (tower) {
      upgradeTower(tower);
    }
  });

  // Hotkey: U to upgrade selected tower
  document.addEventListener('keydown', (e) => {
    const key = e.key || '';
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (!ready || gameOver || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
          document.querySelector('dialog[open]') || e.target.isContentEditable ||
          e.target.closest('input,textarea,select')) return;
      e.preventDefault();
      if (e.repeat) return;
      const steps = [retreatUIButton, middleButton, forwardButton];
      const current = ['retreat','middle','forward'].indexOf(tactics.mode);
      steps[current + (key === 'ArrowUp' ? 1 : -1)]?.click();
      return;
    }
    if (key === 'u' || key === 'U') {
      const ae = document.activeElement;
      const isTyping = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
      if (isTyping) return;
      if (!selectedTowerId) return;
      const tower = towers.find((t) => t.id === selectedTowerId);
      if (tower) {
        e.preventDefault();
        upgradeTower(tower);
      }
    }
  });

  sellButton.addEventListener("click", () => {
    if (!selectedTowerId) {
      return;
    }
    const tower = towers.find((t) => t.id === selectedTowerId);
    if (tower) {
      sellTower(tower);
    }
  });

  restartButton.addEventListener("click", () => {
    window.location.reload();
  });

  // Version 1 checkpoints. These indices are part of the storage format.
  const difficulties = ['easy','normal','hard'];
  const orders = ['middle','forward','retreat'];
  const weapons = ['arrow','cannon','storm'];
  const roles = ['melee','ranged','healer'];
  const slots = [...document.querySelectorAll('#slots button')];
  const slotKey = i => 'cf.1.' + i;
  let activeSlot = 0, ready = false, previous = null;

  function storageWarning() {
    el('saveError').hidden = false;
    el('leave').querySelector('p').textContent = 'Autosave unavailable. Leaving may lose progress.';
  }

  function readSlot(i) {
    let raw;
    try { raw = localStorage.getItem(slotKey(i)); }
    catch { storageWarning(); return null; }
    if (raw === null) return null;
    // An unreadable save still requires confirmation before replacement.
    try {
      const data = JSON.parse(raw);
      const [difficulty,wave,coins,hp,kills,time,flags,pads,units] = data;
      const valid = n => Number.isSafeInteger(n) && n >= 0;
      if (data.length !== 9 || !data.slice(0,7).every(valid) || difficulty > 2 ||
          !hp || hp > state.maxBaseHealth || flags >= 56 || (flags & 31) >= 24 || (flags & 34) === 34 || typeof pads !== 'string' ||
          pads.length > towerSlots.length || /[^0-9a-i]/.test(pads) ||
          !Array.isArray(units) || !units.every(u => Array.isArray(u) && u.length >= 1 &&
            u.length <= 4 && u.every(valid) && u[0] < roles.length)) return false;
      return data;
    } catch { return false; }
  }

  function checkpoint() {
    if (!ready || waveActive || gameOver) return;
    // Preserve the original 2× bit and reserve bit 5 for 3×.
    const speedFlag = state.speed === 3 ? 32 : state.speed === 2 ? 2 : 0;
    const flags = orders.indexOf(tactics.mode)*8 + state.autoNextWave*4 + speedFlag + Number(state.cheatUsed);
    // One code per pad. Zero is empty, then six states per type (4 levels and 2 branches).
    const pads = towerSlots.map(slot => {
      const t = towers.find(t => t.id === slot.towerId);
      if (!t) return 0;
      const stage = t.branch ? 5 + specializations[t.type].indexOf(t.branch) : t.level;
      return (weapons.indexOf(t.type)*6 + stage).toString(19);
    }).join('').replace(/0+$/, '');
    const units = soldiers.map(s => {
      // Mana refills at each clear. Keep only the phase of recurring abilities.
      const phase = s.type === 'melee' ? (s.blockCount || 0)*3 + s.swings%3 : s.casts%6;
      const row = [roles.indexOf(s.type), s.maxHealth-s.health, s.killCount+s.healAccumulated, phase];
      while (row.length > 1 && !row.at(-1)) row.pop();
      return row;
    });
    const raw = JSON.stringify([difficulties.indexOf(state.difficulty),state.wave,state.coins,
      state.baseHealth,state.totalKills,Math.round(state.elapsedTime*1000),flags,pads,units]);
    if (raw === previous) return;
    try {
      localStorage.setItem(slotKey(activeSlot),raw);
      previous = raw;
    } catch { storageWarning(); }
  }

  function restore([difficulty,wave,coins,baseHealth,totalKills,time,flags,pads,units]) {
    Object.assign(state,{wave,coins,baseHealth,totalKills,elapsedTime:time/1000,
      autoNextWave:!!(flags&4),speed:flags&32 ? 3 : flags&2 ? 2 : 1,cheatUsed:!!(flags&1)});
    setTacticsMode(orders[(flags>>3)&3]);
    updateWaveToggles();
    [...pads].forEach((digit,i) => {
      const code = parseInt(digit,19);
      if (!code) return;
      const type = weapons[Math.floor((code-1)/6)];
      const stage = (code-1)%6 + 1;
      const t = buildTower(towerSlots[i],type,{restore:true,silent:true,autoSelect:false});
      while (t.level < Math.min(4,stage)) upgradeTower(t,true);
      if (stage > 4) applyBranch(t,specializations[type][stage-5]);
    });
    for (const [role,wounds=0,progress=0,phase=0] of units) {
      const s = recruitSoldier(roles[role],true);
      if (s.type === 'healer') s.healAccumulated = progress;
      else s.killCount = progress;
      checkSoldierLevelProgress(s);
      s.health = Math.max(1,s.maxHealth-wounds);
      s.mana = s.manaMax;
      if (s.type === 'melee') {
        s.swings = phase%3;
        s.blockCount = Math.floor(phase/3);
      } else s.casts = phase;
      updateSoldierHealthBar(s);
      updateSoldierManaBar(s);
    }
    renderTroopPanel();
    addLog('Resumed slot ' + (activeSlot+1) + '. Start wave ' + (wave+1) + ' when ready.');
    revealConsoleTip();
  }

  // Difficulty selection handlers
  (function initDifficultySelection() {
    if (!difficultyOverlay) return;
    const btns = Array.from(difficultyOverlay.querySelectorAll('button[data-difficulty]'));
    const pick = (level, saved) => {
      const map = { easy: 1, normal: 0.5, hard: 0.25 };
      const firstPick = !state.difficulty;
      if(!window.THREE || (!document.getElementById('world').getContext('webgl2',{alpha:true,antialias:true}) && !document.getElementById('world').getContext('webgl',{alpha:true,antialias:true}))){
        document.getElementById('graphicsError').showModal();
        return;
      }
      state.difficulty = level;
      state.playerDamageMultiplier = map[level] ?? 1;
      document.querySelector('main').hidden=false;
      if (saved) restore(saved);
      else seedInitialTowers();
      view = createValley({towers, soldiers, enemies, projectiles, fires, towerSlots, handleSlotClick, selectTower, setBuildSelection, positionInspector, state});
      difficultyOverlay.classList.add('hidden');
      addLog(`Difficulty set to ${level.charAt(0).toUpperCase() + level.slice(1)} (${Math.round(state.playerDamageMultiplier * 100)}% damage).`);
      if (!saved && firstPick && level === 'hard') {
        state.coins += 100;
        addLog("Hard mode bonus: +100 coins at start.");
        updateHud();
      }
      ready = true;
      updateHud();
    };
    function selectSlot(i) {
      activeSlot = i;
      slots.forEach((button,j) => button.setAttribute('aria-pressed',j===i));
      const saved = readSlot(i);
      el('resume').hidden = !saved;
      el('resume').textContent = saved ? 'Resume wave ' + (saved[1]+1) : '';
      el('newGame').textContent = saved === null ? 'Choose difficulty' : 'Start a new game';
      el('saveHint').textContent = saved === false ? 'Unreadable save' : 'Autosaves between waves';
    }
    slots.forEach((button,i) => {
      const saved = readSlot(i);
      const label = saved ? difficulties[saved[0]].replace(/^./,c=>c.toUpperCase()) + ' · Wave ' + (saved[1]+1) :
        saved === null ? 'Empty' : 'Unreadable';
      button.innerHTML = '<b>Slot ' + (i+1) + '</b>' + label;
      button.onclick = () => selectSlot(i);
    });
    selectSlot(0);
    el('resume').onclick = () => {
      const data = readSlot(activeSlot);
      if (data) pick(difficulties[data[0]],data);
    };
    btns.forEach(b => b.onclick = () => {
      const level = b.dataset.difficulty;
      if (readSlot(activeSlot) === null) return pick(level);
      const dialog = el('overwrite');
      dialog.querySelector('p').textContent = 'Starting on ' + level + ' will erase slot ' + (activeSlot+1) + '.';
      el('replace').onclick = () => { dialog.close(); pick(level); };
      dialog.showModal();
    });
  })();

  field.addEventListener("click", (event) => {
    if (event.target === field || event.target.classList.contains("path")) {
      selectTower(null);
    }
  });
  initIconButtons();
  const inspector = document.querySelector(".inspector");
  let towerButton = null;
  const padShop = document.getElementById("padShop");
  let openPad = null;
  function closePadShop() {
    if (!openPad) return;
    openPad.button.removeAttribute("aria-expanded");
    openPad = null;
    padShop.hidden = true;
  }
  function refreshPadShop() {
    if (!openPad) return;
    for (const choice of padShop.children) {
      choice.disabled = state.coins < towerCatalog[choice.dataset.type].cost;
    }
  }
  for (const source of buildButtons) {
    const choice = document.createElement("button");
    const type = source.dataset.build;
    choice.dataset.type = type;
    choice.innerHTML = source.innerHTML;
    choice.title = towerCatalog[type].description;
    choice.onclick = () => {
      if (!openPad || gameOver) return;
      const {slot,button} = openPad;
      closePadShop();
      buildTower(slot,type);
      button.focus({preventScroll:true});
    };
    padShop.append(choice);
  }
  function positionPopup(popup,button) {
    const board = popup.parentElement.getBoundingClientRect();
    const pad = button.getBoundingClientRect();
    const panel = document.querySelector(".left").getBoundingClientRect();
    const inset = panel.width && panel.top < board.bottom ? panel.right-board.left+3 : 5;
    const center = pad.left + pad.width/2 - board.left;
    popup.style.maxWidth = (board.width-2*inset)+"px";
    const width = popup.offsetWidth, height = popup.offsetHeight;
    const left = Math.max(inset,Math.min(center-width/2,board.width-width-inset));
    const above = pad.top-board.top-height-9;
    const below = pad.bottom-board.top+9;
    const useBelow = above<5 && (below+height<=board.height-5 || pad.top-board.top < board.bottom-pad.bottom);
    popup.style.left = left+"px";
    popup.style.setProperty("--tip",(center-left)+"px");
    popup.classList.toggle("below",useBelow);
    popup.style.top = Math.max(5,Math.min(useBelow ? below : above,board.height-height-5))+"px";
  }
  function positionInspector() {
    if (towerButton) positionPopup(inspector,towerButton);
    if (openPad) positionPopup(padShop,openPad.button);
  }
  new ResizeObserver(positionInspector).observe(inspector);

  function togglePadShop(slot,button) {
    const same = openPad?.slot === slot;
    closePadShop();
    if (same) return;
    selectTower(null);
    openPad = {slot,button};
    button.setAttribute("aria-expanded","true");
    refreshPadShop();
    padShop.hidden = false;
    positionPopup(padShop,button);
    if (button.matches(":focus-visible")) padShop.querySelector(":enabled")?.focus({preventScroll:true});
  }
  document.addEventListener("click",e=>{
    if (towerButton && e.target!==towerButton && !inspector.contains(e.target)) selectTower(null);
    if (openPad && e.target!==openPad.button && !padShop.contains(e.target)) closePadShop();
  },true);
  document.addEventListener("keydown",e=>{
    if (towerButton && e.key==="Escape" && !document.querySelector("dialog[open]")) towerButton.focus({preventScroll:true});
    if (openPad && e.key==="Escape") {
      openPad.button.focus({preventScroll:true});
      closePadShop();
    }
  });
  window.addEventListener("resize",closePadShop);


  setTacticsMode('middle');
  updateHud();
  addLog("Build your defenses before starting the first wave.");
  addLog("Troops gain levels in combat. Healers restore health and slow enemies.");

  let lastTime = performance.now();
  function loop(time) {
    const elapsed = Math.min((time - lastTime) / 1000, 0.05) * state.speed;
    lastTime = time;
    // Keep long frames at 3× inside the previous 100 ms simulation limit.
    const steps = Math.max(1, Math.ceil(elapsed / 0.1));
    const dt = elapsed / steps;
    for (let step=0; step<steps && !gameOver; step++) {
      updateSpawner(dt);
      updateFires(dt);
      updateTowers(dt);
      updateSoldiers(dt);
      updateEnemies(dt);
      updateProjectiles(dt);
      if (waveActive) {
        state.elapsedTime += dt;
        hudTimeAccum += dt;
        if (hudTimeAccum >= 0.5) { updateHud(); hudTimeAccum = 0; }
      }
    }

    if(view) view.frame(time,elapsed,selectedTowerId,pendingBuildType);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  document.getElementById("closeInspector").onclick=()=>{
    towerButton?.focus({preventScroll:true});
    selectTower(null);
  };
  const battleTabs = document.querySelectorAll("#battleTabs [data-panel]");
  function showBattlePanel(panel) {
    document.querySelector("main").dataset.panel = panel;
    for (const tab of battleTabs) tab.setAttribute("aria-pressed", tab.dataset.panel === panel);
    if (battleTabs[0].offsetHeight)
      document.querySelector(".left").scrollTop = 0;
  }
  for (const tab of battleTabs) {
    tab.onclick = () => {
      selectTower(null);
      setBuildSelection(null);
      showBattlePanel(tab.dataset.panel);
    };
  }
  function findSlot(row, col) {
    return towerSlots.find((slot) => slot.row === row && slot.col === col);
  }

  function seedInitialTowers() {
    const starterArrow = findSlot(6, 2);
    const starterCannon = findSlot(10, 5);
    if (starterArrow) {
      buildTower(starterArrow, "arrow", { free: true, silent: true, autoSelect: false });
    }
    if (starterCannon) {
      buildTower(starterCannon, "cannon", { free: true, silent: true, autoSelect: false });
    }
    selectTower(null);
  }

  function handleSlotClick(slot,button) {
    if (!slot || gameOver) {
      return;
    }
    if (slot.towerId) {
      const tower = towers.find((t) => t.id === slot.towerId);
      if (tower) {
        selectTower(tower);
        if (button?.matches(":focus-visible")) {
          inspector.querySelector(".row button:enabled")?.focus({preventScroll:true});
        }
      }
      return;
    }
    if (!pendingBuildType) {
      togglePadShop(slot,button || document.querySelector("#picks").children[towerSlots.indexOf(slot)]);
      return;
    }
    buildTower(slot, pendingBuildType);
  }

  function buildTower(slot, type, options = {}) {
    const catalog = towerCatalog[type];
    if (!catalog) {
      return;
    }
    if (slot.towerId) {
      addLog("That grid tile already holds a tower.");
      return;
    }
    const cost = options.free || options.restore ? 0 : catalog.cost;
    if (!options.free && state.coins < cost) {
      addLog("Not enough coins to construct that tower.");
      return;
    }
    if (!options.free) {
      state.coins -= cost;
    }

    idCounter += 1;
    const tower = {
      id: `tower-${idCounter}`,
      type,
      stats: catalog,
      level: 1,
      maxLevel: 4,
      damage: catalog.damage,
      range: catalog.range,
      fireRate: catalog.fireRate,
      cooldown: 0,
      invested: catalog.cost,
      x: slot.x,
      y: slot.y,
    };
    if (options.free) {
      tower.invested = catalog.cost * 0.75;
    }

    const el = document.createElement("div");
    el.className = "tower entity";
    el.innerHTML = `<span>${catalog.emoji}</span><div class="level">Lv1</div>`;
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      selectTower(tower);
    });
    setEntityPosition(el, tower.x, tower.y);
    field.appendChild(el);
    tower.element = el;

    towers.push(tower);
    slot.towerId = tower.id;
    slot.element.style.visibility = "hidden";
    slot.element.style.pointerEvents = "none";

    if (!options.silent) {
      addLog(`${catalog.name} established${cost ? ` (-${cost} coins)` : ""}.`);
    }
    if (!options.free && !options.restore) {
      window.sfx?.("build");
      updateHud();
    }
    if (options.autoSelect !== false) {
      selectTower(tower);
    }
    setBuildSelection(null);
    return tower;
  }

  function sellTower(tower) {
    const slot = towerSlots.find((s) => s.towerId === tower.id);
    if (slot) {
      slot.towerId = null;
      slot.element.style.visibility = "visible";
      slot.element.style.pointerEvents = "auto";
    }
    if (tower.element && tower.element.parentNode) {
      tower.element.parentNode.removeChild(tower.element);
    }
    const index = towers.indexOf(tower);
    if (index !== -1) {
      towers.splice(index, 1);
    }
    const refund = getSellValue(tower);
    state.coins += refund;
    window.sfx?.("coin");
    addLog(`${tower.stats.name} dismantled (+${refund} coins).`);
    selectTower(null);
    updateHud();
  }

  function getSellValue(tower) {
    return Math.max(20, Math.round(tower.invested * SELL_REFUND_RATE));
  }
  function createSoldierStats(template) {
    const stats = { ...template };
    if (template.projectile) {
      stats.projectile = { ...template.projectile };
    }
    return stats;
  }
  const careerGuide = document.getElementById('careerGuide');
  const guideDialog = careerGuide.closest('dialog');
  guideDialog.addEventListener('close', () => {
    if (!guideDialog.classList.contains('rosterView')) return;
    guideDialog.classList.remove('rosterView');
    careerGuide.open = false;
    showCareer('melee');
  });
  const portraitPosition = (type,level) =>
    ((level-1)*100/3)+'% '+(['melee','ranged','healer'].indexOf(type)*50)+'%';

  function progressLabel(s) {
    const next = s.stats.levelThresholds[s.level-1];
    const metric = s.type === 'healer' ? s.healAccumulated : s.killCount;
    const unit = s.type === 'healer' ? 'HP restored' : 'kills';
    return (next ? metric+' / '+next : metric)+' '+unit+' · '+
      (next ? 'Next: '+careers[s.type][s.level][0] : 'Max level');
  }
  function showCareer(type, troop = null) {
    careerGuide.dataset.unit = troop?.id || '';
    for (const choice of careerGuide.querySelectorAll('[data-career]'))
      choice.setAttribute('aria-pressed', choice.dataset.career === type);
    const levels = soldierCatalog[type].levelThresholds;
    const metric = type === 'healer' ? 'HP restored' : 'kills';
    document.getElementById('careerProgress').textContent = troop ? progressLabel(troop) :
      (type === 'healer' ? 'Only HP actually restored counts.' : 'The troop that lands the final blow earns the kill.');
    document.getElementById('careerList').innerHTML = careers[type].map(([title,skill,hint],index) => {
      const goal = index ? levels[index-1]+' '+metric : 'Recruit';
      return `<li class="${troop?.level === index+1 ? 'current' : ''}">
        <i class="troopPortrait" style="background-position:${portraitPosition(type,index+1)}"></i>
        <div><strong>Lv ${index+1} · ${title}</strong><small>${goal}</small>
        <span>${skill}</span> — ${hint}</div></li>`;
    }).join('');
  }
  for (const choice of careerGuide.querySelectorAll('[data-career]'))
    choice.onclick = () => showCareer(choice.dataset.career);
  showCareer('melee');

  function updateCareer(s) {
    const portrait = s.dashboardPortrait;
    if (!portrait) return;
    const progress = s.killCount + s.healAccumulated;
    if (portrait.dataset.progress === String(progress) && portrait.parentElement.dataset.level === String(s.level)) return;
    portrait.dataset.progress = progress;
    const title = careers[s.type][s.level-1][0];
    portrait.style.backgroundPosition = portraitPosition(s.type,s.level);
    portrait.title = title+' · Lv '+s.level+' · '+progressLabel(s);
    portrait.setAttribute('aria-label',portrait.title);
    portrait.parentElement.dataset.level = s.level;
    if (careerGuide.dataset.unit === s.id && careerGuide.open && guideDialog.open)
      showCareer(s.type,s);
  }

  function registerSoldierKill(soldier, enemy) {
    if (!soldier || soldier.removed) {
      return;
    }
    soldier.killCount = (soldier.killCount || 0) + 1;
    checkSoldierLevelProgress(soldier);
  }

  function registerSoldierHealing(soldier, amount) {
    if (!soldier || soldier.removed || !amount) {
      return;
    }
    soldier.healAccumulated = (soldier.healAccumulated || 0) + amount;
    checkSoldierLevelProgress(soldier);
  }

  function checkSoldierLevelProgress(soldier) {
    if (!soldier || soldier.removed) {
      return;
    }
    const thresholds = soldier.stats.levelThresholds || [];
    if (!thresholds.length) {
      return;
    }
    const metric = soldier.stats.role === "healer" ? soldier.healAccumulated || 0 : soldier.killCount || 0;
    while (soldier.level < soldier.maxLevel) {
      const requirement = thresholds[soldier.level - 1];
      if (typeof requirement !== "number" || metric < requirement) {
        break;
      }
      soldier.level += 1;
      applySoldierLevelUp(soldier);
      updateSoldierLevelBadge(soldier);
      const [title,ability] = careers[soldier.type][soldier.level - 1];
      view?.skill?.('promote', soldier, title);
      addLog(`${soldier.stats.name} promoted to ${title} (Lv${soldier.level}). Learned ${ability}.`);
    }
    updateCareer(soldier);
  }

  function applySoldierLevelUp(soldier) {
    const bonuses = soldier.stats.levelBonuses || {};
    if (bonuses.health) {
      const newMax = Math.round(soldier.maxHealth * (1 + bonuses.health));
      const delta = newMax - soldier.maxHealth;
      soldier.maxHealth = newMax;
      soldier.health = Math.min(soldier.maxHealth, soldier.health + Math.max(6, Math.round(delta * 0.5)));
    }
    if (bonuses.damage && soldier.stats.damage) {
      soldier.stats.damage = Math.round(soldier.stats.damage * (1 + bonuses.damage));
    }
    if (bonuses.attackRate && soldier.stats.attackRate) {
      soldier.stats.attackRate = Math.max(0.3, soldier.stats.attackRate * (1 - bonuses.attackRate));
    }
    if (bonuses.attackRange && soldier.stats.attackRange) {
      soldier.stats.attackRange += bonuses.attackRange;
    }
    if (bonuses.healAmount && soldier.stats.healAmount) {
      soldier.stats.healAmount = Math.round(soldier.stats.healAmount * (1 + bonuses.healAmount));
    }
    if (bonuses.manaMax && soldier.stats.manaMax) {
      soldier.stats.manaMax = Math.round(soldier.stats.manaMax * (1 + bonuses.manaMax));
      soldier.manaMax = soldier.stats.manaMax;
      soldier.mana = Math.min(soldier.stats.manaMax, (soldier.mana || 0) + Math.round(soldier.stats.manaMax * 0.25));
    }
    if (bonuses.slowDuration && soldier.stats.slowDuration) {
      soldier.stats.slowDuration = soldier.stats.slowDuration * (1 + bonuses.slowDuration);
    }
    updateSoldierHealthBar(soldier);
    if (soldier.manaBar) updateSoldierManaBar(soldier);
  }

  function updateSoldierLevelBadge(soldier) {
    if (!soldier || soldier.removed || !soldier.levelEl) {
      return;
    }
    soldier.levelEl.textContent = `Lv${soldier.level}`;
    if (soldier.dashboardLevel) soldier.dashboardLevel.textContent = String(soldier.level);
  }

  function recruitSoldier(type, restoring = false) {
    const template = soldierCatalog[type];
    if (!template) {
      return;
    }
    if (!restoring && state.coins < template.cost) {
      addLog("Not enough coins for that reinforcement.");
      return;
    }
    const stats = createSoldierStats(template);
    if (!restoring) state.coins -= template.cost;
    idCounter += 1;
    const soldier = {
      id: `soldier-${idCounter}`,
      serial: idCounter,
      type,
      template,
      stats,
      health: stats.health,
      maxHealth: stats.health,
      attackCooldown: 0,
      healCooldown: 0,
      x: PATH_CENTER,
      y: BASE_Y - 80 + (Math.random() * 14 - 7),
      lockTimer: 0,
      removed: false,
      level: 1,
      progress: 0,
      swings: 0,
      casts: 0,
      killCount: 0,
      healAccumulated: 0,
      maxLevel: Math.min((stats.levelThresholds?.length || 0) + 1, 4),
      manaMax: stats.manaMax || 0,
      mana: stats.manaMax || 0,
      slowCooldownTimer: 0,
      status: {},
      noManaRetreatTimer: 0,
      noManaRetreat: false,
      oomLock: false,
      castMoveSlowTimer: 0,
    };
    soldier.retreating = false;

    const el = document.createElement("div");
    el.className = "soldier entity";
    el.innerHTML = `<span>${stats.emoji}</span><div class="level">Lv1 <span class="dots"><span class="hp-dot"></span>${(stats.manaMax ? '<span class=\"mp-dot\"></span>' : '')}</span></div><div class="health"><span style="width:100%"></span></div>${(stats.manaMax ? '<div class=\"mana\"><span style=\"width:100%\"></span></div>' : '')}`;
    soldier.element = el;
    soldier.levelEl = el.querySelector(".level");
    soldier.healthBar = el.querySelector(".health span");
    soldier.manaBar = el.querySelector(".mana span");
    soldier.hpDot = el.querySelector('.hp-dot');
    soldier.mpDot = el.querySelector('.mp-dot');
    setEntityPosition(el, soldier.x, soldier.y);
    field.appendChild(el);
    soldiers.push(soldier);
    updateSoldierLevelBadge(soldier);
    updateSoldierHealthBar(soldier);
    if (soldier.manaBar) { updateSoldierManaBar(soldier); }

    if (restoring) return soldier;
    window.sfx?.("recruit");
    addLog(`${stats.name} reporting for duty (-${template.cost} coins).`);
    updateHud();
    renderTroopPanel();
  }
  function updateSpawner(dt) {
    if (!waveActive) {
      return;
    }
    waveClock += dt;
    while (spawnQueue.length && spawnQueue[0].time <= waveClock) {
      const spawn = spawnQueue.shift();
      if (spawn) {
        createEnemy(spawn.kind, spawn.rank);
      }
    }
  }

  function isBoss(kind) {
    return kind === 'boss' || kind === 'wraith' || kind === 'frostmaw' || kind === 'ashwing';
  }

  function createEnemy(kind, rank = 0) {
    if (!enemyCatalog[kind]) return;
    if (isBoss(kind) || !enemyRanks[rank]) rank = 0;
    const stats = rankedStats(kind, rank);
    idCounter += 1;
    const laneCol = Math.floor(Math.random() * GRID_COLS);
    const laneX = PATH_LEFT + laneCol * TILE_SIZE + TILE_SIZE / 2;
    const yOffset = Math.random() * 80 + 40;
    const enemy = {
      id: `enemy-${idCounter}`,
      type: kind,
      rank,
      stats,
      health: stats.health,
      maxHealth: stats.health,
      attackCooldown: 0,
      x: laneX + (Math.random() * 12 - 6),
      y: PATH_TOP_OFFSET - yOffset - 60,
      spawnLaneX: laneX,
      convergeTarget: PATH_CENTER + (Math.random() * 22 - 11),
      joined: false,
      lockTimer: 0,
      stunTimer: 0,
      statusBadge: null,
      removed: false,
      resistances: {},
      resistanceTimers: {},
      slowTimer: 0,
      slowAmount: 0,
    };
    if (kind === 'shaman') {
      enemy.mends = stats.mends;
      enemy.mendTimer = 0;
    }
    if (isBoss(kind)) {
      const scale = 1 + state.wave * 0.12;
      enemy.health = Math.round(enemy.health * scale);
      enemy.maxHealth = enemy.health;
      enemy.dynamicReward = Math.round(stats.reward + state.wave * 22);
      enemy.convergeTarget = PATH_CENTER;
    }
    if (kind === "boss" || kind === "wraith") {
      // Assign a single random power for this boss (one per wave)
      const powers = kind === 'wraith' ? ["boomerang", "sturdy"] : ["triple", "whirlwind", "sturdy", "speedy"];
      enemy.bossPower = powers[Math.floor(Math.random() * powers.length)];
      if (enemy.bossPower === "sturdy") {
        enemy.damageReduction = 0.35; // reduce incoming damage by 35%
        if (enemy.element) enemy.element.style.filter = "brightness(0.7) saturate(0.9)";
        addLog("Boss empowers: Sturdy hide. Harder to damage this wave.");
      } else if (enemy.bossPower === "speedy") {
        enemy.speedBoost = 1.4; // move 40% faster
        if (enemy.element) enemy.element.style.filter = "brightness(1.4) saturate(1.2)";
        addLog("Boss empowers: Lightning speed. Faster advance this wave.");
      } else if (enemy.bossPower === "boomerang") {
        addLog("Boss empowers: Spirit boomerang.");
      } else if (enemy.bossPower === "triple") {
        addLog("Boss empowers: Triple shuriken barrage.");
      } else if (enemy.bossPower === "whirlwind") {
        addLog("Boss empowers: Whirlwind area attack.");
      }
    }
    const el = document.createElement("div");
    el.className = "enemy entity";
    el.innerHTML = `<span>${stats.emoji}</span><div class="health"><span style="width:100%"></span></div>`;
    enemy.element = el;
    enemy.healthBar = el.querySelector(".health span");
    setEntityPosition(el, enemy.x, enemy.y);
    field.appendChild(el);
    if (isBoss(kind)) {
      enemy.element.classList.add("boss");
      if (kind === 'wraith') enemy.element.classList.add('wraith');
      if (enemy.bossPower === "sturdy") {
        enemy.element.style.filter = "brightness(0.7) saturate(0.9)";
      } else if (enemy.bossPower === "speedy") {
        enemy.element.style.filter = "brightness(1.4) saturate(1.2)";
      }
      enemy.healthBar.parentElement.style.width = "52px";
      addLog(`${stats.name} bellows onto the field!`);
    } else {
      addLog(`${stats.name} joins the wave.`);
    }
    enemies.push(enemy);
    updateHud();
  }

  function updateTowers(dt) {
    if (!enemies.length) {
      return;
    }
    for (const tower of towers) {
      tower.cooldown = Math.max(0, tower.cooldown - dt);
      const target = findEnemyForTower(tower);
      if (!target) {
        continue;
      }
      if (tower.cooldown <= 0) {
        fireTowerProjectile(tower, target);
        tower.cooldown = tower.fireRate;
      }
    }
  }

  function fireTowerProjectile(tower, target) {
    const projectileStats = tower.stats.projectile;
    const projectile = {
      originType: "tower",
      ownerId: tower.id,
      towerType: tower.type,
      x: tower.x,
      y: tower.y - 12,
      targetType: "enemy",
      targetId: target.id,
      speed: projectileStats.speed,
      damage: tower.damage,
      emoji: projectileStats.emoji,
      hitEffect: projectileStats.hit || tower.stats.effect,
    };
    if (tower.type === "cannon") {
      projectile.splash = 64 + tower.level * 10;
    }
    if (tower.type === "storm") {
      projectile.status = { kind: "shock", duration: 0.75 + tower.level * 0.15 };
    }
    if (tower.type === "arrow" && tower.level >= 3) {
      projectile.knockback = 22 + (tower.level - 2) * 6;
    }
    const branch = tower.branch;
    if (branch) {
      projectile.branch = branch;
      projectile.speed = branch.speed;
      if (branch.knockback) projectile.knockback = branch.knockback;
      if (branch.splash) projectile.splash = branch.splash;
      if (branch.shock) projectile.status.duration = branch.shock;
    }
    const shot = launchProjectile(projectile);
    if(tower.type==="arrow")window.sfx?.("bow");
    view?.fire?.(tower, target, shot);
  }

  function updateFires(dt) {
    for (let i = fires.length - 1; i >= 0; i--) {
      const fire = fires[i];
      fire.age += dt;
      if (fire.age + 1e-8 < fire.tick) continue;
      // The battle loop caps dt at 0.1s, well below the one-second tick.
      for (const foe of [...enemies]) {
        if (distancePoints(fire.x, fire.y, foe.x, foe.y) <= fire.radius)
          applyDamageToEnemy(foe, fire.damage, null, fire);
      }
      if (!fires.length) return; // the last kill can end the wave
      if (++fire.tick > fire.duration) fires.splice(i, 1);
    }
  }

  // Resolve against the positions at contact. The renderer receives the
  // actual path even when a lethal strike removes one of the links.
  function stormTargets(branch, primary) {
    if (branch.id === 'tempest') {
      return enemies.filter(e => !e.removed && e !== primary &&
        distancePoints(primary.x, primary.y, e.x, e.y) <= branch.radius);
    }
    const links = [];
    let from = primary;
    while (links.length < 3) {
      let next, best = 96;
      for (const foe of enemies) {
        if (foe.removed || foe === primary || links.includes(foe)) continue;
        const d = distancePoints(from.x, from.y, foe.x, foe.y);
        if (d <= best) { best = d; next = foe; }
      }
      if (!next) break;
      links.push(next);
      from = next;
    }
    return links;
  }

  function launchProjectile(data) {
    data.fromX=data.x;data.fromY=data.y;
    idCounter += 1;
    const projectile = {
      id: `proj-${idCounter}`,
      ...data,
      removed: false,
    };
    const el = document.createElement("div");
    el.className = "projectile entity";
    el.textContent = projectile.emoji;
    if (projectile.tag === 'boomerang') {
      el.classList.add('boomerang');
    }
    projectile.element = el;
    setEntityPosition(el, projectile.x, projectile.y);
    field.appendChild(el);
    projectiles.push(projectile);
    return projectile;
  }
  function middleResponse() {
    if (tactics.mode !== 'middle' || !waveActive || !soldiers.length || !enemies.length) return null;

    // Respond to an actual volley, not a Slinger still walking down the road.
    // Keep drawing it in between shots, even when it loses sight of the troops.
    const firing = enemies.some(e => e.type === 'ranged' && e.lastVictim &&
      soldiers.some(s => !s.removed && distancePoints(e.x,e.y,s.x,s.y) <= e.stats.attackRange * 0.95));
    if (!firing && (!tactics.response || !enemies.some(e => e.type === 'ranged' && e.lastVictim))) return null;

    // The moment a target reaches the normal holding area, let Middle take
    // over. A unit closing on an isolated Slinger must finish the engagement
    // before heading home, even when it gets within its own attack range.
    const fighters = soldiers.filter(s => !s.removed && s.stats.damage > 0);
    const front = fighters.find(s => s.stats.isMelee) || fighters[0];
    const line = getAdvanceLimitY(1) - (front?.stats.attackRange || 0);
    const pursuing = tactics.response === 'forward';
    if (enemies.some(e => e.y >= line || canReturnFire(e, !pursuing))) return null;

    // Count pending splits as well as scheduled spawns. Never leave the
    // defense line to chase a Slinger while other enemy types are coming.
    const onlySlingers = enemies.every(e => e.type === 'ranged') &&
      spawnQueue.every(spawn => spawn.kind === 'ranged') &&
      enemiesRemainingThisWave <= enemies.length + spawnQueue.length;
    const pinnedAtGate = firing && soldiers.every(s => s.y >= BASE_Y - 60);
    if (onlySlingers && fighters.length && (pursuing || !towers.length || pinnedAtGate)) return 'forward';
    return 'retreat';
  }

  function updateSoldiers(dt) {
    const response = middleResponse();
    if (response !== tactics.response) {
      tactics.response = response;
      updateTacticButtons();
    }
    const baseThreatened = isBaseUnderThreat();
    for (let i = soldiers.length - 1; i >= 0; i--) {
      const soldier = soldiers[i];
      if (!soldier || soldier.removed) {
        continue;
      }
      // Sanitize invalid health to avoid immortal/NaN states
      if (!Number.isFinite(soldier.health)) {
        soldier.health = 0;
      }
      if (soldier.health <= 0) {
        removeSoldier(soldier);
        continue;
      }
      soldier.attackCooldown = Math.max(0, soldier.attackCooldown - dt);
      if (soldier.ward > 0 && (soldier.wardTime -= dt) <= 0) soldier.ward = 0;
      soldier.lockTimer = Math.max(0, (soldier.lockTimer || 0) - dt);
      if (typeof soldier.healCooldown === "number") {
        soldier.healCooldown = Math.max(0, soldier.healCooldown - dt);
      }
      if (typeof soldier.slowCooldownTimer === "number") {
        soldier.slowCooldownTimer = Math.max(0, soldier.slowCooldownTimer - dt);
      }
      if (soldier.stats.role === "healer") {
        handleHealerBehavior(soldier, dt);
        updateSoldierHealthBar(soldier);
        continue;
      }
      handleCombatSoldier(soldier, dt, baseThreatened);
      updateSoldierHealthBar(soldier);
    }
    resolveCrowding(soldiers, CROWD_MIN_DISTANCE, CROWD_SEPARATION_FORCE);
    for (const soldier of soldiers) {
      if (!soldier || soldier.removed) {
        continue;
      }
      // Separation and backline spacing must not push a unit into the wall.
      soldier.y = Math.min(soldier.y, GATE_LINE);
      setEntityPosition(soldier.element, soldier.x, soldier.y);
    }
  }

  function handleCombatSoldier(soldier, dt, baseThreatened) {
    const stats = soldier.stats;
    // Mana regeneration for units with mana (e.g., arcanists)
    const manaMaxC = stats.manaMax || soldier.manaMax || 0;
    if (manaMaxC && waveActive && stats.manaRegen) {
      soldier.manaMax = manaMaxC;
      const beforeMana = soldier.mana ?? manaMaxC;
      soldier.mana = Math.min(manaMaxC, beforeMana + stats.manaRegen * dt);
      if (soldier.manaBar && soldier.mana !== beforeMana) updateSoldierManaBar(soldier);
    } else if (manaMaxC && soldier.mana === undefined) {
      soldier.mana = manaMaxC;
      if (soldier.manaBar) updateSoldierManaBar(soldier);
    }
    if (manaMaxC && soldier.oomLock && (soldier.type === 'ranged' ? ((soldier.mana||0)/manaMaxC >= 0.5) : ((soldier.mana||0)/manaMaxC >= 0.3))) {
      soldier.oomLock = false;
    }
    // Explicit orders override autonomous retreats and attack movement locks.
    // Mana still regenerates while a shot is finishing.
    const order = movementOrder();
    if (order === 'retreat') {
      const post = getRetreatPoint(soldier);
      stepTowards(soldier, post.x, post.y, stats.speed * 1.05, dt);
      if (distancePoints(soldier.x, soldier.y, post.x, post.y) <= 5 && soldier.lockTimer <= 0) {
        const nearby = findClosestEnemy(soldier, stats.attackRange);
        if (nearby) attackInRange(soldier, nearby, baseThreatened);
      }
      return;
    }
    if (soldier.lockTimer > 0) return;
    const lowThreshold = stats.lowHealthThreshold ?? 0.32;
    const isLow = soldier.health / soldier.maxHealth <= lowThreshold;
    const guardian = !stats.isMelee ? findGuardianAnchor(soldier) : null;
    const anchorPoint = guardian ? getGuardianBacklinePosition(soldier, guardian) : null;

    // Temporary retreat to recover mana if depleted (max 5s)
    if ((manaMaxC || 0) > 0 && !baseThreatened) {
      if ((soldier.mana || 0) <= 0) {
        soldier.noManaRetreatTimer = Math.max(0, (soldier.noManaRetreatTimer || 0));
        if ((soldier.noManaRetreatTimer || 0) <= 0) {
          soldier.noManaRetreatTimer = 5;
        }
      }
      if ((soldier.noManaRetreatTimer || 0) > 0) {
        if ((soldier.mana || 0) > 0) {
          soldier.noManaRetreatTimer = 0;
        } else {
          soldier.noManaRetreatTimer = Math.max(0, soldier.noManaRetreatTimer - dt);
          const refuge = getRetreatPoint(soldier);
          stepTowards(soldier, refuge.x, refuge.y, stats.speed * (soldier.castMoveSlowTimer > 0 ? 0.3 : 1) * 1.05, dt);
          return;
        }
      }
    }

    if (!stats.isMelee && !waveActive) {
      const standby = anchorPoint || getRestPosition(soldier);
      // Clamp standby Y so ranged stays below bottom-most guardian
      let aimY = standby.y;
      const bottomGY = getBottommostGuardianY();
      if (Number.isFinite(bottomGY)) {
        aimY = Math.max(aimY, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN);
      }
      if (distancePoints(soldier.x, soldier.y, standby.x, aimY) > 3) {
        stepTowards(soldier, standby.x, aimY, stats.speed * 0.82, dt);
      }
      return;
    }

    if (baseThreatened) {
      soldier.retreating = false;
    } else if (isLow) {
      soldier.retreating = true;
    } else if (soldier.retreating && soldier.health / soldier.maxHealth >= 0.6) {
      soldier.retreating = false;
    }

    if (soldier.retreating) {
      const refuge = getRetreatPoint(soldier);
      // Run faster towards the base while retreating
      stepTowards(soldier, refuge.x, refuge.y, stats.speed * (soldier.castMoveSlowTimer > 0 ? 0.3 : 1) * 1.6, dt);
      return;
    }

    // Middle is a recall as well as a limit on new charges. Break contact
    // once the current swing ends, even if the old target is still nearby.
    if (waveActive && order === 'middle' && soldier.y < getAdvanceLimitY(1) - 1) {
      stepTowards(soldier, soldier.x, getAdvanceLimitY(1), stats.speed, dt);
      return;
    }

    if (anchorPoint && soldier.y < anchorPoint.y - 6) {
      const bottomGY = getBottommostGuardianY();
      const safeY = Number.isFinite(bottomGY) ? Math.max(anchorPoint.y, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN) : anchorPoint.y;
      stepTowards(soldier, anchorPoint.x, safeY, stats.speed, dt);
      return;
    }

    const target = findClosestEnemy(soldier);
    if (target) {
      const dist = distancePoints(soldier.x, soldier.y, target.x, target.y);
      if (stats.isMelee) {
        if (dist > stats.attackRange) {
          const aimY = order === 'forward' ? target.y : Math.max(getAdvanceLimitY(1), target.y);
          stepTowards(soldier, target.x, aimY, stats.speed, dt);
        } else {
          attackInRange(soldier, target, baseThreatened);
        }
      } else {
        const comfortRatio = stats.comfortRatio || 0.65;
        const preferred = stats.attackRange * comfortRatio;
        if (dist < preferred * 0.9) {
          const awayX = soldier.x - (target.x - soldier.x);
          const awayY = soldier.y - (target.y - soldier.y);
          stepTowards(soldier, awayX, awayY, stats.speed * 0.9, dt);
        } else if (dist > stats.attackRange * 0.95 && (!anchorPoint || target.y > guardian.y + 12)) {
          if (order === 'forward') {
            // While advancing, don't cross above the bottom-most guardian buffer
            const bottomGY = getBottommostGuardianY();
            const limitY = Number.isFinite(bottomGY) ? Math.max(target.y, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN) : target.y;
            stepTowards(soldier, target.x, limitY, stats.speed, dt);
          } else {
            const chargeLimitY = getAdvanceLimitY(1);
            let aimY = Math.max(chargeLimitY, target.y);
            const bottomGY = getBottommostGuardianY();
            if (Number.isFinite(bottomGY)) {
              aimY = Math.max(aimY, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN);
            }
            stepTowards(soldier, target.x, aimY, stats.speed, dt);
          }
        } else {
          attackInRange(soldier, target, baseThreatened);
          if (anchorPoint) {
            const bottomGY = getBottommostGuardianY();
            const safeY = Number.isFinite(bottomGY) ? Math.max(anchorPoint.y, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN) : anchorPoint.y;
            const anchorDist = distancePoints(soldier.x, soldier.y, anchorPoint.x, safeY);
            if (anchorDist > 18) {
              stepTowards(soldier, anchorPoint.x, safeY, stats.speed * 0.6, dt);
            }
          }
        }
      }
    } else {
      const rest = anchorPoint || getRestPosition(soldier);
      const distHome = distancePoints(soldier.x, soldier.y, rest.x, rest.y);
      if (distHome > 2) {
        stepTowards(soldier, rest.x, rest.y, stats.speed * 0.8, dt);
      }
    }
  }

  function damageSoldier(unit, amount, source) {
    if (unit.removed || amount <= 0) return;
    const guard = unit.type === 'melee';
    if (guard && unit.level >= 2) {
      unit.blockCount = ((unit.blockCount || 0) + 1) % 4;
      if (!unit.blockCount) {
        view?.skill?.('block', unit);
        return;
      }
    }
    if (unit.ward > 0) {
      const absorbed = Math.min(unit.ward, amount);
      unit.ward -= absorbed;
      amount -= absorbed;
      view?.skill?.('ward', unit);
      if (!amount) return;
    }
    unit.health = Math.max(0, unit.health - amount);
    view?.hit?.(unit, source);
    if (!unit.health && guard && unit.level >= 4 && unit.savedWave !== state.wave) {
      unit.savedWave = state.wave;
      unit.health = Math.round(unit.maxHealth * .3);
      view?.skill?.('stand', unit);
      addLog('Last Stand saved a Paladin.');
    }
    if (unit.health <= 0) removeSoldier(unit);
    else updateSoldierHealthBar(unit);
  }

  function otherTargets(soldier, primary, limit) {
    const distance = e => distancePoints(soldier.x, soldier.y, e.x, e.y);
    return enemies.filter(e => e !== primary && !e.removed && distance(e) <= soldier.stats.attackRange)
      .sort((a,b) => distance(a) - distance(b)).slice(0,limit);
  }

  function attackInRange(soldier, target, baseThreatened) {
    const stats = soldier.stats;
    if (soldier.attackCooldown > 0 || distancePoints(soldier.x, soldier.y, target.x, target.y) > stats.attackRange) return;
    if (stats.isMelee) {
      // Snapshot the swing before kill credit can promote the attacker.
      const damage = stats.damage;
      const cleave = soldier.level >= 3 && ++soldier.swings % 3 === 0;
      const others = cleave ? otherTargets(soldier, target, 2) : [];
      view?.attack?.(soldier, target, "strike");
      spawnEffect(target.x, target.y, stats.effect);
      if (!applyDamageToEnemy(target, damage, { kind: "soldier", soldier })) {
        applyKnockback(target, 12);
        spawnEffect(target.x, target.y, "💥");
      }
      if (others.length) {
        view?.skill?.('cleave', soldier, null, stats.attackRange);
        for (const foe of others)
          applyDamageToEnemy(foe, Math.round(damage * .6), {kind:'soldier', soldier});
      }
      soldier.lockTimer = Math.max(soldier.lockTimer, stats.attackHold || 0.3);
    } else {
      if (soldier.oomLock || soldier.mana < stats.attackManaCost) {
        soldier.oomLock = true;
        return;
      }
      view?.attack?.(soldier, target, "cast");
      fireSoldierProjectile(soldier, target);
    }
    soldier.attackCooldown = stats.attackRate * (baseThreatened ? (stats.frenzyMultiplier || 0.75) : 1);
  }

  function castHeal(healer, ally, withdrawing) {
    if (!ally || healer.healCooldown > 0) return;
    const stats = healer.stats;
    const cost = stats.healCost || 0;
    // The original allows ordinary heals at low mana, but checks the
    // full cost when evading an enemy.
    if (withdrawing && healer.manaMax && healer.mana < cost) return;
    const amount = Math.min(stats.healAmount, missingAfterIncomingHeals(ally));
    if (amount <= 0) return;
    view?.attack?.(healer, ally, "heal");
    const spell = {
      originType: "healer", ownerId: healer.id, x: healer.x, y: healer.y - 10,
      targetType: "soldier", targetId: ally.id, speed: 360,
      emoji: "💚", hitEffect: "✨", healAmount: amount,
    };
    launchProjectile({...spell, renewal: healer.level >= 2 && amount === stats.healAmount,
      sanctuary: healer.level >= 4});
    if (healer.level >= 3) {
      const second = findWoundedAlly(healer, stats.healRange, 1, ally);
      if (second) launchProjectile({...spell, targetId:second.id, tag:'echo',
        healAmount: Math.min(missingAfterIncomingHeals(second), Math.round(stats.healAmount * .5))});
    }
    healer.mana = Math.max(0, healer.mana - cost);
    if (healer.manaMax && healer.mana === 0) healer.oomLock = true;
    updateSoldierManaBar(healer);
    healer.healCooldown = stats.healCooldown;
    healer.castMoveSlowTimer = 0.35;
  }

  function handleHealerBehavior(soldier, dt) {
    const stats = soldier.stats;
    const manaMax = soldier.manaMax || stats.manaMax;
    if (waveActive && manaMax && stats.manaRegen) {
      const before = soldier.mana;
      soldier.mana = Math.min(manaMax, before + stats.manaRegen * dt);
      if (soldier.mana !== before) updateSoldierManaBar(soldier);
      if (soldier.mana >= manaMax * 0.3) soldier.oomLock = false;
    }
    soldier.castMoveSlowTimer = Math.max(0, soldier.castMoveSlowTimer - dt);
    const minimum = manaMax && soldier.mana < manaMax ? stats.healAmount : 1;
    const speed = stats.speed * (soldier.castMoveSlowTimer > 0 ? 0.3 : 1);
    const guardian = findGuardianAnchor(soldier);
    const rest = guardian ? getGuardianBacklinePosition(soldier, guardian) : getRestPosition(soldier);
    const order = movementOrder();
    if (order === 'retreat') {
      const refuge = getRetreatPoint(soldier);
      stepTowards(soldier, refuge.x, refuge.y, speed * 1.05, dt);
      if (waveActive) castHeal(soldier, findWoundedAlly(soldier, stats.healRange, minimum), true);
      return;
    }
    if (!waveActive) {
      if (distancePoints(soldier.x, soldier.y, rest.x, rest.y) > 3)
        stepTowards(soldier, rest.x, rest.y, speed * 0.8, dt);
      soldier.retreating = false;
      return;
    }

    const threat = findClosestEnemy(soldier, stats.threatRadius);
    if (threat && !hasHealthyFrontGuardians()) {
      soldier.retreating = true;
      const dx = soldier.x - threat.x, dy = soldier.y - threat.y;
      const scale = stats.retreatBuffer / (Math.hypot(dx, dy) || 1);
      stepTowards(soldier, soldier.x + dx * scale, soldier.y + dy * scale, speed * 1.05, dt);
      castHeal(soldier, findWoundedAlly(soldier, stats.healRange + 100, minimum), true);
      return;
    }
    soldier.retreating = false;

    // Formation determines movement, never cast eligibility. A Guardian
    // 44 units ahead is already inside the 84-unit healing radius.
    const patient = findWoundedAlly(soldier, stats.healRange, minimum);
    if (patient) castHeal(soldier, patient, false);
    // Stay near lightly wounded allies while recharging, without spending
    // mana on Slow or losing sight of someone who can use a full heal.
    const follow = patient || findWoundedAlly(soldier, stats.retreatBuffer, minimum) ||
      (minimum > 1 && findWoundedAlly(soldier, stats.retreatBuffer, 1));
    if (follow) {
      const safeY = guardian ? guardian.y + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN : follow.y;
      const aimY = Math.max(follow.y, safeY, order === 'middle' ? getAdvanceLimitY(1) : 0);
      if (distancePoints(soldier.x, soldier.y, follow.x, follow.y) > stats.healRange * 0.8 || soldier.y < safeY - 4)
        stepTowards(soldier, follow.x, aimY, speed, dt);
      return;
    }

    if (guardian && soldier.y < rest.y - 6) {
      stepTowards(soldier, rest.x, rest.y, speed * 0.9, dt);
      return;
    }
    if (order === 'forward') {
      const pursue = findClosestEnemy(soldier);
      if (pursue) {
        stepTowards(soldier, pursue.x, pursue.y, speed * 0.75, dt);
        return;
      }
    }
    if (distancePoints(soldier.x, soldier.y, rest.x, rest.y) > 6) {
      stepTowards(soldier, rest.x, rest.y, speed * 0.7, dt);
    }

    if (stats.slowRange && stats.slowAmount && stats.slowDuration) {
      const slowTarget = findClosestEnemy(soldier, stats.slowRange);
      if (slowTarget &&
        soldier.slowCooldownTimer <= 0 && !soldier.oomLock &&
        (soldier.mana === undefined || soldier.mana >= (stats.slowCost || 0) + (stats.healCost || 0)) &&
        // Healers conserve mana: below 50% only heal (skip slow)
        ((manaMax && soldier.mana !== undefined) ? (soldier.mana / manaMax) >= 0.5 : true)
      ) {
        if (stats.slowCost) {
          soldier.mana = Math.max(0, (soldier.mana || 0) - stats.slowCost);
          if (soldier.manaBar) updateSoldierManaBar(soldier);
        }
        soldier.slowCooldownTimer = stats.slowCooldown || 6; if ((soldier.mana || 0) <= 0 && (soldier.manaMax || stats.manaMax || 0)) soldier.oomLock = true; const slowProj = { originType: "healer", ownerId: soldier.id, x: soldier.x, y: soldier.y - 10, targetType: "enemy", targetId: slowTarget.id, speed: 300, emoji: "🟡", hitEffect: "✨", status: { kind: "slow", amount: stats.slowAmount, duration: stats.slowDuration }, tag: "slow" }; launchProjectile(slowProj);
        view?.attack?.(soldier, slowTarget, "cast");
        spawnEffect(slowTarget.x, slowTarget.y, "🌀");
      }
    }
  }

  function missingAfterIncomingHeals(ally) {
    let missing = ally.maxHealth - ally.health;
    for (const shot of projectiles) {
      if (shot.targetId === ally.id && shot.healAmount && !shot.removed) missing -= shot.healAmount;
    }
    return Math.max(0, missing);
  }

  function findWoundedAlly(origin, radius, minimum, exclude = null) {
    // Filter by useful HP first, then prioritize low projected health.
    let chosen = null, lowest = Infinity, nearest = Infinity;
    for (const ally of soldiers) {
      if (ally === origin || ally === exclude || ally.removed || ally.health <= 0 || ally.health >= ally.maxHealth) continue;
      const dist = distancePoints(origin.x, origin.y, ally.x, ally.y);
      if (dist > radius) continue;
      const missing = missingAfterIncomingHeals(ally);
      if (missing < minimum) continue;
      const ratio = 1 - missing / ally.maxHealth;
      if (ratio < lowest || (ratio === lowest && dist < nearest)) {
        chosen = ally;
        lowest = ratio;
        nearest = dist;
      }
    }
    return chosen;
  }

  function fireSoldierProjectile(soldier, target) {
    const projectileStats = soldier.stats.projectile || null;
    // If this unit uses mana for attacks, require enough mana
    const atkCost = soldier.stats.attackManaCost || 0;
    if (soldier.oomLock) {
      return;
    }
    if (atkCost > 0) {
      const manaMax = soldier.manaMax || soldier.stats.manaMax || 0;
      const mana = soldier.mana ?? manaMax;
      if (mana < atkCost) {
        return; // not enough mana to cast
      }
      soldier.mana = mana - atkCost;
      if (soldier.manaBar) updateSoldierManaBar(soldier);
      if ((soldier.mana || 0) <= 0 && manaMax) {
        soldier.mana = 0;
        soldier.oomLock = true;
      }
    }
    const projectile = {
      originType: "soldier",
      ownerId: soldier.id,
      x: soldier.x,
      y: soldier.y - 12,
      targetType: "enemy",
      targetId: target.id,
      speed: (projectileStats && projectileStats.speed) || 320,
      damage: soldier.stats.damage,
      emoji: (projectileStats && projectileStats.emoji) || soldier.stats.effect || "✨",
      hitEffect: (projectileStats && projectileStats.hit) || soldier.stats.effect || "✨",
    };
    // Only paid casts count. The second bolt cannot trigger another fork.
    if (soldier.level >= 2 && ++soldier.casts % 3 === 0) {
      const [second] = otherTargets(soldier, target, 1);
      if (second) launchProjectile({...projectile, targetId:second.id,
        damage:Math.round(projectile.damage * .6), tag:'fork'});
      if (soldier.level >= 3) {
        projectile.status = {kind:'slow', amount:.35, duration:2};
        projectile.tag = 'chill';
      }
      if (soldier.level >= 4 && soldier.casts % 6 === 0) {
        projectile.splash = 54;
        projectile.tag = 'starfall';
      }
    }
    launchProjectile(projectile);
    soldier.lockTimer = Math.max(soldier.lockTimer || 0, soldier.stats.attackHold || 0.26);
  }

  function canReturnFire(enemy, includeTroops = true) {
    return towers.some(t => distancePoints(t.x,t.y,enemy.x,enemy.y) <= t.range) ||
      includeTroops && soldiers.some(s => !s.removed && s.stats.damage > 0 &&
        distancePoints(s.x,s.y,enemy.x,enemy.y) <= s.stats.attackRange);
  }

  // Two finite casts per Shaman. Bosses and other Shamans cannot be
  // sustained by a cluster of healers at the end of a wave.
  function mendPack(enemy, dt) {
    enemy.mendTimer = Math.max(0, enemy.mendTimer - dt);
    if (!enemy.mends || enemy.mendTimer || enemy.lockTimer) return false;
    const stats = enemy.stats;
    let target = null, missing = stats.mendAmount - 1;
    for (const ally of enemies) {
      if (ally.removed || ally.type === 'shaman' || isBoss(ally.type)) continue;
      const wound = ally.maxHealth - ally.health;
      if (wound > missing && distancePoints(ally.x, ally.y, enemy.x, enemy.y) <= stats.mendRange) {
        target = ally;
        missing = wound;
      }
    }
    if (!target) return false;
    target.health += stats.mendAmount;
    updateEnemyHealth(target);
    enemy.mends--;
    enemy.mendTimer = stats.mendCooldown;
    enemy.lockTimer = .45;
    view?.attack?.(enemy, target, 'heal');
    view?.mend?.(enemy, target);
    return true;
  }

  // Aim once at a fixed patch of ground. A retreat can clear the impact
  // circle, and killing Frostmaw cancels the pending slam.
  function frostQuake(enemy, target, dt) {
    const stats = enemy.stats;
    enemy.quakeTimer = Math.max(0, (enemy.quakeTimer || 0) - dt);
    if (!enemy.quake) {
      if (enemy.quakeTimer || !target || distancePoints(enemy.x,enemy.y,target.x,target.y)>100) return false;
      enemy.quake = {x:target.x, y:target.y, remaining:stats.quakeDelay};
      view?.attack?.(enemy, target, 'windup');
    }
    const q = enemy.quake;
    q.remaining -= dt;
    if (q.remaining <= 0) {
      enemy.quake = null;
      enemy.quakeTimer = stats.quakeCooldown;
      enemy.attackCooldown = stats.attackRate;
      view?.attack?.(enemy, q, 'strike');
      view?.quake?.(q, stats.quakeRadius);
      for (const s of [...soldiers]) {
        if (distancePoints(q.x,q.y,s.x,s.y)>stats.quakeRadius) continue;
        damageSoldier(s, stats.quakeDamage, enemy);
      }
    }
    return true;
  }

  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (!enemy || enemy.removed) {
        continue;
      }
      decayEnemyResistances(enemy, dt);
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer <= 0) {
          clearEnemyStatus(enemy, "slow");
        }
      } else if (enemy.slowAmount > 0) {
        enemy.slowAmount = 0;
      }
      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.statusIframes = Math.max(0, (enemy.statusIframes || 0) - dt);
      enemy.lockTimer = Math.max(0, (enemy.lockTimer || 0) - dt);
      enemy.stunTimer = Math.max(0, (enemy.stunTimer || 0) - dt);
      if (enemy.stunTimer > 0) {
        setEntityPosition(enemy.element, enemy.x, enemy.y);
        continue;
      }
      if (enemy.element && enemy.element.classList.contains("shocked")) {
        clearEnemyStatus(enemy, "shock");
      }
      if (enemy.type === 'shaman' && mendPack(enemy, dt)) continue;
      if (enemy.lockTimer > 0 && !isBoss(enemy.type)) {
        setEntityPosition(enemy.element, enemy.x, enemy.y);
        continue;
      }
      let acted = false;

      const soldierTarget = findClosestSoldier(enemy);
      if (enemy.type === 'frostmaw' && frostQuake(enemy, soldierTarget, dt)) continue;
      if (soldierTarget && !soldierTarget.removed) {
        const dist = distancePoints(enemy.x, enemy.y, soldierTarget.x, soldierTarget.y);
        if (isBoss(enemy.type) && enemy.stats.projectile) {
          // Boss custom behaviors
          if (enemy.bossPower === "whirlwind") {
            const radius = 80;
            if (dist <= radius && enemy.attackCooldown <= 0) {
              view?.attack?.(enemy, soldierTarget, "whirlwind");
              // A lethal hit removes its victim from the live array.
              for (const s of [...soldiers]) {
                if (s && !s.removed) {
                  const d = distancePoints(enemy.x, enemy.y, s.x, s.y);
                  if (d <= radius) {
                    spawnEffect(s.x, s.y, "🌀");
                    damageSoldier(s, Math.round(enemy.stats.damage * .8), enemy);
                  }
                }
              }
              enemy.attackCooldown = Math.max(enemy.stats.attackRate, 2.2);
              enemy.lockTimer = Math.max(enemy.lockTimer || 0, 0.4);
              acted = true;
            }
          }
          if (!acted) {
          if (dist <= enemy.stats.attackRange * 0.95) {
            acted = true;
            if (enemy.attackCooldown <= 0) {
              fireEnemyProjectile(enemy, soldierTarget);
              if (enemy.type === 'ashwing' && enemy.health <= enemy.maxHealth * .5) {
                // Extra fireballs must have distinct victims in range.
                let extra = 0;
                for (const other of soldiers) {
                  if (other === soldierTarget || other.removed ||
                      distancePoints(enemy.x,enemy.y,other.x,other.y)>enemy.stats.attackRange) continue;
                  fireEnemyProjectile(enemy, other, false, true);
                  if (++extra === 2) break;
                }
              }
              enemy.attackCooldown = enemy.stats.attackRate;
            }
            // Boss (and wraith) keeps pushing forward while attacking (wraith at ~30% speed)
            enemy.y += getEnemySpeed(enemy, 0.3) * dt;
          } else {
            stepTowards(enemy, soldierTarget.x, soldierTarget.y, getEnemySpeed(enemy, 0.9), dt);
            acted = true;
          }
          }
        } else if (enemy.type === "ranged") {
          if (dist <= enemy.stats.attackRange * 0.95) {
            acted = true;
            if (enemy.attackCooldown <= 0) {
              // If only Slingers remain and the same defender repeatedly
              // recovers all damage between shots, prevent an endless wave.
              const stalled = !spawnQueue.length && enemiesRemainingThisWave === enemies.length &&
                enemies.every(e => e.type === "ranged") && !canReturnFire(enemy) &&
                soldierTarget.id === enemy.lastVictim && soldierTarget.health >= enemy.lastVictimHP;
              enemy.stalledShots = stalled ? (enemy.stalledShots || 0) + 1 : 0;
              enemy.lastVictim = soldierTarget.id;
              enemy.lastVictimHP = soldierTarget.health;
              fireEnemyProjectile(enemy, soldierTarget);
              enemy.attackCooldown = enemy.stats.attackRate;
            }
            if (enemy.stalledShots >= 2 && !canReturnFire(enemy)) {
              stepTowards(enemy, soldierTarget.x, soldierTarget.y, getEnemySpeed(enemy, 0.9), dt);
            }
          } else {
            stepTowards(enemy, soldierTarget.x, soldierTarget.y, getEnemySpeed(enemy, 0.9), dt);
            acted = true;
          }
        } else {
          if (dist > enemy.stats.attackRange * 0.85) {
            stepTowards(enemy, soldierTarget.x, soldierTarget.y, getEnemySpeed(enemy), dt);
            acted = true;
          } else {
            acted = true;
            if (enemy.attackCooldown <= 0) {
              view?.attack?.(enemy, soldierTarget, "strike");
              spawnEffect(soldierTarget.x, soldierTarget.y, enemy.stats.effect);
              damageSoldier(soldierTarget, enemy.stats.damage, enemy);
              enemy.attackCooldown = enemy.stats.attackRate;
              enemy.lockTimer = Math.max(enemy.lockTimer || 0, enemy.stats.attackHold || 0.34);
            }
          }
        }
      }

      if (!acted) {
        if (enemy.type === "ranged" || enemy.type === "boss" || enemy.type === "ashwing") {
          const distBase = BASE_Y - enemy.y;
          if (distBase <= enemy.stats.attackRange) {
            acted = true;
            if (enemy.attackCooldown <= 0) {
              fireEnemyProjectile(enemy, null, true);
              enemy.attackCooldown = enemy.stats.attackRate;
              enemy.lockTimer = Math.max(enemy.lockTimer || 0, enemy.stats.attackHold || 0.32);
            }
            if (isBoss(enemy.type)) {
              // Bosses inch forward while attacking the base too
              enemy.y += getEnemySpeed(enemy, 0.3) * dt;
            }
          }
        } else if (enemy.y >= BASE_Y - 38) {
          acted = true;
          if (enemy.attackCooldown <= 0) {
            spawnEffect(PATH_CENTER, BASE_Y - 20, enemy.stats.effect);
            view?.attack?.(enemy, null, "strike");
            damageBase(enemy.stats.damage, "melee");
            enemy.attackCooldown = enemy.stats.attackRate;
            enemy.lockTimer = Math.max(enemy.lockTimer || 0, enemy.stats.attackHold || 0.34);
          }
        }
      }

      if (!acted) {
        if (!enemy.joined && enemy.y >= CONVERGE_Y) {
          enemy.joined = true;
        }
        const desiredX = enemy.joined ? enemy.convergeTarget : enemy.spawnLaneX;
        const dx = desiredX - enemy.x;
        if (Math.abs(dx) > 3) {
          enemy.x += Math.sign(dx) * getEnemySpeed(enemy, 0.55) * dt;
        }
        enemy.y += getEnemySpeed(enemy) * dt;
        enemy.x = clamp(enemy.x, PATH_LEFT - 26, PATH_RIGHT + 26);
      }

      setEntityPosition(enemy.element, enemy.x, enemy.y);

      if (enemy.y > FIELD_HEIGHT + 30) {
        enemy.removed = true;
        clearEnemyStatus(enemy, "shock");
        if (enemy.element && enemy.element.parentNode) {
          enemy.element.parentNode.removeChild(enemy.element);
        }
        enemies.splice(i, 1);
        enemiesRemainingThisWave = Math.max(0, enemiesRemainingThisWave - 1);
        damageBase(enemy.stats.damage * 2, "melee");
        tryCompleteWave();
      }
    }
    resolveCrowding(enemies, CROWD_MIN_DISTANCE, CROWD_SEPARATION_FORCE * 0.65);
    for (const foe of enemies) {
      if (!foe || foe.removed) {
        continue;
      }
      setEntityPosition(foe.element, foe.x, foe.y);
    }
  }

  function fireEnemyProjectile(enemy, soldierTarget, isBase = false, extra = false) {
    const projectileStats = enemy.stats.projectile;
    if (!extra) view?.attack?.(enemy, soldierTarget, projectileStats ? "cast" : "strike");
    const lockDuration = enemy.stats.attackHold || 0.32;
    if (!projectileStats) {
      // fallback melee poke when ranged stats missing
      if (soldierTarget) {
        spawnEffect(soldierTarget.x, soldierTarget.y, enemy.stats.effect);
        damageSoldier(soldierTarget, enemy.stats.damage, enemy);
      } else {
        damageBase(enemy.stats.damage, "ranged");
      }
      enemy.lockTimer = Math.max(enemy.lockTimer || 0, lockDuration);
      return;
    }
    const count = enemy.type === "boss" && enemy.bossPower === "triple" ? 3 : 1;
    for (let k = 0; k < count; k += 1) {
      const projectile = {
        originType: "enemy",
        ownerId: enemy.id,
        x: enemy.x + (k === 0 ? -4 : k === 2 ? 4 : 0),
        y: enemy.y - 10,
        targetType: isBase ? "base" : "soldier",
        targetId: isBase ? "base" : soldierTarget.id,
        speed: projectileStats.speed,
        damage: enemy.stats.damage,
        emoji: projectileStats.emoji,
        hitEffect: projectileStats.hit || enemy.stats.effect,
        tag: enemy.type === 'ashwing' ? 'fireball' :
          (enemy.type === 'wraith' && enemy.bossPower === 'boomerang') ? 'boomerang' : undefined,
      };
      launchProjectile(projectile);
    }
    enemy.lockTimer = Math.max(enemy.lockTimer || 0, lockDuration);
  }
  function findEnemyForTower(tower) {
    let chosen = null;
    let furthest = -Infinity;
    for (const enemy of enemies) {
      if (!enemy || enemy.removed) {
        continue;
      }
      const dist = distancePoints(tower.x, tower.y, enemy.x, enemy.y);
      if (dist <= tower.range && enemy.y > furthest) {
        chosen = enemy;
        furthest = enemy.y;
      }
    }
    return chosen;
  }

  function findClosestEnemy(origin, maxDistance = Infinity) {
    let chosen = null;
    let bestDist = Infinity;
    for (const enemy of enemies) {
      if (!enemy || enemy.removed) {
        continue;
      }
      const dist = distancePoints(origin.x, origin.y, enemy.x, enemy.y);
      if (dist <= maxDistance && dist < bestDist) {
        bestDist = dist;
        chosen = enemy;
      }
    }
    return chosen;
  }

  function findClosestSoldier(enemy) {
    let chosen = null;
    let bestDist = Infinity;
    for (const soldier of soldiers) {
      if (!soldier || soldier.removed) {
        continue;
      }
      const dist = distancePoints(enemy.x, enemy.y, soldier.x, soldier.y);
      if (dist < bestDist) {
        bestDist = dist;
        chosen = soldier;
      }
    }
    return chosen;
  }

  function findGuardianAnchor(soldier) {
    // Prefer a healthy, non-retreating frontline guardian as the anchor.
    const healthyFront = [];
    const others = [];
    for (const ally of soldiers) {
      if (!ally || ally.removed || ally.id === soldier.id) continue;
      if (!ally.stats?.isMelee) continue;
      const hpRatio = ally.health / ally.maxHealth;
      const healthy = hpRatio >= 0.65; // treat 65%+ as healthy
      const frontline = ally.y <= CONVERGE_Y + 10; // near or above the line
      const retreating = ally.retreating;
      if (healthy && frontline && !retreating) {
        healthyFront.push(ally);
      } else {
        others.push(ally);
      }
    }
    const pickFrontMost = (arr) => {
      if (!arr.length) return null;
      // front-most = smallest y; break ties by highest health
      arr.sort((a, b) => (a.y - b.y) || (b.health / b.maxHealth - a.health / a.maxHealth));
      return arr[0] || null;
    };
    return pickFrontMost(healthyFront) || pickFrontMost(others);
  }

  function getGuardianBacklinePosition(soldier, guardian) {
    if (!guardian) {
      return {
        x: PATH_CENTER + (soldier.stats?.role === "healer" ? 24 : 60),
        // Healers slightly ahead of arcanists when no guardian context
        y: BASE_Y - (soldier.stats?.role === "healer" ? 110 : 72),
      };
    }
    const serial = soldier.serial || 0;
    const stagger = ((serial % 3) - 1) * 18;
    const lateral = soldier.stats?.role === "healer" ? stagger * 0.8 : stagger;
    const anchorX = clamp(guardian.x + lateral, PATH_LEFT - 80, PATH_RIGHT + 80);
    // Healers should be closer to guardians than arcanists
    const gap = soldier.stats?.role === "healer" ? 36 : 48; // increased a bit
    let anchorY = guardian.y + gap;
    // Enforce minimum distance below the bottom-most guardian
    const bottomGY = getBottommostGuardianY();
    if (Number.isFinite(bottomGY)) {
      anchorY = Math.max(anchorY, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN);
    }
    return { x: anchorX, y: anchorY };
  }

  function isBaseUnderThreat() {
    for (const enemy of enemies) {
      if (!enemy || enemy.removed) {
        continue;
      }
      if (enemy.y >= BASE_Y - 120) {
        return true;
      }
    }
    return false;
  }

  function findRetreatAnchor() {
    // Pick the healthiest non-retreating ally as an anchor.
    let anchor = null;
    let bestScore = -Infinity;
    for (const ally of soldiers) {
      if (!ally || ally.removed) continue;
      if (ally.retreating) continue;
      const hpRatio = ally.health / ally.maxHealth;
      // Favor healthier and more frontward units (smaller y)
      const score = hpRatio * 1000 - ally.y; // larger is better
      if (score > bestScore) {
        bestScore = score;
        anchor = ally;
      }
    }
    return anchor;
  }

  function getRetreatPoint(soldier) {
    if (movementOrder() === 'retreat') {
      // Fill the front and rear ranks symmetrically. New recruits also
      // report to the gate and stay there until the player changes orders.
      const melee = soldier.stats.isMelee;
      let index = 0;
      for (const ally of soldiers) {
        if (ally === soldier) break;
        if (!ally.removed && ally.stats.isMelee === melee) index++;
      }
      const column = index % 9;
      const offset = Math.ceil(column / 2) * (column % 2 ? 24 : -24);
      return {
        x: PATH_CENTER + offset,
        y: GATE_LINE - (melee ? 44 : 0) - Math.min(2, Math.floor(index / 9)) * 16,
      };
    }
    const anchor = findRetreatAnchor();
    if (anchor) {
      // Stay behind the anchor so healers can reach easily
      const gap = soldier.stats.isMelee ? 28 : 52;
      const lateral = soldier.stats?.role === "healer" ? 18 : (soldier.stats.isMelee ? -24 : 36);
      const x = clamp(anchor.x + lateral, PATH_LEFT - 80, PATH_RIGHT + 80);
      const y = anchor.y + gap;
      return { x, y };
    }
    // Fallback near base if no suitable anchor found
    return {
      x: PATH_CENTER + (soldier.stats.isMelee ? -70 : 70),
      y: soldier.stats.isMelee ? BASE_Y - 32 : BASE_Y - 120,
    };
  }

  function getEnemyReward(enemy) {
    if (enemy && typeof enemy.dynamicReward === "number") {
      return enemy.dynamicReward;
    }
    return enemy?.stats?.reward || 0;
  }

  function applyKnockback(enemy, amount) {
    if (!enemy || enemy.removed) {
      return;
    }
    // A newly spawned target may already be north of the knockback limit.
    const before = enemy.y;
    amount *= enemy.stats.knockbackFactor ?? 1;
    enemy.y = Math.min(enemy.y, Math.max(enemy.y - amount, PATH_TOP_OFFSET - 60));
    if (before > enemy.y) view?.knockback?.(enemy, before - enemy.y);
    setEntityPosition(enemy.element, enemy.x, enemy.y);
  }

  function ensureStatusBadge(enemy, emoji, kind = "generic") {
    if (!enemy || enemy.removed) {
      return null;
    }
    if (!enemy.statusBadge) {
      const badge = document.createElement("div");
      badge.className = "status-badge";
      enemy.element.appendChild(badge);
      enemy.statusBadge = badge;
    }
    enemy.statusBadge.dataset.kind = kind;
    enemy.statusBadge.textContent = emoji;
    return enemy.statusBadge;
  }

  function clearEnemyStatus(enemy, type) {
    if (!enemy) {
      return;
    }
    if (type === "shock") {
      enemy.stunTimer = 0;
      if (enemy.element) {
        enemy.element.classList.remove("shocked");
      }
      if (enemy.statusBadge) {
        if (enemy.statusBadge.dataset.kind === "shock") {
          if (enemy.slowTimer > 0 && enemy.slowAmount > 0) {
            enemy.statusBadge.dataset.kind = "slow";
            enemy.statusBadge.textContent = "🌀";
          } else {
            if (enemy.statusBadge.parentNode) {
              enemy.statusBadge.parentNode.removeChild(enemy.statusBadge);
            }
            enemy.statusBadge = null;
          }
        }
      }
      return;
    }
    if (type === "slow") {
      enemy.slowTimer = 0;
      enemy.slowAmount = 0;
      if (enemy.statusBadge) {
        if (enemy.statusBadge.dataset.kind === "slow") {
          if (enemy.stunTimer > 0) {
            enemy.statusBadge.dataset.kind = "shock";
            enemy.statusBadge.textContent = "⚡";
            if (enemy.element) {
              enemy.element.classList.add("shocked");
            }
          } else {
            if (enemy.statusBadge.parentNode) {
              enemy.statusBadge.parentNode.removeChild(enemy.statusBadge);
            }
            enemy.statusBadge = null;
          }
        }
      }
      return;
    }
    if (enemy.statusBadge && enemy.statusBadge.parentNode) {
      enemy.statusBadge.parentNode.removeChild(enemy.statusBadge);
      enemy.statusBadge = null;
    }
  }

  function consumeStatusResistance(enemy, key) {
    if (!enemy) {
      return 1;
    }
    if (!enemy.resistances) {
      enemy.resistances = {};
    }
    if (!enemy.resistanceTimers) {
      enemy.resistanceTimers = {};
    }
    const cap = isBoss(enemy.type) ? STATUS_RESIST_CAP.boss : STATUS_RESIST_CAP.default;
    const current = typeof enemy.resistances[key] === "number" ? enemy.resistances[key] : 1;
    let effectiveness = Math.max(cap, Math.min(1, current));
    if (isBoss(enemy.type)) {
      // Bosses are 90% resistant this wave
      effectiveness = Math.max(cap, effectiveness * 0.1);
    }
    const next = Math.max(cap, effectiveness * STATUS_RESIST_STEP);
    enemy.resistances[key] = next;
    enemy.resistanceTimers[key] = STATUS_RESIST_DECAY_TIME;
    if (isBoss(enemy.type)) {
      enemy.statusIframes = Math.max(enemy.statusIframes || 0, 0.25);
    }
    return effectiveness;
  }

  function decayEnemyResistances(enemy, dt) {
    if (!enemy || !enemy.resistanceTimers) {
      return;
    }
    for (const key of Object.keys(enemy.resistanceTimers)) {
      const remaining = (enemy.resistanceTimers[key] || 0) - dt;
      if (remaining <= 0) {
        enemy.resistanceTimers[key] = 0;
        if (enemy.resistances) {
          enemy.resistances[key] = 1;
        }
      } else {
        enemy.resistanceTimers[key] = remaining;
      }
    }
  }

  function applyShock(enemy, duration) {
    if (!enemy || enemy.removed) {
      return;
    }
    if ((enemy.statusIframes || 0) > 0) {
      return;
    }
    const effectiveness = consumeStatusResistance(enemy, "shock");
    const actualDuration = duration * effectiveness;
    if (actualDuration <= 0.05) {
      return;
    }
    enemy.stunTimer = Math.max(enemy.stunTimer || 0, actualDuration);
    ensureStatusBadge(enemy, "⚡", "shock");
    if (enemy.element) {
      enemy.element.classList.add("shocked");
    }
    enemy.statusIframes = 0.25;
  }

  function applySlow(enemy, amount, duration) {
    if (!enemy || enemy.removed) {
      return;
    }
    if ((enemy.statusIframes || 0) > 0) {
      return;
    }

    const effectiveness = consumeStatusResistance(enemy, "slow");
    const actualAmount = Math.min(0.9, Math.max(0, amount * effectiveness));
    const cap = enemy.type === "boss" ? 0.6 : 0.75;
    const adjustedAmount = Math.min(cap, actualAmount);
    const actualDuration = duration * effectiveness;
    if (adjustedAmount <= 0.02 || actualDuration <= 0.1) {
      return;
    }
    enemy.slowAmount = Math.max(enemy.slowAmount || 0, adjustedAmount);
    enemy.slowTimer = Math.max(enemy.slowTimer || 0, actualDuration);
  }

  function applySplashDamage(x, y, projectile, primaryId) {
    const radius = projectile.splash;
    if (!radius) {
      return;
    }
    const source = projectile.originType === "soldier"
      ? { kind: "soldier", soldier: soldiers.find((s) => s.id === projectile.ownerId && !s.removed) }
      : null;
    for (const foe of [...enemies]) {
      if (!foe || foe.removed || foe.id === primaryId) {
        continue;
      }
      const dist = distancePoints(x, y, foe.x, foe.y);
      if (dist <= radius) {
        const falloff = dist <= radius * 0.5 ? 1 : 0.6;
        const damage = Math.max(1, Math.round(projectile.damage * falloff));
        spawnEffect(foe.x, foe.y, projectile.hitEffect || "💥");
        applyDamageToEnemy(foe, damage, source, { x, y });
      }
    }
  }
  function infantryKind(wave, index, count) {
    // One mixed patrol per full group of eight, plus the introductory
    // patrol on early waves. Keep the first Crawler at the front.
    const slot = index % 8;
    if (index - slot + 5 >= count) return 'melee';
    if (wave >= 2 && slot === 2) return 'fox';
    if (wave >= 3 && slot === 3) return 'ironback';
    if (wave >= 4 && slot === 5) return 'shaman';
    return 'melee';
  }

  function startWave() {
    if (waveActive || gameOver) {
      return;
    }
    if (!state.difficulty) {
      // Require selecting difficulty before starting
      if (difficultyOverlay) difficultyOverlay.classList.remove('hidden');
      addLog('Pick a difficulty to begin.');
      return;
    }
    clearTimeout(autoWaveTimer);
    checkpoint();
    state.wave += 1;
    window.sfx?.("wave");
    const planned = [];
    const waveIntensity = 1 + Math.max(0, state.wave - 1) * 0.08;
    const meleeCount = Math.round((4 + state.wave * 2) * waveIntensity * 0.75);
    const rangedCount = Math.round(Math.max(1, (state.wave + 1) / 2) * 0.8);
    const spacing = Math.max(0.68 - state.wave * 0.04, 0.28);
    let timer = 0;
    for (let i = 0; i < meleeCount; i += 1) {
      planned.push({ time: timer, kind: infantryKind(state.wave, i, meleeCount) });
      timer += spacing;
    }
    let rangedTimer = spacing * 1.1;
    for (let j = 0; j < rangedCount; j += 1) {
      planned.push({ time: rangedTimer, kind: "ranged" });
      rangedTimer += Math.max(spacing * 0.85, 0.33);
    }
    if (state.wave % 5 === 0) {
      const bossDelay = Math.max(timer, rangedTimer) + 1.5;
      const bossCount = Math.max(1, Math.floor(state.wave / 5));
      for (let b = 0; b < bossCount; b += 1) {
        const kind = ['frostmaw','ashwing','boss'][(bossCount - 1 + b) % 3];
        planned.push({ time: bossDelay + b * 2.0, kind });
      }
      // Special wraith boss every 10th wave
      if (state.wave % 10 === 0) {
        planned.push({ time: bossDelay + bossCount * 2.2, kind: "wraith" });
      }
    }
    planned.sort((a, b) => a.time - b.time);
    assignRanks(planned, state.wave);
    if (!planned.length) {
      addLog("No enemies planned for this wave. Taking a breather.");
      return;
    }
    spawnQueue = planned;
    enemiesRemainingThisWave = planned.length;
    waveClock = 0;
    waveActive = true;
    nextWaveButton.disabled = true;
    nextWaveButton.textContent = waveActive ? "Wave in progress" : "Start wave";
    const debut = {2:'Ember Fox',3:'Ironback',4:'Briar Shaman'}[state.wave];
    const bosses = [...new Set(planned.filter(s=>isBoss(s.kind)).map(s=>enemyCatalog[s.kind].name))];
    const newRank = enemyRanks.find(tier => tier.wave === state.wave && tier.wave > 1);
    const warning = debut || (newRank ? newRank.name + ' enemies arrive' : bosses.join(' · '));
    addLog(`Wave ${state.wave} incoming!${warning ? '  ' + warning : ''}`);
    revealConsoleTip();
    updateHud();
  }

  function completeWave() {
    if (!waveActive || gameOver) {
      return;
    }
    waveActive = false;
    fires.length = 0;
    tactics.response = null;
    const reward = 50 + state.wave * 18;
    state.coins += reward;
    addLog(`Wave ${state.wave} cleared! Bonus +${reward} coins.`);
    window.sfx?.("clear");
    nextWaveButton.disabled = false;
    nextWaveButton.textContent = waveActive ? "Wave in progress" : "Start wave";
    if (state.autoNextWave && !gameOver) {
      nextWaveButton.textContent = waveActive ? "Wave in progress" : "Start wave";
      autoWaveTimer = setTimeout(() => {
        if (!waveActive && !gameOver && state.autoNextWave) {
          startWave();
        }
      }, 2000);
    }
    let recovered = false;
    let manaRestored = false;
    // Keep current tactics mode persistent across waves
    updateTacticButtons();
    for (const soldier of soldiers) {
      if (!soldier || soldier.removed) {
        continue;
      }
      const heal = Math.round(soldier.maxHealth * 0.18);
      if (heal > 0) {
        soldier.health = Math.min(soldier.maxHealth, soldier.health + heal);
        updateSoldierHealthBar(soldier);
      }
      const maxMana = soldier.manaMax || soldier.stats?.manaMax || 0;
      if (maxMana) {
        const before = soldier.mana ?? maxMana;
        soldier.mana = maxMana;
        if (soldier.manaBar && soldier.mana !== before) {
          updateSoldierManaBar(soldier);
          manaRestored = true;
        }
      }
      soldier.retreating = false;
      recovered = true;
    }
    if (recovered) {
      addLog("Medics patch up the surviving troops.");
    }
    if (manaRestored) {
      addLog("Arcane reserves replenished. Mana restored.");
    }
    updateHud();
  }

  function tryCompleteWave() {
    if (!waveActive) {
      return;
    }
    if (!spawnQueue.length && enemiesRemainingThisWave <= 0 && enemies.length === 0) {
      completeWave();
    }
  }

  function applyDamageToEnemy(enemy, amount, source = null, impactOrigin = null) {
    if (!enemy || enemy.removed) {
      return false;
    }
    // Apply player damage multiplier (difficulty) to all player-sourced damage
    let dmg = Math.max(0, Math.round((amount || 0) * (state.playerDamageMultiplier || 1)));
    if (enemy.stats.armor && dmg > 0) dmg = Math.max(1, dmg - enemy.stats.armor);
    if (enemy.bossPower === "sturdy") {
      dmg = Math.round(dmg * (1 - (enemy.damageReduction || 0.35)));
    }
    enemy.health -= dmg;
    if (dmg > 0) view?.hit?.(enemy, impactOrigin || source?.soldier);
    if (enemy.health <= 0) {
      eliminateEnemy(enemy, source);
      return true;
    }
    updateEnemyHealth(enemy);
    return false;
  }

  function eliminateEnemy(enemy, source = null) {
    if (!enemy || enemy.removed) {
      return;
    }
    enemy.removed = true;
    clearEnemyStatus(enemy, "shock");
    clearEnemyStatus(enemy, "slow");
    if (enemy.element && enemy.element.parentNode) {
      enemy.element.parentNode.removeChild(enemy.element);
    }
    // Boss coin drop
    if (isBoss(enemy.type)) {
      const drops = 6 + Math.floor(Math.random() * 5);
      for (let i = 0; i < drops; i += 1) {
        const coin = document.createElement('div');
        coin.className = 'coin entity';
        coin.textContent = '💰';
        const offx = (Math.random() * 24 - 12);
        const offy = (Math.random() * 8 - 4);
        setEntityPosition(coin, enemy.x + offx, enemy.y + offy);
        view?.burst(enemy.x+offx,enemy.y+offy,"gold");
        setTimeout(() => { if (coin && coin.parentNode) coin.parentNode.removeChild(coin); }, 900 + Math.random() * 400);
      }
    }
    view?.burst(enemy.x,enemy.y,enemy.stats.effect,"knockout");
    const index = enemies.indexOf(enemy);
    if (index !== -1) {
      enemies.splice(index, 1);
    }
    enemiesRemainingThisWave = Math.max(0, enemiesRemainingThisWave - 1);
    const reward = getEnemyReward(enemy);
    if (reward > 0) {
      state.coins += reward;
    }
    // Wraith split logic: split into two smaller wraiths up to 3 times (1->2->4->8)
    if (enemy.type === 'wraith') {
      const stage = enemy.splitStage || 0;
      if (stage < 3) {
        const childHealth = Math.max(40, Math.round((enemy.maxHealth || 200) * 0.45));
        enemiesRemainingThisWave += 2;
        for (let k = 0; k < 2; k += 1) {
          setTimeout(() => {
            if (gameOver) return;
            createEnemy('wraith');
            const spawned = enemies[enemies.length - 1];
            if (spawned) {
              spawned.x = enemy.x + (k === 0 ? -12 : 12);
              spawned.y = enemy.y - 8;
              spawned.health = childHealth;
              spawned.maxHealth = childHealth;
              spawned.splitStage = stage + 1;
              const scale = stage === 0 ? 0.85 : stage === 1 ? 0.7 : 0.55;
              if (spawned.element) spawned.element.style.transform = `translate(-50%, -50%) scale(${scale})`;
              if (spawned.element) setEntityPosition(spawned.element, spawned.x, spawned.y);
            }
          }, 180 + k * 140);
        }
      }
    }
    if (source && source.kind === "soldier" && source.soldier) {
      registerSoldierKill(source.soldier, enemy);
    }
    addLog(`${enemy.stats.name} defeated${reward ? ` (+${reward} coins)` : ''}.`);
    state.totalKills = (state.totalKills || 0) + 1;
    updateHud();
    tryCompleteWave();
  }

  function removeSoldier(soldier) {
    if (!soldier || soldier.removed) {
      return;
    }
    // RIP effect where the unit fell
    if (typeof soldier.x === 'number' && typeof soldier.y === 'number') {
      const rip = document.createElement('div');
      rip.className = 'rip-effect entity';
      rip.textContent = '🪦';
      setEntityPosition(rip, soldier.x, soldier.y - 8);
      view?.burst(soldier.x,soldier.y,"fallen");
      setTimeout(() => { if (rip && rip.parentNode) rip.parentNode.removeChild(rip); }, 1700);
    }
    soldier.removed = true;
    if (soldier.element && soldier.element.parentNode) {
      soldier.element.parentNode.removeChild(soldier.element);
    }
    const index = soldiers.indexOf(soldier);
    if (index !== -1) {
      soldiers.splice(index, 1);
    }
    const title = careers[soldier.type][soldier.level-1][0];
    addLog(`${title} has fallen.`);
    if (careerGuide.dataset.unit === soldier.id) {
      showCareer(soldier.type);
      document.getElementById('careerProgress').textContent = title + ' has fallen.';
    }
    if (pendingDismissId === soldier.id) pendingDismissId = null;
    updateHud();
    renderTroopPanel();
  }

  function dismissSoldier(soldier) {
    if (!soldier || soldier.removed) {
      return;
    }
    soldier.removed = true;
    if (soldier.element && soldier.element.parentNode) {
      soldier.element.parentNode.removeChild(soldier.element);
    }
    const index = soldiers.indexOf(soldier);
    if (index !== -1) {
      soldiers.splice(index, 1);
    }
    pendingDismissId = null;
    addLog(`${careers[soldier.type][soldier.level-1][0]} dismissed.`);
    updateHud();
    renderTroopPanel();
  }

  function updateEnemyHealth(enemy) {
    if (!enemy || enemy.removed || !enemy.healthBar) {
      return;
    }
    const ratio = clamp(enemy.health / enemy.maxHealth, 0, 1);
    enemy.healthBar.style.width = `${ratio * 100}%`;
    enemy.healthBar.style.backgroundColor = healthColor(ratio);
  }

  function updateSoldierHealthBar(soldier) {
    if (!soldier || soldier.removed || !soldier.healthBar) {
      return;
    }
    const ratio = clamp(soldier.health / soldier.maxHealth, 0, 1);
    soldier.healthBar.style.width = `${ratio * 100}%`;
    soldier.healthBar.style.backgroundColor = healthColor(ratio);
    // Update compact dot and low-health styling
    if (soldier.hpDot) {
      soldier.hpDot.style.opacity = (0.15 + 0.85 * ratio).toFixed(2);
    }
    const thr = soldier.stats?.lowHealthThreshold ?? 0.35;
    const low = ratio <= Math.max(0.25, thr);
    if (soldier.element) {
      soldier.element.classList.toggle('low-health', low);
    }
    // Update dashboard tile bar without re-render
    if (soldier.dashboardHp) {
      soldier.dashboardHp.style.width = `${Math.round(ratio * 100)}%`;
      soldier.dashboardHp.style.backgroundColor = healthColor(ratio);
    }
  }

  function updateSoldierManaBar(soldier) {
    if (!soldier || soldier.removed || !soldier.manaBar) {
      return;
    }
    const manaMax = soldier.manaMax || soldier.stats.manaMax || 0;
    const mana = Math.max(0, Math.min(manaMax, soldier.mana || 0));
    const ratio = manaMax ? mana / manaMax : 0;
    soldier.manaBar.style.width = `${ratio * 100}%`;
    if (soldier.mpDot) {
      soldier.mpDot.style.opacity = (0.15 + 0.85 * ratio).toFixed(2);
    }
    if (soldier.dashboardMp) {
      soldier.dashboardMp.style.width = `${Math.round(ratio * 100)}%`;
    }
  }

  function damageBase(amount, source) {
    if (gameOver) {
      return;
    }
    state.baseHealth -= amount;
    spawnEffect(PATH_CENTER, BASE_Y - 32, source === "ranged" ? "🔥" : "💥");
    if (state.baseHealth <= 0) {
      state.baseHealth = 0;
      updateHud();
      endGame();
    } else {
      updateHud();
    }
  }

  function renderTroopPanel() {
    if (!troopPanel) return;
    const existing = new Map(Array.from(troopPanel.querySelectorAll('.troop-tile')).map(el => [el.getAttribute('data-id'), el]));
    const present = new Set();
    for (const s of soldiers) {
      if (!s || s.removed) continue;
      present.add(s.id);
      let tile = existing.get(s.id);
      if (!tile) {
        tile = document.createElement('div');
        tile.className = 'troop-tile';
        tile.setAttribute('data-id', s.id);
        const hasMana = !!(s.manaMax || s.stats.manaMax);
        tile.innerHTML = `
        <div class="tile-actions">
          <button class="tiny-btn" data-action="confirm" data-id="${s.id}" title="Confirm">OK</button>
          <button class="tiny-btn" data-action="cancel" data-id="${s.id}" title="Cancel">X</button>
        </div>
        <div class="troop-level">Lv<span class="lv"></span> <button class="tiny-btn dismiss-btn" data-action="select" data-id="${s.id}" title="Dismiss">X</button></div>
        <button class="troopPortrait" type="button"></button>
        <div class="bar health"><span class="hp" style="width:100%"></span></div>
        ${hasMana ? '<div class="bar mana"><span class="mp" style="width:100%"></span></div>' : ''}
      `;
        troopPanel.appendChild(tile);
      }
      const lv = tile.querySelector('.lv');
      s.dashboardPortrait = tile.querySelector('.troopPortrait');
      const hp = tile.querySelector('.hp') || tile.querySelector('.health span');
      const mp = tile.querySelector('.mp') || tile.querySelector('.mana span');
      s.dashboardHp = hp;
      s.dashboardMp = mp;
      s.dashboardLevel = lv;
      if (lv) lv.textContent = String(s.level);
      updateCareer(s);
      if (hp) {
        const hpRatio = clamp(s.health / s.maxHealth, 0, 1);
        hp.style.width = `${Math.round(hpRatio * 100)}%`;
        hp.style.backgroundColor = healthColor(hpRatio);
      }
      if (mp) {
        const manaMax = s.manaMax || s.stats.manaMax || 0;
        const mana = Math.max(0, Math.min(manaMax, s.mana || 0));
        const mpRatio = manaMax ? mana / manaMax : 0;
        mp.style.width = `${Math.round(mpRatio * 100)}%`;
      }
      tile.classList.toggle('pending', pendingDismissId === s.id);
    }
    for (const [id, el] of existing.entries()) {
      if (!present.has(id)) el.remove();
    }
  }

  function updateTroopTitleIcons() {
    if (!troopTitleIcons) return;
    const counts = {};
    for (const s of soldiers) {
      if (!s || s.removed) continue;
      counts[s.type] = (counts[s.type] || 0) + 1;
    }
    const order = ['melee', 'ranged', 'healer'];
    let html = '';
    for (const key of order) {
      const count = counts[key] || 0;
      if (count <= 0) continue;
      const emoji = (soldierCatalog[key] && soldierCatalog[key].emoji) ? soldierCatalog[key].emoji : '?';
      html += `<span class="type"><i class="art a${6+order.indexOf(key)}"></i><span class="count">${count}</span></span>`;
    }
    troopTitleIcons.innerHTML = html;
  }

  if (troopPanel) {
    troopPanel.addEventListener('click', (e) => {
      const portrait = e.target.closest('.troopPortrait');
      if (portrait) {
        const troop = soldiers.find(s => s.id === portrait.parentElement.dataset.id);
        if (!troop) return;
        showCareer(troop.type,troop);
        careerGuide.open = true;
        guideDialog.classList.add('rosterView');
        guideDialog.showModal();
        guideDialog.scrollTop = 0;
        return;
      }
      const btn = (e.target && e.target.closest) ? e.target.closest('button.tiny-btn') : null;
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (!action || !id) return;
      if (action === 'select') {
        const s = soldiers.find(x => x.id === id && !x.removed);
        if (s) dismissSoldier(s);
      } else if (action === 'cancel') {
        pendingDismissId = null;
        renderTroopPanel();
      } else if (action === 'confirm') {
        const s = soldiers.find(x => x.id === id && !x.removed);
        if (s) dismissSoldier(s);
      }
    });
    let currentHoverTile = null;
    troopPanel.addEventListener('mousemove', (e) => {
      const tile = (e.target && e.target.closest) ? e.target.closest('.troop-tile') : null;
      if (tile !== currentHoverTile) {
        if (currentHoverTile) currentHoverTile.classList.remove('hover');
        if (tile) tile.classList.add('hover');
        currentHoverTile = tile;
      }
    });
    troopPanel.addEventListener('mouseleave', () => {
      if (currentHoverTile) currentHoverTile.classList.remove('hover');
      currentHoverTile = null;
    });
  }

  function endGame() {
    if (gameOver) {
      return;
    }
    gameOver = true;
    window.sfx?.("defeat");
    closePadShop();
    selectTower(null);
    fires.length = 0;
    clearTimeout(autoWaveTimer);
    overlay.classList.remove("hidden");
    finalStats.textContent = `Waves survived: ${state.wave}`;
    nextWaveButton.disabled = true;
    addLog("The base has fallen. Restart to try again.");
  }

  function selectTower(tower) {
    selectedTowerId = tower ? tower.id : null;
    towerButton?.removeAttribute("aria-expanded");
    towerButton = tower ? document.getElementById("picks").children[towerSlots.findIndex(slot=>slot.towerId===tower.id)] : null;
    inspector.hidden = !tower;
    towers.forEach((t) => {
      if (t.element) {
        t.element.classList.toggle("selected", t === tower);
      }
    });
    if (tower) {
      closePadShop();
      towerButton?.setAttribute("aria-expanded","true");
      updateInspector(tower);
      inspector.scrollTop = 0;
      positionInspector();
      updateRangeOverlay(tower);
    } else {
      towerChoices.hidden = true;
      inspectorName.textContent = "Select a tower";
      inspectorDetails.textContent = "Select a built tower to inspect, upgrade or sell it.";
      inspectorHint.textContent = "";
      upgradeButton.disabled = true;
      upgradeButton.textContent = "Upgrade";
      sellButton.disabled = true;
      sellButton.textContent = "Sell";
      rangeOverlay.classList.add("hidden");
    }
  }

  function specializeTower(tower, branch) {
    if (gameOver || selectedTowerId !== tower.id || tower.level !== tower.maxLevel ||
        tower.branch || !specializations[tower.type].includes(branch)) return;
    applyBranch(tower, branch);
    checkpoint();
    selectTower(tower);
    addLog(tower.stats.name + ' specialized in ' + branch.name + '.');
  }

  function applyBranch(tower, branch) {
    // Keep the current reload progress. A change of weapon grants no free shot.
    tower.cooldown *= branch.fireRate / tower.fireRate;
    Object.assign(tower, {branch, damage:branch.damage, range:branch.range, fireRate:branch.fireRate});
  }

  function showSpecializations(tower) {
    // Leave the focused button intact on periodic HUD updates.
    if (towerChoices.dataset.tower === tower.id) return;
    towerChoices.dataset.tower = tower.id;
    towerChoices.replaceChildren();
    for (const branch of specializations[tower.type]) {
      const button = document.createElement('button');
      button.dataset.branch = branch.id;
      button.style.setProperty('--accent', branch.color);
      button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+branch.icon+'"/></svg>' +
        '<strong>'+branch.name+'</strong><span>'+branch.detail+'</span><small>'+
        branch.damage+' dmg · '+branch.range+' range · '+(1/branch.fireRate).toFixed(2)+'/s</small>';
      button.onclick = () => specializeTower(tower, branch);
      towerChoices.append(button);
    }
  }

  function updateInspector(tower) {
    towerChoices.hidden = tower.level < tower.maxLevel || !!tower.branch;
    inspectorName.textContent = `${tower.stats.name} Lv${tower.level}`;
    const shotsPerSecond = (1 / tower.fireRate).toFixed(2);
    inspectorDetails.textContent = `${tower.damage} dmg · ${Math.round(tower.range)} range · ${shotsPerSecond} shots/sec`;
    const upgradeCost = getUpgradeCost(tower);
    if (tower.level >= tower.maxLevel) {
      upgradeButton.disabled = true;
      upgradeButton.textContent = tower.branch ? 'Specialized' : 'Max level';
      inspectorHint.textContent = tower.branch ? tower.branch.name+' · '+tower.branch.detail :
        'Pick one · Free and permanent';
      if (!tower.branch) showSpecializations(tower);
    } else {
      upgradeButton.disabled = state.coins < upgradeCost;
      upgradeButton.textContent = `Upgrade (${upgradeCost})`;
      inspectorHint.textContent = state.coins < upgradeCost ? "Earn more coins to upgrade." : "Upgrade to increase damage, range, and fire rate.";
    }
    sellButton.disabled = false;
    sellButton.textContent = `Sell (+${getSellValue(tower)})`;
  }

  function updateRangeOverlay(tower) {
    const diameter = tower.range * 2;
    rangeOverlay.style.width = `${diameter}px`;
    rangeOverlay.style.height = `${diameter}px`;
    rangeOverlay.style.left = `${tower.x}px`;
    rangeOverlay.style.top = `${tower.y}px`;
    rangeOverlay.classList.remove("hidden");
  }

  function upgradeTower(tower, restoring = false) {
    if (tower.level >= tower.maxLevel) {
      addLog(tower.branch ? 'Already specialized in '+tower.branch.name+'.' : 'Select a specialization in the tower panel.');
      return;
    }
    const cost = getUpgradeCost(tower);
    if (!restoring && state.coins < cost) {
      addLog("You need more coins for that upgrade.");
      return;
    }
    if (!restoring) state.coins -= cost;
    tower.invested += cost;
    tower.level += 1;
    tower.damage = Math.round(tower.damage * 1.25);
    tower.range = Math.round(tower.range * 1.07);
    tower.fireRate = Math.max(0.35, tower.fireRate * 0.9);
    tower.cooldown = 0;
    if (tower.element) {
      const levelEl = tower.element.querySelector(".level");
      if (levelEl) {
        levelEl.textContent = `Lv${tower.level}`;
      }
    }
    if (restoring) return;
    window.sfx?.("upgrade");
    addLog(`${tower.stats.name} upgraded to Lv${tower.level}.`);
    updateHud();
    updateInspector(tower);
    updateRangeOverlay(tower);
  }

  function getUpgradeCost(tower) {
    return Math.round(tower.stats.cost * (tower.level + 0.6));
  }

  function getRestPosition(soldier) {
    if (soldier.stats?.role === "healer" || !soldier.stats.isMelee) {
      if (!waveActive) {
        return {
          x: PATH_CENTER + (soldier.stats?.role === "healer" ? 32 : 78),
          y: BASE_Y - 62,
        };
      }
      const guardian = findGuardianAnchor(soldier);
      if (guardian) {
        return getGuardianBacklinePosition(soldier, guardian);
      }
      return {
        x: PATH_CENTER + (soldier.stats?.role === "healer" ? 28 : 72),
        y: BASE_Y - (soldier.stats?.role === "healer" ? 72 : 118),
      };
    }
    if (!towers.length) {
      return {
        x: PATH_CENTER - 40,
        y: BASE_Y - 54,
      };
    }
    let closest = towers[0];
    let bestDist = Infinity;
    for (const tower of towers) {
      const dist = distancePoints(soldier.x, soldier.y, tower.x, tower.y);
      if (dist < bestDist) {
        bestDist = dist;
        closest = tower;
      }
    }
    const offsetX = soldier.serial % 2 === 0 ? -18 : 18;
    const offsetY = 46;
    let ry = closest.y + offsetY;
    // Ensure ranged/healers remain below the bottom-most guardian by a safe gap
    if (soldier.stats && !soldier.stats.isMelee) {
      const bottomGY = getBottommostGuardianY();
      if (Number.isFinite(bottomGY)) {
        ry = Math.max(ry, bottomGY + BACKLINE_MIN_FROM_BOTTOM_GUARDIAN);
      }
    }
    return { x: closest.x + offsetX, y: ry };
  }

  function setBuildSelection(type) {
    pendingBuildType = type;
    buildButtons.forEach((button) => {
      button.classList.toggle("build-selected", button.dataset.build === type);
    });
    if (!type) {
      buildInfo.textContent = "Select a free pad to build a tower.";
      return;
    }
    const catalog = towerCatalog[type];
    if (catalog) {
      buildInfo.innerHTML = `<strong>${catalog.name}</strong><br>${catalog.description}<br>Damage ${catalog.damage}, Range ${catalog.range}, Rate ${(1 / catalog.fireRate).toFixed(2)} shots/sec.`;
    }
  }

  function updateHud() {
    checkpoint();
    const life = document.querySelector(".life i");
    const ratio = state.baseHealth / state.maxBaseHealth;
    life.style.width = (100 * ratio) + "%";
    life.style.backgroundColor = healthColor(ratio);
    coinsLabel.textContent = state.coins.toString();
    refreshPadShop();
    waveLabel.textContent = state.wave.toString();
    if (difficultyDisplay) {
      const diff = state.difficulty ? (state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1)) : "-";
      difficultyDisplay.textContent = diff;
    }
    if (difficultyShort) {
      const d = state.difficulty ? state.difficulty.charAt(0).toUpperCase() : '-';
      difficultyShort.textContent = d;
    }
    if (wavesTitle) {
      const base = 'WAVES';
      const diff = state.difficulty ? ` - ${state.difficulty.toUpperCase()}` : '';
      const cheat = state.cheatUsed ? ' (CHEAT)' : '';
      wavesTitle.textContent = base + diff + cheat;
    }
    const timerEl = document.getElementById('timer');
    if (timerEl) {
      const t = Math.floor(state.elapsedTime);
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(t % 60).padStart(2, '0');
      timerEl.textContent = `${mm}:${ss}`;
    }
    baseLabel.textContent = `${Math.max(0, Math.round(state.baseHealth))} / ${state.maxBaseHealth}`;
    if (enemyCountLabel) enemyCountLabel.textContent = enemies.length.toString();
    if (troopCountLabel) troopCountLabel.textContent = soldiers.length.toString();
    if (killCountLabel) killCountLabel.textContent = (state.totalKills || 0).toString();
    if (selectedTowerId) {
      const tower = towers.find((t) => t.id === selectedTowerId);
      if (tower) {
        updateInspector(tower);
        updateRangeOverlay(tower);
      } else {
        selectTower(null);
      }
    }
    updateTacticButtons();
    updateTroopTitleIcons();
    renderTroopPanel();
  }

  function spawnEffect(x,y,kind) {
    if(view)view.burst(x,y,kind);
  }

  function addLog(message) {
    announce(message);
    const entry = document.createElement("div");
    entry.textContent = message;
    log.prepend(entry);
    while (log.childNodes.length > 8) {
      log.removeChild(log.lastChild);
    }
    log.scrollTop = 0;
  }

  function setEntityPosition(element, x, y) {
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
  }

  function resolveCrowding(group, minDistance, force) {
    const count = group.length;
    for (let i = 0; i < count; i++) {
      const a = group[i];
      if (!a || a.removed) {
        continue;
      }
      for (let j = i + 1; j < count; j++) {
        const b = group[j];
        if (!b || b.removed) {
          continue;
        }
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (!dist || dist >= minDistance) {
          continue;
        }
        const push = (minDistance - dist) / minDistance;
        const nx = dist ? dx / dist : Math.cos(Math.random() * Math.PI * 2);
        const ny = dist ? dy / dist : Math.sin(Math.random() * Math.PI * 2);
        const adjust = force * push * 0.5;
        a.x = clamp(a.x + nx * adjust, PATH_LEFT - 90, PATH_RIGHT + 90);
        a.y = clamp(a.y + ny * adjust, -40, FIELD_HEIGHT - 20);
        b.x = clamp(b.x - nx * adjust, PATH_LEFT - 90, PATH_RIGHT + 90);
        b.y = clamp(b.y - ny * adjust, -40, FIELD_HEIGHT - 20);
      }
    }
  }

  function distancePoints(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.hypot(dx, dy);
  }

  function stepTowards(entity, targetX, targetY, speed, dt) {
    const dx = targetX - entity.x;
    const dy = targetY - entity.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-2) {
      return;
    }
    const maxStep = speed * dt;
    const ratio = maxStep >= distance ? 1 : maxStep / distance;
    entity.x += dx * ratio;
    entity.y += dy * ratio;
    entity.x = clamp(entity.x, PATH_LEFT - 90, PATH_RIGHT + 90);
    entity.y = clamp(entity.y, -40, FIELD_HEIGHT - 20);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function getEnemySpeed(enemy, factor = 1) {
    const base = enemy?.stats?.speed || 0;
    const boost = enemy?.speedBoost || 1;
    const slowFactor = 1 - (enemy?.slowAmount || 0);
    return base * boost * Math.max(0.1, slowFactor) * factor;
  }

  function getTopmostTowerY() {
    if (!towers.length) {
      return PATH_TOP_OFFSET + TILE_SIZE * 4; // safe fallback near top path region
    }
    let minY = Infinity;
    for (const t of towers) {
      if (t && t.y < minY) {
        minY = t.y;
      }
    }
    return minY;
  }

  function getBottommostGuardianY() {
    let maxY = -Infinity;
    for (const s of soldiers) {
      if (!s || s.removed) continue;
      if (s.stats && s.stats.isMelee) {
        if (s.y > maxY) maxY = s.y;
      }
    }
    return maxY;
  }

  function getAdvanceLimitY(extraTiles) {
    const topY = getTopmostTowerY();
    const tiles = typeof extraTiles === "number" ? extraTiles : 1;
    const limit = topY - TILE_SIZE * tiles;
    return Math.max(PATH_TOP_OFFSET - 40, limit);
  }


  function updateTacticButtons() {
    // Highlight current mode, no cooldowns
    forwardButton.classList.toggle('build-selected', tactics.mode === 'forward');
    middleButton.classList.toggle('build-selected', tactics.mode === 'middle');
    retreatUIButton.classList.toggle('build-selected', tactics.mode === 'retreat');
    for (const button of [forwardButton, middleButton, retreatUIButton]) {
      const active = button.classList.contains('build-selected') ? 'true' : 'false';
      if (button.getAttribute('aria-pressed') !== active) button.setAttribute('aria-pressed', active);
    }
    const hint = document.getElementById('orderHint');
    const message = tactics.response === 'retreat' ? 'Drawing Slingers into range' :
      tactics.response === 'forward' ? 'Closing in on Slingers' :
      tactics.mode === 'forward' ? 'Advance toward enemies' :
      tactics.mode === 'middle' ? 'Hold the tower line' :
      'All troops fall back and hold the gate';
    if (hint.textContent !== message) hint.textContent = message;
  }
  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const projectile = projectiles[i];
      if (!projectile || projectile.removed) {
        continue;
      }
      let targetX = projectile.x;
      let targetY = projectile.y;
      let targetEntity = null;
      if (projectile.targetType === "enemy") {
        targetEntity = enemies.find((enemy) => enemy.id === projectile.targetId && !enemy.removed);
        if (!targetEntity) {
          removeProjectileAt(i);
          continue;
        }
        targetX = targetEntity.x;
        targetY = targetEntity.y;
      } else if (projectile.targetType === "soldier") {
        targetEntity = soldiers.find((soldier) => soldier.id === projectile.targetId && !soldier.removed);
        if (!targetEntity) {
          removeProjectileAt(i);
          continue;
        }
        targetX = targetEntity.x;
        targetY = targetEntity.y;
      } else if (projectile.targetType === "base") {
        targetX = PATH_CENTER;
        targetY = BASE_Y - 20;
      }

      const dx = targetX - projectile.x;
      const dy = targetY - projectile.y;
      const distance = Math.hypot(dx, dy);
      projectile.toX=targetX; projectile.toY=targetY;
      const travel = projectile.speed * dt;
      if (distance <= travel + 6) {
        handleProjectileHit(projectile, targetEntity, targetX, targetY);
        removeProjectileAt(i);
        continue;
      }
      const ratio = travel / distance;
      const prevX = projectile.x;
      const prevY = projectile.y;
      projectile.x += dx * ratio;
      projectile.y += dy * ratio;
      if (projectile.tag === 'boomerang') {
        const img = document.createElement('div');
        img.className = 'afterimage entity';
        img.textContent = projectile.emoji || '🌀';
        setEntityPosition(img, prevX, prevY);
        field.appendChild(img);
        setTimeout(() => { if (img && img.parentNode) img.parentNode.removeChild(img); }, 360);
      }
      setEntityPosition(projectile.element, projectile.x, projectile.y);
    }
  }

  function handleProjectileHit(projectile, target, x, y) {
    // The boomerang's return leg ends at its owner without hitting it.
    if (projectile.tag === 'return') return;
    const branch = projectile.branch;
    const links = branch?.shock ? stormTargets(branch, target) : [];
    if (links.length) projectile.links = links.map(e => ({x:e.x, z:e.y}));
    if (branch?.burn) fires.push({x, y, age:0, tick:1, radius:branch.splash, damage:branch.burn, duration:branch.duration});
    if (projectile.towerType) view?.impact?.(projectile, x, y);
    if (!projectile.healAmount) spawnEffect(x, y, projectile.towerType || projectile.hitEffect || "✨");
    if (projectile.targetType === "enemy" && target) {
      const impactX = target.x;
      const impactY = target.y;
      let sourceSoldier = null;
      if (projectile.originType === "soldier") {
        sourceSoldier = soldiers.find((soldier) => soldier.id === projectile.ownerId && !soldier.removed) || null;
      }
      const source = sourceSoldier ? { kind: "soldier", soldier: sourceSoldier } : null;
      const killed = applyDamageToEnemy(target, projectile.damage, source, projectile);
      if (!killed) {
        if (projectile.knockback) {
          applyKnockback(target, projectile.knockback);
        }
        if (projectile.status) {
          if (projectile.status.kind === "shock") {
            applyShock(target, projectile.status.duration);
          } else if (projectile.status.kind === "slow") {
            applySlow(target, projectile.status.amount || 0.35, projectile.status.duration || 2);
          }
        }
      }
      if (projectile.splash) {
        if (projectile.tag === 'starfall') view?.skill?.('starfall', target, null, projectile.splash);
        applySplashDamage(impactX, impactY, projectile, target.id);
      }
      for (const [i, foe] of links.entries()) {
        const chain = branch.id === 'chain';
        const damage = chain ? Math.round(projectile.damage * .72 ** (i+1)) : projectile.damage;
        const origin = chain && i ? links[i-1] : target;
        if (!applyDamageToEnemy(foe, damage, null, origin))
          applyShock(foe, chain ? .28 : branch.shock);
      }
    } else if (projectile.targetType === "soldier" && target) {
      if (projectile.healAmount) {
        const before = Number.isFinite(target.health) ? target.health : 0;
        const gain = Math.min(target.maxHealth - before, Math.max(0, Math.round(projectile.healAmount)));
        if (gain <= 0) return;
        target.health = before + gain;
        if (projectile.sanctuary) {
          target.ward = 24;
          target.wardTime = 5;
          view?.skill?.('ward', target);
        }
        view?.heal?.(target, gain);
        updateSoldierHealthBar(target);
        // credit healer if available
        if (projectile.originType === 'healer' && projectile.ownerId) {
          const healer = soldiers.find(s => s.id === projectile.ownerId && !s.removed);
          if (healer) {
            if (projectile.renewal && gain === projectile.healAmount) {
              healer.mana = Math.min(healer.manaMax, healer.mana + 5);
              updateSoldierManaBar(healer);
              view?.skill?.('renewal', healer);
            }
            registerSoldierHealing(healer, gain);
          }
        }
        // add brief green aura
        if (target.element) {
          target.element.classList.add('healed');
          setTimeout(() => { if (target.element) target.element.classList.remove('healed'); }, 500);
        }
      } else {
        const dmg = Math.max(0, Math.round(projectile.damage || 0));
        damageSoldier(target, dmg, projectile);
      }
      // Return path for wraith boomerang
      if (projectile.tag === 'boomerang') {
        const owner = enemies.find(e => e && !e.removed && e.id === projectile.ownerId);
        if (owner) {
          const back = {
            originType: "enemy",
            ownerId: projectile.ownerId,
            x: target.x,
            y: target.y,
            targetType: "enemy",
            targetId: owner.id,
            tag: 'return',
            speed: (projectile.speed || 320),
            damage: 0,
            emoji: projectile.emoji,
            hitEffect: projectile.hitEffect,
          };
          launchProjectile(back);
        }
      }
    } else if (projectile.targetType === "base") {
      damageBase(projectile.damage, projectile.originType === "enemy" ? "ranged" : "melee");
    }
  }

  function removeProjectileAt(index) {
    const projectile = projectiles[index];
    if (!projectile) {
      return;
    }
    projectile.removed = true;
    if (projectile.element && projectile.element.parentNode) {
      projectile.element.parentNode.removeChild(projectile.element);
    }
    projectiles.splice(index, 1);
  }

  updateHud();
})();
