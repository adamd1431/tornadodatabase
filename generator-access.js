// Shared generator access: verify Auth and the server-owned Admin/Owner role.
export async function verifyGeneratorAccess(client) {
  try {
    const session = await client.auth.getSession();
    if (session.error || !session.data?.session) return false;
    const result = await client.auth.getUser();
    const user = result.data?.user;
    if (result.error || !user?.id) return false;
    try {
      const role = await client.rpc('utwx_is_admin', { check_user_id: user.id });
      if (!role.error) return role.data === true;
    } catch {}
    // Compatibility for projects where the role RPC has not been installed.
    if (String(user.email || '').trim().toLowerCase() === 'lazerbuffalo1431@gmail.com') return true;
    const profile = await client.from('profiles').select('role,is_admin').eq('id',user.id).maybeSingle();
    return !profile.error && (profile.data?.is_admin === true || ['admin','owner'].includes(String(profile.data?.role || '').toLowerCase()));
  } catch { return false; }
}

export function createGeneratorGate(client, apply, defer = fn => setTimeout(fn,0)) {
  let revision = 0;
  async function refresh() {
    const current = ++revision;
    apply('checking');
    const allowed = await verifyGeneratorAccess(client);
    if (revision === current) apply(allowed ? 'allowed' : 'denied');
    return revision === current && allowed;
  }
  const { data } = client.auth.onAuthStateChange((_event,session) => {
    ++revision;
    apply(session ? 'checking' : 'denied');
    if (session) defer(refresh);
  });
  return { refresh, stop(){ ++revision;data?.subscription?.unsubscribe(); } };
}

let start;
export function waitForGeneratorAccess() {
  if (!start) start = (async() => {
    let settle;
    const settled = new Promise(resolve=>{settle=resolve;});
    const apply = state => {
      document.documentElement.dataset.generatorAccess = state;
      const allowed = state === 'allowed';
      for (const element of document.querySelectorAll('body[data-generator-tool] > :not(nav):not(#generator-access):not(script):not(style)')) {
        element.inert = !allowed;
      }
      if (!allowed) for (const dialog of document.querySelectorAll('body[data-generator-tool] dialog[open]')) dialog.close();
      const message = document.getElementById('generator-access-message');
      if (message) message.textContent = state === 'checking' ? 'Checking account access…' : 'Generators are available only to Admin and Owner accounts. Sign in through the database to continue.';
      window.dispatchEvent(new CustomEvent('utwx:generator-access',{detail:{allowed}}));
      if (state !== 'checking') settle(allowed);
    };
    apply('checking');
    try {
      const { supabase } = await import('./supabase.js');
      const gate = createGeneratorGate(supabase,apply);
      gate.refresh().catch(()=>apply('denied'));
      return await settled;
    } catch { apply('denied');return false; }
  })();
  return start;
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',waitForGeneratorAccess,{once:true});
  else waitForGeneratorAccess();
}
