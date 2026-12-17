const app = require('./app');
const { port } = require('./config');

app.listen(port, () => {
  console.log(`ShopEase listening on port ${port}`);
});
