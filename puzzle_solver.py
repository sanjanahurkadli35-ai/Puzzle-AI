"""
Simple 8-Puzzle Solver for an Artificial Intelligence Mini Project.

Main AI Concepts Implemented:
1. State-Space Search : 3x3 matrix representation, blank tile (0), valid moves
2. Breadth-First Search (BFS) : FIFO queue (deque), visited set, shortest path
3. Heuristic Search (A*) : Manhattan distance heuristic h(n), f(n) = g(n) + h(n)
"""

from collections import deque
import heapq
import random
import time

# Simple default initial configuration (4 moves to goal -> clear intermediate states)
DEFAULT_INITIAL_STATE = [
    [1, 3, 0],
    [4, 2, 6],
    [7, 5, 8],
]

# Standard goal configuration
DEFAULT_GOAL_STATE = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 0],
]

# Valid movements of the blank tile (0): (row_change, col_change, direction_name)
BLANK_MOVES = {
    "Up": (-1, 0),
    "Down": (1, 0),
    "Left": (0, -1),
    "Right": (0, 1),
}

MAX_STATES_EXPLORED = 181_440


class PuzzleValidationError(ValueError):
    """Raised when a 3x3 puzzle matrix is invalid."""


def validate_matrix(raw_matrix, label="Puzzle"):
    """Ensure the input is a 3x3 matrix containing each digit 0-8 exactly once."""
    if not isinstance(raw_matrix, list) or len(raw_matrix) != 3:
        raise PuzzleValidationError(
            f"{label} must be a 3×3 matrix. Enter numbers 0 to 8 exactly once."
        )

    cleaned = []
    seen = set()

    for row in raw_matrix:
        if not isinstance(row, list) or len(row) != 3:
            raise PuzzleValidationError(
                f"{label} must have exactly 3 numbers in each row."
            )

        clean_row = []
        for cell in row:
            if isinstance(cell, bool) or cell is None:
                raise PuzzleValidationError("Enter each number from 0 to 8 exactly once.")

            if isinstance(cell, str):
                text = cell.strip()
                if not text.isdigit():
                    raise PuzzleValidationError("Enter each number from 0 to 8 exactly once.")
                value = int(text)
            elif isinstance(cell, int):
                value = cell
            else:
                raise PuzzleValidationError("Enter each number from 0 to 8 exactly once.")

            if value < 0 or value > 8:
                raise PuzzleValidationError(f"Number {value} is out of range. Use 0 to 8.")
            if value in seen:
                raise PuzzleValidationError(
                    f"Duplicate number ({value}) in {label}. Enter 0 to 8 exactly once."
                )

            seen.add(value)
            clean_row.append(value)
        cleaned.append(clean_row)

    if seen != set(range(9)):
        raise PuzzleValidationError("Enter each number from 0 to 8 exactly once.")

    return cleaned


def matrix_to_tuple(matrix):
    """Convert a 3x3 matrix into an immutable 9-tuple for hashing in sets/dicts."""
    return tuple(cell for row in matrix for cell in row)


def tuple_to_matrix(state):
    """Convert a flat 9-tuple back into a 3x3 matrix."""
    return [list(state[0:3]), list(state[3:6]), list(state[6:9])]


def find_blank(state):
    """Return the (row, col) position of the blank tile (0)."""
    return divmod(state.index(0), 3)


def count_inversions(state):
    """Count inversions ignoring the blank tile (0)."""
    tiles = [tile for tile in state if tile != 0]
    count = 0
    for i in range(len(tiles)):
        for j in range(i + 1, len(tiles)):
            if tiles[i] > tiles[j]:
                count += 1
    return count


def is_solvable(initial_state, goal_state):
    """A 3x3 puzzle is solvable iff initial and goal share inversion parity."""
    return (count_inversions(initial_state) % 2) == (count_inversions(goal_state) % 2)


def manhattan_distance(state, goal_state):
    """
    Heuristic function h(n): sum of Manhattan distances of tiles 1-8
    from their current positions to their positions in the goal state.
    """
    goal_positions = {tile: divmod(idx, 3) for idx, tile in enumerate(goal_state) if tile != 0}
    distance = 0

    for idx, tile in enumerate(state):
        if tile == 0:
            continue
        r, c = divmod(idx, 3)
        gr, gc = goal_positions[tile]
        distance += abs(r - gr) + abs(c - gc)

    return distance


