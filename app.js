(() => {
    'use strict';

    const textInput = document.getElementById('text-input');
    const charCount = document.getElementById('char-count');
    const clearBtn = document.getElementById('clear-btn');
    const voiceSelect = document.getElementById('voice-select');
    const speedSlider = document.getElementById('speed-slider');
    const speedValue = document.getElementById('speed-value');
    const pitchSlider = document.getElementById('pitch-slider');
    const pitchValue = document.getElementById('pitch-value');
    const playBtn = document.getElementById('play-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const stopBtn = document.getElementById('stop-btn');
    const status = document.getElementById('status');
    const highlightSection = document.getElementById('highlight-section');
    const highlightBox = document.getElementById('highlight-box');

    const synth = window.speechSynthesis;
    let voices = [];
    let utterance = null;
    let isPaused = false;
    let words = [];

    // ---- Voices ----

    function loadVoices() {
        voices = synth.getVoices();
        if (voices.length === 0) return;

        voiceSelect.innerHTML = '';
        voices.forEach((voice, i) => {
            const opt = document.createElement('option');
            opt.value = i;
            opt.textContent = `${voice.name} (${voice.lang})${voice.default ? ' - default' : ''}`;
            voiceSelect.appendChild(opt);
        });

        // Select the default voice
        const defaultIndex = voices.findIndex(v => v.default);
        if (defaultIndex !== -1) {
            voiceSelect.value = defaultIndex;
        }
    }

    loadVoices();
    if (synth.onvoiceschanged !== undefined) {
        synth.onvoiceschanged = loadVoices;
    }

    // ---- Character count ----

    textInput.addEventListener('input', () => {
        const len = textInput.value.length;
        charCount.textContent = `${len.toLocaleString()} character${len !== 1 ? 's' : ''}`;
    });

    clearBtn.addEventListener('click', () => {
        textInput.value = '';
        charCount.textContent = '0 characters';
        stopSpeech();
    });

    // ---- Sliders ----

    speedSlider.addEventListener('input', () => {
        speedValue.textContent = `${parseFloat(speedSlider.value).toFixed(1)}x`;
    });

    pitchSlider.addEventListener('input', () => {
        pitchValue.textContent = parseFloat(pitchSlider.value).toFixed(1);
    });

    // ---- Word highlighting ----

    function buildHighlightBox(text) {
        highlightBox.innerHTML = '';
        words = text.split(/(\s+)/);
        words.forEach((segment, i) => {
            if (/^\s+$/.test(segment)) {
                highlightBox.appendChild(document.createTextNode(segment));
            } else {
                const span = document.createElement('span');
                span.className = 'word';
                span.dataset.index = i;
                span.textContent = segment;
                highlightBox.appendChild(span);
            }
        });
        highlightSection.style.display = 'block';
    }

    function highlightWordAt(charIndex) {
        // Map charIndex in the full text to the word span
        let currentPos = 0;
        const wordSpans = highlightBox.querySelectorAll('.word');

        // Clear previous highlights
        wordSpans.forEach(s => s.classList.remove('active'));

        for (let i = 0; i < words.length; i++) {
            const segEnd = currentPos + words[i].length;
            if (charIndex >= currentPos && charIndex < segEnd) {
                const target = highlightBox.querySelector(`.word[data-index="${i}"]`);
                if (target) {
                    target.classList.add('active');
                    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }
                return;
            }
            currentPos = segEnd;
        }
    }

    // ---- Playback ----

    function setStatus(msg) {
        status.textContent = msg;
    }

    function setPlayingState() {
        playBtn.disabled = true;
        pauseBtn.disabled = false;
        stopBtn.disabled = false;
        pauseBtn.querySelector('span').textContent = 'Pause';
    }

    function setIdleState() {
        playBtn.disabled = false;
        pauseBtn.disabled = true;
        stopBtn.disabled = true;
        isPaused = false;
        pauseBtn.querySelector('span').textContent = 'Pause';
        highlightSection.style.display = 'none';
    }

    function stopSpeech() {
        synth.cancel();
        setIdleState();
        setStatus('');
    }

    playBtn.addEventListener('click', () => {
        const text = textInput.value.trim();
        if (!text) {
            setStatus('Please enter some text first.');
            return;
        }

        // Cancel any ongoing speech
        synth.cancel();
        isPaused = false;

        utterance = new SpeechSynthesisUtterance(text);

        const selectedVoice = voices[voiceSelect.value];
        if (selectedVoice) {
            utterance.voice = selectedVoice;
        }

        utterance.rate = parseFloat(speedSlider.value);
        utterance.pitch = parseFloat(pitchSlider.value);

        buildHighlightBox(text);

        utterance.onboundary = (e) => {
            if (e.name === 'word') {
                highlightWordAt(e.charIndex);
            }
        };

        utterance.onstart = () => {
            setPlayingState();
            setStatus('Speaking...');
        };

        utterance.onend = () => {
            setIdleState();
            setStatus('Finished.');
        };

        utterance.onerror = (e) => {
            if (e.error === 'canceled') return;
            setIdleState();
            setStatus(`Error: ${e.error}`);
        };

        synth.speak(utterance);
    });

    pauseBtn.addEventListener('click', () => {
        if (synth.speaking && !isPaused) {
            synth.pause();
            isPaused = true;
            pauseBtn.querySelector('span').textContent = 'Resume';
            setStatus('Paused.');
        } else if (isPaused) {
            synth.resume();
            isPaused = false;
            pauseBtn.querySelector('span').textContent = 'Pause';
            setStatus('Speaking...');
        }
    });

    stopBtn.addEventListener('click', () => {
        stopSpeech();
        setStatus('Stopped.');
    });

    // Chrome has a bug where speech synthesis stops after ~15 seconds.
    // This workaround keeps it alive by pausing/resuming periodically.
    setInterval(() => {
        if (synth.speaking && !isPaused) {
            synth.pause();
            synth.resume();
        }
    }, 10000);
})();
