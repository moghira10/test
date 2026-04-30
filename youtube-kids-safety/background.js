// YouTube Kids Safety Extension — Background Service Worker

// ─── Keyword Banks ────────────────────────────────────────────────────────────

const UNSAFE_KEYWORDS = [
  'horror', 'scary movie', 'murder', 'killing', 'death', 'gore', 'dead body',
  'explicit', 'nsfw', 'pornography', 'nude', 'sexual', 'sex tape',
  'drugs', 'cocaine', 'heroin', 'meth', 'marijuana blunt', 'getting high',
  'alcohol', 'drunk', 'getting wasted', 'smoking weed',
  'gambling', 'casino', 'betting', 'slots',
  'hate speech', 'racist', 'slur', 'discrimination',
  'suicide', 'self harm', 'cutting myself', 'eating disorder',
  'school shooting', 'mass shooting', 'terrorism', 'bomb making',
  'weapon', 'gun review', 'knife fight', 'stabbing',
  'fight', 'brutal', 'bloody', 'slaughter', 'gore',
  'extremist', 'propaganda', 'radicalize'
];

const CAUTION_KEYWORDS = [
  'prank', 'dare', 'extreme challenge', 'dangerous stunt',
  'clickbait', 'shocking truth', 'insane', 'disturbing',
  'exposed', 'drama', 'beef', 'cancel', 'roast',
  'haunted', 'ghost', 'demon', 'possession', 'paranormal',
  'scary', 'terrifying', 'nightmare', 'creepy',
  'junk food', 'unhealthy eating', 'fast food haul',
  'toxic relationship', 'breakup', 'cheating',
  'conspiracy', 'misinformation',
  'unboxing haul', 'buy this', 'toy review' // heavy commercial content
];

const POSITIVE_KEYWORDS = [
  'educational', 'learn', 'science experiment', 'math', 'reading',
  'nature', 'animals', 'wildlife', 'planet',
  'kids song', 'children\'s', 'nursery rhyme', 'bedtime story',
  'cartoon', 'animation', 'family friendly',
  'art project', 'craft', 'draw', 'painting',
  'story time', 'fairy tale', 'fable',
  'stem', 'coding for kids', 'geography', 'history for kids',
  'exercise for kids', 'yoga kids', 'dance for kids'
];

const KNOWN_SAFE_CHANNELS = new Set([
  'Cocomelon - Nursery Rhymes',
  'Blippi',
  'Ms. Rachel - Songs for Littles',
  'Super Simple Songs - Kids Songs',
  'Mother Goose Club',
  'Little Baby Bum - Nursery Rhymes',
  'National Geographic Kids',
  'SciShow Kids',
  'Crash Course Kids',
  'TED-Ed',
  'Khan Academy Kids',
  'Sesame Street',
  'PBS Kids',
  'Nick Jr.',
  'Disney Junior',
  'Numberblocks',
  'Alphablocks',
  'Bluey'
]);

// ─── Age group configuration ─────────────────────────────────────────────────

const AGE_GROUP_CONFIG = {
  toddler: {
    label: 'toddlers aged 0–2 years',
    strictnessBonus: 2,      // extra penalty
    maxSafeScore: 8,          // only very calm content is SAFE
    requiresCalm: true
  },
  preschool: {
    label: 'preschoolers aged 3–5 years',
    strictnessBonus: 1.5,
    maxSafeScore: 7.5,
    requiresCalm: false
  },
  elementary: {
    label: 'early elementary children aged 6–8 years',
    strictnessBonus: 0.5,
    maxSafeScore: 7,
    requiresCalm: false
  },
  tween: {
    label: 'tweens aged 9–12 years',
    strictnessBonus: 0,
    maxSafeScore: 6.5,
    requiresCalm: false
  }
};

// ─── Message handler ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'RATE_VIDEO') return;

  rateVideo(message)
    .then(sendResponse)
    .catch(err => {
      console.error('[YKS] Rating error:', err.message);
      sendResponse(buildFallbackRating());
    });

  return true; // keep message channel open for async response
});

async function rateVideo({ videoId, metadata, settings }) {
  const { claudeApiKey, ageGroup = 'elementary', childAge = 7, strictMode = false } = settings;

  if (claudeApiKey) {
    try {
      const result = await callClaudeApi(metadata, ageGroup, childAge, strictMode, claudeApiKey);
      result.videoId = videoId;
      return result;
    } catch (err) {
      console.warn('[YKS] Claude API error, falling back to heuristic:', err.message);
    }
  }

  const result = heuristicRating(metadata, ageGroup, strictMode);
  result.videoId = videoId;
  return result;
}

