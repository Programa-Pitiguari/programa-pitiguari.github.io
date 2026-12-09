// Reprodução dos vídeos animados (a planta, os peixes, os papagaios e a cobra), que seguem o botão de movimento do
// cabeçalho (motion.js). Com o movimento pausado, a planta aparece como pôster.
const videos = [...document.querySelectorAll("video[data-motion-animated]")];
const visible = new Set();
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
// Se o motion.js não carregar, respeitar a preferência do sistema mesmo assim.
const isPaused = () => root.dataset.motion ? root.dataset.motion === "paused" : reduced.matches;

function sync() {
  const paused = isPaused();
  for (const video of videos) {
    if (visible.has(video) && !document.hidden && !paused) {
      if (!video.hasAttribute("src")) {
        // Avisa antes de dar a fonte: o binario.js decide a vaga agora e, se houver, troca data-src para o vídeo
        // empacotado, sem depender da ordem dos observadores (binario.js, vigiar()).
        video.dispatchEvent(new Event("pitiguari:fonte"));
        video.src = video.dataset.src;
      }
      video.play().catch(() => {});
    } else video.pause();
  }
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting && entry.intersectionRect.height > 0) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  sync();
});
videos.forEach(video => observer.observe(video));
root.addEventListener("pitiguari:movimento", sync);
document.addEventListener("visibilitychange", sync);
