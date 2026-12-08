function get_appcache_state() {
    var appCache = window.applicationCache;

    // Old PS5 WebKit builds (and any build with AppCache removed) expose no
    // applicationCache object at all; report it instead of throwing.
    if (!appCache) {
        return 'UNAVAILABLE';
    }

    switch (appCache.status) {
        case appCache.UNCACHED: // UNCACHED == 0
            return 'UNCACHED';
        case appCache.IDLE: // IDLE == 1
            return 'IDLE';
        case appCache.CHECKING: // CHECKING == 2
            return 'CHECKING';
        case appCache.DOWNLOADING: // DOWNLOADING == 3
            return 'DOWNLOADING';
        case appCache.UPDATEREADY:  // UPDATEREADY == 4
            return 'UPDATEREADY';
        case appCache.OBSOLETE: // OBSOLETE == 5
            return 'OBSOLETE';
        default:
            return 'UNKNOWN CACHE STATUS';
    }
}

// True when WBrowser is being served straight from loopback (127.0.0.1 /
// localhost), i.e. the PS5's DNS is answering locally. In that mode the
// FALLBACK entry in cache3.appcache3 is what keeps navigation bootable.
function is_loopback_dns_active() {
    try {
        var host = (window.location.hostname || '').toLowerCase();
        return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
    } catch (e) {
        return false;
    }
}

function add_cache_event_toasts() {
    var appCache = window.applicationCache;

    if (!appCache) {
        showToast('AppCache unavailable \u2014 running live (no offline copy)', 8000);
        return;
    }

    if (is_loopback_dns_active()) {
        showToast('\u2605 127.0.0.1 DNS \u2014 AppCache FALLBACK active', 8000);
    }

    if (navigator.onLine === false) {
        showToast('\u2605 Offline / Cached Mode (127.0.0.1 DNS)', 600000);
    }

    appCache.addEventListener('checking', function () {
        showToast('Checking for cache update...');
    }, false);

    appCache.addEventListener('downloading', function () {
        showToast('\u2605 Downloading cache...');
    }, false);

    appCache.addEventListener('progress', function () {
        // Silent: the downloading toast already tells the story.
    }, false);

    appCache.addEventListener('cached', function () {
        // Wait 2 seconds before showing the message
        setTimeout(function () {
            showToast('\u2605 Cached / Ready for 127.0.0.1 DNS \u2713', 8000);
        }, 2000);
    }, false);

    appCache.addEventListener('noupdate', function () {
        showToast('\u2605 Cache OK / Ready for 127.0.0.1 DNS \u2713', 8000);
    }, false);

    appCache.addEventListener('error', function () {
        showToast('\u2605 Cache update failed \u2014 running from cached copy', 10000);
    }, false);

    appCache.addEventListener('obsolete', function () {
        showToast('Cache obsolete \u2014 clear cache and restart', 10000);
    }, false);

    appCache.addEventListener('updateready', function () {
        showToast('\u2605 Site updated \u2014 refresh to load the new version', 8000);
    }, false);
}