// Identity changes supersede work without exposing a user identifier to the chat transport.
export function createConversationFence() {
  let identity = null;
  let active = null;
  let version = 0;
  function reset() {
    version += 1;
    active?.abort();
    active = null;
  }
  return {
    reset,
    switchIdentity(next) {
      const key = typeof next === 'string' && next ? next : null;
      if (identity === key) return false;
      identity = key;
      reset();
      return true;
    },
    generation: () => version,
    start() {
      if (active) return null;
      const controller = new AbortController();
      const currentVersion = version;
      active = controller;
      function current() { return version === currentVersion && active === controller; }
      return {
        signal:controller.signal,
        current,
        finish() { if (!current()) return false; active=null; return true; },
      };
    },
  };
}
