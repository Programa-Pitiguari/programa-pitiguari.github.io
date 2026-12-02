// Paredes aleatórias com densidade fixa (não garante conectividade).
export function generateRandomMaze(grid, density = 0.3) {
  grid.clearWalls();
  grid.clearVisited();
  grid.forEach((n) => {
    if (n === grid.start || n === grid.end) return;
    if (Math.random() < density) grid.toggleWall(n.row, n.col, true);
  });
}

// Divisão recursiva: divide um espaço aberto com paredes, cada uma com uma passagem. Garante conectividade e
// pode ter ciclos.
export function generateRecursiveDivisionMaze(grid) {
  grid.clearWalls();
  grid.clearVisited();

  for (let c = 0; c < grid.cols; c++) {
    grid.toggleWall(0, c, true);
    grid.toggleWall(grid.rows - 1, c, true);
  }
  for (let r = 0; r < grid.rows; r++) {
    grid.toggleWall(r, 0, true);
    grid.toggleWall(r, grid.cols - 1, true);
  }

  divide(grid, 1, grid.rows - 2, 1, grid.cols - 2);
}

function divide(grid, rowStart, rowEnd, colStart, colEnd) {
  const height = rowEnd - rowStart;
  const width = colEnd - colStart;
  if (height < 2 || width < 2) return;

  const horizontal = chooseOrientation(width, height);

  if (horizontal) {
    const wallRow = randomInt(rowStart, rowEnd - 1);
    const gapCol = randomInt(colStart, colEnd);
    for (let c = colStart; c <= colEnd; c++) {
      if (c !== gapCol) grid.toggleWall(wallRow, c, true);
    }
    divide(grid, rowStart, wallRow - 1, colStart, colEnd);
    divide(grid, wallRow + 1, rowEnd, colStart, colEnd);
  } else {
    const wallCol = randomInt(colStart, colEnd - 1);
    const gapRow = randomInt(rowStart, rowEnd);
    for (let r = rowStart; r <= rowEnd; r++) {
      if (r !== gapRow) grid.toggleWall(r, wallCol, true);
    }
    divide(grid, rowStart, rowEnd, colStart, wallCol - 1);
    divide(grid, rowStart, rowEnd, wallCol + 1, colEnd);
  }
}

function chooseOrientation(width, height) {
  if (width < height) return true;
  if (height < width) return false;
  return Math.random() < 0.5;
}

// Backtracking recursivo: parte de tudo fechado e escava corredores com uma busca em profundidade aleatória, em
// passos de 2. O resultado é um labirinto perfeito: um caminho só entre duas células quaisquer.
export function generateRecursiveBacktrackMaze(grid) {
  grid.clearVisited();

  grid.forEach((n) => grid.toggleWall(n.row, n.col, true));

  const originRow = nearestOdd(grid.start.row, grid.rows);
  const originCol = nearestOdd(grid.start.col, grid.cols);
  carve(grid, originRow, originCol);

  connectToMaze(grid, grid.start);
  connectToMaze(grid, grid.end);
}

function carve(grid, row, col) {
  grid.toggleWall(row, col, false);

  const directions = shuffle([
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
  ]);

  for (const [dr, dc] of directions) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr <= 0 || nc <= 0 || nr >= grid.rows - 1 || nc >= grid.cols - 1) continue;

    const target = grid.node(nr, nc);
    if (target && target.isWall) {
      const between = grid.node(row + dr / 2, col + dc / 2);
      grid.toggleWall(between.row, between.col, false);
      carve(grid, nr, nc);
    }
  }
}

function nearestOdd(value, limit) {
  let v = value % 2 === 1 ? value : value + 1;
  if (v > limit - 2) v -= 2;
  if (v < 1) v = 1;
  return v;
}

function connectToMaze(grid, node) {
  const visited = new Set([node]);
  const cameFrom = new Map();
  const queue = [node];
  let target = null;

  while (queue.length && !target) {
    const curr = queue.shift();
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const n = grid.node(curr.row + dr, curr.col + dc);
      if (!n || visited.has(n)) continue;
      visited.add(n);
      cameFrom.set(n, curr);
      if (!n.isWall) {
        target = n;
        break;
      }
      queue.push(n);
    }
  }

  if (!target) return;

  let curr = target;
  while (curr && curr !== node) {
    grid.toggleWall(curr.row, curr.col, false);
    curr = cameFrom.get(curr);
  }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
