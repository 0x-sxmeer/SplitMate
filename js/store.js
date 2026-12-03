/* ==========================================================================
   SplitMate — store.js
   Shared Client-Side Data Layer (localStorage, Paise-Safe Math, Greedy Settle-Up)
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'splitmate_v2';
  const CATEGORIES = ['Food', 'Travel', 'Hostel', 'Laundry', 'Stationery', 'Fun', 'Other'];
  const CATEGORY_COLORS = {
    Food: '#4f46e5',
    Travel: '#0891b2',
    Hostel: '#059669',
    Laundry: '#d97706',
    Stationery: '#7c3aed',
    Fun: '#db2777',
    Other: '#64748b'
  };

  function toISODate(dateObj) {
    const d = dateObj || new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function toPaise(n) {
    return Math.round(Number(n) * 100);
  }

  function fromPaise(p) {
    return Math.round(p) / 100;
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function formatMoney(amount) {
    const val = round2(amount);
    const sign = val < 0 ? '-' : '';
    return sign + '₹' + Math.abs(val).toLocaleString('en-IN', {
      minimumFractionDigits: Math.abs(val) % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    });
  }

  function defaultState() {
    return {
      schemaVersion: 2,
      theme: 'light',
      activeGroupId: 'grp_room204',
      activeUser: 'Aman',
      groups: [
        {
          id: 'grp_room204',
          name: 'Room 204',
          members: ['Aman', 'Mouli', 'Kabir', 'Rohan']
        }
      ],
      expenses: [],
      settlements: [],
      budgets: {
        Food: 3500,
        Travel: 1500,
        Hostel: 2000,
        Laundry: 700,
        Stationery: 800,
        Fun: 1200,
        Other: 500
      }
    };
  }

  function migrateMemberNames(state) {
    if ((state.schemaVersion || 1) >= 2) return false;
    const renameMap = { Riya: 'Mouli', Neha: 'Rohan' };
    const mapName = function (name) { return renameMap[name] || name; };

    state.activeUser = mapName(state.activeUser);
    state.groups.forEach(function (g) {
      if (!Array.isArray(g.members)) return;
      const seen = new Set();
      const updated = [];
      g.members.forEach(function (m) {
        const next = mapName(m);
        if (!seen.has(next)) {
          seen.add(next);
          updated.push(next);
        }
      });
      g.members = updated;
    });
    state.expenses.forEach(function (exp) {
      exp.payer = mapName(exp.payer);
      if (Array.isArray(exp.splitBetween)) {
        exp.splitBetween = exp.splitBetween.map(mapName);
      }
      if (exp.shares && typeof exp.shares === 'object') {
        const nextShares = {};
        Object.keys(exp.shares).forEach(function (member) {
          const next = mapName(member);
          nextShares[next] = fromPaise(toPaise((nextShares[next] || 0) + Number(exp.shares[member] || 0)));
        });
        exp.shares = nextShares;
      }
    });
    state.settlements.forEach(function (stl) {
      stl.from = mapName(stl.from);
      stl.to = mapName(stl.to);
    });
    state.schemaVersion = 2;
    return true;
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.groups) && parsed.groups.length > 0) {
          parsed.expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];
          parsed.settlements = Array.isArray(parsed.settlements) ? parsed.settlements : [];
          parsed.budgets = parsed.budgets || defaultState().budgets;
          parsed.theme = parsed.theme === 'dark' ? 'dark' : 'light';
          if (migrateMemberNames(parsed)) {
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            } catch (saveErr) {
              console.warn('SplitMate: unable to persist migrated state', saveErr);
            }
          }
          return parsed;
        }
      }
    } catch (err) {
      console.warn('SplitMate: falling back to default state', err);
    }
    return defaultState();
  }

  let db = loadDB();

  function saveDB() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.warn('SplitMate: unable to persist to localStorage', err);
    }
  }

  function getActiveGroup() {
    let g = db.groups.find(function (item) { return item.id === db.activeGroupId; });
    if (!g) {
      g = db.groups[0];
      db.activeGroupId = g.id;
    }
    return g;
  }

  function getActiveUser() {
    const g = getActiveGroup();
    if (!g.members.includes(db.activeUser)) {
      db.activeUser = g.members[0];
      saveDB();
    }
    return db.activeUser;
  }

  function setActiveGroup(groupId) {
    const exists = db.groups.some(function (g) { return g.id === groupId; });
    if (!exists) return;
    db.activeGroupId = groupId;
    const g = getActiveGroup();
    if (!g.members.includes(db.activeUser)) {
      db.activeUser = g.members[0];
    }
    saveDB();
  }

  function setActiveUser(memberName) {
    const g = getActiveGroup();
    if (g.members.includes(memberName)) {
      db.activeUser = memberName;
      saveDB();
    }
  }

  function getGroupExpenses(groupId) {
    const gid = groupId || getActiveGroup().id;
    return db.expenses.filter(function (e) { return e.groupId === gid; });
  }

  function getGroupSettlements(groupId) {
    const gid = groupId || getActiveGroup().id;
    return db.settlements.filter(function (s) { return s.groupId === gid; });
  }

  /**
   * Computes paise-exact equal shares so the sum ALWAYS equals totalAmount.
   * Example: ₹100 / 3 -> { A: 33.34, B: 33.33, C: 33.33 }
   */
  function computeEqualShares(totalAmount, participants) {
    const totalPaise = toPaise(totalAmount);
    const count = participants.length;
    const base = Math.floor(totalPaise / count);
    let remainder = totalPaise - base * count;
    const shares = {};
    participants.forEach(function (member) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      shares[member] = fromPaise(base + extra);
    });
    return shares;
  }

  /**
   * Computes net balance per member in paise for accuracy:
   *   Net(m) = Total Paid(m) - Total Share(m) + Settlements Paid(m) - Settlements Received(m)
   * Positive = gets money back (creditor); Negative = owes money (debtor).
   */
  function computeNetBalances(groupId) {
    const g = groupId
      ? db.groups.find(function (x) { return x.id === groupId; }) || getActiveGroup()
      : getActiveGroup();

    const paiseMap = {};
    g.members.forEach(function (m) { paiseMap[m] = 0; });

    getGroupExpenses(g.id).forEach(function (exp) {
      const amtPaise = toPaise(exp.amount);
      paiseMap[exp.payer] = (paiseMap[exp.payer] || 0) + amtPaise;

      const sharesObj = exp.shares || computeEqualShares(exp.amount, exp.splitBetween || g.members);
      Object.keys(sharesObj).forEach(function (member) {
        paiseMap[member] = (paiseMap[member] || 0) - toPaise(sharesObj[member]);
      });
    });

    getGroupSettlements(g.id).forEach(function (stl) {
      const p = toPaise(stl.amount);
      paiseMap[stl.from] = (paiseMap[stl.from] || 0) + p;
      paiseMap[stl.to] = (paiseMap[stl.to] || 0) - p;
    });

    const balances = {};
    Object.keys(paiseMap).forEach(function (member) {
      balances[member] = fromPaise(paiseMap[member]);
    });
    return balances;
  }

  /**
   * Greedy Minimum-Cash-Flow Settle-Up Algorithm:
   * Repeatedly matches the largest debtor with the largest creditor until all debts clear.
   * Guarantees at most (N - 1) transactions for N members.
   */
  function computeGreedySettlements(balancesObj) {
    const creditors = [];
    const debtors = [];

    Object.entries(balancesObj).forEach(function (entry) {
      const name = entry[0];
      const paise = toPaise(entry[1]);
      if (paise > 0) creditors.push({ name: name, paise: paise });
      else if (paise < 0) debtors.push({ name: name, paise: -paise });
    });

    const transfers = [];
    while (creditors.length > 0 && debtors.length > 0) {
      creditors.sort(function (a, b) { return b.paise - a.paise; });
      debtors.sort(function (a, b) { return b.paise - a.paise; });

      const cred = creditors[0];
      const debt = debtors[0];
      const settledPaise = Math.min(cred.paise, debt.paise);

      transfers.push({
        from: debt.name,
        to: cred.name,
        amount: fromPaise(settledPaise)
      });

      cred.paise -= settledPaise;
      debt.paise -= settledPaise;

      if (cred.paise <= 0) creditors.shift();
      if (debt.paise <= 0) debtors.shift();
    }
    return transfers;
  }

  /**
   * Counts raw unsimplified debtor->payer edges across expenses for viva comparison.
   */
  function countRawDebtEdges(groupId) {
    const expenses = getGroupExpenses(groupId);
    const pairSet = new Set();
    expenses.forEach(function (exp) {
      const shares = exp.shares || {};
      Object.keys(shares).forEach(function (member) {
        if (member !== exp.payer && shares[member] > 0) {
          pairSet.add(member + '->' + exp.payer);
        }
      });
    });
    return pairSet.size;
  }

  /**
   * Seeds realistic Bennett University hostel expenses for instant live demos.
   */
  function loadHostelDemoData() {
    const g = getActiveGroup();
    const m = g.members;
    const daysAgo = function (n) {
      const d = new Date();
      d.setDate(d.getDate() - n);
      return toISODate(d);
    };

    const m0 = m[0];
    const m1 = m[1 % m.length];
    const m2 = m[2 % m.length];
    const m3 = m[3 % m.length];

    const samples = [
      {
        title: 'Late-Night Maggi & Cold Coffee',
        amount: 480,
        payer: m0,
        category: 'Food',
        splitType: 'equal',
        shares: computeEqualShares(480, m),
        date: daysAgo(1)
      },
      {
        title: 'Cab to Pari Chowk Metro',
        amount: 420,
        payer: m1,
        category: 'Travel',
        splitType: 'equal',
        shares: computeEqualShares(420, m),
        date: daysAgo(2)
      },
      {
        title: 'Hostel Water Can & Cleaning Kit',
        amount: 640,
        payer: m2,
        category: 'Hostel',
        splitType: 'equal',
        shares: computeEqualShares(640, m),
        date: daysAgo(4)
      },
      {
        title: 'Lab Record Printouts & Binding',
        amount: 320,
        payer: m3,
        category: 'Stationery',
        splitType: 'custom',
        shares: m.length >= 4
          ? (function () {
              const s = {};
              s[m0] = 100; s[m1] = 80; s[m2] = 60; s[m3] = 80;
              return s;
            })()
          : computeEqualShares(320, m),
        date: daysAgo(5)
      },
      {
        title: 'Group Pizza & Wings Order',
        amount: 1480,
        payer: m0,
        category: 'Food',
        splitType: 'equal',
        shares: computeEqualShares(1480, m),
        date: daysAgo(7)
      },
      {
        title: 'Monthly Hostel Laundry Pack',
        amount: 560,
        payer: m2,
        category: 'Laundry',
        splitType: 'equal',
        shares: computeEqualShares(560, m),
        date: daysAgo(9)
      },
      {
        title: 'Weekend Bowling at Grand Venice',
        amount: 1200,
        payer: m1,
        category: 'Fun',
        splitType: 'equal',
        shares: computeEqualShares(1200, m),
        date: daysAgo(11)
      },
      {
        title: 'Midterm Snack Box & Chai',
        amount: 1360,
        payer: m3,
        category: 'Food',
        splitType: 'equal',
        shares: computeEqualShares(1360, m),
        date: daysAgo(13)
      }
    ];

    samples.forEach(function (item) {
      db.expenses.push({
        id: uid('exp'),
        groupId: g.id,
        title: item.title,
        amount: item.amount,
        payer: item.payer,
        category: item.category,
        splitType: item.splitType,
        shares: item.shares,
        date: item.date
      });
    });

    saveDB();
  }

  function exportExpensesToCSV(expensesList) {
    const headers = ['Date', 'Description', 'Category', 'Paid By', 'Amount (INR)', 'Split Type', 'Shares'];
    const rows = expensesList.map(function (e) {
      const shareStr = Object.entries(e.shares || {})
        .map(function (kv) { return kv[0] + ':' + kv[1]; })
        .join(' | ');
      return [e.date, e.title, e.category, e.payer, e.amount, e.splitType || 'equal', shareStr]
        .map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; })
        .join(',');
    });
    return [headers.join(',')].concat(rows).join('\n');
  }

  function exportSummaryText() {
    const g = getActiveGroup();
    const exps = getGroupExpenses(g.id);
    const total = exps.reduce(function (s, e) { return s + e.amount; }, 0);
    const balances = computeNetBalances(g.id);
    const plan = computeGreedySettlements(balances);

    const lines = [
      'SplitMate Summary — ' + g.name,
      'Generated: ' + toISODate(new Date()),
      'Members: ' + g.members.join(', '),
      'Total Spent: ' + formatMoney(total) + ' across ' + exps.length + ' expense(s)',
      '',
      'Net Balances:'
    ];
    Object.entries(balances).forEach(function (kv) {
      const val = kv[1];
      const label = val > 0 ? 'gets back ' + formatMoney(val) : val < 0 ? 'owes ' + formatMoney(-val) : 'settled';
      lines.push('  - ' + kv[0] + ': ' + label);
    });
    lines.push('', 'Recommended Settle-Up Payments:');
    if (plan.length === 0) {
      lines.push('  Everyone is settled up!');
    } else {
      plan.forEach(function (t, i) {
        lines.push('  ' + (i + 1) + '. ' + t.from + ' pays ' + t.to + ' ' + formatMoney(t.amount));
      });
    }
    return lines.join('\n');
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function resetAllData() {
    db = defaultState();
    saveDB();
  }

  global.SplitMate = {
    STORAGE_KEY: STORAGE_KEY,
    CATEGORIES: CATEGORIES,
    CATEGORY_COLORS: CATEGORY_COLORS,
    get db() { return db; },
    saveDB: saveDB,
    resetAllData: resetAllData,
    toISODate: toISODate,
    round2: round2,
    toPaise: toPaise,
    fromPaise: fromPaise,
    uid: uid,
    escapeHTML: escapeHTML,
    formatMoney: formatMoney,
    getActiveGroup: getActiveGroup,
    getActiveUser: getActiveUser,
    setActiveGroup: setActiveGroup,
    setActiveUser: setActiveUser,
    getGroupExpenses: getGroupExpenses,
    getGroupSettlements: getGroupSettlements,
    computeEqualShares: computeEqualShares,
    computeNetBalances: computeNetBalances,
    computeGreedySettlements: computeGreedySettlements,
    countRawDebtEdges: countRawDebtEdges,
    loadHostelDemoData: loadHostelDemoData,
    exportExpensesToCSV: exportExpensesToCSV,
    exportSummaryText: exportSummaryText,
    downloadFile: downloadFile
  };
})(window);
