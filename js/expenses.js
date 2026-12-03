/* ==========================================================================
   SplitMate — expenses.js
   Owner: Member 2 (Add/Edit Expense Form, Equal/Custom Split & Validation)
   ========================================================================== */

(function () {
  'use strict';

  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  let splitMode = 'equal'; // 'equal' | 'custom'
  let editingId = null;

  function showError(msg) {
    const el = document.getElementById('expError');
    el.textContent = msg || '';
    el.classList.toggle('visible', Boolean(msg));
  }

  function populateDropdowns(selectedPayer, selectedCategory) {
    const group = SM.getActiveGroup();
    const payerSel = document.getElementById('expPayer');
    const catSel = document.getElementById('expCategory');

    payerSel.innerHTML = '<option value="">-- Select who paid --</option>' +
      group.members.map(function (m) {
        return '<option value="' + SM.escapeHTML(m) + '"' +
          (m === selectedPayer ? ' selected' : '') + '>' + SM.escapeHTML(m) + '</option>';
      }).join('');

    catSel.innerHTML = SM.CATEGORIES.map(function (c) {
      return '<option value="' + SM.escapeHTML(c) + '"' +
        (c === selectedCategory ? ' selected' : '') + '>' + SM.escapeHTML(c) + '</option>';
    }).join('');
  }

  function renderSplitInputs(existingShares) {
    const group = SM.getActiveGroup();
    const container = document.getElementById('splitContainer');

    if (splitMode === 'equal') {
      container.innerHTML =
        '<div class="split-members-grid">' +
        group.members.map(function (m) {
          const checked = existingShares ? Object.prototype.hasOwnProperty.call(existingShares, m) : true;
          return '<label class="member-check-card">' +
            '<span>' + SM.escapeHTML(m) + '</span>' +
            '<input type="checkbox" name="equalMember" value="' + SM.escapeHTML(m) + '"' + (checked ? ' checked' : '') + '>' +
            '</label>';
        }).join('') +
        '</div>';
    } else {
      container.innerHTML =
        '<div class="btn-row" style="margin-bottom:.6rem;justify-content:space-between">' +
        '<span class="muted" style="font-size:.85rem">Enter exact share (₹) per member. Sum must match total.</span>' +
        '<button type="button" class="btn btn-sm btn-secondary" id="autoFillEqualBtn">Auto-fill Equal</button>' +
        '</div>' +
        '<div class="split-members-grid">' +
        group.members.map(function (m) {
          const val = existingShares && existingShares[m] != null ? existingShares[m] : '';
          return '<div class="custom-share-row">' +
            '<label for="share_' + SM.escapeHTML(m) + '">' + SM.escapeHTML(m) + '</label>' +
            '<input type="number" step="0.01" min="0" inputmode="decimal" class="custom-share-input" data-member="' +
            SM.escapeHTML(m) + '" id="share_' + SM.escapeHTML(m) + '" value="' + val + '" placeholder="0.00">' +
            '</div>';
        }).join('') +
        '</div>';

      const autoBtn = document.getElementById('autoFillEqualBtn');
      if (autoBtn) {
        autoBtn.onclick = function () {
          const amt = parseFloat(document.getElementById('expAmount').value);
          if (!(amt > 0)) return UI.showToast('Enter a valid total amount first');
          const eq = SM.computeEqualShares(amt, group.members);
          document.querySelectorAll('.custom-share-input').forEach(function (inp) {
            inp.value = eq[inp.getAttribute('data-member')];
          });
          updateSplitSummary();
        };
      }
    }

    updateSplitSummary();
  }

  function updateSplitSummary() {
    const amount = parseFloat(document.getElementById('expAmount').value) || 0;
    const leftEl = document.getElementById('splitSummaryLeft');
    const rightEl = document.getElementById('splitSummaryRight');

    if (splitMode === 'equal') {
      const selected = Array.from(document.querySelectorAll('input[name="equalMember"]:checked')).map(function (c) {
        return c.value;
      });
      leftEl.textContent = selected.length + ' participant(s) selected';
      if (amount > 0 && selected.length > 0) {
        const shares = SM.computeEqualShares(amount, selected);
        const firstShare = shares[selected[0]];
        rightEl.textContent = '≈ ' + SM.formatMoney(firstShare) + ' / person';
        rightEl.className = 'pos';
      } else {
        rightEl.textContent = 'Enter amount to preview share';
        rightEl.className = 'muted';
      }
    } else {
      let sumPaise = 0;
      document.querySelectorAll('.custom-share-input').forEach(function (inp) {
        const val = parseFloat(inp.value);
        if (!isNaN(val) && val > 0) sumPaise += SM.toPaise(val);
      });
      const totalPaise = SM.toPaise(amount > 0 ? amount : 0);
      const diffPaise = totalPaise - sumPaise;

      leftEl.textContent = 'Allocated: ' + SM.formatMoney(SM.fromPaise(sumPaise)) + ' / ' + SM.formatMoney(SM.fromPaise(totalPaise));
      if (totalPaise === 0) {
        rightEl.textContent = 'Enter total amount above';
        rightEl.className = 'muted';
      } else if (diffPaise === 0) {
        rightEl.textContent = 'Balanced (₹0 remaining)';
        rightEl.className = 'pos';
      } else if (diffPaise > 0) {
        rightEl.textContent = SM.formatMoney(SM.fromPaise(diffPaise)) + ' remaining';
        rightEl.className = 'neg';
      } else {
        rightEl.textContent = 'Over by ' + SM.formatMoney(SM.fromPaise(-diffPaise));
        rightEl.className = 'neg';
      }
    }
  }

  function setMode(mode, existingShares) {
    splitMode = mode;
    document.getElementById('tabEqual').classList.toggle('active', mode === 'equal');
    document.getElementById('tabCustom').classList.toggle('active', mode === 'custom');
    renderSplitInputs(existingShares);
  }

  function initFormState() {
    const params = new URLSearchParams(window.location.search);
    const editParam = params.get('edit');
    const existing = editParam
      ? SM.db.expenses.find(function (e) { return e.id === editParam; })
      : null;

    if (existing) {
      editingId = existing.id;
      if (existing.groupId !== SM.getActiveGroup().id) {
        SM.setActiveGroup(existing.groupId);
        UI.populateHeaderSelects(initFormState);
      }
      document.getElementById('formHeading').textContent = 'Edit Expense';
      document.getElementById('submitBtn').textContent = 'Update Expense';
      document.getElementById('expTitle').value = existing.title;
      document.getElementById('expAmount').value = existing.amount;
      document.getElementById('expDate').value = existing.date;
      populateDropdowns(existing.payer, existing.category);
      setMode(existing.splitType === 'custom' ? 'custom' : 'equal', existing.shares);
    } else {
      editingId = null;
      document.getElementById('formHeading').textContent = 'Add Expense · ' + SM.getActiveGroup().name;
      document.getElementById('submitBtn').textContent = 'Save Expense';
      document.getElementById('expDate').value = SM.toISODate(new Date());
      populateDropdowns(SM.getActiveUser(), 'Food');
      setMode('equal', null);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    UI.initLayout('add', function () {
      editingId = null;
      initFormState();
    });

    document.getElementById('tabEqual').onclick = function () { setMode('equal', null); };
    document.getElementById('tabCustom').onclick = function () { setMode('custom', null); };

    const form = document.getElementById('expenseForm');
    form.addEventListener('input', updateSplitSummary);
    form.addEventListener('change', updateSplitSummary);

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const title = document.getElementById('expTitle').value.trim();
      const amount = parseFloat(document.getElementById('expAmount').value);
      const payer = document.getElementById('expPayer').value;
      const category = document.getElementById('expCategory').value;
      const date = document.getElementById('expDate').value;

      // Core Input Validation
      if (!title) {
        return showError('Please enter a short description (e.g., "Cab to Pari Chowk").');
      }
      if (isNaN(amount) || amount <= 0) {
        return showError('Amount must be a positive number greater than ₹0.');
      }
      if (!payer) {
        return showError('Please select who paid for this expense.');
      }
      if (!date) {
        return showError('Please choose a valid expense date.');
      }

      let shares = {};
      if (splitMode === 'equal') {
        const selected = Array.from(document.querySelectorAll('input[name="equalMember"]:checked')).map(function (c) {
          return c.value;
        });
        if (selected.length === 0) {
          return showError('Select at least one group member to split the expense with.');
        }
        shares = SM.computeEqualShares(amount, selected);
      } else {
        let sumPaise = 0;
        let hasNegative = false;
        let activeCount = 0;

        document.querySelectorAll('.custom-share-input').forEach(function (inp) {
          const member = inp.getAttribute('data-member');
          const raw = inp.value.trim();
          const val = raw === '' ? 0 : parseFloat(raw);
          if (isNaN(val) || val < 0) {
            hasNegative = true;
          } else if (val > 0) {
            shares[member] = SM.round2(val);
            sumPaise += SM.toPaise(val);
            activeCount += 1;
          }
        });

        if (hasNegative) {
          return showError('Custom share amounts cannot be negative.');
        }
        if (activeCount === 0) {
          return showError('Assign a positive share to at least one member.');
        }
        const totalPaise = SM.toPaise(amount);
        if (sumPaise !== totalPaise) {
          const diff = SM.fromPaise(Math.abs(totalPaise - sumPaise));
          return showError(
            'Custom split total (' + SM.formatMoney(SM.fromPaise(sumPaise)) +
            ') must equal the expense total (' + SM.formatMoney(amount) +
            '). Difference: ' + SM.formatMoney(diff) + '.'
          );
        }
      }

      showError('');

      const payload = {
        id: editingId || SM.uid('exp'),
        groupId: SM.getActiveGroup().id,
        title: title,
        amount: SM.round2(amount),
        payer: payer,
        category: category,
        splitType: splitMode,
        shares: shares,
        date: date
      };

      if (editingId) {
        const idx = SM.db.expenses.findIndex(function (e) { return e.id === editingId; });
        if (idx !== -1) SM.db.expenses[idx] = payload;
        SM.saveDB();
        UI.showToast('Expense updated');
        setTimeout(function () { window.location.href = 'history.html'; }, 450);
      } else {
        SM.db.expenses.push(payload);
        SM.saveDB();
        UI.showToast('Expense saved');
        setTimeout(function () { window.location.href = 'balances.html'; }, 450);
      }
    });

    initFormState();
  });
})();
