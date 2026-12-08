    import { initializeAccount } from "./account.js";
    import { parseBlob } from "music-metadata";

    const audio = document.getElementById("audio");
    const fileInput = document.getElementById("file-input");
    const trackList = document.getElementById("track-list");
    const trackHeader = document.getElementById("track-header");
    const trackCount = document.getElementById("track-count");
    const recentSection = document.getElementById("recent-section");
    const quickGrid = document.getElementById("quick-grid");
    const toast = document.getElementById("toast");
    const colors = [
      ["#db7659", "#3c2026"], ["#47a49a", "#172d36"], ["#d89452", "#3b241d"],
      ["#7888e3", "#202547"], ["#c065a2", "#351b37"], ["#9fac58", "#28321f"]
    ];
    const icons = {
      note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
      heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 20-1.4-1.27C5.6 14.2 2.5 11.39 2.5 7.94a5.02 5.02 0 0 1 5.08-5.06A5.55 5.55 0 0 1 12 5.02a5.55 5.55 0 0 1 4.42-2.14 5.02 5.02 0 0 1 5.08 5.06c0 3.45-3.1 6.26-8.1 10.8L12 20Z"/></svg>',
      play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
      pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
      more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
      playlist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h16M4 11h10M4 16h8"/><path d="M17 14v6l4-2v-6l-4 2Z"/></svg>'
    };
    const state = { tracks: [], favorites: new Set(), playlists: [], currentId: null, filter: "all", query: "", shuffle: false, repeat: "off", toastTimer: null, dragDepth: 0, importing: false };
    let database = null;
    let storageReady = false;

    function openDatabase() {
      if (!window.indexedDB) return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
      return new Promise((resolve, reject) => {
        const request = window.indexedDB.open("still-music-library", 2);
        request.onupgradeneeded = event => {
          const db = request.result;
          if (!db.objectStoreNames.contains("tracks")) db.createObjectStore("tracks", { keyPath: "id" });
          if (!db.objectStoreNames.contains("playlists")) db.createObjectStore("playlists", { keyPath: "id" });
          if (!db.objectStoreNames.contains("audio")) db.createObjectStore("audio", { keyPath: "id" });
          if (event.oldVersion < 2 && db.objectStoreNames.contains("tracks")) {
            const trackStore = request.transaction.objectStore("tracks");
            const audioStore = request.transaction.objectStore("audio");
            const cursorRequest = trackStore.openCursor();
            cursorRequest.onsuccess = cursorEvent => {
              const cursor = cursorEvent.target.result;
              if (!cursor) return;
              const track = cursor.value;
              if (track.blob) {
                audioStore.put({ id: track.id, blob: track.blob });
                delete track.blob;
                cursor.update(track);
              }
              cursor.continue();
            };
          }
        };
        request.onsuccess = () => {
          database = request.result;
          database.onversionchange = () => {
            database.close();
            database = null;
            storageReady = false;
            showToast("Your library changed in another tab. Reload this page to continue.");
          };
          resolve(database);
        };
        request.onerror = () => reject(request.error || new Error("Could not open the local music library."));
        request.onblocked = () => reject(new Error("The music library is open in another tab. Close that tab and retry."));
      });
    }

    function transactionComplete(transaction) {
      return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error || new Error("The library transaction failed."));
        transaction.onabort = () => reject(transaction.error || new Error("The library transaction was cancelled."));
      });
    }

    function requestResult(request) {
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Could not read the music library."));
      });
    }

    function storedTrack(track) {
      const { url, artworkUrl, blob, metadataError, ...record } = track;
      return record;
    }

    async function readLibrary() {
      const transaction = database.transaction(["tracks", "playlists", "audio"], "readonly");
      const complete = transactionComplete(transaction);
      const tracks = requestResult(transaction.objectStore("tracks").getAll());
      const playlists = requestResult(transaction.objectStore("playlists").getAll());
      const audio = requestResult(transaction.objectStore("audio").getAll());
      const [savedTracks, savedPlaylists, savedAudio] = await Promise.all([tracks, playlists, audio, complete]);
      return { tracks: savedTracks, playlists: savedPlaylists, audio: savedAudio };
    }

    async function saveTrack(track) {
      const transaction = database.transaction("tracks", "readwrite");
      const complete = transactionComplete(transaction);
      transaction.objectStore("tracks").put(storedTrack(track));
      await complete;
    }

    async function savePlaylist(playlist) {
      const transaction = database.transaction("playlists", "readwrite");
      const complete = transactionComplete(transaction);
      transaction.objectStore("playlists").put(playlist);
      await complete;
    }

    function formatTime(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
      const minutes = Math.floor(seconds / 60);
      return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
    }

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      })[character]);
    }

    function coverStyle(track) {
      const [first, second] = colors[track.colorIndex % colors.length];
      if (track.artworkUrl) {
        return `background-image:url("${track.artworkUrl}");background-size:cover;background-position:center`;
      }
      return `background:linear-gradient(145deg,${first},${second})`;
    }

    function trackArtist(track) {
      return track.artist || "Unknown artist";
    }

    function trackAlbum(track) {
      return track.album || "Unknown album";
    }

    function trackDetails(track) {
      return [trackArtist(track), trackAlbum(track), track.year].filter(Boolean).join(" · ");
    }

    function visibleTracks() {
      const query = state.query.trim().toLocaleLowerCase();
      let tracks = state.tracks;
      const playlist = selectedPlaylist();
      if (playlist) {
        tracks = playlist.trackIds.map(id => tracks.find(track => track.id === id)).filter(Boolean);
      } else if (state.filter === "favorites") {
        tracks = tracks.filter(track => state.favorites.has(track.id));
      } else if (state.filter === "recent") {
        tracks = [...tracks].reverse();
      }
      if (query) tracks = tracks.filter(track =>
        [track.title, trackArtist(track), trackAlbum(track)].some(value => value.toLocaleLowerCase().includes(query))
      );
      return tracks;
    }

    function selectedPlaylist() {
      if (!state.filter.startsWith("playlist:")) return null;
      const playlistId = state.filter.slice("playlist:".length);
      return state.playlists.find(playlist => playlist.id === playlistId) || null;
    }

    function renderPlaylistNavigation() {
      const playlistList = document.getElementById("playlist-list");
      playlistList.innerHTML = state.playlists.length
        ? state.playlists.map(playlist => {
          const filter = `playlist:${playlist.id}`;
          return `<div class="playlist-row">
            <button class="nav-button playlist-link${state.filter === filter ? " active" : ""}" type="button" data-filter="${escapeHtml(filter)}" aria-label="Open playlist ${escapeHtml(playlist.name)}">
              ${icons.playlist}<span class="playlist-name">${escapeHtml(playlist.name)}</span>
            </button>
            <button class="playlist-delete" type="button" data-action="playlist-delete" data-playlist-id="${escapeHtml(playlist.id)}" aria-label="Delete playlist ${escapeHtml(playlist.name)}" title="Delete playlist">${icons.more}</button>
          </div>`;
        }).join("")
        : '<span class="playlist-empty">Your mixes will live here.</span>';
    }

    function renderTrackMenu(track) {
      const playlistButtons = state.playlists.map(playlist => {
        const alreadyAdded = playlist.trackIds.includes(track.id);
        return `<button class="track-menu-item" type="button" data-action="playlist-add" data-playlist-id="${escapeHtml(playlist.id)}"${alreadyAdded ? " disabled" : ""}>${escapeHtml(playlist.name)}${alreadyAdded ? " · Added" : ""}</button>`;
      }).join("");
      const playlist = selectedPlaylist();
      const removeButton = playlist && playlist.trackIds.includes(track.id)
        ? `<button class="track-menu-item remove" type="button" data-action="playlist-remove" data-playlist-id="${escapeHtml(playlist.id)}">Remove from this playlist</button>`
        : "";
      return `<details class="track-menu">
        <summary data-action="menu" aria-label="More options for ${escapeHtml(track.title)}" title="Track options">${icons.more}</summary>
        <div class="track-menu-popover">
          <span class="track-menu-heading">Add to playlist</span>
          ${playlistButtons || '<span class="track-menu-empty">Create a playlist first.</span>'}
          ${removeButton}
          <button class="track-menu-item remove" type="button" data-action="track-remove">Remove from library</button>
        </div>
      </details>`;
    }

    function render() {
      renderPlaylistNavigation();
      const tracks = visibleTracks();
      const labels = {
        all: ["Your library.", "A little more you. A little less noise.", "All tracks", "Library"],
        favorites: ["The keepers.", "The ones you come back to.", "Favorites", "Favorites"],
        recent: ["Freshly added.", "New to your space.", "Recently added", "Recently added"]
      };
      const playlist = selectedPlaylist();
      const label = playlist
        ? [playlist.name, "A mix made by you.", playlist.name, playlist.name]
        : labels[state.filter] || labels.all;
      document.getElementById("page-title").textContent = label[0];
      document.getElementById("page-subtitle").textContent = label[1];
      document.getElementById("list-title").textContent = state.query ? "Search results" : label[2];
      document.getElementById("crumb-label").textContent = label[3];
      trackCount.textContent = `${tracks.length} ${tracks.length === 1 ? "track" : "tracks"}`;
      trackHeader.hidden = tracks.length === 0;
      trackList.innerHTML = tracks.length ? tracks.map((track, index) => {
        const liked = state.favorites.has(track.id);
        const current = track.id === state.currentId;
        const duration = track.duration ? formatTime(track.duration) : "--:--";
        return `<div class="track-row${current ? " current" : ""}" data-id="${escapeHtml(track.id)}">
          <span class="track-number">${current && !audio.paused ? "♪" : String(index + 1).padStart(2, "0")}</span>
          <button class="row-play" type="button" data-action="play" aria-label="${current && !audio.paused ? "Pause" : "Play"} ${escapeHtml(track.title)}">${current && !audio.paused ? icons.pause : icons.play}</button>
          <button class="track-name" type="button" data-action="play" aria-label="Play ${escapeHtml(track.title)}"><div class="cover${track.artworkUrl ? " has-artwork" : ""}" style="${coverStyle(track)}">${icons.note}</div><div class="track-copy"><div class="track-title">${escapeHtml(track.title)}</div><div class="track-subtitle">${escapeHtml(trackArtist(track))}</div></div></button>
          <div class="track-album">${escapeHtml([trackAlbum(track), track.year].filter(Boolean).join(" · "))}</div>
          <span class="track-duration">${duration}</span>
          <button class="like-button${liked ? " liked" : ""}" data-action="like" aria-label="${liked ? "Remove from" : "Add to"} favorites" title="${liked ? "Remove from" : "Add to"} favorites">${icons.heart}</button>
          ${renderTrackMenu(track)}
        </div>`;
      }).join("") : `<div class="empty"><div class="empty-inner"><div class="empty-art">${icons.note}</div><h3>${emptyTitle()}</h3><p>${emptyMessage()}</p>${state.filter === "all" ? '<button class="import-button" data-action="import">Add your first tracks</button>' : ""}</div></div>`;
      renderQuickTracks();
      updateCurrent();
    }

    function renderQuickTracks() {
      const tracks = state.filter === "all" && !state.query
        ? [...state.tracks].slice(-4).reverse()
        : [];
      recentSection.hidden = tracks.length === 0;
      quickGrid.innerHTML = tracks.map(track => {
        const playing = track.id === state.currentId && !audio.paused;
        return `<button class="quick-card${playing ? " is-playing" : ""}" type="button" data-id="${escapeHtml(track.id)}" aria-label="Play ${escapeHtml(track.title)}">
          <span class="quick-art${track.artworkUrl ? " has-artwork" : ""}" style="${coverStyle(track)}">${icons.note}</span>
          <span class="quick-label">${escapeHtml(trackArtist(track))}</span>
          <span class="quick-title">${escapeHtml(track.title)}</span>
          <span class="quick-play" aria-hidden="true">${playing ? icons.pause : icons.play}</span>
        </button>`;
      }).join("");
    }

    function emptyTitle() {
      if (state.query) return "No tracks found";
      if (selectedPlaylist()) return "This playlist is still a blank page";
      if (state.filter === "favorites") return "Nothing saved here yet";
      if (state.filter === "recent") return "Your new discoveries go here";
      return "Start with what you love";
    }

    function emptyMessage() {
      if (state.query) return "Try another title, or clear your search.";
      if (selectedPlaylist()) return "Add tracks from your library using the options beside each song.";
      if (state.filter === "favorites") return "Tap the heart beside a track to keep it close.";
      if (state.filter === "recent") return "Add a few local audio files to get started.";
      return "Add audio from your device. Your music stays right here.";
    }

    function updateCurrent() {
      const track = state.tracks.find(item => item.id === state.currentId);
      const nowTitle = document.getElementById("now-title");
      const nowArtist = document.getElementById("now-artist");
      const nowCover = document.getElementById("open-now-playing");
      const likeButton = document.getElementById("now-like");
      const expandedArt = document.getElementById("expanded-art");
      const expandedLike = document.getElementById("expanded-like");
      if (!track) {
        nowTitle.textContent = "Nothing playing yet";
        nowArtist.textContent = "Choose a track to begin";
        nowCover.style.background = "linear-gradient(145deg,#282b22,#191a16)";
        nowCover.classList.remove("has-artwork");
        nowCover.setAttribute("aria-label", "Open now playing view");
        likeButton.classList.remove("liked");
        likeButton.disabled = true;
        document.getElementById("expanded-title").textContent = "Nothing playing yet";
        document.getElementById("expanded-artist").textContent = "Choose a track from your library to begin.";
        expandedArt.style.background = "linear-gradient(145deg,#282b22,#191a16)";
        expandedArt.classList.remove("has-artwork");
        expandedLike.classList.remove("liked");
        expandedLike.disabled = true;
      } else {
        nowTitle.textContent = track.title;
        nowArtist.textContent = trackDetails(track);
        nowCover.style.cssText = coverStyle(track);
        nowCover.classList.toggle("has-artwork", Boolean(track.artworkUrl));
        nowCover.setAttribute("aria-label", `Open now playing view for ${track.title}`);
        likeButton.disabled = false;
        likeButton.classList.toggle("liked", state.favorites.has(track.id));
        document.getElementById("expanded-title").textContent = track.title;
        document.getElementById("expanded-artist").textContent = trackDetails(track);
        expandedArt.classList.toggle("has-artwork", Boolean(track.artworkUrl));
        expandedArt.style.cssText = coverStyle(track);
        expandedLike.disabled = false;
        expandedLike.classList.toggle("liked", state.favorites.has(track.id));
      }
      const playButton = document.getElementById("play-button");
      const playing = Boolean(track && !audio.paused);
      document.querySelector(".now-playing").classList.toggle("is-playing", playing);
      expandedArt.classList.toggle("is-playing", playing);
      playButton.setAttribute("aria-label", playing ? "Pause" : "Play");
      playButton.title = playing ? "Pause" : "Play";
      const playIcon = playing
        ? '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>'
        : '<path d="M8 5v14l11-7z"/>';
      document.getElementById("play-icon").innerHTML = playIcon;
      const expandedPlay = document.getElementById("expanded-play");
      expandedPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
      expandedPlay.title = playing ? "Pause" : "Play";
      document.getElementById("expanded-play-icon").innerHTML = playIcon;
      document.getElementById("duration").textContent = formatTime(track && track.duration);
      document.getElementById("current-time").textContent = formatTime(audio.currentTime);
      document.getElementById("expanded-duration").textContent = formatTime(track && track.duration);
      document.getElementById("expanded-current-time").textContent = formatTime(audio.currentTime);
      syncSeekInputs();
    }

    function showToast(message) {
      toast.textContent = message;
      toast.classList.add("visible");
      window.clearTimeout(state.toastTimer);
      state.toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
    }

    function syncSeekInputs() {
      const progress = Number.isFinite(audio.duration) && audio.duration > 0
        ? (audio.currentTime / audio.duration) * 1000
        : 0;
      ["seek", "expanded-seek"].forEach(id => {
        const input = document.getElementById(id);
        input.value = String(progress);
        input.style.setProperty("--progress", `${progress / 10}%`);
      });
    }

    function seekTo(value) {
      if (Number.isFinite(audio.duration)) audio.currentTime = (Number(value) / 1000) * audio.duration;
      syncSeekInputs();
    }

    function setFilter(filter) {
      state.filter = filter;
      document.querySelectorAll(".nav-button").forEach(button => {
        button.classList.toggle("active", button.dataset.filter === filter);
      });
      render();
    }

    function createId(prefix) {
      return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    async function toggleFavorite(trackId) {
      const track = state.tracks.find(item => item.id === trackId);
      if (!track) return;
      const favorite = !state.favorites.has(trackId);
      try {
        await saveTrack({ ...track, favorite });
        track.favorite = favorite;
        if (favorite) state.favorites.add(trackId);
        else state.favorites.delete(trackId);
        render();
      } catch (error) {
        console.error("Could not save favorite.", error);
        showToast("Couldn't save that favorite. Check your browser storage and try again.");
      }
    }

    async function createPlaylist(name) {
      if (!storageReady) {
        showToast("Your local library is still loading.");
        return;
      }
      const playlist = { id: createId("playlist"), name, trackIds: [], createdAt: Date.now() };
      try {
        const transaction = database.transaction("playlists", "readwrite");
        const complete = transactionComplete(transaction);
        transaction.objectStore("playlists").add(playlist);
        await complete;
        state.playlists.push(playlist);
        state.query = "";
        document.getElementById("search").value = "";
        document.getElementById("playlist-dialog").close();
        document.getElementById("playlist-form").reset();
        setFilter(`playlist:${playlist.id}`);
        showToast(`Created “${playlist.name}”.`);
      } catch (error) {
        console.error("Could not create playlist.", error);
        showToast("Couldn't create that playlist. Check your browser storage and try again.");
      }
    }

    async function addTrackToPlaylist(trackId, playlistId) {
      const playlist = state.playlists.find(item => item.id === playlistId);
      if (!playlist) return;
      if (playlist.trackIds.includes(trackId)) {
        showToast("That track is already in this playlist.");
        return;
      }
      const updatedPlaylist = { ...playlist, trackIds: [...playlist.trackIds, trackId] };
      try {
        await savePlaylist(updatedPlaylist);
        playlist.trackIds = updatedPlaylist.trackIds;
        render();
        showToast(`Added to “${playlist.name}”.`);
      } catch (error) {
        console.error("Could not add track to playlist.", error);
        showToast("Couldn't update that playlist. Check your browser storage and try again.");
      }
    }

    async function removeTrackFromPlaylist(trackId, playlistId) {
      const playlist = state.playlists.find(item => item.id === playlistId);
      if (!playlist || !playlist.trackIds.includes(trackId)) return;
      const updatedPlaylist = { ...playlist, trackIds: playlist.trackIds.filter(id => id !== trackId) };
      try {
        await savePlaylist(updatedPlaylist);
        playlist.trackIds = updatedPlaylist.trackIds;
        render();
        showToast(`Removed from “${playlist.name}”.`);
      } catch (error) {
        console.error("Could not remove track from playlist.", error);
        showToast("Couldn't update that playlist. Check your browser storage and try again.");
      }
    }

    async function deletePlaylist(playlistId) {
      const playlist = state.playlists.find(item => item.id === playlistId);
      if (!playlist || !window.confirm(`Delete “${playlist.name}”? Its tracks will stay in your library.`)) return;
      try {
        const transaction = database.transaction("playlists", "readwrite");
        const complete = transactionComplete(transaction);
        transaction.objectStore("playlists").delete(playlistId);
        await complete;
        state.playlists = state.playlists.filter(item => item.id !== playlistId);
        if (state.filter === `playlist:${playlistId}`) state.filter = "all";
        render();
        showToast(`Deleted “${playlist.name}”.`);
      } catch (error) {
        console.error("Could not delete playlist.", error);
        showToast("Couldn't delete that playlist. Check your browser storage and try again.");
      }
    }

    async function deleteTrack(trackId) {
      const track = state.tracks.find(item => item.id === trackId);
      if (!track || !window.confirm(`Remove “${track.title}” from this library? The original file on disk won't be deleted.`)) return;
      try {
        const transaction = database.transaction(["tracks", "audio", "playlists"], "readwrite");
        const complete = transactionComplete(transaction);
        transaction.objectStore("tracks").delete(trackId);
        transaction.objectStore("audio").delete(trackId);
        const playlistStore = transaction.objectStore("playlists");
        state.playlists.forEach(playlist => {
          if (playlist.trackIds.includes(trackId)) {
            playlistStore.put({ ...playlist, trackIds: playlist.trackIds.filter(id => id !== trackId) });
          }
        });
        await complete;
        if (state.currentId === trackId) {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
          state.currentId = null;
        }
        URL.revokeObjectURL(track.url);
        if (track.artworkUrl) URL.revokeObjectURL(track.artworkUrl);
        state.tracks = state.tracks.filter(item => item.id !== trackId);
        state.favorites.delete(trackId);
        state.playlists.forEach(playlist => {
          playlist.trackIds = playlist.trackIds.filter(id => id !== trackId);
        });
        render();
        showToast(`Removed “${track.title}” from your library.`);
      } catch (error) {
        console.error("Could not remove track from the library.", error);
        showToast("Couldn't remove that track. Check your browser storage and try again.");
      }
    }

    async function importFiles(fileList) {
      if (!storageReady) {
        showToast("Your local library is still loading.");
        return;
      }
      if (state.importing) {
        showToast("Still reading the tracks you selected.");
        return;
      }
      const files = Array.from(fileList);
      const supported = files.filter(file => file.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg|flac|opus|aiff|wma)$/i.test(file.name));
      if (!supported.length) {
        showToast("No supported audio files found. Try MP3, WAV, FLAC, M4A, or OGG.");
        return;
      }
      const existing = new Set(state.tracks.map(track => `${track.name}:${track.size}:${track.lastModified}`));
      const filesToImport = [];
      supported.forEach(file => {
        const signature = `${file.name}:${file.size}:${file.lastModified}`;
        if (existing.has(signature)) return;
        existing.add(signature);
        filesToImport.push(file);
      });
      if (!filesToImport.length) {
        showToast("Those tracks are already in your library.");
        return;
      }
      state.importing = true;
      let metadataErrorCount = 0;
      const added = [];
      try {
        for (const [index, file] of filesToImport.entries()) {
          const metadata = await readTrackMetadata(file);
          if (metadata.metadataError) metadataErrorCount++;
          const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
          added.push({
            id, name: file.name, size: file.size, lastModified: file.lastModified,
            ...metadata, blob: file, favorite: false,
            colorIndex: (state.tracks.length + index) % colors.length
          });
        }
        const transaction = database.transaction(["tracks", "audio"], "readwrite");
        const complete = transactionComplete(transaction);
        const trackStore = transaction.objectStore("tracks");
        const audioStore = transaction.objectStore("audio");
        added.forEach(track => {
          trackStore.add(storedTrack(track));
          audioStore.add({ id: track.id, blob: track.blob });
        });
        await complete;
      } catch (error) {
        console.error("Could not import selected audio files.", error);
        showToast("Couldn't save those tracks. Check available browser storage and try again.");
        return;
      } finally {
        state.importing = false;
      }
      state.tracks.push(...added.map(track => ({
        ...track,
        url: URL.createObjectURL(track.blob),
        artworkUrl: track.artworkBlob ? URL.createObjectURL(track.artworkBlob) : null
      })));
      state.filter = "all";
      state.query = "";
      document.getElementById("search").value = "";
      document.querySelectorAll(".nav-button").forEach(button => button.classList.toggle("active", button.dataset.filter === "all"));
      render();
      const addedMessage = `${added.length} ${added.length === 1 ? "track" : "tracks"} added to your library.`;
      showToast(metadataErrorCount
        ? `${addedMessage} Details couldn't be read for ${metadataErrorCount}; using filenames and generated artwork instead.`
        : addedMessage);
    }

    function fallbackTitle(file) {
      return file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() || file.name;
    }

    async function readTrackMetadata(file) {
      try {
        const metadata = await parseBlob(file, { duration: false, maxMemoryAllocation: 16 * 1024 * 1024 });
        const { common, format } = metadata;
        if (!format.hasAudio) throw new Error("No recognizable audio stream was found.");
        const pictures = common.picture || [];
        const artwork = pictures.find(picture => picture.type && picture.type.toLocaleLowerCase().includes("front")) || pictures[0];
        return {
          title: common.title?.trim() || fallbackTitle(file),
          artist: common.getArtist()?.trim() || "Unknown artist",
          album: common.album?.trim() || "Unknown album",
          year: common.year || null,
          duration: Number.isFinite(format.duration) ? format.duration : null,
          artworkBlob: artwork ? new Blob([artwork.data], { type: artwork.format || "image/jpeg" }) : null,
          metadataError: false
        };
      } catch (error) {
        console.warn("Could not read embedded tags for local audio file.", file.name, error);
        return {
          title: fallbackTitle(file),
          artist: "Unknown artist",
          album: "Unknown album",
          year: null,
          duration: null,
          artworkBlob: null,
          metadataError: true
        };
      }
    }

    function playTrack(track) {
      if (!track) return;
      if (state.currentId !== track.id) {
        state.currentId = track.id;
        audio.src = track.url;
        audio.currentTime = 0;
      }
      render();
      audio.play().catch(() => showToast(`Couldn't play “${track.title}”. Try a different audio format.`));
    }

    function togglePlayback() {
      if (!state.currentId) {
        if (!state.tracks.length) {
          showToast("Add a track to start listening.");
          return;
        }
        playTrack(state.tracks[0]);
      } else if (audio.paused) {
        audio.play().catch(() => showToast("Couldn't resume playback. Try selecting the track again."));
      } else {
        audio.pause();
      }
    }

    function stepTrack(direction, fromEnd) {
      if (!state.tracks.length) return;
      if (fromEnd && state.repeat === "one") {
        audio.currentTime = 0;
        audio.play().catch(() => showToast("Couldn't replay this track."));
        return;
      }
      const currentIndex = state.tracks.findIndex(track => track.id === state.currentId);
      if (state.shuffle && state.tracks.length > 1 && direction > 0) {
        const choices = state.tracks.filter(track => track.id !== state.currentId);
        playTrack(choices[Math.floor(Math.random() * choices.length)]);
        return;
      }
      let nextIndex = currentIndex < 0 ? 0 : currentIndex + direction;
      if (nextIndex < 0) nextIndex = state.tracks.length - 1;
      if (nextIndex >= state.tracks.length) {
        if (fromEnd && state.repeat !== "all") {
          audio.pause();
          audio.currentTime = 0;
          render();
          return;
        }
        nextIndex = 0;
      }
      playTrack(state.tracks[nextIndex]);
    }

    document.getElementById("import-button").addEventListener("click", () => fileInput.click());
    document.getElementById("search").addEventListener("input", event => {
      state.query = event.target.value;
      render();
    });
    fileInput.addEventListener("change", event => {
      void importFiles(event.target.files);
      event.target.value = "";
    });
    document.querySelectorAll(".nav-button").forEach(button => button.addEventListener("click", () => setFilter(button.dataset.filter)));
    document.getElementById("playlist-list").addEventListener("click", event => {
      const deleteButton = event.target.closest('[data-action="playlist-delete"]');
      if (deleteButton) {
        void deletePlaylist(deleteButton.dataset.playlistId);
        return;
      }
      const playlistButton = event.target.closest(".playlist-link");
      if (playlistButton) setFilter(playlistButton.dataset.filter);
    });
    document.getElementById("recent-see-all").addEventListener("click", () => setFilter("recent"));
    document.getElementById("create-playlist").addEventListener("click", () => {
      if (!storageReady) {
        showToast("Your local library is still loading.");
        return;
      }
      const dialog = document.getElementById("playlist-dialog");
      dialog.showModal();
      document.getElementById("playlist-name").focus();
    });
    document.getElementById("playlist-form").addEventListener("submit", event => {
      event.preventDefault();
      const name = document.getElementById("playlist-name").value.trim();
      if (name) void createPlaylist(name);
    });
    document.getElementById("cancel-playlist").addEventListener("click", () => document.getElementById("playlist-dialog").close());
    document.getElementById("close-playlist-dialog").addEventListener("click", () => document.getElementById("playlist-dialog").close());
    document.getElementById("playlist-dialog").addEventListener("click", event => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    });
    quickGrid.addEventListener("click", event => {
      const card = event.target.closest(".quick-card");
      if (!card) return;
      const track = state.tracks.find(item => item.id === card.dataset.id);
      if (track) playTrack(track);
    });
    trackList.addEventListener("click", event => {
      const row = event.target.closest(".track-row");
      const action = event.target.closest("[data-action]");
      if (action && action.dataset.action === "menu") {
        return;
      } else if (action && action.dataset.action === "import") {
        fileInput.click();
      } else if (row && action && action.dataset.action === "like") {
        void toggleFavorite(row.dataset.id);
      } else if (row && action && action.dataset.action === "playlist-add") {
        void addTrackToPlaylist(row.dataset.id, action.dataset.playlistId);
      } else if (row && action && action.dataset.action === "playlist-remove") {
        void removeTrackFromPlaylist(row.dataset.id, action.dataset.playlistId);
      } else if (row && action && action.dataset.action === "track-remove") {
        void deleteTrack(row.dataset.id);
      } else if (row && action && action.dataset.action === "play") {
        const track = state.tracks.find(item => item.id === row.dataset.id);
        if (!track) return;
        if (track.id === state.currentId) togglePlayback();
        else playTrack(track);
      } else if (row && event.target.closest(".track-menu")) {
        return;
      } else if (row) {
        const track = state.tracks.find(item => item.id === row.dataset.id);
        if (track) playTrack(track);
      }
    });
    document.getElementById("now-like").addEventListener("click", () => {
      if (!state.currentId) return;
      void toggleFavorite(state.currentId);
    });
    const nowPlayingDialog = document.getElementById("now-playing-dialog");
    const openNowPlaying = () => {
      if (!state.currentId) {
        showToast("Choose a track to open the full player.");
        return;
      }
      nowPlayingDialog.showModal();
    };
    document.getElementById("open-now-playing").addEventListener("click", openNowPlaying);
    document.getElementById("open-now-playing-details").addEventListener("click", openNowPlaying);
    document.getElementById("close-now-playing").addEventListener("click", () => nowPlayingDialog.close());
    nowPlayingDialog.addEventListener("click", event => {
      if (event.target === event.currentTarget) nowPlayingDialog.close();
    });
    document.getElementById("expanded-play").addEventListener("click", togglePlayback);
    document.getElementById("expanded-next").addEventListener("click", () => stepTrack(1, false));
    document.getElementById("expanded-previous").addEventListener("click", () => stepTrack(-1, false));
    document.getElementById("expanded-like").addEventListener("click", () => {
      if (state.currentId) void toggleFavorite(state.currentId);
    });
    document.getElementById("play-button").addEventListener("click", togglePlayback);
    document.getElementById("next-button").addEventListener("click", () => stepTrack(1, false));
    document.getElementById("previous-button").addEventListener("click", () => {
      if (audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
      }
      stepTrack(-1, false);
    });
    document.getElementById("shuffle-button").addEventListener("click", event => {
      state.shuffle = !state.shuffle;
      event.currentTarget.classList.toggle("active", state.shuffle);
      event.currentTarget.setAttribute("aria-pressed", String(state.shuffle));
    });
    document.getElementById("repeat-button").addEventListener("click", event => {
      state.repeat = state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off";
      event.currentTarget.classList.toggle("active", state.repeat !== "off");
      event.currentTarget.setAttribute("aria-label", `Repeat ${state.repeat}`);
      event.currentTarget.title = `Repeat ${state.repeat}`;
    });
    document.getElementById("seek").addEventListener("input", event => seekTo(event.target.value));
    document.getElementById("expanded-seek").addEventListener("input", event => seekTo(event.target.value));
    document.getElementById("volume").addEventListener("input", event => {
      audio.volume = Number(event.target.value) / 100;
      audio.muted = false;
      document.getElementById("mute-button").setAttribute("aria-label", "Mute");
    });
    document.getElementById("mute-button").addEventListener("click", event => {
      audio.muted = !audio.muted;
      event.currentTarget.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
      event.currentTarget.title = audio.muted ? "Unmute" : "Mute";
    });
    audio.addEventListener("loadedmetadata", () => {
      const track = state.tracks.find(item => item.id === state.currentId);
      if (track) {
        track.duration = audio.duration;
        saveTrack(track).catch(error => {
          console.error("Could not save track duration.", error);
          showToast("Couldn't save track details. Check your browser storage.");
        });
      }
      document.getElementById("duration").textContent = formatTime(audio.duration);
      render();
    });
    audio.addEventListener("timeupdate", () => {
      syncSeekInputs();
      document.getElementById("current-time").textContent = formatTime(audio.currentTime);
      document.getElementById("expanded-current-time").textContent = formatTime(audio.currentTime);
    });
    audio.addEventListener("play", render);
    audio.addEventListener("pause", render);
    audio.addEventListener("ended", () => stepTrack(1, true));

    document.addEventListener("keydown", event => {
      if (event.code !== "Space" || event.target.matches("input,button,summary")) return;
      event.preventDefault();
      togglePlayback();
    });
    document.addEventListener("dragenter", event => {
      if (!Array.from(event.dataTransfer.types).includes("Files")) return;
      state.dragDepth++;
      document.getElementById("drop-overlay").classList.add("visible");
    });
    document.addEventListener("dragleave", event => {
      if (!Array.from(event.dataTransfer.types).includes("Files")) return;
      state.dragDepth = Math.max(0, state.dragDepth - 1);
      if (!state.dragDepth) document.getElementById("drop-overlay").classList.remove("visible");
    });
    document.addEventListener("dragover", event => {
      if (Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault();
    });
    document.addEventListener("drop", event => {
      if (!Array.from(event.dataTransfer.types).includes("Files")) return;
      event.preventDefault();
      state.dragDepth = 0;
      document.getElementById("drop-overlay").classList.remove("visible");
      importFiles(event.dataTransfer.files);
    });

    async function initializeLibrary() {
      try {
        await openDatabase();
        const saved = await readLibrary();
        const audioByTrackId = new Map(saved.audio.map(record => [record.id, record.blob]));
        const missingAudio = saved.tracks.filter(track => !audioByTrackId.has(track.id));
        if (missingAudio.length) console.error("Some saved track records have no matching audio data.", missingAudio);
        state.tracks = saved.tracks
          .filter(track => audioByTrackId.has(track.id))
          .map(track => {
            const blob = audioByTrackId.get(track.id);
            return {
              ...track,
              blob,
              url: URL.createObjectURL(blob),
              artworkUrl: track.artworkBlob ? URL.createObjectURL(track.artworkBlob) : null
            };
          });
        state.favorites = new Set(state.tracks.filter(track => track.favorite).map(track => track.id));
        state.playlists = saved.playlists.sort((left, right) => left.createdAt - right.createdAt);
        storageReady = true;
        document.getElementById("storage-label").textContent = "Saved on this device";
        document.getElementById("storage-description").textContent = "Your tracks, favorites, and playlists stay private here.";
        render();
        if (missingAudio.length) showToast(`${missingAudio.length} track record(s) had missing audio and couldn't be restored.`);
      } catch (error) {
        console.error("Could not initialize the local music library.", error);
        document.getElementById("storage-label").textContent = "Storage unavailable";
        document.getElementById("storage-description").textContent = "The browser couldn't open your private library.";
        render();
        showToast("Couldn't open your local library. Try an up-to-date browser and reload.");
      }
    }

    initializeAccount(showToast);
    void initializeLibrary();
