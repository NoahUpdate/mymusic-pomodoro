/**
 * Nordic Pomodoro & Music Controller
 * YouTube player lives inside the visible thumbnail container.
 * Web Audio API generates white noise for break transitions.
 */

// Configurations
const PRESETS = {
  standard: { work: 25 * 60, shortBreak: 5 * 60, longBreak: 15 * 60, cycles: 4 },
  extended: { work: 50 * 60, shortBreak: 10 * 60, longBreak: 30 * 60, cycles: 4 }
};

// Application State
let currentPresetName = 'standard';
let timerState = 'work';
let currentCycle = 1;
let timeLeft = PRESETS.standard.work;
let initialTime = PRESETS.standard.work;
let timerInterval = null;
let isTimerRunning = false;

// Playlist State
let playlist = [];
let currentTrackIndex = -1;
let masterVolume = 0.1;

// YouTube Player
let ytPlayer = null;
let isApiReady = false;
let isPlayerReady = false;
let loadedVideoId = null;

// DOM Elements
const timerDisplay = document.getElementById('timer-display');
const statusBadge = document.getElementById('status-badge');
const progressBar = document.getElementById('progress-bar');
const currentCycleEl = document.getElementById('current-cycle');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const btnAdjustMinus = document.getElementById('btn-adjust-minus');
const btnAdjustPlus = document.getElementById('btn-adjust-plus');
const presetStandard = document.getElementById('preset-standard');
const presetExtended = document.getElementById('preset-extended');
const musicUrlInput = document.getElementById('music-url-input');
const btnAddTrack = document.getElementById('btn-add-track');
const btnClearPlaylist = document.getElementById('btn-clear-playlist');
const playlistList = document.getElementById('playlist-list');
const btnNextTrack = document.getElementById('btn-next-track');
const masterVolumeSlider = document.getElementById('master-volume');
const volumePercentageEl = document.getElementById('volume-percentage');
const timerContainer = document.getElementById('timer-container');

/* ==========================================
 * 1. White Noise (Web Audio API)
 * ========================================== */
function playTransitionSound(duration) {
  duration = duration || 2.5;
  try {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var audioCtx = new AudioCtx();
    var bufferSize = audioCtx.sampleRate * duration;
    var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    var source = audioCtx.createBufferSource();
    source.buffer = buffer;
    var gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.4 * masterVolume, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    source.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    source.start();
  } catch (e) {
    console.warn('White noise failed:', e);
  }
}

/* ==========================================
 * 2. Timer Logic
 * ========================================== */
function updateTimerUI() {
  var minutes = Math.floor(timeLeft / 60);
  var seconds = timeLeft % 60;
  timerDisplay.textContent = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  progressBar.style.width = ((timeLeft / initialTime) * 100) + '%';
  if (timerState === 'work') {
    statusBadge.textContent = 'Enfoque';
    timerContainer.setAttribute('data-state', 'work');
  } else {
    statusBadge.textContent = timerState === 'break' ? 'Descanso Corto' : 'Descanso Largo';
    timerContainer.setAttribute('data-state', 'break');
  }
  currentCycleEl.textContent = currentCycle;
}

function setPreset(name) {
  if (isTimerRunning) return;
  currentPresetName = name;
  presetStandard.classList.toggle('active', name === 'standard');
  presetExtended.classList.toggle('active', name === 'extended');
  resetTimer();
}

function adjustMinutes(seconds) {
  if (isTimerRunning) return;
  var newTime = initialTime + seconds;
  if (newTime >= 60 && newTime <= 180 * 60) {
    initialTime = newTime;
    timeLeft = newTime;
    updateTimerUI();
  }
}

function startTimer() {
  if (isTimerRunning) return;
  isTimerRunning = true;
  btnStart.disabled = true;
  btnPause.disabled = false;
  btnAdjustMinus.classList.add('blocked');
  btnAdjustPlus.classList.add('blocked');
  presetStandard.classList.add('blocked');
  presetExtended.classList.add('blocked');
  btnNextTrack.classList.remove('blocked');

  if (timerState === 'work') {
    playMusicIfAvailable();
  }

  timerInterval = setInterval(function() {
    if (timeLeft > 0) {
      timeLeft--;
      updateTimerUI();
    } else {
      handleTimerCompletion();
    }
  }, 1000);
}

function pauseTimer() {
  if (!isTimerRunning) return;
  isTimerRunning = false;
  btnStart.disabled = false;
  btnPause.disabled = true;
  btnAdjustMinus.classList.remove('blocked');
  btnAdjustPlus.classList.remove('blocked');
  presetStandard.classList.remove('blocked');
  presetExtended.classList.remove('blocked');
  btnNextTrack.classList.add('blocked');
  clearInterval(timerInterval);
  pauseMusic();
}

