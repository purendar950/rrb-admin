import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['admin-verify-totp'](ctx), {"name":"admin-verify-totp","minRole":"viewer","mfa":false}));
