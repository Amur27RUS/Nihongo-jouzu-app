import { el, $, action } from '../ui/dom.js';
import { happyCat, regularCat } from '../ui/mascot.js';
import { calm, countUp } from '../ui/motion.js';
import { t, topicName } from '../core/locale.js';
import { activeLesson } from './state.js';
import { startMode } from './modes.js';
import { startLesson, startKanjiStudy, startMistakes, startSmart } from './start.js';
import { shuffle, dayKey } from '../core/utils.js';
import { sayBtn, speak } from '../ui/sound.js';
import { dots, kanjiProgress, segBar } from '../ui/progress.js';
import { screen, show, goBack } from '../ui/router.js';
import { completeLesson } from './scoring.js';
import { progressState, storageKey, account, authVerified } from '../core/session.js';
import { writerId } from '../core/writer.js';
import { KANJI, TOPICS, WORDS } from '../core/course.js';
import { storage } from '../core/storage.js';
import { save } from '../core/sync.js';
import { streak, percentLearned, wordLevel, wordRecord } from '../core/study.js';
import { awardProgress, awardIcon } from '../profile/awards.js';
import { bottomPanel } from '../ui/dialogs.js';
import { streakSplash } from '../profile/profile.js';
import { pickWeak } from './plan.js';

let celebration;
function clearResult() {
  celebration?.destroy();
  celebration = null;
}
function resultHero(passed, title) {
  const hero = el('header', 'finish-hero');
  const cat = el('img');
  cat.alt = '';
  cat.src = passed ? happyCat : regularCat;
  hero.append(cat, el('h2', '', title));
  if (passed && window.lottie) {
    const sticker = el('div', 'tosya-sticker');
    sticker.setAttribute('aria-hidden', 'true');
    try {
      // The player mutates its input. Give each lesson a fresh copy.
      celebration = window.lottie.loadAnimation({
        container: sticker,
        renderer: 'svg',
        autoplay: false,
        loop: false,
        animationData: JSON.parse($('successSticker').textContent),
      });
      if (calm()) celebration.goToAndStop(celebration.totalFrames - 1, true);
      cat.replaceWith(sticker);
      celebration.addEventListener('error', () => sticker.replaceWith(cat));
    } catch {
      sticker.replaceWith(cat);
    }
  }
  return hero;
}
function reviewSection(body, words, gram, review) {
  if (!words.length) return;
  const group = el('section', 'recap' + (review ? ' review' : ''));
  const head = el('div', 'recap-head');
  const label = review ? t('detailReview') : t('detailFirstTry');
  head.append(el('h3', '', label + ' · ' + words.length));
  if (review) {
    const retry = action(
      t('detailPractice'),
      () => {
        group.closest('dialog').close();
        leaveResult(() => {
          if (activeLesson.kind === 'mode' && activeLesson.mode !== 'pair')
            startMode(activeLesson.mode, words);
          else if (activeLesson.kind === 'mode' && activeLesson.mode === 'pair')
            startMode('pair', activeLesson.pool);
          else startLesson(shuffle(words), { kind: 'custom', pool: words, title: t('tMist') });
        });
      },
      'btn recap-action'
    );
    head.append(retry);
  }
  group.append(head);
  for (const w of words) {
    const row = el('div', 'recap-row'),
      copy = el('div', 'recap-copy');
    const answer = w.dialogue ? w.question + '　' + w.answer : w.kana;
    const meaning = w.g && w.jp && !w.jp.includes('＿') ? w.jp + ' · ' + w.kind.toLowerCase() : w.gl;
    copy.append(el('b', 'jp', answer), el('span', '', meaning));
    row.append(copy);
    if (!gram) {
      const audio = sayBtn(w.kana);
      if (audio) {
        audio.setAttribute('aria-label', t('say') + ' ' + w.kana);
        row.append(audio);
      }
    }
    row.append(dots(w));
    group.append(row);
  }
  body.append(group);
}

