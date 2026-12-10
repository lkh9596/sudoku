const DIFFICULTIES = {
    easy: { label: '쉬움', buttonClass: 'btn-success', removals: [34, 35], grade: 1 },
    medium: { label: '보통', buttonClass: 'btn-warning', removals: [44, 45], grade: 1 },
    hard: { label: '어려움', buttonClass: 'btn-danger', removals: [54, 55], grade: 2 },
    expert: { label: '매우 어려움', buttonClass: 'btn-dark', removals: [54, 55], grade: 3 }
};
const STORAGE_KEY = 'sudoku-game';
const GENERATION_BUDGET_MS = 2000;
const ALL_DIGITS = 0x1ff;
const BIT_COUNTS = new Uint8Array(512);
for (let mask = 1; mask <= ALL_DIGITS; mask++) {
    BIT_COUNTS[mask] = BIT_COUNTS[mask >> 1] + (mask & 1);
}
const ROW = Array.from({ length: 81 }, (_, i) => Math.floor(i / 9));
const COL = Array.from({ length: 81 }, (_, i) => i % 9);
const BOX = ROW.map((r, i) => Math.floor(r / 3) * 3 + Math.floor(COL[i] / 3));
const UNITS = Array.from({ length: 27 }, (_, unit) =>
    ROW.map((_, i) => i).filter(i =>
        unit < 9 ? ROW[i] === unit : unit < 18 ? COL[i] === unit - 9 : BOX[i] === unit - 18
    )
);
const PEERS = ROW.map((r, i) => Array.from(new Set([
    ...UNITS[r], ...UNITS[9 + COL[i]], ...UNITS[18 + BOX[i]]
])).filter(peer => peer !== i));
let currentGame = null;
let generating = false;

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function digitForBit(bit) {
    return 32 - Math.clz32(bit);
}

function createSearchState(board) {
    const state = {
        cells: board.flat(), empty: [],
        rows: new Uint16Array(9), cols: new Uint16Array(9), boxes: new Uint16Array(9)
    };
    for (let i = 0; i < 81; i++) {
        const value = state.cells[i];
        if (value === 0) {
            state.empty.push(i);
            continue;
        }
        const bit = 1 << (value - 1);
        if ((state.rows[ROW[i]] | state.cols[COL[i]] | state.boxes[BOX[i]]) & bit) return null;
        state.rows[ROW[i]] |= bit;
        state.cols[COL[i]] |= bit;
        state.boxes[BOX[i]] |= bit;
    }
    return state;
}

// Both searches keep occupied digits in masks and share the same MRV selection.
function findBestEmpty(state, depth) {
    let position = depth;
    let candidates = 0;
    let minimum = 10;
    for (let p = depth; p < state.empty.length; p++) {
        const i = state.empty[p];
        const mask = ALL_DIGITS & ~(state.rows[ROW[i]] | state.cols[COL[i]] | state.boxes[BOX[i]]);
        const count = BIT_COUNTS[mask];
        if (count < minimum) {
            minimum = count;
            position = p;
            candidates = mask;
            if (count <= 1) break;
        }
    }
    return { position, candidates };
}

function fillBoard(board) {
    const state = createSearchState(board);
    if (!state) return false;

    function search(depth) {
        if (depth === state.empty.length) return true;
        const { position, candidates } = findBestEmpty(state, depth);
        const choices = [];
        for (let mask = candidates; mask; mask &= mask - 1) choices.push(mask & -mask);
        shuffle(choices);
        [state.empty[depth], state.empty[position]] = [state.empty[position], state.empty[depth]];
        const i = state.empty[depth];
        for (const bit of choices) {
            state.cells[i] = digitForBit(bit);
            state.rows[ROW[i]] |= bit;
            state.cols[COL[i]] |= bit;
            state.boxes[BOX[i]] |= bit;
            if (search(depth + 1)) return true;
            state.rows[ROW[i]] ^= bit;
            state.cols[COL[i]] ^= bit;
            state.boxes[BOX[i]] ^= bit;
        }
        state.cells[i] = 0;
        [state.empty[depth], state.empty[position]] = [state.empty[position], state.empty[depth]];
        return false;
    }

    if (!search(0)) return false;
    for (let r = 0; r < 9; r++) board[r] = state.cells.slice(r * 9, r * 9 + 9);
    return true;
}

