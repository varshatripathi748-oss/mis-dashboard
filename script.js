// =====================================================
// MIS DASHBOARD - GRAPHQL + MYSQL
// =====================================================

const API_BASE = "http://localhost:4000";
const GRAPHQL_URL = `${API_BASE}/graphql`;
const EXCEL_UPLOAD_URL = `${API_BASE}/api/import-excel`;


// =====================================================
// GLOBAL DATA
// =====================================================

let meterData = [];

let dashboardData = null;

let powerConsumptionChart = null;
let solarMsebChart = null;

// Solar data and chart state (kept separate from Main/Check Meter data)
let solarData = [];
let solarDailyChart = null;
let solarContributionChart = null;
let solarSiteBarChart = null;
let candyFeederChart = null;
let selectedSolarYear = String(new Date().getFullYear());
let selectedSolarMonth = String(new Date().getMonth() + 1);


// =====================================================
// FILTER STATE
// =====================================================

let currentFromDate = "";
let currentToDate = "";
let currentMeterFilter = "ALL";


// =====================================================
// FORM ELEMENTS
// =====================================================

const meterFormSection =
    document.getElementById("meterFormSection");

const meterForm =
    document.getElementById("meterForm");

const readingDate =
    document.getElementById("readingDate");

const readingTime =
    document.getElementById("readingTime");

const kwhInput =
    document.getElementById("kwhReading");

const kvahInput =
    document.getElementById("kvahReading");

const kvaMDInput =
    document.getElementById("kvaMD");

const meterNameInput =
    document.getElementById("meterName");


// =====================================================
// GRAPHQL REQUEST
// =====================================================

async function graphqlRequest(query, variables = {}) {

    const response = await fetch(
        GRAPHQL_URL,
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                query,
                variables
            })
        }
    );


    if (!response.ok) {

        throw new Error(
            `GraphQL HTTP error: ${response.status}`
        );

    }


    const result =
        await response.json();


    if (result.errors && result.errors.length) {

        throw new Error(
            result.errors
                .map(error => error.message)
                .join("\n")
        );

    }


    return result.data;

}


// =====================================================
// LOAD METER DATA FROM MYSQL
// =====================================================

async function loadMeterData() {

    try {

        const query = `
            query GetMeterReadings(
                $from: String,
                $to: String,
                $meter: MeterFilter
            ) {

                meterReadings(
                    from: $from,
                    to: $to,
                    meter: $meter
                ) {

                    id
                    date
                    time

                    main {
                        kwh
                        kvah
                        actualKwhConsumption
                        actualKvahConsumption
                        kvaMd
                        actualKvaMd
                        pfDisplay
                        pf
                    }

                    check {
                        kwh
                        kvah
                        actualKwhConsumption
                        actualKvahConsumption
                        kvaMd
                        actualKvaMd
                        pfDisplay
                        pf
                    }
                }
            }
        `;


        const data =
            await graphqlRequest(
                query,
                {
                    from:
                        currentFromDate || null,

                    to:
                        currentToDate || null,

                    meter:
                        currentMeterFilter
                }
            );


        meterData =
            data.meterReadings || [];


        displayMeterData();

        updateRecentData();

        updateDashboardFromGraphQL();

        updatePowerChart();
        if (typeof updateDashboardComparisonCharts === "function") updateDashboardComparisonCharts();


    } catch (error) {

        console.error(
            "❌ Failed to load meter data:",
            error
        );


        showConnectionError(
            error.message
        );

    }

}


// =====================================================
// LOAD DASHBOARD FROM MYSQL
// =====================================================

async function loadDashboardData() {

    try {

        const query = `
            query GetDashboard(
                $from: String,
                $to: String,
                $meter: MeterFilter
            ) {

                dashboard(
                    from: $from,
                    to: $to,
                    meter: $meter
                ) {

                    records

                    mainKwh
                    mainKvah

                    mainActualKwh
                    mainActualKvah

                    mainKvaMd
                    mainPf

                    checkKwh
                    checkKvah

                    checkActualKwh
                    checkActualKvah

                    checkKvaMd
                    checkPf
                }
            }
        `;


        const data =
            await graphqlRequest(
                query,
                {
                    from:
                        currentFromDate || null,

                    to:
                        currentToDate || null,

                    meter:
                        currentMeterFilter
                }
            );


        dashboardData =
            data.dashboard;


        updateDashboardFromGraphQL();


    } catch (error) {

        console.error(
            "❌ Failed to load dashboard:",
            error
        );

        showConnectionError(
            error.message
        );

    }

}


// =====================================================
// LOAD EVERYTHING
// =====================================================

async function loadMISData() {

    await Promise.all([
        loadMeterData(),
        loadDashboardData(),
        loadSolarData()
    ]);

}


// =====================================================
// CONNECTION ERROR
// =====================================================

function showConnectionError(message) {

    console.error(message);

    const recordElement =
        document.getElementById("dataRecords");

    if (recordElement) {

        recordElement.textContent =
            "Backend Offline";

    }

}


// =====================================================
// ADD EXCEL + FILTER PANEL
// =====================================================

function createMISControls() {

    const mainPage =
        document.getElementById("mainMeterPage");


    if (!mainPage) {
        return;
    }


    if (
        document.getElementById("misDatabaseControls")
    ) {
        return;
    }


    const controls =
        document.createElement("div");


    controls.id =
        "misDatabaseControls";


    controls.style.cssText = `
        margin: 15px 0;
        padding: 18px;
        background: #ffffff;
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: end;
    `;


    controls.innerHTML = `

        <div style="display:flex;flex-direction:column;gap:5px;">
            <label style="font-size:13px;font-weight:600;">
                From Date
            </label>

            <input
                type="date"
                id="filterFromDate"
                style="padding:9px;border:1px solid #d1d5db;border-radius:6px;"
            >
        </div>


        <div style="display:flex;flex-direction:column;gap:5px;">
            <label style="font-size:13px;font-weight:600;">
                To Date
            </label>

            <input
                type="date"
                id="filterToDate"
                style="padding:9px;border:1px solid #d1d5db;border-radius:6px;"
            >
        </div>


        <div style="display:flex;flex-direction:column;gap:5px;">
            <label style="font-size:13px;font-weight:600;">
                Meter
            </label>

            <select
                id="meterFilter"
                style="padding:9px;border:1px solid #d1d5db;border-radius:6px;"
            >
                <option value="ALL">
                    All Meters
                </option>

                <option value="MAIN">
                    Main Meter
                </option>

                <option value="CHECK">
                    Check Meter
                </option>
            </select>
        </div>


        <button
            type="button"
            id="applyMISFilter"
            class="filter-btn"
        >
            🔎 Apply Filter
        </button>


        <button
            type="button"
            id="clearMISFilter"
            class="filter-btn"
        >
            ↺ Clear
        </button>


        <div style="display:flex;flex-direction:column;gap:5px;">
            <label style="font-size:13px;font-weight:600;">
                Excel File
            </label>

            <input
                type="file"
                id="excelFileInput"
                accept=".xlsx,.xls"
                style="max-width:220px;"
            >
        </div>


        <button
            type="button"
            id="uploadExcelBtn"
            class="add-btn"
        >
            📥 Upload Excel
        </button>


        <span
            id="excelUploadStatus"
            style="
                font-size:13px;
                font-weight:600;
            "
        ></span>

    `;


    const filterPanel =
        mainPage.querySelector(
            ".filter-panel"
        );


    if (filterPanel) {

        filterPanel.insertAdjacentElement(
            "afterend",
            controls
        );

    } else {

        mainPage
            .querySelector(".page-title")
            ?.insertAdjacentElement(
                "afterend",
                controls
            );

    }


    setupMISControls();

}


