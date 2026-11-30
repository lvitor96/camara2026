# Câmara 2026

App de estudo para o concurso da Câmara dos Deputados (Analista Legislativo, cargo 11): plano, questões com grau de certeza, caderno de erros com revisão espaçada, ensaios com nota P1/P2 e desempenho.

- Hospedagem: GitHub Pages (este repositório só tem o código).
- Dados: Firebase (projeto `camara2026-abdb6`), acessíveis só pela conta do dono. O banco de questões **não** está neste repositório: é importado pelo próprio app em Ajustes.

- Cartões (aba Cartões): revisão espaçada com FSRS-6 (`js/vendor/ts-fsrs.mjs`, MIT). Os baralhos ficam em `dados/` (glossário da Câmara, itens C/E e números da lei), gerados pelos scripts `cartoes_glossario.py` e `cartoes_numeros.py` do projeto; o progresso fica no documento `dados/cartoes` do Firestore.
- Anotações (`js/marcas.js`), em Questões, Erros e na prova do Ensaio:
  - **Tinta livre** (Apple Pencil; mouse no PC): caneta vermelha ou preta, marca-texto, borracha (apaga o traço tocado) e desfazer. Texto, comando, item e justificativa ficam em "folhas" de largura fixa (760 px) ampliadas ou reduzidas inteiras, com fontes locais em `fonts/` e sem hifenização automática: as linhas quebram sempre igual, e o traço fica sobre as mesmas palavras em qualquer tela. Firestore: `tinta/<hash do texto da folha>`. O dedo continua rolando a página; só a caneta desenha.
  - **Grifo e sublinhado de texto**: selecionar com o dedo e tocar em G, S ou borracha; presos às palavras, em `dados/marcas`.
  - `js/vendor/perfect-freehand.mjs` (MIT) desenha o traço com pressão. Fontes Source Serif 4 e Source Sans 3 (OFL, Fontsource).
