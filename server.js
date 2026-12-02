const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads');
const sessions = new Map();
const loginAttempts = new Map();

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const now = () => new Date().toISOString();
const id = (prefix) => `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
const clean = (value, max = 160) => String(value ?? '').trim().slice(0, max);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedLoanStatuses = new Set(['pending', 'approved', 'borrowed', 'returned', 'rejected']);
const activeLoanStatuses = new Set(['pending', 'approved', 'borrowed']);
const reservedLoanStatuses = new Set(['approved', 'borrowed']);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored).split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

function seedStore() {
  const adminId = 'usr_admin';
  const studentId = 'usr_student';
  return {
    users: [
      { id: adminId, name: 'Maya Santos', email: 'admin@borrowly.local', role: 'admin', passwordHash: hashPassword('Admin123!'), createdAt: now() },
      { id: studentId, name: 'Alex Rivera', email: 'student@borrowly.local', role: 'user', passwordHash: hashPassword('Student123!'), createdAt: now() }
    ],
    items: [
      { id: 'itm_camera', name: 'Sony A6400 Camera', category: 'Media', description: 'Mirrorless camera kit with 16–50mm lens, two batteries, and a compact tripod.', condition: 'Excellent', location: 'Media Lab · Shelf A', available: true, imageUrl: '', createdAt: now() },
      { id: 'itm_projector', name: 'Epson Classroom Projector', category: 'Presentation', description: 'Bright 3LCD projector for classrooms, exhibit pitches, and student org events.', condition: 'Good', location: 'AV Cage · Bay 02', available: true, imageUrl: '', createdAt: now() },
      { id: 'itm_recorder', name: 'Zoom H5 Audio Recorder', category: 'Audio', description: 'Portable four-track recorder with X/Y capsule and two XLR inputs.', condition: 'Good', location: 'Media Lab · Drawer 07', available: true, imageUrl: '', createdAt: now() },
      { id: 'itm_soldering', name: 'Hakko Soldering Station', category: 'Workshop', description: 'Temperature-controlled soldering station with stand, sponge, and brass wool.', condition: 'Fair', location: 'Fab Lab · Bench 04', available: true, imageUrl: '', createdAt: now() },
      { id: 'itm_laptop', name: 'ThinkPad Field Laptop', category: 'Computing', description: 'Windows field laptop with HDMI output, charger, and protective sleeve.', condition: 'Good', location: 'IT Help Desk · Locker 12', available: true, imageUrl: '', createdAt: now() },
      { id: 'itm_lights', name: 'LED Panel Light Pair', category: 'Media', description: 'Two dimmable LED panels with stands for interviews, shoots, and product demos.', condition: 'Excellent', location: 'Media Lab · Shelf C', available: true, imageUrl: '', createdAt: now() }
    ],
    loans: [],
    auditLog: [{ id: id('aud'), type: 'system.seed', message: 'Borrowly demo data initialized', createdAt: now(), ip: 'system' }]
  };
}

function loadStore() {
  if (!fs.existsSync(STORE_FILE)) {
    const seeded = seedStore();
    fs.writeFileSync(STORE_FILE, JSON.stringify(seeded, null, 2));
    return seeded;
  }
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
  } catch (error) {
    console.error('Store reset after invalid JSON:', error.message);
    const seeded = seedStore();
    fs.writeFileSync(STORE_FILE, JSON.stringify(seeded, null, 2));
    return seeded;
  }
}

let store = loadStore();
function saveStore() {
  const temporary = `${STORE_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(store, null, 2));
  fs.renameSync(temporary, STORE_FILE);
}

function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }));
}

function authToken(req) {
  const header = String(req.headers.authorization || '');
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return parseCookies(req).borrowly_session || '';
}

function isBearerRequest(req) {
  return String(req.headers.authorization || '').startsWith('Bearer ');
}

function cookieOptions() {
  const secure = process.env.BORROWLY_LOCAL_COOKIES !== 'true';
  const sameSite = process.env.BORROWLY_LOCAL_COOKIES === 'true' ? 'Lax' : 'None';
  return `Path=/; HttpOnly; SameSite=${sameSite}${secure ? '; Secure' : ''}`;
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId, csrf: crypto.randomBytes(24).toString('hex'), createdAt: Date.now() });
  return { token, ...sessions.get(token) };
}

