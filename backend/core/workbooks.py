"""Work on versioned profile copies. Never launch an imported workbook."""

import csv
import re
from datetime import date, datetime
from io import BytesIO, StringIO
from pathlib import Path
from zipfile import ZipFile, BadZipFile

from openpyxl import Workbook, load_workbook
from openpyxl.utils import get_column_letter
from openpyxl.styles import Font, PatternFill
from sqlalchemy import select
from .database import Spreadsheet, SheetVersion

MAX_BYTES = 12 * 1024 * 1024
MAX_CELLS = 500_000
MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def inspect_archive(raw):
    import defusedxml.ElementTree as xml

    with ZipFile(BytesIO(raw)) as z:
        files = z.infolist()
        if len(files) > 2000 or sum(f.file_size for f in files) > 64 * 1024 * 1024:
            raise ValueError("Workbook exceeds the supported uncompressed size.")
        names = [f.filename.lower() for f in files]
        if any(
            any(
                t in n
                for t in ("vbaproject", "activex/", "macrosheets/", "embeddings/")
            )
            for n in names
        ):
            raise ValueError("Import a macro-free XLSX copy.")
        if "macroenabled" in z.read("[Content_Types].xml").decode().lower():
            raise ValueError("Import a macro-free XLSX copy.")
        for f in files:
            if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", f.filename):
                # Inspect actual cells; a claimed small dimension must not mask a sparse huge sheet.
                from openpyxl.utils.cell import coordinate_to_tuple

                largest_row = largest_col = 0
                with z.open(f) as stream:
                    for _, elem in xml.iterparse(stream, events=("end",)):
                        if elem.tag.endswith("}c") and elem.get("r"):
                            r, c = coordinate_to_tuple(elem.get("r"))
                            largest_row, largest_col = (
                                max(largest_row, r),
                                max(largest_col, c),
                            )
                            if largest_row * largest_col > MAX_CELLS:
                                raise ValueError("Worksheet exceeds 500,000 cells.")
                        elem.clear()
        return names


def store_value(cell, value):
    cell.value = value
    if isinstance(value, str):
        cell.data_type = "s"


def save(book):
    for ws in book:
        if ws.max_row * ws.max_column > MAX_CELLS:
            raise ValueError("Worksheet exceeds 500,000 cells.")
    buf = BytesIO()
    book.save(buf)
    raw = buf.getvalue()
    if len(raw) > MAX_BYTES:
        raise ValueError("Workbook exceeds 12 MB.")
    check = load_workbook(BytesIO(raw), read_only=True)
    try:
        if check.sheetnames != book.sheetnames:
            raise ValueError("Workbook verification failed.")
    finally:
        check.close()
    return raw


def import_file(name, raw):
    if len(raw) > MAX_BYTES:
        raise ValueError("Files are limited to 12 MB.")
    suffix = Path(name).suffix.lower()
    try:
        if suffix == ".xlsx":
            inspect_archive(raw)
            test = load_workbook(BytesIO(raw), read_only=True)
            test.close()
            return raw
        wb = Workbook()
        if suffix == ".csv":
            width = 0
            for i, row in enumerate(
                csv.reader(StringIO(raw.decode("utf-8-sig"), newline="")), 1
            ):
                width = max(width, len(row))
                if i * width > MAX_CELLS:
                    raise ValueError("CSV exceeds 500,000 cells.")
                for j, v in enumerate(row, 1):
                    store_value(wb.active.cell(i, j), v)
        elif suffix == ".xls":
            import xlrd

            source = xlrd.open_workbook(file_contents=raw, on_demand=True)
            wb.remove(wb.active)
            for sheet in source.sheets():
                if sheet.nrows * sheet.ncols > MAX_CELLS:
                    raise ValueError("Worksheet exceeds 500,000 cells.")
                ws = wb.create_sheet(sheet.name)
                for r in range(sheet.nrows):
                    for c, cell in enumerate(sheet.row(r), 1):
                        v = cell.value
                        if cell.ctype == xlrd.XL_CELL_DATE:
                            v = xlrd.xldate_as_datetime(v, source.datemode)
                        store_value(ws.cell(r + 1, c), v)
            source.release_resources()
        else:
            raise ValueError("Choose XLSX, XLS or UTF-8 CSV.")
        return save(wb)
    except (BadZipFile, KeyError, UnicodeError) as exc:
        raise ValueError(
            "Cannot open this file. Supply an unlocked workbook or UTF-8 CSV."
        ) from exc


