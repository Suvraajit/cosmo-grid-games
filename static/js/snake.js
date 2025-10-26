// Wait for the entire HTML page to load before running the game
document.addEventListener('DOMContentLoaded', () => {

    // --- Step 1: Get references to all the important HTML elements ---
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreDisplay = document.getElementById('score-display');
    const gameOverModal = document.getElementById('game-over-modal');
    const finalScoreDisplay = document.getElementById('final-score');
    const restartBtn = document.getElementById('restart-snake-btn');

    // --- Step 2: Define Game Constants ---
    const grid = 20; // Size of one grid square in pixels
    canvas.width = 600; // 30 grid squares wide
    canvas.height = 600; // 30 grid squares high
    
    // Colors
    const snakeColor = '#00f6ff'; // --primary-glow
    const snakeHeadColor = '#ffffff';
    const foodColor = '#ff00c1'; // --secondary-glow
    const firewallColor = '#ff4d4d'; // Red
    const glitchColor = '#f0ff00'; // Yellow
    const gridColor = 'rgba(0, 246, 255, 0.1)'; // Faint grid lines

    // --- Step 3: Define Game State Variables ---
    let snake;
    let food;
    let firewalls;
    let glitchNode;
    let score;
    let dx, dy; // Direction of the snake
    let gameActive;
    let gameLoop;
    let glitchActive;
    let glitchTimer;
    let scoreMultiplier;
    let baseGameSpeed = 120; // Base speed in ms (lower is faster)
    let currentSpeed = baseGameSpeed;

    // --- Step 4: Game Initialization Function ---
    function initGame() {
        // Reset snake
        snake = [
            { x: 10 * grid, y: 10 * grid }, // Start in the middle
            { x: 9 * grid, y: 10 * grid },
            { x: 8 * grid, y: 10 * grid }
        ];
        
        // Reset direction
        dx = grid; // Start moving right
        dy = 0;
        
        // Reset game elements
        score = 0;
        scoreMultiplier = 1;
        glitchActive = false;
        clearTimeout(glitchTimer);
        
        // Place initial food, firewalls, and glitch
        placeFood();
        placeFirewalls(5); // Start with 5 firewalls
        placeGlitchNode();

        // Reset UI
        scoreDisplay.textContent = '0';
        gameOverModal.classList.remove('active');
        gameActive = true;
        currentSpeed = baseGameSpeed;

        // Start the game loop
        if (gameLoop) clearInterval(gameLoop);
        gameLoop = setInterval(mainGameLoop, currentSpeed);
    }

    // --- Step 5: Main Game Loop Function ---
    function mainGameLoop() {
        if (!gameActive) {
            clearInterval(gameLoop);
            return;
        }

        // 1. Clear the canvas for the new frame
        clearCanvas();
        
        // 2. Draw all game elements
        drawGrid();
        drawFirewalls();
        drawFood();
        drawGlitchNode();
        
        // 3. Move the snake
        moveSnake();
        
        // 4. Draw the snake
        drawSnake();
        
        // 5. Check for collisions
        checkCollisions();
    }

    // --- Step 6: Drawing Functions ---

    function clearCanvas() {
        ctx.fillStyle = '#050a1a'; // Dark blue background
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function drawGrid() {
        ctx.strokeStyle = gridColor;
        for (let x = 0; x <= canvas.width; x += grid) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y <= canvas.height; y += grid) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }

    function drawSnake() {
        snake.forEach((part, index) => {
            // The head is a different color
            ctx.fillStyle = (index === 0) ? snakeHeadColor : snakeColor;
            ctx.strokeStyle = '#050a1a'; // Stroke to separate parts
            
            ctx.fillRect(part.x, part.y, grid, grid);
            ctx.strokeRect(part.x, part.y, grid, grid);

            // Add a glow effect
            ctx.shadowColor = snakeColor;
            ctx.shadowBlur = 5;
        });
        // Reset shadow for other elements
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }
    
    function drawFood() {
        ctx.fillStyle = foodColor;
        ctx.strokeStyle = '#050a1a';
        ctx.shadowColor = foodColor;
        ctx.shadowBlur = 10;
        ctx.fillRect(food.x, food.y, grid, grid);
        ctx.strokeRect(food.x, food.y, grid, grid);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }

    function drawFirewalls() {
        ctx.fillStyle = firewallColor;
        ctx.strokeStyle = '#050a1a';
        ctx.shadowColor = firewallColor;
        ctx.shadowBlur = 10;
        firewalls.forEach(wall => {
            ctx.fillRect(wall.x, wall.y, grid, grid);
            ctx.strokeRect(wall.x, wall.y, grid, grid);
        });
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
    }
    
    function drawGlitchNode() {
        if (glitchNode) {
            // Make it flicker
            if (Math.random() > 0.3) {
                ctx.fillStyle = glitchColor;
                ctx.strokeStyle = '#050a1a';
                ctx.shadowColor = glitchColor;
                ctx.shadowBlur = 15;
                ctx.fillRect(glitchNode.x, glitchNode.y, grid, grid);
                ctx.strokeRect(glitchNode.x, glitchNode.y, grid, grid);
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
            }
        }
    }

    // --- Step 7: Movement and Placement Functions ---

    function moveSnake() {
        // Create the new head
        const head = { x: snake[0].x + dx, y: snake[0].y + dy };
        // Add the new head to the front
        snake.unshift(head);
        
        // Check if snake ate food
        if (head.x === food.x && head.y === food.y) {
            // Ate food
            score += 1 * scoreMultiplier;
            scoreDisplay.textContent = score;
            placeFood();
            
            // Speed up the game slightly
            if (currentSpeed > 50) { // Don't go faster than 50ms
                currentSpeed -= 2;
                clearInterval(gameLoop);
                gameLoop = setInterval(mainGameLoop, currentSpeed);
            }
            
            // Deactivate glitch if active
            if (glitchActive) {
                glitchActive = false;
                scoreMultiplier = 1;
                // Place a new glitch node after a delay
                setTimeout(placeGlitchNode, 10000); // 10 sec delay
            }
        } else if (glitchNode && head.x === glitchNode.x && head.y === glitchNode.y) {
            // Ate glitch node
            glitchNode = null; // Remove it
            glitchActive = true;
            scoreMultiplier = 5;
            
            // Set a timer to end the glitch
            clearTimeout(glitchTimer);
            glitchTimer = setTimeout(() => {
                glitchActive = false;
                scoreMultiplier = 1;
                // Place a new one after another delay
                setTimeout(placeGlitchNode, 15000); // 15 sec delay
            }, 5000); // Glitch lasts 5 seconds
            
            // Remove the tail (glitch doesn't make snake longer)
            snake.pop();

        } else {
            // Didn't eat, so remove the tail
            snake.pop();
        }
    }

    function randomGridPosition() {
        return Math.floor(Math.random() * (canvas.width / grid)) * grid;
    }
    
    function isPositionOccupied(x, y, checkArrays) {
        // Check if position is on the snake
        for (const part of snake) {
            if (part.x === x && part.y === y) return true;
        }
        // Check all other specified arrays (firewalls, food, etc.)
        for (const arr of checkArrays) {
            if (!arr) continue; // Skip if null/undefined
            const items = Array.isArray(arr) ? arr : [arr]; // Handle single items or arrays
            for (const item of items) {
                if (item.x === x && item.y === y) return true;
            }
        }
        return false;
    }

    function placeFood() {
        do {
            food = {
                x: randomGridPosition(),
                y: randomGridPosition()
            };
        } while (isPositionOccupied(food.x, food.y, [firewalls, glitchNode]));
    }
    
    function placeFirewalls(count) {
        firewalls = [];
        for (let i = 0; i < count; i++) {
            let wall;
            do {
                wall = {
                    x: randomGridPosition(),
                    y: randomGridPosition()
                };
            } while (isPositionOccupied(wall.x, wall.y, [food, glitchNode]));
            firewalls.push(wall);
        }
    }
    
    function placeGlitchNode() {
        // Only a 20% chance to place a glitch node
        if (Math.random() < 0.8) {
             glitchNode = null; // No glitch this time
             setTimeout(placeGlitchNode, 10000); // Check again in 10s
             return;
        }
        
        do {
            glitchNode = {
                x: randomGridPosition(),
                y: randomGridPosition()
            };
        } while (isPositionOccupied(glitchNode.x, glitchNode.y, [firewalls, food]));
    }


    // --- Step 8: Collision Detection and Game Over ---

    function checkCollisions() {
        const head = snake[0];

        // 1. Wall collision
        if (head.x < 0 || head.x >= canvas.width || head.y < 0 || head.y >= canvas.height) {
            endGame();
            return;
        }

        // 2. Self-collision (check if head hits any part of its body)
        for (let i = 1; i < snake.length; i++) {
            if (head.x === snake[i].x && head.y === snake[i].y) {
                endGame();
                return;
            }
        }
        
        // 3. Firewall collision
        for (const wall of firewalls) {
            if (head.x === wall.x && head.y === wall.y) {
                endGame();
                return;
            }
        }
    }

    async function endGame() {
        gameActive = false;
        clearInterval(gameLoop);
        
        // Display the game over modal
        finalScoreDisplay.textContent = score;
        gameOverModal.classList.add('active');
        
        // Send the score to the server
        try {
            const response = await fetch('/submit-score', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    game: 'snake',
                    score: score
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

    // --- Step 9: Event Listeners ---

    // Keyboard controls
    document.addEventListener('keydown', e => {
        // Prevent snake from reversing on itself
        const goingUp = (dy === -grid);
        const goingDown = (dy === grid);
        const goingLeft = (dx === -grid);
        const goingRight = (dx === grid);

        switch (e.key) {
            case 'ArrowLeft':
            case 'a':
                if (!goingRight) {
                    dx = -grid;
                    dy = 0;
                }
                break;
            case 'ArrowUp':
            case 'w':
                if (!goingDown) {
                    dx = 0;
                    dy = -grid;
                }
                break;
            case 'ArrowRight':
            case 'd':
                if (!goingLeft) {
                    dx = grid;
                    dy = 0;
                }
                break;
            case 'ArrowDown':
            case 's':
                if (!goingUp) {
                    dx = 0;
                    dy = grid;
                }
                break;
        }
    });
    
    // Restart button
    restartBtn.addEventListener('click', () => {
        initGame();
    });

    // --- Step 10: Start the Game ---
    initGame();

});

