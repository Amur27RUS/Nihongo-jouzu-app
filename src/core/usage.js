import { localizedText } from './locale.js';

const usage = window.TANGO_USAGE;
// Explanations are symmetric, so the same hint works in either direction.
const distinctions = [
  [
    'がくせい',
    'だんしがくせい',
    '学生 — любой студент. 男子学生 уточняет, что это мужчина.',
    '学生 is any student. 男子学生 specifically means a male student.',
    '学生は男女共通です。男子学生は男性の学生です。',
  ],
  [
    'する',
    'やる',
    'Оба слова значат «делать». する нейтральное, а やる чаще звучит в разговорной речи.',
    'Both mean to do. する is neutral, while やる is more casual.',
    'するは中立的で、やるはよりくだけた言い方です。',
  ],
  [
    'がくせい',
    '〜ねんせい',
    '学生 — студент. Год обучения указывают перед 年生, например 一年生 — первокурсник.',
    '学生 means student. A number before 年生 gives the year of study.',
    '学生は学ぶ人です。学年は一年生のように言います。',
  ],
  [
    'がくせい',
    'だいがくせい',
    '学生 — общее слово. 大学生 учится именно в университете.',
    '学生 is general. 大学生 specifically means university student.',
    '大学生は大学で学ぶ学生です。',
  ],
  [
    'がくせい',
    'せんせい',
    '学生 учится, а 先生 преподаёт.',
    '学生 studies. 先生 teaches.',
    '学生は学ぶ人、先生は教える人です。',
  ],
  [
    '〜じ',
    '〜じかん',
    '三時 — три часа на часах. 三時間 — три часа по длительности.',
    '三時 is three o’clock. 三時間 is a duration of three hours.',
    '三時は時刻、三時間は長さです。',
  ],
  [
    'ごぜん',
    'ごご',
    '午前 — до полудня, 午後 — после. Сравните 前 «до» и 後 «после».',
    '午前 is before noon and 午後 is after noon.',
    '午前は正午の前、午後は正午の後です。',
  ],
  [
    'ある',
    'いる',
    'Для вещей и растений — ある. Для людей и животных — いる.',
    'Use ある for things and plants, いる for people and animals.',
    '物や植物にはある、人や動物にはいるを使います。',
  ],
  [
    'いく',
    'くる',
    '行く — идти туда. 来る — приходить сюда, к говорящему.',
    '行く means to go there. 来る means to come here.',
    '行くは向こうへ、来るはこちらへ移動します。',
  ],
  [
    'あまり',
    'ぜんぜん',
    'С отрицанием あまり значит «не очень», а ぜんぜん — «совсем не».',
    'With a negative, あまり means not much and ぜんぜん means not at all.',
    'あまり〜ないより全然〜ないの方が強い否定です。',
  ],
  [
    '〜まい',
    '〜さつ',
    '枚 считают плоские предметы, например фотографии. 冊 — книги и тетради.',
    '枚 counts flat items like photos. 冊 counts books and notebooks.',
    '写真は枚、本やノートは冊で数えます。',
  ],
  [
    'けんぶつ',
    'けんがく',
    '見物 — осмотр ради интереса. 見学 — посещение с учебной целью.',
    '見物 is sightseeing. 見学 is a visit to learn something.',
    '見物は楽しむため、見学は学ぶためです。',
  ],
  [
    'あつい|暑い',
    'あつい|熱い',
    '暑い — жарко на улице. 熱い — горячий на ощупь, например чай.',
    '暑い describes hot weather. 熱い describes a hot object or drink.',
    '暑いは気温、熱いは物の温度です。',
  ],
  [
    'きのう',
    'あした',
    '昨日 — день до сегодняшнего, 明日 — день после.',
    '昨日 is yesterday. 明日 is tomorrow.',
    '昨日は今日の前の日、明日は次の日です。',
  ],
];
function distinction(a, b) {
  if (!a || !b) return '';
  const key = (w) => (w.kana === 'あつい' ? w.id : w.kana);
  const pair = distinctions.find(
    ([x, y]) => (key(a) === x && key(b) === y) || (key(a) === y && key(b) === x)
  );
  return pair ? localizedText(...pair.slice(2)) : '';
}
function homophoneContext(w) {
  if (w.kana !== 'あつい') return '';
  return w.kanji === '暑い' ? 'きょうは あついです。' : 'この おちゃは あついです。';
}
function dialogueItems(lesson) {
  return (window.TANGO_DIALOGUES[lesson] || []).map(([question, answer, a, b, ru, en]) => ({
    id: 'g:dialogue:' + lesson + ':' + question,
    g: 1,
    dialogue: true,
    question,
    answer,
    wrong: [a, b],
    kana: answer,
    gl: localizedText(ru, en, question + ' ' + answer),
    nt: localizedText(ru, en, question + ' ' + answer),
  }));
}

export { usage, dialogueItems, distinction, homophoneContext };
