// Temporary owner preview for the tornado formula and displacement calculator.
// Set this to false when these tools are ready to appear publicly again.
export const OWNER_ONLY_PREVIEW_ENABLED = true;
const OWNER_EMAIL = 'lazerbuffalo1431@gmail.com';

export async function verifyOwnerToolAccess(client) {
  try {
    const sessionResult = await client.auth.getSession();
    if (sessionResult.error || !sessionResult.data?.session) return false;
    // Verify the signed-in user with Auth; local session/profile fields alone
    // must never reveal owner tools.
    const { data, error } = await client.auth.getUser();
    const user = data?.user;
    if (error || !user?.id) return false;
    try {
      const result = await client.rpc('utwx_is_owner', { check_user_id: user.id });
      if (!result.error) return result.data === true;
    } catch {}
    // Match the existing site's fallback when the owner RPC is unavailable.
    return String(user.email || '').trim().toLowerCase() === OWNER_EMAIL;
  } catch {
    return false;
  }
}

export function createOwnerToolGate(client, apply, defer = callback => setTimeout(callback, 0)) {
  let revision = 0;
  async function refresh() {
    const current = ++revision;
    apply('checking');
    const allowed = await verifyOwnerToolAccess(client);
    if (current === revision) apply(allowed ? 'allowed' : 'denied');
    return allowed;
  }
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    // Revoke immediately, including when an older owner request is in flight.
    revision += 1;
    apply(session ? 'checking' : 'denied');
    // Auth callbacks must not await another Auth call while its lock is held.
    if (session) defer(refresh);
  });
  return { refresh, stop() { revision += 1; data?.subscription?.unsubscribe(); } };
}

function applyOwnerToolState(state) {
  document.documentElement.dataset.ownerToolsAccess = state;
  const message = document.getElementById('owner-tool-access-message');
  if (message) message.textContent = state === 'checking'
    ? 'Checking account access…'
    : 'This tool is temporarily available only to the owner account. Sign in through the database to continue.';
  window.dispatchEvent(new CustomEvent('utwx:owner-tools-access', { detail: { allowed: state === 'allowed' } }));
}

async function initializeOwnerTools() {
  if (!OWNER_ONLY_PREVIEW_ENABLED) { applyOwnerToolState('allowed'); return; }
  applyOwnerToolState('checking');
  try {
    const { supabase } = await import('./supabase.js');
    const gate = createOwnerToolGate(supabase, applyOwnerToolState);
    await gate.refresh();
  } catch {
    applyOwnerToolState('denied');
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeOwnerTools, { once: true });
  else initializeOwnerTools();
}
