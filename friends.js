'use strict';

const FRIEND_COLORS = [
  'var(--teal)',
  'var(--violet)',
  'var(--blue)',
  'var(--amber)',
  'var(--rose)',
  '#22c55e',
  '#38bdf8',
  '#f97316',
];

const state = {
  tab: 'friends',
  selectedFriendId: null,
  selectedGroupId: null,
  ledgerFilter: 'all',
  friendColor: FRIEND_COLORS[0],
  friendMoneyKind: 'give',
  groupMemberIds: [],
  groupEditId: null,
  expenseGroupId: null,
  expenseMode: 'equal',
  expenseParticipantFriendIds: [],
  expenseCustomSplits: {},
  settleDirection: 'self_paid_friend',
};

document.addEventListener('DOMContentLoaded', init);

function init() {
  bindTabs();
  bindModalControls();
  bindForms();
  bindActionButtons();
  renderColorPalette();
  renderGroupMemberPicker([]);
  renderSummary();
  renderFriends();
  renderGroups();
  renderLedger();
  syncLedgerFilters();
  syncMoneyKind();
  syncSettleDirection();
  setDateDefaults();
}

function bindTabs() {
  document.querySelectorAll('#tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });
}

function bindModalControls() {
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', event => {
      if (event.target === backdrop) closeModal(backdrop.id);
    });
  });

  document.querySelectorAll('#money-kind-picker .member-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.friendMoneyKind = btn.dataset.kind;
      syncMoneyKind();
    });
  });

  document.querySelectorAll('#split-mode-picker .member-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.expenseMode = btn.dataset.mode;
      syncSplitMode();
    });
  });

  document.querySelectorAll('#settle-direction-picker .member-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.settleDirection = btn.dataset.direction;
      syncSettleDirection();
    });
  });

  document.querySelectorAll('#ledger-filters .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.ledgerFilter = btn.dataset.filter;
      syncLedgerFilters();
      renderLedger();
    });
  });

  document.getElementById('expense-group').addEventListener('change', () => {
    state.expenseGroupId = document.getElementById('expense-group').value;
    const group = DB.getGroup(state.expenseGroupId);
    state.expenseParticipantFriendIds = group ? [...group.memberIds] : [];
    state.expenseCustomSplits = {};
    renderExpenseParticipantPicker();
    renderExpensePayerOptions();
    renderExpenseSplitList();
  });

  document.getElementById('expense-amount').addEventListener('input', () => {
    if (state.expenseMode === 'equal') renderExpenseSplitList();
  });

  document.getElementById('settle-group').addEventListener('change', () => {
    renderSettlementMemberOptions();
  });

  document.getElementById('btn-new-friend').addEventListener('click', () => openFriendModal());
  document.getElementById('btn-add-friend').addEventListener('click', () => openFriendModal());
  document.getElementById('btn-open-group').addEventListener('click', () => openGroupModal());
  document.getElementById('btn-add-expense').addEventListener('click', () => openExpenseModal());
  document.getElementById('btn-settle-up').addEventListener('click', () => openSettleModal());
}

function bindForms() {
  document.getElementById('friend-form').addEventListener('submit', saveFriend);
  document.getElementById('money-form').addEventListener('submit', saveMoneyEntry);
  document.getElementById('group-form').addEventListener('submit', saveGroup);
  document.getElementById('expense-form').addEventListener('submit', saveExpense);
  document.getElementById('settle-form').addEventListener('submit', saveSettlement);
}

function bindActionButtons() {
  document.getElementById('friend-colors').addEventListener('click', event => {
    const chip = event.target.closest('[data-color]');
    if (!chip) return;
    state.friendColor = chip.dataset.color;
    renderColorPalette();
  });

  document.getElementById('group-member-picker').addEventListener('click', event => {
    const chip = event.target.closest('[data-friend-id]');
    if (!chip) return;
    const id = chip.dataset.friendId;
    if (state.groupMemberIds.includes(id)) {
      state.groupMemberIds = state.groupMemberIds.filter(item => item !== id);
    } else {
      state.groupMemberIds = [...state.groupMemberIds, id];
    }
    renderGroupMemberPicker(state.groupMemberIds);
  });

  document.getElementById('expense-participant-picker').addEventListener('click', event => {
    const chip = event.target.closest('[data-friend-id]');
    if (!chip) return;
    const friendId = chip.dataset.friendId;
    if (state.expenseParticipantFriendIds.includes(friendId)) {
      if (state.expenseParticipantFriendIds.length === 1) {
        toast('Pick at least one friend for a group expense', 'warn');
        return;
      }
      state.expenseParticipantFriendIds = state.expenseParticipantFriendIds.filter(id => id !== friendId);
      delete state.expenseCustomSplits[friendId];
      const payer = document.getElementById('expense-payer').value;
      if (payer === friendId) {
        document.getElementById('expense-payer').value = DB.SELF_PARTICIPANT_ID;
      }
    } else {
      state.expenseParticipantFriendIds = [...state.expenseParticipantFriendIds, friendId];
    }
    renderExpenseParticipantPicker();
    renderExpensePayerOptions();
    renderExpenseSplitList();
  });

  document.getElementById('expense-split-list').addEventListener('input', event => {
    if (event.target.matches('[data-split-amount]')) {
      if (state.expenseMode !== 'custom') {
        state.expenseMode = 'custom';
        syncSplitMode();
      }
      state.expenseCustomSplits[event.target.dataset.memberId] = event.target.value;
    }
  });

  document.getElementById('friend-detail').addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'give') openMoneyModal(id, 'give');
    if (action === 'take') openMoneyModal(id, 'take');
    if (action === 'edit') openFriendModal(id);
    if (action === 'archive') archiveFriend(id);
  });

  document.getElementById('friends-list').addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    const row = event.target.closest('[data-friend-row]');
    if (row) {
      state.selectedFriendId = row.dataset.friendRow;
      renderFriends();
      renderFriendDetail();
    }
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'give') openMoneyModal(id, 'give');
    if (action === 'take') openMoneyModal(id, 'take');
    if (action === 'edit') openFriendModal(id);
    if (action === 'archive') archiveFriend(id);
  });

  document.getElementById('groups-list').addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    const row = event.target.closest('[data-group-row]');
    if (row) {
      state.selectedGroupId = row.dataset.groupRow;
      renderGroups();
      renderGroupDetail();
    }
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'expense') openExpenseModal(id);
    if (action === 'settle') openSettleModal(id);
    if (action === 'edit') openGroupModal(id);
    if (action === 'archive') archiveGroup(id);
  });

  document.getElementById('group-detail').addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'expense') openExpenseModal(id);
    if (action === 'settle') openSettleModal(id);
    if (action === 'edit') openGroupModal(id);
    if (action === 'archive') archiveGroup(id);
  });

  document.getElementById('ledger-list').addEventListener('click', event => {
    const button = event.target.closest('[data-delete-ledger]');
    if (!button) return;
    deleteLedgerItem(button.dataset.deleteLedger, button.dataset.scope);
  });
}

