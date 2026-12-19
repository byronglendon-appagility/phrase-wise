import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INSTALL_PROMPTED_KEY,
  detectInstallBrowser,
  installSteps,
  markPrompted,
  shouldShowInstallPopup,
  wasPrompted,
  type KeyValueStore
} from '../src/lib/install.ts';

const UA = {
  pixelChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  samsungInternet:
    'Mozilla/5.0 (Linux; Android 14; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.0.0 Mobile/15E148 Safari/604.1',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0',
  androidEdge:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.0.0',
  desktopChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
};

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const brokenStore: KeyValueStore = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  }
};

describe('detectInstallBrowser', () => {
  it('recognises Samsung Internet before Chrome, because its text also says Chrome', () => {
    assert.equal(detectInstallBrowser(UA.samsungInternet), 'samsung');
  });
  it('recognises Chrome on Android', () => {
    assert.equal(detectInstallBrowser(UA.pixelChrome), 'chrome-android');
  });
  it('treats Safari and Chrome on iPhone alike', () => {
    assert.equal(detectInstallBrowser(UA.iphoneSafari), 'ios');
    assert.equal(detectInstallBrowser(UA.iphoneChrome), 'ios');
  });
  it('falls back to other for Firefox, Edge on Android and desktop', () => {
    assert.equal(detectInstallBrowser(UA.androidFirefox), 'other');
    assert.equal(detectInstallBrowser(UA.androidEdge), 'other');
    assert.equal(detectInstallBrowser(UA.desktopChrome), 'other');
    assert.equal(detectInstallBrowser(''), 'other');
  });
});

describe('installSteps', () => {
  it('has steps for every browser and names the right menu', () => {
    for (const b of ['chrome-android', 'samsung', 'ios', 'other'] as const) {
      assert.ok(installSteps(b).length >= 3, b);
    }
    assert.match(installSteps('samsung').join(' '), /Add page to/);
    assert.match(installSteps('ios').join(' '), /Add to Home Screen/);
  });
});

describe('show once per device', () => {
  it('shows only when not installed and not yet answered', () => {
    assert.equal(shouldShowInstallPopup(false, false), true);
    assert.equal(shouldShowInstallPopup(true, false), false);
    assert.equal(shouldShowInstallPopup(false, true), false);
    assert.equal(shouldShowInstallPopup(true, true), false);
  });
  it('remembers the answer on the device', () => {
    const store = memoryStore();
    assert.equal(wasPrompted(store), false);
    markPrompted(store);
    assert.equal(wasPrompted(store), true);
    assert.equal(store.data.get(INSTALL_PROMPTED_KEY), '1');
  });
  it('does not break when storage is blocked, and shows again next visit', () => {
    assert.doesNotThrow(() => markPrompted(brokenStore));
    assert.equal(wasPrompted(brokenStore), false);
  });
});