function userForSession(req) {
  const token = authToken(req);
  const session = sessions.get(token);
  if (!session) return null;
  const user = store.users.find((candidate) => candidate.id === session.userId);
  return user ? { user, token, session } : null;
}

function safeUser(user) {
  return user ? { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt } : null;
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
}

function audit(type, message, req, userId = null, metadata = {}) {
  store.auditLog.unshift({ id: id('aud'), type, message, userId, ip: clientIp(req), metadata, createdAt: now() });
  store.auditLog = store.auditLog.slice(0, 250);
  saveStore();
}

function errorResponse(res, status, code, message, fields = undefined) {
  const payload = { error: { code, message } };
  if (fields) payload.error.fields = fields;
  return res.status(status).json(payload);
}

function requireAuth(req, res, next) {
  const authenticated = userForSession(req);
  if (!authenticated) return errorResponse(res, 401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  req.authenticated = authenticated;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.authenticated || req.authenticated.user.role !== role) {
      if (req.authenticated) audit('security.forbidden', `Forbidden ${req.method} ${req.path}`, req, req.authenticated.user.id);
      return errorResponse(res, 403, 'FORBIDDEN', 'You do not have permission to perform this action.');
    }
    next();
  };
}

function requireCsrf(req, res, next) {
  if (isBearerRequest(req)) return next();
  const expected = req.authenticated?.session?.csrf;
  const supplied = String(req.headers['x-csrf-token'] || '');
  const expectedBuffer = Buffer.from(expected || '');
  const suppliedBuffer = Buffer.from(supplied);
  const matches = expectedBuffer.length === suppliedBuffer.length && expectedBuffer.length > 0 && crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
  if (!matches) {
    if (req.authenticated) audit('security.csrf_rejected', `CSRF rejected for ${req.method} ${req.path}`, req, req.authenticated.user.id);
    return errorResponse(res, 419, 'CSRF_INVALID', 'Your security token is missing or expired. Refresh and try again.');
  }
  next();
}

function refreshAvailability(itemId) {
  const item = store.items.find((candidate) => candidate.id === itemId);
  if (!item) return;
  item.available = !store.loans.some((loan) => loan.itemId === itemId && reservedLoanStatuses.has(loan.status));
}

function itemWithMeta(item) {
  const currentLoan = store.loans.find((loan) => loan.itemId === item.id && reservedLoanStatuses.has(loan.status));
  return { ...item, currentLoanId: currentLoan?.id || null };
}

function loanForClient(loan, viewer) {
  const item = store.items.find((candidate) => candidate.id === loan.itemId);
  const borrower = store.users.find((candidate) => candidate.id === loan.userId);
  return {
    ...loan,
    item: item ? { id: item.id, name: item.name, category: item.category, location: item.location } : null,
    borrower: viewer.role === 'admin' ? safeUser(borrower) : undefined
  };
}

function validateItem(body) {
  const fields = {};
  const name = clean(body.name, 80);
  const category = clean(body.category, 40);
  const description = clean(body.description, 240);
  const condition = clean(body.condition, 30);
  const location = clean(body.location, 100);
  if (name.length < 3) fields.name = 'Use at least 3 characters.';
  if (!category) fields.category = 'Choose a category.';
  if (description.length < 10) fields.description = 'Add a short description.';
  if (!condition) fields.condition = 'Choose a condition.';
  if (!location) fields.location = 'Add a storage location.';
  return { fields, value: { name, category, description, condition, location } };
}

function validateLoan(body) {
  const fields = {};
  const itemId = clean(body.itemId, 60);
  const notes = clean(body.notes, 240);
  const dueDate = clean(body.dueDate, 30);
  if (!itemId) fields.itemId = 'Choose an item.';
  if (dueDate && Number.isNaN(Date.parse(dueDate))) fields.dueDate = 'Use a valid date.';
  if (dueDate && Date.parse(dueDate) < Date.now() - 86400000) fields.dueDate = 'Due date cannot be in the past.';
  return { fields, value: { itemId, notes, dueDate: dueDate || null } };
}

