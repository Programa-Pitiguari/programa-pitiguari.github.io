// O site é estático e não recebe mensagens: o formulário monta um e-mail e o abre no programa da pessoa. Nada é enviado
// nem guardado aqui. Sem JavaScript, o próprio <form action="mailto:…"> leva o assunto e a mensagem.
const form = document.querySelector("[data-contato]");
form?.addEventListener("submit", evento => {
  evento.preventDefault();
  const valor = id => form.querySelector(`#contato-${id}`).value.trim();
  const corpo = `${valor("mensagem")}\n\n${valor("nome")}\n${valor("email")}`.replace(/\r?\n/g, "\r\n");
  location.href = `${form.action}?subject=${encodeURIComponent(valor("assunto"))}&body=${encodeURIComponent(corpo)}`;
});
