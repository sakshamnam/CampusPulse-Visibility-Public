const API_BASE =
  window.location.protocol.startsWith('http') && window.location.port === '5001'
    ? '/api'
    : 'http://localhost:5001/api';

const VIEW_META = {
  dashboard: {
    title: 'Campus Dashboard',
    subtitle: 'Real-time overview of campus announcements, events, items & issues',
  },
  announcements: {
    title: 'Announcements',
    subtitle: 'Official campus notices, academic circulars & AI-ready digests',
  },
  events: {
    title: 'Campus Events',
    subtitle: 'Discover upcoming events and register with duplicate prevention',
  },
  'lost-found': {
    title: 'Lost & Found',
    subtitle: 'Report missing belongings or list items found across campus',
  },
  issues: {
    title: 'Report an Issue',
    subtitle: 'Submit campus complaints and monitor resolution status',
  },
  ai: {
    title: 'AI Announcement Summarizer',
    subtitle: 'Powered securely by Google Gemini on the CampusPulse backend',
  },
};

const state = {
  activeView: 'dashboard',
  health: null,
  announcements: [],
  events: [],
  lostFound: [],
  issues: [],
  lfFilter: 'all',
  lastSummary: '',
};

/* ---------- Utilities ---------- */

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(dateStr, withTime = false) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'N/A';
  const opts = withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' };
  return d.toLocaleString(undefined, opts);
}

async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  let res;
  try {
    res = await fetch(url, config);
  } catch (networkErr) {
    throw new Error('Cannot reach backend server on port 5001. Is backend/server.js running?');
  }

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 4200);
}

function setButtonLoading(btn, isLoading, loadingText) {
  if (!btn) return;
  if (isLoading) {
    btn.dataset.originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = loadingText;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalHtml) {
      btn.innerHTML = btn.dataset.originalHtml;
    }
  }
}

function renderEmptyState(container, title, subtitle) {
  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">◇</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(subtitle)}</p>
    </div>
  `;
}

function renderErrorState(container, message) {
  container.innerHTML = `
    <div class="inline-alert alert-error">
      <strong>Unable to load data:</strong> ${escapeHtml(message)}
    </div>
  `;
}

/* ---------- Navigation ---------- */

function switchView(viewName) {
  if (!VIEW_META[viewName]) viewName = 'dashboard';
  state.activeView = viewName;

  document.querySelectorAll('.view').forEach((el) => {
    el.classList.toggle('active', el.id === `view-${viewName}`);
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  document.getElementById('pageTitle').textContent = VIEW_META[viewName].title;
  document.getElementById('pageSubtitle').textContent = VIEW_META[viewName].subtitle;

  closeMobileSidebar();

  if (viewName === 'dashboard') loadDashboard();
  if (viewName === 'announcements') loadAnnouncements();
  if (viewName === 'events') loadEvents();
  if (viewName === 'lost-found') loadLostFound();
  if (viewName === 'issues') loadIssues();
  if (viewName === 'ai') syncAiViewStatus();
}

function openMobileSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarOverlay').classList.add('open');
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}

/* ---------- Health Check ---------- */

async function checkHealth() {
  const apiEl = document.getElementById('healthApiStatus');
  const dbEl = document.getElementById('healthDbStatus');
  const aiEl = document.getElementById('healthAiStatus');
  const banner = document.getElementById('connectionBanner');

  try {
    const health = await apiRequest('/health');
    state.health = health;

    apiEl.className = 'status-dot status-ok';
    apiEl.textContent = 'Online';

    if (health.database?.connected) {
      dbEl.className = 'status-dot status-ok';
      dbEl.textContent = 'Connected';
      banner.classList.add('hidden');
      banner.innerHTML = '';
    } else {
      dbEl.className = 'status-dot status-warn';
      dbEl.textContent = health.database?.status === 'not_configured' ? 'Not Set' : 'Offline';
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <strong>MongoDB is not connected (${escapeHtml(health.database?.status || 'disconnected')}).</strong>
        Add your MongoDB Atlas connection string to <code>backend/.env</code> as <code>MONGO_URI</code> and restart the backend server to persist and load real records.
      `;
    }

    if (health.ai?.configured) {
      aiEl.className = 'status-dot status-ok';
      aiEl.textContent = 'Ready';
    } else {
      aiEl.className = 'status-dot status-warn';
      aiEl.textContent = 'Key Missing';
    }
  } catch (err) {
    state.health = null;
    apiEl.className = 'status-dot status-err';
    apiEl.textContent = 'Offline';
    dbEl.className = 'status-dot status-err';
    dbEl.textContent = 'Unavailable';
    aiEl.className = 'status-dot status-err';
    aiEl.textContent = 'Unavailable';

    banner.classList.remove('hidden');
    banner.innerHTML = `
      <strong>Backend Offline:</strong> ${escapeHtml(err.message)} Run <code>npm start</code> inside <code>backend/</code> on port <code>5001</code>.
    `;
  }

  syncAiViewStatus();
}

