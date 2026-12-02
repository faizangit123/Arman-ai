from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import select

from backend.core.auth import get_current_user
from backend.core.database import Note

router = APIRouter(prefix="/documents")


@router.post("")
async def import_text(
    request: Request, file: UploadFile, user=Depends(get_current_user)
):
    if not request.headers.get("X-Profile-Id"):
        raise HTTPException(403, "Import the file from the local workspace.")
    raw = await file.read(48001)
    if len(raw) > 48000:
        raise HTTPException(413, "Import up to 12,000 characters of text at a time.")
    try:
        body = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(422, "Choose a UTF-8 text or Markdown file.") from exc
    if not body.strip() or len(body) > 12000 or "\0" in body:
        raise HTTPException(422, "Choose a text document of 1–12,000 characters.")
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        await agent.check_pause(db)
        row = Note(
            user_id=user.id,
            folder="Inbox",
            title=(file.filename or "Untitled")[:240],
            body=body,
        )
        db.add(row)
        await db.flush()
        note_id = row.id
    agent.events.publish(user.id, {"type": "refresh"})
    return {"id": note_id}


@router.get("/{note_id}", response_class=PlainTextResponse)
async def download(note_id: int, request: Request, user=Depends(get_current_user)):
    async with request.app.state.sessions() as db:
        row = await db.scalar(
            select(Note).where(Note.user_id == user.id, Note.id == note_id)
        )
        if not row:
            raise HTTPException(404, "Document not found.")
        return PlainTextResponse(
            row.body,
            headers={
                "Content-Disposition": f'attachment; filename="arman-note-{row.id}.txt"'
            },
        )
