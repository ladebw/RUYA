import type { CopyrightStatus, Tradition } from '@prisma/client';

/**
 * RUYA's starter reference library.
 *
 * IMPORTANT — licensing
 * Every chunk below is **original prose written for RUYA**, summarising ideas
 * associated with a tradition or author. No copyrighted text is reproduced.
 * Documents are marked `ORIGINAL_SUMMARY` accordingly, and the ingestion
 * pipeline supports `PUBLIC_DOMAIN`, `LICENSED` and `CREATIVE_COMMONS` material
 * for when real sources are added.
 */

export interface SeedReferenceChunk {
  page?: number;
  chapter?: string;
  section?: string;
  content: string;
  keywords: string[];
  symbolSlugs: string[];
}

export interface SeedReferenceDocument {
  title: string;
  author: string;
  publicationYear: number | null;
  tradition: Tradition;
  language: string;
  copyrightStatus: CopyrightStatus;
  license: string;
  source: string;
  description: string;
  chunks: SeedReferenceChunk[];
}

export const SEED_REFERENCE_DOCUMENTS: SeedReferenceDocument[] = [
  {
    title: 'Oneirocritica — thematic digest',
    author: 'Artemidorus of Daldis (tradition), RUYA digest',
    publicationYear: 1900,
    tradition: 'FOLKLORE',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA. Source work is in the public domain.',
    source: 'Thematic digest of the classical dream-dictionary tradition.',
    description:
      'The classical Greek dream-dictionary tradition organises interpretation by subject matter rather than by the dreamer. Its central method — reading the same image differently according to the dreamer\u2019s occupation, circumstance and feeling — remains the backbone of most dream dictionaries.',
    chunks: [
      {
        chapter: 'Method',
        section: 'Reading by circumstance',
        content:
          'The classical dictionaries insist that an image has no fixed meaning. The same dream is read differently for a sailor, a farmer and a merchant, because the image touches each of their lives in a different place. The interpreter first establishes who is dreaming and what is currently at stake for them, and only then reads the symbol.',
        keywords: ['method', 'circumstance', 'context', 'interpreter'],
        symbolSlugs: [],
      },
      {
        chapter: 'Water',
        section: 'Rivers and seas',
        content:
          'Water in the classical tradition is read chiefly as fortune and movement: a calm sea for a smooth passage of affairs, a rough one for disturbance. A river is read as a course already set, and crossing one as a decision that cannot be reversed. Troubled water is associated with turbulence in the dreamer\u2019s circumstances rather than with water itself.',
        keywords: ['water', 'sea', 'river', 'crossing', 'fortune'],
        symbolSlugs: ['water', 'ocean', 'river', 'crossing', 'bridge', 'flood'],
      },
      {
        chapter: 'Buildings',
        section: 'Houses and doors',
        content:
          'A house is read as the dreamer\u2019s own condition, and its state is more informative than its appearance. A door is a means of access: an open door for a chance that is available, a locked one for an opportunity that is being withheld or that the dreamer has not yet permitted. A door that was not there before marks a change already underway.',
        keywords: ['house', 'door', 'access', 'opportunity', 'home'],
        symbolSlugs: ['house', 'door', 'key', 'window', 'room', 'childhood-home'],
      },
      {
        chapter: 'Animals',
        section: 'Serpents and dogs',
        content:
          'Serpents are read with deliberate ambiguity: they may indicate an enemy, an illness, or a source of unexpected benefit, and the interpreter is told to weigh the dreamer\u2019s fear against the dreamer\u2019s situation. Dogs are read as companions or guards, and a hostile dog as a person whose loyalty has turned.',
        keywords: ['snake', 'serpent', 'dog', 'enemy', 'companion'],
        symbolSlugs: ['snake', 'dog', 'cat', 'animal', 'bird'],
      },
      {
        chapter: 'Body',
        section: 'Teeth and hair',
        content:
          'Loss of teeth is discussed at length in the classical corpus and is usually connected with household members or with a change in the dreamer\u2019s standing rather than with the body. Cutting hair is read as a reduction of status or of confidence. The tradition is explicit that such readings are social, not medical.',
        keywords: ['teeth', 'hair', 'household', 'status'],
        symbolSlugs: ['teeth', 'hair', 'blood', 'body', 'naked'],
      },
      {
        chapter: 'Cautions',
        section: 'Against certainty',
        content:
          'The classical interpreters repeatedly warn against confident prediction. Outcomes depend on circumstance, and the same image may be read in opposite directions. This caution is the oldest continuous feature of the interpretive tradition, and it is the reason modern readings present possibilities rather than verdicts.',
        keywords: ['caution', 'uncertainty', 'prediction'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'Classical Arabic dream interpretation — thematic digest',
    author: 'Ibn Sīrīn tradition, RUYA digest',
    publicationYear: null,
    tradition: 'CLASSICAL_ARABIC',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of the classical Arabic interpretation tradition.',
    description:
      'Classical Arabic dream interpretation developed a large vocabulary of images read against the Qur\u2019anic and social world of the dreamer. It tends to favour favourable readings where an image permits it, and to treat the dreamer\u2019s own character as decisive.',
    chunks: [
      {
        chapter: 'Method',
        section: 'The dreamer\u2019s character',
        content:
          'In the classical Arabic tradition the interpreter weighs three things: the image itself, the dreamer\u2019s standing and conduct, and the time of night in which the dream occurred. A dream before dawn is treated differently from one in the early night. Character is considered the strongest single factor, because the same image in a truthful person and a deceitful one is read differently.',
        keywords: ['method', 'character', 'time of night', 'interpreter'],
        symbolSlugs: [],
      },
      {
        chapter: 'Water',
        section: 'Rain and wells',
        content:
          'Water is generally read as life, knowledge and provision. Rain, in particular, is a favourable image associated with mercy and relief, especially after a dry period. A well may indicate a source of knowledge or of support, and its condition describes the reliability of that source. Salt water is read less favourably than fresh.',
        keywords: ['rain', 'well', 'provision', 'mercy', 'water'],
        symbolSlugs: ['rain', 'water', 'flood', 'river', 'ocean'],
      },
      {
        chapter: 'Celestial',
        section: 'Moon and sun',
        content:
          'The moon is among the most favourable images in the tradition, associated with beauty, guidance and a person of standing — frequently a parent, a teacher or a ruler. The sun is read as greater authority still, and as clarity that cannot be avoided. A darkened sun is read as a disturbance in public or family affairs.',
        keywords: ['moon', 'sun', 'guidance', 'authority'],
        symbolSlugs: ['moon', 'sun', 'light', 'night', 'stars'],
      },
      {
        chapter: 'Animals',
        section: 'Serpents',
        content:
          'A serpent is usually read as an adversary, a rival or a hidden enmity, though a small and harmless one may indicate a person of little consequence. Killing a serpent is read as overcoming an opposition. The tradition advises attention to where the serpent came from, since that is read as the origin of the difficulty.',
        keywords: ['serpent', 'snake', 'enemy', 'rival'],
        symbolSlugs: ['snake', 'dog', 'animal', 'fear'],
      },
      {
        chapter: 'Objects',
        section: 'Gold and rings',
        content:
          'Gold is read as joy, provision or, in some contexts, as trial, since it is both desired and contested. A ring is read as a binding commitment and, because it is a closed circle, as continuity. Receiving a ring is generally favourable; losing one is read as a bond at risk.',
        keywords: ['gold', 'ring', 'commitment', 'provision'],
        symbolSlugs: ['gold', 'ring', 'money', 'wedding', 'crown'],
      },
      {
        chapter: 'Change',
        section: 'Death and endings',
        content:
          'The tradition reads dream death as a change of condition rather than a literal end — sometimes as long life, sometimes as a change of role or circumstance. The interpreters were careful to say that such images describe transformation in the dreamer\u2019s affairs, and they explicitly refused to read them as statements about anyone\u2019s lifespan.',
        keywords: ['death', 'change', 'transformation'],
        symbolSlugs: ['death', 'birth', 'funeral', 'grave'],
      },
      {
        chapter: 'Cautions',
        section: 'Not a verdict',
        content:
          'Classical authors warn that interpretation is a probabilistic craft. A reading may be plausible and still wrong, and the dreamer is advised not to act on a dream alone. This restraint is presented in the sources as part of the discipline rather than as a limitation.',
        keywords: ['caution', 'uncertainty', 'restraint'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'Archetypes and the unconscious — RUYA digest',
    author: 'C. G. Jung (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'JUNGIAN',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of Jungian dream theory.',
    description:
      'Jungian interpretation treats dream images as communications from parts of the psyche that are not under conscious control. It looks for recurring patterns (archetypes), for compensation of one-sided conscious attitudes, and for the process of integrating what has been rejected.',
    chunks: [
      {
        chapter: 'Method',
        section: 'Compensation',
        content:
          'A central Jungian claim is that dreams compensate: they supply what the conscious attitude lacks. A person being rigid in waking life may dream of water and dissolution; a person being chaotic may dream of architecture and order. This is why the interpreter asks what the dreamer\u2019s waking attitude has been, rather than reading the image in isolation.',
        keywords: ['compensation', 'method', 'attitude'],
        symbolSlugs: [],
      },
      {
        chapter: 'Water',
        section: 'The unconscious',
        content:
          'Water is the most frequent image of the unconscious. Its clarity and temperature describe the dreamer\u2019s relationship to material that is not yet conscious. Descending into water is associated with approaching what has been put aside; being unable to surface is associated with being overtaken by it. Still water is linked with the reflection that becomes possible in calm.',
        keywords: ['water', 'unconscious', 'depth', 'reflection'],
        symbolSlugs: ['water', 'ocean', 'river', 'mirror-lake', 'drowning', 'swimming'],
      },
      {
        chapter: 'The shadow',
        section: 'What has been disowned',
        content:
          'The shadow is the sum of the qualities a person has rejected in themselves. It appears in dreams as a stranger, a pursuer, a figure of the same sex, or as a reflection behaving independently. The Jungian aim is not to defeat the shadow but to recover the energy invested in disowning it.',
        keywords: ['shadow', 'stranger', 'pursuer', 'integration'],
        symbolSlugs: ['shadow', 'stranger', 'chased', 'mirror', 'darkness', 'mask'],
      },
      {
        chapter: 'The Self',
        section: 'Wholeness and its images',
        content:
          'Images of wholeness — a precious stone, a tree, a circle, a child, a mandala — are read as expressions of the Self: the organising centre of the psyche. Jung stressed that such images arrive slowly and cannot be manufactured, and that they mark a long process rather than a single insight.',
        keywords: ['self', 'wholeness', 'mandala', 'tree'],
        symbolSlugs: ['tree', 'gold', 'baby', 'ring', 'garden'],
      },
      {
        chapter: 'Thresholds',
        section: 'Doors, bridges and crossings',
        content:
          'Thresholds mark transitions between states of being. Jungian reading pays attention to whether the threshold is open, locked or absent, and to the dreamer\u2019s feeling at it. A locked door is a possibility the dreamer has not yet permitted; an open one is an invitation that may still be refused.',
        keywords: ['threshold', 'door', 'bridge', 'transition'],
        symbolSlugs: ['door', 'bridge', 'crossing', 'window', 'stairs', 'key'],
      },
      {
        chapter: 'Animals',
        section: 'Instinct',
        content:
          'Animals represent instinct that has not been translated into language. They are neither good nor bad; they become dangerous mainly when ignored. A snake is frequently read as instinctual energy or as something rejected that has therefore become threatening, and its shedding of skin as renewal.',
        keywords: ['animal', 'instinct', 'snake', 'renewal'],
        symbolSlugs: ['animal', 'snake', 'dog', 'cat', 'bird', 'fire'],
      },
      {
        chapter: 'Cautions',
        section: 'Not diagnosis',
        content:
          'Jung repeatedly warned against treating dream interpretation as diagnosis or prediction. An interpretation is a hypothesis offered to the dreamer, to be kept only if it produces recognition. If it does not resonate, it is set aside — the dreamer\u2019s response is itself part of the evidence.',
        keywords: ['caution', 'hypothesis', 'not diagnosis'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'The interpretation of dreams — RUYA digest',
    author: 'Sigmund Freud (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'FREUDIAN',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of psychoanalytic dream theory.',
    description:
      'The psychoanalytic tradition reads dreams as the disguised expression of wishes and conflicts that are difficult to hold in waking awareness. Its method attends to condensation, displacement and the day\u2019s residue.',
    chunks: [
      {
        chapter: 'Method',
        section: 'The day\u2019s residue',
        content:
          'Psychoanalytic interpretation begins with the previous day. Fragments of recent experience supply the raw material of the dream, which is then reworked around a concern that has not been consciously resolved. Asking what happened yesterday is therefore treated as a technical step, not small talk.',
        keywords: ['day residue', 'method', 'recent experience'],
        symbolSlugs: [],
      },
      {
        chapter: 'Mechanisms',
        section: 'Condensation and displacement',
        content:
          'Two mechanisms are central. Condensation combines several concerns into one image, so a single figure may carry the features of three people. Displacement moves emotional weight from what matters onto something incidental, which is why the most charged image in a dream is not always the most important one.',
        keywords: ['condensation', 'displacement', 'mechanism'],
        symbolSlugs: ['mask', 'stranger', 'face'],
      },
      {
        chapter: 'Figures',
        section: 'Parents and authority',
        content:
          'Early attachment figures are treated as templates that later relationships are fitted onto. A dream of a parent may therefore describe the dreamer\u2019s current relationship to authority rather than the parent as they are now. The tradition reads such figures as relational patterns rather than as literal presences.',
        keywords: ['parent', 'mother', 'father', 'authority'],
        symbolSlugs: ['mother', 'father', 'childhood-home', 'king'],
      },
      {
        chapter: 'Anxiety',
        section: 'Examination and exposure',
        content:
          'Anxiety dreams are read as the psyche managing a threat that cannot be discharged by action. The examination dream and the naked-in-public dream are treated as classic expressions of the fear of judgement, and they are noted to recur at precisely the moments when a person is being assessed in waking life.',
        keywords: ['anxiety', 'examination', 'exposure', 'judgement'],
        symbolSlugs: ['exam', 'school', 'naked', 'teeth', 'chased'],
      },
      {
        chapter: 'Cautions',
        section: 'Against reduction',
        content:
          'Later psychoanalytic writers criticised the tradition for reducing every image to a single hidden content. Contemporary practice treats symbolic readings as possibilities to be explored with the dreamer, not as a code to be applied mechanically — a caution RUYA follows.',
        keywords: ['caution', 'reduction', 'pluralism'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'Contemporary dream psychology — RUYA digest',
    author: 'Modern psychology (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'MODERN_PSYCHOLOGY',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of contemporary empirical dream research.',
    description:
      'Contemporary research treats dreaming as continuous with waking concerns, as rehearsal for threat, and as involved in memory consolidation. It is cautious about fixed symbol meanings and emphasises the dreamer\u2019s own associations.',
    chunks: [
      {
        chapter: 'Continuity',
        section: 'Dreams continue waking concerns',
        content:
          'The continuity hypothesis holds that dreams reflect the dreamer\u2019s ongoing concerns, relationships and preoccupations rather than an encrypted message. This predicts that dream content should track waking life closely, and research broadly supports it. It also predicts that changing waking life changes dream content, with a delay of days.',
        keywords: ['continuity', 'waking concerns', 'research'],
        symbolSlugs: [],
      },
      {
        chapter: 'Threat',
        section: 'Rehearsal of danger',
        content:
          'The threat-simulation account proposes that dreaming rehearses responses to danger, which would explain the high frequency of being chased, falling and losing teeth. On this reading the imagery is not a message but a process — which is why the same frightening image can recur without any new meaning attached.',
        keywords: ['threat', 'simulation', 'chased', 'falling'],
        symbolSlugs: ['chased', 'falling', 'teeth', 'war', 'fear', 'running'],
      },
      {
        chapter: 'Emotion',
        section: 'Emotional regulation',
        content:
          'Sleep, and particularly REM sleep, is implicated in the processing of emotional memory. Dreams that revisit difficult material may reflect that processing rather than a symbolic statement about it. This reading supports treating the emotional tone of a dream as primary information.',
        keywords: ['emotion', 'regulation', 'REM', 'memory'],
        symbolSlugs: ['drowning', 'flood', 'storm', 'sadness', 'fear'],
      },
      {
        chapter: 'Recurrence',
        section: 'Why dreams repeat',
        content:
          'Recurring dreams are associated with unresolved concerns that continue to be salient. Their repetition is generally read as persistence rather than as intensification, and they often stop once the underlying situation changes. Tracking recurrence over months is therefore more informative than interpreting a single instance.',
        keywords: ['recurring', 'repetition', 'unresolved'],
        symbolSlugs: [],
      },
      {
        chapter: 'Cautions',
        section: 'Symbols are not a codebook',
        content:
          'Empirical work finds little support for universal symbol meanings. The same image carries different associations for different people, and the dreamer\u2019s own response is the most reliable guide. This is the strongest argument for presenting interpretations as options rather than conclusions.',
        keywords: ['caution', 'no codebook', 'individual'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'Dreams in myth — RUYA digest',
    author: 'Comparative mythology (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'MYTHOLOGY',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of mythic motifs that recur in dreams.',
    description:
      'Myth supplies a store of recurring structures — descent, threshold, labyrinth, return — that dream imagery frequently resembles. These are read as shared cultural forms rather than as personal messages.',
    chunks: [
      {
        chapter: 'Descent',
        section: 'Going down and coming back',
        content:
          'The descent motif appears across cultures: a figure goes down into a cave, a sea or an underworld and returns changed. In dreams, descending stairs, sinking in water and entering cellars echo this structure. The essential feature is not the danger but the return, which is what makes the descent meaningful rather than merely frightening.',
        keywords: ['descent', 'underworld', 'return', 'cellar'],
        symbolSlugs: ['stairs', 'water', 'drowning', 'darkness', 'labyrinth'],
      },
      {
        chapter: 'Threshold',
        section: 'The guardian at the door',
        content:
          'Mythic thresholds are frequently guarded: a gate, a bridge, a river with a ferryman. The obstacle is structural rather than personal — it marks the point where an ordinary state ends. Dream thresholds read most naturally when attention is paid to whether the dreamer negotiates the boundary or is stopped by it.',
        keywords: ['threshold', 'guardian', 'bridge', 'gate'],
        symbolSlugs: ['door', 'bridge', 'crossing', 'key', 'river'],
      },
      {
        chapter: 'Labyrinth',
        section: 'Difficulty with a method',
        content:
          'The labyrinth joins a monster, a thread and a way out. What it describes is a problem that cannot be solved by speed, only by method and by holding on to something that connects the dreamer back to the entrance. This is a useful frame for dreams of confusing buildings and endless corridors.',
        keywords: ['labyrinth', 'maze', 'thread', 'method'],
        symbolSlugs: ['labyrinth', 'lost', 'stranger-place', 'corridor', 'running'],
      },
      {
        chapter: 'Water',
        section: 'Crossing and oblivion',
        content:
          'Rivers in myth mark the boundary that separates the living from what has ended. Crossing is irreversible and is often accompanied by a toll. This structure underlies many dreams of rivers, ferries and bridges where the dreamer hesitates at the edge.',
        keywords: ['river', 'crossing', 'boundary', 'oblivion'],
        symbolSlugs: ['river', 'bridge', 'crossing', 'water', 'death', 'boat'],
      },
      {
        chapter: 'Transformation',
        section: 'Metamorphosis',
        content:
          'Shape-changing is one of the oldest mythic devices, and it appears in dreams as a body that becomes something else, a familiar face that changes, or a landscape that will not hold still. Mythic readings treat the instability as the point: identity that is not fixed.',
        keywords: ['transformation', 'metamorphosis', 'changing'],
        symbolSlugs: ['mirror', 'face', 'mask', 'snake', 'animal'],
      },
    ],
  },

  {
    title: 'Cultural symbolism of colour, number and direction — RUYA digest',
    author: 'Cultural symbolism (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'CULTURAL',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of cross-cultural symbol systems.',
    description:
      'Colours, numbers and directions carry different weights in different cultures. Because these meanings are conventional rather than universal, RUYA presents them as cultural readings and asks the dreamer which system they recognise.',
    chunks: [
      {
        chapter: 'Colour',
        section: 'Black, white and gold',
        content:
          'Colour meanings are the least universal part of dream symbolism. In many European contexts black is associated with mourning, while in parts of the Arab world black can signal dignity and authority. White carries purity in some traditions and mourning in others. Gold is more consistently linked with value, durability and refinement, which is why it is read with the least caution.',
        keywords: ['colour', 'black', 'white', 'gold'],
        symbolSlugs: ['gold', 'light', 'darkness', 'night'],
      },
      {
        chapter: 'Number',
        section: 'Three, seven and forty',
        content:
          'Numbers in dreams are frequently structural. Three appears widely as a pattern of completion, seven carries associations of cycles and of the sacred week, and forty marks a completed period of testing or preparation in several Middle Eastern traditions. When a number appears in a dream, the useful question is usually what it is counting.',
        keywords: ['number', 'three', 'seven', 'forty'],
        symbolSlugs: ['clock', 'ring'],
      },
      {
        chapter: 'Direction',
        section: 'Left and right',
        content:
          'Direction carries moral weight in many cultures: the right associated with correctness and the left with the sinister in Latin-derived languages, while other traditions reverse the valuation. In dreams, the direction of movement — ascending, descending, left, right — is often more informative than the location.',
        keywords: ['direction', 'left', 'right', 'ascent'],
        symbolSlugs: ['stairs', 'mountain', 'climbing', 'road'],
      },
      {
        chapter: 'Objects',
        section: 'Mirrors and thresholds in folk practice',
        content:
          'Folk practice in many regions treats mirrors as dangerous at moments of transition, and thresholds as places where a person is exposed. Whatever their truth, these conventions shape what a dreamer feels at a mirror or in a doorway, and that feeling is the reliable part of the reading.',
        keywords: ['mirror', 'threshold', 'folk', 'custom'],
        symbolSlugs: ['mirror', 'door', 'window', 'bridge'],
      },
      {
        chapter: 'Cautions',
        section: 'Conventional, not universal',
        content:
          'Cultural meanings are conventions and vary between communities. Presenting one as universal is a common error in dream dictionaries. RUYA names the culture a reading comes from so the dreamer can judge whether it applies to them.',
        keywords: ['caution', 'convention', 'cultural variation'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'Religious symbolism of light, water and the garden — RUYA digest',
    author: 'Comparative religion (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'RELIGIOUS',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of religious symbolism.',
    description:
      'Religious traditions supply some of the most durable dream images: light as guidance, water as life and purification, the garden as origin and abundance. RUYA presents these as religious readings rather than as claims about the dreamer\u2019s faith.',
    chunks: [
      {
        chapter: 'Light',
        section: 'Guidance and presence',
        content:
          'Light is the standard image of guidance and of the sacred across the Abrahamic traditions. A light in a dark place is read as reassurance and orientation rather than as information. The imagery of a lamp that must be tended appears widely and is associated with attention that has to be maintained.',
        keywords: ['light', 'lamp', 'guidance', 'presence'],
        symbolSlugs: ['light', 'sun', 'fire', 'prayer', 'angel'],
      },
      {
        chapter: 'Water',
        section: 'Life, mercy and purification',
        content:
          'Water carries life, mercy and purification. Rain after drought is read as relief; a spring is read as a source that does not depend on the dreamer\u2019s effort. Washing is associated with the removal of what has accumulated, and is frequently read as a wish for a clean beginning rather than as a reference to the body.',
        keywords: ['water', 'rain', 'spring', 'purification'],
        symbolSlugs: ['water', 'rain', 'river', 'swimming'],
      },
      {
        chapter: 'Garden',
        section: 'Origin and abundance',
        content:
          'The garden is a place of origin, abundance and testing. It is ordered space inside a wilder world, which is why it is read alongside both nurture and temptation. In dreams, a garden in good condition frequently accompanies a sense of being provided for; an overgrown one is read as neglect rather than punishment.',
        keywords: ['garden', 'abundance', 'origin', 'temptation'],
        symbolSlugs: ['garden', 'tree', 'food', 'house'],
      },
      {
        chapter: 'Messengers',
        section: 'Angels and voices',
        content:
          'Messenger figures deliver something the dreamer has not generated themselves. In religious reading they are treated as images of being addressed, and the emphasis falls on the content of the message and the dreamer\u2019s response rather than on the figure\u2019s appearance.',
        keywords: ['angel', 'messenger', 'voice', 'message'],
        symbolSlugs: ['angel', 'letter', 'phone', 'light', 'prayer'],
      },
      {
        chapter: 'Cautions',
        section: 'Not a claim about belief',
        content:
          'Presenting a religious reading is not a claim about the dreamer\u2019s faith or about the will of any power. RUYA offers these readings as traditions a dreamer may or may not recognise, and never as authoritative statements.',
        keywords: ['caution', 'belief', 'respect'],
        symbolSlugs: [],
      },
    ],
  },

  {
    title: 'Sleep, memory and dreaming — RUYA digest',
    author: 'Sleep science (tradition), RUYA digest',
    publicationYear: null,
    tradition: 'NEUROSCIENCE',
    language: 'en',
    copyrightStatus: 'ORIGINAL_SUMMARY',
    license: 'Original summary written for RUYA.',
    source: 'Thematic digest of sleep and memory research.',
    description:
      'Dream recall depends heavily on when a person wakes and how quickly they record what they remember. This document grounds RUYA\u2019s practical guidance and its refusal to treat dream imagery as a medical signal.',
    chunks: [
      {
        chapter: 'Recall',
        section: 'Why dreams vanish',
        content:
          'Dream recall falls away quickly after waking, and recall is highest when a person wakes directly from REM sleep. This is why recording immediately, or using a reminder soon after waking, materially changes how much is remembered. It also explains why some nights yield nothing: absence of recall is not absence of dreaming.',
        keywords: ['recall', 'REM', 'waking', 'memory'],
        symbolSlugs: [],
      },
      {
        chapter: 'Memory',
        section: 'Consolidation',
        content:
          'Sleep is involved in consolidating memory, and dreaming is thought to accompany some of that work. Material from the previous days is frequently recombined, which is why the day\u2019s residue appears so often. This supports reading recent dreams against recent waking experience before reaching for symbolic meanings.',
        keywords: ['memory', 'consolidation', 'day residue'],
        symbolSlugs: [],
      },
      {
        chapter: 'Health',
        section: 'What dreams do not show',
        content:
          'There is no reliable evidence that dream imagery diagnoses illness, predicts death or detects infidelity. Presenting such readings would be both unsupported and harmful. Persistent nightmares or disturbed sleep are reasons to speak with a qualified professional — a practical step, not an interpretation.',
        keywords: ['health', 'diagnosis', 'nightmares', 'professional'],
        symbolSlugs: ['death', 'hospital', 'nightmare', 'teeth', 'blood'],
      },
      {
        chapter: 'Practice',
        section: 'Journaling that works',
        content:
          'Effective dream journalling is immediate, brief and non-judgemental. Recording fragments without editing improves recall over weeks, and a consistent wake time improves it further. Interpretation is more useful once a body of entries exists, because recurrence is visible only across records.',
        keywords: ['journaling', 'practice', 'recall', 'consistency'],
        symbolSlugs: [],
      },
    ],
  },
];

export default SEED_REFERENCE_DOCUMENTS;
