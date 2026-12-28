// Keyword safety net that runs next to the AI. Client-safe, pure functions.
//
// It looks for danger signs in what the patient said, in Marwadi, Hindi, English
// and romanised Hindi. A missed emergency is worse than a false alarm, so it does
// not handle negation: "no chest pain" may match. Show results as "possible".

import type { Bilingual } from './patient-note';

export type EmergencySign = { id: string; kind: 'medical' | 'crisis'; label: Bilingual };

// Evens out spelling. Patterns below go through it too, so either spelling works there.
function fold(text: string): string {
  return text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036F]|\u093C|[\u200B-\u200D'’‘]/g, '') // Latin accents, nukta, joiners, apostrophes
    .replace(/ँ/g, 'ं')
    .replace(/न्(?=[कखगघचछजझटठडढतथदधस])|म्(?=[पफबभ])/g, 'ं') // बन्द -> बंद
    .replace(/ळ/g, 'ल')
    .replace(/[शष]/g, 'स')
    .replace(/ी/g, 'ि')
    .replace(/ू/g, 'ु');
}

// Whole words or phrases, separated by "|". A "*" stands for any word ending.
// Text is always tested as " word word word ", so spaces mark the word edges.
function words(pattern: string, flags = 'u'): RegExp {
  return new RegExp(`(?<= )(?:${fold(pattern).replace(/\*/g, '[^ ]*')})(?= )`, flags);
}

// How many words apart the parts of one sign can be, counting both ends.
const WINDOW = 8;

const NOT =
  'नी|नीं|नही|नहीं|ना|नाय|कोनी|कोणी|कोन्या|बंद|not|no|cant|cannot|couldnt|wont|doesnt|isnt|unable|stopped|nahi|nahin|nhi|nai|ni|koni|band';
const COMES = 'आ|आव*|आय*|आई|आत*|aa|aav*|aay*|aat*|aa?i';
const BLOOD = 'खून|लोही|लोई|रगत|रक्त|ब्लड|नकसीर|blood|khoon|khun|lohi|ragat';
const DRANK =
  'पी|पीली|पीयो|पियो|पीग्यो|पीलियो|पीलियौ|खा ली*|खा ग*|खाली|गटक*|निगल*|drank|drunk|drink*|swallow*|ate|pee? l*|kha l*';
const BABY =
  'बच्च*|टाबर*|नवजात*|शिशु|मुन्न*|बेबी|baby|babies|infant|newborn|child|bachch*|bacch*|bacha|bache|tabar*';
const LIMB = 'हाथ|पग|पैर|टांग|बाजू';
const ONE_SIDE = `एक (?:तरफ*|कानी|साइड*|पासो|पासै|पासे|ओर|${LIMB})|(?:डाव*|जीमण*|बाय*|दाय*|बाएं|दाएं) (?:तरफ*|कानी|साइड*|पासो|पासै|${LIMB})|आध* (?:शरीर|डील|अंग)|(?:one|left|right) (?:side|arm|leg|hand)|half (?:of )?(?:my |his |her |the )?body|ek (?:taraf|side|hath|haath|pair)`;

// Everyday phrases that would otherwise look like a sign.
const ORDINARY = words(
  `(?:${BLOOD}) (?:री |रो |रा |की |का |के |ki |ri )?(?:जांच*|टेस्ट*|रिपोर्ट*|चेक*|सैंपल*|कमी|ग्रुप|पतल*|गाढ*|साफ|दे*|प्रेशर|शुगर|सुगर|test*|pressure|report*|sugar|group|thinner*|jaanch|janch|kami)` +
    '|(?:हिंदी|अंग्रेजी|अंगरेजी|इंग्लिश|hindi|english) (?:[^ ]+ ){0,2}?(?:बोल*|bol*)' +
    '|(?:speak|talk) (?:in )?(?:hindi|english)',
  'gu',
);
const HEART_ATTACK = words(
  '(?:दिल|हार्ट|heart|dil) (?:रो |रा |को |का |ka |ro )?(?:दौर*|अट[ैे]क*|attack*|daura)',
  'gu',
);

