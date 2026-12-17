const createApp = require('./app');
const { port } = require('./config');

const app = createApp();

async function start() {
  const store = app.locals.sessionStore;
  if (typeof store.onReady === 'function') {
    await store.onReady();
  }

  app.listen(port, () => {
    console.log(`ShopEase listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error('ShopEase failed to start:', error.message);
  process.exitCode = 1;
});
