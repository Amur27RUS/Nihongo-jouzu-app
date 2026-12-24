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
    const elements = $('studyViews').querySelectorAll('.glass-field, .l-top .icon-btn');
    const surfaces = Array.from(elements, (element) =>
      scene.addSurface(element, { radius: 'capsule', tint: 'var(--field-tint)' })
    );
    return () => {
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
      { captureRoot: $('studyViews'), appearance: theme(), adaptive: false, specular: !motion.matches },
      !solid && h(NativeSurfaces),
      unit?.available.length > 1 && createPortal(h(UnitTabs), $('unitControls'))
    )
  );
}
// Keep preferences outside GlassScene. Nested controls and popups need no backdrop capture.
function bindPreferences(dialog, container, lesson = false) {
  const controls = createRoot(container);
  function render() {
    controls.render(h(PreferenceControls, { redraw: render, lesson, onThemeChange: syncTheme }));
  }
  function syncTheme() {
    applyTheme();
    if (dialog.open) render();
    redraw();
  }
  dialog.addEventListener('preferencesrender', () => flushSync(render));
  dialog.addEventListener('close', () => {
    if (!dialog.open && dialog.querySelector('[data-lg-menu-popup]')) controls.render(null);
  });
  if (!lesson) {
    systemTheme.addEventListener('change', syncTheme);
    // Prepare the first menu between interactions, only after visiting the profile.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const prepare = () => {
        if (!dialog.open && !container.firstChild && !$('profile').hidden) render();
      };
      if (window.requestIdleCallback) window.requestIdleCallback(prepare);
      else setTimeout(prepare, 200);
    });
    observer.observe($('profileSettings'));
  }
}

export function initGlass() {
  root = createRoot($('glassRoot'));
  enableTabDrag($('tabs'));
  bindPreferences($('profilePreferences'), $('preferenceControls'));
  bindPreferences($('lessonSettingsDialog'), $('lessonControls'), true);
  for (const media of [motion, contrast]) media.addEventListener('change', redraw);
  applyTheme();
  redraw();
}
