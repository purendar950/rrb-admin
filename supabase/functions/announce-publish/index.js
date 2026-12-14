import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['announce-publish'](ctx), {"name":"announce-publish","minRole":"moderator"}));
