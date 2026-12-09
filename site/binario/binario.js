// Máscara binária: algumas partes da orquídea, dos papagaios, da cobra e de dois peixes viram dígitos 0 e 1, cada
// pixel aceso de um dígito com a cor do que está por trás. Um shader WebGL desenha o vídeo num canvas no lugar dele:
// fora das partes, a imagem como é; dentro, só os pixels acesos dos dígitos (fonte de pixel 3x5, numa grade de 4x6
// pixels de CSS presa ao canvas). Cada dígito troca de vez em quando, só enquanto o vídeo toca.
//
// Os vídeos desenhados trazem a máscara embaixo da cor, no mesmo quadro, e alvos.js diz onde estão. Até o vídeo
// chegar, o canvas mostra o pôster, sem dígitos. Sem WebGL, ou se o navegador recusar a textura (file://), o vídeo
// comum continua no lugar.
import alvos from "./alvos.js";

const RITMO = 1/7;     // trocas por segundo de cada dígito (cada um troca, em média, a cada 7 s, metade das vezes para o mesmo)
const raiz = document.documentElement;
const reduzido = matchMedia("(prefers-reduced-motion: reduce)");
const pausado = () => raiz.dataset.motion ? raiz.dataset.motion === "paused" : reduzido.matches;
const VERTICES = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
const FRAGMENTOS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uImagem;
uniform vec2 uTela;        // canvas, em pixels do aparelho
uniform vec4 uConteudo;    // onde a imagem cai no canvas (object-fit: contain): x, y, largura, altura
uniform vec2 uCor;         // a parte colorida do quadro, em coordenadas de textura (a máscara fica embaixo)
uniform float uLimite;     // a última linha da cor: as amostras não descem para a máscara
uniform vec4 uMascara;     // a máscara: x, y, largura, altura, em coordenadas de textura
uniform float uTodo;       // 1: o bicho inteiro vira dígitos
uniform float uComParte;   // 0: a imagem não traz a máscara (o pôster comum, antes do vídeo chegar)
uniform float uG;          // pixels do aparelho por pixel do dígito (1 pixel de CSS)
uniform float uTempo;      // segundos de movimento
uniform float uRitmo;

