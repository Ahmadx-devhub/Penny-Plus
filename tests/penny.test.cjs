const test = require('node:test'),
  assert = require('node:assert/strict');
require('../Share/www/finance.js');
require('../Share/www/assistant.js');
const { check, compute, cents, parseCsv, csv, newRows, shift } = PennyMath;
const today = '2026-12-25';
const entries = [
  ['2026-11-01', 12000, 'Income', 'Savings'],
  ['2026-11-12', 2000, 'Food', 'Café'],
  ['2026-12-01', 40000, 'Income', 'Salary'],
  ['2026-12-04', 10500, 'Food', 'Groceries'],
  ['2026-12-24', 1500, 'Food', 'Lunch'],
  ['2026-12-25', 4999.9, 'Transport', 'Fuel'],
  ['2026-12-25', 0.1, 'Transport', 'Ticket'],
  ['2027-01-02', 30000, 'Income', 'Future'],
].map(([date, amount, category, description], idx) =>
  check({
    id: String(idx),
    createdAt: idx,
    date,
    amount,
    category,
    description,
    type: category === 'Income' ? 'income' : 'expense',
  }),
);
const s = compute(entries, '2026-12', today);
test('opening balance, income, total available, spending and remainder', () => {
  assert.deepEqual(
    [s.opening, s.income, s.available, s.spent, s.balance],
    [1000000, 4000000, 5000000, 1700000, 3300000],
  );
  assert.equal(s.days[24], 500000);
  assert.equal(s.days[23], 150000);
  assert.equal(
    s.days.reduce((a, b) => a + b, 0),
    s.spent,
  );
  assert.equal(s.groups.Food, 1200000);
  assert.equal(s.mean, 68000);
});
test('all-time figures exclude future rows', () => {
  assert.equal(s.allIn, 5200000);
  assert.equal(s.allOut, 1900000);
});
test('past month uses whole month and original closing balance', () => {
  const past = compute(entries, '2026-11', today);
  assert.equal(past.through, 30);
  assert.equal(past.balance, s.opening);
  assert.equal(past.mean, 6667);
  assert.equal(past.current.length, 2);
});
test('month boundaries, year rollover and leap days', () => {
  assert.equal(shift('2026-01', -1), '2025-12');
  assert.equal(shift('2026-12', 1), '2027-01');
  assert.equal(compute([], '2024-02', today).through, 29);
  assert.throws(() => check({ ...entries[0], date: '2026-02-29' }));
  assert.equal(compute([entries[3]], '2026-12', today).balance, -1050000);
});
test('money validation and decimal precision', () => {
  assert.equal(cents(0.1) + cents(0.2), 30);
  for (const bad of ['', '0', '-4', '77.777', '1e3', 'abc', Infinity, NaN])
    assert.throws(() => cents(bad));
});
test('CSV import handles old headers, commas, quotes, duplicate counts and malformed files', () => {
  const extra = { ...entries[0], description: 'Payroll, "cash"' };
  const imported = parseCsv(csv([extra, extra, entries[1]]));
  assert.equal(imported[0].description, extra.description);
  assert.equal(newRows([extra], imported).length, 2);
  assert.equal(newRows(imported, imported).length, 0);
  assert.throws(() => parseCsv('not penny'));
  assert.equal(
    parseCsv(
      '"Date","Type","Description","Category","Amount"\n"2026-12-05","expense","Books","Education","525"',
    )[0].amount,
    525,
  );
});
const answer = (q) => PennyAI.answer(q, entries, '2026-12', today, (x) => 'Rs ' + x / 100);
for (const [q, expected] of [
  ['Monthly summary', /50000.*40000.*17000.*33000/],
  ['how much money we have spend this month and total money was this', /50000.*17000.*33000/],
  ['how much money i have spend this month', /spent Rs 17000/],
  ['How much did I receive?', /Rs 40000 received/],
  ['What was my total money?', /50000 available/],
  ['how much money did I have?', /50000 available/],
  ['Aaj kitna kharcha hua?', /Today.*5000 /],
  ['Is mahine kitna kharcha hua?', /spent Rs 17000/],
  ['Is mahine kitna paisa bacha?', /33000/],
  ['How much did I spend on food?', /12000 on food/],
  ['How much did I spend on lunch?', /1500 matching/],
  ['How much did I spend on Transport yesterday?', /Yesterday.*No expenses/],
  ['Where did I spend the most?', /Food.*12000/],
  ['Compare months', /17000.*2000.*15000 more/],
  ['How much last month on food?', /November 2026.*2000/],
  ['How much did I spend all time?', /19000/],
  ['what is the weather?', /I can check/],
])
  test(q, () => assert.match(answer(q), expected));
test('no unrecorded merchant or empty month amounts', () => {
  assert.match(answer('How much did I spend at UnnamedShop?'), /No expenses/);
  assert.match(
    PennyAI.answer('Compare months', [], '2026-12', today, (n) => n),
    /need recorded expenses/,
  );
});