function updateLoginLimit(key, success) {
  if (success) {
    loginAttempts.delete(key);
    return;
  }
  const current = loginAttempts.get(key) || { count: 0, first: Date.now() };
  if (Date.now() - current.first > 10 * 60 * 1000) {
    loginAttempts.set(key, { count: 1, first: Date.now() });
  } else {
    loginAttempts.set(key, { count: current.count + 1, first: current.first });
  }
}

function isLoginLimited(key) {
  const current = loginAttempts.get(key);
  if (!current) return false;
  if (Date.now() - current.first > 10 * 60 * 1000) {
    loginAttempts.delete(key);
    return false;
  }
  return current.count >= 5;
}

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
  filename: (_req, file, callback) => callback(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const accepted = new Set(['image/jpeg', 'image/png', 'image/webp']);
    callback(accepted.has(file.mimetype) ? null : new Error('Only JPG, PNG, or WEBP images are accepted.'), accepted.has(file.mimetype));
  }
});

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use((req, res, next) => {
  if (req.headers.origin) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'borrowly', timestamp: now() }));

app.get('/api/auth/session', (req, res) => {
  const authenticated = userForSession(req);
  if (!authenticated) return res.json({ authenticated: false, user: null, csrf: null });
  res.json({ authenticated: true, user: safeUser(authenticated.user), csrf: authenticated.session.csrf, token: isBearerRequest(req) ? authenticated.token : undefined });
});

app.post('/api/auth/register', (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  const fields = {};
  if (name.length < 2) fields.name = 'Enter your full name.';
  if (!emailPattern.test(email)) fields.email = 'Enter a valid email address.';
  if (password.length < 8) fields.password = 'Use at least 8 characters.';
  if (store.users.some((user) => user.email === email)) fields.email = 'That email is already registered.';
  if (Object.keys(fields).length) return errorResponse(res, 422, 'VALIDATION_ERROR', 'Check the highlighted fields.', fields);
  const user = { id: id('usr'), name, email, role: 'user', passwordHash: hashPassword(password), createdAt: now() };
  store.users.push(user);
  const session = createSession(user.id);
  audit('auth.register', 'New standard user registered', req, user.id);
  res.setHeader('Set-Cookie', `borrowly_session=${session.token}; ${cookieOptions()}`);
  res.status(201).json({ user: safeUser(user), csrf: session.csrf, token: session.token });
});

