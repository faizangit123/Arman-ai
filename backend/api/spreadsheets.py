import asyncio
from pathlib import Path
from urllib.parse import quote
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile
from fastapi.responses import Response
from backend.core import workbooks
from backend.core.auth import get_current_user

router = APIRouter(prefix="/spreadsheets")


@router.post("")
async def upload(request: Request, file: UploadFile, user=Depends(get_current_user)):
    if not request.headers.get("X-Profile-Id"):
        raise HTTPException(403, "Import from your local workspace.")
    raw = await file.read(workbooks.MAX_BYTES + 1)
    name = Path(file.filename or "Workbook.xlsx").name[:180]
    try:
        content = await asyncio.to_thread(workbooks.import_file, name, raw)
    except Exception as exc:
        raise HTTPException(
            422,
            str(exc)
            if isinstance(exc, ValueError)
            else "Import failed. Supply an unlocked XLSX, XLS or UTF-8 CSV.",
        ) from exc
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        await agent.check_pause(db)
        book = await workbooks.create(
            db, user.id, name, content, "Imported", raw if content != raw else None
        )
    agent.events.publish(user.id, {"type": "refresh"})
    return {"id": book.id, "revision": book.revision}


@router.get("/{book_id}")
async def download(
    book_id: int,
    request: Request,
    format: Literal["xlsx", "xls", "csv", "original"] = "xlsx",
    sheet: str = "",
    revision: int | None = None,
    user=Depends(get_current_user),
):
    async with request.app.state.sessions() as db:
        try:
            book = await workbooks.lookup(db, user.id, book_id)
            raw = await workbooks.contents(db, book, revision)
            name = Path(book.name).stem + "." + format
            mime = workbooks.MIME
            if format == "csv":
                raw = await asyncio.to_thread(workbooks.csv_export, raw, sheet)
                mime = "text/csv"
            if format == "xls":
                raw = await asyncio.to_thread(workbooks.xls_export, raw)
                mime = "application/vnd.ms-excel"
            if format == "original":
                raw = book.original or await workbooks.contents(db, book, 1)
                name = book.name
                mime = "application/octet-stream"
        except (ValueError, KeyError) as exc:
            raise HTTPException(
                404, "Workbook, worksheet or version unavailable."
            ) from exc
    return Response(
        raw,
        media_type=mime,
        headers={
            "Content-Disposition": "attachment; filename*=UTF-8''"
            + quote(name, safe="")
        },
    )


@router.post("/feeds/{feed_id}/stop")
async def stop_feed(feed_id: int, request: Request, user=Depends(get_current_user)):
    from backend.core.database import SheetFeed

    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        feed = await db.get(SheetFeed, feed_id)
        if not feed or feed.user_id != user.id:
            raise HTTPException(404, "Feed not found.")
        feed.enabled = False
    agent.events.publish(user.id, {"type": "refresh"})
    return {"message": "Stopped message feed."}
