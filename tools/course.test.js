const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const context = { window: {} };
for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  if (match[1].includes('window.TANGO_COURSE =') || match[1].includes('window.TANGO_EN ='))
    vm.runInNewContext(match[1], context);
}
const course = context.window.TANGO_COURSE,
  l5 = course.find((l) => l.id === 'l5');
test('Lesson 5 kanji covers exactly the eight characters from the supplied page', () => {
  const note = l5.notes.find((n) => n.t === 'Кандзи урока 5: 山・川・元・気・天・私・今・田');
  assert.equal(
    note.b
      .find((b) => b.tb)
      .tb.r.map((r) => r[0])
      .join(''),
    '山川元気天私今田'
  );
  assert.equal(l5.topics.find((t) => t.id === 'l5kanjiWords').items.length, 12);
});
test('New vocabulary does not duplicate existing progress IDs', () => {
  const topic = l5.topics.find((t) => t.id === 'l5kanjiWords');
  const existing = new Set(
    course.flatMap((l) =>
      l.topics.filter((t) => t.id !== topic.id).flatMap((t) => t.items.map((w) => w[0] + '|' + w[1]))
    )
  );
  const own = new Set();
  for (const w of topic.items) {
    const key = w[0] + '|' + w[1];
    assert(!existing.has(key), key);
    assert(!own.has(key), key);
    own.add(key);
    assert(w.every((v) => v !== undefined));
  }
});
test('Kanji reading exercises have a unique answer and distractors', () => {
  const drill = l5.drills.find((d) => d.id === 'l5kanjiRead');
  assert.equal(drill.items.length, 12);
  for (const q of drill.items) {
    assert(!q.w.includes(q.a));
    assert.equal(new Set(q.w).size, q.w.length);
    assert(q.jp && q.ex);
  }
  assert.equal(drill.items.find((q) => q.jp === '富士山').a, 'ふじさん');
  assert.equal(drill.items.find((q) => q.jp === '元日').a, 'がんじつ');
});

test('Lesson 5 continuation covers the six new kanji and unique vocabulary', () => {
  const topic = l5.topics.find((t) => t.id === 'l5kanjiPeople');
  const note = l5.notes.find((n) => n.t.includes('продолжение:'));
  assert.equal(
    note.b
      .find((b) => b.tb)
      .tb.r.map((r) => r[0])
      .join(''),
    '女男見行食飲'
  );
  assert.equal(topic.items.length, 16);
  const ids = new Set(
    course.flatMap((l) =>
      l.topics.filter((t) => t.id !== topic.id).flatMap((t) => t.items.map((w) => w[0] + '|' + w[1]))
    )
  );
  for (const w of topic.items) {
    const id = w[0] + '|' + w[1];
    assert(!ids.has(id), id);
    ids.add(id);
    assert(context.window.TANGO_EN.word({ id, topic: topic.id }));
  }
  const drill = l5.drills.find((d) => d.id === 'l5kanjiPeopleRead');
  assert.equal(drill.items.length, 16);
  for (const q of drill.items) {
    assert.equal(new Set([q.a, ...q.w]).size, 4);
    assert(q.ex.includes(q.a));
  }
  assert.equal(drill.items.find((q) => q.jp === '一行目').a, 'いちぎょうめ');
  assert.equal(drill.items.find((q) => q.jp === '飲食').a, 'いんしょく');
});

