import asyncio
from datetime import date, datetime, timedelta
from io import BytesIO
import re
from typing import Literal

from openpyxl import Workbook, load_workbook
from openpyxl.utils.cell import coordinate_to_tuple
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import PatternFill
from pydantic import Field
from sqlalchemy import select
from backend.core import workbooks as files
from backend.core.sheet_templates import HEADERS
from backend.core import sheet_analysis as analysis
from backend.core.database import ActivityLog, Spreadsheet, SheetVersion
from backend.core.schemas import Input, Result
from .base import BaseSkill

Scalar = str | float | int | bool | None


class SheetCommand(Input):
    action: Literal[
        "list",
        "inspect",
        "search",
        "diagnose_formula",
        "analyze",
        "count_distinct",
        "compare",
        "create",
        "report",
        "dashboard",
        "pivot",
        "activity_report",
        "merge",
        "add_sheet",
        "rename_sheet",
        "copy_sheet",
        "append",
        "set_cell",
        "formula",
        "insert_rows",
        "delete_rows",
        "insert_columns",
        "delete_columns",
        "deduplicate",
        "deduplicate_report",
        "conditional_format",
        "validation",
        "trim",
        "history",
        "restore",
    ]
    workbook_id: int | None = Field(None, gt=0)
    other_workbook_id: int | None = Field(None, gt=0)
    name: str = Field("", max_length=180)
    sheet: str = Field("", max_length=31)
    other_sheet: str = Field("", max_length=31)
    cell: str = Field("A1", pattern=r"^[A-Z]{1,3}[1-9][0-9]{0,6}$")
    rows: list[list[Scalar]] = Field(default_factory=list, max_length=1000)
    value: Scalar = None
    column: str = Field("", max_length=200)
    date_column: str = Field("", max_length=200)
    template: Literal[
        "",
        "attendance",
        "timesheet",
        "employees",
        "expenses",
        "projects",
        "activities",
        "coordination",
        "financial",
        "inventory",
        "applications",
        "sales",
    ] = ""
    month: str = Field("", pattern=r"^(|[0-9]{4}-(0[1-9]|1[0-2]))$")
    filters: dict[str, str] = Field(default_factory=dict, max_length=12)
    group_by: str = Field("", max_length=200)
    period: Literal["today", "last_7_days", "this_month"] = "today"
    choices: list[str] = Field(default_factory=list, max_length=30)
    position: int = Field(1, ge=1, le=500000)
    count: int = Field(1, ge=1, le=1000)
    revision: int | None = Field(None, gt=0)
    day: date | None = None


FORMULAS = set(
    "SUM AVERAGE COUNT COUNTA COUNTIF COUNTIFS IF IFERROR IFS SUMIF SUMIFS VLOOKUP HLOOKUP XLOOKUP INDEX MATCH DATE DAY MONTH YEAR TODAY NOW EOMONTH WORKDAY NETWORKDAYS ROUND ABS MIN MAX PMT PV FV NPV IRR FILTER SORT UNIQUE SEQUENCE TEXT AND OR ISBLANK".split()
)
EDIT = {
    "add_sheet",
    "rename_sheet",
    "copy_sheet",
    "append",
    "set_cell",
    "formula",
    "insert_rows",
    "delete_rows",
    "insert_columns",
    "delete_columns",
    "deduplicate",
    "conditional_format",
    "validation",
    "trim",
    "restore",
}


