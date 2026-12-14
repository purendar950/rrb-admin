import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['support-status'](ctx), {"name":"support-status","minRole":"support"}));