def get_valid_moves(state):
    """Return a list of valid blank-tile movement directions from the current state."""
    blank_row, blank_col = find_blank(state)
    valid = []
    for direction, (dr, dc) in BLANK_MOVES.items():
        nr, nc = blank_row + dr, blank_col + dc
        if 0 <= nr < 3 and 0 <= nc < 3:
            valid.append(direction)
    return valid


def move_blank(matrix, direction):
    """
    Move the blank tile (0) one step in the given direction (Up/Down/Left/Right).
    Returns the updated 3x3 matrix, the moved tile, and the new valid directions.
    """
    clean = validate_matrix(matrix, "Puzzle")
    if direction not in BLANK_MOVES:
        raise PuzzleValidationError("Invalid move direction. Use Up, Down, Left, or Right.")

    state = matrix_to_tuple(clean)
    blank_row, blank_col = find_blank(state)
    dr, dc = BLANK_MOVES[direction]
    new_row, new_col = blank_row + dr, blank_col + dc

    if not (0 <= new_row < 3 and 0 <= new_col < 3):
        raise PuzzleValidationError(f"Cannot move the blank tile {direction} from this position.")

    blank_idx = blank_row * 3 + blank_col
    target_idx = new_row * 3 + new_col
    moved_tile = state[target_idx]

    next_list = list(state)
    next_list[blank_idx], next_list[target_idx] = next_list[target_idx], next_list[blank_idx]
    next_state = tuple(next_list)

    return {
        "state": tuple_to_matrix(next_state),
        "moved_tile": moved_tile,
        "direction": direction,
        "valid_moves": get_valid_moves(next_state),
    }


def get_neighbors(state):
    """Generate all valid next states by sliding the blank tile Up, Down, Left, or Right."""
    blank_row, blank_col = find_blank(state)
    blank_idx = blank_row * 3 + blank_col
    neighbors = []

    for direction, (dr, dc) in BLANK_MOVES.items():
        new_row, new_col = blank_row + dr, blank_col + dc
        if 0 <= new_row < 3 and 0 <= new_col < 3:
            target_idx = new_row * 3 + new_col
            moved_tile = state[target_idx]

            next_list = list(state)
            next_list[blank_idx], next_list[target_idx] = next_list[target_idx], next_list[blank_idx]

            move_info = {
                "direction": direction,
                "moved_tile": moved_tile,
                "description": f"Blank {direction} (tile {moved_tile} moved)",
            }
            neighbors.append((tuple(next_list), move_info))

    return neighbors


def build_solution_response(algorithm_name, initial_clean, goal_clean, goal_state, parent_map, states_explored, elapsed_ms):
    """Reconstruct ordered states from parent_map and attach heuristic h(n) for each step."""
    raw = []
    current = goal_state
    while current is not None:
        parent_state, move_info = parent_map[current]
        raw.append((current, move_info))
        current = parent_state
    raw.reverse()

    steps = []
    for index, (state, move_info) in enumerate(raw):
        role = "initial" if index == 0 else ("goal" if index == len(raw) - 1 else "intermediate")
        if len(raw) == 1:
            role = "goal"
        steps.append(
            {
                "step_number": index,
                "role": role,
                "state": tuple_to_matrix(state),
                "heuristic": manhattan_distance(state, goal_state),
                "move": move_info,
            }
        )

    total_moves = len(steps) - 1
    initial_h = steps[0]["heuristic"]

    return {
        "status": "solved",
        "algorithm": algorithm_name,
        "message": (
            "Puzzle is already solved! Zero moves needed."
            if total_moves == 0
            else f"Solved in {total_moves} move{'s' if total_moves != 1 else ''} using {algorithm_name}."
        ),
        "initial_state": initial_clean,
        "goal_state": goal_clean,
        "intermediate_states": [s["state"] for s in steps[1:-1]],
        "states": [s["state"] for s in steps],
        "steps": steps,
        "total_moves": total_moves,
        "states_explored": states_explored,
        "initial_heuristic": initial_h,
        "execution_time": f"{elapsed_ms:.2f} ms",
    }


