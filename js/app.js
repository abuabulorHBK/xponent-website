import { SITE_CONFIG, resolvePlatformUrl } from './config.js';
import { initAnalytics, trackEvent, trackPageView, getAnalyticsChoice } from './analytics.js';
import {
  initAudio,
  loadTrack,
  playTrack,
  pauseTrack,
  toggleTrack,
  triggerStreamSelection,
  setPlatformSelection,
  getSelectedPlatform,
  getCurrentTrackIndex,
  isAudioPlaying,
  getProgressRatio,
  seekByRatio,
  renderWaveformSVG
} from './audio.js';
import {
  initStage3D,
  setStageTrackTheme,
  setStagePlayback,
  setStageVaultUnlocked
} from './stage3d.js';

let currentPage = 'home';
let pageNavigationReady = false;
let vaultUnlocked = false;
let activeLinerTrackIndex = SITE_CONFIG.featuredTrackIndex;

// Video Modal State
let videoIndex = 0;
let visualAnimId = null;

// Photo Lightbox State
let photoIndex = 0;

function withViewTransition(fn) {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof document.startViewTransition !== 'function' || reduced) {
    fn();
    return;
  }
  try {
    const vt = document.startViewTransition(fn);
    vt?.ready?.catch(() => {});
    vt?.updateCallbackDone?.catch(() => {});
    vt?.finished?.catch(() => {});
  } catch (_) {
    fn();
  }
}

