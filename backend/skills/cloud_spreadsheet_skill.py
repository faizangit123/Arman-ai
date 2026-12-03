from io import BytesIO
import asyncio
from typing import Literal
from urllib.parse import quote

from openpyxl import Workbook
from openpyxl.utils.cell import range_boundaries
from pydantic import Field
from backend.core import cloud, workbooks
from backend.core.schemas import Input, Result
from .base import BaseSkill


class CloudSheet(Input):
    action: Literal["read", "import_range", "write_empty_range"]
    provider: Literal["google", "outlook"]
    file_id: str = Field(min_length=1, max_length=250, pattern=r"^[a-zA-Z0-9_!.-]+$")
    sheet: str = Field(min_length=1, max_length=100)
    address: str = Field(
        pattern=r"^[A-Z]{1,3}[1-9][0-9]{0,6}(:[A-Z]{1,3}[1-9][0-9]{0,6})?$"
    )
    rows: list[list[str | float | int | bool | None]] = Field(
        default_factory=list, max_length=1000
    )


def details(a):
    c, r, c2, r2 = range_boundaries(a.address)
    height, width = r2 - r + 1, c2 - c + 1
    if height <= 0 or width <= 0 or width * height > 5000:
        raise ValueError("Use a rectangular range of up to 5,000 cells.")
    if a.provider == "google":
        ref = "'" + a.sheet.replace("'", "''") + "'!" + a.address
        url = (
            "https://sheets.googleapis.com/v4/spreadsheets/"
            + a.file_id
            + "/values/"
            + quote(ref, safe="")
        )
    else:
        url = f"{cloud.GRAPH}/drive/items/{a.file_id}/workbook/worksheets/{quote(a.sheet, safe='')}/range(address='{a.address}')"
    return height, width, url


class CloudSpreadsheet(BaseSkill):
    name = "cloud_spreadsheet"
    description = "Read a specified Google Sheets or OneDrive Excel range, import its values into a local workbook, or fill an empty cloud range after approval. Ask for workbook ID, worksheet and range if unknown."
    parameters_schema = CloudSheet
    risk_level = "requires_approval"
    external_write = True

    def requires_approval(self, args):
        return args.action == "write_empty_range"

    async def prepare(self, a, ctx):
        h, w, _ = details(a)
        if len(a.rows) != h or any(len(row) != w for row in a.rows):
            raise ValueError(
                "Match the data dimensions exactly to the destination range."
            )
        if a.provider == "outlook" and any(
            isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@"))
            for row in a.rows
            for v in row
        ):
            raise ValueError("Use plain values for cloud range writes.")
        account = await cloud.account(ctx.db, a.provider, ctx.user_id)
        if not account:
            raise ValueError("Connect the cloud account in Planner.")
        return dict(
            a.model_dump(),
            destination=f"{a.provider} · {a.file_id} · {a.sheet}!{a.address}",
            account_version=account.version,
            subject="Fill empty spreadsheet range",
            draft_body=str(a.rows)[:8000],
        )

    async def execute(self, a, ctx):
        h, w, url = details(a)
        token = await cloud.access(ctx, a.provider)
        google = a.provider == "google"

        async def get(mode):
            params = (
                {"valueRenderOption": mode}
                if google
                else {"$select": "values,formulas"}
            )
            return await cloud.request(token, "GET", url, params=params)

        old = await get("UNFORMATTED_VALUE")
        rows = old.get("values", [])
        if a.action == "read":
            return Result(message="Read the cloud range.", data={"rows": rows})
        if a.action == "import_range":

            def build():
                wb = Workbook()
                for i, row in enumerate(rows, 1):
                    for j, v in enumerate(row, 1):
                        workbooks.store_value(wb.active.cell(i, j), v)
                return workbooks.save(wb)

            book = await workbooks.create(
                ctx.db,
                ctx.user_id,
                a.sheet + ".xlsx",
                await asyncio.to_thread(build),
                "Imported cloud values",
            )
            return Result(message="Imported the range.", data={"workbook_id": book.id})
        await self.prepare(a, ctx)
        formulas = (
            (await get("FORMULA")).get("values", [])
            if google
            else old.get("formulas", [])
        )
        if any(v not in ("", None) for row in [*rows, *formulas] for v in row):
            raise ValueError(
                "The destination contains data or formulas. Select an empty range."
            )
        if google:
            await cloud.request(
                token,
                "PUT",
                url,
                params={"valueInputOption": "RAW"},
                json={"values": a.rows},
            )
        else:
            await cloud.request(token, "PATCH", url, json={"values": a.rows})
        check = (await get("UNFORMATTED_VALUE")).get("values", [])

        def padded(source):
            return [
                [
                    (
                        source[i][j]
                        if i < len(source)
                        and j < len(source[i])
                        and source[i][j] is not None
                        else ""
                    )
                    for j in range(w)
                ]
                for i in range(h)
            ]

        if padded(check) != padded(a.rows):
            raise ValueError(
                "Read-back differed from the requested cells. Inspect the connected sheet."
            )
        return Result(message="Cloud cells updated and verified.")
