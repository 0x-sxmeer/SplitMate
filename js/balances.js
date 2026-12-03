/* ==========================================================================
   SplitMate — balances.js
   Owner: Member 3 (Net Balances, Greedy Settle-Up Algorithm, WhatsApp Nudges)
   ========================================================================== */

(function () {
  'use strict';

  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        UI.showToast('WhatsApp reminder copied to clipboard');
      }, function () {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      UI.showToast('WhatsApp reminder copied');
    } catch (e) {
      UI.showToast('Copy failed — please copy manually');
    }
    document.body.removeChild(ta);
  }

  function renderBalances() {
    const group = SM.getActiveGroup();
    const balances = SM.computeNetBalances(group.id);
    const transfers = SM.computeGreedySettlements(balances);
    const rawEdges = SM.countRawDebtEdges(group.id);
    const settlements = SM.getGroupSettlements(group.id);

    document.getElementById('balGroupTitle').textContent = 'Balances & Settle Up · ' + group.name;

    // Algorithm efficiency callout (viva highlight)
    const traceEl = document.getElementById('algoSummary');
    if (transfers.length > 0) {
      const saved = Math.max(0, rawEdges - transfers.length);
      traceEl.innerHTML =
        '<strong>Greedy Cash-Flow Simplification:</strong> Collapsed <strong>' + rawEdges +
        '</strong> raw member-to-member debt pair(s) into just <strong>' + transfers.length +
        '</strong> payment(s)' + (saved > 0 ? ' (eliminating ' + saved + ' redundant transfer' + (saved === 1 ? '' : 's') + ')' : '') + '.';
      traceEl.style.display = 'block';
    } else {
      traceEl.style.display = 'none';
    }

    // 1. Member Net Balances
    const netList = document.getElementById('netBalancesList');
    netList.innerHTML = '<ul class="item-list">' + Object.entries(balances).map(function (kv) {
      const name = kv[0];
      const val = kv[1];
      let cls = 'muted';
      let label = 'All settled';
      if (val > 0.005) {
        cls = 'pos';
        label = 'Gets back ' + SM.formatMoney(val);
      } else if (val < -0.005) {
        cls = 'neg';
        label = 'Owes ' + SM.formatMoney(-val);
      }
      return '<li class="item-row">' +
        '<div class="item-main"><div class="item-title">' + SM.escapeHTML(name) + '</div></div>' +
        '<span class="amount-pill ' + cls + '">' + label + '</span>' +
        '</li>';
    }).join('') + '</ul>';

    // 2. Greedy Settle-Up Plan
    const planEl = document.getElementById('settlePlanList');
    if (transfers.length === 0) {
      planEl.innerHTML =
        '<div class="empty-state"><strong>Everyone is settled up!</strong>' +
        '<p>No pending transfers needed in ' + SM.escapeHTML(group.name) + '.</p></div>';
    } else {
      planEl.innerHTML = '<ul class="item-list">' + transfers.map(function (t, idx) {
        const nudge = 'Hey ' + t.from + ', quick SplitMate check-in for ' + group.name +
          ': you owe ' + t.to + ' ' + SM.formatMoney(t.amount) + ' 😄 UPI whenever free!';
        return '<li class="item-row">' +
          '<div class="item-main">' +
          '<div class="item-title">' + SM.escapeHTML(t.from) + ' <span class="muted">pays</span> ' + SM.escapeHTML(t.to) + '</div>' +
          '<div class="item-meta">Minimal transfer #' + (idx + 1) + '</div>' +
          '</div>' +
          '<div class="item-right">' +
          '<span class="amount-pill neg">' + SM.formatMoney(t.amount) + '</span>' +
          '<button type="button" class="btn btn-sm btn-secondary" data-copy-msg="' + SM.escapeHTML(nudge) + '">Copy Reminder</button>' +
          '<button type="button" class="btn btn-sm btn-success" data-settle-from="' + SM.escapeHTML(t.from) +
          '" data-settle-to="' + SM.escapeHTML(t.to) + '" data-settle-amt="' + t.amount + '">Mark Paid</button>' +
          '</div></li>';
      }).join('') + '</ul>';
    }

    // 3. Recorded Settlements Log
    const logEl = document.getElementById('settlementLog');
    if (settlements.length === 0) {
      logEl.innerHTML = '<p class="muted" style="margin:0;font-size:.9rem">No settlements recorded yet. Click "Mark Paid" on any transfer above once UPI/cash is received.</p>';
    } else {
      logEl.innerHTML = '<ul class="item-list">' + settlements.slice().reverse().map(function (s) {
        return '<li class="item-row">' +
          '<div class="item-main">' +
          '<div class="item-title">' + SM.escapeHTML(s.from) + ' paid ' + SM.escapeHTML(s.to) + ' <span class="badge badge-ok">Settled</span></div>' +
          '<div class="item-meta">' + SM.escapeHTML(s.date) + '</div>' +
          '</div>' +
          '<div class="item-right">' +
          '<span class="amount-pill pos">' + SM.formatMoney(s.amount) + '</span>' +
          '<button type="button" class="btn btn-sm btn-danger-ghost" data-undo-settlement="' + SM.escapeHTML(s.id) + '">Undo</button>' +
          '</div></li>';
      }).join('') + '</ul>';
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    UI.initLayout('balances', renderBalances);

    document.getElementById('settlePlanList').addEventListener('click', function (ev) {
      const copyBtn = ev.target.closest('[data-copy-msg]');
      if (copyBtn) {
        copyToClipboard(copyBtn.getAttribute('data-copy-msg'));
        return;
      }

      const settleBtn = ev.target.closest('[data-settle-from]');
      if (settleBtn) {
        const from = settleBtn.getAttribute('data-settle-from');
        const to = settleBtn.getAttribute('data-settle-to');
        const amount = parseFloat(settleBtn.getAttribute('data-settle-amt'));
        SM.db.settlements.push({
          id: SM.uid('stl'),
          groupId: SM.getActiveGroup().id,
          from: from,
          to: to,
          amount: amount,
          date: SM.toISODate(new Date())
        });
        SM.saveDB();
        UI.showToast('Recorded payment: ' + from + ' → ' + to);
        renderBalances();
      }
    });

    document.getElementById('settlementLog').addEventListener('click', function (ev) {
      const undoBtn = ev.target.closest('[data-undo-settlement]');
      if (!undoBtn) return;
      const sid = undoBtn.getAttribute('data-undo-settlement');
      SM.db.settlements = SM.db.settlements.filter(function (s) { return s.id !== sid; });
      SM.saveDB();
      UI.showToast('Settlement undone');
      renderBalances();
    });

    document.getElementById('copySummaryBtn').onclick = function () {
      copyToClipboard(SM.exportSummaryText());
    };

    renderBalances();
  });
})();
