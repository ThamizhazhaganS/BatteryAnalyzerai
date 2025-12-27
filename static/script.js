document.addEventListener('DOMContentLoaded', () => {
    // Inputs
    const appSelect = document.getElementById('app-select');
    const durationSlider = document.getElementById('duration-slider');
    const brightnessSlider = document.getElementById('brightness-slider');
    const bgSlider = document.getElementById('bg-slider');

    // Display Values
    const durationVal = document.getElementById('duration-val');
    const brightnessVal = document.getElementById('brightness-val');
    const bgVal = document.getElementById('bg-val');

    // Result Elements
    const circle = document.querySelector('.progress-ring__circle');
    const radius = circle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    const resultSpan = document.getElementById('drain-result');
    const predictionMsg = document.getElementById('prediction-msg');

    // Setup Circle
    circle.style.strokeDasharray = `${circumference} ${circumference}`;
    circle.style.strokeDashoffset = circumference;

    function setProgress(percent) {
        // Cap percent at 100 for visual
        const visualPercent = Math.min(percent, 100);
        const offset = circumference - (visualPercent / 100) * circumference;
        circle.style.strokeDashoffset = offset;

        // Color Change based on severity
        if (percent > 15) {
            circle.style.stroke = '#ff0055'; // Danger (High Drain)
        } else if (percent > 8) {
            circle.style.stroke = '#ffaa00'; // Warning
        } else {
            circle.style.stroke = '#00ff88'; // Good
        }
    }

    // Update Label Helpers
    function updateLabels() {
        durationVal.textContent = `${durationSlider.value} min`;
        brightnessVal.textContent = `${brightnessSlider.value}%`;

        const bg = parseInt(bgSlider.value);
        let bgText = "Low";
        if (bg > 3) bgText = "Medium";
        if (bg > 7) bgText = "High";
        bgVal.textContent = bgText;
    }

    // --- REALTIME STATS ---
    async function updateBatteryStats() {
        try {
            const response = await fetch('/api/stats');
            const data = await response.json();

            // Battery Level
            document.getElementById('battery-percentage').textContent = `${data.current_battery}%`;
            document.getElementById('battery-level-bar').style.width = `${data.current_battery}%`;

            // Time Remaining & Shutdown Prediction
            const timeElem = document.getElementById('time-remaining');
            const subLabel = document.querySelector('.status-info .sub-label');

            if (data.plugged) {
                // Charging Status Logic
                const chargingStatus = data.charging_status || "Charging";
                timeElem.textContent = chargingStatus;

                // Dynamic Sub-label
                const status = chargingStatus.toLowerCase();
                let subText = "Power Source: AC Adapter";

                if (status.includes('fast') || status.includes('super')) {
                    subText = "⚡ High-Speed Power Delivery";
                    timeElem.style.color = "#00ccff"; // Cyan for Fast
                } else if (status.includes('slow')) {
                    subText = "USB / Low Power Source";
                    timeElem.style.color = "#ffaa00"; // Orange for Slow
                } else {
                    timeElem.style.color = "#00ff88"; // Standard Green
                }

                subLabel.textContent = subText;
                document.getElementById('battery-level-bar').style.background = 'linear-gradient(90deg, #00ff88, #ffffff)';
                document.getElementById('shutdown-visual-container').classList.add('hidden');

            } else if (data.estimated_time_left_hours == -2) {
                // Format Hours/Mins
                const hours = Math.floor(data.estimated_time_left_hours);
                const mins = Math.round((data.estimated_time_left_hours - hours) * 60);

                if (data.is_fallback) {
                    timeElem.textContent = `~${hours}h ${mins}m`;
                    subLabel.textContent = "Estimated (AI Fallback)";
                } else {
                    timeElem.textContent = `${hours}h ${mins}m`;
                    subLabel.textContent = "Based on current usage";
                }

                // Calculate Death Time
                const now = new Date();
                const deathTime = new Date(now.getTime() + (data.estimated_time_left_hours * 60 * 60 * 1000));
                const deathTimeStr = deathTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                subLabel.innerHTML += `<br>Projected Shutdown: <span style="color:#ff0055; font-weight:bold;">${deathTimeStr}</span>`;

                // Show and Draw Visualization
                document.getElementById('shutdown-visual-container').classList.remove('hidden');
                drawClock(data.estimated_time_left_hours);
                document.getElementById('end-time-display').textContent = deathTimeStr;

            } else if (data.estimated_time_left_hours > 0) {
                // Format Hours/Mins
                const hours = Math.floor(data.estimated_time_left_hours);
                const mins = Math.round((data.estimated_time_left_hours - hours) * 60);

                if (data.is_fallback) {
                    timeElem.textContent = `~${hours}h ${mins}m`;
                    subLabel.textContent = "Estimated (AI Fallback)";
                } else {
                    timeElem.textContent = `${hours}h ${mins}m`;
                    subLabel.textContent = "Based on current usage";
                }

                // Calculate Death Time
                const now = new Date();
                const deathTime = new Date(now.getTime() + (data.estimated_time_left_hours * 60 * 60 * 1000));
                const deathTimeStr = deathTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                subLabel.innerHTML += `<br>Projected Shutdown: <span style="color:#ff0055; font-weight:bold;">${deathTimeStr}</span>`;

                // Show and Draw Visualization
                document.getElementById('shutdown-visual-container').classList.remove('hidden');
                drawClock(data.estimated_time_left_hours);
                document.getElementById('end-time-display').textContent = deathTimeStr;

            } else {
                timeElem.textContent = "Calculating...";
                subLabel.textContent = "Analyzing usage patterns...";
                document.getElementById('shutdown-visual-container').classList.add('hidden');
            }

            // Update sliders default if first run
            // currentChargeSlider.value = data.current_battery; 
            // updateChargeLabels();

        } catch (e) {
            console.error("Stats error", e);
        }
    }

    // Clock Visualization
    function drawClock(hoursLeft) {
        const canvas = document.getElementById('shutdown-clock');
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        const cx = width / 2;
        const cy = height / 2;
        const r = width / 2 - 10;

        ctx.clearRect(0, 0, width, height);

        // Draw Face
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, 2 * Math.PI);
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Current Time
        const now = new Date();
        const currentHour = now.getHours() % 12;
        const currentMin = now.getMinutes();
        const startRad = ((currentHour + currentMin / 60) / 12) * 2 * Math.PI - Math.PI / 2;

        // Duration Arc (capped at 12h for visual simplicity)
        const durationHours = Math.min(hoursLeft, 12);
        const endRad = startRad + (durationHours / 12) * 2 * Math.PI;

        // Draw Usage Arc
        ctx.beginPath();
        ctx.arc(cx, cy, r, startRad, endRad);
        ctx.strokeStyle = hoursLeft < 1 ? '#ff0055' : '#00ff88'; // Red if critical
        ctx.lineWidth = 8;
        ctx.stroke();

        // Draw Current Time Hand/Dot
        const handR = r - 15;
        const hx = cx + Math.cos(startRad) * handR;
        const hy = cy + Math.sin(startRad) * handR;

        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Draw End Icon (X)
        const endX = cx + Math.cos(endRad) * r;
        const endY = cy + Math.sin(endRad) * r;

        ctx.beginPath();
        ctx.arc(endX, endY, 4, 0, 2 * Math.PI);
        ctx.fillStyle = '#ff0055';
        ctx.fill();

        // Center Text
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px Outfit';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(Math.round(hoursLeft) + "h", cx, cy);
    }

    // Poll stats every 30 seconds
    updateBatteryStats();
    setInterval(updateBatteryStats, 30000);

    // --- TAB LOGIC ---
    const tabs = document.querySelectorAll('.tab-btn');
    const contents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active
            tabs.forEach(t => t.classList.remove('active'));
            contents.forEach(c => c.classList.remove('active'));

            // Add active
            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');

            // Update Title
            const title = document.getElementById('result-title');
            if (tab.dataset.tab === 'charge-tab') {
                title.textContent = 'Charge Prediction';
                document.getElementById('drain-result-container').classList.add('hidden');
                document.getElementById('charge-result-container').classList.remove('hidden');
            } else {
                title.textContent = 'Drain Prediction';
                document.getElementById('drain-result-container').classList.remove('hidden');
                document.getElementById('charge-result-container').classList.add('hidden');
            }
        });
    });

    // --- CHARGE LOGIC ---
    const currentChargeSlider = document.getElementById('current-charge-slider');
    const targetChargeSlider = document.getElementById('target-charge-slider');
    const chargerOptions = document.querySelectorAll('.charger-option');
    let selectedWattage = 20;

    // Charger selection
    chargerOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            chargerOptions.forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
            selectedWattage = parseInt(opt.dataset.watts);
        });
    });

    // Label updates for charge
    function updateChargeLabels() {
        document.getElementById('current-charge-val').textContent = `${currentChargeSlider.value}%`;
        document.getElementById('target-charge-val').textContent = `${targetChargeSlider.value}%`;
    }
    currentChargeSlider.addEventListener('input', updateChargeLabels);
    targetChargeSlider.addEventListener('input', updateChargeLabels);

    async function getChargePrediction() {
        predictionMsg.textContent = "Calculating charge curve...";
        const circle = document.querySelector('.progress-ring__circle');

        try {
            const payload = {
                current_pct: currentChargeSlider.value,
                target_pct: targetChargeSlider.value,
                wattage: selectedWattage
            };

            const response = await fetch('/api/charge', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();

            // Update Result
            document.getElementById('charge-result').textContent = formatTime(data.time_minutes);
            predictionMsg.textContent = data.message;

            // Visual: Blue for charging
            circle.style.stroke = '#00ccff';
            // Set ring to target percentage just for visual effect
            const target = parseInt(targetChargeSlider.value);
            const radius = circle.r.baseVal.value;
            const circumference = radius * 2 * Math.PI;
            const offset = circumference - (target / 100) * circumference;
            circle.style.strokeDashoffset = offset;

        } catch (e) {
            console.error(e);
            predictionMsg.textContent = "Error calculating charge.";
        }
    }

    document.getElementById('charge-btn').addEventListener('click', getChargePrediction);

    function formatTime(mins) {
        if (mins < 60) return `${mins}m`;
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return `${h}h ${m}m`;
    }

    [durationSlider, brightnessSlider, bgSlider].forEach(input => {
        input.addEventListener('input', updateLabels);
    });

    // Prediction Logic
    async function getPrediction() {
        // Show loading state?
        predictionMsg.textContent = "Analyzing...";

        const payload = {
            app: appSelect.value,
            duration: parseInt(durationSlider.value),
            brightness: parseInt(brightnessSlider.value),
            background: parseInt(bgSlider.value)
        };

        try {
            const response = await fetch('/api/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            // Animate Numbers
            resultSpan.textContent = `${data.predicted_drain}%`;
            setProgress(data.predicted_drain);
            predictionMsg.textContent = data.message;

        } catch (error) {
            console.error('Error fetching prediction:', error);
            predictionMsg.textContent = "Error connecting to AI model.";
        }
    }

    document.getElementById('predict-btn').addEventListener('click', getPrediction);

    // Initial load
    updateLabels();
    // Do an initial prediction check
    // getPrediction(); 
});
