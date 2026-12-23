// Central API Service Client for RBI Circular Intelligence Platform

const API_BASE = '/api';
export const AUTH_EXPIRED_EVENT = 'rbi:auth-expired';

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    ...options,
  });

  if (res.status === 401) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }
    const err = new Error('Session expired. Please log in again.');
    err.status = 401;
    throw err;
  }

  if (!res.ok) {
    let message = `Request failed (HTTP ${res.status})`;
    try {
      const data = await res.json();
      if (data && data.error) message = data.error;
    } catch {
      // Non-JSON error body
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export async function fetchStats() {
  return apiFetch('/stats');
}

export async function fetchBridgeAgentStatus() {
  return apiFetch('/bridge-agent-status');
}

export async function fetchWatcherStatus() {
  return apiFetch('/watcher-status');
}

export async function fetchCirculars() {
  return apiFetch('/circulars');
}

export async function fetchCircular(id) {
  return apiFetch(`/circular/${id}`);
}

export async function fetchSummary(id) {
  return apiFetch(`/summary/${id}`);
}

export async function triggerRefresh() {
  return apiFetch('/refresh', { method: 'POST' });
}

export async function askRBIAssistant(query) {
  return apiFetch('/ask-rbi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
}

export async function fetchDeadlines() {
  return apiFetch('/deadlines');
}

export async function fetchDifferences() {
  return apiFetch('/diffs');
}

export async function triggerBridgeRetry() {
  return apiFetch('/bridge-retry', { method: 'POST' });
}