function resetTimer() {
  pauseTimer();
  var preset = PRESETS[currentPresetName];
  if (timerState === 'work') initialTime = preset.work;
  else if (timerState === 'break') initialTime = preset.shortBreak;
  else initialTime = preset.longBreak;
  timeLeft = initialTime;
  btnAdjustMinus.classList.remove('blocked');
  btnAdjustPlus.classList.remove('blocked');
  presetStandard.classList.remove('blocked');
  presetExtended.classList.remove('blocked');
  btnNextTrack.classList.add('blocked');
  updateTimerUI();
}

function handleTimerCompletion() {
  pauseTimer();
  playTransitionSound(2.5);
  var preset = PRESETS[currentPresetName];
  if (timerState === 'work') {
    if (currentCycle < preset.cycles) {
      timerState = 'break';
      initialTime = preset.shortBreak;
    } else {
      timerState = 'longBreak';
      initialTime = preset.longBreak;
    }
    timeLeft = initialTime;
    updateTimerUI();
    startTimer();
  } else {
    if (timerState === 'longBreak') currentCycle = 1;
    else currentCycle++;
    timerState = 'work';
    initialTime = preset.work;
    timeLeft = initialTime;
    updateTimerUI();
    startTimer();
  }
}

/* ==========================================
 * 3. YouTube Player
 * ========================================== */

function initYouTubePlayer(videoId) {
  if (ytPlayer || !isApiReady) return;
  ytPlayer = new YT.Player('youtube-player', {
    width: '100%',
    height: '100%',
    videoId: videoId,
    playerVars: {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
      origin: window.location.origin
    },
    events: {
      onReady: function() {
        isPlayerReady = true;
        ytPlayer.setVolume(masterVolume * 100);
        console.log('YouTube Player ready');

        // Add allow="autoplay" to the iframe created by the API
        var container = document.getElementById('thumbnail-container');
        var iframe = container && container.querySelector('iframe');
        if (iframe) {
          iframe.setAttribute('allow', 'autoplay; encrypted-media');
        }

        if (isTimerRunning && timerState === 'work') {
          ytPlayer.playVideo();
        }
      },
      onStateChange: onPlayerStateChange,
      onError: function(e) { console.error('YT Error:', e.data); }
    }
  });
  loadedVideoId = videoId;
}

function playMusicIfAvailable() {
  if (playlist.length === 0) return;
  if (currentTrackIndex === -1) currentTrackIndex = 0;
  var track = playlist[currentTrackIndex];

  if (!ytPlayer) {
    initYouTubePlayer(track.id);
    return;
  }
  if (!isPlayerReady) return;

  ytPlayer.setVolume(masterVolume * 100);
  if (loadedVideoId !== track.id) {
    ytPlayer.loadVideoById(track.id);
    loadedVideoId = track.id;
  } else {
    var state = ytPlayer.getPlayerState();
    if (state !== YT.PlayerState.PLAYING) {
      ytPlayer.playVideo();
    }
  }
  renderPlaylist();
}

function pauseMusic() {
  if (!isPlayerReady || !ytPlayer) return;
  var state = ytPlayer.getPlayerState();
  if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING) {
    ytPlayer.pauseVideo();
  }
}

function onPlayerStateChange(event) {
  if (event.data === YT.PlayerState.ENDED) {
    playNextTrack();
  }
  if (event.data === YT.PlayerState.PLAYING) {
    ytPlayer.setVolume(masterVolume * 100);
    try {
      var vd = ytPlayer.getVideoData();
      if (vd && vd.title && currentTrackIndex !== -1 && playlist[currentTrackIndex].title !== vd.title) {
        playlist[currentTrackIndex].title = vd.title;
        savePlaylist();
        renderPlaylist();
      }
    } catch (e) {}
  }
}

/* ==========================================
 * 4. Playlist Management
 * ========================================== */

function extractYouTubeId(url) {
  var m = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]{11}).*/);
  return m ? m[2] : null;
}

function savePlaylist() {
  localStorage.setItem('nordic_pomodoro_playlist', JSON.stringify(playlist));
}

function loadPlaylist() {
  try {
    var s = localStorage.getItem('nordic_pomodoro_playlist');
    if (s) playlist = JSON.parse(s);
  } catch (e) { playlist = []; }
}

function renderPlaylist() {
  playlistList.innerHTML = '';
  playlist.forEach(function(track, index) {
    var li = document.createElement('li');
    li.className = 'playlist-item' + (index === currentTrackIndex ? ' active' : '');

    var title = document.createElement('span');
    title.className = 'playlist-item-title';
    title.textContent = track.title || 'YouTube (' + track.id + ')';

    var actions = document.createElement('span');
    actions.className = 'playlist-item-actions';
    var del = document.createElement('button');
    del.className = 'btn-item-action btn-item-delete';
    del.innerHTML = '✕';
    del.title = 'Eliminar';
    del.addEventListener('click', function() { removeTrack(index); });
    actions.appendChild(del);

    li.appendChild(title);
    li.appendChild(actions);
    playlistList.appendChild(li);
  });
}