// =====================================================
// SETUP FILTERS + EXCEL
// =====================================================

function setupMISControls() {

    const applyButton =
        document.getElementById(
            "applyMISFilter"
        );


    const clearButton =
        document.getElementById(
            "clearMISFilter"
        );


    const meterFilter =
        document.getElementById(
            "meterFilter"
        );


    const uploadButton =
        document.getElementById(
            "uploadExcelBtn"
        );


    if (applyButton) {

        applyButton.addEventListener(
            "click",
            applyMISFilter
        );

    }


    if (clearButton) {

        clearButton.addEventListener(
            "click",
            clearMISFilter
        );

    }


    if (meterFilter) {

        meterFilter.addEventListener(
            "change",
            () => {

                currentMeterFilter =
                    meterFilter.value;

                loadMISData();

            }
        );

    }


    if (uploadButton) {

        uploadButton.addEventListener(
            "click",
            uploadExcel
        );

    }

}


// =====================================================
// APPLY FILTER
// =====================================================

function applyMISFilter() {

    const from =
        document.getElementById(
            "filterFromDate"
        )?.value || "";


    const to =
        document.getElementById(
            "filterToDate"
        )?.value || "";


    if (
        from &&
        to &&
        from > to
    ) {

        alert(
            "From Date cannot be greater than To Date."
        );

        return;

    }


    currentFromDate =
        from;


    currentToDate =
        to;


    const meterFilter =
        document.getElementById(
            "meterFilter"
        );


    currentMeterFilter =
        meterFilter?.value || "ALL";


    loadMISData();

}


// =====================================================
// CLEAR FILTER
// =====================================================

function clearMISFilter() {

    const from =
        document.getElementById(
            "filterFromDate"
        );


    const to =
        document.getElementById(
            "filterToDate"
        );


    const meter =
        document.getElementById(
            "meterFilter"
        );


    if (from) {
        from.value = "";
    }


    if (to) {
        to.value = "";
    }


    if (meter) {
        meter.value = "ALL";
    }


    currentFromDate = "";
    currentToDate = "";
    currentMeterFilter = "ALL";


    loadMISData();

}


// =====================================================
// EXCEL UPLOAD
// =====================================================

async function uploadExcel() {

    const fileInput =
        document.getElementById(
            "excelFileInput"
        );


    const status =
        document.getElementById(
            "excelUploadStatus"
        );


    if (!fileInput || !fileInput.files.length) {

        alert(
            "Please select an Excel file first."
        );

        return;

    }


    const file =
        fileInput.files[0];


    const allowed =
        [
            ".xlsx",
            ".xls"
        ];


    const extension =
        file.name
            .slice(
                file.name.lastIndexOf(".")
            )
            .toLowerCase();


    if (!allowed.includes(extension)) {

        alert(
            "Only .xlsx and .xls files are allowed."
        );

        return;

    }


    const formData =
        new FormData();


    formData.append(
        "file",
        file
    );


    if (status) {

        status.textContent =
            "⏳ Uploading...";

    }


    try {

        const response =
            await fetch(
                EXCEL_UPLOAD_URL,
                {
                    method: "POST",
                    body: formData
                }
            );


        const result =
            await response.json();


        if (!response.ok || !result.success) {

            throw new Error(
                result.error ||
                "Excel upload failed."
            );

        }


        if (status) {

            status.textContent =
                `✅ Imported: ${result.imported}, Skipped: ${result.skipped}`;

        }


        let message =
            `Excel import completed.\n\n` +
            `Imported: ${result.imported}\n` +
            `Skipped: ${result.skipped}`;


        if (
            result.errors &&
            result.errors.length
        ) {

            message +=
                `\n\nErrors: ${result.errors.length}`;

        }


        alert(message);


        fileInput.value = "";


        // Refresh dashboard from SQL

        await loadMISData();


    } catch (error) {

        console.error(
            "❌ Excel upload failed:",
            error
        );


        if (status) {

            status.textContent =
                "❌ Upload failed";

        }


        alert(
            `Excel upload failed.\n\n${error.message}`
        );

    }

}


// =====================================================
// OPEN METER FORM
// =====================================================

function openMeterForm() {

    if (document.body?.dataset.page !== "main-meter") { window.location.href = "main-meter.html#meterFormSection"; return; }

    const page =
        document.getElementById(
            "mainMeterPage"
        );


    const dashboard =
        document.getElementById(
            "dashboardPage"
        );


    if (page) {
        page.style.display = "block";
    }


    if (dashboard) {
        dashboard.style.display = "none";
    }


    if (meterFormSection) {

        meterFormSection.classList.add(
            "show"
        );

        setDefaultDateTime();

        calculateConsumption();

        meterFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    }

}


// =====================================================
// CLOSE FORM
// =====================================================

function closeMeterForm() {

    if (meterFormSection) {

        meterFormSection.classList.remove(
            "show"
        );

    }

}


// =====================================================
// DEFAULT DATE/TIME
// =====================================================

function setDefaultDateTime() {

    if (!readingDate || !readingTime) {
        return;
    }


    const now =
        new Date();


    const year =
        now.getFullYear();


    const month =
        String(
            now.getMonth() + 1
        ).padStart(2, "0");


    const day =
        String(
            now.getDate()
        ).padStart(2, "0");


    readingDate.value =
        `${year}-${month}-${day}`;


    readingTime.value =
        now.toTimeString().slice(0, 5);

}


// =====================================================
// GET PREVIOUS READING FROM MYSQL DATA
// =====================================================

function getPreviousRecord(meterName) {

    if (!meterData.length) {
        return null;
    }


    const meterRecords =
        meterData.filter(
            record => {

                if (
                    meterName === "Main Meter"
                ) {

                    return (
                        Number(
                            record.main?.kwh
                        ) !== 0
                    );

                }


                if (
                    meterName === "Check Meter"
                ) {

                    return (
                        Number(
                            record.check?.kwh
                        ) !== 0
                    );

                }


                return false;

            }
        );


    if (!meterRecords.length) {
        return null;
    }


    meterRecords.sort(
        (a, b) => {

            return (
                new Date(
                    `${b.date}T${b.time}`
                ) -

                new Date(
                    `${a.date}T${a.time}`
                )
            );

        }
    );


    return meterRecords[0];

}


// =====================================================
// PREVIOUS KWH
// =====================================================

function getPreviousKwh() {

    const meter =
        meterNameInput?.value;


    if (!meter) {
        return null;
    }


    const previous =
        getPreviousRecord(meter);


    if (!previous) {
        return null;
    }


    if (
        meter === "Main Meter"
    ) {

        return Number(
            previous.main?.kwh || 0
        );

    }


    return Number(
        previous.check?.kwh || 0
    );

}


// =====================================================
// UPDATE PREVIOUS READING
// =====================================================

function updatePreviousReading() {

    const previous =
        getPreviousKwh();


    const element =
        document.getElementById(
            "previousKwh"
        );


    if (!element) {
        return;
    }


    if (
        previous === null ||
        Number.isNaN(previous)
    ) {

        element.textContent =
            "No Previous Data";

    } else {

        element.textContent =
            previous.toFixed(3);

    }

}


// =====================================================
// CALCULATE FORM VALUES
// =====================================================

