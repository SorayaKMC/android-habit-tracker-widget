// Habit tracker as an Art Nouveau garden: one vine per habit, one bud per time in its goal. A bud blooms when you log it.
// A habit is { id, name, n, per }: per is "day", "week" or "month", n is how many times.
const START = [
  { id: 0, name: "Meditation", n: 1, per: "day" },
  { id: 1, name: "Long dog walk", n: 3, per: "week" },
  { id: 2, name: "Exercise", n: 4, per: "week" },
  { id: 3, name: "Nature hike", n: 2, per: "month" },
];
const MAX = 24, KEEP = 70, MONDAY = 1;   // habits at most, days of history, first day of the week

// COLORS: day, night
const M = Modifier, P = ColorProvider;
const SAGE = ["#DCE3CF", "#26332B"], CREAM = ["#F1E8D2", "#2B2C25"], PEACH = ["#EDDCBC", "#332A20"];
const BROWN = P("#3A2F26", "#15110D"), INK = P("#33281F", "#F6EBD3"), SOFT = P("#665542", "#CBBD9F"), GOLD = P("#B98E45", "#B98E45"), SAND = P("#E3CFA5", "#4A3D2A"), PAPER = P("#FBF5E6", "#1F1C17"), LINE = P("#3A2F26", "#14100C");
const STEM = P("#6A8259", "#7E9A6B"), BUD = P("#D3D9BB", "#4A5A42"), DONE = P("#4F7046", "#9DC08C"), ONDONE = P("#FFFFFF", "#15200F"), RING = P("#665542", "#8C7A62"), HEART = P("#3A2F26", "#2B2018");
const BLOOMS = [["#D9663B", "#E57A4E"], ["#9C86BE", "#B29DD4"], ["#C25A57", "#D9736F"], ["#E3A05F", "#F0B57C"], ["#7E4A66", "#B0708F"], ["#DE8C80", "#EFA79C"], ["#FFF9EA", "#FBF4E2"]];
const mix = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("");
const budOf = h => P(...BLOOMS[h.id % BLOOMS.length].map((c, i) => mix(c, CREAM[i], 0.45)));
const colorOf = h => P(...BLOOMS[h.id % BLOOMS.length]);

// DATES
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(when))) p[type] = +value; return dayAt(p.year, p.month, p.day); };
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// HABITS
const today = ctx => dayOf(ctx.now, ctx.timeZone);
const live = ctx => ctx.state.habits.filter(h => !h.gone);
const logged = (ctx, h, day) => (ctx.state.log[day] ?? []).includes(h.id);
const goalOf = h => (h.per === "day" ? 7 : h.n);   // a daily habit shows its week: 7 beads
const countOf = (ctx, h) => { const t = today(ctx), first = h.per === "month" ? t - partsOf(t).n + 1 : weekOf(t, MONDAY)[0]; return daysFrom(first, t - first + 1).filter(day => logged(ctx, h, day)).length; };
const met = (ctx, h) => logged(ctx, h, today(ctx)) || (h.per !== "day" && countOf(ctx, h) >= h.n);
const toGo = ctx => live(ctx).filter(h => !met(ctx, h)).length;
const planOf = h => (h.per === "day" ? "Daily" : h.n + " a " + h.per);
const progress = (ctx, h, long) => { const c = countOf(ctx, h), g = goalOf(h); return long ? c + " of " + g + " this " + (h.per === "month" ? "month" : "week") : c + "/" + g + (h.per === "month" ? " month" : " week"); };

