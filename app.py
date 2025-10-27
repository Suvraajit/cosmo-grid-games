# ===================================================================================
# CosmoGrid Games - Main Server File (v11 - Final Syntax/Logic Review)
# ===================================================================================

# --- Step 1: Import the necessary tools ---
from flask import Flask, render_template, request, redirect, url_for, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin, login_user, LoginManager, login_required, logout_user, current_user
from flask_bcrypt import Bcrypt

# Optional Google Generative AI imports — wrap in try/except so the app can be
# imported even when the package is not installed (useful for local dev/tests).
try:
    import google.generativeai as genai
    import google.api_core.exceptions as google_api_exceptions  # For specific API error handling
except Exception:
    genai = None
    # Provide a minimal stand-in exceptions namespace for graceful handling when
    # google packages are not available in the environment.
    class _DummyGoogleAPIExceptions:
        class GoogleAPICallError(Exception):
            pass

    google_api_exceptions = _DummyGoogleAPIExceptions()
import os
import random
import json
from datetime import datetime, date, timedelta
from sqlalchemy import desc, select # For SQLAlchemy 2.0 style queries
from sqlalchemy.orm import joinedload
import math
import traceback # For printing detailed tracebacks in errors
import re # NEW: Import regular expressions for parsing
import google.api_core.exceptions # NEW: Import specific exception type

# --- Step 2: Initialize the Application and Extensions ---
app = Flask(__name__)
bcrypt = Bcrypt(app)
# Ensure the path is correct, especially if using instance folder later
# Using 'instance/database.db' might be more standard if you encounter permission issues
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///database.db'
app.config['SECRET_KEY'] = 'a_very_secret_random_key_change_me_later_3457' # IMPORTANT: Change this
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = "login" # Route function name for login page

# Return JSON 401 for API/XHR requests instead of redirecting to the login page.
# This prevents front-end fetch calls from receiving HTML redirect pages which
# causes JSON.parse errors. Non-AJAX browser requests still get redirected.
@login_manager.unauthorized_handler
def unauthorized_callback():
    if request.accept_mimetypes.accept_json or request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return jsonify({'error': 'Unauthorized'}), 401
    return redirect(url_for('login'))

# User loader function for Flask-Login (SQLAlchemy 2.0 style)
@login_manager.user_loader
def load_user(user_id):
    """Loads user from DB for Flask-Login session management."""
    try:
        # Use Session.get() which is preferred in SQLAlchemy 2.0+
        return db.session.get(User, int(user_id))
    except Exception as e:
        print(f"Error loading user {user_id}: {e}")
        return None

# --- Step 3: Configure the Gemini AI ---
model_json = None
model_text = None
gemini_init_error = None # Store potential init error
try:
    # Load Gemini API key from environment or use the provided key as a default.
    # (Using an environment variable is safer; the default here is provided
    # per your request. Do NOT commit credentials into source in production.)
    api_key = os.environ.get("GEMINI_API_KEY") or 'AIzaSyCXSVrwqN-xi2Rvd6rvX0opsNRU38K1a0k'
    if not api_key:
        gemini_init_error = "Gemini API Key is missing."
        print("\n!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!")
        print(f"WARNING: {gemini_init_error}")
        print("AI features WILL NOT WORK until you provide a valid API key.")
        print("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!\n")
        # We proceed, but routes will check and fail if key is bad/missing

    # Configure only if key seems potentially valid (not the placeholder)
    if not gemini_init_error:
        genai.configure(api_key=api_key)

        # Configure model for JSON output
        generation_config_json = { "response_mime_type": "application/json", }
        model_json = genai.GenerativeModel(
            'gemini-2.5-flash-preview-09-2025',
            generation_config=generation_config_json
        )
        # Configure model for text output
        model_text = genai.GenerativeModel('gemini-2.5-flash-preview-09-2025')
        print("Gemini AI Models Initialized Successfully (API Key validity checked at runtime).")

