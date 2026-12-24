import { createElement as h, Fragment } from 'react';
import {
  GlassMenu,
  GlassMenuTrigger,
  GlassMenuPopup,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassSelect,
  GlassSelectTrigger,
  GlassSelectPopup,
  GlassSelectOption,
  GlassSegmented,
  GlassSegmentedItem,
  GlassSwitch,
} from '@moerat/liquid-glass/react';
import { t, lang, localizeWords, applyStatic, lessonName } from '../core/locale.js';
import { COURSE, wordsOf } from '../core/course.js';
import { currentLesson, isNew } from '../core/study.js';
import { PREF, setPreference } from '../core/storage.js';
import { syncState } from '../core/sync.js';
import { renderSync } from './sync-status.js';
import { chooseBackup, downloadBackup, confirmReset } from './backup.js';
import { enableTabDrag, enableSwitchDrag } from '../ui/tab-drag.js';
import { theme } from '../ui/theme.js';
import { refresh } from '../ui/router.js';
import { $, el } from '../ui/dom.js';
import { bottomPanel } from '../ui/dialogs.js';

const paths = {
  sound: 'M11 5 6 9H3v6h3l5 4z M15 9a4 4 0 0 1 0 6 M18 6a8 8 0 0 1 0 12',
  lessons: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .4-1 1.7 M12 17h.01',
  progress: 'M3 8h18V4H3z M5 8v12h14V8 M10 12h4',
  more: 'M5 12h.2 M12 12h.2 M19 12h.2',
  next: 'm9 6 6 6-6 6',
  day: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  night: 'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
};
function icon(name) {
  const props = { className: 'pref-icon', 'aria-hidden': true };
  if (name === 'kanji') return h('span', { ...props, lang: 'ja' }, '漢');
  return h(
    'svg',
    {
      ...props,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: name === 'more' ? 3.6 : 1.8,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
    h('path', { d: paths[name] })
  );
}

function switchRow(name, id, update) {
  return h(
    'label',
    { className: 'pref-row', htmlFor: id },
    icon(name),
    h('span', null, t(name)),
    h(GlassSwitch, {
      id,
      ref: enableSwitchDrag,
      'aria-label': t(name),
      checked: PREF[name] !== false,
      tint: 'var(--accent)',
      onCheckedChange: (value) => update(name, value),
    })
  );
}
function switches(lesson, update) {
  return h(
    Fragment,
    null,
    switchRow('kanji', lesson ? 'lessonKanji' : 'kanjiBtn', update),
    switchRow('sound', lesson ? 'lessonSound' : 'soundBtn', update)
  );
}
function languages(update) {
  return h(
    GlassSegmented,
    {
      id: 'langList',
      kind: 'radio',
      ref: enableTabDrag,
      value: lang(),
      'aria-label': t('language'),
      labelsInGlass: false,
      onValueChange: (value) => update('lang', value),
    },
    Object.entries({ ru: 'Русский', en: 'English', ja: '日本語' }).map(([code, text]) =>
      h(GlassSegmentedItem, { key: code, value: code, lang: code, 'data-lang': code }, text)
    )
  );
}
function themes(update) {
  return h(
    GlassSegmented,
    {
      id: 'themeList',
      kind: 'radio',
      ref: enableTabDrag,
      value: theme(),
      'aria-label': t('appearance'),
      labelsInGlass: false,
      onValueChange: (value) => update('theme', value),
    },
    h(GlassSegmentedItem, { value: 'light', 'data-choice': 'light' }, icon('day'), t('dayTheme')),
    h(GlassSegmentedItem, { value: 'dark', 'data-choice': 'dark' }, icon('night'), t('nightTheme'))
  );
}
function lessonPicker(update) {
  const source = currentLesson();
  return h(
    'div',
    { className: 'pref-row' },
    icon('lessons'),
    h('span', { id: 'wordSource' }, t('wordSource')),
    h(
      GlassSelect,
      { value: source, onValueChange: (id) => update('cur', id) },
      h(GlassSelectTrigger, { 'aria-label': t('curTitle'), title: t('curNote') }),
      h(
        GlassSelectPopup,
        {
          container: $('profilePreferences'),
          width: 244,
          radius: 22,
          align: 'end',
          maxHeight: 340,
          alignItemWithTrigger: false,
        },
        COURSE.map((lesson) =>
          h(
            GlassSelectOption,
            {
              value: lesson.id,
              key: lesson.id,
              description: t('newN', wordsOf(lesson.id).filter(isNew).length),
            },
            lessonName(lesson)
          )
        )
      )
    )
  );
}
function showReviewHelp() {
  const dialog = bottomPanel(t('howTitle'));
  dialog.append(el('p', 'review-note', t('howText')), el('p', 'review-note', t('curNote')));
  dialog.showModal();
}
function progressActions() {
  return h(
    'div',
    { className: 'pref-group pref-tools' },
    h(
      'button',
      {
        type: 'button',
        className: 'pref-row',
        id: 'reviewHelp',
        onClick: showReviewHelp,
        'aria-haspopup': 'dialog',
      },
      icon('help'),
      h('span', null, t('howTitle')),
      icon('next')
    ),
    h(
      GlassMenu,
      null,
      h(
        GlassMenuTrigger,
        { className: 'pref-row', render: h('button', { type: 'button' }) },
        icon('progress'),
        h('span', null, t('progressMenu')),
        icon('more')
      ),
      h(
        GlassMenuPopup,
        {
          container: $('profilePreferences'),
          width: 268,
          radius: 22,
          align: 'end',
          side: 'top',
          keepTrigger: true,
          offset: 6,
        },
        h(GlassMenuItem, { id: 'exportBtn', onSelect: downloadBackup }, t('backupExport')),
        h(GlassMenuItem, { id: 'importBtn', onSelect: chooseBackup }, t('backupImport')),
        h(GlassMenuSeparator),
        h(GlassMenuItem, { id: 'resetBtn', destructive: true, onSelect: confirmReset }, t('reset'))
      )
    )
  );
}
export function PreferenceControls({ lesson = false, redraw, onThemeChange }) {
  function update(key, value) {
    if (PREF[key] === value) return;
    setPreference(key, value);
    if (key === 'lang') {
      localizeWords();
      applyStatic();
      renderSync(syncState);
      refresh();
      return;
    }
    if (key === 'theme') return onThemeChange();
    redraw();
  }
  if (lesson) return h('div', { className: 'pref-group' }, switches(true, update));
  return h(
    'div',
    { className: 'pref-controls' },
    languages(update),
    themes(update),
    h('div', { className: 'pref-group' }, lessonPicker(update), switches(false, update)),
    progressActions()
  );
}