function generateBarcodeSVG(catalogId) {
  const width = 94;
  const height = 22;
  let x = 0;
  let bars = '';
  for (let i = 0; i < catalogId.length; i++) {
    const code = catalogId.charCodeAt(i);
    for (let b = 0; b < 4; b++) {
      const w = ((code >> b) & 1) ? 2.5 : 1.2;
      if (x + w <= width) {
        bars += `<rect x="${x.toFixed(1)}" y="0" width="${w}" height="${height}" fill="currentColor"/>`;
      }
      x += w + (((code + b) % 3) + 1);
    }
  }
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${bars}</svg>`;
}

function buildSpecimenCard(track, layoutVariant) {
  const numLabel = track.isVault ? '07' : String(track.index + 1).padStart(2, '0');
  const article = document.createElement('article');
  article.className = `specimen-card layout-${layoutVariant}`;
  article.dataset.card = String(track.index);
  article.dataset.slug = track.slug;
  article.id = `specimen-${track.slug}`;

  const watchVisualHtml =
    track.videoIndex !== null
      ? `<button type="button" class="watch-visual-pill" data-watch-video="${track.videoIndex}">WATCH VISUAL</button>`
      : '';

  article.innerHTML = `
    <div class="specimen-meta-col">
      <div>
        <div class="specimen-head">
          <span class="specimen-number">#${numLabel}</span>
          <div class="specimen-badges">
            <span class="specimen-tag">${track.badge}</span>
            <span class="specimen-tag">${track.catalogId}</span>
            <span class="playing-indicator" aria-live="polite">
              <span class="eq-bars" aria-hidden="true"><span></span><span></span><span></span></span>
              PLAYING
            </span>
          </div>
        </div>

        <div class="specimen-title-row" style="margin-top:18px;">
          <div>
            <h2 class="specimen-title">${track.title}</h2>
            <p class="specimen-artist">${track.artist}</p>
          </div>
          <div class="specimen-barcode">
            ${generateBarcodeSVG(track.catalogId)}
            <span>${track.catalogId}</span>
          </div>
        </div>

        <div class="specimen-spec-table" style="margin-top:20px;">
          <div class="spec-cell">
            <span class="spec-label">Release Year</span>
            <span class="spec-value">${track.year}</span>
          </div>
          <div class="spec-cell">
            <span class="spec-label">Tempo / Runtime</span>
            <span class="spec-value">${track.bpm} BPM &bull; ${track.duration}</span>
          </div>
          <div class="spec-cell spec-cell--full">
            <span class="spec-label">Format</span>
            <span class="spec-value">${track.format}</span>
          </div>
          <div class="spec-cell spec-cell--full">
            <span class="spec-label">Credits</span>
            <span class="spec-value">${track.credits}</span>
          </div>
        </div>
      </div>

      <div>
        <div class="specimen-actions">
          <a href="#music/${track.slug}" class="specimen-btn specimen-btn--primary stream-action" data-track="${track.index}">Stream</a>
          <a href="${track.downloadSrc}" download="${track.downloadName}" class="specimen-btn">Download</a>
          <button type="button" class="specimen-btn" data-liner-notes="${track.index}">Liner Notes</button>
          ${watchVisualHtml}
        </div>
        <div class="specimen-platforms" data-track-platforms="${track.index}" style="margin-top:14px;">
          <a href="#" data-platform-link="spotify" target="_blank" rel="noopener noreferrer">Spotify</a>
          <a href="#" data-platform-link="appleMusic" target="_blank" rel="noopener noreferrer">Apple Music</a>
          <a href="#" data-platform-link="youtube" target="_blank" rel="noopener noreferrer">YouTube</a>
          <a href="#" data-platform-link="soundcloud" target="_blank" rel="noopener noreferrer">SoundCloud</a>
        </div>
      </div>
    </div>

    <div class="specimen-dock-col">
      <div class="specimen-dock-window play-trigger" role="button" tabindex="0"
        data-track="${track.index}" data-specimen-dock="${track.index}"
        aria-label="Play or pause ${track.title}">
        <div class="css3d-artifact" aria-hidden="true">
          <div class="css3d-disc"></div>
          <div class="css3d-sleeve" style="background-image:url('${track.cover}')"></div>
        </div>
        <span class="dock-corner-label">${track.artifactType.toUpperCase()} // ${track.catalogId}</span>
        <span class="dock-play-pill" data-dock-play-label>PLAY</span>
      </div>
    </div>
  `;

  return article;
}

function renderSpecimenCatalogue() {
  const container = document.getElementById('specimenList');
  if (!container) return;
  container.innerHTML = '';

  const layouts = ['center', 'right', 'left', 'center', 'right', 'left', 'center'];
  const publicTracks = SITE_CONFIG.tracks.filter((t) => !t.isVault);
  const vaultTrack = SITE_CONFIG.tracks.find((t) => t.isVault);

  publicTracks.forEach((track, idx) => {
    container.appendChild(buildSpecimenCard(track, layouts[idx % layouts.length]));

    // Editorial interlude after the featured release.
    if (idx === 2) {
      const interlude = document.createElement('div');
      interlude.className = 'editorial-interlude';
      interlude.innerHTML = `
        <div class="interlude-headline">
          STORIES IN <img class="inline-thumb" src="assets/images/covers/close-your-eyes.png" alt=""> <br>
          EVERY <img class="inline-thumb" src="assets/images/covers/what-you-need.png" alt=""> FREQUENCY
        </div>
        <div class="interlude-stamp">ORIGINAL MASTER &bull; DIRECT STREAM</div>
      `;
      container.appendChild(interlude);
    }
  });

  if (vaultTrack) {
    const vaultWrapper = document.createElement('div');
    vaultWrapper.id = 'vaultContainer';
    if (vaultUnlocked) {
      vaultTrack._unlocked = true;
      vaultWrapper.appendChild(buildSpecimenCard(vaultTrack, 'center'));
    } else {
      vaultWrapper.innerHTML = `
        <div class="vault-slot-locked" id="vaultLockedSlot" role="button" tabindex="0"
          aria-label="Locked Vault Release #07. Click 3 times or press V to unlock.">
          <div>
            <strong>#07 // VAULT LOCKED &mdash; ${vaultTrack.catalogId}</strong>
            <p style="font-size:0.78rem;color:var(--ink-muted);margin-top:4px;">Unreleased archive master stored offline.</p>
          </div>
          <span>CLICK 3X OR PRESS [V] TO UNLOCK</span>
        </div>
      `;
    }
    container.appendChild(vaultWrapper);
  }

  applyConfigurableLinks();
  wireSpecimenInteractions();
}

function renderHeroFallbackAndCrateFallback() {
  const heroFallback = document.getElementById('heroFallbackStage');
  if (heroFallback) {
    const featuredTrack = SITE_CONFIG.tracks[SITE_CONFIG.featuredTrackIndex];
    const heroTracks = [
      featuredTrack,
      ...SITE_CONFIG.tracks
        .filter((track) => !track.isVault && track.index !== featuredTrack.index)
        .slice(0, 2)
    ];
    heroFallback.innerHTML = heroTracks
      .map(
        (t) =>
          `<button type="button" class="play-trigger" data-track="${t.index}" style="border:1px solid var(--ink);background:none;padding:0;cursor:pointer;" aria-label="Play ${t.title}">
            <img src="${t.cover}" alt="${t.title}" decoding="async" style="width:92px;height:92px;object-fit:cover;display:block;">
          </button>`
      )
      .join('');
  }

  const crateFallback = document.getElementById('crateFallbackStage');
  if (crateFallback) {
    crateFallback.innerHTML = SITE_CONFIG.tracks
      .filter((t) => !t.isVault || vaultUnlocked)
      .map((t) => `<img class="crate-fallback-card" src="${t.cover}" alt="${t.title}" loading="lazy" decoding="async">`)
      .join('');
  }
}

function renderVideosAndPhotos() {
  const videoCollage = document.getElementById('videoCollage');
  if (videoCollage) {
    videoCollage.innerHTML = SITE_CONFIG.videos
      .map(
        (vid) => `
      <button type="button" class="video-card" data-video="${vid.index}" aria-label="Play ${vid.title} Video">
        <img src="${vid.bg}" alt="${vid.title} Visual" loading="lazy" decoding="async">
        <video class="video-hover-preview" muted loop playsinline webkit-playsinline preload="none" data-preview-src="${vid.previewSrc}"></video>
        <div class="video-play-circle" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="white">
            <polygon points="5,3 19,12 5,21"></polygon>
          </svg>
        </div>
        <div class="video-card-info">
          <div class="video-card-label">${vid.label}</div>
          <div class="video-card-title">${vid.title}</div>
        </div>
      </button>
    `
      )
      .join('');

    const canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
    videoCollage.querySelectorAll('.video-card').forEach((card) => {
      const previewEl = card.querySelector('.video-hover-preview');
      if (canHover) {
        card.addEventListener('mouseenter', () => {
          if (!previewEl) return;
          if (!previewEl.src) previewEl.src = previewEl.dataset.previewSrc;
          card.classList.add('is-previewing');
          previewEl.play().catch(() => {});
        });
        card.addEventListener('mouseleave', () => {
          if (!previewEl) return;
          card.classList.remove('is-previewing');
          previewEl.pause();
        });
      }
      card.addEventListener('click', () => {
        const idx = parseInt(card.getAttribute('data-video'), 10);
        openVideoSession(idx);
      });
    });
  }

  const photosGrid = document.getElementById('photosGrid');
  if (photosGrid) {
    photosGrid.innerHTML = SITE_CONFIG.photos
      .map(
        (photo, idx) => `
      <div class="photo-tile" data-photo="${idx}" data-parallax-speed="${photo.speed}">
        <img src="${photo.src}" alt="${photo.alt}" loading="lazy" decoding="async">
        <span class="photo-tile-caption">${photo.alt}</span>
      </div>
    `
      )
      .join('');

    photosGrid.querySelectorAll('.photo-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        openPhotoLightbox(parseInt(tile.getAttribute('data-photo'), 10));
      });
    });
  }
}

function renderContactPortalLists() {
  const contactTrackList = document.getElementById('contactTrackList');
  if (contactTrackList) {
    contactTrackList.innerHTML = '';
    SITE_CONFIG.tracks
      .filter((t) => !t.isVault || vaultUnlocked)
      .forEach((track) => {
        const row = document.createElement('div');
        row.className = 'contact-track-row';
        row.innerHTML = `
          <div>
            <span class="contact-track-title">${track.title}</span>
            <span class="contact-track-artist">${track.artist} &bull; ${track.catalogId}</span>
          </div>
          <a href="#music/${track.slug}" class="contact-track-link stream-action" data-track="${track.index}">Stream</a>
        `;
        contactTrackList.appendChild(row);
      });
  }

  const contactLinkList = document.getElementById('contactLinkList');
  if (contactLinkList) {
    contactLinkList.innerHTML = '';
    Object.entries(SITE_CONFIG.artistLinks).forEach(([platform, url]) => {
      const link = document.createElement('a');
      link.className = 'contact-link';
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dataset.social = platform;
      link.innerHTML = `<span>${SITE_CONFIG.socialLabels[platform] || platform}</span><span aria-hidden="true">&#8599;</span>`;
      contactLinkList.appendChild(link);
    });
  }
}

