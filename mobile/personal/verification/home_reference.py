"""Independent B01 control dimensions for private Android capture checks."""
from pathlib import Path
import xml.etree.ElementTree as ET


def voice_disk(name, width, height):
    if name == "Intermediate" and (width, height) == (390, 844):
        # Interpolation check only. No Atlas board exists at this size.
        return 195, 758, 65
    atlas = Path(__file__).resolve().parents[3] / "design/v6/Arman V6 Atlas"
    board = ET.parse(atlas / name / "B01.svg").getroot()
    assert (float(board.get("width")), float(board.get("height"))) == (width, height)
    disks = [node for node in board.iter() if node.tag.endswith("}rect")
             and node.get("fill", "").upper() == "#B9401E"
             and float(node.get("width")) == float(node.get("height"))
             and float(node.get("width")) >= 48 and float(node.get("y")) > height * .65]
    assert len(disks) == 1, "Expected one lower voice control in " + name
    disk = disks[0]
    diameter = float(disk.get("width"))
    return float(disk.get("x")) + diameter / 2, float(disk.get("y")) + diameter / 2, diameter