function countSolutions(board, limit = 2) {
    const state = createSearchState(board);
    if (!state) return 0;

    function search(depth, remaining) {
        if (depth === state.empty.length) return 1;
        const { position, candidates } = findBestEmpty(state, depth);
        [state.empty[depth], state.empty[position]] = [state.empty[position], state.empty[depth]];
        const i = state.empty[depth];
        let count = 0;
        for (let mask = candidates; mask; mask &= mask - 1) {
            const bit = mask & -mask;
            state.rows[ROW[i]] |= bit;
            state.cols[COL[i]] |= bit;
            state.boxes[BOX[i]] |= bit;
            count += search(depth + 1, remaining - count);
            state.rows[ROW[i]] ^= bit;
            state.cols[COL[i]] ^= bit;
            state.boxes[BOX[i]] ^= bit;
            if (count >= remaining) break;
        }
        [state.empty[depth], state.empty[position]] = [state.empty[position], state.empty[depth]];
        return count;
    }

    return search(0, limit);
}

function unfillBalancedUniqueSymmetric(board, target, {
    minRowClues = 1, minColClues = 1, minBoxClues = 1
} = {}) {
    const rows = Array(9).fill(9);
    const cols = Array(9).fill(9);
    const boxes = Array(9).fill(9);
    let removed = 0;

    function change(i, value, delta) {
        board[ROW[i]][COL[i]] = value;
        rows[ROW[i]] += delta;
        cols[COL[i]] += delta;
        boxes[BOX[i]] += delta;
    }

    if (target % 2 === 1) {
        change(40, 0, -1);
        removed++;
    }

    // Each mirrored pair appears once; the center is never a loop candidate.
    const candidates = shuffle(Array.from({ length: 40 }, (_, i) => i));
    const density = i => rows[ROW[i]] + cols[COL[i]] + boxes[BOX[i]];
    candidates.sort((a, b) => density(b) + density(80 - b) - density(a) - density(80 - a));
    for (const first of candidates) {
        if (removed === target) break;
        const second = 80 - first;
        const v1 = board[ROW[first]][COL[first]];
        const v2 = board[ROW[second]][COL[second]];
        change(first, 0, -1);
        change(second, 0, -1);

        // Check AFTER both removals, including pairs sharing a row, column or box.
        const balanced = [first, second].every(i =>
            rows[ROW[i]] >= minRowClues && cols[COL[i]] >= minColClues && boxes[BOX[i]] >= minBoxClues
        );
        if (balanced && countSolutions(board) === 1) {
            removed += 2;
        } else {
            change(first, v1, 1);
            change(second, v2, 1);
        }
    }
    return removed === target;
}

// Keep candidate eliminations between rounds: recomputing them would undo tier 2.
function createGradingState(board) {
    const search = createSearchState(board);
    if (!search) throw new Error('Invalid puzzle');
    return {
        cells: search.cells,
        candidates: search.cells.map((value, i) => value ? 0 :
            ALL_DIGITS & ~(search.rows[ROW[i]] | search.cols[COL[i]] | search.boxes[BOX[i]]))
    };
}

function placeGradedDigit(state, i, bit) {
    if (!bit || !(state.candidates[i] & bit)) throw new Error('Contradictory candidates');
    state.cells[i] = digitForBit(bit);
    state.candidates[i] = 0;
    for (const peer of PEERS[i]) {
        if (!state.cells[peer]) {
            state.candidates[peer] &= ~bit;
            if (!state.candidates[peer]) throw new Error('Contradictory candidates');
        }
    }
}

