from datetime import date, datetime
from io import BytesIO
import math
import re
from calendar import month_name, month_abbr

import openpyxl
import pandas as pd
import xlsxwriter


def distinct_request(text, filename):
    """Parse a complete month-filtered distinct count, leaving other goals to the planner."""
    pattern = (r"in\s+" + re.escape(filename) + r"\s*,?\s*count\s+(?:the\s+)?(?:distinct|unique)\s+"
               r"(?P<entity>[\w -]+?)\s+marked\s+(?P<status>[\w -]+?)\s+in\s+"
               r"(?P<month>[A-Za-z]+)\s+(?P<year>\d{4})[.!?]?"
               r"(?:\s+count each (?P<repeat>[\w -]+?) once[.!?]?)?")
    match = re.fullmatch(pattern, text.strip(), re.I)
    if not match:
        return None
    entity = match["entity"].strip()
    if match["repeat"] and entity.casefold() not in {match["repeat"].casefold(), match["repeat"].casefold() + "s"}:
        return None
    months = {label.casefold(): number for names in (month_name, month_abbr)
              for number, label in enumerate(names) if number}
    month = months.get(match["month"].casefold())
    if month:
        return dict(action="count_distinct", column=entity, value=match["status"].strip(),
                    month=f"{match['year']}-{month:02d}")


def distinct_by_status(frame, args):
    def column_for(labels, purpose):
        matches = [c for c in frame.columns if c.casefold() in labels]
        if len(matches) != 1:
            raise ValueError(f"Choose a single {purpose} column. Available columns: " + ", ".join(frame.columns))
        return matches[0]
    entity = args.column.casefold()
    column = column_for({entity, entity.removesuffix("s")}, "distinct-count")
    status = column_for({"status", "attendance status"}, "status")
    date_column = column_for({"date", "attendance date"}, "date")
    narrowed = select_rows(frame, args.model_copy(update={"filters":{status:args.value}, "date_column":date_column}))
    return {"distinct":int(narrowed[column].replace(r"^\s*$", None, regex=True).nunique()),
            "rows":len(narrowed), "column":column, "month":args.month, "status":args.value}


def frame(raw, sheet):
    wb = openpyxl.load_workbook(BytesIO(raw), data_only=True, read_only=True)
    try:
        if sheet and sheet not in wb.sheetnames:
            raise ValueError("Worksheet not found.")
        ws = wb[sheet] if sheet else wb.active
        rows = iter(ws.values)
        headers = [str(v or "").strip() for v in next(rows, ())]
        if not headers or "" in headers or len(set(headers)) != len(headers):
            raise ValueError(
                "Use a worksheet with unique, nonblank column headers in row 1."
            )
        data = pd.DataFrame(rows, columns=headers)
        formulas = openpyxl.load_workbook(BytesIO(raw), read_only=True, data_only=False)
        try:
            sheet_formulas = formulas[ws.title]
            for i, row in enumerate(sheet_formulas.iter_rows(min_row=2)):
                for j, cell in enumerate(row):
                    if cell.data_type == "f" and (
                        i >= len(data) or pd.isna(data.iat[i, j])
                    ):
                        raise ValueError(
                            "The workbook has formulas without calculated results. Recalculate and save in Excel, then import the updated copy."
                        )
        finally:
            formulas.close()
        return data
    finally:
        wb.close()


def select_rows(df, args):
    df = df.copy()
    for col, value in args.filters.items():
        if col not in df:
            raise ValueError(f"Unknown column: {col}")
        df = df[df[col].astype(str).str.strip().str.casefold() == value.casefold()]
    if args.month:
        if args.date_column not in df:
            raise ValueError("Choose the date column to filter by month.")
        dates = pd.to_datetime(df[args.date_column], errors="coerce", format="mixed")
        df = df[dates.dt.strftime("%Y-%m") == args.month]
    return df


def analyze(df, args):
    result = {
        "rows": len(df),
        "missing": {c: int(n) for c, n in df.isna().sum().items()},
        "duplicate_rows": int(df.duplicated().sum()),
    }
    if args.column:
        if args.column not in df:
            raise ValueError("Unknown analysis column.")
        s = df[args.column].dropna()
        result["distinct"] = int(s.nunique())
        n = pd.to_numeric(s, errors="coerce").dropna()
        if len(n):
            q1, q3 = n.quantile([0.25, 0.75])
            if len(n) > 1:
                result["first_to_last_change"] = float(n.iloc[-1] - n.iloc[0])
                if n.iloc[0] != 0:
                    result["first_to_last_percent"] = float(
                        (n.iloc[-1] - n.iloc[0]) / abs(n.iloc[0]) * 100
                    )
            result.update(
                total=float(n.sum()),
                average=float(n.mean()),
                minimum=float(n.min()),
                maximum=float(n.max()),
                outliers=int(
                    ((n < q1 - 1.5 * (q3 - q1)) | (n > q3 + 1.5 * (q3 - q1))).sum()
                ),
            )
    return result


def report(df, args):
    import json

    output = BytesIO()
    with xlsxwriter.Workbook(
        output,
        {
            "in_memory": True,
            "strings_to_formulas": False,
            "strings_to_urls": False,
            "default_date_format": "yyyy-mm-dd hh:mm",
        },
    ) as wb:
        ws = wb.add_worksheet("Records")
        heads = list(df.columns)
        header = wb.add_format(
            {"bold": True, "font_color": "white", "bg_color": "#204952"}
        )
        ws.write_row(0, 0, heads, header)
        for r, row in enumerate(df.itertuples(index=False, name=None), 1):
            ws.write_row(r, 0, [None if pd.isna(v) else v for v in row])
        if len(df):
            ws.add_table(
                0,
                0,
                len(df),
                len(heads) - 1,
                {
                    "columns": [{"header": c} for c in heads],
                    "style": "Table Style Medium 2",
                },
            )
        ws.freeze_panes(1, 0)
        ws.set_column(0, len(heads) - 1, 23)
        summary = wb.add_worksheet("Summary")
        summary.write_row(0, 0, ["Measure", "Value"], header)
        stats = analyze(df, args)
        for r, (k, v) in enumerate(stats.items(), 1):
            summary.write_row(r, 0, [k, json.dumps(v) if isinstance(v, dict) else v])
        summary.set_column("A:B", 28)
        if args.group_by:
            if args.group_by not in df:
                raise ValueError("Choose an existing grouping column.")
            groups = df.groupby(args.group_by, dropna=False)
            totals = (
                pd.to_numeric(df[args.column], errors="raise")
                .groupby(df[args.group_by], dropna=False)
                .sum()
                if args.column
                else groups.size()
            )
            summary.write_row(0, 3, [args.group_by, args.column or "Records"], header)
            for i, (name, value) in enumerate(totals.items(), 1):
                summary.write_row(i, 3, [str(name), float(value)])
            if len(totals):
                chart = wb.add_chart({"type": "column"})
                chart.add_series(
                    {
                        "name": args.column or "Records",
                        "categories": ["Summary", 1, 3, len(totals), 3],
                        "values": ["Summary", 1, 4, len(totals), 4],
                    }
                )
                summary.insert_chart("G2", chart)
    raw = output.getvalue()
    verified = openpyxl.load_workbook(BytesIO(raw), read_only=True)
    try:
        if verified["Records"].max_row != len(df) + 1 or verified["Summary"][
            "B2"
        ].value != len(df):
            raise ValueError("Report totals failed verification.")
    finally:
        verified.close()
    return raw
