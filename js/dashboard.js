/* ==========================================================================
   SplitMate — dashboard.js
   Owner: Member 1 (Lead: Home Dashboard, KPIs, Quick-Add & Recent Activity)
   ========================================================================== */

(function () {
  'use strict';

  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  function renderDashboard() {
    const group = SM.getActiveGroup();
    const activeUser = SM.getActiveUser();
    const expenses = SM.getGroupExpenses(group.id);
    const balances = SM.computeNetBalances(group.id);
    const transfers = SM.computeGreedySettlements(balances);

    document.getElementById('dashGroupName').textContent = group.name;

    // 1. Totals & User Net Position
    const totalSpent = expenses.reduce(function (sum, e) { return sum + e.amount; }, 0);
    const myBalance = balances[activeUser] || 0;

    // Top category
    const byCat = {};
    expenses.forEach(function (e) {
      byCat[e.category] = (byCat[e.category] || 0) + e.amount;
    });
    const topEntry = Object.entries(byCat).sort(function (a, b) { return b[1] - a[1]; })[0];

    // Current month budget utilization
    const curMonth = SM.toISODate(new Date()).slice(0, 7);
    const monthSpend = expenses
      .filter(function (e) { return e.date.startsWith(curMonth); })
      .reduce(function (s, e) { return s + e.amount; }, 0);
    const totalBudget = Object.values(SM.db.budgets).reduce(function (s, v) { return s + (Number(v) || 0); }, 0);
    const budgetPct = totalBudget > 0 ? Math.round((monthSpend / totalBudget) * 100) : 0;

    // Update KPI cards
    document.getElementById('kpiTotalSpent').textContent = SM.formatMoney(totalSpent);
    document.getElementById('kpiExpenseCount').textContent = expenses.length + ' expense' + (expenses.length === 1 ? '' : 's') + ' · ' + group.members.length + ' members';

    const balEl = document.getElementById('kpiMyBalance');
    const balNote = document.getElementById('kpiMyBalanceNote');
    if (myBalance > 0.005) {
      balEl.textContent = '+' + SM.formatMoney(myBalance);
      balEl.className = 'kpi-value pos';
      balNote.textContent = activeUser + ' is owed money';
    } else if (myBalance < -0.005) {
      balEl.textContent = '-' + SM.formatMoney(Math.abs(myBalance));
      balEl.className = 'kpi-value neg';
      balNote.textContent = activeUser + ' owes the group';
    } else {
      balEl.textContent = '₹0';
      balEl.className = 'kpi-value';
      balNote.textContent = activeUser + ' is all settled up';
    }

    document.getElementById('kpiTopCat').textContent = topEntry ? topEntry[0] : '—';
    document.getElementById('kpiTopCatNote').textContent = topEntry
      ? SM.formatMoney(topEntry[1]) + ' spent so far'
      : 'No category spend yet';

    document.getElementById('kpiPendingTransfers').textContent = String(transfers.length);
    document.getElementById('kpiBudgetPct').textContent = totalBudget > 0
      ? budgetPct + '% of monthly budget used'
      : 'No monthly budget set';

    // 2. Recent Activity Feed
    const recentList = document.getElementById('recentActivityList');
    const recent = expenses.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date);
    }).slice(0, 6);

    if (recent.length === 0) {
      recentList.innerHTML =
        '<div class="empty-state">' +
        '<strong>No expenses in ' + SM.escapeHTML(group.name) + ' yet</strong>' +
        '<p>Add your first hostel bill or load realistic sample expenses for a quick walkthrough.</p>' +
        '<div class="btn-row" style="justify-content:center">' +
        '<a href="add-expense.html" class="btn">+ Add First Expense</a>' +
        '<button type="button" class="btn btn-secondary" id="inlineDemoBtn">Load Hostel Demo Data</button>' +
        '</div></div>';
      const inlineBtn = document.getElementById('inlineDemoBtn');
      if (inlineBtn) {
        inlineBtn.onclick = function () {
          SM.loadHostelDemoData();
          UI.showToast('Loaded 8 sample hostel expenses');
          renderDashboard();
        };
      }
    } else {
      recentList.innerHTML = '<ul class="item-list">' + recent.map(function (exp) {
        const splitCount = Object.keys(exp.shares || {}).length;
        return '<li class="item-row">' +
          '<div class="item-main">' +
          '<div class="item-title">' + SM.escapeHTML(exp.title) +
          ' <span class="badge">' + SM.escapeHTML(exp.category) + '</span></div>' +
          '<div class="item-meta">' + SM.escapeHTML(exp.date) + ' · Paid by <strong>' +
          SM.escapeHTML(exp.payer) + '</strong> · ' +
          (exp.splitType === 'custom' ? 'Custom split' : 'Equal split') + ' (' + splitCount + ')</div>' +
          '</div>' +
          '<div class="item-right">' +
          '<span class="amount-pill">' + SM.formatMoney(exp.amount) + '</span>' +
          '</div></li>';
      }).join('') + '</ul>';
    }

    // 3. Quick Settle-Up Preview
    const previewEl = document.getElementById('settlePreview');
    if (transfers.length === 0) {
      previewEl.innerHTML = '<div class="empty-state"><p style="margin:0">Everyone in <strong>' +
        SM.escapeHTML(group.name) + '</strong> is settled up.</p></div>';
    } else {
      previewEl.innerHTML = '<ul class="item-list">' + transfers.slice(0, 4).map(function (t) {
        return '<li class="item-row">' +
          '<div class="item-main"><strong>' + SM.escapeHTML(t.from) + '</strong> → <strong>' +
          SM.escapeHTML(t.to) + '</strong></div>' +
          '<span class="amount-pill neg">' + SM.formatMoney(t.amount) + '</span>' +
          '</li>';
      }).join('') + '</ul>';
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    UI.initLayout('dashboard', renderDashboard);

    const demoBtn = document.getElementById('loadDemoBtn');
    if (demoBtn) {
      demoBtn.onclick = function () {
        SM.loadHostelDemoData();
        UI.showToast('Sample hostel expenses added');
        renderDashboard();
      };
    }

    renderDashboard();
  });
})();
