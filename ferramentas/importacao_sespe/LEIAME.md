# Conferência das provas oficiais da SES-PE (R1, 2010–2026)

Fonte: provas e gabaritos definitivos baixados pelo usuário (pasta "Provas Residência SES - PE" no OneDrive dele).
Rodar na ordem, de uma pasta de trabalho fora do repositório (os scripts gravam os JSON intermediários ao lado deles):

1. `extrair.py PASTA_DAS_PROVAS` → `extraidas.json` (enunciado, alternativas, gabarito oficial, página/posição)
2. `casar.py REPO` → `casamento.json` (questão do banco mais parecida, por sobreposição de 4-gramas)
3. `classificar.py REPO` → `faltantes.json` (o que falta: nunca entrou, removida por problema técnico ou removida por conteúdo,
   cruzando com `ferramentas/revisao/questoes-removidas-2026-11-03.json`)
4. `imagens2.py PASTA_DAS_PROVAS` → `imagens_todas.json` (figura de cada questão no PDF original)
5. `decisoes.py` (revisão manual: tema, comentário, texto corrigido, exclusões) e `aplicar.py REPO [--publicar]`

Restauradas com o id antigo as questões que tinham sido removidas por texto truncado na importação; as removidas por
gabarito discutível ou conteúdo desatualizado continuam fora. A prova de 2024 é só imagem (sem texto) e já está completa no banco.