// Keep the answered task visible under the expanding rim until the result covers it.
async function revealResult(source) {
  const result = $('result'),
    lesson = $('lesson');
  const box = result.getBoundingClientRect();
  const x = source.left + source.width / 2 - box.left;
  const y = source.top + source.height / 2 - box.top;
  const radius = Math.ceil(Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y))) + 2;
  const circle = (r) => `circle(${r}px at ${x}px ${y}px)`;
  lesson.hidden = false;
  lesson.inert = true;
  result.inert = true;
  result.classList.add('revealing');
  const rim = el('div', 'result-wave');
  rim.setAttribute('aria-hidden', 'true');
  result.before(rim);
  const timing = { duration: 680, delay: 140, easing: 'cubic-bezier(.45,.04,.22,1)', fill: 'both' };
  const crest = rim.animate([{ clipPath: circle(0) }, { clipPath: circle(radius) }], timing);
  const reveal = result.animate([{ clipPath: circle(0) }, { clipPath: circle(radius) }], {
    ...timing,
    delay: 190,
  });
  try {
    await reveal.finished;
  } finally {
    reveal.cancel();
    crest.cancel();
    rim.remove();
    result.classList.remove('revealing');
    lesson.hidden = screen !== 'lesson';
    lesson.inert = false;
    result.inert = false;
  }
}

function finish(passed, source) {
  const kanji = activeLesson.kanji;

  if (screen !== 'lesson') return;
  const summary = completeLesson(
    activeLesson,
    progressState,
    storageKey,
    writerId,
    passed,
    dayKey(),
    KANJI
  );
  if (!summary) return;
  const { clean, wasDone, extended, accuracy: acc } = summary;
  const topic = activeLesson.kind === 'topic' ? TOPICS.find((t) => t.id === activeLesson.topicId) : null;
  const gram = !kanji && activeLesson.seen.every((w) => w.g);
  if (clean) {
    const key = storageKey + ':perfect:' + progressState.epoch;
    storage.set(key, Math.min(10, (Number(storage.get(key)) || 0) + 1));
  }
  save(true);

  const n = streak();
  const { title, text } = resultCopy({ topic, clean, wasDone, passed, kanji, acc, gram });
  const body = $('rBody');
  body.replaceChildren();
  body.scrollTop = 0;
  body.append(resultHero(passed, title));
  const details = el('div', 'lesson-details');
  if (text) details.append(el('p', 'finish-note', text));
  const animateStats = renderStats(body, n, acc);
  renderEarnedAwards(details);
  let playProgress;
  if (kanji) {
    const progress = el('div', 'panel r-prog');
    const known = KANJI.progress(progressState.passed, kanji.entry.char);
    progress.append(
      el('b', '', t('kanjiProgress', kanji.entry.char, known, KANJI.count)),
      kanjiProgress(known)
    );
    body.append(progress);
  } else playProgress = renderWordResult(body, details, gram);
  renderResultActions(kanji, passed, details);
  activeLesson.resultStreak = extended ? n : 0;
  presentResult(body, source, passed, () => {
    animateStats();
    playProgress?.();
  });
}

function renderStats(body, n, acc) {
  // the numbers run up and the bar grows from where it was before the lesson
  const stats = el('div', 'stats'),
    xpB = el('b'),
    accB = el('b'),
    stB = el('b', '', t('days', n));
  [
    ['x', 'XP', xpB],
    ['a', t('accuracy'), accB],
    ['f', t('statStreak'), stB],
  ].forEach(([c, l, b]) => {
    const d = el('div', 'stat ' + c);
    d.append(el('span', '', l), b);
    stats.append(d);
  });
  body.append(stats);
  xpB.textContent = '+0';
  accB.textContent = '0%';
  return () => {
    countUp(xpB, 0, activeLesson.xp, 900, (v) => '+' + v);
    countUp(accB, 0, acc, 900, (v) => v + '%');
  };
}

function presentResult(body, source, passed, play) {
  show('result');
  const heading = body.querySelector('h2');
  heading.tabIndex = -1;
  const present = () => {
    if (screen !== 'result' || !heading.isConnected) return;
    heading.focus({ preventScroll: true });
    play();
    if (passed) {
      if (!calm()) celebration?.play();
      speak('すごい！');
    }
  };

  if (source && !calm() && typeof body.animate === 'function') revealResult(source).then(present);
  else present();
}

