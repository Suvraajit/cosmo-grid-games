// Wait for the entire HTML page to load before running the game
document.addEventListener('DOMContentLoaded', () => {

    // --- Step 1: Get references & Setup Canvas ---
    const canvas = document.getElementById('navigator-canvas');
    const ctx = canvas.getContext('2d');
    const scoreDisplay = document.getElementById('navigator-score');
    const livesDisplay = document.getElementById('navigator-lives');
    const gameOverModal = document.getElementById('navigator-over-modal');
    const finalScoreDisplay = document.getElementById('final-navigator-score');
    const playAgainBtn = document.getElementById('play-again-navigator-btn');

    // Canvas Size
    const canvasWidth = 600; // Let's make it narrower for vertical shooting
    const canvasHeight = 700;
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Game Colors & Style
    const playerColor = '#00f6ff'; // --primary-glow
    const playerBulletColor = '#00f6ff';
    const enemyColor1 = '#ff00c1'; // --secondary-glow
    const enemyColor2 = '#f0ff00'; // Yellow
    const enemyBulletColor = '#ff4d4d'; // Red
    const powerUpColor = '#00ff00'; // Green
    const particleColor = '#aaaaaa';

    // --- Step 2: Game Constants ---
    const PLAYER_SIZE = 30;
    const PLAYER_SPEED = 300; // Pixels per second
    const PLAYER_FIRE_RATE = 5; // Bullets per second
    const BULLET_SPEED = 400;
    const ENEMY_SIZE = 30;
    const ENEMY_SPEED = 50;
    const ENEMY_FIRE_RATE = 0.5; // Shots per second per enemy
    const ENEMY_SPAWN_RATE = 1.5; // Seconds between enemy spawns
    const ENEMY_BULLET_SPEED = 150;
    const POWERUP_SIZE = 15;
    const POWERUP_SPEED = 80;
    const POWERUP_DROP_CHANCE = 0.15; // 15% chance for enemy to drop powerup
    const POWERUP_DURATION = 5; // Seconds powerup lasts
    const FPS = 60;

    // --- Step 3: Game State Variables ---
    let player;
    let bullets;
    let enemies;
    let enemyBullets;
    let powerUps;
    let particles;
    let lives;
    let score;
    let gameActive;
    let keys = {}; // Track key presses
    let playerFireCooldown = 0;
    let enemySpawnCooldown = 0;
    let powerUpTimer = 0;
    let currentPowerUp = null; // 'rapid_fire', 'shield' (to be added)

    // --- Step 4: Game Objects ---

    // Player Class
    function Player() {
        this.width = PLAYER_SIZE;
        this.height = PLAYER_SIZE;
        this.x = canvasWidth / 2 - this.width / 2;
        this.y = canvasHeight - this.height - 20; // Start near bottom
        this.speed = PLAYER_SPEED;
        this.color = playerColor;
        this.fireRateMultiplier = 1; // Default fire rate

        this.draw = () => {
            ctx.fillStyle = this.color;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            // Simple triangle shape pointing up
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y); // Top point
            ctx.lineTo(this.x + this.width, this.y + this.height); // Bottom right
            ctx.lineTo(this.x, this.y + this.height); // Bottom left
            ctx.closePath();
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 10;
            ctx.fill();
            ctx.stroke();
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;

            // Draw shield if active (TODO)
        };

        this.update = (delta) => {
            // Movement
            if (keys.ArrowLeft || keys.a) {
                this.x -= this.speed * delta;
            }
            if (keys.ArrowRight || keys.d) {
                this.x += this.speed * delta;
            }

            // Keep player within bounds
            this.x = Math.max(0, Math.min(canvasWidth - this.width, this.x));

            // Shooting cooldown
            if (playerFireCooldown > 0) {
                playerFireCooldown -= delta;
            }

            // Shoot if space is pressed and cooldown is ready
            if ((keys[' '] || keys.Spacebar) && playerFireCooldown <= 0) {
                this.shoot();
                playerFireCooldown = 1 / (PLAYER_FIRE_RATE * this.fireRateMultiplier); // Apply multiplier
            }
            
             // Powerup timer
            if (currentPowerUp) {
                powerUpTimer -= delta;
                if (powerUpTimer <= 0) {
                    this.fireRateMultiplier = 1; // Reset powerup effect
                    currentPowerUp = null;
                }
            }
        };

        this.shoot = () => {
            // Create a bullet starting from the ship's nose
            bullets.push(new Bullet(this.x + this.width / 2, this.y, playerBulletColor, BULLET_SPEED, -1)); // -1 makes it go up
        };

        this.explode = () => {
             createParticles(this.x + this.width / 2, this.y + this.height / 2, 15, this.color);
             lives--;
             updateLivesDisplay();
             if (lives <= 0) {
                 endGame();
             } else {
                 // Simple respawn for now (no invulnerability needed as enemies reset)
                 this.x = canvasWidth / 2 - this.width / 2;
                 this.y = canvasHeight - this.height - 20;
             }
        };
        
        this.applyPowerUp = (type) => {
            currentPowerUp = type;
            powerUpTimer = POWERUP_DURATION;
            if (type === 'rapid_fire') {
                this.fireRateMultiplier = 2; // Double fire rate
            }
            // Add other powerup effects here (e.g., shield)
        };
    }

    // Bullet Class (Player and Enemy)
    function Bullet(x, y, color, speed, directionY) { // directionY: -1 for up, 1 for down
        this.width = 5;
        this.height = 15;
        this.x = x - this.width / 2; // Center the bullet
        this.y = y;
        this.color = color;
        this.speed = speed;
        this.directionY = directionY;

        this.draw = () => {
            ctx.fillStyle = this.color;
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 5;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
        };

        this.update = (delta) => {
            this.y += this.speed * this.directionY * delta;
        };
    }

    // Enemy Class
    function Enemy(x, y, color) {
        this.width = ENEMY_SIZE;
        this.height = ENEMY_SIZE;
        this.x = x;
        this.y = y;
        this.color = color;
        this.speed = ENEMY_SPEED;
        this.fireCooldown = Math.random() * (1 / ENEMY_FIRE_RATE); // Stagger initial shots

        this.draw = () => {
            ctx.fillStyle = this.color;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1;
            // Simple square enemy
            ctx.beginPath();
            ctx.rect(this.x, this.y, this.width, this.height);
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 8;
            ctx.fill();
            ctx.stroke();
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
        };

        this.update = (delta) => {
            // Simple downward movement
            this.y += this.speed * delta;

            // Shooting logic
            this.fireCooldown -= delta;
            if (this.fireCooldown <= 0) {
                this.shoot();
                this.fireCooldown = 1 / ENEMY_FIRE_RATE;
            }
        };

        this.shoot = () => {
            // Simple downward shot
            enemyBullets.push(new Bullet(this.x + this.width / 2, this.y + this.height, enemyBulletColor, ENEMY_BULLET_SPEED, 1)); // 1 makes it go down
        };

        this.destroy = (isPlayerKill) => {
             createParticles(this.x + this.width / 2, this.y + this.height / 2, 10, this.color);
             if(isPlayerKill) {
                 score += 100; // Points for destroying enemy
                 updateScoreDisplay();
                 
                 // Chance to drop powerup
                 if (Math.random() < POWERUP_DROP_CHANCE) {
                     powerUps.push(new PowerUp(this.x + this.width / 2, this.y + this.height / 2, 'rapid_fire')); // Only rapid fire for now
                 }
             }
        };
    }

     // PowerUp Class
    function PowerUp(x, y, type) {
        this.x = x - POWERUP_SIZE / 2;
        this.y = y - POWERUP_SIZE / 2;
        this.size = POWERUP_SIZE;
        this.type = type; // 'rapid_fire', 'shield', etc.
        this.color = powerUpColor;
        this.speed = POWERUP_SPEED;

        this.draw = () => {
            ctx.fillStyle = this.color;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1;
            // Simple circle powerup
            ctx.beginPath();
            ctx.arc(this.x + this.size/2, this.y + this.size/2, this.size/2, 0, Math.PI * 2);
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 15;
            ctx.fill();
            ctx.stroke();
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            
            // Draw a simple icon inside (e.g., '+' for rapid fire)
            ctx.fillStyle = '#000000';
            ctx.font = 'bold 10px Orbitron';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (this.type === 'rapid_fire') {
                 ctx.fillText('+', this.x + this.size / 2, this.y + this.size / 2);
            }
        };

        this.update = (delta) => {
            // Simple downward movement
            this.y += this.speed * delta;
        };
    }


    // Particle Class (Unchanged from Asteroids)
    function Particle(x, y, color) {
        this.x = x; this.y = y; this.radius = Math.random() * 2 + 1; this.color = color;
        this.speed = Math.random() * 50 + 50; this.angle = Math.random() * Math.PI * 2;
        this.life = Math.random() * 0.5 + 0.2; this.opacity = 1;
        this.draw = () => { ctx.fillStyle = this.color; ctx.globalAlpha = this.opacity; ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; };
        this.update = (delta) => { this.x += this.speed * Math.cos(this.angle) * delta; this.y += this.speed * Math.sin(this.angle) * delta; this.life -= delta; this.opacity = this.life * 2; };
    }
    function createParticles(x, y, count, color) { for(let i = 0; i < count; i++) { particles.push(new Particle(x, y, color)); } }

    // --- Step 5: Game Loop & Update Functions ---

    function initGame() {
        lives = 3;
        score = 0;
        player = new Player();
        bullets = [];
        enemies = [];
        enemyBullets = [];
        powerUps = [];
        particles = [];
        playerFireCooldown = 0;
        enemySpawnCooldown = ENEMY_SPAWN_RATE;
        powerUpTimer = 0;
        currentPowerUp = null;

        updateScoreDisplay();
        updateLivesDisplay();
        gameOverModal.classList.remove('active');
        gameActive = true;
    }

    // Main Game Loop
    let lastTime = 0;
    function gameLoop(timestamp) {
        if (!gameActive) return;

        const delta = (timestamp - lastTime) / 1000;
        lastTime = timestamp;

        // Clear canvas
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        // Update & Draw Player
        player.update(delta);
        player.draw();

        // Update & Draw Player Bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
            bullets[i].update(delta);
            bullets[i].draw();
            // Remove bullets off screen
            if (bullets[i].y < 0 - bullets[i].height) {
                bullets.splice(i, 1);
            }
        }

        // Update & Draw Enemies
        enemySpawnCooldown -= delta;
        if (enemySpawnCooldown <= 0) {
            spawnEnemy();
            enemySpawnCooldown = ENEMY_SPAWN_RATE;
        }
        for (let i = enemies.length - 1; i >= 0; i--) {
            enemies[i].update(delta);
            enemies[i].draw();
            // Remove enemies off screen
            if (enemies[i].y > canvasHeight + enemies[i].height) {
                enemies.splice(i, 1);
            }
        }
        
        // Update & Draw Enemy Bullets
         for (let i = enemyBullets.length - 1; i >= 0; i--) {
            enemyBullets[i].update(delta);
            enemyBullets[i].draw();
            // Remove bullets off screen
            if (enemyBullets[i].y > canvasHeight + enemyBullets[i].height) {
                enemyBullets.splice(i, 1);
            }
        }
        
         // Update & Draw PowerUps
         for (let i = powerUps.length - 1; i >= 0; i--) {
            powerUps[i].update(delta);
            powerUps[i].draw();
            // Remove powerups off screen
            if (powerUps[i].y > canvasHeight + powerUps[i].size) {
                powerUps.splice(i, 1);
            }
        }

        // Update & Draw Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].update(delta);
            particles[i].draw();
            if (particles[i].life <= 0) {
                particles.splice(i, 1);
            }
        }

        // Check Collisions
        checkCollisions();

        // Request next frame
        requestAnimationFrame(gameLoop);
    }
    
    function spawnEnemy() {
        const x = Math.random() * (canvasWidth - ENEMY_SIZE);
        const y = 0 - ENEMY_SIZE; // Start just above screen
        const color = Math.random() < 0.5 ? enemyColor1 : enemyColor2; // Random color
        enemies.push(new Enemy(x, y, color));
    }

    // --- Step 6: Collision Detection & Helper Functions ---

    function checkCollisions() {
        // Player Bullets vs Enemies
        for (let i = bullets.length - 1; i >= 0; i--) {
            for (let j = enemies.length - 1; j >= 0; j--) {
                if (rectCollision(bullets[i], enemies[j])) {
                    enemies[j].destroy(true); // Player kill
                    enemies.splice(j, 1);
                    bullets.splice(i, 1);
                    break; // Move to next bullet
                }
            }
        }

        // Player vs Enemies
        for (let j = enemies.length - 1; j >= 0; j--) {
            if (rectCollision(player, enemies[j])) {
                enemies[j].destroy(false); // Not a player kill (no points/powerup)
                enemies.splice(j, 1);
                player.explode();
                break; // Player hit, stop checking
            }
        }
        
        // Player vs Enemy Bullets
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            if (rectCollision(player, enemyBullets[i])) {
                 enemyBullets.splice(i, 1);
                 player.explode();
                 break; // Player hit, stop checking
            }
        }
        
        // Player vs PowerUps
        for (let i = powerUps.length - 1; i >= 0; i--) {
             // Use circle collision for powerup
             if (distBetweenPoints(player.x + player.width/2, player.y + player.height/2, powerUps[i].x + powerUps[i].size/2, powerUps[i].y + powerUps[i].size/2) < player.width/2 + powerUps[i].size/2) {
                 player.applyPowerUp(powerUps[i].type);
                 powerUps.splice(i, 1);
                 // Play powerup sound? (TODO)
             }
        }
    }

    // Simple AABB collision detection
    function rectCollision(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
               rect1.x + rect1.width > rect2.x &&
               rect1.y < rect2.y + rect2.height &&
               rect1.y + rect1.height > rect2.y;
    }
    
     function distBetweenPoints(x1, y1, x2, y2) { // Needed for powerup collision
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    }


    function updateScoreDisplay() {
        scoreDisplay.textContent = score;
    }

    function updateLivesDisplay() {
        livesDisplay.textContent = lives;
    }

    async function endGame() { // Same as before
        gameActive = false;
        finalScoreDisplay.textContent = score;
        gameOverModal.classList.add('active');
         try {
            const response = await fetch('/submit-score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ game: 'navigator', score: score })
            });
            const result = await response.json();
            if (result.success) { console.log('Navigator score saved!'); }
            else { console.error('Failed to save score:', result.message); }
        } catch (error) { console.error('Error sending score:', error); }
    }

    // --- Step 7: Event Listeners ---
    document.addEventListener('keydown', (e) => {
        keys[e.key] = true;
         // Prevent spacebar scrolling page
         if(e.key === ' ' || e.key === 'Spacebar') {
             e.preventDefault();
         }
    });

    document.addEventListener('keyup', (e) => {
        keys[e.key] = false;
    });

    playAgainBtn.addEventListener('click', () => {
        initGame();
        requestAnimationFrame(gameLoop); // Restart the loop
    });

    // --- Step 8: Start the Game ---
    initGame();
    requestAnimationFrame(gameLoop); // Start the main game loop

});

