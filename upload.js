const express = require('express');
const router = express.Router();
const multer = require('multer');
const prisma = require('../lib/prisma');
const fs = require('fs');
const path = require('path');
const { requireAuth } = require('../utils/middleware');

const storageLocal = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', '..', 'uploads');
    if(!fs.existsSync(dir)) fs.mkdirSync(dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const name = Date.now() + '-' + file.originalname.replace(/\s+/g, '_');
    cb(null, name);
  }
});

const upload = multer({ storage: storageLocal, limits: { fileSize: 20 * 1024 * 1024 } });

router.post('/', requireAuth, upload.single('file'), async (req, res) => {
  try {
    const userId = req.userId;
    const file = req.file;
    const url = process.env.FILE_STORAGE_LOCAL ? `/uploads/${file.filename}` : null;
    const cv = await prisma.cVDocument.create({
      data: {
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        url,
        userId
      }
    });
    res.json({ ok: true, cv });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'upload failed' });
  }
});

module.exports = router;