app.post('/api/auth/login', (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  const key = `${clientIp(req)}:${email}`;
  if (isLoginLimited(key)) {
    audit('security.login_rate_limited', 'Login blocked by rate limit', req, null, { email });
    return errorResponse(res, 429, 'RATE_LIMITED', 'Too many attempts. Try again in a few minutes.');
  }
  const user = store.users.find((candidate) => candidate.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    updateLoginLimit(key, false);
    audit('security.login_failed', 'Failed login attempt', req, user?.id || null, { email });
    return errorResponse(res, 401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  updateLoginLimit(key, true);
  const session = createSession(user.id);
  audit('auth.login', 'User signed in', req, user.id);
  res.setHeader('Set-Cookie', `borrowly_session=${session.token}; ${cookieOptions()}`);
  res.json({ user: safeUser(user), csrf: session.csrf, token: session.token });
});

app.post('/api/auth/logout', requireAuth, requireCsrf, (req, res) => {
  sessions.delete(req.authenticated.token);
  res.setHeader('Set-Cookie', 'borrowly_session=; Path=/; HttpOnly; Max-Age=0');
  audit('auth.logout', 'User signed out', req, req.authenticated.user.id);
  res.json({ ok: true });
});

app.get('/api/items', requireAuth, (req, res) => {
  const search = clean(req.query.search, 80).toLowerCase();
  const category = clean(req.query.category, 40).toLowerCase();
  const availability = clean(req.query.availability, 20).toLowerCase();
  const items = store.items.filter((item) => {
    const haystack = `${item.name} ${item.category} ${item.description} ${item.location}`.toLowerCase();
    return (!search || haystack.includes(search)) && (!category || item.category.toLowerCase() === category) && (!availability || availability === 'all' || (availability === 'available' ? item.available : !item.available));
  }).map(itemWithMeta);
  res.json({ items, categories: [...new Set(store.items.map((item) => item.category))].sort() });
});

app.post('/api/items', requireAuth, requireRole('admin'), requireCsrf, (req, res) => {
  upload.single('cover')(req, res, (uploadError) => {
    if (uploadError) {
      audit('security.upload_rejected', uploadError.message, req, req.authenticated.user.id);
      return errorResponse(res, 422, 'UPLOAD_INVALID', uploadError.message);
    }
    const validated = validateItem(req.body);
    if (Object.keys(validated.fields).length) {
      if (req.file) fs.rmSync(req.file.path, { force: true });
      return errorResponse(res, 422, 'VALIDATION_ERROR', 'Check the highlighted fields.', validated.fields);
    }
    const item = { id: id('itm'), ...validated.value, available: true, imageUrl: req.file ? `/uploads/${req.file.filename}` : '', createdAt: now() };
    store.items.unshift(item);
    saveStore();
    audit('item.created', `Inventory item created: ${item.name}`, req, req.authenticated.user.id, { itemId: item.id });
    res.status(201).json({ item: itemWithMeta(item) });
  });
});

app.patch('/api/items/:itemId', requireAuth, requireRole('admin'), requireCsrf, (req, res) => {
  const item = store.items.find((candidate) => candidate.id === req.params.itemId);
  if (!item) return errorResponse(res, 404, 'NOT_FOUND', 'Item not found.');
  const validated = validateItem({ ...item, ...req.body });
  if (Object.keys(validated.fields).length) return errorResponse(res, 422, 'VALIDATION_ERROR', 'Check the highlighted fields.', validated.fields);
  Object.assign(item, validated.value);
  saveStore();
  audit('item.updated', `Inventory item updated: ${item.name}`, req, req.authenticated.user.id, { itemId: item.id });
  res.json({ item: itemWithMeta(item) });
});

app.delete('/api/items/:itemId', requireAuth, requireRole('admin'), requireCsrf, (req, res) => {
  const index = store.items.findIndex((candidate) => candidate.id === req.params.itemId);
  if (index < 0) return errorResponse(res, 404, 'NOT_FOUND', 'Item not found.');
  const item = store.items[index];
  if (store.loans.some((loan) => loan.itemId === item.id && activeLoanStatuses.has(loan.status))) return errorResponse(res, 409, 'ITEM_IN_USE', 'This item has an active request and cannot be deleted.');
  store.items.splice(index, 1);
  saveStore();
  audit('item.deleted', `Inventory item deleted: ${item.name}`, req, req.authenticated.user.id, { itemId: item.id });
  res.json({ ok: true });
});

app.get('/api/loans', requireAuth, (req, res) => {
  const viewer = req.authenticated.user;
  const loans = store.loans.filter((loan) => viewer.role === 'admin' || loan.userId === viewer.id).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)).map((loan) => loanForClient(loan, viewer));
  res.json({ loans });
});

app.post('/api/loans', requireAuth, requireCsrf, (req, res) => {
  const validated = validateLoan(req.body);
  if (Object.keys(validated.fields).length) return errorResponse(res, 422, 'VALIDATION_ERROR', 'Check the highlighted fields.', validated.fields);
  const item = store.items.find((candidate) => candidate.id === validated.value.itemId);
  if (!item) return errorResponse(res, 404, 'NOT_FOUND', 'That item no longer exists.');
  if (!item.available) return errorResponse(res, 409, 'ITEM_UNAVAILABLE', 'That item is currently reserved.');
  const duplicate = store.loans.some((loan) => loan.itemId === item.id && loan.userId === req.authenticated.user.id && activeLoanStatuses.has(loan.status));
  if (duplicate) return errorResponse(res, 409, 'DUPLICATE_REQUEST', 'You already have an active request for this item.');
  const loan = { id: id('loan'), itemId: item.id, userId: req.authenticated.user.id, status: 'pending', notes: validated.value.notes, dueDate: validated.value.dueDate, requestedAt: now(), returnedAt: null };
  store.loans.unshift(loan);
  saveStore();
  audit('loan.requested', `Borrow request created for ${item.name}`, req, req.authenticated.user.id, { loanId: loan.id, itemId: item.id });
  res.status(201).json({ loan: loanForClient(loan, req.authenticated.user) });
});