function runBasicTechniques(state) {
    let changed;
    do {
        changed = false;
        for (let i = 0; i < 81; i++) {
            if (!state.cells[i] && BIT_COUNTS[state.candidates[i]] === 1) {
                placeGradedDigit(state, i, state.candidates[i]);
                changed = true;
            }
        }
        for (const unit of UNITS) {
            for (let bit = 1; bit <= ALL_DIGITS; bit <<= 1) {
                let only = -1;
                for (const i of unit) {
                    if (state.candidates[i] & bit) {
                        if (only !== -1) {
                            only = -2;
                            break;
                        }
                        only = i;
                    }
                }
                if (only >= 0) {
                    placeGradedDigit(state, only, bit);
                    changed = true;
                }
            }
        }
    } while (changed);
    return state.cells.every(value => value !== 0);
}

function eliminateTierTwo(state) {
    let changed = false;
    function eliminate(i, mask) {
        if (state.candidates[i] & mask) {
            state.candidates[i] &= ~mask;
            if (!state.candidates[i]) throw new Error('Contradictory candidates');
            changed = true;
        }
    }

    for (let u = 0; u < UNITS.length; u++) {
        const unit = UNITS[u];
        for (let bit = 1; bit <= ALL_DIGITS; bit <<= 1) {
            const positions = unit.filter(i => state.candidates[i] & bit);
            if (positions.length < 2) continue;
            const first = positions[0];
            if (u >= 18) {
                // Pointing: candidates in a box share a row or column.
                if (positions.every(i => ROW[i] === ROW[first])) {
                    for (const i of UNITS[ROW[first]]) if (BOX[i] !== u - 18) eliminate(i, bit);
                }
                if (positions.every(i => COL[i] === COL[first])) {
                    for (const i of UNITS[9 + COL[first]]) if (BOX[i] !== u - 18) eliminate(i, bit);
                }
            } else if (positions.every(i => BOX[i] === BOX[first])) {
                // Claiming: candidates in a row or column share a box.
                for (const i of UNITS[18 + BOX[first]]) {
                    if (u < 9 ? ROW[i] !== u : COL[i] !== u - 9) eliminate(i, bit);
                }
            }
        }

        for (let p = 0; p < unit.length; p++) {
            const first = unit[p];
            const mask = state.candidates[first];
            if (BIT_COUNTS[mask] !== 2) continue;
            const pair = unit.filter(i => state.candidates[i] === mask);
            if (pair.length === 2) {
                for (const i of unit) if (!pair.includes(i)) eliminate(i, mask);
            }
        }
    }
    return changed;
}

function gradePuzzle(board) {
    const state = createGradingState(board);
    let highestTier = 1;
    while (!runBasicTechniques(state)) {
        if (!eliminateTierTwo(state)) return 3;
        highestTier = 2;
    }
    return highestTier;
}

function generateSudoku(difficulty) {
    if (!Object.prototype.hasOwnProperty.call(DIFFICULTIES, difficulty)) throw new Error(`Unknown difficulty: ${difficulty}`);
    const level = DIFFICULTIES[difficulty];
    const target = level.removals[Math.floor(Math.random() * level.removals.length)];
    const deadline = performance.now() + GENERATION_BUDGET_MS;
    let lastGenerated = null;
    let lastAdvanced = null;
    let attempts = 0;

    do {
        const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
        fillBoard(solution);
        const puzzle = solution.map(row => row.slice());
        const reachedTarget = unfillBalancedUniqueSymmetric(puzzle, target);
        const grade = gradePuzzle(puzzle);
        attempts++;
        const generated = { puzzle, solution, grade, capped: false, attempts };
        lastGenerated = generated;
        if (grade >= 2) lastAdvanced = generated;
        if (reachedTarget && grade === level.grade) return generated;
    } while (performance.now() < deadline);

    // Retain the matching solution from the same attempt, including on timeout.
    const fallback = lastAdvanced || lastGenerated;
    return { ...fallback, capped: true, attempts };
}

function isBoard(board) {
    return Array.isArray(board) && board.length === 9 && board.every(row =>
        Array.isArray(row) && row.length === 9 && row.every(value => Number.isInteger(value) && value >= 0 && value <= 9)
    );
}