function applyConfigurableLinks() {
  document.querySelectorAll('a[data-social]').forEach((link) => {
    const key = link.getAttribute('data-social');
    const url = SITE_CONFIG.artistLinks[key];
    if (url) {
      link.href = url;
      link.style.display = '';
    } else {
      link.style.display = 'none';
    }
  });

  document.querySelectorAll('[data-track-platforms]').forEach((group) => {
    const idx = parseInt(group.getAttribute('data-track-platforms'), 10);
    group.querySelectorAll('a[data-platform-link]').forEach((link) => {
      const platform = link.getAttribute('data-platform-link');
      const url = resolvePlatformUrl(platform, idx);
      if (url) {
        link.href = url;
        link.style.display = '';
      } else {
        link.style.display = 'none';
      }
    });
  });
}

function wireSpecimenInteractions() {
  document.querySelectorAll('.play-trigger').forEach((el) => {
    if (el.dataset.wired) return;
    el.dataset.wired = '1';
    const activate = (e) => {
      e.preventDefault();
      const idx = parseInt(el.getAttribute('data-track'), 10);
      toggleTrack(idx);
    };
    el.addEventListener('click', activate);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') activate(e);
    });
  });

  document.querySelectorAll('.stream-action').forEach((el) => {
    if (el.dataset.wired) return;
    el.dataset.wired = '1';
    el.addEventListener('click', (e) => {
      if (getSelectedPlatform() === 'web') {
        e.preventDefault();
      }
      const idx = parseInt(el.getAttribute('data-track'), 10);
      triggerStreamSelection(idx);
    });
  });

  document.querySelectorAll('[data-liner-notes]').forEach((btn) => {
    if (btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-liner-notes'), 10);
      openLinerNotesDrawer(idx);
    });
  });

  document.querySelectorAll('[data-watch-video]').forEach((btn) => {
    if (btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.addEventListener('click', () => {
      const vidIdx = parseInt(btn.getAttribute('data-watch-video'), 10);
      openVideoSession(vidIdx);
    });
  });

  // Locked Vault 3-click trigger
  const vaultSlot = document.getElementById('vaultLockedSlot');
  if (vaultSlot) {
    let clicks = 0;
    let timer = null;
    vaultSlot.addEventListener('click', () => {
      clicks += 1;
      clearTimeout(timer);
      timer = setTimeout(() => {
        clicks = 0;
      }, 900);
      if (clicks >= 3) {
        unlockVault();
      }
    });
  }
}