def solve_bfs(initial_matrix, goal_matrix):
    """
    Solve the 8-puzzle using Breadth-First Search (BFS).
    Explores states level by level using a FIFO queue and guarantees the shortest path.
    """
    initial_clean = validate_matrix(initial_matrix, "Initial Puzzle")
    goal_clean = validate_matrix(goal_matrix, "Goal Puzzle")

    start_state = matrix_to_tuple(initial_clean)
    goal_state = matrix_to_tuple(goal_clean)

    inv_init = count_inversions(start_state)
    inv_goal = count_inversions(goal_state)
    if (inv_init % 2) != (inv_goal % 2):
        return {
            "status": "unsolvable",
            "error_type": "unsolvable",
            "message": "This configuration cannot be solved. Try another arrangement.",
            "initial_inversions": inv_init,
            "goal_inversions": inv_goal,
        }

    start_time = time.perf_counter()

    queue = deque([start_state])
    visited = {start_state}
    parent_map = {start_state: (None, None)}
    explored = 0

    while queue:
        current = queue.popleft()
        explored += 1

        if current == goal_state:
            elapsed_ms = (time.perf_counter() - start_time) * 1000
            return build_solution_response(
                "Breadth-First Search (BFS)",
                initial_clean,
                goal_clean,
                goal_state,
                parent_map,
                explored,
                elapsed_ms,
            )

        if explored >= MAX_STATES_EXPLORED:
            break

        for next_state, move_info in get_neighbors(current):
            if next_state not in visited:
                visited.add(next_state)
                parent_map[next_state] = (current, move_info)
                queue.append(next_state)

    return {
        "status": "unsolvable",
        "error_type": "unsolvable",
        "message": "This configuration cannot be solved. Try another arrangement.",
    }


def solve_heuristic(initial_matrix, goal_matrix):
    """
    Solve the 8-puzzle using Heuristic Search (A* with Manhattan Distance).
    Expands the state with the lowest f(n) = g(n) + h(n) first.
    """
    initial_clean = validate_matrix(initial_matrix, "Initial Puzzle")
    goal_clean = validate_matrix(goal_matrix, "Goal Puzzle")

    start_state = matrix_to_tuple(initial_clean)
    goal_state = matrix_to_tuple(goal_clean)

    inv_init = count_inversions(start_state)
    inv_goal = count_inversions(goal_state)
    if (inv_init % 2) != (inv_goal % 2):
        return {
            "status": "unsolvable",
            "error_type": "unsolvable",
            "message": "This configuration cannot be solved. Try another arrangement.",
            "initial_inversions": inv_init,
            "goal_inversions": inv_goal,
        }

    start_time = time.perf_counter()

    # Priority queue entries: (f_score, tie_breaker, g_score, state)
    counter = 0
    initial_h = manhattan_distance(start_state, goal_state)
    open_heap = [(initial_h, counter, 0, start_state)]
    g_scores = {start_state: 0}
    parent_map = {start_state: (None, None)}
    closed = set()
    explored = 0

    while open_heap:
        _f, _tie, g, current = heapq.heappop(open_heap)
        if current in closed:
            continue

        closed.add(current)
        explored += 1

        if current == goal_state:
            elapsed_ms = (time.perf_counter() - start_time) * 1000
            return build_solution_response(
                "Heuristic Search (A*)",
                initial_clean,
                goal_clean,
                goal_state,
                parent_map,
                explored,
                elapsed_ms,
            )

        if explored >= MAX_STATES_EXPLORED:
            break

        for next_state, move_info in get_neighbors(current):
            if next_state in closed:
                continue

            tentative_g = g + 1
            if tentative_g < g_scores.get(next_state, float("inf")):
                g_scores[next_state] = tentative_g
                parent_map[next_state] = (current, move_info)
                h = manhattan_distance(next_state, goal_state)
                counter += 1
                heapq.heappush(open_heap, (tentative_g + h, counter, tentative_g, next_state))

    return {
        "status": "unsolvable",
        "error_type": "unsolvable",
        "message": "This configuration cannot be solved. Try another arrangement.",
    }


def generate_shuffled_state(goal_matrix=None, moves=None):
    """Generate a simple, guaranteed-solvable puzzle by walking randomly from the goal."""
    goal_clean = (
        validate_matrix(goal_matrix, "Goal Puzzle")
        if goal_matrix is not None
        else DEFAULT_GOAL_STATE
    )
    goal_tuple = matrix_to_tuple(goal_clean)
    steps_count = random.randint(4, 7) if moves is None else max(1, min(int(moves), 12))

    current = goal_tuple
    previous = None
    visited = {current}

    for _ in range(steps_count):
        candidates = [n for n, _ in get_neighbors(current) if n != previous]
        fresh = [n for n in candidates if n not in visited]
        next_state = random.choice(fresh if fresh else candidates)
        previous = current
        current = next_state
        visited.add(current)

    if current == goal_tuple:
        current = random.choice([n for n, _ in get_neighbors(goal_tuple)])

    return tuple_to_matrix(current)