function syncAiViewStatus() {
  const pill = document.getElementById('aiViewStatusPill');
  const alertBox = document.getElementById('aiConfigAlert');
  if (!pill || !alertBox) return;

  if (!state.health) {
    pill.className = 'badge badge-rose';
    pill.textContent = 'Backend Offline';
    alertBox.classList.remove('hidden');
    alertBox.innerHTML =
      'Backend server is unreachable on port 5001. Start the server before generating summaries.';
    return;
  }

  if (state.health.ai?.configured) {
    pill.className = 'badge badge-emerald';
    pill.textContent = `Gemini Ready (${state.health.ai.model || 'gemini-3.8-flash'})`;
    alertBox.classList.add('hidden');
    alertBox.innerHTML = '';
  } else {
    pill.className = 'badge badge-amber';
    pill.textContent = 'GEMINI_API_KEY Missing';
    alertBox.classList.remove('hidden');
    alertBox.innerHTML = `
      <strong>Gemini AI is not configured:</strong> Set <code>GEMINI_API_KEY</code> in <code>backend/.env</code> and restart the backend server. No simulated summaries will be shown.
    `;
  }
}

/* ---------- Dashboard ---------- */

async function loadDashboard() {
  const annList = document.getElementById('dashboardAnnouncementsList');
  const evtList = document.getElementById('dashboardEventsList');

  try {
    const data = await apiRequest('/dashboard');
    const c = data.counts || {};

    document.getElementById('statAnnouncements').textContent = c.announcements ?? 0;
    document.getElementById('statEvents').textContent = c.upcomingEvents ?? 0;
    document.getElementById('statEventsMeta').textContent = `Total registrations: ${c.registrations ?? 0}`;
    document.getElementById('statLostFound').textContent = c.openLostFound ?? 0;
    document.getElementById('statLostFoundMeta').textContent = `Total items logged: ${c.lostFound ?? 0}`;
    document.getElementById('statIssues').textContent = c.openIssues ?? 0;
    document.getElementById('statIssuesMeta').textContent = `Total reports: ${c.issues ?? 0}`;

    document.getElementById('navBadgeAnnouncements').textContent = c.announcements ?? 0;
    document.getElementById('navBadgeEvents').textContent = c.events ?? 0;
    document.getElementById('navBadgeLostFound').textContent = c.openLostFound ?? 0;
    document.getElementById('navBadgeIssues').textContent = c.openIssues ?? 0;

    if (!data.recentAnnouncements || data.recentAnnouncements.length === 0) {
      renderEmptyState(
        annList,
        'No announcements yet',
        'Publish your first campus announcement to see it here.'
      );
    } else {
      annList.innerHTML = data.recentAnnouncements
        .map(
          (ann) => `
          <article class="item-card">
            <div class="item-card-top">
              <h3 class="item-title">${escapeHtml(ann.title)}</h3>
              <span class="badge badge-indigo">${escapeHtml(ann.category)}</span>
            </div>
            <p class="item-desc">${escapeHtml(
              ann.description.length > 150
                ? `${ann.description.slice(0, 150)}...`
                : ann.description
            )}</p>
            <div class="item-footer">
              <span class="item-meta">${escapeHtml(formatDate(ann.date || ann.createdAt))}</span>
              <button class="btn btn-secondary btn-sm" data-summarize-title="${escapeHtml(
                ann.title
              )}" data-summarize-text="${escapeHtml(ann.description)}">
                ✦ AI Summarize
              </button>
            </div>
          </article>
        `
        )
        .join('');
    }

    if (!data.upcomingEvents || data.upcomingEvents.length === 0) {
      renderEmptyState(
        evtList,
        'No upcoming events',
        'Create a campus event so students can register.'
      );
    } else {
      evtList.innerHTML = data.upcomingEvents
        .map(
          (ev) => `
          <article class="item-card">
            <div class="item-card-top">
              <h3 class="item-title">${escapeHtml(ev.title)}</h3>
              <span class="badge badge-cyan">${ev.registrationCount || 0} registered</span>
            </div>
            <div class="item-meta" style="margin-bottom: 10px;">
              <span>📍 ${escapeHtml(ev.venue)}</span>
              <span>🗓 ${escapeHtml(formatDate(ev.date, true))}</span>
            </div>
            <div class="item-footer">
              <span class="item-meta">By ${escapeHtml(ev.organizer || 'Campus Events')}</span>
              <button class="btn btn-primary btn-sm" data-register-event-id="${escapeHtml(
                ev._id
              )}" data-register-event-title="${escapeHtml(ev.title)}">
                Register
              </button>
            </div>
          </article>
        `
        )
        .join('');
    }
  } catch (err) {
    document.getElementById('statAnnouncements').textContent = '—';
    document.getElementById('statEvents').textContent = '—';
    document.getElementById('statLostFound').textContent = '—';
    document.getElementById('statIssues').textContent = '—';
    renderErrorState(annList, err.message);
    renderErrorState(evtList, err.message);
  }
}