function setTab(tab) {
  state.tab = tab;
  document.querySelectorAll('#tabs .tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `panel-${tab}`);
  });
}

function renderSummary() {
  const summary = DB.getFriendsSummary();
  document.getElementById('summary-receivable').textContent = rupees(summary.receivable);
  document.getElementById('summary-owed').textContent = rupees(summary.owed);
  document.getElementById('summary-groups').textContent = summary.groups;
  document.getElementById('group-count').textContent = `${summary.groups} active`;
}

function renderFriends() {
  renderSummary();
  const list = DB.getFriends();
  const container = document.getElementById('friends-list');

  if (!list.length) {
    container.innerHTML = `
      <div class="detail-empty">
        <div style="font-size:42px;margin-bottom:10px">👤</div>
        <p class="empty-state-title">No friends yet</p>
        <p class="helper-text" style="margin:0">Add a friend first, then start recording gives and takes.</p>
      </div>`;
    state.selectedFriendId = null;
    renderFriendDetail();
    return;
  }

  if (state.selectedFriendId && !DB.getFriend(state.selectedFriendId)) {
    state.selectedFriendId = null;
  }

  container.innerHTML = list.map(friend => {
    const bal = DB.getFriendBalanceBreakdown(friend.id);
    const cls = bal.total > 0 ? 'balance-good' : bal.total < 0 ? 'balance-bad' : 'balance-neutral';
    const label = bal.total > 0
      ? `${formatSigned(bal.total)} receivable`
      : bal.total < 0
        ? `${formatSigned(bal.total)} owed`
        : 'Settled';
    return `
      <div class="row" data-friend-row="${friend.id}" style="cursor:pointer;${state.selectedFriendId === friend.id ? 'background:var(--bg-raised);border-radius:14px;padding-left:10px;padding-right:10px;' : ''}">
        <div class="avatar" style="background:${friend.color || 'var(--teal)'}">${friendInitials(friend.name)}</div>
        <div class="row-main">
          <p class="row-title">${escHtml(friend.name)}</p>
          <p class="row-sub">${friend.note ? escHtml(friend.note) : `${bal.direct >= 0 ? 'Direct credit' : 'Direct debit'} · ${bal.group >= 0 ? 'Group credit' : 'Group debit'}`}</p>
          <div class="row-actions">
            <button class="action-btn primary" data-action="give" data-id="${friend.id}" type="button">Give</button>
            <button class="action-btn" data-action="take" data-id="${friend.id}" type="button">Take</button>
            <button class="action-btn" data-action="edit" data-id="${friend.id}" type="button">Edit</button>
            <button class="action-btn rose" data-action="archive" data-id="${friend.id}" type="button">Archive</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <span class="balance-pill ${cls}">${label}</span>
          <span class="row-sub">${bal.direct >= 0 ? 'Direct +' : 'Direct −'}${rupees(Math.abs(bal.direct))}</span>
        </div>
      </div>`;
  }).join('');

  renderFriendDetail();
}

