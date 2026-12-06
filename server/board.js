const { LAYOUT } = require('./boardLayout');

function createBoard() {
  return {
    mainGrid: Array.from({ length: LAYOUT.rows }, () => Array(LAYOUT.columns).fill(false)),
    numberRowTop: Array(LAYOUT.columns).fill('blank'),
    numberRowBottom: Array(LAYOUT.columns).fill('blank'),
    exclaimRow: Array(LAYOUT.exclaimCount).fill(false),
    sideColumns: LAYOUT.sideColumnColors.map((color) => ({ color, five: 'blank', three: 'blank' }))
  };
}

// O (circled) is the first click, X the second - circling is what counts
// toward BONUS/A-O, so it's the more commonly wanted outcome.
const TRISTATE = ['blank', 'O', 'X'];
function cycleTristate(value) {
  const idx = TRISTATE.indexOf(value);
  return TRISTATE[(idx + 1) % TRISTATE.length];
}

// Applies a single click/edit to a player's board. Throws on malformed input.
// This intentionally does NOT validate game rules (which cells "should" be
// markable) - the app is a faithful digital scoresheet, not a rules referee.
function applyBoardUpdate(board, action) {
  const { section } = action;

  if (section === 'mainGrid') {
    const { row, col } = action;
    if (!Number.isInteger(row) || !Number.isInteger(col)) throw new Error('bad cell');
    if (row < 0 || row >= LAYOUT.rows || col < 0 || col >= LAYOUT.columns) throw new Error('out of range');
    board.mainGrid[row][col] = !board.mainGrid[row][col];
    return;
  }

  if (section === 'numberRowTop' || section === 'numberRowBottom') {
    const { col } = action;
    if (!Number.isInteger(col) || col < 0 || col >= LAYOUT.columns) throw new Error('out of range');
    board[section][col] = cycleTristate(board[section][col]);
    return;
  }

  if (section === 'exclaimRow') {
    const { index } = action;
    if (!Number.isInteger(index) || index < 0 || index >= LAYOUT.exclaimCount) throw new Error('out of range');
    board.exclaimRow[index] = !board.exclaimRow[index];
    return;
  }

  if (section === 'sideColumn') {
    const { colorIndex, column } = action;
    if (!Number.isInteger(colorIndex) || colorIndex < 0 || colorIndex >= board.sideColumns.length) {
      throw new Error('out of range');
    }
    if (column !== 'five' && column !== 'three') throw new Error('bad column');
    const entry = board.sideColumns[colorIndex];
    entry[column] = cycleTristate(entry[column]);
    return;
  }

  throw new Error('unknown section');
}

// Fully automatic, read-only scoring for one player's own board - never
// mixes in any other player's marks:
//   ! (wilds): +1 for every UNMARKED exclamation cell
//   ★ (stars): -2 for every UNCHECKED star cell on the main grid
//   BONUS: sum of the printed 5/3 side-column values that are circled (O)
//   A-O: sum of the printed number-row values (columns A-O) that are circled (O)
//   TOTAAL: BONUS + A-O + wilds - stars
function computeDerivedScores(board) {
  let starCells = 0;
  let checkedStarCells = 0;
  LAYOUT.mainGrid.forEach((row, r) => {
    row.forEach((cellDef, c) => {
      if (!cellDef.star) return;
      starCells += 1;
      if (board.mainGrid[r][c]) checkedStarCells += 1;
    });
  });
  const uncheckedStars = starCells - checkedStarCells;
  const starPenalty = uncheckedStars * 2;

  const unmarkedExclaims = board.exclaimRow.filter((marked) => !marked).length;
  const exclaimScore = unmarkedExclaims * 1;

  let bonus = 0;
  board.sideColumns.forEach((entry) => {
    if (entry.five === 'O') bonus += LAYOUT.sideColumnValues.five;
    if (entry.three === 'O') bonus += LAYOUT.sideColumnValues.three;
  });

  let aToO = 0;
  ['numberRowTop', 'numberRowBottom'].forEach((section) => {
    board[section].forEach((state, c) => {
      if (state === 'O') aToO += LAYOUT[section][c];
    });
  });

  const total = bonus + aToO + exclaimScore - starPenalty;
  return { bonus, aToO, exclaimScore, starPenalty, total };
}

module.exports = { createBoard, applyBoardUpdate, computeDerivedScores };