export function unlockVault() {
  if (vaultUnlocked) return;
  vaultUnlocked = true;
  const vaultTrack = SITE_CONFIG.tracks.find((t) => t.isVault);
  if (vaultTrack) vaultTrack._unlocked = true;

  setStageVaultUnlocked(true);
  renderSpecimenCatalogue();
  renderContactPortalLists();
  renderHeroFallbackAndCrateFallback();
  setPlatformSelection(getSelectedPlatform(), false);

  trackEvent('vault_unlocked', { track: vaultTrack?.title || '1+1 (VAULT EDITION)' });
}

/* =====================================================================
   LINER NOTES DRAWER & DEEP LINKING
   ===================================================================== */
const linerDrawer = document.getElementById('linerNotesDrawer');
const linerBackdrop = document.getElementById('linerDrawerBackdrop');

export function openLinerNotesDrawer(trackIdx, updateUrl = true) {
  const track = SITE_CONFIG.tracks[trackIdx];
  if (!track) return;
  activeLinerTrackIndex = trackIdx;

  const populate = () => {
    document.getElementById('linerDrawerCatalog').textContent = `${track.catalogId} • LINER NOTES`;
    const coverEl = document.getElementById('linerDrawerCover');
    coverEl.src = track.cover;
    coverEl.alt = `${track.title} Cover`;
    document.getElementById('linerDrawerTitle').textContent = track.title;
    document.getElementById('linerDrawerArtist').textContent = track.artist;

    document.getElementById('linerDrawerSpecs').innerHTML = `
      <div><span>Year</span>${track.year}</div>
      <div><span>Tempo</span>${track.bpm} BPM</div>
      <div><span>Runtime</span>${track.duration}</div>
      <div><span>Format</span>${track.artifactType.toUpperCase()}</div>
      <div style="grid-column:1/-1;"><span>Credits</span>${track.credits}</div>
    `;
    document.getElementById('linerDrawerStory').textContent = track.story;

    const dlBtn = document.getElementById('linerDrawerDownloadBtn');
    dlBtn.href = track.downloadSrc;
    dlBtn.setAttribute('download', track.downloadName);

    const platformsEl = document.getElementById('linerDrawerPlatforms');
    platformsEl.innerHTML = ['spotify', 'appleMusic', 'youtube', 'soundcloud']
      .map((p) => {
        const url = resolvePlatformUrl(p, track.index);
        if (!url) return '';
        return `<a href="${url}" data-platform-link="${p}" target="_blank" rel="noopener noreferrer"><span>${SITE_CONFIG.platformLabels[p]}</span><span>&#8599;</span></a>`;
      })
      .join('');

    const waveformHost = document.getElementById('linerDrawerWaveform');
    const ratio = getCurrentTrackIndex() === track.index ? getProgressRatio() : 0;
    renderWaveformSVG(waveformHost, track.slug, ratio, (seekRatio) => {
      seekByRatio(seekRatio, track.index);
    });

    linerBackdrop?.classList.add('active');
    linerDrawer?.classList.add('active');
    linerDrawer?.setAttribute('aria-hidden', 'false');
    document.body.classList.add('drawer-open');
  };

  withViewTransition(populate);

  if (updateUrl) {
    history.replaceState(null, '', `#music/${track.slug}`);
  }
  trackEvent('liner_notes_open', { track: track.title, slug: track.slug });
}

