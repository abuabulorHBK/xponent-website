import { SITE_CONFIG, resolvePlatformUrl } from './config.js';
import { trackEvent } from './analytics.js';

const PLATFORM_STORAGE_KEY = 'xponent_preferred_platform';
const FALLBACK_WAVEFORM = Array.from({ length: 72 }, (_, i) =>
  Number((0.25 + 0.55 * Math.abs(Math.sin(i * 0.31) * Math.cos(i * 0.13))).toFixed(3))
);

let tracks = SITE_CONFIG.tracks;
let trackIndex = SITE_CONFIG.featuredTrackIndex;
let userPaused = false;
let selectedPlatform = 'web';
let waveformsMap = {};
let audioCtx = null;
let analyser = null;
let freqBins = null;
let sourceNode = null;
let vizRafId = null;

let hooks = {
  getCurrentPage: () => 'home',
  onTrackChange: () => {},
  onPlaybackChange: () => {},
  onPlatformChange: () => {},
  onCloseVideoModal: () => {},
  onOpenLinerNotes: () => {}
};

const activeWaveforms = new Set();

const audio = document.getElementById('audioEngine');
const playPauseBtn = document.getElementById('playPauseBtn');
const prevTrackBtn = document.getElementById('prevTrack');
const nextTrackBtn = document.getElementById('nextTrack');
const playerTitle = document.getElementById('playerTitle');
const playerArtist = document.getElementById('playerArtist');
const playerCover = document.getElementById('playerCover');
const playbackStatus = document.getElementById('audioPlaybackStatus');
const progressBar = document.getElementById('progressBar');
const progressFill = document.getElementById('progressFill');
const mobileProgressBar = document.getElementById('mobileProgressBar');
const mobileProgressFill = document.getElementById('mobileProgressFill');
const currentTimeEl = document.getElementById('currentTime');
const durationTimeEl = document.getElementById('durationTime');
const audioVizCanvas = document.getElementById('audioBarVisualizer');
const vizCtx = audioVizCanvas ? audioVizCanvas.getContext('2d') : null;

// Mobile Now Playing Sheet elements
const mobileSheet = document.getElementById('mobileNowPlayingSheet');
const mobileSheetCover = document.getElementById('mobileSheetCover');
const mobileSheetTitle = document.getElementById('mobileSheetTitle');
const mobileSheetArtist = document.getElementById('mobileSheetArtist');
const mobileSheetMeta = document.getElementById('mobileSheetMeta');
const mobileSheetWaveform = document.getElementById('mobileSheetWaveform');
const mobileSheetCurrent = document.getElementById('mobileSheetCurrent');
const mobileSheetDuration = document.getElementById('mobileSheetDuration');
const mobileSheetPlayPause = document.getElementById('mobileSheetPlayPause');
const mobileSheetPrev = document.getElementById('mobileSheetPrev');
const mobileSheetNext = document.getElementById('mobileSheetNext');
const mobileSheetLinerBtn = document.getElementById('mobileSheetLinerBtn');
const mobileSheetShareBtn = document.getElementById('mobileSheetShareBtn');
const mobileSheetCloseBtn = document.getElementById('mobileSheetClose');

export function getCurrentTrackIndex() {
  return trackIndex;
}

export function getCurrentTrack() {
  return tracks[trackIndex];
}

export function getSelectedPlatform() {
  return selectedPlatform;
}

export function isAudioPlaying() {
  return Boolean(audio && !audio.paused);
}

export function getAudioMetrics() {
  if (!analyser || !freqBins || audio.paused) {
    return { playing: false, bass: 0, average: 0, bins: null };
  }
  analyser.getByteFrequencyData(freqBins);
  const bass = ((freqBins[1] || 0) + (freqBins[2] || 0) + (freqBins[3] || 0)) / (3 * 255);
  let sum = 0;
  for (let i = 0; i < freqBins.length; i++) sum += freqBins[i];
  const average = sum / (freqBins.length * 255);
  return { playing: true, bass, average, bins: freqBins };
}

