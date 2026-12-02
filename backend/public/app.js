const TOKEN_KEY = 'borrowly_token';
const state = {
  user: null,
  csrf: null,
  token: window.localStorage.getItem(TOKEN_KEY),
  view: 'explore',
  items: [],
  loans: [],
  categories: [],
  admin: { summary: null, users: [], audit: [] },
  filters: { search: '', availability: 'all', category: '' },
  editingItem: null
};
let bootTimer = null;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character]));
const initials = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const formatDate = (value, withYear = false) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) }).format(new Date(value)) : '—';
const formatDateTime = (value) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : '—';
const todayLabel = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

function toast(message, type = 'success') {
  const region = $('#toast-region');
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.textContent = message;
  region.appendChild(node);
  setTimeout(() => node.remove(), 3800);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  headers.Accept = 'application/json';
  const isForm = options.body instanceof FormData;
  if (!isForm && options.body && typeof options.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.method && !['GET', 'HEAD'].includes(options.method) && !state.token && state.csrf) headers['X-CSRF-Token'] = state.csrf;
  const response = await fetch(path, { credentials: 'include', ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || 'Something went wrong.');
    error.status = response.status;
    error.fields = data.error?.fields || {};
    error.code = data.error?.code;
    throw error;
  }
  return data;
}

function setFormError(id, message) {
  const target = $(`#${id}`);
  if (target) target.textContent = message || '';
}

function showAuth(mode = 'login') {
  $('#auth-screen').classList.remove('hidden');
  $('#app-shell').classList.add('hidden');
  $$('.auth-tab').forEach((button) => button.classList.toggle('active', button.dataset.authMode === mode));
  $('#login-form').classList.toggle('hidden', mode !== 'login');
  $('#register-form').classList.toggle('hidden', mode !== 'register');
}

function showApp() {
  $('#auth-screen').classList.add('hidden');
  $('#app-shell').classList.remove('hidden');
  $('#profile-name').textContent = state.user.name;
  $('#profile-role').textContent = state.user.role === 'admin' ? 'Administrator' : 'Standard user';
  $('#profile-avatar').textContent = initials(state.user.name);
  $('#rail-name').textContent = state.user.name;
  $('#rail-email').textContent = state.user.email;
  $('#rail-avatar').textContent = initials(state.user.name);
  $$('.admin-only').forEach((element) => element.classList.toggle('hidden', state.user.role !== 'admin'));
}

async function loadSession() {
  if (!state.token) {
    showAuth();
    finishBoot();
    return;
  }
  try {
    const data = await api('/api/auth/session');
    if (!data.authenticated) {
      showAuth();
      finishBoot();
      return;
    }
    state.user = data.user;
    state.csrf = data.csrf;
    showApp();
    finishBoot();
    await loadDashboard();
  } catch (error) {
    if (error.status === 401 && !state.user) {
      state.token = null;
      window.localStorage.removeItem(TOKEN_KEY);
      showAuth();
      finishBoot();
      return;
    }
    if (!state.user) showAuth();
    toast(error.message, 'error');
    finishBoot();
  }
}

function finishBoot() {
  if (bootTimer) {
    window.clearTimeout(bootTimer);
    bootTimer = null;
  }
  document.documentElement.classList.remove('booting');
  $('#boot-screen')?.remove();
}

function startBootGuard() {
  bootTimer = window.setTimeout(() => {
    if (!state.user) showAuth();
    finishBoot();
  }, 10000);
}

async function loadDashboard() {
  const [itemsData, loansData] = await Promise.all([api('/api/items'), api('/api/loans')]);
  state.items = itemsData.items;
  state.categories = itemsData.categories;
  state.loans = loansData.loans;
  renderCategories();
  renderItems();
  renderLoans();
  renderSummary();
  if (state.user.role === 'admin') await loadAdmin();
  setView(state.view);
}

async function loadAdmin() {
  const [summary, users, audit] = await Promise.all([api('/api/admin/summary'), api('/api/admin/users'), api('/api/admin/audit')]);
  state.admin = { summary: summary.summary, users: users.users, audit: audit.events };
  renderAdmin();
}

function renderCategories() {
  const select = $('#category-filter');
  const current = state.filters.category;
  select.innerHTML = '<option value="">Every category</option>' + state.categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  select.value = current;
}

