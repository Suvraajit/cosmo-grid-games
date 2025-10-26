document.addEventListener('DOMContentLoaded', () => {

    // --- Modal Control ---
    const loginBtn = document.getElementById('login-btn');
    const signupBtn = document.getElementById('signup-btn');
    const loginModal = document.getElementById('login-modal');
    const signupModal = document.getElementById('signup-modal');
    const closeButtons = document.querySelectorAll('[data-close-modal]');

    function openModal(modal) {
        if (modal) modal.classList.add('active');
    }

    function closeModal(modal) {
        if (modal) modal.classList.remove('active');
         // Clear any previous error messages when closing
        const errorMsg = modal.querySelector('.error-message');
        if (errorMsg) errorMsg.style.display = 'none';
    }

    if (loginBtn && loginModal) {
        loginBtn.addEventListener('click', () => openModal(loginModal));
    }
    if (signupBtn && signupModal) {
        signupBtn.addEventListener('click', () => openModal(signupModal));
    }

    closeButtons.forEach(button => {
        button.addEventListener('click', () => {
            const modalId = button.getAttribute('data-close-modal');
            const modalToClose = document.getElementById(modalId);
            closeModal(modalToClose);
        });
    });

    // Close modal if clicking outside the content area
    [loginModal, signupModal].forEach(modal => {
        if (modal) {
            modal.addEventListener('click', (event) => {
                if (event.target === modal) { // Check if the click was directly on the modal background
                    closeModal(modal);
                }
            });
        }
    });

    // --- Sign Up Form Handling ---
    const signupForm = document.getElementById('signup-form');
    const signupError = document.getElementById('signup-error');

    if (signupForm && signupError) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault(); // Prevent default form submission
            signupError.style.display = 'none'; // Hide previous errors
            const username = document.getElementById('signup-username').value;
            const password = document.getElementById('signup-password').value;

            try {
                const response = await fetch('/signup', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                const result = await response.json();

                if (result.success) {
                    window.location.href = result.redirect_url; // Redirect on success
                } else {
                    signupError.textContent = result.message || 'Signup failed. Please try again.';
                    signupError.style.display = 'block'; // Show error
                }
            } catch (error) {
                console.error('Signup fetch error:', error);
                signupError.textContent = 'A network error occurred. Please try again.';
                signupError.style.display = 'block';
            }
        });
    }

     // --- Log In Form Handling ---
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');

     if (loginForm && loginError) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginError.style.display = 'none';
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;

            try {
                const response = await fetch('/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                const result = await response.json();

                if (result.success) {
                    window.location.href = result.redirect_url;
                } else {
                    loginError.textContent = result.message || 'Login failed. Please check credentials.';
                    loginError.style.display = 'block';
                }
            } catch (error) {
                console.error('Login fetch error:', error);
                loginError.textContent = 'A network error occurred. Please try again.';
                loginError.style.display = 'block';
            }
        });
    }

    // --- AI Brain Boost ---
    const generateFactBtn = document.getElementById('generate-fact-btn');
    const factContent = document.getElementById('fact-content');

    if (generateFactBtn && factContent) {
        generateFactBtn.addEventListener('click', async () => {
            factContent.innerHTML = '<p class="loading-text">Generating...</p>';
            generateFactBtn.disabled = true;

            try {
                const response = await fetch('/generate-fact', { method: 'POST' });
                const data = await response.json();

                if (data.error) {
                    factContent.innerHTML = `<p class="letter incorrect">Error: ${data.error}</p>`;
                } else {
                     factContent.innerHTML = `<p>${data.fact}</p>`;
                }

            } catch (error) {
                console.error('Error fetching fact:', error);
                factContent.innerHTML = '<p class="letter incorrect">Failed to connect to AI. Please try again.</p>';
            } finally {
                 generateFactBtn.disabled = false;
            }
        });
    }

}); // End DOMContentLoaded

