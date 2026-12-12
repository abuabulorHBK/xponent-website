import { POSTHOG_CONFIG } from './config.js';

const ANALYTICS_CONSENT_KEY = 'xponent_analytics_consent';

let analyticsChoice = 'unset';
let analyticsInitialized = false;
let currentPageResolver = () => 'home';

const analyticsConsentBanner = document.getElementById('analyticsConsent');
const privacySettingsButton = document.getElementById('privacySettings');

function hasPostHogConfig() {
  return Boolean(POSTHOG_CONFIG.projectKey && POSTHOG_CONFIG.projectKey.length > 0);
}

export function getAnalyticsChoice() {
  return analyticsChoice;
}

export function trackEvent(eventName, properties = {}) {
  if (analyticsInitialized && window.posthog) {
    window.posthog.capture(eventName, properties);
  }
}

export function trackPageView(pageName) {
  trackEvent('$pageview', {
    page_name: pageName,
    page_path: `${window.location.pathname}#${pageName}`
  });
}

function initializePostHog() {
  if (!hasPostHogConfig() || analyticsInitialized) return;

  !(function (t, e) {
    var o, n, p, r;
    e.__SV ||
      ((window.posthog = e),
      (e._i = []),
      (e.init = function (i, s, a) {
        function g(t, e) {
          var o = e.split('.');
          2 == o.length && ((t = t[o[0]]), (e = o[1]));
          t[e] = function () {
            t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
          };
        }
        ((p = t.createElement('script')).type = 'text/javascript'),
          (p.crossOrigin = 'anonymous'),
          (p.async = !0),
          (p.src = s.api_host.replace('.i.posthog.com', '-assets.i.posthog.com') + '/static/array.js'),
          (r = t.getElementsByTagName('script')[0]).parentNode.insertBefore(p, r);
        var u = e;
        for (
          void 0 !== a ? (u = e[a] = []) : (a = 'posthog'),
            u.people = u.people || [],
            Object.defineProperty(u, 'toString', {
              configurable: !0,
              enumerable: !0,
              writable: !0,
              value: function (t) {
                var e = 'posthog';
                'posthog' !== a && (e += '.' + a);
                return t || (e += ' (stub)'), e;
              }
            }),
            Object.defineProperty(u.people, 'toString', {
              configurable: !0,
              enumerable: !0,
              writable: !0,
              value: function () {
                return u.toString(1) + '.people (stub)';
              }
            }),
            o =
              'init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetPersonPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug'.split(
                ' '
              ),
            n = 0;
          n < o.length;
          n++
        )
          g(u, o[n]);
        e._i.push([i, s, a]);
      }),
      (e.__SV = 1));
  })(document, window.posthog || []);

  window.posthog.init(POSTHOG_CONFIG.projectKey, {
    api_host: POSTHOG_CONFIG.apiHost,
    defaults: '2026-08-30',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    person_profiles: 'never',
    ip: false,
    respect_dnt: true
  });
  analyticsInitialized = true;
}

function updateAnalyticsConsentUI() {
  if (!hasPostHogConfig()) return;
  if (privacySettingsButton) privacySettingsButton.hidden = false;
  if (analyticsConsentBanner) analyticsConsentBanner.hidden = analyticsChoice !== 'unset';
}

function saveAnalyticsChoice(choice) {
  analyticsChoice = choice;
  try {
    localStorage.setItem(ANALYTICS_CONSENT_KEY, choice);
  } catch (error) {
    console.warn('Could not save analytics consent preference.', error);
  }
  updateAnalyticsConsentUI();

  if (choice === 'accepted') {
    if (analyticsInitialized) {
      window.posthog.opt_in_capturing();
    } else {
      initializePostHog();
    }
    trackPageView(currentPageResolver());
  } else if (analyticsInitialized) {
    window.posthog.opt_out_capturing();
  }
}

export function initAnalytics(getCurrentPageFn) {
  if (typeof getCurrentPageFn === 'function') {
    currentPageResolver = getCurrentPageFn;
  }

  try {
    const savedChoice = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (savedChoice === 'accepted' || savedChoice === 'rejected') {
      analyticsChoice = savedChoice;
    }
  } catch (error) {
    console.warn('Could not read analytics consent preference.', error);
  }

  document.getElementById('acceptAnalytics')?.addEventListener('click', () => saveAnalyticsChoice('accepted'));
  document.getElementById('rejectAnalytics')?.addEventListener('click', () => saveAnalyticsChoice('rejected'));
  privacySettingsButton?.addEventListener('click', () => {
    analyticsChoice = 'unset';
    updateAnalyticsConsentUI();
    analyticsConsentBanner?.querySelector('button')?.focus();
  });

  updateAnalyticsConsentUI();
  if (analyticsChoice === 'accepted') {
    initializePostHog();
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest('a');
    if (!link) return;

    if (link.hasAttribute('download')) {
      trackEvent('file_download', { file_name: link.getAttribute('download') });
    }

    if (link.hasAttribute('data-social') || link.hasAttribute('data-platform-link')) {
      trackEvent('outbound_link_click', {
        destination: link.hostname,
        platform: link.getAttribute('data-social') || link.getAttribute('data-platform-link')
      });
    }

    if (link.href && link.href.startsWith('mailto:')) {
      trackEvent('booking_contact_click');
    }
  });
}
