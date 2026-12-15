/* =====================================================================
   CENTRAL ADJUSTABLE SITE CONFIG
   Edit artistLinks or per-track links here to update links site-wide.
   Leave any per-track link blank ("") to inherit from artistLinks.
   ===================================================================== */

export const POSTHOG_CONFIG = {
  projectKey: 'phc_BHtFFPXkhqfwiEjfgY2RhjqGzixwVTjbzggdSsFZDoWy',
  apiHost: 'https://us.i.posthog.com'
};

export const SITE_CONFIG = {
  siteUrl: 'https://xponentmusic.com',
  featuredTrackIndex: 2,
  bookingEmail: 'booking@xponentmusic.com',
  epkUrl: 'assets/epk/Xponent-Press-Kit.zip',
  newsletterEndpoint: '',
  artistLinks: {
    spotify: 'https://open.spotify.com/artist/1KdaHOJbWaNw5y3VehYGGS',
    appleMusic: 'https://music.apple.com/us/artist/xponent/1624481952',
    youtube: 'https://www.youtube.com/channel/UCl7XnADR6fm_rkWL6eZmIiQ',
    soundcloud: 'https://soundcloud.com/xponent-758556235',
    instagram: 'https://www.instagram.com/ther3al_xponent/',
    facebook: 'https://www.facebook.com/ther3alxponent',
    x: 'https://x.com/ther3al_xponent'
  },
  socialLabels: {
    spotify: 'Spotify',
    appleMusic: 'Apple Music',
    youtube: 'YouTube',
    soundcloud: 'SoundCloud',
    instagram: 'Instagram',
    facebook: 'Facebook',
    x: 'X'
  },
  platformLabels: {
    web: 'Web Player',
    spotify: 'Spotify',
    appleMusic: 'Apple Music',
    youtube: 'YouTube',
    soundcloud: 'SoundCloud'
  },
  tracks: [
    {
      index: 0,
      slug: 'mind-your-business',
      catalogId: 'XPN-002',
      artifactType: 'vinyl',
      isVault: false,
      badge: 'Single',
      title: 'MIND YOUR BUSINESS',
      artist: 'Xponent',
      year: '2026',
      releaseDate: '2026-05-22',
      bpm: 124,
      duration: '02:12',
      format: '12" Vinyl / Digital Master',
      accent: '#2a9d8f',
      glow: 'rgba(42, 157, 143, 0.28)',
      cover: 'assets/images/covers/mind-your-business.png',
      streamSrc: 'assets/audio/stream/mind-your-business.mp3',
      downloadSrc: 'assets/audio/stream/mind-your-business.mp3',
      downloadName: 'Xponent-Mind-Your-Business.mp3',
      videoIndex: null,
      credits: 'Written & produced by Xponent',
      story: 'Sharp-edged monochrome groove built around clipped sub-bass, tight rimshots, and nocturnal late-studio energy.',
      links: { spotify: '', appleMusic: '', youtube: '', soundcloud: '' }
    },
    {
      index: 1,
      slug: 'what-you-need',
      catalogId: 'XPN-003',
      artifactType: 'jewelcase',
      isVault: false,
      badge: 'Single',
      title: 'WHAT YOU NEED',
      artist: 'Xponent feat. Maby',
      releaseDate: '2025-12-25',
      year: '2025',
      bpm: 108,
      duration: '03:25',
      format: 'Clearcoat CD Jewel Case / Stream',
      accent: '#d62828',
      glow: 'rgba(214, 40, 40, 0.28)',
      cover: 'assets/images/covers/what-you-need.png',
      streamSrc: 'assets/audio/stream/xponent-ft-maby-what-you-need.mp3',
      downloadSrc: 'assets/audio/stream/xponent-ft-maby-what-you-need.mp3',
      downloadName: 'Xponent-ft-Maby-What-You-Need.mp3',
      videoIndex: null,
      credits: 'Xponent & Maby • Mixed at XP Studio',
      story: 'Dual-perspective collaboration weaving warm melodic chords with crisp rhythmic counterpoint between Xponent and Maby.',
      links: { spotify: '', appleMusic: '', youtube: '', soundcloud: '' }
    },
    {
      index: 2,
      slug: 'close-your-eyes',
      catalogId: 'XPN-004',
      artifactType: 'vinyl',
      isVault: false,
      badge: 'Latest release',
      title: 'CLOSE YOUR EYES',
      artist: 'Xponent',
      year: '2026',
      releaseDate: '2026-10-30',
      bpm: 96,
      duration: '02:04',
      format: '12" Vinyl / Digital Master',
      accent: '#3a86ff',
      glow: 'rgba(58, 134, 255, 0.28)',
      cover: 'assets/images/covers/close-your-eyes.png',
      streamSrc: 'assets/audio/stream/close-your-eyes.mp3',
      downloadSrc: 'assets/audio/stream/close-your-eyes.mp3',
      downloadName: 'Xponent-Close-Your-Eyes.mp3',
      videoIndex: null,
      credits: 'Written, arranged & produced by Xponent',
      story: 'Reflective waterfront cut suspended in wide stereo pads and restrained low-end pulse, engineered for late-night headphone listening.',
      links: { spotify: '', appleMusic: '', youtube: '', soundcloud: '' }
    },
    {
      index: 3,
      slug: 'ravan',
      catalogId: 'XPN-005',
      artifactType: 'jewelcase',
      isVault: false,
      badge: 'Single',
      title: 'RAVAN',
      artist: 'Xponent',
      year: '2025',
      releaseDate: '2025-09-12',
      bpm: 132,
      duration: '02:31',
      format: 'Clearcoat CD Jewel Case / Stream',
      accent: '#f4a261',
      glow: 'rgba(244, 162, 97, 0.28)',
      cover: 'assets/images/covers/ravan.png',
      streamSrc: 'assets/audio/downloads/ravan.mp3',
      downloadSrc: 'assets/audio/downloads/ravan.mp3',
      downloadName: 'Xponent-Ravan.mp3',
      videoIndex: null,
      credits: 'Written & produced by Xponent',
      story: 'High-contrast kinetic percussion and distorted harmonic stabs framed around rapid-fire cadence shifts.',
      links: { spotify: '', appleMusic: '', youtube: '', soundcloud: '' }
    },
    {
      index: 4,
      slug: 'wagwan',
      catalogId: 'XPN-006',
      artifactType: 'cassette',
      isVault: false,
      badge: 'Single',
      title: 'WAGWAN',
      artist: 'Xponent',
      year: '2025',
      releaseDate: '2025-06-10',
      bpm: 140,
      duration: '02:44',
      format: 'Chrome Type-II Cassette / Digital',
      accent: '#7209b7',
      glow: 'rgba(114, 9, 183, 0.28)',
      cover: 'assets/images/covers/wagwan.png',
      streamSrc: 'assets/audio/downloads/wagwan.mp3',
      downloadSrc: 'assets/audio/downloads/wagwan.mp3',
      downloadName: 'Xponent-Wagwan.mp3',
      videoIndex: null,
      credits: 'Sound design & production by Xponent',
      story: 'Analog tape saturation colliding with stuttered digital micro-edits, pressed symbolically onto chrome Type-II cassette.',
      links: { spotify: '', appleMusic: '', youtube: '', soundcloud: '' }
    },
    {
      index: 5,
      slug: '1-plus-1',
      catalogId: 'XPN-VLT',
      artifactType: 'cassette',
      isVault: true,
      badge: 'Vault #07',
      title: '1+1 (VAULT EDITION)',
      artist: 'Xponent',
      year: '2026',
      bpm: 120,
      duration: '02:55',
      format: 'Chrome Archive Cassette / Unreleased Master',
      accent: '#c9a227',
      glow: 'rgba(201, 162, 39, 0.28)',
      cover: 'assets/images/covers/1-plus-1.webp',
      streamSrc: 'assets/audio/stream/1-plus-1.mp3',
      downloadSrc: 'assets/audio/stream/1-plus-1.mp3',
      downloadName: 'Xponent-1-Plus-1.mp3',
      videoIndex: 0,
      credits: 'Archive vault master by Xponent',
      story: 'Hidden archive recording unlocked straight from the studio reel—raw transit rhythm paired with the official 1+1 visual.',
      links: { spotify: '', appleMusic: '', youtube: '', soundcloud: '' }
    }
  ],
  videos: [
    {
      index: 0,
      bg: 'assets/images/thumbnails/transit-station.webp',
      previewSrc: 'assets/videos/previews/1-plus-1-preview.mp4',
      label: '01 / 01 • VISUAL',
      title: '1+1',
      trackIdx: 5,
      videoSrc: 'assets/videos/1-plus-1.mp4',
      embedUrl: ''
    }
  ],
  photos: [
    { src: 'assets/images/gallery/fire-hero.webp', alt: 'Xponent Firelight Portrait', speed: 0.07 },
    { src: 'assets/images/gallery/wood-canopy-seated.webp', alt: 'Xponent Seated Under Wood Canopy', speed: -0.08 },
    { src: 'assets/images/gallery/monochrome-smile.webp', alt: 'Xponent Monochrome Smiling Portrait', speed: 0.09 },
    { src: 'assets/images/gallery/railing-shades.webp', alt: 'Xponent Glass Railing Portrait', speed: -0.07 },
    { src: 'assets/images/gallery/staircase-profile.webp', alt: 'Xponent Staircase Profile', speed: 0.06 },
    { src: 'assets/images/gallery/artistic-work-back.webp', alt: 'Xponent Artistic Work Jacket Portrait', speed: -0.09 }
  ]
};

export function resolvePlatformUrl(platform, trackIndex = null) {
  if (trackIndex !== null && SITE_CONFIG.tracks[trackIndex]?.links?.[platform]) {
    return SITE_CONFIG.tracks[trackIndex].links[platform];
  }
  return SITE_CONFIG.artistLinks[platform] || '';
}
