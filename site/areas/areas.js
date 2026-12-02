// Filtro das páginas de coleção. A lista completa já vem no HTML; este script mostra o campo e esconde as linhas que
// não casam. Cada <li> traz em data-busca o texto do item em minúsculas e sem acentos.
const box = document.querySelector("[data-item-filter]");

if (box) {
  const field = box.querySelector("input");
  const count = box.querySelector("[data-item-count]");
  const empty = document.querySelector("[data-item-empty]");
  const items = [...document.querySelectorAll("[data-item-list] > li")];
  const noun = n => n === 1 ? box.dataset.noun.replace(/s$/, "") : box.dataset.noun;
  const plain = text => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  const update = () => {
    const terms = plain(field.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const match = terms.every(term => item.dataset.busca.includes(term));
      item.hidden = !match;
      if (match) shown++;
    }
    count.textContent = terms.length ? `${shown} de ${items.length} ${noun(items.length)}` : `${items.length} ${noun(items.length)}`;
    empty.hidden = shown > 0;
  };

  field.addEventListener("input", update);
  field.addEventListener("keydown", event => {
    if (event.key === "Escape") { field.value = ""; update(); }
  });
  box.hidden = false;
  update();
}
