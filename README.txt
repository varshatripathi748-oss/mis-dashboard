# Electrical & Power MIS — Five HTML Pages

Files in this package:
- `index.html` — Dashboard
- `main-meter.html` — Main Meter & Check Meter
- `solar.html` — LRPC, Gyan Shankar and Candy Solar page
- `dg-power-failure.html` — DG & Power Failure interface
- `settings.html` — Centralized settings
- `style.css` and `script.js` — shared frontend assets

## Run
Keep these files in the same frontend folder as your existing project. Start VS Code Live Server on `index.html`. The website has no login/authentication and opens directly on Dashboard.

The existing Main Meter GraphQL connection and Solar API URLs are preserved (`http://localhost:4000`). Backend files were not modified. The DG & Power Failure page includes the finalized UI, filters, charts, upload validation preview, record table and export controls; its database import/export/delete actions still need matching backend endpoints before they can save or retrieve DG data. Settings are currently saved in the browser using localStorage.
