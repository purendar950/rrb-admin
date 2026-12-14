import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['override-reject'](ctx), {"name":"override-reject","minRole":"owner"}));