// "Yoga 3x week", "Hike twice a month", "Floss daily". With no plan in the words: daily
const WORDS = { once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5, six: 6 };
const parse = text => {
  const t = text.trim(), plan = (name, n, unit) => {
    const u = unit.toLowerCase(), per = u[0] === "m" ? "month" : u[0] === "w" ? "week" : "day", k = Math.max(1, Math.min(per === "month" ? 31 : 7, n));
    return per === "day" || (per === "week" && k === 7) ? { name, n: 1, per: "day" } : { name, n: k, per };
  };
  let m = t.match(/^(.*?)[\s,:-]+(\d+|once|one|twice|two|three|four|five|six)\s*(?:x|times)?\s*(?:\/|a\b|per\b|each\b|every\b)?\s*(day|week|wk|month|mo)s?$/i);
  if (m) return plan(m[1], WORDS[m[2].toLowerCase()] ?? +m[2], m[3]);
  m = t.match(/^(.*?)[\s,:-]+(?:(?:every|each)\s+(day|week|month)|(daily|weekly|monthly))$/i);
  if (m) return plan(m[1], 1, m[2] ?? m[3]);
  m = t.match(/^(.*?)[\s,:-]+(\d+)\s*(?:x|times)$/i);
  return m ? plan(m[1], +m[2], "week") : plan(t, 1, "day");
};
// The same words to change a habit: a name, a plan ("4x week") or both. What is not typed stays
const change = (h, text) => {
  const t = text.trim(), only = parse("? " + t), p = parse(t);
  return only.name === "?" ? { ...only, name: h.name } : p.name === t ? { name: t, n: h.n, per: h.per } : p;
};
// Less and more often, for the minus and plus keys
const LADDER = [[1, "month"], [2, "month"], [3, "month"], [1, "week"], [2, "week"], [3, "week"], [4, "week"], [5, "week"], [6, "week"], [1, "day"]];
const rate = (n, per) => n * { day: 30.4, week: 4.35, month: 1 }[per];
const nextPlan = (h, by) => { const r = rate(h.n, h.per); return by > 0 ? LADDER.find(([n, per]) => rate(n, per) > r + 0.01) : LADDER.findLast(([n, per]) => rate(n, per) < r - 0.01); };

