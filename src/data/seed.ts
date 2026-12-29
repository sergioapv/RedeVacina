/**
 * Dados de exemplo, TODOS FICTÍCIOS. São construídos pelas mesmas ações do domínio que a aplicação usa,
 * com datas relativas a hoje, para que o histórico e os estados sejam sempre coerentes.
 */
import { applyAction, createPoint } from '../domain/actions';
import { addDays, addYears, daysBetween, toISODate, type ISODate } from '../domain/dates';
import { CHECKLIST, ULS_TERRITORY } from '../domain/reference';
import type { Action, Actor, InspectionInput, Point, PointDetails, ProfessionalInput, Verdict } from '../domain/types';

/** [há quantos dias, parecer, nota] */
type Op = [number, Verdict, string?];

interface Spec {
  name: string;
  kind: string;
  sector: 'Privado' | 'Social';
  uls: string;
  municipality: string;
  created: number;
  dgs?: Op[];
  desns?: Op[];
  /** Respostas da ULS: [há quantos dias, entidade, nota] */
  answers?: [number, 'DGS' | 'DESNS', string][];
  /** Protocolo assinado há N dias. */
  protocol?: number;
  /** [há quantos dias, quantos profissionais] */
  staff?: [number, number];
  /** [há quantos dias, quantos recebem acesso] */
  grant?: [number, number];
  /** Profissionais juntos mais tarde, ainda sem acesso: [há quantos dias, quantos] */
  newStaff?: [number, number];
  /** Vistorias de renovação: [há quantos dias, conforme?, nota] */
  renewals?: [number, boolean, string?][];
}

const FIRST = ['Ana', 'Bruno', 'Carla', 'Diogo', 'Eva', 'Fábio', 'Graça', 'Hugo', 'Inês', 'Júlio', 'Lara', 'Mauro'];
const LAST = ['Exemplo', 'Amostra', 'Modelo', 'Ensaio', 'Fictício', 'Imaginário'];
const STREETS = ['Rua do Exemplo', 'Avenida da Amostra', 'Praça Inventada', 'Travessa do Ensaio', 'Largo Imaginário'];

