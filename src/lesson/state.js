import { storageKey, progressState } from '../core/session.js';

const activeLesson = {};

function lessonIsCurrent() {
  return (
    activeLesson.owner === storageKey &&
    activeLesson.epoch === progressState.epoch &&
    !activeLesson.finished
  );
}
function clearLesson() {
  for (const key of Object.keys(activeLesson)) delete activeLesson[key];
}

export { clearLesson, activeLesson, lessonIsCurrent };