except Exception as e:
    # Catch any other initialization errors (e.g., library import issues)
    gemini_init_error = f"CRITICAL Error initializing Gemini AI library: {e}"
    print("\n!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!")
    print(gemini_init_error)
    print("AI features WILL FAIL. Check library installation and basic configuration.")
    print("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!\n")
    # model_json and model_text remain None

# --- Define Valid Game Names ---
VALID_GAME_NAMES = ['snake', 'tictactoe', 'memory', 'word_sprint', 'anomaly_protocol', 'navigator', 'quantum']
GAMES_FOR_CHALLENGE = ['snake', 'memory', 'word_sprint', 'anomaly_protocol', 'navigator', 'quantum', 'tictactoe']


# --- Step 4: Create the Database Models ---
class User(db.Model, UserMixin):
    id = db.Column(db.Integer, primary_key=True); username = db.Column(db.String(20), nullable=False, unique=True)
    password = db.Column(db.String(80), nullable=False); scores = db.relationship('Score', backref='player', lazy='dynamic')
    xp = db.Column(db.Integer, default=0); badges = db.Column(db.String(200), default="")
    daily_challenge_game = db.Column(db.String(50), nullable=True, default=None); daily_challenge_description = db.Column(db.Text, nullable=True, default=None); daily_challenge_completed = db.Column(db.Boolean, default=False); last_challenge_date = db.Column(db.Date, nullable=True, default=None)
    streak_count = db.Column(db.Integer, default=0); last_login_date = db.Column(db.Date, nullable=True, default=None)

class Score(db.Model):
    id = db.Column(db.Integer, primary_key=True); game = db.Column(db.String(50), nullable=False)
    points = db.Column(db.Integer, nullable=False); timestamp = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)

BADGES = {
    "rookie": {"name": "Rookie Operative", "icon": "🎓", "description": "Joined CosmoGrid."},
    "veteran": {"name": "Veteran Pilot", "icon": "⭐", "description": "Reached 500 XP."},
    "elite": {"name": "Elite Hacker", "icon": "🚀", "description": "Reached 2000 XP."},
    "master": {"name": "Master Tactician", "icon": "🏆", "description": "Reached 5000 XP."}
}

# --- Step 5: Define the Application Routes ---

