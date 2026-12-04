"""Check the installed document tools against real files in a disposable folder."""
import asyncio
import os
from pathlib import Path
import sys
import tempfile

from pptx import Presentation
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject


def sample_pdf(path):
    writer = PdfWriter()
    page = writer.add_blank_page(width=300, height=200)
    font = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})
    })
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 20 90 Td (Collect the blue folder.) Tj ET")
    page.replace_contents(stream)
    writer.write(path)


async def verify(folder):
    from backend.skills.files_skill import FileRequest, Files

    files = Files()
    sample_pdf(folder / "notes.pdf")
    result = await files.execute(FileRequest(action="read_pdf", name="notes.pdf"), None)
    assert result.data["total_pages"] == 1
    assert result.data["text"].strip() == "Collect the blue folder."

    sections = ["Packing list\nBlue folder", "Departure\nFriday morning"]
    await files.execute(FileRequest(action="create_slides", name="trip.pptx", sections=sections), None)
    slides = Presentation(folder / "trip.pptx").slides
    actual = [f"{s.shapes.title.text}\n{s.placeholders[1].text}" for s in slides]
    assert actual == sections, actual
    print("Installed document tools extracted the expected PDF text and wrote two verified PowerPoint slides.")


if __name__ == "__main__":
    sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
    with tempfile.TemporaryDirectory() as profile:
        os.environ.update(ARMAN_DATA_DIR=profile, DESKTOP_FOLDER=profile)
        asyncio.run(verify(Path(profile)))