// The browser's mode preference is stored separately from the saved game.
const MODE_KEY = 'sudoku-mode';
const MODES = { paper: '종이에 풀기', play: '화면에서 풀기' };
const MAX_HISTORY = 100;
let generationFailed = false;
let mode = 'paper';
// Selection, undo history, and check marks reset on reload.
let selected = -1;
let history = [];
// Per-cell bitmasks of checked wrong digits. A new game or wipe starts with empty masks.
let wrongMarks = new Uint16Array(81);

function isValidGame(game) {
    if (!game || !Object.prototype.hasOwnProperty.call(DIFFICULTIES, game.difficulty) ||
        typeof game.showingAnswer !== 'boolean' || !isBoard(game.puzzle) || !isBoard(game.solution)) return false;
    if (game.solution.some(row => row.includes(0)) || !createSearchState(game.solution)) return false;
    return game.puzzle.every((row, r) => row.every((value, c) => value === 0 || value === game.solution[r][c]));
}

// The three-key format used in d62a216 omitted the level. That version displayed Hard after a reload.
// Carry an in-progress puzzle over once to keep it across the update.
function migrateLegacyGame() {
    const game = {
        difficulty: 'hard',
        puzzle: JSON.parse(localStorage.getItem('sudoku-puzzle')),
        solution: JSON.parse(localStorage.getItem('sudoku-solution-key')),
        showingAnswer: localStorage.getItem('sudoku-solution') !== null
    };
    if (!isValidGame(game)) return null;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    ['sudoku-puzzle', 'sudoku-solution-key', 'sudoku-solution'].forEach(key => localStorage.removeItem(key));
    return game;
}

function emptyGrid() {
    return Array.from({ length: 9 }, () => Array(9).fill(0));
}

function copyGrid(grid) {
    return grid.map(row => row.slice());
}

function withPlayState(game) {
    const { difficulty, puzzle, solution, showingAnswer, entries } = game;
    const entriesValid = isBoard(entries) &&
        entries.every((row, r) => row.every((value, c) => value === 0 || puzzle[r][c] === 0));
    // Keep the puzzle when entries are missing or invalid and discard unrecognized fields.
    return { difficulty, puzzle, solution, showingAnswer, entries: entriesValid ? entries : emptyGrid() };
}

function restoreGame() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        const game = isValidGame(saved) ? saved : migrateLegacyGame();
        return game && withPlayState(game);
    } catch {
        return null;
    }
}

function saveGame() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(currentGame));
    } catch {
        // Storage can be blocked or full; the current game remains usable.
    }
}

function loadMode() {
    try {
        return localStorage.getItem(MODE_KEY) === 'play' ? 'play' : 'paper';
    } catch {
        return 'paper';
    }
}

function saveMode() {
    try {
        localStorage.setItem(MODE_KEY, mode);
    } catch {
        // The mode still applies while this page stays open.
    }
}

function cellValue(i) {
    return currentGame.puzzle[ROW[i]][COL[i]] || currentGame.entries[ROW[i]][COL[i]];
}

function isSolved() {
    return ROW.every((r, i) => cellValue(i) === currentGame.solution[r][COL[i]]);
}

function hasEntries() {
    return currentGame !== null && currentGame.entries.some(row => row.some(Boolean));
}

// Show a frame when the cell's current digit matches a recorded check result.
function isMarked(i) {
    const entry = currentGame.entries[ROW[i]][COL[i]];
    return entry !== 0 && (wrongMarks[i] & (1 << (entry - 1))) !== 0;
}

// A clash is a repeated digit in a row, column, or box.
function findConflicts() {
    const conflicts = new Set();
    for (const unit of UNITS) {
        const seen = new Map();
        for (const i of unit) {
            const value = cellValue(i);
            if (!value) continue;
            if (seen.has(value)) {
                conflicts.add(i);
                conflicts.add(seen.get(value));
            } else {
                seen.set(value, i);
            }
        }
    }
    return conflicts;
}

function playState() {
    const counts = Array(10).fill(0);
    let marked = 0;
    for (let i = 0; i < 81; i++) {
        counts[cellValue(i)]++;
        if (isMarked(i)) marked++;
    }
    return { conflicts: findConflicts(), counts, full: counts[0] === 0, marked, solved: isSolved() };
}

