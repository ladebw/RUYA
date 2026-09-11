import type { SymbolCategory, Tradition } from '@prisma/client';

/**
 * RUYA's curated symbol taxonomy.
 *
 * Every entry is an original summary written for RUYA; no copyrighted text is
 * reproduced. Meanings are attributed to the tradition they come from so the
 * UI can present them as perspectives rather than facts.
 *
 * Aliases include English, French and Arabic terms so extraction works in all
 * three supported languages.
 */

export interface SeedSymbolMeaning {
  tradition: Tradition;
  meaning: string;
  positiveThemes: string[];
  negativeThemes: string[];
  contextRules: string[];
}

export interface SeedSymbol {
  slug: string;
  canonicalName: string;
  category: SymbolCategory;
  description: string;
  aliases: string[];
  languages: string[];
  relatedSymbols: string[];
  meanings: SeedSymbolMeaning[];
}

export const SEED_SYMBOLS: SeedSymbol[] = [
  {
    slug: 'water',
    canonicalName: 'Water',
    category: 'WATER',
    description:
      'Water is among the most widely attested dream symbols. It is usually read as the emotional and instinctual life: how a person is moving through feeling rather than thought.',
    aliases: ['water', 'eau', 'ماء', 'الماء', 'waters', 'liquid'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['ocean', 'river', 'rain', 'flood', 'swimming'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'From a Jungian perspective, water is the most common image of the unconscious itself. Its clarity, depth and temperature describe the dreamer\u2019s relationship to material that is not fully conscious yet.',
        positiveThemes: ['emotional depth', 'renewal', 'intuition'],
        negativeThemes: ['being overwhelmed', 'unbearable feeling'],
        contextRules: [
          'Calm, clear water tends to be read as emotional steadiness.',
          'Turbid, rising or fast water often accompanies anxiety in the dream.',
        ],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'In classical Arabic dream literature, water is generally associated with life, knowledge and provision. Its state matters more than its presence: still water suggests settled affairs, while troubled water suggests disturbance.',
        positiveThemes: ['life', 'knowledge', 'provision'],
        negativeThemes: ['confusion', 'loss'],
        contextRules: ['Fresh water and salt water are traditionally read differently.'],
      },
      {
        tradition: 'GENERAL',
        meaning:
          'Across many traditions water marks a boundary or a transition \u2014 something that must be crossed, entered or drunk.',
        positiveThemes: ['transition', 'cleansing'],
        negativeThemes: ['uncertainty'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'ocean',
    canonicalName: 'Ocean',
    category: 'WATER',
    description:
      'The ocean carries the vast and impersonal side of feeling: scale, distance, and the sense of something larger than the dreamer.',
    aliases: ['ocean', 'sea', 'océan', 'mer', 'محيط', 'بحر', 'seas'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['water', 'wave', 'ship', 'island'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Often associated with the collective unconscious \u2014 feeling that belongs to everyone and to no one in particular. Standing before it can describe awe or dissolution of the personal self.',
        positiveThemes: ['awe', 'expansiveness', 'connection'],
        negativeThemes: ['insignificance', 'dissolution'],
        contextRules: ['The dreamer\u2019s distance from the water usually matters.'],
      },
      {
        tradition: 'MYTHOLOGY',
        meaning:
          'In myth the ocean is frequently a place of journey and ordeal: a surface crossed, and a depth that hides what has been lost or thrown away.',
        positiveThemes: ['journey', 'quest'],
        negativeThemes: ['loss', 'exile'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'door',
    canonicalName: 'Door',
    category: 'BUILDINGS',
    description:
      'A door is a threshold: the point at which a decision becomes irreversible. Its state \u2014 open, locked, absent \u2014 usually carries the meaning.',
    aliases: ['door', 'doors', 'porte', 'portes', 'باب', 'الباب', 'doorway', 'gate', 'gateway'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['house', 'key', 'window', 'corridor'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Thresholds mark transitions between states of being. A locked door is a possibility the dreamer has not yet permitted themselves; an open one is an invitation that may still be refused.',
        positiveThemes: ['opportunity', 'initiation'],
        negativeThemes: ['exclusion', 'being stuck'],
        contextRules: [
          'The emotions at the door matter more than the door itself.',
          'A door that was not there before often accompanies change.',
        ],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical readings treat doors as openings into circumstance: a door may stand for a means of access, an opportunity, or a person through whom matters are resolved.',
        positiveThemes: ['access', 'opportunity'],
        negativeThemes: ['obstruction'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'house',
    canonicalName: 'House',
    category: 'BUILDINGS',
    description:
      'Houses in dreams commonly stand for the self, the family, or the structure of a life. Familiar rooms, unknown rooms and structural damage each say something different.',
    aliases: ['house', 'home', 'maison', 'بيت', 'البيت', 'منزل', 'building', 'apartment', 'flat'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['room', 'door', 'window', 'stairs', 'childhood-home'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'A frequent image of the psyche itself. Upper floors tend to be associated with thought and aspiration, cellars with what has been stored away or forgotten.',
        positiveThemes: ['self-understanding', 'belonging'],
        negativeThemes: ['neglect', 'disrepair'],
        contextRules: [
          'A house that is not quite yours frequently accompanies questions of identity or belonging.',
        ],
      },
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Contemporary work often reads the house as a model of the dreamer\u2019s sense of security \u2014 the condition of the building tracking the condition of daily life.',
        positiveThemes: ['security', 'stability'],
        negativeThemes: ['insecurity', 'neglect'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'snake',
    canonicalName: 'Snake',
    category: 'ANIMALS',
    description:
      'Snakes carry unusually polarised associations: danger and healing, deception and renewal. Which reading fits usually depends on the dreamer\u2019s feeling and cultural background.',
    aliases: ['snake', 'serpent', 'snakes', 'أفعى', 'ثعبان', 'حية', 'couleuvre', 'viper'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['fear', 'medicine', 'garden', 'transformation'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Often read as instinctual energy or as something in the personality that has been rejected and has therefore become threatening. Shedding skin is strongly associated with renewal.',
        positiveThemes: ['transformation', 'vitality', 'healing'],
        negativeThemes: ['fear', 'betrayal', 'repressed impulse'],
        contextRules: ['A snake that is calm or observed tends to read differently from one that strikes.'],
      },
      {
        tradition: 'FOLKLORE',
        meaning:
          'In folklore the snake is frequently a guardian of hidden knowledge, and simultaneously a figure of deceit \u2014 an ambiguity that is itself the point.',
        positiveThemes: ['hidden knowledge'],
        negativeThemes: ['deceit', 'danger'],
        contextRules: [],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical Arabic readings often treat the snake as an adversary or a rival, though a harmless snake may indicate a person of little consequence.',
        positiveThemes: ['caution'],
        negativeThemes: ['enmity'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'cat',
    canonicalName: 'Cat',
    category: 'ANIMALS',
    description:
      'Cats are associated with independence, quiet observation and a kind of intimacy that is offered on the animal\u2019s own terms.',
    aliases: ['cat', 'cats', 'kitten', 'chat', 'chaton', 'قطة', 'قط', 'هرة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['dog', 'animal', 'home'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently linked to the anima or to a receptive, self-possessed aspect of the personality \u2014 something that approaches only when it chooses.',
        positiveThemes: ['independence', 'intuition', 'grace'],
        negativeThemes: ['aloofness', 'distrust'],
        contextRules: [],
      },
      {
        tradition: 'FOLKLORE',
        meaning:
          'European folklore gives cats a double character: household protector and uncanny presence. That ambivalence usually survives into dreams.',
        positiveThemes: ['protection', 'mystery'],
        negativeThemes: ['ill omen', 'suspicion'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'dog',
    canonicalName: 'Dog',
    category: 'ANIMALS',
    description:
      'Dogs usually stand for loyalty, companionship and instinct that has been socialised \u2014 the part of a person that is faithful and that also warns.',
    aliases: ['dog', 'dogs', 'puppy', 'chien', 'كلب', 'كلاب', 'جراء'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['cat', 'friend', 'guardian'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'A companionable animal, often read as the instinctual self in a workable relationship with the conscious personality. An aggressive dog may suggest instinct that feels dangerous.',
        positiveThemes: ['loyalty', 'protection', 'friendship'],
        negativeThemes: ['aggression', 'betrayal'],
        contextRules: ['Whether the dog knows the dreamer is usually significant.'],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical readings often associate the dog with a guard, a companion, or a hostile presence depending on its behaviour and the dreamer\u2019s standing.',
        positiveThemes: ['vigilance'],
        negativeThemes: ['hostility'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'bird',
    canonicalName: 'Bird',
    category: 'ANIMALS',
    description:
      'Birds are images of thought, message and freedom of movement \u2014 the capacity to leave the ground.',
    aliases: ['bird', 'birds', 'oiseau', 'oiseaux', 'طائر', 'طيور', 'عصفور'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['flying', 'sky', 'cage', 'feather'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently linked to thoughts and to the movement of the mind. A caged bird often accompanies a sense of constraint in expression.',
        positiveThemes: ['freedom', 'insight', 'hope'],
        negativeThemes: ['confinement', 'lost opportunity'],
        contextRules: [],
      },
      {
        tradition: 'RELIGIOUS',
        meaning:
          'In several religious traditions birds carry messages, or stand for the soul itself. Their appearance often accompanies a sense of being addressed.',
        positiveThemes: ['revelation', 'soul'],
        negativeThemes: ['foreboding'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'flying',
    canonicalName: 'Flying',
    category: 'ACTIONS',
    description:
      'Flying is one of the most reported dream experiences. It usually involves a change in the dreamer\u2019s relationship to control and perspective.',
    aliases: ['flying', 'fly', 'flight', 'voler', 'vol', 'طيران', 'يطير', 'أطير', 'floating', 'soaring'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['bird', 'falling', 'sky', 'wind'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Often read as transcendence: a vantage point above the situation rather than inside it. Difficulty staying aloft may mirror difficulty sustaining a new perspective.',
        positiveThemes: ['freedom', 'perspective', 'mastery'],
        negativeThemes: ['escape', 'instability'],
        contextRules: ['Effortless flying and struggling to fly are commonly contrasted.'],
      },
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Contemporary accounts frequently relate flying to confidence and to the relief of constraints, and note its prevalence during periods of change.',
        positiveThemes: ['confidence', 'release'],
        negativeThemes: ['avoidance'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'falling',
    canonicalName: 'Falling',
    category: 'ACTIONS',
    description:
      'Falling typically involves loss of control, ground that is no longer reliable, and a sudden return to wakefulness.',
    aliases: ['falling', 'fall', 'tomber', 'chute', 'سقوط', 'يسقط', 'أقع'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['flying', 'height', 'cliff', 'fear'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Commonly associated with insecurity, loss of footing, or a situation in waking life where control is genuinely limited.',
        positiveThemes: ['letting go'],
        negativeThemes: ['insecurity', 'loss of control'],
        contextRules: [],
      },
      {
        tradition: 'JUNGIAN',
        meaning:
          'May describe the collapse of a position the dreamer has been holding \u2014 an inflation deflating, or a support being withdrawn.',
        positiveThemes: ['humility'],
        negativeThemes: ['collapse', 'failure'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'death',
    canonicalName: 'Death',
    category: 'DEATH',
    description:
      'Dream death is rarely read literally. It far more often marks an ending, a change of state, or the closing of one part of a life.',
    aliases: ['death', 'dying', 'died', 'dead', 'mort', 'mourir', 'موت', 'الموت', 'يموت', 'وفاة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['funeral', 'grave', 'birth', 'transformation'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'A classic image of transformation: something must end for something else to take its place. The dream death of a person often accompanies a change in the relationship to them.',
        positiveThemes: ['transformation', 'renewal', 'closure'],
        negativeThemes: ['grief', 'loss'],
        contextRules: [
          'The dreamer\u2019s feeling in the dream is usually the most reliable guide to whether this reads as loss or as release.',
        ],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical interpreters read dream death as change of condition rather than literal end \u2014 sometimes long life, sometimes a change in circumstance or role.',
        positiveThemes: ['change of state', 'longevity'],
        negativeThemes: ['upheaval'],
        contextRules: [],
      },
      {
        tradition: 'GENERAL',
        meaning:
          'RUYA never treats dream imagery as evidence about anyone\u2019s health or lifespan. Imagery of death is treated as symbolic material only.',
        positiveThemes: [],
        negativeThemes: [],
        contextRules: ['Never interpreted as a prediction about real death or illness.'],
      },
    ],
  },
  {
    slug: 'birth',
    canonicalName: 'Birth',
    category: 'BIRTH',
    description:
      'Birth in dreams is associated with beginnings, creative work, and the arrival of something that requires care.',
    aliases: ['birth', 'born', 'baby', 'pregnant', 'naissance', 'accouchement', 'ولادة', 'مولود', 'حمل'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['baby', 'death', 'creation', 'mother'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently linked to creative or psychological emergence \u2014 a new attitude or work that is not yet able to look after itself.',
        positiveThemes: ['creation', 'renewal', 'hope'],
        negativeThemes: ['vulnerability', 'burden'],
        contextRules: [],
      },
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Often accompanies a project, a role change, or a new responsibility that is still fragile.',
        positiveThemes: ['growth'],
        negativeThemes: ['anxiety about responsibility'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'baby',
    canonicalName: 'Baby',
    category: 'PEOPLE',
    description:
      'A baby usually represents something new and undefended that needs attention \u2014 a project, a feeling, or a part of the self.',
    aliases: ['baby', 'infant', 'newborn', 'bébé', 'nourrisson', 'طفل', 'رضيع', 'مولود'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['birth', 'mother', 'child', 'care'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The divine child: a new possibility in the psyche that must be protected while it is small. Often appears when something genuinely new is beginning.',
        positiveThemes: ['new beginning', 'potential'],
        negativeThemes: ['helplessness', 'neglect'],
        contextRules: ['How the dreamer treats the baby is usually the significant detail.'],
      },
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently linked to a real or imagined responsibility the dreamer is carrying.',
        positiveThemes: ['care'],
        negativeThemes: ['feeling unprepared'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'mother',
    canonicalName: 'Mother',
    category: 'PEOPLE',
    description:
      'The mother figure in dreams may be the actual mother, or a broader image of care, origin and the conditions a person grew up inside.',
    aliases: ['mother', 'mom', 'mum', 'mère', 'maman', 'أم', 'الأم', 'والدة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['father', 'baby', 'house', 'childhood-home'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The mother archetype covers nurture, origin and also containment that can become restriction. Its dream form is often more about the dreamer\u2019s inner relation to care than about the real person.',
        positiveThemes: ['nurture', 'belonging', 'origin'],
        negativeThemes: ['dependence', 'control'],
        contextRules: [],
      },
      {
        tradition: 'FREUDIAN',
        meaning:
          'Classical psychoanalysis reads the mother as the first object of attachment, and dream appearances as connected to early relational patterns.',
        positiveThemes: ['attachment'],
        negativeThemes: ['unresolved dependency'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'father',
    canonicalName: 'Father',
    category: 'PEOPLE',
    description:
      'The father figure tends to carry authority, structure, expectation and the standards a person measures themselves against.',
    aliases: ['father', 'dad', 'père', 'papa', 'أب', 'الأب', 'والد'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['mother', 'authority', 'work'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Associated with order, law and the principle of structure \u2014 and with whatever the dreamer experiences as judging or authorising.',
        positiveThemes: ['structure', 'guidance', 'protection'],
        negativeThemes: ['judgement', 'pressure'],
        contextRules: [],
      },
      {
        tradition: 'FREUDIAN',
        meaning:
          'Read as a figure of authority and prohibition, and as a site of rivalry or identification.',
        positiveThemes: ['identification'],
        negativeThemes: ['conflict', 'guilt'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'childhood-home',
    canonicalName: 'Childhood home',
    category: 'PLACES',
    description:
      'The childhood home often appears when early patterns are being re-examined, or when present circumstances echo an old one.',
    aliases: ['childhood home', 'old house', 'maison d\u2019enfance', 'بيت الطفولة', 'بيت العائلة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['house', 'mother', 'father', 'stairs'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Frequently accompanies a return to familiar dynamics under new pressure \u2014 a present situation being processed through an earlier template.',
        positiveThemes: ['grounding', 'continuity'],
        negativeThemes: ['regression', 'old pattern'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'storm',
    canonicalName: 'Storm',
    category: 'WEATHER',
    description:
      'Storms externalise conflict: pressure that has built up and must discharge.',
    aliases: ['storm', 'thunder', 'lightning', 'tempête', 'orage', 'عاصفة', 'رعد', 'برق'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['rain', 'wind', 'fear', 'anger'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Usually read as emotional weather: tension, anger or upheaval that has not yet been expressed.',
        positiveThemes: ['release', 'clearing'],
        negativeThemes: ['turmoil', 'conflict'],
        contextRules: ['What happens after the storm often matters as much as the storm.'],
      },
    ],
  },
  {
    slug: 'river',
    canonicalName: 'River',
    category: 'NATURE',
    description:
      'A river is movement that cannot be stopped, and a course that is already set.',
    aliases: ['river', 'stream', 'rivière', 'fleuve', 'نهر', 'النهر', 'stream'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['water', 'bridge', 'ocean', 'crossing'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The flow of psychic life: direction, current and the question of whether the dreamer swims with it or against it.',
        positiveThemes: ['flow', 'direction'],
        negativeThemes: ['being carried away'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'rain',
    canonicalName: 'Rain',
    category: 'WEATHER',
    description:
      'Rain is usually associated with release, sadness, or needed nourishment depending on how it feels in the dream.',
    aliases: ['rain', 'rainfall', 'pluie', 'مطر', 'المطر', 'أمطار'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['storm', 'water', 'clouds', 'weather'],
    meanings: [
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'In classical Arabic readings rain is generally a favourable image of provision, mercy and relief, particularly after drought.',
        positiveThemes: ['provision', 'relief', 'mercy'],
        negativeThemes: ['sadness'],
        contextRules: ['Gentle rain and destructive rain are read differently.'],
      },
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Commonly connected with sadness that is being allowed to happen rather than held back.',
        positiveThemes: ['release', 'cleansing'],
        negativeThemes: ['grief', 'low mood'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'fire',
    canonicalName: 'Fire',
    category: 'NATURE',
    description:
      'Fire transforms whatever it touches. It reads as passion, purification, anger or destruction according to its scale and containment.',
    aliases: ['fire', 'flames', 'burning', 'feu', 'flamme', 'نار', 'النار', 'حريق', 'لهب'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['smoke', 'ash', 'anger', 'light'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently associated with transformative energy, and with affects such as anger or desire that are powerful and difficult to hold.',
        positiveThemes: ['passion', 'purification', 'energy'],
        negativeThemes: ['destruction', 'rage', 'loss of control'],
        contextRules: ['Contained fire tends to read very differently from fire that has spread.'],
      },
      {
        tradition: 'RELIGIOUS',
        meaning:
          'Across religious traditions fire marks presence, judgement and refinement \u2014 heat that separates what is essential from what is not.',
        positiveThemes: ['refinement', 'presence'],
        negativeThemes: ['judgement'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'moon',
    canonicalName: 'Moon',
    category: 'CELESTIAL',
    description:
      'The moon carries cycles, reflection and what is visible only indirectly. It is strongly associated with the inner and nocturnal life.',
    aliases: ['moon', 'lune', 'قمر', 'القمر', 'moonlight', 'crescent'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['sun', 'night', 'stars', 'tide'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Classically feminine and lunar: receptive, cyclical, indirect. Often appears alongside the recognition of something previously unnoticed.',
        positiveThemes: ['intuition', 'cycles', 'reflection'],
        negativeThemes: ['illusion', 'moodiness'],
        contextRules: [],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'In classical Arabic literature the moon is a favourable image, frequently associated with beauty, guidance and a person of standing.',
        positiveThemes: ['guidance', 'beauty', 'honour'],
        negativeThemes: [],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'sun',
    canonicalName: 'Sun',
    category: 'CELESTIAL',
    description:
      'The sun is clarity, vitality and exposure. It can warm or it can burn.',
    aliases: ['sun', 'sunlight', 'soleil', 'شمس', 'الشمس', 'sunrise', 'sunset'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['moon', 'light', 'day', 'warmth'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Often associated with consciousness, vitality and the clarifying light of awareness \u2014 and with whatever becomes unavoidable once it is lit.',
        positiveThemes: ['clarity', 'vitality', 'awareness'],
        negativeThemes: ['exposure', 'burnout'],
        contextRules: [],
      },
      {
        tradition: 'MYTHOLOGY',
        meaning:
          'Solar figures in myth are frequently lawgivers, witnesses and travellers who see everything and can overlook what is close to them.',
        positiveThemes: ['insight'],
        negativeThemes: ['hubris'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'night',
    canonicalName: 'Night',
    category: 'NATURE',
    description:
      'Night sets the conditions for the dream itself: reduced visibility, heightened feeling, and permission for what daylight discourages.',
    aliases: ['night', 'nighttime', 'nuit', 'ليل', 'الليل', 'midnight'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['moon', 'darkness', 'sleep', 'stars'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Associated with the unconscious, with rest, and with the parts of experience that only become visible when the day\u2019s demands stop.',
        positiveThemes: ['rest', 'depth'],
        negativeThemes: ['fear', 'isolation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'darkness',
    canonicalName: 'Darkness',
    category: 'NATURE',
    description:
      'Darkness removes information. Dreams of darkness usually concern what is not yet known or not yet faced.',
    aliases: ['darkness', 'dark', 'black', 'obscurité', 'noir', 'ظلام', 'الظلام', 'عتمة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['night', 'light', 'blindness', 'fear'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently the condition of the unknown rather than a threat in itself \u2014 material that has not yet been illuminated by attention.',
        positiveThemes: ['potential', 'rest'],
        negativeThemes: ['fear', 'uncertainty', 'isolation'],
        contextRules: ['Whether the dreamer moves in the dark is usually the key detail.'],
      },
    ],
  },
  {
    slug: 'light',
    canonicalName: 'Light',
    category: 'NATURE',
    description:
      'Light is understanding, safety and orientation \u2014 the ability to see where one is.',
    aliases: ['light', 'lamp', 'lumière', 'lampe', 'نور', 'النور', 'ضوء', 'مصباح'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['sun', 'darkness', 'fire', 'window'],
    meanings: [
      {
        tradition: 'RELIGIOUS',
        meaning:
          'In many traditions light is the standard image of guidance and of what is holy. A light in a dark place often accompanies reassurance.',
        positiveThemes: ['guidance', 'hope', 'safety'],
        negativeThemes: [],
        contextRules: [],
      },
      {
        tradition: 'GENERAL',
        meaning: 'Commonly read as understanding arriving where there was confusion.',
        positiveThemes: ['clarity'],
        negativeThemes: [],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'road',
    canonicalName: 'Road',
    category: 'TRAVEL',
    description:
      'A road is a course of action already in motion. Junctions, dead ends and wrong turns carry the meaning.',
    aliases: ['road', 'path', 'journey', 'route', 'chemin', 'route', 'طريق', 'الطريق', 'سبيل'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['travel', 'car', 'journey', 'map'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The road is a life course. A crossroads is a decision; a road that disappears is a plan without a next step.',
        positiveThemes: ['direction', 'progress'],
        negativeThemes: ['being lost', 'indecision'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'travel',
    canonicalName: 'Travel',
    category: 'TRAVEL',
    description:
      'Travel dreams describe movement through life circumstances: departure, transit, and arrival.',
    aliases: ['travel', 'travelling', 'voyage', 'voyager', 'سفر', 'السفر', 'يسافر', 'رحلة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['road', 'car', 'train', 'plane', 'suitcase'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Often accompanies a real transition \u2014 a move, a new role, or a period of uncertainty about destination.',
        positiveThemes: ['progress', 'exploration'],
        negativeThemes: ['displacement', 'anxiety'],
        contextRules: ['Whether the dreamer packed, or is ready, is frequently significant.'],
      },
    ],
  },
  {
    slug: 'car',
    canonicalName: 'Car',
    category: 'TRANSPORTATION',
    description:
      'A car is personal agency in motion. Who is driving, and whether the brakes work, is usually the point.',
    aliases: ['car', 'driving', 'voiture', 'conduire', 'سيارة', 'السيارة', 'يقود'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['road', 'travel', 'brake', 'passenger'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Commonly read as the dreamer\u2019s control over the direction of their life. Being a passenger may describe a situation where decisions are being made by someone else.',
        positiveThemes: ['agency', 'direction'],
        negativeThemes: ['loss of control', 'passivity'],
        contextRules: ['Brakes that fail are a frequent image of feeling unable to stop.'],
      },
    ],
  },
  {
    slug: 'train',
    canonicalName: 'Train',
    category: 'TRANSPORTATION',
    description:
      'Trains move on fixed lines. They often appear when a course feels set and cannot easily be changed.',
    aliases: ['train', 'railway', 'train', 'gare', 'قطار', 'القطار', 'سكة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['car', 'travel', 'station', 'road'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently associated with momentum that is not easily interrupted \u2014 a commitment, a career path, or a sequence already begun.',
        positiveThemes: ['momentum'],
        negativeThemes: ['feeling trapped on a track'],
        contextRules: ['Missing a train is a common image of fearing a missed chance.'],
      },
    ],
  },
  {
    slug: 'plane',
    canonicalName: 'Aeroplane',
    category: 'TRANSPORTATION',
    description:
      'Flight in a machine combines travel with altitude: ambition, distance and departure from the familiar.',
    aliases: ['plane', 'airplane', 'aeroplane', 'avion', 'طائرة', 'الطائرة', 'flying'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['travel', 'flying', 'airport', 'height'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Often accompanies a significant departure or an ambition that requires leaving something behind.',
        positiveThemes: ['ambition', 'perspective'],
        negativeThemes: ['fear of leaving', 'loss of control'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'stairs',
    canonicalName: 'Stairs',
    category: 'BUILDINGS',
    description:
      'Stairs are deliberate movement between levels \u2014 effort applied to a change of position.',
    aliases: ['stairs', 'staircase', 'steps', 'escalier', 'درج', 'الدرج', 'سلالم'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['house', 'climbing', 'basement', 'height'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Descending is frequently associated with approaching what has been put away; ascending with effort toward a wider view.',
        positiveThemes: ['progress', 'insight'],
        negativeThemes: ['exhaustion', 'avoidance'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'key',
    canonicalName: 'Key',
    category: 'OBJECTS',
    description:
      'A key is access that has been granted \u2014 or withheld, when it cannot be found.',
    aliases: ['key', 'keys', 'clé', 'clef', 'مفتاح', 'المفتاح', 'مفاتيح'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['door', 'lock', 'secret'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly read as a means of resolution: understanding, permission, or a person who can open a situation.',
        positiveThemes: ['solution', 'access', 'understanding'],
        negativeThemes: ['exclusion'],
        contextRules: ['A lost key is among the most common images of feeling unable to proceed.'],
      },
    ],
  },
  {
    slug: 'window',
    canonicalName: 'Window',
    category: 'BUILDINGS',
    description:
      'A window allows seeing without entering: awareness at a distance.',
    aliases: ['window', 'fenêtre', 'نافذة', 'الشباك', 'نوافذ'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['house', 'door', 'view', 'glass'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently connected with perspective and with watching something the dreamer is not part of.',
        positiveThemes: ['perspective', 'anticipation'],
        negativeThemes: ['exclusion', 'separation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'mirror',
    canonicalName: 'Mirror',
    category: 'OBJECTS',
    description:
      'Mirrors raise questions of identity, self-image and how a person appears to themselves.',
    aliases: ['mirror', 'reflection', 'miroir', 'مرآة', 'المرآة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['face', 'identity', 'window', 'water'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The mirror is the encounter with the self-image \u2014 and, in the Jungian reading, with the shadow when the reflection is not what was expected.',
        positiveThemes: ['self-knowledge'],
        negativeThemes: ['self-criticism', 'disowning'],
        contextRules: ['A reflection that behaves independently is a classic shadow motif.'],
      },
    ],
  },
  {
    slug: 'teeth',
    canonicalName: 'Teeth',
    category: 'BODY',
    description:
      'Teeth dreams are among the most commonly reported. They cluster around confidence, speech and how a person believes they are seen.',
    aliases: ['teeth', 'tooth', 'dents', 'dent', 'أسنان', 'الأسنان', 'سن', 'ضرس'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['mouth', 'face', 'body', 'fear'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Frequently associated with anxiety about appearance, about speaking, or about losing a capacity that feels essential.',
        positiveThemes: ['self-care'],
        negativeThemes: ['anxiety', 'loss of confidence', 'embarrassment'],
        contextRules: [
          'RUYA never reads this imagery as evidence about dental or physical health.',
        ],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical readings often connect teeth with household members or with the strength of one\u2019s position, and note that losing them may indicate a change in circumstance rather than harm.',
        positiveThemes: ['family'],
        negativeThemes: ['change', 'loss'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'blood',
    canonicalName: 'Blood',
    category: 'BODY',
    description:
      'Blood is vitality, kinship and cost. It marks what is alive and what has been spent.',
    aliases: ['blood', 'bleeding', 'sang', 'saigner', 'دم', 'الدم', 'نزيف'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['body', 'wound', 'life', 'family'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly connected with life-force, with family ties, or with the felt cost of something.',
        positiveThemes: ['vitality', 'kinship'],
        negativeThemes: ['injury', 'sacrifice', 'fear'],
        contextRules: [
          'RUYA never interprets blood imagery as a medical sign. If a dream is distressing, that is a reason for care, not diagnosis.',
        ],
      },
    ],
  },
  {
    slug: 'hand',
    canonicalName: 'Hand',
    category: 'BODY',
    description:
      'Hands are agency and contact: what a person can hold, make, offer or refuse.',
    aliases: ['hand', 'hands', 'main', 'mains', 'يد', 'اليد', 'أيدي'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['body', 'touch', 'work', 'gift'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Usually read as capacity to act, or as the manner in which something is being offered or withheld.',
        positiveThemes: ['capability', 'contact'],
        negativeThemes: ['helplessness'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'face',
    canonicalName: 'Face',
    category: 'BODY',
    description:
      'A face is identity and recognition. A face that cannot be seen, or is not the expected one, is often the significant detail.',
    aliases: ['face', 'visage', 'وجه', 'الوجه', 'faces'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['mirror', 'eyes', 'identity', 'mask'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The face is the persona \u2014 what is presented. Difficulty seeing a face may accompany something not yet acknowledged.',
        positiveThemes: ['recognition'],
        negativeThemes: ['uncertainty', 'concealment'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'eyes',
    canonicalName: 'Eyes',
    category: 'BODY',
    description:
      'Eyes involve being seen as much as seeing. They carry attention, judgement and witnessing.',
    aliases: ['eyes', 'eye', 'yeux', 'œil', 'عين', 'عيون'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['face', 'light', 'watching', 'mirror'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently connected with awareness and with the experience of being observed or judged.',
        positiveThemes: ['attentiveness', 'insight'],
        negativeThemes: ['scrutiny', 'exposure'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'wedding',
    canonicalName: 'Wedding',
    category: 'RELATIONSHIPS',
    description:
      'A wedding is a binding: two things joined, with all the promise and constraint that follows.',
    aliases: ['wedding', 'marriage', 'married', 'mariage', 'mariée', 'زفاف', 'عرس', 'زواج'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['ring', 'partner', 'celebration', 'commitment'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The union of two principles within one person \u2014 commonly the conscious and the unconscious, or thinking and feeling. Not necessarily about marriage at all.',
        positiveThemes: ['integration', 'commitment', 'union'],
        negativeThemes: ['pressure to commit', 'loss of freedom'],
        contextRules: [
          'The dreamer\u2019s own feeling at the ceremony is usually the most informative detail.',
        ],
      },
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently accompanies a real or anticipated commitment, contract or change of status.',
        positiveThemes: ['celebration'],
        negativeThemes: ['obligation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'ring',
    canonicalName: 'Ring',
    category: 'OBJECTS',
    description:
      'A ring is a closed circle: a promise, a bond, or a cycle that returns to its beginning.',
    aliases: ['ring', 'bague', 'alliance', 'خاتم', 'الخاتم', 'حلقة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['wedding', 'circle', 'gold', 'commitment'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly associated with commitment, continuity and things that come round again.',
        positiveThemes: ['commitment', 'continuity'],
        negativeThemes: ['obligation', 'repetition'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'gold',
    canonicalName: 'Gold',
    category: 'OBJECTS',
    description:
      'Gold is value that has been refined and does not corrode. It raises questions of worth, and of what is genuine.',
    aliases: ['gold', 'golden', 'or', 'ذهب', 'الذهب', 'ذهبي'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['money', 'ring', 'treasure', 'fire'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently associated with value that has been earned through refinement \u2014 the result of a process rather than luck. Also linked to the Self when it appears as a precious object.',
        positiveThemes: ['worth', 'refinement', 'achievement'],
        negativeThemes: ['greed', 'false value'],
        contextRules: [],
      },
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical readings tend to associate gold with joy, provision or, in some contexts, with trial, since it is both desired and contested.',
        positiveThemes: ['joy', 'provision'],
        negativeThemes: ['trial', 'envy'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'money',
    canonicalName: 'Money',
    category: 'OBJECTS',
    description:
      'Money in dreams usually concerns value and sufficiency rather than literal finance.',
    aliases: ['money', 'cash', 'argent', 'مال', 'نقود', 'فلوس'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['gold', 'work', 'debt', 'value'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Commonly tracks felt adequacy: whether there is enough of whatever the dreamer believes they need.',
        positiveThemes: ['security', 'self-worth'],
        negativeThemes: ['scarcity', 'anxiety', 'obligation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'food',
    canonicalName: 'Food',
    category: 'FOOD',
    description:
      'Food is sustenance and the taking in of what is needed \u2014 including emotionally.',
    aliases: ['food', 'eating', 'meal', 'nourriture', 'manger', 'طعام', 'أكل', 'الطعام', 'وجبة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['hunger', 'table', 'nourishment', 'mother'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently read as what the dreamer is receiving, or failing to receive, that sustains them.',
        positiveThemes: ['nourishment', 'abundance', 'sharing'],
        negativeThemes: ['deprivation', 'excess'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'garden',
    canonicalName: 'Garden',
    category: 'NATURE',
    description:
      'A garden is nature that has been tended. It describes a life that is cultivated, and the labour that requires.',
    aliases: ['garden', 'jardin', 'حديقة', 'الحديقة', 'بستان'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['tree', 'flower', 'house', 'growth'],
    meanings: [
      {
        tradition: 'RELIGIOUS',
        meaning:
          'In many traditions the garden is a place of origin, of abundance and of testing \u2014 an ordered space inside a wilder world.',
        positiveThemes: ['abundance', 'peace', 'growth'],
        negativeThemes: ['temptation', 'loss'],
        contextRules: [],
      },
      {
        tradition: 'JUNGIAN',
        meaning:
          'Often read as the cultivated area of the psyche: what the dreamer has chosen to grow and maintain.',
        positiveThemes: ['cultivation'],
        negativeThemes: ['neglect'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'tree',
    canonicalName: 'Tree',
    category: 'NATURE',
    description:
      'Trees describe slow growth with deep roots: development over years rather than days.',
    aliases: ['tree', 'arbre', 'شجرة', 'الشجرة', 'أشجار'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['garden', 'roots', 'forest', 'growth'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'A frequent image of the Self: growth that is both upward and downward, and a whole that cannot be rushed.',
        positiveThemes: ['growth', 'stability', 'wholeness'],
        negativeThemes: ['stagnation', 'being uprooted'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'mountain',
    canonicalName: 'Mountain',
    category: 'NATURE',
    description:
      'Mountains are obstacles that also offer vantage: effort rewarded with perspective.',
    aliases: ['mountain', 'montagne', 'جبل', 'الجبل', 'جبال', 'climbing'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['climbing', 'height', 'road', 'summit'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly read as a substantial undertaking, and as the question of whether the dreamer is ascending, descending or circling.',
        positiveThemes: ['achievement', 'perspective', 'perseverance'],
        negativeThemes: ['obstacle', 'exhaustion'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'climbing',
    canonicalName: 'Climbing',
    category: 'ACTIONS',
    description:
      'Climbing is effortful progress measured by height gained and by the risk of the fall.',
    aliases: ['climbing', 'climb', 'escalade', 'grimper', 'تسلق', 'يصعد', 'صعود'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['mountain', 'stairs', 'falling', 'achievement'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently associated with ambition and with the sustained effort a goal requires.',
        positiveThemes: ['ambition', 'perseverance'],
        negativeThemes: ['strain', 'fear of falling'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'swimming',
    canonicalName: 'Swimming',
    category: 'ACTIONS',
    description:
      'Swimming is deliberate movement through feeling rather than above it.',
    aliases: ['swimming', 'swim', 'nager', 'natation', 'سباحة', 'يسبح', 'أسبح'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['water', 'ocean', 'drowning', 'river'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Often describes the dreamer\u2019s competence in emotional material: whether they can stay afloat and move on purpose.',
        positiveThemes: ['competence', 'emotional skill'],
        negativeThemes: ['struggle', 'exhaustion'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'drowning',
    canonicalName: 'Drowning',
    category: 'FEAR',
    description:
      'Drowning describes feeling overtaken by something that cannot be held back.',
    aliases: ['drowning', 'drown', 'noyade', 'se noyer', 'غرق', 'يغرق', 'الغرق'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['water', 'flood', 'fear', 'breath'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Commonly accompanies feeling overwhelmed by emotion or by demands that exceed available capacity.',
        positiveThemes: ['awareness of limits'],
        negativeThemes: ['overwhelm', 'helplessness'],
        contextRules: ['Distressing dream imagery deserves care, not diagnosis.'],
      },
    ],
  },
  {
    slug: 'flood',
    canonicalName: 'Flood',
    category: 'WATER',
    description:
      'A flood is feeling that has exceeded its banks: too much, arriving at once.',
    aliases: ['flood', 'flooding', 'inondation', 'فيضان', 'الفيضان', 'طوفان'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['water', 'rain', 'drowning', 'storm'],
    meanings: [
      {
        tradition: 'CLASSICAL_ARABIC',
        meaning:
          'Classical readings sometimes treat a flood as a large-scale disturbance or as an overwhelming but temporary condition.',
        positiveThemes: ['clearing'],
        negativeThemes: ['upheaval', 'loss'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'cage',
    canonicalName: 'Cage',
    category: 'OBJECTS',
    description:
      'A cage is containment \u2014 protective or punitive, depending on who holds the key.',
    aliases: ['cage', 'cage', 'قفص', 'القفص', 'prison', 'prison'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['bird', 'prison', 'freedom', 'key'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly read as a restriction the dreamer is aware of, and as the question of whether they are inside or outside it.',
        positiveThemes: ['safety'],
        negativeThemes: ['confinement', 'restriction'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'prison',
    canonicalName: 'Prison',
    category: 'BUILDINGS',
    description:
      'Prison is restriction with judgement attached: a situation that feels deserved or imposed.',
    aliases: ['prison', 'jail', 'prison', 'سجن', 'السجن', 'معتقل'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['cage', 'guilt', 'freedom', 'judgement'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently connected with guilt, obligation, or circumstances the dreamer believes they cannot leave.',
        positiveThemes: ['accountability'],
        negativeThemes: ['guilt', 'confinement'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'school',
    canonicalName: 'School',
    category: 'PLACES',
    description:
      'School returns a person to being evaluated, to old hierarchies, and to the pressure of being unprepared.',
    aliases: ['school', 'classroom', 'exam', 'école', 'classe', 'مدرسة', 'المدرسة', 'امتحان'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['exam', 'teacher', 'work', 'childhood-home'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'One of the most common anxiety settings. It frequently accompanies situations where the dreamer feels tested, observed or behind.',
        positiveThemes: ['learning', 'growth'],
        negativeThemes: ['anxiety', 'inadequacy', 'exposure'],
        contextRules: [
          'Commonly appears during periods of new responsibility in waking life.',
        ],
      },
    ],
  },
  {
    slug: 'exam',
    canonicalName: 'Examination',
    category: 'FEAR',
    description:
      'An examination is a moment of assessment with a result attached.',
    aliases: ['exam', 'examination', 'test', 'examen', 'امتحان', 'اختبار'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['school', 'fear', 'failure', 'work'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'Associated with the fear of being judged and found insufficient, regardless of the dreamer\u2019s actual competence.',
        positiveThemes: ['readiness'],
        negativeThemes: ['anxiety', 'self-doubt'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'work',
    canonicalName: 'Work',
    category: 'WORK',
    description:
      'Work in dreams concerns effort, obligation and the part of life that is demanded rather than chosen.',
    aliases: ['work', 'office', 'job', 'travail', 'bureau', 'عمل', 'العمل', 'وظيفة', 'مكتب'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['exam', 'money', 'colleague', 'duty'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly reflects the balance between what is required and what restores the dreamer.',
        positiveThemes: ['purpose', 'competence'],
        negativeThemes: ['burnout', 'obligation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'stranger',
    canonicalName: 'Stranger',
    category: 'PEOPLE',
    description:
      'A stranger is an unknown party \u2014 often an aspect of the dreamer that has not yet been met.',
    aliases: ['stranger', 'unknown person', 'inconnu', 'étranger', 'غريب', 'شخص غريب'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['shadow', 'crowd', 'face', 'meeting'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently an unrecognised part of the personality \u2014 sometimes the shadow, sometimes a possibility not yet claimed. Note how the stranger behaves and how the dreamer responds.',
        positiveThemes: ['new possibility', 'self-discovery'],
        negativeThemes: ['threat', 'disowned trait'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'shadow',
    canonicalName: 'Shadow',
    category: 'FEAR',
    description:
      'A shadow follows its object and reveals it by absence. In dreams it marks what has been disowned.',
    aliases: ['shadow', 'ombre', 'ظل', 'الظل', 'silhouette'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['darkness', 'mirror', 'stranger', 'mask'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The shadow is the Jungian term for the parts of the personality that have been rejected and continue to operate outside awareness. Meeting it is usually uncomfortable and often productive.',
        positiveThemes: ['integration', 'honesty'],
        negativeThemes: ['fear', 'self-rejection'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'crowd',
    canonicalName: 'Crowd',
    category: 'PEOPLE',
    description:
      'A crowd is belonging and anonymity at the same time, and the pressure of other people\u2019s expectations.',
    aliases: ['crowd', 'people', 'foule', 'حشد', 'الناس', 'جمهور'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['stranger', 'alone', 'social', 'noise'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently the collective: the shared assumptions a person lives among and can lose themselves in.',
        positiveThemes: ['belonging', 'shared energy'],
        negativeThemes: ['anonymity', 'conformity', 'overwhelm'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'alone',
    canonicalName: 'Being alone',
    category: 'FEAR',
    description:
      'Solitude in dreams may be restful or frightening. Its meaning lies in the dreamer\u2019s response, not in the fact of being alone.',
    aliases: ['alone', 'lonely', 'loneliness', 'seul', 'solitude', 'وحيد', 'وحدة', 'وحدة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['crowd', 'abandonment', 'silence', 'peace'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Often read as either self-sufficiency or isolation, depending on whether the dreamer feels free or abandoned.',
        positiveThemes: ['independence', 'peace'],
        negativeThemes: ['isolation', 'abandonment'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'chased',
    canonicalName: 'Being chased',
    category: 'FEAR',
    description:
      'Being chased is pressure with a source that is rarely examined inside the dream.',
    aliases: ['chased', 'chase', 'pursued', 'poursuite', 'مطاردة', 'يلاحقني', 'هرب'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['running', 'fear', 'shadow', 'escape'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The pursuer is frequently something the dreamer is not ready to turn and face. Turning around is a common turning point in such dreams.',
        positiveThemes: ['confrontation'],
        negativeThemes: ['avoidance', 'anxiety'],
        contextRules: ['What or who is chasing is usually the most informative part.'],
      },
    ],
  },
  {
    slug: 'running',
    canonicalName: 'Running',
    category: 'ACTIONS',
    description:
      'Running is urgency \u2014 movement under pressure, sometimes without progress.',
    aliases: ['running', 'run', 'courir', 'course', 'جري', 'أركض', 'يهرب'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['chased', 'escape', 'urgency', 'road'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly associated with haste, with avoiding something, or with effort that is not producing movement.',
        positiveThemes: ['determination'],
        negativeThemes: ['avoidance', 'exhaustion'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'labyrinth',
    canonicalName: 'Labyrinth',
    category: 'PLACES',
    description:
      'A labyrinth is a problem that cannot be solved by going faster \u2014 only by finding the thread.',
    aliases: ['labyrinth', 'maze', 'labyrinthe', 'متاهة', 'المتاهة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['lost', 'road', 'thread', 'puzzle'],
    meanings: [
      {
        tradition: 'MYTHOLOGY',
        meaning:
          'The mythic labyrinth joins a monster, a thread and a way out: a difficulty that has a solution, but only with help and method.',
        positiveThemes: ['perseverance', 'insight'],
        negativeThemes: ['confusion', 'being trapped'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'lost',
    canonicalName: 'Being lost',
    category: 'FEAR',
    description:
      'Being lost is the loss of a map rather than of a place.',
    aliases: ['lost', 'perdu', 'tائh', 'ضائع', 'تائه', 'تايه'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['labyrinth', 'road', 'map', 'alone'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently accompanies uncertainty about the next step, rather than about capability.',
        positiveThemes: ['exploration'],
        negativeThemes: ['confusion', 'anxiety'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'broken',
    canonicalName: 'Something broken',
    category: 'OBJECTS',
    description:
      'Breakage asks whether the object can be mended, and whether it should be.',
    aliases: ['broken', 'break', 'cassé', 'brisé', 'مكسور', 'تحطم'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['repair', 'loss', 'house', 'glass'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly read as damage that is now visible, and as the question of repair.',
        positiveThemes: ['honesty', 'repair'],
        negativeThemes: ['loss', 'irreversibility'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'phone',
    canonicalName: 'Telephone',
    category: 'OBJECTS',
    description:
      'A telephone is connection that may or may not be working \u2014 the attempt to reach someone.',
    aliases: ['phone', 'telephone', 'call', 'téléphone', 'appel', 'هاتف', 'الهاتف', 'اتصال'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['message', 'distance', 'silence', 'connecting'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently associated with a communication that is failing, delayed, or difficult to begin.',
        positiveThemes: ['connection'],
        negativeThemes: ['miscommunication', 'distance'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'letter',
    canonicalName: 'Letter',
    category: 'OBJECTS',
    description:
      'A letter is a message that has been composed in advance and carries the weight of having been written down.',
    aliases: ['letter', 'message', 'lettre', 'رسالة', 'الرسالة', 'خطاب'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['phone', 'news', 'words', 'secret'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Often read as news the dreamer expects or dreads, or as something they need to say.',
        positiveThemes: ['communication', 'clarity'],
        negativeThemes: ['dread', 'unspoken words'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'clock',
    canonicalName: 'Clock',
    category: 'OBJECTS',
    description:
      'Clocks measure what cannot be recovered. They appear when time feels scarce or decisive.',
    aliases: ['clock', 'watch', 'time', 'horloge', 'montre', 'ساعة', 'الساعة', 'وقت'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['running', 'deadline', 'urgency', 'age'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly associated with pressure, deadlines, or the sense that a period is ending.',
        positiveThemes: ['timeliness'],
        negativeThemes: ['pressure', 'urgency', 'regret'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'mirror-lake',
    canonicalName: 'Still lake',
    category: 'WATER',
    description:
      'Still water reflects. It is associated with calm, with self-confrontation, and with depth that is not visible from the surface.',
    aliases: ['lake', 'lac', 'بحيرة', 'البحيرة', 'pond'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['water', 'mirror', 'calm', 'depth'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Still water is one of the classic images of a settled relationship to the unconscious \u2014 and of the reflection that becomes possible in stillness.',
        positiveThemes: ['calm', 'reflection', 'depth'],
        negativeThemes: ['stagnation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'bridge',
    canonicalName: 'Bridge',
    category: 'BUILDINGS',
    description:
      'A bridge is a deliberate crossing between two states that do not otherwise connect.',
    aliases: ['bridge', 'pont', 'جسر', 'الجسر', 'crossing'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['river', 'crossing', 'road', 'transition'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently read as a transition that is underway, and as whether the dreamer trusts what it is built on.',
        positiveThemes: ['transition', 'connection'],
        negativeThemes: ['instability', 'risk'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'crossing',
    canonicalName: 'Crossing',
    category: 'ACTIONS',
    description:
      'To cross is to commit to the other side: the point where hesitation ends.',
    aliases: ['crossing', 'cross', 'traverser', 'عبور', 'يعبر', 'أعبر'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['bridge', 'river', 'door', 'transition'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly marks a decision that has already been taken internally, even if the waking consequences have not arrived.',
        positiveThemes: ['decision', 'courage'],
        negativeThemes: ['irreversibility', 'fear'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'mask',
    canonicalName: 'Mask',
    category: 'OBJECTS',
    description:
      'A mask is a face that has been chosen. It raises the question of what it protects and what it hides.',
    aliases: ['mask', 'masque', 'قناع', 'القناع'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['face', 'shadow', 'stranger', 'pretending'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The persona, in Jungian terms: the social face that mediates between the individual and the world. It is necessary, and it can become a confinement.',
        positiveThemes: ['adaptation', 'protection'],
        negativeThemes: ['inauthenticity', 'concealment'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'crown',
    canonicalName: 'Crown',
    category: 'OBJECTS',
    description:
      'A crown is recognised authority \u2014 and the weight of being responsible for others.',
    aliases: ['crown', 'couronne', 'تاج', 'التاج', 'king', 'queen'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['king', 'power', 'responsibility', 'gold'],
    meanings: [
      {
        tradition: 'MYTHOLOGY',
        meaning:
          'The crown marks legitimate authority and its cost. It is given, inherited or seized \u2014 and it can be lost.',
        positiveThemes: ['authority', 'recognition'],
        negativeThemes: ['burden', 'illegitimacy'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'king',
    canonicalName: 'King or queen',
    category: 'PEOPLE',
    description:
      'A sovereign figure represents authority at its most concentrated \u2014 and the judgement that comes with it.',
    aliases: ['king', 'queen', 'roi', 'reine', 'ملك', 'الملك', 'ملكة', 'أمير'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['crown', 'father', 'power', 'authority'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'The king is a classic archetype of ordering authority. A weak or absent king often describes a loss of direction in the psyche.',
        positiveThemes: ['order', 'legitimacy', 'guidance'],
        negativeThemes: ['tyranny', 'absent authority'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'war',
    canonicalName: 'War',
    category: 'FEAR',
    description:
      'War is conflict at a scale that overwhelms the individual, and the state of being under threat.',
    aliases: ['war', 'battle', 'guerre', 'bataille', 'حرب', 'الحرب', 'معركة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['fight', 'fear', 'storm', 'conflict'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Frequently connected with an internal conflict that feels total, or with living under circumstances beyond one\u2019s control.',
        positiveThemes: ['resolve'],
        negativeThemes: ['fear', 'destruction', 'helplessness'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'hospital',
    canonicalName: 'Hospital',
    category: 'BUILDINGS',
    description:
      'A hospital is a place where something is being attended to, whether or not the dreamer agrees that it needs attention.',
    aliases: ['hospital', 'clinic', 'hôpital', 'مستشفى', 'المستشفى'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['illness', 'care', 'help', 'body'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Often read as the recognition that care or attention is needed \u2014 not as a sign of illness. RUYA never treats this as a medical indication.',
        positiveThemes: ['care', 'recovery'],
        negativeThemes: ['vulnerability', 'anxiety'],
        contextRules: ['Never interpreted as evidence about physical health.'],
      },
    ],
  },
  {
    slug: 'animal',
    canonicalName: 'Animal',
    category: 'ANIMALS',
    description:
      'Animals carry instinct that has not been translated into language \u2014 appetite, fear, play, territory.',
    aliases: ['animal', 'animals', 'animaux', 'حيوان', 'حيوانات'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['snake', 'dog', 'cat', 'instinct'],
    meanings: [
      {
        tradition: 'JUNGIAN',
        meaning:
          'Frequently the instinctual layer of the personality, which is neither good nor bad and is dangerous mainly when it is ignored.',
        positiveThemes: ['vitality', 'instinct', 'play'],
        negativeThemes: ['uncontrolled impulse'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'hair',
    canonicalName: 'Hair',
    category: 'BODY',
    description:
      'Hair is changeable identity: it grows, it is cut, it is styled. It often accompanies questions of how one appears.',
    aliases: ['hair', 'cheveux', 'شعر', 'الشعر'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['face', 'mirror', 'appearance', 'body'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly connected with self-image and with change that is visible to others.',
        positiveThemes: ['self-expression'],
        negativeThemes: ['anxiety about appearance', 'loss'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'naked',
    canonicalName: 'Being unclothed',
    category: 'FEAR',
    description:
      'Being unclothed is exposure without control over who is looking.',
    aliases: ['naked', 'nude', 'nu', 'عاري', 'عارية', 'ملابس'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['mask', 'face', 'exposure', 'shame'],
    meanings: [
      {
        tradition: 'MODERN_PSYCHOLOGY',
        meaning:
          'One of the most common anxiety images: feeling unprepared or unprotected in front of others.',
        positiveThemes: ['authenticity'],
        negativeThemes: ['shame', 'vulnerability'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'gift',
    canonicalName: 'Gift',
    category: 'OBJECTS',
    description:
      'A gift creates obligation along with pleasure. What it is, who gives it, and what it costs all matter.',
    aliases: ['gift', 'present', 'cadeau', 'هدية', 'الهدية'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['hand', 'letter', 'generosity', 'debt'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly read as something offered that also carries expectations.',
        positiveThemes: ['generosity', 'recognition'],
        negativeThemes: ['obligation', 'indebtedness'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'angel',
    canonicalName: 'Angel',
    category: 'RELIGION',
    description:
      'An angelic figure is a message that arrives from outside the dreamer\u2019s own reasoning.',
    aliases: ['angel', 'ange', 'ملاك', 'الملاك', 'ملائكة'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['light', 'message', 'religion', 'guidance'],
    meanings: [
      {
        tradition: 'RELIGIOUS',
        meaning:
          'Across the Abrahamic traditions angels are messengers and intermediaries. Their appearance in a dream often accompanies a sense of being addressed or reassured.',
        positiveThemes: ['guidance', 'protection', 'hope'],
        negativeThemes: ['awe', 'judgement'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'prayer',
    canonicalName: 'Prayer',
    category: 'RELIGION',
    description:
      'Prayer is speech addressed to something beyond the speaker, and the posture of asking.',
    aliases: ['prayer', 'praying', 'prière', 'صلاة', 'يدعو', 'دعاء'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['angel', 'religion', 'light', 'hope'],
    meanings: [
      {
        tradition: 'RELIGIOUS',
        meaning:
          'Frequently accompanies a moment of surrender, need, or gratitude rather than a request for information.',
        positiveThemes: ['hope', 'humility', 'connection'],
        negativeThemes: ['desperation'],
        contextRules: [],
      },
    ],
  },
  {
    slug: 'stranger-place',
    canonicalName: 'Unknown place',
    category: 'PLACES',
    description:
      'An unfamiliar location removes the dreamer\u2019s usual reference points and asks them to navigate without a map.',
    aliases: ['unknown place', 'unfamiliar place', 'lieu inconnu', 'مكان غريب', 'مدينة غريبة', 'city'],
    languages: ['en', 'fr', 'ar'],
    relatedSymbols: ['lost', 'labyrinth', 'travel', 'road'],
    meanings: [
      {
        tradition: 'GENERAL',
        meaning:
          'Commonly read as unfamiliar circumstances that the dreamer is nonetheless able to move through.',
        positiveThemes: ['discovery', 'adaptability'],
        negativeThemes: ['disorientation'],
        contextRules: [],
      },
    ],
  },
];

export default SEED_SYMBOLS;