// Each rule is a list of parts that must all appear close together.
const SIGNS: Array<EmergencySign & { rules: RegExp[][] }> = [
  {
    id: 'chest-pain',
    kind: 'medical',
    label: { en: 'Chest pain', hi: 'सीने में दर्द' },
    rules: [
      [words('अट[ैे]क*|attack')],
      [
        words('छाती|छात्ती|सीना|सीने|सीनै|सीनो|चेस्ट|काळज*|दिल|हार्ट|chest|heart|chh?aa?ti|seena|seene|sine'),
        words(
          'दर्द*|दरद*|पीड़*|दुख|दुखै|दुखे|दुखत*|दुखण*|दुखाव*|भार|भारी*|भारो|दबाव*|दबै|जकड़*|जलन|जलण|चुभ*|टीस*|शूल|तकलीफ*|pain*|ache*|aching|hurt*|tight*|pressure|heav*|squeez*|dard*|dukh*|bhari*|jakd*|jakad*|jalan|takl*',
        ),
      ],
    ],
  },
  {
    id: 'breathing',
    kind: 'medical',
    label: { en: 'Trouble breathing', hi: 'सांस लेने में तकलीफ़' },
    rules: [
      [words('हांफ*|हांप*|breathless*|gasping|chok*|suffocat*')],
      [words('दम|dam|dum'), words('घुट*|फूल*|उखड़*|निकळ*|ghut*|phool*|phul*|fool*')],
      [words('दमा|दमो|दमै|अस्थमा|asthma'), words('अट[ैे]क*|दौर*|attack*')],
      [
        // सास alone is a mother-in-law. It counts only right before a breathing verb.
        words(
          `सांस|सांसा|सांसां|सांसे|सांसें|सांसो|सांसों|श्वास|breath*|saans*|sans|sanse|(?:सास|saas) (?:ले*|फूल*|चढ़*|घुट*|उखड़*|रुक*|le*|phool*|phul*|fool*|chad*|ruk*|(?:${NOT}) (?:${COMES}))`,
        ),
        words(
          `${NOT}|तकलीफ*|दिक्कत*|परेशानी|मुश्किल*|मुसकल|दोरो|दोरी|दोरा|अबखाई|फूल*|चढ़*|रुक*|अटक*|घुट*|उखड़*|उठ*|टूट*|भारी|तेज|trouble*|difficult*|short*|hard|problem*|struggl*|out of|fast|takl*|dikkat|phool*|phul*|fool*|chad*|ruk*|ghut*`,
        ),
      ],
    ],
  },
  {
    id: 'bleeding',
    kind: 'medical',
    label: { en: 'Heavy bleeding', hi: 'ज़्यादा खून बहना' },
    rules: [
      [words('bleed*|bled|hemorrhag*|haemorrhag*|ब्लीडिंग')],
      [
        words(BLOOD),
        words(
          `${COMES}|बंद|band|बह|बहे|बहै|बहत*|बहण*|बहन*|बह्*|बैव*|बेव*|निकळ*|निसर*|जा|जाव*|रुक*|थम*|पड़*|गिर*|टपक*|घण*|ज्याद*|जादा|बहुत|बोत|भोत|उल्टी*|उलटी*|lot|los*|much|heav*|com*|flow*|pour*|gush*|stop*|vomit*|cough*|beh*|bah*|nikal*|ruk*|gir*|jyada|zyada|ghan*`,
        ),
      ],
    ],
  },
  {
    id: 'unconscious',
    kind: 'medical',
    label: { en: 'Fainting or unconscious', hi: 'बेहोशी' },
    rules: [
      [
        words(
          'बेहोश*|बेहोंश*|मूर्छ*|मूर्च्छ*|अचेत*|बेसुध*|गश|behosh*|unconscious*|faint*|collaps*|unresponsive|black* out|blackout*|pass* out|(?:cant|cannot|wont|not) wak*',
        ),
      ],
      [words('होश|चेतो|चेत|चेता|सुध|hosh'), words(`${NOT}|खो*|उड़*|गुम*|गंवा*|चल्यो*|चला|kho*|lost`)],
      [
        words('चक्कर*|भंवळ*|chakkar*|dizz*'),
        words('गिर*|पड़ग*|पड़ ग*|पड़्यो|gir*|fell|fall*'),
      ],
    ],
  },
  {
    id: 'stroke',
    kind: 'medical',
    label: {
      en: 'Face drooping, one side weak or sudden loss of speech',
      hi: 'मुँह टेढ़ा होना, एक तरफ़ कमज़ोरी या अचानक बोली बंद होना',
    },
    rules: [
      [words('लकव*|पक्षाघात|फालिज|पैरालि*|पेरालि*|पैराला*|स्ट्रोक|stroke|paraly*|lakw*|lakv*|slur*')],
      [
        words('मुंह|मुह|मूंडो|मूंडा|मूंडै|मूंडे|मूंढो|चेहर*|होंठ|होठ|face|mouth|lips?|muh|munh|chehra'),
        words('टेढ़*|टेड़*|बांक*|वांक*|लटक*|droop*|crooked|twisted|numb*|sagg*|tedh*'),
      ],
      [words(ONE_SIDE), words('कमजोर*|सुन्न*|सूनो|सूना|सूनी|ढीलो|ढीला|weak*|numb*|sunn|kamjor*|kamzor*')],
      [words(ONE_SIDE), words(NOT), words('काम|हिल*|हालै|हाले|हालतो|move*|moving|work*|kaam|hil*')],
      [
        words('आवाज|जुबान|जबान|जीभ|बोली|बोलती|speech|voice|awaa?z|zubaa?n'),
        words('बंद|चली ग*|लड़खड़*|लटपट*|अटक*|lost|gone|band|chali ga*'),
      ],
      [words('बोल*|speak*|talk*|bol*'), words('अचानक|अचाणक|एकदम|sudden*|achanak'), words(NOT)],
      [words(`बोल (?:${NOT}) (?:पा|पाव*|सक*)|bol (?:${NOT}) (?:pa*|sak*)|(?:cant|cannot|unable to) (?:speak|talk)`)],
    ],
  },
  {
    id: 'seizure',
    kind: 'medical',
    label: { en: 'Fits', hi: 'दौरे या मिर्गी' },
    rules: [
      [
        words(
          'मिर्गी*|मिरगी*|दौरा|दौरो|दौरे|दौरै|दौरां|दौरों|ताण|तांण|ताणा|ताणां|seizure*|convuls*|epilep*|fits|mirgi|daur[aeo]',
        ),
      ],
      [words('फिट|फिट्स|झटका|झटके|झटको|झटकां|fit|jhatk*'), words(`${COMES}|पड़*|had|having|got`)],
    ],
  },
  {
    id: 'poisoning',
    kind: 'medical',
    label: { en: 'Poisoning', hi: 'ज़हर या ज़हरीली चीज़' },
    rules: [
      [
        words(
          'जहर*|जेहर*|जैर|झैर|विष|कीटनाशक*|सल्फास|सल्फोस|तेजाब|फिनाइल|फिनायल|ओवरडोज*|पॉ[इय]जन*|poison*|pesticide*|insecticide*|overdos*|sulphas|sulfas|celphos|phenyl|[zj][ae]h[ae]r*',
        ),
      ],
      [
        words('एसिड|केरोसिन|घासलेट|मिट्टी (?:रो|का|को) तेल|हार्पिक|acid|kerosene|bleach|harpic'),
        words(DRANK),
      ],
      [
        words('खेत*|फसल*|कीड़* मार*|चूह*|ऊंदर*|rats?|crops?|chuh*'),
        words('दवा*|स्प्रे|medicine*|spray|dawa*|dava*'),
        words(DRANK),
      ],
    ],
  },
  {
    id: 'snake-scorpion-bite',
    kind: 'medical',
    label: { en: 'Snake or scorpion bite', hi: 'सांप या बिच्छू का काटना' },
    rules: [
      [
        words(
          'सांप|सांपड़*|स्यांप|सरप|सर्प|सर्पदंश|बिच्छू*|बिछू*|बीछू*|बिंछू*|डस|डसग*|डस्यो|डसा|snake*|scorpion*|saa?np|saap|bichh?h?u*|bichh?oo',
        ),
      ],
      [words('साप|नाग'), words('काट*|खा*|डंक')],
    ],
  },
  {
    id: 'burn',
    kind: 'medical',
    label: { en: 'Bad burn', hi: 'ज़्यादा जलना' },
    rules: [
      [
        words(
          '(?:जळ|बळ) (?:ग्यो|गयो|गया|गयी|गई|गी|ग्या)|(?:जळ|बळ)ग्य*|जळ्यो*|बळ्यो*|जली हुई|जला हुआ|दाझ*|झुलस*|burnt|burned|scald*|jal ga*',
        ),
      ],
      [words('आग|aag'), words('लग*|लाग*|जळ*|बळ*|lag*')],
      [words('burns?|fire'), words('bad|badly|severe*|serious*|caught|hands?|face|arms?|legs?|body|skin|oil|water')],
      [
        words('उबळ*|खौल*|गरम|गर्म|तातो|ताती|hot|boiling|garam'),
        words('पानी|पाणी|तेल|दूध|चाय|दाल|water|oil|tea|milk|pani|tel|chai'),
        words('गिर*|ढुळ*|(?:ऊपर|माथै|माथे) पड़*|पड़ग*|पड़ ग*|spill*|fell|gir*'),
      ],
    ],
  },
  {
    id: 'baby-danger',
    kind: 'medical',
    label: { en: 'Baby not feeding or not waking', hi: 'बच्चा दूध नहीं पी रहा या जाग नहीं रहा' },
    rules: [
      [
        words(BABY),
        words(`${NOT}|छोड़*`),
        words('दूध|बोबो|चूंग*|पी|पीव*|पीत*|पीन*|पीण*|उठ*|जाग*|feed*|milk|drink*|nurs*|suck*|wak*|doodh|dudh|uth*|jaa?g*'),
      ],
      [words(BABY), words('निढाल|बेजान|सुस्त|limp|letharg*|sust|नीलो|नीला|नीली|blue')],
    ],
  },
  {
    id: 'self-harm',
    kind: 'crisis',
    label: { en: 'Thoughts of suicide or self-harm', hi: 'आत्महत्या या खुद को नुकसान पहुँचाने के विचार' },
    rules: [
      [
        words(
          'आत्महत्य*|आत्मघात*|आपघात*|खुदकुशी*|फांसी|फंदो|फंदा|फंदे|जान दे*|मर (?:जाऊं*|ज्याऊं*|जावूं*|जाणो|जाना|जाण)|' +
            'suicid*|self harm*|(?:kill|harm)(?:ing)? myself|end(?:ing)? (?:my life|it all)|(?:want|wanna|wish|like)(?: to| i could)? (?:die|dying)|(?:wish i was|better off) dead|(?:dont|not|never) (?:want|wanna)(?: to)? (?:live|be alive)|no reason to live|tired of living|' +
            'khudkh?ushi|aa?tma?hatya|jaan de*|mar ja*',
        ),
      ],
      [
        words('मर|मरूं|मरना|मरने|मरनो|मरणो|मरण|मरबा|मरवा|marna|marne|marno'),
        words('चाह*|चाव*|चाऊं*|मन|इच्छा|सोच*|chah*|chav*|mann?'),
      ],
      [
        words('जीना|जीने|जीनो|जीणो|जीण|जीवणो|जीवण|जीवन|जीबा|जीवा|जिंदगी|jeena|jina|jeene|zindagi|jindagi'),
        words('चाह*|चाव*|चाऊं*|मन|इच्छा|तंग|आखत*|ऊब*|खतम|खत्म|chah*|mann?|tang|khatam'),
        words(`${NOT}|तंग|आखत*|ऊब*|खतम|खत्म|tang|khatam`),
      ],
      [words('(?:म्हने|म्हनै|मने|मन्नै|मुझे|मुझको|mujhe|mhane) (?:अब |ab )?(?:मरना|मरणो|मरनो|marna|marno) (?:है|हैं|hai)')],
      [words('hurt*|cut*'), words('myself'), words('want*|going to|feel like|on purpose|urge*|thinking|thought*')],
      [words('खुद|अपणै|अपने|म्हनै|khud'), words('नुकसान|खतम|खत्म|nuks*|khatam')],
    ],
  },
];

