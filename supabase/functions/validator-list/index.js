import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['validator-list'](ctx), {"name":"validator-list","minRole":"editor"}));
