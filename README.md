# Programa Pitiguari

Site do Programa Pitiguari, publicado em [pitiguari.org](https://pitiguari.org).

## Organização

- `site/`: o site publicado, um export estático gerado fora deste repositório. Não se edita à mão.
- `.github/workflows/pages-deploy.yml`: confere o export e publica `site/` no GitHub Pages a cada push em `main`.
- O resto da raiz (`_config.yml`, `_posts/`, `_tabs/`, `Gemfile` e outros) é do site anterior, feito em Jekyll com o
  tema Chirpy. Fica guardado, mas não é construído nem publicado.

## Licença

Copyright © 2026 Pitiguari. Todos os direitos reservados (veja [`LICENSE`](LICENSE)).

Os materiais de terceiros seguem as próprias licenças:

- as fontes, sob a SIL Open Font License 1.1, com as licenças em `site/sistema/fonts/licencas/`;
- as obras e reproduções de terceiros, com a autoria e os direitos em [Créditos](https://pitiguari.org/creditos.html);
- os arquivos do tema Chirpy, do site anterior, sob a licença MIT ([`LICENSES/chirpy-MIT.txt`](LICENSES/chirpy-MIT.txt)).
