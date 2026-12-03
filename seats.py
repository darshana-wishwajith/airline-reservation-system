"""Cabin seat layout shared by the booking and admin APIs.

Every aircraft uses a 3-3 layout (A B C | D E F). Seats are numbered row by
row, so an aircraft with capacity N has seats 1A .. up to the N-th seat.
"""
import re

SEAT_COLUMNS = "ABCDEF"
SEAT_RE = re.compile(r"^([1-9][0-9]{0,2})([A-F])$")


def valid_seat(label, capacity):
    """True when label (e.g. '12A') exists on an aircraft with this many seats."""
    match = SEAT_RE.match(label or "")
    if not match:
        return False
    row, column = int(match.group(1)), match.group(2)
    seat_index = (row - 1) * len(SEAT_COLUMNS) + SEAT_COLUMNS.index(column) + 1
    return seat_index <= capacity