app.patch('/api/loans/:loanId/status', requireAuth, requireCsrf, (req, res) => {
  const loan = store.loans.find((candidate) => candidate.id === req.params.loanId);
  if (!loan) return errorResponse(res, 404, 'NOT_FOUND', 'Loan not found.');
  const viewer = req.authenticated.user;
  const desired = clean(req.body.status, 20).toLowerCase();
  if (!allowedLoanStatuses.has(desired)) return errorResponse(res, 422, 'VALIDATION_ERROR', 'Unsupported loan status.');
  const isOwner = loan.userId === viewer.id;
  const isAdmin = viewer.role === 'admin';
  if (!isOwner && !isAdmin) {
    audit('security.ownership_rejected', 'Loan ownership check blocked a mutation', req, viewer.id, { loanId: loan.id });
    return errorResponse(res, 403, 'FORBIDDEN', 'You can only update your own loans.');
  }
  if (!isAdmin && desired !== 'returned') return errorResponse(res, 403, 'FORBIDDEN', 'Standard users can only return an approved loan.');
  if (!isAdmin && !['approved', 'borrowed'].includes(loan.status)) return errorResponse(res, 409, 'INVALID_TRANSITION', 'Only approved loans can be returned.');
  if (isAdmin && desired === 'approved' && store.loans.some((candidate) => candidate.itemId === loan.itemId && candidate.id !== loan.id && reservedLoanStatuses.has(candidate.status))) return errorResponse(res, 409, 'ITEM_UNAVAILABLE', 'Another approved loan already reserves this item.');
  if (desired === 'returned' && loan.status === 'returned') return res.json({ loan: loanForClient(loan, viewer) });
  loan.status = desired;
  if (desired === 'returned') loan.returnedAt = now();
  if (desired === 'rejected') loan.returnedAt = null;
  refreshAvailability(loan.itemId);
  saveStore();
  audit('loan.status_changed', `Loan ${loan.id} changed to ${desired}`, req, viewer.id, { loanId: loan.id, status: desired });
  res.json({ loan: loanForClient(loan, viewer) });
});

app.get('/api/admin/summary', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ summary: { items: store.items.length, available: store.items.filter((item) => item.available).length, pending: store.loans.filter((loan) => loan.status === 'pending').length, activeLoans: store.loans.filter((loan) => reservedLoanStatuses.has(loan.status)).length, users: store.users.length, auditEvents: store.auditLog.length } });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => res.json({ users: store.users.map(safeUser) }));

app.patch('/api/admin/users/:userId/role', requireAuth, requireRole('admin'), requireCsrf, (req, res) => {
  const target = store.users.find((candidate) => candidate.id === req.params.userId);
  if (!target) return errorResponse(res, 404, 'NOT_FOUND', 'User not found.');
  const role = clean(req.body.role, 20).toLowerCase();
  if (!['admin', 'user'].includes(role)) return errorResponse(res, 422, 'VALIDATION_ERROR', 'Role must be admin or user.');
  if (target.id === req.authenticated.user.id && role !== 'admin') return errorResponse(res, 409, 'SELF_LOCKOUT', 'You cannot remove your own admin role.');
  target.role = role;
  saveStore();
  audit('user.role_changed', `Role changed for ${target.email} to ${role}`, req, req.authenticated.user.id, { targetUserId: target.id, role });
  res.json({ user: safeUser(target) });
});

app.get('/api/admin/audit', requireAuth, requireRole('admin'), (req, res) => res.json({ events: store.auditLog.slice(0, 80) }));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return errorResponse(res, 404, 'NOT_FOUND', 'API route not found.');
  next();
});

app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((error, req, res, _next) => {
  console.error(error);
  if (req.path.startsWith('/api/')) return errorResponse(res, 500, 'SERVER_ERROR', 'Something went wrong. Check the server log.');
  res.status(500).send('Borrowly server error');
});

app.listen(PORT, '0.0.0.0', () => console.log(`Borrowly listening on http://0.0.0.0:${PORT}`));
