import assert from 'node:assert/strict';
import test from 'node:test';
import { addDaysIso, getBangkokDateIso, getIsoDayOfWeekFromIso } from './date.js';

test('getBangkokDateIso converts UTC midnight-early morning to Thailand date (UTC+7)', () => {
  // 2027-01-01 18:30 UTC is 2027-01-02 01:30 ICT (next day in Thailand!)
  const lateUtc = new Date('2027-01-01T18:30:00Z');
  assert.equal(getBangkokDateIso(lateUtc), '2027-01-02');

  // 2027-01-02 00:00 UTC is 2027-01-02 07:00 ICT (same day)
  const morningUtc = new Date('2027-01-02T00:00:00Z');
  assert.equal(getBangkokDateIso(morningUtc), '2027-01-02');
});

test('addDaysIso shifts calendar dates cleanly across month/year boundaries', () => {
  assert.equal(addDaysIso('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysIso('2027-01-01', -1), '2026-12-31');
  assert.equal(addDaysIso('2027-01-02', -6), '2026-12-27');
});

test('getIsoDayOfWeekFromIso returns 1=Mon..7=Sun', () => {
  assert.equal(getIsoDayOfWeekFromIso('2027-01-02'), 6); // Saturday
  assert.equal(getIsoDayOfWeekFromIso('2027-01-03'), 7); // Sunday
  assert.equal(getIsoDayOfWeekFromIso('2027-01-04'), 1); // Monday
});
