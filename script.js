const buttons = Array.from(document.querySelectorAll('[data-filter]'));
const entries = Array.from(document.querySelectorAll('.entry[data-kind]'));
function filter(kind) {
  entries.forEach(entry => { entry.hidden = kind !== 'All' && entry.dataset.kind !== kind; });
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === kind)));
}
buttons.forEach(button => button.addEventListener('click', () => filter(button.dataset.filter)));
document.querySelectorAll('.pick').forEach(link => link.addEventListener('click', () => filter('All')));
const dialog = document.querySelector('#image-dialog');
const enlarged = dialog.querySelector('img');
let lastImage;
document.querySelectorAll('[data-gallery]').forEach(button => button.addEventListener('click', () => {
  lastImage = button;
  enlarged.src = button.dataset.gallery;
  enlarged.alt = button.querySelector('img').alt;
  dialog.showModal();
}));
dialog.querySelector('button').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { enlarged.removeAttribute('src'); lastImage?.focus(); });

/* Click-to-load official media embeds.
   No remote player is requested until the visitor explicitly opens one.
   Original track and playlist URLs remain available as fallback links. */
(() => {
  "use strict";

  const YOUTUBE_HOSTS = new Set([
    "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
    "youtu.be", "www.youtube-nocookie.com", "youtube-nocookie.com"
  ]);
  const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
  const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
  let active = null;
  let serial = 0;

  function seconds(value) {
    if (!value) return 0;
    if (/^\d+$/.test(value)) return Math.min(86400, Number(value));
    const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    return match ? Math.min(86400, Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0)) : 0;
  }

  function mediaFrom(href) {
    let url;
    try { url = new URL(href, window.location.href); }
    catch { return null; }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;

    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split("/").filter(Boolean);
    if (YOUTUBE_HOSTS.has(host)) {
      // A search results URL is not a recording. Never substitute a guessed video.
      const id = host === "youtu.be" ? parts[0]
        : url.pathname === "/watch" ? url.searchParams.get("v")
        : ["embed", "shorts", "live"].includes(parts[0]) ? parts[1]
        : null;
      if (!id || !VIDEO_ID.test(id)) return null;
      const hashTime = new URLSearchParams(url.hash.slice(1)).get("t");
      const start = seconds(url.searchParams.get("start") || url.searchParams.get("t") || hashTime);
      return { provider: "YouTube", id, start, href: url.href };
    }

    if (host === "open.spotify.com") {
      // Only embed playlists actually linked in the original annual editions.
      const playlistPosition = parts.indexOf("playlist");
      const id = playlistPosition >= 0 ? parts[playlistPosition + 1] : null;
      if (!id || !SPOTIFY_ID.test(id)) return null;
      return { provider: "Spotify", id, href: url.href };
    }
    return null;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function externalLink(media, text) {
    const link = element("a", "embed-external", text);
    link.href = media.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function closePlayer(restoreFocus = false) {
    if (!active) return;
    const { trigger, panel, frame } = active;
    active = null;
    // Removing the frame stops this instance of the provider player.
    frame.remove();
    panel.remove();
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-controls");
    trigger.classList.remove("is-playing");
    if (trigger.dataset.idleLabel) trigger.setAttribute("aria-label", trigger.dataset.idleLabel);
    if (trigger.dataset.idleText) trigger.textContent = trigger.dataset.idleText;
    if (restoreFocus && trigger.isConnected) trigger.focus();
  }

  function openPlayer(trigger, media, placement, label) {
    if (active?.trigger === trigger) {
      closePlayer(true);
      return;
    }
    closePlayer();

    const panel = element("section", "embedded-player " + (media.provider === "Spotify" ? "embedded-spotify" : "embedded-youtube"));
    panel.id = "embedded-player-" + (++serial);
    panel.setAttribute("aria-label", label + " — " + media.provider + " player");

    const toolbar = element("div", "embed-toolbar");
    const heading = element("span", "embed-provider", media.provider);
    const actions = element("div", "embed-actions");
    const original = externalLink(media, "Open in " + media.provider + " ↗");
    const close = element("button", "embed-close", "Close ×");
    close.type = "button";
    close.setAttribute("aria-label", "Close " + media.provider + " player");
    close.addEventListener("click", () => closePlayer(true));
    actions.append(original, close);
    toolbar.append(heading, actions);

    // Providers control playback permissions, availability, ads and sign-in.
    // Use their standard official players, never downloaded media or custom audio.
    const frame = document.createElement("iframe");
    frame.className = "embed-frame";
    frame.title = label + " — " + media.provider + " player";
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute("loading", "eager");

    if (media.provider === "YouTube") {
      const src = new URL("https://www.youtube-nocookie.com/embed/" + media.id);
      src.searchParams.set("autoplay", "1"); // A visitor must click the play control first.
      src.searchParams.set("playsinline", "1");
      if (media.start) src.searchParams.set("start", String(media.start));
      frame.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen");
      frame.src = src.href;
    } else {
      frame.setAttribute("allow", "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture");
      frame.src = "https://open.spotify.com/embed/playlist/" + media.id;
    }

    panel.append(toolbar, frame);
    if (placement.matches(".track, .year-playlist")) placement.append(panel);
    else placement.after(panel);

    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-controls", panel.id);
    trigger.classList.add("is-playing");
    trigger.setAttribute("aria-label", "Close " + media.provider + " player");
    if (trigger.dataset.idleText) trigger.textContent = "Close player";
    active = { trigger, panel, frame };

    // Bring the player into view only when it starts below the viewport.
    if (panel.getBoundingClientRect().top > window.innerHeight - 80) {
      panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function bindTrigger(trigger, media, placement, label) {
    trigger.type = "button";
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", "Play " + label + " here");
    trigger.dataset.idleLabel = "Play " + label + " here";
    if (trigger.classList.contains("embed-trigger")) trigger.dataset.idleText = trigger.textContent;
    trigger.addEventListener("click", () => openPlayer(trigger, media, placement, label));
  }

  const sourceLinks = Array.from(document.querySelectorAll("main a[href]"));
  const trackRows = new Set();
  const playlists = new Map();

  for (const link of sourceLinks) {
    const media = mediaFrom(link.getAttribute("href"));
    if (!media) continue;

    if (media.provider === "Spotify") {
      // Some email previews contain the same playlist several times.
      if (!playlists.has(media.id)) playlists.set(media.id, media);
      continue;
    }

    const row = link.closest(".track");
    if (row) {
      if (trackRows.has(row)) continue;
      const oldPlay = row.querySelector("a.play");
      if (oldPlay) {
        const ownMedia = mediaFrom(oldPlay.getAttribute("href"));
        if (!ownMedia || ownMedia.provider !== "YouTube") continue;
        const label = row.querySelector(".track-name")?.textContent.trim() || "track";
        const button = element("button", "play embed-play-icon");
        // Reuse the existing triangle/SVG without altering the original track link.
        for (const node of oldPlay.childNodes) button.append(node.cloneNode(true));
        bindTrigger(button, ownMedia, row, label);
        oldPlay.replaceWith(button);
        trackRows.add(row);
        continue;
      }
    }

    // Earlier editions contain ordinary inline YouTube links. Leave them as
    // outbound links and add a separate inline control beside each one.
    const placement = row || link.closest("p, li") || link;
    const label = link.textContent.trim().replace(/\s*↗$/, "") || "video";
    const button = element("button", "embed-trigger", /watch|trailer/i.test(label) ? "Watch here" : "Play here");
    bindTrigger(button, media, placement, label);
    link.after(button);
    if (row) trackRows.add(row);
  }

  // Surface each actual year playlist just before the reviews, without
  // removing or rewriting any of Andrew's original playlist references.
  if (playlists.size) {
    const reviews = document.querySelector("#reviews");
    if (reviews) {
      for (const media of playlists.values()) {
        const section = element("section", "year-playlist");
        section.setAttribute("aria-label", "Year playlist");
        const header = element("div", "year-playlist-header");
        const copy = element("div", "year-playlist-copy");
        copy.append(element("span", "eyebrow", "Spotify"), element("h2", "playlist-heading", "The year's playlist"));
        const actions = element("div", "year-playlist-actions");
        const button = element("button", "embed-trigger playlist-trigger", "Play playlist here");
        actions.append(button, externalLink(media, "Open in Spotify ↗"));
        header.append(copy, actions);
        section.append(header);
        reviews.before(section);
        bindTrigger(button, media, section, "year playlist");
      }
    }
  }

  // If a filter hides the active track, tear down its player instead of
  // allowing hidden audio to continue. Switching tracks also stops playback.
  document.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => {
      if (active?.panel.closest(".entry[hidden]")) closePlayer();
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !active) return;
    if (active.panel.contains(document.activeElement) || active.trigger === document.activeElement) {
      closePlayer(true);
    }
  });
})();