/* ---------- Announcements ---------- */

async function loadAnnouncements() {
  const container = document.getElementById('announcementsList');
  const category = document.getElementById('annCategoryFilter').value;
  const search = document.getElementById('annSearchInput').value.trim();

  const params = new URLSearchParams();
  if (category && category !== 'All') params.set('category', category);
  if (search) params.set('search', search);

  try {
    const query = params.toString() ? `?${params.toString()}` : '';
    const data = await apiRequest(`/announcements${query}`);
    state.announcements = data.announcements || [];
    populateAiAnnouncementPicker();

    if (state.announcements.length === 0) {
      renderEmptyState(
        container,
        'No matching announcements',
        'Publish a new announcement or clear your search filters.'
      );
      return;
    }

    container.innerHTML = state.announcements
      .map(
        (ann) => `
        <article class="item-card">
          <div class="item-card-top">
            <h3 class="item-title">${escapeHtml(ann.title)}</h3>
            <span class="badge badge-indigo">${escapeHtml(ann.category)}</span>
          </div>
          <p class="item-desc">${escapeHtml(ann.description)}</p>
          <div class="item-meta">
            <span>👤 ${escapeHtml(ann.author || 'Campus Admin')}</span>
            <span>🗓 ${escapeHtml(formatDate(ann.date || ann.createdAt, true))}</span>
          </div>
          <div class="item-footer">
            <button class="btn btn-secondary btn-sm" data-summarize-title="${escapeHtml(
              ann.title
            )}" data-summarize-text="${escapeHtml(ann.description)}">
              ✦ Summarize with Gemini
            </button>
            <button class="btn btn-danger-ghost btn-sm" data-delete-announcement="${escapeHtml(
              ann._id
            )}">
              Delete
            </button>
          </div>
        </article>
      `
      )
      .join('');
  } catch (err) {
    renderErrorState(container, err.message);
  }
}