function renderBoard(play) {
    const table = document.getElementById('sudoku-board');
    while (table.firstChild) {
        table.removeChild(table.firstChild);
    }
    const { puzzle, solution, entries, showingAnswer } = currentGame;
    const board = showingAnswer ? solution : puzzle;
    const selectedValue = play && selected >= 0 ? cellValue(selected) : 0;
    let hasWrongEntries = false;
    for (let r = 0; r < 9; r++) {
        const row = table.insertRow();
        for (let c = 0; c < 9; c++) {
            const i = r * 9 + c;
            const cell = row.insertCell();
            cell.dataset.index = i;
            if (!play) {
                cell.textContent = board[r][c] || '';
                if (puzzle[r][c]) cell.className = 'clue';
                else if (board[r][c]) cell.className = 'answer';
                if (mode === 'play' && showingAnswer && entries[r][c] && entries[r][c] !== solution[r][c]) {
                    cell.classList.add('wrong');
                    hasWrongEntries = true;
                }
                continue;
            }
            const value = cellValue(i);
            if (puzzle[r][c]) cell.classList.add('clue');
            else if (value) cell.classList.add('entry');
            if (i === selected) {
                cell.classList.add('selected');
            } else if (selected >= 0) {
                if (value && value === selectedValue) cell.classList.add('same-digit');
                else if (r === ROW[selected] || c === COL[selected] || BOX[i] === BOX[selected]) cell.classList.add('related');
            }
            if (entries[r][c] && play.conflicts.has(i)) cell.classList.add('conflict');
            if (isMarked(i)) cell.classList.add('marked');
            if (value) cell.textContent = value;
        }
    }
    return hasWrongEntries;
}

function statusText(play, hasWrongEntries) {
    if (generating) return '퍼즐을 만드는 중...';
    if (generationFailed) return '퍼즐을 만들지 못했습니다. 다시 시도해 주세요.';
    if (play && play.solved) return '축하합니다! 퍼즐을 완성했습니다.';
    if (play && play.marked) return `빨간 테두리 칸의 숫자 ${play.marked}개가 틀렸습니다.`;
    if (play && play.full) return '가로줄, 세로줄 또는 3×3 칸에 겹치는 숫자가 있습니다. 빨간색 숫자를 확인해 주세요.';
    if (hasWrongEntries) return '분홍색 칸은 입력한 숫자가 정답과 다른 칸입니다.';
    return '';
}

function showStatus(text) {
    document.getElementById('generation-status').textContent = text;
}

function renderControls(play, hasWrongEntries) {
    document.body.classList.toggle('mode-play', mode === 'play');
    for (const id of Object.keys(MODES)) {
        const button = document.getElementById(`mode-${id}`);
        const active = id === mode;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
        button.disabled = generating;
    }
    document.getElementById('level-text').textContent =
        currentGame ? `난이도: ${DIFFICULTIES[currentGame.difficulty].label}` : '';
    document.getElementById('new-game').disabled = generating;
    const answerButton = document.getElementById('show-answer');
    if (currentGame) {
        const revealLabel = mode === 'play' ? '정답 보기' : '정답 확인';
        answerButton.textContent = currentGame.showingAnswer ? '문제 보기' : revealLabel;
        answerButton.setAttribute('aria-pressed', String(currentGame.showingAnswer));
    }
    answerButton.disabled = generating;

    const pad = document.getElementById('play-controls');
    pad.hidden = mode !== 'play' || !currentGame;
    pad.classList.toggle('answer-view', currentGame?.showingAnswer === true);
    if (play) {
        const locked = generating || play.solved;
        for (let n = 1; n <= 9; n++) {
            const button = document.getElementById(`digit-${n}`);
            button.disabled = locked;
            button.classList.toggle('done', play.counts[n] >= 9);
        }
        document.getElementById('erase').disabled = locked;
        document.getElementById('check').disabled = locked;
        document.getElementById('hint').disabled = locked;
        document.getElementById('clear').disabled = locked || !hasEntries();
        document.getElementById('undo').disabled = locked || history.length === 0;
    }
    showStatus(statusText(play, hasWrongEntries));
}

