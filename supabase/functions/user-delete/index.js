import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['user-delete'](ctx), {"name":"user-delete","minRole":"owner"}));
