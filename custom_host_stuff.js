function onload_setup() {
    if (document.documentElement.hasAttribute("manifest")) {
        add_cache_event_toasts();
    }

    //  Cargar favoritos solo si están vacíos o mal formateados
    try {
        let raw = localStorage.getItem("redirector_pinned");
        let parsed = JSON.parse(raw);
        if (!Array.isArray(parsed) || parsed.length === 0 || !parsed[0].url) {
            throw new Error("formato incorrecto");
        }
        // Rewrite legacy plain-HTTP / stale-query Lonely-host pins in place,
        // then merge any defaults the user is still missing.
        let migrated = migrate_legacy_lonely_pins(parsed);
        let merged = merge_default_pinned(parsed);
        if (migrated || merged) {
            localStorage.setItem("redirector_pinned", JSON.stringify(parsed));
        }
    } catch (e) {
        localStorage.setItem("redirector_pinned", JSON.stringify(default_pinned_websites));
    }

    create_redirector_buttons();
    init_lite_toggle();

    document.documentElement.style.overflowX = 'hidden';
    let redirector = document.getElementById("redirector-view");
    let center_view = document.getElementById("center-view");

    // index.html no define #redirector-view / #center-view: solo aplicar la
    // transición si ambos existen para evitar un TypeError y perder el listener.
    if (redirector && center_view) {
        let isTransitionInProgress = false;

        center_view.style.transition = "left 0.4s ease, opacity 0.25s ease";
        center_view.style.pointerEvents = "auto";
        center_view.style.opacity = "1";
        redirector.style.pointerEvents = "none";
        redirector.style.opacity = "0";

        window.addEventListener('keydown', function (event) {
            if (event.keyCode == 51 || event.keyCode == 118) {
                if (isTransitionInProgress || window.jb_in_progress || window.jb_started) {
                    return;
                }
                isTransitionInProgress = true;
                if (redirector.style.left == "-100%") {
                    redirector.style.left = "-30%";
                    setTimeout(() => {
                        redirector.style.transition = "left 0.4s ease, opacity 0.25s ease";
                        center_view.style.pointerEvents = "none";
                        center_view.style.opacity = "0";
                        redirector.style.pointerEvents = "auto";
                        redirector.style.opacity = "1";
                        redirector.style.left = "0";
                        center_view.style.left = "30%";
                        setTimeout(() => {
                            center_view.style.transition = "none";
                            center_view.style.left = "100%";
                            isTransitionInProgress = false;
                        }, 420);
                    }, 10);
                } else {
                    center_view.style.left = "30%";
                    setTimeout(() => {
                        center_view.style.transition = "left 0.4s ease, opacity 0.25s ease";
                        center_view.style.pointerEvents = "auto";
                        center_view.style.opacity = "1";
                        redirector.style.pointerEvents = "none";
                        redirector.style.opacity = "0";
                        redirector.style.left = "-30%";
                        center_view.style.left = "0";
                        setTimeout(() => {
                            redirector.style.transition = "none";
                            redirector.style.left = "-100%";
                            isTransitionInProgress = false;
                        }, 420);
                    }, 10);
                }
            }
        });
    }
}

// Añade a la lista existente los defaults que falten (por URL), preservando el orden del usuario.
// Devuelve true si la lista cambió (para que el llamador lo persista).
function merge_default_pinned(existing) {
    let changed = false;
    for (let i = 0; i < default_pinned_websites.length; i++) {
        let def = default_pinned_websites[i];
        let present = existing.some(function (entry) {
            let url = typeof entry === "string" ? entry : entry.url;
            return url === def.url;
        });
        if (!present) {
            existing.push({ url: def.url, label: def.label });
            changed = true;
        }
    }
    return changed;
}

// Canonical Lonely-host origin. Plain HTTP is mandatory on the PS5: its WebKit
// stalls or blocks plain exploit pages behind HTTPS/TLS handshakes, and HTTPS
// cannot be served at all when 127.0.0.1 DNS points the name at a LAN host.
// Local PC hosts (192.168.x.x:8000) and loopback work over HTTP too.
const LONELY_HOST_ORIGIN = "http://lonely-host.duckdns.org";
const LONELY_HOST_PS5_URL = LONELY_HOST_ORIGIN + "/ps5/";

// Rewrites legacy pins (HTTPS hub/ps5, and /ps5/index.html?realm=...&v=...)
// to the canonical plain-HTTP URLs in place. Custom user pins are left
// untouched, and the user's pin order is preserved.
function migrate_legacy_lonely_pins(pinned) {
    let changed = false;
    for (let i = 0; i < pinned.length; i++) {
        let entry = pinned[i];
        let url = typeof entry === "string" ? entry : entry.url;
        if (typeof url !== "string") {
            continue;
        }

        let match = /^(?:https?):\/\/lonely-host\.duckdns\.org(?::\d+)?(\/[^\s]*)?$/i.exec(url);
        if (!match) {
            continue;
        }
        let path = match[1] || "/";
        let migrated = /^\/ps5(?:\/|$|\/index\.html)/i.test(path)
            ? LONELY_HOST_PS5_URL
            : LONELY_HOST_ORIGIN + "/";

        if (url === migrated) {
            continue;
        }
        if (typeof entry === "string") {
            pinned[i] = migrated;
        } else {
            entry.url = migrated;
        }
        changed = true;
    }
    return changed;
}

