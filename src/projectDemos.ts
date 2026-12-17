// A card and its full-size case share a clip, but only the visible player should run.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const demos = document.querySelectorAll<HTMLVideoElement>('video.demo');

for (const video of demos) {
  const button = video.closest('.mount')?.querySelector<HTMLButtonElement>('.demo-toggle');
  const sheet = video.closest('dialog');
  let visible = false;
  let autoplay = !motion.matches;

  function updateButton() {
    if (!button) return;
    button.classList.toggle('playing', !video.paused);
    button.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} ${button.dataset.title} demo`);
  }

  const active = () => visible && !document.hidden && document.querySelector('dialog[open]') === sheet;
  function sync() {
    if (!active() || !autoplay) {
      video.pause();
    } else if (video.paused) {
      // A browser may require a tap, even for a muted video.
      video.play().catch(updateButton);
    }
  }

  if (button) {
    button.hidden = false;
    updateButton();
    button.addEventListener('click', () => {
      if (video.paused) video.play().catch(updateButton);
      else video.pause();
    });
  }
  video.addEventListener('play', () => {
    autoplay = true;
    updateButton();
  });
  video.addEventListener('pause', () => {
    // Preserve a manual pause when the visitor scrolls away and back.
    if (active()) autoplay = false;
    updateButton();
  });
  video.addEventListener('error', () => {
    if (button) button.hidden = true;
    if (sheet) video.closest('figure')!.hidden = true;
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.25;
    sync();
  }, { threshold: 0.25 }).observe(video);
  motion.addEventListener('change', () => {
    autoplay = !motion.matches;
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('toggle', sync, true);
}
