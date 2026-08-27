const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');

// ─── SECURITY ───────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Too many form submissions. Please try again later.' }
});

// ─── DATA HELPERS ───────────────────────────
function readJSON(filename) {
  const filePath = path.join(DATA_DIR, filename);
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

function writeJSON(filename, data) {
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function generateId() {
  return crypto.randomBytes(8).toString('hex');
}

// ─── STATIC FILES ───────────────────────────
app.use(express.static(path.join(__dirname), {
  maxAge: '1h',
  etag: true,
  lastModified: true
}));
app.use('/admin', express.static(path.join(__dirname, 'public', 'admin')));

// ─── API: VEHICLES ──────────────────────────
app.get('/api/vehicles', (req, res) => {
  const vehicles = readJSON('vehicles.json');
  const { brand, type, fuel, year, minPrice, maxPrice, status, sort } = req.query;
  
  let result = [...vehicles];
  
  if (brand) result = result.filter(v => v.brand === brand);
  if (type) result = result.filter(v => v.type === type);
  if (fuel) result = result.filter(v => v.fuel === fuel);
  if (year) result = result.filter(v => v.year === parseInt(year));
  if (status) result = result.filter(v => v.status === status);
  if (minPrice) result = result.filter(v => v.price >= parseInt(minPrice));
  if (maxPrice) result = result.filter(v => v.price <= parseInt(maxPrice));
  
  // Sorting
  if (sort === 'price-asc') result.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') result.sort((a, b) => b.price - a.price);
  else if (sort === 'year-desc') result.sort((a, b) => b.year - a.year);
  else if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name));
  
  res.json({ vehicles: result, total: result.length });
});

app.get('/api/vehicles/:id', (req, res) => {
  const vehicles = readJSON('vehicles.json');
  const vehicle = vehicles.find(v => v.id === req.params.id);
  if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
  res.json(vehicle);
});