function renderFriendDetail() {
  const container = document.getElementById('friend-detail');
  const friend = state.selectedFriendId ? DB.getFriend(state.selectedFriendId) : null;
  if (!friend) {
    container.innerHTML = `
      <div class="detail-empty">
        <div style="font-size:42px;margin-bottom:8px">👥</div>
        <p class="empty-state-title">No friend selected</p>
        <p class="helper-text" style="margin:0">Pick a friend to view their balance, history, and quick actions.</p>
      </div>`;
    return;
  }

  const bal = DB.getFriendBalanceBreakdown(friend.id);
  const timeline = DB.getFriendTimeline(friend.id);
  const totalClass = bal.total > 0 ? 'balance-good' : bal.total < 0 ? 'balance-bad' : 'balance-neutral';
  container.innerHTML = `
    <div class="detail-box">
      <div class="row" style="padding:0;border-bottom:none;align-items:flex-start">
        <div class="avatar" style="background:${friend.color || 'var(--teal)'}">${friendInitials(friend.name)}</div>
        <div class="row-main">
          <p class="row-title" style="font-size:16px">${escHtml(friend.name)}</p>
          <p class="row-sub">${friend.note ? escHtml(friend.note) : 'No note added yet'}</p>
          <div class="row-actions">
            <button class="action-btn primary" data-action="give" data-id="${friend.id}" type="button">Give</button>
            <button class="action-btn" data-action="take" data-id="${friend.id}" type="button">Take</button>
            <button class="action-btn" data-action="edit" data-id="${friend.id}" type="button">Edit</button>
            <button class="action-btn rose" data-action="archive" data-id="${friend.id}" type="button">Archive</button>
          </div>
        </div>
        <span class="balance-pill ${totalClass}">${bal.total >= 0 ? '+' : '−'}${rupees(Math.abs(bal.total))}</span>
      </div>
      <div class="detail-stats">
        <div class="detail-stat">
          <label>Direct</label>
          <span style="color:${bal.direct >= 0 ? 'var(--green)' : 'var(--rose)'}">${bal.direct >= 0 ? '+' : '−'}${rupees(Math.abs(bal.direct))}</span>
        </div>
        <div class="detail-stat">
          <label>Group</label>
          <span style="color:${bal.group >= 0 ? 'var(--green)' : 'var(--rose)'}">${bal.group >= 0 ? '+' : '−'}${rupees(Math.abs(bal.group))}</span>
        </div>
        <div class="detail-stat">
          <label>Total</label>
          <span style="color:${bal.total >= 0 ? 'var(--green)' : 'var(--rose)'}">${bal.total >= 0 ? '+' : '−'}${rupees(Math.abs(bal.total))}</span>
        </div>
      </div>
      <div>
        <div class="section-header">
          <h2 class="section-title">Timeline</h2>
          <span class="row-sub">${timeline.length} entries</span>
        </div>
        ${timeline.length ? timeline.map(renderFriendTimelineItem).join('') : `
          <div class="detail-empty" style="padding:20px 0 8px">
            <p class="helper-text" style="margin:0">No money actions recorded for this friend yet.</p>
          </div>`}
      </div>
    </div>`;
}

function renderFriendTimelineItem(item) {
  if (item.type === 'friend-transaction') {
    const good = item.net >= 0;
    return `
      <div class="ledger-item">
        <div class="ledger-icon" style="background:${good ? 'var(--green-dim)' : 'var(--rose-dim)'}">
          ${item.meta === 'give' ? '↗' : '↘'}
        </div>
        <div class="ledger-meta">
          <p class="ledger-title">${item.title}</p>
          <p class="ledger-sub">${fmtDate(item.date)}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
        </div>
        <div class="ledger-amount ${good ? 'good' : 'bad'}">${good ? '+' : '−'}${rupees(Math.abs(item.net))}</div>
      </div>`;
  }

  const good = item.net >= 0;
  const title = item.type === 'group-expense'
    ? `${item.groupName} · ${item.title}`
    : `${item.groupName} · Settlement`;
  const sub = item.type === 'group-expense'
    ? `Paid by ${escHtml(item.payerName)} · Share ${rupees(item.share)}`
    : `${escHtml(item.fromName)} → ${escHtml(item.toName)}`;
  return `
    <div class="ledger-item">
      <div class="ledger-icon" style="background:${item.type === 'group-expense' ? 'var(--violet-dim)' : 'var(--amber-dim)'}">
        ${item.type === 'group-expense' ? '💸' : '🔁'}
      </div>
      <div class="ledger-meta">
        <p class="ledger-title">${escHtml(title)}</p>
        <p class="ledger-sub">${fmtDate(item.date)} · ${sub}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
      </div>
      <div class="ledger-amount ${good ? 'good' : 'bad'}">${good ? '+' : '−'}${rupees(Math.abs(item.net))}</div>
    </div>`;
}

