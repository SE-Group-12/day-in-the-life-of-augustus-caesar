// The entries in "the Annals". Each starts locked and is revealed once the player asks Augustus
// about that subject: `unlockedBy` lists the question topic ids (from server/data/dialogue/*.json)
// that reveal it, and any one of them is enough. `hint` tells the player what to ask while locked.
//
// Each entry has:
// - date: shown beside the title
// - paragraphs: short paragraphs of history
// - points (optional): bullet points under the paragraphs
// Keep them short and factual. Real quotations must say who recorded them.

/**
 * @typedef {object} AnnalsEntry
 * @property {string} id Stable identifier used to unlock and track the entry.
 * @property {string} title Display title for the historical entry.
 * @property {string} date Historical date or date range shown alongside the title.
 * @property {string} hint Topic hint shown before the entry is unlocked.
 * @property {string[]} unlockedBy Dialogue topic identifiers that reveal the entry.
 * @property {string[]} paragraphs Factual historical paragraphs displayed in the entry.
 * @property {string[]} [points] Optional bullet points displayed below the paragraphs.
 */

/**
 * Historical Annals entries, grouped by the dialogue topics that unlock them.
 *
 * @type {AnnalsEntry[]}
 */
const annalsEntries = [
  {
    id: 'family',
    title: 'Early life',
    date: '63–45 BC',
    hint: 'Ask him about his family or how he came to know Julius Caesar.',
    unlockedBy: ['q-family', 'q-young-caesar'],
    paragraphs: [
      'Gaius Octavius was born in Rome on 23 September 63 BC. His father, also Gaius Octavius, came from a wealthy family of Velitrae and was the first of them to enter the Senate. He died when his son was four.',
      'His mother, Atia, was the niece of Julius Caesar. At twelve the boy gave the funeral speech for his grandmother Julia, Caesar’s sister, and in 45 BC, aged seventeen and barely recovered from illness, he followed Caesar to Spain, surviving a shipwreck on the way.',
    ],
  },
  {
    id: 'name',
    title: 'From Octavius to Augustus',
    date: '63–27 BC',
    hint: 'Ask him about his name.',
    unlockedBy: ['q-name'],
    paragraphs: [
      'He was born Gaius Octavius in Rome in 63 BC. Historians call him Octavian for the years after Julius Caesar adopted him.',
      'In 27 BC the Senate gave him the name Augustus, meaning “the revered one”. The title had religious weight, linking him to the gods without calling him a king.',
    ],
  },
  {
    id: 'heir',
    title: 'Caesar’s heir',
    date: '44–43 BC',
    hint: 'Ask him about Julius Caesar.',
    unlockedBy: ['q-adoption', 'caesar', 'q-caesars-name', 'q-young', 'q2-consul'],
    paragraphs: [
      'Octavius was Julius Caesar’s great-nephew. When Caesar was murdered in 44 BC, his will revealed he had adopted the 18-year-old as his son and heir.',
      'Octavian raised his own army from Caesar’s veterans and, aged just 19, marched on Rome and became consul in 43 BC.',
    ],
  },
  {
    id: 'triumvirate',
    title: 'The Second Triumvirate',
    date: '43–36 BC',
    hint: 'Ask him about his alliances, or about Cicero.',
    unlockedBy: ['q2-triumvirate', 'q2-lepidus', 'q2-cicero'],
    paragraphs: [
      'In 43 BC Octavian joined Mark Antony and Lepidus in a legal three-man rule, the Second Triumvirate.',
    ],
    points: [
      'They published lists of enemies to be killed, the proscriptions. The orator Cicero was among the victims.',
      'Lepidus was pushed aside in 36 BC but allowed to live out his life as Rome’s chief priest.',
    ],
  },
  {
    id: 'philippi',
    title: 'Revenge for Caesar',
    date: '42 BC',
    hint: 'Ask him what became of Caesar’s murderers.',
    unlockedBy: ['q-philippi', 'q2-philippi-hide'],
    paragraphs: [
      'At Philippi in Greece, Antony and Octavian defeated Brutus and Cassius, the leaders of Caesar’s murderers. Both took their own lives.',
      'Octavian was ill during the battle, and Antony won most of the credit, something Octavian’s enemies never let him forget.',
    ],
  },
  {
    id: 'agrippa',
    title: 'Agrippa',
    date: 'c. 63–12 BC',
    hint: 'Ask him about his oldest friend and general.',
    unlockedBy: ['q-agrippa', 'q2-agrippa', 'q2-sextus', 'q3-agrippa-death', 'q3-julia-agrippa'],
    paragraphs: [
      'Marcus Agrippa was Augustus’ friend from boyhood and his greatest commander.',
    ],
    points: [
      'He defeated Sextus Pompey at sea at Naulochus in 36 BC and led the fleet at Actium.',
      'He built baths, aqueducts and the first Pantheon in Rome.',
      'He married Augustus’ daughter Julia, and their sons became Augustus’ heirs. He died in 12 BC.',
    ],
  },
  {
    id: 'antony',
    title: 'Antony and Cleopatra',
    date: '40–30 BC',
    hint: 'Ask him about Mark Antony, Cleopatra or Actium.',
    unlockedBy: [
      'q-antony',
      'q2-antony-fall',
      'q2-actium',
      'q2-cleopatra',
      'q2-caesarion',
      'q2-octavia',
      'q2-antony-brothers',
      'q2-egypt-treasure',
    ],
    paragraphs: [
      'Antony married Octavian’s sister Octavia in 40 BC, but later left her for Cleopatra, queen of Egypt. Octavian turned Rome against them.',
    ],
    points: [
      '31 BC: Octavian’s fleet, led by Agrippa, defeated them at the Battle of Actium.',
      '30 BC: Antony and Cleopatra took their own lives in Alexandria. Cleopatra’s son by Julius Caesar, Caesarion, was put to death.',
      'Egypt became a Roman province under Octavian’s personal control.',
    ],
  },
  {
    id: 'peace',
    title: 'The peace of Augustus',
    date: '29 BC onwards',
    hint: 'Ask him about the peace he brought, or his triumph.',
    unlockedBy: ['q-peace', 'q2-triumph', 'q2-civil-wars'],
    paragraphs: [
      'In 29 BC he celebrated a triple triumph and closed the doors of the Temple of Janus, a sign that Rome was at peace. They had rarely been shut in Rome’s history.',
      'The long peace that followed is called the Pax Romana. The Senate built the Altar of Augustan Peace, the Ara Pacis, in its honour between 13 and 9 BC.',
    ],
  },
  {
    id: 'principate',
    title: 'The first citizen',
    date: '27 BC onwards',
    hint: 'Ask him about the Senate, or what “princeps” means.',
    unlockedBy: [
      'q-princeps',
      'q-king',
      'senate',
      'q-senate-support',
      'q2-senate',
      'q2-senate-reform',
      'q2-puppet',
      'q2-armour',
      'q3-give-back',
    ],
    paragraphs: [
      'Augustus never called himself king or emperor. He kept the Senate, consuls and elections, and called himself princeps, “first citizen”.',
      'Real power was his: he controlled the army, the richest provinces and the treasury. Historians call this system the Principate.',
    ],
    points: [
      'He cut the Senate from about 1,000 members to 600.',
      'He wore armour under his toga in the Senate for a time, fearing he would share Caesar’s fate.',
    ],
  },
  {
    id: 'army',
    title: 'Wars and the army',
    date: '29 BC – AD 14',
    hint: 'Ask him which lands he conquered, or how he ran the army.',
    unlockedBy: ['q2-campaigns', 'q2-army', 'q2-standards'],
    paragraphs: [
      'Augustus added huge territories to the empire: Egypt, north-west Spain, the Alpine lands and the provinces along the Danube. His stepsons Tiberius and Drusus led many of the later campaigns.',
      'He turned the legions into a permanent, professional army stationed on the frontiers, with fixed terms of service and pay, and a treasury to give veterans their reward.',
    ],
    points: [
      'He fought in Spain himself against the Cantabrians, from 26 BC.',
      'In 20 BC the Parthians handed back the standards captured from Crassus, after an agreement rather than a battle.',
      'The Praetorian Guard, his own bodyguard, was based in and around Rome.',
    ],
  },
  {
    id: 'marble',
    title: 'A city of marble',
    date: '28 BC – AD 14',
    hint: 'Ask him how he rebuilt Rome.',
    unlockedBy: ['q-rebuild', 'ambition', 'people', 'q-slums', 'q-proud', 'q4-city'],
    paragraphs: [
      'The historian Suetonius records his boast that he found Rome a city of brick and left it a city of marble.',
    ],
    points: [
      'He restored 82 temples in a single year, 28 BC.',
      'He built a new Forum of Augustus, finished in 2 BC.',
      'He divided Rome into 14 districts and created a fire brigade, the vigiles, in AD 6.',
    ],
  },
  {
    id: 'reforms',
    title: 'Laws and the gods',
    date: '18 BC – AD 9',
    hint: 'Ask him about his laws on marriage, or about religion.',
    unlockedBy: ['q4-laws', 'q4-religion', 'q4-divine', 'q4-ara-pacis'],
    paragraphs: [
      'Augustus presented himself as the restorer of old Roman values. His laws of 18 BC and AD 9 rewarded marriage and children and made adultery a crime. They were unpopular, and historians doubt they had much effect.',
      'He rebuilt temples, revived old priesthoods and festivals, and in 12 BC became pontifex maximus, Rome’s chief priest. The Altar of Augustan Peace, voted by the Senate in 13 BC, can still be seen in Rome, rebuilt from its surviving pieces.',
    ],
  },
  {
    id: 'livia',
    title: 'Livia',
    date: '58 BC – AD 29',
    hint: 'Ask him about his wife.',
    unlockedBy: ['q3-livia', 'q3-livia-meet', 'q3-livia-steal', 'q3-livia-ruler', 'q3-livia-poison'],
    paragraphs: [
      'Augustus married Livia Drusilla in 38 BC. She divorced her first husband to marry him while pregnant with her second son, Drusus. Her elder son was Tiberius.',
      'She was his closest adviser for over fifty years. Later writers such as Tacitus repeated rumours that she poisoned rivals to her sons, but there is no reliable evidence for them.',
    ],
  },
  {
    id: 'julia',
    title: 'Julia',
    date: '39 BC – AD 14',
    hint: 'Ask him about his daughter.',
    unlockedBy: ['q-julia', 'q3-julia-agrippa'],
    paragraphs: [
      'Julia was Augustus’ only child, from his marriage to Scribonia. He married her to three of his chosen successors in turn: Marcellus, Agrippa and Tiberius.',
      'In 2 BC he banished her to the tiny island of Pandateria for adultery, and never allowed her to return to Rome.',
    ],
  },
  {
    id: 'heirs',
    title: 'The search for an heir',
    date: '23 BC – AD 14',
    hint: 'Ask him who he hoped would succeed him.',
    unlockedBy: [
      'q3-succession',
      'q3-gaius-lucius',
      'q3-marcellus',
      'q3-tiberius',
      'q3-tiberius-last',
      'q3-divorce',
      'q3-rhodes',
      'q3-postumus',
    ],
    paragraphs: [
      'Augustus outlived almost every heir he chose:',
    ],
    points: [
      'Marcellus, his nephew, died in 23 BC.',
      'His grandsons Lucius and Gaius died in AD 2 and AD 4.',
      'His last grandson, Agrippa Postumus, was exiled in AD 7.',
      'Tiberius, Livia’s son, had retired to Rhodes from 6 BC to AD 2. He was adopted as heir in AD 4 and became emperor in AD 14.',
    ],
  },
  {
    id: 'varus',
    title: 'Disaster in Germany',
    date: 'AD 9',
    hint: 'Ask him about his legions in Germany.',
    unlockedBy: ['q-varus'],
    paragraphs: [
      'Three Roman legions under Publius Quinctilius Varus were wiped out in the Teutoburg Forest in Germany.',
      'Suetonius writes that for months afterwards Augustus would beat his head against a door, crying “Quinctilius Varus, give me back my legions!”',
    ],
  },
  {
    id: 'man',
    title: 'The man himself',
    date: 'His whole life',
    hint: 'Ask him about his health, his habits or his daily life.',
    unlockedBy: ['q-health', 'q3-near-death', 'q3-thunder', 'q-statues', 'q-daily-life', 'q3-relax', 'q3-hardest'],
    paragraphs: [
      'Much of what we know about his private life comes from Suetonius.',
    ],
    points: [
      'He was often ill, and in 23 BC was so close to death that he handed his signet ring to Agrippa.',
      'He was terrified of thunderstorms and carried a sealskin for protection.',
      'He was a little under average height, about 1.7 m, and lived simply, eating plain food.',
    ],
  },
  {
    id: 'legacy',
    title: 'His legacy',
    date: 'AD 14',
    hint: 'Ask him about his greatest achievement or how Rome will remember him.',
    unlockedBy: ['q4-achievement', 'q4-res-gestae', 'q4-august', 'q4-remembered', 'q4-after'],
    paragraphs: [
      'Augustus died at Nola on 19 August AD 14, aged 75, and the Senate declared him a god.',
    ],
    points: [
      'He left the Res Gestae, his own account of his deeds, set up on bronze pillars outside his tomb.',
      'The month Sextilis had been renamed August in his honour in 8 BC.',
      'The system he created lasted for centuries; every later Roman emperor took the title “Augustus”.',
    ],
  },
]

export default annalsEntries
