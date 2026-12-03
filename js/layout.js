/* ==========================================================================
   SplitMate — layout.js
   Owner: Member 1 (Lead: Shared Header, Mobile Nav, Dark Mode, Context Switchers)
   ========================================================================== */

(function (global) {
  'use strict';

  let toastTimer = null;

  function showToast(message) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2400);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('themeToggle');
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }

  function populateHeaderSelects(onContextChange) {
    const SM = global.SplitMate;
    const groupSel = document.getElementById('headerGroupSelect');
    const userSel = document.getElementById('activeUserSelect');
    const activeGroup = SM.getActiveGroup();
    const activeUser = SM.getActiveUser();

    if (groupSel) {
      groupSel.innerHTML = SM.db.groups.map(function (g) {
        return '<option value="' + SM.escapeHTML(g.id) + '"' +
          (g.id === activeGroup.id ? ' selected' : '') + '>' +
          SM.escapeHTML(g.name) + '</option>';
      }).join('');

      groupSel.onchange = function () {
        SM.setActiveGroup(groupSel.value);
        populateHeaderSelects(onContextChange);
        showToast('Switched to ' + SM.getActiveGroup().name);
        if (typeof onContextChange === 'function') onContextChange();
      };
    }

    if (userSel) {
      userSel.innerHTML = activeGroup.members.map(function (m) {
        return '<option value="' + SM.escapeHTML(m) + '"' +
          (m === activeUser ? ' selected' : '') + '>' +
          SM.escapeHTML(m) + '</option>';
      }).join('');

      userSel.onchange = function () {
        SM.setActiveUser(userSel.value);
        showToast('Viewing balances as ' + userSel.value);
        if (typeof onContextChange === 'function') onContextChange();
      };
    }
  }

  function initLayout(activePage, onContextChange) {
    const SM = global.SplitMate;
    applyTheme(SM.db.theme);

    // Highlight active nav link
    document.querySelectorAll('.main-nav a').forEach(function (link) {
      const pageKey = link.getAttribute('data-page');
      link.classList.toggle('active', pageKey === activePage);
      if (pageKey === activePage) {
        link.setAttribute('aria-current', 'page');
      }
    });

    // Dark mode toggle
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) {
      themeBtn.onclick = function () {
        SM.db.theme = SM.db.theme === 'dark' ? 'light' : 'dark';
        SM.saveDB();
        applyTheme(SM.db.theme);
        if (typeof onContextChange === 'function') onContextChange();
      };
    }

    // Mobile hamburger drawer
    const menuBtn = document.getElementById('menuToggle');
    const nav = document.getElementById('mainNav');
    if (menuBtn && nav) {
      menuBtn.onclick = function () {
        const isOpen = nav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
        menuBtn.textContent = isOpen ? '✕' : '☰';
      };
    }

    populateHeaderSelects(onContextChange);
  }

  global.SplitMateUI = {
    initLayout: initLayout,
    populateHeaderSelects: populateHeaderSelects,
    showToast: showToast
  };
})(window);
