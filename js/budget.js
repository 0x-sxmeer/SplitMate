/* ==========================================================================
   SplitMate — budget.js
   Owner: Member 4 (Monthly Category Budget Limits, Alerts & Canvas Chart)
   ========================================================================== */

(function () {
  'use strict';

  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  function drawDonutChart(spendMap, totalSpend) {
    const canvas = document.getElementById('spendChart');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');

    // Crisp HiDPI scaling
    const size = 210;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = 84;
    const innerRadius = 52;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    const entries = Object.entries(spendMap).filter(function (kv) { return kv[1] > 0; });

    if (entries.length === 0 || totalSpend <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
      ctx.fillStyle = isDark ? '#26334d' : '#e2e8f0';
      ctx.fill();

      ctx.fillStyle = isDark ? '#98a6c0' : '#64748b';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No spend', cx, cy);
      return;
    }

    let startAngle = -Math.PI / 2;
    entries.forEach(function (kv) {
      const cat = kv[0];
      const val = kv[1];
      const slice = (val / totalSpend) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, startAngle + slice);
      ctx.arc(cx, cy, innerRadius, startAngle + slice, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = SM.CATEGORY_COLORS[cat] || '#64748b';
      ctx.fill();
      startAngle += slice;
    });

    // Center label
    ctx.fillStyle = isDark ? '#edf2f7' : '#161e2e';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SM.formatMoney(totalSpend), cx, cy - 7);

    ctx.fillStyle = isDark ? '#98a6c0' : '#5b667a';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('Month Total', cx, cy + 12);
  }

  function renderBudget() {
    const group = SM.getActiveGroup();
    const monthInput = document.getElementById('budgetMonth');
    const selectedMonth = monthInput.value || SM.toISODate(new Date()).slice(0, 7);

    const monthExpenses = SM.getGroupExpenses(group.id).filter(function (e) {
      return e.date.startsWith(selectedMonth);
    });

    const spendByCat = {};
    SM.CATEGORIES.forEach(function (c) { spendByCat[c] = 0; });
    monthExpenses.forEach(function (e) {
      spendByCat[e.category] = (spendByCat[e.category] || 0) + e.amount;
    });

    const totalSpend = Object.values(spendByCat).reduce(function (s, v) { return s + v; }, 0);
    const totalLimit = SM.CATEGORIES.reduce(function (s, c) { return s + (Number(SM.db.budgets[c]) || 0); }, 0);
    const overallPct = totalLimit > 0 ? Math.round((totalSpend / totalLimit) * 100) : 0;

    document.getElementById('budgetSummaryText').innerHTML =
      '<strong>' + SM.escapeHTML(group.name) + '</strong> spent <strong>' + SM.formatMoney(totalSpend) +
      '</strong> out of <strong>' + (totalLimit > 0 ? SM.formatMoney(totalLimit) : 'no set limit') +
      '</strong> in ' + SM.escapeHTML(selectedMonth) +
      (totalLimit > 0 ? ' (' + overallPct + '% used).' : '.');

    // Draw Chart + Legend
    drawDonutChart(spendByCat, totalSpend);
    const legendEl = document.getElementById('chartLegend');
    const nonZero = Object.entries(spendByCat).filter(function (kv) { return kv[1] > 0; })
      .sort(function (a, b) { return b[1] - a[1]; });

    if (nonZero.length === 0) {
      legendEl.innerHTML = '<li class="muted">Add expenses in ' + SM.escapeHTML(selectedMonth) + ' to see the category breakdown.</li>';
    } else {
      legendEl.innerHTML = nonZero.map(function (kv) {
        const pct = Math.round((kv[1] / totalSpend) * 100);
        return '<li><span><i class="legend-dot" style="background:' + (SM.CATEGORY_COLORS[kv[0]] || '#64748b') + '"></i>' +
          SM.escapeHTML(kv[0]) + '</span><strong>' + SM.formatMoney(kv[1]) + ' (' + pct + '%)</strong></li>';
      }).join('');
    }

    // Category Cards with Dynamic Color Progress Bars
    const cardsEl = document.getElementById('budgetCards');
    cardsEl.innerHTML = SM.CATEGORIES.map(function (cat) {
      const spent = spendByCat[cat] || 0;
      const limit = Number(SM.db.budgets[cat]) || 0;
      const rawPct = limit > 0 ? (spent / limit) * 100 : 0;
      const barWidth = Math.min(100, rawPct);

      let fillClass = '';
      let badgeHtml = '<span class="badge">No Limit</span>';
      if (limit > 0) {
        if (rawPct >= 90) {
          fillClass = 'over';
          badgeHtml = rawPct > 100
            ? '<span class="badge badge-bad">Over by ' + SM.formatMoney(spent - limit) + '</span>'
            : '<span class="badge badge-bad">' + Math.round(rawPct) + '% · Critical</span>';
        } else if (rawPct >= 70) {
          fillClass = 'warn';
          badgeHtml = '<span class="badge badge-warn">' + Math.round(rawPct) + '% · Watch</span>';
        } else {
          badgeHtml = '<span class="badge badge-ok">' + Math.round(rawPct) + '% · On Track</span>';
        }
      }

      return '<div class="budget-card">' +
        '<div class="budget-head"><strong>' + SM.escapeHTML(cat) + '</strong>' + badgeHtml + '</div>' +
        '<div class="item-meta">' + SM.formatMoney(spent) + ' spent / ' + (limit > 0 ? SM.formatMoney(limit) : 'unlimited') + '</div>' +
        '<div class="progress-track"><div class="progress-fill ' + fillClass + '" style="width:' + barWidth.toFixed(1) + '%"></div></div>' +
        '<div class="field"><label for="lim_' + cat + '">Monthly Limit (₹)</label>' +
        '<input id="lim_' + cat + '" name="' + cat + '" type="number" min="0" step="50" value="' + (limit || '') + '" placeholder="Leave blank for no limit">' +
        '</div></div>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    const monthInput = document.getElementById('budgetMonth');
    monthInput.value = SM.toISODate(new Date()).slice(0, 7);

    UI.initLayout('budget', renderBudget);

    monthInput.addEventListener('change', renderBudget);

    document.getElementById('budgetForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      SM.CATEGORIES.forEach(function (cat) {
        const val = parseFloat(ev.target.elements[cat].value);
        SM.db.budgets[cat] = !isNaN(val) && val > 0 ? Math.round(val) : 0;
      });
      SM.saveDB();
      UI.showToast('Monthly budget limits saved');
      renderBudget();
    });

    renderBudget();
  });
})();
