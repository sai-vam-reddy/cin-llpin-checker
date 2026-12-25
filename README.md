# CIN & LLPIN Checker

A simple, responsive web application for checking Indian Corporate Identification Numbers (CINs) and Limited Liability Partnership Identification Numbers (LLPINs) in bulk.

The project was built as an internship assignment using plain HTML, CSS and JavaScript. It helps users find formatting errors and understand the information encoded in an identifier.

**Important:** This is a format and supported logical validation tool, not an MCA verification service. A valid result does not prove that a company or LLP exists, is active, or has been registered.

## Features

- Full-page dark navy dashboard with subtle teal glow, dotted grid, bold headline and a floating, tilted CIN glass visual containing a sample document and a CSS/SVG animated rubber stamp. The ink imprint reads “FORMAT CHECKED”; it is an illustrative sample format check, not official verification.
- Floating glass validation workspace with a dark textarea, dedicated CSV/TXT file area, gradient teal Check button and shine-on-hover effect.
- Start Checking scrolls to the tool; Try Examples loads and validates the original sample batch.
- Four feature cards and a three-step guide explain the workflow.
- CSS animations and scroll reveals respect the device’s reduced-motion preference. The stamp repeats slowly and shows a static format-only imprint if reduced motion is enabled. The optional JavaScript counter animation is decorative; exact totals are updated immediately.

- Validate CINs and LLPINs from the same input box.
- Paste a single identifier or a list of up to 10,000 entries.
- Accept newline, comma, semicolon and tab-separated input.
- Remove surrounding spaces, convert ASCII lowercase to uppercase and normalise common Unicode hyphens.
- Show the original input and tag corrected and duplicate entries.
- Display Valid, Invalid or Needs Review with specific reasons, including multiple errors.
- Decode CIN listing status, industry code, state, incorporation year, company type and registration number.
- Expand CIN and LLPIN results to see their individual parts.
- Display glow-accented summary cards with animated counters and proportional bars, dark status pills, sticky desktop table headers and grouped copy/report controls. Each bar uses that metric’s share of the total; LLP is also included in the total. Filter by status or LLP.
- Search results by CIN, LLPIN, company type, state and other decoded fields.
- Upload a CSV or TXT list directly into the input area.
- Copy unique, normalised Valid or Invalid identifiers from the full checked batch.
- Search validation error reasons as well as identifiers, states and company types; reset filters with one click.
- Show a clear format-only disclaimer beside results.
- Download a CSV report containing every result that matches the current filter and search, with a filter-specific filename and detailed reasons.
- Print or save a clean light-background report as PDF, including every result matching the active filter and search.
- Use the built-in CIN example to understand each part of the number.
- Includes a small embedded favicon (no extra file or external asset).
- Load sample data and clear the workspace.
- Display large result sets using 50 results per page.
- Show the full desktop table and compact expandable cards at phone/tablet widths. Invalid and Needs Review cards display the first reason plus the number of additional reasons. Tap the card to reveal the full decoded fields, error list and available breakdown.
- Process all input locally in the browser without a backend or external libraries.

## Technology stack

| Technology | Purpose |
| --- | --- |
| HTML | Page structure, form, table and controls |
| CSS | Layout, colours, responsive design and focus states |
| JavaScript | Parsing, validation, duplicate detection, filtering and export |

## Project structure

```text
cin-llpin-checker/
├── index.html
├── style.css
├── script.js
├── README.md
└── tests.html
```

## How to run locally

1. Download or clone the project.
2. Extract the ZIP file if necessary.
3. Open the project folder.
4. Double-click `index.html` to open the website in a modern browser.

No npm packages, frameworks, database, API keys or build steps are required.

For more reliable clipboard access, start a local server from the project folder:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

If the browser blocks clipboard access, the app provides a fallback and the CSV download is still available.

## How to use the landing page

- Click **Start Checking** to scroll to the existing checker.
- Click **Try Examples** to load the original 22 example identifiers, validate them automatically and move to the checker.
- The six glass cards show an illustrative CIN split into listing status, industry, state, year, type and registration number. They do not verify any actual company.

The landing page uses CSS gradients, shapes, floating cards and a small JavaScript IntersectionObserver for scroll reveals. There are no external images, fonts, frameworks or libraries. Animations are disabled when reduced motion is enabled, and the checker is usable if scroll observation is not supported.

## How to upload and find identifiers

