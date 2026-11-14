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

function isValidGame(game) {
    if (!game || !Object.prototype.hasOwnProperty.call(DIFFICULTIES, game.difficulty) ||
        typeof game.showingAnswer !== 'boolean' || !isBoard(game.puzzle) || !isBoard(game.solution)) return false;
    if (game.solution.some(row => row.includes(0)) || !createSearchState(game.solution)) return false;
    return game.puzzle.every((row, r) => row.every((value, c) => value === 0 || value === game.solution[r][c]));
}

// The previous version saved the puzzle under these keys and didn't record the level (it always showed hard).
// Carry an in-progress puzzle over once, so updating the page doesn't replace it.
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

function restoreGame() {
    try {
        const game = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return isValidGame(game) ? game : migrateLegacyGame();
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

function displaySudoku() {
    const table = document.getElementById('sudoku-board');
    while (table.firstChild) {
        table.removeChild(table.firstChild);
    }
    const board = currentGame.showingAnswer ? currentGame.solution : currentGame.puzzle;
    for (let r = 0; r < 9; r++) {
        const row = table.insertRow();
        for (let c = 0; c < 9; c++) {
            const cell = row.insertCell();
            cell.textContent = board[r][c] || '';
            if (currentGame.puzzle[r][c]) cell.className = 'clue';
            else if (board[r][c]) cell.className = 'answer';
        }
    }
    for (const id of Object.keys(DIFFICULTIES)) {
        const button = document.getElementById(id);
        const active = id === currentGame.difficulty;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    }
    const answerButton = document.getElementById('show-answer');
    answerButton.textContent = currentGame.showingAnswer ? '문제 보기' : '정답 확인';
    answerButton.setAttribute('aria-pressed', String(currentGame.showingAnswer));
}

function setGenerating(value) {
    generating = value;
    document.getElementById('generation-status').textContent = value ? '퍼즐을 만드는 중...' : '';
    document.getElementById('sudoku-board').setAttribute('aria-busy', String(value));
    document.querySelectorAll('button').forEach(button => { button.disabled = value; });
}

function initSudoku(difficulty) {
    if (generating) return;
    setGenerating(true);
    // Give the status and disabled buttons a paint before synchronous generation.
    requestAnimationFrame(() => setTimeout(() => {
        let failed = false;
        try {
            const { puzzle, solution } = generateSudoku(difficulty);
            currentGame = { difficulty, puzzle, solution, showingAnswer: false };
            displaySudoku();
            saveGame();
        } catch {
            failed = true;
        } finally {
            setGenerating(false);
            if (failed) document.getElementById('generation-status').textContent = '퍼즐을 만들지 못했습니다. 다시 시도해 주세요.';
        }
    }, 0));
}

document.addEventListener('DOMContentLoaded', () => {
    const buttons = document.getElementById('buttons');
    for (const [id, level] of Object.entries(DIFFICULTIES)) {
        const button = document.createElement('button');
        button.id = id;
        button.type = 'button';
        button.className = `btn ${level.buttonClass}`;
        button.textContent = level.label;
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
            if (!generating && confirm('새 게임을 시작하시겠습니까?')) initSudoku(id);
        });
        buttons.appendChild(button);
    }
    document.getElementById('show-answer').addEventListener('click', () => {
        if (generating || !currentGame) return;
        if (!currentGame.showingAnswer && !confirm('정답을 확인하시겠습니까?')) return;
        currentGame.showingAnswer = !currentGame.showingAnswer;
        displaySudoku();
        saveGame();
    });
    currentGame = restoreGame();
    if (currentGame) displaySudoku();
    else initSudoku('hard');
});
