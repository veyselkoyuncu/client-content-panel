import type { FastifyPluginAsync } from 'fastify';
import * as repository from './user.repository.js';

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get('/users', async () => {
    const users = await repository.listTeam(app.db);
    return { data: users, meta: { total: users.length } };
  });
};
