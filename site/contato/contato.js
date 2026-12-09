// O formulário de contato. Com a chave do Turnstile (data-chave), envia ao Worker (contato-worker/), que manda o e-mail. Sem ela,
// monta um e-mail e o abre no programa da pessoa, como sem JavaScript (<form action="mailto:…">).
// Se o serviço faltar por qualquer motivo (rede, bloqueio, franquia esgotada), o texto fica no formulário e o endereço, à mão.
const form = document.querySelector("[data-contato]");
const { servico, chave } = form?.dataset ?? {};
const campo = id => form.querySelector(`#contato-${id}`);
const valor = id => campo(id).value.trim();

function abrirEmail() {
  const corpo = `${valor("mensagem")}\n\n${valor("nome")}\n${valor("email")}`.replace(/\r?\n/g, "\r\n");
  location.href = `${form.action}?subject=${encodeURIComponent(valor("assunto"))}&body=${encodeURIComponent(corpo)}`;
}

function ligarEnvio() {
  const botao = form.querySelector("[type=submit]"), aviso = form.querySelector("[data-aviso]");
  const TEXTOS = {
    enviando: "Enviando…",
    confirmar: "Falta confirmar a verificação, logo acima do botão.",
    ok: "Mensagem enviada. Agradecemos o contato.",
    400: "Confira os campos: o e-mail ou algum texto não foi aceito.",
    403: "A verificação contra robôs não passou. Tente de novo ou",
    falha: "Não foi possível enviar agora. O que você escreveu continua aqui. Tente mais tarde ou",
  };
  const avisar = (qual, comEndereco) => {
    aviso.dataset.estado = ["ok", "enviando", "confirmar"].includes(qual) ? qual : "erro"; aviso.textContent = TEXTOS[qual];
    if (!comEndereco) return;
    const a = document.createElement("a"); a.href = form.action; a.textContent = "envie pelo seu e-mail";
    a.addEventListener("click", e => { e.preventDefault(); abrirEmail(); });
    aviso.append(" ", a, ".");
  };
  botao.textContent = "Enviar"; document.querySelector("[data-privacidade]").hidden = false;

  // O Turnstile só é pedido quando a pessoa começa a preencher, e só aparece se precisar de um clique.
  let turnstile, widget, ficha = "", espera, falhou = false, pedeClique = false, enviando = false;
  const resolver = f => { ficha = f; falhou = !f; espera?.(f); };
  const carregar = () => turnstile ??= new Promise((certo, erro) => {
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = () => globalThis.turnstile ? certo(globalThis.turnstile) : erro(new Error("turnstile")); s.onerror = () => { s.remove(); erro(new Error("turnstile")); };
    document.head.append(s);
  }).then(t => {
    widget = t.render(form.querySelector("[data-verificacao]"), { sitekey: chave, action: "contato", language: "pt-br", theme: "light", size: "flexible", appearance: "interaction-only", "response-field": false,
      callback: resolver, "expired-callback": () => { ficha = ""; }, "error-callback": () => { resolver(""); return true; }, "before-interactive-callback": () => { pedeClique = true; if (enviando) avisar("confirmar"); }, "after-interactive-callback": () => { pedeClique = false; } });
    return t;
  }).catch(e => { turnstile = undefined; throw e; });
  form.addEventListener("focusin", () => carregar().catch(() => {}), { once: true });

  const pedirFicha = async () => {
    await carregar();
    if (falhou) { falhou = false; globalThis.turnstile.reset(widget); }   // falhou antes do envio: tenta de novo
    if (!ficha && pedeClique) avisar("confirmar");
    const f = ficha || await new Promise(certo => { espera = certo; setTimeout(certo, 60000, ""); });
    espera = undefined;
    if (!f) throw new Error("verificacao");
    avisar("enviando");
    return f;
  };

  form.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (enviando) return;
    enviando = true; botao.setAttribute("aria-disabled", "true"); avisar("enviando");
    try {
      const dados = new URLSearchParams({ nome: valor("nome"), email: valor("email"), assunto: valor("assunto"), mensagem: valor("mensagem"), site: campo("site").value, "cf-turnstile-response": await pedirFicha() });
      const r = await fetch(servico, { method: "POST", body: dados, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) });
      if (r.ok && (await r.json()).ok === true) { form.reset(); avisar("ok"); }
      else if (r.status === 400) avisar("400"); else avisar(TEXTOS[r.status] ? String(r.status) : "falha", true);
    } catch { avisar("falha", true); }   // sem rede, bloqueio do WAF ou franquia esgotada: a resposta não chega à página
    finally {
      enviando = false; botao.removeAttribute("aria-disabled");
      ficha = ""; if (widget !== undefined) globalThis.turnstile?.reset(widget);   // cada ficha vale uma vez
    }
  });
}

if (form && servico && chave) ligarEnvio();
else form?.addEventListener("submit", evento => { evento.preventDefault(); abrirEmail(); });
