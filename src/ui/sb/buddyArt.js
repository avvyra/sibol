// Which picture of Teacher Gabo to show. Pure, so it can be tested without a page.

const MODE_POSE = { pakinig: 'listen', hakbang: 'steps' }
// Greeting and scenery poses give way to the pose of the learning mode. The others
// say something ("correct", "look here"), so they stay.
const FOLLOWS_MODE = new Set(['wave', 'read', 'write', 'play'])
// The cat with the controller has one picture, without movement.
const NEVER_MOVES = new Set(['play'])

// An animated .webp cannot be paused, so "still" means another file.
// `still` is for question screens: the pose asked for, without movement.
export function buddyArt(pose, { mode = 'none', still = false, reducedMotion = false } = {}) {
  // The owl is the teacher. It has no pose for a learning mode; Calm only stops it.
  if (pose.startsWith('owl-')) return still || reducedMotion || mode === 'kalma' ? `${pose}-still` : pose
  if (mode === 'kalma') return 'calm-still'
  const shown = (!still && FOLLOWS_MODE.has(pose) && MODE_POSE[mode]) || pose
  if (NEVER_MOVES.has(shown)) return shown
  return still || reducedMotion ? `${shown}-still` : shown
}
