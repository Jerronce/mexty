import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

test('ordinary Mexty page starts with a real prompt form, ahead of mode choices and profile information', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  const prior = globalThis.window;
  globalThis.window = {};
  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
    const html = renderToStaticMarkup(React.createElement(App));
    const prompt = html.indexOf('aria-label="Ask Mexty"');
    assert.ok(prompt >= 0);
    assert.ok(html.indexOf('primary-mexty-prompt') < html.indexOf('Conversation mode'));
    assert.ok(prompt < html.indexOf('Founder in the Media'));
    assert.match(html, /placeholder="Ask Mexty about Jerry or Prae Autonomous Systems…"/);
    assert.match(html, /aria-label="Speak a prompt"/);
    assert.doesNotMatch(html, />Enter (VR|AR)</);
  } finally {
    if (prior === undefined) delete globalThis.window; else globalThis.window = prior;
    await vite.close();
  }
});
