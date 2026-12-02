const JPS_DIRECTIONS = [
  [-1, 0], [1, 0], [0, -1], [0, 1], // reto: N, S, O, L
  [-1, -1], [-1, 1], [1, -1], [1, 1], // diagonal: NO, NE, SO, SE
];

function reconstructPath(cameFrom, end) {
  const path = [];
  let curr = end;
  while (curr) {
    path.push(curr);
    curr = cameFrom.get(curr);
  }
  return path.reverse();
}

export function* bfs(grid, start, end) {
  const visited = new Set([start]);
  const cameFrom = new Map();
  const queue = [start];

  while (queue.length) {
    const curr = queue.shift();
    if (curr !== start && curr !== end) yield { type: 'visit', node: curr };

    if (curr === end) {
      const reconStart = performance.now();
      const pathNodes = reconstructPath(cameFrom, end);
      const reconstructTimeMs = performance.now() - reconStart;
      yield { type: 'path', nodes: pathNodes, reconstructTimeMs };
      return;
    }

    for (const n of grid.neighbors(curr)) {
      if (!visited.has(n)) {
        visited.add(n);
        cameFrom.set(n, curr);
        queue.push(n);
      }
    }
  }
  yield { type: 'no-path' };
}

export function* dijkstra(grid, start, end) {
  const dist = new Map([[start, 0]]);
  const cameFrom = new Map();
  const visited = new Set();
  const queue = [start];

  while (queue.length) {
    queue.sort((a, b) => (dist.get(a) ?? Infinity) - (dist.get(b) ?? Infinity));
    const curr = queue.shift();
    if (visited.has(curr)) continue;
    visited.add(curr);

    if (curr !== start && curr !== end) yield { type: 'visit', node: curr };

    if (curr === end) {
      const reconStart = performance.now();
      const pathNodes = reconstructPath(cameFrom, end);
      const reconstructTimeMs = performance.now() - reconStart;
      yield { type: 'path', nodes: pathNodes, reconstructTimeMs };
      return;
    }

    for (const n of grid.neighbors(curr)) {
      const alt = dist.get(curr) + 1;
      if (alt < (dist.get(n) ?? Infinity)) {
        dist.set(n, alt);
        cameFrom.set(n, curr);
        queue.push(n);
      }
    }
  }
  yield { type: 'no-path' };
}

export function* astar(grid, start, end) {
  const h = (n) => Math.abs(n.row - end.row) + Math.abs(n.col - end.col);
  const gScore = new Map([[start, 0]]);
  const fScore = new Map([[start, h(start)]]);
  const cameFrom = new Map();
  const visited = new Set();
  const open = [start];

  while (open.length) {
    open.sort((a, b) => (fScore.get(a) ?? Infinity) - (fScore.get(b) ?? Infinity));
    const curr = open.shift();
    if (visited.has(curr)) continue;
    visited.add(curr);

    if (curr !== start && curr !== end) yield { type: 'visit', node: curr };

    if (curr === end) {
      const reconStart = performance.now();
      const pathNodes = reconstructPath(cameFrom, end);
      const reconstructTimeMs = performance.now() - reconStart;
      yield { type: 'path', nodes: pathNodes, reconstructTimeMs };
      return;
    }

    for (const n of grid.neighbors(curr)) {
      const tentative = gScore.get(curr) + 1;
      if (tentative < (gScore.get(n) ?? Infinity)) {
        cameFrom.set(n, curr);
        gScore.set(n, tentative);
        fScore.set(n, tentative + h(n));
        if (!visited.has(n)) open.push(n);
      }
    }
  }
  yield { type: 'no-path' };
}

function forced_dirs(grid, node, dr, dc) {
  const directions = [];
  const diagonal = dr !== 0 && dc !== 0;

  if (!diagonal) {
    // Caso reto
    if (dr === 0) {
      // Horizontal
      if (grid.node(node.row - 1, node.col)?.isWall && !grid.node(node.row - 1, node.col + dc)?.isWall) {
        directions.push([-1, dc]); // NE ou NO
      }
      if (grid.node(node.row + 1, node.col)?.isWall && !grid.node(node.row + 1, node.col + dc)?.isWall) {
        directions.push([1, dc]); // SE ou SO
      }
    } else {
      // Vertical
      if (grid.node(node.row, node.col - 1)?.isWall && !grid.node(node.row + dr, node.col - 1)?.isWall) {
        directions.push([dr, -1]); // NO ou SO
      }
      if (grid.node(node.row, node.col + 1)?.isWall && !grid.node(node.row + dr, node.col + 1)?.isWall) {
        directions.push([dr, 1]); // NE ou SE
      }
    }
  } else {
    // Caso diagonal
    if (grid.node(node.row - dr, node.col)?.isWall && !grid.node(node.row - dr, node.col + dc)?.isWall) {
      directions.push([-dr, dc]); // NO ou SE
    }
    if (grid.node(node.row, node.col - dc)?.isWall && !grid.node(node.row + dr, node.col - dc)?.isWall) {
      directions.push([dr, -dc]); // NE ou SO
    }
  }
  return directions;
}