function render() {
    const play = mode === 'play' && currentGame && !currentGame.showingAnswer ? playState() : null;
    const hasWrongEntries = currentGame && renderBoard(play);
    renderControls(play, hasWrongEntries);
    return play;
}

function canPlay() {
    return mode === 'play' && !generating && currentGame !== null && !currentGame.showingAnswer && !isChooserOpen();
}

function recordHistory(marks) {
    history.push({ entries: copyGrid(currentGame.entries), selected, wrongMarks: marks });
    if (history.length > MAX_HISTORY) history.shift();
}

function commit() {
    saveGame();
    return render();
}

function canEditSelectedCell() {
    if (!canPlay() || isSolved()) return false;
    if (selected < 0) {
        showStatus('먼저 칸을 선택하세요.');
        return false;
    }
    if (currentGame.puzzle[ROW[selected]][COL[selected]]) {
        showStatus('처음부터 주어진 숫자는 바꿀 수 없습니다.');
        return false;
    }
    return true;
}

function setSelectedDigit(value) {
    if (!canEditSelectedCell()) return;
    const r = ROW[selected];
    const c = COL[selected];
    if (currentGame.entries[r][c] === value) return;
    recordHistory();
    currentGame.entries[r][c] = value;
    commit();
}

function undo() {
    if (!canPlay() || history.length === 0 || isSolved()) return;
    const previous = history.pop();
    currentGame.entries = previous.entries;
    selected = previous.selected;
    if (previous.wrongMarks) wrongMarks = previous.wrongMarks;
    commit();
}

function clearEntries() {
    if (!canPlay() || isSolved() || !hasEntries()) return;
    if (!confirm('입력한 숫자를 모두 지우시겠습니까?')) return;
    // Keep the old marks with the wipe's undo entry. Later checks update a new array.
    recordHistory(wrongMarks);
    wrongMarks = new Uint16Array(81);
    currentGame.entries = emptyGrid();
    commit();
}

// 힌트 records an undo step before writing the solution digit. One 되돌리기 takes it back
// while it is the most recent edit, before a reload, and while the board is unsolved.
// 지우기 and 모두 지우기 can erase the hinted digit while the board is unsolved.
function giveHint() {
    if (!canEditSelectedCell()) return;
    const r = ROW[selected];
    const c = COL[selected];
    const answer = currentGame.solution[r][c];
    if (currentGame.entries[r][c] === answer) {
        showStatus('이 칸의 숫자는 이미 맞습니다.');
        return;
    }
    recordHistory();
    currentGame.entries[r][c] = answer;
    const play = commit();
    if (play.conflicts.has(selected)) {
        showStatus('힌트로 넣은 숫자는 맞습니다. 겹치는 다른 빨간색 숫자를 확인해 주세요.');
    }
}

// Record each wrong cell and digit pair when the player taps 틀린 곳 확인.
// The check examines every non-clue entry, typed or hinted.
function checkEntries() {
    if (!canPlay() || isSolved()) return;
    let found = false;
    for (let i = 0; i < 81; i++) {
        const entry = currentGame.entries[ROW[i]][COL[i]];
        if (entry && entry !== currentGame.solution[ROW[i]][COL[i]]) {
            wrongMarks[i] |= 1 << (entry - 1);
            found = true;
        }
    }
    render();
    if (!found) showStatus('입력한 숫자 중 틀린 것이 없습니다.');
}

function moveSelection(rowStep, colStep) {
    if (selected < 0) {
        selected = 0;
    } else {
        const r = Math.min(8, Math.max(0, ROW[selected] + rowStep));
        const c = Math.min(8, Math.max(0, COL[selected] + colStep));
        selected = r * 9 + c;
    }
    render();
}

function setMode(next) {
    if (generating || next === mode) return;
    mode = next;
    selected = -1;
    saveMode();
    render();
}

