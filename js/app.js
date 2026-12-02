// UI wiring for the CMHC Insurance Calculator. Rules and math live in calc.js.
import { $, money, pct, readForm, onInput, kpis, table, ready } from './ui.js';
import { analyze } from './calc.js';

function render() {
  const inp = readForm($('#inputs'));
  const r = analyze(inp);

  kpis($('#kpis'), [
    { label: 'Minimum down payment', value: money(r.minDown, 0) },
    { label: 'Loan-to-value', value: pct(r.ltv / 100, 1) },
    { label: 'Insurance premium', value: money(r.premium), tone: 'main' },
    { label: 'PST due at closing', value: money(r.pst) },
    { label: 'Cash due at closing', value: money(r.cashAtClosing, 0) },
  ]);

  $('#verdict').textContent = !r.eligible
    ? `Not insurable at this down payment. The minimum here is ${money(r.minDown, 0)}, so raise the down payment to at least that.`
    : r.insured
      ? `Insurance is required at ${pct(r.ltv / 100, 0)} loan-to-value. The premium of ${money(r.premium)} is added to the mortgage. The ${money(r.pst)} sales tax is paid in cash at closing.`
      : 'The down payment is 20% or more, so no default insurance is needed.';

  table($('#table'), ['Item', 'Amount'], [
    ['Mortgage before insurance', money(r.loan)],
    ['Premium rate (percent of loan)', pct(r.premiumRate / 100, 2)],
    ['Premium, added to the mortgage', money(r.premium)],
    ['Insured mortgage', money(r.insuredLoan)],
    ['Provincial sales tax on premium, cash at closing', money(r.pst)],
  ], { num: [1], highlight: r.insured && r.eligible ? [2] : [] });
}

onInput($('#inputs'), render);
render();
ready();