function renderGroups() {
  const groups = DB.getGroups();
  const container = document.getElementById('groups-list');
  document.getElementById('group-count').textContent = `${groups.length} active`;

  if (!groups.length) {
    container.innerHTML = `
      <div class="detail-empty">
        <div style="font-size:42px;margin-bottom:10px">💬</div>
        <p class="empty-state-title">No groups yet</p>
        <p class="helper-text" style="margin:0">Create a group to split shared bills and settle balances.</p>
      </div>`;
    state.selectedGroupId = null;
    renderGroupDetail();
    return;
  }

  if (state.selectedGroupId && !DB.getGroup(state.selectedGroupId)) {
    state.selectedGroupId = null;
  }

  container.innerHTML = groups.map(group => {
    const summary = DB.getGroupSummary(group.id);
    const lead = summary.balances.slice().sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))[0];
    const leadName = lead?.friend?.name || 'All settled';
    const leadBalance = lead?.balance || 0;
    const leadLabel = !lead
      ? ''
      : leadBalance > 0
        ? `owes you ${rupees(Math.abs(leadBalance))}`
        : leadBalance < 0
          ? `you owe ${rupees(Math.abs(leadBalance))}`
          : 'settled';
    const highlight = state.selectedGroupId === group.id ? 'background:var(--bg-raised);border-radius:14px;padding-left:10px;padding-right:10px;' : '';
    return `
      <div class="row" data-group-row="${group.id}" style="cursor:pointer;${highlight}">
        <div class="avatar" style="background:${group.color || 'var(--violet)'}">👥</div>
        <div class="row-main">
          <p class="row-title">${escHtml(group.name)}</p>
          <p class="row-sub">${group.note ? escHtml(group.note) : `${summary.members} friends + you · ${summary.expenseCount} expenses · ${summary.settlementCount} settlements`}</p>
          <div class="row-actions">
            <button class="action-btn primary" data-action="expense" data-id="${group.id}" type="button">Expense</button>
            <button class="action-btn" data-action="settle" data-id="${group.id}" type="button">Settle</button>
            <button class="action-btn" data-action="edit" data-id="${group.id}" type="button">Edit</button>
            <button class="action-btn rose" data-action="archive" data-id="${group.id}" type="button">Archive</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <span class="balance-pill ${leadBalance >= 0 ? 'balance-good' : 'balance-bad'}">${leadName}${leadLabel ? ` ${leadLabel}` : ''}</span>
          <span class="row-sub">${summary.members} friends + you</span>
        </div>
      </div>`;
  }).join('');

  renderGroupDetail();
}

function renderGroupDetail() {
  const container = document.getElementById('group-detail');
  const group = state.selectedGroupId ? DB.getGroup(state.selectedGroupId) : null;
  if (!group) {
    container.innerHTML = `
      <div class="detail-empty">
        <div style="font-size:42px;margin-bottom:8px">💬</div>
        <p class="empty-state-title">No group selected</p>
        <p class="helper-text" style="margin:0">Select a group to see your balances with each friend and the shared ledger.</p>
      </div>`;
    return;
  }

  const summary = DB.getGroupSummary(group.id);
  const ledger = DB.getGroupLedger(group.id);
  container.innerHTML = `
    <div class="detail-box">
      <div class="row" style="padding:0;border-bottom:none;align-items:flex-start">
        <div class="avatar" style="background:${group.color || 'var(--violet)'}">👥</div>
        <div class="row-main">
          <p class="row-title" style="font-size:16px">${escHtml(group.name)}</p>
          <p class="row-sub">${group.note ? escHtml(group.note) : 'Your shared balances from this group'}</p>
          <div class="row-actions">
            <button class="action-btn primary" data-action="expense" data-id="${group.id}" type="button">Add Expense</button>
            <button class="action-btn" data-action="settle" data-id="${group.id}" type="button">Settle Up</button>
            <button class="action-btn" data-action="edit" data-id="${group.id}" type="button">Edit</button>
            <button class="action-btn rose" data-action="archive" data-id="${group.id}" type="button">Archive</button>
          </div>
        </div>
      </div>

      <div class="detail-stats">
        <div class="detail-stat">
          <label>Participants</label>
          <span>${summary.participants}</span>
        </div>
        <div class="detail-stat">
          <label>Receivable</label>
          <span style="color:var(--green)">${rupees(summary.receivable)}</span>
        </div>
        <div class="detail-stat">
          <label>Payable</label>
          <span style="color:var(--rose)">${rupees(summary.payable)}</span>
        </div>
        <div class="detail-stat">
          <label>My Share</label>
          <span>${rupees(summary.myShare)}</span>
        </div>
      </div>

      <div>
        <div class="section-header">
          <h2 class="section-title">Friend Balances</h2>
          <span class="row-sub">Positive means the friend owes you</span>
        </div>
        ${summary.balances.map(member => renderGroupMemberRow(member)).join('')}
      </div>

      <div>
        <div class="section-header">
          <h2 class="section-title">Shared Ledger</h2>
          <span class="row-sub">${ledger.length} entries</span>
        </div>
        ${ledger.length ? ledger.map(renderGroupLedgerItem).join('') : `
          <div class="detail-empty" style="padding:20px 0 8px">
            <p class="helper-text" style="margin:0">No shared expenses or settlements yet.</p>
          </div>`}
      </div>
    </div>`;
}

function renderGroupMemberRow(member) {
  const name = member.friend?.name || 'Unknown';
  const balance = member.balance || 0;
  return `
    <div class="ledger-item">
      <div class="ledger-icon" style="background:${member.friend?.color || 'var(--teal-dim)'}">${friendInitials(name)}</div>
      <div class="ledger-meta">
        <p class="ledger-title">${escHtml(name)}</p>
        <p class="ledger-sub">${balance > 0 ? `${escHtml(name)} owes you` : balance < 0 ? `You owe ${escHtml(name)}` : 'Settled'}</p>
      </div>
      <div class="ledger-amount ${balance >= 0 ? 'good' : 'bad'}">${balance >= 0 ? '+' : '−'}${rupees(Math.abs(balance))}</div>
    </div>`;
}

