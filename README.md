# Câmara 2026

App de estudo para o concurso da Câmara dos Deputados (Analista Legislativo, cargo 11): plano, questões com grau de certeza, caderno de erros com revisão espaçada, ensaios com nota P1/P2 e desempenho.

- Hospedagem: GitHub Pages (este repositório só tem o código).
- Dados: Firebase (projeto `camara2026-abdb6`), acessíveis só pela conta do dono. O banco de questões **não** está neste repositório: é importado pelo próprio app em Ajustes.

- Cartões (aba Cartões): revisão espaçada com FSRS-6 (`js/vendor/ts-fsrs.mjs`, MIT). Os baralhos ficam em `dados/` (glossário da Câmara, itens C/E e números da lei), gerados pelos scripts `cartoes_glossario.py` e `cartoes_numeros.py` do projeto; o progresso fica no documento `dados/cartoes` do Firestore.
- Grifo e sublinhado (`js/marcas.js`): em Questões, Erros e na prova do Ensaio. Dedo/mouse: selecionar o trecho e tocar em Grifar, Sublinhar ou Apagar. Apple Pencil: riscar direto sobre o texto com a ferramenta ativa (borracha: toque apaga a marca). Marcas por trecho de texto (hash do conteúdo), no documento `dados/marcas` do Firestore.
