const modes = ['immersive-vr', 'immersive-ar'];

export async function availableXR(xr, secure) {
  if (!secure || typeof xr?.isSessionSupported !== 'function') return [];
  const supported = await Promise.all(modes.map(async (mode) => {
    try { return await xr.isSessionSupported(mode); } catch { return false; }
  }));
  return modes.filter((_, index) => supported[index]);
}

export function requestImmersiveSession(xr, mode, overlay) {
  if (!modes.includes(mode)) throw new TypeError('Unsupported immersive mode');
  const optionalFeatures = ['local-floor'];
  const options = { optionalFeatures };
  if (mode === 'immersive-ar' && overlay) {
    optionalFeatures.push('dom-overlay');
    options.domOverlay = { root: overlay };
  }
  return xr.requestSession(mode, options);
}
