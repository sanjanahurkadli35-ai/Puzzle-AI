# 8-Puzzle Solver – College AI Mini Project

A simple, interactive 8-puzzle solver built with **Python (Flask)**, **HTML**, **CSS**, and **JavaScript**.

## Implementation Requirements

- Represent the puzzle using a **3 × 3 matrix** (`0` = blank tile).
- Define **initial** and **goal** configurations.
- Allow **valid movements of the blank tile** (`Up`, `Down`, `Left`, `Right`).
- Find a solution using **Breadth-First Search (BFS)** for a simple initial configuration.

## AI Concepts Used

1. **State-Space Search** — 3×3 matrix states and valid blank-tile transitions.
2. **Breadth-First Search (BFS)** — FIFO queue (`collections.deque`) + visited set for the shortest path.
3. **Heuristic Search (A\*)** — Manhattan distance `h(n)` with `f(n) = g(n) + h(n)` to reduce explored states.

## Expected Output

- **Initial Puzzle** (e.g., `[[1, 3, 0], [4, 2, 6], [7, 5, 8]]`)
- **Intermediate States** (step-by-step blank tile movements with `h(n)`)
- **Final Solved Puzzle** (`[[1, 2, 3], [4, 5, 6], [7, 8, 0]]`)

## Project Structure

```text
8-Puzzle-Solver/
├── app.py                  # Flask routes (/move, /solve, /shuffle, /health)
├── puzzle_solver.py        # State-space, BFS, and Heuristic Search (A*)
├── requirements.txt        # Flask
├── README.md
├── templates/
│   └── index.html
└── static/
    ├── css/style.css
    ├── js/script.js
    └── images/puzzle-icon.svg
```

## How to Run

```bash
cd 8-Puzzle-Solver
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000` in your browser.