function populateAiAnnouncementPicker() {
  const picker = document.getElementById('aiAnnouncementPicker');
  if (!picker) return;
  const current = picker.value;
  picker.innerHTML =
    '<option value="">— Paste custom text or pick an announcement —</option>' +
    state.announcements
      .map(
        (ann) =>
          `<option value="${escapeHtml(ann._id)}">${escapeHtml(ann.title)} (${escapeHtml(
            ann.category
          )})</option>`
      )
      .join('');
  if (current) picker.value = current;
}

async function handleCreateAnnouncement(e) {
  e.preventDefault();
  const btn = document.getElementById('annSubmitBtn');
  const title = document.getElementById('annTitle').value.trim();
  const category = document.getElementById('annCategory').value;
  const author = document.getElementById('annAuthor').value.trim();
  const description = document.getElementById('annDescription').value.trim();

  if (title.length < 3) {
    return showToast('Announcement title must be at least 3 characters.', 'error');
  }
  if (description.length < 10) {
    return showToast('Announcement description must be at least 10 characters.', 'error');
  }

  setButtonLoading(btn, true, 'Publishing...');
  try {
    await apiRequest('/announcements', {
      method: 'POST',
      body: JSON.stringify({ title, category, author, description }),
    });
    e.target.reset();
    showToast('Announcement published to MongoDB.');
    await Promise.all([loadAnnouncements(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function handleDeleteAnnouncement(id) {
  try {
    await apiRequest(`/announcements/${id}`, { method: 'DELETE' });
    showToast('Announcement deleted.');
    await Promise.all([loadAnnouncements(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ---------- Campus Events ---------- */

async function loadEvents() {
  const container = document.getElementById('eventsList');
  try {
    const data = await apiRequest('/events');
    state.events = data.events || [];

    if (state.events.length === 0) {
      renderEmptyState(
        container,
        'No campus events scheduled',
        'Create the first event using the form on the left.'
      );
      return;
    }

    container.innerHTML = state.events
      .map((ev) => {
        const capacityLabel = ev.capacity ? ` / ${ev.capacity}` : '';
        return `
          <article class="item-card">
            <div class="item-card-top">
              <h3 class="item-title">${escapeHtml(ev.title)}</h3>
              <span class="badge badge-cyan">${ev.registrationCount || 0}${capacityLabel} registered</span>
            </div>
            <div class="item-meta" style="margin-bottom: 10px;">
              <span>📍 ${escapeHtml(ev.venue)}</span>
              <span>🗓 ${escapeHtml(formatDate(ev.date, true))}</span>
            </div>
            <p class="item-desc">${escapeHtml(ev.description)}</p>
            <div class="item-meta">
              <span>🎯 ${escapeHtml(ev.organizer || 'Campus Events Committee')}</span>
            </div>
            <div class="item-footer">
              <button class="btn btn-ghost btn-sm" data-view-attendees="${escapeHtml(ev._id)}">
                View Attendees
              </button>
              <button class="btn btn-primary btn-sm" data-register-event-id="${escapeHtml(
                ev._id
              )}" data-register-event-title="${escapeHtml(ev.title)}">
                Register Now
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  } catch (err) {
    renderErrorState(container, err.message);
  }
}

async function handleCreateEvent(e) {
  e.preventDefault();
  const btn = document.getElementById('eventSubmitBtn');
  const title = document.getElementById('eventTitle').value.trim();
  const venue = document.getElementById('eventVenue').value.trim();
  const date = document.getElementById('eventDate').value;
  const capacity = document.getElementById('eventCapacity').value;
  const organizer = document.getElementById('eventOrganizer').value.trim();
  const description = document.getElementById('eventDescription').value.trim();

  if (title.length < 3 || venue.length < 2 || !date || description.length < 10) {
    return showToast('Please complete all required event fields (description min 10 chars).', 'error');
  }

  setButtonLoading(btn, true, 'Creating Event...');
  try {
    await apiRequest('/events', {
      method: 'POST',
      body: JSON.stringify({
        title,
        venue,
        date,
        capacity: capacity ? Number(capacity) : null,
        organizer,
        description,
      }),
    });
    e.target.reset();
    showToast('Campus event created.');
    await Promise.all([loadEvents(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}

function openRegisterModal(eventId, eventTitle) {
  document.getElementById('registerEventId').value = eventId;
  document.getElementById('registerModalEventName').textContent = eventTitle;
  document.getElementById('registerForm').reset();
  document.getElementById('registerEventId').value = eventId;
  const errBox = document.getElementById('registerErrorBox');
  errBox.classList.add('hidden');
  errBox.textContent = '';
  document.getElementById('registerModal').classList.remove('hidden');
}

async function handleRegisterEvent(e) {
  e.preventDefault();
  const btn = document.getElementById('regSubmitBtn');
  const errBox = document.getElementById('registerErrorBox');
  const eventId = document.getElementById('registerEventId').value;
  const studentName = document.getElementById('regStudentName').value.trim();
  const studentEmail = document.getElementById('regStudentEmail').value.trim();
  const studentId = document.getElementById('regStudentId').value.trim();

  errBox.classList.add('hidden');
  setButtonLoading(btn, true, 'Registering...');
  try {
    const res = await apiRequest(`/events/${eventId}/register`, {
      method: 'POST',
      body: JSON.stringify({ studentName, studentEmail, studentId }),
    });
    document.getElementById('registerModal').classList.add('hidden');
    showToast(res.message || 'Registration confirmed!');
    await Promise.all([loadEvents(), loadDashboard()]);
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function openAttendeesModal(eventId) {
  const modal = document.getElementById('attendeesModal');
  const body = document.getElementById('attendeesModalBody');
  const subtitle = document.getElementById('attendeesModalSubtitle');

  modal.classList.remove('hidden');
  body.innerHTML = '<div class="loading-state">Loading registered students...</div>';
  subtitle.textContent = '';

  try {
    const data = await apiRequest(`/events/${eventId}/registrations`);
    subtitle.textContent = `${data.eventTitle} • ${data.count} registered`;
    if (!data.registrations || data.registrations.length === 0) {
      renderEmptyState(body, 'No registrations yet', 'Be the first student to register!');
      return;
    }
    body.innerHTML = data.registrations
      .map(
        (r) => `
        <div class="attendee-row">
          <div>
            <strong>${escapeHtml(r.studentName)}</strong>
            <div style="color: var(--text-secondary); font-size: 0.78rem;">${escapeHtml(
              r.studentEmail
            )}</div>
          </div>
          <span class="badge badge-neutral">${escapeHtml(r.studentId || 'Student')}</span>
        </div>
      `
      )
      .join('');
  } catch (err) {
    renderErrorState(body, err.message);
  }
}

/* ---------- Lost & Found ---------- */

async function loadLostFound() {
  const container = document.getElementById('lostFoundList');
  const params = new URLSearchParams();
  if (state.lfFilter === 'lost' || state.lfFilter === 'found') {
    params.set('type', state.lfFilter);
  } else if (state.lfFilter === 'resolved') {
    params.set('status', 'resolved');
  }

  try {
    const query = params.toString() ? `?${params.toString()}` : '';
    const data = await apiRequest(`/lost-found${query}`);
    state.lostFound = data.items || [];

    if (state.lostFound.length === 0) {
      renderEmptyState(
        container,
        'No items in this view',
        'Submit a lost or found item report to help the campus community.'
      );
      return;
    }

    container.innerHTML = state.lostFound
      .map((item) => {
        const isLost = item.type === 'lost';
        const isResolved = item.status === 'resolved';
        const nextStatus = isResolved ? 'open' : 'resolved';
        return `
          <article class="item-card">
            <div class="item-card-top">
              <h3 class="item-title">${escapeHtml(item.itemName)}</h3>
              <div style="display:flex; gap:6px;">
                <span class="badge ${isLost ? 'badge-amber' : 'badge-cyan'}">${
                  isLost ? 'LOST' : 'FOUND'
                }</span>
                <span class="badge ${isResolved ? 'badge-emerald' : 'badge-neutral'}">${
                  isResolved ? 'Resolved' : 'Open'
                }</span>
              </div>
            </div>
            <p class="item-desc">${escapeHtml(item.description)}</p>
            <div class="item-meta">
              <span>📍 ${escapeHtml(item.location)}</span>
              <span>📞 ${escapeHtml(item.contactDetails)}</span>
              <span>🗓 ${escapeHtml(formatDate(item.createdAt))}</span>
            </div>
            <div class="item-footer">
              <span class="item-meta">${isResolved ? 'Item reunited/closed' : 'Active listing'}</span>
              <button class="btn btn-ghost btn-sm" data-lf-id="${escapeHtml(
                item._id
              )}" data-lf-next-status="${nextStatus}">
                ${isResolved ? 'Reopen' : 'Mark Resolved'}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  } catch (err) {
    renderErrorState(container, err.message);
  }
}

async function handleCreateLostFound(e) {
  e.preventDefault();
  const btn = document.getElementById('lfSubmitBtn');
  const type = document.querySelector('input[name="lfType"]:checked')?.value || 'lost';
  const itemName = document.getElementById('lfItemName').value.trim();
  const location = document.getElementById('lfLocation').value.trim();
  const contactDetails = document.getElementById('lfContact').value.trim();
  const description = document.getElementById('lfDescription').value.trim();

  if (itemName.length < 2 || location.length < 2 || contactDetails.length < 3 || description.length < 5) {
    return showToast('Please fill out all Lost & Found fields.', 'error');
  }

  setButtonLoading(btn, true, 'Submitting...');
  try {
    await apiRequest('/lost-found', {
      method: 'POST',
      body: JSON.stringify({ type, itemName, location, contactDetails, description }),
    });
    e.target.reset();
    showToast('Lost & Found report saved.');
    await Promise.all([loadLostFound(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function handleToggleLostFoundStatus(id, nextStatus) {
  try {
    await apiRequest(`/lost-found/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    showToast(`Marked as ${nextStatus}.`);
    await Promise.all([loadLostFound(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ---------- Report an Issue ---------- */

async function loadIssues() {
  const container = document.getElementById('issuesList');
  const statusFilter = document.getElementById('issueStatusFilter').value;
  const query = statusFilter && statusFilter !== 'All' ? `?status=${encodeURIComponent(statusFilter)}` : '';

  try {
    const data = await apiRequest(`/issues${query}`);
    state.issues = data.issues || [];

    if (state.issues.length === 0) {
      renderEmptyState(
        container,
        'No campus issues found',
        'No complaints match the current filter.'
      );
      return;
    }

    container.innerHTML = state.issues
      .map((issue) => {
        const badgeClass =
          issue.status === 'Resolved'
            ? 'badge-emerald'
            : issue.status === 'In Progress'
            ? 'badge-amber'
            : 'badge-rose';

        return `
          <article class="item-card">
            <div class="item-card-top">
              <h3 class="item-title">${escapeHtml(issue.category)} — ${escapeHtml(issue.location)}</h3>
              <span class="badge ${badgeClass}">${escapeHtml(issue.status)}</span>
            </div>
            <p class="item-desc">${escapeHtml(issue.description)}</p>
            <div class="item-meta">
              <span>👤 ${escapeHtml(issue.reporterName || 'Anonymous Student')}</span>
              <span>🗓 ${escapeHtml(formatDate(issue.createdAt, true))}</span>
            </div>
            <div class="item-footer">
              <span class="item-meta">Update Status:</span>
              <select class="status-select" data-issue-status-id="${escapeHtml(issue._id)}" aria-label="Change issue status">
                <option value="Open" ${issue.status === 'Open' ? 'selected' : ''}>Open</option>
                <option value="In Progress" ${issue.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                <option value="Resolved" ${issue.status === 'Resolved' ? 'selected' : ''}>Resolved</option>
              </select>
            </div>
          </article>
        `;
      })
      .join('');
  } catch (err) {
    renderErrorState(container, err.message);
  }
}

async function handleCreateIssue(e) {
  e.preventDefault();
  const btn = document.getElementById('issueSubmitBtn');
  const category = document.getElementById('issueCategory').value;
  const location = document.getElementById('issueLocation').value.trim();
  const reporterName = document.getElementById('issueReporter').value.trim();
  const description = document.getElementById('issueDescription').value.trim();

  if (location.length < 2 || description.length < 10) {
    return showToast('Provide a valid location and description (min 10 characters).', 'error');
  }

  setButtonLoading(btn, true, 'Submitting...');
  try {
    await apiRequest('/issues', {
      method: 'POST',
      body: JSON.stringify({ category, location, reporterName, description }),
    });
    e.target.reset();
    showToast('Campus issue submitted.');
    await Promise.all([loadIssues(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}

async function handleUpdateIssueStatus(id, status) {
  try {
    await apiRequest(`/issues/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast(`Issue marked as ${status}.`);
    await Promise.all([loadIssues(), loadDashboard()]);
  } catch (err) {
    showToast(err.message, 'error');
    loadIssues();
  }
}

/* ---------- Gemini AI Summarizer ---------- */

async function summarizeText(title, text) {
  const btn = document.getElementById('aiSubmitBtn');
  const resultBox = document.getElementById('aiResultBox');
  const copyBtn = document.getElementById('copySummaryBtn');

  if (!text || text.trim().length < 20) {
    showToast('Enter at least 20 characters of announcement text to summarize.', 'error');
    return;
  }

  copyBtn.classList.add('hidden');
  setButtonLoading(btn, true, 'Summarizing...');
  resultBox.innerHTML = '<div class="loading-state">Calling Gemini AI securely via backend...</div>';

  try {
    const data = await apiRequest('/ai/summarize', {
      method: 'POST',
      body: JSON.stringify({ title, text }),
    });

    state.lastSummary = data.summary;
    copyBtn.classList.remove('hidden');
    resultBox.innerHTML = `
      <div class="ai-meta-bar">
        <span>✦ Gemini Summary</span>
        <span>Model: ${escapeHtml(data.model || 'gemini-3.8-flash')}</span>
      </div>
      <div class="ai-summary-text">${escapeHtml(data.summary)}</div>
    `;
  } catch (err) {
    state.lastSummary = '';
    resultBox.innerHTML = `
      <div class="inline-alert ${err.status === 503 ? '' : 'alert-error'}">
        <strong>AI Summarizer Unavailable:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  } finally {
    setButtonLoading(btn, false);
  }
}

function sendAnnouncementToAi(title, text) {
  switchView('ai');
  document.getElementById('aiTitleInput').value = title || '';
  document.getElementById('aiTextInput').value = text || '';
  summarizeText(title, text);
}

/* ---------- Event Listeners & Boot ---------- */

function bindEvents() {
  // Sidebar navigation
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Quick goto buttons / KPI cards
  document.addEventListener('click', (e) => {
    const gotoEl = e.target.closest('[data-goto]');
    if (gotoEl) {
      switchView(gotoEl.dataset.goto);
      return;
    }

    const summarizeBtn = e.target.closest('[data-summarize-text]');
    if (summarizeBtn) {
      sendAnnouncementToAi(
        summarizeBtn.dataset.summarizeTitle,
        summarizeBtn.dataset.summarizeText
      );
      return;
    }

    const delAnnBtn = e.target.closest('[data-delete-announcement]');
    if (delAnnBtn) {
      handleDeleteAnnouncement(delAnnBtn.dataset.deleteAnnouncement);
      return;
    }

    const regBtn = e.target.closest('[data-register-event-id]');
    if (regBtn) {
      openRegisterModal(regBtn.dataset.registerEventId, regBtn.dataset.registerEventTitle);
      return;
    }

    const attendeesBtn = e.target.closest('[data-view-attendees]');
    if (attendeesBtn) {
      openAttendeesModal(attendeesBtn.dataset.viewAttendees);
      return;
    }

    const lfToggleBtn = e.target.closest('[data-lf-id]');
    if (lfToggleBtn) {
      handleToggleLostFoundStatus(lfToggleBtn.dataset.lfId, lfToggleBtn.dataset.lfNextStatus);
      return;
    }

    const closeModalTrigger = e.target.closest('[data-close-modal]');
    if (closeModalTrigger) {
      document.getElementById(closeModalTrigger.dataset.closeModal)?.classList.add('hidden');
    }
  });

  // Issue status dropdown changes
  document.addEventListener('change', (e) => {
    const issueSelect = e.target.closest('[data-issue-status-id]');
    if (issueSelect) {
      handleUpdateIssueStatus(issueSelect.dataset.issueStatusId, issueSelect.value);
    }
  });

  // Mobile sidebar toggles
  document.getElementById('openSidebarBtn').addEventListener('click', openMobileSidebar);
  document.getElementById('closeSidebarBtn').addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebarOverlay').addEventListener('click', closeMobileSidebar);

  // Refresh buttons
  document.getElementById('refreshHealthBtn').addEventListener('click', checkHealth);
  document.getElementById('globalRefreshBtn').addEventListener('click', async () => {
    await checkHealth();
    switchView(state.activeView);
    showToast('Synced with CampusPulse backend.');
  });

  // Forms
  document.getElementById('announcementForm').addEventListener('submit', handleCreateAnnouncement);
  document.getElementById('eventForm').addEventListener('submit', handleCreateEvent);
  document.getElementById('registerForm').addEventListener('submit', handleRegisterEvent);
  document.getElementById('lostFoundForm').addEventListener('submit', handleCreateLostFound);
  document.getElementById('issueForm').addEventListener('submit', handleCreateIssue);

  // Announcement filters
  let searchTimer;
  document.getElementById('annSearchInput').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadAnnouncements, 260);
  });
  document.getElementById('annCategoryFilter').addEventListener('change', loadAnnouncements);

  // Lost & Found filter tabs
  document.getElementById('lfFilterTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-lf-filter]');
    if (!tab) return;
    state.lfFilter = tab.dataset.lfFilter;
    document.querySelectorAll('#lfFilterTabs .pill-tab').forEach((t) => {
      t.classList.toggle('active', t === tab);
    });
    loadLostFound();
  });

  // Issue filter
  document.getElementById('issueStatusFilter').addEventListener('change', loadIssues);

  // AI Form
  document.getElementById('aiAnnouncementPicker').addEventListener('change', (e) => {
    const selected = state.announcements.find((a) => a._id === e.target.value);
    if (selected) {
      document.getElementById('aiTitleInput').value = selected.title;
      document.getElementById('aiTextInput').value = selected.description;
    }
  });

  document.getElementById('aiForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('aiTitleInput').value.trim();
    const text = document.getElementById('aiTextInput').value.trim();
    summarizeText(title, text);
  });

  document.getElementById('aiClearBtn').addEventListener('click', () => {
    document.getElementById('aiAnnouncementPicker').value = '';
    document.getElementById('aiTitleInput').value = '';
    document.getElementById('aiTextInput').value = '';
    document.getElementById('copySummaryBtn').classList.add('hidden');
    state.lastSummary = '';
    document.getElementById('aiResultBox').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✦</div>
        <h3>Ready to Summarize</h3>
        <p>Paste an announcement on the left or click "AI Summarize" on any notice to generate a concise summary.</p>
      </div>
    `;
  });

  document.getElementById('copySummaryBtn').addEventListener('click', async () => {
    if (!state.lastSummary) return;
    try {
      await navigator.clipboard.writeText(state.lastSummary);
      showToast('Summary copied to clipboard.');
    } catch {
      showToast('Unable to copy automatically. Select and copy manually.', 'error');
    }
  });
}

async function init() {
  bindEvents();
  await checkHealth();
  await loadDashboard();
  // Preload announcements silently so the AI picker is populated immediately
  apiRequest('/announcements')
    .then((d) => {
      state.announcements = d.announcements || [];
      populateAiAnnouncementPicker();
    })
    .catch(() => {});
}

document.addEventListener('DOMContentLoaded', init);