// PS5 WebKit silently upgrades or fails bare hosts, so the redirector always
// pins an explicit scheme: plain HTTP for anything the user typed without one.
function normalize_redirect_url(value) {
    let url = (value || "").trim();
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
        return url;
    }
    if (url.indexOf("//") === 0) {
        return "http:" + url;
    }
    return "http://" + url;
}

function redirectorGo() {
    let redirector_input = document.getElementById("redirector-input");
    let redirector_input_value = (redirector_input.value || "").trim();
    if (redirector_input_value == "" || redirector_input_value == "https://" || redirector_input_value == "http://") {
        showToast("Enter a valid URL.", 3000);
        return;
    }

    let target = normalize_redirect_url(redirector_input_value);

    let redirector_history_store_raw = localStorage.getItem("redirector_history");

    if (redirector_history_store_raw == null) {
        localStorage.setItem("redirector_history", JSON.stringify([target]));
    } else {
        let redirector_history_store = JSON.parse(redirector_history_store_raw);
        redirector_history_store.unshift(target);
        localStorage.setItem("redirector_history", JSON.stringify(redirector_history_store));
    }

    window.location = target;
}

const default_pinned_websites = [
    { url: LONELY_HOST_ORIGIN + "/", label: "lonely-host Hub" },
    { url: LONELY_HOST_PS5_URL, label: "PS5 Host" },
    { url: "https://ps5xploit.github.io/umtx/", label: "1.xx - 5.xx" },
    { url: "https://ps5xploit.github.io/relapse/", label: "7.xx - 13.60" },
    { url: "http://ps5shopappkg.pages.dev/", label: "Shop Appkg" }
];

/* --------------------------------------------------------------------------
   Lite / Exploit-Safe Mode
   PS5 WebKit OOMs when heavy media + GPU layers are alive while the kernel
   exploit runs. Lite Mode skips the three looping MP4 backgrounds and falls
   back to flat low-GPU CSS. On by default for PS5 user agents; toggleable.
   -------------------------------------------------------------------------- */
function is_ps5_user_agent() {
    return /PlayStation 5/i.test(navigator.userAgent || "");
}

function lite_mode_enabled() {
    let stored = null;
    try {
        stored = localStorage.getItem("wbrowser_lite_mode");
    } catch (e) {
        stored = null;
    }
    if (stored === "1") return true;
    if (stored === "0") return false;
    return is_ps5_user_agent();
}

function set_lite_mode_class(enabled) {
    let cls = document.documentElement.className || "";
    cls = cls.replace(/\s*lite-mode\b/g, "").trim();
    if (enabled) cls = (cls + " lite-mode").trim();
    document.documentElement.className = cls;
}

function apply_lite_mode(enabled) {
    set_lite_mode_class(enabled);
    let btn = document.getElementById("liteToggle");
    if (btn) {
        btn.textContent = enabled ? "\u26A1 LITE MODE: ON" : "\u26A1 LITE MODE: OFF";
        btn.title = enabled
            ? "Low-RAM mode is ON (background videos disabled). Click for full visuals."
            : "Low-RAM mode is OFF (background videos enabled). Click for Lite Mode.";
    }
    if (enabled && typeof window.wb_stop_background_video === "function") {
        window.wb_stop_background_video();
    } else if (!enabled && typeof window.wb_start_background_video === "function") {
        window.wb_start_background_video();
    }
}

function init_lite_toggle() {
    let btn = document.getElementById("liteToggle");
    let enabled = lite_mode_enabled();
    apply_lite_mode(enabled);
    if (!btn) return;

    btn.addEventListener("click", function () {
        let next = !lite_mode_enabled();
        try {
            localStorage.setItem("wbrowser_lite_mode", next ? "1" : "0");
        } catch (e) {
            // Storage unavailable: the class still flips for this session.
        }
        // Reload so the <video> element is never created in Lite Mode.
        window.location.reload();
    });
}