1. Click **Upload CSV / TXT** and choose a UTF-8 file containing your list.
2. The app fills the textarea without sending the file to a server.
3. Click **Check identifiers** as usual.
4. Use **Search results** to find a particular identifier, state, company type or error reason. Search works together with the status filters and across every page.
5. Click **Reset filters** to return to the full result set without losing your checked entries.

For example, a CSV file may contain:

```csv
CIN / LLPIN
U72900KA2020PTC123456
AAB-1234
U72900ZZ2020PTC123456
```

CSV files with no header are read as a list of cells. If the first row has recognised headers such as CIN, LLPIN or Identifier, only those columns are imported. Standard quoted CSV values and escaped quotation marks are supported. TXT files use the same separators as pasted text. The uploader is intended for simple identifier lists, not arbitrary spreadsheets or the exported validation report.

## Office workflow: export Valid and Invalid lists

After checking a batch, choose a status filter (and optionally search), then click **Download CSV**. All matching rows are included, regardless of pagination.

| Filter | CSV filename (no search) | Contents |
| --- | --- | --- |
| All | cin-all-report.csv | All checked entries |
| Valid | cin-valid-report.csv | Format-valid entries |
| Invalid | cin-invalid-report.csv | Invalid entries with error reasons |
| Needs Review | cin-needs-review-report.csv | Entries with unknown reference codes and review reasons |
| LLP | cin-llp-report.csv | All recognised LLPIN-like entries, regardless of status |

If search is active, the filename includes `-search` and the export contains only rows that also match the search. Each exported row retains its original parsed entry number, original input, normalised input, status, reasons and verification disclaimer.

**Copy Valid** and **Copy Invalid** copy unique normalised identifiers for the chosen status from the full checked batch, independent of search or filter, as plain text. Use filtered CSV instead when you need reasons or a filtered client list. CSV also includes spreadsheet formula escaping.

The summary counts always cover the complete batch. A Valid result means the identifier passes supported format and logical checks; it does not mean the company or LLP is MCA verified.

## How to print or save a PDF

After checking a list, click **Print / Save report**. The browser's print window opens. Select a printer or choose **Save as PDF**.

The print view removes the input form, action buttons and help section. It includes summary counts, all result rows matching the active filter and search (including rows on other pages), status tags, validation reasons and the format-only disclaimer. The summary counts still cover the complete checked batch. Download CSV uses the same filter and search as the print report. Copy Valid and Copy Invalid use the full batch.

## How to deploy on GitHub Pages

1. Create a GitHub repository.
2. Upload all five project files to the root of the repository.
3. Open the repository's Settings and select Pages.
4. Choose the option to deploy from a branch. Select the branch containing the files (usually `main`) and the root folder.
5. Save the settings and open the published URL once deployment is complete.

## CIN format

CIN stands for Corporate Identification Number. It has 21 characters divided into six parts.

Example: `U72900KA2020PTC123456`

| Position | Example | Meaning |
| --- | --- | --- |
| 1 | U | Listing status: L = listed, U = unlisted |
| 2–6 | 72900 | Five-digit industry/activity code |
| 7–8 | KA | Two-letter state code: Karnataka |
| 9–12 | 2020 | Four-digit incorporation year |
| 13–15 | PTC | Three-letter company type: Private Limited Company |
| 16–21 | 123456 | Six-digit ROC registration number |

The identifier is stored as text to preserve leading zeros.

### Supported company type codes

| Code | Meaning used by this project |
| --- | --- |
| PTC | Private Limited Company |
| PLC | Public Limited Company |
| OPC | One Person Company |
| NPL | Not-for-Profit / Section 8 or former Section 25 category |
| GOI | Central Government Company |
| SGC | State Government Company |
| FTC | Private Limited Foreign Company |
| FLC | Recognised code; expansion requires verification |
| GAP | Guarantee and Association - Public |
| GAT | Guarantee and Association - Private |
| ULL | Public Company with Unlimited Liability |
| ULT | Private Company with Unlimited Liability |

Published references disagree about FLC, so the app does not present an uncertain expansion as a fact.

### Supported state codes

The app includes reference codes for Indian states and union territories, along with historical and compatibility codes. Examples are KA (Karnataka), MH (Maharashtra), DL (Delhi) and PN (Maharashtra - Pune, historical).

The agreed compatibility policy also accepts OR/OD (Odisha), CT/CG (Chhattisgarh), TG/TS (Telangana) and UR/UK (Uttarakhand). Other accepted territory codes include DN, DH, DD and LA. These displayed mappings are a project reference policy, not a claim that MCA officially issues CINs with every alias.