function renderGroupLedgerItem(item) {
  if (item.type === 'expense') {
    const shareText = item.splits.length
      ? item.splits.map(split => `${escHtml(split.memberName || (split.memberId === DB.SELF_PARTICIPANT_ID ? 'You' : DB.getFriend(split.memberId)?.name || 'Unknown'))} ${rupees(split.amount)}`).join(' · ')
      : 'Equal split';
    return `
      <div class="ledger-item">
        <div class="ledger-icon" style="background:var(--violet-dim)">💸</div>
        <div class="ledger-meta">
          <p class="ledger-title">${escHtml(item.title)}</p>
          <p class="ledger-sub">${fmtDate(item.date)} · Paid by ${escHtml(item.payerName || 'Unknown')}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
          <p class="ledger-sub">${shareText}</p>
        </div>
        <div class="ledger-amount good">₹${Number(item.amount || 0).toLocaleString('en-IN')}</div>
      </div>`;
  }

  return `
    <div class="ledger-item">
      <div class="ledger-icon" style="background:var(--amber-dim)">🔁</div>
      <div class="ledger-meta">
        <p class="ledger-title">${escHtml(item.fromName || 'Unknown')} → ${escHtml(item.toName || 'Unknown')}</p>
        <p class="ledger-sub">${fmtDate(item.date)}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
      </div>
      <div class="ledger-amount good">+${rupees(Math.abs(item.amount))}</div>
    </div>`;
}

function renderLedger() {
  const list = DB.getLedger().filter(item => {
    if (state.ledgerFilter === 'all') return true;
    if (state.ledgerFilter === 'friend') return item.scope === 'friend';
    if (state.ledgerFilter === 'expense') return item.type === 'expense';
    if (state.ledgerFilter === 'settlement') return item.type === 'settlement';
    return true;
  });

  const container = document.getElementById('ledger-list');
  if (!list.length) {
    container.innerHTML = `
      <div class="detail-empty">
        <div style="font-size:42px;margin-bottom:10px">🧾</div>
        <p class="empty-state-title">No ledger entries</p>
        <p class="helper-text" style="margin:0">Start by adding a friend, group expense, or settlement.</p>
      </div>`;
    return;
  }

  container.innerHTML = list.map(item => {
    if (item.scope === 'friend') {
      const good = item.type === 'give';
      return `
        <div class="ledger-item">
          <div class="ledger-icon" style="background:${good ? 'var(--green-dim)' : 'var(--rose-dim)'}">${good ? '↗' : '↘'}</div>
          <div class="ledger-meta">
            <p class="ledger-title">${good ? 'Give' : 'Take'} · ${escHtml(item.friendName)}</p>
            <p class="ledger-sub">${fmtDate(item.date)}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
          </div>
          <div class="ledger-amount ${good ? 'good' : 'bad'}">${good ? '+' : '−'}${rupees(Math.abs(item.amount))}</div>
          <button class="action-btn rose" data-delete-ledger="${item.id}" data-scope="friend" type="button">Delete</button>
        </div>`;
    }

    if (item.type === 'expense') {
      return `
        <div class="ledger-item">
          <div class="ledger-icon" style="background:var(--violet-dim)">💸</div>
          <div class="ledger-meta">
            <p class="ledger-title">${escHtml(item.groupName)} · ${escHtml(item.title)}</p>
            <p class="ledger-sub">${fmtDate(item.date)} · Paid by ${escHtml(item.payerName)}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
          </div>
          <div class="ledger-amount good">₹${Number(item.amount || 0).toLocaleString('en-IN')}</div>
          <button class="action-btn rose" data-delete-ledger="${item.id}" data-scope="expense" type="button">Delete</button>
        </div>`;
    }

    return `
      <div class="ledger-item">
        <div class="ledger-icon" style="background:var(--amber-dim)">🔁</div>
        <div class="ledger-meta">
          <p class="ledger-title">${escHtml(item.groupName)} · Settlement</p>
          <p class="ledger-sub">${fmtDate(item.date)} · ${escHtml(item.fromName)} → ${escHtml(item.toName)}${item.note ? ` · ${escHtml(item.note)}` : ''}</p>
        </div>
        <div class="ledger-amount good">+${rupees(Math.abs(item.amount))}</div>
        <button class="action-btn rose" data-delete-ledger="${item.id}" data-scope="settlement" type="button">Delete</button>
      </div>`;
  }).join('');
}

function renderColorPalette() {
  const container = document.getElementById('friend-colors');
  container.innerHTML = FRIEND_COLORS.map(color => `
    <button type="button" class="member-chip${state.friendColor === color ? ' selected' : ''}" data-color="${color}" style="display:flex;align-items:center;gap:8px">
      <span style="width:10px;height:10px;border-radius:999px;background:${color};display:inline-block"></span>
      ${colorLabel(color)}
    </button>
  `).join('');
}

function renderGroupMemberPicker(selectedIds) {
  const friends = DB.getFriends();
  const container = document.getElementById('group-member-picker');
  if (!friends.length) {
    container.innerHTML = `<p class="helper-text" style="margin:0">Add friends first to build a group.</p>`;
    return;
  }
  container.innerHTML = friends.map(friend => `
    <button type="button" class="member-chip${selectedIds.includes(friend.id) ? ' selected' : ''}" data-friend-id="${friend.id}">
      ${escHtml(friend.name)}
    </button>
  `).join('');
}

