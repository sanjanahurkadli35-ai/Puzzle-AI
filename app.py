"""
Flask backend for the 8-Puzzle Solver College AI Mini Project.

Routes:
- GET  /         : Serve the web interface
- GET  /health   : Server status check
- POST /move     : Perform one valid movement of the blank tile (0)
- POST /solve    : Solve using BFS or Heuristic Search (A*)
- POST /shuffle  : Generate a simple solvable puzzle
"""

from flask import Flask, jsonify, render_template, request

from puzzle_solver import (
    DEFAULT_GOAL_STATE,
    DEFAULT_INITIAL_STATE,
    PuzzleValidationError,
    generate_shuffled_state,
    move_blank,
    solve_bfs,
    solve_heuristic,
)

app = Flask(__name__)


@app.route("/", methods=["GET"])
def index():
    """Render the main 8-Puzzle Solver page."""
    return render_template("index.html")


@app.route("/health", methods=["GET"])
def health():
    """Confirm that the Flask server is running."""
    return jsonify(
        {
            "status": "ok",
            "message": "8-Puzzle Solver server is running.",
            "default_initial": DEFAULT_INITIAL_STATE,
            "default_goal": DEFAULT_GOAL_STATE,
        }
    )


@app.route("/move", methods=["POST"])
def move():
    """Apply a single valid movement (Up, Down, Left, Right) to the blank tile."""
    payload = request.get_json(silent=True) or {}
    matrix = payload.get("state")
    direction = payload.get("direction")

    try:
        result = move_blank(matrix, direction)
    except PuzzleValidationError as exc:
        return jsonify({"status": "error", "message": str(exc)}), 400

    return jsonify({"status": "ok", **result}), 200


@app.route("/solve", methods=["POST"])
def solve():
    """Solve the puzzle with BFS (default) or Heuristic Search (A*)."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"status": "error", "message": "Invalid JSON request."}), 400

    initial_matrix = payload.get("initial")
    goal_matrix = payload.get("goal", DEFAULT_GOAL_STATE)
    algorithm = str(payload.get("algorithm", "bfs")).lower().strip()

    if initial_matrix is None:
        return jsonify({"status": "error", "message": "Initial puzzle is required."}), 400

    try:
        if algorithm == "heuristic":
            result = solve_heuristic(initial_matrix, goal_matrix)
        else:
            result = solve_bfs(initial_matrix, goal_matrix)
    except PuzzleValidationError as exc:
        return (
            jsonify({"status": "error", "error_type": "validation", "message": str(exc)}),
            400,
        )

    code = 200 if result.get("status") == "solved" else 400
    return jsonify(result), code


@app.route("/shuffle", methods=["POST"])
def shuffle():
    """Generate a simple solvable initial configuration."""
    payload = request.get_json(silent=True) or {}
    goal_matrix = payload.get("goal", DEFAULT_GOAL_STATE)

    try:
        shuffled = generate_shuffled_state(goal_matrix)
    except PuzzleValidationError as exc:
        return jsonify({"status": "error", "message": str(exc)}), 400

    return jsonify({"status": "ok", "initial_state": shuffled}), 200


@app.errorhandler(404)
def not_found(_error):
    return jsonify({"status": "error", "message": "Endpoint not found."}), 404


@app.errorhandler(500)
def internal_error(_error):
    return jsonify({"status": "error", "message": "Server error. Please try again."}), 500


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
