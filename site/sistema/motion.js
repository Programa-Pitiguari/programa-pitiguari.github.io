// Um botão para todas as animações decorativas. O estado fica em <html data-motion="running" | "paused">, e cada
// troca dispara "pitiguari:movimento" no <html>; em CSS, [data-motion="paused"] pausa. Sem escolha guardada, começa
// pausado se o sistema pede movimento reduzido. A escolha fica no localStorage e vale para o site inteiro. O botão só
// aparece se a página tiver alguma animação com [data-motion-animated].
(() => {
  const root = document.documentElement;
  const KEY = "pitiguari:movimento";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const control = document.querySelector("[data-motion-control]");

  const read = () => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  };
  const write = value => {
    try { localStorage.setItem(KEY, value); } catch { /* armazenamento indisponível: a escolha vale só nesta página */ }
  };

  let saved = read();
  let paused = saved === "pausado" || (saved === null && reduced.matches);

  function apply() {
    root.dataset.motion = paused ? "paused" : "running";
    if (control) {
      const label = paused ? "Retomar animações" : "Pausar animações";
      control.setAttribute("aria-label", label);
      control.title = label;
      // SVG não tem a propriedade .hidden (só o atributo): usar toggleAttribute.
      control.querySelector('[data-icon="pause"]').toggleAttribute("hidden", paused);
      control.querySelector('[data-icon="play"]').toggleAttribute("hidden", !paused);
    }
    root.dispatchEvent(new CustomEvent("pitiguari:movimento", { detail: { paused } }));
  }

  if (control) {
    control.hidden = !document.querySelector("[data-motion-animated]");
    control.addEventListener("click", () => {
      paused = !paused;
      write(paused ? "pausado" : "ativo");
      apply();
    });
  }
  reduced.addEventListener("change", () => {
    if (read() === null) { paused = reduced.matches; apply(); }
  });
  apply();
})();
