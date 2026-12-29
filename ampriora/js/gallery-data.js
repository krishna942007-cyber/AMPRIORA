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

  // Clean collection preview cards shown on the landing section (photos stay inside gallery.html)
  const STARTER_SLOTS = [
    {
      id: 'slot-team',
      title: 'AMPRIORA Core Team & Builders',
      category: 'Team & Builders',
      date: '2026',
      location: 'Campus HQ',
      caption: 'Explore portraits of the builders and mentors behind AMPRIORA.',
      featured: true,
      accent: 'linear-gradient(135deg, #1d4ed8 0%, #0d9488 100%)',
      tag: 'Collection 01',
    },
    {
      id: 'slot-event',
      title: 'Live Exhibition Booth & Valedictory',
      category: 'Events & Seminars',
      date: '2026',
      location: 'Auditorium & Pavilion',
      caption: 'Highlights from live showcases, stage recognition, and demos.',
      featured: false,
      accent: 'linear-gradient(135deg, #0f766e 0%, #2563eb 100%)',
      tag: 'Collection 02',
    },
    {
      id: 'slot-hack',
      title: 'Aavishkar & Innovation Sprints',
      category: 'Hackathons',
      date: '2026',
      location: 'SSGMCE Shegaon · SGBAU',
      caption: 'Research conventions, district showcases, and product sprints.',
      featured: false,
      accent: 'linear-gradient(135deg, #4f46e5 0%, #0ea5e9 100%)',
      tag: 'Collection 03',
    },
    {
      id: 'slot-bts',
      title: "Summit '26 & Candid Moments",
      category: 'Behind the Scenes',
      date: '2026',
      location: 'Summit Campus',
      caption: 'Evening team reunions, laughs, and memories between sessions.',
      featured: false,
      accent: 'linear-gradient(135deg, #0284c7 0%, #059669 100%)',
      tag: 'Collection 04',
    },
  ];

  global.AMPRIORA_GALLERY = {
    CATEGORIES,
    CAPTIONS,
    STARTER_SLOTS,
  };
})(window);
