// Touch and reduced-motion visitors use the play button or native video controls.
const hover = matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
const demos = document.querySelectorAll<HTMLVideoElement>('video.demo');

for (const video of demos) {
  const card = video.closest<HTMLElement>('.mount');
  const button = card?.querySelector<HTMLButtonElement>('.demo-toggle');
  const sheet = video.closest('dialog');
  const target = card ?? video;
  let visible = false;
  let preview: 'idle' | 'hovered' | 'paused' = 'idle';

  function updateButton() {
    if (!button) return;
    button.classList.toggle('playing', !video.paused);
    button.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} ${button.dataset.title} demo`);
  }

  const active = () => visible && !document.hidden && document.querySelector('dialog[open]') === sheet;
  function sync() {
    if (!active()) {
      video.pause();
    } else if (preview === 'hovered' && video.paused) {
      // A browser may require a tap, even for a muted video.
      video.play().catch(updateButton);
    }
  }

  function endPreview() {
    if (preview === 'idle') return;
    preview = 'idle';
    video.pause();
    // Seeking to zero would show the first frame instead of the original poster.
    video.load();
    updateButton();
  }

  target.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || !hover.matches || !video.paused) return;
    preview = 'hovered';
    sync();
  });
  target.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') endPreview();
  });
  hover.addEventListener('change', endPreview);

  if (button) {
    button.hidden = false;
    updateButton();
    button.addEventListener('click', () => {
      if (video.paused) video.play().catch(updateButton);
      else video.pause();
    });
  }
  video.addEventListener('play', () => {
    if (preview === 'paused') preview = 'hovered';
    updateButton();
  });
  video.addEventListener('pause', () => {
    if (preview === 'hovered' && active() && video.paused) preview = 'paused';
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
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('toggle', sync, true);
}