export function closeLinerNotesDrawer() {
  if (!linerDrawer?.classList.contains('active')) return;
  withViewTransition(() => {
    linerBackdrop?.classList.remove('active');
    linerDrawer?.classList.remove('active');
    linerDrawer?.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('drawer-open');
  });
}

/* =====================================================================
   VIDEO MODAL
   ===================================================================== */
const videoModal = document.getElementById('videoModal');
const localVideoPlayer = document.getElementById('localVideoPlayer');
const videoFrame = document.getElementById('videoFrame');
const visualStage = document.getElementById('visualStage');
const modalVideoTag = document.getElementById('modalVideoTag');
const modalVideoTitle = document.getElementById('modalVideoTitle');
const visualPlayToggle = document.getElementById('visualPlayToggle');
const visualCanvas = document.getElementById('visualCanvas');
const vctx = visualCanvas ? visualCanvas.getContext('2d') : null;

function drawVisualFrame(timestamp) {
  if (!vctx || !visualCanvas || !visualStage) return;
  const width = (visualCanvas.width = visualStage.clientWidth);
  const height = (visualCanvas.height = visualStage.clientHeight);
  vctx.clearRect(0, 0, width, height);

  const bars = 48;
  const barW = Math.max(4, (width * 0.72) / bars);
  const startX = (width - bars * barW) / 2;
  const baseY = height * 0.56;
  const t = timestamp * 0.004;
  const active = isAudioPlaying();

  for (let i = 0; i < bars; i++) {
    const wave = Math.abs(Math.sin(t + i * 0.37) * Math.cos(t * 0.6 - i * 0.19));
    const h = active ? 14 + wave * 110 : 8;
    vctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    vctx.fillRect(startX + i * barW, baseY - h / 2, Math.max(2, barW - 4), h);
  }
  visualAnimId = requestAnimationFrame(drawVisualFrame);
}

export function openVideoSession(index = 0) {
  videoIndex = index;
  const current = SITE_CONFIG.videos[videoIndex];
  if (!current) return;
  trackEvent('video_open', { video: current.title });

  if (current.videoSrc || current.embedUrl) {
    pauseTrack(false);
  }

  const open = () => {
    if (current.videoSrc) {
      pauseTrack(false);
      visualStage.style.display = 'none';
      videoFrame.style.display = 'none';
      videoFrame.src = '';
      localVideoPlayer.style.display = 'block';
      localVideoPlayer.poster = current.bg;
      localVideoPlayer.src = current.videoSrc;
      localVideoPlayer.play().catch(() => {});
    } else if (current.embedUrl) {
      pauseTrack(false);
      visualStage.style.display = 'none';
      localVideoPlayer.style.display = 'none';
      localVideoPlayer.pause();
      videoFrame.style.display = 'block';
      videoFrame.src = current.embedUrl;
    } else {
      localVideoPlayer.style.display = 'none';
      localVideoPlayer.pause();
      videoFrame.style.display = 'none';
      videoFrame.src = '';
      visualStage.style.display = 'flex';
      visualStage.style.backgroundImage = `url('${current.bg}')`;
      modalVideoTag.textContent = `XPONENT • ${current.label}`;
      modalVideoTitle.textContent = current.title;
      loadTrack(current.trackIdx);
      playTrack(true);
      visualPlayToggle.textContent = 'PAUSE SESSION';
      if (visualAnimId) cancelAnimationFrame(visualAnimId);
      visualAnimId = requestAnimationFrame(drawVisualFrame);
    }

    videoModal.classList.add('active');
    document.body.classList.add('modal-open');
  };

  withViewTransition(open);
}

