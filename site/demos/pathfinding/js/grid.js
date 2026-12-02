export const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export class Grid {
  constructor(rows, cols, container) {
    this.rows = rows;
    this.cols = cols;
    this.container = container;
    this.nodes = [];
    this.start = null;
    this.end = null;
    this._build();
  }

  _build() {
    this.container.style.setProperty('--cols', this.cols);
    this.container.style.setProperty('--rows', this.rows);
    this.container.innerHTML = '';

    for (let r = 0; r < this.rows; r++) {
      const row = [];
      for (let c = 0; c < this.cols; c++) {
        const el = document.createElement('div');
        el.className = 'cell';
        el.dataset.row = String(r);
        el.dataset.col = String(c);
        this.container.appendChild(el);
        row.push({ row: r, col: c, isWall: false, el });
      }
      this.nodes.push(row);
    }

    this.setStart(Math.floor(this.rows / 2), Math.floor(this.cols / 4));
    this.setEnd(Math.floor(this.rows / 2), Math.floor((this.cols * 3) / 4));
  }

  node(r, c) {
    if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) return null;
    return this.nodes[r][c];
  }

  setStart(r, c) {
    const n = this.node(r, c);
    if (!n || n === this.end) return;
    if (this.start) this.start.el.classList.remove('start');
    n.isWall = false;
    n.el.classList.remove('wall');
    n.el.classList.add('start');
    this.start = n;
  }

  setEnd(r, c) {
    const n = this.node(r, c);
    if (!n || n === this.start) return;
    if (this.end) this.end.el.classList.remove('end');
    n.isWall = false;
    n.el.classList.remove('wall');
    n.el.classList.add('end');
    this.end = n;
  }

  toggleWall(r, c, forceValue) {
    const n = this.node(r, c);
    if (!n || n === this.start || n === this.end) return;
    n.isWall = forceValue !== undefined ? forceValue : !n.isWall;
    n.el.classList.toggle('wall', n.isWall);
  }

  neighbors(node) {
    const result = [];
    for (const [dr, dc] of DIRECTIONS) {
      const n = this.node(node.row + dr, node.col + dc);
      if (n && !n.isWall) result.push(n);
    }
    return result;
  }

  clearWalls() {
    this.forEach((n) => {
      n.isWall = false;
      n.el.classList.remove('wall');
    });
  }

  clearVisited() {
    this.forEach((n) => n.el.classList.remove('visited', 'path', 'corner'));
  }

  forEach(fn) {
    for (const row of this.nodes) {
      for (const n of row) fn(n);
    }
  }
}
