document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const statusDisplay = document.getElementById('status-display');
    const visualizerContainer = document.querySelector('.visualizer-container');
    const recordBtn = document.getElementById('record-btn');
    const playBtn = document.getElementById('play-btn');
    const resetBtn = document.getElementById('reset-btn');

    // UI State Helpers
    const recordBtnText = recordBtn.querySelector('.btn-text');
    const recordBtnIcon = recordBtn.querySelector('.btn-icon');
    const playBtnText = playBtn.querySelector('.btn-text');
    const playBtnIcon = playBtn.querySelector('.btn-icon');

    // Audio Variables
    let mediaRecorder = null;
    let audioChunks = [];
    let audioBlob = null;
    let audioUrl = null;
    let audio = new Audio();
    let stream = null;

    // State Variables
    let isRecording = false;
    let isPlaying = false;
    let hasRecording = false;

    // 1. Initialize Microphone (Lazy load on first click usually better for mobile, but let's try to do it in the flow)
    async function setupMicrophone() {
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            return true;
        } catch (err) {
            console.error('Error accessing microphone:', err);
            statusDisplay.textContent = 'Mic Permission Denied';
            alert('Please enable microphone access to use this app.');
            return false;
        }
    }

    // 2. Start Recording
    async function startRecording() {
        if (!stream) {
            const success = await setupMicrophone();
            if (!success) return;
        }

        // Robust mimeType detection for Safari/iOS vs Chrome/Android
        let options = { mimeType: 'audio/webm' };
        if (MediaRecorder.isTypeSupported('audio/mp4')) {
            options = { mimeType: 'audio/mp4' };
        } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
            options = { mimeType: 'audio/ogg' };
        }
        // If webm is not supported (rare now but possible on old iOS), it might fallback to default if we pass undefined, 
        // but explicit check is safer. If 'audio/webm' isn't supported, let's try leaving it empty to let browser choose.
        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            console.warn(`${options.mimeType} not supported, letting browser choose default.`);
            options = undefined;
        }

        audioChunks = [];
        try {
            mediaRecorder = new MediaRecorder(stream, options);
        } catch (e) {
            console.error('MediaRecorder create failed:', e);
            statusDisplay.textContent = 'Recorder Error';
            return;
        }

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = () => {
            // Use the actual mimeType from the recorder if available, or fallback
            const finalMimeType = mediaRecorder.mimeType || (options && options.mimeType) || 'audio/webm';
            audioBlob = new Blob(audioChunks, { type: finalMimeType });

            if (audioUrl) {
                URL.revokeObjectURL(audioUrl);
            }
            audioUrl = URL.createObjectURL(audioBlob);
            audio.src = audioUrl;
            audio.loop = true;

            // Allow iOS audio context to unlock
            audio.load();

            hasRecording = true;
            updateUIState();
        };

        mediaRecorder.start();
        isRecording = true;
        updateUIState();
    }

    // 3. Stop Recording
    function stopRecording() {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            isRecording = false;
            // UI update happens in onstop
        }
    }

    // 4. Play Loop
    async function playLoop() {
        try {
            await audio.play();
            isPlaying = true;
            updateUIState();
        } catch (err) {
            console.error('Playback failed:', err);
            statusDisplay.textContent = 'Playback Error';
        }
    }

    // 5. Stop Playback
    function stopPlayback() {
        audio.pause();
        audio.currentTime = 0; // Reset to start
        isPlaying = false;
        updateUIState();
    }

    // 6. Reset
    function resetApp() {
        stopPlayback();
        hasRecording = false;
        audioBlob = null;
        if (audioUrl) {
            URL.revokeObjectURL(audioUrl);
            audioUrl = null;
        }
        audioChunks = [];
        updateUIState();
    }

    // Central UI Updater
    function updateUIState() {
        // Reset classes
        visualizerContainer.classList.remove('recording', 'looping');
        recordBtn.classList.remove('recording', 'hidden');
        playBtn.classList.remove('playing', 'hidden');
        resetBtn.classList.add('hidden');

        if (isRecording) {
            // State: Recording
            statusDisplay.textContent = 'Recording...';
            visualizerContainer.classList.add('recording');

            recordBtn.classList.add('recording');
            recordBtnText.textContent = 'Stop Recording';
            recordBtnIcon.textContent = '■';

            playBtn.classList.add('hidden');
        }
        else if (hasRecording) {
            // State: Has Recording (either Playing or Idle)
            recordBtn.classList.add('hidden');
            playBtn.classList.remove('hidden');
            resetBtn.classList.remove('hidden');

            if (isPlaying) {
                statusDisplay.textContent = 'Looping...';
                visualizerContainer.classList.add('looping');
                playBtn.classList.add('playing');
                playBtnText.textContent = 'Stop Loop';
                playBtnIcon.textContent = '■';
            } else {
                statusDisplay.textContent = 'Ready to Loop';
                playBtnText.textContent = 'Play Loop';
                playBtnIcon.textContent = '▶';
            }
        }
        else {
            // State: Ready (Initial)
            statusDisplay.textContent = 'Ready';
            recordBtnText.textContent = 'Record';
            recordBtnIcon.textContent = '●';
            playBtn.classList.add('hidden');
        }
    }

    // Event Listeners
    recordBtn.addEventListener('click', () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    });

    playBtn.addEventListener('click', () => {
        if (isPlaying) {
            stopPlayback();
        } else {
            playLoop();
        }
    });

    resetBtn.addEventListener('click', resetApp);

    // Initial State
    updateUIState();
});
