import { serve } from '../../_shared/server.js';
import { handlers } from '../../_shared/handlers.js';

Deno.serve(serve(ctx => handlers['report-submit'](ctx), {"name":"report-submit","student":true,"mfa":false,"rate":20}));
