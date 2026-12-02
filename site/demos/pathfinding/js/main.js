import { Grid } from './grid.js';
import { ALGORITHMS } from './algorithms.js';
import {
  generateRandomMaze,
  generateRecursiveDivisionMaze,
  generateRecursiveBacktrackMaze,
} from './maze.js';

const MAZE_GENERATORS = {
  backtrack: generateRecursiveBacktrackMaze,
  division: generateRecursiveDivisionMaze,
  random: generateRandomMaze,
};

const ROWS = 20;
const COLS = 40;

const gridContainer = document.getElementById('grid-container');
const grid = new Grid(ROWS, COLS, gridContainer);

const algorithmSelect = document.getElementById('algorithm');
const mazeMethodSelect = document.getElementById('maze-method');
const speedSlider = document.getElementById('speed');
const visualizeBtn = document.getElementById('visualize-btn');
const stopBtn = document.getElementById('stop-btn');
const mazeBtn = document.getElementById('maze-btn');
const clearWallsBtn = document.getElementById('clear-walls-btn');
const resetBtn = document.getElementById('reset-btn');
const visitedCountEl = document.getElementById('visited-count');
const pathLengthEl = document.getElementById('path-length');
const benchmarkBtn = document.getElementById('benchmark-btn');
const benchmarkRunsInput = document.getElementById('benchmark-runs');
const benchmarkView = document.getElementById('benchmark-view');
const benchmarkMeta = document.getElementById('benchmark-meta');
const benchmarkTbody = document.getElementById('benchmark-tbody');
const backBtn = document.getElementById('back-btn');
const mainEl = document.querySelector('main');
const footerEl = document.querySelector('footer');

let dragMode = null; // 'wall' | 'start' | 'end'
let isMouseDown = false;
let isRunning = false;
let stopRequested = false;

function setControlsDisabled(disabled) {
  [algorithmSelect, mazeMethodSelect, mazeBtn, clearWallsBtn, resetBtn, visualizeBtn, benchmarkBtn, benchmarkRunsInput].forEach((el) => {
    el.disabled = disabled;
  });
  stopBtn.disabled = !disabled;
}

function cellFromEvent(e) {
  const el = e.target.closest('.cell');
  if (!el) return null;
  return grid.node(Number(el.dataset.row), Number(el.dataset.col));
}

gridContainer.addEventListener('mousedown', (e) => {
  if (isRunning) return;
  const node = cellFromEvent(e);
  if (!node) return;
  isMouseDown = true;

  if (node === grid.start) dragMode = 'start';
  else if (node === grid.end) dragMode = 'end';
  else {
    dragMode = 'wall';
    grid.toggleWall(node.row, node.col);
  }
});

gridContainer.addEventListener('mouseover', (e) => {
  if (!isMouseDown || isRunning) return;
  const node = cellFromEvent(e);
  if (!node) return;

  if (dragMode === 'start') grid.setStart(node.row, node.col);
  else if (dragMode === 'end') grid.setEnd(node.row, node.col);
  else if (dragMode === 'wall') grid.toggleWall(node.row, node.col, true);
});