export function getWaveformData(slug) {
  return waveformsMap[slug] || FALLBACK_WAVEFORM;
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const minutes = Math.floor(sec / 60);
  const seconds = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function ensureAudioGraph() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
      audioCtx.resume().catch(() => {});
    }
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx || !audio) return;
  try {
    audioCtx = new Ctx();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.78;
    sourceNode = audioCtx.createMediaElementSource(audio);
    sourceNode.connect(analyser);
    analyser.connect(audioCtx.destination);
    freqBins = new Uint8Array(analyser.frequencyBinCount);
  } catch (error) {
    console.warn('Web Audio API analyser unavailable:', error);
    audioCtx = null;
    analyser = null;
    freqBins = null;
  }
}

function applyTrackTheme(track) {
  const root = document.documentElement;
  root.style.setProperty('--accent', track.accent || '#e63946');
  root.style.setProperty('--ambient-glow', track.glow || 'rgba(230, 57, 70, 0.28)');
}

export function updateTickerTrack(track = tracks[trackIndex]) {
  const segmentText = `OFFICIAL DISCOGRAPHY • STREAM DIRECT • NOW PLAYING: ${track.title} • ${track.bpm} BPM • XPONENTMUSIC.COM • ${SITE_CONFIG.bookingEmail.toUpperCase()} • `;
  document.querySelectorAll('[data-ticker-copy]').forEach((el) => {
    el.textContent = segmentText;
  });
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  try {
    const artworkUrl = new URL(track.cover, window.location.href).href;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: 'XPONENT Official Catalogue',
      artwork: [
        { src: artworkUrl, sizes: '512x512', type: 'image/webp' },
        { src: artworkUrl, sizes: '1024x1024', type: 'image/webp' }
      ]
    });

    navigator.mediaSession.setActionHandler('play', () => playTrack());
    navigator.mediaSession.setActionHandler('pause', () => pauseTrack(true));
    navigator.mediaSession.setActionHandler('previoustrack', () => playPreviousTrack());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack());
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (Number.isFinite(details.seekTime) && audio.duration) {
        audio.currentTime = Math.max(0, Math.min(audio.duration, details.seekTime));
        updateMediaSessionPosition();
      }
    });
  } catch (_) {}
}

let lastPosSyncMs = 0;
function updateMediaSessionPosition(force = false) {
  if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  const now = performance.now();
  if (!force && now - lastPosSyncMs < 1000) return;
  lastPosSyncMs = now;
  try {
    navigator.mediaSession.setPositionState({
      duration: audio.duration,
      playbackRate: audio.playbackRate || 1,
      position: Math.max(0, Math.min(audio.duration, audio.currentTime || 0))
    });
  } catch (_) {}
}

function syncVisualPlaybackState() {
  const playing = !audio.paused;
  if (playPauseBtn) playPauseBtn.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
  if (mobileSheetPlayPause) mobileSheetPlayPause.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';

  document.querySelectorAll('.release-card, .specimen-card').forEach((card) => {
    const idx = parseInt(card.getAttribute('data-card'), 10);
    const isCurrent = idx === trackIndex && playing;
    card.classList.toggle('is-playing', isCurrent);
    card.classList.toggle('is-active-track', idx === trackIndex);
    const icon = card.querySelector('.cover-play-overlay');
    if (icon) icon.innerHTML = isCurrent ? '&#10074;&#10074;' : '&#9654;';
    const dockBtn = card.querySelector('[data-dock-play-label]');
    if (dockBtn) dockBtn.textContent = isCurrent ? 'PAUSE' : 'PLAY';
  });

  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }

  hooks.onPlaybackChange(playing, trackIndex);
  if (playing) {
    startVisualizerLoop();
  } else {
    stopVisualizerLoop();
  }
}

function drawBarVisualizer() {
  if (!vizCtx || !audioVizCanvas) return;
  const width = (audioVizCanvas.width = audioVizCanvas.clientWidth || window.innerWidth);
  const height = (audioVizCanvas.height = audioVizCanvas.clientHeight || 4);
  vizCtx.clearRect(0, 0, width, height);

  const metrics = getAudioMetrics();
  if (!metrics.playing) {
    vizRafId = null;
    return;
  }

  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e63946';
  const bins = metrics.bins;
  const count = bins ? Math.min(32, bins.length) : 24;
  const segW = width / count;

  for (let i = 0; i < count; i++) {
    const val = bins ? bins[i] / 255 : 0.25;
    const alpha = Math.max(0.18, val);
    vizCtx.fillStyle = accent;
    vizCtx.globalAlpha = alpha;
    const barH = Math.max(1, val * height);
    vizCtx.fillRect(i * segW, height - barH, Math.max(1, segW - 2), barH);
  }
  vizCtx.globalAlpha = 1;
  vizRafId = requestAnimationFrame(drawBarVisualizer);
}

