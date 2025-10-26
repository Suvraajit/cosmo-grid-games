document.addEventListener('DOMContentLoaded', () => {
    const missionButton = document.getElementById('request-mission-btn');
    const missionTextElement = document.getElementById('mission-text');
    // Find the status element *if it exists* when the page loads
    const initialMissionStatusElement = document.getElementById('mission-status'); 

    // Function to update the mission display - Handles creating/updating status
    function updateMissionDisplay(missionData) {
        if (!missionTextElement) return; // Exit if element doesn't exist

        missionTextElement.textContent = missionData.mission || 'Error retrieving directive.';

        // --- Find or Create the Status Element ---
        let statusEl = document.getElementById('mission-status'); // Try to find it again
        const missionContentDiv = document.getElementById('mission-content');

        if (missionData.challenge_game) { // Only show status if a challenge is assigned
             if (!statusEl && missionContentDiv) { // Create status paragraph if it doesn't exist yet
                 statusEl = document.createElement('p');
                 statusEl.id = 'mission-status';
                 statusEl.classList.add('mission-status');
                 missionContentDiv.appendChild(statusEl); // Append inside the content div
             }
             
             // --- Update Status Text and Styling ---
             if (statusEl) { // Ensure statusEl exists before updating
                 statusEl.classList.remove('completed', 'pending'); // Clear old classes

                 if (missionData.challenge_completed) {
                     statusEl.innerHTML = `Status: <strong class="status-completed">Directive Complete!</strong> (+50 XP Bonus Awarded)`;
                     statusEl.classList.add('completed');
                     if (missionButton) { // Check if button exists before disabling
                        missionButton.disabled = true; 
                        missionButton.textContent = "Orders Fulfilled";
                        missionButton.title = "New directive available tomorrow";
                     }

                 } else {
                     statusEl.innerHTML = `Status: <strong class="status-pending">Pending Execution...</strong>`;
                     statusEl.classList.add('pending');
                      if (missionButton) { // Check if button exists before disabling
                        missionButton.disabled = true; 
                        missionButton.textContent = "View Today's Orders";
                        missionButton.title = "New directive available tomorrow";
                      }
                 }
            } else {
                 console.error("Could not find or create mission status element.");
            }
        } else if (statusEl) {
             statusEl.remove(); // Remove status if no challenge game exists (e.g., initial button click before assignment)
        }
    }


    // Event listener for the button
    if (missionButton) {
        // --- Initialize Button State based on initial HTML ---
        // If the button is initially disabled, it means a challenge was loaded server-side.
        const needsInitialFetch = !missionButton.disabled; 
        
        missionButton.addEventListener('click', async () => {
            // Only fetch if needed (i.e., button wasn't disabled on load)
            // Or if something went wrong and it's re-enabled
            
            missionTextElement.textContent = 'Receiving new orders...';
             // Try to find the status element again, might exist now
            let statusEl = document.getElementById('mission-status'); 
            if (statusEl) statusEl.textContent = ''; // Clear status while loading
            missionButton.disabled = true; // Disable while fetching

            try {
                const response = await fetch('/generate-mission', { method: 'POST' });
                const data = await response.json();

                if (data.error) {
                    missionTextElement.textContent = `Error: ${data.error}`;
                     // Re-enable button only on error IF no challenge is active
                     if (!data.challenge_game) {
                         missionButton.disabled = false;
                         missionButton.textContent = "Request New Orders";
                         missionButton.title = "";
                     }
                } else {
                    updateMissionDisplay(data); // Update display with new/existing data
                }

            } catch (error) {
                console.error('Error fetching mission:', error);
                missionTextElement.textContent = 'Failed to connect to the AI Game Master. Please try again later.';
                 // Re-enable button only on network error IF no challenge is active
                 let currentStatusEl = document.getElementById('mission-status'); // Check again
                 if(!currentStatusEl) {
                    missionButton.disabled = false;
                    missionButton.textContent = "Request New Orders";
                    missionButton.title = "";
                 }
            }
        });

        // If the page loaded WITH a challenge, updateMissionDisplay might need 
        // to run once just to ensure the button state is correct if JS modifies it later.
        // However, the Jinja template should handle the initial state correctly.
        
    } else {
        console.warn("Mission request button not found.");
    }

    // Optional: If status element exists on load, ensure button state matches
    if(initialMissionStatusElement && missionButton) {
        missionButton.disabled = true;
        missionButton.title = "New directive available tomorrow";
        if (initialMissionStatusElement.classList.contains('completed')) {
             missionButton.textContent = "Orders Fulfilled";
        } else {
             missionButton.textContent = "View Today's Orders";
        }
    }

});

