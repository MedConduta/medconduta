/**
 * Hospital 3D — dados do prédio (separados do motor do jogo).
 *
 * Cada andar e cada sala têm um código fixo que nunca muda: o progresso
 * guardado no aparelho aponta para esses códigos, então dá para acrescentar
 * salas e andares depois sem perder nada.
 *
 * Sete andares, duas salas por andar (pedido do estudante). O conteúdo de cada
 * sala fica em data/hospital/<codigo>.json, gerado a partir dos temas, flashcards
 * e questões da plataforma (ferramentas/hospital3d/gerar_conteudo.py).
 *
 * Responsáveis, colegas e a mentora são personagens fictícios. As dicas dos
 * colegas não são escritas aqui: vêm dos flashcards da plataforma, da sala.
 */

export const IDENTIDADE = {
  nome: "Hospital-Escola MedConduta",
  lema: "A prática médica do dia a dia, sala por sala",
  cores: {
    principal: "#2457d6", // azul da plataforma
    destaque: "#e0a526", // dourado
    apoio: "#14a08f", // verde-água
    fundo: "#f8f3ea", // creme quente
    texto: "#13203a",
  },
};

/**
 * Pessoa da equipe: `visual` vai para criarPessoa. `falas` dá o jeito de falar
 * (boas-vindas, acerto e erro); o conteúdo médico nunca sai daqui.
 */
const P = {
  jaleco: (pele, cabelo, estiloCabelo, extra = {}) => ({ pele, cabelo, estiloCabelo, roupa: "#ffffff", calca: "#33415c", estetoscopio: true, ...extra }),
  pijama: (pele, cabelo, estiloCabelo, cor, extra = {}) => ({ pele, cabelo, estiloCabelo, roupa: cor, calca: cor, jaleco: false, ...extra }),
};

export const MENTORA = {
  nome: "Dra. Helena Bastos",
  profissao: "Preceptora da residência",
  visual: P.jaleco("#7d4e30", "#a8a8a8", "coque", { calca: "#6b4f8c", altura: 0.98 }),
  falas: {
    oi: ["Que bom te ver! Vamos estudar com calma, uma parada de cada vez.", "Bem-vindo de volta! Já separei o seu plano de hoje."],
    acerto: ["Isso mesmo!", "Muito bem, é assim que se faz."],
    erro: ["Tudo bem errar aqui: é aqui que se aprende.", "Quase! Esse vai voltar no fim, para fixar."],
  },
};

/**
 * Sala: `lado` -1 = esquerda do corredor, 1 = direita; `vaga` 0 = mais perto
 * do elevador. `tipo` escolhe os móveis em moveis.js.
 */