function startVisualizerLoop() {
  if (vizRafId || !vizCtx) return;
  vizRafId = requestAnimationFrame(drawBarVisualizer);
}

function stopVisualizerLoop() {
  if (vizRafId) {
    cancelAnimationFrame(vizRafId);
    vizRafId = null;
  }
  if (vizCtx && audioVizCanvas) {
    vizCtx.clearRect(0, 0, audioVizCanvas.width, audioVizCanvas.height);
  }
}

function updateMobileSheetMeta(track) {
  if (mobileSheetCover) {
    mobileSheetCover.src = track.cover;
    mobileSheetCover.alt = `${track.title} cover art`;
  }
  if (mobileSheetTitle) mobileSheetTitle.textContent = track.title;
  if (mobileSheetArtist) mobileSheetArtist.textContent = track.artist;
  if (mobileSheetMeta) mobileSheetMeta.textContent = `${track.catalogId} • ${track.bpm} BPM • ${track.year}`;
  if (mobileSheetDuration) mobileSheetDuration.textContent = track.duration;
  if (mobileSheetWaveform) {
    renderWaveformSVG(mobileSheetWaveform, track.slug, getProgressRatio(), (ratio) => {
      seekByRatio(ratio, track.index);
    });
  }
}

export function getProgressRatio() {
  if (!audio || !audio.duration) return 0;
  return Math.max(0, Math.min(1, audio.currentTime / audio.duration));
}

export function seekByRatio(ratio, forTrackIndex = trackIndex) {
  const clamped = Math.max(0, Math.min(1, ratio));
  if (forTrackIndex !== trackIndex) {
    loadTrack(forTrackIndex);
    playTrack();
  }
  if (audio.duration) {
    audio.currentTime = clamped * audio.duration;
    trackEvent('audio_seek', { track: tracks[trackIndex].title });
  }
  updateAllProgressUI(clamped);
}

function updateAllProgressUI(ratio = getProgressRatio()) {
  const pct = `${(ratio * 100).toFixed(2)}%`;
  if (progressFill) progressFill.style.width = pct;
  if (mobileProgressFill) mobileProgressFill.style.width = pct;
  const curText = formatTime(audio.currentTime);
  if (currentTimeEl) currentTimeEl.textContent = curText;
  if (mobileSheetCurrent) mobileSheetCurrent.textContent = curText;

  activeWaveforms.forEach((entry) => {
    if (!entry.container.isConnected) {
      activeWaveforms.delete(entry);
      return;
    }
    const barCount = entry.bars.length;
    const isCurrentTrack = entry.slug === tracks[trackIndex].slug;
    const effectiveRatio = isCurrentTrack ? ratio : 0;
    const activeBars = Math.floor(effectiveRatio * barCount);
    entry.bars.forEach((rect, idx) => {
      rect.classList.toggle('is-played', idx <= activeBars && effectiveRatio > 0);
    });
  });
}

