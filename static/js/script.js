/**
 * 8-Puzzle Solver – College AI Mini Project Frontend
 *
 * Features:
 * - Interactive 3x3 matrix display
 * - Valid blank-tile movements (Up, Down, Left, Right) via POST /move
 * - Solve using BFS (default) or Heuristic Search (A*) via POST /solve
 * - Output clearly grouped as: Initial Puzzle -> Intermediate States -> Final Solved Puzzle
 */

(() => {
  "use strict";

  const DEFAULT_INITIAL = [
    [1, 3, 0],
    [4, 2, 6],
    [7, 5, 8],
  ];

  const DEFAULT_GOAL = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 0],
  ];

  const state = {
    initial: clone(DEFAULT_INITIAL),
    goal: clone(DEFAULT_GOAL),
    mode: "move", // "move" | "edit"
    algorithm: "bfs", // "bfs" | "heuristic"
    solution: null,
    activeStep: 0,
    playTimer: null,
    busy: false,
  };

  const dom = {
    initialBoard: document.getElementById("initialBoard"),
    goalBoard: document.getElementById("goalBoard"),
    initialHint: document.getElementById("initialHint"),
    initialMatrixText: document.getElementById("initialMatrixText"),
    goalMatrixText: document.getElementById("goalMatrixText"),
    movePad: document.getElementById("movePad"),
    modeMoveBtn: document.getElementById("modeMoveBtn"),
    modeEditBtn: document.getElementById("modeEditBtn"),

    dirBtns: {
      Up: document.getElementById("moveUpBtn"),
      Left: document.getElementById("moveLeftBtn"),
      Down: document.getElementById("moveDownBtn"),
      Right: document.getElementById("moveRightBtn"),
    },

    algoBfsBtn: document.getElementById("algoBfsBtn"),
    algoHeuristicBtn: document.getElementById("algoHeuristicBtn"),
    solveBtn: document.getElementById("solveBtn"),
    shuffleBtn: document.getElementById("shuffleBtn"),
    resetBtn: document.getElementById("resetBtn"),
    statusBar: document.getElementById("statusBar"),

    outAlgo: document.getElementById("outAlgo"),
    outMoves: document.getElementById("outMoves"),
    outExplored: document.getElementById("outExplored"),
    outHeuristic: document.getElementById("outHeuristic"),
    outTime: document.getElementById("outTime"),

    emptyOutput: document.getElementById("emptyOutput"),
    outputSections: document.getElementById("outputSections"),
    initialOutput: document.getElementById("initialOutput"),
    intermediateLabel: document.getElementById("intermediateLabel"),
    intermediateOutput: document.getElementById("intermediateOutput"),
    finalOutput: document.getElementById("finalOutput"),

    playbackBar: document.getElementById("playbackBar"),
    playbackInfo: document.getElementById("playbackInfo"),
    prevStepBtn: document.getElementById("prevStepBtn"),
    playBtn: document.getElementById("playBtn"),
    nextStepBtn: document.getElementById("nextStepBtn"),
  };

  function clone(matrix) {
    return matrix.map((row) => row.slice());
  }

  function formatMatrix(matrix) {
    return "[" + matrix.map((row) => `[${row.join(", ")}]`).join(", ") + "]";
  }

  function matricesEqual(a, b) {
    return a.every((row, r) => row.every((val, c) => val === b[r][c]));
  }

  function findBlank(matrix) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (matrix[r][c] === 0) return [r, c];
      }
    }
    return [2, 2];
  }

  function getAdjacentDirection(matrix, r, c) {
    const [br, bc] = findBlank(matrix);
    if (r === br - 1 && c === bc) return "Up";
    if (r === br + 1 && c === bc) return "Down";
    if (r === br && c === bc - 1) return "Left";
    if (r === br && c === bc + 1) return "Right";
    return null;
  }

  function setStatus(type, message, html = false) {
    dom.statusBar.className = `status-bar status-${type}`;
    if (html) dom.statusBar.innerHTML = message;
    else dom.statusBar.textContent = message;
  }

  /* --------------------------------------------------------------------------
     Render Initial & Goal 3x3 Boards
     -------------------------------------------------------------------------- */

  function renderInitialBoard() {
    dom.initialBoard.innerHTML = "";
    dom.initialMatrixText.textContent = formatMatrix(state.initial);

    if (state.mode === "move") {
      dom.movePad.hidden = false;
      dom.initialHint.textContent = "Click an adjacent tile or arrow to move the blank (0).";

      const [br, bc] = findBlank(state.initial);
      dom.dirBtns.Up.disabled = br === 0 || state.busy;
      dom.dirBtns.Down.disabled = br === 2 || state.busy;
      dom.dirBtns.Left.disabled = bc === 0 || state.busy;
      dom.dirBtns.Right.disabled = bc === 2 || state.busy;

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const val = state.initial[r][c];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "tile-btn";

          if (val === 0) {
            btn.classList.add("blank");
            btn.textContent = "0";
            btn.disabled = true;
          } else {
            btn.textContent = String(val);
            const dir = getAdjacentDirection(state.initial, r, c);
            if (dir) {
              btn.classList.add("movable");
              btn.title = `Move blank ${dir}`;
              btn.addEventListener("click", () => performBlankMove(dir));
            }
          }
          dom.initialBoard.appendChild(btn);
        }
      }
    } else {
      dom.movePad.hidden = true;
      dom.initialHint.textContent = "Enter numbers 0–8 once each (empty cell = blank 0).";
      renderEditableGrid(dom.initialBoard, state.initial, (matrix) => {
        state.initial = matrix;
        dom.initialMatrixText.textContent = formatMatrix(matrix);
        clearOutput();
      });
    }
  }

  function renderGoalBoard() {
    dom.goalMatrixText.textContent = formatMatrix(state.goal);
    renderEditableGrid(dom.goalBoard, state.goal, (matrix) => {
      state.goal = matrix;
      dom.goalMatrixText.textContent = formatMatrix(matrix);
      clearOutput();
    });
  }

  function renderEditableGrid(container, matrix, onValidChange) {
    container.innerHTML = "";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const input = document.createElement("input");
        input.type = "text";
        input.inputMode = "numeric";
        input.maxLength = 1;
        input.className = "tile-input";
        input.dataset.row = String(r);
        input.dataset.col = String(c);

        const val = matrix[r][c];
        input.value = val === 0 ? "" : String(val);
        input.placeholder = "0";
        if (val === 0) input.classList.add("blank");

        input.addEventListener("focus", () => input.select());
        input.addEventListener("input", () => {
          input.value = input.value.replace(/[^0-9]/g, "").slice(-1);
          const n = input.value === "" ? 0 : Number(input.value);
          input.classList.toggle("blank", n === 0);
          validateGridInputs(container);
          const check = readGrid(container);
          if (check.valid) onValidChange(check.matrix);
        });

        container.appendChild(input);
      }
    }
  }

  function validateGridInputs(container) {
    const inputs = Array.from(container.querySelectorAll(".tile-input"));
    const counts = new Map();
    inputs.forEach((inp) => {
      const v = inp.value === "" ? 0 : Number(inp.value);
      counts.set(v, (counts.get(v) || 0) + 1);
    });
    inputs.forEach((inp) => {
      const v = inp.value === "" ? 0 : Number(inp.value);
      inp.classList.toggle("invalid", v < 0 || v > 8 || (counts.get(v) || 0) > 1);
    });
  }

  function readGrid(container) {
    const inputs = Array.from(container.querySelectorAll(".tile-input"));
    const matrix = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const counts = new Map();

    for (const inp of inputs) {
      const r = Number(inp.dataset.row);
      const c = Number(inp.dataset.col);
      const raw = inp.value.trim();
      if (raw !== "" && !/^[0-8]$/.test(raw)) {
        return { valid: false, message: "Enter each number from 0 to 8 exactly once." };
      }
      const n = raw === "" ? 0 : Number(raw);
      matrix[r][c] = n;
      counts.set(n, (counts.get(n) || 0) + 1);
    }

    for (let d = 0; d <= 8; d++) {
      if ((counts.get(d) || 0) !== 1) {
        return { valid: false, message: "Enter each number from 0 to 8 exactly once." };
      }
    }

    return { valid: true, matrix };
  }

  /* --------------------------------------------------------------------------
     Backend Actions: Move Blank, Solve, Shuffle
     -------------------------------------------------------------------------- */

  async function performBlankMove(direction) {
    if (state.busy || state.mode !== "move") return;
    stopPlay();
    state.busy = true;

    try {
      const res = await fetch("/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: state.initial, direction }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== "ok") {
        setStatus("warning", data.message || "Invalid move.");
        return;
      }

      state.initial = data.state;
      clearOutput();
      if (matricesEqual(state.initial, state.goal)) {
        setStatus("success", "Great! You reached the Goal Puzzle by moving the blank tile.");
      } else {
        setStatus("info", `Moved blank ${direction} (tile ${data.moved_tile} slid into place).`);
      }
    } catch (_err) {
      setStatus("error", "Could not connect to Flask server.");
    } finally {
      state.busy = false;
      renderInitialBoard();
    }
  }

  async function handleSolve() {
    if (state.busy) return;
    stopPlay();

    // If user is editing initial grid, validate inputs first
    if (state.mode === "edit") {
      const checkInit = readGrid(dom.initialBoard);
      if (!checkInit.valid) {
        validateGridInputs(dom.initialBoard);
        setStatus("error", `Initial Puzzle: ${checkInit.message}`);
        return;
      }
      state.initial = checkInit.matrix;
    }

    const checkGoal = readGrid(dom.goalBoard);
    if (!checkGoal.valid) {
      validateGridInputs(dom.goalBoard);
      setStatus("error", `Goal Puzzle: ${checkGoal.message}`);
      return;
    }
    state.goal = checkGoal.matrix;

    state.busy = true;
    dom.solveBtn.disabled = true;
    dom.solveBtn.textContent = "Solving...";
    setStatus("info", "Searching for the solution...");

    try {
      const res = await fetch("/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initial: state.initial,
          goal: state.goal,
          algorithm: state.algorithm,
        }),
      });
      const data = await res.json();

      if (!res.ok || data.status !== "solved") {
        clearOutput();
        if (data.error_type === "unsolvable") {
          setStatus(
            "warning",
            `${data.message} (Initial inversions: ${data.initial_inversions}, Goal inversions: ${data.goal_inversions})`
          );
        } else {
          setStatus("error", data.message || "Could not solve puzzle.");
        }
        return;
      }

      state.solution = data;
      renderOutput(data);
      setStatus("success", data.message);
      document.getElementById("output").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (_err) {
      setStatus("error", "Could not connect to Flask server. Make sure app.py is running.");
    } finally {
      state.busy = false;
      dom.solveBtn.disabled = false;
      dom.solveBtn.textContent = "Solve Puzzle";
      renderInitialBoard();
    }
  }

  async function handleShuffle() {
    if (state.busy) return;
    stopPlay();
    state.busy = true;
    try {
      const res = await fetch("/shuffle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: state.goal }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== "ok") throw new Error("Shuffle failed");
      state.initial = data.initial_state;
      clearOutput();
      setStatus("info", "Shuffled to a simple solvable puzzle. Try solving it or move the blank tile!");
    } catch (_err) {
      setStatus("error", "Could not shuffle puzzle. Check that the server is running.");
    } finally {
      state.busy = false;
      renderInitialBoard();
    }
  }

  function handleReset() {
    stopPlay();
    state.initial = clone(DEFAULT_INITIAL);
    state.goal = clone(DEFAULT_GOAL);
    state.mode = "move";
    updateModeButtons();
    renderInitialBoard();
    renderGoalBoard();
    clearOutput();
    setStatus("info", "Reset to the simple default configuration. Move the blank tile or click Solve Puzzle.");
  }

  /* --------------------------------------------------------------------------
     Render Expected Output: Initial -> Intermediate -> Final Solved
     -------------------------------------------------------------------------- */

  function createStateCard(step, index, total) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "state-card";
    btn.dataset.step = String(index);

    if (index === 0) btn.classList.add("is-initial");
    if (index === total - 1) btn.classList.add("is-goal");

    const head = document.createElement("div");
    head.className = "state-card-head";

    const label = document.createElement("span");
    label.textContent = index === 0 ? "Start" : index === total - 1 ? "Goal" : `Step ${index}`;

    const hBadge = document.createElement("span");
    hBadge.textContent = `h=${step.heuristic}`;

    head.appendChild(label);
    head.appendChild(hBadge);

    const grid = document.createElement("div");
    grid.className = "mini-grid";
    const movedTile = step.move ? step.move.moved_tile : null;

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const val = step.state[r][c];
        const cell = document.createElement("div");
        cell.className = "mini-cell";
        if (val === 0) {
          cell.classList.add("blank");
        } else {
          cell.textContent = String(val);
          if (val === movedTile) cell.classList.add("moved");
        }
        grid.appendChild(cell);
      }
    }

    const meta = document.createElement("div");
    meta.className = "state-card-meta";
    meta.textContent = step.move ? `Blank ${step.move.direction}` : index === 0 && total === 1 ? "Already solved" : "Initial";

    btn.appendChild(head);
    btn.appendChild(grid);
    btn.appendChild(meta);

    btn.addEventListener("click", () => {
      stopPlay();
      setActiveStep(index);
    });

    return btn;
  }

  function renderOutput(data) {
    dom.outAlgo.textContent = data.algorithm;
    dom.outMoves.textContent = String(data.total_moves);
    dom.outExplored.textContent = String(data.states_explored);
    dom.outHeuristic.textContent = `h = ${data.initial_heuristic}`;
    dom.outTime.textContent = data.execution_time;

    dom.initialOutput.innerHTML = "";
    dom.intermediateOutput.innerHTML = "";
    dom.finalOutput.innerHTML = "";

    const steps = data.steps;
    const total = steps.length;

    // 1. Initial Puzzle
    dom.initialOutput.appendChild(createStateCard(steps[0], 0, total));

    // 2. Intermediate States
    const mids = steps.slice(1, -1);
    dom.intermediateLabel.textContent = `Intermediate States (${mids.length})`;
    if (mids.length === 0) {
      const note = document.createElement("div");
      note.className = "no-mid";
      note.textContent = total === 1 ? "No moves needed." : "Solved in 1 direct move.";
      dom.intermediateOutput.appendChild(note);
    } else {
      mids.forEach((step, idx) => {
        dom.intermediateOutput.appendChild(createStateCard(step, idx + 1, total));
      });
    }

    // 3. Final Solved Puzzle
    const lastIdx = total - 1;
    dom.finalOutput.appendChild(createStateCard(steps[lastIdx], lastIdx, total));

    dom.emptyOutput.hidden = true;
    dom.outputSections.hidden = false;
    dom.playbackBar.hidden = false;

    setActiveStep(0);
  }

  function setActiveStep(index) {
    if (!state.solution) return;
    const lastIdx = state.solution.steps.length - 1;
    const clamped = Math.max(0, Math.min(index, lastIdx));
    state.activeStep = clamped;

    const step = state.solution.steps[clamped];
    dom.outputSections.querySelectorAll(".state-card").forEach((card) => {
      card.classList.toggle("is-active", Number(card.dataset.step) === clamped);
    });

    dom.playbackInfo.textContent = step.move
      ? `Step ${clamped} of ${lastIdx} — Blank ${step.move.direction} (h = ${step.heuristic})`
      : clamped === lastIdx
        ? `Goal Reached! (h = 0)`
        : `Step 0 of ${lastIdx} — Initial Puzzle (h = ${step.heuristic})`;

    dom.prevStepBtn.disabled = clamped <= 0;
    dom.nextStepBtn.disabled = clamped >= lastIdx;
    dom.playBtn.disabled = lastIdx === 0;
  }

  function clearOutput() {
    stopPlay();
    state.solution = null;
    dom.emptyOutput.hidden = false;
    dom.outputSections.hidden = true;
    dom.playbackBar.hidden = true;
    dom.outMoves.textContent = "—";
    dom.outExplored.textContent = "—";
    dom.outHeuristic.textContent = "—";
    dom.outTime.textContent = "—";
  }

  function togglePlay() {
    if (!state.solution || state.solution.total_moves === 0) return;
    if (state.playTimer !== null) {
      stopPlay();
      return;
    }

    if (state.activeStep >= state.solution.steps.length - 1) {
      setActiveStep(0);
    }

    dom.playBtn.textContent = "Pause";
    state.playTimer = window.setInterval(() => {
      if (!state.solution || state.activeStep >= state.solution.steps.length - 1) {
        stopPlay();
        return;
      }
      setActiveStep(state.activeStep + 1);
    }, 800);
  }

  function stopPlay() {
    if (state.playTimer !== null) {
      window.clearInterval(state.playTimer);
      state.playTimer = null;
    }
    dom.playBtn.textContent = "Play";
  }

  function updateModeButtons() {
    dom.modeMoveBtn.classList.toggle("active", state.mode === "move");
    dom.modeEditBtn.classList.toggle("active", state.mode === "edit");
  }

  function bindEvents() {
    dom.modeMoveBtn.addEventListener("click", () => {
      if (state.mode === "move") return;
      const check = readGrid(dom.initialBoard);
      if (!check.valid) {
        validateGridInputs(dom.initialBoard);
        setStatus("error", `Initial Puzzle: ${check.message}`);
        return;
      }
      state.initial = check.matrix;
      state.mode = "move";
      updateModeButtons();
      renderInitialBoard();
      setStatus("info", "Move mode active. Click any tile beside the blank or use the arrow buttons.");
    });

    dom.modeEditBtn.addEventListener("click", () => {
      state.mode = "edit";
      updateModeButtons();
      renderInitialBoard();
      setStatus("info", "Edit mode active. Type digits 0–8 once each in the Initial Puzzle.");
    });

    Object.entries(dom.dirBtns).forEach(([dir, btn]) => {
      btn.addEventListener("click", () => performBlankMove(dir));
    });

    dom.algoBfsBtn.addEventListener("click", () => {
      state.algorithm = "bfs";
      dom.algoBfsBtn.classList.add("active");
      dom.algoHeuristicBtn.classList.remove("active");
      dom.outAlgo.textContent = "Breadth-First Search (BFS)";
    });

    dom.algoHeuristicBtn.addEventListener("click", () => {
      state.algorithm = "heuristic";
      dom.algoHeuristicBtn.classList.add("active");
      dom.algoBfsBtn.classList.remove("active");
      dom.outAlgo.textContent = "Heuristic Search (A*)";
    });

    dom.solveBtn.addEventListener("click", handleSolve);
    dom.shuffleBtn.addEventListener("click", handleShuffle);
    dom.resetBtn.addEventListener("click", handleReset);

    dom.prevStepBtn.addEventListener("click", () => {
      stopPlay();
      setActiveStep(state.activeStep - 1);
    });
    dom.nextStepBtn.addEventListener("click", () => {
      stopPlay();
      setActiveStep(state.activeStep + 1);
    });
    dom.playBtn.addEventListener("click", togglePlay);
  }

  // Initialize
  renderInitialBoard();
  renderGoalBoard();
  bindEvents();
})();
