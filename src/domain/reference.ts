/** Territórios usados no protótipo. Os nomes das ULS são reais; a lista de concelhos é simplificada. */
export const ULS_TERRITORY: Record<string, { municipality: string; district: string }[]> = {
  'ULS Algarve': [
    { municipality: 'Faro', district: 'Faro' },
    { municipality: 'Loulé', district: 'Faro' },
    { municipality: 'Portimão', district: 'Faro' },
    { municipality: 'Tavira', district: 'Faro' },
  ],
  'ULS Arrábida': [
    { municipality: 'Palmela', district: 'Setúbal' },
    { municipality: 'Sesimbra', district: 'Setúbal' },
    { municipality: 'Setúbal', district: 'Setúbal' },
  ],
  'ULS Braga': [
    { municipality: 'Braga', district: 'Braga' },
    { municipality: 'Vila Verde', district: 'Braga' },
  ],
  'ULS Coimbra': [
    { municipality: 'Cantanhede', district: 'Coimbra' },
    { municipality: 'Coimbra', district: 'Coimbra' },
  ],
  'ULS Loures-Odivelas': [
    { municipality: 'Loures', district: 'Lisboa' },
    { municipality: 'Odivelas', district: 'Lisboa' },
  ],
  'ULS Santo António': [
    { municipality: 'Gondomar', district: 'Porto' },
    { municipality: 'Porto', district: 'Porto' },
  ],
  'ULS São José': [{ municipality: 'Lisboa', district: 'Lisboa' }],
};

export const ULS_NAMES = Object.keys(ULS_TERRITORY);
export const DEFAULT_ULS = 'ULS Loures-Odivelas';
export const DISTRICTS = [
  ...new Set(
    Object.values(ULS_TERRITORY)
      .flat()
      .map((t) => t.district),
  ),
].sort((a, b) => a.localeCompare(b, 'pt'));

export const POINT_KINDS = [
  'Farmácia comunitária',
  'Clínica',
  'Consultório',
  'Misericórdia',
  'IPSS',
  'Lar',
  'Centro de enfermagem',
];

export const JOBS = ['Enfermeiro', 'Farmacêutico', 'Médico'];

/** Checklist ilustrativa, a substituir pela oficial. */
export const CHECKLIST = [
  'Sala de vacinação separada e higienizada',
  'Frigorífico próprio para vacinas, com registo de temperatura',
  'Plano de emergência e material para anafilaxia',
  'Profissionais habilitados presentes',
  'Circuito de resíduos hospitalares',
  'Meios informáticos para registo das vacinas',
];
