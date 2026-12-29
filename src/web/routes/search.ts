import type { FastifyInstance } from 'fastify';
import type { FastifyReply, FastifyRequest } from 'fastify'; 
import { z } from 'zod';

import { DiscogsClient } from '../../core/discogs.js';



export function searchRoutes(fastify: FastifyInstance, _opts: unknown, done: () => void) {
    const token = process.env.DISCOGS_TOKEN;
    if (!token) {
        throw new Error("DISCOGS_TOKEN is not set.");
    }
    const discogs = new DiscogsClient(token, 'crate-digger');
    const searchQuerySchema = z.object({
        q: z.string().optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(50).default(10)
    });
    fastify.get('/api/search', async (request: FastifyRequest, reply: FastifyReply) => {
        const parsedQuery = searchQuerySchema.safeParse(request.query);
        if (!parsedQuery.success) {
            return reply.status(400).send({ 
                status: 400,
                error: parsedQuery?.error?.issues[0]?.message ?? "Invalid query parameters"
            });
        }
        const { q = '', page = 1, limit = 10 } = parsedQuery.data;
        try {
            const results = await discogs.searchPage(q, page, limit);
            return results;
        }
        catch (error) {
            console.error(`Error fetching items from Discogs for query "${q}":`, error)
            return reply.status(502).send({ 
                status: 502,
                error: `Error fetching items from Discogs for query "${q}":`
            });
        }
    });
    done();
}