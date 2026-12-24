window.TANGO_KANJI = (() => {
  const count = 6;
  // These examples use the target sign in real words, including when it has no standalone reading.
  const examples = {
    一: ['一つ', 'ひとつ', 'りんごを一つください。', 'one', 'いち'],
    二: ['二つ', 'ふたつ', 'パンを二つ買います。', 'two', 'に'],
    三: ['三つ', 'みっつ', 'いすが三つあります。', 'three', 'さん'],
    四: ['四つ', 'よっつ', '箱が四つあります。', 'four', 'よん'],
    五: ['五つ', 'いつつ', 'みかんが五つあります。', 'five', 'ご'],
    六: ['六つ', 'むっつ', 'コップが六つあります。', 'six', 'ろく'],
    七: ['七つ', 'ななつ', '星が七つ見えます。', 'seven', 'なな'],
    八: ['八つ', 'やっつ', 'りんごが八つあります。', 'eight', 'はち'],
    九: ['九つ', 'ここのつ', '箱が九つあります。', 'nine', 'きゅう'],
    十: ['十月', 'じゅうがつ', '十月に日本へ行きます。', 'ten', 'じゅう'],
    百: ['三百', 'さんびゃく', 'これは三百円です。', 'hundred', 'ひゃく'],
    千: ['千円', 'せんえん', '本は千円です。', 'thousand', 'せん'],
    万: ['一万', 'いちまん', 'この時計は一万円です。', 'ten thousand', 'いちまん'],
    円: ['百円', 'ひゃくえん', 'ノートは百円です。', 'yen; circle', 'えん'],
    時: ['時間', 'じかん', '少し時間があります。', 'time; hour', 'とき'],
    日: ['日曜日', 'にちようび', '日曜日に映画を見ます。', 'day, sun', 'ひ・たいよう'],
    本: ['本', 'ほん', '本を読みます。', 'book, origin', 'ほん・もと'],
    人: ['人', 'ひと', 'あの人は先生です。', 'person', 'ひと'],
    月: ['月', 'つき', '月がきれいです。', 'moon, month', 'つき'],
    火: ['火', 'ひ', '火を消してください。', 'fire', 'ひ'],
    水: ['水', 'みず', '水を飲みます。', 'water', 'みず'],
    木: ['木', 'き', '庭に木があります。', 'tree', 'き'],
    金: ['お金', 'おかね', 'お金がありません。', 'gold, money', 'きん・おかね'],
    土: ['土', 'つち', '土の中に虫がいます。', 'soil', 'つち'],
    曜: ['曜日', 'ようび', '好きな曜日は何ですか。', 'day of the week', 'ようび'],
    上: ['上', 'うえ', '机の上に本があります。', 'top, above', 'うえ'],
    下: ['下', 'した', '猫はいすの下にいます。', 'bottom, below', 'した'],
    中: ['中', 'なか', 'かばんの中に何がありますか。', 'inside, middle', 'なか'],
    半: ['半分', 'はんぶん', 'パンを半分食べました。', 'half', 'はんぶん'],
    女: ['女の子', 'おんなのこ', '女の子がいます。', 'woman', 'おんな'],
    男: ['男の子', 'おとこのこ', '男の子がいます。', 'man', 'おとこ'],
    見: ['見る', 'みる', '映画を見る。', 'to see', 'みる'],
    行: ['行く', 'いく', '学校に行く。', 'to go; line', 'いく・ぎょう'],
    食: ['食べる', 'たべる', 'パンを食べる。', 'to eat; food', 'たべる・たべもの'],
    飲: ['飲む', 'のむ', '水を飲む。', 'to drink', 'のむ'],
    山: ['山', 'やま', '富士山に行きます。', 'mountain', 'やま'],
    川: ['川', 'かわ', '川の近くに住んでいます。', 'river', 'かわ'],
    元: ['元気', 'げんき', '元気ですか。', 'origin; base', 'はじめ・もと'],
    気: ['天気', 'てんき', '今日は天気がいいです。', 'spirit; state', 'きもち・ようす'],
    天: ['天気', 'てんき', '今日は天気がいいです。', 'sky', 'そら'],
    私: ['私', 'わたし', '私は学生です。', 'I; private', 'わたし'],
    今: ['今', 'いま', '今、何時ですか。', 'now', 'いま'],
    田: ['田んぼ', 'たんぼ', '近くに田んぼがあります。', 'rice field', 'たんぼ'],
  };
  const extraTerms = {
    川: { text: '川岸', kana: 'かわぎし' },
    天: { text: '天井', kana: 'てんじょう' },
    私: { text: '私用', kana: 'しよう' },
    今: { text: '今週', kana: 'こんしゅう' },
    田: { text: '水田', kana: 'すいでん' },
  };
  function groups(course) {
    return course
      .map((lesson) => {
        const entries = new Map();
        for (const note of lesson.notes || [])
          for (const { tb } of note.b || []) {
            if (tb?.h[0] !== 'Кандзи') continue;
            for (const [char, meaning, readings, sample] of tb.r) {
              if (
                !/^\p{Script=Han}$/u.test(char) ||
                entries.has(char) ||
                !examples[char] ||
                !window.TANGO_STROKES?.[char]
              )
                continue;
              const [word, reading, sentence, en, ja] = examples[char];
              const terms = [...sample.matchAll(/([^・（）]+)（([^（）]+)）/g)].map(
                ([, text, kana]) => ({ text, kana })
              );
              entries.set(char, {
                char,
                readings,
                meaning: { ru: meaning, en, ja },
                basic: { text: word, kana: reading },
                sentence,
                terms,
              });
            }
          }
        return { lesson, entries: [...entries.values()] };
      })
      .filter((group) => group.entries.length);
  }
  // Existing passed entries already sync, merge across devices and survive backups.
  const key = (char, stage) => `kanji:${char}:${stage}`;
  function progress(passed, char) {
    let n = 0;
    while (n < count && Object.hasOwn(passed, key(char, n + 1))) n++;
    return n;
  }
  // The ten complete copies keep their order. Only interleave the shorter
  // exercises so that a first attempt never starts with recall.
  function sessionPlan(stage, strokes) {
    if (stage === 1) {
      const insert = strokes > 1 ? 'missing' : 'basic';
      const early = Math.random() < 0.5 ? ['meaning', insert] : [insert, 'meaning'];
      const late = Math.random() < 0.5 ? ['build', 'listen'] : ['listen', 'build'];
      return [
        'trace',
        'trace',
        'trace',
        early[0],
        'guided',
        'guided',
        early[1],
        'guided',
        'write',
        late[0],
        'write',
        late[1],
        'write',
        'context',
        'write',
      ];
    }
    const plan = [
      'trace guided basic write word build meaning write other listen write context',
      'guided basic word build write other meaning listen word write other context',
      'guided word build other write basic meaning listen build write word context',
      'write other build word listen meaning write context build basic other write',
      'write basic other context meaning build listen word write build other context',
    ][stage - 2].split(' ');
    if (strokes > 1 && stage < count) {
      const index = Math.random() < 0.5 ? plan.indexOf('write') : plan.lastIndexOf('write');
      plan[index] = 'missing';
    }
    return plan;
  }

  function tasks(entry, stage, words, language) {
    const { char, meaning, basic, sentence, terms } = entry;
    const pool = terms.concat(
      words.filter((w) => w.kanji.includes(char)).map((w) => ({ text: w.kanji, kana: w.kana }))
    );
    if (extraTerms[char]) pool.push(extraTerms[char]);
    const other = pool.find((w) => w.text !== basic.text && w.kana !== basic.kana) || basic;
    const next =
      (char === '山' && pool.find((w) => w.text === '山田')) ||
      pool.find(
        (w) =>
          w.text !== basic.text &&
          w.text !== other.text &&
          w.kana !== other.kana &&
          w.kana !== basic.kana
      ) ||
      basic;
    const contextWord = char === '山' ? other : basic;
    const read = ({ text, kana }, context = '') => ({
      type: 'characterChoice',
      text,
      answer: kana,
      context,
      sound: kana,
      japanese: true,
    });
    let buildIndex = 0;
    const buildWords = stage === 1 ? [basic, other] : [other, next];
    const strokes = window.TANGO_STROKES[char].length;
    const plan = sessionPlan(stage, strokes);
    const copies = plan.filter((item) => ['trace', 'guided', 'write'].includes(item)).length;
    let copy = 0;
    return plan.map((item) => {
      switch (item) {
        case 'missing':
          return {
            type: 'characterWrite',
            char,
            hint: meaning[language],
            mode: item,
            missing: Math.floor(Math.random() * strokes),
          };
        case 'trace':
        case 'guided':
        case 'write':
          return {
            type: 'characterWrite',
            char,
            hint: meaning[language],
            mode: item,
            copy: ++copy,
            copies,
          };
        case 'meaning':
          return { type: 'characterChoice', text: char, answer: meaning[language], japanese: false };
        case 'basic':
          return read(basic);
        case 'word':
          return read(other);
        case 'other':
          return read(next);
        case 'context':
          return read(contextWord, sentence);
        case 'listen': {
          const word = stage <= 3 ? other : next;
          return {
            ...read(word),
            type: 'characterListen',
            answer: word.text,
            alternatives: [basic.text, other.text, next.text],
          };
        }
        case 'build': {
          const word = buildWords[buildIndex++ % buildWords.length];
          return {
            type: 'characterBuild',
            text: word.text,
            answer: word.kana,
            sound: word.kana,
            japanese: true,
          };
        }
      }
    });
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function strokeMatches(points, path) {
    if (points.length < 2) return false;
    const lengths = [0];
    points.slice(1).forEach((p, i) => lengths.push(lengths[i] + distance(p, points[i])));
    const actual = lengths.at(-1),
      expected = path.getTotalLength();
    if (actual < expected * 0.48 || actual > expected * 1.8) return false;
    let segment = 1,
      totalError = 0;
    for (let i = 0; i <= 16; i++) {
      const d = (actual * i) / 16;
      while (segment < points.length - 1 && lengths[segment] < d) segment++;
      const a = points[segment - 1],
        b = points[segment],
        delta = lengths[segment] - lengths[segment - 1];
      const ratio = delta ? (d - lengths[segment - 1]) / delta : 0;
      const offset = distance(
        { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio },
        path.getPointAtLength((expected * i) / 16)
      );
      if (offset > (i === 0 || i === 16 ? 12 : 17)) return false;
      totalError += offset;
    }
    return totalError / 17 <= 9;
  }
  return { count, groups, key, progress, tasks, strokeMatches };
})();