export function renderWaveformSVG(container, slug, progressRatio = 0, onSeek = null) {
  if (!container) return;
  const peaks = getWaveformData(slug);
  const total = peaks.length;
  const viewW = 288;
  const viewH = 52;
  const barStep = viewW / total;
  const barW = Math.max(2, barStep - 1.4);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${viewW} ${viewH}`);
  svg.setAttribute('class', 'waveform-svg');
  svg.setAttribute('role', 'slider');
  svg.setAttribute('aria-label', 'Audio waveform scrubber');
  svg.setAttribute('tabindex', '0');

  const bars = [];
  const activeCount = Math.floor(progressRatio * total);

  peaks.forEach((peak, idx) => {
    const h = Math.max(4, peak * (viewH - 8));
    const y = (viewH - h) / 2;
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', (idx * barStep).toFixed(2));
    rect.setAttribute('y', y.toFixed(2));
    rect.setAttribute('width', barW.toFixed(2));
    rect.setAttribute('height', h.toFixed(2));
    rect.setAttribute('rx', '1');
    rect.classList.add('waveform-bar');
    if (progressRatio > 0 && idx <= activeCount) {
      rect.classList.add('is-played');
    }
    svg.appendChild(rect);
    bars.push(rect);
  });

  if (typeof onSeek === 'function') {
    const handlePointer = (clientX) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onSeek(ratio);
    };
    svg.addEventListener('click', (e) => handlePointer(e.clientX));
    svg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeek(Math.min(1, getProgressRatio() + 0.05));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeek(Math.max(0, getProgressRatio() - 0.05));
      }
    });
  }

  container.innerHTML = '';
  container.appendChild(svg);
  activeWaveforms.add({ container, slug, bars });
}

export function loadTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  if (playbackStatus) playbackStatus.hidden = true;
  const previousTrackIndex = trackIndex;
  trackIndex = index;
  const track = tracks[trackIndex];

  if (previousTrackIndex !== index) {
    trackEvent('track_selected', {
      previous_track: tracks[previousTrackIndex].title,
      track: track.title
    });
  }

  if (playerTitle) playerTitle.textContent = track.title;
  if (playerArtist) playerArtist.textContent = track.artist;
  if (playerCover) {
    playerCover.src = track.cover;
    playerCover.alt = `${track.title} Cover`;
  }
  audio.src = track.streamSrc;
  if (progressFill) progressFill.style.width = '0%';
  if (mobileProgressFill) mobileProgressFill.style.width = '0%';
  if (currentTimeEl) currentTimeEl.textContent = '0:00';
  if (durationTimeEl) durationTimeEl.textContent = track.duration || '0:00';
  if (mobileSheetCurrent) mobileSheetCurrent.textContent = '0:00';

  applyTrackTheme(track);
  updateTickerTrack(track);
  updateMediaSession(track);
  updateMobileSheetMeta(track);
  syncVisualPlaybackState();
  hooks.onTrackChange(track, trackIndex);
}

export function playTrack(keepModalOpen = false, isAutoplayAttempt = false) {
  if (!keepModalOpen) {
    hooks.onCloseVideoModal();
  }
  if (!isAutoplayAttempt) ensureAudioGraph();
  userPaused = false;
  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch((error) => {
      syncVisualPlaybackState();
      if (error?.name === 'AbortError') return;
      if (error?.name === 'NotAllowedError') {
        if (playbackStatus) {
          playbackStatus.textContent = isAutoplayAttempt
            ? trackIndex === SITE_CONFIG.featuredTrackIndex
              ? 'Your browser blocked autoplay. Tap PLAY CLOSE YOUR EYES to start listening.'
              : 'Your browser blocked autoplay. Tap the player’s Play button to start listening.'
            : 'Playback was blocked. Check your browser’s sound permissions and try the player again.';
          playbackStatus.hidden = false;
        }
        return;
      }
      console.error(`Could not play ${tracks[trackIndex].title}:`, error);
      if (playbackStatus) {
        playbackStatus.textContent = `Could not play ${tracks[trackIndex].title}. Use the audio controls to try again.`;
        playbackStatus.hidden = false;
      }
    });
  }
  syncVisualPlaybackState();
}

export function pauseTrack(manual = false) {
  if (manual) {
    userPaused = true;
  }
  audio.pause();
  syncVisualPlaybackState();
}

export function toggleTrack(index) {
  if (index === trackIndex && !audio.paused) {
    pauseTrack(true);
  } else {
    if (index !== trackIndex) {
      loadTrack(index);
    }
    playTrack();
  }
}

export function playPreviousTrack() {
  const available = tracks.filter((t) => !t.isVault || t._unlocked);
  const currentPos = Math.max(0, available.findIndex((t) => t.index === trackIndex));
  const prevTrack = available[(currentPos - 1 + available.length) % available.length];
  loadTrack(prevTrack.index);
  playTrack();
}

export function playNextTrack() {
  const available = tracks.filter((t) => !t.isVault || t._unlocked);
  const currentPos = Math.max(0, available.findIndex((t) => t.index === trackIndex));
  const nextTrack = available[(currentPos + 1) % available.length];
  loadTrack(nextTrack.index);
  playTrack();
}

export function triggerStreamSelection(selectedIndex) {
  if (selectedPlatform !== 'web') {
    const url = resolvePlatformUrl(selectedPlatform, selectedIndex);
    if (url) {
      trackEvent('stream_platform_click', {
        track: tracks[selectedIndex].title,
        platform: selectedPlatform
      });
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
  }
  toggleTrack(selectedIndex);
}

export function setPlatformSelection(platform, trackSelection = false) {
  selectedPlatform = SITE_CONFIG.platformLabels[platform] ? platform : 'web';
  if (trackSelection) trackEvent('platform_selected', { platform: selectedPlatform });
  try {
    localStorage.setItem(PLATFORM_STORAGE_KEY, selectedPlatform);
  } catch (_) {}

  document.querySelectorAll('.platform-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-platform') === selectedPlatform);
  });

  const label = SITE_CONFIG.platformLabels[selectedPlatform] || 'Web Player';
  const playCatalogBtn = document.getElementById('playCatalogBtn');
  if (playCatalogBtn) {
    playCatalogBtn.textContent =
      selectedPlatform === 'web' ? 'STREAM FULL CATALOG' : `OPEN ON ${label.toUpperCase()}`;
  }

  document.querySelectorAll('.stream-action').forEach((el) => {
    const idx = parseInt(el.getAttribute('data-track'), 10);
    if (selectedPlatform === 'web') {
      el.textContent = 'Stream';
      el.removeAttribute('target');
      el.removeAttribute('rel');
      el.setAttribute('href', `#music/${tracks[idx]?.slug || ''}`);
    } else {
      el.textContent = `Stream on ${label}`;
      const url = resolvePlatformUrl(selectedPlatform, idx);
      if (url) {
        el.href = url;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }
    }
  });

  hooks.onPlatformChange(selectedPlatform);
}

