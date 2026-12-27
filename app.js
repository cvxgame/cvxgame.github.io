(function () {
  "use strict";

  const COLS = 8;
  const ROWS = 9;
  const FORMS = ["+", "+", "+", "−", "−", "−", "?", "?", "?"];
  const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const FLEET_SPEC = [
    { id: "s3a", size: 3, name: "Крейсер" },
    { id: "s3b", size: 3, name: "Крейсер" },
    { id: "s3c", size: 3, name: "Крейсер" },
    { id: "s2a", size: 2, name: "Эсминец" },
    { id: "s2b", size: 2, name: "Эсминец" },
    { id: "s2c", size: 2, name: "Эсминец" },
    { id: "s2d", size: 2, name: "Эсминец" },
    { id: "s1a", size: 1, name: "Катер" },
    { id: "s1b", size: 1, name: "Катер" },
    { id: "s1c", size: 1, name: "Катер" },
    { id: "s1d", size: 1, name: "Катер" },
    { id: "s1e", size: 1, name: "Катер" }
  ];
  const FLEET_TYPES = [
    { size: 3, name: "Крейсер", limit: 3 },
    { size: 2, name: "Эсминец", limit: 4 },
    { size: 1, name: "Катер", limit: 5 }
  ];
  const MQTT_BROKERS = [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://test.mosquitto.org:8081"
  ];
  const $ = (id) => document.getElementById(id);

  const ui = {
    lobby: $("screenLobby"),
    setup: $("screenSetup"),
    place: $("screenPlace"),
    battle: $("screenBattle"),
    lobbyError: $("lobbyError"),
    joinForm: $("joinForm"),
    roomInput: $("roomInput"),
    connStatus: $("connStatus"),
    statusDot: $("statusDot"),
    statusText: $("statusText"),
    roomPanel: $("roomPanel"),
    roomCode: $("roomCode"),
    studentField: $("studentField"),
    studentName: $("studentName"),
    saveList: $("saveList"),
    saveFile: $("saveFile"),
    inviteLink: $("inviteLink"),
    waitLine: $("waitLine"),
    setupTitle: $("setupTitle"),
    setupLead: $("setupLead"),
    setupControls: $("setupControls"),
    subjectField: $("subjectField"),
    subjectPair: $("subjectPair"),
    customSubjects: $("customSubjects"),
    customLeft: $("customLeft"),
    customRight: $("customRight"),
    previewBoard: $("previewBoard"),
    setupTabs: $("setupTabs"),
    customWordsHint: $("customWordsHint"),
    fleetList: $("fleetList"),
    orientLabel: $("orientLabel"),
    placeBoard: $("placeBoard"),
    placeWait: $("placeWait"),
    btnReady: $("btnReady"),
    promptBanner: $("promptBanner"),
    promptKicker: $("promptKicker"),
    promptMain: $("promptMain"),
    promptBits: $("promptBits"),
    btnFire: $("btnFire"),
    instantFire: $("instantFire"),
    turnPill: $("turnPill"),
    lastShot: $("lastShot"),
    enemyBoard: $("enemyBoard"),
    myBoard: $("myBoard"),
    moveLog: $("moveLog"),
    winOverlay: $("winOverlay"),
    winTitle: $("winTitle"),
    winText: $("winText"),
    netOverlay: $("netOverlay"),
    netTitle: $("netTitle"),
    netText: $("netText"),
    toast: $("toast"),
    boardTabs: $("boardTabs")
  };

  const state = {
    screen: "lobby",
    mode: "pres-simple-cont",
    role: null, // host | guest | bot
    roomCode: "",
    config: null,
    mqtt: null,
    mqttReady: false,
    mqttBrokerIndex: 0,
    transport: null,
    sessionId: "",
    seenMids: {},
    netTimers: [],
    connected: false,
    myGrid: emptyGrid(),
    myShips: [],
    enemyShots: emptyGrid(), // shots I fired: '', 'miss', 'hit', 'sunk'
    incoming: emptyGrid(), // shots opponent fired at me
    selectedShipId: FLEET_SPEC[0].id,
    selectedSize: 3,
    horizontal: true,
    previewCells: [],
    previewOk: false,
    iAmReady: false,
    theyAreReady: false,
    myTurn: false,
    selectedShot: null,
    hoverShot: null,
    gameOver: false,
    winner: null,
    log: [],
    lastPrompt: null,
    botTimer: null,
    retryCount: 0,
    intentionalClose: false,
    pendingJoin: "",
    wordsMode: "random",
    configSyncTimer: null,
    studentName: "",
    theirShips: null,
    pendingRestore: null
  };

  const SAVE_KEY = "gbs-saves-v1";

  function emptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(""));
  }

  function cloneGrid(g) {
    return g.map((row) => row.slice());
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr, n) {
    return shuffle(arr).slice(0, n);
  }

  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { ui.toast.hidden = true; }, 2200);
  }

  function showError(msg) {
    ui.lobbyError.hidden = !msg;
    ui.lobbyError.textContent = msg || "";
  }

  function setStatus(kind, text) {
    ui.connStatus.hidden = false;
    ui.statusDot.className = "status-dot" + (kind === "ok" ? " ok" : kind === "bad" ? " bad" : "");
    ui.statusText.textContent = text;
  }

  function mountStudentField() {
    const field = ui.studentField;
    if (!field) return;
    const slot = state.screen === "place"
      ? $("placeStudentSlot")
      : state.screen === "battle"
        ? $("battleStudentSlot")
        : $("setupStudentSlot");
    if (slot && field.parentElement !== slot) slot.appendChild(field);
    const guest = state.role === "guest";
    field.hidden = guest || state.screen === "lobby";
    const placeSlot = $("placeStudentSlot");
    if (placeSlot) placeSlot.hidden = guest || state.screen !== "place";
  }

  function showScreen(name) {
    state.screen = name;
    ui.lobby.hidden = name !== "lobby";
    ui.setup.hidden = name !== "setup";
    ui.place.hidden = name !== "place";
    ui.battle.hidden = name !== "battle";
    mountStudentField();
  }

  function selectedMode() {
    const el = document.querySelector('input[name="mode"]:checked');
    return el ? el.value : "pres-simple-cont";
  }

  function formClass(row) {
    if (row < 3) return "plus";
    if (row < 6) return "minus";
    return "quest";
  }

  function formSymbol(row) {
    return FORMS[row];
  }

  function makeRoomCode() {
    let s = "";
    for (let i = 0; i < 5; i++) {
      s += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    return s;
  }

  function normalizeCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .replace(/[01OI]/g, "")
      .slice(0, 5);
  }

  function extractCode(raw) {
    let text = String(raw || "").trim();
    if (!text) return "";
    try {
      if (/^https?:\/\//i.test(text) || text.indexOf("room=") !== -1) {
        const url = new URL(text, window.location.origin);
        const fromQuery = url.searchParams.get("room");
        if (fromQuery) text = fromQuery;
      }
    } catch (e) {}
    const match = text.toUpperCase().match(/[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}/);
    return match ? match[0] : normalizeCode(text);
  }

  function inviteUrl(code) {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("room", code);
    return url.origin + url.pathname + "?room=" + code;
  }

  function fillSubjectSelect() {
    ui.subjectPair.innerHTML = "";
    VOCAB.subjectPairs.forEach((p, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = p.left + "  /  " + p.right;
      ui.subjectPair.appendChild(opt);
    });
    const custom = document.createElement("option");
    custom.value = "custom";
    custom.textContent = "Свои подлежащие…";
    ui.subjectPair.appendChild(custom);
  }

  function currentSubjects() {
    if (ui.subjectPair.value === "custom") {
      const left = (ui.customLeft.value || "Mary").trim() || "Mary";
      const right = (ui.customRight.value || "her friends").trim() || "her friends";
      return { left, right, leftNumber: "sg", rightNumber: "pl" };
    }
    const idx = Number(ui.subjectPair.value) || 0;
    return Object.assign({}, VOCAB.subjectPairs[idx] || VOCAB.subjectPairs[0]);
  }

  function pickSectorMarkers() {
    // В каждом секторе из 3 строк — минимум один маркер Simple и один Continuous.
    const simple = shuffle(VOCAB.simpleMarkers);
    const cont = shuffle(VOCAB.continuousMarkers);
    let si = 0;
    let ci = 0;
    const rows = [];
    for (let s = 0; s < 3; s++) {
      const thirdSimple = Math.random() < 0.5;
      const sector = [
        { text: simple[si++], tense: "simple" },
        { text: cont[ci++], tense: "continuous" },
        thirdSimple
          ? { text: simple[si++], tense: "simple" }
          : { text: cont[ci++], tense: "continuous" }
      ];
      rows.push.apply(rows, shuffle(sector));
    }
    return rows;
  }

  function modeById(id) {
    const modes = VOCAB.modes || [];
    const alias = id === "tenses" ? "pres-simple-cont" : id;
    return modes.find((item) => item.id === alias) || modes[0];
  }

  function rowEntry(mode, text) {
    const row = { text: text };
    if (mode.layout === "quantifiers") {
      row.nounType = (mode.nounTypes && mode.nounTypes[text]) || "count";
    }
    return row;
  }

  function boardFromMode(mode, columns, rows, subjects) {
    const pair = mode.layout === "pair";
    const left = pair ? subjects.left : mode.leftLabel;
    const right = pair ? subjects.right : (mode.rightLabel || "");
    return {
      mode: mode.id,
      layout: mode.layout,
      split: !!mode.split,
      custom: false,
      title: mode.title,
      corner: mode.corner || "",
      leftLabel: left,
      rightLabel: right,
      columns: columns.map((text) => ({ text: text })),
      rows: rows.map((text) => rowEntry(mode, text)),
      subjects: pair
        ? subjects
        : { left: left, right: right, leftNumber: "na", rightNumber: "na" }
    };
  }

  function generateConfig(modeId) {
    const mode = modeById(modeId);
    const subjects = mode.layout === "pair" ? currentSubjects() : null;
    return boardFromMode(mode, mode.columns, mode.rows, subjects);
  }

  function shuffledList(base, alts, count) {
    const pool = [];
    (alts || []).concat(base || []).forEach((item) => {
      if (item && pool.indexOf(item) === -1) pool.push(item);
    });
    if (pool.length <= count) return (base || []).slice();
    return pick(pool, count);
  }

  function shuffleConfig(modeId) {
    const mode = modeById(modeId);
    const subjects = mode.layout === "pair" ? currentSubjects() : null;
    const currentColumns = state.config && state.config.columns
      ? state.config.columns.map((col) => col.text).join("|")
      : "";
    const columns = mode.shuffleColumns && mode.shuffleColumns.length === COLS
      ? (currentColumns === mode.columns.join("|") ? mode.shuffleColumns.slice() : mode.columns.slice())
      : shuffledList(mode.columns, mode.altColumns, COLS);
    const rows = mode.layout === "quantifiers" || mode.layout === "there-is" || mode.layout === "col-subject"
      ? shuffledList(mode.rows, mode.altRows, ROWS)
      : (mode.altRows && mode.altRows.length > ROWS ? shuffledList(mode.rows, mode.altRows, ROWS) : mode.rows.slice());
    return boardFromMode(mode, columns, rows, subjects);
  }

  function fillModeCards() {
    const grid = document.querySelector(".mode-grid");
    if (!grid || !VOCAB.modes) return;
    grid.innerHTML = "";
    VOCAB.modes.forEach((mode, index) => {
      const label = document.createElement("label");
      label.className = "mode-card";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "mode";
      input.value = mode.id;
      input.checked = index === 0;
      const strong = document.createElement("strong");
      strong.textContent = mode.title;
      const span = document.createElement("span");
      span.textContent = mode.lead;
      label.appendChild(input);
      label.appendChild(strong);
      label.appendChild(span);
      grid.appendChild(label);
    });
  }

  function usesSubjectPair(modeId) {
    const mode = modeById(modeId);
    return !!(mode && mode.layout === "pair");
  }

  function cleanWord(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function boardEditValue(selector) {
    const input = ui.previewBoard && ui.previewBoard.querySelector(selector);
    return input ? cleanWord(input.value) : "";
  }

  function customConfigFromEditor() {
    const base = state.config || generateConfig(state.mode || selectedMode());
    const boardReady = ui.previewBoard && ui.previewBoard.querySelector("[data-edit='left']");
    const left = boardReady ? boardEditValue("[data-edit='left']") : cleanWord(base.leftLabel);
    const rightInput = ui.previewBoard && ui.previewBoard.querySelector("[data-edit='right']");
    const right = rightInput ? boardEditValue("[data-edit='right']") : cleanWord(base.rightLabel);
    const columns = [];
    const rows = [];
    for (let c = 0; c < COLS; c++) {
      const text = boardReady ? boardEditValue("[data-edit='col-" + c + "']") : cleanWord(base.columns[c] && base.columns[c].text);
      columns.push({ text });
    }
    for (let r = 0; r < ROWS; r++) {
      const prev = (base.rows && base.rows[r]) || {};
      const text = boardReady ? boardEditValue("[data-edit='row-" + r + "']") : cleanWord(prev.text);
      rows.push(Object.assign({}, prev, { text }));
    }
    return {
      mode: base.mode,
      layout: base.layout || "pair",
      split: base.split !== false && (base.layout || "pair") !== "row-subject" && (base.layout || "pair") !== "col-subject" && (base.layout || "pair") !== "there-is" && (base.layout || "pair") !== "passive",
      custom: true,
      title: base.title,
      corner: base.corner || "",
      leftLabel: left,
      rightLabel: right,
      columns,
      rows,
      subjects: {
        left,
        right: right || left,
        leftNumber: base.layout === "pair" ? "sg" : "na",
        rightNumber: base.layout === "pair" ? "pl" : "na"
      }
    };
  }

  function customConfigError(config) {
    if (!config) return "Сначала впишите слова.";
    if (!config.leftLabel) return "Впишите подпись на поле.";
    if (config.split && !config.rightLabel) return "Впишите подписи слева и справа.";
    if (!config.columns || config.columns.length !== COLS || config.columns.some((c) => !c.text)) {
      return "Впишите слово в каждый из 8 столбцов.";
    }
    if (!config.rows || config.rows.length !== ROWS || config.rows.some((r) => !r.text)) {
      return "Впишите слово в каждую из 9 строк.";
    }
    return "";
  }

  function applyCustomEditor() {
    state.config = customConfigFromEditor();
    state.mode = state.config.mode;
    scheduleConfigSync();
  }

  function makeBoardEdit(value, editKey, label, vertical) {
    const input = document.createElement("input");
    input.type = "text";
    input.className = "board-edit" + (vertical ? " vertical" : "");
    input.maxLength = 48;
    input.value = value || "";
    input.dataset.edit = editKey;
    input.dataset.testid = "custom-" + editKey;
    input.setAttribute("aria-label", label);
    input.autocomplete = "off";
    input.spellcheck = false;
    return input;
  }

  function scheduleConfigSync() {
    if (state.role !== "host" || !state.connected) return;
    clearTimeout(state.configSyncTimer);
    state.configSyncTimer = setTimeout(() => {
      if (state.role === "host" && state.connected && state.config) {
        send({ type: "config", config: state.config });
      }
    }, 280);
  }

  function setWordsMode(mode) {
    state.wordsMode = mode === "custom" ? "custom" : "random";
    const custom = state.wordsMode === "custom";
    if (ui.setupTabs) {
      ui.setupTabs.querySelectorAll("[data-words]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.words === state.wordsMode);
      });
    }
    if (ui.customWordsHint) ui.customWordsHint.hidden = !custom;
    if (ui.subjectField) ui.subjectField.hidden = custom || !usesSubjectPair(state.mode);
    const shuffle = $("btnShuffle");
    if (shuffle) shuffle.hidden = custom;
    if (custom) {
      if (!state.config) state.config = generateConfig(state.mode || selectedMode());
      state.config = Object.assign({}, state.config, { custom: true });
      renderPreview();
    } else if (state.config && state.config.custom) {
      state.config = generateConfig(state.mode || selectedMode());
      renderPreview();
      scheduleConfigSync();
    } else {
      renderPreview();
    }
  }

  function cellPrompt(config, r, c) {
    const form = formSymbol(r);
    const formName = form === "+" ? "утверждение" : form === "−" ? "отрицание" : "вопрос";
    const left = c < 4;
    const layout = config.layout || (config.mode === "quantifiers" ? "quantifiers" : "pair");
    if (layout === "quantifiers") {
      return {
        form,
        formName,
        layout,
        structure: left ? config.leftLabel : config.rightLabel,
        quantifier: config.columns[c].text,
        noun: config.rows[r].text,
        nounType: config.rows[r].nounType,
        mode: config.mode
      };
    }
    if (layout === "row-subject") {
      return {
        form,
        formName,
        layout,
        subject: config.rows[r].text,
        verb: config.columns[c].text,
        marker: config.title || config.leftLabel,
        mode: config.mode
      };
    }
    if (layout === "col-subject") {
      return {
        form,
        formName,
        layout,
        subject: config.columns[c].text,
        verb: config.rows[r].text,
        marker: config.title || config.leftLabel,
        mode: config.mode
      };
    }
    if (layout === "there-is") {
      return {
        form,
        formName,
        layout,
        structure: config.corner || "a, an, some, any",
        quantifier: config.rows[r].text,
        noun: config.columns[c].text,
        mode: config.mode
      };
    }
    if (layout === "passive") {
      return {
        form,
        formName,
        layout,
        subject: config.columns[c].text,
        verb: config.rows[r].text,
        marker: config.title || "Passive Voice",
        mode: config.mode
      };
    }
    return {
      form,
      formName,
      layout: "pair",
      subject: left ? config.subjects.left : config.subjects.right,
      number: left ? config.subjects.leftNumber : config.subjects.rightNumber,
      verb: config.columns[c].text,
      marker: config.rows[r].text,
      mode: config.mode
    };
  }

  function promptSentenceHint(p) {
    if (!p) return "Выберите клетку на поле соперника";
    if (p.layout === "quantifiers" || p.mode === "quantifiers") {
      return p.structure + "  ·  " + p.quantifier + "  ·  " + p.noun;
    }
    if (p.layout === "there-is") {
      return p.structure + "  ·  " + p.quantifier + "  ·  " + p.noun;
    }
    if (p.layout === "row-subject" || p.layout === "col-subject" || p.layout === "passive") {
      return p.subject + "  ·  " + p.verb + "  ·  " + p.marker;
    }
    return p.subject + "  ·  " + p.verb + "  ·  " + p.marker;
  }

  function promptLogText(p) {
    if (!p) return "";
    if (p.layout === "quantifiers" || p.mode === "quantifiers" || p.layout === "there-is") {
      return p.form + " | " + p.structure + " | " + p.quantifier + " | " + p.noun;
    }
    return p.form + " | " + p.subject + " | " + p.verb + " | " + p.marker;
  }

  /* ---------- ships ---------- */

  function shipCells(r, c, size, horizontal) {
    const cells = [];
    for (let i = 0; i < size; i++) {
      cells.push({ r: horizontal ? r : r + i, c: horizontal ? c + i : c });
    }
    return cells;
  }

  function inBounds(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }

  function canPlace(grid, cells, ignoreId) {
    for (const cell of cells) {
      if (!inBounds(cell.r, cell.c)) return false;
    }
    const occupied = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const id = grid[r][c];
        if (id && id !== ignoreId) occupied.push({ r, c });
      }
    }
    for (const cell of cells) {
      for (const o of occupied) {
        if (Math.abs(cell.r - o.r) <= 1 && Math.abs(cell.c - o.c) <= 1) return false;
      }
    }
    return true;
  }

  function rebuildGridFromShips(ships) {
    const grid = emptyGrid();
    ships.forEach((ship) => {
      ship.cells.forEach((cell) => {
        grid[cell.r][cell.c] = ship.id;
      });
    });
    return grid;
  }

  function remainingFleet() {
    const placed = new Set(state.myShips.map((s) => s.id));
    return FLEET_SPEC.filter((s) => !placed.has(s.id));
  }

  function remainingOfSize(size) {
    return remainingFleet().filter((s) => s.size === size);
  }

  function nextFreeShip(size) {
    const pool = size ? remainingOfSize(size) : remainingFleet();
    return pool[0] || null;
  }

  function selectSize(size) {
    state.selectedSize = size;
    const free = nextFreeShip(size);
    if (free) state.selectedShipId = free.id;
  }

  function allShipsPlaced() {
    return state.myShips.length === FLEET_SPEC.length;
  }

  function placeShip(id, r, c, horizontal) {
    const spec = FLEET_SPEC.find((s) => s.id === id);
    if (!spec) return false;
    const cells = shipCells(r, c, spec.size, horizontal);
    const others = state.myShips.filter((s) => s.id !== id);
    const grid = rebuildGridFromShips(others);
    if (!canPlace(grid, cells, id)) return false;
    state.myShips = others.concat([{ id, size: spec.size, cells, hits: 0 }]);
    state.myGrid = rebuildGridFromShips(state.myShips);
    return true;
  }

  function removeShipAt(r, c) {
    const id = state.myGrid[r][c];
    if (!id) return false;
    state.myShips = state.myShips.filter((s) => s.id !== id);
    state.myGrid = rebuildGridFromShips(state.myShips);
    state.selectedShipId = id;
    return true;
  }

  function randomPlace() {
    for (let attempt = 0; attempt < 80; attempt++) {
      const ships = [];
      let ok = true;
      const order = FLEET_SPEC.slice().sort((a, b) => b.size - a.size);
      for (const spec of order) {
        let placed = false;
        for (let t = 0; t < 120; t++) {
          const horizontal = Math.random() < 0.5;
          const r = Math.floor(Math.random() * ROWS);
          const c = Math.floor(Math.random() * COLS);
          const cells = shipCells(r, c, spec.size, horizontal);
          const grid = rebuildGridFromShips(ships);
          if (canPlace(grid, cells)) {
            ships.push({ id: spec.id, size: spec.size, cells, hits: 0 });
            placed = true;
            break;
          }
        }
        if (!placed) { ok = false; break; }
      }
      if (ok) {
        state.myShips = ships;
        state.myGrid = rebuildGridFromShips(ships);
        return true;
      }
    }
    return false;
  }

  function applyShotToFleet(ships, grid, r, c) {
    const id = grid[r][c];
    if (!id) return { result: "miss", sunk: null, gameOver: false };
    const ship = ships.find((s) => s.id === id);
    ship.hits += 1;
    if (ship.hits >= ship.size) {
      const allSunk = ships.every((s) => s.hits >= s.size);
      return { result: "sunk", sunk: ship.cells.slice(), gameOver: allSunk };
    }
    return { result: "hit", sunk: null, gameOver: false };
  }

  /* ---------- render boards ---------- */

  function renderBoard(host, opts) {
    const config = state.config;
    if (!config) {
      host.innerHTML = "";
      return;
    }
    const board = document.createElement("div");
    board.className = "gboard" + (opts.interactive ? " interactive" : "") + (opts.editable ? " editable" : "");
    board.setAttribute("data-board-kind", opts.kind || "");

    const split = config.split !== false && !!config.rightLabel;
    board.style.gridTemplateColumns = "42px var(--label) repeat(" + config.columns.length + ", var(--cell))";

    const corner1 = document.createElement("div");
    corner1.className = "corner";
    corner1.style.gridColumn = "span 2";
    corner1.style.background = "";
    if (config.corner) {
      corner1.className = "corner corner-hint";
      corner1.textContent = config.corner;
    }
    board.appendChild(corner1);

    const left = document.createElement("div");
    left.className = "subj left" + (split ? "" : " wide");
    if (!split) left.style.gridColumn = "span " + config.columns.length;
    if (opts.editable) left.appendChild(makeBoardEdit(config.leftLabel, "left", split ? "Подпись слева" : "Название поля", false));
    else left.textContent = config.leftLabel;
    board.appendChild(left);

    if (split) {
      const right = document.createElement("div");
      right.className = "subj right";
      if (opts.editable) right.appendChild(makeBoardEdit(config.rightLabel, "right", "Подпись справа", false));
      else right.textContent = config.rightLabel;
      board.appendChild(right);
    }

    const corner2 = document.createElement("div");
    corner2.className = "corner";
    corner2.style.gridColumn = "span 2";
    corner2.style.background = "";
    board.appendChild(corner2);

    config.columns.forEach((col, c) => {
      const h = document.createElement("div");
      h.className = "colh" + (split && c === 4 ? " split-v" : "");
      h.title = col.text;
      if (opts.editable) {
        h.appendChild(makeBoardEdit(col.text, "col-" + c, "Столбец " + (c + 1), true));
      } else {
        const span = document.createElement("span");
        span.textContent = col.text;
        span.title = col.text;
        h.appendChild(span);
      }
      board.appendChild(h);
    });

    for (let r = 0; r < ROWS; r++) {
      const form = document.createElement("div");
      form.className = "form " + formClass(r) + (r === 3 || r === 6 ? " split-h" : "");
      form.textContent = r % 3 === 1 ? formSymbol(r) : "";
      if (r % 3 === 1) form.setAttribute("data-form", formSymbol(r));
      board.appendChild(form);

      const rh = document.createElement("div");
      rh.className = "rowh" + (r === 3 || r === 6 ? " split-h" : "");
      rh.setAttribute("data-row-label", String(r));
      if (opts.editable) rh.appendChild(makeBoardEdit(config.rows[r].text, "row-" + r, "Строка " + (r + 1), false));
      else rh.textContent = config.rows[r].text;
      board.appendChild(rh);

      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement("div");
        cell.className = "cell " + formClass(r);
        if (split && c === 4) cell.classList.add("split-v");
        if (r === 3 || r === 6) cell.classList.add("split-h");
        cell.dataset.r = String(r);
        cell.dataset.c = String(c);
        cell.setAttribute("data-testid", (opts.kind || "cell") + "-" + r + "-" + c);

        const mark = opts.marks ? opts.marks[r][c] : "";
        if (opts.showShips && state.myGrid[r][c]) {
          cell.classList.add("ship");
          const id = state.myGrid[r][c];
          const left = c > 0 && state.myGrid[r][c - 1] === id;
          const right = c < COLS - 1 && state.myGrid[r][c + 1] === id;
          const up = r > 0 && state.myGrid[r - 1][c] === id;
          const down = r < ROWS - 1 && state.myGrid[r + 1][c] === id;
          if (left || right) cell.classList.add("ship-h");
          if (up || down) cell.classList.add("ship-v");
          if (!left && !right && !up && !down) cell.classList.add("ship-solo");
          if ((left || right) && !left) cell.classList.add("ship-start-h");
          if ((left || right) && !right) cell.classList.add("ship-end-h");
          if ((up || down) && !up) cell.classList.add("ship-start-v");
          if ((up || down) && !down) cell.classList.add("ship-end-v");
        }
        if (mark === "miss") cell.classList.add("miss");
        if (mark === "hit") cell.classList.add("hit");
        if (mark === "sunk") cell.classList.add("sunk");
        if (opts.showShips && mark === "hit") cell.classList.add("hit");
        if (opts.showShips && mark === "sunk") cell.classList.add("sunk");

        if (opts.kind === "place") {
          const prev = state.previewCells.some((p) => p.r === r && p.c === c);
          if (prev) cell.classList.add(state.previewOk ? "preview" : "preview-bad");
          cell.classList.add("hoverable");
        }
        if (opts.kind === "enemy") {
          if (!mark && !state.gameOver) cell.classList.add("hoverable");
          if (state.selectedShot && state.selectedShot.r === r && state.selectedShot.c === c) {
            cell.classList.add("selected");
          }
        }
        board.appendChild(cell);
      }
    }
    host.innerHTML = "";
    host.appendChild(board);
  }

  function renderFleetList() {
    ui.fleetList.innerHTML = "";
    FLEET_TYPES.forEach((type) => {
      const left = remainingOfSize(type.size).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fleet-item" + (state.selectedSize === type.size ? " selected" : "") + (left === 0 ? " placed" : "");
      btn.disabled = left === 0 || state.iAmReady;
      btn.dataset.size = String(type.size);
      btn.innerHTML = "<span class=\"fleet-name\">" + type.name + "</span><span class=\"fleet-count\">× " + left + "</span><span class=\"fleet-pips\">" + "■".repeat(type.size) + "</span>";
      btn.addEventListener("click", () => {
        if (left === 0) return;
        selectSize(type.size);
        renderFleetList();
      });
      ui.fleetList.appendChild(btn);
    });
    ui.orientLabel.textContent = state.horizontal ? "горизонтально" : "вертикально";
    ui.btnReady.disabled = !allShipsPlaced() || state.iAmReady;
  }

  function renderPlace() {
    renderFleetList();
    renderBoard(ui.placeBoard, { kind: "place", showShips: true, interactive: true });
    ui.placeWait.hidden = !state.iAmReady;
    const guest = state.role === "guest";
    $("btnSavePlace").hidden = guest;
    $("btnSavePlaceFile").hidden = guest;
  }

  function renderPreview() {
    const editable = state.wordsMode === "custom" && (state.role === "host" || state.role === "bot");
    renderBoard(ui.previewBoard, { kind: "preview", showShips: false, editable: editable });
  }

  function renderBattle() {
    renderBoard(ui.enemyBoard, {
      kind: "enemy",
      marks: state.enemyShots,
      interactive: state.myTurn && !state.gameOver
    });
    renderBoard(ui.myBoard, {
      kind: "mine",
      marks: state.incoming,
      showShips: true
    });
    ui.turnPill.textContent = state.gameOver ? "Игра окончена" : state.myTurn ? "Ваш ход" : "Ход соперника";
    ui.turnPill.classList.toggle("wait", !state.myTurn && !state.gameOver);
    const guest = state.role === "guest";
    $("btnSaveGame").hidden = guest;
    $("btnSaveGameFile").hidden = guest;
    updatePrompt();
    renderLog();
  }

  function updatePrompt() {
    const target = state.selectedShot || state.hoverShot || state.lastPrompt;
    if (!target || !state.config) {
      ui.promptKicker.textContent = "Выберите клетку на поле соперника";
      ui.promptMain.textContent = "Составьте предложение вслух по выбранной клетке";
      ui.promptBits.innerHTML = "";
      ui.btnFire.disabled = true;
      return;
    }
    const p = target.prompt || cellPrompt(state.config, target.r, target.c);
    ui.promptKicker.textContent = state.selectedShot
      ? "Скажите предложение вслух, затем нажмите «Выстрелить!»"
      : "Подсказка для устной речи";
    ui.promptMain.textContent = promptSentenceHint(p);
    const bits = [];
    bits.push(chip("form", p.form + "  " + p.formName));
    if (p.layout === "quantifiers" || p.mode === "quantifiers" || p.layout === "there-is") {
      bits.push(chip("", p.structure));
      bits.push(chip("", p.quantifier));
      bits.push(chip("", p.noun));
    } else {
      bits.push(chip("", p.subject));
      bits.push(chip("", p.verb));
      bits.push(chip("", p.marker));
    }
    ui.promptBits.innerHTML = "";
    bits.forEach((b) => ui.promptBits.appendChild(b));
    ui.btnFire.disabled = !(state.selectedShot && state.myTurn && !state.gameOver);
  }

  function chip(cls, text) {
    const el = document.createElement("span");
    el.className = "chip" + (cls ? " " + cls : "");
    el.textContent = text;
    return el;
  }

  function renderLog() {
    ui.moveLog.innerHTML = "";
    state.log.slice().reverse().forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      ui.moveLog.appendChild(li);
    });
  }

  function resultWord(result) {
    if (result === "miss") return "Мимо";
    if (result === "hit") return "Попадание!";
    if (result === "sunk") return "Корабль потоплен!";
    return result;
  }

  /* ---------- game flow ---------- */

  function resetBattleState() {
    state.myGrid = emptyGrid();
    state.myShips = [];
    state.enemyShots = emptyGrid();
    state.incoming = emptyGrid();
    state.selectedShipId = FLEET_SPEC[0].id;
    state.selectedSize = 3;
    state.horizontal = true;
    state.previewCells = [];
    state.iAmReady = false;
    state.theyAreReady = false;
    state.myTurn = false;
    state.selectedShot = null;
    state.hoverShot = null;
    state.gameOver = false;
    state.winner = null;
    state.log = [];
    state.lastPrompt = null;
    ui.winOverlay.hidden = true;
    ui.btnReady.disabled = true;
    ui.placeWait.hidden = true;
  }

  function startPlacement() {
    resetBattleState();
    showScreen("place");
    renderPlace();
  }

  function maybeStartBattle() {
    if (state.iAmReady && (state.role === "bot" || state.theyAreReady)) {
      if (state.role === "guest") {
        // ход назначает учитель
      } else if (state.role === "bot") {
        state.myTurn = true;
      } else {
        state.myTurn = Math.random() < 0.5;
        send({ type: "battleStart", hostTurn: state.myTurn });
      }
      showScreen("battle");
      renderBattle();
      autosaveGame();
    }
  }

  function readSaves() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function writeSaves(list) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(list));
  }

  function studentKey(name) {
    return cleanWord(name).toLocaleLowerCase("ru");
  }

  function currentStudentName() {
    const typed = ui.studentName ? cleanWord(ui.studentName.value) : "";
    return typed || cleanWord(state.studentName);
  }

  function cloneShips(ships) {
    return (ships || []).map((ship) => ({
      id: ship.id,
      size: ship.size,
      hits: ship.hits || 0,
      cells: ship.cells.map((cell) => ({ r: cell.r, c: cell.c }))
    }));
  }

  function validSave(save) {
    return !!(save && save.v === 1 && cleanWord(save.studentName) && save.config && save.myShips);
  }

  function buildSave() {
    const name = currentStudentName();
    if (!name) return null;
    if (state.role !== "host" && state.role !== "bot") return null;
    if (state.screen !== "place" && state.screen !== "battle") return null;
    const theirShips = state.role === "bot" ? state._botShips : state.theirShips;
    return {
      v: 1,
      studentName: name,
      savedAt: Date.now(),
      role: state.role,
      mode: state.mode,
      config: state.config,
      screen: state.screen,
      myShips: cloneShips(state.myShips),
      theirShips: theirShips ? cloneShips(theirShips) : null,
      enemyShots: cloneGrid(state.enemyShots),
      incoming: cloneGrid(state.incoming),
      iAmReady: !!state.iAmReady,
      theyAreReady: !!state.theyAreReady,
      myTurn: !!state.myTurn,
      gameOver: !!state.gameOver,
      winner: state.winner,
      log: state.log.slice(),
      lastShot: ui.lastShot ? ui.lastShot.textContent : ""
    };
  }

  function storeSave(save) {
    if (!validSave(save)) return false;
    const key = studentKey(save.studentName);
    const list = readSaves().filter((item) => studentKey(item.studentName) !== key);
    list.unshift(save);
    writeSaves(list);
    renderSaveList();
    return true;
  }

  function autosaveGame() {
    const save = buildSave();
    if (save) storeSave(save);
  }

  function saveGameNow(download) {
    if (state.role === "guest") {
      toast("Сохранение делает учитель");
      return;
    }
    const name = currentStudentName();
    if (!name) {
      toast("Сначала впишите имя ученика");
      if (ui.studentName) ui.studentName.focus();
      return;
    }
    state.studentName = name;
    if (ui.studentName) ui.studentName.value = name;
    const save = buildSave();
    if (!save || !storeSave(save)) {
      toast("Сейчас сохранять нечего");
      return;
    }
    if (download) downloadSave(save);
    else toast("Игра ученика " + name + " сохранена");
  }

  function downloadSave(save) {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safe = cleanWord(save.studentName).replace(/[^\wа-яА-ЯёЁ-]+/g, "-") || "uchenik";
    link.href = url;
    link.download = "morskoy-boy-" + safe + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function formatSaveTime(ts) {
    try {
      return new Date(ts).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "";
    }
  }

  function renderSaveList() {
    if (!ui.saveList) return;
    const list = readSaves().filter(validSave);
    ui.saveList.innerHTML = "";
    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "Пока нет сохранений.";
      ui.saveList.appendChild(empty);
      return;
    }
    list.forEach((save) => {
      const card = document.createElement("div");
      card.className = "save-card";
      card.dataset.testid = "save-card";
      const info = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = save.studentName;
      const meta = document.createElement("span");
      const stage = save.gameOver ? "партия окончена" : save.screen === "battle" ? "идёт бой" : "расстановка";
      meta.textContent = stage + " · " + formatSaveTime(save.savedAt);
      info.appendChild(title);
      info.appendChild(meta);
      const actions = document.createElement("div");
      actions.className = "save-card-actions";
      const cont = document.createElement("button");
      cont.type = "button";
      cont.className = "btn btn-primary btn-small";
      cont.textContent = "Продолжить";
      cont.dataset.testid = "continue-save";
      cont.addEventListener("click", () => continueSave(save));
      const file = document.createElement("button");
      file.type = "button";
      file.className = "btn btn-secondary btn-small";
      file.textContent = "Скачать";
      file.addEventListener("click", () => downloadSave(save));
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn btn-ghost btn-small";
      del.textContent = "Удалить";
      del.addEventListener("click", () => {
        writeSaves(readSaves().filter((item) => studentKey(item.studentName) !== studentKey(save.studentName)));
        renderSaveList();
      });
      actions.appendChild(cont);
      actions.appendChild(file);
      actions.appendChild(del);
      card.appendChild(info);
      card.appendChild(actions);
      ui.saveList.appendChild(card);
    });
  }

  function applyHostSave(save) {
    state.config = save.config;
    state.mode = save.config.mode;
    state.wordsMode = save.config.custom ? "custom" : "random";
    state.studentName = save.studentName;
    if (ui.studentName) ui.studentName.value = save.studentName;
    state.myShips = cloneShips(save.myShips);
    state.myGrid = rebuildGridFromShips(state.myShips);
    state.theirShips = save.theirShips ? cloneShips(save.theirShips) : null;
    state.enemyShots = cloneGrid(save.enemyShots || emptyGrid());
    state.incoming = cloneGrid(save.incoming || emptyGrid());
    state.iAmReady = !!save.iAmReady;
    state.theyAreReady = !!save.theyAreReady;
    state.myTurn = !!save.myTurn;
    state.gameOver = !!save.gameOver;
    state.winner = save.winner || null;
    state.log = (save.log || []).slice();
    state.selectedShot = null;
    state.hoverShot = null;
    if (save.role === "bot" && state.theirShips) {
      state._botShips = cloneShips(state.theirShips);
      state._botGrid = rebuildGridFromShips(state._botShips);
    }
    if (ui.lastShot) ui.lastShot.textContent = save.lastShot || "Игра продолжена";
  }

  function restoreGuest(msg) {
    state.config = msg.config;
    state.mode = msg.config.mode;
    state.wordsMode = msg.config.custom ? "custom" : "random";
    state.myShips = cloneShips(msg.ships || []);
    state.myGrid = rebuildGridFromShips(state.myShips);
    state.enemyShots = cloneGrid(msg.enemyShots || emptyGrid());
    state.incoming = cloneGrid(msg.incoming || emptyGrid());
    state.iAmReady = !!msg.iAmReady;
    state.theyAreReady = true;
    state.myTurn = !!msg.myTurn;
    state.gameOver = !!msg.gameOver;
    state.winner = null;
    state.log = ["Игра продолжена с сохранения учителя"];
    state.selectedShot = null;
    ui.winOverlay.hidden = !state.gameOver;
    if (state.gameOver) {
      ui.winTitle.textContent = msg.hostWon ? "Поражение" : "Победа!";
      ui.winText.textContent = "Партия была сохранена уже законченной.";
    }
    if (msg.screen === "battle" || state.iAmReady) {
      showScreen("battle");
      renderBattle();
    } else {
      showScreen("place");
      renderPlace();
    }
    toast("Игра продолжена");
    send({ type: "restored" });
  }

  function sendRestore() {
    const save = state.pendingRestore;
    if (!save || state.role !== "host") return;
    send({
      type: "restore",
      config: save.config,
      ships: save.theirShips || [],
      enemyShots: save.incoming,
      incoming: save.enemyShots,
      iAmReady: !!save.theyAreReady,
      myTurn: save.screen === "battle" ? !save.myTurn : false,
      gameOver: !!save.gameOver,
      hostWon: save.winner === "me",
      screen: save.screen,
      studentName: save.studentName
    });
  }

  function continueSave(save) {
    if (!requireTeacher()) return;
    if (!validSave(save)) {
      toast("Это сохранение не открывается");
      return;
    }
    storeSave(save);
    destroyPeer();
    state.pendingRestore = save;
    state.studentName = save.studentName;
    state.theirShips = save.theirShips ? cloneShips(save.theirShips) : null;
    if (save.role === "bot") {
      state.role = "bot";
      applyHostSave(save);
      ui.connStatus.hidden = true;
      if (save.screen === "battle" && save.iAmReady) {
        showScreen("battle");
        renderBattle();
        if (state.gameOver) finishGame(save.winner === "me");
        else if (!state.myTurn) scheduleBot();
      } else {
        showScreen("place");
        renderPlace();
      }
      toast("Продолжаем игру: " + save.studentName);
      return;
    }
    const code = makeRoomCode();
    state.roomCode = code;
    state.role = "host";
    state.config = save.config;
    state.mode = save.config.mode;
    ui.roomPanel.hidden = false;
    ui.setupControls.hidden = true;
    ui.studentField.hidden = false;
    ui.studentName.value = save.studentName;
    ui.setupTitle.textContent = "Продолжаем игру";
    ui.setupLead.textContent = "Отправьте ученику новую ссылку. Партия " + save.studentName + " продолжится с сохранённого места.";
    ui.waitLine.textContent = "Ждём ученика, чтобы продолжить сохранение…";
    showScreen("setup");
    history.replaceState({}, "", inviteUrl(code));
    state.sessionId = makeSessionId();
    state.seenMids = {};
    startHostNet(code, false);
  }

  function finishHostRestore() {
    const save = state.pendingRestore;
    if (!save) return;
    applyHostSave(save);
    state.pendingRestore = null;
    if (save.screen === "battle" && save.iAmReady && save.theyAreReady && save.theirShips) {
      showScreen("battle");
      renderBattle();
      if (state.gameOver) finishGame(save.winner === "me");
    } else {
      showScreen("place");
      renderPlace();
    }
    toast("Ученик на месте, игра продолжена");
  }

  function markSunk(grid, cells) {
    const ship = {};
    cells.forEach((cell) => {
      grid[cell.r][cell.c] = "sunk";
      ship[cell.r + "," + cell.c] = true;
    });
    cells.forEach((cell) => {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = cell.r + dr;
          const c = cell.c + dc;
          if (!inBounds(r, c) || ship[r + "," + c]) continue;
          if (!grid[r][c]) grid[r][c] = "miss";
        }
      }
    });
  }

  function finishGame(iWon) {
    state.gameOver = true;
    state.winner = iWon ? "me" : "them";
    ui.winTitle.textContent = iWon ? "Победа!" : "Поражение";
    ui.winText.textContent = iWon
      ? "Все корабли соперника потоплены. Отличная устная практика!"
      : "Соперник потопил ваш флот. Можно сыграть ещё с новыми словами.";
    ui.winOverlay.hidden = false;
    if (state.role === "guest") {
      $("btnPlayAgain").disabled = true;
      $("btnPlayAgain").textContent = "Ждём учителя…";
    } else {
      $("btnPlayAgain").disabled = false;
      $("btnPlayAgain").textContent = "Сыграть ещё (новые слова)";
    }
    renderBattle();
  }

  function recordShot(who, prompt, result) {
    const line = who + ": " + promptLogText(prompt) + " → " + resultWord(result);
    state.log.push(line);
    ui.lastShot.textContent = line;
  }

  function fireSelected() {
    if (!state.selectedShot || !state.myTurn || state.gameOver) return;
    const { r, c } = state.selectedShot;
    if (state.enemyShots[r][c]) return;
    const prompt = cellPrompt(state.config, r, c);
    state.lastPrompt = { r, c, prompt };
    state.selectedShot = null;

    if (state.role === "bot") {
      const outcome = applyShotToFleet(state._botShips, state._botGrid, r, c);
      resolveMyShot(r, c, outcome, prompt);
      return;
    }
    send({ type: "shot", r, c, prompt });
    state.myTurn = false;
    renderBattle();
  }

  function resolveMyShot(r, c, outcome, prompt) {
    if (outcome.result === "sunk" && outcome.sunk) {
      markSunk(state.enemyShots, outcome.sunk);
    } else {
      state.enemyShots[r][c] = outcome.result;
    }
    recordShot("Вы", prompt, outcome.result);
    if (outcome.gameOver) {
      finishGame(true);
      if (state.role !== "bot") send({ type: "gameOver", winner: "shooter" });
      autosaveGame();
      return;
    }
    state.myTurn = outcome.result !== "miss";
    renderBattle();
    autosaveGame();
    if (state.role === "bot" && !state.myTurn && !state.gameOver) scheduleBot();
  }

  function handleIncomingShot(r, c, prompt) {
    const outcome = applyShotToFleet(state.myShips, state.myGrid, r, c);
    if (outcome.result === "sunk" && outcome.sunk) {
      markSunk(state.incoming, outcome.sunk);
    } else {
      state.incoming[r][c] = outcome.result;
    }
    recordShot("Соперник", prompt || cellPrompt(state.config, r, c), outcome.result);
    if (state.role !== "bot") {
      send({
        type: "result",
        r, c,
        result: outcome.result,
        sunk: outcome.sunk,
        gameOver: outcome.gameOver,
        prompt: prompt || cellPrompt(state.config, r, c)
      });
    }
    if (outcome.gameOver) {
      finishGame(false);
      autosaveGame();
      return outcome;
    }
    state.myTurn = outcome.result === "miss";
    if (state.screen === "battle") renderBattle();
    autosaveGame();
    return outcome;
  }

  /* ---------- bot ---------- */

  function scheduleBot() {
    clearTimeout(state.botTimer);
    state.botTimer = setTimeout(botTurn, 700);
  }

  function botChooseCell() {
    const shots = state.incoming;
    const hits = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (shots[r][c] === "hit") hits.push({ r, c });
      }
    }
    const candidates = [];
    hits.forEach((h) => {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
        const r = h.r + dr;
        const c = h.c + dc;
        if (inBounds(r, c) && !shots[r][c]) candidates.push({ r, c });
      });
    });
    if (candidates.length) return candidates[Math.floor(Math.random() * candidates.length)];
    const free = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!shots[r][c]) free.push({ r, c });
      }
    }
    return free[Math.floor(Math.random() * free.length)];
  }

  function botTurn() {
    if (state.gameOver || state.role !== "bot" || state.myTurn) return;
    const cell = botChooseCell();
    if (!cell) return;
    const prompt = cellPrompt(state.config, cell.r, cell.c);
    state.lastPrompt = { r: cell.r, c: cell.c, prompt };
    const outcome = handleIncomingShot(cell.r, cell.c, prompt);
    if (!state.gameOver && outcome.result !== "miss") scheduleBot();
  }

  function setupBotFleet() {
    const savedShips = state.myShips;
    const savedGrid = state.myGrid;
    randomPlace();
    state._botShips = state.myShips.map((s) => ({
      id: s.id,
      size: s.size,
      cells: s.cells.map((c) => ({ r: c.r, c: c.c })),
      hits: 0
    }));
    state._botGrid = cloneGrid(state.myGrid);
    state.myShips = savedShips;
    state.myGrid = savedGrid;
  }

  /* ---------- networking ---------- */

  function mqttAvailable() {
    return window.mqtt && typeof window.mqtt.connect === "function";
  }

  function netAvailable() {
    return mqttAvailable();
  }

  function clearNetTimers() {
    (state.netTimers || []).forEach((id) => clearTimeout(id));
    state.netTimers = [];
  }

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    state.netTimers.push(id);
    return id;
  }

  function roomTopic(code) {
    return "gbs1/" + code + "/bus";
  }

  function makeSessionId() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  function destroyPeer() {
    state.intentionalClose = true;
    clearNetTimers();
    try { if (state.mqtt) state.mqtt.end(true); } catch (e) {}
    state.mqtt = null;
    state.connected = false;
    state.mqttReady = false;
    state.transport = null;
    setTimeout(() => { state.intentionalClose = false; }, 50);
  }

  function send(msg) {
    if (!msg) return;
    publishMqtt(msg);
  }

  function publishMqtt(msg) {
    if (!state.mqtt || !state.mqttReady || !state.roomCode) return;
    const envelope = {
      v: 1,
      from: state.role,
      sid: state.sessionId,
      mid: makeSessionId(),
      payload: msg
    };
    try {
      state.mqtt.publish(roomTopic(state.roomCode), JSON.stringify(envelope), { qos: 1 });
    } catch (e) {}
  }

  function markLinked(transport) {
    if (state.connected && state.transport && state.transport !== transport) return;
    const first = !state.connected;
    state.connected = true;
    state.transport = transport;
    state.retryCount = 0;
    ui.netOverlay.hidden = true;
    setStatus("ok", "Соперник на связи");
    if (state.role === "host") {
      ui.waitLine.textContent = state.pendingRestore
        ? "Ученик подключился. Возвращаем сохранённую игру."
        : "Ученик подключился. Можно начинать.";
      if (state.pendingRestore) sendRestore();
      else if (first) send({ type: "config", config: state.config, roleHint: "guest" });
    }
    if (state.role === "guest" && first) {
      send({ type: "hello" });
    }
  }

  function onConnLost(source) {
    if (state.intentionalClose) return;
    if (source && source !== "mqtt") return;
    state.connected = false;
    state.transport = null;
    setStatus("bad", "Связь потеряна");
    if (state.screen === "lobby") return;
    ui.netTitle.textContent = "Связь потеряна";
    ui.netText.textContent = "Проверьте интернет и нажмите «Повторить». Код комнаты тот же.";
    ui.netOverlay.hidden = false;
    if (state.retryCount < 4) {
      state.retryCount += 1;
      later(() => retryConnection(), 800 * state.retryCount);
    }
  }

  function retryConnection() {
    if (state.role === "host") {
      startHostNet(state.roomCode, true);
      setStatus("", "Ждём повторного подключения ученика…");
    } else if (state.role === "guest") {
      joinRoom(state.roomCode, true);
    }
  }

  function handleMqttPayload(raw) {
    let env = null;
    try { env = JSON.parse(String(raw || "")); } catch (e) { return; }
    if (!env || env.v !== 1 || !env.payload || !env.from) return;
    if (env.sid && env.sid === state.sessionId) return;
    if (env.from === state.role) return;
    if (env.mid) {
      if (state.seenMids[env.mid]) return;
      state.seenMids[env.mid] = Date.now();
    }
    const msg = env.payload;
    if (msg.type === "presence" || msg.type === "hello") {
      if (state.role === "host" && env.from === "guest") {
        markLinked("mqtt");
        publishMqtt({ type: "presence", role: "host" });
      }
      if (state.role === "guest" && env.from === "host") {
        if (!state.connected) setStatus("", "Комната найдена, получаем слова…");
      }
    }
    if (msg.type === "ping") {
      if (!state.connected && state.role === "host" && env.from === "guest") markLinked("mqtt");
      return;
    }
    if (msg.type !== "presence" && msg.type !== "ping") onData(msg);
    if (msg.type === "config" && state.role === "guest") markLinked("mqtt");
  }

  function connectMqtt(code, role, brokerIndex) {
    if (!mqttAvailable()) return;
    const idx = brokerIndex || 0;
    if (idx >= MQTT_BROKERS.length) {
      if (!state.connected) {
        setStatus("bad", "Сервер связи не отвечает");
        showError("Не получилось связаться с сервером игры. Обновите страницу и попробуйте ещё раз.");
      }
      return;
    }
    state.mqttBrokerIndex = idx;
    const url = MQTT_BROKERS[idx];
    const clientId = "gbs1_" + code + "_" + role + "_" + makeSessionId();
    let settled = false;
    let client;
    try {
      client = window.mqtt.connect(url, {
        clientId: clientId,
        clean: true,
        keepalive: 20,
        reconnectPeriod: 2500,
        connectTimeout: 7000,
        protocolVersion: 4
      });
    } catch (e) {
      connectMqtt(code, role, idx + 1);
      return;
    }
    state.mqtt = client;
    const failOver = () => {
      if (settled || state.mqtt !== client) return;
      settled = true;
      try { client.end(true); } catch (e) {}
      if (state.mqtt === client) {
        state.mqtt = null;
        state.mqttReady = false;
      }
      if (!state.connected) connectMqtt(code, role, idx + 1);
    };
    const timer = later(failOver, 8000);
    client.on("connect", () => {
      if (state.mqtt !== client) return;
      settled = true;
      clearTimeout(timer);
      state.mqttReady = true;
      if (role === "host" && !state.connected) setStatus("", "Открываем комнату…");
      client.subscribe(roomTopic(code), { qos: 1 }, () => {
        publishMqtt({ type: "presence", role: role });
        if (role === "host") {
          if (!state.connected) {
            setStatus("ok", "Комната открыта, ждём ученика");
            ui.roomCode.textContent = code;
            ui.inviteLink.value = inviteUrl(code);
            ui.waitLine.textContent = "Ждём ученика…";
          }
        } else if (!state.connected) {
          setStatus("", "Ищем комнату " + code + "…");
          publishMqtt({ type: "hello" });
        }
      });
    });
    client.on("message", (topic, payload) => {
      if (state.mqtt !== client) return;
      if (topic !== roomTopic(state.roomCode)) return;
      handleMqttPayload(payload);
    });
    client.on("reconnect", () => {
      if (state.mqtt !== client) return;
      if (!state.connected) setStatus("", "Переподключаемся к серверу связи…");
    });
    client.on("error", () => {
      if (state.mqtt !== client) return;
      if (!settled) failOver();
    });
    client.on("close", () => {
      if (state.mqtt !== client) return;
      if (state.intentionalClose) return;
      if (state.transport === "mqtt" && state.connected) onConnLost("mqtt");
    });
  }

  function startPresenceLoop() {
    const beat = () => {
      if (state.intentionalClose || !state.roomCode) return;
      if (state.mqttReady) {
        publishMqtt({ type: "presence", role: state.role });
        if (state.role === "guest" && !state.connected) publishMqtt({ type: "hello" });
        if (state.connected) publishMqtt({ type: "ping" });
      }
      later(beat, state.connected ? 4000 : 1500);
    };
    later(beat, 1500);
  }

  function startHostNet(code, isRetry) {
    if (!netAvailable()) {
      showError("Не удалось загрузить модуль связи. Проверьте интернет и обновите страницу.");
      return;
    }
    if (!isRetry) {
      destroyPeer();
      state.sessionId = makeSessionId();
      state.seenMids = {};
    }
    state.role = "host";
    state.roomCode = code;
    if (!state.sessionId) state.sessionId = makeSessionId();
    setStatus("", "Создаём комнату…");
    ui.roomCode.textContent = code;
    ui.inviteLink.value = inviteUrl(code);
    if (!state.mqttReady) connectMqtt(code, "host", 0);
    if (!isRetry) startPresenceLoop();
    later(() => {
      if (state.role === "host" && !state.mqttReady) {
        setStatus("bad", "Сервер связи не отвечает");
        showError("Не получилось открыть комнату. Обновите страницу и попробуйте ещё раз.");
      }
    }, 10000);
  }

  function onData(msg) {
    if (!msg || !msg.type) return;
    switch (msg.type) {
      case "hello":
        if (state.role === "host") {
          if (state.pendingRestore) {
            sendRestore();
          } else {
            send({ type: "config", config: state.config });
            if (state.screen === "place" || state.screen === "battle") {
              send({ type: "phase", screen: state.screen, iAmReady: state.iAmReady });
            }
          }
        }
        break;
      case "restore":
        if (state.role === "guest") restoreGuest(msg);
        break;
      case "restored":
        if (state.role === "host" && state.pendingRestore) finishHostRestore();
        break;
      case "config":
        state.config = msg.config;
        state.mode = msg.config.mode;
        state.wordsMode = msg.config.custom ? "custom" : "random";
        if (state.role === "guest") {
          if (state.screen === "place") {
            renderPlace();
          } else if (state.screen === "battle") {
            renderBattle();
          } else {
            ui.setupTitle.textContent = "Вы в комнате учителя";
            ui.setupLead.textContent = "Поле уже собрано. Дождитесь начала или переходите к расстановке, когда учитель откроет её.";
            ui.roomPanel.hidden = true;
            ui.setupControls.hidden = true;
            ui.studentField.hidden = true;
            ui.waitLine.textContent = "Слова получены. Ждём, когда учитель начнёт расстановку.";
            showScreen("setup");
            renderPreview();
          }
        }
        break;
      case "startPlace":
        state.config = msg.config || state.config;
        if (state.config) state.wordsMode = state.config.custom ? "custom" : "random";
        if (state.screen === "place" || state.screen === "battle") {
          if (state.screen === "place") renderPlace();
          else renderBattle();
        } else {
          startPlacement();
        }
        break;
      case "ready":
        state.theyAreReady = true;
        if (msg.ships) state.theirShips = cloneShips(msg.ships);
        if (state.iAmReady) maybeStartBattle();
        else toast("Соперник уже расставил корабли");
        autosaveGame();
        break;
      case "battleStart":
        state.theyAreReady = true;
        state.iAmReady = true;
        state.myTurn = !msg.hostTurn;
        showScreen("battle");
        renderBattle();
        break;
      case "shot":
        handleIncomingShot(msg.r, msg.c, msg.prompt);
        break;
      case "result":
        resolveMyShot(msg.r, msg.c, {
          result: msg.result,
          sunk: msg.sunk,
          gameOver: msg.gameOver
        }, msg.prompt);
        break;
      case "gameOver":
        if (!state.gameOver) finishGame(false);
        break;
      case "newGame":
        state.config = msg.config;
        state.mode = msg.config.mode;
        state.wordsMode = msg.config.custom ? "custom" : "random";
        if (state.role === "guest") {
          startPlacement();
          toast(state.config && state.config.custom ? "Новая игра: те же свои слова" : "Новая игра: новые слова");
        }
        break;
      case "phase":
        break;
      default:
        break;
    }
  }

  function createRoom() {
    if (!requireTeacher()) return;
    showError("");
    state.mode = selectedMode();
    state.config = generateConfig(state.mode);
    const code = makeRoomCode();
    state.roomCode = code;
    ui.roomPanel.hidden = false;
    ui.setupControls.hidden = false;
    ui.subjectField.hidden = !usesSubjectPair(state.mode);
    ui.setupTitle.textContent = "Комната создана";
    ui.setupLead.textContent = "Отправьте ученику код или ссылку.";
    ui.studentField.hidden = false;
    state.pendingRestore = null;
    state.theirShips = null;
    showScreen("setup");
    setWordsMode("random");
    renderPreview();
    state.sessionId = makeSessionId();
    state.seenMids = {};
    startHostNet(code, false);
  }

  function joinRoom(code, isRetry) {
    const clean = extractCode(code);
    if (clean.length !== 5) {
      showError("Введите 5-значный код комнаты или вставьте ссылку учителя.");
      return;
    }
    if (!netAvailable()) {
      showError("Не удалось загрузить модуль связи. Проверьте интернет и обновите страницу.");
      return;
    }
    showError("");
    destroyPeer();
    state.role = "guest";
    state.roomCode = clean;
    state.sessionId = makeSessionId();
    state.seenMids = {};
    if (!isRetry) state.retryCount = 0;
    setStatus("", "Подключаемся к комнате " + clean + "…");
    connectMqtt(clean, "guest", 0);
    startPresenceLoop();
    later(() => {
      if (state.role !== "guest" || state.roomCode !== clean || state.connected) return;
      setStatus("bad", "Комната не отвечает");
      showError("Не удалось войти в комнату. Проверьте код и попросите учителя не закрывать свою страницу.");
      if (state.retryCount < 3) {
        state.retryCount += 1;
        later(() => joinRoom(clean, true), 1500);
      }
    }, 12000);
    later(() => {
      if (state.role === "guest" && !state.connected && !state.mqttReady) {
        setStatus("bad", "Сервер связи не отвечает");
        showError("Не получилось связаться с сервером игры. Обновите страницу и попробуйте ещё раз.");
      }
    }, 10000);
  }

  function startBot() {
    if (!requireTeacher()) return;
    destroyPeer();
    state.role = "bot";
    state.mode = selectedMode();
    state.config = generateConfig(state.mode);
    ui.connStatus.hidden = true;
    ui.roomPanel.hidden = true;
    ui.setupControls.hidden = false;
    ui.subjectField.hidden = !usesSubjectPair(state.mode);
    ui.setupTitle.textContent = "Тренировка с ботом";
    ui.setupLead.textContent = "Можно перемешать слова или вписать свои, затем начать расстановку.";
    ui.waitLine.textContent = "Бот готов. Нажмите «К расстановке кораблей».";
    ui.studentField.hidden = false;
    state.pendingRestore = null;
    state.theirShips = null;
    showScreen("setup");
    setWordsMode("random");
    renderPreview();
  }

  function goPlaceFromSetup() {
    if (state.wordsMode === "custom") {
      applyCustomEditor();
      const problem = customConfigError(state.config);
      if (problem) {
        toast(problem);
        return;
      }
    }
    if (state.role === "host") {
      if (!state.connected) {
        toast("Сначала дождитесь ученика");
        return;
      }
      send({ type: "startPlace", config: state.config });
    }
    if (state.role === "bot") setupBotFleet();
    startPlacement();
    autosaveGame();
  }

  function newGame() {
    if (state.role === "guest") return;
    state.mode = state.config ? state.config.mode : selectedMode();
    if (!(state.config && state.config.custom)) {
      state.config = shuffleConfig(state.mode);
    }
    if (state.role === "bot") setupBotFleet();
    if (state.role === "host") send({ type: "newGame", config: state.config });
    startPlacement();
    renderPreview();
  }

  function backToMenu() {
    clearTimeout(state.botTimer);
    destroyPeer();
    state.role = null;
    state.config = null;
    state.wordsMode = "random";
    state.pendingRestore = null;
    state.theirShips = null;
    clearTimeout(state.configSyncTimer);
    renderSaveList();
    ui.connStatus.hidden = true;
    ui.winOverlay.hidden = true;
    ui.netOverlay.hidden = true;
    showScreen("lobby");
    const url = new URL(window.location.href);
    if (url.searchParams.has("room")) {
      url.searchParams.delete("room");
      history.replaceState({}, "", url.pathname);
    }
  }

  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(okMsg);
    }
  }

  /* ---------- events ---------- */

  function onPlaceClick(ev) {
    const cell = ev.target.closest(".cell");
    if (!cell || state.iAmReady) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    if (state.myGrid[r][c]) {
      const removed = state.myShips.find((s) => s.id === state.myGrid[r][c]);
      removeShipAt(r, c);
      if (removed) selectSize(removed.size);
      renderPlace();
      return;
    }
    const spec = nextFreeShip(state.selectedSize);
    if (!spec) {
      toast("Все корабли этого типа уже стоят");
      return;
    }
    if (placeShip(spec.id, r, c, state.horizontal)) {
      const same = nextFreeShip(spec.size);
      if (same) {
        state.selectedShipId = same.id;
        state.selectedSize = spec.size;
      } else {
        const next = remainingFleet()[0];
        if (next) selectSize(next.size);
      }
      renderPlace();
    } else {
      toast("Сюда нельзя: корабли не должны касаться даже углами");
    }
  }

  function paintPlacePreview() {
    const board = ui.placeBoard.querySelector(".gboard");
    if (!board) {
      renderPlace();
      return;
    }
    board.querySelectorAll(".cell").forEach((cell) => {
      cell.classList.remove("preview", "preview-bad");
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      if (state.previewCells.some((p) => p.r === r && p.c === c)) {
        cell.classList.add(state.previewOk ? "preview" : "preview-bad");
      }
    });
  }

  function onPlaceHover(ev) {
    const cell = ev.target.closest(".cell");
    if (!cell || state.iAmReady) {
      state.previewCells = [];
      paintPlacePreview();
      return;
    }
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    const spec = nextFreeShip(state.selectedSize);
    if (!spec) {
      state.previewCells = [];
      paintPlacePreview();
      return;
    }
    const cells = shipCells(r, c, spec.size, state.horizontal);
    const others = state.myShips.filter((s) => s.id !== spec.id);
    state.previewOk = canPlace(rebuildGridFromShips(others), cells, spec.id);
    state.previewCells = cells;
    paintPlacePreview();
  }

  function onEnemyClick(ev) {
    const cell = ev.target.closest(".cell");
    if (!cell || !state.myTurn || state.gameOver) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    if (state.enemyShots[r][c]) return;
    state.selectedShot = { r, c };
    state.hoverShot = { r, c };
    renderBattle();
    if (ui.instantFire.checked) fireSelected();
  }

  function onEnemyHover(ev) {
    const cell = ev.target.closest(".cell");
    if (!cell) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    state.hoverShot = { r, c };
    if (!state.selectedShot) updatePrompt();
  }

  let teacherSession = null;

  function requireTeacher() {
    if (teacherSession) return true;
    toast("Сначала введите код учителя");
    return false;
  }

  function setAccessError(id, text) {
    const node = $(id);
    if (!node) return;
    node.hidden = !text;
    node.textContent = text || "";
  }

  function renderIssuedList() {
    const host = $("issuedList");
    if (!host || !window.TeacherAccess) return;
    host.innerHTML = "";
    TeacherAccess.issued().forEach((item) => {
      const row = document.createElement("div");
      row.className = "issued-item";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const id = document.createElement("span");
      id.textContent = "Номер кода: " + item.id;
      row.appendChild(name);
      row.appendChild(id);
      host.appendChild(row);
    });
  }

  function applyAccessUi() {
    const locked = !teacherSession;
    document.body.classList.toggle("access-locked", locked);
    const lockedBox = $("accessLocked");
    const openBox = $("accessOpen");
    if (lockedBox) lockedBox.hidden = !locked;
    if (openBox) openBox.hidden = locked;
    if (!locked && $("accessWho")) $("accessWho").textContent = teacherSession.name;
    const ownerReady = !!(window.TeacherAccess && TeacherAccess.savedOwner());
    if ($("btnOwnerPanel")) $("btnOwnerPanel").hidden = locked || !ownerReady;
    if (ownerReady) {
      if ($("ownerBox")) $("ownerBox").hidden = false;
      if ($("ownerTools")) $("ownerTools").hidden = false;
      renderIssuedList();
    }
  }

  async function restoreAccess() {
    if (!window.TeacherAccess || !window.crypto || !crypto.subtle) {
      teacherSession = null;
      applyAccessUi();
      return;
    }
    const saved = TeacherAccess.savedAccess();
    teacherSession = saved ? await TeacherAccess.readCode(saved) : null;
    if (saved && !teacherSession) TeacherAccess.clearAccess();
    applyAccessUi();
  }

  async function unlockOwner(secret) {
    if (!window.TeacherAccess) return;
    const clean = String(secret || "").trim();
    const ok = clean && await TeacherAccess.ownerSecretWorks(clean);
    if (!ok) {
      setAccessError("ownerError", "Ключ владельца не подходит.");
      return;
    }
    setAccessError("ownerError", "");
    TeacherAccess.saveOwner(clean);
    if (!teacherSession) {
      const mine = await TeacherAccess.issue("Владелец", clean);
      TeacherAccess.saveAccess(mine.code);
      teacherSession = mine;
    }
    applyAccessUi();
    toast("Вы вошли как владелец");
  }

  function bindAccess() {
    const form = $("accessForm");
    if (!form || !window.TeacherAccess) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setAccessError("accessError", "");
      const session = await TeacherAccess.readCode($("accessCode").value);
      if (!session) {
        setAccessError("accessError", "Этот код не подходит.");
        return;
      }
      TeacherAccess.saveAccess(session.code);
      teacherSession = session;
      $("accessCode").value = "";
      applyAccessUi();
      toast("Доступ открыт");
    });
    $("btnAccessOut").addEventListener("click", () => {
      TeacherAccess.clearAccess();
      teacherSession = null;
      $("ownerBox").hidden = true;
      applyAccessUi();
    });
    $("btnOwner").addEventListener("click", () => {
      $("ownerBox").hidden = false;
      $("ownerKey").focus();
    });
    $("btnOwnerPanel").addEventListener("click", () => {
      $("ownerBox").hidden = false;
      $("teacherName").focus();
    });
    $("btnOwnerSave").addEventListener("click", () => unlockOwner($("ownerKey").value));
    $("btnIssue").addEventListener("click", async () => {
      setAccessError("ownerError", "");
      try {
        const made = await TeacherAccess.issue($("teacherName").value, TeacherAccess.savedOwner());
        TeacherAccess.rememberIssued(made);
        $("issuedCode").hidden = false;
        $("issuedCode").value = made.code;
        $("btnCopyIssued").hidden = false;
        $("teacherName").value = "";
        renderIssuedList();
        toast("Код создан");
      } catch (err) {
        setAccessError("ownerError", err && err.message ? err.message : "Не получилось создать код.");
      }
    });
    $("btnCopyIssued").addEventListener("click", () => copyText($("issuedCode").value, "Код скопирован"));
    $("btnOwnerForget").addEventListener("click", () => {
      TeacherAccess.clearOwner();
      $("ownerTools").hidden = true;
      $("ownerBox").hidden = true;
      $("btnOwnerPanel").hidden = true;
      toast("Ключ владельца забыт на этом устройстве");
    });
  }

  function bind() {
    fillModeCards();
    fillSubjectSelect();
    ui.instantFire.checked = localStorage.getItem("gbs-instant") === "1";

    bindAccess();
    $("btnCreate").addEventListener("click", createRoom);
    $("btnShowJoin").addEventListener("click", () => {
      ui.joinForm.hidden = false;
      ui.roomInput.focus();
    });
    $("btnBot").addEventListener("click", startBot);
    ui.joinForm.addEventListener("submit", (e) => {
      e.preventDefault();
      joinRoom(ui.roomInput.value);
    });
    ui.roomInput.addEventListener("input", () => {
      const raw = ui.roomInput.value;
      if (raw.indexOf("http") !== -1 || raw.indexOf("room=") !== -1 || raw.length > 5) return;
      ui.roomInput.value = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    });
    ui.roomInput.addEventListener("paste", () => {
      setTimeout(() => {
        const code = extractCode(ui.roomInput.value);
        if (code.length === 5) ui.roomInput.value = code;
      }, 0);
    });

    $("btnCopyCode").addEventListener("click", () => copyText(state.roomCode, "Код скопирован"));
    $("btnCopyLink").addEventListener("click", () => copyText(ui.inviteLink.value, "Ссылка скопирована"));
    $("btnLeaveSetup").addEventListener("click", backToMenu);
    $("btnShuffle").addEventListener("click", () => {
      state.mode = state.config ? state.config.mode : selectedMode();
      state.wordsMode = "random";
      state.config = shuffleConfig(state.mode);
      renderPreview();
      if (state.role === "host" && state.connected) send({ type: "config", config: state.config });
      toast("Новые слова на поле");
    });
    ui.setupTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-words]");
      if (!btn) return;
      setWordsMode(btn.dataset.words);
    });
    ui.previewBoard.addEventListener("input", (e) => {
      if (state.wordsMode !== "custom" || !e.target.closest("[data-edit]")) return;
      applyCustomEditor();
    });
    ui.previewBoard.addEventListener("focusin", (e) => {
      const input = e.target.closest("[data-edit]");
      if (!input) return;
      input.select();
    });
    $("btnShuffleSubjects").addEventListener("click", () => {
      const n = VOCAB.subjectPairs.length;
      ui.subjectPair.value = String(Math.floor(Math.random() * n));
      ui.customSubjects.hidden = true;
      $("btnShuffle").click();
    });
    ui.subjectPair.addEventListener("change", () => {
      ui.customSubjects.hidden = ui.subjectPair.value !== "custom";
      if (state.wordsMode === "custom") return;
      if (state.config && usesSubjectPair(state.config.mode)) {
        state.config = generateConfig(state.config.mode);
        renderPreview();
        if (state.role === "host" && state.connected) send({ type: "config", config: state.config });
      }
    });
    ui.customLeft.addEventListener("change", () => ui.subjectPair.dispatchEvent(new Event("change")));
    ui.customRight.addEventListener("change", () => ui.subjectPair.dispatchEvent(new Event("change")));
    $("btnToPlace").addEventListener("click", goPlaceFromSetup);

    $("btnRotate").addEventListener("click", () => {
      state.horizontal = !state.horizontal;
      renderFleetList();
    });
    $("btnRandom").addEventListener("click", () => {
      if (state.iAmReady) return;
      if (!randomPlace()) toast("Не удалось расставить, попробуйте ещё раз");
      renderPlace();
      autosaveGame();
    });
    $("btnClear").addEventListener("click", () => {
      if (state.iAmReady) return;
      state.myShips = [];
      state.myGrid = emptyGrid();
      state.selectedShipId = FLEET_SPEC[0].id;
      state.selectedSize = 3;
      renderPlace();
    });
    $("btnSavePlace").addEventListener("click", () => saveGameNow(false));
    $("btnSaveGame").addEventListener("click", () => saveGameNow(false));
    $("btnSavePlaceFile").addEventListener("click", () => saveGameNow(true));
    $("btnSaveGameFile").addEventListener("click", () => saveGameNow(true));
    ui.studentName.addEventListener("input", () => {
      state.studentName = cleanWord(ui.studentName.value);
    });
    ui.studentName.addEventListener("change", () => {
      state.studentName = cleanWord(ui.studentName.value);
      ui.studentName.value = state.studentName;
      autosaveGame();
    });
    ui.saveFile.addEventListener("change", () => {
      const file = ui.saveFile.files && ui.saveFile.files[0];
      ui.saveFile.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const save = JSON.parse(String(reader.result || ""));
          if (!validSave(save) || !storeSave(save)) throw new Error("bad save");
          toast("Файл ученика " + save.studentName + " загружен");
        } catch (e) {
          toast("Этот файл не похож на сохранение игры");
        }
      };
      reader.readAsText(file);
    });
    $("btnReady").addEventListener("click", () => {
      if (!allShipsPlaced() || state.iAmReady) return;
      state.iAmReady = true;
      ui.btnReady.disabled = true;
      ui.placeWait.hidden = false;
      renderPlace();
      if (state.role === "bot") {
        state.theyAreReady = true;
        maybeStartBattle();
      } else {
        send({ type: "ready", ships: cloneShips(state.myShips) });
        maybeStartBattle();
        autosaveGame();
      }
    });

    ui.placeBoard.addEventListener("click", onPlaceClick);
    ui.placeBoard.addEventListener("mousemove", onPlaceHover);
    ui.enemyBoard.addEventListener("click", onEnemyClick);
    ui.enemyBoard.addEventListener("mouseover", onEnemyHover);
    ui.btnFire.addEventListener("click", fireSelected);
    ui.instantFire.addEventListener("change", () => {
      localStorage.setItem("gbs-instant", ui.instantFire.checked ? "1" : "0");
    });

    ui.boardTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab");
      if (!btn) return;
      ui.boardTabs.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === btn));
      $("panelEnemy").classList.toggle("show-mobile", btn.dataset.tab === "enemy");
      $("panelMine").classList.toggle("show-mobile", btn.dataset.tab === "mine");
    });

    $("btnPlayAgain").addEventListener("click", newGame);
    $("btnWinMenu").addEventListener("click", backToMenu);
    $("btnRetry").addEventListener("click", () => {
      state.retryCount = 0;
      retryConnection();
    });
    $("btnNetMenu").addEventListener("click", backToMenu);

    document.addEventListener("keydown", (e) => {
      if (e.key === "r" || e.key === "R" || e.key === "к" || e.key === "К") {
        if (state.screen === "place" && !state.iAmReady) {
          state.horizontal = !state.horizontal;
          renderFleetList();
        }
      }
    });

    window.addEventListener("error", (e) => {
      if (e && e.message) console.warn(e.message);
    });
  }

  function bootFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const room = extractCode(params.get("room") || "");
    if (room.length === 5) {
      ui.joinForm.hidden = false;
      ui.roomInput.value = room;
      joinRoom(room);
    }
  }

  function init() {
    if (!window.VOCAB) {
      showError("Не загрузился файл со словами (vocab.js).");
      return;
    }
    bind();
    showScreen("lobby");
    renderSaveList();
    restoreAccess();
    bootFromUrl();
  }

  window.GBS = {
    getState: () => state,
    generateConfig,
    randomPlace,
    FLEET_SPEC,
    COLS,
    ROWS
  };

  init();
})();
