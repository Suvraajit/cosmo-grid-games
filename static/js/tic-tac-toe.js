// Wait for the entire HTML page to load before running the game logic
document.addEventListener('DOMContentLoaded', () => {

    // --- Step 1: Get references to all the important HTML elements ---
    const gameBoard = document.getElementById('game-board');
    const statusDisplay = document.querySelector('#status-display p');
    const restartBtn = document.getElementById('restart-btn');

    // --- Step 2: Set up the initial game state ---
    let gameActive = true;
    let currentPlayer = 'X'; // 'X' is always the human player
    let gameState = ["", "", "", "", "", "", "", "", ""];
    // NEW: We add a lock to prevent the player from clicking while the AI is "thinking"
    let boardLocked = false; 

    // --- Step 3: Define winning conditions ---
    const winningConditions = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
        [0, 4, 8], [2, 4, 6]  // Diagonals
    ];

    // --- Step 4: Define the main game functions ---

    function handleCellPlayed(clickedCell, clickedCellIndex) {
        gameState[clickedCellIndex] = currentPlayer;
        clickedCell.innerHTML = currentPlayer;
        clickedCell.classList.add(currentPlayer);
    }

    // NEW: This function will be called for the AI's move
    function makeAIMove() {
        boardLocked = true; // Lock the board so the human can't click
        
        // Set the AI as the current player
        currentPlayer = 'O';
        statusDisplay.innerHTML = `AI's Turn...`;

        // Find the best possible move
        const bestMoveIndex = findBestMove();

        // Use a short delay to make it feel like the AI is "thinking"
        setTimeout(() => {
            // Find the cell on the screen that matches the bestMoveIndex
            const cellToPlay = document.querySelector(`.tic-tac-toe-cell[data-cell-index='${bestMoveIndex}']`);
            
            // Play the move
            handleCellPlayed(cellToPlay, bestMoveIndex);
            
            // Check if the AI won
            if (handleResultValidation()) {
                boardLocked = false; // Game is over, unlock board
                return;
            }
            
            // If the game isn't over, switch back to the human player
            currentPlayer = 'X';
            statusDisplay.innerHTML = `Your Turn (X)`;
            boardLocked = false; // Unlock the board
        }, 750); // 750ms delay
    }
    
    // NEW: The AI "Brain"
    function findBestMove() {
        // 1. Check if the AI ('O') can win in one move
        for (let i = 0; i < 9; i++) {
            if (gameState[i] === "") { // If the cell is empty
                // Try playing here
                gameState[i] = 'O';
                if (checkWin('O')) {
                    gameState[i] = ""; // Reset the board state
                    return i; // This is the winning move!
                }
                gameState[i] = ""; // Reset the board state
            }
        }

        // 2. Check if the Player ('X') can win in one move, and block them
        for (let i = 0; i < 9; i++) {
            if (gameState[i] === "") {
                gameState[i] = 'X';
                if (checkWin('X')) {
                    gameState[i] = "";
                    return i; // This is the blocking move!
                }
                gameState[i] = "";
            }
        }

        // 3. If no one can win, pick a random available cell
        let availableCells = [];
        gameState.forEach((cell, index) => {
            if (cell === "") {
                availableCells.push(index);
            }
        });
        
        // Pick a random index from the available cells
        const randomMove = availableCells[Math.floor(Math.random() * availableCells.length)];
        return randomMove;
    }
    
    // NEW: A helper function to check for a win without changing the state
    function checkWin(player) {
         for (let i = 0; i < winningConditions.length; i++) {
            const winCondition = winningConditions[i];
            let a = gameState[winCondition[0]];
            let b = gameState[winCondition[1]];
            let c = gameState[winCondition[2]];
            if (a === player && b === player && c === player) {
                return true;
            }
        }
        return false;
    }


    // Function to check if the game has been won or is a draw
    function handleResultValidation() {
        let roundWon = false;
        for (let i = 0; i < winningConditions.length; i++) {
            const winCondition = winningConditions[i];
            let a = gameState[winCondition[0]];
            let b = gameState[winCondition[1]];
            let c = gameState[winCondition[2]];
            if (a === '' || b === '' || c === '') {
                continue;
            }
            if (a === b && b === c) {
                roundWon = true;
                break;
            }
        }

        if (roundWon) {
            statusDisplay.innerHTML = `Player ${currentPlayer} has won!`;
            gameActive = false;
            return true; // Return true that the game is over
        }

        let roundDraw = !gameState.includes("");
        if (roundDraw) {
            statusDisplay.innerHTML = `Game ended in a draw!`;
            gameActive = false;
            return true; // Return true that the game is over
        }
        
        return false; // Return false that the game is not over
    }

    // Function to handle a click on a cell
    function handleCellClick(event) {
        const clickedCell = event.target;
        const clickedCellIndex = parseInt(clickedCell.getAttribute('data-cell-index'));

        // NEW: Check if the board is locked, if the cell is taken, or if it's not the human's turn
        if (boardLocked || gameState[clickedCellIndex] !== "" || !gameActive || currentPlayer === 'O') {
            return;
        }

        // Process the human's move
        handleCellPlayed(clickedCell, clickedCellIndex);
        
        // Check if the human won
        if (handleResultValidation()) {
            return; // Game is over
        }
        
        // If the game is not over, it's the AI's turn
        makeAIMove();
    }

    // Function to restart the game
    function handleRestartGame() {
        gameActive = true;
        boardLocked = false; // NEW: Reset the lock
        currentPlayer = "X";
        gameState = ["", "", "", "", "", "", "", "", ""];
        statusDisplay.innerHTML = `Your Turn (X)`; // NEW: Updated text
        document.querySelectorAll('.tic-tac-toe-cell').forEach(cell => {
            cell.innerHTML = "";
            cell.classList.remove('X', 'O');
        });
    }

    // --- Step 5: Create the game board and add event listeners ---
    function createBoard() {
        for (let i = 0; i < 9; i++) {
            const cell = document.createElement('div');
            cell.classList.add('tic-tac-toe-cell');
            cell.setAttribute('data-cell-index', i);
            cell.addEventListener('click', handleCellClick);
            gameBoard.appendChild(cell);
        }
        statusDisplay.innerHTML = `Your Turn (X)`; // NEW: Set initial status
    }
    
    createBoard();
    restartBtn.addEventListener('click', handleRestartGame);
});