def apply_edit(raw, a):
    wb = files.writable(raw)
    ws = wb[a.sheet] if a.sheet in wb.sheetnames else wb.active
    if a.sheet and a.sheet not in wb.sheetnames:
        raise ValueError("Worksheet not found.")
    if ws.protection.sheet or wb.security and wb.security.lockStructure:
        raise ValueError("Edit an authorized unlocked workbook copy.")
    structural = {
        "rename_sheet",
        "insert_rows",
        "delete_rows",
        "insert_columns",
        "delete_columns",
        "deduplicate",
    }
    if a.action in structural and (
        wb.defined_names
        or any(
            s.tables
            or s.merged_cells.ranges
            or s.conditional_formatting
            or s.data_validations.dataValidation
            or any(c.data_type == "f" for c in s._cells.values())
            for s in wb
        )
    ):
        raise ValueError(
            "Structural edits may invalidate references. Use a plain-data copy or perform this edit in Excel."
        )
    if a.action in {"add_sheet", "copy_sheet", "rename_sheet"}:
        if not a.other_sheet or a.other_sheet.lower() in {
            s.lower() for s in wb.sheetnames
        }:
            raise ValueError("Choose an unused worksheet name.")
        if a.action == "add_sheet":
            wb.create_sheet(a.other_sheet)
        elif a.action == "rename_sheet":
            ws.title = a.other_sheet
        else:
            wb.copy_worksheet(ws).title = a.other_sheet
    elif a.action == "append":
        if not a.rows:
            raise ValueError("Provide rows to append.")
        for row in a.rows:
            r = ws.max_row + 1
            for j, v in enumerate(row, 1):
                files.store_value(ws.cell(r, j), v)
    elif a.action in {"formula", "set_cell", "conditional_format"}:
        r, c = coordinate_to_tuple(a.cell)
        if max(r, ws.max_row) * max(c, ws.max_column) > files.MAX_CELLS:
            raise ValueError("Cell outside supported area.")
        if a.action == "formula":
            expr = str(a.value)
            funcs = re.findall(r"([A-Za-z_][A-Za-z_0-9.]*)\s*\(", expr)
            if (
                not expr.startswith("=")
                or len(expr) > 2048
                or any(t in expr for t in ("[", "]", "|", "http:", "https:"))
                or any(f.upper() not in FORMULAS for f in funcs)
            ):
                raise ValueError(
                    "Choose a supported local formula without external references."
                )
            ws[a.cell] = expr
        elif a.action == "conditional_format":
            if not isinstance(a.value, (int, float)):
                raise ValueError("Supply a numeric threshold.")
            ws.conditional_formatting.add(
                a.cell,
                CellIsRule(
                    operator="greaterThan",
                    formula=[str(a.value)],
                    fill=PatternFill("solid", fgColor="FFE4A3"),
                ),
            )
        else:
            files.store_value(ws[a.cell], a.value)
    elif a.action == "validation":
        from openpyxl.worksheet.datavalidation import DataValidation

        if (
            not a.choices
            or any(
                not v or any(ch in v for ch in (",", '"', chr(10))) for v in a.choices
            )
            or len(",".join(a.choices)) > 250
        ):
            raise ValueError("Choose short dropdown options without commas or quotes.")
        dv = DataValidation(
            type="list",
            formula1='"' + ",".join(a.choices) + '"',
            allow_blank=True,
            showErrorMessage=True,
        )
        dv.error = "Select a value from the list."
        ws.add_data_validation(dv)
        dv.add(a.cell)
    elif a.action == "trim":
        headers = [c.value for c in ws[1]]
        if a.column not in headers:
            raise ValueError("Choose a column to clean.")
        for (cell,) in ws.iter_rows(
            min_row=2,
            min_col=headers.index(a.column) + 1,
            max_col=headers.index(a.column) + 1,
        ):
            if isinstance(cell.value, str) and cell.data_type == "s":
                files.store_value(cell, cell.value.strip())
    elif a.action == "deduplicate":
        headers = [c.value for c in ws[1]]
        if a.column and a.column not in headers:
            raise ValueError("Unknown duplicate key.")
        seen = set()
        remove = []
        for i, row in enumerate(ws.values, 1):
            if i == 1:
                continue
            key = row[headers.index(a.column)] if a.column else row
            if key in seen:
                remove.append(i)
            else:
                seen.add(key)
        for i in reversed(remove):
            ws.delete_rows(i)
    else:
        methods = {
            "insert_rows": ws.insert_rows,
            "delete_rows": ws.delete_rows,
            "insert_columns": ws.insert_cols,
            "delete_columns": ws.delete_cols,
        }
        methods[a.action](a.position, a.count)
    return files.save(wb)


