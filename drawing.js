const drawing = document.querySelector('.ink-drawing');

if (drawing) {
    const toggle = drawing.querySelector('.drawing-toggle');
    const label = toggle.querySelector('span');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let paused = false;
    let inView = true;

    function updateMotion() {
        drawing.classList.toggle('is-animated', !reducedMotion.matches);
        drawing.classList.toggle('is-paused', paused);
        drawing.classList.toggle('is-away', !inView || document.hidden);
        toggle.hidden = reducedMotion.matches;
        toggle.setAttribute('aria-pressed', String(paused));
        label.textContent = paused ? 'Play drawing' : 'Pause drawing';
    }

    toggle.addEventListener('click', () => {
        paused = !paused;
        updateMotion();
    });

    reducedMotion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateMotion);

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            updateMotion();
        });
        observer.observe(drawing);
    }

    updateMotion();
}