// PARTS
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 ? { lineHeight: size * 1.2 } : {}), ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const button = (says, icon, onClick, enabled = true, s = 40) => Box((enabled ? M : M.alpha(0.5)).size(s).clip(CircleShape).background(LINE).clickable(onClick, { enabled }).padding(1.5), Box(M.fillMaxSize().background(GOLD, CircleShape), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { tint: "#241A12", bold: true, contentDescription: says })));
// DRAWING. A flower is 1 path of 5 petals, so a long row stays light
const at = (x, y, r, a) => (x + r * Math.sin(a)).toFixed(1) + " " + (y - r * Math.cos(a)).toFixed(1);
const petals = (x, y, r) => "M" + at(x, y, r * 0.45, 0) + [0, 1, 2, 3, 4].map(i => { const a = i * 1.2566; return "C" + at(x, y, r * 1.35, a + 0.05) + " " + at(x, y, r * 1.35, a + 1.2) + " " + at(x, y, r * 0.45, a + 1.2566); }).join("");
const bud = (x, y, r) => "M" + x + " " + (y + r * 0.8) + "Q" + (x - r) + " " + y + " " + x + " " + (y - r) + "Q" + (x + r) + " " + y + " " + x + " " + (y + r * 0.8);
const leaf = (x, y, l, up) => "M" + x + " " + y + "q" + l * 0.2 + " " + -up * l * 0.6 + " " + l + " " + -up * l * 0.6 + "q" + -l * 0.2 + " " + up * l * 0.6 + " " + -l + " " + up * l * 0.6;
const thin = width => ({ style: Stroke({ width, cap: StrokeCap.Round, join: StrokeJoin.Round }) });
const fill = (d, svg, color, more) => svg && d.drawPath({ path: Path(svg), color, ...more });
const inked = (d, svg, color, width = 1) => { fill(d, svg, color); fill(d, svg, LINE, thin(width)); };
const dots = (d, points, r, color) => points.forEach(([x, y]) => d.drawCircle({ color, radius: r, center: Offset(x, y) }));
const flower = (r, color) => Canvas(M.size(2 * r, 2 * r), d => { inked(d, petals(r, r, r * 0.9), color); dots(d, [[r, r]], r * 0.28, HEART); });
const vine = (ctx, h, room, high, says) => {
  const g = goalOf(h), c = Math.min(g, countOf(ctx, h)), p = Math.min(high * 1.7, room / g), r = Math.min(high, p) / 2 - 0.5, y = high / 2, xs = Array.from({ length: g }, (_, i) => p * (i + 0.5)), turns = Math.max(2, Math.min(40, Math.round(room / (high * 1.7)))), u = room / turns;
  const sway = "M0 " + y + Array.from({ length: turns }, (_, i) => "q" + u / 2 + " " + (i % 2 ? 1 : -1) * high * 0.3 + " " + u + " 0").join("");
  const leaves = Array.from({ length: turns - 1 }, (_, i) => leaf(u * (i + 1) - 2, y, high * 0.55, i % 2 ? 1 : -1)).join("");
  return Canvas(M.size(room, high), { contentDescription: says ?? "" }, d => {
    fill(d, sway, STEM, thin(2)); fill(d, leaves, STEM);
    inked(d, xs.slice(c).map(x => bud(x, y, Math.min(r, high * 0.4, 9))).join(""), budOf(h));
    inked(d, xs.slice(0, c).map(x => petals(x, y, r)).join(""), colorOf(h));
    if (r > 3) dots(d, xs.slice(0, c).slice(0, 12).map(x => [x, y]), r * 0.3, HEART);
  });
};
// The medallion: the count to go. The beads on its rim turn gold as the day fills up
const medal = (ctx, s) => {
  const all = live(ctx).length, left = toGo(ctx), n = 16, lit = all ? Math.round((all - left) / all * n) : 0, [top, low] = !all ? ["No", "habits"] : left ? [left, "to go"] : ["All", "done"];
  return Box(M.size(s), { contentAlignment: Alignment.Center }, Canvas(M.matchParentSize(), { viewport: [100, 100] }, d => {
    dots(d, [[50, 50]], 50, LINE); dots(d, [[50, 50]], 48.5, SAND); dots(d, [[50, 50]], 40, LINE); dots(d, [[50, 50]], 38.5, PAPER);
    Array.from({ length: n }, (_, i) => dots(d, [at(50, 50, 44.2, i * 2 * Math.PI / n).split(" ").map(Number)], i < lit ? 3.2 : 2.2, i < lit ? GOLD : P("#DE8C80", "#DE8C80")));
  }), Column({ horizontalAlignment: Alignment.CenterHorizontally }, Text(String(top), { fontSize: s >= 80 ? 28 : 18, lineHeight: s >= 80 ? 30 : 19, fontFamily: FontFamily.Serif, fontWeight: FontWeight.Bold, color: INK, letterSpacing: 0, maxLines: 1 }), say(low, 13, FontWeight.SemiBold, SOFT, M, { lineHeight: 14 })));
};
// A curled tendril with 2 daisies, beside the medallion
const sprig = (m, flip) => Canvas(m, { viewport: [70, 80] }, d => d.scale(flip ? -1 : 1, 1, Offset(35, 40), () => {
  fill(d, "M68 74C40 72 16 58 18 34C19 18 36 8 46 18C53 26 44 35 37 29", LINE, thin(4.5)); fill(d, "M68 74C40 72 16 58 18 34C19 18 36 8 46 18C53 26 44 35 37 29", STEM, thin(2.8));
  inked(d, leaf(24, 54, 22, 1) + leaf(44, 69, 20, 1) + "M19 42q-14 -2 -17 -14q15 1 17 14", STEM);
  inked(d, petals(20, 30, 8) + petals(50, 72, 7), P("#FFF9EA", "#FBF4E2")); dots(d, [[20, 30], [50, 72]], 2.4, GOLD);
}));
const mid = { verticalAlignment: Alignment.CenterVertically };

