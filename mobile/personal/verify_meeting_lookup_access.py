"""Deny and restore Calendar access for a direct meeting question on an empty emulator."""
from verify_meeting import reduced_motion
from verify_meeting_access import check


if __name__ == "__main__":
    with reduced_motion():
        check(lookup=True)