float acaso(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec4 amostra(vec2 t) {
  t.y = min(t.y, uLimite);
  return texture2D(uImagem, t);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y);
  vec2 uv = (p - uConteudo.xy) / uConteudo.zw;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) { gl_FragColor = vec4(0.); return; }
  vec2 t = uv * uCor;
  vec2 d = uCor / uConteudo.zw * .25;     // quatro amostras dentro do pixel: a imagem reduzida sem serrilhado
  vec4 cor = .25 * (amostra(t - d) + amostra(t + vec2(d.x, -d.y)) + amostra(t + vec2(-d.x, d.y)) + amostra(t + d));
  float parte = uTodo > .5 ? 1. : uComParte > .5 ? texture2D(uImagem, uMascara.xy + uv * uMascara.zw).r : 0.;
  if (parte > .5) {
    vec2 q = floor(p / uG);
    vec2 celula = floor(q / vec2(4., 6.));
    vec2 dentro = q - celula * vec2(4., 6.);
    float aceso = 0.;
    if (dentro.x < 3. && dentro.y < 5.) {
      float vez = floor(uTempo * uRitmo + acaso(celula) * 13.);
      // 0 = ### #.# #.# #.# ###, 1 = .#. ##. .#. .#. ###, linha a linha, do bit 14 ao 0
      float bits = acaso(celula + vec2(vez * 7.13, vez * 1.71)) < .5 ? 31599. : 11415.;
      float i = dentro.y * 3. + dentro.x;
      aceso = mod(floor(bits / exp2(14. - i)), 2.);
    }
    cor *= aceso;
  }
  gl_FragColor = cor;
}`;

function programa(gl) {
  const shader = (tipo, fonte) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const v = shader(gl.VERTEX_SHADER, VERTICES), f = shader(gl.FRAGMENT_SHADER, FRAGMENTOS);
  if (!v || !f) return null;
  const p = gl.createProgram();
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.bindAttribLocation(p, 0, "a");
  gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

// Contextos WebGL. O navegador limita quantos uma página mantém e derruba os mais antigos, então um gerenciador dá
// no máximo MAX_CONTEXTOS de cada vez; quem fica sem vaga continua com o vídeo comum.
// - Fica elegível a meia tela de distância (PERTO) e deixa de ser a uma tela e meia (LONGE), para uma rolagem curta
//   não criar nem liberar nada. Os peixes valem pelo aquário inteiro, não por peixe.
// - Um contexto só é liberado quando alguém elegível precisa da vaga e o dono está longe há ESPERA ms (primeiro o de
//   menor prioridade, depois o usado há mais tempo). A liberação solta a GPU na hora (WEBGL_lose_context); uma perda
//   imposta pelo navegador é tratada como falha, e o bicho fica no vídeo comum.
// - Prioridade: a orquídea, depois os papagaios e a cobra, depois os peixes de PEIXES_BINARIOS.
const MAX_CONTEXTOS = 3;
const PEIXES_BINARIOS = new Set(["aquario/web/peixe-3.webm", "aquario/web/peixe-7.webm"]);
const PERTO = "50% 0px", LONGE = "150% 0px", ESPERA = 3000;
const itens = [];
// Cada observador vigia um elemento só, e vale a última entrada do aviso: um aviso atrasado pode trazer várias
// entradas do mesmo elemento (numa carga direta por fragmento, [fora, dentro]).
const atual = entradas => entradas[entradas.length - 1];

function rever() {
  const agora = performance.now();
  const ativos = () => itens.filter(item => item.ativo);
  const candidatos = itens.filter(item => item.elegivel && !item.ativo && !item.encerrado)
                          .sort((a, b) => b.prioridade - a.prioridade);
  for (const item of candidatos) {
    if (ativos().length >= MAX_CONTEXTOS) {
      // Um dono longe cede a vaga depois da espera; antes dela, só para quem tem prioridade maior, guardou o vídeo
      // empacotado ou acabou de entrar na tela (o último momento antes de o reproduzir.js dar a fonte ao vídeo). Um peixe
      // nunca tira a vaga de um papagaio. Um bicho empacotado na tela, com o movimento ativo e sem nada carregado, também
      // não espera: sem a vaga receberia o vídeo comum e, depois, o empacotado, o mesmo bicho baixado duas vezes. Só um
      // dono fora de LONGE cede assim. Os peixes não entram: o shader desenha o próprio vídeo comum deles.
      const semVideo = item.visivel && !pausado() && item.semVideo();
      const pode = dono => item.guardado || item.prioridade > dono.prioridade;
      const vitima = ativos().filter(dono => (!dono.elegivel && (agora - dono.foraDesde >= ESPERA || pode(dono) || semVideo)) ||
                                             (item.visivel && !dono.visivel && pode(dono)))
                             .sort((a, b) => a.elegivel - b.elegivel || a.prioridade - b.prioridade || a.usado - b.usado)[0];
      if (!vitima) {
        // Sem vaga. Quem guardou o vídeo empacotado espera por ela até entrar na tela; só então volta ao comum.
        if (item.visivel) item.despertar();
        continue;
      }
      vitima.liberar();
    }
    item.conceder();
  }
}

function vigiar(item, elemento, video) {
  const marcar = elegivel => {
    if (elegivel === item.elegivel) return;
    item.elegivel = elegivel;
    if (elegivel) item.usado = performance.now();
    else {
      item.foraDesde = performance.now();
      setTimeout(rever, ESPERA + 50);   // depois da espera, a vaga pode ir para quem precisa
    }
    rever();
  };
  new IntersectionObserver(es => { if (atual(es).isIntersecting) marcar(true); }, { rootMargin: PERTO }).observe(elemento);
  new IntersectionObserver(es => { if (!atual(es).isIntersecting) marcar(false); }, { rootMargin: LONGE }).observe(elemento);
  // Na tela de fato: ver rever(). Este aviso e o do reproduzir.js chegam em qualquer ordem; se o do reproduzir.js
  // vier antes, conceder() troca a fonte comum pela empacotada em ativar().
  new IntersectionObserver(es => {
    const e = atual(es);
    item.visivel = e.isIntersecting && e.intersectionRect.height > 0;
    if (item.visivel) rever();
  }).observe(video);
  // O reproduzir.js avisa logo antes de dar a fonte a um vídeo que está na tela. Os avisos dos observadores chegam em
  // qualquer ordem, entre eles e com o do reproduzir.js (P-17): sob carga, o "perto" daqui pode vir depois, e o vídeo
  // receberia a fonte comum antes da vaga (AUD-06; com a vaga, o empacotado viria depois, o bicho baixado duas vezes).
  // Então decide aqui, antes da fonte: o bicho está na tela, logo perto. Com vaga, conceder() troca data-src agora.
  video.addEventListener("pitiguari:fonte", () => {
    item.visivel = true;
    if (item.elegivel) rever(); else marcar(true);
  });
  // Já perto ao carregar: decide agora, antes de o reproduzir.js dar a fonte ao vídeo.
  const r = elemento.getBoundingClientRect();
  if (r.width && r.height && r.bottom > -innerHeight * .5 && r.top < innerHeight * 1.5) {
    item.elegivel = true;
    item.usado = performance.now();
  }
}

function alvoBinario(video, alvo) {
  const original = video.dataset.src;
  const empacotado = !alvo.todo;
  // A proporção da caixa vem do HTML; o tamanho da cor no quadro, de alvos.js (a orquídea tem três tamanhos).
  const largura = +video.getAttribute("width"), altura = +video.getAttribute("height");
  const [corL, corA] = alvo.cor || [largura, altura];
  const total = empacotado ? corA + alvo.mascara[1] : corA;
  const plano = new Image();     // o pôster da própria página, já baixado por ela
  const posterPronto = new Promise((ok, falha) => { plano.onload = ok; plano.onerror = falha; });
  plano.src = video.poster;
  let sessao = null;
  const item = {
    prioridade: alvo.todo ? 1 : /\/B3[-.]/.test(original) ? 3 : 2,
    elegivel: false, visivel: false, ativo: false, encerrado: false, guardado: false, usado: 0, foraDesde: 0,
    conceder, despertar, liberar: () => sessao && sessao.encerrar(true),
    // Empacotado e sem nada carregado (sem fonte, ou com uma que ainda não trouxe nada): ver rever().
    semVideo: () => empacotado && video.readyState === video.HAVE_NOTHING,
  };
  return item;

  // Liberado longe da tela, o bicho empacotado guarda o vídeo (oculto, com a mesma caixa): se voltar e houver
  // vaga, o shader o retoma sem baixar nada. Se voltar sem vaga, só então troca para o vídeo comum.
  function despertar() {
    if (!item.guardado) return;
    item.guardado = false;
    video.classList.remove("binario-oculto");
    video.style.aspectRatio = "";
    video.dataset.src = original;
    if (video.hasAttribute("src") && video.getAttribute("src") !== original) {
      video.removeAttribute("src");   // o reproduzir.js dá a fonte comum quando ele aparecer
      video.load();
    }
  }

  function conceder() {
    item.guardado = false;
    // O vídeo empacotado traz a máscara embaixo da cor e só pode aparecer pelo shader. Se o vídeo comum já tem a fonte
    // (o bicho apareceu sem vaga, ou o reproduzir.js foi avisado antes), ele troca para o empacotado em ativar(), depois
    // de o canvas esconder o vídeo, como encerrar() faz no sentido contrário.
    const trocar = empacotado && video.hasAttribute("src") && video.getAttribute("src") !== alvo.src;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    const prog = gl && programa(gl);
    if (!prog) {
      if (gl) { canvas.dataset.liberado = "1"; gl.getExtension("WEBGL_lose_context")?.loseContext(); }
      item.encerrado = true;
      return;
    }
    const controle = new AbortController(), sinal = { signal: controle.signal };
    const u = name => gl.getUniformLocation(prog, name);
    let relogio = 0, ultimo = null, pedido = 0, ultimoDesenho = 0, g = 1, ativo = false, comMascara = null, observador = null;
    const esta = sessao = { encerrar };
    item.ativo = true;
    item.usado = performance.now();
    // Troca a fonte antes do reproduzir.js carregar o vídeo.
    if (empacotado) video.dataset.src = alvo.src;
    posterPronto.then(() => { if (sessao === esta) try { ativar(); } catch { encerrar(false); } }, () => encerrar(false));

    function encerrar(voluntario) {
      if (sessao !== esta) return;
      sessao = null;
      ativo = false;
      item.ativo = false;
      if (!voluntario) item.encerrado = true;
      controle.abort();            // tira todos os ouvintes, inclusive o da perda de contexto
      observador?.disconnect();
      if (pedido) ("cancelVideoFrameCallback" in video ? video.cancelVideoFrameCallback(pedido) : cancelAnimationFrame(pedido));
      pedido = 0;
      canvas.remove();
      if (voluntario) {
        canvas.dataset.liberado = "1";
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      if (voluntario && empacotado) item.guardado = true;   // ver despertar()
      else {
        video.classList.remove("binario-oculto");
        video.style.aspectRatio = "";
        if (empacotado) {          // perda imposta: volta ao vídeo comum agora, no mesmo ponto
          video.dataset.src = original;
          if (video.hasAttribute("src") && video.getAttribute("src") !== original) {
            const tocando = !video.paused;
            video.src = original;
            if (tocando) video.play().catch(() => {});
          }
        }
      }
      setTimeout(rever);           // a vaga ficou livre
    }

    function posterComMascara() {
      if (!empacotado || comMascara || video.readyState >= 2) return;
      comMascara = new Image();
      comMascara.onload = desenhar;
      comMascara.src = alvo.poster;
    }

    function medir() {
      const dpr = devicePixelRatio || 1, caixa = video.getBoundingClientRect();
      if (!caixa.width || !caixa.height) return;
      const w = Math.max(1, Math.round(caixa.width * dpr)), h = Math.max(1, Math.round(caixa.height * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      canvas.style.width = `${w / dpr}px`;
      canvas.style.height = `${h / dpr}px`;
      g = Math.max(1, Math.round(dpr));
      // Cada pixel do canvas num pixel da tela, para os dígitos ficarem nítidos (o peixe nada: não adianta).
      if (video.closest(".peixe")) return;
      canvas.style.translate = "";
      const r = canvas.getBoundingClientRect();
      const fx = r.left * dpr - Math.round(r.left * dpr), fy = r.top * dpr - Math.round(r.top * dpr);
      if (Math.abs(fx) > .01 || Math.abs(fy) > .01) canvas.style.translate = `${-fx / dpr}px ${-fy / dpr}px`;
    }

    function desenhar() {
      if (!ativo) return;
      let fonte = plano, comParte = false;
      if (video.readyState >= 2) fonte = video, comParte = empacotado;
      else if (comMascara && comMascara.complete && comMascara.naturalWidth) fonte = comMascara, comParte = true;
      const w = canvas.width, h = canvas.height;
      const escala = Math.min(w / largura, h / altura), cw = largura * escala, ch = altura * escala;
      gl.viewport(0, 0, w, h);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
      } catch {
        encerrar(false);
        return;
      }
      gl.uniform2f(u("uTela"), w, h);
      gl.uniform4f(u("uConteudo"), (w - cw) / 2, (h - ch) / 2, cw, ch);
      if (comParte) {
        gl.uniform2f(u("uCor"), 1, corA / total);
        gl.uniform1f(u("uLimite"), (corA - .5) / total);
        gl.uniform4f(u("uMascara"), 0, corA / total, alvo.mascara[0] / corL, alvo.mascara[1] / total);
      } else {
        gl.uniform2f(u("uCor"), 1, 1);
        gl.uniform1f(u("uLimite"), 1 - .5 / (fonte.naturalHeight || fonte.videoHeight || corA));
      }
      gl.uniform1f(u("uComParte"), comParte ? 1 : 0);
      gl.uniform1f(u("uTodo"), empacotado ? 0 : 1);
      gl.uniform1f(u("uG"), g);
      gl.uniform1f(u("uTempo"), relogio);
      gl.uniform1f(u("uRitmo"), RITMO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function quadro(agora) {
      if (ultimo !== null) relogio += Math.min(.1, (agora - ultimo) / 1000);
      ultimo = agora;
      desenhar();
    }

    function tocar() {
      if (pedido || !ativo) return;
      if ("requestVideoFrameCallback" in video) {
        const aoQuadro = agora => { pedido = video.requestVideoFrameCallback(aoQuadro); quadro(agora); };
        pedido = video.requestVideoFrameCallback(aoQuadro);
      } else {   // sem o aviso de quadro novo: no máximo 30 vezes por segundo
        const passo = agora => {
          pedido = requestAnimationFrame(passo);
          if (agora - ultimoDesenho >= 33) { ultimoDesenho = agora; quadro(agora); }
        };
        pedido = requestAnimationFrame(passo);
      }
    }

    function parar() {
      if (pedido) ("cancelVideoFrameCallback" in video ? video.cancelVideoFrameCallback(pedido) : cancelAnimationFrame(pedido));
      pedido = 0;
      ultimo = null;
      desenhar();
    }

    function ativar() {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.uniform1i(u("uImagem"), 0);
      // O pôster entra primeiro: se o navegador recusar a textura, desiste aqui, antes de esconder o vídeo.
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plano);

      canvas.className = "binario-tela";
      if (video.hasAttribute("aria-label")) {
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", video.getAttribute("aria-label"));
        if (video.hasAttribute("aria-describedby")) canvas.setAttribute("aria-describedby", video.getAttribute("aria-describedby"));
      } else canvas.setAttribute("aria-hidden", "true");
      // O vídeo empacotado é mais alto que a cor: a caixa do vídeo escondido continua com a proporção da cor.
      video.style.aspectRatio = `${largura} / ${altura}`;
      video.classList.add("binario-oculto");
      video.after(canvas);
      if (trocar) { const tocando = !video.paused; video.src = alvo.src; if (tocando) video.play().catch(() => {}); }
      ativo = true;
      medir();
      desenhar();

      video.addEventListener("play", tocar, sinal);
      video.addEventListener("pause", parar, sinal);
      video.addEventListener("loadeddata", desenhar, sinal);
      video.addEventListener("seeked", desenhar, sinal);
      video.addEventListener("error", () => encerrar(false), sinal);
      canvas.addEventListener("webglcontextlost", () => encerrar(false), sinal);
      observador = new ResizeObserver(() => { medir(); desenhar(); });
      observador.observe(video);
      addEventListener("resize", () => { medir(); desenhar(); }, sinal);
      if (!video.paused) tocar();
      if (pausado()) posterComMascara();
      raiz.addEventListener("pitiguari:movimento", () => { if (pausado()) posterComMascara(); }, sinal);
    }
  }
}

// Os vídeos da lente da taça (as cópias ampliadas dos peixes) ficam sem dígitos e sem contexto.
for (const video of document.querySelectorAll("video[data-motion-animated][data-src]:not(.lente video)")) {
  const alvo = alvos[video.dataset.src];
  if (!alvo || (alvo.todo && !PEIXES_BINARIOS.has(video.dataset.src))) continue;
  const item = alvoBinario(video, alvo);
  itens.push(item);
  vigiar(item, alvo.todo ? video.closest(".aquario") || video : video, video);
}
rever();

// Galhos-divisória: trechos sorteados a cada visita viram dígitos, no mesmo esquema da planta e dos bichos, só com o
// galho na tela e as animações ativas. O galho é uma imagem parada, então basta um canvas 2D, sem gastar contextos
// WebGL. Se a imagem não puder ser lida (file://), o galho fica como é.
const fr = v => v - Math.floor(v);

function acaso(x, y) {     // o mesmo do shader
  let a = fr(x * .1031), b = fr(y * .1031), c = fr(x * .1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return fr((a + b) * c);
}

function trechos() {       // [início, fim) em frações do comprimento: trechos de 5 a 15%, com 8 a 28% de galho entre eles
  const lista = [];
  let x = Math.random() * .25;
  while (x < .97) {
    const n = .05 + Math.random() * .1;
    lista.push([x, Math.min(1, x + n)]);
    x += n + .08 + Math.random() * .2;
  }
  return lista;
}

function galho(elemento) {
  const url = getComputedStyle(elemento, "::before").backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
  if (!url) return;
  const caixa = document.createElement("span"), canvas = document.createElement("canvas");
  caixa.className = "galho-binario";
  caixa.setAttribute("aria-hidden", "true");
  caixa.append(canvas);
  const ctx = canvas.getContext("2d"), fonte = document.createElement("canvas");
  const fctx = fonte.getContext("2d", { willReadFrequently: true });
  const partes = trechos();
  let origem = null, saida = null, colunas = [], g = 1, relogio = 0, ultimo = null, ultimoDesenho = 0, pedido = 0, visivel = false;

  function medir() {
    const dpr = devicePixelRatio || 1, r = caixa.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    canvas.width = fonte.width = w;
    canvas.height = fonte.height = h;
    canvas.style.width = `${w / dpr}px`;
    canvas.style.height = `${h / dpr}px`;
    g = Math.max(1, Math.round(dpr));
    fctx.clearRect(0, 0, w, h);
    fctx.imageSmoothingQuality = "high";
    // A mesma repetição do ::before (composicao.css): a peça na altura do galho, repetida a partir da esquerda.
    const padrao = fctx.createPattern(imagem, "repeat-x");
    padrao.setTransform(new DOMMatrix().scale(h / imagem.naturalHeight));
    fctx.fillStyle = padrao;
    fctx.fillRect(0, 0, w, h);
    origem = fctx.getImageData(0, 0, w, h);      // recusa (SecurityError) se a imagem não puder ser lida
    saida = new ImageData(w, h);
    const celula = 4 * g;                        // os trechos começam e acabam em dígitos inteiros
    colunas = partes.map(([a, b]) => [Math.round(a * w / celula) * celula, Math.min(w, Math.round(b * w / celula) * celula)])
                    .filter(([a, b]) => b > a);
    canvas.style.translate = "";
    const c = canvas.getBoundingClientRect();
    const fx = c.left * dpr - Math.round(c.left * dpr), fy = c.top * dpr - Math.round(c.top * dpr);
    if (Math.abs(fx) > .01 || Math.abs(fy) > .01) canvas.style.translate = `${-fx / dpr}px ${-fy / dpr}px`;
    desenhar();
  }

  function desenhar() {
    if (!origem) return;
    const w = canvas.width, h = canvas.height, de = origem.data, para = saida.data;
    para.set(de);
    for (const [x0, x1] of colunas) {
      for (let y = 0; y < h; y++) {
        const qy = Math.floor(y / g), cy = Math.floor(qy / 6), dy = qy - cy * 6;
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4;
          if (!de[i + 3]) continue;
          const qx = Math.floor(x / g), cx = Math.floor(qx / 4), dx = qx - cx * 4;
          let aceso = 0;
          if (dx < 3 && dy < 5) {
            const vez = Math.floor(relogio * RITMO + acaso(cx, cy) * 13);
            const bits = acaso(cx + vez * 7.13, cy + vez * 1.71) < .5 ? 31599 : 11415;
            aceso = (bits >> (14 - (dy * 3 + dx))) & 1;
          }
          if (!aceso) para[i] = para[i + 1] = para[i + 2] = para[i + 3] = 0;
        }
      }
    }
    ctx.putImageData(saida, 0, 0);
  }

  function passo(agora) {    // a troca dos dígitos é lenta: 10 desenhos por segundo bastam
    pedido = requestAnimationFrame(passo);
    if (ultimo !== null) relogio += Math.min(.1, (agora - ultimo) / 1000);
    ultimo = agora;
    if (agora - ultimoDesenho >= 100) { ultimoDesenho = agora; desenhar(); }
  }

  function sincronizar() {
    const anda = visivel && !document.hidden && !pausado();
    if (anda && !pedido) pedido = requestAnimationFrame(passo);
    else if (!anda && pedido) { cancelAnimationFrame(pedido); pedido = 0; ultimo = null; }
  }

  const imagem = new Image();
  imagem.onload = () => {
    elemento.prepend(caixa);
    try { medir(); } catch { caixa.remove(); return; }
    elemento.classList.add("galho-ativo");
    new IntersectionObserver(es => { visivel = atual(es).isIntersecting; sincronizar(); }).observe(caixa);
    new ResizeObserver(() => { try { medir(); } catch { /* a mesma imagem já foi lida */ } }).observe(caixa);
    addEventListener("resize", () => { try { medir(); } catch { /* idem */ } });
    raiz.addEventListener("pitiguari:movimento", sincronizar);
    document.addEventListener("visibilitychange", sincronizar);
  };
  imagem.src = url;
}

document.querySelectorAll(".orleanesia :is(.opening-about, .experiment-plate, .project-sequence > article:not(:last-child))").forEach(galho);
