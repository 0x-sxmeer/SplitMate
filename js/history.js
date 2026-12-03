/* ==========================================================================
   SplitMate — history.js
   Owner: Member 4 (Expense History Search, Filter, Sort, Edit/Delete & Export)
   ========================================================================== */

(function () {
  'use strict';

  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  let currentFiltered = [];

  function populateFilterDropdowns() {
    const catSel = document.getElementById('filterCategory');
    const prevVal = catSel.value;
    catSel.innerHTML = '<option value="">All Categories</option>' +
      SM.CATEGORIES.map(function (c) {
        return '<option value="' + SM.escapeHTML(c) + '">' + SM.escapeHTML(c) + '</option>';
      }).join('');
    catSel.value = prevVal;
  }

  function renderHistory() {
    const group = SM.getActiveGroup();
    const query = document.getElementById('searchQuery').value.trim().toLowerCase();
    const category = document.getElementById('filterCategory').value;
    const fromDate = document.getElementById('filterFromDate').value;
    const sortBy = document.getElementById('sortOrder').value;

    let list = SM.getGroupExpenses(group.id).filter(function (exp) {
      const matchesQuery = !query ||
        exp.title.toLowerCase().includes(query) ||
        exp.payer.toLowerCase().includes(query) ||
        exp.category.toLowerCase().includes(query);
      const matchesCat = !category || exp.category === category;
      const matchesDate = !fromDate || exp.date >= fromDate;
      return matchesQuery && matchesCat && matchesDate;
    });

    list.sort(function (a, b) {
      if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amt_desc') return b.amount - a.amount;
      if (sortBy === 'amt_asc') return a.amount - b.amount;
      return b.date.localeCompare(a.date); // default newest first
    });

    currentFiltered = list;

    const total = list.reduce(function (s, e) { return s + e.amount; }, 0);
    document.getElementById('historyStats').textContent =
      'Showing ' + list.length + ' expense(s) totaling ' + SM.formatMoney(total) + ' in ' + group.name;

    const container = document.getElementById('historyList');
    if (list.length === 0) {
      container.innerHTML = '<div class="empty-state"><strong>No matching expenses found</strong>' +
        '<p>Try clearing filters or add a new expense.</p></div>';
      return;
    }

    container.innerHTML = '<ul class="item-list">' + list.map(function (exp) {
      const splitDetails = Object.entries(exp.shares || {})
        .map(function (kv) { return SM.escapeHTML(kv[0]) + ': ' + SM.formatMoney(kv[1]); })
        .join(' · ');

      return '<li class="item-row">' +
        '<div class="item-main">' +
        '<div class="item-title">' + SM.escapeHTML(exp.title) +
        ' <span class="badge">' + SM.escapeHTML(exp.category) + '</span>' +
        (exp.splitType === 'custom' ? ' <span class="badge badge-warn">Custom</span>' : '') + '</div>' +
        '<div class="item-meta">' + SM.escapeHTML(exp.date) + ' · Paid by <strong>' + SM.escapeHTML(exp.payer) + '</strong></div>' +
        '<div class="item-meta">' + splitDetails + '</div>' +
        '</div>' +
        '<div class="item-right">' +
        '<span class="amount-pill">' + SM.formatMoney(exp.amount) + '</span>' +
        '<a class="btn btn-sm btn-secondary" href="add-expense.html?edit=' + encodeURIComponent(exp.id) + '">Edit</a>' +
        '<button type="button" class="btn btn-sm btn-danger-ghost" data-del-exp="' + SM.escapeHTML(exp.id) + '">Delete</button>' +
        '</div></li>';
    }).join('') + '</ul>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    populateFilterDropdowns();
    UI.initLayout('history', renderHistory);

    ['searchQuery', 'filterCategory', 'filterFromDate', 'sortOrder'].forEach(function (id) {
      const el = document.getElementById(id);
      el.addEventListener('input', renderHistory);
      el.addEventListener('change', renderHistory);
    });

    document.getElementById('clearFiltersBtn').onclick = function () {
      document.getElementById('searchQuery').value = '';
      document.getElementById('filterCategory').value = '';
      document.getElementById('filterFromDate').value = '';
      document.getElementById('sortOrder').value = 'date_desc';
      renderHistory();
    };

    document.getElementById('exportCsvBtn').onclick = function () {
      if (currentFiltered.length === 0) {
        return UI.showToast('No expenses to export');
      }
      const csv = SM.exportExpensesToCSV(currentFiltered);
      const fname = 'SplitMate_' + SM.getActiveGroup().name.replace(/[^a-z0-9]+/gi, '_') + '_' + SM.toISODate(new Date()) + '.csv';
      SM.downloadFile(fname, csv, 'text/csv;charset=utf-8');
      UI.showToast('Exported ' + currentFiltered.length + ' rows to CSV');
    };

    document.getElementById('exportTxtBtn').onclick = function () {
      const txt = SM.exportSummaryText();
      const fname = 'SplitMate_Summary_' + SM.toISODate(new Date()) + '.txt';
      SM.downloadFile(fname, txt, 'text/plain;charset=utf-8');
      UI.showToast('Downloaded text summary');
    };

    document.getElementById('historyList').addEventListener('click', function (ev) {
      const delBtn = ev.target.closest('[data-del-exp]');
      if (!delBtn) return;
      const eid = delBtn.getAttribute('data-del-exp');
      if (confirm('Delete this expense permanently?')) {
        SM.db.expenses = SM.db.expenses.filter(function (e) { return e.id !== eid; });
        SM.saveDB();
        UI.showToast('Expense deleted');
        renderHistory();
      }
    });

    renderHistory();
  });
})();