function create_redirector_buttons() {
    let redirector_pinned_store_raw = localStorage.getItem("redirector_pinned");

    if (redirector_pinned_store_raw == null) {
        localStorage.setItem("redirector_pinned", JSON.stringify(default_pinned_websites));
        redirector_pinned_store_raw = localStorage.getItem("redirector_pinned");
    }

    let redirector_pinned_store = JSON.parse(redirector_pinned_store_raw).map(entry => {
        if (typeof entry === "string") {
            return { url: entry, label: entry };
        }
        return entry;
    });

    const redirector_pinned = document.getElementById("redirector-pinned");
    redirector_pinned.innerHTML = "";

    let pinned_text = document.createElement("p");
    pinned_text.innerHTML = "Favorites";
    pinned_text.style.textAlign = "center";
    redirector_pinned.appendChild(pinned_text);

    for (let i = 0; i < redirector_pinned_store.length; i++) {
        let div = document.createElement("div");
        div.style.display = "flex";

        let a1 = document.createElement("a");
        a1.className = "btn small-btn";
        a1.tabIndex = "0";
        a1.innerHTML = `${redirector_pinned_store[i].url} <span style="color: #aaa; margin-left: 6px;">(${redirector_pinned_store[i].label})</span>`;
        a1.title = redirector_pinned_store[i].url;
        a1.onclick = () => {
            window.location = redirector_pinned_store[i].url;
        };
        div.appendChild(a1);

        let a2 = document.createElement("a");
        a2.className = "btn icon-btn";
        a2.tabIndex = "0";
        a2.innerHTML = '<svg width="24px" height="24px" fill="#ddd"><use href="#delete-icon" /></svg>';
        a2.onclick = () => {
            let pinned_raw = localStorage.getItem("redirector_pinned");
            let pinned = JSON.parse(pinned_raw);
            pinned.splice(i, 1);
            localStorage.setItem("redirector_pinned", JSON.stringify(pinned));
            create_redirector_buttons();
        };
        div.appendChild(a2);

        redirector_pinned.appendChild(div);
    }

    let redirector_history_store_raw = localStorage.getItem("redirector_history");
    if (redirector_history_store_raw == null) {
        localStorage.setItem("redirector_history", JSON.stringify([]));
        redirector_history_store_raw = localStorage.getItem("redirector_history");
    }

    let redirector_history_store = JSON.parse(redirector_history_store_raw);
    let redirector_history = document.getElementById("redirector-history");
    redirector_history.innerHTML = "";

    let history_text = document.createElement("p");
    history_text.innerHTML = "History";
    history_text.style.textAlign = "center";
    redirector_history.appendChild(history_text);

    for (let i = 0; i < redirector_history_store.length; i++) {
        let div = document.createElement("div");
        div.style.display = "flex";

        let a1 = document.createElement("a");
        a1.className = "btn small-btn";
        a1.tabIndex = "0";
        a1.innerHTML = redirector_history_store[i];
        a1.onclick = () => {
            window.location = redirector_history_store[i];
        };
        div.appendChild(a1);

        let a2 = document.createElement("a");
        a2.className = "btn icon-btn";
        a2.tabIndex = "0";
        a2.innerHTML = "&#9733;";
        a2.onclick = () => {
            let pinned_raw = localStorage.getItem("redirector_pinned");
            let pinned = JSON.parse(pinned_raw);
            pinned.unshift({
                url: redirector_history_store[i],
                label: redirector_history_store[i]
            });
            localStorage.setItem("redirector_pinned", JSON.stringify(pinned));
            create_redirector_buttons();
        };
        div.appendChild(a2);

        let a3 = document.createElement("a");
        a3.className = "btn icon-btn";
        a3.tabIndex = "0";
        a3.innerHTML = '<svg width="24px" height="24px" fill="#ddd"><use href="#delete-icon" /></svg>';
        a3.onclick = () => {
            let history_raw = localStorage.getItem("redirector_history");
            let history = JSON.parse(history_raw);
            history.splice(i, 1);
            localStorage.setItem("redirector_history", JSON.stringify(history));
            create_redirector_buttons();
        };
        div.appendChild(a3);

        redirector_history.appendChild(div);
    }
}

async function switch_to_post_jb_view() {
    document.getElementById("run-jb-parent").style.display = "none";
    document.getElementById("jb-progress").style.opacity = "0";
    await sleep(1000);
    document.getElementById("jb-progress").style.display = "none";

    document.getElementById("post-jb-view").style.opacity = "0";
    document.getElementById("post-jb-view").classList.add("opacity-transition");
    document.getElementById("post-jb-view").style.display = "flex";
    document.getElementById("post-jb-view").style.opacity = "1";

    document.getElementById("credits").style.opacity = "0";
    document.getElementById("credits").style.display = "none";
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function showToast(message, duration) {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
        return;
    }
    const lifetime = (typeof duration === 'number' && duration > 0) ? duration : 2000;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;

    toastContainer.appendChild(toast);
    toast.offsetHeight;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.add('hide');
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
        // Respaldo por si transitionend no dispara (WebKit antiguo)
        setTimeout(() => { if (toast.parentNode) { toast.remove(); } }, 600);
    }, lifetime);
}




