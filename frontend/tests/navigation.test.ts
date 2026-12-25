import test from 'node:test';
import assert from 'node:assert/strict';
import { getNavigation } from '../src/components/navigation';
import { LOCALES } from '../src/i18n';
import catalog from '../packages/i18n/messages.json';

test('every menu label and section has a translation in every locale', () => {
  for (const [key, labels] of Object.entries(catalog.messages)) {
    if (!key.startsWith('nav.')) continue;
    for (const { code } of LOCALES) {
      assert.ok(labels[code]?.trim() && labels[code] !== key, key + ' ' + code);
    }
  }
});

test('nested tabs win over parents and detail routes keep their parent', () => {
  for (const path of ['/cases/triage', '/gate/arrival', '/supply/schedules', '/queue/check-in']) {
    assert.equal(getNavigation({ role: 'supervisor' }, path, '', 'en-IN').current?.href, path);
  }
  assert.equal(getNavigation({ role: 'buyer' }, '/allocations/123', '', 'en-IN').current?.href, '/allocations');
});

test('search supports localized and English names within the visible menu', () => {
  const buyer = { role: 'buyer' };
  for (const term of ['BOOKINGS', 'बुकिंग']) {
    const { matches } = getNavigation(buyer, '/', term, 'hi-IN');
    assert.deepEqual(matches.map(item => item.href), ['/transport/bookings']);
  }
  assert.equal(getNavigation(buyer, '/', 'audit', 'en-IN').matches.length, 0);
  assert.equal(getNavigation({ role: 'custom', permissions: ['reports.view'] }, '/', 'analytics', 'or-IN').matches.length, 1);
});