function renderExpenseParticipantPicker() {
  const group = DB.getGroup(state.expenseGroupId || document.getElementById('expense-group').value);
  const container = document.getElementById('expense-participant-picker');
  if (!group) {
    container.innerHTML = `<p class="helper-text" style="margin:0">Choose a group to load its friends.</p>`;
    return;
  }

  const friends = group.memberIds.map(id => DB.getFriend(id)).filter(Boolean);
  if (!friends.length) {
    container.innerHTML = `<p class="helper-text" style="margin:0">This group does not have any active friends yet.</p>`;
    return;
  }

  container.innerHTML = friends.map(friend => `
    <button type="button" class="member-chip${state.expenseParticipantFriendIds.includes(friend.id) ? ' selected' : ''}" data-friend-id="${friend.id}">
      ${escHtml(friend.name)}
    </button>
  `).join('');
}

function renderExpensePayerOptions() {
  const group = DB.getGroup(state.expenseGroupId || document.getElementById('expense-group').value);
  const select = document.getElementById('expense-payer');
  const payerIds = group ? [DB.SELF_PARTICIPANT_ID, ...state.expenseParticipantFriendIds] : [];
  select.innerHTML = payerIds.map(id => {
    const label = id === DB.SELF_PARTICIPANT_ID ? 'You' : DB.getFriend(id)?.name || 'Unknown';
    return `<option value="${id}">${escHtml(label)}</option>`;
  }).join('');
  if (!payerIds.includes(select.value)) {
    select.value = DB.SELF_PARTICIPANT_ID;
  }
}

function renderExpenseSplitList() {
  const group = DB.getGroup(state.expenseGroupId || document.getElementById('expense-group').value);
  const container = document.getElementById('expense-split-list');
  if (!group) {
    container.innerHTML = `<p class="helper-text" style="margin:0">Choose a group to load its members.</p>`;
    return;
  }

  const members = [
    { id: DB.SELF_PARTICIPANT_ID, name: 'You' },
    ...state.expenseParticipantFriendIds.map(id => DB.getFriend(id)).filter(Boolean).map(friend => ({
      id: friend.id,
      name: friend.name,
    })),
  ];
  const mode = state.expenseMode;
  if (!members.length) {
    container.innerHTML = `<p class="helper-text" style="margin:0">Pick at least one friend for this expense.</p>`;
    return;
  }

  if (mode === 'equal') {
    const sharePreview = document.getElementById('expense-amount').value ? rupees((Number(document.getElementById('expense-amount').value) || 0) / members.length) : '—';
    container.innerHTML = `
      <div class="detail-stat" style="text-align:left">
        <label>Equal split preview</label>
        <span style="font-size:13px;font-family:'DM Sans',sans-serif;font-weight:600;color:var(--text-sub)">Each participant gets around ${sharePreview}</span>
      </div>
      <p class="helper-text" style="margin:0">Equal split will be calculated automatically when you save.</p>`;
    return;
  }

  container.innerHTML = members.map(member => `
    <div class="split-row">
      <div class="split-name">${escHtml(member.name)}</div>
      <input class="split-input" type="number" min="0" step="0.01" inputmode="decimal" data-split-amount data-member-id="${member.id}" placeholder="0" value="${escHtml(state.expenseCustomSplits[member.id] || '')}">
    </div>
  `).join('');
}

function renderSettlementMemberOptions() {
  const group = DB.getGroup(document.getElementById('settle-group').value);
  const friendSelect = document.getElementById('settle-friend');
  const members = group ? group.memberIds.map(id => DB.getFriend(id)).filter(Boolean) : [];
  friendSelect.innerHTML = members.map(friend => `<option value="${friend.id}">${escHtml(friend.name)}</option>`).join('');
}

function syncLedgerFilters() {
  document.querySelectorAll('#ledger-filters .tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === state.ledgerFilter);
  });
}

function syncMoneyKind() {
  document.getElementById('money-kind').value = state.friendMoneyKind;
  document.querySelectorAll('#money-kind-picker .member-chip').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.kind === state.friendMoneyKind);
  });
  document.getElementById('money-modal-title').textContent = state.friendMoneyKind === 'give' ? 'Give Money' : 'Take Money';
  document.getElementById('money-modal-subtitle').textContent = state.friendMoneyKind === 'give'
    ? 'Record money you gave to a friend'
    : 'Record money you took back from a friend';
}

function syncSplitMode() {
  document.querySelectorAll('#split-mode-picker .member-chip').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.mode === state.expenseMode);
  });
  renderExpenseSplitList();
}

function syncSettleDirection() {
  document.querySelectorAll('#settle-direction-picker .member-chip').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.direction === state.settleDirection);
  });
}

function openFriendModal(friendId = null) {
  const friend = friendId ? DB.getFriend(friendId) : null;
  state.friendColor = friend?.color || FRIEND_COLORS[0];
  document.getElementById('friend-modal-title').textContent = friend ? 'Edit Friend' : 'Add Friend';
  document.getElementById('friend-id').value = friend?.id || '';
  document.getElementById('friend-name').value = friend?.name || '';
  document.getElementById('friend-note').value = friend?.note || '';
  renderColorPalette();
  showModal('friend-modal');
  setTimeout(() => document.getElementById('friend-name').focus(), 50);
}