function calculateConsumption() {

    const currentKwh =
        Number(
            kwhInput?.value
        );


    const kvaMD =
        Number(
            kvaMDInput?.value
        );


    const previousKwh =
        getPreviousKwh();


    let actualKwh = 0;


    if (
        previousKwh !== null &&
        Number.isFinite(currentKwh)
    ) {

        actualKwh =
            (
                currentKwh -
                previousKwh
            ) * 120;


        if (actualKwh < 0) {
            actualKwh = 0;
        }

    }


    let actualKvah = 0;


    if (Number.isFinite(kvaMD)) {

        actualKvah =
            kvaMD * 120;

    }


    let powerFactor = 0;


    if (actualKvah > 0) {

        powerFactor =
            actualKwh /
            actualKvah;

    }


    const previousElement =
        document.getElementById(
            "previousKwh"
        );


    const actualKwhElement =
        document.getElementById(
            "actualKwh"
        );


    const actualKvahElement =
        document.getElementById(
            "actualKvah"
        );


    const pfElement =
        document.getElementById(
            "powerFactor"
        );


    if (previousElement) {

        previousElement.textContent =
            previousKwh === null
                ? "No Data"
                : previousKwh.toFixed(3);

    }


    if (actualKwhElement) {

        actualKwhElement.textContent =
            actualKwh.toFixed(3);

    }


    if (actualKvahElement) {

        actualKvahElement.textContent =
            actualKvah.toFixed(3);

    }


    if (pfElement) {

        pfElement.textContent =
            powerFactor.toFixed(3);

    }

}


// =====================================================
// FORM LIVE CALCULATION
// =====================================================

if (kwhInput) {

    kwhInput.addEventListener(
        "input",
        calculateConsumption
    );

}


if (kvahInput) {

    kvahInput.addEventListener(
        "input",
        calculateConsumption
    );

}


if (kvaMDInput) {

    kvaMDInput.addEventListener(
        "input",
        calculateConsumption
    );

}


if (meterNameInput) {

    meterNameInput.addEventListener(
        "change",
        function () {

            updatePreviousReading();

            calculateConsumption();

        }
    );

}


// =====================================================
// SAVE FORM
// =====================================================

if (meterForm) {

    meterForm.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();


            /*
             * Current GraphQL schema is query-only.
             * Therefore Excel import is the SQL write path.
             *
             * We do NOT save this form into localStorage anymore.
             */

            alert(
                "Manual Save is temporarily disabled.\n\n" +
                "Please use Excel Upload to insert data into MySQL."
            );

        }
    );

}


// =====================================================
// SHOW DASHBOARD
// =====================================================

function showDashboard() {

    if (document.body?.dataset.page !== "dashboard") { window.location.href = "index.html"; return; }

    const mainPage =
        document.getElementById(
            "mainMeterPage"
        );


    const dashboard =
        document.getElementById(
            "dashboardPage"
        );


    if (mainPage) {
        mainPage.style.display = "none";
    }


    closeMeterForm();


    if (dashboard) {
        dashboard.style.display = "block";
    }


    loadMISData();

}


// =====================================================
// SHOW MAIN METER
// =====================================================

function showMainMeter() {

    if (document.body?.dataset.page !== "main-meter") { window.location.href = "main-meter.html"; return; }

    const dashboard =
        document.getElementById(
            "dashboardPage"
        );


    const mainPage =
        document.getElementById(
            "mainMeterPage"
        );


    if (dashboard) {
        dashboard.style.display = "none";
    }


    closeMeterForm();


    if (mainPage) {
        mainPage.style.display = "block";
    }


    loadMeterData();

}


// =====================================================
// METER TABLE
// =====================================================

function displayMeterData() {

    const tableBody =
        document.getElementById(
            "meterTableBody"
        );


    if (!tableBody) {
        return;
    }


    if (!meterData.length) {

        tableBody.innerHTML = `
            <tr>
                <td
                    colspan="10"
                    class="no-data"
                >
                    No meter data available.
                </td>
            </tr>
        `;

        return;

    }


    const rows = [];


    meterData.forEach(
        record => {

            const main =
                record.main || {};


            const check =
                record.check || {};


            if (
                currentMeterFilter === "ALL" ||
                currentMeterFilter === "MAIN"
            ) {

                if (
                    Number(main.kwh) !== 0 ||
                    Number(main.kvah) !== 0 ||
                    Number(main.kvaMd) !== 0
                ) {

                    rows.push({

                        id:
                            record.id,

                        date:
                            record.date,

                        time:
                            record.time,

                        meter:
                            "Main Meter",

                        kwh:
                            Number(main.kwh || 0),

                        kvah:
                            Number(main.kvah || 0),

                        kvaMD:
                            Number(main.kvaMd || 0),

                        actualKwh:
                            Number(
                                main.actualKwhConsumption || 0
                            ),

                        actualKvah:
                            Number(
                                main.actualKvahConsumption || 0
                            ),

                        powerFactor:
                            Number(main.pf || 0)

                    });

                }

            }


            if (
                currentMeterFilter === "ALL" ||
                currentMeterFilter === "CHECK"
            ) {

                if (
                    Number(check.kwh) !== 0 ||
                    Number(check.kvah) !== 0 ||
                    Number(check.kvaMd) !== 0
                ) {

                    rows.push({

                        id:
                            record.id,

                        date:
                            record.date,

                        time:
                            record.time,

                        meter:
                            "Check Meter",

                        kwh:
                            Number(check.kwh || 0),

                        kvah:
                            Number(check.kvah || 0),

                        kvaMD:
                            Number(check.kvaMd || 0),

                        actualKwh:
                            Number(
                                check.actualKwhConsumption || 0
                            ),

                        actualKvah:
                            Number(
                                check.actualKvahConsumption || 0
                            ),

                        powerFactor:
                            Number(check.pf || 0)

                    });

                }

            }

        }
    );


    rows.sort(
        (a, b) => {

            return (
                new Date(
                    `${b.date}T${b.time}`
                ) -

                new Date(
                    `${a.date}T${a.time}`
                )
            );

        }
    );


    if (!rows.length) {

        tableBody.innerHTML = `
            <tr>
                <td
                    colspan="10"
                    class="no-data"
                >
                    No data found for selected filter.
                </td>
            </tr>
        `;

        return;

    }


    tableBody.innerHTML =
        rows.map(
            row => `

                <tr>

                    <td>
                        ${escapeHtml(row.date)}
                    </td>

                    <td>
                        ${escapeHtml(row.time)}
                    </td>

                    <td>
                        <strong>
                            ${escapeHtml(row.meter)}
                        </strong>
                    </td>

                    <td>
                        ${row.kwh.toFixed(3)}
                    </td>

                    <td>
                        ${row.kvah.toFixed(3)}
                    </td>

                    <td>
                        ${row.kvaMD.toFixed(3)}
                    </td>

                    <td>
                        ${row.actualKwh.toFixed(3)}
                    </td>

                    <td>
                        ${row.actualKvah.toFixed(3)}
                    </td>

                    <td>
                        ${row.powerFactor.toFixed(3)}
                    </td>

                    <td>
                        <span>
                            SQL
                        </span>
                    </td>

                </tr>

            `
        )
        .join("");

}


// =====================================================
// SEARCH
// =====================================================

const meterSearch =
    document.getElementById(
        "meterSearch"
    );


if (meterSearch) {

    meterSearch.addEventListener(
        "input",
        function () {

            const searchValue =
                this.value
                    .toLowerCase()
                    .trim();


            const tableBody =
                document.getElementById(
                    "meterTableBody"
                );


            if (!tableBody) {
                return;
            }


            const rows =
                tableBody.querySelectorAll(
                    "tr"
                );


            rows.forEach(
                row => {

                    const text =
                        row.textContent
                            .toLowerCase();


                    row.style.display =
                        text.includes(
                            searchValue
                        )
                            ? ""
                            : "none";

                }
            );

        }
    );

}


