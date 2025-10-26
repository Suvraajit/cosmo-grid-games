document.addEventListener('DOMContentLoaded', () => {

    const textDisplay = document.getElementById('text-display');
    const textInput = document.getElementById('text-input');
    const timerDisplay = document.getElementById('timer-display');
    const wpmDisplay = document.getElementById('wpm-display');
    const accuracyDisplay = document.getElementById('accuracy-display');
    const restartBtn = document.getElementById('restart-wordsprint-btn');
    const playAgainBtn = document.getElementById('play-again-btn');
    const gameOverModal = document.getElementById('wordsprint-over-modal');
    const finalWpmDisplay = document.getElementById('final-wpm');
    const finalAccuracyDisplay = document.getElementById('final-accuracy');

    const GAME_TIME_SECONDS = 60;
    let timer;
    let timeLeft = GAME_TIME_SECONDS;
    let gameActive = false;
    let letterSpans = [];
    let currentIndex = 0;
    let totalCharsTyped = 0;
    let correctChars = 0;

    /* ==================== Helpers ==================== */
    function ensureInputFocus() {
    textInput.disabled = false;           // make sure it’s enabled
    requestAnimationFrame(() => {         // wait for the browser to finish painting
        textInput.focus({ preventScroll: true });
        console.log("Input focused:", document.activeElement === textInput);
    });
}

    // If programmatic focus fails (browsers sometimes block focus without a
    // user gesture), listen for the first keypress anywhere and route it into
    // the hidden input so users can start typing immediately.
    function bindGlobalTypingFallback() {
        function onKeyDown(e) {
            if (!textInput) return;
            // If input is not focused, focus it and forward printable characters
            if (document.activeElement !== textInput) {
                textInput.focus({ preventScroll: true });
                // Forward a single-character key into the input for convenience
                if (e.key && e.key.length === 1) {
                    e.preventDefault();
                    // append the character and trigger input event
                    textInput.value += e.key;
                    textInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        }

        // Keep this bound for the session; it's lightweight and will only act if
        // the input isn't already focused.
        document.addEventListener('keydown', onKeyDown);
    }



    async function loadNewText() {
        gameActive = false;
        clearInterval(timer);
        textDisplay.innerHTML = '<p class="loading-text">Requesting data packet...</p>';
        restartBtn.disabled = true;
        textInput.disabled = true;

        try {
            const response = await fetch('/get-typing-text', { method: 'POST' });
            if (!response.ok) throw new Error(`Network response was not ok (${response.status})`);
            const data = await response.json();
            if (!data.text) throw new Error("Invalid text from server");
            initializeText(data.text);
        } catch (err) {
            textDisplay.innerHTML = `<p class="letter incorrect">Error: ${err.message}</p>`;
        } finally {
            restartBtn.disabled = false;
            textInput.disabled = false;
            ensureInputFocus();
        }
    }

    function initializeText(text) {
        textDisplay.innerHTML = '';
        letterSpans = [];

        text.split('').forEach(char => {
            const span = document.createElement('span');
            span.className = 'letter';
            span.textContent = char;
            textDisplay.appendChild(span);
            letterSpans.push(span);
        });

        if (letterSpans.length > 0) {
            letterSpans[0].classList.add('current');
            resetGame();
        }
    }

    function resetGame() {
        clearInterval(timer);
        timer = null;
        timeLeft = GAME_TIME_SECONDS;
        gameActive = false;
        currentIndex = 0;
        totalCharsTyped = 0;
        correctChars = 0;

        timerDisplay.textContent = timeLeft;
        wpmDisplay.textContent = '0';
        accuracyDisplay.textContent = '100%';
        gameOverModal.classList.remove('active');

        if (letterSpans.length > 0) {
            letterSpans.forEach(span => span.classList.remove('correct', 'incorrect', 'current'));
            letterSpans[0].classList.add('current');
        }

        textInput.value = '';
        ensureInputFocus();
    }

    function startGameTimer() {
        if (timer) clearInterval(timer);
        gameActive = true;
        timer = setInterval(() => {
            timeLeft--;
            timerDisplay.textContent = timeLeft;
            updateStats();
            if (timeLeft <= 0) endGame();
        }, 1000);
    }

    function handleTyping(e) {
        if (!gameActive && timeLeft === GAME_TIME_SECONDS && e.target.value.length > 0) {
            startGameTimer();
        }
        if (!gameActive || letterSpans.length === 0 || currentIndex >= letterSpans.length) {
            if (!gameActive && timer === null) e.target.value = '';
            return;
        }

        const typedChar = e.target.value.slice(-1);
        if (!typedChar) return;

        const currentSpan = letterSpans[currentIndex];
        const charToMatch = currentSpan.textContent;

        totalCharsTyped++;
        currentSpan.classList.remove('current');

        if (typedChar === charToMatch) {
            currentSpan.classList.add('correct');
            correctChars++;
        } else {
            currentSpan.classList.add('incorrect');
        }

        currentIndex++;
        if (currentIndex === letterSpans.length) endGame();
        else letterSpans[currentIndex].classList.add('current');

        e.target.value = '';
        updateStats();
    }

    function updateStats() {
        const accuracy = totalCharsTyped === 0 ? 100 : Math.round((correctChars / totalCharsTyped) * 100);
        accuracyDisplay.textContent = `${accuracy}%`;

        const minutes = (GAME_TIME_SECONDS - timeLeft) / 60;
        const wpm = minutes > 0 ? Math.round((correctChars / 5) / minutes) : 0;
        wpmDisplay.textContent = wpm;
    }

    async function endGame() {
        if (!gameActive) return;
        clearInterval(timer);
        timer = null;
        gameActive = false;
        textInput.disabled = true;

        const finalWPM = Math.round((correctChars / 5) / (GAME_TIME_SECONDS / 60));
        const finalAccuracy = totalCharsTyped === 0 ? 100 : Math.round((correctChars / totalCharsTyped) * 100);

        finalWpmDisplay.textContent = finalWPM;
        finalAccuracyDisplay.textContent = `${finalAccuracy}%`;
        gameOverModal.classList.add('active');

        try {
            await fetch('/submit-score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ game: 'word_sprint', score: finalWPM })
            });
        } catch (err) {
            console.error('Failed to save score:', err);
        }
    }

    /* ==================== Event Listeners ==================== */
    if (textInput) {
        textInput.addEventListener('input', handleTyping);
    }

    textDisplay.addEventListener('click', ensureInputFocus);

    // Fallback: ensure typing works even if browser blocks programmatic focus
    bindGlobalTypingFallback();

    restartBtn?.addEventListener('click', loadNewText);
    playAgainBtn?.addEventListener('click', loadNewText);

    /* ==================== Start Game ==================== */
    loadNewText();
});
