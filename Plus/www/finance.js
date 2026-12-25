// Penny v1 storage is in major units. Use integer hundredths for all arithmetic.
(function (root) {
  const categories = [
    'Food',
    'Transport',
    'Shopping',
    'Bills',
    'Health',
    'Entertainment',
    'Education',
    'Other',
  ];
  const pad = (n) => String(n).padStart(2, '0');
  const localDate = (d = new Date()) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  const dateObj = (s) => new Date(s + 'T12:00:00');
  const dim = (m) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  const shift = (m, offset) =>
    localDate(new Date(+m.slice(0, 4), Number(m.slice(5)) - 1 + offset, 1)).slice(0, 7);
  function cents(n) {
    const match = String(n)
      .trim()
      .match(/^(\d{1,12})(?:\.(\d{1,2}))?$/);
    if (!match) throw Error('Use a positive amount with up to two decimal places.');
    const value = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
    if (value <= 0) throw Error('Enter an amount above zero.');
    return value;
  }
  function check(e) {
    if (
      !e ||
      !['expense', 'income'].includes(e.type) ||
      typeof e.description !== 'string' ||
      e.description.length > 120 ||
      typeof e.date !== 'string' ||
      !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(e.date) ||
      localDate(dateObj(e.date)) !== e.date ||
      !(e.type === 'income' ? e.category === 'Income' : categories.includes(e.category))
    )
      throw Error('Invalid transaction details.');
    cents(e.amount);
    return e;
  }
  function compute(rows, month, today) {
    const through =
      month === today.slice(0, 7) ? Number(today.slice(8)) : month < today.slice(0, 7) ? dim(month) : 0;
    const days = Array(dim(month)).fill(0),
      groups = {},
      current = [];
    let opening = 0,
      income = 0,
      spent = 0,
      count = 0,
      allIn = 0,
      allOut = 0;
    for (const e of rows) {
      const m = e.date.slice(0, 7),
        amt = cents(e.amount),
        incoming = e.type === 'income';
      if (e.date > today) continue;
      if (incoming) allIn += amt;
      else allOut += amt;
      if (m < month) opening += incoming ? amt : -amt;
      if (m !== month) continue;
      current.push(e);
      if (incoming) income += amt;
      else {
        spent += amt;
        count++;
        days[Number(e.date.slice(8)) - 1] += amt;
        groups[e.category] = (groups[e.category] || 0) + amt;
      }
    }
    if (!Number.isSafeInteger(allIn) || !Number.isSafeInteger(allOut))
      throw Error('Ledger is too large for exact totals.');
    current.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    const ranked = Object.entries(groups).sort((a, b) => b[1] - a[1]);
    return {
      month,
      through,
      days,
      groups,
      current,
      ranked,
      opening,
      income,
      spent,
      count,
      available: opening + income,
      balance: opening + income - spent,
      allIn,
      allOut,
      mean: through ? Math.round(spent / through) : 0,
    };
  }
  function csv(rows) {
    function quote(value) {
      const safe = String(value).replace(/^(?=\s*[=+@-])/, "'");
      return '"' + safe.replace(/"/g, '""') + '"';
    }
    return [
      ['Date', 'Type', 'Description', 'Category', 'Amount'],
      ...rows.map((e) => [e.date, e.type, e.description, e.category, e.amount]),
    ]
      .map((line) => line.map(quote).join(','))
      .join('\r\n');
  }
  function parseCsv(text) {
    let rows = [],
      row = [],
      field = '',
      quoted = false;
    const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n';
    for (let i = 0; i < source.length; i++) {
      const c = source[i];
      if (c === '"') {
        if (quoted && source[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = !quoted;
      } else if (!quoted && (c === ',' || c === '\n')) {
        row.push(field);
        field = '';
        if (c === '\n') {
          if (row.length !== 1 || row[0].trim()) rows.push(row);
          row = [];
        }
      } else field += c;
    }
    if (quoted || rows.shift()?.join(',').toLowerCase() !== 'date,type,description,category,amount')
      throw Error('Choose a CSV exported by Penny.');
    return rows.map((line, i) => {
      if (line.length !== 5) throw Error('Invalid CSV row ' + (i + 2) + '.');
      const [date, type, description, category, amount] = line;
      return check({
        date,
        type,
        description: description.replace(/^'(?=\s*[=+@-])/, ''),
        category,
        amount: cents(amount) / 100,
      });
    });
  }
  function newRows(saved, imported) {
    const key = (e) => JSON.stringify([e.date, e.type, e.category, e.description, cents(e.amount)]);
    const seen = new Map();
    for (const e of saved) seen.set(key(e), (seen.get(key(e)) || 0) + 1);
    return imported.filter((e) => {
      const n = seen.get(key(e)) || 0;
      if (n) seen.set(key(e), n - 1);
      return !n;
    });
  }
  root.PennyMath = {
    categories,
    pad,
    localDate,
    dateObj,
    dim,
    shift,
    cents,
    check,
    compute,
    csv,
    parseCsv,
    newRows,
  };
})(globalThis);
