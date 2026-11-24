/* Node-only smoke test for the browser data layer. No dependency install needed. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const memory = new Map();
const context = {
  console,
  Math,
  Date,
  JSON,
  window: {},
  localStorage: {
    getItem: (key) => memory.has(key) ? memory.get(key) : null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key)
  }
};
context.window = context;
vm.createContext(context);
const storePath = require('node:path').join(__dirname, '..', 'js', 'store.js');
vm.runInContext(fs.readFileSync(storePath, 'utf8'), context, { filename: storePath });
const Store = context.Store;

const data = Store.load();
assert.equal(data.version, 1);
assert.equal(data.jobs.length, 12);
assert.equal(data.staff.length, 7);
assert.equal(data.invoices.length, data.jobs.length);
assert.ok(Store.kpis().active > 0);
assert.ok(Store.stageCounts().length === 9);
assert.ok(Store.money(1234.5).includes('1,234.50'));

const originalJob = Store.activeJobs()[0];
const originalStage = originalJob.stage;
Store.advanceStage(originalJob.id);
assert.equal(Store.jobById(originalJob.id).stage, Math.min(8, originalStage + 1));

const newJob = Store.createJob({
  customer: 'Smoke Test', plate: 'TST 0001', phone: '012-000 0000',
  make: 'Test', model: 'Runner', colour: 'Black', damage: 'Bumper'
});
assert.equal(Store.jobById(newJob.id).plate, 'TST 0001');
assert.ok(Store.invoiceByJob(newJob.id));

const inv = Store.invoiceByJob(newJob.id);
Store.addInvoiceItem(inv.id, { name: 'Cat', kind: 'bahan', qty: 1, price: 100 });
assert.equal(Store.invoiceByJob(newJob.id).total, 106);
Store.recordPayment(inv.id, 50, 'tunai');
assert.equal(Store.invoiceByJob(newJob.id).status, 'partial');

const feedbackJob = Store.closedJobs()[0];
if (feedbackJob && !Store.feedbackFor(feedbackJob.id)) {
  assert.ok(Store.addFeedback(feedbackJob.id, 5, ['Kualiti cat'], 'Bagus'));
  assert.equal(Store.feedbackFor(feedbackJob.id).rating, 5);
}

console.log('smoke-test: PASS');