function safeViewTransition(fn) {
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

export function openMobileNowPlayingSheet() {
  if (!mobileSheet) return;
  safeViewTransition(() => {
    updateMobileSheetMeta(tracks[trackIndex]);
    mobileSheet.classList.add('active');
    mobileSheet.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-open');
  });
}

export function closeMobileNowPlayingSheet() {
  if (!mobileSheet || !mobileSheet.classList.contains('active')) return;
  safeViewTransition(() => {
    mobileSheet.classList.remove('active');
    mobileSheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sheet-open');
  });
}

function attachScrubber(barEl) {
  if (!barEl) return;
  let dragging = false;

  const scrub = (clientX) => {
    if (!audio.duration) return;
    const rect = barEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    updateAllProgressUI(ratio);
  };

  barEl.addEventListener('pointerdown', (e) => {
    dragging = true;
    barEl.setPointerCapture?.(e.pointerId);
    scrub(e.clientX);
  });

  barEl.addEventListener('pointermove', (e) => {
    if (dragging) scrub(e.clientX);
  });

  barEl.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    scrub(e.clientX);
    trackEvent('audio_seek', { track: tracks[trackIndex].title });
  });

  barEl.addEventListener('click', (e) => {
    if (!audio.duration) return;
    scrub(e.clientX);
    trackEvent('audio_seek', { track: tracks[trackIndex].title });
  });
}

async function loadWaveforms() {
  try {
    const res = await fetch('assets/audio/waveforms.json', { cache: 'default' });
    if (res.ok) {
      waveformsMap = await res.json();
      if (mobileSheetWaveform) {
        updateMobileSheetMeta(tracks[trackIndex]);
      }
    }
  } catch (error) {
    console.warn('Could not load waveforms.json, using fallback:', error);
  }
}