/** Constrói os 24 pontos relativos a `now`. */
export function buildSeed(now: Date): Point[] {
  const today = toISODate(now);
  const ago = (n: number) => addDays(today, -n);
  // Assinatura que faz a validade de 2 anos terminar daqui a `left` dias (negativo: já terminou).
  const endsIn = (left: number) => daysBetween(addYears(addDays(today, left), -2), today);

  const specs: Spec[] = [
    // Em parecer
    {
      name: 'Farmácia Pirilampo',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Odivelas',
      created: 6,
    },
    {
      name: 'Clínica Baleia Verde',
      kind: 'Clínica',
      sector: 'Privado',
      uls: 'ULS São José',
      municipality: 'Lisboa',
      created: 47,
      desns: [[30, 'favoravel']],
    },
    {
      name: 'Misericórdia de Vale Sonhado',
      kind: 'Misericórdia',
      sector: 'Social',
      uls: 'ULS Coimbra',
      municipality: 'Cantanhede',
      created: 19,
      dgs: [[8, 'favoravel']],
    },
    {
      name: 'Farmácia Cometa Manso',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Algarve',
      municipality: 'Tavira',
      created: 38,
      dgs: [[25, 'elementos', 'Falta a planta da sala de vacinação.']],
      desns: [[22, 'favoravel']],
      answers: [[12, 'DGS', 'Segue a planta atualizada.']],
    },
    // Aguarda ULS
    {
      name: 'Consultório Girassol Azul',
      kind: 'Consultório',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Loures',
      created: 52,
      dgs: [[41, 'elementos', 'O plano de anafilaxia não vem anexado.']],
      desns: [[39, 'favoravel']],
    },
    {
      name: 'Lar Brisa Serena',
      kind: 'Lar',
      sector: 'Social',
      uls: 'ULS Santo António',
      municipality: 'Gondomar',
      created: 24,
      desns: [[9, 'elementos', 'Indicar o horário de funcionamento e o responsável clínico.']],
    },
    // Aguarda protocolo / profissionais
    {
      name: 'Farmácia Farol de Papel',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Loures',
      created: 61,
      dgs: [[44, 'favoravel']],
      desns: [[36, 'favoravel']],
    },
    {
      name: 'IPSS Jardim das Marés',
      kind: 'IPSS',
      sector: 'Social',
      uls: 'ULS Arrábida',
      municipality: 'Sesimbra',
      created: 55,
      dgs: [[30, 'favoravel']],
      desns: [[28, 'favoravel']],
      protocol: 11,
    },
    // Aguarda SPMS
    {
      name: 'Clínica Nuvem Clara',
      kind: 'Clínica',
      sector: 'Privado',
      uls: 'ULS Braga',
      municipality: 'Braga',
      created: 90,
      dgs: [[70, 'favoravel']],
      desns: [[66, 'favoravel']],
      protocol: 49,
      staff: [45, 3],
    },
    {
      name: 'Centro de Enfermagem Lince',
      kind: 'Centro de enfermagem',
      sector: 'Privado',
      uls: 'ULS Santo António',
      municipality: 'Porto',
      created: 40,
      dgs: [[24, 'favoravel']],
      desns: [[21, 'favoravel']],
      protocol: 10,
      staff: [7, 2],
    },
    // Ativos
    {
      name: 'Farmácia Unicórnio',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Odivelas',
      created: 420,
      dgs: [[400, 'favoravel']],
      desns: [[398, 'favoravel']],
      protocol: 380,
      staff: [378, 3],
      grant: [370, 3],
    },
    {
      name: 'Clínica Andorinha Dourada',
      kind: 'Clínica',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Loures',
      created: 210,
      dgs: [[190, 'favoravel']],
      desns: [[185, 'favoravel']],
      protocol: 170,
      staff: [168, 2],
      grant: [160, 2],
    },
    {
      name: 'Farmácia Lua Cheia de Faz de Conta',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS São José',
      municipality: 'Lisboa',
      created: 500,
      dgs: [[470, 'favoravel']],
      desns: [[468, 'favoravel']],
      protocol: 450,
      staff: [449, 2],
      grant: [440, 2],
    },
    {
      name: 'Misericórdia da Ria Encantada',
      kind: 'Misericórdia',
      sector: 'Social',
      uls: 'ULS Algarve',
      municipality: 'Faro',
      created: 300,
      dgs: [[280, 'favoravel']],
      desns: [[281, 'favoravel']],
      protocol: 260,
      staff: [255, 4],
      grant: [250, 4],
    },
    {
      name: 'Farmácia do Dragão Tímido',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Santo António',
      municipality: 'Porto',
      created: 150,
      dgs: [[135, 'favoravel']],
      desns: [[130, 'favoravel']],
      protocol: 120,
      staff: [118, 2],
      grant: [110, 2],
    },
    {
      name: 'Clínica Trevo Lunar',
      kind: 'Clínica',
      sector: 'Privado',
      uls: 'ULS Coimbra',
      municipality: 'Coimbra',
      created: 260,
      dgs: [[240, 'favoravel']],
      desns: [[238, 'favoravel']],
      protocol: 220,
      staff: [215, 2],
      grant: [205, 2],
      newStaff: [9, 1],
    },
    {
      name: 'Lar Colina dos Contos',
      kind: 'Lar',
      sector: 'Social',
      uls: 'ULS Arrábida',
      municipality: 'Palmela',
      created: 120,
      dgs: [[100, 'favoravel']],
      desns: [[98, 'favoravel']],
      protocol: 80,
      staff: [78, 1],
      grant: [70, 1],
    },
    // A renovar
    {
      name: 'Farmácia Caracol Veloz',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Odivelas',
      created: endsIn(23) + 40,
      protocol: endsIn(23),
      staff: [endsIn(23), 2],
      grant: [endsIn(23) - 8, 2],
    },
    {
      name: 'Clínica Vento Norte Inventado',
      kind: 'Clínica',
      sector: 'Privado',
      uls: 'ULS Braga',
      municipality: 'Vila Verde',
      created: endsIn(61) + 40,
      protocol: endsIn(61),
      staff: [endsIn(61), 2],
      grant: [endsIn(61) - 8, 2],
    },
    {
      name: 'IPSS Sol de Algodão',
      kind: 'IPSS',
      sector: 'Social',
      uls: 'ULS Algarve',
      municipality: 'Loulé',
      created: endsIn(84) + 40,
      protocol: endsIn(84),
      staff: [endsIn(84), 1],
      grant: [endsIn(84) - 8, 1],
    },
    // Renovação em atraso
    {
      name: 'Consultório Pedra Lilás',
      kind: 'Consultório',
      sector: 'Privado',
      uls: 'ULS Loures-Odivelas',
      municipality: 'Loures',
      created: endsIn(-37) + 40,
      protocol: endsIn(-37),
      staff: [endsIn(-37), 2],
      grant: [endsIn(-37) - 8, 2],
    },
    {
      name: 'Farmácia Sereia Distraída',
      kind: 'Farmácia comunitária',
      sector: 'Privado',
      uls: 'ULS Algarve',
      municipality: 'Portimão',
      created: endsIn(-12) + 40,
      protocol: endsIn(-12),
      staff: [endsIn(-12), 3],
      grant: [endsIn(-12) - 8, 3],
    },
    // Suspenso e recusado
    {
      name: 'Clínica Cavalo-Marinho',
      kind: 'Clínica',
      sector: 'Privado',
      uls: 'ULS Arrábida',
      municipality: 'Setúbal',
      created: endsIn(30) + 40,
      protocol: endsIn(30),
      staff: [endsIn(30), 2],
      grant: [endsIn(30) - 8, 2],
      renewals: [[15, false, 'Frigorífico de vacinas sem registo de temperatura.']],
    },
    {
      name: 'Consultório Balão Vermelho',
      kind: 'Consultório',
      sector: 'Privado',
      uls: 'ULS São José',
      municipality: 'Lisboa',
      created: 75,
      dgs: [[58, 'desfavoravel', 'Não existe sala separada para vacinação.']],
      desns: [[50, 'favoravel']],
    },
  ];

  return specs.map((spec, index) => buildPoint(spec, index, ago));
}

