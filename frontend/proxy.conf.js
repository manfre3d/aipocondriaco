const target = `http://localhost:${process.env.API_PORT ?? 3000}`;

module.exports = {
  '/prompts': { target },
};
