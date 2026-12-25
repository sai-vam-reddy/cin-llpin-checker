// CIN & LLPIN Checker
// All validation happens in the browser. No external service is used.

// 1. Reference data and settings
const MAX_ENTRIES = 10000;
const MAX_INPUT_LENGTH = 2000000;
const PAGE_SIZE = 50;

// Includes historical CIN codes and the agreed compatibility aliases.
const STATE_CODES = {
    AN: "Andaman and Nicobar Islands", AP: "Andhra Pradesh",
    AR: "Arunachal Pradesh", AS: "Assam", BR: "Bihar",
    CH: "Chandigarh", CT: "Chhattisgarh", CG: "Chhattisgarh",
    DN: "Dadra and Nagar Haveli", DH: "Dadra and Nagar Haveli",
    DD: "Daman and Diu", DL: "Delhi", GA: "Goa", GJ: "Gujarat",
    HR: "Haryana", HP: "Himachal Pradesh", JK: "Jammu and Kashmir",
    JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", LA: "Ladakh",
    LD: "Lakshadweep", MP: "Madhya Pradesh", MH: "Maharashtra",
    MN: "Manipur", ML: "Meghalaya", MZ: "Mizoram", NL: "Nagaland",
    OR: "Odisha", OD: "Odisha", PY: "Puducherry", PB: "Punjab",
    RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu",
    TG: "Telangana", TS: "Telangana", TR: "Tripura", UP: "Uttar Pradesh",
    UR: "Uttarakhand", UK: "Uttarakhand", WB: "West Bengal",
    PN: "Maharashtra - Pune (Historical)"
};

const COMPANY_TYPES = {
    PTC: "Private Limited Company",
    PLC: "Public Limited Company",
    OPC: "One Person Company",
    NPL: "Not-for-Profit / Section 8 Category",
    GOI: "Central Government Company",
    SGC: "State Government Company",
    FTC: "Private Limited Foreign Company",
    FLC: "FLC Category (Meaning Requires Verification)",
    GAP: "Guarantee and Association - Public",
    GAT: "Guarantee and Association - Private",
    ULL: "Public Company with Unlimited Liability",
    ULT: "Private Company with Unlimited Liability"
};

const EXAMPLES = [
    "L72900MH2020PLC123456",
    "U72900KA2020PTC123456",
    "U72900KA2022OPC123456",
    "U85300DL2021NPL123456",
    "U40100DL2010GOI123456",
    "U40100KA2010SGC123456",
    "L99999MH1863PLC000002",
    "U22211PN1872PTC000006",
    "U72900OD2020PTC123456",
    "AAB-1234",
    "AAA-0001",
    "u72900ka2020ptc123456",
    "aab-5678",
    "U72900KA2099PTC123456",
    "U72900ZZ2020PTC123456",
    "U72900KA2020XYZ123456",
    "X72900ZZ2099XYZ123456",
    "U72900KA2020PTC12A456",
    "AAB1234",
    "AAB-12A4",
    "HELLO",
    "ABCDE1234F"
].join("\n");

// 2. HTML elements and application state
const $ = id => document.getElementById(id);
const identifierInput = $("identifierInput");
const resultsSection = $("resultsSection");
const resultsBody = $("resultsBody");
const mobileResults = $("mobileResults");
let allResults = [];
let activeFilter = "All";
let currentPage = 1;
let inputTimer;
let searchTerm = "";
let uploadRequest = 0;

// 3. Split the pasted list and clean individual entries.
// Do not remove internal spaces: they are validation errors.
function parseInput(text) {
    return text.split(/[\n\r,;\t]+/)
        .filter(item => item.trim() !== "")
        .map((original, index) => {
            const normalised = original.trim()
                .replace(/[\u2010-\u2015\u2212]/g, "-")
                .replace(/[a-z]/g, char => char.toUpperCase());

            const corrections = [];
            if (original !== original.trim()) {
                corrections.push("Surrounding whitespace removed.");
            }
            if (/[a-z]/.test(original)) {
                corrections.push("Converted to uppercase.");
            }
            if (/[\u2010-\u2015\u2212]/.test(original)) {
                corrections.push("Unicode hyphen normalised.");
            }

            return {
                row: index + 1,
                original,
                normalised,
                corrected: original !== normalised,
                corrections
            };
        });
}

// 4. Identify likely identifier type, including common malformed inputs.
// This is a heuristic, not confirmation of an identifier's validity.
function detectType(value) {
    if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value)) return "PAN";

    if (value.length >= 18 ||
        /^[LU][0-9]{3,}/.test(value) ||
        /^[A-Z][0-9]{5}[A-Z]{2}/.test(value)) {
        return "CIN";
    }

    if (/^[A-Z0-9]{1,4}[-@_][A-Z0-9]*$/.test(value) ||
        /^[A-Z]{3}[0-9]{3,5}$/.test(value) ||
        (value.length >= 6 && value.length <= 10 &&
         value.includes("-") && /^[A-Z0-9]{2,}/.test(value))) {
        return "LLPIN";
    }

    return "Unknown";
}

// 5. Every result follows the same structure.
function createResult(identifierType) {
    return {
        identifierType,
        status: "Invalid",
        entity: "—",
        listed: "—",
        state: "—",
        year: "—",
        companyType: "—",
        errors: [],
        warnings: [],
        notes: [],
        parts: []
    };
}

