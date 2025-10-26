// Wait for the entire HTML page to load before running the game
document.addEventListener('DOMContentLoaded', () => {

    // --- Step 1: Get references to all the important HTML elements ---
    const gameGrid = document.getElementById('memory-game-grid');
    const turnsDisplay = document.getElementById('turns-count');
    const winModal = document.getElementById('win-modal');
    const finalTurnsDisplay = document.getElementById('final-turns');
    const restartBtn = document.getElementById('restart-memory-btn');

    // --- Step 2: Define Game Constants & State ---
    
    // These are the "neural patterns" (icons) we will use.
    // We use 8, as they will be paired up to make 16 cards.
    // These are simple, futuristic-style unicode characters.
    const cardIcons = [
        '⚛', '⚜', '☣', '⚙', '❖', '⊕', '✩', '⚡'
    ];

    let cards = []; // This will hold all 16 card objects
    let flippedCards = []; // Stores the 2 cards the player has flipped
    let turns = 0;
    let matchedPairs = 0;
    let lockBoard = false; // Prevents clicking more than 2 cards at a time

    // --- Step 3: Game Initialization Function ---
    function initGame() {
        // Reset all game state variables
        cards = [];
        flippedCards = [];
        turns = 0;
        matchedPairs = 0;
        lockBoard = false;

        // Reset the UI
        gameGrid.innerHTML = ''; // Clear the board
        turnsDisplay.textContent = '0';
        winModal.classList.remove('active');

        // Create the card array (8 pairs)
        let gameIcons = [...cardIcons, ...cardIcons]; // Double the icons to create pairs
        
        // Shuffle the icons randomly (Fisher-Yates shuffle algorithm)
        for (let i = gameIcons.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [gameIcons[i], gameIcons[j]] = [gameIcons[j], gameIcons[i]];
        }

        // Create the HTML for each card and add it to the grid
        for (let icon of gameIcons) {
            const card = createCard(icon);
            gameGrid.appendChild(card);
            cards.push(card);
        }
    }

    // --- Step 4: Card Creation and Logic ---

    // Factory function to create a single card element
    function createCard(icon) {
        const card = document.createElement('div');
        card.classList.add('memory-card');
        card.dataset.icon = icon; // Store the icon data on the element

        // Create the front and back faces
        card.innerHTML = `
            <div class="memory-card-face memory-card-front">
                ${icon}
            </div>
            <div class="memory-card-face memory-card-back">
                ?
            </div>
        `;

        // Add the click event listener
        card.addEventListener('click', handleCardClick);
        return card;
    }

    // This is the main function that runs when a card is clicked
    function handleCardClick(event) {
        // If the board is locked (e.g., waiting for two cards to flip back) or the card is already flipped, do nothing
        if (lockBoard || this.classList.contains('flipped')) {
            return;
        }

        const clickedCard = this;
        clickedCard.classList.add('flipped');
        flippedCards.push(clickedCard);

        // Check if this is the second card flipped
        if (flippedCards.length === 2) {
            lockBoard = true; // Lock the board
            incrementTurns();
            checkForMatch();
        }
    }

    // --- Step 5: Game Mechanics ---

    function incrementTurns() {
        turns++;
        turnsDisplay.textContent = turns;
    }

    function checkForMatch() {
        const [cardOne, cardTwo] = flippedCards;

        if (cardOne.dataset.icon === cardTwo.dataset.icon) {
            // It's a match!
            disableMatchedCards();
        } else {
            // Not a match, flip them back
            unflipCards();
        }
    }

    function disableMatchedCards() {
        flippedCards[0].classList.add('matched');
        flippedCards[1].classList.add('matched');
        
        matchedPairs++;
        resetBoard();
        
        // Check for win condition
        if (matchedPairs === cardIcons.length) {
            endGame();
        }
    }

    function unflipCards() {
        // Wait 1 second before flipping back
        setTimeout(() => {
            flippedCards[0].classList.remove('flipped');
            flippedCards[1].classList.remove('flipped');
            resetBoard();
        }, 1000);
    }

    // Reset the flippedCards array and unlock the board
    function resetBoard() {
        flippedCards = [];
        lockBoard = false;
    }

    async function endGame() {
        // Stop the game and show the win modal
        lockBoard = true;
        finalTurnsDisplay.textContent = turns;
        
        // Wait a moment before showing the modal
        setTimeout(() => {
            winModal.classList.add('active');
        }, 500);

        // Send the score to the server
        // Remember: for this game, a *lower* score (fewer turns) is better!
        try {
            const response = await fetch('/submit-score', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    game: 'memory',
                    score: turns 
                })
            });
            const result = await response.json();
            if (result.success) {
                console.log('Score saved successfully!');
            } else {
                console.error('Failed to save score:', result.message);
            }
        } catch (error) {
            console.error('Error sending score to server:', error);
        }
    }

    // --- Step 6: Event Listeners ---
    restartBtn.addEventListener('click', initGame);

    // --- Step 7: Start the Game ---
    initGame(); // Call this function to set up the board for the first time
});
