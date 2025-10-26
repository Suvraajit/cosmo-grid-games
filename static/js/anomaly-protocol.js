// Wait for the entire HTML page to load before running the game
document.addEventListener('DOMContentLoaded', () => {

    // --- Step 1: Get references ---
    const timerDisplay = document.getElementById('anomaly-timer-display');
    const scoreDisplay = document.getElementById('anomaly-score-display');
    const puzzleDisplay = document.getElementById('puzzle-display');
    const startBtn = document.getElementById('start-anomaly-btn'); // ID check
    const gameOverModal = document.getElementById('anomaly-over-modal');
    const finalScoreDisplay = document.getElementById('final-anomalies');
    const playAgainBtn = document.getElementById('play-again-anomaly-btn'); // ID check

    // --- Step 2: Define Game State Variables ---
    const GAME_TIME_SECONDS = 60;
    let timer = null; let timeLeft = GAME_TIME_SECONDS; let score = 0;
    let gameActive = false; let currentPuzzle = null;

    // --- Step 3: Core Game Functions ---

    function startGame() {
        // Ensure elements exist before starting
        if (!timerDisplay || !scoreDisplay || !startBtn || !puzzleDisplay || !gameOverModal) {
            console.error("One or more essential game elements not found. Cannot start game.");
            return;
        }
        console.log("startGame called"); // Add log
        timeLeft = GAME_TIME_SECONDS; score = 0; gameActive = true;
        clearInterval(timer); timer = null;
        timerDisplay.textContent = timeLeft; scoreDisplay.textContent = score;
        startBtn.style.display = 'none'; puzzleDisplay.style.display = 'flex';
        gameOverModal.classList.remove('active');
        fetchPuzzle(); // Fetch the first puzzle
    }

    function updateTimer() {
        if (gameActive && timer) { timeLeft--; timerDisplay.textContent = timeLeft; if (timeLeft <= 0) { endGame(); } }
    }

    async function fetchPuzzle() {
        if (!gameActive) return;
        puzzleDisplay.innerHTML = '<p class="loading-text">Fetching next anomaly...</p>';
        console.log("Requesting puzzle from /get-anomaly-puzzle...");
        clearInterval(timer); timer = null;

        try {
            // Send credentials and request JSON explicitly so the server can
            // return proper 401 JSON instead of redirect HTML for unauthorized.
            const response = await fetch('/get-anomaly-puzzle', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Accept': 'application/json' }
            });
            console.log("Received response from server. Status:", response.status);
            const rawResponseText = await response.text();
            console.log("Raw response text:", rawResponseText);

            // If server responded with non-OK status, try to handle JSON error or redirect
            const contentType = response.headers.get('content-type') || '';
            if (!response.ok) {
                // If response is JSON, parse and throw its message
                if (contentType.includes('application/json')) {
                    const errObj = JSON.parse(rawResponseText);
                    throw new Error(errObj.error || `Server Error ${response.status}`);
                }
                // If unauthorized, redirect user to login page
                if (response.status === 401) {
                    console.warn('User not authenticated. Redirecting to login.');
                    window.location = '/';
                    return;
                }
                throw new Error(`Server Error ${response.status}`);
            }

            if (!contentType.includes('application/json')) {
                // Some backends return HTML (redirects) when the session expired; redirect the browser.
                console.error('Expected application/json but got:', contentType);
                if (response.status === 401) { window.location = '/'; return; }
                throw new Error(`Expected JSON response but got: ${contentType}`);
            }

            const puzzleData = JSON.parse(rawResponseText);
            console.log("Parsed puzzle data:", puzzleData);

            if (puzzleData.error) throw new Error(puzzleData.error);

            // Validate puzzle structure
            if (puzzleData.puzzle_type === 'glitch' && (!Array.isArray(puzzleData.lines) || puzzleData.lines.length === 0)) { throw new Error("Invalid 'glitch' puzzle data."); }
            if (puzzleData.puzzle_type === 'category' && (!Array.isArray(puzzleData.words) || puzzleData.words.length === 0 || !puzzleData.answer)) { throw new Error("Invalid 'category' puzzle data."); }

            currentPuzzle = puzzleData;
            displayPuzzle(puzzleData);

            // Restart timer only after successful display
            if (gameActive && !timer) {
                 console.log("Starting/Restarting timer after puzzle display."); // Log timer start
                 timer = setInterval(updateTimer, 1000);
            }

        } catch (error) {
            console.error('ERROR during fetchPuzzle:', error);
            puzzleDisplay.innerHTML = `<p class="letter incorrect">Error fetching/processing puzzle: ${error.message}. Check console.</p>`;
            clearInterval(timer); timer = null; gameActive = false;
            // Ensure startBtn exists before modifying
            if (startBtn) {
                 startBtn.style.display = 'block'; startBtn.textContent = 'Error - Retry Protocol?';
            }
        }
    }

    // --- Step 4: Puzzle Display Functions ---

    function displayPuzzle(puzzle) {
        puzzleDisplay.innerHTML = '';
        const title = document.createElement('h3'); title.className = 'anomaly-puzzle-title'; title.textContent = puzzle.title || `Unknown Puzzle (${puzzle.puzzle_type})`; puzzleDisplay.appendChild(title);
        if (puzzle.puzzle_type === 'glitch') { displayGlitchPuzzle(puzzle.lines); }
        else if (puzzle.puzzle_type === 'category') { displayCategoryPuzzle(puzzle.words, puzzle.answer); }
        else { console.error("Unknown puzzle type:", puzzle.puzzle_type); puzzleDisplay.innerHTML += '<p class="letter incorrect">Unknown puzzle type.</p>'; }
    }

    function displayGlitchPuzzle(lines) {
        // Determine anomalous line index. Prefer server-provided answer_index
        // when available; otherwise use a simple heuristic (length outlier).
        let anomalyIndex = null;
        try {
            if (currentPuzzle && typeof currentPuzzle.answer_index === 'number') {
                anomalyIndex = currentPuzzle.answer_index;
            } else if (currentPuzzle && currentPuzzle.answer) {
                // If the server returned an answer string, find its index
                anomalyIndex = lines.findIndex(l => String(l).trim() === String(currentPuzzle.answer).trim());
            } else {
                // Heuristic: find the line whose length deviates most from the median
                const lengths = lines.map(l => (l || '').length);
                const sorted = [...lengths].sort((a,b) => a-b);
                const median = sorted[Math.floor(sorted.length/2)];
                let maxDev = -1;
                lengths.forEach((len, idx) => {
                    const dev = Math.abs(len - median);
                    if (dev > maxDev) { maxDev = dev; anomalyIndex = idx; }
                });
            }
        } catch (err) { console.warn('Error determining anomaly index:', err); anomalyIndex = null; }

        const container = document.createElement('div'); container.className = 'anomaly-glitch-lines';
        lines.forEach((line, idx) => {
            const lineDiv = document.createElement('div');
            lineDiv.className = 'anomaly-line';
            lineDiv.textContent = line;
            const isCorrect = (anomalyIndex !== null && idx === anomalyIndex);
            lineDiv.addEventListener('click', (e) => handleAnswerClick(e, isCorrect));
            container.appendChild(lineDiv);
        });
        puzzleDisplay.appendChild(container);
    }

    function displayCategoryPuzzle(words, answer) {
        const container = document.createElement('div'); container.className = 'anomaly-word-grid';
        words.forEach(word => { const wordDiv = document.createElement('div'); wordDiv.className = 'anomaly-word'; wordDiv.textContent = word; const isCorrect = (word === answer); wordDiv.addEventListener('click', (e) => handleAnswerClick(e, isCorrect)); container.appendChild(wordDiv); });
        puzzleDisplay.appendChild(container);
     }

    // --- Step 5: Game Logic and End Game ---
    function handleAnswerClick(event, isCorrect) {
        if (!gameActive) return; const clickedElement = event.target;
        if (isCorrect) { clickedElement.classList.add('anomaly-correct'); score++; scoreDisplay.textContent = score; } else { clickedElement.classList.add('anomaly-incorrect'); }
        puzzleDisplay.style.pointerEvents = 'none'; clearInterval(timer); timer = null;
        setTimeout(() => { fetchPuzzle(); puzzleDisplay.style.pointerEvents = 'auto'; }, 300);
    }
    async function endGame() { /* ... */
        if (!gameActive) return; // Prevent multiple calls
        gameActive = false; clearInterval(timer); timer = null;
        // Ensure elements exist before updating
        if(finalScoreDisplay) finalScoreDisplay.textContent = score;
        if(gameOverModal) gameOverModal.classList.add('active');
        if(puzzleDisplay) puzzleDisplay.style.display = 'none';
        if(startBtn) { startBtn.style.display = 'block'; startBtn.textContent = 'Run New Protocol'; }
        // Score submission logic remains the same
        try { /* ... */ } catch (error) { /* ... */ }
     }

    // --- Step 6: Event Listeners ---
    // CRITICAL: Ensure button elements exist BEFORE adding listeners
    if (startBtn) {
        startBtn.addEventListener('click', startGame);
        console.log("Start button listener attached."); // Log listener attachment
    } else {
        console.error("Start button (start-anomaly-btn) not found!");
    }

    if (playAgainBtn) {
        playAgainBtn.addEventListener('click', startGame); // Use startGame to reset everything
        console.log("Play Again button listener attached."); // Log listener attachment
    } else {
        console.error("Play Again button (play-again-anomaly-btn) not found!");
    }

}); // End DOMContentLoaded