export function closeVideoModal() {
  if (!videoModal || !videoModal.classList.contains('active')) return;
  const close = () => {
    videoModal.classList.remove('active');
    document.body.classList.remove('modal-open');
    localVideoPlayer.pause();
    localVideoPlayer.removeAttribute('src');
    localVideoPlayer.load();
    videoFrame.src = '';
    if (visualAnimId) {
      cancelAnimationFrame(visualAnimId);
      visualAnimId = null;
    }
    pauseTrack(false);
  };
  withViewTransition(close);
}

/* =====================================================================
   PHOTO LIGHTBOX + SWIPE
   ===================================================================== */
const photoModal = document.getElementById('photoModal');
const photoModalImg = document.getElementById('photoModalImg');

function showPhoto(index) {
  const photos = SITE_CONFIG.photos;
  photoIndex = (index + photos.length) % photos.length;
  photoModalImg.src = photos[photoIndex].src;
  photoModalImg.alt = photos[photoIndex].alt;
}

function openPhotoLightbox(index) {
  withViewTransition(() => {
    showPhoto(index);
    photoModal.classList.add('active');
    document.body.classList.add('modal-open');
  });
  trackEvent('photo_open', { photo: SITE_CONFIG.photos[photoIndex].alt });
}

function closePhotoLightbox() {
  if (!photoModal.classList.contains('active')) return;
  withViewTransition(() => {
    photoModal.classList.remove('active');
    document.body.classList.remove('modal-open');
  });
}

/* =====================================================================
   NAVIGATION, DEEP LINKING & PARALLAX
   ===================================================================== */
const VALID_PAGES = ['home', 'music', 'videos', 'photos', 'contact'];

function setActiveNav(pageName) {
  currentPage = pageName;
  document.querySelectorAll('[data-page-link]').forEach((link) => {
    if (link.classList.contains('logo')) return;
    link.classList.toggle('active', link.getAttribute('data-page-link') === pageName);
  });
}

function scrollToSection(sectionId, updateHash = true) {
  const targetId = VALID_PAGES.includes(sectionId) ? sectionId : 'home';
  const el = document.getElementById(targetId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  setActiveNav(targetId);
  if (updateHash) {
    history.replaceState(null, '', `#${targetId}`);
  }
}

function handleHashRoute(hashStr) {
  const clean = (hashStr || '').replace('#', '').trim().toLowerCase();
  if (!clean) return;

  if (clean.startsWith('music/')) {
    const slug = clean.slice(6);
    const found = SITE_CONFIG.tracks.find((t) => t.slug === slug);
    if (found) {
      if (found.isVault && !vaultUnlocked) unlockVault();
      const cardEl = document.getElementById(`specimen-${found.slug}`);
      cardEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (found.index !== getCurrentTrackIndex()) loadTrack(found.index);
      openLinerNotesDrawer(found.index, false);
      setActiveNav('music');
      return;
    }
  }

  if (VALID_PAGES.includes(clean)) {
    scrollToSection(clean, false);
  }
}

function initScrollObservers() {
  if ('IntersectionObserver' in window) {
    const sections = VALID_PAGES.map((id) => document.getElementById(id)).filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageName = entry.target.getAttribute('data-page');
            if (pageName && pageName !== currentPage) {
              setActiveNav(pageName);
              if (pageNavigationReady) trackPageView(pageName);
            }
          }
        });
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.01 }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  // Subtle multi-speed parallax in Act 4 photos
  let parallaxTicking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (parallaxTicking || document.body.classList.contains('fallback-3d')) return;
      parallaxTicking = true;
      requestAnimationFrame(() => {
        const curtain = document.getElementById('curtainAct');
        if (curtain) {
          const rect = curtain.getBoundingClientRect();
          if (rect.top < window.innerHeight && rect.bottom > 0) {
            const offset = rect.top - window.innerHeight * 0.5;
            document.querySelectorAll('.photo-tile[data-parallax-speed]').forEach((tile) => {
              const speed = parseFloat(tile.getAttribute('data-parallax-speed')) || 0;
              tile.style.transform = `translate3d(0, ${(offset * speed).toFixed(1)}px, 0)`;
            });
          }
        }
        parallaxTicking = false;
      });
    },
    { passive: true }
  );
}