test('Kanji catalogue uses only explicitly taught characters and gives each a six-session path', () => {
  const K = context.window.TANGO_KANJI;
  const groups = K.groups(course);
  assert.deepEqual(
    Array.from(groups, (g) => [g.lesson.id, g.entries.map((e) => e.char).join('')]),
    [
      ['l3', '一二三四五六七八九十百千万円時'],
      ['l4', '日本人月火水木金土曜上下中半'],
      ['l5', '女男見行食飲山川元気天私今田'],
    ]
  );
  for (const group of groups) {
    const words = group.lesson.topics.flatMap((t) => t.items.map((w) => ({ kanji: w[1], kana: w[0] })));
    for (const entry of group.entries) {
      assert.ok(context.window.TANGO_STROKES[entry.char].length >= 1);
      const tasks = Array.from({ length: K.count }, (_, i) => K.tasks(entry, i + 1, words, 'ru'));
      const writing = tasks.map((stage) => stage.filter((task) => task.type === 'characterWrite'));
      const full = writing[0].filter((q) => q.mode !== 'missing');
      assert.deepEqual(
        Array.from(full, (q) => q.mode),
        ['trace', 'trace', 'trace', 'guided', 'guided', 'guided', 'write', 'write', 'write', 'write']
      );
      full.forEach((q, i) => {
        assert.equal(q.copy, i + 1);
        assert.equal(q.copies, 10);
      });
      const strokes = context.window.TANGO_STROKES[entry.char].length;
      for (const [i, session] of writing.entries()) {
        const gaps = session.filter((q) => q.mode === 'missing');
        assert.equal(gaps.length, strokes > 1 && i < 5 ? 1 : 0);
        for (const q of gaps)
          assert.ok(Number.isInteger(q.missing) && q.missing >= 0 && q.missing < strokes);
      }
      assert.ok(writing.at(-1).every((task) => task.mode === 'write'));
      for (const [index, stage] of tasks.entries()) {
        assert.equal(stage.length, index === 0 ? 15 : 12);
        assert.ok(stage.some((task) => task.type === 'characterWrite'));
        assert.ok(stage.some((task) => task.type === 'characterBuild'));
        assert.ok(stage.some((task) => task.type === 'characterListen' && task.sound && task.answer));
        assert.ok(stage.some((task) => task.type === 'characterChoice' && !task.japanese));
        assert.ok(stage.some((task) => task.context?.includes(task.text)));
        assert.ok(new Set(stage.filter((task) => task.japanese).map((task) => task.text)).size >= 2);
      }
    }
  }
});

test('Kanji progress counts contiguous completions and writing rejects reversed strokes', () => {
  const K = context.window.TANGO_KANJI;
  const saved = { [K.key('山', 1)]: '2026-12-08', [K.key('山', 3)]: '2026-12-08' };
  assert.equal(K.progress(saved, '山'), 1);
  assert.equal(K.progress(saved, '川'), 0);
  saved[K.key('山', 2)] = '2026-12-08';
  assert.equal(K.progress(saved, '山'), 3);

  const path = { getTotalLength: () => 55, getPointAtLength: (d) => ({ x: 25, y: 20 + d }) };
  const stroke = [0, 15, 30, 45, 55].map(path.getPointAtLength);
  assert.equal(K.strokeMatches(stroke, path), true);
  assert.equal(K.strokeMatches(stroke.slice().reverse(), path), false);
  assert.equal(
    K.strokeMatches(
      stroke.map(({ x, y }) => ({ x: x + 24, y })),
      path
    ),
    false
  );
});
test('Every vocabulary entry has a Japanese sentence and two translations', () => {
  const example = context.window.TANGO_USAGE;
  for (const lesson of course)
    for (const topic of lesson.topics)
      for (const [kana, kanji, romaji, ru] of topic.items) {
        const id = kana + '|' + kanji;
        const sample = example({ id, kana, kanji, romaji, ru, topic: topic.id, lesson: lesson.id });
        assert.equal(sample?.length, 3, id);
        for (const text of sample) assert(text && !/undefined|null/.test(text), id);
        assert.match(sample[0], /[ぁ-んァ-ン一-龠]/);
        assert.match(sample[1], /[а-яё]/i);
        assert.match(sample[2], /[a-z]/i);
      }
  assert.match(example({ id: 'あつい|熱い', kana: 'あつい', ru: 'горячий' })[0], /熱い/);
  assert.match(example({ id: 'あつい|暑い', kana: 'あつい', ru: 'жаркий' })[0], /暑い/);
});
test('Dialogue questions have unique responses and stable progress keys', () => {
  const keys = new Set();
  for (const [lesson, items] of Object.entries(context.window.TANGO_DIALOGUES)) {
    assert(course.some((l) => l.id === lesson));
    for (const [prompt, answer, a, b, ru, en] of items) {
      assert(prompt && ru && en);
      assert.equal(new Set([answer, a, b]).size, 3);
      assert(!keys.has(lesson + prompt));
      keys.add(lesson + prompt);
    }
  }
  assert.equal(keys.size, 16);
});
