// Gaze: which button is the volunteer looking at?
//
// The gaze dot is always the centre of the view. Every frame we check which
// HUD button (if any) is under the centre of the first eye, highlight it in
// every eye, and remember its command. A press of the frame button then
// chooses it (see input/button.js). This is "select by looking" (UR3, D2).

export function createGaze(eyes) {
  let current = null;

  function update() {
    const eye = eyes[0];
    const box = eye.el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const target = hit?.closest('[data-command]');
    const inEye = target && eye.hud.contains(target) ? target : null;

    // Highlight the same button in each eye (both eyes show identical HTML).
    const index = inEye ? [...eye.hud.querySelectorAll('[data-command]')].indexOf(inEye) : -1;
    for (const e of eyes) {
      e.hud.querySelectorAll('[data-command]').forEach((b, i) => b.classList.toggle('gazed', i === index));
    }
    current = inEye?.dataset.command ?? null;
  }

  return {
    update,
    current: () => current,
  };
}
