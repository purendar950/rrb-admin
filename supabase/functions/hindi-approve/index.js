import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['hindi-approve'](ctx), {"name":"hindi-approve","minRole":"editor"}));
