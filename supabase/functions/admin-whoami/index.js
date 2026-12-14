import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['admin-whoami'](ctx), {"name":"admin-whoami","minRole":"viewer","mfa":false}));