// 6. Validate the six CIN components.
function validateCIN(cin) {
    const result = createResult("CIN");
    result.entity = "Company";

    if (/\s/.test(cin)) {
        result.errors.push("CIN cannot contain internal spaces.");
    }

    if (/[^\x00-\x7F]/.test(cin)) {
        result.errors.push("CIN must contain only English letters and digits.");
    } else if (/[^A-Z0-9\s]/.test(cin)) {
        result.errors.push("CIN cannot contain special characters.");
    }

    // A wrong length can shift all positions, so do not decode it.
    if (cin.length !== 21) {
        result.errors.push("CIN must contain 21 characters. Found " + cin.length + ".");
        return result;
    }

    const listingCode = cin.slice(0, 1);
    const industryCode = cin.slice(1, 6);
    const stateCode = cin.slice(6, 8);
    const yearCode = cin.slice(8, 12);
    const typeCode = cin.slice(12, 15);
    const registrationCode = cin.slice(15, 21);

    // Listing status: one letter.
    if (listingCode === "L") {
        result.listed = "Yes - Listed";
    } else if (listingCode === "U") {
        result.listed = "No - Unlisted";
    } else {
        result.errors.push("Listing status must be L or U.");
    }

    // Industry code: five digits. Official allocation is not checked.
    if (!/^[0-9]{5}$/.test(industryCode)) {
        result.errors.push("Industry code must contain 5 digits.");
    } else if (industryCode === "00000") {
        result.notes.push("All-zero industry code. Official allocation not verified.");
    }

    // State: two letters. Unknown codes require review.
    if (!/^[A-Z]{2}$/.test(stateCode)) {
        result.errors.push("State code must contain 2 letters.");
    } else if (!Object.prototype.hasOwnProperty.call(STATE_CODES, stateCode)) {
        result.state = "Unknown (" + stateCode + ")";
        result.warnings.push("Unrecognised state code: " + stateCode + ".");
    } else {
        result.state = STATE_CODES[stateCode];
        if (["CG", "OD", "TS", "UK", "DH", "LA"].includes(stateCode)) {
            result.notes.push("State code " + stateCode + " accepted under the compatibility policy.");
        }
    }

    // Incorporation year: four digits, not zero or in the future.
    if (!/^[0-9]{4}$/.test(yearCode)) {
        result.errors.push("Incorporation year must contain 4 digits.");
    } else {
        const year = Number(yearCode);
        const currentYear = new Date().getFullYear();
        result.year = yearCode;

        if (year === 0) {
            result.errors.push("Incorporation year cannot be zero.");
        } else if (year > currentYear) {
            result.errors.push("Incorporation year cannot be in the future (" + currentYear + ").");
        }
        // Do not reject old companies just because of a change in the law.
    }

    // Company type: three letters. Unknown codes require review.
    if (!/^[A-Z]{3}$/.test(typeCode)) {
        result.errors.push("Company type must contain 3 letters.");
    } else if (!Object.prototype.hasOwnProperty.call(COMPANY_TYPES, typeCode)) {
        result.companyType = "Unknown (" + typeCode + ")";
        result.warnings.push("Unrecognised company type: " + typeCode + ".");
    } else {
        result.companyType = COMPANY_TYPES[typeCode];
        if (typeCode === "FLC") {
            result.notes.push("FLC is recognised, but published sources disagree on its expansion.");
        }
    }

    // Registration number: six digits, including leading zeros.
    if (!/^[0-9]{6}$/.test(registrationCode)) {
        result.errors.push("Registration number must contain 6 digits.");
    } else if (registrationCode === "000000") {
        result.notes.push("All-zero registration number. Official allocation not verified.");
    }

    result.parts = [
        { value: listingCode, label: "Listing status", description: result.listed },
        { value: industryCode, label: "Industry code", description: "Five-digit activity classification" },
        { value: stateCode, label: "State code", description: result.state },
        { value: yearCode, label: "Incorporation year", description: result.year },
        { value: typeCode, label: "Company type", description: result.companyType },
        { value: registrationCode, label: "Registration number", description: "Six-digit ROC registration number" }
    ];

    // A confirmed error takes priority over a review warning.
    if (result.errors.length > 0) {
        result.status = "Invalid";
    } else if (result.warnings.length > 0) {
        result.status = "Needs Review";
    } else {
        result.status = "Valid";
    }

    return result;
}

// 7. Validate the LLPIN: three letters, one hyphen and four digits.
function validateLLPIN(llpin) {
    const result = createResult("LLPIN");
    result.entity = "LLP";
    result.listed = "Not in LLPIN";
    result.state = "Not in LLPIN";
    result.year = "Not in LLPIN";
    result.companyType = "Limited Liability Partnership";

    if (/\s/.test(llpin)) {
        result.errors.push("LLPIN cannot contain internal spaces.");
    }
    if (/[^\x00-\x7F]/.test(llpin)) {
        result.errors.push("LLPIN must use English letters and digits.");
    }

    const hyphenCount = (llpin.match(/-/g) || []).length;

    if (hyphenCount === 0) {
        if (/^[A-Z]{3}[0-9]{4}$/.test(llpin)) {
            const suggestion = llpin.slice(0, 3) + "-" + llpin.slice(3);
            result.errors.push("Missing hyphen. Expected " + suggestion + ".");
        } else {
            result.errors.push("Expected a hyphen at position 4.");
        }
    } else if (hyphenCount > 1) {
        result.errors.push("LLPIN must contain exactly one hyphen.");
    } else {
        const [letters, digits] = llpin.split("-");

        if (letters.length !== 3) {
            result.errors.push("LLPIN must start with 3 letters.");
        } else if (!/^[A-Z]{3}$/.test(letters)) {
            result.errors.push("First 3 characters must be English letters.");
        }

        if (digits.length !== 4) {
            result.errors.push("LLPIN must end with exactly 4 digits.");
        } else if (!/^[0-9]{4}$/.test(digits)) {
            result.errors.push("Last 4 characters must be digits.");
        }

        if (llpin.indexOf("-") !== 3) {
            result.errors.push("Hyphen must appear at position 4.");
        }

        result.parts = [
            { value: letters, label: "Letter series", description: "Three English letters" },
            { value: "-", label: "Separator", description: "Required hyphen" },
            { value: digits, label: "Serial number", description: "Four numeric digits" }
        ];
    }

    if (llpin.length !== 8) {
        result.errors.push("LLPIN must contain 8 characters. Found " + llpin.length + ".");
    }

    if (/[^A-Z0-9\-\s]/.test(llpin)) {
        result.errors.push("LLPIN cannot contain special characters other than the hyphen.");
    }

    if (!/^[A-Z]{3}-[0-9]{4}$/.test(llpin) && result.errors.length === 0) {
        result.errors.push("LLPIN must follow the format AAA-1234.");
    }

    if (/^[A-Z]{3}-0000$/.test(llpin)) {
        result.notes.push("All-zero serial number. Official allocation not verified.");
    }

    result.status = result.errors.length > 0 ? "Invalid" : "Valid";
    return result;
}

