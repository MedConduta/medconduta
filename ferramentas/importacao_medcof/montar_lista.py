import os,re,json,sys,collections
PASTA="C:/Users/GUSTAVOG/Downloads/Downloads/11 - Bancos de Questões e Provas/MedCof/Banco de Provas"
ANO=int(sys.argv[1]); SAIDA=sys.argv[2]
INST=[("Famema","FAMEMA"),("Ghc - Rs","GHC-RS"),("(Haoc)","HAOC-SP"),("(Hac - Pr)","HAC-PR"),("(Hejsn","HEJSN-ES"),("(Heci)","HECI-ES"),
 ("(Hevv)","HEVV-ES"),("Mario Gatti","HMMG-SP"),("(Hnmd)","HNMD-RJ"),("Pequeno Príncipe","HPP-PR"),("(Hsl)","HSL-SP"),("Universitário da Uel","HU-UEL"),
 ("Ipsemg","IPSEMG"),("Psu - Go","PSU-GO"),("Rede Idor","IDOR"),("Scmbh","SCM-BH"),("Scmrp","SCM-RP"),("Ufes","UFES"),("Unoeste","UNOESTE")]
PROVA=[("R1 Acesso Direto","R1 — Acesso Direto"),("R+ Cirurgia","R+ — Cirurgia"),("R+ Clínica","R+ — Clínica Médica"),("R+ Ginecologia Obstetrícia","R+ — Ginecologia e Obstetrícia"),
 ("R+ Pediatria","R+ — Pediatria"),("R+ Mastologia","R+ — Mastologia"),("R+ Endoscopia","R+ — Endoscopia")]
arqs=[];vistos=collections.Counter()
for f in sorted(os.listdir(PASTA)):
    if not re.search(rf"\b{ANO}\b",f) or re.search(r"(?i)simulado|autoral",f): continue
    inst=next((s for k,s in INST if k.lower() in f.lower()),None)
    if not inst: continue
    norm=f.replace(" - ",' ').replace('  ',' ')
    prova=next((p for k,p in PROVA if k.lower() in norm.lower()),None)
    if not prova: print("sem prova:",f); continue
    vistos[(inst,prova)]+=1
    p=prova if vistos[(inst,prova)]==1 else f"{prova} (caderno {vistos[(inst,prova)]})"
    arqs.append({"arquivo":f,"instituicao":inst,"ano":ANO,"prova":p})
json.dump({"pasta":PASTA,"arquivos":arqs},open(SAIDA,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
print(len(arqs),"arquivos",len({a['instituicao'] for a in arqs}),"instituições")
