"""Check the installed document tools against real files in a disposable folder."""
import asyncio
import os
from pathlib import Path
import sys
import tempfile

from pptx import Presentation
from pypdf import PdfReader, PdfWriter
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
    async def run(action,name,**arguments):
        return await files.execute(FileRequest(action=action,name=name,**arguments),None)

    await run("create_word","agenda.docx",title="Agenda",sections=["Bring the folder."])
    await run("append_word","revised.docx",source="agenda.docx",sections=["Meet at noon."])
    assert "Meet at noon." in (await run("read_word","revised.docx")).data["text"]
    assert "Meet at noon." not in (await run("read_word","agenda.docx")).data["text"]
    await run("copy_file","backup.docx",source="agenda.docx")
    assert (folder/"backup.docx").read_bytes()==(folder/"agenda.docx").read_bytes()
    writer=PdfWriter()
    writer.add_blank_page(width=400,height=200)
    writer.write(folder/"other.pdf")
    await run("merge_pdf","merged.pdf",sources=["notes.pdf","other.pdf"])
    assert [page.mediabox.width for page in PdfReader(folder/"merged.pdf").pages]==[300,400]
    await run("extract_pdf_pages","selection.pdf",source="merged.pdf",pages=[2,1])
    assert [page.mediabox.width for page in PdfReader(folder/"selection.pdf").pages]==[400,300]
    assert "blue folder" in PdfReader(folder/"selection.pdf").pages[1].extract_text()
    for action,name,args in [("extract_pdf_pages","bad.pdf",dict(source="merged.pdf",pages=[3])),
                             ("copy_file","backup.docx",dict(source="revised.docx"))]:
        try:await run(action,name,**args)
        except ValueError:pass
        else:raise AssertionError("Expected invalid page or existing destination to be rejected.")
    assert not (folder/"bad.pdf").exists()
    assert (folder/"backup.docx").read_bytes()==(folder/"agenda.docx").read_bytes()
    print("Verified PDF text, merge and page extraction, Word append and readback, file copies, overwrite protection and PowerPoint slides.")


if __name__ == "__main__":
    sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
    with tempfile.TemporaryDirectory() as profile:
        os.environ.update(ARMAN_DATA_DIR=profile, DESKTOP_FOLDER=profile)
        asyncio.run(verify(Path(profile)))
