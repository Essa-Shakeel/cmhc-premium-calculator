import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RATES, minDownPayment, premiumRate, analyze } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

// Spec: 600,000 x 5% on the first 500,000 = 25,000; plus 10% of the 100,000 above it = 10,000. Total 35,000.
test('spec: minimum down on a 600,000 home is 35,000', () => {
  near(minDownPayment(600000), 35000, 0.01);
});

// 1,200,000: 25,000 + 10% of 700,000 = 70,000, so 95,000.
test('minimum down above 500,000 uses 10% on the rest: 1,200,000 needs 95,000', () => {
  near(minDownPayment(1200000), 95000, 0.01);
});

// At 1,500,000 and up the cap applies: 20% of 2,000,000 = 400,000.
test('at or above the 1,500,000 insured cap, 20% down is required', () => {
  near(minDownPayment(2000000), 400000, 0.01);
  near(minDownPayment(1500000), 300000, 0.01);
});

// Spec: 600,000 with 10% down leaves a 540,000 loan at LTV 90%. Premium 3.10% x 540,000 = 16,740.
test('spec: 10% down on 600,000 gives LTV 90 and a 16,740 premium', () => {
  const r = analyze({ price: 600000, down: 60000, amortYears: 25, province: 'ON' });
  assert.equal(r.ltv, 90);
  assert.equal(r.premiumRate, 3.1);
  near(r.premium, 16740, 0.01);
  near(r.insuredLoan, 556740, 0.01);
});

// 30-year amortization adds 0.20 points: 3.30% x 540,000 = 17,820.
test('30-year amortization adds 0.20 to the premium rate: 3.30% x 540,000 = 17,820', () => {
  near(premiumRate(90, 30), 3.3, 1e-9);
  near(analyze({ price: 600000, down: 60000, amortYears: 30 }).premium, 17820, 0.01);
});

// Ontario PST 8% on the 16,740 premium: 1,339.20. It is cash at closing and is not added to the loan.
test('Ontario PST is 8% of the premium, paid in cash, not added to the loan', () => {
  const r = analyze({ price: 600000, down: 60000, amortYears: 25, province: 'ON' });
  near(r.pst, 1339.2, 0.01);
  near(r.insuredLoan, 540000 + 16740, 0.01);
  near(r.cashAtClosing, 60000 + 1339.2, 0.01);
});

// 20% down on 600,000 is LTV 80, which needs no insurance: no premium, no tax.
test('20% down needs no insurance', () => {
  const r = analyze({ price: 600000, down: 120000, amortYears: 25, province: 'ON' });
  assert.equal(r.ltv, 80);
  assert.equal(r.insured, false);
  assert.equal(r.premium, 0);
  assert.equal(r.pst, 0);
});

// 20,000 down is below the 35,000 minimum, so the loan cannot be insured. Premium stays 0, never NaN.
test('below the minimum down the loan is not insurable', () => {
  const r = analyze({ price: 600000, down: 20000, amortYears: 25, province: 'ON' });
  assert.equal(r.eligible, false);
  assert.equal(r.premium, 0);
  assert.equal(r.premiumRate, 0);
});

// Edge: an empty form.
test('empty form gives zeros and no NaN', () => {
  const r = analyze({});
  assert.equal(r.loan, 0);
  assert.equal(r.minDown, 0);
  assert.equal(r.premium, 0);
  assert.ok(RATES.asOf === 2026);
});
