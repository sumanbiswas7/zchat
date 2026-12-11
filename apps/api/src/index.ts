import express from "express";

const PORT = Number(process.env.PORT ?? 4000);

const app = express();
app.use(express.json());

// Routes go here, under /api (the web app proxies /api/* to this server).

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
