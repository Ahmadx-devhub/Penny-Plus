// Small on-device text classifier. It predicts an intent, never a currency value.
(function (root) {
  const examples = {
    summary:
      'monthly summary|how much money did i spend and how much is left|recap|summary|breakdown|overview|show my money|income and expenses|total money and spending|hisab batao|hisaab|kitne aye kitne gaye|report',
    balance:
      'left|remaining|balance|wallet balance|money left|how much do i have|cash available now|remaining money|bachay|bacha|bache|bachi|baqi|kitna paisa bacha|balance kitna hai',
    income:
      'income|earned|salary|added|received|how much did i receive|how much money came in|came in|how much did i earn|money in|deposits|paise aye|paisy aye|aaye|kamaya|kitni income hui|mile',
    available:
      'total money|how much money did i have|starting money|total money was|available before expenses|what did i start with|how much did i have|kitne paise thay|kitny paisy thy|total funds',
    top: 'where did my money go|top category|biggest category|where did i spend most|where did i spend the most|most expensive category|where am i spending|spent the most|top spending|sab se zyada|sab sy zyada|kahan kharch|kidr kharcha|kahan gaye',
    biggest:
      'largest purchase|biggest expense|largest expense|most expensive purchase|biggest transaction|sab se bara kharcha',
    daily:
      'daily average|average per day|per day|daily pace|how much do i spend a day|daily spend|roz ka average|rozana',
    compare:
      'compare|comparison|compare last month|more or less|change in spending|compared to last month|farq|zyada ya kam',
    spent:
      'spent|spending|total spend|expenses|expense|cost|how much money i have spend this month|how much did i spend|how much have i spent|how much money did i spend|kitna kharch kiya|kitny kharch huay|kharcha|kharchay|kharcha hua|kharch',
  };
  const words = (s) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  const features = (s) => {
    const list = words(s);
    return [...new Set([...list, ...list.slice(1).map((x, i) => list[i] + '_' + x)])];
  };
  // Weighted k-nearest neighbors over TF-IDF unigrams and bigrams.
  const documents = Object.entries(examples).flatMap(([label, s]) =>
    s.split('|').map((ex) => ({ label, terms: features(ex) })),
  );
  const df = new Map();
  for (const d of documents) for (const t of d.terms) df.set(t, (df.get(t) || 0) + 1);
  const weight = (t) => Math.log(1 + documents.length / (df.get(t) || 1)) ** 2;
  const norm = (ts) => Math.sqrt(ts.reduce((a, t) => a + weight(t), 0));
  function intent(query) {
    const ts = features(query);
    if (!ts.length) return null;
    const neighbors = documents
      .map((d) => ({
        label: d.label,
        score:
          d.terms.reduce((a, t) => a + (ts.includes(t) ? weight(t) : 0), 0) / (norm(ts) * norm(d.terms)),
      }))
      .sort((a, b) => b.score - a.score);
    if (neighbors[0].score < 0.18) return null;
    const votes = {};
    for (const n of neighbors.slice(0, 3)) votes[n.label] = (votes[n.label] || 0) + n.score ** 3;
    return Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0];
  }
  const aliases = {
    Food: 'food|groceries|grocery|restaurant|chai|coffee|lunch|dinner|breakfast|khana|khane|burger|foodpanda|pizza|biryani|canteen|khanay',
    Transport: 'transport|travel|fuel|petrol|taxi|ride|bus|indrive|careem|uber|rickshaw|safar|metro',
    Shopping: 'shopping|clothes|shoes|daraz|kapray',
    Bills: 'bill|bills|electricity|rent|wifi|internet|bijli|mobile|gas',
    Health: 'health|medicine|pharmacy|doctor|hospital',
    Entertainment: 'entertainment|netflix|movies|cinema|games|spotify',
    Education: 'education|university|books|tuition|fees|course|book|stationery',
    Other: 'other',
  };
  function category(s) {
    const tokens = words(s);
    return Object.keys(aliases).find((key) => aliases[key].split('|').some((a) => tokens.includes(a)));
  }
  function answer(query, rows, selected, today, money) {
    const { compute, cents, dateObj, localDate, shift } = PennyMath;
    const q = words(query).join(' ');
    const tokens = words(q);
    const cat = PennyMath.categories.find(
      (c) => tokens.includes(c.toLowerCase()) || (c === 'Bills' && tokens.includes('bill')),
    );
    const specific = q.match(
      /(?:^| )(?:on|at|for) (.+?)(?: (?:today|yesterday|this month|last month|in total|so far))?$/,
    )?.[1];
    const merchant =
      !cat &&
      specific &&
      !/^(food|the|this|last|my|a|an|today|yesterday|each|all|monthly|previous|these|[a-z]+ day)( |$)/.test(
        specific,
      )
        ? specific
        : null;
    const help =
      'I can check recorded income, spending, balances, categories and comparisons. Try “How much did I spend today?” or “Is mahine kitna kharcha hua?”';
    if (
      !q ||
      /\b(add|delete|remove|edit|predict|invest|save|tomorrow|next|forecast|budget|week|year|loan|stock|crypto|january|february|march|april|may|june|july|august|september|october|november|december|\d+)\b/.test(
        q,
      )
    )
      return help;
    const current = today.slice(0, 7),
      isYesterday = /\b(yesterday|kal)\b/.test(q),
      isDay = isYesterday || /\b(today|aaj|aj)\b/.test(q);
    const now = dateObj(today);
    if (isYesterday) now.setDate(now.getDate() - 1);
    const date = localDate(now),
      last = /\b(last|previous|pichle|pichlay|pichly|pichla)\b/.test(q);
    const all = /\b(all time|overall|lifetime)\b/.test(q);
    const month = isDay
      ? date.slice(0, 7)
      : last
        ? shift(current, -1)
        : /\b(this month|is (mahine|maheene|month|mahiny|mahina))\b/.test(q)
          ? current
          : selected;
    const label = (m) => dateObj(m + '-01').toLocaleDateString('en', { month: 'long', year: 'numeric' });
    let kind = intent(q);
    const expenditure = /\b(spent|spend|spending|expenses?|kharcha|kharch|kharchay|kharchaa)\b/.test(q);
    const received =
      /\b(income|earn|earned|earnings|receive|received|added|salary|deposits?|kamaya|aaye|aye|mile|money in|came in)\b/.test(
        q,
      );
    const left = /\b(left|remaining|bacha|bachay|bachi|bache|balance|baqi)\b/.test(q);
    if (/\b(compare|compared|difference|farq|versus|vs)\b/.test(q)) kind = 'compare';
    else if (expenditure && (received || left || /\b(total money|available|started with)\b/.test(q)))
      kind = 'summary';
    else if (left) kind = 'balance';
    else if (/\b(average|per day|rozana)\b/.test(q)) kind = 'daily';
    else if (/\b(where|kahan|kidr|category|zyada)\b/.test(q) && !cat) kind = 'top';
    else if (received) kind = 'income';
    else if (/\b(largest|biggest|most expensive)\b/.test(q)) kind = 'biggest';
    else if (expenditure) kind = 'spent';
    else if (/\b(total money|did i have|available|started with|starting)\b/.test(q)) kind = 'available';
    else if (/\b(do i have|i have now)\b/.test(q)) kind = 'balance';
    else if (cat || (isDay && !kind)) kind = 'spent';
    if (!kind) return help;
    if ((cat || merchant) && ['balance', 'summary', 'available', 'income'].includes(kind))
      return 'I can check spending by category or description. For your whole wallet, ask for a monthly summary.';
    if (kind === 'compare' && received)
      return 'I compare expenses across months. To check income, ask for each month separately.';
    const s = compute(rows, month, today);
    const prefix =
      (all ? 'All time' : isDay ? (isYesterday ? 'Yesterday' : 'Today') : label(month)) + ' · ';
    let list = all
      ? rows.filter((e) => e.date <= today)
      : isDay
        ? s.current.filter((e) => e.date === date)
        : s.current;
    const sum = (ls) => ls.reduce((a, e) => a + cents(e.amount), 0);
    const matching = (e) =>
      e.type === 'expense' &&
      (!cat || cat === e.category) &&
      (!merchant || words(e.description).join(' ').includes(merchant));
    const out = list.filter(matching);
    const spent = sum(out),
      income = sum(list.filter((e) => e.type === 'income'));
    const total = all
      ? s.allIn - s.allOut
      : isDay
        ? rows
            .filter((e) => e.date <= date)
            .reduce((a, e) => a + (e.type === 'expense' ? -1 : 1) * cents(e.amount), 0)
        : s.balance;
    const where = cat ? ' on ' + cat.toLowerCase() : merchant ? ' matching “' + merchant + '”' : '';
    if (kind === 'balance') return prefix + 'Your recorded balance is ' + money(total) + '.';
    if (kind === 'income') return prefix + money(income) + ' received.';
    if (kind === 'available')
      return (
        prefix +
        money(total + spent) +
        ' available before expenses, including ' +
        money(income) +
        ' received.'
      );
    if (kind === 'summary')
      return (
        prefix +
        money(total + spent) +
        ' available, including ' +
        money(income) +
        ' received. You spent ' +
        money(spent) +
        ', leaving ' +
        money(total) +
        '.'
      );
    if (kind === 'compare') {
      if (all || isDay) return 'Select a month above to compare monthly spending.';
      const a = compute(rows, selected, today),
        b = compute(rows, shift(selected, -1), today);
      const days = Math.min(a.through, b.through);
      const expense = (x) => x.current.filter((e) => matching(e) && Number(e.date.slice(8)) <= days);
      const left = expense(a),
        right = expense(b);
      if (!left.length || !right.length)
        return 'I need recorded expenses' + where + ' in both months for a fair comparison.';
      const diff = sum(left) - sum(right);
      return (
        'Days 1–' +
        days +
        where +
        ' · ' +
        label(a.month) +
        ' was ' +
        money(sum(left)) +
        ' versus ' +
        money(sum(right)) +
        ' in ' +
        label(b.month) +
        '. ' +
        (diff === 0 ? 'No change.' : money(Math.abs(diff)) + (diff > 0 ? ' more.' : ' less.'))
      );
    }
    if (!out.length) return prefix + 'No expenses recorded' + where + '.';
    if (kind === 'daily')
      return all
        ? 'Choose a month for a daily average.'
        : prefix +
            money(Math.round(spent / (isDay ? 1 : s.through))) +
            ' spent per calendar day' +
            where +
            '.';
    if (kind === 'biggest') {
      const e = out.reduce((a, b) => (+a.amount > +b.amount ? a : b));
      return (
        prefix +
        'Largest expense was ' +
        money(cents(e.amount)) +
        ' for ' +
        e.description +
        ' on ' +
        e.date +
        '.'
      );
    }
    if (kind === 'top') {
      const grouped = {};
      for (const e of out) grouped[e.category] = (grouped[e.category] || 0) + cents(e.amount);
      const [name, amount] = Object.entries(grouped).sort((a, b) => b[1] - a[1])[0];
      return (
        prefix +
        name +
        ' was your top category at ' +
        money(amount) +
        ' (' +
        Math.round((100 * amount) / spent) +
        '% of ' +
        money(spent) +
        ').'
      );
    }
    return (
      prefix +
      'You spent ' +
      money(spent) +
      where +
      ' across ' +
      out.length +
      (out.length === 1 ? ' expense.' : ' expenses.')
    );
  }
  root.PennyAI = { answer, category, intent };
})(globalThis);
