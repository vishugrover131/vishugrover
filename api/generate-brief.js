const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const MODEL = 'claude-sonnet-5';

const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'A short, punchy project title.' },
    background: { type: 'string', description: 'Context on why this project exists.' },
    objective: { type: 'string', description: 'The primary goal of the creative work.' },
    targetAudience: { type: 'string', description: 'Who the creative is for.' },
    keyMessage: { type: 'string', description: 'The single core message or takeaway.' },
    toneAndStyle: { type: 'string', description: 'Voice, mood, and visual/verbal style.' },
    deliverables: {
      type: 'array',
      items: { type: 'string' },
      description: 'Concrete deliverables, e.g. "Instagram carousel (5 slides)".'
    },
    mandatories: {
      type: 'array',
      items: { type: 'string' },
      description: 'Must-include elements, e.g. logo, legal text, brand colors.'
    },
    timeline: { type: 'string', description: 'Timeframe or target date for delivery.' },
    budget: { type: 'string', description: 'Budget range, or "Not specified" if unknown.' },
    successMetrics: {
      type: 'array',
      items: { type: 'string' },
      description: 'How success will be measured.'
    },
    notes: { type: 'string', description: 'Any other useful context or caveats.' }
  },
  required: [
    'title', 'background', 'objective', 'targetAudience', 'keyMessage',
    'toneAndStyle', 'deliverables', 'mandatories', 'timeline', 'budget',
    'successMetrics', 'notes'
  ],
  additionalProperties: false
};

function buildUserMessage(body) {
  const lines = [`Idea: ${body.idea}`];
  if (body.projectName) lines.push(`Project/brand name: ${body.projectName}`);
  if (body.deliverableType) lines.push(`Deliverable type: ${body.deliverableType}`);
  if (body.targetAudience) lines.push(`Target audience: ${body.targetAudience}`);
  if (body.deadline) lines.push(`Deadline: ${body.deadline}`);
  if (body.tone) lines.push(`Tone preference: ${body.tone}`);
  return lines.join('\n');
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method_not_allowed', message: 'Use POST.' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    res.status(400).json({ error: 'invalid_request', message: 'Request body must be valid JSON.' });
    return;
  }

  const idea = typeof body.idea === 'string' ? body.idea.trim() : '';
  if (!idea) {
    res.status(400).json({ error: 'invalid_request', message: 'Please describe your idea first.' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error: 'server_misconfigured',
      message: "This app isn't configured yet — missing API key."
    });
    return;
  }

  let upstream;
  try {
    upstream = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        system: 'You are a senior creative director. Turn a short idea plus any optional details ' +
          'into a complete, professional creative brief. Infer sensible, concrete defaults for any ' +
          'field the user did not specify rather than leaving it blank or vague.',
        messages: [{ role: 'user', content: buildUserMessage(body) }],
        tools: [{
          name: 'submit_creative_brief',
          description: 'Submit the structured creative brief.',
          input_schema: BRIEF_SCHEMA
        }],
        tool_choice: { type: 'tool', name: 'submit_creative_brief' }
      })
    });
  } catch {
    res.status(502).json({
      error: 'network_error',
      message: 'Network error reaching the AI service — try again shortly.'
    });
    return;
  }

  if (!upstream.ok) {
    let message = 'Generation failed — try again shortly.';
    try {
      const errBody = await upstream.json();
      if (errBody && errBody.error && errBody.error.message) message = errBody.error.message;
    } catch {
      // ignore parse failure, use default message
    }
    const status = upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502;
    res.status(status).json({ error: 'upstream_error', message });
    return;
  }

  const data = await upstream.json();
  const toolUse = Array.isArray(data.content)
    ? data.content.find((block) => block.type === 'tool_use' && block.name === 'submit_creative_brief')
    : null;

  if (!toolUse || !toolUse.input) {
    res.status(502).json({
      error: 'malformed_response',
      message: 'Got an unexpected response — please retry.'
    });
    return;
  }

  res.status(200).json({ brief: toolUse.input });
};
