const { decide } = await import('../src/lib/context-war.ts');

const demo = {
  case_id: 'NEXA-2026-0447',
  question: 'Is Asha eligible for the Nexa campus placement drive?',
  documents: [
    { id: 'D1', text: 'FINAL POLICY: Candidates must have a CGPA of at least 7.0 and zero backlogs to be eligible.' },
    { id: 'D2', text: 'DRAFT POLICY: Candidates must have a CGPA of at least 7.5 and zero backlogs to be eligible.' },
    { id: 'D3', text: 'Asha has a CGPA of 7.2.' },
    { id: 'D4', text: 'Annual sports meet newsletter: the canteen will stay open late.' },
    { id: 'D5', text: 'Asha has zero backlogs.' },
  ],
};

const cases = [
  ['demo (expect eligible, D1+D3+D5)', demo],
  ['disqualified (expect ineligible)', {
    case_id: 'T2',
    question: 'Eligible?',
    documents: [
      { id: 'A1', text: 'FINAL POLICY: CGPA of at least 7.0 and zero backlogs required.' },
      { id: 'A2', text: 'Ravi has a CGPA of 6.4 and zero backlogs.' },
    ],
  }],
  ['conflicting records (expect insufficient_info)', {
    case_id: 'T3',
    question: 'Eligible?',
    documents: [
      { id: 'B1', text: 'FINAL POLICY: CGPA of at least 7.0 and zero backlogs required.' },
      { id: 'B2', text: 'Meera has a CGPA of 7.4.' },
      { id: 'B3', text: 'Meera has three backlogs.' },
    ],
  }],
  ['correction overrides record (expect eligible)', {
    case_id: 'T4',
    question: 'Eligible?',
    documents: [
      { id: 'C1', text: 'FINAL POLICY: CGPA of at least 7.0 and zero backlogs required.' },
      { id: 'C2', text: 'Vikram has a CGPA of 6.9 and one backlog.' },
      { id: 'C3', text: 'OFFICIAL CORRECTION: Vikram has a CGPA of 7.3 and zero backlogs.' },
    ],
  }],
];

for (const [label, input] of cases) {
  console.log(label, '->', JSON.stringify(decide(input)));
}
