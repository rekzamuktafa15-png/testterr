require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const authRouter = require('./routes/auth');
const uploadRouter = require('./routes/upload');
const analysisRouter = require('./routes/analysis');
const listRouter = require('./routes/list');

const app = express();

app.use(cors());
app.use(express.json());

if (process.env.FILE_STORAGE_LOCAL === 'true' || !process.env.FILE_STORAGE_LOCAL) {
  app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
}

app.use('/api/auth', authRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/analysis', analysisRouter);
app.use('/api/list', listRouter);

app.get('/', (req, res) => res.json({ ok: true, message: 'ECOSURE Backend' }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`ECOSURE backend listening on ${PORT}`);
});

module.exports = app;