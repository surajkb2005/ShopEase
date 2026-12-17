const express = require('express');

const app = express();

app.set('trust proxy', 1);

app.get('/', (req, res) => {
  res.type('html').send(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ShopEase</title></head><body><main><h1>ShopEase</h1><p>Hello from ShopEase.</p></main></body></html>'
  );
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

module.exports = app;
