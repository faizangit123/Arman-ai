"""Build a native PivotTable only in a newly generated, macro-free report."""

import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def native_pivot(raw, group, value):
    if sys.platform != "win32":
        raise ValueError(
            "Native PivotTables require Windows desktop Excel. Choose report for a portable grouped chart."
        )
    try:
        import pythoncom
        from win32com.client import DispatchEx
    except ImportError as exc:
        raise ValueError(
            "Install the excel-desktop extra to create native PivotTables."
        ) from exc
    pythoncom.CoInitialize()
    app = book = None
    try:
        with TemporaryDirectory() as folder:
            path = Path(folder) / "Report.xlsx"
            path.write_bytes(raw)
            app = DispatchEx("Excel.Application")
            app.Visible = False
            app.DisplayAlerts = False
            app.AutomationSecurity = 3
            app.EnableEvents = False
            book = app.Workbooks.Open(str(path), UpdateLinks=0, ReadOnly=False)
            records = book.Worksheets("Records").ListObjects(1)
            target = book.Worksheets.Add()
            target.Name = "Pivot"
            cache = book.PivotCaches().Create(1, records.Name)
            pivot = cache.CreatePivotTable(target.Range("A3"), "ArmanSummary")
            pivot.PivotFields(group).Orientation = 1
            pivot.AddDataField(
                pivot.PivotFields(value or group),
                "Sum of " + value if value else "Record count",
                -4157 if value else -4112,
            )
            cache.RefreshOnFileOpen = True
            if pivot.TableRange2.Rows.Count < 2:
                raise ValueError("Pivot verification failed.")
            book.Save()
            book.Close(False)
            book = None
            return path.read_bytes()
    finally:
        try:
            if book is not None:
                book.Close(False)
            if app is not None:
                app.Quit()
        finally:
            pythoncom.CoUninitialize()
