import express from 'express';
import { join } from 'path';
import configRoutes from './routes/config';
import graphqlRoutes from './routes/graphql';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3000', 10);

app.use(express.json());

app.use('/api/config', configRoutes);
app.use('/api/graphql', graphqlRoutes);

// Serve built client in production
const clientDist = join(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get('*', (_req, res) => {
  res.sendFile(join(clientDist, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Dante Controller running at http://localhost:${PORT}`);
});