function inspection(date: ISODate, ok: boolean, notes = ''): InspectionInput {
  return {
    date,
    outcome: ok ? 'conforme' : 'nao_conforme',
    checklist: CHECKLIST.map((label, i) => ({ label, ok: ok || i !== 1 })),
    notes,
    attachmentName: `relatorio-vistoria-${date}.pdf`,
  };
}

function buildPoint(spec: Spec, index: number, ago: (n: number) => ISODate): Point {
  const id = String(index + 1).padStart(3, '0');
  const at = (daysAgo: number) => {
    const [y = 0, m = 1, d = 1] = ago(daysAgo).split('-').map(Number);
    return new Date(y, m - 1, d, 9 + (index % 8), (index * 7) % 60);
  };
  const uls: Actor = { role: 'ULS', uls: spec.uls };
  const district = ULS_TERRITORY[spec.uls]!.find((t) => t.municipality === spec.municipality)!.district;
  const slug = `ponto${id}`;
  const details: PointDetails = {
    name: spec.name,
    kind: spec.kind,
    sector: spec.sector,
    operator: spec.sector === 'Social' ? `${spec.name}, associação fictícia` : `${spec.name}, Lda. (fictícia)`,
    address: `${STREETS[index % STREETS.length]}, ${3 + index * 2}`,
    municipality: spec.municipality,
    district,
    uls: spec.uls,
    contactName: `${FIRST[(index + 5) % FIRST.length]} ${LAST[(index + 2) % LAST.length]}`,
    contactEmail: `${slug}@exemplo.test`,
  };
  let point = createPoint(id, { ...details, inspection: inspection(ago(spec.created + 4), true) }, uls, at(spec.created));

  // Pontos antigos sem pareceres explícitos: aprovados pouco depois do pedido.
  const old = spec.protocol !== undefined && !spec.dgs;
  const dgs: Op[] = spec.dgs ?? (old ? [[spec.created - 20, 'favoravel']] : []);
  const desns: Op[] = spec.desns ?? (old ? [[spec.created - 25, 'favoravel']] : []);

  const steps: [number, Action, Actor][] = [];
  for (const [d, verdict, note = ''] of dgs) steps.push([d, { type: 'opinion', verdict, note }, { role: 'DGS' }]);
  for (const [d, verdict, note = ''] of desns) steps.push([d, { type: 'opinion', verdict, note }, { role: 'DESNS' }]);
  for (const [d, to, note] of spec.answers ?? []) steps.push([d, { type: 'answer', to, note, attachmentName: '' }, uls]);
  if (spec.protocol !== undefined) steps.push([spec.protocol, { type: 'protocol', signedOn: ago(spec.protocol) }, uls]);
  // Os envios partilham a numeração, para as cédulas não se repetirem.
  let sent = 0;
  for (const batch of [spec.staff, spec.newStaff]) {
    if (!batch) continue;
    const [d, count] = batch;
    const list: ProfessionalInput[] = Array.from({ length: count }, () => {
      const i = sent++;
      const n = index * 4 + i;
      return {
        name: `${FIRST[n % FIRST.length]} ${LAST[(n + i) % LAST.length]}`,
        licence: `EX-${String(n + 1).padStart(4, '0')}`,
        job: spec.kind === 'Farmácia comunitária' ? 'Farmacêutico' : 'Enfermeiro',
      };
    });
    steps.push([d, { type: 'professionals', list }, uls]);
  }
  if (spec.grant) {
    const [d, count] = spec.grant;
    const ids = Array.from({ length: count }, (_, i) => `${id}-p${i + 1}`);
    steps.push([d, { type: 'grant', ids }, { role: 'SPMS' }]);
  }
  for (const [d, ok, note] of spec.renewals ?? []) {
    steps.push([d, { type: 'renewal', inspection: inspection(ago(d), ok, note) }, uls]);
  }

  // Ordem cronológica; a ordenação é estável, por isso no mesmo dia vale a ordem do circuito.
  steps.sort((a, b) => b[0] - a[0]);
  for (const [d, action, actor] of steps) point = applyAction(point, action, actor, at(d));
  return point;
}