function goalAdjacentDir(grid, node, end) {
  for (const [pr, pc] of JPS_DIRECTIONS) {
    if (grid.node(node.row + pr, node.col + pc) === end) return [pr, pc];
  }
  return null;
}

function jump(grid, curr, dir, end) {
  const [dr, dc] = dir;
  const diagonal = dr !== 0 && dc !== 0;
  let distance = 0;
  let anterior = curr;
  let next = grid.node(curr.row + dr, curr.col + dc);

  while (next && !next.isWall) {
    if (diagonal) {
      const lado_h = grid.node(anterior.row + dr, anterior.col);
      const lado_v = grid.node(anterior.row, anterior.col + dc);
      if (lado_h?.isWall && lado_v?.isWall) {
        return { next: null, distance }; // canto cortado, beco sem saída
      }
    }

    distance += 1;

    if (next === end) {
      return { next, distance };
    }

    const goalAdjacent = goalAdjacentDir(grid, next, end);
    const forced = forced_dirs(grid, next, dr, dc);
    let subJumpFlag = false;
    if (diagonal) {
      if (jump(grid, next, [dr, 0], end).next || jump(grid, next, [0, dc], end).next) {
        subJumpFlag = true;
      }
    }

    if (goalAdjacent || forced.length > 0 || subJumpFlag) {
      return { next, distance };
    }
    anterior = next;
    next = grid.node(next.row + dr, next.col + dc);
  }

  return { next: null, distance };
}

function expandPath(grid, jumpPoints) {
  const complete_path = [jumpPoints[0]];
  const cornerCells = [];
  for (let i = 0; i < jumpPoints.length - 1; i++) {
    const a = jumpPoints[i];
    const b = jumpPoints[i + 1];
    let dr = Math.sign(b.row - a.row);
    let dc = Math.sign(b.col - a.col);
    let cell = a;
    while (cell !== b) {
      const from = cell;
      cell = grid.node(cell.row + dr, cell.col + dc);
      complete_path.push(cell);
      if (dr !== 0 && dc !== 0) {
        // os mesmos dois vizinhos que o corte de canto do jump() já checa: as duas "pontas" que ficam
        // visualmente vazias na diagonal.
        const corner1 = grid.node(from.row + dr, from.col);
        const corner2 = grid.node(from.row, from.col + dc);
        if (corner1) cornerCells.push(corner1);
        if (corner2) cornerCells.push(corner2);
      }
    }
  }
  return { nodes: complete_path, cornerCells };
}

export function* jps(grid, start, end) {
  // Distância de Chebyshev
  const h = (n) => Math.max(Math.abs(n.row - end.row), Math.abs(n.col - end.col));
  const gScore = new Map([[start, 0]]);
  const fScore = new Map([[start, h(start)]]);
  const cameFrom = new Map();
  const visited = new Set();
  const open = [start];
  let direction = [];
  let dr;
  let dc;

  while (open.length) {
    open.sort((a, b) => (fScore.get(a) ?? Infinity) - (fScore.get(b) ?? Infinity));
    const curr = open.shift();
    if (visited.has(curr)) continue;
    visited.add(curr);
    if (curr !== start && curr !== end) yield { type: 'visit', node: curr };
    if (curr === end) {
      const reconStart = performance.now();
      const { nodes: pathNodes, cornerCells } = expandPath(grid, reconstructPath(cameFrom, end));
      const reconstructTimeMs = performance.now() - reconStart;
      yield { type: 'path', nodes: pathNodes, cornerCells, reconstructTimeMs };
      return;
    }

    const pai = cameFrom.get(curr);
    if (pai) {
      dr = Math.sign(curr.row - pai.row);
      dc = Math.sign(curr.col - pai.col);
      // Chegando na diagonal, os vizinhos naturais são os 2 componentes retos
      // TAMBÉM, não só a diagonal em si (ex.: indo SE, naturais = S, L e SE).
      const natural = dr !== 0 && dc !== 0 ? [[dr, dc], [dr, 0], [0, dc]] : [[dr, dc]];
      const goalDir = goalAdjacentDir(grid, curr, end);
      direction = [...natural, ...forced_dirs(grid, curr, dr, dc), ...(goalDir ? [goalDir] : [])];
    } else {
      direction = JPS_DIRECTIONS;
    }

    for (const dir of direction) {
      const [jdr, jdc] = dir;
      const stepCost = jdr !== 0 && jdc !== 0 ? Math.SQRT2 : 1;
      const { next, distance } = jump(grid, curr, dir, end);
      if (!next) continue;
      const tentative = gScore.get(curr) + distance * stepCost;
      if (tentative < (gScore.get(next) ?? Infinity)) {
        cameFrom.set(next, curr);
        gScore.set(next, tentative);
        fScore.set(next, tentative + h(next));
        if (!visited.has(next)) open.push(next);
      }
    }
  }
  yield { type: 'no-path' };
}

export const ALGORITHMS = { bfs, dijkstra, astar, jps };
