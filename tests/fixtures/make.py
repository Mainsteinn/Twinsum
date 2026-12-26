"""Writes the workbook fixtures with openpyxl. Run: python tests/fixtures/make.py"""
import datetime as dt
from pathlib import Path
from openpyxl import Workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.utils.datetime import CALENDAR_MAC_1904

here = Path(__file__).parent

wb = Workbook()
ws = wb.active
ws.title = "Ledger & notes"
ws["A1"] = "Example Trading Ltd"
ws["A2"] = "Period: December 2026"
ws.append([])
ws.append(["Posting date", "Document no.", "Description", "Debit", "Credit", "Checked"])
ws.append([dt.date(2026, 12, 1), "INV-0012", "Café <Münster> & Sons", 1234.56, None, True])
ws.append([dt.datetime(2026, 12, 2, 14, 30), "INV-0013", "Line one\nline two", None, 0.1 + 0.2, False])
ws.append([dt.date(2026, 12, 3), 20261203001, "Formula", "=100/3", None, None])
ws["B8"] = "=1/0"
ws["C8"] = CellRichText("plain ", TextBlock(InlineFont(b=True), "bold"), " text")
ws["A9"] = dt.time(9, 5)
ws["D9"] = 1500000
for r in range(5, 9):
    ws.cell(r, 1).number_format = '[$-409]d\\-mmm\\-yyyy;@'
    ws.cell(r, 4).number_format = '#,##0.00\\ [$€-407]'
ws.row_dimensions[6].hidden = True
hidden = wb.create_sheet("Old")
hidden.sheet_state = "hidden"
hidden.append(["x", 1])
wb.save(here / "book.xlsx")

mac = Workbook()
mac.epoch = CALENDAR_MAC_1904
mac.active.append([dt.date(2026, 12, 26), 5])
mac.save(here / "mac1904.xlsx")
