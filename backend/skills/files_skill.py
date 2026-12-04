import asyncio
import hashlib
import os
import re
import shutil
import tempfile
from io import BytesIO
from pathlib import Path
from typing import Literal
from pydantic import Field
from backend.core.config import settings
from backend.core.schemas import Input,Result
from .base import BaseSkill


class FileRequest(Input):
    action:Literal["read_pdf","merge_pdf","extract_pdf_pages","read_word","append_word","create_word","create_slides","make_folder","move_file","copy_file","capture_screen"]
    name:str=Field(min_length=1,max_length=240)
    source:str=Field(default="",max_length=240)
    sources:list[str]=Field(default_factory=list,max_length=24,description="PDF filenames in merge order.")
    pages:list[int]=Field(default_factory=list,max_length=300,description="One-based PDF page numbers in the requested output order.")
    title:str=Field(default="",max_length=160)
    sections:list[str]=Field(default_factory=list,max_length=40,description="For Word, put each requested body paragraph here verbatim, preserving punctuation. For PowerPoint, use one string per slide with title and body separated by a newline.")


def path_for(name):
    if not settings.desktop_folder:raise ValueError("Set DESKTOP_FOLDER to a folder you want Arman to manage.")
    root=Path(settings.desktop_folder).resolve(strict=True)
    rel=Path(name)
    if rel.is_absolute() or any(p.startswith(".") or ":" in p for p in rel.parts):raise ValueError("Choose a visible path within the desktop folder.")
    path=(root/rel).resolve()
    if path==root or not path.is_relative_to(root):raise ValueError("Path outside the desktop folder.")
    return path


