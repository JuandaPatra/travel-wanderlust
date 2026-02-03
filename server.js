const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'trips.json');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Helper: Read Data
const readData = () => {
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, '[]');
        return [];
    }
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error("Error reading data:", err);
        return [];
    }
};

// Helper: Write Data
const writeData = (data) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error("Error writing data:", err);
    }
};

// Routes

// Get all trips
app.get('/api/trips', (req, res) => {
    const trips = readData();
    res.json(trips);
});

// Get specific trip
app.get('/api/trips/:id', (req, res) => {
    const trips = readData();
    const trip = trips.find(t => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    res.json(trip);
});

// Create new trip
app.post('/api/trips', (req, res) => {
    const { destination, startDate, endDate, timezone } = req.body;
    
    if (!destination || !startDate || !endDate) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = [];
    
    // Generate days array
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        days.push({
            date: d.toISOString().split('T')[0],
            activities: []
        });
    }

    const newTrip = {
        id: uuidv4(),
        destination,
        startDate,
        endDate,
        timezone: timezone || 'UTC', // Default or from client
        days
    };

    const trips = readData();
    trips.push(newTrip);
    writeData(trips);

    res.status(201).json(newTrip);
});

// Update trip (e.g. adding activities, reordering)
app.put('/api/trips/:id', (req, res) => {
    const { id } = req.params;
    const updatedData = req.body;
    
    const trips = readData();
    const index = trips.findIndex(t => t.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Trip not found' });
    }

    // Merge/Overwrite
    trips[index] = { ...trips[index], ...updatedData };
    writeData(trips);

    res.json(trips[index]);
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