// 8. Identify unsupported input and explain the problem.
function validateUnknown(value, type) {
    const result = createResult(type);

    if (type === "PAN") {
        result.errors.push("Input resembles a PAN, not a CIN or LLPIN.");
    } else {
        result.errors.push("Input does not match CIN or LLPIN format.");
        if (/\s/.test(value)) {
            result.errors.push("Identifiers cannot contain internal spaces.");
        }
        if (/[^\x00-\x7F]/.test(value)) {
            result.errors.push("Only English letters, digits and the LLPIN hyphen are supported.");
        }
    }

    return result;
}

// 9. Validate every entry and use a Map to detect duplicates.
function validateAll(entries) {
    const seen = new Map();

    return entries.map(entry => {
        const value = entry.normalised;
        const type = detectType(value);
        let validation;

        if (type === "CIN") {
            validation = validateCIN(value);
        } else if (type === "LLPIN") {
            validation = validateLLPIN(value);
        } else {
            validation = validateUnknown(value, type);
        }

        const duplicate = seen.has(value);
        const firstRow = duplicate ? seen.get(value) : entry.row;

        if (!duplicate) seen.set(value, entry.row);

        return { ...entry, ...validation, duplicate, firstRow };
    });
}

// 10. Count the results. LLP is a separate count, not a fourth status.
function getSummaryCounts() {
    const counts = { total: allResults.length, valid: 0, invalid: 0, review: 0, llp: 0 };

    allResults.forEach(result => {
        if (result.status === "Valid") counts.valid++;
        if (result.status === "Invalid") counts.invalid++;
        if (result.status === "Needs Review") counts.review++;
        if (result.identifierType === "LLPIN") counts.llp++;
    });

    return counts;
}

// Visual counters are decorative only. The actual metric is updated immediately
// for assistive technology, tests, and every workflow that reads the count.
const counterFrames = new Map();

