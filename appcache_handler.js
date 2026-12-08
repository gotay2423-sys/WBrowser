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

function add_cache_event_toasts() {
    var appCache = window.applicationCache;

    if (!appCache) {
        showToast('AppCache unavailable \u2014 running live (no offline copy)', 8000);
        return;
    }

    if (!navigator.onLine) {
        showToast('\u2605 Offline / Cached Mode', 600000);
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
            showToast('\u2605 Cached / Ready for offline use \u2713', 8000);
        }, 2000);
    }, false);

    appCache.addEventListener('noupdate', function () {
        showToast('\u2605 Cache OK / Ready for offline use \u2713', 8000);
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
