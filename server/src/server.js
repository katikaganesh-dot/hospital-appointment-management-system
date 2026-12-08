const { createApp } = require("./app");
const { connectDatabase } = require("./config/db");

async function startServer() {
  const { app, config } = createApp();
  await connectDatabase(config.mongodbUri);
  console.log(`Connected to MongoDB Atlas (${config.env})`);

  app.listen(config.port, () => {
    console.log(
      `MediCare Plus MERN API listening on http://localhost:${config.port}`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