// =====================================================
// SHOW ALL
// =====================================================

function showAllMeterData() {

    if (meterSearch) {
        meterSearch.value = "";
    }


    currentFromDate = "";
    currentToDate = "";
    currentMeterFilter = "ALL";


    const from =
        document.getElementById(
            "filterFromDate"
        );


    const to =
        document.getElementById(
            "filterToDate"
        );


    const meter =
        document.getElementById(
            "meterFilter"
        );


    if (from) {
        from.value = "";
    }


    if (to) {
        to.value = "";
    }


    if (meter) {
        meter.value = "ALL";
    }


    loadMISData();

}


// =====================================================
// DASHBOARD UPDATE
// =====================================================

function updateDashboardFromGraphQL() {

    if (!dashboardData) {
        return;
    }


    const data =
        dashboardData;


    const recordCount =
        document.getElementById(
            "dataRecords"
        );


    if (recordCount) {

        recordCount.textContent =
            data.records;

    }


    // -----------------------------------------------
    // MSEB / MAIN CONSUMPTION
    // -----------------------------------------------

    const mseb =
        document.getElementById(
            "msebConsumption"
        );


    if (mseb) {

        mseb.textContent =
            Number(
                data.mainActualKwh || 0
            ).toFixed(2);

    }


    // -----------------------------------------------
    // POWER FACTOR
    // -----------------------------------------------

    const pf =
        document.getElementById(
            "dashboardPF"
        );


    if (pf) {

        const pfValue =
            currentMeterFilter === "CHECK"
                ? data.checkPf
                : data.mainPf;


        pf.textContent =
            Number(
                pfValue || 0
            ).toFixed(3);

    }


    // -----------------------------------------------
    // KVA MD
    // -----------------------------------------------

    const kvaMD =
        document.getElementById(
            "dashboardKvaMD"
        );


    if (kvaMD) {

        const kvaValue =
            currentMeterFilter === "CHECK"
                ? data.checkKvaMd
                : data.mainKvaMd;


        kvaMD.textContent =
            Number(
                kvaValue || 0
            ).toFixed(3);

    }


    // -----------------------------------------------
    // CURRENT MONTH / FILTER
    // -----------------------------------------------

    const month =
        document.getElementById(
            "currentMonth"
        );


    if (month) {

        if (
            currentFromDate ||
            currentToDate
        ) {

            month.textContent =
                "Filtered";

        } else {

            month.textContent =
                new Date()
                    .toLocaleDateString(
                        "en-IN",
                        {
                            month: "long",
                            year: "numeric"
                        }
                    );

        }

    }

}


// =====================================================
// RECENT DATA
// =====================================================

function updateRecentData() {

    const tableBody =
        document.getElementById(
            "recentDataBody"
        );


    if (!tableBody) {
        return;
    }


    const rows = [];


    meterData.forEach(
        record => {

            const main =
                record.main || {};


            const check =
                record.check || {};


            if (
                Number(main.kwh) !== 0 ||
                Number(main.kvah) !== 0
            ) {

                rows.push({

                    date:
                        record.date,

                    meter:
                        "Main Meter",

                    reading:
                        Number(
                            main.kwh || 0
                        ),

                    consumption:
                        Number(
                            main.actualKwhConsumption || 0
                        )

                });

            }


            if (
                Number(check.kwh) !== 0 ||
                Number(check.kvah) !== 0
            ) {

                rows.push({

                    date:
                        record.date,

                    meter:
                        "Check Meter",

                    reading:
                        Number(
                            check.kwh || 0
                        ),

                    consumption:
                        Number(
                            check.actualKwhConsumption || 0
                        )

                });

            }

        }
    );


    rows.sort(
        (a, b) =>
            new Date(b.date) -
            new Date(a.date)
    );


    const recent =
        rows.slice(0, 5);


    if (!recent.length) {

        tableBody.innerHTML = `
            <tr>
                <td>--</td>
                <td>--</td>
                <td>--</td>
                <td>--</td>
                <td>No Data</td>
            </tr>
        `;

        return;

    }


    tableBody.innerHTML =
        recent.map(
            row => `

                <tr>

                    <td>
                        ${escapeHtml(row.date)}
                    </td>

                    <td>
                        ${escapeHtml(row.meter)}
                    </td>

                    <td>
                        ${row.reading.toFixed(3)}
                        kWh
                    </td>

                    <td>
                        ${row.consumption.toFixed(3)}
                        kWh
                    </td>

                    <td>
                        <span
                            style="
                                background:#dcfce7;
                                color:#166534;
                                padding:5px 9px;
                                border-radius:5px;
                            "
                        >
                            SQL
                        </span>
                    </td>

                </tr>

            `
        )
        .join("");

}


// =====================================================
// POWER CONSUMPTION CHART
// =====================================================

function updatePowerChart() {

    const canvas =
        document.getElementById(
            "powerConsumptionChart"
        );


    if (
        !canvas ||
        typeof Chart === "undefined"
    ) {
        return;
    }


    const monthlyData =
        Array(12).fill(0);


    meterData.forEach(
        record => {

            const date =
                new Date(record.date);


            if (
                Number.isNaN(
                    date.getTime()
                )
            ) {
                return;
            }


            const month =
                date.getMonth();


            let consumption = 0;


            if (
                currentMeterFilter === "CHECK"
            ) {

                consumption =
                    Number(
                        record.check
                            ?.actualKwhConsumption ||
                        0
                    );

            } else {

                consumption =
                    Number(
                        record.main
                            ?.actualKwhConsumption ||
                        0
                    );

            }


            monthlyData[month] +=
                consumption;

        }
    );


    if (powerConsumptionChart) {

        powerConsumptionChart.destroy();

    }


    powerConsumptionChart =
        new Chart(
            canvas,
            {

                type: "line",

                data: {

                    labels: [
                        "Jan",
                        "Feb",
                        "Mar",
                        "Apr",
                        "May",
                        "Jun",
                        "Jul",
                        "Aug",
                        "Sep",
                        "Oct",
                        "Nov",
                        "Dec"
                    ],

                    datasets: [

                        {

                            label:
                                currentMeterFilter === "CHECK"
                                    ? "Check Meter Consumption"
                                    : "Main Meter Consumption",

                            data:
                                monthlyData,

                            borderWidth: 2,

                            tension: 0.3

                        }

                    ]

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false

                }

            }
        );

}


// =====================================================
// SOLAR VS MSEB
// =====================================================

function createSolarChart() {

    const canvas =
        document.getElementById(
            "solarMsebChart"
        );


    if (
        !canvas ||
        typeof Chart === "undefined"
    ) {
        return;
    }


    if (solarMsebChart) {

        solarMsebChart.destroy();

    }


    const mseb =
        Number(
            dashboardData?.mainActualKwh || 0
        );


    solarMsebChart =
        new Chart(
            canvas,
            {

                type: "doughnut",

                data: {

                    labels: [
                        "MSEB",
                        "Solar"
                    ],

                    datasets: [

                        {

                            data: [
                                mseb,
                                0
                            ],

                            borderWidth: 1

                        }

                    ]

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false

                }

            }
        );

}


// =====================================================
// SAFE HTML
// =====================================================

function escapeHtml(value) {

    return String(value ?? "")
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}


// =====================================================
// PAGE INITIALIZATION
// =====================================================

