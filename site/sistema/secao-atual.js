// Na homepage, marca com aria-current="location" o link do menu cuja seção cruza uma linha a 40% da altura da
// janela. A abertura não marca nenhum; no fim da página vale a última seção (o Contato, curto, nunca chega à linha).
const links = [...document.querySelectorAll('.masthead nav a[href*="#"]')];
const alvos = links
  .map((a) => ({ a, secao: document.getElementById(decodeURIComponent(a.hash.slice(1))) }))
  .filter((x) => x.secao);
let atual = null, pedido = 0;

function marcar(escolhido) {
  if (escolhido === atual) return;
  atual = escolhido;
  for (const { a } of alvos) {
    if (a === escolhido) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
}

function rever() {
  pedido = 0;
  const linha = innerHeight * 0.4;
  const raiz = document.documentElement;
  if (scrollY + innerHeight >= raiz.scrollHeight - 2) { marcar(alvos.at(-1)?.a ?? null); return; }
  let escolhido = null;
  for (const { a, secao } of alvos) {
    const r = secao.getBoundingClientRect();
    if (r.top <= linha && r.bottom > linha) escolhido = a;
  }
  marcar(escolhido);
}

const agendar = () => { if (!pedido) pedido = requestAnimationFrame(rever); };
if (alvos.length) {
  addEventListener("scroll", agendar, { passive: true });
  addEventListener("resize", agendar, { passive: true });
  addEventListener("hashchange", agendar);
  for (const { secao } of alvos) secao.addEventListener("toggle", agendar, true);   // as iniciativas abrem e fecham
  rever();
}