function setMetricCount(id, value) {
    const metric = $(id);
    const previous = Number(metric.textContent) || 0;
    metric.textContent = value;

    if (typeof window.requestAnimationFrame !== "function") return;
    const visual = $(id + "Animated");
    if (!visual) return;

    const running = counterFrames.get(id);
    const startValue = !visual.hidden ? Number(visual.textContent) || 0 : previous;
    if (running !== undefined) window.cancelAnimationFrame(running);
    counterFrames.delete(id);
    visual.hidden = true;
    metric.classList.remove("is-counting");

    // Respect a reduced-motion preference and avoid animation when clearing.
    if (startValue === value || value === 0 ||
        (typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;

    visual.textContent = String(startValue);
    visual.hidden = false;
    metric.classList.add("is-counting");
    let startTime;

    function step(time) {
        if (startTime === undefined) startTime = time;
        const progress = Math.min(1, (time - startTime) / 520);
        const eased = 1 - Math.pow(1 - progress, 3);
        visual.textContent = String(Math.round(startValue + (value - startValue) * eased));

        if (progress < 1) {
            counterFrames.set(id, window.requestAnimationFrame(step));
        } else {
            visual.hidden = true;
            metric.classList.remove("is-counting");
            counterFrames.delete(id);
        }
    }

    counterFrames.set(id, window.requestAnimationFrame(step));
}

// The bars are a visual summary only; the original result counts remain unchanged.
function updateMetricBars(counts) {
    for (const key of ["total", "valid", "invalid", "review", "llp"]) {
        const percent = counts.total ? 100 * counts[key] / counts.total : 0;
        const bar = $(key + "Bar");
        const share = $(key + "Share");
        if (bar) bar.setAttribute("style", "--share: " + percent + "%");
        if (share) share.textContent = Math.round(percent) + "%";
    }
}

function updateSummary() {
    const counts = getSummaryCounts();
    setMetricCount("totalCount", counts.total);
    setMetricCount("validCount", counts.valid);
    setMetricCount("invalidCount", counts.invalid);
    setMetricCount("reviewCount", counts.review);
    setMetricCount("llpCount", counts.llp);
    updateMetricBars(counts);
    $("copyButton").disabled = counts.valid === 0;
    $("copyInvalidButton").disabled = counts.invalid === 0;
    $("downloadButton").disabled = counts.total === 0;
    $("printButton").disabled = counts.total === 0;
}

// 11. Search and filter the complete result list, not just the current page.
function getFilteredResults() {
    return allResults.filter(result => {
        const matchesFilter = activeFilter === "All" ||
            (activeFilter === "LLP" ? result.identifierType === "LLPIN" : result.status === activeFilter);

        if (!matchesFilter) return false;

        if (!searchTerm) return true;

        const searchable = [
            result.original, result.normalised, result.entity, result.listed,
            result.state, result.year, result.companyType, result.identifierType,
            result.status, ...result.errors, ...result.warnings
        ].join(" ").toLowerCase();

        return searchable.includes(searchTerm);
    });
}

function resetSearch() {
    searchTerm = "";
    $("resultSearch").value = "";
}

function setFilter(filter) {
    activeFilter = filter;
    currentPage = 1;

    document.querySelectorAll(".filter").forEach(button => {
        const isActive = button.dataset.filter === filter;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });

    $("actionMessage").textContent = "";
    renderResults();
}

// 12. Create elements safely using textContent, not innerHTML.
function createElement(tag, className = "", text = "") {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
}

function createCell(label, content) {
    const cell = document.createElement("td");
    cell.setAttribute("role", "cell");
    cell.dataset.label = label;

    if (content instanceof Node) {
        cell.appendChild(content);
    } else {
        // Wrap cell text to keep long desktop table values readable.
        cell.appendChild(createElement("div", "", content));
    }
    return cell;
}

// Limit huge malformed input previews to keep the UI responsive.
// The full original and normalised values are retained for CSV export.
function previewInput(value) {
    return value.length > 200 ? value.slice(0, 200) + "… (truncated preview)" : value;
}

// 13. Generate the status badge and optional tags.
function createStatus(result, wrapperTag = "div") {
    const wrapper = createElement(wrapperTag);
    const classes = { "Valid": "status-valid", "Invalid": "status-invalid", "Needs Review": "status-review" };
    const symbols = { "Valid": "✓", "Invalid": "×", "Needs Review": "!" };

    wrapper.appendChild(createElement("span", "status " + classes[result.status],
        symbols[result.status] + " " + result.status));

    const tags = createElement(wrapperTag, "tags");

    if (result.duplicate) {
        const tag = createElement("span", "tag", "Duplicate");
        tag.title = "First occurrence: entry " + result.firstRow;
        tags.appendChild(tag);
    }

    if (result.corrected) {
        const tag = createElement("span", "tag", "Corrected");
        tag.title = result.corrections.join(" ");
        tags.appendChild(tag);
    }

    if (tags.childElementCount > 0) wrapper.appendChild(tags);
    return wrapper;
}

// 14. Combine errors, review reasons, notes and corrections.
function getResultMessages(result) {
    const messages = [...result.errors, ...result.warnings];
    if (messages.length === 0) messages.push("All supported validation checks passed.");
    messages.push(...result.notes, ...result.corrections);
    if (result.duplicate) messages.push("Duplicate of entry " + result.firstRow + ".");
    return messages;
}

// 15. Build the same coloured breakdown for the desktop and mobile views.
function appendBreakdownContent(container, result) {
    container.appendChild(createElement("h3", "breakdown-title", result.identifierType + " structure"));

    const grid = createElement("div", "breakdown-grid");

    result.parts.forEach((part, index) => {
        const card = createElement("div", "breakdown-part part-" + index);
        card.appendChild(createElement("span", "part-value", previewInput(part.value) || "—"));
        card.appendChild(createElement("span", "part-label", part.label));
        card.appendChild(createElement("span", "part-description", part.description));
        grid.appendChild(card);
    });

    container.appendChild(grid);

    let note = result.identifierType === "LLPIN"
        ? "LLPIN does not encode listing status, state or incorporation year."
        : "Decoded components describe the identifier structure. Company existence and official registration status are not verified.";

    if (result.status === "Invalid") note += " This input contains validation errors.";

    container.appendChild(createElement("p", "breakdown-note", note));
}
 
function createBreakdown(result) {
    const row = createElement("tr", "detail-row");
    row.setAttribute("role", "row");
    row.id = "breakdown-" + result.row;
    row.hidden = true;

    const cell = document.createElement("td");
    cell.setAttribute("role", "cell");
    cell.colSpan = 8;
    appendBreakdownContent(cell, result);

    row.appendChild(cell);
    return row;
}

// 16. Create one result row and its optional breakdown row.
function createResultRow(result) {
    const row = createElement("tr", "result-row");
    row.setAttribute("role", "row");

    const inputWrapper = createElement("div");
    inputWrapper.appendChild(createElement("span", "row-number", "ENTRY " + result.row));
    inputWrapper.appendChild(createElement("span", "identifier", previewInput(result.normalised)));

    if (result.corrected) {
        inputWrapper.appendChild(createElement("span", "original-input",
            "Original: " + JSON.stringify(previewInput(result.original))));
    }

    row.appendChild(createCell("Input", inputWrapper));
    row.appendChild(createCell("Status", createStatus(result)));
    row.appendChild(createCell("Company / LLP", result.entity));
    row.appendChild(createCell("Listed", result.listed));
    row.appendChild(createCell("State", result.state));
    row.appendChild(createCell("Year", result.year));
    row.appendChild(createCell("Type", result.companyType));

    const details = createElement("div");
    const reasons = createElement("ul", "reason-list");
    getResultMessages(result).forEach(message => {
        reasons.appendChild(createElement("li", "", message));
    });
    details.appendChild(reasons);

    let breakdown = null;

    if (result.parts.length > 0) {
        breakdown = createBreakdown(result);
        const button = createElement("button", "details-button", "View breakdown +");
        button.type = "button";
        button.setAttribute("aria-expanded", "false");
        button.setAttribute("aria-controls", breakdown.id);
        button.setAttribute("aria-label", "View breakdown for entry " + result.row);

        button.addEventListener("click", () => {
            const shouldOpen = breakdown.hidden;
            breakdown.hidden = !shouldOpen;
            button.setAttribute("aria-expanded", String(shouldOpen));
            button.setAttribute("aria-label", (shouldOpen ? "Hide" : "View") + " breakdown for entry " + result.row);
            button.textContent = shouldOpen ? "Hide breakdown −" : "View breakdown +";
        });

        details.appendChild(button);
    }

    row.appendChild(createCell("Reason / Details", details));
    return { row, breakdown };
}

// 17. Build full mobile details only when the user expands a compact card.
function createMobileDetails(result) {
    const content = createElement("div", "mobile-detail-content");

    // Long malformed inputs remain accessible in the expanded preview.
    content.appendChild(createElement("p", "mobile-detail-label", "Identifier"));
    content.appendChild(createElement("p", "identifier mobile-expanded-id", previewInput(result.normalised)));

    if (result.corrected) {
        content.appendChild(createElement("p", "original-input",
            "Original: " + JSON.stringify(previewInput(result.original))));
    }

    const fields = createElement("dl", "mobile-field-grid");
    [
        ["Company / LLP", result.entity],
        ["Listed", result.listed],
        ["State", result.state],
        ["Year", result.year],
        ["Type", result.companyType]
    ].forEach(([label, value]) => {
        const field = createElement("div", "mobile-field");
        field.appendChild(createElement("dt", "", label));
        field.appendChild(createElement("dd", "", value));
        fields.appendChild(field);
    });
    content.appendChild(fields);

    content.appendChild(createElement("h3", "mobile-detail-label", "Reasons / details"));
    const reasons = createElement("ul", "reason-list");
    getResultMessages(result).forEach(message => reasons.appendChild(createElement("li", "", message)));
    content.appendChild(reasons);

    if (result.parts.length > 0) {
        const breakdown = createElement("div", "mobile-breakdown");
        appendBreakdownContent(breakdown, result);
        content.appendChild(breakdown);
    }
    return content;
}

// On a phone, show only the identifier, status and a short problem preview.
// A full-width native button makes expansion accessible by touch or keyboard.
function createMobileCard(result) {
    const card = createElement("article", "mobile-result");
    const toggle = createElement("button", "mobile-card-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");

    const panel = createElement("div", "mobile-card-panel");
    panel.id = "mobile-details-" + result.row;
    panel.setAttribute("aria-hidden", "true");
    toggle.setAttribute("aria-controls", panel.id);

    const summary = createElement("span", "mobile-card-summary");
    const topline = createElement("span", "mobile-card-topline");
    topline.appendChild(createElement("span", "row-number", "ENTRY " + result.row));
    const status = createStatus(result, "span");
    status.className = "mobile-card-status";
    topline.appendChild(status);
    summary.appendChild(topline);
    summary.appendChild(createElement("span", "identifier mobile-card-id", previewInput(result.normalised)));

    // The first confirmed error or review warning is visible without opening.
    const problems = [...result.errors, ...result.warnings];
    if (problems.length > 0) {
        const quickReason = createElement("span",
            "mobile-quick-reason " + (result.status === "Invalid" ? "quick-invalid" : "quick-review"));
        quickReason.appendChild(createElement("span", "quick-reason-text", problems[0]));
        if (problems.length > 1) {
            quickReason.appendChild(createElement("span", "quick-more", "+" + (problems.length - 1) + " more"));
        }
        summary.appendChild(quickReason);
    }

    const chevron = createElement("span", "mobile-chevron");
    chevron.setAttribute("aria-hidden", "true");
    const action = createElement("span", "sr-only", "Show full details");
    toggle.appendChild(summary);
    toggle.appendChild(chevron);
    toggle.appendChild(action);

    const inner = createElement("div", "mobile-panel-inner");
    panel.appendChild(inner);
    let detailsBuilt = false;
    let isOpen = false;
    toggle.addEventListener("click", () => {
        isOpen = !isOpen;

        if (isOpen && !detailsBuilt) {
            inner.appendChild(createMobileDetails(result));
            detailsBuilt = true;
        }

        card.classList.toggle("is-open", isOpen);
        toggle.setAttribute("aria-expanded", String(isOpen));
        panel.setAttribute("aria-hidden", String(!isOpen));
        action.textContent = isOpen ? "Hide full details" : "Show full details";
    });

    card.appendChild(toggle);
    card.appendChild(panel);
    return card;
}

// 18. Render only 50 results at a time for large batches.
function renderResults() {
    const filtered = getFilteredResults();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

    currentPage = Math.min(currentPage, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, filtered.length);

    const fragment = document.createDocumentFragment();
    const mobileFragment = document.createDocumentFragment();
    filtered.slice(start, end).forEach(result => {
        const { row, breakdown } = createResultRow(result);
        fragment.appendChild(row);
        if (breakdown) fragment.appendChild(breakdown);
        mobileFragment.appendChild(createMobileCard(result));
    });

    resultsBody.replaceChildren(fragment);
    mobileResults.replaceChildren(mobileFragment);
    $("noResults").hidden = filtered.length !== 0;

    $("resultCount").textContent = filtered.length === 0
        ? "0 matching rows of " + allResults.length + " checked"
        : "Showing " + (start + 1) + "-" + end + " of " + filtered.length +
            " matching rows (" + allResults.length + " checked)";

    // Export matches from every page, not just the visible 50 rows.
    $("downloadButton").disabled = filtered.length === 0;
    $("resetFilterButton").disabled = activeFilter === "All" && searchTerm === "";

    $("pagination").hidden = totalPages <= 1;
    $("pageInfo").textContent = "Page " + currentPage + " of " + totalPages;
    $("previousButton").disabled = currentPage === 1;
    $("nextButton").disabled = currentPage === totalPages;
}

// 18. Display input messages and the entry counter.
function showInputMessage(message, type = "") {
    const element = $("inputMessage");
    element.textContent = message;
    element.className = "message " + type;
}

function updateInputCount() {
    const text = identifierInput.value;

    if (text.length > MAX_INPUT_LENGTH) {
        $("inputCount").textContent = "Input too large";
        return;
    }

    const count = text.split(/[\n\r,;\t]+/).filter(item => item.trim() !== "").length;
    $("inputCount").textContent = count.toLocaleString() + (count === 1 ? " entry" : " entries");
}

// 19. Main validation function, called when the user presses Check.
function checkIdentifiers() {
    const text = identifierInput.value;
    showInputMessage("");

    // Remove previous results so a rejected batch cannot show stale data.
    resultsSection.hidden = true;
    allResults = [];
    resultsBody.replaceChildren();
    mobileResults.replaceChildren();

    if (text.length > MAX_INPUT_LENGTH) {
        showInputMessage("Input is too large. Please divide it into smaller batches.", "error");
        return;
    }

    // Count before creating result objects to save memory on over-limit lists.
    const count = text.split(/[\n\r,;\t]+/).filter(item => item.trim() !== "").length;
    updateInputCount();

    if (count === 0) {
        showInputMessage("Please enter at least one identifier.", "error");
        identifierInput.focus();
        return;
    }

    if (count > MAX_ENTRIES) {
        showInputMessage("You entered " + count.toLocaleString() +
            " identifiers. The maximum is " + MAX_ENTRIES.toLocaleString() +
            " per batch. Please split your list into smaller batches.", "error");
        return;
    }

    allResults = validateAll(parseInput(text));
    resetSearch();
    updateSummary();
    resultsSection.hidden = false;
    setFilter("All");
    showInputMessage("Successfully checked " + count.toLocaleString() + " identifiers.", "success");
}

// 20. Copy unique, normalised identifiers by status from the full batch.
// Both Copy buttons behave consistently, even if a filter is active.
function getCopyList(status) {
    return [...new Set(allResults.filter(result => result.status === status)
        .map(result => result.normalised))];
}

async function copyIdentifiers(status) {
    const values = getCopyList(status);
    const label = status.toLowerCase();
    const button = status === "Invalid" ? $("copyInvalidButton") : $("copyButton");

    if (values.length === 0) {
        $("actionMessage").textContent = "There are no " + label + " identifiers to copy.";
        return;
    }

    const text = values.join("\n");
    const success = "Copied " + values.length + " unique " + label + " identifiers from the full batch.";

    try {
        if (!navigator.clipboard) throw new Error("Clipboard API unavailable");
        await navigator.clipboard.writeText(text);
        $("actionMessage").textContent = success;
    } catch (error) {
        // Fallback for browsers that restrict the Clipboard API.
        const temporary = document.createElement("textarea");
        temporary.value = text;
        temporary.setAttribute("aria-label", status + " identifiers to copy");
        temporary.style.position = "fixed";
        temporary.style.left = "-9999px";
        document.body.appendChild(temporary);
        temporary.select();

        let copied = false;
        try {
            copied = document.execCommand("copy");
        } catch (copyError) {
            copied = false;
        }

        temporary.remove();
        button.focus();
        $("actionMessage").textContent = copied ? success
            : "Clipboard access was blocked. Use Download CSV instead.";
    }
}

function copyValid() { return copyIdentifiers("Valid"); }
function copyInvalid() { return copyIdentifiers("Invalid"); }

// 21. Quote CSV fields and protect against spreadsheet formula injection.
function escapeCSV(value) {
    let text = String(value ?? "");
    if (/^[\t\r\n]/.test(text) || /^\s*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
}

// 22. Export only rows matching the active filter and search.
// Keeping report creation separate makes it easy to test without a download.
function buildCSVReport(matching) {
    const headers = [
        "Entry", "Original Input", "Normalised Input", "Identifier Type",
        "Status", "Company / LLP", "Listed", "State", "Year", "Company Type",
        "Duplicate", "First Occurrence", "Corrected", "Errors", "Review Reasons",
        "Details", "Verification"
    ];

    const rows = matching.map(result => [
        result.row, result.original, result.normalised, result.identifierType,
        result.status, result.entity, result.listed, result.state, result.year,
        result.companyType, result.duplicate ? "Yes" : "No", result.firstRow,
        result.corrected ? "Yes" : "No", result.errors.join("; "),
        result.warnings.join("; "), getResultMessages(result).join("; "),
        "Format check only - Not MCA verified"
    ]);

    return [headers, ...rows].map(row => row.map(escapeCSV).join(",")).join("\r\n");
}

// Keep the filter name in the filename without exposing the search query.
function csvReportFilename(filter, hasSearch = false) {
    const names = {
        "All": "all", "Valid": "valid", "Invalid": "invalid",
        "Needs Review": "needs-review", "LLP": "llp"
    };
    return "cin-" + (names[filter] || "all") + (hasSearch ? "-search" : "") + "-report.csv";
}

function downloadCSV() {
    const matching = getFilteredResults();

    if (matching.length === 0) {
        $("actionMessage").textContent = "No matching results available to download.";
        return;
    }

    const csv = buildCSVReport(matching);

    // A UTF-8 BOM helps spreadsheet applications recognise encoding.
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = csvReportFilename(activeFilter, searchTerm !== "");
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    $("actionMessage").textContent = "CSV prepared with " + matching.length +
        " matching entries. Filter: " + activeFilter + (searchTerm ? " + search." : ".");
}

// 23. Import a simple CSV or TXT list.

// Read CSV cells, including quoted values and common delimiters.
function parseCSV(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    // Remove the UTF-8 BOM if the file contains one.
    text = text.replace(/^\uFEFF/, "");

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (char === '"' && inQuotes && text[i + 1] === '"') {
            cell += '"';
            i++;
        } else if (char === '"' && inQuotes) {
            inQuotes = false;
        } else if (char === '"' && cell.trim() === "") {
            inQuotes = true;
        } else if (!inQuotes && [",", ";", "\t"].includes(char)) {
            row.push(cell);
            cell = "";
        } else if (!inQuotes && (char === "\n" || char === "\r")) {
            if (char === "\r" && text[i + 1] === "\n") i++;
            row.push(cell);
            rows.push(row);
            row = [];
            cell = "";
        } else {
            cell += char;
        }
    }

    if (inQuotes) throw new Error("CSV contains an unclosed quotation mark.");

    row.push(cell);
    rows.push(row);

    return rows.filter(values => values.some(value => value.trim() !== ""));
}

// If there is a familiar header, import only the identifier column(s).
// Otherwise treat every nonblank CSV cell as an identifier.
function csvToList(text) {
    const rows = parseCSV(text);
    if (rows.length === 0) return "";

    const headers = [
        "cin", "llpin", "cin / llpin", "cin/llpin", "cin or llpin",
        "identifier", "identifiers", "cin number", "llpin number",
        "corporate identification number",
        "limited liability partnership identification number"
    ];

    const firstRow = rows[0];
    const columns = firstRow.map((value, index) => {
        return headers.includes(value.trim().toLowerCase()) ? index : -1;
    }).filter(index => index !== -1);

    // Avoid treating a list containing an actual identifier as a header.
    const firstRowHasIdentifier = firstRow.some(value =>
        /^[A-Z][0-9]{5}[A-Z]{2}/i.test(value.trim()) ||
        /^[A-Z]{3}-[0-9]{4}$/i.test(value.trim())
    );

    const hasHeader = columns.length > 0 && !firstRowHasIdentifier;
    const cells = [];

    rows.slice(hasHeader ? 1 : 0).forEach(row => {
        const selected = hasHeader ? columns.map(index => row[index] || "") : row;
        selected.forEach(value => {
            if (value.trim() !== "") cells.push(value);
        });
    });

    return cells.join("\n");
}

// Read the file locally, fill the textarea and let the user press Check.
async function uploadFile(file) {
    if (!file) return;

    const request = ++uploadRequest;

    if (!/\.(csv|txt)$/i.test(file.name)) {
        showInputMessage("Please choose a .csv or .txt file.", "error");
        return;
    }

    // Allow up to four UTF-8 bytes per character before reading the file.
    if (file.size > MAX_INPUT_LENGTH * 4) {
        showInputMessage("File is too large. Please split it into smaller files.", "error");
        return;
    }

    try {
        const text = (await file.text()).replace(/^\uFEFF/, "");

        // Ignore this upload if the user changed input while the file was reading.
        if (request !== uploadRequest) return;

        if (text.length > MAX_INPUT_LENGTH) {
            showInputMessage("File is too large. Please split it into smaller files.", "error");
            return;
        }

        const imported = /\.csv$/i.test(file.name) ? csvToList(text) : text;
        const count = imported.split(/[\n\r,;\t]+/).filter(item => item.trim() !== "").length;

        if (count === 0) {
            showInputMessage("No identifiers found in the file.", "error");
            return;
        }
        if (count > MAX_ENTRIES) {
            showInputMessage("The file contains " + count.toLocaleString() +
                " entries. The maximum is " + MAX_ENTRIES.toLocaleString() +
                " per batch.", "error");
            return;
        }

        identifierInput.value = imported;
        allResults = [];
        resultsSection.hidden = true;
        resultsBody.replaceChildren();
        mobileResults.replaceChildren();
        resetSearch();
        updateInputCount();
        showInputMessage("Loaded " + count.toLocaleString() +
            " entries from " + file.name + ". Click Check identifiers.", "success");
        identifierInput.focus();
    } catch (error) {
        if (request !== uploadRequest) return;
        showInputMessage("Could not read the file. " + error.message, "error");
    }
}

// 24. Prepare a clean print report with every matching result.
// The summary covers the entire validated batch.
function preparePrintReport() {
    const report = $("printReport");
    report.replaceChildren();
    report.appendChild(createElement("h1", "", "CIN & LLPIN Checker - Validation Report"));
    report.appendChild(createElement("p", "", "Format and logical checks only. Not verified against MCA records."));

    if (allResults.length === 0) {
        report.appendChild(createElement("p", "", "No identifiers have been checked."));
        return;
    }

    const counts = getSummaryCounts();
    const summary = createElement("div", "print-summary");

    [
        ["Total", counts.total], ["Valid", counts.valid], ["Invalid", counts.invalid],
        ["Needs Review", counts.review], ["LLP", counts.llp]
    ].forEach(([label, count]) => {
        const item = createElement("div", "", label);
        item.appendChild(createElement("strong", "", String(count)));
        summary.appendChild(item);
    });

    report.appendChild(summary);

    const matching = getFilteredResults();
    report.appendChild(createElement("p", "",
        "Showing " + matching.length + " of " + counts.total +
        " checked identifiers. Filter: " + activeFilter +
        (searchTerm ? ". Search: " + searchTerm : "") +
        ". Summary counts cover the full batch."));

    if (matching.length === 0) {
        report.appendChild(createElement("p", "", "No identifiers match your search or filter."));
        return;
    }

    const table = createElement("table", "print-table");
    const head = createElement("thead");
    const heading = createElement("tr");
    ["Input", "Status", "Company / LLP", "Listed", "State", "Year", "Type", "Reason / Details"].forEach(label => {
        const th = createElement("th", "", label);
        th.scope = "col";
        heading.appendChild(th);
    });

    head.appendChild(heading);
    table.appendChild(head);

    const body = createElement("tbody");
    const fragment = document.createDocumentFragment();

    matching.forEach(result => {
        const row = createElement("tr");
        let input = "Entry " + result.row + "\n" + previewInput(result.normalised);
        if (result.corrected) input += "\nOriginal: " + JSON.stringify(previewInput(result.original));

        const tags = [result.duplicate ? "Duplicate" : "", result.corrected ? "Corrected" : ""]
            .filter(Boolean).join(", ");
        const status = result.status + (tags ? "\n" + tags : "");

        [
            input, status, result.entity, result.listed,
            result.state, result.year, result.companyType,
            getResultMessages(result).join("\n")
        ].forEach(value => row.appendChild(createElement("td", "", value)));

        fragment.appendChild(row);
    });

    body.appendChild(fragment);
    table.appendChild(body);
    report.appendChild(table);
}

function printReport() {
    if (allResults.length === 0) return;
    window.print();
}

// 25. Load sample data and clear the application.
function loadExamples(focusInput = true) {
    uploadRequest++;
    resetSearch();
    identifierInput.value = EXAMPLES;
    updateInputCount();

    allResults = [];
    resultsSection.hidden = true;
    resultsBody.replaceChildren();
    mobileResults.replaceChildren();

    showInputMessage("Examples loaded. Click Check identifiers to validate them.", "success");
    if (focusInput) identifierInput.focus();
}

function clearAll() {
    uploadRequest++;
    resetSearch();
    $("fileInput").value = "";
    identifierInput.value = "";
    allResults = [];
    activeFilter = "All";
    currentPage = 1;
    resultsBody.replaceChildren();
    mobileResults.replaceChildren();
    resultsSection.hidden = true;
    $("actionMessage").textContent = "";
    showInputMessage("");
    updateInputCount();
    updateSummary();
    identifierInput.focus();
}

// The validation functions can also run on tests.html without the checker UI.
if (identifierInput) {
    // 26. Connect HTML controls to their JavaScript functions.
    $("validationForm").addEventListener("submit", event => {
        event.preventDefault();
        checkIdentifiers();
    });

    identifierInput.addEventListener("input", () => {
        uploadRequest++;
        resetSearch();
        clearTimeout(inputTimer);
        inputTimer = setTimeout(updateInputCount, 150);
        resultsSection.hidden = true;
        allResults = [];
        resultsBody.replaceChildren();
        mobileResults.replaceChildren();
        showInputMessage("");
    });

    $("exampleButton").addEventListener("click", loadExamples);
    $("clearButton").addEventListener("click", clearAll);
    $("copyButton").addEventListener("click", copyValid);
    $("copyInvalidButton").addEventListener("click", copyInvalid);
    $("downloadButton").addEventListener("click", downloadCSV);

    $("uploadButton").addEventListener("click", () => $("fileInput").click());
    $("fileInput").addEventListener("change", event => {
        const file = event.target.files[0];
        event.target.value = ""; // Allow the same file to be selected again.
        uploadFile(file);
    });

    $("resultSearch").addEventListener("input", event => {
        searchTerm = event.target.value.trim().toLowerCase();
        currentPage = 1;
        $("actionMessage").textContent = "";
        renderResults();
    });

    $("resetFilterButton").addEventListener("click", () => {
        resetSearch();
        setFilter("All");
    });

    $("printButton").addEventListener("click", printReport);

    // Works for the Print button and the browser's own Print command.
    window.addEventListener("beforeprint", preparePrintReport);
    window.addEventListener("afterprint", () => $("printReport").replaceChildren());

    document.querySelectorAll(".filter").forEach(button => {
        button.addEventListener("click", () => setFilter(button.dataset.filter));
    });

    $("previousButton").addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            renderResults();
        }
    });

    $("nextButton").addEventListener("click", () => {
        if (currentPage < Math.ceil(getFilteredResults().length / PAGE_SIZE)) {
            currentPage++;
            renderResults();
        }
    });

    // Ctrl + Enter or Command + Enter also submits the input.
    identifierInput.addEventListener("keydown", event => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            checkIdentifiers();
        }
    });

    updateInputCount();


    // 27. Landing page controls.
    // Start Checking is a normal anchor link. Try Examples runs the same
    // example data through the existing validation function automatically.
    $("heroExamples").addEventListener("click", () => {
        loadExamples(false);
        checkIdentifiers();
        const checker = $("checker");
        checker.focus({ preventScroll: true });
        checker.scrollIntoView({ block: "start" });
    });

    setupLandingAnimations();
}

// Only hide a card for its entrance effect if the browser supports
// scroll observation and the user has not requested reduced motion.
function setupLandingAnimations() {
    if (typeof IntersectionObserver !== "function") return;
    if (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const cards = document.querySelectorAll("[data-reveal]");
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("reveal-visible");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    cards.forEach(card => {
        card.classList.add("reveal-ready");
        observer.observe(card);
    });
}