function openMoneyModal(friendId, kind = 'give') {
  const friend = DB.getFriend(friendId);
  if (!friend) return;
  state.friendMoneyKind = kind;
  document.getElementById('money-friend-id').value = friend.id;
  document.getElementById('money-amount').value = '';
  document.getElementById('money-note').value = '';
  document.getElementById('money-date').value = today();
  syncMoneyKind();
  document.getElementById('money-modal-subtitle').textContent = `${kind === 'give' ? 'Give to' : 'Take from'} ${friend.name}`;
  showModal('money-modal');
  setTimeout(() => document.getElementById('money-amount').focus(), 50);
}

function openGroupModal(groupId = null) {
  const group = groupId ? DB.getGroup(groupId) : null;
  state.groupEditId = group?.id || null;
  state.groupMemberIds = group?.memberIds ? [...group.memberIds] : [];
  document.getElementById('group-modal-title').textContent = group ? 'Edit Group' : 'Create Group';
  document.getElementById('group-id').value = group?.id || '';
  document.getElementById('group-name').value = group?.name || '';
  document.getElementById('group-note').value = group?.note || '';
  renderGroupMemberPicker(state.groupMemberIds);
  showModal('group-modal');
  setTimeout(() => document.getElementById('group-name').focus(), 50);
}

function openExpenseModal(groupId = null) {
  const groups = DB.getGroups();
  if (!groups.length) {
    toast('Create a group first', 'warn');
    return;
  }
  state.expenseGroupId = groupId || state.selectedGroupId || groups[0].id;
  document.getElementById('expense-group-id').value = state.expenseGroupId;
  document.getElementById('expense-group').innerHTML = groups.map(group => `<option value="${group.id}">${escHtml(group.name)}</option>`).join('');
  document.getElementById('expense-group').value = state.expenseGroupId;
  state.expenseMode = 'equal';
  state.expenseCustomSplits = {};
  document.getElementById('expense-title').value = '';
  document.getElementById('expense-amount').value = '';
  document.getElementById('expense-note').value = '';
  document.getElementById('expense-date').value = today();
  const group = DB.getGroup(state.expenseGroupId);
  state.expenseParticipantFriendIds = group ? [...group.memberIds] : [];
  renderExpenseParticipantPicker();
  renderExpensePayerOptions();
  renderExpenseSplitList();
  syncSplitMode();
  showModal('expense-modal');
  setTimeout(() => document.getElementById('expense-title').focus(), 50);
}

function openSettleModal(groupId = null) {
  const groups = DB.getGroups();
  if (!groups.length) {
    toast('Create a group first', 'warn');
    return;
  }
  const selected = groupId || state.selectedGroupId || groups[0].id;
  document.getElementById('settle-group').innerHTML = groups.map(group => `<option value="${group.id}">${escHtml(group.name)}</option>`).join('');
  document.getElementById('settle-group').value = selected;
  state.settleDirection = 'self_paid_friend';
  renderSettlementMemberOptions();
  syncSettleDirection();
  document.getElementById('settle-amount').value = '';
  document.getElementById('settle-note').value = '';
  document.getElementById('settle-date').value = today();
  showModal('settle-modal');
  setTimeout(() => document.getElementById('settle-amount').focus(), 50);
}

function saveFriend(event) {
  event.preventDefault();
  const name = document.getElementById('friend-name').value.trim();
  if (!name) {
    toast('Friend name is required', 'warn');
    return;
  }
  const record = DB.upsertFriend({
    id: document.getElementById('friend-id').value || undefined,
    name,
    note: document.getElementById('friend-note').value.trim(),
    color: state.friendColor,
  });
  hideModal('friend-modal');
  state.selectedFriendId = record.id;
  toast('Friend saved', 'ok');
  renderFriends();
}

function saveMoneyEntry(event) {
  event.preventDefault();
  const friendId = document.getElementById('money-friend-id').value;
  const amount = Number(document.getElementById('money-amount').value);
  if (!friendId || !DB.getFriend(friendId)) {
    toast('Pick a valid friend', 'warn');
    return;
  }
  if (!amount || amount <= 0) {
    toast('Enter a valid amount', 'warn');
    return;
  }
  const record = DB.addFriendTransaction({
    friendId,
    kind: state.friendMoneyKind,
    amount,
    note: document.getElementById('money-note').value.trim(),
    date: document.getElementById('money-date').value || today(),
  });
  if (!record) {
    toast('Could not save this entry', 'err');
    return;
  }
  hideModal('money-modal');
  state.selectedFriendId = friendId;
  toast('Money entry saved', 'ok');
  renderFriends();
  renderLedger();
}

function saveGroup(event) {
  event.preventDefault();
  const name = document.getElementById('group-name').value.trim();
  if (!name) {
    toast('Group name is required', 'warn');
    return;
  }
  if (state.groupMemberIds.length < 1) {
    toast('Select at least one friend', 'warn');
    return;
  }
  const record = DB.createGroup({
    id: document.getElementById('group-id').value || undefined,
    name,
    note: document.getElementById('group-note').value.trim(),
    memberIds: state.groupMemberIds,
  });
  hideModal('group-modal');
  state.selectedGroupId = record.id;
  toast('Group saved', 'ok');
  renderGroups();
  renderLedger();
}

