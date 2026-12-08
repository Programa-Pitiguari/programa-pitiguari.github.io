// A nota de um termo (.termo-nota em botanica-r2/composicao.css) abre por CSS, com o mouse ou o foco do teclado. Aqui, só
// o que o CSS não faz: manter a nota dentro da janela e fechá-la com Esc, sem tirar o mouse nem o foco.
for (const termo of document.querySelectorAll(".termo")) {
  const nota = termo.querySelector(".termo-nota");
  const ajustar = () => {
    nota.style.removeProperty("--desvio");
    const { left, right } = nota.getBoundingClientRect(), margem = 12, largura = document.documentElement.clientWidth;
    const desvio = left < margem ? margem - left : right > largura - margem ? largura - margem - right : 0;
    if (desvio) nota.style.setProperty("--desvio", `${desvio}px`);
  };
  const abrir = () => { termo.classList.remove("termo--fechado"); ajustar(); };
  termo.addEventListener("pointerenter", abrir);
  termo.addEventListener("focusin", abrir);
  document.addEventListener("keydown", e => { if (e.key === "Escape") termo.classList.add("termo--fechado"); });
}
