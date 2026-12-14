import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['pipeline-revert'](ctx), {"name":"pipeline-revert","minRole":"owner"}));
