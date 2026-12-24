# Importação MedCof por lote (ano)

1. `python montar_lista.py ANO lista.json` — escolhe os PDFs do ano no acervo MedCof (19 instituições do lote A).
2. `python extrair.py lista.json LOTE_DIR` — extrai enunciado, alternativas, gabarito (grade da última página) e imagens.
3. `python montar.py REPO LOTE_DIR` — cruza com o banco e consigo mesmo e grava `fila.json`.
4. `python mostrar.py LOTE_DIR INST INICIO N` + `ver.py` — mostra as questões pendentes; escrevo os blocos e gravo com
   `python add_dec.py LOTE_DIR blocos.txt` (formato no topo do add_dec.py; ids de tema válidos em temas_ids.txt).
5. `python aplicar.py REPO LOTE_DIR [--publicar]` — refaz a deduplicação contra o banco atual, liga as cópias R1/R+
   (`repetidaDe`), embaralha IDOR, copia as imagens e grava. Depois: `banco_questoes.py indice`, `validar`, subir a versão do sw.js.

As decisões do lote 2024-A estão em `lote2024A/dec/` (uma linha JSON por questão; vale a última linha de cada chave).

As decisões das provas R+ e R1 da SES-PE 2023–2026 (pasta do Drive com gabaritos definitivos) estão em `loteSESPE_R/dec/`. `SES-PE-copias.jsonl` traz as questões repetidas de outros cadernos do mesmo processo (entram com `forcar` e ficam ligadas à original por `repetidaDe`); `excluir` marca as que já estavam no banco com o mesmo número.
Para listar no aviso todas as decisões de duplicata, rode `aplicar.py` com `AVISOS=5000`.