export function initAudio(customHooks = {}) {
  hooks = { ...hooks, ...customHooks };

  try {
    const savedPlatform = localStorage.getItem(PLATFORM_STORAGE_KEY);
    if (savedPlatform && SITE_CONFIG.platformLabels[savedPlatform]) {
      selectedPlatform = savedPlatform;
    }
  } catch (_) {}

  playPauseBtn?.addEventListener('click', () => {
    if (audio.paused) playTrack();
    else pauseTrack(true);
  });
  prevTrackBtn?.addEventListener('click', playPreviousTrack);
  nextTrackBtn?.addEventListener('click', playNextTrack);

  mobileSheetPlayPause?.addEventListener('click', () => {
    if (audio.paused) playTrack();
    else pauseTrack(true);
  });
  mobileSheetPrev?.addEventListener('click', playPreviousTrack);
  mobileSheetNext?.addEventListener('click', playNextTrack);
  mobileSheetCloseBtn?.addEventListener('click', closeMobileNowPlayingSheet);

  mobileSheetLinerBtn?.addEventListener('click', () => {
    closeMobileNowPlayingSheet();
    hooks.onOpenLinerNotes(trackIndex);
  });

  mobileSheetShareBtn?.addEventListener('click', async () => {
    const track = tracks[trackIndex];
    const shareUrl = `${SITE_CONFIG.siteUrl}/#music/${track.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${track.title} — ${track.artist}`,
          text: `Listen to ${track.title} by ${track.artist}`,
          url: shareUrl
        });
      } catch (_) {}
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      mobileSheetShareBtn.textContent = 'LINK COPIED';
      setTimeout(() => {
        mobileSheetShareBtn.textContent = 'SHARE TRACK';
      }, 1800);
    }
  });

  document.getElementById('audioBarTrackTrigger')?.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      openMobileNowPlayingSheet();
    } else {
      hooks.onOpenLinerNotes(trackIndex);
    }
  });

  document.getElementById('mobileSheetExpandBtn')?.addEventListener('click', openMobileNowPlayingSheet);

  attachScrubber(progressBar);
  attachScrubber(mobileProgressBar);

  audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    updateAllProgressUI(audio.currentTime / audio.duration);
    updateMediaSessionPosition(false);
  });

  audio.addEventListener('play', () => {
    if (playbackStatus) playbackStatus.hidden = true;
    syncVisualPlaybackState();
    updateMediaSessionPosition(true);
    trackEvent('audio_play', { track: tracks[trackIndex].title, page: hooks.getCurrentPage() });
  });

  audio.addEventListener('pause', () => {
    syncVisualPlaybackState();
    updateMediaSessionPosition(true);
    if (audio.currentTime > 0) {
      trackEvent('audio_pause', { track: tracks[trackIndex].title, page: hooks.getCurrentPage() });
    }
  });

  audio.addEventListener('loadedmetadata', () => {
    const dur = formatTime(audio.duration);
    if (durationTimeEl) durationTimeEl.textContent = dur;
    if (mobileSheetDuration) mobileSheetDuration.textContent = dur;
    updateMediaSessionPosition(true);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !audio.paused && audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
      audioCtx.resume().catch(() => {});
    }
  });

  // Swipe-down-to-close gesture on mobile Now Playing sheet
  if (mobileSheet) {
    let sheetStartY = 0;
    let sheetDeltaY = 0;
    let sheetTracking = false;
    mobileSheet.addEventListener('touchstart', (e) => {
      if (mobileSheet.scrollTop <= 0 && e.touches[0]) {
        sheetStartY = e.touches[0].clientY;
        sheetDeltaY = 0;
        sheetTracking = true;
      }
    }, { passive: true });
    mobileSheet.addEventListener('touchmove', (e) => {
      if (!sheetTracking || !e.touches[0]) return;
      const dy = e.touches[0].clientY - sheetStartY;
      if (dy > 0) {
        sheetDeltaY = dy;
        mobileSheet.style.transform = `translateY(${Math.min(dy * 0.55, 180)}px)`;
      }
    }, { passive: true });
    mobileSheet.addEventListener('touchend', () => {
      if (!sheetTracking) return;
      sheetTracking = false;
      mobileSheet.style.transform = '';
      if (sheetDeltaY > 80) {
        closeMobileNowPlayingSheet();
      }
      sheetDeltaY = 0;
    }, { passive: true });
  }

  audio.addEventListener('ended', () => {
    playNextTrack();
  });

  loadTrack(SITE_CONFIG.featuredTrackIndex);
  setPlatformSelection(selectedPlatform);
  loadWaveforms();
}
