/**
 * Dynamic Company, Product, Pricing, FAQ & Sales Objection-Handling Catalog.
 * Replace the placeholder details below with your actual business offerings.
 */
const CATALOG = {
  company: {
    name: 'ApexGrowth Digital Solutions',
    tagline: 'Done-For-You Performance Marketing & AI Automation for Modern Brands',
    overview:
      'We help D2C brands, coaches, and local businesses scale revenue predictably using high-converting Instagram/Meta ad funnels, WhatsApp/Telegram AI sales bots, and automated CRM workflows.',
    supportHours: 'Monday to Saturday, 10:00 AM – 7:00 PM IST (AI assistant available 24/7)',
    website: 'https://example.com',
    bookingLink: 'https://example.com/book-call',
    paymentNote: 'We accept UPI, Bank Transfer (NEFT/IMPS), Razorpay Cards, and Stripe.',
  },

  productsAndServices: [
    {
      id: 'starter-growth',
      name: 'Starter Growth Pack',
      category: 'Service / Retainer',
      price: '₹14,999 / month (or $199 / month)',
      bestFor: 'Early-stage businesses and creators starting paid Instagram ads',
      deliverables: [
        'Meta & Instagram Ad Campaign Setup (up to 3 ad sets)',
        '6 High-Converting Ad Creatives + Ad Copy per month',
        'Basic Lead Capture & Weekly Performance Report',
      ],
      turnaround: 'Live within 4 business days',
    },
    {
      id: 'ai-sales-pro',
      name: 'AI Sales & Funnel Pro',
      category: 'Flagship Package',
      price: '₹29,999 / month (or $399 / month)',
      bestFor: 'Growing brands getting 20+ daily leads that need instant 24/7 qualification & closing',
      deliverables: [
        'Everything in Starter Growth Pack',
        'Custom 24/7 AI Sales Bot (Telegram / WhatsApp) trained on your catalog',
        'Automated Lead Qualification + Instant Hot-Lead Admin Alerts',
        '12 Ad Creatives + A/B Testing + Bi-weekly Strategy Calls',
      ],
      turnaround: 'Live within 5–7 business days',
    },
    {
      id: 'enterprise-scale',
      name: 'Custom Enterprise Scale',
      category: 'Custom Solution',
      price: 'Custom Pricing (starting ₹55,000 / month)',
      bestFor: 'High-volume brands spending ₹1L+ / month on ads needing custom CRM & multi-channel AI',
      deliverables: [
        'Dedicated Growth Strategist & Creative Team',
        'Multi-channel AI Sales Agents (Telegram, WhatsApp, Instagram DM)',
        'Custom CRM / ERP / Payment Gateway Integrations',
      ],
      turnaround: 'Custom onboarding schedule',
    },
  ],

  faqs: [
    {
      q: 'Do you guarantee results or ROI?',
      a: 'While no ethical agency can guarantee exact ad ROAS, our proven creative testing framework and instant AI lead response typically improve lead-to-close rates by 2x–3x within the first 30 days.',
    },
    {
      q: 'Is there a long-term lock-in contract?',
      a: 'No long-term lock-in. All monthly plans are cancel-anytime with 7 days notice before the next billing cycle.',
    },
    {
      q: 'Is ad spend included in the package price?',
      a: 'No, ad spend is paid directly by you to Meta/Instagram so you retain 100% ownership of your ad account and pixel data.',
    },
    {
      q: 'Can I get a custom plan or a quick demo first?',
      a: 'Yes! We offer a quick 15-minute discovery call or a tailored proposal based on your current monthly leads and goals.',
    },
  ],

  objectionHandling: [
    {
      objection: 'Too expensive / budget is tight',
      guideline:
        'Acknowledge warmly, emphasize ROI (even 2–3 extra closed customers cover the Starter plan), and suggest starting with the Starter Growth Pack or booking a quick call to scope a leaner setup.',
    },
    {
      objection: 'I need to think about it / talk to my partner',
      guideline:
        'Respect their decision without pushiness. Ask what specific question or concern is holding them back so you can clarify it now, and offer to share a concise summary or schedule a quick call.',
    },
    {
      objection: 'I tried agencies before and got burned',
      guideline:
        'Validate their frustration. Explain how we keep everything transparent (ad account stays in their name, no lock-in contracts, real-time lead tracking).',
    },
    {
      objection: 'Refund or custom enterprise discount request',
      guideline:
        'Do NOT promise refunds or unapproved discounts. Politely offer to connect them with a human specialist and trigger human handoff.',
    },
  ],
};

/**
 * Formats the catalog into a clean text block for Gemini system instructions.
 */
function formatCatalogForPrompt() {
  const { company, productsAndServices, faqs, objectionHandling } = CATALOG;

  const productsText = productsAndServices
    .map(
      (p) =>
        `- ${p.name} (${p.category}) — ${p.price}\n` +
        `  Best for: ${p.bestFor}\n` +
        `  Includes: ${p.deliverables.join('; ')}\n` +
        `  Turnaround: ${p.turnaround}`
    )
    .join('\n\n');

  const faqsText = faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');

  const objectionsText = objectionHandling
    .map((o) => `- If user says "${o.objection}": ${o.guideline}`)
    .join('\n');

  return [
    `COMPANY: ${company.name} — ${company.tagline}`,
    `OVERVIEW: ${company.overview}`,
    `SUPPORT HOURS: ${company.supportHours}`,
    `WEBSITE: ${company.website} | BOOKING LINK: ${company.bookingLink}`,
    `PAYMENT METHODS: ${company.paymentNote}`,
    '',
    'PRODUCTS & PRICING TIERS:',
    productsText,
    '',
    'FREQUENTLY ASKED QUESTIONS:',
    faqsText,
    '',
    'OBJECTION HANDLING GUIDELINES:',
    objectionsText,
  ].join('\n');
}

module.exports = {
  CATALOG,
  formatCatalogForPrompt,
};
