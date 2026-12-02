// Escolhe o tamanho de cada vídeo com data-variantes pela tela, antes de qualquer download. data-variantes lista as
// larguras que existem (a maior é o próprio data-src; as outras, o mesmo nome com -<largura>). Vale a menor que cubra
// a largura na tela vezes a densidade de pixels, limitada a 2, com uma folga de 15%.
for (const video of document.querySelectorAll("video[data-variantes][data-src]")) {
  const larguras = video.dataset.variantes.split(/\s+/).map(Number).sort((a, b) => a - b);
  const maior = larguras[larguras.length - 1];
  const caixa = video.getBoundingClientRect();
  const proporcao = +video.getAttribute("width") / +video.getAttribute("height");
  const planta = Math.min(caixa.width, caixa.height * proporcao) || caixa.width;   // object-fit: contain
  const precisa = planta * Math.min(devicePixelRatio || 1, 2) * .85;
  const escolhida = larguras.find(largura => largura >= precisa) ?? maior;
  if (escolhida !== maior) video.dataset.src = video.dataset.src.replace(/\.webm$/, `-${escolhida}.webm`);
  video.dataset.largura = escolhida;
}
