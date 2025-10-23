const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const bcrypt = require('bcrypt');
const { sign } = require('../lib/jwt');

// Register
router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if(!email || !password) return res.status(400).json({ error: 'email and password required' });
    const existing = await prisma.user.findUnique({ where: { email } });
    if(existing) return res.status(400).json({ error: 'email already registered' });
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, password: hashed, name } });
    const token = sign({ userId: user.id, email: user.email });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'registration failed' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email }});
    if(!user) return res.status(401).json({ error: 'invalid credentials' });
    const ok = await require('bcrypt').compare(password, user.password);
    if(!ok) return res.status(401).json({ error: 'invalid credentials' });
    const token = sign({ userId: user.id, email: user.email });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name}});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'login failed' });
  }
});

// Optional: verify token -> returns user info
router.get('/me', async (req, res) => {
  const auth = req.headers.authorization;
  if(!auth) return res.status(401).json({ error: 'missing token' });
  const token = auth.replace('Bearer ', '');
  try {
    const data = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'dev-secret');
    const user = await prisma.user.findUnique({ where: { id: data.userId }, select: { id: true, email: true, name: true } });
    res.json({ ok: true, user });
  } catch (e) {
    res.status(401).json({ error: 'invalid token' });
  }
});

module.exports = router;