function setGenerating(value) {
    generating = value;
    if (value) generationFailed = false;
    document.getElementById('sudoku-board').setAttribute('aria-busy', String(value));
    render();
}

function initSudoku(difficulty) {
    if (generating) return;
    setGenerating(true);
    // Give the status and disabled buttons a paint before synchronous generation.
    requestAnimationFrame(() => setTimeout(() => {
        try {
            const { puzzle, solution } = generateSudoku(difficulty);
            currentGame = { difficulty, puzzle, solution, showingAnswer: false, entries: emptyGrid() };
            selected = -1;
            history = [];
            wrongMarks = new Uint16Array(81);
            saveGame();
        } catch {
            generationFailed = true;
        } finally {
            setGenerating(false);
        }
    }, 0));
}

function createButton(id, label, className, onClick) {
    const button = document.createElement('button');
    button.id = id;
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
}

// The level chooser is a modal <dialog>. Without showModal (iOS Safari before 15.4) the same element
// opens through its open attribute; styles.css draws both cases as the same full-screen overlay.
function chooserDialog() {
    return document.getElementById('new-game-dialog');
}

function isChooserOpen() {
    const dialog = chooserDialog();
    return dialog !== null && dialog.hasAttribute('open');
}

let chooserTap = null;

function rememberChooserTap(event) {
    if (event.type !== 'click' || event.detail === 0) {
        chooserTap = null;
        return;
    }
    const cancelBounds = event.currentTarget.id === 'new-game-cancel'
        ? event.currentTarget.getBoundingClientRect()
        : null;
    const duration = event.currentTarget.id === 'new-game-dialog' ? 600 : 300;
    chooserTap = { time: event.timeStamp, x: event.clientX, y: event.clientY, cancelBounds, duration };
}

function openChooser(event) {
    const dialog = chooserDialog();
    if (generating || dialog.hasAttribute('open')) return;
    for (const id of Object.keys(DIFFICULTIES)) {
        const button = document.getElementById(`new-game-${id}`);
        const active = currentGame?.difficulty === id;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    }
    rememberChooserTap(event);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
}

function closeChooser(event) {
    const dialog = chooserDialog();
    rememberChooserTap(event);
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
}

// Build 새 게임 in the row that held the level buttons, so a cached page can run this script.
function buildNewGame() {
    const row = document.getElementById('buttons');
    row.removeAttribute('aria-label');
    row.setAttribute('aria-labelledby', 'level-text new-game');
    const levelText = document.createElement('span');
    levelText.id = 'level-text';
    row.appendChild(levelText);
    row.appendChild(createButton('new-game', '새 게임', 'btn btn-dark', openChooser));

    const dialog = document.createElement('dialog');
    dialog.id = 'new-game-dialog';
    dialog.setAttribute('aria-labelledby', 'new-game-title');
    const panel = document.createElement('div');
    panel.className = 'new-game-panel';
    // Without panel autofocus, showModal() focuses 쉬움 and Bootstrap's :focus rule paints its glow.
    // Safari matches :focus-visible for that initial focus, so the pointer-focus rule cannot hide it.
    panel.tabIndex = -1;
    panel.setAttribute('autofocus', '');
    const title = document.createElement('h2');
    title.id = 'new-game-title';
    title.textContent = '새 게임';
    const prompt = document.createElement('p');
    prompt.textContent = '난이도를 선택하세요';
    panel.append(title, prompt);
    for (const [id, level] of Object.entries(DIFFICULTIES)) {
        panel.appendChild(createButton(`new-game-${id}`, level.label, `btn ${level.buttonClass} new-game-level`, event => {
            closeChooser(event);
            const message = hasEntries()
                ? '새 게임을 시작하면 지금까지 입력한 숫자가 모두 지워집니다. 새 게임을 시작하시겠습니까?'
                : '새 게임을 시작하시겠습니까?';
            if (confirm(message)) initSudoku(id);
        }));
    }
    panel.appendChild(createButton('new-game-cancel', '취소', 'btn btn-outline-secondary', closeChooser));
    dialog.appendChild(panel);
    document.body.appendChild(dialog);

    // The dialog fills the screen, so a tap outside the panel lands on the dialog itself.
    dialog.addEventListener('click', event => {
        if (event.target === dialog) closeChooser(event);
    });
    // A pointer close via 취소 guards its former button area for 600 ms.
    // A pointer close on the dimmed area guards within 24 px of the tap for 600 ms.
    // Opening the chooser or picking a level guards within 24 px for 300 ms.
    // Keyboard clicks pass through the guard.
    document.addEventListener('click', event => {
        if (event.detail === 0 || !chooserTap) return;
        const { time, x, y, cancelBounds, duration } = chooserTap;
        const elapsed = event.timeStamp - time;
        if (cancelBounds) {
            if (elapsed > 600 || event.clientX < cancelBounds.left || event.clientX > cancelBounds.right ||
                event.clientY < cancelBounds.top || event.clientY > cancelBounds.bottom) return;
        } else if (elapsed >= duration || Math.hypot(event.clientX - x, event.clientY - y) > 24) {
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && isChooserOpen()) {
            event.preventDefault();
            closeChooser(event);
        }
    });
}

