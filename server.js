require('dotenv').config();
const express      = require('express');
const cookieParser = require('cookie-parser');
const cors         = require('cors');
const path         = require('path');
const mongoose     = require('mongoose');

const app = express();

// CORS aberto
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Frontend estático
app.use(express.static(path.join(__dirname, 'public')));

// Rotas API
app.use('/api/auth',          require('./src/routes/auth'));
app.use('/api/user',          require('./src/routes/user'));
app.use('/api/depositos',     require('./src/routes/depositos'));
app.use('/api/emprestimos',   require('./src/routes/emprestimos'));
app.use('/api/levantamentos', require('./src/routes/levantamentos'));
app.use('/api/admin',         require('./src/routes/admin'));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Erro global
app.use((err, req, res, next) => {
  console.error('Erro:', err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

// Ligar MongoDB e arrancar servidor
const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGODB_URI, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
})
.then(conn => {
  console.log(`✅ MongoDB conectado: ${conn.connection.host}`);

  // Crons só em ambiente com processo persistente (não Vercel)
  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_CRONS === 'true') {
    const { processarJurosMora, reconciliacaoTransacoes } = require('./src/utils/cron');
    processarJurosMora.start();
    reconciliacaoTransacoes.start();
    console.log('⏰ Crons iniciados');
  }

  app.listen(PORT, () => {
    console.log(`🐸 ANURA a correr → http://localhost:${PORT}`);
  });
})
.catch(err => {
  // NÃO usar process.exit(1) no Vercel — apenas loga o erro
  console.error('❌ Falha na conexão MongoDB:', err.message);
  // Arrancar servidor mesmo sem BD para responder com erro útil
  app.listen(PORT, () => {
    console.log(`⚠️ Servidor a correr SEM base de dados na porta ${PORT}`);
  });
});

module.exports = app;