## LLPIN format

LLPIN stands for Limited Liability Partnership Identification Number.

Example: `AAB-1234`

| Part | Example | Meaning |
| --- | --- | --- |
| First 3 letters | AAB | Letter series |
| Separator | - | Required hyphen |
| Last 4 digits | 1234 | Serial number |

The standard displayed identifier contains eight characters, including the hyphen.

An LLPIN does **not** encode listing status, state or incorporation year. The app always displays "Not in LLPIN" for those fields. It identifies the entity as LLP and never guesses missing details.

## Validation rules

### CIN

- Must contain exactly 21 characters.
- Must start with L or U.
- Industry code must contain five digits.
- State code must contain two English letters.
- Incorporation year must contain four digits. It must not be zero or later than the current year.
- Company type must contain three English letters.
- Registration number must contain six digits.
- Internal spaces and unsupported characters are invalid.
- If the length is wrong, positional decoding stops because characters may have shifted.

### LLPIN

- Must contain three English letters, a hyphen and four digits.
- Total length must be eight characters.
- The hyphen must appear exactly once at position four.
- Missing hyphens are invalid, with a correction suggestion where possible.
- Internal spaces and unsupported characters are invalid.

### Result statuses

| Status | Meaning |
| --- | --- |
| Valid | Passes all supported checks; not verified against MCA |
| Invalid | One or more confirmed validation rules failed |
| Needs Review | CIN is structurally correct but the state or company type code is not in the reference list |

If there are both confirmed errors and unknown codes, Invalid takes priority. Corrected and Duplicate are separate tags, not statuses.

## How the application works

1. `parseInput()` splits the input, ignores blank entries and normalises each identifier.
2. `detectType()` identifies whether the value resembles a CIN, LLPIN, PAN or unsupported identifier.
3. `validateCIN()` and `validateLLPIN()` check the individual parts and collect errors.
4. `validateAll()` uses a JavaScript Map to detect repeated normalised identifiers.
5. `updateSummary()` counts the statuses and LLP entries.
6. `renderResults()` shows the selected results with pagination.
7. `copyValid()` and `copyInvalid()` copy unique identifiers by status.
8. `downloadCSV()` uses `getFilteredResults()`, `buildCSVReport()` and `csvReportFilename()` to export all matching rows with a clear filename and spreadsheet formula escaping.
9. `uploadFile()` reads a local file and `csvToList()` extracts its identifier cells.
10. `getFilteredResults()` applies both the selected filter and the text search.
11. `preparePrintReport()` builds a separate print-only summary and table.

## Test cases

Open `tests.html` directly in your browser or visit `/tests.html` on the deployed GitHub Pages site. The test page uses the same production `script.js`, runs all 62 agreed validation cases and displays their inputs, expected results, actual results and PASS/FAIL status. It also runs separate office workflow checks for summary counts, filtered exports, filenames, error reasons, duplicate-free copying, CSV import and filtered rows across pages. No external test library is required.

You can use **Run tests again** to repeat the checks during a demonstration.

### Mobile results and responsive testing

At widths of 900px and below, every result starts collapsed. Tap anywhere on a card summary to expand or collapse it. A short error or review reason remains visible on the closed card, and the full details are generated only when opened. Search, filters and pagination use the same results as the desktop table, and CSV/print reports still include all matching details. A new search, filter or page starts with collapsed cards.

The test page also has a **Check mobile layout** button. Run it on the published GitHub Pages site or a local HTTP server (for example, `python3 -m http.server 8000`, then open `http://localhost:8000/tests.html`). This runs real-browser checks at 320, 375, 390, 430, 768 and 1024 pixels, covering visibility, card expansion/collapse and horizontal overflow, plus a long malformed identifier at 320 pixels. It is separate from the 62 validation and 14 office-workflow tests.


Click **Load Examples** and then **Check identifiers**. The 22 built-in examples should return:

| Total | Valid | Invalid | Needs Review | LLP |
| ---: | ---: | ---: | ---: | ---: |
| 22 | 13 | 7 | 2 | 5 |

The LLP count overlaps with the three statuses; it is not an additional status.

More test examples:

