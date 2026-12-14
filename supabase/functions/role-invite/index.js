import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['role-invite'](ctx), {"name":"role-invite","minRole":"owner"}));
