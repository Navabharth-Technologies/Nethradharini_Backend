const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const { sql, getPool } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads', 'videos');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`;
    cb(null, safeName);
  },
});

const upload = multer({ storage });

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await getPool();
    res.json({ ok: true, database: process.env.DB_NAME || 'Nethradharini_App' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get all active videos in display order
app.get('/api/videos', async (_req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query(
        'SELECT Id, Title, Category, FileName, FileUrl, NormalizedVolume, DisplayOrder, CreatedAt FROM dbo.Videos WHERE IsActive = 1 ORDER BY DisplayOrder ASC, Id ASC'
      );
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload a video file and store metadata in MS SQL Server
app.post('/api/videos/upload', upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file uploaded' });
    }
    const title = req.body.title || req.file.originalname.replace(/\.[^/.]+$/, '');
    const category = req.body.category || 'HOSPITAL';
    const normalizedVolume = parseFloat(req.body.normalizedVolume || '1.0');
    const fileUrl = `/uploads/videos/${req.file.filename}`;

    const pool = await getPool();
    const result = await pool
      .request()
      .input('Title', sql.NVarChar(255), title)
      .input('Category', sql.NVarChar(100), category)
      .input('FileName', sql.NVarChar(255), req.file.filename)
      .input('FileUrl', sql.NVarChar(1000), fileUrl)
      .input('NormalizedVolume', sql.Float, normalizedVolume)
      .query(`
        INSERT INTO dbo.Videos (Title, Category, FileName, FileUrl, NormalizedVolume)
        OUTPUT INSERTED.*
        VALUES (@Title, @Category, @FileName, @FileUrl, @NormalizedVolume)
      `);

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a video by URL
app.post('/api/videos', async (req, res) => {
  try {
    const { title, category = 'HOSPITAL', fileUrl, normalizedVolume = 1.0 } = req.body;
    if (!title || !fileUrl) {
      return res.status(400).json({ error: 'title and fileUrl are required' });
    }
    const pool = await getPool();
    const result = await pool
      .request()
      .input('Title', sql.NVarChar(255), title)
      .input('Category', sql.NVarChar(100), category)
      .input('FileUrl', sql.NVarChar(1000), fileUrl)
      .input('NormalizedVolume', sql.Float, normalizedVolume)
      .query(`
        INSERT INTO dbo.Videos (Title, Category, FileUrl, NormalizedVolume)
        OUTPUT INSERTED.*
        VALUES (@Title, @Category, @FileUrl, @NormalizedVolume)
      `);

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a video
app.delete('/api/videos/:id', async (req, res) => {
  try {
    const pool = await getPool();
    await pool
      .request()
      .input('Id', sql.Int, parseInt(req.params.id, 10))
      .query('UPDATE dbo.Videos SET IsActive = 0 WHERE Id = @Id');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Nethradharini Backend running on http://localhost:${PORT}`);
  getPool().catch((err) => {
    console.error('Initial MS SQL connection error:', err.message);
  });
});
