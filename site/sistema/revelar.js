// Na homepage e em Pesquisas, cada bloco abaixo da primeira tela aparece, uma vez, quando a rolagem chega a ele
// (.revelar e .revelar-agora em botanica-r2/composicao.css). O que já está na tela ao abrir não se mexe. Sem JavaScript,
// com movimento reduzido ou com as animações pausadas, tudo fica visível desde o começo.
// Os alvos são blocos de texto e figuras, nunca a seção nem os artigos: os galhos, os peixes e a taça se posicionam por
// eles, e um deslocamento mudaria a referência.
const ALVOS = [
  "#sobre > div > *", ".frentes > *", ".colaboradores--home > *", ".project-index > *", ".project-sequence > article > *", ".section-head > :not(.taca)",
  "main article.split > *", ".atlas-split > *", ".item-others", "#contato .wrap > *",
].join(",");
const raiz = document.documentElement;
const reduzido = matchMedia("(prefers-reduced-motion: reduce)");
const parado = () => reduzido.matches || raiz.dataset.motion === "paused";
const pendentes = new Set();

const limpar = el => { el.classList.remove("revelar", "revelar-agora"); pendentes.delete(el); };

const observador = new IntersectionObserver(entradas => {
  for (const { target: el, isIntersecting } of entradas) {
    if (!isIntersecting) continue;
    observador.unobserve(el);
    el.classList.add("revelar-agora");
    // As classes saem no fim: o bloco volta a ser o de sempre, sem camada própria.
    Promise.allSettled(el.getAnimations().map(a => a.finished)).then(() => limpar(el));
  }
}, { rootMargin: "0px 0px -6% 0px" });

function mostrarTudo() {
  if (!parado()) return;
  observador.disconnect();
  for (const el of [...pendentes]) limpar(el);
}

if (!parado()) {
  const abaixo = [...document.querySelectorAll(ALVOS)]
    .filter(el => !el.classList.contains("galho-binario") && el.getBoundingClientRect().top >= innerHeight);
  for (const el of abaixo) {
    el.classList.add("revelar");
    pendentes.add(el);
    observador.observe(el);
  }
  raiz.addEventListener("pitiguari:movimento", mostrarTudo);
  reduzido.addEventListener("change", mostrarTudo);
}