document.addEventListener(
    "DOMContentLoaded",
    async function () {

        // Display the section belonging to the current HTML page.
        const currentPage = document.body?.dataset.page || "dashboard";
        const dashboard = document.getElementById("dashboardPage");
        const mainPage = document.getElementById("mainMeterPage");
        const solarPage = document.getElementById("solarPage");

        if (dashboard) dashboard.style.display = currentPage === "dashboard" ? "block" : "none";
        if (mainPage) mainPage.style.display = currentPage === "main-meter" ? "block" : "none";
        if (solarPage) solarPage.style.display = currentPage === "solar" ? "block" : "none";

        if (currentPage === "solar") showSolarSection("lrpc");

        closeMeterForm();


        setDefaultDateTime();


        // Add Excel + filter controls

        createMISControls();

        // Add Solar analytics to the main Dashboard
        createSolarDashboardSection();

        // Ensure Solar upload buttons never submit a surrounding form
        document.querySelectorAll(".solar-form button").forEach(button => {
            button.type = "button";
        });


        // Load SQL data

        await loadMISData();


        // Solar chart

        createSolarChart();

    }
);

// =====================================================
// SOLAR DATA + DASHBOARD ANALYTICS
// =====================================================

const SOLAR_API_URL = `${API_BASE}/api/solar/readings`;
const SOLAR_UPLOAD_URL = `${API_BASE}/api/solar/import-excel`;