function renderSummary() {
  const active = state.loans.filter((loan) => ['pending', 'approved', 'borrowed'].includes(loan.status));
  const pending = state.loans.filter((loan) => loan.status === 'pending');
  const available = state.items.filter((item) => item.available).length;
  $('#stat-available').textContent = available;
  $('#stat-active').textContent = active.length;
  $('#nav-item-count').textContent = state.items.length;
  $('#nav-loan-count').textContent = active.length;
  $('#nav-pending-count').textContent = state.admin.summary?.pending ?? pending.length;
  $('#rail-active').textContent = active.filter((loan) => ['approved', 'borrowed'].includes(loan.status)).length;
  $('#rail-pending').textContent = pending.length;
  $('#greeting-eyebrow').textContent = todayLabel;
}

function renderItems() {
  const { search, availability, category } = state.filters;
  const normalized = search.toLowerCase();
  const items = state.items.filter((item) => {
    const haystack = `${item.name} ${item.category} ${item.description} ${item.location}`.toLowerCase();
    return (!normalized || haystack.includes(normalized)) && (!category || item.category === category) && (availability === 'all' || (availability === 'available' ? item.available : !item.available));
  });
  $('#result-count').textContent = `${items.length} ${items.length === 1 ? 'item' : 'items'}`;
  $('#catalog-result-label').textContent = availability === 'all' ? 'all gear' : availability === 'available' ? 'available now' : 'currently reserved';
  const grid = $('#item-grid');
  const empty = $('#empty-items');
  grid.innerHTML = '';
  empty.classList.toggle('hidden', items.length > 0);
  items.forEach((item) => {
    const card = document.importNode($('#item-card-template').content, true);
    const visual = $('.item-card-visual', card);
    if (item.imageUrl || item.image_url) {
      visual.classList.add('has-image');
      visual.style.backgroundImage = `url('${item.imageUrl || item.image_url}')`;
    }
    $('.item-badge', card).textContent = item.category;
    $('.availability-badge', card).textContent = item.available ? 'Available' : 'Reserved';
    $('.availability-badge', card).classList.toggle('reserved', !item.available);
    $('.item-category', card).textContent = item.category;
    $('.item-location', card).textContent = item.location;
    $('.item-name', card).textContent = item.name;
    $('.item-description', card).textContent = item.description;
    const condition = $('.item-condition', card);
    condition.textContent = item.condition;
    condition.classList.add(`condition-${item.condition.toLowerCase().replaceAll(' ', '-')}`);
    const requestButton = $('.request-button', card);
    requestButton.disabled = !item.available;
    requestButton.textContent = item.available ? 'Request ↗' : 'Reserved';
    requestButton.addEventListener('click', () => openBorrowDialog(item));
    grid.appendChild(card);
  });
}

function renderLoans() {
  const list = $('#loan-list');
  const empty = $('#empty-loans');
  $('#loan-result-count').textContent = `${state.loans.length} ${state.loans.length === 1 ? 'record' : 'records'}`;
  list.innerHTML = '';
  empty.classList.toggle('hidden', state.loans.length > 0);
  state.loans.forEach((loan) => {
    const row = document.createElement('article');
    row.className = 'loan-row';
    const item = loan.item || { name: 'Removed item', category: 'Unknown', location: '—' };
    const action = ['approved', 'borrowed'].includes(loan.status) ? `<button class="button button-small button-secondary return-loan" data-id="${loan.id}">Mark returned</button>` : '';
    row.innerHTML = `<div class="loan-main"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category)} · ${escapeHtml(item.location)}</small></div><div><span class="status-tag ${escapeHtml(loan.status)}">${escapeHtml(loan.status)}</span></div><div class="loan-date">Requested ${escapeHtml(formatDate(loan.requestedAt, true))}${loan.dueDate ? `<br />Due ${escapeHtml(formatDate(loan.dueDate))}` : ''}</div><div class="loan-action">${action}</div>`;
    $('.return-loan', row)?.addEventListener('click', () => updateLoan(loan.id, 'returned'));
    list.appendChild(row);
  });
}