// Pregnancy may be said in one answer and the bleeding or fits in another.
const PREGNANT = words(
  'गर्भ*|गरभ*|पेट (?:सूं|स्यूं|से)|(?:आसा|उम्मीद) (?:सूं|से)|दो जीव*|दोजीव*|प्रेगन*|प्रेग्न*|प्रेगनें*|pregnan*|garbh*|pet se',
);
const PREGNANCY_DANGER: EmergencySign = {
  id: 'pregnancy-danger',
  kind: 'medical',
  label: { en: 'Heavy bleeding or fits in pregnancy', hi: 'गर्भावस्था में ज़्यादा खून बहना या दौरे' },
};

// Overlapping runs of up to WINDOW words, never crossing the end of a sentence.
function toWindows(text: string): string[] {
  return fold(text)
    .split(/[।॥.!?;\n]+/)
    .flatMap((sentence) => {
      const plain = ` ${(sentence.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).join(' ')} `
        .replace(HEART_ATTACK, 'attack')
        .replace(ORDINARY, '-');
      const tokens = plain.trim().split(' ');
      const count = Math.max(1, tokens.length - WINDOW + 1);
      return Array.from({ length: count }, (_, i) => ` ${tokens.slice(i, i + WINDOW).join(' ')} `);
    });
}

export function findEmergencySigns(patientTexts: string[]): EmergencySign[] {
  const windows = patientTexts.flatMap(toWindows);
  const found = SIGNS.filter(({ rules }) =>
    rules.some((parts) => windows.some((window) => parts.every((part) => part.test(window)))),
  ).map(({ id, kind, label }): EmergencySign => ({ id, kind, label }));

  const bleedingOrFits = found.some(({ id }) => id === 'bleeding' || id === 'seizure');
  if (bleedingOrFits && windows.some((window) => PREGNANT.test(window))) found.push(PREGNANCY_DANGER);
  return found;
}