window.addEventListener('mouseup', () => {
  isMouseDown = false;
  dragMode = null;
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAlgorithm() {
  if (isRunning) return;
  isRunning = true;
  stopRequested = false;
  setControlsDisabled(true);
  grid.clearVisited();

  const name = algorithmSelect.value;
  const generator = ALGORITHMS[name](grid, grid.start, grid.end);
  const delay = 101 - Number(speedSlider.value);
  let visitedCount = 0;

  for (const step of generator) {
    if (stopRequested) break;

    if (step.type === 'visit') {
      step.node.el.classList.add('visited');
      visitedCount++;
      visitedCountEl.textContent = `nós visitados: ${visitedCount}`;
      await sleep(delay);
      if (stopRequested) break;
    } else if (step.type === 'path') {
      for (const n of step.nodes) {
        if (stopRequested) break;
        n.el.classList.add('path');
        await sleep(delay / 2);
      }
      if (!stopRequested && step.cornerCells) {
        const seen = new Set();
        for (const n of step.cornerCells) {
          if (seen.has(n) || n.isWall || n === grid.start || n === grid.end) continue;
          seen.add(n);
          if (!n.el.classList.contains('path')) n.el.classList.add('corner');
        }
      }
      if (!stopRequested) pathLengthEl.textContent = `caminho: ${step.nodes.length}`;
    } else if (step.type === 'no-path') {
      pathLengthEl.textContent = 'caminho: nenhum encontrado';
    }
  }

  if (stopRequested) pathLengthEl.textContent = 'caminho: interrompido';

  isRunning = false;
  setControlsDisabled(false);
}

visualizeBtn.addEventListener('click', runAlgorithm);

stopBtn.addEventListener('click', () => {
  stopRequested = true;
});

mazeBtn.addEventListener('click', () => {
  if (isRunning) return;
  MAZE_GENERATORS[mazeMethodSelect.value](grid);
  visitedCountEl.textContent = 'nós visitados: 0';
  pathLengthEl.textContent = 'caminho: -';
});

clearWallsBtn.addEventListener('click', () => {
  if (isRunning) return;
  grid.clearWalls();
});

resetBtn.addEventListener('click', () => {
  if (isRunning) return;
  grid.clearWalls();
  grid.clearVisited();
  visitedCountEl.textContent = 'nós visitados: 0';
  pathLengthEl.textContent = 'caminho: -';
});

// O benchmark não toca no DOM da grade: só conta e cronometra.

function benchmarkRun(grid, name) {
  const generator = ALGORITHMS[name](grid, grid.start, grid.end);
  const start = performance.now();
  let visitedCount = 0;
  let pathLength = null;
  let reconstructTimeMs = 0;

  for (const step of generator) {
    if (step.type === 'visit') {
      visitedCount++;
    } else if (step.type === 'path') {
      pathLength = step.nodes.length;
      reconstructTimeMs = step.reconstructTimeMs ?? 0;
    } else if (step.type === 'no-path') {
      pathLength = null;
    }
  }

  const end = performance.now();
  const timeMs = end - start;
  return { visitedCount, pathLength, timeMs, reconstructTimeMs, searchTimeMs: timeMs - reconstructTimeMs };
}

function runBenchmark(grid, algoritmos, mazeMethod, n) {
  const resultados = {};
  algoritmos.forEach((nome) => {
    resultados[nome] = [];
  });

  for (let i = 0; i < n; i++) {
    MAZE_GENERATORS[mazeMethod](grid);
    algoritmos.forEach((nome) => {
      resultados[nome].push(benchmarkRun(grid, nome));
    });
  }

  return resultados;
}

function aggregateResults(runs) {
  const avg = (arr) => arr.reduce((sum, v) => sum + v, 0) / arr.length;

  const timeMs = runs.map((r) => r.timeMs);
  const searchTimeMs = runs.map((r) => r.searchTimeMs);
  const reconstructTimeMs = runs.map((r) => r.reconstructTimeMs);
  const visited = runs.map((r) => r.visitedCount);
  const successful = runs.filter((r) => r.pathLength !== null);
  const pathLengths = successful.map((r) => r.pathLength);

  return {
    avgVisited: avg(visited),
    avgTimeMs: avg(timeMs),
    avgSearchTimeMs: avg(searchTimeMs),
    avgReconstructTimeMs: avg(reconstructTimeMs),
    avgPathLength: pathLengths.length ? avg(pathLengths) : null,
    failures: runs.length - successful.length,
  };
}

function showBenchmarkView() {
  mainEl.hidden = true;
  footerEl.hidden = true;
  benchmarkView.hidden = false;
}

function showGridView() {
  benchmarkView.hidden = true;
  mainEl.hidden = false;
  footerEl.hidden = false;
}

benchmarkBtn.addEventListener('click', async () => {
  if (isRunning) return;
  isRunning = true;
  setControlsDisabled(true);
  benchmarkBtn.textContent = 'rodando...';
  // deixa o navegador repintar o estado "desabilitado" antes do trabalho síncrono pesado
  await new Promise((resolve) => requestAnimationFrame(resolve));

  const n = Math.max(1, Number(benchmarkRunsInput.value) || 20);
  const mazeMethod = mazeMethodSelect.value;
  const algoritmos = Object.keys(ALGORITHMS);

  const resultados = runBenchmark(grid, algoritmos, mazeMethod, n);

  benchmarkTbody.innerHTML = '';
  algoritmos.forEach((nome) => {
    const agg = aggregateResults(resultados[nome]);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${nome}</td>
      <td>${agg.avgVisited.toFixed(1)}</td>
      <td>${agg.avgTimeMs.toFixed(2)}</td>
      <td>${agg.avgSearchTimeMs.toFixed(2)}</td>
      <td>${agg.avgReconstructTimeMs.toFixed(3)}</td>
      <td>${agg.avgPathLength !== null ? agg.avgPathLength.toFixed(1) : '—'}</td>
      <td>${agg.failures}/${n}</td>
    `;
    benchmarkTbody.appendChild(tr);
  });

  benchmarkMeta.textContent = `${n} execuções por algoritmo · labirinto: ${mazeMethodSelect.selectedOptions[0].text}`;
  showBenchmarkView();

  benchmarkBtn.textContent = 'benchmark';
  isRunning = false;
  setControlsDisabled(false);
});

backBtn.addEventListener('click', showGridView);
