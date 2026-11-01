const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync('src/lib/order-issue-options.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {} };
vm.runInNewContext(compiled, context);
const options = status => JSON.parse(JSON.stringify(context.exports.getIssueOptionsForStatus(status)));

test('collection stage offers unavailable or explicit buyer/seller cancellation only', () => {
  const values = options('Reserved');
  assert.deepEqual(values.map(v => v.id), ['Seller unavailable', 'Cancel order']);
  assert.deepEqual(values[1].subReasons, ['Buyer requested cancellation', 'Seller requested cancellation']);
});
test('collected authentication failure has no subreason dropdown and condition issue stays distinct', () => {
  const values = options('Collected');
  assert.deepEqual(values.map(v => v.id), ['Item failed authentication', 'Condition differs from listing', 'Cancel order']);
  assert.equal(values[0].hasSubReasons, undefined);
  assert.equal(values[1].issueType, 'condition_differs');
});
test('authenticated permits cancellation only; dispatched keeps unavailable separate from refusal', () => {
  assert.deepEqual(options('Authenticated').map(v => v.id), ['Cancel order']);
  const values = options('Dispatched');
  assert.deepEqual(values.map(v => v.id), ['Buyer rejected', 'Buyer unavailable']);
  assert.equal(values[1].issueType, 'buyer_unavailable');
  assert.equal(values[1].defaultOutcome, 'buyer_unavailable');
});
test('terminal delivered/completed/refunded statuses expose no issue actions', () => {
  for (const status of ['Delivered', 'Completed', 'Refunded', 'Cancelled']) assert.deepEqual(options(status), []);
});