class SpreadsheetSkill(BaseSkill):
    name = "spreadsheet"
    description = (
        "Manage versioned spreadsheets. List to locate workbook IDs, inspect headers before analysis. "
        "Filter by exact column values and month; distinct counts use column. Create from header and data rows; "
        "Use deduplicate_report to remove identical full rows, sum a numeric column and create a verified report in one approved transaction. "
        "report groups data with a chart. Use activity_report for completed Arman actions on a local day. "
        "Merge matching headers, compare filters, edit worksheets and formulas, or restore a revision."
    )
    parameters_schema = SheetCommand
    risk_level = "requires_approval"

    def requires_approval(self, args):
        return args.action in EDIT or args.action == "deduplicate_report"

    async def prepare(self, args, ctx):
        book = await files.lookup(ctx.db, ctx.user_id, args.workbook_id or args.name)
        if args.action == "deduplicate_report":
            args=args.model_copy(update={"revision":book.revision,"workbook_id":book.id})
        return dict(
            args.model_dump(mode="json"),
            subject=args.action.replace("_", " ").title(),
            destination=f"{book.name} · #{book.id} · v{book.revision}",
            draft_body=args.model_dump_json(exclude_defaults=True)[:8000],
        )

    async def execute(self, a, ctx):
        db, uid = ctx.db, ctx.user_id
        if a.action == "list":
            rows = await db.execute(
                select(Spreadsheet.id, Spreadsheet.name, Spreadsheet.revision).where(
                    Spreadsheet.user_id == uid
                )
            )
            return Result(
                message="Available spreadsheets.",
                data={"items": [dict(r) for r in rows.mappings()]},
            )
        if a.action == "activity_report":
            import pandas as pd

            day = a.day or date.today()
            start = (
                day
                if a.period == "today"
                else (
                    day.replace(day=1)
                    if a.period == "this_month"
                    else day - timedelta(days=6)
                )
            )
            rows = await db.scalars(
                select(ActivityLog).where(
                    ActivityLog.user_id == uid,
                    ActivityLog.label.in_(["Executed", "Completed", "Draft approved"]),
                )
            )
            data = [
                [r.timestamp, r.run_id, r.skill, r.label]
                for r in rows
                if start
                <= datetime.fromisoformat(r.timestamp).astimezone().date()
                <= day
            ]
            df = pd.DataFrame(data, columns=["Time", "Request", "Skill", "Activity"])
            raw = await asyncio.to_thread(analysis.report, df, a)
            book = await files.create(
                db,
                uid,
                a.name or f"Activities {day}.xlsx",
                raw,
                "Generated activity report",
            )
        elif a.action == "create":

            def build():
                wb = Workbook()
                ws = wb.active
                ws.title = a.sheet or "Records"
                for i, row in enumerate(
                    ([HEADERS[a.template]] if a.template else []) + a.rows, 1
                ):
                    for j, v in enumerate(row, 1):
                        files.store_value(ws.cell(i, j), v)
                if a.rows or a.template:
                    files.style_sheet(ws)
                return files.save(wb)

            book = await files.create(
                db,
                uid,
                a.name or "Workbook.xlsx",
                await asyncio.to_thread(build),
                "Created",
            )
        else:
            book = await files.lookup(db, uid, a.workbook_id or a.name)
            if a.action == "history":
                rows = await db.execute(
                    select(SheetVersion.revision, SheetVersion.change).where(
                        SheetVersion.book_id == book.id
                    )
                )
                return Result(
                    message="Workbook history.",
                    data={"items": [dict(r) for r in rows.mappings()]},
                )
            raw = await files.contents(db, book)
            if a.action == "deduplicate_report":
                if a.revision and a.revision != book.revision:
                    raise ValueError("The workbook changed. Review the current revision before cleaning it.")
                if a.filters or a.month or a.group_by:
                    raise ValueError("Use a plain full-sheet request for this operation.")
                def clean_report():
                    import pandas as pd
                    original=analysis.frame(raw,a.sheet)
                    cleaned=apply_edit(raw,a.model_copy(update={"action":"deduplicate","column":""}))
                    frame=analysis.frame(cleaned,a.sheet)
                    candidates=[c for c in frame if not frame[c].dropna().empty and
                                pd.to_numeric(frame[c].dropna(),errors="coerce").notna().all() and
                                not pd.api.types.is_bool_dtype(frame[c])]
                    column=a.column or (candidates[0] if len(candidates)==1 else "")
                    if column not in candidates:
                        raise ValueError("Specify one numeric column to total.")
                    if frame.duplicated().any():raise ValueError("Duplicate rows remain.")
                    options=a.model_copy(update={"column":column})
                    total=analysis.analyze(frame,options)["total"]
                    report=analysis.report(frame,options)
                    verify=load_workbook(BytesIO(report),read_only=True,data_only=True)
                    try:
                        if dict(verify["Summary"].values).get("total") != total:
                            raise ValueError("Report total failed verification.")
                    finally:verify.close()
                    return cleaned,report,column,total,len(original)-len(frame)
                cleaned,report,column,total,removed=await asyncio.to_thread(clean_report)
                if removed:files.version(db,book,cleaned,"Remove identical rows")
                output=await files.create(db,uid,"Cleaned report.xlsx",report,"Verified deduplication report")
                return Result(message=f"Removed {removed} duplicate rows. Total {column}: {total:g}. Saved Cleaned report.xlsx.",
                              data={"source_id":book.id,"revision":book.revision,"workbook_id":output.id,"total":total,"removed":removed})
            if a.action in EDIT:
                if a.action == "restore" and not a.revision:
                    raise ValueError("Choose a revision to restore.")
                edited = (
                    await files.contents(db, book, a.revision)
                    if a.action == "restore"
                    else await asyncio.to_thread(apply_edit, raw, a)
                )
                files.version(db, book, edited, a.action)
            elif a.action == "diagnose_formula":

                def diagnose():
                    from openpyxl.formula.tokenizer import Tokenizer

                    wb = load_workbook(BytesIO(raw), read_only=True)
                    cached = load_workbook(BytesIO(raw), read_only=True, data_only=True)
                    try:
                        ws = wb[a.sheet] if a.sheet else wb.active
                        f = ws[a.cell]
                        if f.data_type != "f":
                            raise ValueError("This cell does not contain a formula.")
                        formula = (
                            f.value
                            if isinstance(f.value, str)
                            else str(getattr(f.value, "text", ""))
                        )
                        value = cached[ws.title][a.cell].value
                        return {
                            "formula": formula,
                            "cached_value": str(value) if value is not None else None,
                            "broken_reference": "#REF!" in formula,
                            "functions": [
                                t.value[:-1]
                                for t in Tokenizer(formula).items
                                if t.type == "FUNC" and t.subtype == "OPEN"
                            ],
                        }
                    finally:
                        wb.close()
                        cached.close()

                return Result(
                    message="Inspected formula and saved result.",
                    data=await asyncio.to_thread(diagnose),
                )
            elif a.action == "inspect":

                def inspect():
                    wb = load_workbook(BytesIO(raw), read_only=True)
                    try:
                        return {
                            ws.title: {
                                "rows": ws.max_row,
                                "columns": ws.max_column,
                                "headers": [str(v) for v in next(iter(ws.values), ())][
                                    :100
                                ],
                            }
                            for ws in wb
                        }
                    finally:
                        wb.close()

                return Result(
                    message="Workbook structure.", data=await asyncio.to_thread(inspect)
                )
            else:
                other = None
                if a.action in {"compare", "merge"}:
                    otherbook = await files.lookup(
                        db, uid, a.other_workbook_id or book.id
                    )
                    other = await files.contents(db, otherbook)

                def process():
                    import pandas as pd
                    frame = analysis.frame(raw, a.sheet)
                    if a.action == "count_distinct":
                        if not a.month or not a.column or not isinstance(a.value,str) or not a.value.strip() or a.filters or a.date_column:
                            raise ValueError("Specify a column, status and month for the distinct count.")
                        return analysis.distinct_by_status(frame, a)
                    df = analysis.select_rows(frame, a)
                    if a.action == "analyze":
                        return analysis.analyze(df, a)
                    if a.action == "search":
                        if a.value is not None:
                            df = df[
                                df.astype(str)
                                .apply(
                                    lambda c: c.str.contains(
                                        str(a.value), case=False, regex=False
                                    )
                                )
                                .any(axis=1)
                            ]
                        return {
                            "matches": len(df),
                            "rows": df.head(30)
                            .fillna("")
                            .astype(str)
                            .to_dict("records"),
                        }
                    if other:
                        second = analysis.select_rows(
                            analysis.frame(other, a.other_sheet), a
                        )
                        if a.action == "compare":
                            return {
                                "first": analysis.analyze(df, a),
                                "second": analysis.analyze(second, a),
                            }
                        if list(df.columns) != list(second.columns):
                            raise ValueError("Merge requires matching headers.")
                        df = pd.concat([df, second], ignore_index=True)
                    report = analysis.report(df, a)
                    if a.action == "pivot":
                        from backend.core.native_excel import native_pivot

                        if not a.group_by or df.empty:
                            raise ValueError(
                                "Choose a grouping column and nonempty data."
                            )
                        return native_pivot(report, a.group_by, a.column)
                    return report

                result = await asyncio.to_thread(process)
                if isinstance(result, dict):
                    if a.action == "count_distinct":
                        count, rows = result["distinct"], result["rows"]
                        return Result(message=f"Distinct count for {result['column']}: {count}. Found {rows} matching "
                                      f"{'row' if rows == 1 else 'rows'} marked {a.value} in {a.month}.", data=result)
                    return Result(message="Spreadsheet analysis complete.", data=result)
                source = book
                book = await files.create(
                    db,
                    uid,
                    a.name if a.workbook_id and a.name else "Report.xlsx",
                    result,
                    a.action,
                )
                if a.action == "dashboard":
                    from backend.core.database import DashboardLink

                    db.add(
                        DashboardLink(
                            report_id=book.id,
                            source_id=source.id,
                            source_revision=source.revision,
                            options=a.model_dump(mode="json"),
                        )
                    )
        return Result(
            message=f"{book.name} saved and verified (version {book.revision}).",
            data={"workbook_id": book.id, "revision": book.revision},
        )
