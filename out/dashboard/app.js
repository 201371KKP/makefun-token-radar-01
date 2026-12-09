// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/
// by main.ts) and renders the ranked board, a filterable table, a
// per-protocol detail view with the model's own inputs and the protocol's
// farm plan, the live-token comparables that set the multiples, and the
// model itself. No network: every byte it shows is in data.js.
//
// The farm plan and the value breakdown are the same derivation main.ts
// writes to board.json: category, chains, TVL and age decide the action,
// the capital, the hold and every cost and time. No name is special-cased.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', scope: 'all', tab: 'board', sort: 'implied', dir: -1, selected: null };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtUsdFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(3) + 'x';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // ---- the farm plan, the same derivation as lib/model.ts ----

  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('risk curator') >= 0 || c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares for the full term.';
    if (c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + "'s basis vault on " + chain + ' and hold the position.';
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ', then borrow a small amount against it so both sides of the position are on record.';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s incentivised pool on " + chain + ' and keep the position open.';
    if (c.indexOf('yield') >= 0 && c.indexOf('yield aggregator') < 0) return 'Deposit $' + capital + " into " + name + "'s main yield position on " + chain + ' and keep it open.';
    if (c.indexOf('yield aggregator') >= 0) return 'Deposit $' + capital + ' into ' + name + "'s top vault on " + chain + ' and keep the shares.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge, not a large one.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ', and read its redemption terms first.';
    if (c.indexOf('rwa') >= 0) return "Mint $" + capital + ' of ' + name + "'s yield asset on " + chain + ', after reading its lock-up and redemption terms.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active.';
    if (c.indexOf('payment') >= 0) return 'Route $' + capital + ' of payments through ' + name + ' on ' + chain + ' and keep the receipts.';
    if (c.indexOf('governance') >= 0) return 'Lock $' + capital + ' of the stake ' + name + ' asks for on ' + chain + ' and vote once with it.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' to ' + chain + ' and use one native app on ' + name + "'s chain, then keep the position.";
    if (c.indexOf('cedefi') >= 0) return 'Deposit $' + capital + ' into ' + name + ' on ' + chain + ' after reading who custodies the funds.';
    if (c.indexOf('index') >= 0) return 'Buy $' + capital + ' of ' + name + "'s index on " + chain + ' and hold it.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function weeklyFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Make one qualifying action each week, such as a supply top-up, a borrow, a repayment or a vote.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Make one qualifying action each week, such as adding liquidity, claiming rewards or a swap through the pool.';
    if (c.indexOf('bridge') >= 0) return 'Make one qualifying action each week, such as a bridge, a swap or a deposit in the destination app.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Make one qualifying action each week, such as a small trade, a margin top-up or a funding check.';
    if (c.indexOf('prediction') >= 0) return 'Make one qualifying action each week, such as one market position or a claim of winnings.';
    if (c.indexOf('governance') >= 0) return 'Make one qualifying action each week, such as a vote, a delegation or a proposal comment.';
    return 'Make one qualifying action each week, such as a deposit, a swap, a claim or a vote.';
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var gas = capital >= 150 ? 8 : 4;
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + gas + ' of gas', time: '15 minutes to set up' },
      { text: weeklyFor(p), cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open ' + p.name + "'s own points or rewards page and claim only from the link it publishes.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' }
    ];
  }
  // The farm plan as one string per step, exactly as board.json carries it.
  function farmStepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }

  // ---- hash state: the board, a filter and a detail are all linkable ----

  function readHash() {
    state.q = ''; state.category = 'all'; state.chain = 'all'; state.scope = 'all';
    state.tab = 'board'; state.sort = 'implied'; state.dir = -1; state.selected = null;
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('scope')) state.scope = params.get('scope');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('dir')) state.dir = params.get('dir') === '1' ? 1 : -1;
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.scope !== 'all') params.set('scope', state.scope);
    if (state.tab !== 'board') params.set('tab', state.tab);
    if (state.sort !== 'implied' || state.dir !== -1) { params.set('sort', state.sort); params.set('dir', String(state.dir)); }
    if (state.selected) params.set('p', state.selected);
    var s = params.toString();
    if (window.history && window.history.replaceState) window.history.replaceState(null, '', s ? '#' + s : '#');
  }

  // ---- filtering and sorting ----

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.scope === 'watchlist' && !r.on_watchlist) return false;
      if (state.scope === 'early' && r.on_watchlist) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && !(r.chains || []).some(function (c) { return c === state.chain; })) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    var dir = state.dir;
    return list.slice().sort(function (a, b) {
      var va, vb;
      if (key === 'name') { va = a.name.toLowerCase(); vb = b.name.toLowerCase(); }
      else if (key === 'tvl') { va = a.tvl_usd; vb = b.tvl_usd; }
      else if (key === 'growth') { va = a.change_7d === null ? -Infinity : a.change_7d; vb = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { va = a.age_days === null ? -1 : a.age_days; vb = b.age_days === null ? -1 : b.age_days; }
      else if (key === 'implied') { va = a.implied_value_usd; vb = b.implied_value_usd; }
      else { va = a.rank; vb = b.rank; }
      if (va < vb) return -dir;
      if (va > vb) return dir;
      return a.rank - b.rank;
    });
  }

  // ---- rendering ----

  function render() {
    app.setAttribute('aria-busy', 'false');
    while (app.firstChild) app.removeChild(app.firstChild);
    var wrap = el('div', { class: 'wrap' });

    var hero = el('header', { class: 'hero' },
      el('h1', {}, 'Token Radar', el('span', { text: ' — the launches worth farming next' })),
      el('p', { class: 'lede' },
        'Every protocol DefiLlama tracks that records no token, ranked by what its launch would be worth. ',
        el('b', { text: DATA.board_size + ' protocols on the board' }),
        ' — the ' + DATA.watchlist_size + ' on the watchlist, plus ' + DATA.early_size + ' early finds below the floor — each with a farm plan. Implied values are this entry\u2019s own claim, worked out from the snapshot\u2019s own figures; nothing here predicts whether or when a token is issued.'));
    var stats = el('div', { class: 'stats' },
      el('div', { class: 'stat' }, el('b', { text: fmtUsdFull(DATA.rows[0].implied_value_usd) }), el('span', { text: 'Top implied value — ' + DATA.rows[0].name })),
      el('div', { class: 'stat' }, el('b', { text: String(DATA.watchlist_size) }), el('span', { text: 'Watchlist protocols (floor ' + fmtUsd(DATA.floor_usd) + ')' })),
      el('div', { class: 'stat' }, el('b', { text: String(DATA.early_size) }), el('span', { text: 'Early finds below the floor' })),
      el('div', { class: 'stat' }, el('b', { text: String(DATA.pre_token_count) }), el('span', { text: 'Pre-token protocols in the snapshot' })),
      el('div', { class: 'stat' }, el('b', { text: DATA.as_of }), el('span', { text: 'Snapshot date (DefiLlama)' })));
    hero.appendChild(stats);
    wrap.appendChild(hero);

    var tabs = el('div', { class: 'tabs' },
      el('button', { type: 'button', 'aria-pressed': state.tab === 'board' ? 'true' : 'false', text: 'Board', onclick: function () { state.tab = 'board'; writeHash(); render(); } }),
      el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens — the comparables', onclick: function () { state.tab = 'live'; writeHash(); render(); } }),
      el('button', { type: 'button', 'aria-pressed': state.tab === 'model' ? 'true' : 'false', text: 'How the value is worked out', onclick: function () { state.tab = 'model'; writeHash(); render(); } }));
    wrap.appendChild(tabs);

    if (state.tab === 'board') wrap.appendChild(boardView());
    else if (state.tab === 'live') wrap.appendChild(liveView());
    else wrap.appendChild(modelView());

    wrap.appendChild(el('footer', { class: 'foot' },
      'Snapshot: DefiLlama protocols, fetched ' + DATA.as_of + '. A protocol is shown as pre-token when its DefiLlama record carries no token — the record is not proof, so a protocol may still have a token its record does not carry. Wrapped, staked and bridged products of tokens that already trade are left out. Model ' + DATA.model_version + '.'));
    app.appendChild(wrap);
    if (state.selected) openDetail(state.selected, false);
  }

  function boardView() {
    var box = el('div');
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', placeholder: 'Search name or slug…', value: state.q, 'aria-label': 'Search protocols' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var catSel = el('select', { 'aria-label': 'Category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c + ' (' + DATA.rows.filter(function (r) { return (r.category || 'Other') === c; }).length + ')' }); }));
    catSel.value = state.category;
    catSel.addEventListener('change', function () { state.category = catSel.value; writeHash(); render(); });
    var chainSel = el('select', { 'aria-label': 'Chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c }); }));
    chainSel.value = state.chain;
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    var scopeSel = el('select', { 'aria-label': 'Scope' },
      el('option', { value: 'all', text: 'Watchlist + early finds' }),
      el('option', { value: 'watchlist', text: 'Watchlist only' }),
      el('option', { value: 'early', text: 'Early finds only' }));
    scopeSel.value = state.scope;
    scopeSel.addEventListener('change', function () { state.scope = scopeSel.value; writeHash(); render(); });
    var list = sortedRows(rows());
    var controls = el('div', { class: 'controls' },
      el('label', { text: 'Search' }), search,
      el('label', { text: 'Category' }), catSel,
      el('label', { text: 'Chain' }), chainSel,
      el('label', { text: 'Scope' }), scopeSel,
      el('span', { class: 'count', text: list.length + ' of ' + DATA.rows.length + ' shown' }));
    box.appendChild(controls);

    if (list.length === 0) {
      box.appendChild(el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Loosen the search or pick another category.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.scope = 'all'; writeHash(); render(); } })));
      return box;
    }

    function sortHeader(key, label) {
      return el('th', {},
        el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } writeHash(); render(); } },
          label,
          state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' ▼' : ' ▲' }) : null));
    }
    var head = el('tr', {},
      sortHeader('rank', 'Rank'),
      sortHeader('name', 'Protocol'),
      sortHeader('tvl', 'TVL'),
      sortHeader('growth', '7d'),
      sortHeader('age', 'Age'),
      sortHeader('implied', 'Implied value'));
    var body = el('tbody');
    list.forEach(function (r) {
      var growthCls = r.change_7d === null ? '' : (r.change_7d >= 0 ? 'up' : 'down');
      var row = el('tr', { class: state.selected === r.slug ? 'selected' : '', onclick: function () { state.selected = r.slug; writeHash(); openDetail(r.slug, true); } },
        el('td', { class: 'rank num', text: '#' + r.rank }),
        el('td', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { text: r.slug + ' · ' + (r.category || 'Uncategorised') }),
          el('br'),
          el('span', { class: 'tag ' + (r.on_watchlist ? 'watch' : 'early'), text: r.on_watchlist ? 'Watchlist' : 'Early find' })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthCls, text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num implied', text: fmtUsd(r.implied_value_usd) }));
      body.appendChild(row);
    });
    box.appendChild(el('table', { class: 'board' }, el('thead', {}, head), body));
    box.appendChild(el('p', { class: 'note' },
      el('b', { text: 'Click any row' }),
      ' for the detail view: the model\u2019s working, the live comparables behind its multiple, and the six-step farm plan with costs and times. Ranks are the board\u2019s claim — sorting the table never re-ranks it.'));
    return box;
  }

  function liveView() {
    var box = el('div');
    box.appendChild(el('p', { class: 'note' },
      'These are the protocols whose token already trades. They are not ranked here — the market prices them. ',
      el('b', { text: 'They set the multiples' }),
      ': each pre-token protocol is priced off the median FDV/TVL of live tokens in its own category. A category with fewer than ' + DATA.model.min_category_comps + ' live peers falls back to the whole market\u2019s median of ' + fmtMult(DATA.global_median) + '.'));
    var body = el('tbody');
    DATA.live.forEach(function (r) {
      body.appendChild(el('tr', {},
        el('td', { class: 'name' }, el('b', { text: r.name }), el('span', { text: r.slug + ' · ' + (r.category || 'Uncategorised') })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num ' + (r.change_7d === null ? '' : (r.change_7d >= 0 ? 'up' : 'down')), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtMult(r.fdv_tvl) })));
    });
    box.appendChild(el('table', { class: 'board' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'Protocol' }),
        el('th', { class: 'num', text: 'TVL' }),
        el('th', { class: 'num', text: 'Market cap' }),
        el('th', { class: 'num', text: '7d' }),
        el('th', { class: 'num', text: 'FDV / TVL' }))),
      body));
    box.appendChild(el('p', { class: 'note' }, 'Top ' + DATA.live.length + ' live-token protocols by market cap, excluding exchanges. The multiple a pre-token protocol gets is the median of its own category\u2019s row set, not the multiple of any single peer.'));
    return box;
  }

  function modelView() {
    var box = el('div');
    var m = DATA.model;
    var panel = el('div', { class: 'panel' },
      el('h2', { text: 'The model, in full' }),
      el('p', {}, 'No name is ever special-cased: the same arithmetic scores every row, and every input is a figure the snapshot itself carries.'),
      el('div', { class: 'formula' },
        el('b', { text: 'implied = TVL × multiple × growth × maturity' })),
      el('p', {}, 'multiple — the median FDV/TVL of live-token protocols in the same category (at least ' + m.min_category_comps + ' of them), else the whole market\u2019s median of ' + fmtMult(DATA.global_median) + '.'),
      el('p', {}, 'growth — 1 + clamp(7-day TVL change, ' + m.growth_floor + '%, ' + m.growth_cap + '%) ÷ 100 × ' + m.growth_weight + '.'),
      el('p', {}, 'maturity — ' + m.maturity_floor + ' + min(age in days, ' + m.maturity_days + ') ÷ ' + m.maturity_days + ' × ' + m.maturity_range + '. A protocol with no listing date is scored at ' + m.unknown_age_days + ' days.'),
      el('h3', { text: 'Category multiples — what each category\u2019s live peers trade at' }));
    var body = el('tbody');
    DATA.multiples.forEach(function (row) {
      body.appendChild(el('tr', {},
        el('td', { text: row.category }),
        el('td', { class: 'num', text: String(row.comps) }),
        el('td', { class: 'num', text: fmtMult(row.median) }),
        el('td', { text: row.source === 'category' ? 'Category median' : 'Global median (too few peers)' })));
    });
    panel.appendChild(el('table', { class: 'model-table' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'Category' }),
        el('th', { class: 'num', text: 'Live peers' }),
        el('th', { class: 'num', text: 'Median FDV / TVL' }),
        el('th', { text: 'Multiple used' }))),
      body));
    panel.appendChild(el('h3', { text: 'What the board does not claim' }));
    panel.appendChild(el('p', {}, 'It does not predict whether or when a token is issued. A high implied value means the protocol would be worth a lot if it launched on its present record — not that it will launch, and not soon.'));
    panel.appendChild(el('p', {}, 'A protocol is shown as pre-token when its DefiLlama record carries no token. The record is not proof: a protocol on the board may still have a token its record does not carry.'));
    panel.appendChild(el('p', {}, 'Wrapped, staked and bridged products of tokens that already trade are left out, as are versioned pools and exchanges\u2019 own products — they are not launches waiting to happen.'));
    panel.appendChild(el('div', { class: 'warn' }, 'Farming costs real money and a token may never come. Never pay to claim anything: a real claim costs only gas, and the link is the one the protocol itself publishes.'));
    box.appendChild(panel);
    return box;
  }

  // ---- the detail view ----

  function openDetail(slug, fromClick) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) { state.selected = null; return; }
    var old = document.getElementById('detail');
    if (old) old.remove();
    var comps = DATA.live.filter(function (l) { return (l.category || 'Uncategorised') === (row.category || 'Uncategorised'); }).slice(0, 3);
    var steps = farmSteps(row);
    var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
    var inner = el('div', { class: 'detail-inner' });
    inner.appendChild(el('div', { class: 'detail-head' },
      el('div', {},
        el('h2', { id: 'detail-title', text: row.name }),
        el('div', { class: 'sub', text: row.slug + ' · ' + (row.category || 'Uncategorised') + ' · ' + (row.chains || []).join(', ') + (row.on_watchlist ? ' · Watchlist' : ' · Early find') })),
      el('button', { class: 'button close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); state.selected = null; writeHash(); render(); } })));
    inner.appendChild(el('div', { class: 'detail-grid' },
      el('div', { class: 'stat' }, el('b', { text: '#' + row.rank }), el('span', { text: 'Board rank' })),
      el('div', { class: 'stat' }, el('b', { text: fmtUsd(row.implied_value_usd) }), el('span', { text: 'Implied value' })),
      el('div', { class: 'stat' }, el('b', { text: fmtUsd(row.tvl_usd) }), el('span', { text: 'TVL' })),
      el('div', { class: 'stat' }, el('b', { text: fmtPct(row.change_7d) }), el('span', { text: 'TVL, 7 days' })),
      el('div', { class: 'stat' }, el('b', { text: fmtAge(row.age_days) }), el('span', { text: 'Tracked since ' + (row.listed_at || 'unknown') })),
      el('div', { class: 'stat' }, el('b', { text: fmtMult(row.multiple) }), el('span', { text: 'Multiple (' + row.comps + ' live peers)' })),
      el('div', { class: 'stat' }, el('b', { text: (row.chains || []).length > 2 ? (row.chains || []).length + ' chains · ' + row.chains[0] + ', ' + row.chains[1] + '…' : (row.chains || []).join(', ') || 'n/a' }), el('span', { text: 'Chains' })),
      el('div', { class: 'stat' }, el('b', { text: 'No token recorded' }), el('span', { text: 'DefiLlama record, ' + DATA.as_of }))));
    inner.appendChild(el('h3', { text: 'How the value is worked out' }));
    inner.appendChild(el('table', { class: 'model-table' },
      el('tbody', {},
        el('tr', {}, el('td', { text: 'TVL' }), el('td', { class: 'num', text: fmtUsdFull(row.tvl_usd) })),
        el('tr', {}, el('td', { text: '× category multiple (' + (row.multiple_source === 'category' ? 'median of ' + row.comps + ' live peers in ' + (row.category || 'this category') : 'global median — too few peers in this category') + ')' }), el('td', { class: 'num', text: fmtMult(row.multiple) })),
        el('tr', {}, el('td', { text: '= base value' }), el('td', { class: 'num', text: fmtUsdFull(row.base_usd) })),
        el('tr', {}, el('td', { text: '× growth multiplier (7d ' + fmtPct(row.change_7d) + ')' }), el('td', { class: 'num', text: row.growth_multiplier.toFixed(4) + 'x' })),
        el('tr', {}, el('td', { text: '× maturity multiplier (' + fmtAge(row.age_days) + ' tracked)' }), el('td', { class: 'num', text: row.maturity_multiplier.toFixed(4) + 'x' })),
        el('tr', { class: 'total' }, el('td', { text: '= implied value' }), el('td', { class: 'num', text: fmtUsdFull(row.implied_value_usd) })))));
    inner.appendChild(el('p', { class: 'note' }, 'Multipliers are shown to four decimal places; the board\u2019s value is the exact product. The same arithmetic scores every row — no name is special-cased.'));
    if (comps.length > 0) {
      inner.appendChild(el('h3', { text: 'Live peers in ' + (row.category || 'this category') }));
      var cbody = el('tbody');
      comps.forEach(function (l) {
        cbody.appendChild(el('tr', {},
          el('td', { text: l.name }),
          el('td', { class: 'num', text: fmtUsd(l.tvl_usd) }),
          el('td', { class: 'num', text: fmtUsd(l.mcap_usd) }),
          el('td', { class: 'num', text: fmtMult(l.fdv_tvl) })));
      });
      inner.appendChild(el('table', { class: 'comps' },
        el('thead', {}, el('tr', {},
          el('th', { text: 'Protocol' }),
          el('th', { class: 'num', text: 'TVL' }),
          el('th', { class: 'num', text: 'Market cap' }),
          el('th', { class: 'num', text: 'FDV / TVL' }))),
        cbody));
    }
    inner.appendChild(el('h3', { text: 'Farm plan — six steps' }));
    var list = el('ol', { class: 'steps' });
    steps.forEach(function (s) {
      list.appendChild(el('li', {},
        el('p', { text: s.text }),
        el('div', { class: 'cost' }, el('b', { text: 'Cost: ' }), s.cost + ' · ', el('b', { text: 'Time: ' }), s.time)));
    });
    inner.appendChild(list);
    dialog.appendChild(inner);
    app.appendChild(dialog);
    dialog.addEventListener('close', function () {
      if (state.selected === slug) { state.selected = null; writeHash(); render(); }
    });
    if (dialog.showModal) dialog.showModal();
  }

  window.addEventListener('hashchange', function () { readHash(); render(); });

  readHash();
  render();
})();
