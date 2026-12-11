const { CI, HUSKY, NODE_ENV } = process.env;

if (NODE_ENV === 'production' || CI === 'true' || CI === '1' || HUSKY === '0') {
  process.exit(0);
}

const { default: install } = await import('husky');
const message = install();

if (message) {
  console.log(message);
}