def writable(raw):
    names = inspect_archive(raw)
    if any(
        any(
            t in n
            for t in (
                "drawings/",
                "charts/",
                "pivottables/",
                "slicers",
                "externallinks/",
                "customxml/",
                "querytables/",
                "connections.xml",
                "threadedcomments/",
            )
        )
        for n in names
    ):
        raise ValueError(
            "This workbook has advanced objects. Generate a separate report or edit a copy in Excel."
        )
    import warnings

    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        book = load_workbook(BytesIO(raw), rich_text=True)
    if any(
        "not supported" in str(w.message).lower() or "removed" in str(w.message).lower()
        for w in caught
    ):
        raise ValueError(
            "This workbook contains features that cannot be preserved by the local editor."
        )
    return book


def style_sheet(ws):
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="244854")
        ws.column_dimensions[cell.column_letter].width = 24
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions


async def lookup(db, uid, key):
    query = select(Spreadsheet).where(Spreadsheet.user_id == uid)
    if isinstance(key, int):
        query = query.where(Spreadsheet.id == key)
    else:
        query = query.where(Spreadsheet.name == key)
    rows = list(await db.scalars(query.limit(2)))
    if len(rows) != 1:
        raise ValueError("List spreadsheets and choose the workbook by ID.")
    return rows[0]


async def contents(db, book, rev=None):
    version = await db.get(SheetVersion, (book.id, rev or book.revision))
    if not version:
        raise ValueError("Workbook revision not found.")
    return version.content


async def create(db, uid, name, raw, change, original=None):
    book = Spreadsheet(user_id=uid, name=name, revision=1, original=original)
    db.add(book)
    await db.flush()
    db.add(SheetVersion(book_id=book.id, revision=1, content=raw, change=change))
    return book


def version(db, book, raw, change):
    book.revision += 1
    db.add(
        SheetVersion(
            book_id=book.id, revision=book.revision, content=raw, change=change
        )
    )


def csv_export(raw, sheet):
    wb = load_workbook(BytesIO(raw), read_only=True, data_only=True)
    try:
        ws = wb[sheet] if sheet else wb.active
        stream = StringIO(newline="")
        writer = csv.writer(stream)
        for row in ws.values:
            writer.writerow(
                [
                    "'" + v
                    if isinstance(v, str)
                    and v.lstrip().startswith(("=", "+", "-", "@"))
                    else v
                    for v in row
                ]
            )
        return stream.getvalue().encode("utf-8-sig")
    finally:
        wb.close()


def xls_export(raw):
    import xlwt
    import xlrd

    source = load_workbook(BytesIO(raw), read_only=True, data_only=True)
    result = xlwt.Workbook()
    date_style = xlwt.easyxf(num_format_str="YYYY-MM-DD HH:MM")
    try:
        for ws in source:
            if ws.max_row > 65536 or ws.max_column > 256:
                raise ValueError("This worksheet exceeds the XLS format limits.")
            target = result.add_sheet(ws.title)
            for r, row in enumerate(ws.values):
                for c, v in enumerate(row):
                    if v is not None:
                        if isinstance(v, (datetime, date)):
                            target.write(r, c, v, date_style)
                        else:
                            target.write(r, c, v)
        buf = BytesIO()
        result.save(buf)
        checked = xlrd.open_workbook(file_contents=buf.getvalue(), on_demand=True)
        try:
            if checked.sheet_names() != source.sheetnames:
                raise ValueError("XLS verification failed.")
        finally:
            checked.release_resources()
        return buf.getvalue()
    finally:
        source.close()