// Build the play controls from containers present in the original HTML so a cached page can run this script.
function buildPlayControls() {
    const modeSwitch = document.createElement('div');
    modeSwitch.id = 'mode-switch';
    const group = document.createElement('div');
    group.className = 'btn-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '풀이 방식');
    for (const [id, label] of Object.entries(MODES)) {
        group.appendChild(createButton(`mode-${id}`, label, 'btn btn-outline-secondary', () => setMode(id)));
    }
    modeSwitch.appendChild(group);
    document.getElementById('answer-button').after(modeSwitch);

    const pad = document.createElement('div');
    pad.id = 'play-controls';
    pad.hidden = true;
    for (let n = 1; n <= 9; n++) {
        pad.appendChild(createButton(`digit-${n}`, String(n), 'btn pad-digit', () => setSelectedDigit(n)));
    }
    pad.appendChild(createButton('erase', '지우기', 'btn', () => setSelectedDigit(0)));
    pad.appendChild(createButton('undo', '되돌리기', 'btn', undo));
    pad.appendChild(createButton('check', '틀린 곳 확인', 'btn pad-action', checkEntries));
    pad.appendChild(createButton('hint', '힌트', 'btn pad-action', giveHint));
    pad.appendChild(createButton('clear', '모두 지우기', 'btn pad-action', clearEntries));
    document.getElementById('generation-status').after(pad);

    // Restore the board status before the tapped button can show a new status message.
    pad.addEventListener('click', () => {
        if (canPlay()) showStatus(statusText(playState()));
    }, true);

    document.getElementById('sudoku-board').addEventListener('click', event => {
        const cell = event.target.closest('td');
        if (!cell || !canPlay()) return;
        selected = Number(cell.dataset.index);
        render();
    });

    document.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || !canPlay()) return;
        switch (event.key) {
        case 'ArrowUp': event.preventDefault(); moveSelection(-1, 0); break;
        case 'ArrowDown': event.preventDefault(); moveSelection(1, 0); break;
        case 'ArrowLeft': event.preventDefault(); moveSelection(0, -1); break;
        case 'ArrowRight': event.preventDefault(); moveSelection(0, 1); break;
        case 'Backspace':
        case 'Delete': event.preventDefault(); setSelectedDigit(0); break;
        default:
            if (/^[1-9]$/.test(event.key)) setSelectedDigit(Number(event.key));
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    buildNewGame();
    document.getElementById('show-answer').addEventListener('click', () => {
        if (generating || !currentGame) return;
        const message = mode === 'play' ? '정답 전체가 표시됩니다. 정답을 보시겠습니까?' : '정답을 확인하시겠습니까?';
        if (!currentGame.showingAnswer && !confirm(message)) return;
        currentGame.showingAnswer = !currentGame.showingAnswer;
        render();
        saveGame();
    });
    buildPlayControls();
    mode = loadMode();
    currentGame = restoreGame();
    render();
    if (!currentGame) initSudoku('hard');
});
