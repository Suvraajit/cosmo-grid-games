// Wait for the entire HTML page to load before running the game
document.addEventListener('DOMContentLoaded', () => {

    // --- Step 1: Get references ---
    const gridBoard = document.getElementById('quantum-board');
    const statusDisplay = document.querySelector('#quantum-status p');
    const playerScoreDisplay = document.getElementById('player-score');
    const aiScoreDisplay = document.getElementById('ai-score');
    // const gameOverModal = document.getElementById('quantum-over-modal'); // Add back if using modal
    // const finalPlayerScoreDisplay = document.getElementById('final-player-score');
    // const finalAiScoreDisplay = document.getElementById('final-ai-score');
    // const winnerMessage = document.getElementById('winner-message');
    // const playAgainBtn = document.getElementById('play-again-quantum-btn');

    // --- Step 2: Define Game Constants & State ---
    const GRID_SIZE = 6; // e.g., 6x6 board
    const PLAYER = 1;
    const AI = 2;
    const EMPTY = 0;

    let board = []; // 2D array representing the board state (0, 1, or 2)
    let currentPlayer = PLAYER;
    let gameActive = true;

    // Directions to check for flipping [dr, dc]
    const DIRECTIONS = [
        [-1, 0], [1, 0], [0, -1], [0, 1], // Cardinal
        [-1, -1], [-1, 1], [1, -1], [1, 1]  // Diagonal
    ];

    // --- Step 3: Game Initialization ---

    function initGame() {
        gridBoard.innerHTML = ''; // Clear board
        board = [];
        gameActive = true;
        currentPlayer = PLAYER;

        // Set grid CSS
        gridBoard.style.gridTemplateColumns = `repeat(${GRID_SIZE}, 50px)`; // Use fixed cell size from CSS

        // Create board data and elements
        for (let r = 0; r < GRID_SIZE; r++) {
            board[r] = [];
            for (let c = 0; c < GRID_SIZE; c++) {
                board[r][c] = EMPTY; // Start empty

                const cellElement = document.createElement('div');
                cellElement.classList.add('quantum-cell');
                cellElement.dataset.r = r;
                cellElement.dataset.c = c;
                cellElement.addEventListener('click', handleCellClick);
                gridBoard.appendChild(cellElement);
            }
        }

        // Set initial pieces (like Othello/Reversi)
        const mid = GRID_SIZE / 2;
        placePiece(mid - 1, mid - 1, PLAYER);
        placePiece(mid, mid, PLAYER);
        placePiece(mid - 1, mid, AI);
        placePiece(mid, mid - 1, AI);

        updateScoreDisplay();
        updateValidMoves(PLAYER); // Show initial valid moves for the player
        statusDisplay.textContent = "Your Turn (Blue)";
    }

    // --- Step 4: Game Logic ---

    // Handles player clicking on a cell
    function handleCellClick(event) {
        if (!gameActive || currentPlayer !== PLAYER) return; // Only player can click on their turn

        const cellElement = event.currentTarget;
        const r = parseInt(cellElement.dataset.r);
        const c = parseInt(cellElement.dataset.c);

        if (board[r][c] !== EMPTY) return; // Can only click empty cells

        const validMoves = getValidMoves(PLAYER);
        const isMoveValid = validMoves.some(move => move.r === r && move.c === c);

        if (isMoveValid) {
            placePiece(r, c, PLAYER);
            flipPieces(r, c, PLAYER);
            updateScoreDisplay();
            // Remove valid move hints
            document.querySelectorAll('.valid-move').forEach(cell => cell.classList.remove('valid-move'));

            currentPlayer = AI;
            statusDisplay.textContent = "AI Thinking...";

            // Check game over condition after player move
            if (isGameOver()) {
                endGame();
                return;
            }

            // Trigger AI move after a short delay
            setTimeout(makeAIMove, 750);
        } else {
            // Optional: Indicate invalid move? (e.g., shake animation)
            console.log("Invalid move");
        }
    }

    // Places a piece on the board data and updates the visual
    function placePiece(r, c, player) {
        if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return; // Bounds check

        board[r][c] = player;
        const cellElement = gridBoard.children[r * GRID_SIZE + c]; // Find element by index
        cellElement.innerHTML = '<div class="quantum-piece"></div>'; // Add the piece div
        cellElement.classList.remove('player', 'ai', 'valid-move'); // Clear old classes
        cellElement.classList.add(player === PLAYER ? 'player' : 'ai');
        cellElement.style.cursor = 'default'; // Make occupied cells non-clickable visually
    }

    // Finds all pieces to flip for a given move
    function getFlips(r, c, player) {
        const opponent = player === PLAYER ? AI : PLAYER;
        let piecesToFlip = [];

        for (const [dr, dc] of DIRECTIONS) {
            let currentFlips = [];
            let nr = r + dr;
            let nc = c + dc;

            // Check in this direction
            while (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
                if (board[nr][nc] === opponent) {
                    currentFlips.push({ r: nr, c: nc }); // Found an opponent piece
                } else if (board[nr][nc] === player) {
                    // Found our own piece, add the line to the flips
                    piecesToFlip = piecesToFlip.concat(currentFlips);
                    break; // Stop searching in this direction
                } else {
                    // Found an empty cell, no flip in this direction
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }
        return piecesToFlip;
    }

    // Actually flips the pieces on the board
    function flipPieces(r, c, player) {
        const flips = getFlips(r, c, player);
        flips.forEach(pos => {
            placePiece(pos.r, pos.c, player); // Overwrite opponent piece with player piece
        });
    }

    // Calculates all valid moves for a given player
    function getValidMoves(player) {
        let validMoves = [];
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (board[r][c] === EMPTY) {
                    const flips = getFlips(r, c, player);
                    if (flips.length > 0) {
                        validMoves.push({ r, c });
                    }
                }
            }
        }
        return validMoves;
    }

    // Updates the visual hints for valid moves
    function updateValidMoves(player) {
         // Clear previous hints
         document.querySelectorAll('.valid-move').forEach(cell => cell.classList.remove('valid-move'));

         if(player === PLAYER && gameActive) { // Only show hints for human player
            const moves = getValidMoves(player);
            moves.forEach(move => {
                gridBoard.children[move.r * GRID_SIZE + move.c].classList.add('valid-move');
            });
         }
    }


    // --- Step 5: AI Logic ---

    function makeAIMove() {
        if (!gameActive || currentPlayer !== AI) return;

        const validMoves = getValidMoves(AI);

        if (validMoves.length > 0) {
            // Simple AI: Choose the move that flips the most pieces
            let bestMove = null;
            let maxFlips = -1;

            validMoves.forEach(move => {
                const flips = getFlips(move.r, move.c, AI);
                if (flips.length > maxFlips) {
                    maxFlips = flips.length;
                    bestMove = move;
                }
            });
            
             // Fallback: if multiple moves flip the max, pick one randomly
             if (!bestMove) {
                 bestMove = validMoves[Math.floor(Math.random() * validMoves.length)];
             }


            // Place AI piece and flip
            placePiece(bestMove.r, bestMove.c, AI);
            flipPieces(bestMove.r, bestMove.c, AI);
            updateScoreDisplay();

            currentPlayer = PLAYER;
            statusDisplay.textContent = "Your Turn (Blue)";
            updateValidMoves(PLAYER); // Show hints for player's next move

            // Check for game over after AI move
            if (isGameOver()) {
                endGame();
            }

        } else {
            // AI has no valid moves, pass turn back to player
            statusDisplay.textContent = "AI cannot move. Your Turn (Blue)";
            currentPlayer = PLAYER;
            updateValidMoves(PLAYER);
            // Check if PLAYER also has no moves (game over)
            if(getValidMoves(PLAYER).length === 0) {
                endGame();
            }
        }
    }

    // --- Step 6: Game Over & Scoring ---

    function updateScoreDisplay() {
        let pScore = 0;
        let aScore = 0;
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (board[r][c] === PLAYER) pScore++;
                else if (board[r][c] === AI) aScore++;
            }
        }
        playerScoreDisplay.textContent = pScore;
        aiScoreDisplay.textContent = aScore;
    }

    // Checks if the game is over (no empty cells or no valid moves for EITHER player)
    function isGameOver() {
        const playerMoves = getValidMoves(PLAYER);
        const aiMoves = getValidMoves(AI);
        
        if (playerMoves.length === 0 && aiMoves.length === 0) {
             return true; // No moves left for anyone
        }
        
        // Check if board is full
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if(board[r][c] === EMPTY) return false; // Found an empty cell, game not over yet
            }
        }
        
        return true; // Board is full
    }

    async function endGame() {
        gameActive = false;
        let pScore = parseInt(playerScoreDisplay.textContent);
        let aScore = parseInt(aiScoreDisplay.textContent);
        let message = "";

        if (pScore > aScore) message = "Player Wins!";
        else if (aScore > pScore) message = "AI Wins!";
        else message = "It's a Draw!";

        statusDisplay.textContent = `Game Over! ${message}`;
        
        // Remove valid move hints
        document.querySelectorAll('.valid-move').forEach(cell => cell.classList.remove('valid-move'));

        // Optional: Show modal
        // finalPlayerScoreDisplay.textContent = pScore;
        // finalAiScoreDisplay.textContent = aScore;
        // winnerMessage.textContent = message;
        // gameOverModal.classList.add('active');

        // Save score (e.g., score difference, positive if player wins)
        const scoreDifference = pScore - aScore;
        try {
            const response = await fetch('/submit-score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ game: 'quantum', score: scoreDifference })
            });
            const result = await response.json();
            if (result.success) { console.log('Quantum score saved!'); }
            else { console.error('Failed to save score:', result.message); }
        } catch (error) { console.error('Error sending score:', error); }
    }

    // --- Step 7: Event Listeners ---
    // playAgainBtn.addEventListener('click', initGame); // Add back if using modal

    // --- Step 8: Start the Game ---
    initGame(); // Initialize the board when the script loads

});