export const ANDARES = [
  {
    codigo: "terreo",
    nome: "Térreo",
    subtitulo: "Pronto-Socorro",
    piso: "#e4e7ec",
    parede: "#f6f7f9",
    detalhe: "#e0392f",
    salas: [
      {
        codigo: "sala-vermelha-clinica",
        area: "Sala Vermelha Clínica",
        local: "Pronto-Socorro",
        tipo: "vermelha-clinica",
        cor: "#a8233a",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Rafael Moura",
          profissao: "Emergencista",
          visual: P.pijama("#a86f4a", "#1d1410", "curto", "#3c5a8f", { altura: 1.04, estetoscopio: true }),
          falas: { oi: "Aqui é rápido e organizado. Respira, que a gente resolve junto.", acerto: "Conduta certa, no tempo certo!", erro: "Calma. Na emergência, a gente revisa e corrige na hora." },
        },
        colegas: [
          { nome: "Enf. Joana Lins", profissao: "Enfermeira da emergência", visual: P.pijama("#f3d2b8", "#8a5a33", "coque", "#7fb7e6", { altura: 0.95 }) },
        ],
        cena: "rcp",
      },
      {
        codigo: "sala-vermelha-trauma",
        area: "Sala Vermelha Trauma",
        local: "Pronto-Socorro",
        tipo: "vermelha-trauma",
        cor: "#e0392f",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dra. Camila Torres",
          profissao: "Cirurgiã do trauma",
          visual: P.pijama("#e0b08c", "#1d1410", "longo", "#2f7d6b", { altura: 0.98 }),
          falas: { oi: "Primeiro o que mata primeiro. Vamos pela ordem.", acerto: "Perfeito, sequência certinha!", erro: "Volta um passo e segue a ordem. Vai dar certo." },
        },
        colegas: [
          { nome: "Dr. Lucas Freire", profissao: "Residente de cirurgia", visual: P.pijama("#553422", "#1d1410", "careca", "#3fa38a", { altura: 1.05 }) },
        ],
      },
    ],
  },
  {
    codigo: "andar-1",
    nome: "1º andar",
    subtitulo: "Clínica Médica e Infectologia",
    piso: "#e6e9f0",
    parede: "#f5f7fb",
    detalhe: "#2f6fe0",
    salas: [
      {
        codigo: "clinica-medica",
        area: "Clínica Médica",
        local: "Enfermaria",
        tipo: "enfermaria",
        cor: "#2f6fe0",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Antônio Prado",
          profissao: "Clínico geral",
          visual: P.jaleco("#e0b08c", "#a8a8a8", "curto", { corpo: 1.1, altura: 0.99 }),
          falas: { oi: "Sente aí. Clínica é ouvir bem, examinar bem e pensar com calma.", acerto: "Raciocínio clínico de primeira!", erro: "Vamos rever o caso juntos, sem pressa." },
        },
        colegas: [
          { nome: "Dra. Bianca Rocha", profissao: "Residente de clínica", visual: P.jaleco("#c98e66", "#1d1410", "coque", { altura: 0.96 }) },
          { nome: "Enf. Paulo Nery", profissao: "Enfermeiro da enfermaria", visual: P.pijama("#7d4e30", "#1d1410", "curto", "#4f8fd6", { altura: 1.02 }) },
        ],
      },
      {
        codigo: "infectologia",
        area: "Infectologia",
        local: "Isolamento",
        tipo: "isolamento",
        cor: "#5e8f2f",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dra. Marina Albuquerque",
          profissao: "Infectologista",
          visual: P.jaleco("#a86f4a", "#4a2e1c", "longo", { calca: "#3e6b4a", altura: 0.97 }),
          falas: { oi: "Mãos limpas, olhar atento. Aqui a gente pensa no bicho e no paciente.", acerto: "Diagnóstico certeiro!", erro: "Esse engana mesmo. Vamos ver o porquê." },
        },
        colegas: [
          { nome: "Dr. Thiago Sena", profissao: "Residente de infectologia", visual: P.pijama("#f3d2b8", "#d9b26a", "curto", "#5e8f2f", { altura: 1.03 }) },
        ],
      },
    ],
  },
  {
    codigo: "andar-2",
    nome: "2º andar",
    subtitulo: "Bloco Cirúrgico",
    piso: "#e2ebea",
    parede: "#f3f8f7",
    detalhe: "#13998a",
    salas: [
      {
        codigo: "cirurgia-geral",
        area: "Cirurgia Geral",
        local: "Centro Cirúrgico",
        tipo: "centro-cirurgico",
        cor: "#13998a",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Eduardo Campos",
          profissao: "Cirurgião geral",
          visual: P.pijama("#c98e66", "#4a2e1c", "curto", "#2f9e8f", { altura: 1.05 }),
          falas: { oi: "Indicação certa vale mais que mão rápida. Bora operar a cabeça primeiro.", acerto: "Indicação precisa, parabéns!", erro: "Nada de bisturi ainda. Revisa a indicação." },
        },
        colegas: [
          { nome: "Dra. Larissa Melo", profissao: "Residente de cirurgia", visual: P.pijama("#e0b08c", "#b0412e", "coque", "#2f9e8f", { altura: 0.95 }) },
          { nome: "Inst. Sérgio Dias", profissao: "Instrumentador", visual: P.pijama("#553422", "#1d1410", "careca", "#4f8fd6", { altura: 1.0 }) },
        ],
        cena: "cirurgia",
      },
      {
        codigo: "anestesiologia",
        area: "Anestesiologia",
        local: "Recuperação Anestésica",
        tipo: "recuperacao",
        cor: "#3b7dd8",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dra. Renata Vieira",
          profissao: "Anestesiologista",
          visual: P.pijama("#f3d2b8", "#1d1410", "longo", "#3b7dd8", { altura: 0.97 }),
          falas: { oi: "Via aérea, dor e segurança. Aqui ninguém dorme no ponto.", acerto: "Plano anestésico seguro!", erro: "Respira fundo e revê a avaliação." },
        },
        colegas: [
          { nome: "Dr. Henrique Lobo", profissao: "Residente de anestesio", visual: P.pijama("#a86f4a", "#1d1410", "curto", "#3b7dd8", { altura: 1.04 }) },
        ],
      },
    ],
  },
  {
    codigo: "andar-3",
    nome: "3º andar",
    subtitulo: "Terapia Intensiva e Ortopedia",
    piso: "#e7e5ef",
    parede: "#f6f5fa",
    detalhe: "#6a4bc4",
    salas: [
      {
        codigo: "uti",
        area: "UTI",
        local: "Terapia Intensiva Adulto",
        tipo: "uti",
        cor: "#6a4bc4",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Fábio Nogueira",
          profissao: "Intensivista",
          visual: P.jaleco("#7d4e30", "#1d1410", "careca", { calca: "#4b3a8c", altura: 1.03 }),
          falas: { oi: "Monitor apitando é rotina. O segredo é saber o que importa primeiro.", acerto: "Decisão de intensivista!", erro: "Volta aos números e reavalia." },
        },
        colegas: [
          { nome: "Fisio. Aline Costa", profissao: "Fisioterapeuta", visual: P.pijama("#e0b08c", "#4a2e1c", "longo", "#8e2a4a", { altura: 0.96 }) },
        ],
      },
      {
        codigo: "ortopedia",
        area: "Ortopedia",
        local: "Sala de Gesso",
        tipo: "gesso",
        cor: "#b8741a",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Marcos Ribeiro",
          profissao: "Ortopedista",
          visual: P.jaleco("#f3d2b8", "#4a2e1c", "curto", { corpo: 1.12, altura: 1.06 }),
          falas: { oi: "Osso conta história. É só saber olhar o raio-X.", acerto: "Bem imobilizado!", erro: "Essa fratura pede outro olhar. Vamos ver." },
        },
        colegas: [
          { nome: "Téc. Rosa Amaral", profissao: "Técnica de gesso", visual: P.pijama("#a86f4a", "#a8a8a8", "coque", "#3fa38a", { altura: 0.93 }) },
        ],
      },
    ],
  },
  {
    codigo: "andar-4",
    nome: "4º andar",
    subtitulo: "Materno-Infantil",
    piso: "#f0e7ea",
    parede: "#fbf6f7",
    detalhe: "#d4517a",
    salas: [
      {
        codigo: "ginecologia-obstetricia",
        area: "Ginecologia e Obstetrícia",
        local: "Sala de Parto",
        tipo: "sala-parto",
        cor: "#d4517a",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dra. Patrícia Leal",
          profissao: "Obstetra",
          visual: P.pijama("#c98e66", "#1d1410", "coque", "#d4517a", { altura: 0.97 }),
          falas: { oi: "Aqui são dois pacientes de uma vez: a mãe e o bebê.", acerto: "Mãe e bebê seguros!", erro: "Vamos rever com carinho, passo a passo." },
        },
        colegas: [
          { nome: "Enf. Obst. Clara Souto", profissao: "Enfermeira obstetra", visual: P.pijama("#f3d2b8", "#8a5a33", "longo", "#c94f72", { altura: 0.95 }) },
        ],
        cena: "parto",
      },
      {
        codigo: "pediatria",
        area: "Pediatria",
        local: "Enfermaria Pediátrica",
        tipo: "pediatria",
        cor: "#ec8a12",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Gabriel Lacerda",
          profissao: "Pediatra",
          visual: P.jaleco("#e0b08c", "#8a5a33", "curto", { calca: "#ec8a12", altura: 1.0 }),
          falas: { oi: "Criança não é adulto pequeno. Peso na mão e olho no desenvolvimento!", acerto: "Mandou bem, doutor!", erro: "Ops! Vamos conferir de novo, sem susto." },
        },
        colegas: [
          { nome: "Enf. Beatriz Paiva", profissao: "Enfermeira pediátrica", visual: P.pijama("#553422", "#1d1410", "coque", "#f2c230", { altura: 0.94 }) },
        ],
      },
    ],
  },
  {
    codigo: "andar-5",
    nome: "5º andar",
    subtitulo: "Oftalmologia e Otorrino",
    piso: "#e3eaf0",
    parede: "#f4f8fb",
    detalhe: "#0f8fb3",
    salas: [
      {
        codigo: "oftalmologia",
        area: "Oftalmologia",
        local: "Ambulatório de Olhos",
        tipo: "oftalmo",
        cor: "#0f8fb3",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dra. Sofia Mendes",
          profissao: "Oftalmologista",
          visual: P.jaleco("#f3d2b8", "#1d1410", "longo", { calca: "#0f5f7a", altura: 0.96 }),
          falas: { oi: "Olho vermelho? Calma, vamos separar o que é urgência.", acerto: "Enxergou longe!", erro: "Faltou foco aqui. Vamos de novo." },
        },
        colegas: [
          { nome: "Ort. Davi Brito", profissao: "Ortoptista", visual: P.pijama("#7d4e30", "#1d1410", "curto", "#0f8fb3", { altura: 1.02 }) },
        ],
      },
      {
        codigo: "otorrinolaringologia",
        area: "Otorrinolaringologia",
        local: "Ambulatório de Otorrino",
        tipo: "otorrino",
        cor: "#8a4fbf",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dr. Igor Cavalcanti",
          profissao: "Otorrinolaringologista",
          visual: P.jaleco("#c98e66", "#1d1410", "curto", { calca: "#5a3a7d", altura: 1.02 }),
          falas: { oi: "Ouvido, nariz e garganta: muita coisa cabe numa lanterna.", acerto: "Ouviu bem!", erro: "Escuta de novo a história do paciente." },
        },
        colegas: [
          { nome: "Fono. Lívia Prates", profissao: "Fonoaudióloga", visual: P.pijama("#e0b08c", "#d9b26a", "longo", "#8a4fbf", { altura: 0.95 }) },
        ],
      },
    ],
  },
  {
    codigo: "andar-6",
    nome: "6º andar",
    subtitulo: "Atenção Primária e Dermatologia",
    piso: "#e6ece2",
    parede: "#f6f9f3",
    detalhe: "#4c9a2a",
    salas: [
      {
        codigo: "medicina-preventiva",
        area: "Medicina Preventiva",
        local: "Sala de Vacina (UBS)",
        tipo: "sala-vacina",
        cor: "#4c9a2a",
        lado: -1,
        vaga: 0,
        responsavel: {
          nome: "Dra. Luana Figueiredo",
          profissao: "Médica de família",
          visual: P.jaleco("#a86f4a", "#1d1410", "coque", { calca: "#3e6b2f", altura: 0.96 }),
          falas: { oi: "Aqui cuidamos de gente e de território. Prevenir é o melhor remédio.", acerto: "Isso é SUS na prática!", erro: "Vamos rever o princípio por trás dessa." },
        },
        colegas: [
          { nome: "ACS Dona Cida", profissao: "Agente comunitária de saúde", visual: P.pijama("#7d4e30", "#a8a8a8", "curto", "#4c9a2a", { altura: 0.92, corpo: 1.12 }) },
        ],
        cena: "vacina",
      },
      {
        codigo: "dermatologia",
        area: "Dermatologia",
        local: "Ambulatório de Pele",
        tipo: "dermato",
        cor: "#c2557a",
        lado: 1,
        vaga: 0,
        responsavel: {
          nome: "Dr. André Teles",
          profissao: "Dermatologista",
          visual: P.jaleco("#f3d2b8", "#4a2e1c", "curto", { calca: "#7d3a55", altura: 1.01 }),
          falas: { oi: "A pele mostra o que está por dentro. Olho clínico e boa luz!", acerto: "Lesão bem descrita!", erro: "Olha de novo a lesão, com calma." },
        },
        colegas: [
          { nome: "Dra. Yasmin Rangel", profissao: "Residente de dermato", visual: P.jaleco("#553422", "#1d1410", "longo", { altura: 0.95 }) },
        ],
      },
    ],
  },
];

/** Todas as salas, com o andar de cada uma. */
export const SALAS = ANDARES.flatMap((a) => a.salas.map((s) => ({ ...s, andar: a.codigo, andarNome: a.nome })));

/** Medidas do andar, em metros. */
export const MEDIDAS = {
  larguraCorredor: 4.4,
  larguraSala: 8, // eixo x
  profundidadeSala: 8, // eixo z
  vagasPorLado: 1,
  halElevador: 3.6,
  recepcao: 6,
  alturaParede: 2.9,
  espessura: 0.2,
  larguraPorta: 2,
  raioPessoa: 0.32,
};
