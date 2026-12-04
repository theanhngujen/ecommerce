# 09: Excel export for the six reports

**What to build:** Each report tab has an "Xuất Excel" (export to Excel) button that downloads an `.xlsx` file with the current filters.

**Blocked by:** 02, 03, 04, 05, 06, 07

**Status:** resolved

- [x] `GET /api/admin/reports/<report>.xlsx` for `revenue`, `collections`, `stock`, `vouchers`, `cancellations`, `returns`. Same query and permission as the JSON version, reusing exactly the JSON version's computing functions.
- [x] A shared helper builds the workbook with `exceljs`:
  - a title row (report name, period, export time in Vietnam time);
  - one sheet per table;
  - numeric cells formatted `#,##0`;
  - the file name `bao-cao-<tab>-<from>-<to>.xlsx`.

  Stock movement returns every row.
- [x] Web: an "Xuất Excel" button on each tab (downloaded through `adminFetch` to carry the token).
- [x] Tests:
  - 403 without permission;
  - the right content type and file name;
  - reading back with `exceljs` shows the title and numeric cells matching the JSON version;
  - the file has no customer emails or phone numbers.

Spec: "Excel export".

## Implementation decisions

- **Route:** `GET /api/admin/reports/<report>.xlsx`, declared next to the JSON version in `admin-reports.ts`. Both call the same computing function, so the file's figures always match the page.
- **`api/src/reports/excel.ts` (`buildWorkbook`):**
  - one sheet per table;
  - row 1 holds the report name, the period and the export time in Vietnam time;
  - row 2 holds the column headers, frozen when scrolling;
  - numeric cells use `#,##0`, rates use `0.0%`, totals rows are bold.
- **Sheet content** (sheet names, columns, rows) of each report lives in `api/src/reports/exports.ts`.
- **Vietnamese labels for the files** were copied to `api/src/reports/labels.ts`, because the API cannot use the labels in `web/app/utils`. The file notes that both sides must stay in sync.
- **Stock movement** calls `stockReport(..., { all: true })`: dropping `LIMIT/OFFSET`, so the file has every row matching the filters.
- **Web:** the `ReportExportButton` component (report name, slug, query) downloads the file through `adminFetch` (`responseType: 'blob'`), naming it like the API. The Stock movement tab sends its current filters along.
- Files contain no customer names, phone numbers, emails or addresses. A test checks this on all six files with a customer order carrying full details.