function renderEarnedAwards(details) {
  if (account && authVerified && activeLesson.previousAwards) {
    for (const [sign, label, v, n] of awardProgress()) {
      if (v < n || activeLesson.previousAwards.has(sign)) continue;
      const reward = el('div', 'earned-now'),
        copy = el('div', '');
      copy.append(el('small', '', t('badgeNew')), el('strong', '', label));
      reward.append(awardIcon(sign, true), copy);
      details.append(reward);
    }
  }
}
function resultCopy({ topic, clean, wasDone, passed, kanji, acc, gram }) {
  let title, text;
  if (topic && clean) {
    title = wasDone ? t('topicAgain', topicName(topic)) : t('topicPassed', topicName(topic));
    text = wasDone ? t('topicAgainText') : t('topicPassedText');
  } else if (topic && passed) {
    title = t('lessonDone');
    text = t('withErrorsText', activeLesson.wrong, wasDone);
  } else if (kanji && passed) {
    const known = KANJI.progress(progressState.passed, kanji.entry.char);
    title = t(
      kanji.done === KANJI.count
        ? 'kanjiReviewDone'
        : known === KANJI.count
          ? 'kanjiMastered'
          : 'kanjiDone'
    );
    text = '';
  } else if (passed) {
    title = acc === 100 ? t('noErrors') : gram ? t('drillDone') : t('lessonDone');
    text = '';
  } else {
    title = t('livesOut');
    text = t('livesOutText');
  }
  return { title, text };
}
function renderResultActions(kanji, passed, details) {
  const primary = $('rHome'),
    secondary = $('rDetails');
  const back = () => leaveResult(goBack);
  const practice = () => leaveResult(restartLesson);
  if (kanji) {
    // Character lessons have no word recap. Show any new rewards in place.
    $('rBody').append(...details.children);
    const advance = passed && KANJI.progress(progressState.passed, kanji.entry.char) < KANJI.count;
    const backLabel = activeLesson.origin === 'unit' ? t('back') : t('kanjiToCatalog');
    primary.textContent = advance ? t('kanjiAgain') : passed ? backLabel : t('again');
    secondary.textContent = passed && !advance ? t('again') : backLabel;
    primary.onclick = passed && !advance ? back : practice;
    secondary.onclick = passed && !advance ? practice : back;
    return;
  }
  primary.textContent = t('cont');
  primary.onclick = back;
  secondary.textContent = t('resultDetails');
  secondary.onclick = () => {
    const panel = bottomPanel(secondary.textContent);
    panel.classList.add('result-details');
    panel.append(
      details,
      action(
        t('again'),
        () => {
          panel.close();
          practice();
        },
        'btn btn-main'
      )
    );
    panel.showModal();
  };
}

function renderWordResult(body, details, gram) {
  const attempted = activeLesson.seen.filter((w) => activeLesson.attempted.has(w.id));
  const missed = (w) => activeLesson.failed.has(w.id) || activeLesson.missedPairs.has(w.id);
  const scope = attempted,
    old = (w) => activeLesson.before[w.id] || 0;
  const p0 = percentLearned(scope, old),
    p1 = percentLearned(scope);
  const learned = attempted.filter((w) => wordLevel(w) === 3).length;
  const studying = attempted.length - learned;
  const rp = el('div', 'panel r-prog'),
    rn = el('div', 'nm'),
    pB = el('b'),
    pv = el('span', 'pv');
  if (p0 !== p1) pv.append(el('small', '', p0 + '% →'));
  pv.append(pB);
  rn.append(el('span', '', gram ? t('taskMastery') : t('wordMastery')), pv);
  const bar = segBar(scope, old, true);
  pB.textContent = p0 + '%';
  const play = () => {
    if (calm()) pB.textContent = p1 + '%';
    else setTimeout(() => countUp(pB, p0, p1, 1100, (v) => v + '%'), 500);
    bar.play();
  };
  const detail = t('resultMastered') + ' · ' + learned + '　' + t('resultLearning') + ' · ' + studying;
  rp.append(rn, bar);
  details.append(el('small', '', detail));
  if (attempted.length) body.append(rp);
  reviewSection(details, attempted.filter(missed), gram, true);
  reviewSection(
    details,
    attempted.filter((w) => !missed(w)),
    gram,
    false
  );
  return play;
}
function leaveResult(go) {
  const n = activeLesson.resultStreak;
  activeLesson.resultStreak = 0;
  if (n) streakSplash(n, go);
  else go();
}
function restartLesson() {
  if (activeLesson.kanji) startKanjiStudy(activeLesson.kanji.entry, activeLesson.kanji.lesson);
  else if (activeLesson.kind === 'topic')
    startLesson(shuffle(activeLesson.pool), {
      title: activeLesson.title,
      kind: 'topic',
      topicId: activeLesson.topicId,
      pool: activeLesson.pool,
    });
  else if (activeLesson.kind === 'mist' && WORDS.some((w) => (wordRecord(w) || {}).m)) startMistakes();
  else if (activeLesson.kind === 'mode') startMode(activeLesson.mode, activeLesson.pool);
  else if (activeLesson.kind === 'custom')
    startLesson(pickWeak(activeLesson.pool, 8), {
      title: activeLesson.title,
      kind: 'custom',
      pool: activeLesson.pool,
    });
  else startSmart(activeLesson.lessonId || undefined);
}

export { finish, clearResult };
