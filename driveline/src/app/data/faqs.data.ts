export interface Faq { q: string; a: string; link?: { label: string; route: string } }

/** The questions the website was built with; the dealer's own from SNA Hub come instead once they change them. */
export const BUILT_FAQS: { title: string; items: Faq[] }[] = [
  {
    title: 'Buying a car',
    items: [
      { q: 'Are your cars checked before they go on sale?', a: 'Yes. Every vehicle has a thorough multi-point safety inspection before we offer it for sale.' },
      { q: 'Can I reserve a car?', a: "Yes. Press “Reserve it” on the car's page and we'll hold it while you arrange a visit or finance. No payment is taken online.", link: { label: 'Browse our cars', route: '/cars' } },
      { q: 'Can I book a test drive?', a: "Yes. Press “Book a test drive” on the car's page, pick a day and time, and we'll confirm it with you." },
      { q: "Can I see a car if I can't get to Peterborough?", a: "Yes. Ask for a video viewing on the car's page and we'll walk you round the car on a WhatsApp or FaceTime video call." },
      { q: 'Can I check a car’s MOT history?', a: 'Yes. Every MOT is on the official GOV.UK MOT history service; each car page links to it and shows the registration to use.' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { q: 'Do you offer finance?', a: 'Yes. We are authorised and regulated by the Financial Conduct Authority and offer finance packages for all credit histories. Monthly figures on the site are illustrative and subject to status.', link: { label: 'Finance options and calculator', route: '/finance' } },
    ],
  },
  {
    title: 'Warranty',
    items: [
      { q: 'Do your cars come with a warranty?', a: 'Every vehicle comes with our own in-house warranty: no third parties and no call-centre queues. Ask us about the cover on the car you are interested in.', link: { label: 'About our warranty', route: '/warranty' } },
      { q: 'What if something goes wrong and I live further away?', a: 'Call us directly. Whether you are local or further afield, we’ll quickly arrange to get your vehicle fixed.' },
    ],
  },
  {
    title: 'Part exchange and selling',
    items: [
      { q: 'Do you take part exchanges?', a: 'Yes. Tell us about your car and we’ll give you a fair valuation. We can collect it at a time and place that suits you.', link: { label: 'How part exchange works', route: '/part-exchange' } },
      { q: 'Will you buy my car even if I don’t buy one from you?', a: 'Yes. Use Sell Your Car to send us the details and we’ll come back with a valuation.', link: { label: 'Get a valuation', route: '/sell-your-car' } },
    ],
  },
  {
    title: 'Delivery',
    items: [
      { q: 'Do you deliver?', a: 'Yes, we deliver across the UK. Ask us for a delivery quote for the car you want and your postcode.', link: { label: 'Delivery and collection', route: '/delivery' } },
    ],
  },
];