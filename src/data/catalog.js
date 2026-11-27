/**
 * Dynamic Company, Product, Pricing, FAQ & Sales Objection-Handling Catalog for GoPay.
 */
const CATALOG = {
  company: {
    name: 'GoPay',
    tagline: 'Trusted Panel Platform — Earn 10% Commission on Every Deposit',
    overview:
      'GoPay is a trusted panel company operating reliably for the past 5 years. Users can link their bank account on GoPay to receive/process payments and earn a 10% commission on every deposit, with fast and timely withdrawals.',
    supportHours: '24/7 AI Assistant | Dedicated Human Support Team for withdrawals & agent onboarding',
    website: 'https://gopay.us.cc',
    bookingLink: 'https://gopay.us.cc',
    paymentNote: 'Minimum order/deposit is ₹500. Minimum withdrawal is ₹500 (withdrawals below ₹500 are not processed).',
  },

  productsAndServices: [
    {
      id: 'gopay-user-panel',
      name: 'GoPay User Earning Panel',
      category: 'Core Earning Program',
      price: 'Starts from ₹500 minimum order',
      bestFor: 'Users who want to link their bank account and earn steady commission on deposits',
      deliverables: [
        'Link your bank account to receive payments/orders',
        'Earn 10% commission on every deposit',
        'Minimum order: ₹500 (₹500 and above)',
        'Fast withdrawal (Minimum withdrawal: ₹500)',
      ],
      turnaround: 'Quick onboarding; withdrawals processed within a short time',
    },
    {
      id: 'gopay-referral-program',
      name: 'GoPay Referral Income Program',
      category: 'Referral Bonus',
      price: 'Free for all GoPay users',
      bestFor: 'Users who want to earn extra by referring new members',
      deliverables: [
        'Refer someone to GoPay',
        'Earn 5% referral bonus on their first-time deposit (eligible on first deposit only)',
      ],
      turnaround: 'Credited on referred user first deposit',
    },
    {
      id: 'gopay-agent-program',
      name: 'GoPay Agent / Team Partner Program',
      category: 'Agent Partnership',
      price: '7% commission per team deposit',
      bestFor: 'Leaders and agents who want to build a team and earn recurring commission',
      deliverables: [
        'Work with GoPay as an official Agent',
        'Earn 7% commission per deposit across your entire downline team',
        'Commission credited directly to your GoPay wallet',
      ],
      turnaround: 'Contact our support/human team to get onboarded as an Agent',
    },
  ],

  faqs: [
    {
      q: 'GoPay kaise kaam karta hai aur kitna commission milta hai?',
      a: 'GoPay ek trusted panel company hai jo pichhle 5 saal se chal rahi hai. Aap apna bank account link karke ₹500 ya usse upar ke orders/deposits le sakte hain, aur har deposit par aapko 10% commission milta hai.',
    },
    {
      q: 'Minimum deposit/order aur minimum withdrawal kitna hai?',
      a: 'Minimum order/deposit ₹500 hai, aur minimum withdrawal bhi ₹500 hai. ₹500 se kam amount par withdrawal nahi hoga; ₹500 ya usse upar hone par aap withdraw kar sakte hain.',
    },
    {
      q: 'Withdrawal kitne time mein aata hai, aur agar late ho toh kya karein?',
      a: 'Withdrawals thode hi time mein aur time-to-time aa jaate hain. Agar kisi ka withdrawal kabhi late ho ya koi issue aaye, toh aap hamari support team se contact kar sakte hain—team use ASAP resolve karke aapka withdrawal initiate kar degi.',
    },
    {
      q: 'Referral income kaise milti hai?',
      a: 'Agar aap kisi ko GoPay par refer karte hain, toh unke first-time deposit par aapko 5% referral income milti hai (ye sirf first deposit par eligible hoti hai).',
    },
    {
      q: 'Kya main GoPay mein as an Agent kaam kar sakta hun?',
      a: 'Haan! Aap GoPay ke saath as an Agent kaam kar sakte hain. Aapki team ke niche jitne bhi deposits aayenge, har deposit par aapko 7% commission aapke wallet mein milega. Agent banne ke liye hamari team se baat karein.',
    },
  ],

  objectionHandling: [
    {
      objection: 'Is GoPay trusted / safe? Will I get my withdrawal?',
      guideline:
        'Reassure warmly that GoPay has been running reliably for the past 5 years, is a trusted company, and withdrawals are processed time-to-time. Support is always available if anything is ever delayed.',
    },
    {
      objection: 'My withdrawal is delayed / stuck / facing a withdrawal issue',
      guideline:
        'Apologize politely, reassure them that our support team resolves withdrawal issues ASAP and initiates the payout, and trigger human handoff (should_handoff: true) so support can assist them directly.',
    },
    {
      objection: 'I want to join as an Agent / start working with a team',
      guideline:
        'Share that Agents earn 7% commission per deposit from their team directly in their wallet, and offer to connect them with our human team (or trigger human handoff if they are ready to onboard).',
    },
    {
      objection: 'Can I withdraw less than ₹500?',
      guideline:
        'Politely clarify that the minimum withdrawal limit is ₹500—withdrawals are processed once the balance is ₹500 or above.',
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
    `WEBSITE: ${company.website}`,
    `RULES & LIMITS: ${company.paymentNote}`,
    '',
    'PROGRAMS & EARNING TIERS:',
    productsText,
    '',
    'FREQUENTLY ASKED QUESTIONS:',
    faqsText,
    '',
    'OBJECTION & SUPPORT HANDLING GUIDELINES:',
    objectionsText,
  ].join('\n');
}

module.exports = {
  CATALOG,
  formatCatalogForPrompt,
};
