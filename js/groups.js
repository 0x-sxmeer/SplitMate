/* ==========================================================================
   SplitMate — groups.js
   Owner: Member 2 (Groups Creation, Member Management & Switching)
   ========================================================================== */

(function () {
  'use strict';

  const SM = window.SplitMate;
  const UI = window.SplitMateUI;

  function showError(msg) {
    const el = document.getElementById('groupFormError');
    el.textContent = msg || '';
    el.classList.toggle('visible', Boolean(msg));
  }

  function renderGroups() {
    const active = SM.getActiveGroup();
    const listEl = document.getElementById('groupsList');

    listEl.innerHTML = SM.db.groups.map(function (g) {
      const isCurrent = g.id === active.id;
      const expCount = SM.getGroupExpenses(g.id).length;
      const total = SM.getGroupExpenses(g.id).reduce(function (s, e) { return s + e.amount; }, 0);

      const chips = g.members.map(function (m) {
        return '<span class="chip">' + SM.escapeHTML(m) +
          (g.members.length > 2
            ? ' <button type="button" data-remove-member="' + SM.escapeHTML(m) + '" data-gid="' + SM.escapeHTML(g.id) + '" aria-label="Remove ' + SM.escapeHTML(m) + '">×</button>'
            : '') +
          '</span>';
      }).join('');

      return '<article class="card" style="' + (isCurrent ? 'border-color:var(--primary);' : '') + '">' +
        '<div class="item-row" style="border:0;padding:0;background:transparent">' +
        '<div class="item-main">' +
        '<div class="item-title">' + SM.escapeHTML(g.name) +
        (isCurrent ? ' <span class="badge badge-ok">Active Group</span>' : '') + '</div>' +
        '<div class="item-meta">' + g.members.length + ' members · ' + expCount + ' expense(s) · Total ' + SM.formatMoney(total) + '</div>' +
        '</div>' +
        '<div class="item-right">' +
        (!isCurrent ? '<button type="button" class="btn btn-sm" data-open-group="' + SM.escapeHTML(g.id) + '">Switch To</button>' : '') +
        '<button type="button" class="btn btn-sm btn-danger-ghost" data-delete-group="' + SM.escapeHTML(g.id) + '">Delete</button>' +
        '</div></div>' +
        '<div class="member-chips">' + chips + '</div>' +
        '<form class="add-member-inline" data-add-member-form="' + SM.escapeHTML(g.id) + '" style="display:flex;gap:.5rem;margin-top:.85rem">' +
        '<input type="text" name="newMember" maxlength="25" placeholder="Add member name..." aria-label="Add member to ' + SM.escapeHTML(g.name) + '" style="flex:1;padding:.45rem .65rem;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text)">' +
        '<button type="submit" class="btn btn-sm btn-secondary">+ Add Member</button>' +
        '</form></article>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    UI.initLayout('groups', renderGroups);

    const form = document.getElementById('createGroupForm');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const name = form.elements.groupName.value.trim();
      const rawMembers = form.elements.groupMembers.value;

      const seen = new Set();
      const members = [];
      rawMembers.split(',').forEach(function (part) {
        const clean = part.trim();
        if (clean && !seen.has(clean.toLowerCase())) {
          seen.add(clean.toLowerCase());
          members.push(clean);
        }
      });

      if (!name) {
        return showError('Please enter a group name (e.g., "Room 204" or "Goa Trip").');
      }
      if (members.length < 2) {
        return showError('Add at least 2 unique member names separated by commas.');
      }

      showError('');
      const newGroup = {
        id: SM.uid('grp'),
        name: name,
        members: members
      };
      SM.db.groups.push(newGroup);
      SM.setActiveGroup(newGroup.id);
      form.reset();
      UI.populateHeaderSelects(renderGroups);
      UI.showToast('Group "' + name + '" created');
      renderGroups();
    });

    document.getElementById('groupsList').addEventListener('click', function (ev) {
      const openBtn = ev.target.closest('[data-open-group]');
      if (openBtn) {
        SM.setActiveGroup(openBtn.getAttribute('data-open-group'));
        UI.populateHeaderSelects(renderGroups);
        UI.showToast('Switched to ' + SM.getActiveGroup().name);
        renderGroups();
        return;
      }

      const delBtn = ev.target.closest('[data-delete-group]');
      if (delBtn) {
        if (SM.db.groups.length <= 1) {
          return UI.showToast('At least one group must remain');
        }
        const gid = delBtn.getAttribute('data-delete-group');
        const target = SM.db.groups.find(function (g) { return g.id === gid; });
        if (confirm('Delete "' + target.name + '" and all its expenses?')) {
          SM.db.groups = SM.db.groups.filter(function (g) { return g.id !== gid; });
          SM.db.expenses = SM.db.expenses.filter(function (e) { return e.groupId !== gid; });
          SM.db.settlements = SM.db.settlements.filter(function (s) { return s.groupId !== gid; });
          if (SM.db.activeGroupId === gid) {
            SM.setActiveGroup(SM.db.groups[0].id);
          } else {
            SM.saveDB();
          }
          UI.populateHeaderSelects(renderGroups);
          UI.showToast('Group deleted');
          renderGroups();
        }
        return;
      }

      const rmBtn = ev.target.closest('[data-remove-member]');
      if (rmBtn) {
        const gid = rmBtn.getAttribute('data-gid');
        const memberName = rmBtn.getAttribute('data-remove-member');
        const g = SM.db.groups.find(function (item) { return item.id === gid; });
        if (!g || g.members.length <= 2) {
          return UI.showToast('A group needs at least 2 members');
        }
        const hasHistory = SM.getGroupExpenses(gid).some(function (e) {
          return e.payer === memberName || (e.shares && e.shares[memberName] > 0);
        });
        if (hasHistory) {
          return UI.showToast('Cannot remove ' + memberName + ': linked to existing expenses');
        }
        g.members = g.members.filter(function (m) { return m !== memberName; });
        SM.saveDB();
        UI.populateHeaderSelects(renderGroups);
        UI.showToast(memberName + ' removed');
        renderGroups();
      }
    });

    document.getElementById('groupsList').addEventListener('submit', function (ev) {
      const inlineForm = ev.target.closest('[data-add-member-form]');
      if (!inlineForm) return;
      ev.preventDefault();
      const gid = inlineForm.getAttribute('data-add-member-form');
      const g = SM.db.groups.find(function (item) { return item.id === gid; });
      const val = inlineForm.elements.newMember.value.trim();
      if (!val) return UI.showToast('Enter a member name first');
      const exists = g.members.some(function (m) { return m.toLowerCase() === val.toLowerCase(); });
      if (exists) return UI.showToast(val + ' is already in this group');
      g.members.push(val);
      SM.saveDB();
      UI.populateHeaderSelects(renderGroups);
      UI.showToast(val + ' added to ' + g.name);
      renderGroups();
    });

    renderGroups();
  });
})();