function saveExpense(event) {
  event.preventDefault();
  const groupId = document.getElementById('expense-group').value;
  const group = DB.getGroup(groupId);
  const title = document.getElementById('expense-title').value.trim();
  const amount = Number(document.getElementById('expense-amount').value);
  const payerId = document.getElementById('expense-payer').value;
  const participantFriendIds = [...state.expenseParticipantFriendIds];
  if (!group) {
    toast('Select a valid group', 'warn');
    return;
  }
  if (!title) {
    toast('Expense title is required', 'warn');
    return;
  }
  if (!amount || amount <= 0) {
    toast('Enter a valid amount', 'warn');
    return;
  }
  if (!participantFriendIds.length) {
    toast('Pick at least one friend for this expense', 'warn');
    return;
  }
  if (!payerId || (payerId !== DB.SELF_PARTICIPANT_ID && !participantFriendIds.includes(payerId))) {
    toast('Choose a valid payer', 'warn');
    return;
  }

  let splits = [];
  if (state.expenseMode === 'custom') {
    const inputs = [...document.querySelectorAll('#expense-split-list [data-split-amount]')];
    const values = inputs.map(input => ({
      memberId: input.dataset.memberId,
      amount: Number(input.value),
    }));
    if (values.some(item => !item.amount && item.amount !== 0)) {
      toast('Enter every custom share', 'warn');
      return;
    }
    const totalShares = roundMoney(values.reduce((sum, item) => sum + (Number(item.amount) || 0), 0));
    if (Math.abs(totalShares - roundMoney(amount)) > 0.01) {
      toast('Custom shares must equal the bill total', 'warn');
      return;
    }
    splits = values;
  }

  const record = DB.addGroupExpense({
    groupId,
    title,
    amount,
    payerId,
    splitMode: state.expenseMode,
    participantFriendIds,
    splits,
    note: document.getElementById('expense-note').value.trim(),
    date: document.getElementById('expense-date').value || today(),
  });
  if (!record) {
    toast('Could not save the expense', 'err');
    return;
  }
  hideModal('expense-modal');
  state.selectedGroupId = groupId;
  toast('Group expense saved', 'ok');
  renderGroups();
  renderLedger();
}

function saveSettlement(event) {
  event.preventDefault();
  const groupId = document.getElementById('settle-group').value;
  const friendId = document.getElementById('settle-friend').value;
  const amount = Number(document.getElementById('settle-amount').value);
  if (!groupId || !DB.getGroup(groupId)) {
    toast('Select a valid group', 'warn');
    return;
  }
  if (!friendId || !DB.getFriend(friendId)) {
    toast('Pick a valid friend', 'warn');
    return;
  }
  if (!amount || amount <= 0) {
    toast('Enter a valid amount', 'warn');
    return;
  }
  const record = DB.addGroupSettlement({
    groupId,
    friendId,
    direction: state.settleDirection,
    amount,
    note: document.getElementById('settle-note').value.trim(),
    date: document.getElementById('settle-date').value || today(),
  });
  if (!record) {
    toast('Could not save settlement', 'err');
    return;
  }
  hideModal('settle-modal');
  state.selectedGroupId = groupId;
  toast('Settlement saved', 'ok');
  renderGroups();
  renderLedger();
}

function archiveFriend(friendId) {
  const friend = DB.getFriend(friendId);
  if (!friend) return;
  const ok = confirm(`Archive ${friend.name}? If they have history, they will be hidden instead of removed.`);
  if (!ok) return;
  DB.deleteFriend(friendId);
  if (state.selectedFriendId === friendId) state.selectedFriendId = null;
  toast('Friend archived', 'ok');
  renderFriends();
  renderLedger();
}

function archiveGroup(groupId) {
  const group = DB.getGroup(groupId);
  if (!group) return;
  const ok = confirm(`Archive ${group.name}? If it has history, it will be hidden instead of removed.`);
  if (!ok) return;
  DB.deleteGroup(groupId);
  if (state.selectedGroupId === groupId) state.selectedGroupId = null;
  toast('Group archived', 'ok');
  renderGroups();
  renderLedger();
}

function deleteLedgerItem(id, scope) {
  if (!confirm('Delete this ledger entry?')) return;
  if (scope === 'friend') DB.removeFriendTransaction(id);
  if (scope === 'expense') DB.removeGroupExpense(id);
  if (scope === 'settlement') DB.removeGroupSettlement(id);
  toast('Ledger entry deleted', 'ok');
  renderSummary();
  renderFriends();
  renderGroups();
  renderLedger();
}

function showModal(id) {
  const modal = document.getElementById(id);
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

function hideModal(id) {
  const modal = document.getElementById(id);
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function closeModal(id) {
  hideModal(id);
}

function setDateDefaults() {
  document.getElementById('money-date').value = today();
  document.getElementById('expense-date').value = today();
  document.getElementById('settle-date').value = today();
}

function friendInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function colorLabel(color) {
  const map = {
    'var(--teal)': 'Teal',
    'var(--violet)': 'Violet',
    'var(--blue)': 'Blue',
    'var(--amber)': 'Amber',
    'var(--rose)': 'Rose',
  };
  return map[color] || 'Color';
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function formatSigned(value) {
  const amount = Math.abs(Number(value) || 0);
  return `${value >= 0 ? '+' : '−'}${rupees(amount)}`;
}
