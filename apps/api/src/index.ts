import express from "express";
import { healthRouter } from "./routes/health.js";

const PORT = Number(process.env.PORT ?? 4000);

const app = express();
app.use(express.json());

app.use("/api/health", healthRouter);

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