function renderAdmin() {
  const summary = state.admin.summary || {};
  $('#admin-summary').innerHTML = [['Inventory', summary.items || 0], ['Available', summary.available || 0], ['Pending', summary.pending || 0], ['Active loans', summary.activeLoans || 0], ['People', summary.users || 0]].map(([label, value]) => `<div class="admin-stat"><span>${label}</span><strong>${value}</strong></div>`).join('');
  const pending = state.loans.filter((loan) => loan.status === 'pending');
  $('#queue-count').textContent = `${pending.length} pending`;
  $('#user-count').textContent = `${state.admin.users.length} users`;
  $('#inventory-count').textContent = `${state.items.length} items`;
  $('#admin-loans').innerHTML = pending.length ? pending.map((loan) => {
    const item = loan.item || {};
    return `<div class="admin-loan-row"><div class="admin-loan-copy"><strong>${escapeHtml(item.name || 'Unknown item')}</strong><small>${escapeHtml(loan.borrower?.name || 'Student')} · ${escapeHtml(formatDate(loan.requestedAt))}</small></div><div class="admin-loan-actions"><button class="button button-small button-secondary reject-loan" data-id="${loan.id}">Decline</button><button class="button button-small button-primary approve-loan" data-id="${loan.id}">Approve</button></div></div>`;
  }).join('') : '<div class="empty-inline">No requests need your attention.</div>';
  $$('.approve-loan').forEach((button) => button.addEventListener('click', () => updateLoan(button.dataset.id, 'approved')));
  $$('.reject-loan').forEach((button) => button.addEventListener('click', () => updateLoan(button.dataset.id, 'rejected')));
  $('#admin-users').innerHTML = state.admin.users.map((user) => `<div class="user-row"><div class="user-copy"><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.email)}</small></div><select class="role-select" data-id="${user.id}" aria-label="Role for ${escapeHtml(user.name)}"><option value="user" ${user.role === 'user' ? 'selected' : ''}>User</option><option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option></select></div>`).join('');
  $$('.role-select').forEach((select) => select.addEventListener('change', () => updateUserRole(select.dataset.id, select.value)));
  $('#audit-list').innerHTML = state.admin.audit.slice(0, 8).map((event) => `<div class="audit-row"><span class="audit-icon">${event.type.startsWith('security') ? '!' : '•'}</span><div><p>${escapeHtml(event.message)}</p><small>${escapeHtml(formatDateTime(event.createdAt))} · ${escapeHtml(event.type)}</small></div></div>`).join('') || '<div class="empty-inline">No audit events yet.</div>';
  $('#inventory-table').innerHTML = `<div class="inventory-row"><span>Item</span><span>Category</span><span>Status</span><span></span></div>` + state.items.map((item) => `<div class="inventory-row"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.category)}</span><span class="status-tag ${item.available ? 'approved' : 'pending'}">${item.available ? 'available' : 'reserved'}</span><div class="inventory-actions"><button class="text-button edit-item" data-id="${item.id}">Edit</button><button class="text-button delete-item" data-id="${item.id}">Delete</button></div></div>`).join('');
  $$('.edit-item').forEach((button) => button.addEventListener('click', () => openItemDialog(state.items.find((item) => item.id === button.dataset.id))));
  $$('.delete-item').forEach((button) => button.addEventListener('click', () => deleteItem(button.dataset.id)));
}

function setView(view) {
  if (view === 'admin' && state.user?.role !== 'admin') view = 'explore';
  state.view = view;
  $$('.view-panel').forEach((panel) => panel.classList.add('hidden'));
  $(`#${view}-view`)?.classList.remove('hidden');
  $$('.nav-link').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  const copy = {
    explore: ['The shared shelf, <em>opened up.</em>', 'Find what you need, make a clean request, and keep the next person in mind.'],
    loans: ['Keep your handoffs <em>clear.</em>', 'Your request trail is the best way to make shared equipment feel simple.'],
    admin: ['Make the next handoff <em>easier.</em>', 'Review requests, keep the inventory honest, and watch the defense log.']
  }[view];
  $('#page-title').innerHTML = copy[0];
  $('#page-subtitle').textContent = copy[1];
}

function openBorrowDialog(item) {
  const dialog = $('#borrow-dialog');
  $('#borrow-item-name').textContent = `Request ${item.name}`;
  $('#borrow-form [name="itemId"]').value = item.id;
  $('#borrow-form [name="dueDate"]').value = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  $('#borrow-form [name="notes"]').value = '';
  setFormError('borrow-error', '');
  dialog.showModal();
}

function openItemDialog(item = null) {
  state.editingItem = item;
  const dialog = $('#item-dialog');
  const form = $('#item-form');
  form.reset();
  $('.modal-card h3', dialog).textContent = item ? 'Edit this item' : 'Add something useful';
  $('.eyebrow', dialog).textContent = item ? 'Inventory / edit item' : 'Inventory / new item';
  if (item) {
    ['name', 'description', 'location'].forEach((field) => { form.elements[field].value = item[field] || ''; });
    form.elements.category.value = item.category;
    form.elements.condition.value = item.condition;
  }
  setFormError('item-error', '');
  dialog.showModal();
}

async function updateLoan(loanId, status) {
  try {
    await api(`/api/loans/${loanId}/status`, { method: 'PATCH', body: { status } });
    toast(status === 'approved' ? 'Request approved. The item is now reserved.' : status === 'returned' ? 'Thanks — the item is back on the shelf.' : 'Request declined.', 'success');
    await loadDashboard();
  } catch (error) { toast(error.message, 'error'); }
}

