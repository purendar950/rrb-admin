import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['flags-set'](ctx), {"name":"flags-set","minRole":"owner"}));
