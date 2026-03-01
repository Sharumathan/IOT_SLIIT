let tempChart, humChart, smokeChart;
let historyInterval;

// Initialize charts
function initCharts() {
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = 'Inter';

    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                mode: 'index',
                intersect: false,
                backgroundColor: '#1e293b',
                titleColor: '#f8fafc',
                bodyColor: '#f8fafc',
                borderColor: '#334155',
                borderWidth: 1
            }
        },
        scales: {
            x: {
                grid: { color: '#334155', drawBorder: false },
                ticks: { maxTicksLimit: 10 }
            },
            y: {
                grid: { color: '#334155', drawBorder: false },
                beginAtZero: false
            }
        },
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        elements: {
            point: { radius: 0, hitRadius: 10, hoverRadius: 4 }
        }
    };

    const createGradient = (ctx, colorStr) => {
        const gradient = ctx.createLinearGradient(0, 0, 0, 250);
        gradient.addColorStop(0, `rgba(${colorStr}, 0.5)`);
        gradient.addColorStop(1, `rgba(${colorStr}, 0.0)`);
        return gradient;
    };

    const tempCtx = document.getElementById('tempChart').getContext('2d');
    tempChart = new Chart(tempCtx, {
        type: 'line',
        data: {
            labels: [], datasets: [{
                label: 'Temperature °C',
                data: [],
                borderColor: '#ef4444',
                backgroundColor: createGradient(tempCtx, '239, 68, 68'),
                borderWidth: 2,
                tension: 0.4,
                fill: true
            }]
        },
        options: commonOptions
    });

    const humCtx = document.getElementById('humChart').getContext('2d');
    humChart = new Chart(humCtx, {
        type: 'line',
        data: {
            labels: [], datasets: [{
                label: 'Humidity %',
                data: [],
                borderColor: '#3b82f6',
                backgroundColor: createGradient(humCtx, '59, 130, 246'),
                borderWidth: 2,
                tension: 0.4,
                fill: true
            }]
        },
        options: commonOptions
    });

    const smokeCtx = document.getElementById('smokeChart').getContext('2d');
    // Using beginAtZero for smoke since it's an absolute reading usually starting low
    const smokeOpts = JSON.parse(JSON.stringify(commonOptions));
    smokeOpts.scales.y.beginAtZero = true;

    smokeChart = new Chart(smokeCtx, {
        type: 'line',
        data: {
            labels: [], datasets: [{
                label: 'Smoke Level',
                data: [],
                borderColor: '#f59e0b',
                backgroundColor: createGradient(smokeCtx, '245, 158, 11'),
                borderWidth: 2,
                tension: 0.4,
                fill: true
            }]
        },
        options: smokeOpts
    });
}

function updateCards(latestData) {
    if (!latestData) return;

    const temp = latestData.temperature;
    const hum = latestData.humidity;
    const smoke = latestData.smoke;

    document.getElementById('current-temp').innerText = temp.toFixed(1);
    document.getElementById('current-hum').innerText = hum.toFixed(1);
    document.getElementById('current-smoke').innerText = smoke;
    document.getElementById('last-update-time').innerText = new Date(latestData.timestamp * 1000).toLocaleTimeString();

    // Creative Insights
    const tempInsight = document.getElementById('temp-insight');
    if (temp > 35) {
        tempInsight.innerText = "High heat alert";
        tempInsight.className = "insight danger";
    } else if (temp > 28) {
        tempInsight.innerText = "Warm conditions";
        tempInsight.className = "insight warning";
    } else {
        tempInsight.innerText = "Comfortable temperature";
        tempInsight.className = "insight normal";
    }

    const humInsight = document.getElementById('hum-insight');
    if (hum > 75) {
        humInsight.innerText = "High mold risk";
        humInsight.className = "insight danger";
    } else if (hum < 30) {
        humInsight.innerText = "Dry air";
        humInsight.className = "insight warning";
    } else {
        humInsight.innerText = "Optimal humidity";
        humInsight.className = "insight normal";
    }

    const smokeInsight = document.getElementById('smoke-insight');
    // Assuming smoke raw value standard calibration (might vary by user sensor)
    if (smoke > 2000) {
        smokeInsight.innerText = "Critical: High smoke/gas detected!";
        smokeInsight.className = "insight danger";
    } else if (smoke > 1000) {
        smokeInsight.innerText = "Warning: Elevated levels";
        smokeInsight.className = "insight warning";
    } else {
        smokeInsight.innerText = "Air quality clean";
        smokeInsight.className = "insight normal";
    }
}

async function loadData(minutes = 'all') {
    try {
        let url = '/history';
        if (minutes !== 'all') {
            url += `?last_minutes=${minutes}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        if (data && data.length > 0) {
            document.getElementById('status-text').innerText = "System Online";
            document.querySelector('.status-dot').style.backgroundColor = 'var(--success-color)';
            document.querySelector('.status-dot').style.boxShadow = '0 0 10px var(--success-color)';
        } else {
            document.getElementById('status-text').innerText = "Waiting for data...";
            document.querySelector('.status-dot').style.backgroundColor = 'var(--warning-color)';
            document.querySelector('.status-dot').style.boxShadow = '0 0 10px var(--warning-color)';
            return;
        }

        const labels = [];
        const tempData = [];
        const humData = [];
        const smokeData = [];

        // Formatting timestamps for labels
        data.forEach(row => {
            // row format from backend: [timestamp, temperature, humidity, smoke] or dict 
            // the old backend returned an array: [timestamp, temperature, humidity, smoke] for row
            const timeStr = new Date(row[0] * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            labels.push(timeStr);
            tempData.push(row[1]);
            humData.push(row[2]);
            smokeData.push(row[3]);
        });

        tempChart.data.labels = labels;
        tempChart.data.datasets[0].data = tempData;
        tempChart.update();

        humChart.data.labels = labels;
        humChart.data.datasets[0].data = humData;
        humChart.update();

        smokeChart.data.labels = labels;
        smokeChart.data.datasets[0].data = smokeData;
        smokeChart.update();

        // Update cards with latest reading
        const latest = data[data.length - 1];
        updateCards({
            timestamp: latest[0],
            temperature: latest[1],
            humidity: latest[2],
            smoke: latest[3]
        });

    } catch (err) {
        console.error("Error fetching data:", err);
        document.getElementById('status-text').innerText = "Connection Error";
        document.querySelector('.status-dot').style.backgroundColor = 'var(--danger-color)';
        document.querySelector('.status-dot').style.boxShadow = '0 0 10px var(--danger-color)';
    }
}

// Event listeners for filters
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');

        const minutes = e.target.dataset.minutes;
        loadData(minutes);

        // Update polling to preserve filter
        clearInterval(historyInterval);
        historyInterval = setInterval(() => loadData(minutes), 15000);
    });
});

// Init
window.onload = () => {
    initCharts();
    loadData('all');
    // Poll every 15 seconds as ESP32 sends data every 15s
    historyInterval = setInterval(() => loadData('all'), 15000);
};