app.post('/api/vehicles', apiLimiter, (req, res) => {
  const vehicles = readJSON('vehicles.json');
  const newVehicle = {
    id: 'v' + generateId(),
    ...req.body,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  vehicles.push(newVehicle);
  writeJSON('vehicles.json', vehicles);
  res.status(201).json(newVehicle);
});

app.put('/api/vehicles/:id', apiLimiter, (req, res) => {
  const vehicles = readJSON('vehicles.json');
  const idx = vehicles.findIndex(v => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Vehicle not found' });
  
  vehicles[idx] = {
    ...vehicles[idx],
    ...req.body,
    id: vehicles[idx].id,
    updatedAt: new Date().toISOString()
  };
  writeJSON('vehicles.json', vehicles);
  res.json(vehicles[idx]);
});

app.delete('/api/vehicles/:id', apiLimiter, (req, res) => {
  let vehicles = readJSON('vehicles.json');
  const idx = vehicles.findIndex(v => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Vehicle not found' });
  
  vehicles.splice(idx, 1);
  writeJSON('vehicles.json', vehicles);
  res.json({ success: true });
});

// ─── API: TESTIMONIALS ──────────────────────
app.get('/api/testimonials', (req, res) => {
  const testimonials = readJSON('testimonials.json');
  res.json({ testimonials });
});

app.post('/api/testimonials', apiLimiter, (req, res) => {
  const testimonials = readJSON('testimonials.json');
  const newTestimonial = {
    id: 't' + generateId(),
    ...req.body,
    createdAt: new Date().toISOString()
  };
  testimonials.push(newTestimonial);
  writeJSON('testimonials.json', testimonials);
  res.status(201).json(newTestimonial);
});

app.put('/api/testimonials/:id', apiLimiter, (req, res) => {
  const testimonials = readJSON('testimonials.json');
  const idx = testimonials.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Testimonial not found' });
  
  testimonials[idx] = { ...testimonials[idx], ...req.body, id: testimonials[idx].id };
  writeJSON('testimonials.json', testimonials);
  res.json(testimonials[idx]);
});

app.delete('/api/testimonials/:id', apiLimiter, (req, res) => {
  let testimonials = readJSON('testimonials.json');
  const idx = testimonials.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Testimonial not found' });
  
  testimonials.splice(idx, 1);
  writeJSON('testimonials.json', testimonials);
  res.json({ success: true });
});

// ─── API: CONTACT / LEADS ───────────────────
app.post('/api/contact', formLimiter, (req, res) => {
  const { firstName, lastName, email, phone, vehicle, message } = req.body;
  
  // Validation
  if (!firstName || !lastName || !email) {
    return res.status(400).json({ error: 'First name, last name, and email are required.' });
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }
  
  const leads = readJSON('leads.json');
  const newLead = {
    id: 'l' + generateId(),
    type: 'contact',
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim(),
    phone: phone ? phone.trim() : null,
    vehicle: vehicle || null,
    message: message ? message.trim() : null,
    status: 'new',
    createdAt: new Date().toISOString()
  };
  
  leads.push(newLead);
  writeJSON('leads.json', leads);
  
  res.json({ success: true, message: 'Inquiry received. We\'ll respond within 24 hours.' });
});

app.post('/api/inquiry', formLimiter, (req, res) => {
  const { name, email, date, notes } = req.body;
  
  if (!name || !email || !date) {
    return res.status(400).json({ error: 'Name, email, and date are required.' });
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }
  
  const leads = readJSON('leads.json');
  const newLead = {
    id: 'l' + generateId(),
    type: 'appointment',
    name: name.trim(),
    email: email.trim(),
    date: date,
    notes: notes ? notes.trim() : null,
    status: 'new',
    createdAt: new Date().toISOString()
  };
  
  leads.push(newLead);
  writeJSON('leads.json', leads);
  
  res.json({ success: true, message: 'Appointment request received. Our concierge will confirm shortly.' });
});

// ─── API: LEADS MANAGEMENT ──────────────────
app.get('/api/leads', apiLimiter, (req, res) => {
  const leads = readJSON('leads.json');
  const { status, type } = req.query;
  
  let result = [...leads];
  if (status) result = result.filter(l => l.status === status);
  if (type) result = result.filter(l => l.type === type);
  
  // Sort by newest first
  result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  
  res.json({ leads: result, total: result.length });
});

app.put('/api/leads/:id', apiLimiter, (req, res) => {
  const leads = readJSON('leads.json');
  const idx = leads.findIndex(l => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Lead not found' });
  
  leads[idx] = { ...leads[idx], ...req.body, id: leads[idx].id };
  writeJSON('leads.json', leads);
  res.json(leads[idx]);
});

app.delete('/api/leads/:id', apiLimiter, (req, res) => {
  let leads = readJSON('leads.json');
  const idx = leads.findIndex(l => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Lead not found' });
  
  leads.splice(idx, 1);
  writeJSON('leads.json', leads);
  res.json({ success: true });
});

// ─── API: DASHBOARD STATS ───────────────────
app.get('/api/stats', apiLimiter, (req, res) => {
  const vehicles = readJSON('vehicles.json');
  const leads = readJSON('leads.json');
  const testimonials = readJSON('testimonials.json');
  
  res.json({
    vehicles: {
      total: vehicles.length,
      available: vehicles.filter(v => v.status === 'available').length,
      reserved: vehicles.filter(v => v.status === 'reserved').length,
      sold: vehicles.filter(v => v.status === 'sold').length,
    },
    leads: {
      total: leads.length,
      new: leads.filter(l => l.status === 'new').length,
      contacted: leads.filter(l => l.status === 'contacted').length,
      converted: leads.filter(l => l.status === 'converted').length,
    },
    testimonials: {
      total: testimonials.length,
      featured: testimonials.filter(t => t.featured).length,
    }
  });
});

// ─── SPA FALLBACK ───────────────────────────
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ─── START SERVER ───────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  🚀 AURUM Motors Server`);
  console.log(`  ─────────────────────`);
  console.log(`  Site:    http://localhost:${PORT}`);
  console.log(`  Admin:   http://localhost:${PORT}/admin/`);
  console.log(`  API:     http://localhost:${PORT}/api/vehicles`);
  console.log(`  ─────────────────────\n`);
});