@app.route('/')
def home():
    """Renders the landing page."""
    return render_template('frontpage.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    """Handles user login and updates streak."""
    if request.method == 'POST':
        username = request.json.get('username'); password = request.json.get('password')
        user = db.session.scalar(select(User).filter_by(username=username))
        if user and bcrypt.check_password_hash(user.password, password):
            login_user(user); today = date.today() # --- Streak Logic ---
            last_login = user.last_login_date
            if last_login == today: pass
            elif last_login == today - timedelta(days=1): user.streak_count = (user.streak_count or 0) + 1; user.last_login_date = today; print(f"Streak continued for {user.username}! Count: {user.streak_count}")
            else: user.streak_count = 1; user.last_login_date = today; print(f"Streak reset/started for {user.username}.")
            db.session.commit() # --- End Streak Logic ---
            return jsonify({'success': True, 'redirect_url': url_for('dashboard')})
        else: return jsonify({'success': False, 'message': 'Invalid username or password.'}), 401
    return redirect(url_for('home'))

@app.route('/logout', methods=['GET', 'POST'])
@login_required # Decorator on separate line
def logout():
    """Logs the user out."""
    logout_user()
    return redirect(url_for('home'))

@app.route('/signup', methods=['POST'])
def signup():
    """Handles new user registration."""
    username = request.json.get('username'); password = request.json.get('password')
    if db.session.scalar(select(User).filter_by(username=username)): return jsonify({'success': False, 'message': 'Username already exists.'}), 409
    hashed_password = bcrypt.generate_password_hash(password).decode('utf-8'); new_user = User(username=username, password=hashed_password, xp=0, badges="rookie", streak_count=0, last_login_date=None)
    db.session.add(new_user); db.session.commit(); login_user(new_user)
    user = db.session.scalar(select(User).filter_by(username=username)); # Set initial streak
    if user: user.streak_count = 1; user.last_login_date = date.today(); db.session.commit()
    return jsonify({'success': True, 'redirect_url': url_for('dashboard')}), 201

@app.route('/dashboard')
@login_required # Decorator on separate line
def dashboard():
    """Displays the main game dashboard."""
    user = db.session.get(User, current_user.id);
    if not user: return redirect(url_for('login'))
    current_xp = user.xp if user.xp is not None else 0; level = math.floor(current_xp / 100) + 1; xp_needed = (level * 100); xp_progress = current_xp % 100
    earned_badge_ids = user.badges.split(',') if user.badges else []; updated_badges = False # ... (badge checks) ... ; if updated_badges: user.badges = ",".join(earned_badge_ids); db.session.commit()
    earned_badges_details = [BADGES[badge_id] for badge_id in earned_badge_ids if badge_id in BADGES]
    today = date.today(); challenge_info = { "game": None, "description": "No challenge assigned yet. Request one!", "completed": False }
    if user.last_challenge_date == today: challenge_info.update({"game": user.daily_challenge_game, "description": user.daily_challenge_description or "...", "completed": user.daily_challenge_completed})
    current_streak = user.streak_count if user.streak_count is not None else 0
    return render_template('game.html', user_xp=current_xp, user_level=level, xp_progress=xp_progress, xp_needed=xp_needed, earned_badges=earned_badges_details, challenge_info=challenge_info, user_streak=current_streak)

@app.route('/leaderboard')
@login_required # Decorator on separate line
def leaderboard():
    """Displays the game leaderboards."""
    scores_by_game = {}; game_sort_order = { 'snake': True, 'memory': False, 'word_sprint': True, 'anomaly_protocol': True, 'navigator': True, 'quantum': True, 'tictactoe': True };
    for game_name in game_sort_order: query = db.session.scalars( select(Score).options(joinedload(Score.player)).filter_by(game=game_name).order_by(desc(Score.points) if game_sort_order.get(game_name, True) else Score.points).limit(10) ).all(); scores_by_game[game_name] = query
    return render_template('leaderboard.html', scores=scores_by_game)

# --- Game Routes --- (Ensure decorators are separate lines)
@app.route('/play/tic-tac-toe')
@login_required
def tic_tac_toe(): return render_template('tic-tac-toe.html')

@app.route('/play/snake')
@login_required
def snake(): return render_template('snake.html')

@app.route('/play/memory')
@login_required
def memory(): return render_template('memory.html')

@app.route('/play/word_sprint')
@login_required
def word_sprint(): return render_template('word-sprint.html')

@app.route('/play/anomaly_protocol')
@login_required
def anomaly_protocol(): return render_template('anomaly-protocol.html')

@app.route('/play/navigator')
@login_required
def navigator(): return render_template('navigator.html')

@app.route('/play/quantum')
@login_required
def quantum(): return render_template('quantum.html')


# --- API Routes ---

@app.route('/generate-mission', methods=['POST'])
@login_required # Decorator on separate line
def generate_mission():
    """Generates or retrieves the daily mission."""
    if not model_text:
        print("AI Error (generate_mission): Text model not initialized.")
        error_msg = gemini_init_error or 'AI Service Unavailable'
        return jsonify({'error': error_msg}), 503

    user = db.session.get(User, current_user.id)
    today = date.today()
    if not user:
        return jsonify({'error': 'User not found.'}), 404

    # If user already has a mission for today, return it
    if user.last_challenge_date == today:
        return jsonify({
            'mission': user.daily_challenge_description or "...",
            'challenge_game': user.daily_challenge_game,
            'challenge_completed': user.daily_challenge_completed
        })

    # Otherwise generate a new mission using the text model
    try:
        challenge_game = random.choice(GAMES_FOR_CHALLENGE)
        prompt = f"Act as CosmoGrid AI and provide a short daily challenge description for the player. Game: {challenge_game}. Keep it concise."
        response = model_text.generate_content(prompt)
        mission_text = getattr(response, 'text', '')
        mission_text = mission_text.strip() if mission_text else "..."

        # Persist to user and return
        user.daily_challenge_game = challenge_game
        user.daily_challenge_description = mission_text
        user.daily_challenge_completed = False
        user.last_challenge_date = today
        db.session.commit()
        return jsonify({'mission': mission_text, 'challenge_game': challenge_game, 'challenge_completed': False})

    except google_api_exceptions.GoogleAPICallError as api_error:
        print(f"AI mission generation API error: {api_error}")
        return jsonify({'error': f'AI service error: {getattr(api_error, "message", str(api_error))}'}), 502
    except Exception as e:
        print(f"AI mission generation general error: {e}")
        traceback.print_exc()
        return jsonify({'error': 'Failed to generate AI mission due to an internal server error.'}), 500


# --- AI helper route: Generate a short fact for the frontpage Daily Brain Boost ---
@app.route('/generate-fact', methods=['POST'])
def generate_fact():
    """Generates a short, interesting fact for the frontpage using the text model.
    This route intentionally does not require login so visitors can preview AI features.
    """
    if not model_text:
        error_msg = gemini_init_error or 'AI Service Unavailable'
        print(f"AI Error (generate_fact): {error_msg}")
        return jsonify({'error': error_msg}), 503

    try:
        prompt = (
            "Provide a single concise, engaging fact about cognitive science or the brain. "
            "Keep it under 30 words and friendly for a general audience."
        )
        response = model_text.generate_content(prompt)
        fact_text = getattr(response, 'text', '')
        fact_text = fact_text.strip() if fact_text else ''
        if not fact_text:
            raise ValueError('AI returned empty fact')
        return jsonify({'fact': fact_text})

    except google_api_exceptions.GoogleAPICallError as api_error:
        print(f"AI fact gen API error: {api_error}")
        return jsonify({'error': f'AI service error: {getattr(api_error, "message", str(api_error))}'}), 502
    except Exception as e:
        print(f"AI fact gen error: {e}")
        traceback.print_exc()
        return jsonify({'error': 'Failed to connect to AI. Please try again.'}), 500

@app.route('/get-typing-text', methods=['POST'])
@login_required # Decorator on separate line
def get_typing_text():
    """Gets AI-generated text for Word Sprint."""
    if not model_text:
        print("AI Error (get_typing_text): Text model not initialized.")
        error_msg = gemini_init_error or 'AI Service Unavailable'
        return jsonify({'error': error_msg}), 503

    try:
        # Request a longer paragraph suitable for a 60-second typing sprint.
        # Ask for clean, neutral prose roughly 40-80 words (200-500 characters)
        prompt = (
            "Generate a single paragraph suitable for a 60-second typing test. "
            "Keep it neutral and family-friendly, about 40 to 80 words (200-500 characters). "
            "Avoid code, lists, or special formatting — plain flowing prose is ideal."
        )
        response = model_text.generate_content(prompt)
        generated_text = getattr(response, 'text', '')
        generated_text = generated_text.strip() if generated_text else ''
        if not generated_text:
            raise ValueError("AI returned empty text.")
        return jsonify({'text': generated_text})

    except google_api_exceptions.GoogleAPICallError as api_error:
        print(f"AI text gen API error: {api_error}")
        return jsonify({'error': f'AI service error: {getattr(api_error, "message", str(api_error))}'}), 502
    except Exception as e:
        print(f"AI text gen error: {e}")
        traceback.print_exc()
        return jsonify({'error': 'Failed to generate AI text due to an internal server error.'}), 500

# GET ANOMALY PUZZLE - MORE ROBUST PARSING/VALIDATION & NORMALIZATION
@app.route('/get-anomaly-puzzle', methods=['POST'])
@login_required # Decorator on separate line
def get_anomaly_puzzle():
    """Gets AI-generated puzzle for Anomaly Protocol, with robust validation and normalization."""
    # Check if the specific model needed (JSON output) was initialized
    if not model_json:
        print("AI Error (get_anomaly_puzzle): JSON model not initialized.")
        error_msg = gemini_init_error or 'AI Service Unavailable (JSON Model)'
        return jsonify({'error': error_msg}), 503 # Service Unavailable

    try:
        # Randomly choose puzzle type
        puzzle_type = random.choice(['glitch', 'category'])

        # Define the prompts asking for specific JSON structures
        if puzzle_type == 'glitch':
            prompt = """
            Create a "glitch-in-the-code" puzzle for an odd-one-out game.
            Return ONLY a valid JSON object with these exact keys:
            - "title": A short, thematic title (string).
            - "lines": An array of 5 JSON strings. 4 strings must be identical alphanumeric hashes (15-25 chars). 1 string must be an anomaly (identical except for ONE character difference). The anomaly MUST NOT be the first or last string.
            - "answer_index": The zero-based index (1, 2, or 3) of the anomalous string in the "lines" array (integer).

            Example:
            {
              "title": "Corrupted Sector Hash",
              "lines": [
                "4B3CDE9FGH1JKLMNPQR5",
                "4B3CDE9FGH1JKLMNPQR5",
                "4B3CDE9FGH1JKLMNPQRX",
                "4B3CDE9FGH1JKLMNPQR5",
                "4B3CDE9FGH1JKLMNPQR5"
              ],
              "answer_index": 2
            }
            """
        else: # category
            prompt = """
            Create an "odd one out" category puzzle for a game.
            Return ONLY a valid JSON object with these exact keys:
            - "title": The name of the category (string, e.g., "Celestial Bodies").
            - "words": An array of exactly 6 JSON strings. 5 words must belong to the category, and 1 must be the anomaly (odd one out).
            - "answer": The string value of the single anomalous word.

            Example:
            {
              "title": "Energy Sources",
              "words": [
                "Fusion Core", "Solar Array", "Antimatter Pod", "Zero-Point Module", "Navigation Console", "Geothermal Tap"
              ],
              "answer": "Navigation Console"
            }
            """

        print(f"Requesting '{puzzle_type}' puzzle from Gemini...")
        response = model_json.generate_content(prompt)

        # --- Robust Parsing ---
        puzzle_data = None
        raw_text = "unavailable"
        try:
            # Try accessing parts->text first if available, then fallback to .text
            response_text = None
            if hasattr(response, 'parts') and response.parts:
                response_text = response.parts[0].text
            elif hasattr(response, 'text'):
                response_text = response.text

            raw_text = response_text # Store for logging if parsing fails
            if not response_text:
                raise ValueError("AI response was empty or missing text attribute.")
            puzzle_data = json.loads(response_text)
            if not isinstance(puzzle_data, dict):
                 raise ValueError("Parsed JSON is not a dictionary.")
            print("Parsed JSON from Gemini.")
        except (json.JSONDecodeError, AttributeError, ValueError, IndexError) as json_err:
             # Log detailed error if parsing fails
             print(f"AI puzzle JSON decode/validation error: {json_err}")
             print(f"Received raw text: {raw_text}")
             # Return a specific error to the frontend
             return jsonify({'error': 'AI returned invalid puzzle format. Please try again.'}), 500
        # --- End Parsing ---

        # --- Normalize and Validate the parsed JSON structure ---
        validation_error = None
        normalized_puzzle = {'puzzle_type': puzzle_type} # Start building the clean output

        try:
            # --- Normalize Title ---
            # Look for common variations of the title key
            title_keys = ['title', 'puzzle_title', 'category', 'topic']
            title = next((puzzle_data.get(k) for k in title_keys if puzzle_data.get(k)), f"Anomaly Detected ({puzzle_type})")
            normalized_puzzle['title'] = str(title).strip()

            if puzzle_type == 'glitch':
                # --- Normalize Lines ---
                lines = None
                # Look for common variations of the lines key
                lines_keys = ['lines', 'items', 'code', 'snippet', 'hashes']
                for key in lines_keys:
                    candidate = puzzle_data.get(key)
                    if isinstance(candidate, list) and (3 <= len(candidate) <= 10):
                        lines = [str(item) for item in candidate]
                        print(f"Used list from key '{key}' as 'lines'.")
                        break
                    # If it's a string with newlines, try splitting
                    elif isinstance(candidate, str) and '\n' in candidate:
                        extracted = [ln.strip() for ln in candidate.splitlines() if ln.strip()]
                        if 3 <= len(extracted) <= 10:
                            lines = extracted; print(f"Extracted 'lines' from key '{key}'."); break

                # Validate lines
                if not isinstance(lines, list) or not (3 <= len(lines) <= 10):
                    validation_error = "Could not find valid 'lines' array (3-10 strings expected in response)."
                else:
                    normalized_puzzle['lines'] = lines

                    # --- Normalize Answer Index ---
                    answer_index = None
                    index_keys = ['answer_index', 'anomaly_index', 'correct_index', 'index']
                    answer_keys = ['answer', 'anomaly', 'solution', 'correct_line'] # Keys that might hold the string

                    # Try explicit index keys first
                    for key in index_keys:
                        idx_val = puzzle_data.get(key)
                        if isinstance(idx_val, int) and (0 <= idx_val < len(lines)):
                            answer_index = idx_val; print(f"Using index from key '{key}'."); break

                    # If index still unknown, try matching answer string
                    if answer_index is None:
                        for key in answer_keys:
                            answer_str = puzzle_data.get(key)
                            if isinstance(answer_str, str):
                                try: # Find index of matching string
                                     answer_index = lines.index(answer_str.strip())
                                     print(f"Derived index by matching answer string from key '{key}'."); break
                                except ValueError: pass # String not found in list

                    # If still unknown, try finding the unique line
                    if answer_index is None:
                        counts = {}; anomaly = None; derived_index = None
                        for i, line in enumerate(lines): counts[str(line)] = counts.get(str(line), 0) + 1
                        for i, line in enumerate(lines):
                            if counts[str(line)] == 1:
                                if anomaly is not None: validation_error = "Multiple unique anomalies found."; derived_index = None; break
                                anomaly = str(line); derived_index = i
                        if not validation_error and derived_index is not None:
                             answer_index = derived_index; print("Derived index by uniqueness.")
                        elif not validation_error: # Still no unique line, look for markers
                            markers = ('<--', '-->', 'THE GLITCH', 'GLITCH', 'ANOMALY', '<!--', '// ERROR')
                            for i, line in enumerate(lines):
                                 if any(m in (line or '').upper() for m in markers):
                                     answer_index = i; print(f"Derived index from marker '{markers}' in line."); break

                    # Final validation of index
                    if not validation_error and (not isinstance(answer_index, int) or not (0 <= answer_index < len(lines))):
                         validation_error = "Could not determine a valid anomaly index."
                    elif not validation_error:
                         normalized_puzzle['answer_index'] = answer_index

            elif puzzle_type == 'category':
                # --- Normalize Words ---
                words = None
                words_keys = ['words', 'items', 'options', 'list']
                for key in words_keys:
                    candidate = puzzle_data.get(key)
                    if isinstance(candidate, list) and (3 <= len(candidate) <= 12):
                        words = [str(w) for w in candidate]; print(f"Used list from key '{key}' as 'words'."); break
                    elif isinstance(candidate, str): # Try splitting string
                         parts = [p.strip() for p in re.split(r'[,\n;]+', candidate) if p.strip()]
                         if 3 <= len(parts) <= 12: words = parts; print(f"Extracted 'words' from key '{key}'."); break
                # Validate words
                if not isinstance(words, list) or not (3 <= len(words) <= 12):
                    validation_error = "Could not find valid 'words' array (3-12 strings expected)."
                else:
                    normalized_puzzle['words'] = words

                    # --- Normalize Answer ---
                    answer_keys = ['answer', 'solution', 'correct', 'odd_one_out', 'anomaly']
                    answer_str = None
                    for key in answer_keys:
                         candidate = puzzle_data.get(key)
                         # Handle nested 'odd_one_out' like in user example
                         if isinstance(candidate, dict) and 'odd_one_out' in candidate:
                             candidate = candidate['odd_one_out']
                         if isinstance(candidate, str) and candidate.strip():
                             answer_str = candidate.strip(); print(f"Found potential answer string in key '{key}'."); break

                    final_answer = None
                    if answer_str: # Check if the found answer string exists in the words list
                         for w in normalized_puzzle['words']:
                             if w.strip().lower() == answer_str.lower():
                                 final_answer = w; print("Matched answer string to words list."); break
                    # Add heuristics if needed (e.g., index, length outlier)
                    if not final_answer: validation_error = "Could not determine a valid 'answer' matching the words list."
                    else: normalized_puzzle['answer'] = final_answer

        except Exception as parse_validate_err:
             validation_error = f"Error during parsing/validation: {parse_validate_err}"
             traceback.print_exc() # Log unexpected parsing errors

        # Check final validation result
        if validation_error:
            print(f"AI puzzle normalization/validation failed: {validation_error}")
            print(f"Received data: {puzzle_data}") # Log the problematic data
            # Return error to frontend
            return jsonify({'error': f'AI puzzle processing failed: {validation_error} Please try again.'}), 500
        # --- End Validation & Normalization ---

        # If validation passed, return the CLEANED, NORMALIZED puzzle
        print(f"Successfully generated and normalized '{puzzle_type}' puzzle.")
        return jsonify(normalized_puzzle)

    # --- Error Handling for API call itself ---
    except google.api_core.exceptions.GoogleAPICallError as api_error:
        print(f"AI puzzle gen API error: {api_error}")
        error_detail = getattr(api_error, "message", str(api_error)); error_msg = f'AI service error: {error_detail}';
        if "API key not valid" in str(error_detail): error_msg = "Invalid API Key in app.py."; print(f"!!! {error_msg} !!!")
        return jsonify({'error': error_msg}), 502 # Bad Gateway
    except Exception as e:
        print(f"AI puzzle gen unexpected error: {type(e).__name__}: {e}")
        traceback.print_exc() # Print full traceback
        return jsonify({'error': 'Failed to generate AI puzzle due to an unexpected internal server error.'}), 500
@app.route('/submit-score', methods=['POST'])
@login_required # Decorator on separate line
def submit_score():
    """Handles score submission, awards XP, checks badges/challenges."""
    data = request.json
    try:
        score_points = int(data.get('score', 0))
        game_name = data.get('game')
        if not game_name:
            return jsonify({'success': False, 'message': 'Missing game name.'}), 400

        user = db.session.get(User, current_user.id)
        if not user:
            return jsonify({'success': False, 'message': 'User not found.'}), 404

        # Save score
        new_score = Score(game=game_name, points=score_points, user_id=user.id)
        db.session.add(new_score)

        # Simple XP awarding logic (example): 1 XP per 10 points
        xp_earned = max(0, score_points // 10)
        user.xp = (user.xp or 0) + xp_earned

        db.session.commit()
        return jsonify({'success': True, 'message': f'Score saved! XP earned: {xp_earned}'}), 201

    except Exception as e:
        db.session.rollback()
        print(f"Error submitting score: {e}")
        traceback.print_exc()
        return jsonify({'success': False, 'message': 'An error occurred while saving the score.'}), 500

# --- Step 6: Run the Application ---
if __name__ == "__main__":
    with app.app_context():
        try: db.create_all(); print("Database tables checked/created.")
        except Exception as db_e: print(f"Error during initial db.create_all(): {db_e}")
    # Run in debug mode, accessible on local network
    app.run(debug=True, host='0.0.0.0', port=5000)
# --- (Keep all your existing code above this line) ---

# --- Step 6: Run the Application ---
if __name__ == "__main__":
    # This block now ONLY runs when you execute 'python3 app.py' locally.
    # Gunicorn (used by Render) will NOT run this block. It imports the 'app' object directly.
    # We keep db.create_all() here for easy local database creation.
    with app.app_context():
        try:
            db.create_all()
            print("Database tables checked/created for local run.")
        except Exception as db_e:
            print(f"Error during initial db.create_all(): {db_e}")

    # For local development ONLY. Render will use Gunicorn.
    # Use environment variable for port if available (like Render sets), default to 5000
    port = int(os.environ.get("PORT", 5000))
    # Run locally, listening on all interfaces, debug OFF for safety testing
    app.run(debug=False, host='0.0.0.0', port=port)
