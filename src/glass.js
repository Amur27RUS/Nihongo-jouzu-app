import { createElement as h, useLayoutEffect } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  GlassScene,
  GlassSegmented,
  GlassSegmentedItem,
  useGlassScene,
} from '@moerat/liquid-glass/react';
import { $ } from './ui/dom.js';
import { theme, applyTheme, systemTheme } from './ui/theme.js';
import { enableTabDrag } from './ui/tab-drag.js';
import { t } from './core/locale.js';
import { PreferenceControls } from './profile/controls.js';

const contrast = matchMedia('(forced-colors: active), (prefers-reduced-transparency: reduce)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let root, unit;
const names = { unitWords: 'unitWords', unitGrammar: 'grammar', unitKanji: 'kanjiCatalog' };

function cancelOutside(event) {
  const bar = event.currentTarget;
  if (!bar.hasPointerCapture(event.pointerId)) return;
  const r = bar.getBoundingClientRect();
  if (
    event.clientY < r.top - 12 ||
    event.clientY > r.bottom + 12 ||
    event.clientX < r.left - 12 ||
    event.clientX > r.right + 12
  ) {
    bar.releasePointerCapture(event.pointerId);
  }
}
function UnitTabs() {
  const { available, selected, select } = unit;
  return h(
    GlassSegmented,
    {
      id: 'unitTabs',
      kind: 'tabs',
      value: selected,
      onPointerMoveCapture: cancelOutside,
      'aria-labelledby': 'uTitle',
      labelsInGlass: false,
      onValueChange(id) {
        unit.selected = id;
        select(id);
        redraw();
      },
    },
    available.map((id) =>
      h(GlassSegmentedItem, { key: id, id: id + 'Tab', value: id, 'aria-controls': id }, t(names[id]))
    )
  );
}
export function setUnitTabs(available, selected, select) {
  unit = { available, selected, select };
  for (const id of available) {
    const panel = $(id);
    if (available.length > 1) {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', id + 'Tab');
    } else {
      panel.removeAttribute('role');
      panel.removeAttribute('aria-labelledby');
    }
  }
  flushSync(redraw);
}

// A single scene serves both React controls and the existing DOM surfaces.
function NativeSurfaces() {
  const scene = useGlassScene();
  useLayoutEffect(() => {
    if (!scene) return;
    const elements = document.querySelectorAll('.glass-field, .l-top .icon-btn, #profileSettings');
    const surfaces = Array.from(elements, (element) =>
      scene.addSurface(element, { radius: 'capsule', tint: 'var(--field-tint)' })
    );
    surfaces.push(
      scene.addSurface(document.querySelector('.preference-panel'), {
        radius: 28,
        floating: true,
        tint: 'var(--panel-tint)',
      })
    );
    const recapture = () => scene.invalidate();
    const observer = new ResizeObserver(recapture);
    observer.observe($('profileOverview'));
    $('profile').addEventListener('toggle', recapture, true);
    return () => {
      observer.disconnect();
      $('profile').removeEventListener('toggle', recapture, true);
      surfaces.forEach((surface) => surface.remove());
    };
  }, [scene]);
  return null;
}
function redraw() {
  const solid = contrast.matches;
  $('app').classList.toggle('solid-controls', solid);
  root.render(
    h(
      GlassScene,
      { captureRoot: $('app'), appearance: theme(), adaptive: false, specular: !motion.matches },
      !solid && h(NativeSurfaces),
      unit?.available.length > 1 && createPortal(h(UnitTabs), $('unitControls')),
      $('profilePreferences').open &&
        createPortal(h(PreferenceControls, { redraw }), $('preferenceControls')),
      $('lessonSettingsDialog').open &&
        createPortal(h(PreferenceControls, { redraw, lesson: true }), $('lessonControls'))
    )
  );
}
export function initGlass() {
  root = createRoot($('glassRoot'));
  enableTabDrag($('tabs'));
  for (const dialog of [$('profilePreferences'), $('lessonSettingsDialog')]) {
    dialog.addEventListener('preferencesrender', () => flushSync(redraw));
    dialog.addEventListener('close', redraw);
  }
  for (const media of [systemTheme, motion, contrast])
    media.addEventListener('change', () => {
      applyTheme();
      redraw();
    });
  applyTheme();
  redraw();
}
