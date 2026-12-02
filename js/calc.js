// CMHC default insurance: minimum down payment, premium, and provincial sales tax on the premium.
// Pure math, no DOM: unit-tested in Node. Percents are whole numbers (3.10 = 3.10%), as in the form.
import { round } from './fin.js';

/**
 * Insurance figures for 2026. Edit here when the rules change. Each function takes a rates object,
 * so a different table can be passed in.
 * downFirst: the first slice of price at the lower down rate. insuredCap: at or above this price, no insurance is allowed.
 * insureAbove: loan-to-value above this needs insurance. premiumTiers: [max LTV %, premium % of loan], first match applies.
 */
export const RATES = {
  asOf: 2026,
  downFirst: 500000,
  downPctFirst: 5,
  downPctRest: 10,
  insuredCap: 1500000,
  downAboveCap: 20,
  insureAbove: 80,
  premiumTiers: [[65, 0.60], [75, 1.70], [80, 2.40], [85, 2.80], [90, 3.10], [95, 4.00]],
  longAmortSurcharge: 0.20, // added to the premium percent for amortization over 25 years
  pst: { ON: 8, QC: 9, SK: 6, OTHER: 0 }, // provincial sales tax on the premium, percent
};

/** Minimum down payment: 5% of the first 500,000 and 10% of the rest; 20% at or above the insured cap. */
export function minDownPayment(price, rates = RATES) {
  const p = Math.max(0, Number(price) || 0);
  if (p >= rates.insuredCap) return (p * rates.downAboveCap) / 100;
  const first = Math.min(p, rates.downFirst) * rates.downPctFirst;
  const rest = Math.max(0, p - rates.downFirst) * rates.downPctRest;
  return (first + rest) / 100;
}

/** Premium as a percent of the loan for a loan-to-value percent. null above the top tier (not insurable). */
export function premiumRate(ltvPct, amortYears, rates = RATES) {
  const tier = rates.premiumTiers.find(([max]) => ltvPct <= max);
  if (!tier) return null;
  return tier[1] + (amortYears > 25 ? rates.longAmortSurcharge : 0);
}

/**
 * @param {{price:number, down:number, amortYears:number, province:string}} inp
 * @returns insurance result. Premium and tax are 0 when the loan is not insurable.
 */
export function analyze(inp = {}, rates = RATES) {
  const price = Math.max(0, Number(inp.price) || 0);
  const down = Math.min(Math.max(0, Number(inp.down) || 0), price);
  const amort = Math.max(1, Math.round(Number(inp.amortYears) || 25));
  const loan = price - down;
  const ltv = price > 0 ? round((loan * 100) / price, 6) : 0; // rounded so 90% is not 90.0000001%
  const minDown = minDownPayment(price, rates);
  const insured = ltv > rates.insureAbove;
  const eligible = !insured || down >= minDown;
  const rate = insured && eligible ? premiumRate(ltv, amort, rates) : 0;
  const premium = eligible ? round((loan * rate) / 100, 2) : 0;
  const pstPct = rates.pst[String(inp.province || 'ON').toUpperCase()] ?? rates.pst.OTHER;
  const pst = round((premium * pstPct) / 100, 2);
  return {
    loan,
    ltv,
    minDown,
    insured,
    eligible,
    premiumRate: rate,
    premium,
    insuredLoan: loan + premium,
    pst,
    cashAtClosing: down + pst,
  };
}
