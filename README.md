# SplitMate — Shared Expense & Budget Manager

A responsive, offline-first web application built with **HTML5, CSS3, and Vanilla JavaScript (ES6+)** for the Web Development Mini-Project (`2026FSWD100`), School of Computer Science Engineering and Technology, Bennett University.

## Quick Start
1. Unzip `SplitMate_Project.zip`.
2. Double-click `SplitMate/index.html` to open it in any modern browser (Chrome, Edge, Firefox, Safari). No backend server or build step is required.
3. Click **Load Demo Data** on the Dashboard to populate 8 realistic hostel expenses immediately.

## Key Features
- **Dashboard (`index.html`)**: Group total spent, "You Owe / You're Owed" net position for the selected active user, top spend category, minimal transfer count, recent activity, and settle-up preview.
- **Groups (`groups.html`)**: Create/delete groups (e.g., *Room 204*, *Goa Trip*), switch active group, and add/remove members safely.
- **Add / Edit Expense (`add-expense.html`)**: Supports **Equal Split** (with paise-exact integer rounding so ₹100 / 3 = ₹33.34 + ₹33.33 + ₹33.33) and **Custom Amounts** with real-time remaining balance validation and full error guards.
- **Balances & Settle Up (`balances.html`)**: Computes per-member net balances and runs a **Greedy Minimum-Cash-Flow Algorithm** to collapse overlapping debts into at most *N − 1* transfers, with 1-click **WhatsApp reminder copy** and **Mark Paid** settlement tracking.
- **Monthly Budget Tracker (`budget.html`)**: Per-category monthly spending limits with color-coded progress bars (green < 70%, amber 70–89%, red ≥ 90%) and a zero-library HiDPI HTML5 `<canvas>` donut chart.
- **History (`history.html`)**: Search by keyword, filter by category or date, sort by date/amount, edit or delete entries, and export filtered records to **CSV** or **Text Summary**.
- **Extras**: Persistent **Dark Mode** toggle (CSS custom properties), responsive mobile drawer tested down to **375 px**, and JSON backup/reset on `about.html`.

## Project Structure & 4-Member Ownership
```text
SplitMate/
├── index.html          # Member 1: Dashboard
├── groups.html         # Member 2: Groups & Members
├── add-expense.html    # Member 2: Add/Edit Expense + Validation
├── balances.html       # Member 3: Net Balances & Greedy Settle-Up
├── budget.html         # Member 4: Monthly Budget Tracker & Canvas Chart
├── history.html        # Member 4: Search, Filter, Sort & CSV/Text Export
├── about.html          # Member 1: Team, How-to-Use Guide & Data Backup
├── css/
│   ├── theme.css       # Member 1: CSS variables (Light/Dark), Layout, Nav
│   └── components.css  # Shared responsive grids, cards, forms, bars, 375px
└── js/
    ├── store.js        # Shared localStorage layer, paise math, greedy algorithm
    ├── layout.js       # Member 1: Shared nav, active user, theme toggle, toast
    ├── dashboard.js    # Member 1: Dashboard KPIs & activity feed
    ├── groups.js       # Member 2: Group & member CRUD
    ├── expenses.js     # Member 2: Equal/Custom split form & validation
    ├── balances.js     # Member 3: Settle-up UI, WhatsApp nudge, Mark Paid
    ├── budget.js       # Member 4: Budget progress bars & Canvas donut chart
    ├── history.js      # Member 4: Search, filters, sort, edit/delete, export
    └── about.js        # Member 1: Demo loader, JSON backup & reset
```
