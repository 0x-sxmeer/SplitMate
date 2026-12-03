/* ==========================================================================
   SplitMate — about.js
   Owner: Member 1 (About Page Data Backup, Demo Seeder & Reset Controls)
   ========================================================================== */
(function () {
  'use strict';
  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  document.addEventListener('DOMContentLoaded', function () {
    UI.initLayout('about');

    document.getElementById('aboutDemoBtn').onclick = function () {
      SM.loadHostelDemoData();
      UI.showToast('Sample hostel expenses loaded into ' + SM.getActiveGroup().name);
    };

    document.getElementById('aboutBackupBtn').onclick = function () {
      SM.downloadFile(
        'SplitMate_Backup_' + SM.toISODate(new Date()) + '.json',
        JSON.stringify(SM.db, null, 2),
        'application/json;charset=utf-8'
      );
      UI.showToast('JSON backup downloaded');
    };

    document.getElementById('aboutResetBtn').onclick = function () {
      if (confirm('Erase all groups, expenses, budgets, and settlements from this browser?')) {
        SM.resetAllData();
        UI.populateHeaderSelects();
        UI.showToast('All local data reset to defaults');
      }
    };
  });
})();
