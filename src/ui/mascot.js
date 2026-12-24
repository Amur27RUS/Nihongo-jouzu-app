import { $ } from './dom.js';

const regularCat = $('tosya').firstElementChild.src,
  happyCat = $('tosya').firstElementChild.dataset.happy;

export { happyCat, regularCat };
