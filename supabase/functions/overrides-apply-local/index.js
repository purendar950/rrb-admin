import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['overrides-apply-local'](ctx), {"name":"overrides-apply-local","minRole":"editor"}));
