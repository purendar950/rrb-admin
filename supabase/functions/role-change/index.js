import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['role-change'](ctx), {"name":"role-change","minRole":"owner"}));
