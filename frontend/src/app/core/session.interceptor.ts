import { HttpInterceptorFn } from '@angular/common/http';
import { getSessionId } from './session';

export const sessionInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'X-Session-ID': getSessionId() } }));
