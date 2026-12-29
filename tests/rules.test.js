import test from 'node:test';
import assert from 'node:assert/strict';
import { statusChangeError } from '../src/domain/appointmentRules.js';
import { reportFileError, safeStoredName } from '../src/domain/files.js';

test('doctor can accept or reject only a requested appointment', () => {
  assert.equal(statusChangeError('REQUESTED', 'ACCEPTED', 0), null);
  assert.equal(statusChangeError('REQUESTED', 'REJECTED', 0), null);
  assert.match(statusChangeError('ACCEPTED', 'ACCEPTED', 0), /REQUESTED/);
  assert.match(statusChangeError('REJECTED', 'ACCEPTED', 0), /REQUESTED/);
});

test('completion requires an accepted appointment and at least one note', () => {
  assert.equal(statusChangeError('ACCEPTED', 'COMPLETED', 1), null);
  assert.match(statusChangeError('ACCEPTED', 'COMPLETED', 0), /note/);
  assert.match(statusChangeError('REQUESTED', 'COMPLETED', 1), /ACCEPTED/);
});

test('patients cannot set status back to requested', () => {
  assert.match(statusChangeError('ACCEPTED', 'REQUESTED', 1), /cannot change|status must/);
});

test('report uploads accept only pdf, jpg, jpeg, and png with matching mime types', () => {
  assert.equal(reportFileError('scan.pdf', 'application/pdf'), null);
  assert.equal(reportFileError('scan.JPG', 'image/jpeg'), null);
  assert.equal(reportFileError('scan.jpeg', 'image/jpeg'), null);
  assert.equal(reportFileError('scan.png', 'image/png'), null);
  assert.match(reportFileError('scan.exe', 'application/octet-stream'), /Only PDF/);
  assert.match(reportFileError('scan.pdf', 'image/png'), /does not match/);
});

test('stored report names cannot escape the upload directory', () => {
  assert.equal(safeStoredName('abc123.pdf'), 'abc123.pdf');
  assert.equal(safeStoredName('../secret.pdf'), null);
  assert.equal(safeStoredName('folder/file.pdf'), null);
});
