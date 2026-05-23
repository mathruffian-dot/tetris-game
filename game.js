const boardCanvas = document.querySelector("#board");
const nextCanvas = document.querySelector("#next");
const ctx = boardCanvas.getContext("2d");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.querySelector("#score");
const linesEl = document.querySelector("#lines");
const levelEl = document.querySelector("#level");
const bestEl = document.querySelector("#best");
const pauseBtn = document.querySelector("#pauseBtn");
const restartBtn = document.querySelector("#restartBtn");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayBtn = document.querySelector("#overlayBtn");

const COLS = 10;
const ROWS = 20;
const BLOCK = boardCanvas.width / COLS;
const NEXT_BLOCK = 24;
const COLORS = {
  I: "#4dd9ff",
  J: "#5f7cff",
  L: "#ffad42",
  O: "#f7dc58",
  S: "#4ee38a",
  T: "#c77dff",
  Z: "#ff5d73"
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1]
  ]
};

let board;
let current;
let nextPiece;
let score;
let lines;
let level;
let best = Number(localStorage.getItem("tetris-best") || 0);
let dropCounter;
let dropInterval;
let lastTime;
let paused;
let gameOver;
let animationId;

function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomPiece() {
  const types = Object.keys(SHAPES);
  const type = types[Math.floor(Math.random() * types.length)];
  const shape = SHAPES[type].map((row) => [...row]);
  return {
    type,
    shape,
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0
  };
}

function resetGame() {
  cancelAnimationFrame(animationId);
  board = emptyBoard();
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  dropInterval = 900;
  lastTime = 0;
  paused = false;
  gameOver = false;
  current = randomPiece();
  nextPiece = randomPiece();
  updateStats();
  hideOverlay();
  loop();
}

function rotate(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function collides(piece, offsetX = 0, offsetY = 0, shape = piece.shape) {
  for (let y = 0; y < shape.length; y += 1) {
    for (let x = 0; x < shape[y].length; x += 1) {
      if (!shape[y][x]) continue;
      const nextX = piece.x + x + offsetX;
      const nextY = piece.y + y + offsetY;
      if (nextX < 0 || nextX >= COLS || nextY >= ROWS) return true;
      if (nextY >= 0 && board[nextY][nextX]) return true;
    }
  }
  return false;
}

function mergePiece() {
  current.shape.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell && current.y + y >= 0) {
        board[current.y + y][current.x + x] = current.type;
      }
    });
  });
}

function clearLines() {
  let cleared = 0;
  board = board.filter((row) => {
    if (row.every(Boolean)) {
      cleared += 1;
      return false;
    }
    return true;
  });

  while (board.length < ROWS) {
    board.unshift(Array(COLS).fill(null));
  }

  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800][cleared] * level;
    score += points;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(120, 900 - (level - 1) * 70);
    updateStats();
  }
}

function spawnPiece() {
  current = nextPiece;
  current.x = Math.floor((COLS - current.shape[0].length) / 2);
  current.y = 0;
  nextPiece = randomPiece();
  if (collides(current)) {
    endGame();
  }
}

function hardDrop() {
  if (paused || gameOver) return;
  while (!collides(current, 0, 1)) {
    current.y += 1;
    score += 2;
  }
  settlePiece();
}

function softDrop() {
  if (paused || gameOver) return;
  if (!collides(current, 0, 1)) {
    current.y += 1;
    score += 1;
    updateStats();
  } else {
    settlePiece();
  }
  dropCounter = 0;
}

function settlePiece() {
  mergePiece();
  clearLines();
  spawnPiece();
  updateStats();
}

function movePiece(direction) {
  if (paused || gameOver) return;
  if (!collides(current, direction, 0)) {
    current.x += direction;
  }
}

function rotatePiece() {
  if (paused || gameOver || current.type === "O") return;
  const rotated = rotate(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  const kick = kicks.find((offset) => !collides(current, offset, 0, rotated));
  if (kick !== undefined) {
    current.x += kick;
    current.shape = rotated;
  }
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  pauseBtn.textContent = paused ? "▶" : "⏸";
  if (paused) {
    showOverlay("暫停中", "繼續");
  } else {
    hideOverlay();
    lastTime = 0;
  }
}

function endGame() {
  gameOver = true;
  if (score > best) {
    best = score;
    localStorage.setItem("tetris-best", String(best));
  }
  updateStats();
  showOverlay("遊戲結束", "再玩一次");
}

function updateStats() {
  scoreEl.textContent = score.toLocaleString("zh-Hant");
  linesEl.textContent = lines;
  levelEl.textContent = level;
  bestEl.textContent = best.toLocaleString("zh-Hant");
}

function showOverlay(title, buttonText) {
  overlayTitle.textContent = title;
  overlayBtn.textContent = buttonText;
  overlay.classList.remove("is-hidden");
}

function hideOverlay() {
  overlay.classList.add("is-hidden");
  pauseBtn.textContent = "⏸";
}

function drawCell(context, x, y, size, color) {
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = "rgba(255,255,255,0.2)";
  context.fillRect(x * size + 2, y * size + 2, size - 4, 4);
}

function drawBoard() {
  ctx.fillStyle = "#0b0d10";
  ctx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * BLOCK, 0);
    ctx.lineTo(x * BLOCK, boardCanvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * BLOCK);
    ctx.lineTo(boardCanvas.width, y * BLOCK);
    ctx.stroke();
  }

  board.forEach((row, y) => {
    row.forEach((type, x) => {
      if (type) drawCell(ctx, x, y, BLOCK, COLORS[type]);
    });
  });

  current.shape.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell && current.y + y >= 0) {
        drawCell(ctx, current.x + x, current.y + y, BLOCK, COLORS[current.type]);
      }
    });
  });
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = "#11161b";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  const offsetX = Math.floor((5 - nextPiece.shape[0].length) / 2);
  const offsetY = Math.floor((5 - nextPiece.shape.length) / 2);
  nextPiece.shape.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) drawCell(nextCtx, x + offsetX, y + offsetY, NEXT_BLOCK, COLORS[nextPiece.type]);
    });
  });
}

function loop(time = 0) {
  const deltaTime = time - lastTime;
  lastTime = time;

  if (!paused && !gameOver) {
    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
      softDrop();
    }
  }

  drawBoard();
  drawNext();
  animationId = requestAnimationFrame(loop);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") movePiece(-1);
  if (event.key === "ArrowRight") movePiece(1);
  if (event.key === "ArrowDown") softDrop();
  if (event.key === "ArrowUp" || event.key === " ") {
    event.preventDefault();
    rotatePiece();
  }
  if (event.key.toLowerCase() === "p") togglePause();
});

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "left") movePiece(-1);
    if (action === "right") movePiece(1);
    if (action === "rotate") rotatePiece();
    if (action === "drop") softDrop();
  });
});

restartBtn.addEventListener("click", resetGame);
pauseBtn.addEventListener("click", togglePause);
overlayBtn.addEventListener("click", () => {
  if (gameOver) {
    resetGame();
  } else {
    togglePause();
  }
});

resetGame();