widget = {
  initialState: { habits: START, log: {}, next: 4, edit: false },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  leftOut: { small: ["step", "remove"], wide: ["step"], tall: ["step", "remove"] },
  actions: {
    toggle(ctx, a) {
      const t = today(ctx), ids = ctx.state.log[t] ?? [], log = Object.fromEntries(Object.entries(ctx.state.log).filter(([day]) => +day > t - KEEP));
      log[t] = ids.includes(a.id) ? ids.filter(id => id !== a.id) : [...ids, a.id];
      ctx.state.log = log;
    },
    add(ctx, a) {   // with an id it changes that habit. A name that is there already gets the new plan. Both keep the history
      if (a.id !== undefined) { ctx.state.habits = ctx.state.habits.map(h => (h.id === a.id ? { ...h, ...change(h, a.text) } : h)); return; }
      const { name, n, per } = parse(a.text), old = ctx.state.habits.find(h => h.name.toLowerCase() === name.toLowerCase());
      if (!name) throw new Error("no name");
      if (old) { ctx.state.habits = ctx.state.habits.map(h => (h === old ? { id: h.id, name: h.name, n, per } : h)); return; }
      if (ctx.state.habits.length >= MAX) throw new Error("full");
      ctx.state.habits = [...ctx.state.habits, { id: ctx.state.next++, name, n, per }];
    },
    edit(ctx) { if (ctx.state.edit) ctx.state.habits = live(ctx); ctx.state.edit = !ctx.state.edit; },
    step(ctx, a) { ctx.state.habits = ctx.state.habits.map(h => { const to = h.id === a.id && nextPlan(h, a.by); return to ? { ...h, n: to[0], per: to[1] } : h; }); },
    remove(ctx, a) { ctx.state.habits = ctx.state.habits.map(h => (h.id === a.id ? { ...h, gone: !h.gone } : h)); },   // can be taken back until Done
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, size = ctx.size, flat = H < 160, t = today(ctx), edit = ctx.state.edit;
    const list = edit ? ctx.state.habits : live(ctx), full = ctx.state.habits.length >= MAX, side = size === "wide", block = H >= 480 && !side;
    const slim = W < 170 || flat, T = slim ? 5 : 8, E = slim ? 11 : 14, s = flat ? 64 : side ? (W < 300 || H < 190 ? 68 : 88) : slim ? 62 : size === "small" ? 68 : H < 340 ? 76 : 92;
    const headW = side && !flat ? s + 2 * E - 4 : 0, listW = W - 2 * T - (flat ? 2 * E + 124 : side ? headW + E + 4 : 2 * E), narrow = listW < 150, roomy = listW >= 230, trim = narrow && !slim && size === "small";
    const ks = flat || W < 150 || size === "small" ? 32 : side && s < 80 ? 36 : 40, add = button(full ? "Full" : "Add a habit", "add", action("add"), !full, ks), pen = button(edit ? "Done editing" : "Edit habits", edit ? "check" : "edit", action("edit"), true, ks), keys = Column({ verticalArrangement: Arrangement.spacedBy(4) }, pen, add);

    const nth = h => (list.filter(o => o.name === h.name).length > 1 ? ", " + (list.indexOf(h) + 1) + " of " + list.length : "");   // tells 2 habits of one name apart for TalkBack
    const row = (h, k) => {
      const on = logged(ctx, h, t), room = Math.floor(listW - (narrow ? 30 : 36)) - 1, meta = !narrow && !roomy, tallV = side ? (narrow ? 14 : 16) : Math.max(narrow ? 14 : 18, Math.min(30, Math.floor(rowsH / k) - (narrow ? 42 : 34)));
      const dot = Box((on ? M.size(24).background(DONE, CircleShape) : M.size(24).border(2.5, RING, CircleShape)).semantics({ contentDescription: (on ? "Done today" : "Not done today") + nth(h) }), { contentAlignment: Alignment.Center }, on ? Icon("check", M.size(16), { tint: ONDONE, bold: true }) : null);
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).toggleable(on, action("toggle", { id: h.id })), { ...mid, horizontalArrangement: Arrangement.spacedBy(narrow ? 6 : 12) }, dot,
        Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(narrow ? 3 : side ? 1 : 4) },
          Row(mid, say(h.name, narrow ? 13 : 15, FontWeight.SemiBold, INK, M.weight(1), { maxLines: narrow && !trim ? 2 : 1 }), roomy ? say(progress(ctx, h, true), 13, FontWeight.Normal, SOFT) : null),
          Row(mid, vine(ctx, h, room - (meta ? 70 : 0), tallV, narrow ? progress(ctx, h, true) : null), meta ? say(progress(ctx, h), 13, FontWeight.Normal, SOFT, M.weight(1), { textAlign: TextAlign.End }) : null)));
    };
    const small = (says, icon, onClick, enabled = true) => Box((enabled ? M : M.alpha(0.4)).size(32).clickable(onClick, { enabled }), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { tint: INK, bold: true, contentDescription: says }));
    // To edit: a tap on the name takes new words. Steps stand in large only, the bin where a name still fits beside it
    const bin = listW >= 110, spare = listW - (bin ? 32 : 0) - (size === "large" ? 64 : 0), petal = spare >= 140, lines = spare < 110 ? 2 : 1;
    const editRow = (h, k) => {
      const called = h.name + nth(h);
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), mid,
        Row(h.gone ? M.weight(1) : M.weight(1).heightIn({ min: 34 }).clickable(action("add", { id: h.id })), { ...mid, horizontalArrangement: Arrangement.spacedBy(8) }, petal ? flower(10, h.gone ? BUD : colorOf(h)) : null,
          Column(M.weight(1), say(h.name, roomy ? 15 : 13, FontWeight.SemiBold, h.gone ? SOFT : INK, M, { maxLines: lines }),
            Row({ ...mid, horizontalArrangement: Arrangement.spacedBy(4) }, say(h.gone ? "Removed" : planOf(h), 13, FontWeight.Normal, SOFT), h.gone ? null : Icon("edit", M.size(14), { tint: SOFT, contentDescription: "Change " + called })))),
        h.gone || size !== "large" ? null : [small("Less often, " + called, "minus", action("step", { id: h.id, by: -1 }), !!nextPlan(h, -1)), small("More often, " + called, "add", action("step", { id: h.id, by: 1 }), !!nextPlan(h, 1))],
        bin && small((h.gone ? "Keep " : "Remove ") + called, h.gone ? "arrowBendUpLeft" : "trash", action("remove", { id: h.id })));
    };

    const week = weekOf(t, MONDAY), inner = H - 2 * T - (side ? 12 : s + 34), rowsH = block ? inner * 0.62 : inner;
    const k = Math.min(Math.max(1, list.length), fits(rowsH, edit ? (lines > 1 ? 58 : 42) : trim ? 42 : narrow ? 58 : side ? 41 : 48, ctx));
    const rows = m => (list.length ? LazyColumn(m, items(list, { key: h => h.id }, h => (edit ? editRow : row)(h, k))) : Row(m, { ...mid, horizontalArrangement: Arrangement.SpaceEvenly }, BLOOMS.slice(0, narrow ? 2 : 4).map(c => flower(narrow ? 16 : 24, P(...c)))));

    // This week, a stem a day: a flower for each habit done, and for today a bud for each still to go
    const upright = day => {
      const now = day === t, all = live(ctx), f = Math.min(18, Math.floor(listW / 7) - 1) / 2, most = Math.min(6, Math.max(2, Math.floor((inner * 0.38 - 70) / 18)));
      const done = all.filter(h => logged(ctx, h, day)).slice(0, most), open = now ? all.filter(h => !met(ctx, h)).slice(0, most - done.length) : [];
      return Column(M.weight(1).fillMaxHeight(), { horizontalAlignment: Alignment.CenterHorizontally },
        Box(M.weight(1).fillMaxWidth(), { contentAlignment: Alignment.BottomCenter }, Box(M.width(2).fillMaxHeight(now || done.length ? 1 : 0.35).background(STEM)),
          Column(open.map(h => Canvas(M.size(2 * f, 2 * f), d => inked(d, bud(f, f, f * 0.83), budOf(h)))), done.reverse().map(h => flower(f, colorOf(h))))),
        say(sayDay(day, ctx.locale, { weekday: "narrow" }), 13, now ? FontWeight.Bold : FontWeight.Normal, now ? INK : SOFT, M.padding({ top: 3 })));
    };
    const gold = m => Box(m.background(GOLD)), jewel = Canvas(M.size(10, 10), d => fill(d, "M5 0L9 5L5 10L1 5Z", GOLD));
    const rule = Row(M.fillMaxWidth().height(10).padding({ horizontal: E }), { ...mid, horizontalArrangement: Arrangement.spacedBy(5) }, gold(M.weight(1).height(1.5)), jewel, gold(M.weight(1).height(1.5)));
    const cx = side ? T + E + s / 2 : slim || size !== "large" ? T + E + s / 2 : W / 2, cy = side ? H / 2 : T + 10 + s / 2;
    const ground = Brush.verticalGradient([SAGE, CREAM, PEACH].map(c => P(...c)));
    const sun = "M" + Array.from({ length: 28 }, (_, i) => at(cx - T, cy - T, s / 2, i * Math.PI / 14) + "L" + at(cx - T, cy - T, 900, i * Math.PI / 14)).join("M");
    const frame = (...kids) => MaterialTheme({ colorScheme: { primary: DONE, onPrimary: ONDONE } }, Surface({ color: BROWN, contentColor: INK }, Box(M.padding(T).fillMaxSize().clip(WidgetCornerShape).background(ground),
      Canvas(M.matchParentSize().clip(WidgetCornerShape), d => fill(d, sun, Color(0x1AB98E45), thin(2))), Box(M.matchParentSize().padding(3).border(1.5, GOLD, WidgetCornerShape)), ...kids)));

    if (flat) return frame(Row(M.fillMaxSize().padding({ horizontal: E }), { ...mid, horizontalArrangement: Arrangement.spacedBy(10) }, medal(ctx, s), rows(M.weight(1).fillMaxHeight().padding({ vertical: 6 })), keys));
    if (side) return frame(Row(M.fillMaxSize(), Column(M.width(headW).fillMaxHeight().padding({ vertical: 10 }), { horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.SpaceEvenly }, medal(ctx, s), Row({ horizontalArrangement: Arrangement.spacedBy(6) }, pen, add)),
      rows(M.weight(1).fillMaxHeight().padding({ start: 4, end: E, vertical: 6 }))));
    const head = size === "large" ? [pen, W >= 330 ? sprig(M.weight(1).height(s * 0.85)) : Spacer(M.weight(1)), medal(ctx, s), W >= 330 ? sprig(M.weight(1).height(s * 0.85), true) : Spacer(M.weight(1)), add] : [medal(ctx, s), Spacer(M.weight(1)), keys];
    return frame(Column(M.fillMaxSize(), Row(M.fillMaxWidth().padding({ horizontal: E, top: 10, bottom: 4 }), mid, head), rule,
      rows(M.weight(block ? 0.62 : 1).fillMaxWidth().padding({ horizontal: E, bottom: 8 })),
      block && [rule, Column(M.weight(0.38).padding({ horizontal: E, top: 4, bottom: 10 }), say("This week", 13, FontWeight.SemiBold, SOFT), Row(M.weight(1).padding({ top: 4 }), week.map(upright)))]));
  },
  lockScreen: {
    circular: ctx => { const all = live(ctx).length, left = toGo(ctx); return Box(M.fillMaxSize().padding(4).semantics({ contentDescription: "Habits, " + left + " to go" }), { contentAlignment: Alignment.Center },
      CircularProgressIndicator(M.fillMaxSize(), { progress: all ? (all - left) / all : 0, color: Color.White, trackColor: Color(0x40FFFFFF) }),
      Column(M.padding(8), { horizontalAlignment: Alignment.CenterHorizontally }, Icon("checkCircle", M.size(14)), Text(left, { fontSize: 18, fontWeight: 700, lineHeight: 20 }))); },
    rectangular: ctx => Column(M.fillMaxSize().padding({ horizontal: 18, vertical: 8 }), { verticalArrangement: Arrangement.Center }, Text("Habits", { fontSize: 12 }), Text(!live(ctx).length ? "None yet" : toGo(ctx) ? toGo(ctx) + " to go" : "All done", { fontSize: 18, fontWeight: 700, maxLines: 1 })),
  },
};
