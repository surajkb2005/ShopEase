const createApp = require('./app');
const { port } = require('./config');

const app = createApp();

app.listen(port, () => {
  console.log(`ShopEase listening on port ${port}`);
});