class Files(BaseSkill):
    name="desktop_documents"
    description="Work inside the configured desktop folder. Read Word or PDF text, merge PDFs, extract selected pages, append Word paragraphs to a new copy, create Word or PowerPoint files, make folders, copy or move files, or save a screenshot. Use name for the destination or file to read, source for one input, sources for PDFs in merge order and pages for one-based page numbers. For slides supply one section per slide, starting with its title on the first line."
    parameters_schema=FileRequest
    risk_level="requires_approval"

    async def prepare(self,a,ctx):
        path=path_for(a.name)
        detail=str(path)
        if a.action in {"move_file","copy_file","append_word","extract_pdf_pages"}:
            src=path_for(a.source)
            if not src.is_file():raise ValueError("Select a source file.")
            info=src.stat()
            detail=f"{src} ({info.st_size} bytes; modified {info.st_mtime_ns}) → {path}"
        if a.action=="merge_pdf":
            if len(a.sources)<2:raise ValueError("Choose at least two PDF files in merge order.")
            inputs=[path_for(name) for name in a.sources]
            if any(not item.is_file() for item in inputs):raise ValueError("One or more source PDFs are missing.")
            detail=", ".join(f"{item} ({item.stat().st_size} bytes, modified {item.stat().st_mtime_ns})" for item in inputs)+" → "+str(path)
        if a.action=="extract_pdf_pages":
            if not a.pages or min(a.pages)<1:raise ValueError("Choose page numbers starting at 1.")
            detail+=" · pages "+", ".join(map(str,a.pages))
        if a.action not in {"read_pdf","read_word"} and path.exists():raise ValueError("Choose a new destination name.")
        return dict(a.model_dump(),subject=a.action.replace("_"," ").title(),destination=detail,draft_body="\n".join(a.sections)[:4000])

    async def execute(self,a,ctx):
        await self.prepare(a,ctx)
        path=path_for(a.name)
        def work():
            if a.action=="copy_file":
                src=path_for(a.source)
                # Publish a verified, complete copy without replacing a concurrently created destination.
                with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
                    staged=Path(tmp.name)
                try:
                    shutil.copyfile(src,staged)
                    with src.open("rb") as original, staged.open("rb") as copy:
                        digest=hashlib.file_digest(original,"sha256").hexdigest()
                        if hashlib.file_digest(copy,"sha256").hexdigest()!=digest:
                            raise ValueError("The source changed during copying. Retry with a stable file.")
                    os.link(staged,path)
                finally:staged.unlink(missing_ok=True)
                return Result(message="Copied file to "+a.name,data={"bytes":path.stat().st_size,"sha256":digest})
            if a.action=="read_word":
                from docx import Document
                if path.suffix.lower()!=".docx" or path.stat().st_size>16_000_000:raise ValueError("Choose a DOCX under 16 MB.")
                doc=Document(path)
                lines=[p.text for p in doc.paragraphs]
                for table in doc.tables:
                    lines.extend(" | ".join(cell.text for cell in row.cells) for row in table.rows)
                return Result(message="Extracted Word text.",data={"text":"\n".join(lines)[:15000]})
            if a.action=="read_pdf":
                from pypdf import PdfReader
                if path.suffix.lower()!=".pdf" or path.stat().st_size>16_000_000:raise ValueError("Choose a PDF under 16 MB.")
                reader=PdfReader(path)
                if reader.is_encrypted:raise ValueError("Choose an unlocked PDF.")
                text="\n".join(reader.pages[i].extract_text() or "" for i in range(min(20,len(reader.pages))))[:15000]
                return Result(message="Extracted PDF text.",data={"text":text,"total_pages":len(reader.pages)})
            if a.action=="make_folder":path.mkdir();return Result(message="Created folder "+a.name)
            if a.action=="move_file":
                src=path_for(a.source)
                # Hard-link then unlink prevents replacement of an existing file on all supported platforms.
                os.link(src,path)
                try:src.unlink()
                except OSError:path.unlink();raise
                return Result(message="Moved file to "+a.name)
            data=BytesIO()
            if a.action in {"merge_pdf","extract_pdf_pages"}:
                from pypdf import PdfReader, PdfWriter
                if path.suffix.lower()!=".pdf":raise ValueError("Use a .pdf destination.")
                writer=PdfWriter()
                inputs=[path_for(a.source)] if a.action=="extract_pdf_pages" else [path_for(item) for item in a.sources]
                if sum(item.stat().st_size for item in inputs)>64_000_000:raise ValueError("Choose up to 64 MB of PDF input.")
                for item in inputs:
                    if item.suffix.lower()!=".pdf":raise ValueError("Choose PDF input files.")
                    reader=PdfReader(item)
                    if reader.is_encrypted:raise ValueError("Choose unlocked PDFs.")
                    selected=[n-1 for n in a.pages] if a.action=="extract_pdf_pages" else range(len(reader.pages))
                    if any(i>=len(reader.pages) for i in selected):raise ValueError("A selected page exceeds the source page count.")
                    for i in selected:writer.add_page(reader.pages[i])
                writer.write(data)
                data.seek(0)
                if len(PdfReader(data).pages)!=len(writer.pages):raise ValueError("The output PDF failed page verification.")
            elif a.action in {"create_word","append_word"}:
                from docx import Document
                if path.suffix.lower()!=".docx":raise ValueError("Use a .docx filename.")
                if a.action=="append_word":
                    src=path_for(a.source)
                    if src.suffix.lower()!=".docx" or src.stat().st_size>16_000_000 or not a.sections:raise ValueError("Choose a DOCX under 16 MB and supply the new paragraphs.")
                    doc=Document(src)
                else:
                    doc=Document()
                    doc.add_heading(a.title or path.stem,0)
                for section in a.sections:doc.add_paragraph(section)
                doc.save(data);data.seek(0);Document(data)
            elif a.action=="create_slides":
                from pptx import Presentation
                if path.suffix.lower()!=".pptx":raise ValueError("Use a .pptx filename.")
                ppt=Presentation()
                for text in a.sections or [a.title or path.stem]:
                    head,_,body=text.partition("\n")
                    slide=ppt.slides.add_slide(ppt.slide_layouts[1]);slide.shapes.title.text=head;slide.placeholders[1].text=body
                ppt.save(data);data.seek(0);Presentation(data)
            else:
                from PIL import ImageGrab
                if path.suffix.lower()!=".png":raise ValueError("Choose a .png filename.")
                ImageGrab.grab().save(data,format="PNG")
            # Exclusive create leaves previously existing files intact.
            with path.open("xb") as f:
                try:f.write(data.getvalue());f.flush();os.fsync(f.fileno())
                except Exception:
                    f.close();path.unlink(missing_ok=True);raise
            return Result(message="Saved "+a.name,data={"bytes":path.stat().st_size})
        return await asyncio.to_thread(work)
