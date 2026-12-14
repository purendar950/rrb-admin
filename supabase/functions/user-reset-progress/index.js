import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['user-reset-progress'](ctx), {"name":"user-reset-progress","minRole":"support"}));