async function updateUserRole(userId, role) {
  try {
    await api(`/api/admin/users/${userId}/role`, { method: 'PATCH', body: { role } });
    toast('Role updated.', 'success');
    await loadAdmin();
  } catch (error) { toast(error.message, 'error'); await loadAdmin(); }
}

async function deleteItem(itemId) {
  if (!window.confirm('Delete this inventory item?')) return;
  try {
    await api(`/api/admin/items/${itemId}`, { method: 'DELETE' });
    toast('Item removed from the shelf.');
    await loadDashboard();
  } catch (error) { toast(error.message, 'error'); }
}

async function handleLogin(event) {
  event.preventDefault();
  setFormError('login-error', '');
  const form = new FormData(event.currentTarget);
  try {
    const data = await api('/api/auth/login', { method: 'POST', body: { email: form.get('email'), password: form.get('password') } });
    state.user = data.user; state.csrf = data.csrf; state.token = data.token; window.localStorage.setItem(TOKEN_KEY, data.token);
    showApp(); await loadDashboard(); toast(`Welcome back, ${state.user.name.split(' ')[0]}.`);
  } catch (error) { setFormError('login-error', error.message); }
}

async function handleRegister(event) {
  event.preventDefault();
  setFormError('register-error', '');
  const form = new FormData(event.currentTarget);
  try {
    const data = await api('/api/auth/register', { method: 'POST', body: { name: form.get('name'), email: form.get('email'), password: form.get('password') } });
    state.user = data.user; state.csrf = data.csrf; state.token = data.token; window.localStorage.setItem(TOKEN_KEY, data.token);
    showApp(); await loadDashboard(); toast('Account created. Your shelf is ready.');
  } catch (error) { setFormError('register-error', error.message); }
}

async function handleBorrow(event) {
  event.preventDefault();
  setFormError('borrow-error', '');
  const form = new FormData(event.currentTarget);
  try {
    await api('/api/loans', { method: 'POST', body: { item_id: form.get('itemId'), due_date: form.get('dueDate'), notes: form.get('notes') } });
    $('#borrow-dialog').close();
    toast('Request sent. An admin will review it shortly.');
    await loadDashboard();
    setView('loans');
  } catch (error) { setFormError('borrow-error', error.message); }
}

async function handleItem(event) {
  event.preventDefault();
  setFormError('item-error', '');
  const form = new FormData(event.currentTarget);
  try {
    if (state.editingItem) {
      await api(`/api/admin/items/${state.editingItem.id}`, { method: 'PATCH', body: { name: form.get('name'), category: form.get('category'), condition: form.get('condition'), location: form.get('location'), description: form.get('description') } });
      toast('Inventory item updated.');
    } else {
      await api('/api/admin/items', { method: 'POST', body: form });
      toast('New item added to the shelf.');
    }
    $('#item-dialog').close();
    await loadDashboard();
  } catch (error) { setFormError('item-error', error.message); }
}

function bindEvents() {
  $$('.auth-tab').forEach((button) => button.addEventListener('click', () => showAuth(button.dataset.authMode)));
  $('#login-form').addEventListener('submit', handleLogin);
  $('#register-form').addEventListener('submit', handleRegister);
  $('#fill-demo').addEventListener('click', () => { showAuth('login'); $('#login-form [name="email"]').value = 'student@borrowly.local'; $('#login-form [name="password"]').value = 'Student123!'; });
  $('#logout-button').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch (error) { toast(error.message, 'error'); }
    state.user = null; state.csrf = null; state.token = null; window.localStorage.removeItem(TOKEN_KEY); showAuth('login');
  });
  $$('.nav-link, [data-view="explore"], [data-view="loans"], [data-view="admin"]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
  $('#search-input').addEventListener('input', (event) => { state.filters.search = event.target.value; renderItems(); });
  $('#category-filter').addEventListener('change', (event) => { state.filters.category = event.target.value; renderItems(); });
  $$('.filter-pill').forEach((button) => button.addEventListener('click', () => { state.filters.availability = button.dataset.availability; $$('.filter-pill').forEach((pill) => pill.classList.toggle('active', pill === button)); renderItems(); }));
  $('#borrow-form').addEventListener('submit', handleBorrow);
  $('#item-form').addEventListener('submit', handleItem);
  $('#open-item-dialog').addEventListener('click', () => openItemDialog());
  $$('[data-close-dialog]').forEach((button) => button.addEventListener('click', () => $(`#${button.dataset.closeDialog}`).close()));
  $$('dialog').forEach((dialog) => dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); }));
}

document.addEventListener('DOMContentLoaded', () => { bindEvents(); startBootGuard(); loadSession(); });
