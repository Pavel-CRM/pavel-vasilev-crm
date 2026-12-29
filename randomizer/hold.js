'use strict';

// Одно нажатие — один шаг, удержание листает быстрее
function hold(button, step) {
  let timer = 0, held = false;
  const stop = () => clearTimeout(timer);
  button.addEventListener('pointerdown', () => {
    held = false;
    let pace = 160;
    const tick = () => { held = true; step(); pace = Math.max(25, pace * .9); timer = setTimeout(tick, pace); };
    timer = setTimeout(tick, 420);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, stop);
  button.addEventListener('click', () => { if (!held) step(); held = false; });
}
