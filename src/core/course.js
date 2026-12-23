const COURSE = window.TANGO_COURSE;
const TOPICS = COURSE.flatMap((l) => l.topics.map((t) => Object.assign(t, { lesson: l.id })));
const WORDS = TOPICS.flatMap((t) =>
  t.items.map((it) => ({
    id: it[0] + '|' + it[1],
    topic: t.id,
    lesson: t.lesson,
    kana: it[0],
    kanji: it[1],
    romaji: it[2],
    ru: it[3],
    note: it[4],
    ex: it[5],
  }))
);
const lessonOf = (id) => COURSE.find((l) => l.id === id);
const wordsOf = (lessonId) => WORDS.filter((w) => w.lesson === lessonId);
// class: u = 1-е спряжение, ru = 2-е, irr = неправильный
const VERBS = [
  ['いく', 'u', 'идти, ехать', 3],
  ['きく', 'u', 'слушать', 3],
  ['はなす', 'u', 'говорить', 3],
  ['のむ', 'u', 'пить', 3],
  ['よむ', 'u', 'читать', 3],
  ['かえる', 'u', 'возвращаться', 3],
  ['おきる', 'ru', 'вставать', 3],
  ['たべる', 'ru', 'есть', 3],
  ['ねる', 'ru', 'спать', 3],
  ['みる', 'ru', 'смотреть', 3],
  ['くる', 'irr', 'приходить', 3],
  ['する', 'irr', 'делать', 3],
  ['べんきょうする', 'irr', 'учиться', 3],
  ['ある', 'u', 'быть (неодуш.)', 4],
  ['いる', 'ru', 'быть (одуш.)', 4],
  ['かう', 'u', 'покупать', 4],
  ['まつ', 'u', 'ждать', 4],
  ['とる', 'u', 'фотографировать', 4],
];
const I_ROW = {
  う: 'い',
  く: 'き',
  ぐ: 'ぎ',
  す: 'し',
  つ: 'ち',
  ぬ: 'に',
  ぶ: 'び',
  む: 'み',
  る: 'り',
};
function stems(v, cls) {
  // [right stem, a typical wrong stem]
  const head = v.slice(0, -1),
    last = v.slice(-1);
  if (cls === 'irr')
    return v.endsWith('くる') ? ['き', 'くり'] : [v.slice(0, -2) + 'し', v.slice(0, -2) + 'すり'];
  if (cls === 'ru') return [head, head + 'り'];
  return [head + I_ROW[last], last === 'る' ? head : v];
}
const VERB_RULE = {
  u: '1-е спряжение: последний слог меняется на «и»-ряд',
  ru: '2-е спряжение: убираем る',
  irr: 'неправильный глагол, форму нужно запомнить',
};
function verbDrill(set, past) {
  return VERBS.filter((v) => v[3] <= (past ? 4 : 3)).flatMap(([v, cls, ru]) => {
    const [st, bad] = stems(v, cls),
      note = v === 'かえる' ? 'かえる — исключение: спрягается по 1-му спряжению' : VERB_RULE[cls];
    const mk = (form, kind, answer, wrong) => ({
      id: `g:${set}:${v}:${form}`,
      g: 1,
      kind,
      jp: v,
      ru,
      kana: answer,
      answer,
      wrong,
      note,
    });
    return past
      ? [
          mk('past', 'Прошедшее время, утверждение', st + 'ました', [
            st + 'ます',
            st + 'ませんでした',
            bad + 'ました',
          ]),
          mk('pastneg', 'Прошедшее время, отрицание', st + 'ませんでした', [
            st + 'ません',
            st + 'ました',
            bad + 'ませんでした',
          ]),
        ]
      : [
          mk('masu', 'Вежливая форма, утверждение', st + 'ます', [
            st + 'ません',
            bad + 'ます',
            bad + 'ません',
          ]),
          mk('masen', 'Вежливая форма, отрицание', st + 'ません', [
            st + 'ます',
            bad + 'ません',
            bad + 'ます',
          ]),
        ];
  });
}
function adjDrill(set, past) {
  const seen = new Set(),
    out = [];
  WORDS.filter((w) => w.topic === 'iadj' || w.topic === 'naadj').forEach((w) => {
    if (seen.has(w.kana)) return;
    seen.add(w.kana);
    const k = w.kana,
      isI = w.topic === 'iadj',
      yo = k.endsWith('いい') && isI && (k === 'いい' || k === 'かっこいい');
    const st = isI ? (yo ? k.slice(0, -2) + 'よ' : k.slice(0, -1)) : k,
      fake = isI ? k.slice(0, -1) : k.endsWith('い') ? k.slice(0, -1) : k;
    const note = yo
      ? 'いい → よ-: よくない, よかった'
      : isI
        ? 'い-прилагательное: い → くない / かった / くなかった'
        : 'な-прилагательное: じゃないです / でした / じゃなかったです';
    const mk = (form, kind, answer, wrong) =>
      out.push({
        id: `g:${set}:${k}:${form}`,
        g: 1,
        kind,
        jp: k,
        ru: w.ru,
        kana: answer,
        answer,
        wrong,
        note,
      });
    if (isI) {
      if (!past)
        mk('neg', 'Настоящее время, отрицание', st + 'くないです', [
          yo ? fake + 'くないです' : k + 'じゃないです',
          st + 'くないでした',
          st + 'かったです',
        ]);
      else {
        mk('past', 'Прошедшее время, утверждение', st + 'かったです', [
          yo ? fake + 'かったです' : k + 'でした',
          st + 'くなかったです',
          st + 'くないです',
        ]);
        mk('pastneg', 'Прошедшее время, отрицание', st + 'くなかったです', [
          yo ? fake + 'くなかったです' : k + 'じゃなかったです',
          st + 'かったです',
          st + 'くないでした',
        ]);
      }
    } else if (!past)
      mk('neg', 'Настоящее время, отрицание', k + 'じゃないです', [
        fake + 'くないです',
        k + 'でした',
        k + 'じゃなかったです',
      ]);
    else {
      mk('past', 'Прошедшее время, утверждение', k + 'でした', [
        fake + 'かったです',
        k + 'じゃないです',
        k + 'じゃなかったです',
      ]);
      mk('pastneg', 'Прошедшее время, отрицание', k + 'じゃなかったです', [
        fake + 'くなかったです',
        k + 'でした',
        k + 'じゃないでした',
      ]);
    }
  });
  return out;
}
// «давайте»: the stem before ます + ましょう, and an invitation with ませんか (ある and いる make no sense as invitations)
function letDrill(set) {
  return VERBS.filter((v) => v[0] !== 'ある' && v[0] !== 'いる').flatMap(([v, cls, ru]) => {
    const [st, bad] = stems(v, cls),
      note =
        (v === 'かえる' ? 'かえる — исключение, 1-е спряжение' : VERB_RULE[cls]) +
        '; ましょう и ませんか ставятся туда же, где ます';
    const mk = (form, kind, answer, wrong) => ({
      id: `g:${set}:${v}:${form}`,
      g: 1,
      kind,
      jp: v,
      ru,
      kana: answer,
      answer,
      note,
      wrong: [...new Set(wrong)].filter((x) => x !== answer),
    });
    return [
      mk('let', 'Давай сделаем: 〜ましょう', st + 'ましょう', [
        st + 'ます',
        bad + 'ましょう',
        v + 'ましょう',
        st + 'ませんか',
      ]),
      mk('inv', 'Приглашение: 〜ませんか', st + 'ませんか', [
        st + 'ましょう',
        st + 'ません',
        bad + 'ませんか',
      ]),
    ];
  });
}
const GEN = {
  verbPres: (s) => verbDrill(s, false),
  verbPast: (s) => verbDrill(s, true),
  adjPres: (s) => adjDrill(s, false),
  adjPast: (s) => adjDrill(s, true),
  verbLet: (s) => letDrill(s),
};
const DRILLS = {};
COURSE.forEach((l) =>
  (l.drills || []).forEach((d) => {
    DRILLS[d.id] = d.gen
      ? GEN[d.gen](d.id)
      : d.items.map((it) =>
          it.tiles
            ? {
                id: `g:${d.id}:${it.tiles.join('')}`,
                g: 1,
                kind: it.k,
                ru: it.ru,
                tiles: it.tiles,
                extra: it.extra,
                free: it.free,
                kana: it.tiles.join(''),
                answer: it.tiles.join(' '),
                note: it.ex,
              }
            : {
                id: `g:${d.id}:${it.jp}`,
                g: 1,
                kind: it.k,
                jp: it.jp,
                ru: it.ru,
                answer: it.a,
                wrong: it.w,
                kana: it.jp
                  .replace('＿', it.a === '×' ? ' ' : it.a.length <= 2 ? it.a + ' ' : it.a)
                  .replace(/\s+/g, ' ')
                  .trim(),
                note: it.ex,
              }
        );
  })
);

const KANJI = window.TANGO_KANJI;
const kanjiGroups = KANJI.groups(COURSE);

export { KANJI, WORDS, DRILLS, lessonOf, COURSE, wordsOf, kanjiGroups, TOPICS };
