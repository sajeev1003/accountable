/* Shared sample data and small SVG helpers for the three mockups.
   Every mockup shows the same figures, so they differ only in design.
   "Today" is Friday, December 18, 2026. */
(function () {
  const STAGES = [
    { key: 'new', name: 'New', color: '#06D6A0', ink: '#047E5E', tint: '#D2F8EE', on: '#073B4C', prob: 5 },
    { key: 'qualified', name: 'Qualified', color: '#FFC145', ink: '#8C6A26', tint: '#FFF4DE', on: '#073B4C', prob: 20 },
    { key: 'proposal', name: 'Proposal', color: '#F78C6B', ink: '#A35C47', tint: '#FEEAE4', on: '#073B4C', prob: 40 },
    { key: 'negotiation', name: 'Negotiation', color: '#118AB2', ink: '#0F789B', tint: '#D4EAF1', on: '#FFFFFF', prob: 70 },
    { key: 'won', name: 'Won', color: '#073B4C', ink: '#073B4C', tint: '#DAE2E4', on: '#FFFFFF', prob: 100 },
    { key: 'lost', name: 'Lost', color: '#EF476F', ink: '#C63B5C', tint: '#FCDEE5', on: '#FFFFFF', prob: 0 },
  ];

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenue = [142000, 96500, 188000, 121000, 236500, 174000, 205000, 158500, 262000, 219000, 284500, 131000];
  const won = [2, 2, 3, 2, 3, 2, 3, 2, 3, 3, 4, 2];
  const lost = [1, 0, 1, 2, 1, 1, 0, 2, 1, 1, 1, 1];

  const tiles = {
    revenueThisMonth: { value: 131000, deals: 2, lastMonth: 284500 },
    openPipeline: { value: 1486000, deals: 28 },
    expected: { value: 475000 },
    winRate: { value: 72, won: 31, lost: 12 },
    wonThisYear: 2218000,
  };

  // Value that reached each stage: open deals, plus deals won or lost in the last 12 months.
  const funnel = [
    { key: 'new', value: 4398000, count: 71, share: 100 },
    { key: 'qualified', value: 3898000, count: 61, share: 89 },
    { key: 'proposal', value: 3330000, count: 50, share: 76 },
    { key: 'negotiation', value: 2686000, count: 39, share: 61 },
    { key: 'won', value: 2218000, count: 31, share: 50 },
  ];

  const openByStage = [
    { key: 'new', count: 8, value: 412000, expected: 20600 },
    { key: 'qualified', count: 7, value: 356000, expected: 71200 },
    { key: 'proposal', count: 7, value: 398000, expected: 159200 },
    { key: 'negotiation', count: 6, value: 320000, expected: 224000 },
  ];

  const d = (name, org, value, close, late = false) => ({ name, org, value, close, late });
  const board = [
    { key: 'new', count: 8, value: 412000, expected: 20600, deals: [
      d('Rooftop solar 220 kW', 'Granite Peak Brewing', 96000, 'Feb 26, 2027'),
      d('EV chargers ×6', 'Lakeshore Clinic', 41000, 'Mar 12, 2027'),
      d('LED retrofit, warehouse', 'Harbor Logistics', 34500, 'Jan 29, 2027'),
      d('Battery storage 80 kWh', 'Fernhill Library Trust', 52000, 'Apr 2, 2027'),
      d('Energy audit, 4 sites', 'Copperline Grocers', 12000, 'Jan 15, 2027'),
      d('Solar carport 120 kW', 'Summit Self Storage', 138000, 'Apr 16, 2027'),
    ] },
    { key: 'qualified', count: 7, value: 356000, expected: 71200, deals: [
      d('Battery storage 150 kWh', 'Fairview Dairy', 118000, 'Feb 5, 2027'),
      d('Rooftop solar 140 kW', 'Stonebridge Fabrication', 88000, 'Dec 11, 2026', true),
      d('Solar carport 40 kW', 'Bluewater Marina', 52000, 'Mar 4, 2027'),
      d('LED retrofit, campus', 'Alder Valley Schools', 46000, 'Jan 22, 2027'),
      d('EV chargers ×4', 'Marlow Bakery Co.', 21000, 'Feb 18, 2027'),
    ] },
    { key: 'proposal', count: 7, value: 398000, expected: 159200, deals: [
      d('Rooftop solar 180 kW', 'Harbor Logistics', 164000, 'Dec 15, 2026', true),
      d('EV chargers ×12', 'Northgate Medical', 78000, 'Jan 20, 2027'),
      d('LED retrofit, 3 stores', 'Copperline Grocers', 52500, 'Jan 8, 2027'),
      d('Rooftop solar 45 kW', 'Fernhill Library Trust', 39000, 'Feb 11, 2027'),
      d('Battery storage 40 kWh', 'Lakeshore Clinic', 36500, 'Mar 3, 2027'),
    ] },
    { key: 'negotiation', count: 6, value: 320000, expected: 224000, deals: [
      d('Solar carport 90 kW', 'Riverside Property Group', 112000, 'Dec 30, 2026'),
      d('Battery storage 100 kWh', 'Pinecrest Hotels', 69000, 'Dec 9, 2026', true),
      d('Rooftop solar 60 kW', 'Bluewater Marina', 48000, 'Jan 7, 2027'),
      d('EV chargers ×8', 'Copperline Grocers', 44000, 'Jan 14, 2027'),
      d('LED retrofit, 4 floors', 'Northgate Medical', 27000, 'Jan 21, 2027'),
    ] },
    { key: 'won', count: 31, value: 2218000, expected: 2218000, deals: [
      d('Battery storage 250 kWh', 'Alder Valley Schools', 96000, 'Dec 18, 2026'),
      d('LED retrofit, 2 hotels', 'Pinecrest Hotels', 35000, 'Dec 4, 2026'),
      d('Rooftop solar 300 kW', 'Stonebridge Fabrication', 168000, 'Nov 26, 2026'),
      d('EV chargers ×10', 'Northgate Medical', 70500, 'Nov 17, 2026'),
      d('LED retrofit, 2 sites', 'Bluewater Marina', 28000, 'Nov 10, 2026'),
      d('Energy audit, 6 sites', 'Riverside Property Group', 18000, 'Nov 3, 2026'),
    ] },
    { key: 'lost', count: 12, value: 694000, expected: 0, deals: [
      d('EV chargers ×20', 'Summit Self Storage', 96000, 'Dec 2, 2026'),
      d('Rooftop solar 75 kW', 'Marlow Bakery Co.', 58000, 'Nov 19, 2026'),
      d('LED retrofit, depot', 'Harbor Logistics', 22000, 'Oct 28, 2026'),
      d('Battery storage 60 kWh', 'Granite Peak Brewing', 47000, 'Oct 6, 2026'),
    ] },
  ];

  const followUps = {
    overdue: { total: 6, items: [
      { text: 'Send revised battery sizing', record: 'Rooftop solar 180 kW', kind: 'deal', due: 'Dec 12', note: '6 days overdue' },
      { text: 'Call back about rebate paperwork', record: 'Marcus Bell', kind: 'contact', due: 'Dec 15', note: '3 days overdue' },
      { text: 'Chase the signed proposal', record: 'LED retrofit, 3 stores', kind: 'deal', due: 'Dec 16', note: '2 days overdue' },
    ] },
    today: { total: 2, items: [
      { text: 'Book a site visit for charger locations', record: 'EV chargers ×12', kind: 'deal', due: 'Today' },
      { text: 'Email the updated quote', record: 'Dana Ruiz', kind: 'contact', due: 'Today' },
    ] },
    upcoming: { total: 8, items: [
      { text: 'Kick-off call for the install schedule', record: 'Battery storage 250 kWh', kind: 'deal', due: 'Dec 21' },
      { text: 'Send the cold-storage case study', record: 'Theo Lindqvist', kind: 'contact', due: 'Dec 23' },
      { text: 'Check the financing approval', record: 'Solar carport 90 kW', kind: 'deal', due: 'Dec 29' },
    ] },
  };

  const recent = [
    { type: 'stage', text: 'Moved from Proposal to Negotiation', record: 'Solar carport 90 kW', when: '1 hour ago' },
    { type: 'won', text: 'Moved from Negotiation to Won', record: 'Battery storage 250 kWh', when: '3 hours ago' },
    { type: 'status', text: 'Became a customer when Battery storage 250 kWh was won', record: 'Hana Okafor', when: '3 hours ago' },
    { type: 'call', text: 'Talked through the rebate timeline. Wants numbers by Monday.', record: 'Marcus Bell', when: 'Yesterday' },
    { type: 'email', text: 'Sent the revised quote with the 10-year warranty', record: 'Dana Ruiz', when: 'Yesterday' },
    { type: 'note', text: 'Roof survey booked for January 6', record: 'Rooftop solar 180 kW', when: '2 days ago' },
    { type: 'stage', text: 'Moved from Qualified to Proposal', record: 'LED retrofit, 3 stores', when: '2 days ago' },
    { type: 'call', text: 'Intro call. Interested in a carport canopy for the staff lot.', record: 'Luis Ortega', when: '3 days ago' },
    { type: 'email', text: 'Shared site photos and the panel layout', record: 'Priya Raman', when: '4 days ago' },
    { type: 'note', text: 'Board meeting moved to January. Decision after that.', record: 'Battery storage 100 kWh', when: '5 days ago' },
  ];

  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const moneyShort = (n) => {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1000) return '$' + Math.round(n / 1000) + 'k';
    return '$' + n;
  };

  // Lucide icon paths (ISC licence), inlined so the mockups need no icon library.
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    organizations: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    pipeline: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    won: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    status: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    menu: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    late: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  };

  const icon = (name, size = 18, stroke = 1.75) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  const hydrateIcons = (root = document) => {
    root.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size || 18), Number(el.dataset.stroke || 1.75));
    });
  };

  // Draws into an element sized by CSS, so charts are crisp at any width.
  // Draws again once the fonts load, since text can change the layout around the chart.
  const mount = (el, draw) => {
    const run = () => { el.innerHTML = ''; el.innerHTML = draw(el.clientWidth, el.clientHeight); };
    run();
    document.fonts.ready.then(run);
  };

  function smoothPath(pts) {
    let path = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      path += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return path;
  }

  // Revenue won by month: a Sea Green line with one soft fill, the brand's single allowed gradient.
  function lineChart(o) {
    const { w, h } = o;
    const pad = { l: 52, r: 18, t: 18, b: 30, ...(o.pad || {}) };
    const max = o.max || 300000;
    const ticks = o.ticks || [0, 100000, 200000, 300000];
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const x = (i) => pad.l + (iw * i) / (revenue.length - 1);
    const y = (v) => pad.t + ih - (ih * v) / max;
    const pts = revenue.map((v, i) => [x(i), y(v)]);
    const line = smoothPath(pts);
    const area = `${line} L${x(revenue.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
    const grid = ticks.map((t) =>
      `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid || '#E4EBED'}"/>` +
      `<text x="${pad.l - 12}" y="${y(t) + 4}" text-anchor="end" class="axis">${moneyShort(t)}</text>`).join('');
    const xl = months.map((m, i) => `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" class="axis${i === 11 ? ' axis-now' : ''}">${m}</text>`).join('');
    const dots = pts.map((p, i) => i === pts.length - 1
      ? `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#06D6A0" stroke="#fff" stroke-width="3"/>`
      : (o.dots ? `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="#047E5E" stroke-width="2"/>` : '')).join('');
    const peak = revenue.indexOf(Math.max(...revenue));
    const tip = !o.tip ? '' :
      `<g transform="translate(${x(peak)},${y(revenue[peak]) - 14})"><rect x="-58" y="-34" width="116" height="30" rx="8" fill="#073B4C"/>` +
      `<text x="0" y="-15" text-anchor="middle" class="tip">${money(revenue[peak])}</text></g>`;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Revenue won by month">
      <defs><linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06D6A0" stop-opacity="0.28"/><stop offset="1" stop-color="#06D6A0" stop-opacity="0"/></linearGradient></defs>
      ${grid}<path d="${area}" fill="url(#rev-fill)"/>
      <path d="${line}" fill="none" stroke="#06D6A0" stroke-width="3" stroke-linecap="round"/>
      ${dots}${tip}${xl}</svg>`;
  }

  const roundTop = (x, y, w, h, r) => {
    r = Math.min(r, h, w / 2);
    if (h <= 0) return '';
    return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
  };

  // Deals won and lost by month, as grouped bars: Won Midnight, Lost Raspberry.
  function barChart(o) {
    const { w, h } = o;
    const pad = { l: 28, r: 10, t: 14, b: 30, ...(o.pad || {}) };
    const max = 5, ticks = [0, 1, 2, 3, 4, 5];
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const gw = iw / months.length;
    const bw = Math.min(o.barWidth || 11, gw * 0.32);
    const y = (v) => pad.t + ih - (ih * v) / max;
    const grid = ticks.map((t) =>
      `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? '#CDD8DB' : '#EEF2F3'}"/>` +
      (t % 2 === 0 ? `<text x="${pad.l - 10}" y="${y(t) + 4}" text-anchor="end" class="axis">${t}</text>` : '')).join('');
    const bars = months.map((m, i) => {
      const cx = pad.l + gw * i + gw / 2;
      return `<path d="${roundTop(cx - bw - 1.5, y(won[i]), bw, y(0) - y(won[i]), 3)}" fill="#073B4C"/>` +
        `<path d="${roundTop(cx + 1.5, y(lost[i]), bw, y(0) - y(lost[i]), 3)}" fill="#EF476F"/>` +
        `<text x="${cx}" y="${h - 8}" text-anchor="middle" class="axis${i === 11 ? ' axis-now' : ''}">${m}</text>`;
    }).join('');
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Deals won and lost by month">${grid}${bars}</svg>`;
  }

  // A small ring showing a deal's probability of close, in its stage colour.
  const ring = (pct, color, size = 22) => {
    const r = size / 2 - 3, c = 2 * Math.PI * r;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#E4EBED" stroke-width="3"/>
      ${pct > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"
        stroke-dasharray="${(c * pct) / 100} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}</svg>`;
  };

  window.MOCK = {
    STAGES, stage: (k) => STAGES.find((s) => s.key === k),
    months, revenue, won, lost, tiles, funnel, openByStage, board, followUps, recent,
    money, moneyShort, icon, hydrateIcons, mount, lineChart, barChart, ring,
  };
})();