// ─── Claude API call ──────────────────────────────────────────────────────────

async function callClaudeApi(metadata, ageGroup, childAge, strictMode, apiKey) {
  const ageCfg = AGE_GROUP_CONFIG[ageGroup] || AGE_GROUP_CONFIG.elementary;
  const ageLabel = ageCfg.label;

  const strictNote = strictMode
    ? 'Apply EXTRA conservative standards. If any doubt exists, rate lower.'
    : '';

  const prompt = `You are a child safety expert rating YouTube videos for parents.
Analyze this video for ${ageLabel}.${strictNote ? '\n' + strictNote : ''}

Title: "${metadata.title}"
Channel: "${metadata.channel || 'Unknown'}"
Duration: ${metadata.duration || 'Unknown'}
Description excerpt: ${metadata.description ? `"${metadata.description.slice(0, 400)}"` : 'Not available'}

Rate ALL of the following factors from 0–10 (10 = completely safe/positive):

1. **visual_safety** — Fast editing cuts, strobing/flashing lights, overwhelming neon colors, extreme close-ups, rapid scene changes that could cause overstimulation or photosensitive reactions
2. **content_appropriateness** — Age-appropriate themes; no adult situations, drugs, gambling, sexuality, death, or inappropriate humor
3. **language_safety** — No profanity, slurs, bullying language, or manipulative/threatening language
4. **violence_score** — Absence of violence, fighting, blood, scary monsters, jump scares, disturbing imagery, or psychological horror
5. **educational_value** — Positive learning outcomes, creativity, curiosity, social-emotional skills (0 = actively harmful, 5 = neutral entertainment, 10 = highly educational)
6. **commercial_concerns** — Absence of manipulative advertising, excessive toy unboxing targeting children, FOMO tactics, unhealthy product promotion, or parasocial manipulation

Be conservative — when uncertain, rate lower for younger age groups.
Consider that the title/channel alone may not capture everything, so factor in common knowledge about the channel genre if known.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      tools: [
        {
          name: 'rate_video_safety',
          description: 'Rate a YouTube video for child safety',
          input_schema: {
            type: 'object',
            properties: {
              overall_rating: {
                type: 'string',
                enum: ['SAFE', 'CAUTION', 'REVIEW', 'NOT_RECOMMENDED'],
                description: 'Overall safety rating for the specified age group'
              },
              overall_score: {
                type: 'number',
                description: 'Overall safety score 0–10'
              },
              visual_safety: {
                type: 'number',
                description: 'Visual safety score 0–10'
              },
              content_appropriateness: {
                type: 'number',
                description: 'Content appropriateness score 0–10'
              },
              language_safety: {
                type: 'number',
                description: 'Language safety score 0–10'
              },
              violence_score: {
                type: 'number',
                description: 'Absence of violence/scary content score 0–10'
              },
              educational_value: {
                type: 'number',
                description: 'Educational value score 0–10'
              },
              commercial_concerns: {
                type: 'number',
                description: 'Absence of manipulative commercial content score 0–10'
              },
              justification: {
                type: 'string',
                description: 'Clear 2–3 sentence explanation parents can understand'
              },
              key_concerns: {
                type: 'array',
                items: { type: 'string' },
                description: 'Specific concerns found, or empty array if none'
              }
            },
            required: [
              'overall_rating', 'overall_score',
              'visual_safety', 'content_appropriateness', 'language_safety',
              'violence_score', 'educational_value', 'commercial_concerns',
              'justification', 'key_concerns'
            ]
          }
        }
      ],
      tool_choice: { type: 'tool', name: 'rate_video_safety' },
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!response.ok) {
    const err = await response.text().catch(() => '');
    throw new Error(`Claude API ${response.status}: ${err.slice(0, 200)}`);
  }

  const data = await response.json();
  const toolUse = data.content?.find(c => c.type === 'tool_use');

  if (!toolUse?.input) {
    throw new Error('No structured response from Claude');
  }

  return { ...toolUse.input, source: 'claude' };
}

// ─── Heuristic fallback ───────────────────────────────────────────────────────

function heuristicRating(metadata, ageGroup, strictMode) {
  const ageCfg = AGE_GROUP_CONFIG[ageGroup] || AGE_GROUP_CONFIG.elementary;
  const combined = `${metadata.title || ''} ${metadata.channel || ''}`.toLowerCase();

  let baseScore = 6.5;
  const concerns = [];

  // Unsafe keyword check (hard penalty)
  for (const kw of UNSAFE_KEYWORDS) {
    if (combined.includes(kw)) {
      baseScore -= 4;
      concerns.push(`Potentially unsafe content detected: "${kw}"`);
      break;
    }
  }

  // Caution keyword check
  let cautionHits = 0;
  for (const kw of CAUTION_KEYWORDS) {
    if (combined.includes(kw)) {
      cautionHits++;
      if (cautionHits === 1) concerns.push('Content may require parental review');
    }
  }
  baseScore -= Math.min(cautionHits * 1.2, 3.5);

  // Positive keyword bonus
  let positiveHits = 0;
  for (const kw of POSITIVE_KEYWORDS) {
    if (combined.includes(kw)) positiveHits++;
  }
  baseScore += Math.min(positiveHits * 0.6, 2.5);

  // Known safe channel bonus
  if (KNOWN_SAFE_CHANNELS.has(metadata.channel)) {
    baseScore = Math.min(baseScore + 2.5, 10);
  }

  // Age group strictness
  baseScore -= ageCfg.strictnessBonus;
  if (strictMode) baseScore -= 1;

  // Very short title/no info → be cautious
  if (!metadata.title || metadata.title.length < 5) {
    baseScore -= 1;
    concerns.push('Insufficient information to fully assess this video');
  }

  const score = Math.max(0, Math.min(10, baseScore));

  // Per-factor scores (derived from the same base, with slight variance)
  const visualSafety = clamp(score + (positiveHits > 0 ? 0.5 : 0));
  const contentApprop = clamp(score);
  const langSafety = clamp(score + 0.5);
  const violenceScore = clamp(score + (cautionHits === 0 ? 0.5 : -0.5));
  const eduValue = clamp(score + (positiveHits * 0.5 - cautionHits * 0.3));
  const commercialScore = clamp(combined.includes('unboxing') || combined.includes('toy review') ? score - 2 : score + 0.5);

  let overall_rating;
  if (score >= 8) overall_rating = 'SAFE';
  else if (score >= 6) overall_rating = 'CAUTION';
  else if (score >= 3.5) overall_rating = 'REVIEW';
  else overall_rating = 'NOT_RECOMMENDED';

  return {
    overall_rating,
    overall_score: round1(score),
    visual_safety: round1(visualSafety),
    content_appropriateness: round1(contentApprop),
    language_safety: round1(langSafety),
    violence_score: round1(violenceScore),
    educational_value: round1(eduValue),
    commercial_concerns: round1(commercialScore),
    justification: buildHeuristicJustification(overall_rating, metadata, concerns, ageGroup),
    key_concerns: concerns.slice(0, 4),
    source: 'heuristic'
  };
}

function buildHeuristicJustification(rating, metadata, concerns, ageGroup) {
  const ageCfg = AGE_GROUP_CONFIG[ageGroup] || AGE_GROUP_CONFIG.elementary;
  const title = metadata.title ? `"${metadata.title}"` : 'This video';
  const note = 'Add a Claude API key in settings for a more detailed AI-powered analysis.';

  switch (rating) {
    case 'SAFE':
      return `${title} appears safe for ${ageCfg.label} based on title and channel analysis. No concerning keywords were detected. ${note}`;
    case 'CAUTION':
      return `${title} may be suitable for ${ageCfg.label} with parental awareness. ${concerns[0] || ''} ${note}`;
    case 'REVIEW':
      return `${title} is recommended for parent review before letting ${ageCfg.label} watch. ${concerns.join('. ')} ${note}`;
    case 'NOT_RECOMMENDED':
      return `${title} does not appear appropriate for ${ageCfg.label}. ${concerns.join('. ')} ${note}`;
    default:
      return `Unable to analyze this video. ${note}`;
  }
}

function buildFallbackRating() {
  return {
    overall_rating: 'REVIEW',
    overall_score: 5,
    justification: 'Unable to analyze this video automatically. Please review it before allowing your child to watch.',
    key_concerns: ['Analysis unavailable — manual review recommended'],
    source: 'fallback'
  };
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function clamp(n, min = 0, max = 10) {
  return Math.max(min, Math.min(max, n));
}

function round1(n) {
  return Math.round(n * 10) / 10;
}
