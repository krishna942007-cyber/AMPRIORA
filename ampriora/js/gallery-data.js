/**
 * AMPRIORA Group Photo Gallery Registry & Metadata
 * Drop photos into /images/gallery/ (auto-discovered by /api/gallery)
 * and optionally add custom titles, categories, dates & captions below.
 */
(function (global) {
  const CATEGORIES = [
    'All',
    'Team & Builders',
    'Events & Seminars',
    'Hackathons',
    'Behind the Scenes',
  ];

  // Keyed by exact filename inside ampriora/images/gallery/
  const CAPTIONS = {};

  // Starter showcase frames shown only when images/gallery/ has no uploaded photos yet
  const STARTER_SLOTS = [
    {
      id: 'slot-team',
      title: 'AMPRIORA Core Team & Founders',
      category: 'Team & Builders',
      date: '2026',
      location: 'Campus HQ',
      caption: 'Full group portrait of the builders behind AMPRIORA.',
      featured: true,
      accent: 'linear-gradient(135deg, #1d4ed8 0%, #0d9488 100%)',
      tag: 'Featured Group Slot',
    },
    {
      id: 'slot-hack',
      title: 'Late-Night Build & Hackathon Sprint',
      category: 'Hackathons',
      date: '2026',
      location: 'Innovation Lab',
      caption: 'Designing, coding, and shipping AMPRIORA together.',
      featured: false,
      accent: 'linear-gradient(135deg, #0f766e 0%, #2563eb 100%)',
      tag: 'Hackathon Moment',
    },
    {
      id: 'slot-event',
      title: 'Stage Pitch & Seminar Showcase',
      category: 'Events & Seminars',
      date: '2026',
      location: 'Main Auditorium',
      caption: 'Presenting AMPRIORA live with interactive QR portfolios.',
      featured: false,
      accent: 'linear-gradient(135deg, #4f46e5 0%, #0ea5e9 100%)',
      tag: 'Event Highlight',
    },
    {
      id: 'slot-bts',
      title: 'Whiteboard Sessions & Tea Breaks',
      category: 'Behind the Scenes',
      date: '2026',
      location: 'Studio Desk',
      caption: 'Candid team laughs, architecture sketches, and celebration.',
      featured: false,
      accent: 'linear-gradient(135deg, #0284c7 0%, #059669 100%)',
      tag: 'Candid Memory',
    },
  ];

  global.AMPRIORA_GALLERY = {
    CATEGORIES,
    CAPTIONS,
    STARTER_SLOTS,
  };
})(window);
