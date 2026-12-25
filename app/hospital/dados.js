/**
 * Hospital 3D — dados do prédio (separados do motor do jogo).
 *
 * Cada andar e cada sala têm um código fixo que nunca muda: o progresso
 * guardado no aparelho aponta para esses códigos, então dá para acrescentar
 * salas e andares depois sem perder nada.
 *
 * Camada 1: só o térreo, com as grandes áreas, a UTI e as salas vermelhas. As outras
 * especialidades (infecto, anestesio, dermato, otorrino, oftalmo, ortopedia
 * etc.) entram nos próximos andares, na Camada 6.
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
 * Sala: `lado` -1 = esquerda do corredor, 1 = direita; `vaga` 0 = mais perto
 * do elevador (fundo), crescendo em direção à recepção. `tipo` escolhe os
 * móveis em moveis.js.
 */
export const ANDARES = [
  {
    codigo: "terreo",
    nome: "Térreo",
    subtitulo: "Grandes áreas e urgência",
    piso: "#efe6d6",
    parede: "#f7f2e8",
    salas: [
      {
        codigo: "clinica-medica",
        area: "Clínica Médica",
        local: "Enfermaria",
        tipo: "enfermaria",
        cor: "#2f6fe0",
        lado: -1,
        vaga: 0,
      },
      {
        codigo: "cirurgia-geral",
        area: "Cirurgia Geral",
        local: "Centro Cirúrgico",
        tipo: "centro-cirurgico",
        cor: "#13998a",
        lado: 1,
        vaga: 0,
      },
      {
        codigo: "ginecologia-obstetricia",
        area: "Ginecologia e Obstetrícia",
        local: "Sala de Parto",
        tipo: "sala-parto",
        cor: "#d4517a",
        lado: -1,
        vaga: 1,
      },
      {
        codigo: "medicina-preventiva",
        area: "Medicina Preventiva",
        local: "Sala de Vacina (UBS)",
        tipo: "sala-vacina",
        cor: "#4c9a2a",
        lado: 1,
        vaga: 1,
      },
      {
        codigo: "uti",
        area: "UTI",
        local: "Terapia Intensiva Adulto",
        tipo: "uti",
        cor: "#6a4bc4",
        lado: -1,
        vaga: 2,
      },
      {
        codigo: "pediatria",
        area: "Pediatria",
        local: "Enfermaria Pediátrica",
        tipo: "pediatria",
        cor: "#ec8a12",
        lado: 1,
        vaga: 2,
      },
      {
        codigo: "sala-vermelha-clinica",
        area: "Sala Vermelha Clínica",
        local: "Pronto-Socorro",
        tipo: "vermelha-clinica",
        cor: "#a8233a",
        lado: -1,
        vaga: 3,
      },
      {
        codigo: "sala-vermelha-trauma",
        area: "Sala Vermelha Trauma",
        local: "Pronto-Socorro",
        tipo: "vermelha-trauma",
        cor: "#e0392f",
        lado: 1,
        vaga: 3,
      },
    ],
  },
];

/** Medidas do andar, em metros. */
export const MEDIDAS = {
  larguraCorredor: 4.4,
  larguraSala: 8, // eixo x
  profundidadeSala: 8, // eixo z
  vagasPorLado: 4,
  halElevador: 3.2,
  recepcao: 6,
  alturaParede: 2.9,
  espessura: 0.2,
  larguraPorta: 2,
  raioPessoa: 0.32,
};