function createSolarDashboardSection() {
    const dashboard = document.getElementById("dashboardPage");
    if (!dashboard || document.getElementById("solarDashboardAnalytics")) return;

    const section = document.createElement("section");
    section.id = "solarDashboardAnalytics";
    section.style.cssText = "margin-top:24px;padding:20px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;";
    section.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;">
            <div>
                <h2 style="margin:0 0 5px;">Solar & Candy Meter Analytics</h2>
                <p style="margin:0;color:#64748b;font-size:13px;">LRPC and Gyan Shankar are daily solar generation. Candy feeder values are shown separately as meter readings.</p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <label style="font-size:13px;font-weight:600;">Year
                    <select id="solarYearFilter" style="margin-left:5px;padding:8px;border:1px solid #cbd5e1;border-radius:6px;"></select>
                </label>
                <label style="font-size:13px;font-weight:600;">Month
                    <select id="solarMonthFilter" style="margin-left:5px;padding:8px;border:1px solid #cbd5e1;border-radius:6px;">
                        ${Array.from({length:12},(_,i)=>`<option value="${i+1}">${new Date(2000,i,1).toLocaleString("en",{month:"long"})}</option>`).join("")}
                    </select>
                </label>
            </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:18px;">
            <div style="padding:14px;border-radius:9px;background:#f0fdf4;"><div style="font-size:12px;color:#166534;">LRPC Generation (selected month)</div><strong id="lrpcSolarTotal" style="font-size:23px;color:#14532d;">0.00 kWh</strong></div>
            <div style="padding:14px;border-radius:9px;background:#eff6ff;"><div style="font-size:12px;color:#1d4ed8;">Gyan Shankar Generation (selected month)</div><strong id="gyanSolarTotal" style="font-size:23px;color:#1e3a8a;">0.00 kWh</strong></div>
            <div style="padding:14px;border-radius:9px;background:#fff7ed;"><div style="font-size:12px;color:#9a3412;">Combined Solar Generation</div><strong id="combinedSolarTotal" style="font-size:23px;color:#7c2d12;">0.00 kWh</strong></div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px;">
            <div style="min-width:0;padding:14px;border:1px solid #e5e7eb;border-radius:10px;"><h3 style="margin:0 0 12px;font-size:16px;">Daily Solar Generation</h3><div style="height:280px;position:relative;"><canvas id="solarDailyChart"></canvas></div></div>
            <div style="min-width:0;padding:14px;border:1px solid #e5e7eb;border-radius:10px;"><h3 style="margin:0 0 12px;font-size:16px;">Solar Site Contribution</h3><div style="height:280px;position:relative;"><canvas id="solarContributionChart"></canvas></div></div>
            <div style="min-width:0;padding:14px;border:1px solid #e5e7eb;border-radius:10px;"><h3 style="margin:0 0 12px;font-size:16px;">Monthly Generation by Site</h3><div style="height:280px;position:relative;"><canvas id="solarSiteBarChart"></canvas></div></div>
            <div style="min-width:0;padding:14px;border:1px solid #e5e7eb;border-radius:10px;"><h3 style="margin:0 0 12px;font-size:16px;">Candy – Latest Feeder Meter Readings</h3><p style="font-size:12px;color:#64748b;margin:0 0 10px;">Latest available readings in the selected month. These are meter readings, not solar generation totals.</p><div style="height:280px;position:relative;"><canvas id="candyFeederChart"></canvas></div><div id="candyLatestInfo" style="font-size:12px;color:#64748b;margin-top:8px;"></div></div>
        </div>
        <div style="margin-top:20px;padding:14px;border:1px solid #e5e7eb;border-radius:10px;overflow-x:auto;">
            <h3 style="margin:0 0 12px;font-size:16px;">Separate Site Readings – Selected Month</h3>
            <table style="width:100%;min-width:1150px;border-collapse:collapse;font-size:12px;">
                <thead><tr style="background:#f1f5f9;">
                    <th style="padding:9px;border:1px solid #e2e8f0;">Date</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">LRPC Generation (kWh)</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">Gyan Shankar Generation (kWh)</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">Candy Time</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">F1 MWH</th><th style="padding:9px;border:1px solid #e2e8f0;">F1 Actual KWH</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">F2 MWH</th><th style="padding:9px;border:1px solid #e2e8f0;">F2 Actual KWH</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">F3 MWH</th><th style="padding:9px;border:1px solid #e2e8f0;">F3 Actual KWH</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">F4 MWH</th><th style="padding:9px;border:1px solid #e2e8f0;">F4 Actual KWH</th>
                    <th style="padding:9px;border:1px solid #e2e8f0;">Candy Total KWH</th>
                </tr></thead>
                <tbody id="solarSeparateReadingsBody"><tr><td colspan="13" style="padding:12px;text-align:center;">No readings available.</td></tr></tbody>
            </table>
        </div>
    `;
    dashboard.appendChild(section);

    const yearSelect = document.getElementById("solarYearFilter");
    const monthSelect = document.getElementById("solarMonthFilter");
    if (monthSelect) monthSelect.value = selectedSolarMonth;
    if (yearSelect) {
        const thisYear = new Date().getFullYear();
        const years = new Set([String(thisYear), String(thisYear - 1), String(thisYear + 1)]);
        solarData.forEach(row => { const y = getSolarDateParts(row.reading_date).year; if (y) years.add(String(y)); });
        yearSelect.innerHTML = [...years].sort((a,b)=>Number(b)-Number(a)).map(y=>`<option value="${y}">${y}</option>`).join("");
        yearSelect.value = years.has(selectedSolarYear) ? selectedSolarYear : String(thisYear);
        selectedSolarYear = yearSelect.value;
    }
    yearSelect?.addEventListener("change", () => { selectedSolarYear = yearSelect.value; updateSolarDashboard(); });
    monthSelect?.addEventListener("change", () => { selectedSolarMonth = monthSelect.value; updateSolarDashboard(); });
}

function getSolarDateParts(value) {
    if (!value) return {year:0, month:0, day:0, dateKey:""};
    const raw = String(value).slice(0,10);
    const match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) return {year:Number(match[1]),month:Number(match[2]),day:Number(match[3]),dateKey:`${match[1]}-${String(match[2]).padStart(2,"0")}-${String(match[3]).padStart(2,"0")}`};
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return {year:0,month:0,day:0,dateKey:""};
    return {year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate(),dateKey:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
}

function normalizeSolarSite(value) {
    const site = String(value || "").trim().toLowerCase();
    if (site === "lrpc") return "LRPC";
    if (site.includes("gyan")) return "Gyan Shankar";
    if (site === "candy") return "Candy";
    return String(value || "");
}

async function loadSolarData() {
    try {
        const response = await fetch(SOLAR_API_URL);
        if (!response.ok) throw new Error(`Solar readings API returned HTTP ${response.status}.`);
        const result = await response.json();
        if (result.success === false) throw new Error(result.error || "Could not load Solar readings.");
        solarData = Array.isArray(result) ? result : (result.data || result.readings || []);
        if (!Array.isArray(solarData)) solarData = [];
        solarData = solarData.map(row => ({...row, solar_site:normalizeSolarSite(row.solar_site || row.site)}));
        refreshSolarYearOptions();
        renderSolarTables();
        updateSolarDashboard();
    } catch (error) {
        console.error("Solar data load failed:", error);
        const info = document.getElementById("candyLatestInfo");
        if (info) info.textContent = `Solar data could not be loaded: ${error.message}`;
    }
}

function refreshSolarYearOptions() {
    const select = document.getElementById("solarYearFilter");
    if (!select) return;
    const years = new Set([String(new Date().getFullYear())]);
    solarData.forEach(row => { const y = getSolarDateParts(row.reading_date).year; if (y) years.add(String(y)); });
    const sorted = [...years].sort((a,b)=>Number(b)-Number(a));
    const current = selectedSolarYear;
    select.innerHTML = sorted.map(y=>`<option value="${y}">${y}</option>`).join("");
    selectedSolarYear = sorted.includes(current) ? current : sorted[0];
    select.value = selectedSolarYear;
}

function getSolarGenerationRows() {
    return solarData.filter(row => row.solar_site === "LRPC" || row.solar_site === "Gyan Shankar");
}

function getCandyRowsForSelectedMonth() {
    return solarData.filter(row => {
        if (row.solar_site !== "Candy") return false;
        const p = getSolarDateParts(row.reading_date);
        return p.year === Number(selectedSolarYear) && p.month === Number(selectedSolarMonth);
    }).sort((a,b)=>{
        const da = `${getSolarDateParts(a.reading_date).dateKey} ${a.reading_time || "00:00:00"}`;
        const db = `${getSolarDateParts(b.reading_date).dateKey} ${b.reading_time || "00:00:00"}`;
        return da.localeCompare(db);
    });
}

function updateSolarDashboard() {
    if (typeof Chart === "undefined") return;
    const year = Number(selectedSolarYear);
    const month = Number(selectedSolarMonth);
    if (!year || !month) return;

    const daysInMonth = new Date(year, month, 0).getDate();
    const dailyLRPC = Array(daysInMonth).fill(0);
    const dailyGyan = Array(daysInMonth).fill(0);
    const monthlyBySite = Array(12).fill(0);

    getSolarGenerationRows().forEach(row => {
        const p = getSolarDateParts(row.reading_date);
        if (!p.year || !p.month) return;
        const value = Number(row.solar_reading || 0);
        if (!Number.isFinite(value)) return;
        if (p.year === year) monthlyBySite[p.month - 1] += value;
        if (p.year === year && p.month === month && p.day >= 1 && p.day <= daysInMonth) {
            if (row.solar_site === "LRPC") dailyLRPC[p.day - 1] += value;
            if (row.solar_site === "Gyan Shankar") dailyGyan[p.day - 1] += value;
        }
    });

    const lrpcTotal = dailyLRPC.reduce((a,b)=>a+b,0);
    const gyanTotal = dailyGyan.reduce((a,b)=>a+b,0);
    const setText = (id,value) => { const el=document.getElementById(id); if(el) el.textContent=value; };
    setText("lrpcSolarTotal", `${lrpcTotal.toFixed(2)} kWh`);
    setText("gyanSolarTotal", `${gyanTotal.toFixed(2)} kWh`);
    setText("combinedSolarTotal", `${(lrpcTotal+gyanTotal).toFixed(2)} kWh`);

    const dailyCanvas = document.getElementById("solarDailyChart");
    if (dailyCanvas) {
        solarDailyChart?.destroy();
        solarDailyChart = new Chart(dailyCanvas,{type:"line",data:{labels:Array.from({length:daysInMonth},(_,i)=>String(i+1)),datasets:[
            {label:"LRPC Generation (kWh)",data:dailyLRPC,borderWidth:2,tension:0.25,spanGaps:false},
            {label:"Gyan Shankar Generation (kWh)",data:dailyGyan,borderWidth:2,tension:0.25,spanGaps:false}
        ]},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:"index",intersect:false},scales:{y:{beginAtZero:true,title:{display:true,text:"Generation (kWh)"}},x:{title:{display:true,text:"Day of month"}}}}});
    }

    const pieCanvas = document.getElementById("solarContributionChart");
    if (pieCanvas) {
        solarContributionChart?.destroy();
        solarContributionChart = new Chart(pieCanvas,{type:"doughnut",data:{labels:["LRPC","Gyan Shankar"],datasets:[{data:[lrpcTotal,gyanTotal],borderWidth:1}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom"}}}});
    }

    const barCanvas = document.getElementById("solarSiteBarChart");
    if (barCanvas) {
        solarSiteBarChart?.destroy();
        solarSiteBarChart = new Chart(barCanvas,{type:"bar",data:{labels:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],datasets:[{label:"LRPC + Gyan Shankar Generation (kWh)",data:monthlyBySite,borderWidth:1}]},options:{responsive:true,maintainAspectRatio:false,scales:{y:{beginAtZero:true,title:{display:true,text:"Generation (kWh)"}}}}});
    }

    updateCandyFeederChart();
    renderSolarSeparateReadingsTable();
    createSolarChart();
}

function renderSolarSeparateReadingsTable() {
    const body = document.getElementById("solarSeparateReadingsBody");
    if (!body) return;
    const year = Number(selectedSolarYear);
    const month = Number(selectedSolarMonth);
    const dayMap = new Map();

    // LRPC and Gyan Shankar: one daily generation value per date.
    getSolarGenerationRows().forEach(row => {
        const p = getSolarDateParts(row.reading_date);
        if (p.year !== year || p.month !== month || !p.dateKey) return;
        if (!dayMap.has(p.dateKey)) dayMap.set(p.dateKey, { lrpc: null, gyan: null, candy: [] });
        const day = dayMap.get(p.dateKey);
        if (row.solar_site === "LRPC") day.lrpc = Number(row.solar_reading || 0);
        if (row.solar_site === "Gyan Shankar") day.gyan = Number(row.solar_reading || 0);
    });

    // Candy: retain every timestamp as a separate meter-reading row.
    getCandyRowsForSelectedMonth().forEach(row => {
        const p = getSolarDateParts(row.reading_date);
        if (!p.dateKey) return;
        if (!dayMap.has(p.dateKey)) dayMap.set(p.dateKey, { lrpc: null, gyan: null, candy: [] });
        dayMap.get(p.dateKey).candy.push(row);
    });

    const dates = [...dayMap.keys()].sort();
    if (!dates.length) {
        body.innerHTML = '<tr><td colspan="13" style="padding:12px;text-align:center;">No readings found for the selected month.</td></tr>';
        return;
    }

    const fmt = value => value === null || value === undefined || value === "" ? "—" : Number(value || 0).toFixed(3);
    const cell = value => `<td style="padding:8px;border:1px solid #e2e8f0;text-align:right;">${value}</td>`;
    const rowsHtml = [];
    dates.forEach(date => {
        const day = dayMap.get(date);
        const candyRows = day.candy.length ? day.candy : [null];
        candyRows.forEach((row, index) => {
            const showDaily = index === 0;
            const values = row ? [
                escapeHtml(row.reading_time || "—"), fmt(row.feeder1_mwh), fmt(row.feeder1_actual_kwh),
                fmt(row.feeder2_mwh), fmt(row.feeder2_actual_kwh), fmt(row.feeder3_mwh),
                fmt(row.feeder3_actual_kwh), fmt(row.feeder4_mwh), fmt(row.feeder4_actual_kwh),
                fmt(row.total_kwh_consumption)
            ] : ["—", "—", "—", "—", "—", "—", "—", "—", "—", "—"];
            rowsHtml.push(`<tr>${cell(showDaily ? escapeHtml(date) : "")}${cell(showDaily ? fmt(day.lrpc) : "")}${cell(showDaily ? fmt(day.gyan) : "")}${values.map(cell).join("")}</tr>`);
        });
    });
    body.innerHTML = rowsHtml.join("");
}

function updateCandyFeederChart() {
    const canvas = document.getElementById("candyFeederChart");
    if (!canvas || typeof Chart === "undefined") return;
    const rows = getCandyRowsForSelectedMonth();
    const latest = rows.length ? rows[rows.length - 1] : null;
    const feederFields = ["feeder1_mwh","feeder2_mwh","feeder3_mwh","feeder4_mwh"];
    const values = latest ? feederFields.map(key => Number(latest[key] || 0)) : [0,0,0,0];
    candyFeederChart?.destroy();
    candyFeederChart = new Chart(canvas,{type:"bar",data:{labels:["Feeder 1","Feeder 2","Feeder 3","Feeder 4"],datasets:[{label:"Latest MWH meter reading",data:values,borderWidth:1}]},options:{responsive:true,maintainAspectRatio:false,scales:{y:{beginAtZero:true,title:{display:true,text:"Meter reading (MWH)"}}}}});
    const info = document.getElementById("candyLatestInfo");
    if (info) {
        if (!latest) info.textContent = "No Candy meter readings found for this month.";
        else {
            const date = getSolarDateParts(latest.reading_date).dateKey;
            info.textContent = `Latest reading: ${date} ${latest.reading_time || ""} | Total KWH field: ${Number(latest.total_kwh_consumption || 0).toFixed(2)} (shown as a meter field, not added to solar generation)`;
        }
    }
}

function createSolarChart() {
    const canvas = document.getElementById("solarMsebChart");
    if (!canvas || typeof Chart === "undefined") return;
    const mainConsumption = Number(dashboardData?.mainActualKwh || 0);
    const p = getSolarGenerationRows().filter(row => {
        const date = getSolarDateParts(row.reading_date);
        return date.year === Number(selectedSolarYear) && date.month === Number(selectedSolarMonth);
    });
    const generation = p.reduce((sum,row)=>sum + Number(row.solar_reading || 0),0);
    solarMsebChart?.destroy();
    solarMsebChart = new Chart(canvas,{type:"doughnut",data:{labels:["MSEB Main Meter Consumption","LRPC + Gyan Solar Generation"],datasets:[{data:[mainConsumption,generation],borderWidth:1}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom"}}}});
}

function renderSolarTables() {
    const sites = [
        {site:"LRPC", bodyId:"lrpcTable"},
        {site:"Gyan Shankar", bodyId:"gyanTable"},
        {site:"Candy", bodyId:"candyTable"}
    ];
    sites.forEach(({site,bodyId}) => {
        const body = document.getElementById(bodyId);
        if (!body) return;
        const rows = solarData.filter(row => row.solar_site === site).sort((a,b)=>{
            const da = `${getSolarDateParts(a.reading_date).dateKey} ${a.reading_time || ""}`;
            const db = `${getSolarDateParts(b.reading_date).dateKey} ${b.reading_time || ""}`;
            return db.localeCompare(da);
        });
        if (!rows.length) {
            body.innerHTML = `<tr><td colspan="8" style="text-align:center;">No ${escapeHtml(site)} data available.</td></tr>`;
            return;
        }
        if (site === "Candy") {
            body.innerHTML = rows.map(row=>`<tr>
                <td>${escapeHtml(getSolarDateParts(row.reading_date).dateKey)}</td><td>${escapeHtml(row.reading_time || "--")}</td>
                <td>${Number(row.feeder1_mwh || 0).toFixed(3)}</td><td>${Number(row.feeder1_actual_kwh || 0).toFixed(3)}</td>
                <td>${Number(row.feeder2_mwh || 0).toFixed(3)}</td><td>${Number(row.feeder2_actual_kwh || 0).toFixed(3)}</td>
                <td>${Number(row.feeder3_mwh || 0).toFixed(3)}</td><td>${Number(row.feeder3_actual_kwh || 0).toFixed(3)}</td>
                <td>${Number(row.feeder4_mwh || 0).toFixed(3)}</td><td>${Number(row.feeder4_actual_kwh || 0).toFixed(3)}</td>
                <td>${Number(row.total_kwh_consumption || 0).toFixed(3)}</td></tr>`).join("");
        } else {
            body.innerHTML = rows.map(row=>`<tr><td>${escapeHtml(getSolarDateParts(row.reading_date).dateKey)}</td><td>${Number(row.solar_reading || 0).toFixed(3)}</td></tr>`).join("");
        }
    });
}

// =====================================================
// SOLAR PAGE NAVIGATION + EXCEL UPLOAD
// =====================================================

function showSolarPage() {
    if (document.body?.dataset.page !== "solar") { window.location.href = "solar.html"; return; }
    const dashboard = document.getElementById("dashboardPage");
    const mainPage = document.getElementById("mainMeterPage");
    const solarPage = document.getElementById("solarPage");
    if (dashboard) dashboard.style.display = "none";
    if (mainPage) mainPage.style.display = "none";
    if (solarPage) solarPage.style.display = "block";
    closeMeterForm();
    showSolarSection("lrpc");
    loadSolarData();
}

function showSolarSection(section) {
    document.querySelectorAll(".solar-section").forEach(item => { item.style.display = "none"; });
    document.querySelectorAll(".solar-tab").forEach(item => { item.classList.remove("active"); });
    const selected = document.getElementById(section + "Section");
    if (selected) selected.style.display = "block";
    document.querySelectorAll(".solar-tab").forEach(button => {
        const onclick = button.getAttribute("onclick") || "";
        if (onclick.includes(`'${section}'`)) button.classList.add("active");
    });
}

async function uploadSolarExcel(site) {
    const fileInputIds = {lrpc:"lrpcExcel",gyan:"gyanExcel",candy:"candyExcel"};
    const fileInput = document.getElementById(fileInputIds[site]);
    if (!fileInput || !fileInput.files || !fileInput.files.length) {
        alert("Please select an Excel file first.");
        return;
    }
    const file = fileInput.files[0];
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (![".xlsx",".xls"].includes(extension)) {
        alert("Only .xlsx and .xls files are allowed.");
        return;
    }
    const formData = new FormData();
    formData.append("file",file);
    formData.append("site",site);
    const button = fileInput.closest(".solar-form")?.querySelector("button");
    const originalText = button?.textContent;
    try {
        if (button) { button.disabled = true; button.textContent = "Uploading..."; }
        const response = await fetch(SOLAR_UPLOAD_URL,{method:"POST",body:formData});
        const result = await response.json();
        if (!response.ok || result.success === false) throw new Error(result.error || "Solar Excel upload failed.");
        fileInput.value = "";
        await loadSolarData();
        alert(`Solar Excel upload completed!\n\nSite: ${normalizeSolarSite(site)}\nImported: ${result.imported ?? 0}\nUpdated: ${result.updated ?? 0}\nSkipped: ${result.skipped ?? 0}`);
        // Deliberately stay on Solar page after successful upload.
        const solarPage = document.getElementById("solarPage");
        if (solarPage) solarPage.style.display = "block";
    } catch (error) {
        console.error("Solar Excel upload failed:",error);
        alert(`Solar upload failed:\n\n${error.message}`);
    } finally {
        if (button) { button.disabled = false; button.textContent = originalText; }
    }
}

// Prevent Solar upload buttons from submitting a parent HTML form and navigating away.
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".solar-form button").forEach(button => {
        button.type = "button";
        button.addEventListener("click", event => event.preventDefault());
    });
});


// =====================================================
// FIVE-PAGE WEBSITE: NAVIGATION, DASHBOARD ANALYSIS, SETTINGS
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
    const page = document.body?.dataset.page || "dashboard";
    document.querySelectorAll("[data-nav]").forEach(link => {
        link.classList.toggle("active", link.dataset.nav === page);
    });

    // On the Main Meter page, open the form if linked with its hash.
    if (page === "main-meter" && location.hash === "#meterFormSection") {
        setTimeout(() => openMeterForm(), 0);
    }

    const yearSelect = document.getElementById("mainCheckYearSelect");
    if (yearSelect) yearSelect.addEventListener("change", updateDashboardComparisonCharts);

    // Settings category navigation.
    const settingTabs = document.querySelectorAll("[data-settings-tab]");
    const settingPanels = document.querySelectorAll("[data-settings-panel]");
    settingTabs.forEach(tab => tab.addEventListener("click", () => {
        settingTabs.forEach(x => x.classList.toggle("active", x === tab));
        settingPanels.forEach(panel => panel.classList.toggle("active", panel.dataset.settingsPanel === tab.dataset.settingsTab));
    }));
    loadLocalSettings();
    document.getElementById("saveSettings")?.addEventListener("click", saveLocalSettings);
    document.getElementById("resetSettings")?.addEventListener("click", resetLocalSettings);

    // Automatic duration calculation supports midnight crossover and manual correction.
    const dgStart = document.getElementById("dgStartTime");
    const dgEnd = document.getElementById("dgEndTime");
    const dgDuration = document.getElementById("dgDuration");
    const calculateDgDuration = () => {
        if (!dgStart?.value || !dgEnd?.value || !dgDuration) return;
        const [sh, sm] = dgStart.value.split(":").map(Number);
        const [eh, em] = dgEnd.value.split(":").map(Number);
        const startMinutes = sh * 60 + sm;
        let endMinutes = eh * 60 + em;
        if (endMinutes < startMinutes) endMinutes += 24 * 60;
        dgDuration.value = ((endMinutes - startMinutes) / 60).toFixed(2);
    };
    dgStart?.addEventListener("change", calculateDgDuration);
    dgEnd?.addEventListener("change", calculateDgDuration);
    const dgDate = document.getElementById("dgRecordDate");
    if (dgDate) dgDate.value = new Date().toISOString().slice(0,10);
    document.getElementById("dgRecordForm")?.addEventListener("submit", event => {
        event.preventDefault();
        const duration = Number(dgDuration?.value);
        if (!Number.isFinite(duration) || duration < 0) { alert("Enter a valid duration."); return; }
        alert(`Duration ${duration.toFixed(2)} hours is ready. Database save will be enabled when the DG & Power Failure backend route is added.`);
    });

    // DG & Power Failure page controls are presentational until its database routes are added.
    document.getElementById("validateDgFiles")?.addEventListener("click", () => {
        const report = document.getElementById("dgValidationReport");
        if (report) report.innerHTML = '<p class="small-note">Select a DG1, DG2, Power Failure or combined workbook. The seven agreed checks will be run by the import service before valid rows are saved.</p>';
        const status = document.getElementById("dgUploadStatus");
        if (status) status.textContent = "Validation preview is ready for backend integration; no records have been saved.";
    });
    document.querySelectorAll("[data-export]").forEach(btn => btn.addEventListener("click", () => alert(`${btn.dataset.export.toUpperCase()} export will be enabled when DG & Power Failure database endpoints are connected.`)));
    document.getElementById("importValidDgRows")?.addEventListener("click", () => alert("DG & Power Failure import API is not connected yet. No data has been saved."));
    document.getElementById("deleteDgPeriod")?.addEventListener("click", () => alert("DG & Power Failure delete API is not connected yet. No data has been deleted."));

    // Refresh the added Dashboard comparison charts after the existing GraphQL load completes.
    setTimeout(updateDashboardComparisonCharts, 0);
});

let mainCheckComparisonChart = null;
let monthlyConsumptionPieChart = null;
function getMonthlyCumulativeConsumption(meterKey, year) {
    const rows = (Array.isArray(meterData) ? meterData : []).map(r => ({
        date: String(r.date || "").slice(0,10),
        time: String(r.time || "00:00:00"),
        value: Number(r[meterKey]?.kwh ?? 0)
    })).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(r.value))
      .sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
    const values = Array(12).fill(0);
    for (let month = 0; month < 12; month++) {
        const prefix = `${year}-${String(month+1).padStart(2,"0")}`;
        const inMonth = rows.filter(r => r.date.startsWith(prefix));
        if (!inMonth.length) continue;
        const firstDate = `${prefix}-01`;
        const before = rows.filter(r => r.date < firstDate).at(-1);
        const start = before ? before.value : inMonth[0].value;
        const end = inMonth[inMonth.length-1].value;
        values[month] = Math.max(0, end - start);
    }
    return values;
}
function updateDashboardComparisonCharts() {
    if (document.body?.dataset.page !== "dashboard" || typeof Chart === "undefined") return;
    const year = Number(document.getElementById("mainCheckYearSelect")?.value || new Date().getFullYear());
    const main = getMonthlyCumulativeConsumption("main", year);
    const check = getMonthlyCumulativeConsumption("check", year);
    const labels = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    const barCanvas = document.getElementById("mainCheckComparisonChart");
    if (barCanvas) {
        mainCheckComparisonChart?.destroy();
        mainCheckComparisonChart = new Chart(barCanvas, {type:"bar",data:{labels,datasets:[{label:"Main Meter",data:main},{label:"Check Meter",data:check}]},options:{responsive:true,maintainAspectRatio:false,scales:{y:{beginAtZero:true}}}});
    }
    const pieCanvas = document.getElementById("monthlyConsumptionPie");
    if (pieCanvas) {
        monthlyConsumptionPieChart?.destroy();
        monthlyConsumptionPieChart = new Chart(pieCanvas, {type:"pie",data:{labels,datasets:[{label:`${year} Consumption`,data:main.map((v,i)=>v+check[i])}]},options:{responsive:true,maintainAspectRatio:false}});
    }
}
function loadLocalSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("misWebsiteSettings") || "{}"); } catch (_) {}
    document.querySelectorAll("[data-setting]").forEach(el => {
        const key = el.dataset.setting;
        if (!(key in saved)) return;
        if (el.type === "checkbox") el.checked = Boolean(saved[key]);
        else el.value = saved[key];
    });
}
function saveLocalSettings() {
    const saved = {};
    document.querySelectorAll("[data-setting]").forEach(el => saved[el.dataset.setting] = el.type === "checkbox" ? el.checked : el.value);
    localStorage.setItem("misWebsiteSettings", JSON.stringify(saved));
    const status = document.getElementById("settingsStatus");
    if (status) status.textContent = "Settings saved in this browser.";
}
function resetLocalSettings() {
    if (!confirm("Reset all website settings to their default values?")) return;
    localStorage.removeItem("misWebsiteSettings");
    location.reload();
}
