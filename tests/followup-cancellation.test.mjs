import test from 'node:test';
import assert from 'node:assert/strict';
import { followupCancellationLink } from '../lib/followup-cancellation.ts';
const link = id => '/?mod=cancellations&cancellation=' + id;
const record = (id, sourceItemId, created_at = '2026-12-01') => ({ id, module: 'cancellations', created_at, description: JSON.stringify({ kind: 'cancellationJourney', sourceItemId, clientId: 'same-client' }) });

test('stored cancellation identity takes precedence over another request for the same customer', () => {
  assert.equal(followupCancellationLink('source', { cancellationTaskId: 'first' }, [record('first', 'source'), record('second', 'source', '2026-12-02')]), link('first'));
});
test('legacy cancellation URLs are converted to the internal card link', () => {
  assert.equal(followupCancellationLink('source', { cancellationTaskLink: '/?mod=cancellations&cancellation=linked' }, []), link('linked'));
});
test('reverse links find the latest cancellation belonging to this followup only', () => {
  assert.equal(followupCancellationLink('source', {}, [record('other', 'different', '2026-12-03'), record('older', 'source'), record('newer', 'source', '2026-12-02')]), link('newer'));
});
test('legacy CS links and origin relationships are supported without matching customer IDs', () => {
  assert.equal(followupCancellationLink('source', {}, [{ id: 'cs', module: 'cancellations', description: '{"kind":"cancellationJourney","linkedCsItemId":"source"}' }]), link('cs'));
  assert.equal(followupCancellationLink('source', {}, [{ id: 'origin', module: 'cancellations', origin_type: 'cs', origin_id: 'source', description: '{}' }]), link('origin'));
  assert.equal(followupCancellationLink('source', {}, [record('wrong', 'other')]), '');
});
test('cancellations created directly in the tool are found by the Dontus client ID', () => {
  const direct = (id, clientId, created_at = '2026-12-01', extra = {}) => ({ id, module: 'cancellations', created_at, description: JSON.stringify({ kind: 'cancellationJourney', clientId, ...extra }) });
  assert.equal(followupCancellationLink('source', { clientId: '210413' }, [direct('a', '210413'), direct('b', '210413', '2026-12-05'), direct('c', '999999', '2026-12-09')]), link('b'));
  assert.equal(followupCancellationLink('source', { clientId: '210413' }, [direct('other-followup', '210413', '2026-12-01', { sourceItemId: 'other' })]), '');
  assert.equal(followupCancellationLink('source', { clientId: '210413' }, [{ ...direct('auto', '210413'), origin_id: 'other' }]), '');
  assert.equal(followupCancellationLink('source', { clientId: '' }, [direct('a', '')]), '');
  assert.equal(followupCancellationLink('source', { clientId: '210413' }, [direct('explicit', '111111', '2026-11-01', { sourceItemId: 'source' }), direct('by-client', '210413', '2026-12-09')]), link('explicit'));
});
test('invalid or unrelated records never navigate to another tool', () => {
  assert.equal(followupCancellationLink('source', { cancellationTaskId: 'task' }, [{ id: 'task', module: 'tasks', description: '{}' }, { id: 'broken', module: 'cancellations', description: 'plain text' }]), '');
  assert.equal(followupCancellationLink('source', { cancellationTaskLink: '/?mod=tasks&card=task' }, []), '');
});
