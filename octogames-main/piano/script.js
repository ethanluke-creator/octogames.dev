/*
  Web Piano — Classic, Electronic, Acoustic
  - Mouse/touch and QWERTY keyboard input
  - Presets: classic (sine + gentle), electronic (saw + filter), acoustic (sampled-like via FM-ish)
  - Sustain, volume, and octave shift controls
*/

(() => {
  const keyboardContainer = document.getElementById('keyboard');
  const presetSelect = document.getElementById('preset');
  const volumeInput = document.getElementById('volume');
  const sustainCheckbox = document.getElementById('sustain');
  const octaveDownBtn = document.getElementById('octave-down');
  const octaveUpBtn = document.getElementById('octave-up');
  const octaveDisplay = document.getElementById('octave-display');
  const audioGate = document.getElementById('audio-gate');
  const enableAudioBtn = document.getElementById('enable-audio');

  let audioContext = null;
  let masterGain = null;
  let sustainEnabled = false;
  let baseOctave = 4;

  const NOTE_ORDER = [
    { n: 'C',  sharp: false }, { n: 'C#', sharp: true },
    { n: 'D',  sharp: false }, { n: 'D#', sharp: true },
    { n: 'E',  sharp: false },
    { n: 'F',  sharp: false }, { n: 'F#', sharp: true },
    { n: 'G',  sharp: false }, { n: 'G#', sharp: true },
    { n: 'A',  sharp: false }, { n: 'A#', sharp: true },
    { n: 'B',  sharp: false },
  ];

  // Keyboard mapping (one octave): Z S X D C V G B H N J M
  const KEYBOARD_MAP = {
    KeyZ: 0,  KeyS: 1,  KeyX: 2,  KeyD: 3,  KeyC: 4,
    KeyV: 5,  KeyG: 6,  KeyB: 7,  KeyH: 8,  KeyN: 9,
    KeyJ: 10, KeyM: 11,
  };

  const activeNotes = new Map(); // key -> { osc, gain, cleanup }

  function ensureAudio() {
    if (audioContext) return;
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioContext.createGain();
    masterGain.gain.value = parseFloat(volumeInput.value);
    masterGain.connect(audioContext.destination);
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function noteIndexToMidi(octave, index) {
    const base = 12 * (octave + 1); // C-1 = 0, so C4 = 60
    return base + index;
  }

  function now() {
    return audioContext ? audioContext.currentTime : 0;
  }

  // Simple envelope helper
  function applyEnvelope(gainNode, attack = 0.01, release = 0.2, peak = 0.9) {
    const t = now();
    const g = gainNode.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(peak, t + attack);
    return () => {
      const rt = now();
      const end = rt + release;
      g.cancelScheduledValues(rt);
      g.setValueAtTime(g.value, rt);
      g.linearRampToValueAtTime(0.0001, end);
    };
  }

  // Preset builders
  function buildClassicVoice(frequency) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const subtle = audioContext.createOscillator();
    const subtleGain = audioContext.createGain();

    osc.type = 'sine';
    osc.frequency.value = frequency;
    filter.type = 'lowpass';
    filter.frequency.value = 6000;
    filter.Q.value = 0.5;
    subtle.type = 'triangle';
    subtle.frequency.value = frequency * 2;
    subtleGain.gain.value = 0.08;

    osc.connect(filter);
    subtle.connect(subtleGain).connect(filter);
    filter.connect(gain).connect(masterGain);

    const release = applyEnvelope(gain, 0.01, 0.3, 0.9);
    osc.start();
    subtle.start();

    return { stop: release, nodes: [osc, subtle, filter, gain] };
  }

  function buildElectronicVoice(frequency) {
    const osc = audioContext.createOscillator();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = frequency;
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(12000, frequency * 6);
    filter.Q.value = 8;

    osc.connect(filter).connect(gain).connect(masterGain);
    const release = applyEnvelope(gain, 0.005, 0.2, 0.8);
    osc.start();

    return { stop: release, nodes: [osc, filter, gain] };
  }

  function buildAcousticVoice(frequency) {
    // Very lightweight FM-ish to emulate a plucked/struck vibe
    const carrier = audioContext.createOscillator();
    const mod = audioContext.createOscillator();
    const modGain = audioContext.createGain();
    const gain = audioContext.createGain();

    carrier.type = 'sine';
    carrier.frequency.value = frequency;
    mod.type = 'sine';
    mod.frequency.value = frequency * 2.1;
    modGain.gain.value = Math.min(120, frequency * 0.6);

    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(gain).connect(masterGain);

    // Slightly longer decay like a piano
    const release = applyEnvelope(gain, 0.002, 0.6, 0.95);
    carrier.start();
    mod.start();

    return { stop: release, nodes: [carrier, mod, modGain, gain] };
  }

  function buildVoice(preset, frequency) {
    switch (preset) {
      case 'electronic': return buildElectronicVoice(frequency);
      case 'acoustic': return buildAcousticVoice(frequency);
      case 'classic':
      default: return buildClassicVoice(frequency);
    }
  }

  function stopAndCleanup(voice) {
    try { voice.stop(); } catch {}
    setTimeout(() => {
      voice.nodes?.forEach(node => {
        try { node.stop?.(); } catch {}
        try { node.disconnect?.(); } catch {}
      });
    }, 700);
  }

  function startNote(noteKey, octave, index) {
    ensureAudio();
    if (activeNotes.has(noteKey)) return;
    const midi = noteIndexToMidi(octave, index);
    const freq = midiToFreq(midi);
    const voice = buildVoice(presetSelect.value, freq);
    activeNotes.set(noteKey, voice);
  }

  function stopNote(noteKey) {
    const voice = activeNotes.get(noteKey);
    if (!voice) return;
    if (sustainEnabled) return; // defer release until sustain lifted
    activeNotes.delete(noteKey);
    stopAndCleanup(voice);
  }

  function allNotesOff() {
    activeNotes.forEach(v => stopAndCleanup(v));
    activeNotes.clear();
  }

  // Build full 88-key keyboard from A0 (midi 21) to C8 (midi 108)
  function renderKeyboard() {
    keyboardContainer.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'keys';
    const whites = document.createElement('div');
    whites.className = 'white-keys';
    const blacks = document.createElement('div');
    blacks.className = 'black-keys';

    const whiteKeyWidth = 44; // CSS sync
    const whiteGap = 4; // CSS sync
    let currentX = 0;

    const withinRange = (oct, idx) => {
      const midi = noteIndexToMidi(oct, idx);
      return midi >= 21 && midi <= 108;
    };

    // Black keys exist after C, D, F, G, A (i = 0,2,5,7,9). Not after E (4) and B (11).
    const needsBlackAfter = (i) => [0,2,5,7,9].includes(i);

    const whitePositions = [];
    for (let oct = 0; oct <= 8; oct++) {
      for (let idx = 0; idx < NOTE_ORDER.length; idx++) {
        if (!withinRange(oct, idx)) continue;
        const note = NOTE_ORDER[idx];
        if (note.sharp) continue;
        const midi = noteIndexToMidi(oct, idx);
        const keyEl = document.createElement('div');
        keyEl.className = 'key white';
        keyEl.dataset.midi = String(midi);
        keyEl.dataset.octave = String(oct);
        keyEl.dataset.index = String(idx);
        keyEl.style.width = whiteKeyWidth + 'px';
        keyEl.style.marginLeft = '0px';
        keyEl.setAttribute('role', 'button');
        keyEl.setAttribute('aria-label', `${note.n}${oct}`);
        keyEl.innerHTML = `<span class="label">${note.n}${oct}</span>`;
        attachPointerHandlers(keyEl, `${oct}:${idx}`);
        whites.appendChild(keyEl);

        currentX += (whitePositions.length > 0 ? whiteGap : 0) + whiteKeyWidth;
        whitePositions.push({ midi, x: currentX - whiteKeyWidth, octave: oct, index: idx, label: `${note.n}${oct}` });
      }
    }

    whitePositions.forEach((wp, i) => {
      const idx = wp.index;
      if (!needsBlackAfter(idx)) return;
      const next = whitePositions[i + 1];
      if (!next) return;
      const blackOct = wp.octave;
      const blackIdx = idx + 1;
      if (!withinRange(blackOct, blackIdx)) return;
      const midi = noteIndexToMidi(blackOct, blackIdx);
      const blackWidth = 28; // CSS sync
      const x = wp.x + whiteKeyWidth - blackWidth / 2 + whiteGap / 2;
      const keyEl = document.createElement('div');
      keyEl.className = 'key black';
      keyEl.dataset.midi = String(midi);
      keyEl.dataset.octave = String(blackOct);
      keyEl.dataset.index = String(blackIdx);
      keyEl.style.left = `${x}px`;
      keyEl.setAttribute('role', 'button');
      const label = NOTE_ORDER[blackIdx].n + blackOct;
      keyEl.setAttribute('aria-label', label);
      keyEl.innerHTML = `<span class="label">${label}</span>`;
      attachPointerHandlers(keyEl, `${blackOct}:${blackIdx}`);
      blacks.appendChild(keyEl);
    });

    wrapper.appendChild(whites);
    wrapper.appendChild(blacks);
    keyboardContainer.appendChild(wrapper);

    const targetMidi = noteIndexToMidi(baseOctave, 0);
    const targetWhite = whitePositions.find(w => w.midi === targetMidi) || whitePositions[0];
    keyboardContainer.scrollLeft = Math.max(0, targetWhite.x - 100);
  }

  function attachPointerHandlers(el, noteKey) {
    let isDown = false;
    const [oct, idx] = noteKey.split(':').map(Number);

    const onDown = (e) => {
      e.preventDefault();
      isDown = true;
      el.classList.add('active');
      startNote(noteKey, oct, idx);
    };
    const onUp = (e) => {
      e.preventDefault();
      if (!isDown) return;
      isDown = false;
      el.classList.remove('active');
      stopNote(noteKey);
    };

    el.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    el.addEventListener('touchstart', onDown, { passive: false });
    window.addEventListener('touchend', onUp, { passive: false });
  }

  // Keyboard events
  const keyDownSet = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Space') {
      sustainEnabled = true;
      sustainCheckbox.checked = true;
      return;
    }
    if (e.code === 'ArrowRight') { changeOctave(1); return; }
    if (e.code === 'ArrowLeft') { changeOctave(-1); return; }

    if (!(e.code in KEYBOARD_MAP)) return;
    ensureAudio();
    const idx = KEYBOARD_MAP[e.code];
    const noteKey = `${baseOctave}:${idx}`;
    if (keyDownSet.has(e.code)) return;
    keyDownSet.add(e.code);
    // find corresponding element and add active style
    const el = keyboardContainer.querySelector(`.key[data-octave="${baseOctave}"][data-index="${idx}"]`);
    el?.classList.add('active');
    startNote(noteKey, baseOctave, idx);
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      sustainEnabled = false;
      sustainCheckbox.checked = false;
      // release all sustained notes
      const toStop = Array.from(activeNotes.keys());
      toStop.forEach(k => stopNote(k));
      return;
    }

    if (!(e.code in KEYBOARD_MAP)) return;
    const idx = KEYBOARD_MAP[e.code];
    const noteKey = `${baseOctave}:${idx}`;
    keyDownSet.delete(e.code);
    const el = keyboardContainer.querySelector(`.key[data-octave="${baseOctave}"][data-index="${idx}"]`);
    el?.classList.remove('active');
    stopNote(noteKey);
  });

  function changeOctave(delta) {
    baseOctave = Math.min(7, Math.max(1, baseOctave + delta));
    octaveDisplay.textContent = String(baseOctave);
    renderKeyboard();
  }

  // Controls
  presetSelect.addEventListener('change', () => {
    // No stateful change required besides new voices for upcoming notes
  });
  volumeInput.addEventListener('input', () => {
    ensureAudio();
    masterGain.gain.value = parseFloat(volumeInput.value);
  });
  sustainCheckbox.addEventListener('change', () => {
    sustainEnabled = sustainCheckbox.checked;
    if (!sustainEnabled) {
      // release any currently held voices if no physical key/pointer holds them
      const toStop = Array.from(activeNotes.keys());
      toStop.forEach(k => stopNote(k));
    }
  });
  octaveDownBtn.addEventListener('click', () => changeOctave(-1));
  octaveUpBtn.addEventListener('click', () => changeOctave(1));

  // Audio unlock button
  function updateAudioGateVisibility() {
    const needs = !audioContext || audioContext.state !== 'running';
    audioGate.classList.toggle('visible', needs);
  }
  enableAudioBtn.addEventListener('click', async () => {
    ensureAudio();
    try { await audioContext.resume(); } catch {}
    updateAudioGateVisibility();
  });

  // Initial render
  renderKeyboard();
  octaveDisplay.textContent = String(baseOctave);
  updateAudioGateVisibility();
})();

