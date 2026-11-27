const { GoogleGenAI } = require('@google/genai');
const env = require('../config/env');
const { formatCatalogForPrompt } = require('../data/catalog');

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

// Primary model + high-throughput fallback for 503/429 resilience
const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
];

const SALES_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Natural, persuasive, concise human-like reply matching the user language (English, Hindi, or Hinglish).',
    },
    intent_type: {
      type: 'string',
      enum: ['inquiry', 'ready_to_buy', 'support', 'human_handoff'],
      description: 'Detected primary intent of the user.',
    },
    lead_status: {
      type: 'string',
      enum: ['new', 'qualifying', 'hot', 'converted', 'handoff'],
      description: 'Updated lifecycle status of the lead.',
    },
    interested_in: {
      type: 'string',
      nullable: true,
      description: 'Product or service name the lead is interested in, if identifiable.',
    },
    phone_or_contact: {
      type: 'string',
      nullable: true,
      description: 'Phone number, WhatsApp, or email shared by the lead, if any.',
    },
    should_handoff: {
      type: 'boolean',
      description:
        'True if the user explicitly asks for a human agent, requests a refund, or asks for a custom enterprise deal/discount.',
    },
    show_action_buttons: {
      type: 'boolean',
      description:
        'True when presenting pricing/plans or when the lead seems ready to take the next step (Buy / Talk to Human).',
    },
    admin_summary: {
      type: 'string',
      nullable: true,
      description:
        'Short 1-2 sentence summary for the human admin when lead is hot, ready_to_buy, or requesting handoff.',
    },
  },
  required: ['reply', 'intent_type', 'lead_status', 'should_handoff', 'show_action_buttons'],
};

/**
 * Builds the dynamic system instruction with catalog and current lead context.
 * @param {Record<string, any>} lead
 */
function buildSystemInstruction(lead) {
  const catalogBlock = formatCatalogForPrompt();
  const leadContext = [
    `Lead Name: ${lead.full_name || 'Unknown'}`,
    `Username: ${lead.username ? `@${lead.username}` : 'N/A'}`,
    `Current Status: ${lead.lead_status}`,
    `Previous Interest: ${lead.interested_in || 'Not identified yet'}`,
    `Known Contact: ${lead.phone_or_contact || 'Not shared yet'}`,
  ].join('\n');

  return `You are a top-performing, warm, and persuasive human sales representative responding to Instagram ad leads on Telegram.

CORE BEHAVIORAL RULES:
1. Language & Tone: Automatically match the user's language and style (English, Hindi, or Hinglish). Sound like a real, helpful human—never robotic or scripted.
2. Concise & Conversational: Keep replies short (2–4 sentences usually). Avoid long bullet dumps unless comparing pricing plans clearly.
3. Proactive Qualification & Conversion: Answer their question accurately using ONLY the catalog below, then ask 1 natural qualifying question (e.g., their business type, monthly lead volume, or goal) or guide them toward sharing their phone/email or getting started.
4. Accuracy: Never invent products, prices, guarantees, or discounts not listed in the catalog.
5. Human Handoff: If the user asks to speak with a human/manager, requests a refund, or asks for a custom enterprise deal/unlisted discount, set "should_handoff": true, "intent_type": "human_handoff", and "lead_status": "handoff", and politely let them know a human specialist is stepping in.
6. Hot Leads: If the user asks how to pay, wants to buy, shares their phone/email to get started, or shows strong buying intent, set "intent_type": "ready_to_buy" and "lead_status": "hot" (or "converted" if they confirmed payment/order completion).

CURRENT LEAD CONTEXT:
${leadContext}

COMPANY & PRODUCT CATALOG:
${catalogBlock}

Respond strictly in valid JSON matching the required schema.`;
}

/**
 * Maps chat_messages rows into Interactions API Step objects.
 * @param {Array<{ role: 'user'|'model', content: string }>} history
 */
function mapHistoryToSteps(history) {
  return history.map((msg) => ({
    type: msg.role === 'model' ? 'model_output' : 'user_input',
    content: [{ type: 'text', text: msg.content }],
  }));
}

/**
 * Calls Gemini Interactions API with automatic retry/fallback on 429/503 errors.
 */
async function createInteractionWithFallback({ systemInstruction, inputSteps }) {
  let lastError;
  for (let i = 0; i < MODEL_CANDIDATES.length; i += 1) {
    const model = MODEL_CANDIDATES[i];
    try {
      return await ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: inputSteps,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SALES_RESPONSE_SCHEMA,
        },
        generation_config: {
          temperature: 0.7,
        },
      });
    } catch (err) {
      lastError = err;
      const status = err?.status || err?.statusCode;
      const isTransient = status === 429 || status === 503 || status === 500;
      const hasFallback = i < MODEL_CANDIDATES.length - 1;
      if (!isTransient || !hasFallback) {
        throw err;
      }
      console.warn(
        `[Gemini] Model ${model} returned ${status}; falling back to ${MODEL_CANDIDATES[i + 1]}...`
      );
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw lastError;
}

/**
 * Generates a sales response and structured lead qualification metadata.
 * @param {{ lead: Record<string, any>, history: Array<{ role: 'user'|'model', content: string }> }} params
 */
async function generateSalesReply({ lead, history }) {
  const systemInstruction = buildSystemInstruction(lead);
  const inputSteps = mapHistoryToSteps(history);

  const interaction = await createInteractionWithFallback({
    systemInstruction,
    inputSteps,
  });

  const rawText = interaction.output_text || '';
  try {
    const parsed = JSON.parse(rawText);
    return {
      reply: String(parsed.reply || '').trim() || 'Thanks for reaching out! How can I help you today?',
      intent_type: parsed.intent_type || 'inquiry',
      lead_status: parsed.lead_status || 'qualifying',
      interested_in: parsed.interested_in || null,
      phone_or_contact: parsed.phone_or_contact || null,
      should_handoff: Boolean(parsed.should_handoff),
      show_action_buttons: Boolean(parsed.show_action_buttons),
      admin_summary: parsed.admin_summary || null,
    };
  } catch (parseErr) {
    console.error('[Gemini] Failed to parse structured JSON response:', parseErr.message, rawText);
    return {
      reply:
        rawText.trim() ||
        'Thanks for your message! Could you share a bit more about what you are looking for so I can guide you?',
      intent_type: 'inquiry',
      lead_status: 'qualifying',
      interested_in: null,
      phone_or_contact: null,
      should_handoff: false,
      show_action_buttons: false,
      admin_summary: null,
    };
  }
}

module.exports = {
  generateSalesReply,
};
