const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const fetch = require('node-fetch');
const { requireAuth } = require('../utils/middleware');
const fs = require('fs');
const path = require('path');

// trigger analysis
router.post('/run/:cvId', requireAuth, async (req, res) => {
  try {
    const { cvId } = req.params;
    const cv = await prisma.cVDocument.findUnique({ where: { id: cvId } });
    if(!cv) return res.status(404).json({ error: 'cv not found' });

    const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
    const filePath = path.join(uploadsDir, cv.filename);
    let text = `CV file: ${cv.originalName}\n(placeholder - integrate pdf parsing for full extraction)`;

    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      if (stats.size < 5 * 1024 * 1024) {
        try {
          const content = fs.readFileSync(filePath, 'utf8');
          text = content.slice(0, 20000);
        } catch (e) {
          // binary file like PDF - keep placeholder
        }
      }
    }

    const openaiKey = process.env.OPENAI_API_KEY;
    if(!openaiKey) return res.status(500).json({ error: 'OPENAI_API_KEY not configured' });

    const prompt = `You are an assistant that extracts a short professional summary, key skills as a JSON array, and a fit score (0-100) from the following CV text:\n\n${text}\n\nRespond in JSON with keys: summary, skills (array), score (int).`;

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + openaiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 500,
        temperature: 0.2
      })
    });

    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    let parsed = { summary: '', skills: [], score: 60 };
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      parsed.summary = content?.slice(0, 100) || 'Unable to parse';
      parsed.skills = [];
      parsed.score = 60;
    }

    const analysis = await prisma.cVAnalysis.create({
      data: {
        cvId: cv.id,
        summary: parsed.summary || '',
        skillsJson: parsed.skills || [],
        score: parsed.score || 60
      }
    });

    await prisma.cVDocument.update({ where: { id: cv.id }, data: { status: 'analyzed' } });

    res.json({ ok: true, analysis });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'analysis failed', detail: String(err) });
  }
});

router.get('/:cvId', requireAuth, async (req, res) => {
  try {
    const { cvId } = req.params;
    const a = await prisma.cVAnalysis.findUnique({ where: { cvId } });
    if(!a) return res.status(404).json({ error: 'analysis not found' });
    res.json({ ok: true, analysis: a });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'fetch failed' });
  }
});

module.exports = router;