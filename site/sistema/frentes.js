// As gravuras das Frentes de atuação: cada uma toca enquanto o mouse ou o foco está na sua frente; ao sair, termina o
// ciclo e para na gravura original. No toque, toca enquanto está na tela. Seguem o botão de movimento (motion.js): com
// ele pausado, ou com movimento reduzido, fica a imagem. O vídeo só é pedido quando a seção se aproxima da tela.
const raiz = document.documentElement;
const reduzido = matchMedia("(prefers-reduced-motion: reduce)");
const parado = () => raiz.dataset.motion ? raiz.dataset.motion === "paused" : reduzido.matches;
const comMouse = matchMedia("(hover: hover)").matches;

for (const frente of document.querySelectorAll(".frentes article")) {
  const video = frente.querySelector("video[data-src]");
  if (!video) continue;
  let mouse = false, foco = false, perto = false;
  const ativa = () => mouse || foco;
  const sincronizar = () => {
    if (parado()) { video.pause(); return; }
    if (perto && !video.hasAttribute("src")) video.src = video.dataset.src;
    // quem saiu no meio do ciclo também continua, até o fim dele
    if (video.hasAttribute("src") && (ativa() || video.currentTime > 0)) video.play().catch(() => {});
  };
  video.addEventListener("playing", () => video.parentElement.classList.add("tocando"));
  video.addEventListener("ended", () => { video.currentTime = 0; if (ativa()) sincronizar(); });
  if (comMouse) {
    frente.addEventListener("pointerenter", () => { mouse = perto = true; sincronizar(); });
    frente.addEventListener("pointerleave", () => { mouse = false; });
  } else new IntersectionObserver(([e]) => { mouse = e.isIntersecting; sincronizar(); }, { threshold: .6 }).observe(video);
  frente.addEventListener("focusin", () => { foco = perto = true; sincronizar(); });
  frente.addEventListener("focusout", () => { foco = false; });
  const aproximar = new IntersectionObserver(([e]) => { if (e.isIntersecting) { perto = true; aproximar.disconnect(); sincronizar(); } }, { rootMargin: "200px" });
  aproximar.observe(frente);
  raiz.addEventListener("pitiguari:movimento", sincronizar);
}
