import asyncio
import os
import re
from io import BytesIO
from pathlib import Path
from typing import Literal
from pydantic import Field
from backend.core.config import settings
from backend.core.schemas import Input,Result
from .base import BaseSkill


class FileRequest(Input):
    action:Literal["read_pdf","create_word","create_slides","make_folder","move_file","capture_screen"]
    name:str=Field(min_length=1,max_length=240)
    source:str=Field(default="",max_length=240)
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
    description="Work inside the configured desktop folder: extract PDF text, create Word or PowerPoint files, create folders, move one file or save a screenshot. For slides supply one section per slide, starting with its title on the first line."
    parameters_schema=FileRequest
    risk_level="requires_approval"

    async def prepare(self,a,ctx):
        path=path_for(a.name)
        detail=str(path)
        if a.action=="move_file":
            src=path_for(a.source)
            if not src.is_file():raise ValueError("Select a source file.")
            info=src.stat()
            detail=f"{src} ({info.st_size} bytes; modified {info.st_mtime_ns}) → {path}"
        if a.action!="read_pdf" and path.exists():raise ValueError("Choose a new destination name.")
        return dict(a.model_dump(),subject=a.action.replace("_"," ").title(),destination=detail,draft_body="\n".join(a.sections)[:4000])

    async def execute(self,a,ctx):
        await self.prepare(a,ctx)
        path=path_for(a.name)
        def work():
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
            if a.action=="create_word":
                from docx import Document
                if path.suffix.lower()!=".docx":raise ValueError("Use a .docx filename.")
                doc=Document();doc.add_heading(a.title or path.stem,0)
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