/* =====================================================================
   BOOT APPLICATION
   ===================================================================== */
function boot() {
  initAnalytics(() => currentPage);
  renderSpecimenCatalogue();
  renderVideosAndPhotos();
  renderContactPortalLists();
  renderHeroFallbackAndCrateFallback();

  initAudio({
    getCurrentPage: () => currentPage,
    onTrackChange: (track) => {
      setStageTrackTheme(track.accent);
    },
    onPlaybackChange: (playing, idx) => {
      setStagePlayback(playing, idx);
    },
    onPlatformChange: (platform) => {
      const summary = document.getElementById('platformActiveSummary');
      if (summary) {
        summary.textContent =
          platform === 'web'
            ? 'DIRECT MASTER AUDIO'
            : `ROUTING VIA ${SITE_CONFIG.platformLabels[platform].toUpperCase()}`;
      }
    },
    onCloseVideoModal: closeVideoModal,
    onOpenLinerNotes: (idx) => openLinerNotesDrawer(idx, true)
  });

  initStage3D({
    onArtifactClick: (idx) => {
      toggleTrack(idx);
    }
  });

  // Hero & Catalog actions
  document.getElementById('heroPlayBtn')?.addEventListener('click', () => {
    toggleTrack(SITE_CONFIG.featuredTrackIndex);
  });
  document.getElementById('playCatalogBtn')?.addEventListener('click', () => {
    const plat = getSelectedPlatform();
    if (plat !== 'web') {
      const url = resolvePlatformUrl(plat);
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    loadTrack(0);
    playTrack();
  });

  // Platform pills
  document.querySelectorAll('.platform-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPlatformSelection(btn.getAttribute('data-platform'), true);
    });
  });

  // Watermark triple-click vault unlock & [V] key
  const watermark = document.getElementById('catalogWatermark');
  if (watermark) {
    let wmClicks = 0;
    let wmTimer = null;
    watermark.addEventListener('click', () => {
      wmClicks += 1;
      clearTimeout(wmTimer);
      wmTimer = setTimeout(() => {
        wmClicks = 0;
      }, 900);
      if (wmClicks >= 3) unlockVault();
    });
  }

  // Nav links
  document.querySelectorAll('[data-page-link]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      scrollToSection(link.getAttribute('data-page-link'), true);
    });
  });

  // Back to Top
  document.getElementById('backToTopBtn')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setActiveNav('home');
    history.replaceState(null, '', '#home');
  });

  // Contact Portal choices
  const contactChoices = document.querySelectorAll('[data-contact-view]');
  const contactPanels = document.querySelectorAll('[data-contact-panel]');
  contactChoices.forEach((choice) => {
    choice.addEventListener('click', () => {
      const selectedView = choice.getAttribute('data-contact-view');
      contactChoices.forEach((item) => item.setAttribute('aria-pressed', String(item === choice)));
      contactPanels.forEach((panel) => {
        panel.hidden = panel.getAttribute('data-contact-panel') !== selectedView;
      });
      trackEvent('artist_profile_section_open', { section: selectedView });
    });
  });

  // EPK & Drop Alert Form
  document.getElementById('epkDownloadBtn')?.addEventListener('click', async () => {
    const status = document.getElementById('epkStatus');
    try {
      const res = await fetch(SITE_CONFIG.epkUrl, { method: 'HEAD' });
      if (res.ok) {
        const a = document.createElement('a');
        a.href = SITE_CONFIG.epkUrl;
        a.download = 'Xponent-Press-Kit.zip';
        a.click();
        trackEvent('file_download', { file_name: 'Xponent-Press-Kit.zip' });
        if (status) status.textContent = 'Downloading Press Kit...';
        return;
      }
    } catch (_) {}
    if (status) {
      status.innerHTML = `EPK archive prepared on request — <a href="mailto:${SITE_CONFIG.bookingEmail}?subject=XPONENT%20Press%20Kit%20Request" style="text-decoration:underline;">request press kit via ${SITE_CONFIG.bookingEmail}</a>.`;
    }
  });

  document.getElementById('dropAlertForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('dropAlertEmail');
    const status = document.getElementById('dropAlertStatus');
    const email = emailInput?.value.trim();
    if (!email) return;

    if (SITE_CONFIG.newsletterEndpoint) {
      try {
        const res = await fetch(SITE_CONFIG.newsletterEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        if (res.ok) {
          if (status) status.textContent = `Confirmed — ${email} is subscribed for upcoming drops.`;
          emailInput.value = '';
          return;
        }
      } catch (_) {}
    }

    if (status) {
      status.innerHTML = `Opening direct alert request for ${email} &mdash; <a href="mailto:${SITE_CONFIG.bookingEmail}?subject=Drop%20Alert%20Signup&body=Please%20add%20${encodeURIComponent(email)}%20to%20XPONENT%20release%20alerts." style="text-decoration:underline;">send via email</a>.`;
    }
  });

  // Liner Notes Drawer Controls
  document.getElementById('closeLinerDrawer')?.addEventListener('click', closeLinerNotesDrawer);
  linerBackdrop?.addEventListener('click', closeLinerNotesDrawer);
  document.getElementById('linerDrawerPlayBtn')?.addEventListener('click', () => {
    toggleTrack(activeLinerTrackIndex);
  });
  document.getElementById('linerDrawerCopyBtn')?.addEventListener('click', async (e) => {
    const track = SITE_CONFIG.tracks[activeLinerTrackIndex];
    const url = `${SITE_CONFIG.siteUrl}/#music/${track.slug}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    e.target.textContent = 'COPIED!';
    setTimeout(() => {
      e.target.textContent = 'COPY TRACK LINK';
    }, 1800);
  });

  // Video Modal Events
  localVideoPlayer?.addEventListener('play', () => {
    trackEvent('video_play', { video: SITE_CONFIG.videos[videoIndex]?.title });
  });
  localVideoPlayer?.addEventListener('ended', () => {
    trackEvent('video_complete', { video: SITE_CONFIG.videos[videoIndex]?.title });
  });
  visualPlayToggle?.addEventListener('click', () => {
    if (!isAudioPlaying()) {
      playTrack(true);
      visualPlayToggle.textContent = 'PAUSE SESSION';
    } else {
      pauseTrack(true);
      visualPlayToggle.textContent = 'RESUME SESSION';
    }
  });
  document.getElementById('closeVideoModal')?.addEventListener('click', closeVideoModal);
  videoModal?.addEventListener('click', (e) => {
    if (e.target === videoModal) closeVideoModal();
  });

  // Photo Lightbox Controls & Touch Swipe
  document.getElementById('prevPhoto')?.addEventListener('click', () => showPhoto(photoIndex - 1));
  document.getElementById('nextPhoto')?.addEventListener('click', () => showPhoto(photoIndex + 1));
  document.getElementById('closePhotoModal')?.addEventListener('click', closePhotoLightbox);
  photoModal?.addEventListener('click', (e) => {
    if (e.target === photoModal) closePhotoLightbox();
  });
  let touchStartX = 0;
  photoModal?.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0]?.clientX || 0;
  }, { passive: true });
  photoModal?.addEventListener('touchend', (e) => {
    const dx = (e.changedTouches[0]?.clientX || 0) - touchStartX;
    if (Math.abs(dx) > 45) {
      showPhoto(dx < 0 ? photoIndex + 1 : photoIndex - 1);
    }
  }, { passive: true });

  // Global Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') {
      closeVideoModal();
      closePhotoLightbox();
      closeLinerNotesDrawer();
    } else if (photoModal?.classList.contains('active')) {
      if (e.key === 'ArrowLeft') showPhoto(photoIndex - 1);
      if (e.key === 'ArrowRight') showPhoto(photoIndex + 1);
    } else if ((e.key === 'v' || e.key === 'V') && !e.metaKey && !e.ctrlKey) {
      unlockVault();
    }
  });

  // Hash Routing & Initial Deep Link
  window.addEventListener('hashchange', () => handleHashRoute(window.location.hash));
  initScrollObservers();

  if (window.location.hash) {
    handleHashRoute(window.location.hash);
  }
  playTrack(false, true);
  pageNavigationReady = true;
  if (getAnalyticsChoice() === 'accepted') trackPageView(currentPage);
}

boot();