| Input | Expected result |
| --- | --- |
| L72900MH2020PLC123456 | Valid - listed public company |
| U72900KA2020PTC123456 | Valid - private company |
| U72900KA2022OPC123456 | Valid - OPC |
| U85300DL2021NPL123456 | Valid - Section 8 category |
| U40100DL2010GOI123456 | Valid - government company |
| AAB-1234 | Valid - LLP |
| u72900ka2020ptc123456 | Valid, Corrected tag |
| Same CIN twice | Both Valid; second is tagged Duplicate |
| Blank lines | Ignored |
| Comma-separated identifiers | Checked separately |
| U72900KA2020PTC12345 | Invalid - incorrect length |
| X72900KA2020PTC123456 | Invalid - listing status |
| U72900ZZ2020PTC123456 | Needs Review - unknown state |
| U72900KA2099PTC123456 | Invalid - future year (when checked before 2099) |
| L99999MH1863PLC000002 | Valid - historical year |
| U72900KA2020XYZ123456 | Needs Review - unknown type |
| U72900KA2020PTC12A456 | Invalid - registration number |
| X72900ZZ2099XYZ123456 | Invalid - multiple reasons |
| AAB1234 | Invalid - missing hyphen |
| AAB-12A4 | Invalid - incorrect numeric section |
| HELLO | Invalid - unsupported identifier |
| ABCDE1234F | Invalid - PAN-like input |

The 62 planned validation cases were run against the JavaScript logic in Node.js and passed. The example counts, filters, unique valid list, duplicate handling for 10,000 entries and CSV escaping were also checked at the logic level. The original version was also tested locally by the project owner, including the example counts and mobile layout. After the final update, all 62 validation cases were run again and passed. Automated logic checks also passed for CSV/TXT upload handling, known CSV headers, quoted fields, combined search and filters, the 10,000-entry limit and print-report content across pages. These checks used Node.js with a simulated DOM; a final local browser smoke test of the new controls and print preview is still recommended. After adding the landing page, all 62 validation cases were rerun and passed, along with the original example summary, the landing Try Examples action, search, upload, batch limits and print report logic. The new landing layout, smooth scrolling and animations should be checked in a real browser before publishing. The office-workflow update passed all 62 original tests and 14 additional office workflow checks using the actual runnable tests.html with a simulated DOM. Separate simulated click tests verified the generated CSV filenames and contents, clipboard payloads, search and reset filters. Final real-browser checks of clipboard permissions and download/print behavior are recommended.

## Assumptions and limitations

- Valid means format-valid under the supported rules, not real, active or MCA-verified.
- The state and company type reference lists may not contain all historical or future codes.
- The industry code is checked for the correct length and digits, not against a complete historical NIC database.
- Historical years such as 1863 are accepted. No unsupported minimum year is imposed.
- All-zero codes and LLPIN letter series are not rejected solely because their official allocation cannot be confirmed.
- LLPINs do not contain readable state, listing or year information.
- Duplicate matching is done after normalisation. All occurrences remain in the results.
- Summary counts include all nonblank entries, including duplicates. Copy Valid and Copy Invalid remove duplicates from their respective full-batch lists; CSV export retains every matching record, including duplicates.
- Entry numbers count parsed nonblank identifiers, not the original physical line numbers.
- The batch limit is 10,000 identifiers and 2,000,000 input characters.
- Very long malformed input is shortened only in the on-screen preview. The CSV retains the original field (with CSV safety escaping where necessary).
- Upload supports UTF-8 CSV and TXT identifier lists. It applies the same 10,000-entry and 2,000,000-character limits. Recognised CSV column names are detected automatically; a manual column selector is not included.
- Print includes the matching results on all pages. For unusually large lists, CSV export may be more convenient than printing hundreds of pages.
- No live MCA lookup is included in this version.

For official company or LLP verification, use the [Ministry of Corporate Affairs portal](https://www.mca.gov.in/).

## Future improvements

- Add support for Excel workbooks, more complex CSV formats and manual identifier-column selection.
- Add authorised MCA or official-record integration to verify company existence and status.
- Improve state, company type and historical industry reference data using authoritative sources.
- Add an automated browser test suite and more accessibility testing.

## Privacy

Validation happens inside the browser. The app does not send pasted identifiers to a server, store them in a database or use external libraries.


The compact-card update was checked with the original 62 validation tests, all 14 office-workflow checks and simulated interactions covering the default collapsed state, visible error/review previews, card expansion/collapse, lazy details, both identifier breakdowns, filtering, search, pagination and clearing. The layout uses wrapping and min-width constraints; real-browser horizontal-overflow measurements are available via the viewport test button, but could not be executed in the development environment because the browser executable was unavailable.