function addTrack() {
  var url = musicUrlInput.value.trim();
  if (!url) return;
  var id = extractYouTubeId(url);
  if (!id) { alert('URL de YouTube inválida.'); return; }
  if (playlist.some(function(t) { return t.id === id; })) {
    alert('Esta canción ya está en la lista.'); return;
  }
  playlist.push({ id: id, url: url, title: 'YouTube (' + id + ')' });
  musicUrlInput.value = '';
  savePlaylist();
  renderPlaylist();

  if (playlist.length === 1) {
    currentTrackIndex = 0;
    if (!ytPlayer) {
      initYouTubePlayer(id);
    } else if (isPlayerReady) {
      if (isTimerRunning && timerState === 'work') {
        ytPlayer.loadVideoById(id);
      } else {
        ytPlayer.cueVideoById(id);
      }
      loadedVideoId = id;
    }
  }
}

function removeTrack(index) {
  var wasActive = (index === currentTrackIndex);
  playlist.splice(index, 1);
  if (wasActive) {
    if (ytPlayer && isPlayerReady) ytPlayer.stopVideo();
    loadedVideoId = null;
    if (playlist.length > 0) {
      currentTrackIndex = 0;
      if (ytPlayer && isPlayerReady) { ytPlayer.cueVideoById(playlist[0].id); loadedVideoId = playlist[0].id; }
    } else {
      currentTrackIndex = -1;
    }
  } else if (currentTrackIndex > index) {
    currentTrackIndex--;
  }
  savePlaylist();
  renderPlaylist();
}

function clearPlaylist() {
  if (!confirm('¿Limpiar toda la lista de reproducción?')) return;
  if (ytPlayer && isPlayerReady) ytPlayer.stopVideo();
  playlist = [];
  currentTrackIndex = -1;
  loadedVideoId = null;
  savePlaylist();
  renderPlaylist();
}

function playTrack(index) {
  if (index < 0 || index >= playlist.length) return;
  currentTrackIndex = index;
  var track = playlist[index];
  if (!ytPlayer) { initYouTubePlayer(track.id); return; }
  if (!isPlayerReady) return;
  ytPlayer.loadVideoById(track.id);
  loadedVideoId = track.id;
  renderPlaylist();
}

function playNextTrack() {
  if (playlist.length > 0) {
    playTrack((currentTrackIndex + 1) % playlist.length);
  }
}

/* ==========================================
 * 5. YouTube API Loader
 * ========================================== */
window.onYouTubeIframeAPIReady = function() {
  isApiReady = true;
  console.log('YouTube API loaded');
  if (playlist.length > 0) {
    initYouTubePlayer(playlist[0].id);
  }
};

// Load playlist from storage first
loadPlaylist();
renderPlaylist();

// Inject the YouTube IFrame API script
(function() {
  var tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  var first = document.getElementsByTagName('script')[0];
  first.parentNode.insertBefore(tag, first);
})();

/* ==========================================
 * 6. Event Listeners
 * ========================================== */
btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);
btnAdjustMinus.addEventListener('click', function() { adjustMinutes(-5 * 60); });
btnAdjustPlus.addEventListener('click', function() { adjustMinutes(5 * 60); });
presetStandard.addEventListener('click', function() { setPreset('standard'); });
presetExtended.addEventListener('click', function() { setPreset('extended'); });
btnAddTrack.addEventListener('click', addTrack);
musicUrlInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') addTrack(); });
btnClearPlaylist.addEventListener('click', clearPlaylist);
btnNextTrack.addEventListener('click', playNextTrack);
masterVolumeSlider.addEventListener('input', function(e) {
  var v = parseInt(e.target.value);
  masterVolume = v / 100;
  volumePercentageEl.textContent = v + '%';
  sessionStorage.setItem('nordic_pomodoro_volume', v);
  if (isPlayerReady && ytPlayer) ytPlayer.setVolume(v);
});

// Restore volume from sessionStorage or use default (10%)
(function() {
  var saved = sessionStorage.getItem('nordic_pomodoro_volume');
  var v = saved !== null ? parseInt(saved) : 10;
  masterVolume = v / 100;
  masterVolumeSlider.value = v;
  volumePercentageEl.textContent = v + '%';
})();

updateTimerUI();

// Theme toggle
var btnThemeToggle = document.getElementById('btn-theme-toggle');
(function() {
  var saved = localStorage.getItem('nordic_pomodoro_theme');
  if (saved === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    btnThemeToggle.textContent = '☀️';
  }
})();
btnThemeToggle.addEventListener('click', function() {
  var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (isDark) {
    document.documentElement.removeAttribute('data-theme');
    btnThemeToggle.textContent = '🌙';
    localStorage.setItem('nordic_pomodoro_theme', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    btnThemeToggle.textContent = '☀️';
    localStorage.setItem('nordic_pomodoro_theme', 'dark');
  }
});
